import { api } from './client'
import type { AppNotification } from '../types'

export const fetchNotifications = () => api<AppNotification[]>('/api/notifications')

export const fetchUnreadCount = () =>
  api<{ count: number }>('/api/notifications/unread-count').then((r) => r.count)

export const markNotificationRead = (id: number) =>
  api<void>(`/api/notifications/${id}/read`, { method: 'POST' })

export const markAllNotificationsRead = () =>
  api<void>('/api/notifications/read-all', { method: 'POST' })
