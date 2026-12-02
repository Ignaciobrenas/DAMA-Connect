import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  ExternalLink,
  MessageSquare,
  TrendingUp,
  AlertTriangle,
  FileText,
  Tag,
  Headphones,
  DollarSign,
  Layers,
  Sparkles,
  Inbox,
  Filter,
  Zap,
  X,
} from 'lucide-react';
import { useTranslation } from '../../context/LanguageContext';
import { api } from '../../services/api';
import { wsClient } from '../../services/websocket';
import { soundService } from '../../services/sound';
import { AnimatedIcon } from '../ui/AnimatedIcon';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  desc?: string;
  type: string;
  priority?: string;
  actionUrl?: string;
  read: boolean;
  unread?: boolean;
  createdAt: string;
  time?: string;
}

export const NotificationCenter: React.FC = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeTab, setActiveTab] = useState<'unread' | 'all'>('unread');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch notifications from server
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await api.get('/notifications', {
        params: { limit: 50 },
      });
      if (res.success && res.data) {
        const mapped = res.data.map((n: any) => ({
          ...n,
          desc: n.message,
          unread: !n.read,
        }));
        setNotifications(mapped);
        setUnreadCount(res.unreadCount || mapped.filter((n: any) => !n.read).length);
      }
    } catch {
      // Fallback gracefully without interrupting user workflow
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  // Listen for real-time WebSocket notifications & event triggers
  useEffect(() => {
    const unsubNewNotif = wsClient.on('notification:new', (notif: any) => {
      const item: NotificationItem = {
        id: notif.id || String(Date.now()),
        title: notif.title || t('notifications.newAlert'),
        message: notif.message || notif.desc || '',
        desc: notif.message || notif.desc || '',
        type: notif.type || 'info',
        priority: notif.priority || 'normal',
        actionUrl: notif.actionUrl,
        read: false,
        unread: true,
        createdAt: notif.createdAt || new Date().toISOString(),
      };

      setNotifications((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
      setUnreadCount((c) => c + 1);

      if (notif.priority === 'urgent' || notif.type === 'stock') {
        soundService.playAlertSound();
      } else if (notif.type === 'deal' || notif.type === 'quote') {
        soundService.playSuccessChime();
      } else {
        soundService.playMessageChime();
      }
    });

    const unsubTicketCreated = wsClient.on('ticket:created', () => {
      soundService.playMessageChime();
    });

    const unsubQuoteConverted = wsClient.on('quote:converted', () => {
      soundService.playCompleteSound();
    });

    return () => {
      unsubNewNotif();
      unsubTicketCreated();
      unsubQuoteConverted();
    };
  }, [t]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Mark single notification as read & navigate to destination
  const handleNotificationClick = async (notif: NotificationItem) => {
    if (!notif.read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true, unread: false } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      api.patch(`/notifications/${notif.id}/read`).catch(() => {});
    }

    setIsOpen(false);

    if (notif.actionUrl) {
      window.history.pushState({}, '', notif.actionUrl);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  // Mark all notifications as read
  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true, unread: false })));
    setUnreadCount(0);
    try {
      await api.patch('/notifications/read-all');
    } catch {}
  };

  // Delete single notification
  const handleDeleteNotification = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const target = notifications.find((n) => n.id === id);
    if (target && !target.read) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await api.delete(`/notifications/${id}`);
    } catch {}
  };

  // Clear all read notifications
  const handleClearRead = async () => {
    setNotifications((prev) => prev.filter((n) => !n.read));
    try {
      await api.delete('/notifications/clear-read');
    } catch {}
  };

  // Format relative time helper
  const formatTime = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return t('notifications.justNow');
      if (diffMins < 60) return `${diffMins}m`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d`;
    } catch {
      return '';
    }
  };

  // Filtered notifications list
  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === 'unread' && n.read) return false;
    if (typeFilter !== 'all' && n.type !== typeFilter) return false;
    return true;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'task':
        return <Layers className="w-3.5 h-3.5 text-blue-500" />;
      case 'ticket':
        return <Headphones className="w-3.5 h-3.5 text-blue-500" />;
      case 'invoice':
      case 'quote':
        return <FileText className="w-3.5 h-3.5 text-emerald-500" />;
      case 'deal':
      case 'lead':
        return <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />;
      case 'stock':
        return <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />;
      case 'chat':
        return <MessageSquare className="w-3.5 h-3.5 text-sky-500" />;
      default:
        return <Sparkles className="w-3.5 h-3.5 text-violet-500" />;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Glass Bell Trigger Button aligned inside Navbar Dock */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) fetchNotifications();
        }}
        aria-label={t('notifications.title', 'Notificaciones')}
        className="relative w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 transition-colors focus:outline-none cursor-pointer"
        title={t('notifications.title', 'Notificaciones')}
      >
        {unreadCount > 0 ? (
          <AnimatedIcon animation="shake">
            <Bell className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" />
          </AnimatedIcon>
        ) : (
          <Bell className="w-3.5 h-3.5" />
        )}
        <span
          aria-hidden="true"
          className={`absolute top-1 right-1 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] ring-2 ring-white/80 dark:ring-[#0A1730] ${
            unreadCount > 0 ? 'w-2 h-2 animate-pulse' : 'w-1.5 h-1.5 opacity-80'
          }`}
        />
      </button>

      {/* Notifications Stay at the Top: Top-Right Dropdown mounted directly on document.body */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <>
                {/* Backdrop Blur Layer */}
                <div
                  className="fixed inset-0 z-40 bg-[#0A1730]/35 backdrop-blur-xs"
                  onClick={() => setIsOpen(false)}
                />

                {/* Centered Notification Modal per AGENTS.md Rule 3 */}
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 m-auto pointer-events-none">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -8 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    className="pointer-events-auto m-auto w-[calc(100vw-1rem)] sm:w-[460px] max-w-lg glass-modal rounded-2xl flex flex-col overflow-hidden max-h-[84vh]"
                  >
                    {/* Header */}
                    <div className="p-4 sm:p-5 border-b border-[var(--glass-divider)] bg-[#0F2D6B]/[0.03] dark:bg-white/5">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-xl brand-solid-gradient text-white flex items-center justify-center shrink-0 shadow-brand">
                            <Bell className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <h3 className="font-display text-sm font-bold text-[#0A1730] dark:text-[#F8FAFC] tracking-tight">
                                {t('notifications.title', 'Centro de Notificaciones')}
                              </h3>
                              {unreadCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#1E3A8A]/12 text-[#0F2D6B] dark:bg-[#3B82F6]/22 dark:text-[#93C5FD]">
                                  {unreadCount}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              Eventos del sistema en tiempo real desde PostgreSQL
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1">
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={handleMarkAllAsRead}
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-[#1E3A8A] dark:text-[#60A5FA] hover:bg-[#1E3A8A]/10 dark:hover:bg-white/10 rounded-xl transition flex items-center space-x-1 cursor-pointer"
                              title={t('notifications.markAllRead')}
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{t('notifications.markAllRead')}</span>
                            </button>
                          )}
                          {notifications.some((n) => n.read) && (
                            <button
                              type="button"
                              onClick={handleClearRead}
                              className="p-1.5 text-[#64748B] hover:text-rose-600 hover:bg-rose-500/10 rounded-xl transition cursor-pointer"
                              title={t('notifications.clearRead')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="p-1.5 text-[#64748B] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 rounded-xl transition ml-1 cursor-pointer"
                            aria-label={t('close')}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Tabs & Category Filter Controls */}
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex p-0.5 glass-soft rounded-xl text-xs">
                            <button
                              type="button"
                              onClick={() => setActiveTab('unread')}
                              className={`px-3 py-1 rounded-lg font-semibold text-[11px] transition cursor-pointer ${
                                activeTab === 'unread'
                                  ? 'brand-solid-gradient text-white shadow-xs'
                                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white'
                              }`}
                            >
                              {t('notifications.tabUnread')} {unreadCount > 0 && `(${unreadCount})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveTab('all')}
                              className={`px-3 py-1 rounded-lg font-semibold text-[11px] transition cursor-pointer ${
                                activeTab === 'all'
                                  ? 'brand-solid-gradient text-white shadow-xs'
                                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white'
                              }`}
                            >
                              {t('notifications.tabAll')} ({notifications.length})
                            </button>
                          </div>

                          <div className="flex items-center space-x-1.5 px-2.5 py-1 glass-soft rounded-xl text-xs">
                            <Filter className="w-3 h-3 text-[#1E3A8A] dark:text-[#60A5FA] shrink-0" />
                            <select
                              value={typeFilter}
                              onChange={(e) => setTypeFilter(e.target.value)}
                              className="text-[11px] font-semibold bg-transparent border-none text-[#0A1730] dark:text-[#F8FAFC] focus:outline-none cursor-pointer"
                            >
                              <option value="all">{t('notifications.filterAll')}</option>
                              <option value="task">Tareas</option>
                              <option value="ticket">{t('notifications.filterTickets')}</option>
                              <option value="invoice">{t('notifications.filterInvoices')}</option>
                              <option value="quote">{t('notifications.filterQuotes')}</option>
                              <option value="deal">{t('notifications.filterDeals')}</option>
                              <option value="stock">{t('notifications.filterStock')}</option>
                            </select>
                          </div>
                        </div>

                        {/* Clean Category Pills */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { id: 'all', label: t('notifications.filterAll') },
                            { id: 'task', label: 'Tareas' },
                            { id: 'ticket', label: t('notifications.filterTickets') },
                            { id: 'invoice', label: t('notifications.filterInvoices') },
                            { id: 'deal', label: t('notifications.filterDeals') },
                            { id: 'stock', label: t('notifications.filterStock') },
                          ].map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setTypeFilter(cat.id)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition shrink-0 cursor-pointer ${
                                typeFilter === cat.id
                                  ? 'brand-solid-gradient text-white shadow-2xs'
                                  : 'glass-soft text-[#475569] dark:text-[#CBD5E1] hover:text-[#0A1730] dark:hover:text-white'
                              }`}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Notifications Scrollable List */}
                    <div className="overflow-y-auto flex-1 p-3 space-y-2 max-h-[380px]">
                      {filteredNotifications.length === 0 ? (
                        <div className="py-10 px-4 text-center">
                          <div className="w-11 h-11 rounded-xl glass-soft flex items-center justify-center mx-auto mb-2.5 text-[#64748B]">
                            <Inbox className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC]">
                            {activeTab === 'unread'
                              ? t('notifications.emptyUnread')
                              : t('notifications.emptyAll')}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                            {t('notifications.emptyDesc')}
                          </p>
                        </div>
                      ) : (
                        filteredNotifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => handleNotificationClick(n)}
                            className={`group relative p-3 rounded-xl text-xs transition cursor-pointer flex items-start space-x-3 ${
                              !n.read
                                ? 'bg-[#1E3A8A]/8 dark:bg-[#3B82F6]/16 hover:bg-[#1E3A8A]/12 dark:hover:bg-[#3B82F6]/24 border border-[#1E3A8A]/20 dark:border-[#60A5FA]/25'
                                : 'glass-soft hover:bg-white/85 dark:hover:bg-white/10'
                            }`}
                          >
                            <div className="mt-0.5 shrink-0 p-1.5 rounded-lg glass-card">
                              {getTypeIcon(n.type)}
                            </div>

                            <div className="flex-1 min-w-0 pr-7">
                              <div className="flex items-center space-x-1.5">
                                <span className="font-semibold text-[#0A1730] dark:text-[#F8FAFC] truncate">
                                  {n.title}
                                </span>
                                {!n.read && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5 line-clamp-2 leading-relaxed">
                                {n.message || n.desc}
                              </p>
                              <div className="flex items-center space-x-2 mt-1.5 font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                                <span>{formatTime(n.createdAt)}</span>
                                {n.actionUrl && (
                                  <span className="inline-flex items-center text-[#1E3A8A] dark:text-[#60A5FA] font-sans font-semibold">
                                    <ExternalLink className="w-2.5 h-2.5 mr-0.5" />
                                    {t('notifications.viewDetails')}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-label={t('common.delete', 'Eliminar')}
                              onClick={(e) => handleDeleteNotification(e, n.id)}
                              className="absolute top-2.5 right-2.5 opacity-60 sm:opacity-0 group-hover:opacity-100 p-1 text-[#64748B] hover:text-rose-600 rounded-lg transition cursor-pointer"
                              title={t('common.delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Footer */}
                    {notifications.length > 0 && (
                      <div className="px-4 py-2.5 border-t border-[var(--glass-divider)] bg-[#0F2D6B]/[0.03] dark:bg-white/5 flex items-center justify-between">
                        <span className="inline-flex items-center space-x-1.5 text-[10px] text-[#475569] dark:text-[#94A3B8]">
                          <Zap className="w-3 h-3 text-emerald-500" />
                          <span>{t('notifications.realtimeConnected')}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                          {notifications.length} en historial
                        </span>
                      </div>
                    )}
                  </motion.div>
                </div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
