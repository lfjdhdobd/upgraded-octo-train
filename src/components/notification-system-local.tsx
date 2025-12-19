import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Button } from './ui/button'

import { Bell, X, AlertTriangle, Info, CheckCircle, Clock, Calendar, ArrowUpCircle } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { toast } from 'sonner'

interface Notification {
  id: string
  type: string
  title: string
  message: string
  timestamp: string // DB: created_at
  read: boolean
  link?: string
  // Derived for UI
  priority?: 'low' | 'medium' | 'high' | 'critical'
}

interface NotificationSystemProps {
  userId: string
}

export function NotificationSystemLocal({ userId }: NotificationSystemProps) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const [loading, setLoading] = useState(true)

  // 1. Fetch Initial Notifications
  useEffect(() => {
    if (!userId) return

    const fetchNotifications = async () => {
      try {
        setLoading(true)
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(50)

        if (error) throw error

        if (data) {
          const mapped = data.map(mapDbToUi)
          setNotifications(mapped)
          setUnreadCount(mapped.filter(n => !n.read).length)
        }
      } catch (err) {
        console.error('Error fetching notifications:', err)
        // Fallback to local storage ONLY if server fails completely?
        // For now, simpler to show error or empty state to avoid "ghost" data.
      } finally {
        setLoading(false)
      }
    }

    fetchNotifications()

    // 2. Real-time Subscription
    const channel = supabase
      .channel('public:notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          console.log('🔔 New Notification received:', payload)
          const newNotif = mapDbToUi(payload.new)

          setNotifications(prev => [newNotif, ...prev])
          setUnreadCount(prev => prev + 1)

          // Toast for immediate visibility
          toast(newNotif.title, {
            description: newNotif.message,
            icon: HelperIcon(newNotif.type),
            duration: 5000,
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  // Helper: Mapper
  const mapDbToUi = (dbItem: any): Notification => {
    let priority: Notification['priority'] = 'low'
    if (dbItem.type === 'incident_created') priority = 'high'
    if (dbItem.type === 'escalation') priority = 'critical'
    if (dbItem.type === 'status_change') priority = 'medium'

    return {
      id: dbItem.id,
      type: dbItem.type,
      title: dbItem.title,
      message: dbItem.message,
      timestamp: dbItem.created_at,
      read: dbItem.read,
      link: dbItem.link,
      priority
    }
  }

  const markAsRead = async (id: string) => {
    // Optimistic Update
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    setUnreadCount(prev => Math.max(0, prev - 1))

    try {
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', id)
    } catch (err) {
      console.error('Error marking read:', err)
    }
  }

  const markAllAsRead = async () => {
    // Optimistic
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    setUnreadCount(0)

    try {
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .eq('read', false)
    } catch (err) {
      console.error('Error marking all read:', err)
    }
  }

  const deleteNotification = async (id: string) => {
    // Optimistic
    setNotifications(prev => prev.filter(n => n.id !== id))

    const wasUnread = notifications.find(n => n.id === id)?.read === false
    if (wasUnread) setUnreadCount(prev => Math.max(0, prev - 1))

    try {
      const { error } = await supabase.from('notifications').delete().eq('id', id)
      if (error) {
        console.error("Supabase error deleting notification:", error)
        throw error
      }
    } catch (err) {
      console.error("Error deleting notification:", err)
      toast.error("Erreur lors de la suppression")
      // Revert optimistic update?
      setNotifications(prev => [...prev, notifications.find(n => n.id === id)!].filter(Boolean))
    }
  }

  const HelperIcon = (type: string) => {
    switch (type) {
      case 'incident_created': return <AlertTriangle className="h-4 w-4" />
      case 'status_change': return <CheckCircle className="h-4 w-4" />
      case 'escalation': return <ArrowUpCircle className="h-4 w-4" />
      default: return <Info className="h-4 w-4" />
    }
  }

  const getPriorityColor = (priority: string = 'low') => {
    switch (priority) {
      case 'critical': return 'border-red-500 bg-red-50'
      case 'high': return 'border-orange-500 bg-orange-50'
      case 'medium': return 'border-yellow-500 bg-yellow-50'
      case 'low': return 'border-blue-500 bg-blue-50'
      default: return 'border-gray-500 bg-gray-50'
    }
  }

  const formatTime = (timestamp: string) => {
    if (!timestamp) return ''
    const now = new Date()
    const time = new Date(timestamp)
    const diff = now.getTime() - time.getTime()

    const minutes = Math.floor(diff / (1000 * 60))
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (minutes < 1) return 'À l\'instant'
    if (minutes < 60) return `Il y a ${minutes}m`
    if (hours < 24) return `Il y a ${hours}h`
    return `Il y a ${days}j`
  }

  const displayedNotifications = showAll ? notifications : notifications.slice(0, 5)

  // --- RENDER ---
  if (loading && notifications.length === 0) {
    return (
      <Card>
        <CardHeader><CardTitle>Notifications...</CardTitle></CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="h-5 w-5" />
            <CardTitle>Notifications</CardTitle>
            {unreadCount > 0 && (
              <Badge className="bg-red-500 text-white">
                {unreadCount}
              </Badge>
            )}
          </div>
          <div className="flex items-center space-x-2">
            {unreadCount > 0 && (
              <Button variant="outline" size="sm" onClick={markAllAsRead}>
                Tout marquer lu
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {notifications.length === 0 ? (
          <div className="text-center py-8">
            <Bell className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Aucune Notification</h3>
            <p className="text-gray-600">Vous êtes à jour !</p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayedNotifications.map((notification) => (
              <div
                key={notification.id}
                className={`border rounded-lg p-4 ${getPriorityColor(notification.priority)} ${!notification.read ? 'border-l-4 shadow-sm' : 'border-l-2 opacity-75'
                  } transition-all duration-200`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      {HelperIcon(notification.type)}
                      <h4 className={`font-medium ${!notification.read ? 'text-gray-900' : 'text-gray-600'}`}>
                        {notification.title}
                      </h4>
                      {notification.priority === 'critical' && (
                        <Badge className="bg-red-500 text-white animate-pulse">
                          URGENT
                        </Badge>
                      )}
                    </div>
                    <p className={`text-sm ${!notification.read ? 'text-gray-800' : 'text-gray-600'} mb-2`}>
                      {notification.message}
                    </p>
                    <div className="flex items-center space-x-4 text-xs text-gray-500">
                      <span className="flex items-center">
                        <Clock className="h-3 w-3 mr-1" />
                        {formatTime(notification.timestamp)}
                      </span>
                      {!notification.read && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-auto p-0 text-blue-600 hover:text-blue-800 font-medium"
                          onClick={() => markAsRead(notification.id)}
                        >
                          Marquer comme lu
                        </Button>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteNotification(notification.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}

            {notifications.length > 5 && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setShowAll(!showAll)}
              >
                {showAll ? 'Voir moins' : `Voir tout (${notifications.length})`}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}