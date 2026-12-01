import { normalizeBaseUrl } from '@/lib/api';

/** The server the app talks to. It is fixed when the app is built (EXPO_PUBLIC_API_URL in eas.json), so nobody types it in. */
export const API_URL = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL ?? '');
