import { useCallback, useEffect, useState } from 'react';

interface NetworkInformationLike {
  type?: string;
  effectiveType?: string;
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

interface BatteryManagerLike {
  charging: boolean;
  level: number;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface DeviceConditions {
  isOnline: boolean;
  connectionType: 'wifi' | 'cellular' | 'ethernet' | 'unknown';
  effectiveType: string | null;
  networkSupported: boolean;
  isCharging: boolean | null;
  batteryLevel: number | null; // 0..100
  batterySupported: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  requestNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  sendSystemNotification: (title: string, body: string) => void;
}

export function useDeviceConditions(): DeviceConditions {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [connectionType, setConnectionType] = useState<DeviceConditions['connectionType']>('unknown');
  const [effectiveType, setEffectiveType] = useState<string | null>(null);
  const [networkSupported, setNetworkSupported] = useState(false);

  const [isCharging, setIsCharging] = useState<boolean | null>(null);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [batterySupported, setBatterySupported] = useState(false);

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const nav = navigator as unknown as { connection?: NetworkInformationLike };
    const conn = nav.connection;
    if (!conn) {
      setNetworkSupported(false);
      return;
    }

    const updateConn = () => {
      const raw = (conn.type || '').toLowerCase();
      if (raw === 'wifi' || raw === 'wimax') {
        setConnectionType('wifi');
        setNetworkSupported(true);
      } else if (raw === 'cellular') {
        setConnectionType('cellular');
        setNetworkSupported(true);
      } else if (raw === 'ethernet') {
        setConnectionType('ethernet');
        setNetworkSupported(true);
      } else {
        setConnectionType('unknown');
        setNetworkSupported(Boolean(conn.effectiveType));
      }
      setEffectiveType(conn.effectiveType || null);
    };

    updateConn();
    conn.addEventListener?.('change', updateConn);
    return () => {
      conn.removeEventListener?.('change', updateConn);
    };
  }, []);

  useEffect(() => {
    const nav = navigator as unknown as { getBattery?: () => Promise<BatteryManagerLike> };
    if (!nav.getBattery) {
      setBatterySupported(false);
      return;
    }

    let batteryRef: BatteryManagerLike | null = null;
    let active = true;

    const updateBattery = () => {
      if (!batteryRef || !active) return;
      setIsCharging(batteryRef.charging);
      setBatteryLevel(Math.round(batteryRef.level * 100));
    };

    nav
      .getBattery()
      .then((bat) => {
        if (!active) return;
        batteryRef = bat;
        setBatterySupported(true);
        updateBattery();
        bat.addEventListener('chargingchange', updateBattery);
        bat.addEventListener('levelchange', updateBattery);
      })
      .catch(() => {
        setBatterySupported(false);
      });

    return () => {
      active = false;
      if (batteryRef) {
        batteryRef.removeEventListener('chargingchange', updateBattery);
        batteryRef.removeEventListener('levelchange', updateBattery);
      }
    };
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return 'unsupported' as const;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    return perm;
  }, []);

  const sendSystemNotification = useCallback((title: string, body: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'vaultpool-backup-complete',
      });
    } catch {
      // Some mobile browsers require ServiceWorkerRegistration.showNotification
      navigator.serviceWorker?.ready
        .then((reg) => {
          reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            tag: 'vaultpool-backup-complete',
          });
        })
        .catch(() => {});
    }
  }, []);

  return {
    isOnline,
    connectionType,
    effectiveType,
    networkSupported,
    isCharging,
    batteryLevel,
    batterySupported,
    notificationPermission,
    requestNotificationPermission,
    sendSystemNotification,
  };
}
