use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;
use std::fmt;
use tracing::error;

use crate::singlefile::SingleFileError;

#[derive(Debug)]
pub enum AppError {
    Database(String),
    InvalidUrl(String),
    InvalidAnnotations(String),
    SnapshotCapture(SingleFileError),
    NotFound(String),
    Internal(String),
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            AppError::Database(msg) => write!(f, "Database error: {}", msg),
            AppError::InvalidUrl(msg) => write!(f, "Invalid URL: {}", msg),
            AppError::InvalidAnnotations(msg) => write!(f, "{}", msg),
            AppError::SnapshotCapture(e) => write!(f, "Snapshot capture failed: {}", e),
            AppError::NotFound(msg) => write!(f, "Not found: {}", msg),
            AppError::Internal(msg) => write!(f, "Internal error: {}", msg),
        }
    }
}

impl std::error::Error for AppError {}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, error_message) = match self {
            AppError::Database(msg) => {
                error!("Database error: {}", msg);
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_string(),
                )
            }
            AppError::InvalidUrl(msg) | AppError::InvalidAnnotations(msg) => {
                (StatusCode::BAD_REQUEST, msg)
            }
            AppError::SnapshotCapture(e) => {
                // The log gets the details; Docker's output isn't for users
                error!("Snapshot capture error: {}", e);
                let (status, message) = match e {
                    SingleFileError::Timeout => (
                        StatusCode::GATEWAY_TIMEOUT,
                        "The page took too long to capture. Try again, or try another page.",
                    ),
                    SingleFileError::ImageNotReady => (
                        StatusCode::SERVICE_UNAVAILABLE,
                        "The capture tool is still being downloaded. Try again in a few minutes.",
                    ),
                    SingleFileError::OutputTooLarge => (
                        StatusCode::UNPROCESSABLE_ENTITY,
                        "The page is too large to capture.",
                    ),
                    SingleFileError::CommandFailed(_) | SingleFileError::InvalidOutput(_) => (
                        StatusCode::BAD_GATEWAY,
                        "The page couldn’t be captured. Check the address, and that Docker is running.",
                    ),
                };
                (status, message.to_string())
            }
            AppError::NotFound(msg) => (StatusCode::NOT_FOUND, msg),
            AppError::Internal(msg) => {
                error!("Internal error: {}", msg);
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_string(),
                )
            }
        };

        let body = Json(json!({
            "error": error_message,
        }));

        (status, body).into_response()
    }
}

// Conversions from other error types
impl From<sqlx::Error> for AppError {
    fn from(err: sqlx::Error) -> Self {
        AppError::Database(err.to_string())
    }
}

impl From<SingleFileError> for AppError {
    fn from(err: SingleFileError) -> Self {
        AppError::SnapshotCapture(err)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use http_body_util::BodyExt;

    #[tokio::test]
    async fn capture_errors_explain_themselves_without_leaking_details() {
        for (error, status, text) in [
            (SingleFileError::Timeout, 504, "too long"),
            (SingleFileError::ImageNotReady, 503, "being downloaded"),
            (SingleFileError::OutputTooLarge, 422, "too large"),
            (
                SingleFileError::CommandFailed("secret docker output".to_string()),
                502,
                "Docker is running",
            ),
        ] {
            let response = AppError::from(error).into_response();
            assert_eq!(response.status(), status);
            let body = response.into_body().collect().await.unwrap().to_bytes();
            let body = String::from_utf8(body.to_vec()).unwrap();
            assert!(body.contains(text), "{body}");
            assert!(!body.contains("secret"), "{body}");
        }
    }
}
