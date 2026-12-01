import { Capacitor } from '@capacitor/core';

const DEFAULT_REMOTE_API_ORIGIN = 'https://ais-pre-wpwiptcu4ubit7bunrfhku-740310355995.asia-northeast1.run.app';

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!Capacitor.isNativePlatform()) {
    return normalized;
  }
  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || DEFAULT_REMOTE_API_ORIGIN;
  return `${base.replace(/\/+$/, '')}${normalized}`;
}
