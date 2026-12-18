import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth, rememberReturn } from '../core/data/auth.service';
import { MODULES, API_URL, DEPLOYMENT } from '../core/data/api-config';
import { Module } from '../core/data/models';
import { Store } from '../core/data/store.service';
import { SpLogo } from '../layout/shell';
import { TPipe, t } from '../core/i18n/i18n';

const PRESETS: { id: string; label: string; text: string; modules: Module[] }[] = [
  { id: 'hersteller', label: 'Hersteller', text: 'Wir bringen Software oder Geräte auf den Markt (CRA).', modules: ['produkte', 'lieferanten', 'ki'] },
  { id: 'betreiber', label: 'Betreiber', text: 'Wir betreiben eigene IT, Rechenzentrum oder Cloud (NIS2, Grundschutz).', modules: ['infrastruktur', 'lieferanten', 'ki'] },
  { id: 'dienstleister', label: 'Dienstleister', text: 'Wir entwickeln oder betreiben Software für Kunden.', modules: ['kundenprojekte', 'lieferanten', 'ki'] },
];

/** Onboarding: eine neue Firma anlegen. */
@Component({
  selector: 'sp-onboarding',
  imports: [FormsModule, SpLogo, RouterLink, TPipe],
  template: `
    <main class="flex min-h-screen items-start justify-center bg-gray-50 px-4 py-12 dark:bg-gray-900">
      <div class="w-full max-w-2xl">
        <div class="mb-8 flex items-center justify-between">
          <sp-logo [full]="true" />
          <div class="flex items-center gap-3 text-theme-sm text-gray-500">
            <span>{{ auth.user()?.email }}</span>
            @if (store.tenants().length) { <a routerLink="/" class="font-medium text-brand-500">{{ 'Zur App' | t }}</a> }
            <button type="button" class="font-medium text-gray-700 hover:text-gray-900 dark:text-gray-300" (click)="auth.signOut()">{{ 'Abmelden' | t }}</button>
          </div>
        </div>

        <form class="card p-6 md:p-8" (submit)="create($event)">
          <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ (store.tenants().length ? 'Weitere Firma anlegen' : 'Willkommen bei Secupipe') | t }}</h1>
          <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Lege deine Firma an. Du wirst Administrator und kannst danach dein Team einladen.' | t }}</p>

          <label class="mt-6 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">
            {{ 'Firmenname' | t }}
            <input class="field mt-1.5 w-full" name="name" [(ngModel)]="name" required maxlength="80" [placeholder]="'z. B. Mustermann Software GmbH' | t" autocomplete="organization" />
          </label>

          <fieldset class="mt-6">
            <legend class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Was beschreibt euch am besten?' | t }}</legend>
            <div class="mt-2 grid gap-3 md:grid-cols-3">
              @for (p of presets; track p.id) {
                <label class="cursor-pointer rounded-xl border p-4" [class]="preset() === p.id ? 'border-brand-300 bg-brand-25 dark:border-brand-500/40 dark:bg-brand-500/10' : 'border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5'">
                  <input type="radio" name="preset" class="sr-only" [value]="p.id" [ngModel]="preset()" (ngModelChange)="choose($event)" />
                  <span class="block text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ p.label | t }}</span>
                  <span class="mt-1 block text-theme-xs text-gray-500">{{ p.text | t }}</span>
                </label>
              }
            </div>
          </fieldset>

          <fieldset class="mt-6">
            <legend class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Module' | t }}</legend>
            <p class="text-theme-xs text-gray-500">{{ (selfHosted ? 'Wähle die Module, die du brauchst. Sie lassen sich später in den Einstellungen ändern.' : 'Der Kern ist im kostenlosen Plan dabei. Module gibt es ab Team; mit Beispieldaten kannst du sie jetzt schon ausprobieren.') | t }}</p>
            <div class="mt-2 grid gap-2 md:grid-cols-2">
              @for (m of modules; track m.id) {
                <label class="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                  <input type="checkbox" class="mt-0.5 size-4 accent-brand-500" [checked]="selected().includes(m.id)" (change)="toggle(m.id)" />
                  <span>
                    <span class="block text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ m.label | t }}</span>
                    <span class="block text-theme-xs text-gray-500">{{ m.beschreibung | t }}</span>
                  </span>
                </label>
              }
            </div>
          </fieldset>

          <label class="mt-6 flex items-start gap-3 text-theme-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" class="mt-0.5 size-4 accent-brand-500" name="beispiel" [(ngModel)]="beispieldaten" />
            <span>{{ 'Mit Beispieldaten starten' | t }}<span class="block text-theme-xs text-gray-500">{{ 'Erfundene Produkte, Befunde und Meldungen zum Ausprobieren. Ohne Haken startet die Firma leer.' | t }}</span></span>
          </label>

          @if (error()) {
            <p class="mt-4 rounded-lg bg-error-25 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ error() }}</p>
          }
          <button type="submit" class="btn btn-primary mt-6 w-full" [disabled]="busy() || name.trim().length < 2">{{ (busy() ? 'Wird angelegt …' : 'Firma anlegen') | t }}</button>
        </form>
      </div>
    </main>
  `,
})
export class Onboarding {
  protected readonly selfHosted = DEPLOYMENT === 'self';
  protected auth = inject(Auth);
  protected store = inject(Store);
  private router = inject(Router);
  protected presets = PRESETS;
  protected modules = MODULES;
  protected name = '';
  protected beispieldaten = false;
  protected preset = signal('hersteller');
  protected selected = signal<Module[]>([...PRESETS[0].modules]);
  protected busy = signal(false);
  protected error = signal<string | null>(null);

  protected choose(id: string) {
    this.preset.set(id);
    this.selected.set([...(PRESETS.find((p) => p.id === id)?.modules ?? [])]);
  }
  protected toggle(m: Module) {
    this.selected.update((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]));
  }
  protected async create(e: Event) {
    e.preventDefault();
    this.busy.set(true);
    this.error.set(null);
    try {
      const label = PRESETS.find((p) => p.id === this.preset())?.label ?? 'Firma';
      await this.store.createTenant({ name: this.name.trim(), rolle: label, modules: this.selected(), beispieldaten: this.beispieldaten });
      this.router.navigate(['/']);
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}

/** Einladung annehmen: zeigt die Firma, meldet bei Bedarf an und nimmt an. */
@Component({
  selector: 'sp-invite',
  imports: [SpLogo, TPipe],
  template: `
    <main class="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-gray-900">
      <div class="w-full max-w-sm">
        <div class="mb-8 flex justify-center"><sp-logo [full]="true" /></div>
        <div class="card p-8">
          @if (info(); as i) {
            <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Einladung zu {firma}' | t: { firma: i.firma } }}</h1>
            <p class="mt-2 text-theme-sm text-gray-600 dark:text-gray-400">{{ 'Eingeladen ist' | t }} <strong>{{ i.email }}</strong> {{ 'als {rolle}.' | t: { rolle: (rolleLabel[i.rolle] | t) } }}</p>
            @if (auth.user()) {
              <p class="mt-2 text-theme-xs text-gray-500">{{ 'Angemeldet als {email}.' | t: { email: auth.user()?.email ?? '' } }}</p>
              <button type="button" class="btn btn-primary mt-6 w-full" [disabled]="busy()" (click)="accept()">{{ (busy() ? 'Wird angenommen …' : 'Einladung annehmen') | t }}</button>
            } @else {
              <button type="button" class="btn btn-primary mt-6 w-full" (click)="signIn()">{{ 'Anmelden und annehmen' | t }}</button>
              <button type="button" class="btn btn-outline mt-3 w-full" (click)="signUp()">{{ 'Konto anlegen und annehmen' | t }}</button>
            }
          } @else if (error()) {
            <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Einladung nicht gültig' | t }}</h1>
          } @else {
            <p class="text-theme-sm text-gray-500">{{ 'Einladung wird geladen …' | t }}</p>
          }
          @if (error()) {
            <p class="mt-4 rounded-lg bg-error-25 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ error() }}</p>
          }
        </div>
      </div>
    </main>
  `,
})
export class InviteAccept {
  protected auth = inject(Auth);
  private router = inject(Router);
  private token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';
  protected info = signal<{ firma: string; email: string; rolle: 'admin' | 'mitglied' | 'pruefer' } | null>(null);
  protected error = signal<string | null>(null);
  protected busy = signal(false);
  protected rolleLabel = { admin: 'Administrator', mitglied: 'Mitglied', pruefer: 'Prüfer (nur lesen)' };

  constructor() {
    try {
      localStorage.removeItem('sp-invite');
    } catch {
      /* ignorieren */
    }
    fetch(`${API_URL}/invite/${this.token}`)
      .then(async (r) => (r.ok ? this.info.set(await r.json()) : this.error.set((await r.json()).error)))
      .catch(() => this.error.set(t('Secupipe ist gerade nicht erreichbar.')));
  }

  /** Nach der Anmeldung kommt der Nutzer auf diese Seite zurück. */
  private remember() {
    // im Selbstbetrieb belegt der Link in der Rückkehradresse beim Anlegen des Kontos die Einladung
    rememberReturn(`/einladung/${this.token}`);
    try {
      localStorage.setItem('sp-invite', this.token);
    } catch {
      /* ignorieren */
    }
  }
  protected signIn() {
    this.remember();
    this.auth.signIn();
  }
  protected signUp() {
    this.remember();
    this.auth.signUp();
  }

  protected async accept() {
    this.busy.set(true);
    try {
      const res = await fetch(`${API_URL}/invite/${this.token}/accept`, {
        method: 'POST',
        credentials: 'include',
        headers: await this.auth.authHeaders(),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      try {
        localStorage.setItem('sp-tenant', body.id);
      } catch {
        /* ignorieren */
      }
      location.assign('/'); // neu laden, damit die App mit der neuen Firma startet
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
