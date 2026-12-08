import { createContext, useContext } from 'react';

export type NotificationType = 'success' | 'error' | 'info' | 'share';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  title?: string;
  action?: ToastAction;
}

export interface SuccessNotification {
  id: number;
  message: string;
  type: NotificationType;
  title?: string;
  action?: ToastAction;
}

export const NotificationActionsContext = createContext<{
  showSuccess: (message: string, options?: ToastOptions) => void;
  showError: (message: string, options?: ToastOptions) => void;
  showInfo: (message: string, options?: ToastOptions) => void;
  showShare: (message: string, options?: ToastOptions) => void;
} | undefined>(undefined);

export const NotificationItemsContext = createContext<{
  notifications: SuccessNotification[];
  dismiss: (id: number) => void;
} | undefined>(undefined);

export const useNotifications = () => {
  const context = useContext(NotificationActionsContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

export const useNotificationItems = () => {
  const context = useContext(NotificationItemsContext);
  if (!context) {
    throw new Error('Notification viewport must be used within a NotificationProvider');
  }
  return context;
};
