mod api;
mod config;
mod db;
mod egress;
mod error;
mod models;
mod singlefile;

use axum::{
    body::Body,
    extract::{Extension, Query},
    http::{HeaderValue, Request, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tower_http::cors::{Any, CorsLayer};
use tracing::{error, info};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::singlefile::SingleFileRunner;

/// Middleware to log request timing
async fn timing_middleware(req: Request<Body>, next: Next) -> Response {
    let start = Instant::now();
    let method = req.method().clone();
    let uri = req.uri().clone();

    let response = next.run(req).await;

    let duration = start.elapsed();
    info!(
        method = %method,
        uri = %uri,
        status = %response.status(),
        duration_ms = %duration.as_millis(),
        "Request processed"
    );

    response
}

#[derive(Deserialize)]
struct TestSnapshotParams {
    url: String,
}

#[derive(Serialize)]
struct TestSnapshotResponse {
    success: bool,
    html_length: usize,
    message: String,
}

async fn test_snapshot_handler(
    Extension(runner): Extension<Arc<SingleFileRunner>>,
    Query(params): Query<TestSnapshotParams>,
) -> impl IntoResponse {
    if let Err(e) = crate::api::sessions::check_url(&params.url).await {
        return (
            StatusCode::BAD_REQUEST,
            Json(TestSnapshotResponse {
                success: false,
                html_length: 0,
                message: format!("Invalid URL: {}", e),
            }),
        )
            .into_response();
    }

    match runner.capture_snapshot(&params.url).await {
        Ok(html) => {
            let length = html.len();
            info!("Successfully captured snapshot: {} bytes", length);
            (
                StatusCode::OK,
                Json(TestSnapshotResponse {
                    success: true,
                    html_length: length,
                    message: format!("Captured {} bytes", length),
                }),
            )
                .into_response()
        }
        Err(e) => {
            error!("Failed to capture snapshot: {}", e);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(TestSnapshotResponse {
                    success: false,
                    html_length: 0,
                    message: "Snapshot capture failed".to_string(),
                }),
            )
                .into_response()
        }
    }
}

fn build_app(
    pool: SqlitePool,
    runner: Arc<SingleFileRunner>,
    cors_allowed_origins: Option<&[String]>,
) -> Router {
    // Use an explicit CORS allowlist when configured, otherwise fall back to
    // allow-any (development only).
    let cors = CorsLayer::new().allow_methods(Any).allow_headers(Any);
    let cors = match cors_allowed_origins {
        Some(origins) => {
            let allowed: Vec<HeaderValue> = origins.iter().filter_map(|o| o.parse().ok()).collect();
            cors.allow_origin(allowed)
        }
        None => cors.allow_origin(Any),
    };

    #[cfg(feature = "devtools")]
    let devtools = devtools_router(pool.clone());

    let app = Router::new()
        .route("/health", get(api::health::health_handler))
        .route("/test-snapshot", get(test_snapshot_handler))
        .route(
            "/api/sessions/from-url",
            post(api::sessions::create_session_handler),
        )
        .route(
            "/api/sessions/{id}",
            get(api::sessions::get_session_handler),
        )
        .route(
            "/api/sessions/{id}/annotations",
            post(api::sessions::save_annotations_handler),
        )
        .with_state(pool)
        .layer(cors);

    // Merged after the CORS layer so that it doesn't apply: the browser lists
    // every session, and other websites must not be able to read that.
    #[cfg(feature = "devtools")]
    let app = app.merge(devtools);

    app.layer(middleware::from_fn(timing_middleware))
        .layer(axum::Extension(runner))
}

/// Read-only database browser at `/__ashurbanipal`. It has no login.
#[cfg(feature = "devtools")]
fn devtools_router(pool: SqlitePool) -> Router {
    let config = ashurbanipal_axum::Config::from_toml(
        &std::fs::read_to_string("ashurbanipal.toml").expect("failed to read ashurbanipal.toml"),
    )
    .expect("invalid ashurbanipal config");
    ashurbanipal_axum::router(
        config,
        vec![(
            "primary".to_string(),
            ashurbanipal_axum::SqliteSource::new(pool),
        )],
    )
    .layer(middleware::from_fn(require_local_host))
}

/// Only answer requests addressed to an IP or `localhost`. A website can point
/// its own domain at this machine to get around the browser's same-origin
/// rules (DNS rebinding), but the request still carries that domain.
#[cfg(feature = "devtools")]
async fn require_local_host(req: Request<Body>, next: Next) -> Response {
    let host = req
        .headers()
        .get(axum::http::header::HOST)
        .and_then(|h| h.to_str().ok())
        .and_then(|h| url::Url::parse(&format!("http://{h}")).ok());
    let is_local = match host.as_ref().and_then(|u| u.host()) {
        Some(url::Host::Domain(name)) => name == "localhost",
        Some(_) => true,
        None => false,
    };
    if is_local {
        next.run(req).await
    } else {
        StatusCode::FORBIDDEN.into_response()
    }
}

#[tokio::main]
async fn main() {
    // Initialize tracing
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "excaliannotate_backend=debug,tower_http=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    // Load environment variables
    dotenvy::dotenv().ok();

    // Load configuration
    let config = config::Config::from_env().expect("Failed to load configuration");
    info!("Configuration loaded");

    // Initialize database
    let pool = db::create_pool(&config.database_url)
        .await
        .expect("Failed to create database pool");

    db::init_database(&pool)
        .await
        .expect("Failed to initialize database");

    info!("Database initialized");

    egress::start_proxy(&config.capture_dir, egress::is_public)
        .await
        .expect("Failed to start the capture proxy");
    let runner = Arc::new(SingleFileRunner {
        docker_image: config.singlefile_image.clone(),
        image_ready: Default::default(),
        capture_volume: config.capture_volume.clone(),
        timeout: Duration::from_secs(config.singlefile_timeout_secs),
        max_size_bytes: config.max_snapshot_size_mb * 1024 * 1024,
    });

    // Ready before the first capture. A failure is logged, and captures try again.
    let image = runner.clone();
    tokio::spawn(async move { image.prepare_image().await });

    let app = build_app(pool, runner, config.cors_allowed_origins.as_deref());

    let addr: SocketAddr = config.bind_address.parse().expect("Invalid BIND_ADDRESS");
    info!("Starting server on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind to address");

    axum::serve(listener, app).await.expect("Server failed");
}

#[cfg(all(test, feature = "devtools"))]
mod tests {
    use super::*;
    use tower::ServiceExt;

    async fn get_as_other_site(path: &str, host: &str) -> Response {
        let pool = db::create_pool("sqlite::memory:").await.unwrap();
        db::init_database(&pool).await.unwrap();
        let runner = Arc::new(SingleFileRunner {
            docker_image: "unused".to_string(),
            image_ready: Default::default(),
            capture_volume: "unused".to_string(),
            timeout: Duration::ZERO,
            max_size_bytes: 0,
        });
        build_app(pool, runner, None)
            .oneshot(
                Request::builder()
                    .uri(path)
                    .header("host", host)
                    .header("origin", "https://evil.example")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap()
    }

    const TABLES: &str = "/__ashurbanipal/api/tables";
    const ALLOW_ORIGIN: &str = "access-control-allow-origin";

    #[tokio::test]
    async fn database_browser_is_not_readable_by_other_sites() {
        let response = get_as_other_site(TABLES, "localhost:3000").await;
        assert_eq!(response.status(), StatusCode::OK);
        assert!(!response.headers().contains_key(ALLOW_ORIGIN));

        // The app's own API still allows any origin in development
        let response = get_as_other_site("/health", "localhost:3000").await;
        assert!(response.headers().contains_key(ALLOW_ORIGIN));
    }

    #[tokio::test]
    async fn database_browser_rejects_rebound_domains() {
        for (host, expected) in [
            ("172.17.0.3:3000", StatusCode::OK),
            ("[::1]:3000", StatusCode::OK),
            ("evil.example:3000", StatusCode::FORBIDDEN),
            ("localhost.evil.example", StatusCode::FORBIDDEN),
        ] {
            let response = get_as_other_site(TABLES, host).await;
            assert_eq!(response.status(), expected, "host {host}");
        }
    }
}
