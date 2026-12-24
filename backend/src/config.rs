use std::env;
use std::path::PathBuf;

/// SingleFile 2.0.83. Captures through the proxy in `egress` time out with
/// 2.39.0, so run `mise run backend:test-captures` when changing this.
pub const DEFAULT_SINGLEFILE_IMAGE: &str =
    "capsulecode/singlefile@sha256:3858ee17201de2789a037984354f6cc5a11b504b7eaa0426b776ba89741441ca";

#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct Config {
    pub database_url: String,
    pub bind_address: String,
    pub singlefile_image: String,
    /// Folder for the socket that captures reach the internet through.
    pub capture_dir: PathBuf,
    /// The same folder as Docker knows it. Only differs from `capture_dir` when
    /// the backend itself runs in a container; then it is a shared volume.
    pub capture_volume: String,
    pub singlefile_timeout_secs: u64,
    pub max_snapshot_size_mb: usize,
    /// Comma-separated list of allowed CORS origins (e.g. "https://example.com").
    /// If unset, all origins are allowed (development fallback).
    pub cors_allowed_origins: Option<Vec<String>>,
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        let capture_dir = env::var("CAPTURE_DIR").map_or_else(
            |_| {
                // Kept short: a socket's path can't exceed about 100 characters
                let id = uuid::Uuid::new_v4().simple().to_string();
                env::temp_dir().join(format!("excaliannote-{}", &id[..8]))
            },
            PathBuf::from,
        );
        Ok(Config {
            database_url: env::var("DATABASE_URL")
                .unwrap_or_else(|_| "sqlite://data/excaliannotate.db".to_string()),
            bind_address: env::var("BIND_ADDRESS").unwrap_or_else(|_| "0.0.0.0:3000".to_string()),
            singlefile_image: env::var("SINGLEFILE_IMAGE")
                .unwrap_or_else(|_| DEFAULT_SINGLEFILE_IMAGE.to_string()),
            capture_volume: env::var("CAPTURE_VOLUME")
                .unwrap_or_else(|_| capture_dir.display().to_string()),
            capture_dir,
            singlefile_timeout_secs: env::var("SINGLEFILE_TIMEOUT_SECS")
                .ok()
                .and_then(|s| s.parse().ok())
                .unwrap_or(30),
            max_snapshot_size_mb: env::var("MAX_SNAPSHOT_SIZE_MB")
                .ok()
                .and_then(|s| s.parse().ok())
                .unwrap_or(50),
            cors_allowed_origins: env::var("CORS_ALLOWED_ORIGINS").ok().map(|s| {
                s.split(',')
                    .map(|o| o.trim().to_string())
                    .filter(|o| !o.is_empty())
                    .collect()
            }),
        })
    }
}

#[derive(Debug)]
#[allow(dead_code)]
pub enum ConfigError {
    Missing(String),
    Invalid(String),
}

impl std::fmt::Display for ConfigError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ConfigError::Missing(var) => write!(f, "Missing required config: {}", var),
            ConfigError::Invalid(msg) => write!(f, "Invalid config: {}", msg),
        }
    }
}

impl std::error::Error for ConfigError {}
