import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications'
import { formatDateTime } from '../utils/formatDate'
import type { AppNotification } from '../types'
import './NotificationBell.css'

/** 탭이 열려 있는 동안 안 읽은 알림 수를 다시 확인하는 주기 */
const POLL_MS = 60_000

const MESSAGE: Record<AppNotification['kind'], string> = {
  comment: '님이 내 글에 댓글을 남겼어요',
  reply: '님이 내 댓글에 답글을 남겼어요',
  mention: '님이 나를 언급했어요',
}

/** 헤더의 알림 종(로그인 사용자만). 내 글에 댓글·내 댓글에 답글·나를 @멘션한 댓글을 모아 보여 준다 */
function NotificationBell() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const refreshCount = useCallback(() => {
    fetchUnreadCount()
      .then(setUnread)
      .catch(() => {
        // 실패하면 다음 확인 때 다시 시도한다
      })
  }, [])

  // 페이지를 옮길 때마다, 그리고 탭이 보이는 동안 주기적으로 확인한다
  useEffect(() => {
    refreshCount()
  }, [pathname, refreshCount])

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshCount()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshCount()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refreshCount])

  // 바깥을 누르거나 Esc 를 누르면 닫는다
  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) {
      setError(null)
      fetchNotifications()
        .then((list) => {
          setItems(list)
          setUnread(list.filter((n) => !n.read).length)
        })
        .catch((err: Error) => setError(err.message))
    }
  }

  const openItem = (item: AppNotification) => {
    setOpen(false)
    if (!item.read) {
      setItems((prev) => prev?.map((n) => (n.id === item.id ? { ...n, read: true } : n)) ?? prev)
      setUnread((count) => Math.max(0, count - 1))
      markNotificationRead(item.id).catch(() => refreshCount())
    }
    navigate(`/posts/${item.postId}`)
  }

  const readAll = () => {
    setItems((prev) => prev?.map((n) => ({ ...n, read: true })) ?? prev)
    setUnread(0)
    markAllNotificationsRead().catch(() => refreshCount())
  }

  return (
    <div className="notification-bell" ref={rootRef}>
      <button
        type="button"
        className="notification-bell__button"
        aria-label={unread > 0 ? `알림 ${unread}개 안 읽음` : '알림'}
        aria-expanded={open}
        onClick={toggle}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3a1.5 1.5 0 0 0-3 0v1.16A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z"
          />
        </svg>
        {unread > 0 && (
          <span className="notification-bell__badge">{unread > 99 ? '99+' : unread}</span>
        )}
      </button>

      {open && (
        <div className="notification-bell__panel" role="dialog" aria-label="알림">
          <div className="notification-bell__head">
            <strong>알림</strong>
            <button
              type="button"
              onClick={readAll}
              disabled={!items?.some((n) => !n.read)}
            >
              모두 읽음
            </button>
          </div>
          {error ? (
            <p className="notification-bell__empty">{error}</p>
          ) : items === null ? (
            <p className="notification-bell__empty">불러오는 중...</p>
          ) : items.length === 0 ? (
            <p className="notification-bell__empty">
              아직 알림이 없어요. 내 글에 댓글이나 답글, 멘션이 달리면 여기 보여요.
            </p>
          ) : (
            <ul className="notification-bell__list">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`notification-bell__item ${item.read ? '' : 'is-unread'}`}
                    onClick={() => openItem(item)}
                  >
                    <span className="notification-bell__message">
                      <strong>{item.actor.nickname}</strong>
                      {MESSAGE[item.kind]}
                    </span>
                    <span className="notification-bell__excerpt">“{item.excerpt}”</span>
                    <span className="notification-bell__meta">
                      {item.postTitle} · {formatDateTime(item.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default NotificationBell
