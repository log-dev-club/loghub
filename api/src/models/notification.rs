//! 내 활동 알림 DTO (내 글에 댓글, 내 댓글에 답글, 나를 @멘션).

use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use time::OffsetDateTime;

use super::user::Author;

#[derive(Debug, FromRow)]
pub struct NotificationRow {
    pub id: i64,
    pub kind: String,
    pub post_id: i64,
    pub post_title: String,
    pub comment_id: i64,
    pub comment_content: String,
    pub created_at: OffsetDateTime,
    pub read_at: Option<OffsetDateTime>,
    pub actor_nickname: String,
    pub actor_avatar_url: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationDto {
    pub id: i64,
    /// `comment` / `reply` / `mention`
    pub kind: String,
    pub actor: Author,
    pub post_id: i64,
    pub post_title: String,
    pub comment_id: i64,
    /// 댓글 앞부분 (최대 80자)
    pub excerpt: String,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    pub read: bool,
}

/// GET /api/notifications 쿼리
#[derive(Debug, Default, Deserialize)]
pub struct NotificationListQuery {
    /// 기본 20, 최대 50
    pub limit: Option<i64>,
}

/// GET /api/notifications/unread-count 응답
#[derive(Debug, Serialize)]
pub struct UnreadCount {
    pub count: i64,
}
