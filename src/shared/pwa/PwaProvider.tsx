import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { isIosDevice, isStandaloneDisplayMode, shouldRegisterServiceWorker } from './pwa';

type InstallOutcome = 'idle' | 'accepted' | 'dismissed' | 'unavailable';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
};

type PwaContextValue = {
  isOnline: boolean;
  updateReady: boolean;
  applyUpdate: () => void;
  canInstall: boolean;
  installOutcome: InstallOutcome;
  isInstalled: boolean;
  isStandalone: boolean;
  isIos: boolean;
  promptInstall: () => Promise<void>;
};

const PwaContext = createContext<PwaContextValue | null>(null);

function getInitialOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function getInitialStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  const matches =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return isStandaloneDisplayMode(matches, nav.standalone === true);
}

function getInitialIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isIosDevice(navigator.userAgent ?? '', navigator.maxTouchPoints ?? 0);
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState(getInitialOnline);
  const [isStandalone, setIsStandalone] = useState(getInitialStandalone);
  const [isIos, setIsIos] = useState(getInitialIos);
  const [installPromptEvent, setInstallPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installOutcome, setInstallOutcome] = useState<InstallOutcome>('idle');
  const [appInstalled, setAppInstalled] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);

  const installPromptRef = useRef<InstallPromptEvent | null>(null);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const reloadOnControllerChangeRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    setIsOnline(getInitialOnline());

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      installPromptRef.current = event as InstallPromptEvent;
      setInstallPromptEvent(event as InstallPromptEvent);
      setInstallOutcome('idle');
    };
    const onAppInstalled = () => {
      installPromptRef.current = null;
      setInstallPromptEvent(null);
      setAppInstalled(true);
      setInstallOutcome('accepted');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    const standaloneQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const onDisplayModeChange = () => setIsStandalone(getInitialStandalone());
    if (standaloneQuery) {
      if (typeof standaloneQuery.addEventListener === 'function') {
        standaloneQuery.addEventListener('change', onDisplayModeChange);
      } else {
        standaloneQuery.addListener(onDisplayModeChange);
      }
    }
    setIsStandalone(getInitialStandalone());
    setIsIos(getInitialIos());

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      if (standaloneQuery) {
        if (typeof standaloneQuery.removeEventListener === 'function') {
          standaloneQuery.removeEventListener('change', onDisplayModeChange);
        } else {
          standaloneQuery.removeListener(onDisplayModeChange);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

    const container = 'serviceWorker' in navigator ? navigator.serviceWorker : undefined;
    const allowed = shouldRegisterServiceWorker({
      env: process.env.NODE_ENV,
      protocol: window.location.protocol,
      hostname: window.location.hostname,
      hasServiceWorker: Boolean(container),
    });
    if (!container || !allowed) return;

    let cancelled = false;
    let registration: ServiceWorkerRegistration | null = null;

    const trackWaiting = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting) {
        waitingWorkerRef.current = reg.waiting;
        setUpdateReady(true);
      }
    };

    const onControllerChange = () => {
      if (!reloadOnControllerChangeRef.current) return;
      reloadOnControllerChangeRef.current = false;
      window.location.reload();
    };
    container.addEventListener('controllerchange', onControllerChange);

    const register = async () => {
      try {
        const reg = await container.register('/sw.js');
        if (cancelled) return;
        registration = reg;
        trackWaiting(reg);
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state !== 'installed') return;
            if (!container.controller) return;
            waitingWorkerRef.current = reg.waiting ?? installing;
            setUpdateReady(true);
          });
        });
      } catch {
        // Registration failures should never block the app from running.
      }
    };
    void register();

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || !registration) return;
      void registration.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      container.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (typeof window === 'undefined') return;
    const waiting = waitingWorkerRef.current;
    if (!waiting) {
      window.location.reload();
      return;
    }
    reloadOnControllerChangeRef.current = true;
    waiting.postMessage({ type: 'SKIP_WAITING' });
    // Fallback in case the waiting worker is already gone or never activates.
    window.setTimeout(() => {
      if (reloadOnControllerChangeRef.current) window.location.reload();
    }, 1500);
  }, []);

  const promptInstall = useCallback(async () => {
    const event = installPromptRef.current;
    if (!event) {
      setInstallOutcome('unavailable');
      return;
    }
    installPromptRef.current = null;
    setInstallPromptEvent(null);
    try {
      await event.prompt();
      const choice = await event.userChoice;
      setInstallOutcome(choice.outcome === 'accepted' ? 'accepted' : 'dismissed');
    } catch {
      setInstallOutcome('dismissed');
    }
  }, []);

  const isInstalled = isStandalone || appInstalled;

  const value = useMemo<PwaContextValue>(
    () => ({
      isOnline,
      updateReady,
      applyUpdate,
      canInstall: Boolean(installPromptEvent) && !isInstalled,
      installOutcome,
      isInstalled,
      isStandalone,
      isIos,
      promptInstall,
    }),
    [
      applyUpdate,
      installOutcome,
      installPromptEvent,
      isInstalled,
      isIos,
      isOnline,
      isStandalone,
      promptInstall,
      updateReady,
    ],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa(): PwaContextValue {
  const value = useContext(PwaContext);
  if (!value) throw new Error('usePwa must be used inside PwaProvider');
  return value;
}
