use axum::{
    extract::{Extension, Path, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use sqlx::SqlitePool;
use std::sync::Arc;
use tracing::info;
use uuid::Uuid;

use crate::error::AppError;
use crate::models::{
    CreateSessionRequest, CreateSessionResponse, GetSessionResponse, SaveAnnotationsRequest,
    SaveAnnotationsResponse, Session,
};
use crate::singlefile::SingleFileRunner;

/// Validate URL for SSRF protection
pub(crate) fn validate_url(url: &str) -> Result<(), AppError> {
    let parsed = url::Url::parse(url)
        .map_err(|e| AppError::InvalidUrl(format!("Invalid URL format: {}", e)))?;

    // Only allow HTTP and HTTPS
    // TODO: in production, allow only HTTPS and consider additional checks (e.g. block certain domains)
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err(AppError::InvalidUrl(
            "Only HTTP and HTTPS protocols are allowed".to_string(),
        ));
    }

    // Block localhost and private IP ranges
    if let Some(host) = parsed.host_str() {
        if host == "localhost"
            || host == "127.0.0.1"
            || host == "0.0.0.0"
            || host.starts_with("192.168.")
            || host.starts_with("10.")
            || host.starts_with("172.16.")
            || host.starts_with("172.17.")
            || host.starts_with("172.18.")
            || host.starts_with("172.19.")
            || host.starts_with("172.20.")
            || host.starts_with("172.21.")
            || host.starts_with("172.22.")
            || host.starts_with("172.23.")
            || host.starts_with("172.24.")
            || host.starts_with("172.25.")
            || host.starts_with("172.26.")
            || host.starts_with("172.27.")
            || host.starts_with("172.28.")
            || host.starts_with("172.29.")
            || host.starts_with("172.30.")
            || host.starts_with("172.31.")
            || host.starts_with("169.254.") // Link-local
            || host == "[::1]" // IPv6 localhost
            || host.starts_with("fd") // IPv6 private
            || host.starts_with("fc")
        // IPv6 private
        {
            return Err(AppError::InvalidUrl(
                "Access to private IP ranges is not allowed".to_string(),
            ));
        }
    }

    Ok(())
}

/// POST /api/sessions/from-url
/// Creates a new session by capturing a snapshot of the provided URL
pub async fn create_session_handler(
    State(pool): State<SqlitePool>,
    Extension(runner): Extension<Arc<SingleFileRunner>>,
    Json(payload): Json<CreateSessionRequest>,
) -> Result<impl IntoResponse, AppError> {
    info!("Creating session for URL: {}", payload.url);

    // Validate URL
    validate_url(&payload.url)?;

    // Capture snapshot using SingleFile
    let html_snapshot = runner.capture_snapshot(&payload.url).await?;

    info!("Captured snapshot: {} bytes", html_snapshot.len());

    // Generate session ID
    let session_id = Uuid::new_v4().to_string();

    // Create session object
    let session = Session {
        id: session_id.clone(),
        original_url: payload.url.clone(),
        html_snapshot,
        annotations_json: "[]".to_string(),
        created_at: chrono::Utc::now().to_rfc3339(),
    };

    // Save to database
    crate::db::create_session(&pool, &session).await?;

    info!("Session created: {}", session_id);

    Ok((
        StatusCode::CREATED,
        Json(CreateSessionResponse { session_id }),
    ))
}

/// GET /api/sessions/:id
/// Retrieves a session with its snapshot and annotations
pub async fn get_session_handler(
    State(pool): State<SqlitePool>,
    Path(session_id): Path<String>,
) -> Result<Json<GetSessionResponse>, AppError> {
    info!("Retrieving session: {}", session_id);

    let session = crate::db::get_session(&pool, &session_id).await?;

    // Parse annotations JSON
    let annotations: serde_json::Value =
        serde_json::from_str(&session.annotations_json).unwrap_or(serde_json::json!([]));

    Ok(Json(GetSessionResponse {
        session_id: session.id,
        original_url: session.original_url,
        html_snapshot: session.html_snapshot,
        annotations,
        created_at: session.created_at,
    }))
}

/// POST /api/sessions/:id/annotations
/// Saves annotations for a session
pub async fn save_annotations_handler(
    State(pool): State<SqlitePool>,
    Path(session_id): Path<String>,
    Json(payload): Json<SaveAnnotationsRequest>,
) -> Result<Json<SaveAnnotationsResponse>, AppError> {
    info!("Saving annotations for session: {}", session_id);

    // Serialize annotations to JSON string
    let annotations_json = serde_json::to_string(&payload.annotations)
        .map_err(|e| AppError::Internal(format!("Failed to serialize annotations: {}", e)))?;

    // Update in database
    crate::db::update_annotations(&pool, &session_id, &annotations_json).await?;

    info!("Annotations saved for session: {}", session_id);

    Ok(Json(SaveAnnotationsResponse {
        ok: true,
        share_url: None,
    }))
}
