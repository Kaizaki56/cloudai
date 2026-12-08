import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  NotificationActionsContext,
  NotificationItemsContext,
  NotificationType,
  SuccessNotification,
  ToastOptions
} from './NotificationContext';

const MAX_VISIBLE_TOASTS = 3;

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<SuccessNotification[]>([]);
  const nextId = useRef(0);
  const lastShownRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });

  const dismiss = useCallback((id: number) => {
    setNotifications(current => current.filter(notification => notification.id !== id));
  }, []);

  const show = useCallback((message: string, type: NotificationType = 'success', options?: ToastOptions) => {
    const key = `${type}:${options?.title || ''}:${message}`;
    const now = Date.now();
    // Avoid duplicate identical toasts within 800ms
    if (lastShownRef.current.key === key && now - lastShownRef.current.ts < 800) {
      return;
    }
    lastShownRef.current = { key, ts: now };

    const id = nextId.current++;
    setNotifications(current => {
      const next = [
        ...current,
        {
          id,
          message,
          type,
          title: options?.title,
          action: options?.action
        }
      ];
      return next.slice(-MAX_VISIBLE_TOASTS);
    });
  }, []);

  const showSuccess = useCallback((message: string, options?: ToastOptions) => show(message, 'success', options), [show]);
  const showError   = useCallback((message: string, options?: ToastOptions) => show(message, 'error', options),   [show]);
  const showInfo    = useCallback((message: string, options?: ToastOptions) => show(message, 'info', options),    [show]);
  const showShare   = useCallback((message: string, options?: ToastOptions) => show(message, 'share', options),   [show]);

  useEffect(() => {
    lastShownRef.current = { key: '', ts: 0 };
  }, []);

  return (
    <NotificationActionsContext.Provider value={{ showSuccess, showError, showInfo, showShare }}>
      <NotificationItemsContext.Provider value={{ notifications, dismiss }}>
        {children}
      </NotificationItemsContext.Provider>
    </NotificationActionsContext.Provider>
  );
};
