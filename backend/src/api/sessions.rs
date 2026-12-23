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

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::Body,
        http::{Request, StatusCode},
        routing::{get, post},
        Router,
    };
    use http_body_util::BodyExt;
    use sqlx::sqlite::SqlitePoolOptions;
    use tower::ServiceExt;

    /// Builds an in-memory-DB router exposing only the session-read/save
    /// routes (no SingleFileRunner/Docker dependency needed for these tests).
    async fn test_app_with_session() -> (Router, String) {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .expect("failed to open in-memory sqlite db");
        crate::db::init_database(&pool)
            .await
            .expect("failed to init schema");

        let session_id = Uuid::new_v4().to_string();
        crate::db::create_session(
            &pool,
            &Session {
                id: session_id.clone(),
                original_url: "https://example.com".to_string(),
                html_snapshot: "<html></html>".to_string(),
                annotations_json: "[]".to_string(),
                created_at: chrono::Utc::now().to_rfc3339(),
            },
        )
        .await
        .expect("failed to seed session");

        let app = Router::new()
            .route("/api/sessions/{id}", get(get_session_handler))
            .route("/api/sessions/{id}/annotations", post(save_annotations_handler))
            .with_state(pool);

        (app, session_id)
    }

    // --- SSRF guard (validate_url) ---------------------------------------

    #[test]
    fn validate_url_rejects_known_ssrf_bypasses() {
        let bypasses = [
            // IPv6 unique-local range: host_str() keeps the brackets, so
            // `starts_with("fd")`/`"fc"` can never match.
            "http://[fd12:3456::1]/",
            "http://[fc00::1]/",
            // IPv4-mapped IPv6 localhost: not equal to "127.0.0.1" or
            // "[::1]", so it slips past every check.
            "http://[::ffff:127.0.0.1]/",
        ];

        for url in bypasses {
            assert!(
                validate_url(url).is_err(),
                "expected {url} to be rejected as a private/loopback address, but it was allowed"
            );
        }
    }

    #[test]
    fn validate_url_allows_public_https_url() {
        assert!(validate_url("https://example.com/page").is_ok());
    }

    // --- save_annotations_handler shape validation ------------------------

    #[tokio::test]
    async fn save_annotations_rejects_malformed_highlight_shape() {
        let (app, session_id) = test_app_with_session().await;

        // Missing required fields (color/text/selector) for a `highlight`
        // annotation, per frontend/src/services/schemas.ts.
        let body = serde_json::json!({
            "annotations": [{ "type": "highlight", "id": "x" }]
        });

        let response = app
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/sessions/{session_id}/annotations"))
                    .header("content-type", "application/json")
                    .body(Body::from(serde_json::to_vec(&body).unwrap()))
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(
            response.status(),
            StatusCode::BAD_REQUEST,
            "malformed annotation shape was persisted instead of rejected"
        );
    }

    // --- share_url response contract --------------------------------------

    #[tokio::test]
    async fn save_annotations_omits_share_url_when_absent() {
        let (app, session_id) = test_app_with_session().await;

        let body = serde_json::json!({ "annotations": [] });

        let response = app
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/sessions/{session_id}/annotations"))
                    .header("content-type", "application/json")
                    .body(Body::from(serde_json::to_vec(&body).unwrap()))
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);

        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap();

        // frontend's SaveAnnotationsResponseSchema.share_url is
        // `z.string().optional()`, which only accepts a *missing* key, not
        // an explicit `null`.
        assert!(
            json.as_object().unwrap().get("share_url").is_none(),
            "response contains \"share_url\": null, which Zod's .optional() rejects: {json}"
        );
    }
}
