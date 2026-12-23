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

pub async fn create_session(pool: &SqlitePool, session: &Session) -> Result<(), AppError> {
    sqlx::query(
        r#"
        INSERT INTO sessions (id, original_url, html_snapshot, annotations_json)
        VALUES (?, ?, ?, ?)
        "#,
    )
    .bind(&session.id)
    .bind(&session.original_url)
    .bind(&session.html_snapshot)
    .bind(&session.annotations_json)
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
