import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Info, X, Share2, ExternalLink } from 'lucide-react';
import { useNotificationItems, NotificationType, ToastAction } from '@/context/NotificationContext';

const DEFAULT_DURATION = 4200; // ms
const ACTION_DURATION = 6000;  // ms

const toastConfig: Record<NotificationType, {
  icon: React.ReactNode;
  bar: string;
  iconWrap: string;
  border: string;
  title: string;
}> = {
  success: {
    icon:     <CheckCircle2 className="w-4.5 h-4.5" />,
    bar:      'bg-gradient-to-r from-emerald-500 to-teal-400',
    iconWrap: 'bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20',
    border:   'border-emerald-200/80 dark:border-emerald-800/60',
    title:    'text-emerald-700 dark:text-emerald-300',
  },
  error: {
    icon:     <XCircle className="w-4.5 h-4.5" />,
    bar:      'bg-gradient-to-r from-rose-500 to-pink-500',
    iconWrap: 'bg-rose-500/12 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/20',
    border:   'border-rose-200/80 dark:border-rose-800/60',
    title:    'text-rose-700 dark:text-rose-300',
  },
  info: {
    icon:     <Info className="w-4.5 h-4.5" />,
    bar:      'bg-gradient-to-r from-blue-500 to-sky-400',
    iconWrap: 'bg-blue-500/12 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/20',
    border:   'border-blue-200/80 dark:border-blue-800/60',
    title:    'text-blue-700 dark:text-blue-300',
  },
  share: {
    icon:     <Share2 className="w-4.5 h-4.5" />,
    bar:      'bg-gradient-to-r from-indigo-500 to-violet-500',
    iconWrap: 'bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-500/20',
    border:   'border-indigo-200/80 dark:border-indigo-800/60',
    title:    'text-indigo-700 dark:text-indigo-300',
  },
};

const typeLabel: Record<NotificationType, string> = {
  success: 'Done',
  error:   'Something went wrong',
  info:    'Heads up',
  share:   'File shared',
};

const Toast: React.FC<{
  id: number;
  message: string;
  type: NotificationType;
  title?: string;
  action?: ToastAction;
  onDismiss: (id: number) => void;
}> = ({ id, message, type, title, action, onDismiss }) => {
  const duration = action ? ACTION_DURATION : DEFAULT_DURATION;
  const [phase, setPhase] = useState<'enter' | 'visible' | 'exit'>('enter');
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const remainingRef = useRef(duration);
  const lastTickRef = useRef<number | null>(null);
  const cfg = toastConfig[type] || toastConfig.info;

  const triggerDismiss = useCallback(() => {
    setPhase((prev) => {
      if (prev === 'exit') return prev;
      window.setTimeout(() => onDismiss(id), 220);
      return 'exit';
    });
  }, [id, onDismiss]);

  // Animate entrance
  useEffect(() => {
    const raf = requestAnimationFrame(() => setPhase('visible'));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Countdown with hover-to-pause
  useEffect(() => {
    if (isPaused || phase === 'exit') {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const delta = lastTickRef.current !== null ? now - lastTickRef.current : 50;
      lastTickRef.current = now;
      remainingRef.current = Math.max(0, remainingRef.current - delta);
      setProgress((remainingRef.current / duration) * 100);
      if (remainingRef.current <= 0) {
        window.clearInterval(interval);
        triggerDismiss();
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [isPaused, phase, duration, triggerDismiss]);

  const transformStyle =
    phase === 'enter'
      ? 'translateY(-10px) scale(0.96)'
      : phase === 'exit'
        ? 'translateX(24px) scale(0.96)'
        : 'translateY(0) scale(1)';

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      style={{
        transform: transformStyle,
        opacity: phase === 'visible' ? 1 : 0,
        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
      }}
      className={`relative overflow-hidden rounded-2xl border bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl shadow-slate-900/10 dark:shadow-black/40 ${cfg.border}`}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        {/* Icon */}
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${cfg.iconWrap}`}>
          {cfg.icon}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs font-bold tracking-tight ${cfg.title}`}>
              {title || typeLabel[type] || 'Notification'}
            </p>
            <button
              type="button"
              onClick={triggerDismiss}
              aria-label="Dismiss notification"
              className="p-1 -mr-1 -mt-0.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs sm:text-[13px] leading-snug font-medium text-slate-700 dark:text-slate-200 mt-0.5 break-words">
            {message}
          </p>
          {action && (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => {
                  action.onClick();
                  triggerDismiss();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs shadow-xs transition-all"
              >
                <span>{action.label}</span>
                <ExternalLink className="w-3 h-3 opacity-90" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom progress bar */}
      <div className="h-0.5 w-full bg-slate-100 dark:bg-slate-800/80">
        <div
          className={`h-full ${cfg.bar}`}
          style={{ width: `${progress}%`, transition: 'width 60ms linear' }}
        />
      </div>
    </div>
  );
};

export const NotificationViewport: React.FC = () => {
  const { notifications, dismiss } = useNotificationItems();

  return (
    <div
      className="fixed top-18 sm:top-auto sm:bottom-6 inset-x-3.5 sm:inset-x-auto sm:right-6 sm:w-96 z-[100] flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
      aria-relevant="additions"
    >
      {notifications.map(n => (
        <div key={n.id} className="pointer-events-auto">
          <Toast
            id={n.id}
            message={n.message}
            type={n.type ?? 'success'}
            title={n.title}
            action={n.action}
            onDismiss={dismiss}
          />
        </div>
      ))}
    </div>
  );
};
