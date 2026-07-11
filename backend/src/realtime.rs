use std::{
    collections::{HashMap, HashSet, VecDeque},
    sync::Arc,
};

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
    consistency: Mutex<RoomConsistency>,
}

struct RoomConsistency {
    version: u64,
    annotations: HashMap<String, Value>,
    seen_op_ids: HashSet<String>,
    seen_op_order: VecDeque<String>,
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
            consistency: Mutex::new(RoomConsistency {
                version: 0,
                annotations: HashMap::new(),
                seen_op_ids: HashSet::new(),
                seen_op_order: VecDeque::new(),
            }),
        }
    }

    fn annotation_id(payload: &Value) -> Option<String> {
        payload
            .get("annotationId")
            .and_then(Value::as_str)
            .map(ToString::to_string)
    }

    fn op_id(payload: &Value) -> Option<String> {
        payload
            .get("opId")
            .and_then(Value::as_str)
            .map(ToString::to_string)
    }

    fn op_name(payload: &Value) -> Option<&str> {
        payload.get("op").and_then(Value::as_str)
    }

    pub async fn snapshot(&self) -> Value {
        let consistency = self.consistency.lock().await;
        json!({
            "type": "resync",
            "version": consistency.version,
            "annotations": consistency.annotations.values().cloned().collect::<Vec<_>>(),
        })
    }

    pub async fn apply_edit(&self, client_id: &str, payload: &Value) -> Value {
        const MAX_SEEN_OP_IDS: usize = 2048;

        let mut consistency = self.consistency.lock().await;
        let Some(op) = Self::op_name(payload) else {
            return json!({
                "type": "system",
                "event": "warning",
                "message": "Missing edit op",
                "clientId": client_id,
            });
        };
        if !matches!(op, "create" | "update" | "delete") {
            return json!({
                "type": "system",
                "event": "warning",
                "message": "Invalid edit op",
                "clientId": client_id,
            });
        }

        let Some(annotation_id) = Self::annotation_id(payload) else {
            return json!({
                "type": "system",
                "event": "warning",
                "message": "Missing annotationId",
                "clientId": client_id,
            });
        };

        let op_id = Self::op_id(payload).unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
        if consistency.seen_op_ids.contains(&op_id) {
            return json!({
                "type": "system",
                "event": "duplicate-op",
                "opId": op_id,
                "version": consistency.version,
            });
        }

        let base_version = payload.get("baseVersion").and_then(Value::as_u64);
        if let Some(base) = base_version {
            if base != consistency.version {
                return json!({
                    "type": "system",
                    "event": "conflict",
                    "reason": "stale-base-version",
                    "serverVersion": consistency.version,
                    "opId": op_id,
                    "authoritative": {
                        "annotations": consistency.annotations.values().cloned().collect::<Vec<_>>(),
                    }
                });
            }
        }

        match op {
            "create" | "update" => {
                let Some(annotation) = payload.get("annotation") else {
                    return json!({
                        "type": "system",
                        "event": "warning",
                        "message": "Missing annotation payload",
                        "clientId": client_id,
                    });
                };
                consistency
                    .annotations
                    .insert(annotation_id.clone(), annotation.clone());
            }
            "delete" => {
                consistency.annotations.remove(&annotation_id);
            }
            _ => {}
        }

        consistency.version += 1;
        consistency.seen_op_ids.insert(op_id.clone());
        consistency.seen_op_order.push_back(op_id.clone());
        while consistency.seen_op_order.len() > MAX_SEEN_OP_IDS {
            if let Some(evicted) = consistency.seen_op_order.pop_front() {
                consistency.seen_op_ids.remove(&evicted);
            }
        }

        json!({
            "type": "edit",
            "op": op,
            "annotationId": annotation_id,
            "annotation": payload.get("annotation").cloned(),
            "clientId": client_id,
            "opId": op_id,
            "version": consistency.version,
            "timestamp": chrono::Utc::now().to_rfc3339(),
        })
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

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::RoomState;

    #[tokio::test]
    async fn duplicate_operations_are_ignored() {
        let room = RoomState::new();
        let op = json!({
            "op": "create",
            "annotationId": "h1",
            "annotation": { "id": "h1", "type": "highlight" },
            "opId": "op-1",
            "baseVersion": 0
        });

        let first = room.apply_edit("client-a", &op).await;
        let second = room.apply_edit("client-a", &op).await;

        assert_eq!(first.get("type").and_then(|v| v.as_str()), Some("edit"));
        assert_eq!(second.get("event").and_then(|v| v.as_str()), Some("duplicate-op"));
    }

    #[tokio::test]
    async fn stale_base_version_returns_conflict() {
        let room = RoomState::new();
        let create = json!({
            "op": "create",
            "annotationId": "h1",
            "annotation": { "id": "h1", "type": "highlight" },
            "opId": "op-1",
            "baseVersion": 0
        });
        let _ = room.apply_edit("client-a", &create).await;

        let stale_update = json!({
            "op": "update",
            "annotationId": "h1",
            "annotation": { "id": "h1", "type": "highlight", "color": "pink" },
            "opId": "op-2",
            "baseVersion": 0
        });
        let res = room.apply_edit("client-b", &stale_update).await;

        assert_eq!(res.get("event").and_then(|v| v.as_str()), Some("conflict"));
        assert_eq!(res.get("serverVersion").and_then(|v| v.as_u64()), Some(1));
    }

    #[tokio::test]
    async fn snapshot_supports_reconnect_resync() {
        let room = RoomState::new();
        let create = json!({
            "op": "create",
            "annotationId": "h9",
            "annotation": { "id": "h9", "type": "highlight" },
            "opId": "op-9",
            "baseVersion": 0
        });
        let _ = room.apply_edit("client-a", &create).await;

        let snapshot = room.snapshot().await;
        let version = snapshot.get("version").and_then(|v| v.as_u64());
        let annotations = snapshot
            .get("annotations")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();

        assert_eq!(version, Some(1));
        assert_eq!(annotations.len(), 1);
    }
}
