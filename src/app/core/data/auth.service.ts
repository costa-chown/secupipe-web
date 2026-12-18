import { Injectable, computed, signal } from '@angular/core';
import { createClient } from '@workos-inc/authkit-js';
import { API_URL, DEPLOYMENT, WORKOS_CLIENT_ID } from './api-config';
import { t } from '../i18n/i18n';

type Client = Awaited<ReturnType<typeof createClient>>;

/** UTM-Parameter der aktuellen Adresse (z. B. aus einer Anzeige über secupipe.com), für die Herkunft neuer Nutzer. */
function utmQuery(): string {
  const q = new URLSearchParams(location.search);
  const out = new URLSearchParams();
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const v = q.get(k);
    if (v) out.set(k, v.slice(0, 100));
  }
  const s = out.toString();
  return s ? '&' + s : '';
}

/** Angemeldeter Nutzer, wie ihn die Oberfläche braucht. */
export interface AuthUser {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  name?: string;
}

/**
 * Anmeldung über WorkOS AuthKit.
 *
 * - Online (app.secupipe.com): Die API übernimmt Anmeldung und Sitzung. Der Browser hat nur ein
 *   für Skripte unlesbares Cookie auf api.secupipe.com; kein Token liegt in der App. So bleibt man
 *   auch in Safari und Firefox angemeldet.
 * - Lokal (localhost:4300): authkit-js direkt im Browser mit WorkOS-Staging, Bearer-Token an die lokale API.
 * - Selbstbetrieb: wie online über Cookie, aber die API zeigt ihre eigene Anmeldeseite (E-Mail und Passwort).
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  /** cookie = Sitzung über die API; authkit = Token im Browser (nur lokal) */
  readonly mode: 'cookie' | 'authkit' = DEPLOYMENT === 'dev' ? 'authkit' : 'cookie';
  private client?: Client;
  readonly user = signal<AuthUser | null>(null);
  readonly ready = signal(false);
  readonly error = signal<string | null>(null);
  readonly name = computed(() => {
    const u = this.user();
    if (!u) return '';
    return u.name || [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email;
  });

  async init() {
    try {
      if (this.mode === 'cookie') {
        const res = await fetch(API_URL + '/me', { credentials: 'include' });
        if (res.ok) {
          const me = await res.json();
          this.user.set({ id: me.user.id, email: me.user.email ?? '', name: me.user.name ?? '' });
        } else if (res.status !== 401 && res.status !== 403) {
          throw new Error(t('Fehler {status}', { status: res.status }));
        }
        return;
      }
      this.client = await createClient(WORKOS_CLIENT_ID, {
        redirectUri: `${location.origin}/callback`,
        devMode: true, // lokal: Refresh-Token im Browser speichern
        onRedirectCallback: () => history.replaceState(null, '', takeReturn()),
      });
      this.user.set(this.client.getUser());
    } catch (err) {
      this.error.set(t('Anmeldedienst nicht erreichbar: {fehler}', { fehler: (err as Error).message }));
    } finally {
      this.ready.set(true);
    }
  }

  signIn() {
    if (this.mode === 'cookie') {
      location.assign(`${API_URL}/auth/login?return=${encodeURIComponent(takeReturn())}${utmQuery()}`);
      return;
    }
    return this.client?.signIn();
  }

  signUp() {
    if (this.mode === 'cookie') {
      location.assign(`${API_URL}/auth/login?signup=1&return=${encodeURIComponent(takeReturn())}${utmQuery()}`);
      return;
    }
    return this.client?.signUp();
  }

  async signOut() {
    if (this.mode === 'cookie') {
      try {
        const res = await fetch(API_URL + '/auth/logout', { method: 'POST', credentials: 'include' });
        const { url } = await res.json();
        location.assign(url || '/login?abgemeldet=1');
      } catch {
        location.assign('/login?abgemeldet=1');
      }
      return;
    }
    this.client?.signOut({ returnTo: location.origin });
  }

  /**
   * Header für Aufrufe der API: lokal das Bearer-Token, online nichts (das Cookie schickt der Browser,
   * wenn der Aufruf mit credentials: 'include' erfolgt).
   */
  async authHeaders(): Promise<Record<string, string>> {
    if (this.mode === 'cookie') return {};
    if (!this.client) throw new Error('nicht angemeldet');
    return { Authorization: `Bearer ${await this.client.getAccessToken()}` };
  }
}

const RETURN_KEY = 'sp-return';

/** Merkt sich die aufgerufene Seite, damit die App nach der Anmeldung dorthin zurückkehrt. */
export function rememberReturn(url: string) {
  if (!url || url === '/' || url.startsWith('/login') || url.startsWith('/callback')) return;
  try {
    sessionStorage.setItem(RETURN_KEY, url);
  } catch {
    /* Speicher nicht verfügbar */
  }
}

function takeReturn(): string {
  try {
    const url = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    // nur relative Pfade der App, keine fremden Adressen
    if (url && url.startsWith('/') && !url.startsWith('//')) return url;
  } catch {
    /* Speicher nicht verfügbar */
  }
  return '/';
}
