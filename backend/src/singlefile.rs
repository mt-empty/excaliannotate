use std::process::Command;
use std::time::Duration;
use tracing::{debug, error, info};

const MAX_OUTPUT_SIZE: usize = 50 * 1024 * 1024; // 50MB

#[derive(Debug)]
pub enum SingleFileError {
    CommandFailed(String),
    Timeout,
    OutputTooLarge,
    InvalidOutput(String),
}

impl std::fmt::Display for SingleFileError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SingleFileError::CommandFailed(msg) => write!(f, "SingleFile command failed: {}", msg),
            SingleFileError::Timeout => write!(f, "SingleFile operation timed out"),
            SingleFileError::OutputTooLarge => write!(f, "SingleFile output exceeds size limit"),
            SingleFileError::InvalidOutput(msg) => write!(f, "Invalid SingleFile output: {}", msg),
        }
    }
}

impl std::error::Error for SingleFileError {}

pub struct SingleFileRunner {
    docker_image: String,
    timeout_secs: u64,
    max_size_bytes: usize,
}

impl SingleFileRunner {
    pub fn new() -> Self {
        let docker_image = std::env::var("SINGLEFILE_IMAGE")
            .unwrap_or_else(|_| "capsulecode/singlefile:latest".to_string());
        
        let timeout_secs = std::env::var("SINGLEFILE_TIMEOUT_SECS")
            .ok()
            .and_then(|s| s.parse().ok())
            .unwrap_or(30);
        
        let max_size_mb = std::env::var("MAX_SNAPSHOT_SIZE_MB")
            .ok()
            .and_then(|s| s.parse::<usize>().ok())
            .unwrap_or(50);

        Self {
            docker_image,
            timeout_secs,
            max_size_bytes: max_size_mb * 1024 * 1024,
        }
    }

    pub async fn capture_snapshot(&self, url: &str) -> Result<String, SingleFileError> {
        info!("Capturing snapshot for URL: {}", url);
        
        let docker_image = self.docker_image.clone();
        let url = url.to_string();
        let timeout = Duration::from_secs(self.timeout_secs);
        let max_size = self.max_size_bytes;

        // Run in blocking task since std::process::Command is blocking
        let result = tokio::task::spawn_blocking(move || {
            debug!("Running docker command with image: {}", docker_image);
            
            let output = Command::new("docker")
                .args(&[
                    "run",
                    "--rm",
                    "--network", "host",
                    &docker_image,
                    &url,
                ])
                .output()
                .map_err(|e| SingleFileError::CommandFailed(e.to_string()))?;

            if !output.status.success() {
                let stderr = String::from_utf8_lossy(&output.stderr);
                error!("Docker command failed: {}", stderr);
                return Err(SingleFileError::CommandFailed(stderr.to_string()));
            }

            let html = String::from_utf8(output.stdout)
                .map_err(|e| SingleFileError::InvalidOutput(e.to_string()))?;

            if html.len() > max_size {
                error!("Snapshot size {} exceeds limit {}", html.len(), max_size);
                return Err(SingleFileError::OutputTooLarge);
            }

            if html.trim().is_empty() {
                return Err(SingleFileError::InvalidOutput("Empty output".to_string()));
            }

            info!("Successfully captured snapshot: {} bytes", html.len());
            Ok(html)
        })
        .await
        .map_err(|e| SingleFileError::CommandFailed(format!("Task panicked: {}", e)))?;

        result
    }
}

impl Default for SingleFileRunner {
    fn default() -> Self {
        Self::new()
    }
}
