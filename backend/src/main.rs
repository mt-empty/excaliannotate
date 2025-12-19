mod singlefile;

use axum::{
    extract::Query,
    http::StatusCode,
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;
use tracing::{error, info};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::singlefile::SingleFileRunner;

#[derive(Serialize)]
struct HealthResponse {
    status: String,
}

async fn health_handler() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok".to_string(),
    })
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
    Query(params): Query<TestSnapshotParams>,
) -> impl IntoResponse {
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
                .unwrap_or_else(|_| "annotator_backend=debug,tower_http=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    // Load environment variables
    dotenvy::dotenv().ok();

    let bind_address = std::env::var("BIND_ADDRESS")
        .unwrap_or_else(|_| "0.0.0.0:3000".to_string());

    // Build router
    let app = Router::new()
        .route("/health", get(health_handler))
        .route("/test-snapshot", get(test_snapshot_handler));

    let addr: SocketAddr = bind_address.parse().expect("Invalid BIND_ADDRESS");
    info!("Starting server on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind to address");

    axum::serve(listener, app)
        .await
        .expect("Server failed");
}
