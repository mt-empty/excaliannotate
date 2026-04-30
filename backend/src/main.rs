mod api;
mod config;
mod db;
mod error;
mod models;
mod realtime;
mod singlefile;

use axum::{
    body::Body,
    extract::Query,
    http::{Request, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;
use std::time::Instant;
use tower_http::cors::{Any, CorsLayer};
use tracing::{error, info};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::realtime::RealtimeHub;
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

async fn test_snapshot_handler(Query(params): Query<TestSnapshotParams>) -> impl IntoResponse {
    let runner = SingleFileRunner::new();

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
        }
        Err(e) => {
            error!("Failed to capture snapshot: {}", e);
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(TestSnapshotResponse {
                    success: false,
                    html_length: 0,
                    message: format!("Error: {}", e),
                }),
            )
        }
    }
}

#[tokio::main]
async fn main() {
    // Initialize tracing
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "excaliannote_backend=debug,tower_http=debug".into()),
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

    let realtime_hub = std::sync::Arc::new(RealtimeHub::new());

    // Build router
    let app = Router::new()
        .route("/health", get(api::health::health_handler))
        .route("/test-snapshot", get(test_snapshot_handler))
        .route(
            "/api/sessions/from-url",
            post(api::sessions::create_session_handler),
        )
        .route("/api/sessions/:id", get(api::sessions::get_session_handler))
        .route(
            "/api/sessions/:id/annotations",
            post(api::sessions::save_annotations_handler),
        )
        .route("/api/rooms/:id/ws", get(api::realtime::room_ws_handler))
        .layer(middleware::from_fn(timing_middleware))
        .layer(axum::Extension(realtime_hub))
        .layer(
            CorsLayer::new()
                .allow_origin(Any)
                .allow_methods(Any)
                .allow_headers(Any),
        )
        .with_state(pool);

    let addr: SocketAddr = config.bind_address.parse().expect("Invalid BIND_ADDRESS");
    info!("Starting server on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind to address");

    axum::serve(listener, app).await.expect("Server failed");
}
