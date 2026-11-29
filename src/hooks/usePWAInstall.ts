import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standaloneMql = window.matchMedia('(display-mode: standalone)');
    const fullscreenMql = window.matchMedia('(display-mode: fullscreen)');
    const syncInstalled = () => {
      const isStandalone =
        standaloneMql.matches ||
        fullscreenMql.matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalled(isStandalone);
    };
    syncInstalled();

    const syncFullscreen = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };
    syncFullscreen();

    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (/macintosh/.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);
    setIsAndroid(/android/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    standaloneMql.addEventListener?.('change', syncInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      standaloneMql.removeEventListener?.('change', syncInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const toggleFullscreen = useCallback(async (): Promise<'entered' | 'exited' | 'unsupported'> => {
    if (typeof document === 'undefined') return 'unsupported';
    const doc = document as FullscreenDocument;
    const docEl = document.documentElement as FullscreenElement | null;

    if (getFullscreenElement()) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        setIsFullscreen(false);
        return 'exited';
      } catch {
        return 'unsupported';
      }
    }

    if (!docEl) return 'unsupported';

    const nativeEnabled =
      doc.fullscreenEnabled === true ||
      (doc.fullscreenEnabled === undefined && doc.webkitFullscreenEnabled === true);

    if (docEl.requestFullscreen && doc.fullscreenEnabled !== false) {
      try {
        try {
          await docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } catch {
          await docEl.requestFullscreen();
        }
        const active = Boolean(getFullscreenElement());
        setIsFullscreen(active);
        return active ? 'entered' : 'unsupported';
      } catch {
        return 'unsupported';
      }
    }

    if (docEl.webkitRequestFullscreen && nativeEnabled) {
      try {
        await docEl.webkitRequestFullscreen();
        const active = Boolean(getFullscreenElement());
        setIsFullscreen(active);
        return active ? 'entered' : 'unsupported';
      } catch {
        return 'unsupported';
      }
    }

    return 'unsupported';
  }, []);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    isFullscreen,
    isInIframe,
    install,
    toggleFullscreen,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
