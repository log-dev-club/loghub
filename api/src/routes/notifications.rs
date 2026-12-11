use axum::{
    Router,
    routing::{get, post},
};

use crate::{handlers::notifications, state::AppState};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/notifications", get(notifications::list))
        .route(
            "/api/notifications/unread-count",
            get(notifications::unread_count),
        )
        .route(
            "/api/notifications/read-all",
            post(notifications::mark_all_read),
        )
        .route(
            "/api/notifications/{id}/read",
            post(notifications::mark_read),
        )
}
