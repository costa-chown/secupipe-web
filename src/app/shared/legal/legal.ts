import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { TPipe, lang } from '../../core/i18n/i18n';
import { DEPLOYMENT } from '../../core/data/api-config';

/**
 * Cookie-Zustimmung, gemeinsam mit secupipe.com: Die Wahl liegt im Cookie sp_consent (all | necessary) auf .secupipe.com.
 * Die App selbst lädt keine Analyse- oder Werbe-Skripte; die Wahl wirkt auf der Website.
 */
@Injectable({ providedIn: 'root' })
export class Consent {
  readonly choice = signal<'all' | 'necessary' | null>(read());
  /** Im Selbstbetrieb gibt es weder secupipe.com noch dessen Cookies: kein Hinweis, keine Rechtslinks von uns. */
  readonly relevant = DEPLOYMENT !== 'self';
  readonly open = signal(this.relevant && this.choice() === null);

  set(v: 'all' | 'necessary') {
    const domain = location.hostname.endsWith('secupipe.com') ? '; Domain=.secupipe.com' : '';
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `sp_consent=${v}; Max-Age=31536000; Path=/; SameSite=Lax${domain}${secure}`;
    this.choice.set(v);
    this.open.set(false);
  }
}

function read(): 'all' | 'necessary' | null {
  const m = document.cookie.match(/(?:^|;\s*)sp_consent=(all|necessary)/);
  return m ? (m[1] as 'all' | 'necessary') : null;
}

/** Adressen der Rechtsseiten auf secupipe.com in der aktuellen Sprache. */
export const legalUrls = computed(() =>
  lang() === 'en'
    ? { impressum: 'https://secupipe.com/en/imprint.html', datenschutz: 'https://secupipe.com/en/privacy.html' }
    : { impressum: 'https://secupipe.com/impressum.html', datenschutz: 'https://secupipe.com/datenschutz.html' },
);

@Component({
  selector: 'sp-consent',
  imports: [TPipe],
  host: { '(document:keydown.escape)': 'consent.choice() && consent.open.set(false)' },
  template: `
    @if (consent.open()) {
      <div class="fixed inset-x-4 bottom-4 z-[100] mx-auto flex max-w-2xl flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-theme-sm text-gray-600 shadow-theme-xl sm:flex-row sm:items-center dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400" role="dialog" aria-labelledby="consent-title" aria-live="polite">
        <div class="flex-1">
          <p id="consent-title" class="mb-1 font-semibold text-gray-800 dark:text-white/90">{{ 'Datenschutz in Secupipe' | t }}</p>
          <p>
            {{ 'Die App verwendet nur technisch notwendige Cookies und lokalen Speicher für Anmeldung, Sprache und Design. Auf secupipe.com nutzen wir mit deiner Zustimmung zusätzlich Google Analytics und das Meta Pixel. Deine Wahl gilt für beide und lässt sich jederzeit unter Cookie-Einstellungen ändern.' | t }}
            <a class="font-medium text-brand-500 hover:underline" [href]="urls().datenschutz" target="_blank" rel="noopener">{{ 'Datenschutzerklärung lesen' | t }}</a>
            @if (consent.choice(); as c) { · {{ (c === 'all' ? 'Aktuelle Wahl: akzeptiert.' : 'Aktuelle Wahl: abgelehnt.') | t }} }
          </p>
        </div>
        <div class="flex shrink-0 gap-2">
          <button type="button" class="btn btn-outline btn-sm flex-1" (click)="consent.set('necessary')">{{ 'Ablehnen' | t }}</button>
          <button type="button" class="btn btn-primary btn-sm flex-1" (click)="consent.set('all')">{{ 'Akzeptieren' | t }}</button>
        </div>
      </div>
    }
  `,
})
export class SpConsent {
  protected consent = inject(Consent);
  protected urls = legalUrls;
}

/** Kleine Linkzeile: Impressum · Datenschutz · Cookie-Einstellungen. */
@Component({
  selector: 'sp-legal-links',
  imports: [TPipe],
  template: `
    @if (consent.relevant) {
    <nav class="flex flex-wrap items-center gap-x-2 gap-y-1 text-theme-xs text-gray-500" [attr.aria-label]="'Rechtliches' | t">
      <a class="hover:text-gray-800 dark:hover:text-white/90" [href]="urls().impressum" target="_blank" rel="noopener">{{ 'Impressum' | t }}</a>
      <span aria-hidden="true">·</span>
      <a class="hover:text-gray-800 dark:hover:text-white/90" [href]="urls().datenschutz" target="_blank" rel="noopener">{{ 'Datenschutz' | t }}</a>
      <span aria-hidden="true">·</span>
      <button type="button" class="hover:text-gray-800 dark:hover:text-white/90" (click)="consent.open.set(true)">{{ 'Cookie-Einstellungen' | t }}</button>
    </nav>
    }
  `,
})
export class SpLegalLinks {
  protected consent = inject(Consent);
  protected urls = legalUrls;
}
