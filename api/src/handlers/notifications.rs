//! 내 활동 알림 핸들러. 모두 로그인 필요, 본인 알림만 다룬다.

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};

use crate::{
    error::AppError,
    extract::CurrentUser,
    models::notification::{NotificationDto, NotificationListQuery, UnreadCount},
    services,
    state::AppState,
};

/// GET /api/notifications?limit=
pub async fn list(
    State(state): State<AppState>,
    CurrentUser(user): CurrentUser,
    Query(query): Query<NotificationListQuery>,
) -> Result<Json<Vec<NotificationDto>>, AppError> {
    Ok(Json(
        services::notifications::list(&state.pool, user.id, query.limit).await?,
    ))
}

/// GET /api/notifications/unread-count
pub async fn unread_count(
    State(state): State<AppState>,
    CurrentUser(user): CurrentUser,
) -> Result<Json<UnreadCount>, AppError> {
    let count = services::notifications::unread_count(&state.pool, user.id).await?;
    Ok(Json(UnreadCount { count }))
}

/// POST /api/notifications/{id}/read
pub async fn mark_read(
    State(state): State<AppState>,
    CurrentUser(user): CurrentUser,
    Path(id): Path<i64>,
) -> Result<StatusCode, AppError> {
    services::notifications::mark_read(&state.pool, user.id, id).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// POST /api/notifications/read-all
pub async fn mark_all_read(
    State(state): State<AppState>,
    CurrentUser(user): CurrentUser,
) -> Result<StatusCode, AppError> {
    services::notifications::mark_all_read(&state.pool, user.id).await?;
    Ok(StatusCode::NO_CONTENT)
}
