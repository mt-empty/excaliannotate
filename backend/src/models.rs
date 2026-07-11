use serde::{Deserialize, Serialize};

// Use value objects for URL and HTML snapshot to enforce validation and constraints

/// Represents a session in the database
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Session {
    pub id: String,
    pub original_url: String,
    pub html_snapshot: String,
    pub annotations_json: String,
    pub created_at: String,
}

/// Request to create a new session from a URL
#[derive(Debug, Deserialize)]
pub struct CreateSessionRequest {
    pub url: String,
}

/// Response after creating a session
#[derive(Debug, Serialize)]
pub struct CreateSessionResponse {
    pub session_id: String,
}

/// Request to save annotations for a session
#[derive(Debug, Deserialize)]
pub struct SaveAnnotationsRequest {
    pub annotations: serde_json::Value,
}

/// Response after saving annotations
#[derive(Debug, Serialize)]
pub struct SaveAnnotationsResponse {
    pub ok: bool,
    pub share_url: Option<String>,
}

/// Response for retrieving a session
#[derive(Debug, Serialize)]
pub struct GetSessionResponse {
    pub session_id: String,
    pub original_url: String,
    pub html_snapshot: String,
    pub annotations: serde_json::Value,
    pub created_at: String,
}
