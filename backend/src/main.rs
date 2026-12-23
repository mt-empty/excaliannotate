mod api;
mod config;
mod db;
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
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Instant;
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
    if let Err(e) = crate::api::sessions::validate_url(&params.url) {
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

    #[cfg(feature = "devtools")]
    let ashurbanipal_router = {
        let ashurbanipal_config = ashurbanipal_axum::Config::from_toml(
            &std::fs::read_to_string("ashurbanipal.toml")
                .expect("failed to read ashurbanipal.toml"),
        )
        .expect("invalid ashurbanipal config");
        ashurbanipal_axum::router(
            ashurbanipal_config,
            vec![(
                "primary".to_string(),
                ashurbanipal_axum::SqliteSource::new(pool.clone()),
            )],
        )
    };

    let runner = Arc::new(SingleFileRunner::new(
        config.singlefile_image.clone(),
        config.singlefile_timeout_secs,
        config.max_snapshot_size_mb,
    ));

    // Build CORS layer: use an explicit allowlist when configured, otherwise
    // fall back to allow-any (development only).
    let cors = if let Some(origins) = &config.cors_allowed_origins {
        let allowed: Vec<HeaderValue> = origins.iter().filter_map(|o| o.parse().ok()).collect();
        CorsLayer::new()
            .allow_origin(allowed)
            .allow_methods(Any)
            .allow_headers(Any)
    } else {
        CorsLayer::new()
            .allow_origin(Any)
            .allow_methods(Any)
            .allow_headers(Any)
    };

    // Build router. Our own routes need `State<SqlitePool>`, but ashurbanipal
    // bakes its state in internally and hands back a state-erased `Router`
    // (`Router<()>`) — so our side has to shed its state via `with_state`
    // before the two can `.merge()` (axum requires matching state types).
    let api_router = Router::new()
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
        .with_state(pool);

    #[cfg(feature = "devtools")]
    let api_router = api_router.merge(ashurbanipal_router);

    let app = api_router
        .layer(middleware::from_fn(timing_middleware))
        .layer(axum::Extension(runner))
        .layer(cors);

    let addr: SocketAddr = config.bind_address.parse().expect("Invalid BIND_ADDRESS");
    info!("Starting server on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind to address");

    axum::serve(listener, app).await.expect("Server failed");
}
