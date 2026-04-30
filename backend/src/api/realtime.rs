use std::sync::Arc;

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Extension, Path,
    },
    response::IntoResponse,
};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tracing::{info, warn};
use uuid::Uuid;

use crate::realtime::RealtimeHub;

pub async fn room_ws_handler(
    Path(room_id): Path<String>,
    ws: WebSocketUpgrade,
    Extension(hub): Extension<Arc<RealtimeHub>>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(room_id, socket, hub))
}

async fn handle_socket(room_id: String, socket: WebSocket, hub: Arc<RealtimeHub>) {
    let client_id = Uuid::new_v4().to_string();
    let room = hub.room(&room_id).await;

    room.join(&client_id).await;
    info!(room_id = %room_id, client_id = %client_id, "Realtime client joined");

    let (mut sender, mut receiver) = socket.split();
    let mut edits_rx = room.edits_tx.subscribe();
    let mut presence_rx = room.presence_tx.subscribe();

    let hello = json!({
        "type": "system",
        "event": "connected",
        "clientId": client_id,
        "roomId": room_id,
    });
    if sender.send(Message::Text(hello.to_string())).await.is_err() {
        room.leave(&client_id).await;
        return;
    }

    let send_task = {
        tokio::spawn(async move {
            loop {
                tokio::select! {
                    msg = edits_rx.recv() => {
                        match msg {
                            Ok(payload) => {
                                if sender.send(Message::Text(payload.to_string())).await.is_err() {
                                    break;
                                }
                            }
                            Err(tokio::sync::broadcast::error::RecvError::Lagged(skipped)) => {
                                let warn_msg = json!({
                                    "type": "system",
                                    "event": "warning",
                                    "message": format!("Dropped {skipped} edit events")
                                });
                                if sender.send(Message::Text(warn_msg.to_string())).await.is_err() {
                                    break;
                                }
                            }
                            Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                        }
                    }
                    changed = presence_rx.changed() => {
                        if changed.is_err() {
                            break;
                        }
                        let latest = presence_rx.borrow().clone();
                        if sender.send(Message::Text(latest.to_string())).await.is_err() {
                            break;
                        }
                    }
                }
            }
        })
    };

    while let Some(Ok(msg)) = receiver.next().await {
        match msg {
            Message::Text(text) => {
                let parsed: Result<Value, _> = serde_json::from_str(&text);
                let Ok(payload) = parsed else {
                    warn!("Invalid realtime payload");
                    continue;
                };

                let msg_type = payload.get("type").and_then(Value::as_str).unwrap_or_default();
                match msg_type {
                    "edit" => {
                        let op = payload.get("op").and_then(Value::as_str).unwrap_or_default();
                        if !matches!(op, "create" | "update" | "delete") {
                            continue;
                        }
                        let broadcast = json!({
                            "type": "edit",
                            "op": op,
                            "annotationId": payload.get("annotationId").cloned(),
                            "annotation": payload.get("annotation").cloned(),
                            "clientId": client_id,
                            "opId": payload.get("opId").cloned(),
                            "timestamp": chrono::Utc::now().to_rfc3339(),
                        });
                        let _ = room.edits_tx.send(broadcast);
                    }
                    "presence" => {
                        room.update_presence(&client_id, payload).await;
                    }
                    _ => {
                        let _ = room.edits_tx.send(json!({
                            "type": "system",
                            "event": "warning",
                            "message": "Unknown realtime message type",
                            "clientId": client_id,
                        }));
                    }
                }
            }
            Message::Close(_) => break,
            Message::Ping(_) | Message::Pong(_) | Message::Binary(_) => {}
        }
    }

    send_task.abort();
    room.leave(&client_id).await;
    info!(room_id = %room_id, client_id = %client_id, "Realtime client left");
}
