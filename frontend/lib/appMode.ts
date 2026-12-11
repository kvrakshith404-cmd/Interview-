import { useEffect, useState } from 'react';

export function detectIsAppMode(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  const capacitorApp = Boolean(
    (window as Window & { Capacitor?: unknown }).Capacitor
  );
  return standaloneMedia || iosStandalone || capacitorApp;
}

export function useIsAppMode(): boolean {
  const [isAppMode, setIsAppMode] = useState<boolean>(() => detectIsAppMode());

  useEffect(() => {
    const update = () => {
      const next = detectIsAppMode();
      setIsAppMode(next);
      document.documentElement.classList.toggle('native-app-mode', next);
    };

    update();

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    if (mq?.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    return undefined;
  }, []);

  return isAppMode;
}
