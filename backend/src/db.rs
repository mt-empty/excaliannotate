use crate::error::AppError;
use crate::models::Session;
use sqlx::{
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
    Row, SqlitePool,
};

pub async fn create_pool(database_url: &str) -> Result<SqlitePool, sqlx::Error> {
    let options = database_url
        .parse::<SqliteConnectOptions>()?
        .create_if_missing(true);
    // SQLite creates the file but not its folder
    if let Some(folder) = options.get_filename().parent() {
        std::fs::create_dir_all(folder)?;
    }
    SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await
}

pub async fn init_database(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            original_url TEXT NOT NULL,
            html_snapshot TEXT NOT NULL,
            annotations_json TEXT NOT NULL DEFAULT '[]',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
        "#,
    )
    .execute(pool)
    .await?;

    Ok(())
}

/// Store a new session, without annotations.
pub async fn create_session(
    pool: &SqlitePool,
    id: &str,
    original_url: &str,
    html_snapshot: &str,
) -> Result<(), AppError> {
    sqlx::query(
        r#"
        INSERT INTO sessions (id, original_url, html_snapshot)
        VALUES (?, ?, ?)
        "#,
    )
    .bind(id)
    .bind(original_url)
    .bind(html_snapshot)
    .execute(pool)
    .await?;

    Ok(())
}

pub async fn get_session(pool: &SqlitePool, session_id: &str) -> Result<Session, AppError> {
    let row = sqlx::query(
        r#"
        SELECT id, original_url, html_snapshot, annotations_json, created_at
        FROM sessions
        WHERE id = ?
        "#,
    )
    .bind(session_id)
    .fetch_optional(pool)
    .await?;

    match row {
        Some(row) => Ok(Session {
            id: row.get("id"),
            original_url: row.get("original_url"),
            html_snapshot: row.get("html_snapshot"),
            annotations_json: row.get("annotations_json"),
            created_at: row.get("created_at"),
        }),
        None => Err(AppError::NotFound(format!(
            "Session {} not found",
            session_id
        ))),
    }
}

pub async fn update_annotations(
    pool: &SqlitePool,
    session_id: &str,
    annotations_json: &str,
) -> Result<(), AppError> {
    let result = sqlx::query(
        r#"
        UPDATE sessions
        SET annotations_json = ?
        WHERE id = ?
        "#,
    )
    .bind(annotations_json)
    .bind(session_id)
    .execute(pool)
    .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!(
            "Session {} not found",
            session_id
        )));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn creates_a_missing_database_and_its_folder() {
        let root = std::env::temp_dir().join(format!("excaliannotate-{}", uuid::Uuid::new_v4()));
        let file = root.join("data/new.db");

        let pool = create_pool(&format!("sqlite://{}", file.display()))
            .await
            .unwrap();
        init_database(&pool).await.unwrap();
        assert!(file.exists());

        pool.close().await;
        std::fs::remove_dir_all(root).unwrap();
    }
}
