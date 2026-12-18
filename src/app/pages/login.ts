import { Component, effect, inject, signal } from '@angular/core';
import { Auth } from '../core/data/auth.service';
import { TPipe, lang, setLang } from '../core/i18n/i18n';
import { SpLogo } from '../layout/shell';
import { SpLegalLinks } from '../shared/legal/legal';

const REDIRECT_KEY = 'sp-login-redirect';

function markRedirect() {
  try {
    sessionStorage.setItem(REDIRECT_KEY, String(Date.now()));
  } catch {
    /* Speicher nicht verfügbar */
  }
}

@Component({
  selector: 'sp-login',
  imports: [SpLogo, TPipe, SpLegalLinks],
  template: `
    <main class="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-gray-900">
      <div class="w-full max-w-sm">
        <div class="mb-8 flex justify-center"><sp-logo [full]="true" /></div>
        @if (redirecting()) {
          <p class="text-center text-theme-sm text-gray-500 dark:text-gray-400" role="status">{{ (signup ? 'Weiter zur Registrierung …' : 'Weiter zur Anmeldung …') | t }}</p>
        } @else {
        <div class="card p-8">
          <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Anmelden' | t }}</h1>
          <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">
            {{ 'Sichere Software-Lieferkette und Compliance für CRA, NIS2 und Grundschutz.' | t }}
          </p>
          @if (auth.error()) {
            <p class="mt-4 rounded-lg bg-error-25 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ auth.error() }}</p>
          }
          @if (signedOut && !failed) {
            <p class="mt-4 rounded-lg bg-success-25 px-3 py-2 text-theme-sm text-success-700 dark:bg-success-500/10 dark:text-success-400" role="status">{{ 'Du bist abgemeldet.' | t }}</p>
          }
          @if (failed) {
            <p class="mt-4 rounded-lg bg-error-25 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ (failed === 'abgebrochen' ? 'Die Anmeldung wurde abgebrochen.' : 'Die Anmeldung hat nicht geklappt. Bitte noch einmal versuchen.') | t }}</p>
          }
          <button type="button" class="btn btn-primary mt-6 w-full" [disabled]="!auth.ready()" (click)="go(false)">{{ 'Weiter zur Anmeldung' | t }}</button>
          <button type="button" class="btn btn-outline mt-3 w-full" [disabled]="!auth.ready()" (click)="go(true)">{{ 'Konto anlegen' | t }}</button>
          <p class="mt-6 text-center text-theme-xs text-gray-500">{{ 'Anmeldung über WorkOS. Single Sign-on Ihrer Firma wird unterstützt.' | t }}</p>
        </div>
        <p class="mt-4 text-center text-theme-sm"><a class="text-gray-500 hover:text-gray-800 dark:hover:text-white/90" [href]="website()">← {{ 'Zurück zur Website' | t }}</a></p>
        }
        <div class="mt-4 flex justify-center gap-3 text-theme-xs text-gray-500" role="group" [attr.aria-label]="'Sprache' | t">
          <button type="button" lang="de" class="hover:text-gray-800 dark:hover:text-white/90" [class.font-semibold]="lang() === 'de'" [class.text-gray-800]="lang() === 'de'" [class.dark:text-white/90]="lang() === 'de'" [attr.aria-pressed]="lang() === 'de'" (click)="setLang('de')">Deutsch</button>
          <span aria-hidden="true">·</span>
          <button type="button" lang="en" class="hover:text-gray-800 dark:hover:text-white/90" [class.font-semibold]="lang() === 'en'" [class.text-gray-800]="lang() === 'en'" [class.dark:text-white/90]="lang() === 'en'" [attr.aria-pressed]="lang() === 'en'" (click)="setLang('en')">English</button>
        </div>
        <sp-legal-links class="mt-3 flex justify-center" />
      </div>
    </main>
  `,
})
export class Login {
  protected auth = inject(Auth);
  /** ?signup=1 (z. B. »Kostenlos testen« auf der Website) öffnet direkt die Registrierung. */
  protected signup = new URLSearchParams(location.search).has('signup');
  protected redirecting = signal(false);
  /** ?fehler=… nach einer fehlgeschlagenen Anmeldung über die API: nicht automatisch erneut weiterleiten */
  protected failed = new URLSearchParams(location.search).get('fehler');
  /** ?abgemeldet=1 nach dem Abmelden: Hinweis zeigen und nicht sofort wieder zur Anmeldung weiterleiten */
  protected signedOut = new URLSearchParams(location.search).has('abgemeldet');

  /** Kommt man kurz nach der Weiterleitung zurück (Zurück-Taste, kein Konto), zeigen wir die Auswahl statt erneut weiterzuleiten. */
  private cameBack = signal((() => {
    try {
      const at = Number(sessionStorage.getItem(REDIRECT_KEY) || 0);
      sessionStorage.removeItem(REDIRECT_KEY);
      return Date.now() - at < 10 * 60_000;
    } catch {
      return false;
    }
  })());
  protected website = () => (lang() === 'en' ? 'https://secupipe.com/en/' : 'https://secupipe.com/');

  protected go(signup: boolean) {
    markRedirect();
    return signup ? this.auth.signUp() : this.auth.signIn();
  }

  constructor() {
    // Zurück-Taste aus dem Zwischenspeicher des Browsers: Auswahl zeigen statt »Weiter zur Anmeldung …«
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) {
        this.cameBack.set(true);
        this.redirecting.set(false);
      }
    });
    // Ohne Zwischenseite zur gehosteten Anmeldung; die Karte erscheint, wenn der Anmeldedienst nicht erreichbar ist,
    // die Anmeldung fehlschlug oder man von der Anmeldeseite zurückkommt.
    effect(() => {
      if (!this.auth.ready() || this.auth.user() || this.auth.error() || this.failed || this.signedOut || this.cameBack() || this.redirecting()) return;
      markRedirect();
      this.redirecting.set(true);
      Promise.resolve(this.signup ? this.auth.signUp() : this.auth.signIn()).catch(() => this.redirecting.set(false));
    });
  }
  protected lang = lang;
  protected setLang = setLang;
}
