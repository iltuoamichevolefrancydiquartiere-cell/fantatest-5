import { useEffect, useRef, useState } from 'react';
import { LeagueNotification } from '../types/futsal';

export function useBrowserNotificationPermission() {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    supported ? Notification.permission : 'denied',
  );

  const requestPermission = async () => {
    if (!supported) return 'denied' as NotificationPermission;
    try {
      const next = await Notification.requestPermission();
      setPermission(next);
      return next;
    } catch {
      return 'denied' as NotificationPermission;
    }
  };

  return { supported, permission, requestPermission };
}

export function triggerBrowserPush(notif: LeagueNotification) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(notif.title, {
      body: notif.body || `${notif.playerName} (${notif.minute}')`,
      icon: '/pwa-192x192.png',
      tag: notif.id,
    });
  } catch {
    // Some mobile webviews block direct Notification constructor
  }
}

export function useLiveNotificationToasts(
  notifications: LeagueNotification[],
  enabled: boolean,
) {
  const seenRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const [toasts, setToasts] = useState<LeagueNotification[]>([]);

  useEffect(() => {
    if (!enabled) {
      seenRef.current.clear();
      initializedRef.current = false;
      setToasts([]);
      return;
    }
    if (!initializedRef.current) {
      notifications.forEach((n) => seenRef.current.add(n.id));
      initializedRef.current = true;
      return;
    }

    const fresh: LeagueNotification[] = [];
    for (const n of notifications) {
      if (!seenRef.current.has(n.id)) {
        seenRef.current.add(n.id);
        fresh.push(n);
      }
    }
    if (fresh.length > 0) {
      fresh.slice(0, 3).forEach((n) => triggerBrowserPush(n));
      setToasts((prev) => [...fresh.slice(0, 3), ...prev].slice(0, 4));
      fresh.forEach((n) => {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== n.id));
        }, 6000);
      });
    }
  }, [notifications, enabled]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  return { toasts, dismissToast };
}
