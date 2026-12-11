-- 내 활동 알림: 내 글에 댓글, 내 댓글에 답글, 나를 @멘션한 댓글.
-- 댓글·게시물·사용자가 삭제되면 관련 알림도 함께 지워진다 (ON DELETE CASCADE).
-- 익명 건의함은 익명성을 위해 알림을 만들지 않는다.
CREATE TABLE notifications (
    id         BIGSERIAL PRIMARY KEY,
    -- 알림을 받는 사람
    user_id    BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- 댓글을 쓴 사람
    actor_id   BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- comment(내 글에 댓글) / reply(내 댓글에 답글) / mention(나를 언급)
    kind       TEXT NOT NULL CHECK (kind IN ('comment', 'reply', 'mention')),
    post_id    BIGINT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
    comment_id BIGINT NOT NULL REFERENCES comments (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at    TIMESTAMPTZ,
    -- 한 댓글로 한 사람에게 알림은 하나만 (답글이면서 멘션이어도 하나)
    UNIQUE (user_id, comment_id)
);

CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications (user_id) WHERE read_at IS NULL;
