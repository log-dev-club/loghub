//! 내 활동 알림. 댓글이 저장될 때 만들고, 받는 사람만 조회·읽음 처리할 수 있다.
//!
//! - comment: 내 글에 누가 댓글(답글 포함)을 달았을 때 → 글 작성자
//! - reply:   내 댓글에 누가 답글을 달았을 때 → 답글을 단 바로 그 댓글의 작성자
//! - mention: 댓글 본문에서 `@닉네임` 으로 불렸을 때 → 그 사용자
//!
//! 한 댓글로 한 사람에게 알림은 하나만 보낸다 (우선순위: reply > mention > comment).
//! 자기 자신에게는 보내지 않는다. 익명 건의함은 익명성을 위해 알림을 만들지 않는다.

use std::collections::HashMap;

use sqlx::PgPool;

use super::posts;
use crate::{
    error::AppError,
    models::{
        notification::{NotificationDto, NotificationRow},
        user::Author,
    },
};

/// 한 댓글에서 알림을 보낼 최대 멘션 수 (도배 방지)
const MENTION_MAX: usize = 10;
/// 닉네임 규칙(2~20자)과 같게 맞춘다
const NICKNAME_MIN: usize = 2;
const NICKNAME_MAX: usize = 20;
/// 알림에 보여 줄 댓글 앞부분 길이
const EXCERPT_LEN: usize = 80;
/// 읽은 알림은 이 기간이 지나면 정리한다
const READ_RETENTION_DAYS: i32 = 90;
const LIST_DEFAULT: i64 = 20;
const LIST_MAX: i64 = 50;

fn is_nickname_char(c: char) -> bool {
    c.is_alphabetic() || c.is_numeric() || c == '_' || c == '-'
}

/// 댓글 본문에서 `@닉네임` 을 뽑는다 (중복 제거, 등장 순서 유지).
/// 팀원 참고: 프론트엔드 `frontend/src/utils/mention.ts` 의 MENTION_PATTERN 과 같은 규칙이다.
/// 한쪽을 바꾸면 다른 쪽도 함께 바꾼다.
/// - `@` 바로 앞이 닉네임 글자(문자·숫자·_·-)면 멘션이 아니다 (예: 이메일 a@b.com)
/// - `@` 뒤의 닉네임 글자를 최대 20자까지 읽고, 2자 미만이면 멘션이 아니다
pub(crate) fn extract_mentions(content: &str) -> Vec<String> {
    let chars: Vec<char> = content.chars().collect();
    let mut out: Vec<String> = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        let preceded_by_name = i > 0 && is_nickname_char(chars[i - 1]);
        if chars[i] == '@' && !preceded_by_name {
            let name: String = chars[i + 1..]
                .iter()
                .take_while(|c| is_nickname_char(**c))
                .take(NICKNAME_MAX)
                .collect();
            let len = name.chars().count();
            if len >= NICKNAME_MIN {
                if !out.contains(&name) {
                    out.push(name);
                }
                i += 1 + len;
                continue;
            }
        }
        i += 1;
    }
    out
}

/// 알림 종류 우선순위 (높을수록 우선)
fn priority(kind: &str) -> u8 {
    match kind {
        "reply" => 3,
        "mention" => 2,
        _ => 1,
    }
}

/// 받는 사람마다 가장 우선순위가 높은 알림 하나만 남긴다. 댓글을 쓴 사람 본인은 뺀다
fn pick_recipients(
    actor_id: i64,
    candidates: &[(i64, &'static str)],
) -> HashMap<i64, &'static str> {
    let mut picked: HashMap<i64, &'static str> = HashMap::new();
    for &(user_id, kind) in candidates {
        if user_id == actor_id {
            continue;
        }
        let entry = picked.entry(user_id).or_insert(kind);
        if priority(kind) > priority(entry) {
            *entry = kind;
        }
    }
    picked
}

/// 댓글이 저장된 직후 호출한다. `replied_to` 는 사용자가 답글을 단 바로 그 댓글 id
/// (서버는 답글을 최상위 댓글 아래에 붙이지만, 알림은 실제로 답한 댓글의 작성자에게 보낸다).
pub async fn on_comment_created(
    pool: &PgPool,
    comment_id: i64,
    post_id: i64,
    actor_id: i64,
    replied_to: Option<i64>,
    content: &str,
) -> Result<(), AppError> {
    let mut candidates: Vec<(i64, &'static str)> = Vec::new();

    candidates.push((posts::owner_id(pool, post_id).await?, "comment"));

    if let Some(parent_id) = replied_to {
        let parent_author: Option<(i64,)> =
            sqlx::query_as("SELECT user_id FROM comments WHERE id = $1")
                .bind(parent_id)
                .fetch_optional(pool)
                .await?;
        if let Some((user_id,)) = parent_author {
            candidates.push((user_id, "reply"));
        }
    }

    let mut names = extract_mentions(content);
    names.truncate(MENTION_MAX);
    if !names.is_empty() {
        let mentioned: Vec<(i64,)> =
            sqlx::query_as("SELECT id FROM users WHERE nickname = ANY($1)")
                .bind(&names)
                .fetch_all(pool)
                .await?;
        candidates.extend(mentioned.into_iter().map(|(id,)| (id, "mention")));
    }

    let recipients = pick_recipients(actor_id, &candidates);
    if recipients.is_empty() {
        return Ok(());
    }
    let mut tx = pool.begin().await?;
    for (user_id, kind) in recipients {
        sqlx::query(
            "INSERT INTO notifications (user_id, actor_id, kind, post_id, comment_id) \
             VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, comment_id) DO NOTHING",
        )
        .bind(user_id)
        .bind(actor_id)
        .bind(kind)
        .bind(post_id)
        .bind(comment_id)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;
    Ok(())
}

fn excerpt(content: &str) -> String {
    let flat = content.split_whitespace().collect::<Vec<_>>().join(" ");
    if flat.chars().count() > EXCERPT_LEN {
        format!("{}…", flat.chars().take(EXCERPT_LEN).collect::<String>())
    } else {
        flat
    }
}

/// GET /api/notifications — 최신순. 오래된 읽은 알림은 이때 정리한다
pub async fn list(
    pool: &PgPool,
    user_id: i64,
    limit: Option<i64>,
) -> Result<Vec<NotificationDto>, AppError> {
    sqlx::query(
        "DELETE FROM notifications WHERE user_id = $1 \
         AND read_at < now() - make_interval(days => $2)",
    )
    .bind(user_id)
    .bind(READ_RETENTION_DAYS)
    .execute(pool)
    .await?;

    let limit = limit.unwrap_or(LIST_DEFAULT).clamp(1, LIST_MAX);
    let rows = sqlx::query_as::<_, NotificationRow>(
        "SELECT n.id, n.kind, n.post_id, p.title AS post_title, n.comment_id, \
                c.content AS comment_content, n.created_at, n.read_at, \
                a.nickname AS actor_nickname, a.avatar_url AS actor_avatar_url \
         FROM notifications n \
         JOIN posts p ON p.id = n.post_id \
         JOIN comments c ON c.id = n.comment_id \
         JOIN users a ON a.id = n.actor_id \
         WHERE n.user_id = $1 \
         ORDER BY n.created_at DESC, n.id DESC LIMIT $2",
    )
    .bind(user_id)
    .bind(limit)
    .fetch_all(pool)
    .await?;

    Ok(rows
        .into_iter()
        .map(|r| NotificationDto {
            id: r.id,
            kind: r.kind,
            actor: Author {
                nickname: r.actor_nickname,
                avatar_url: r.actor_avatar_url,
            },
            post_id: r.post_id,
            post_title: r.post_title,
            comment_id: r.comment_id,
            excerpt: excerpt(&r.comment_content),
            created_at: r.created_at,
            read: r.read_at.is_some(),
        })
        .collect())
}

/// GET /api/notifications/unread-count
pub async fn unread_count(pool: &PgPool, user_id: i64) -> Result<i64, AppError> {
    let (count,): (i64,) =
        sqlx::query_as("SELECT count(*) FROM notifications WHERE user_id = $1 AND read_at IS NULL")
            .bind(user_id)
            .fetch_one(pool)
            .await?;
    Ok(count)
}

/// POST /api/notifications/{id}/read — 내 알림만. 남의 알림이나 없는 알림은 404
pub async fn mark_read(pool: &PgPool, user_id: i64, id: i64) -> Result<(), AppError> {
    let result = sqlx::query(
        "UPDATE notifications SET read_at = COALESCE(read_at, now()) \
         WHERE id = $1 AND user_id = $2",
    )
    .bind(id)
    .bind(user_id)
    .execute(pool)
    .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::not_found("알림을 찾을 수 없습니다"));
    }
    Ok(())
}

/// POST /api/notifications/read-all
pub async fn mark_all_read(pool: &PgPool, user_id: i64) -> Result<(), AppError> {
    sqlx::query("UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL")
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_mentions_like_frontend_rule() {
        assert_eq!(extract_mentions("@mina 확인 부탁"), vec!["mina"]);
        assert_eq!(
            extract_mentions("안녕 @jun, @seo_1 @jun"),
            vec!["jun", "seo_1"]
        );
        // 한글 닉네임
        assert_eq!(extract_mentions("@김양민 님"), vec!["김양민"]);
        // 이메일처럼 앞에 글자가 붙은 @ 는 멘션이 아니다
        assert!(extract_mentions("a@bc.com 으로 보내요").is_empty());
        // 1글자는 닉네임 규칙(2자 이상)에 맞지 않는다
        assert!(extract_mentions("@a 그리고 @").is_empty());
        // 최대 20자까지만 읽는다 (프론트 정규식 {2,20} 과 같음)
        let long = format!("@{}", "a".repeat(25));
        assert_eq!(extract_mentions(&long), vec!["a".repeat(20)]);
    }

    #[test]
    fn picks_one_notification_per_recipient_by_priority() {
        // 글 작성자(1)가 내가 답한 댓글의 작성자이기도 하고 멘션도 됐다 → reply 하나
        let picked = pick_recipients(
            9,
            &[(1, "comment"), (1, "mention"), (1, "reply"), (2, "mention")],
        );
        assert_eq!(picked.get(&1), Some(&"reply"));
        assert_eq!(picked.get(&2), Some(&"mention"));
        assert_eq!(picked.len(), 2);
    }

    #[test]
    fn never_notifies_the_comment_author() {
        let picked = pick_recipients(1, &[(1, "comment"), (1, "mention"), (2, "reply")]);
        assert!(!picked.contains_key(&1));
        assert_eq!(picked.get(&2), Some(&"reply"));
    }

    #[test]
    fn excerpt_flattens_and_truncates() {
        assert_eq!(excerpt("줄\n바꿈   공백"), "줄 바꿈 공백");
        let long = "가".repeat(100);
        assert_eq!(excerpt(&long).chars().count(), EXCERPT_LEN + 1);
    }
}
