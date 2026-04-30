use std::{collections::HashMap, sync::Arc};

use serde_json::{json, Value};
use tokio::sync::{broadcast, watch, Mutex};

#[derive(Clone)]
pub struct RealtimeHub {
    rooms: Arc<Mutex<HashMap<String, Arc<RoomState>>>>,
}

pub struct RoomState {
    pub edits_tx: broadcast::Sender<Value>,
    pub presence_tx: watch::Sender<Value>,
    participants: Mutex<HashMap<String, Value>>,
}

impl RealtimeHub {
    pub fn new() -> Self {
        Self {
            rooms: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    pub async fn room(&self, room_id: &str) -> Arc<RoomState> {
        let mut rooms = self.rooms.lock().await;
        rooms
            .entry(room_id.to_string())
            .or_insert_with(|| Arc::new(RoomState::new()))
            .clone()
    }
}

impl RoomState {
    fn new() -> Self {
        let (edits_tx, _) = broadcast::channel(512);
        let (presence_tx, _) = watch::channel(json!({
            "type": "presence",
            "participants": []
        }));

        Self {
            edits_tx,
            presence_tx,
            participants: Mutex::new(HashMap::new()),
        }
    }

    pub async fn join(&self, client_id: &str) {
        let mut participants = self.participants.lock().await;
        participants.insert(client_id.to_string(), json!({ "clientId": client_id }));
        let snapshot = json!({
            "type": "presence",
            "participants": participants.values().cloned().collect::<Vec<_>>()
        });
        let _ = self.presence_tx.send(snapshot);
    }

    pub async fn leave(&self, client_id: &str) {
        let mut participants = self.participants.lock().await;
        participants.remove(client_id);
        let snapshot = json!({
            "type": "presence",
            "participants": participants.values().cloned().collect::<Vec<_>>()
        });
        let _ = self.presence_tx.send(snapshot);
    }

    pub async fn update_presence(&self, client_id: &str, payload: Value) {
        let mut participants = self.participants.lock().await;
        participants.insert(
            client_id.to_string(),
            json!({
                "clientId": client_id,
                "cursor": payload.get("cursor").cloned(),
                "viewport": payload.get("viewport").cloned(),
            }),
        );
        let snapshot = json!({
            "type": "presence",
            "participants": participants.values().cloned().collect::<Vec<_>>()
        });
        let _ = self.presence_tx.send(snapshot);
    }
}
