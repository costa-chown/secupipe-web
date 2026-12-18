import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Store } from '../core/data/store.service';
import { DatumPipe } from '../shared/ui/ui';
import { TPipe, lang, locale, t } from '../core/i18n/i18n';

const euro = (cents: number) => (cents / 100).toLocaleString(locale(), { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

@Component({
  selector: 'sp-billing',
  imports: [RouterLink, DatumPipe, TPipe],
  template: `
    <div class="mb-6">
      <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Abo & Rechnung' | t }}</h1>
      <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Free für ein Projekt, Team mit Kern, Modulen und Benutzern, monatlich kündbar. Preise netto zzgl. USt.' | t }}</p>
    </div>

    @if (notice()) {
      <div class="mb-6 rounded-xl border px-4 py-3 text-theme-sm" [class]="notice() === 'erfolg' || notice() === 'installation-erfolg' ? 'border-success-200 bg-success-25 text-success-800 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-300' : 'border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-300'" role="status">
        {{ (notice() === 'erfolg' ? 'Danke! Das Abo ist abgeschlossen. Die Bestätigung von Stripe kann ein paar Sekunden dauern.' : notice() === 'installation-erfolg' ? 'Danke! Das Startpaket ist gebucht. Wir melden uns per E-Mail, um die Einrichtung abzustimmen.' : 'Der Bezahlvorgang wurde abgebrochen. Es wurde nichts berechnet.') | t }}
      </div>
    }

    @if (b(); as b) {
      <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section class="card p-5 md:p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="text-theme-sm text-gray-500">{{ 'Status' | t }}</p>
              <p class="mt-1 text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ statusText() }}</p>
              @if (b.status === 'trial' && b.trialEndsAt) {
                <p class="mt-1 text-theme-sm" [class]="b.writable ? 'text-gray-600 dark:text-gray-400' : 'text-error-700 dark:text-error-400'">
                  {{ (b.writable ? (daysLeft() === 1 ? 'Testphase bis {datum} (noch 1 Tag)' : 'Testphase bis {datum} (noch {n} Tage)') : 'Testphase abgelaufen am {datum}. Daten bleiben lesbar.') | t: { datum: (date(b.trialEndsAt) | datum), n: daysLeft() } }}
                </p>
              }
              @if (pruefText()) {
                <p class="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">{{ pruefText() }}</p>
              }
            </div>
            <span class="rounded-full px-3 py-1 text-theme-xs font-medium" [class]="badge()">{{ statusText() }}</span>
          </div>

          @if (b.plan === 'free') {
            <div class="mt-6 grid gap-4 sm:grid-cols-3">
              @for (u of usage(); track u.label) {
                <div class="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
                  <div class="flex items-baseline justify-between gap-2">
                    <span class="text-theme-sm text-gray-500">{{ u.label | t }}</span>
                    <span class="text-theme-sm font-semibold tabular-nums" [class]="u.used >= u.max ? 'text-warning-600' : 'text-gray-800 dark:text-white/90'">{{ u.used }} / {{ u.max }}</span>
                  </div>
                  <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div class="h-1.5 rounded-full" [class]="u.used >= u.max ? 'bg-warning-500' : 'bg-brand-500'" [style.width.%]="min100((u.used / u.max) * 100)"></div></div>
                </div>
              }
            </div>
            <p class="mt-3 text-theme-sm text-gray-600 dark:text-gray-400">{{ 'Prüfer mit Lesezugriff sind unbegrenzt. Mit Team gibt es unbegrenzt Projekte, Pipelines und Benutzer, alle Module, Alarme in Slack, Teams und Co., Jira und eine Neuprüfung alle 3 Stunden.' | t }}</p>
            <h3 class="mt-6 text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Team für deine Firma' | t }}</h3>
          }

          <table class="mt-6 min-w-full">
            <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
              @for (i of b.items; track i.key) {
                <tr><td class="td ps-0">{{ i.label | t }}@if (i.key === 'nutzer') { <span class="text-gray-500">· {{ (i.menge === 1 ? '1 × {preis}' : '{n} × {preis}') | t: { n: i.menge, preis: eur(i.unitCents) } }}</span> }</td><td class="td pe-0 text-end tabular-nums">{{ '{betrag} / Monat' | t: { betrag: eur(i.cents) } }}</td></tr>
              }
              <tr><td class="td ps-0 font-semibold text-gray-800 dark:text-white/90">{{ 'Summe' | t }}</td><td class="td pe-0 text-end font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ '{betrag} / Monat' | t: { betrag: eur(b.totalCents) } }}</td></tr>
            </tbody>
          </table>
          <p class="mt-3 text-theme-xs text-gray-500">{{ 'Module änderst du unter' | t }} <a routerLink="/einstellungen" class="text-brand-500">{{ 'Einstellungen' | t }}</a>{{ '. Bei laufendem Abo wird anteilig abgerechnet.' | t }}
            {{ 'Je Administrator oder Mitglied wird ein Benutzer berechnet; Prüfer mit Lesezugriff sind kostenlos.' | t }}
            <a routerLink="/team" class="text-brand-500">{{ 'Team verwalten' | t }}</a></p>
        </section>

        <section class="card p-5 md:p-6">
          <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Bezahlung' | t }}</h2>
          @if (!b.stripe) {
            <p class="mt-2 text-theme-sm text-gray-500">{{ 'Die Zahlung über Stripe ist auf diesem Server noch nicht eingerichtet.' | t }}</p>
          } @else if (!store.isAdmin()) {
            <p class="mt-2 text-theme-sm text-gray-500">{{ 'Abo und Rechnungen verwalten Administratoren deiner Firma.' | t }}</p>
          } @else if (b.hasSubscription && b.status !== 'canceled') {
            <p class="mt-2 text-theme-sm text-gray-500">{{ 'Zahlungsweise, Rechnungen, Rechnungsadresse und Kündigung verwaltest du bei Stripe.' | t }}</p>
            <button type="button" class="btn btn-primary mt-4 w-full" [disabled]="busy()" (click)="go('portal')">{{ 'Abo verwalten' | t }}</button>
          } @else {
            <p class="mt-2 text-theme-sm text-gray-500">{{ 'Sicher bezahlen per Karte, Apple Pay oder Google Pay über Stripe.' | t }} {{ 'Außerhalb des Euroraums zeigt Stripe feste Preise in USD, GBP, CHF, JPY, AED, CAD oder AUD.' | t }} {{ b.status === 'trial' && b.writable ? ('Abgebucht wird erst nach der Testphase.' | t) : '' }}</p>
            <button type="button" class="btn btn-primary mt-4 w-full" [disabled]="busy()" (click)="go('checkout')">{{ (busy() ? 'Weiter zu Stripe …' : (b.plan === 'free' ? 'Auf Team wechseln' : 'Abo abschließen')) | t }}</button>
          }
          <div class="mt-5 border-t border-gray-100 pt-4 dark:border-gray-800">
            <div class="flex items-baseline justify-between gap-3">
              <h3 class="flex items-center gap-2 text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Startpaket' | t }} <span class="rounded-full border border-gray-200 px-2 py-0.5 text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-700 dark:text-gray-400">{{ 'Optional' | t }}</span></h3>
              <span class="text-theme-sm font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ '{betrag} einmalig' | t: { betrag: eur(b.installationCents || 49900) } }}</span>
            </div>
            <p class="mt-1 text-theme-sm text-gray-500">{{ 'Kein Muss: Pipelines bindest du unter' | t }} <a routerLink="/pipelines" class="text-brand-500">{{ 'Pipelines' | t }}</a> {{ 'in wenigen Minuten auch selbst an.' | t }}</p>
            <p class="mt-1 text-theme-sm text-gray-500">{{ 'Wir binden bis zu fünf Pipelines für euch an: SBOM-Erzeugung, Upload und Freigabe-Gate, abgestimmt auf eure CI. Drei Monate Team sind inklusive. Mehr Pipelines oder eigene Umgebungen bei Enterprise auf Anfrage.' | t }}</p>
            @if (b.installation) {
              <p class="mt-3 rounded-lg bg-success-25 px-3 py-2 text-theme-sm text-success-800 dark:bg-success-500/10 dark:text-success-300" role="status">{{ 'Gebucht am {datum}. Wir melden uns per E-Mail, um die Einrichtung abzustimmen.' | t: { datum: (date(b.installation) | datum) } }}</p>
              @if (teamBis(); as tb) {
                <p class="mt-2 text-theme-sm text-gray-600 dark:text-gray-400">{{ 'Team inklusive bis {datum}.' | t: { datum: (date(tb) | datum) } }}</p>
              }
            } @else if (b.stripe && store.isAdmin()) {
              <button type="button" class="btn btn-ghost mt-3 w-full" [disabled]="busy()" (click)="go('installation')">{{ 'Startpaket buchen' | t }}</button>
            }
          </div>
          <p class="mt-5 border-t border-gray-100 pt-4 text-theme-sm text-gray-500 dark:border-gray-800">{{ 'Enterprise mit Prüfung in Echtzeit, Single Sign-on, Self-Hosting und Managed Service:' | t }} <a class="text-brand-500 hover:underline" href="mailto:mail@secupipe.com?subject=Secupipe%20Enterprise">{{ 'Kontakt aufnehmen' | t }}</a></p>
          @if (error()) {
            <p class="mt-3 rounded-lg bg-error-25 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ error() }}</p>
          }
        </section>
      </div>
    } @else {
      <div class="card px-6 py-12 text-center text-theme-sm text-gray-500">{{ 'Abo wird geladen …' | t }}</div>
    }
  `,
})
export class BillingPage {
  protected store = inject(Store);
  protected b = this.store.billing;
  private query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected notice = signal(this.query.get('checkout') ?? (this.query.get('installation') ? 'installation-' + this.query.get('installation') : null));
  /** im Startpaket enthaltene Team-Monate (nur solange sie laufen) */
  protected teamBis = computed(() => {
    const tb = (this.b() as { teamBis?: string | null } | null)?.teamBis;
    return tb && new Date(tb).getTime() > this.store.now() ? tb : null;
  });
  protected busy = signal(false);
  protected error = signal<string | null>(null);
  protected eur = euro;
  protected date = (s: string) => new Date(s);
  protected daysLeft = computed(() => {
    const e = this.b()?.trialEndsAt;
    return e ? Math.max(0, Math.ceil((new Date(e).getTime() - this.store.now()) / 86_400_000)) : 0;
  });
  protected min100 = (v: number) => Math.min(100, v);
  protected usage = computed(() => {
    const b = this.b();
    if (!b?.nutzung || !b.limits) return [];
    return [
      { label: 'Projekte', used: b.nutzung.projekte, max: b.limits.projekte },
      { label: 'Pipelines', used: b.nutzung.pipelines, max: b.limits.pipelines },
      { label: 'Benutzer', used: b.nutzung.benutzer, max: b.limits.benutzer },
    ];
  });
  protected statusText = computed(() => {
    lang();
    const b = this.b();
    if (!b) return '';
    if (b.intern) return t('Intern · ohne Limits');
    if (b.plan === 'enterprise') return t('Enterprise');
    if (b.status === 'trial') return t(b.writable ? 'Testphase' : 'Testphase abgelaufen');
    const s = ({ free: 'Free', active: 'Team · Abo aktiv', past_due: 'Zahlung offen', canceled: 'Free · Abo beendet' } as Record<string, string>)[b.status];
    return s ? t(s) : b.status;
  });
  protected pruefText = computed(() => {
    lang();
    const m = this.b()?.pruefung;
    if (!m) return '';
    if (m <= 15) return t('Neuprüfung gegen neue Schwachstellen: laufend, in Echtzeit');
    if (m % 1440 === 0) return m === 1440 ? t('Neuprüfung gegen neue Schwachstellen: täglich') : t('Neuprüfung gegen neue Schwachstellen: alle {n} Tage', { n: m / 1440 });
    if (m % 60 === 0) return m === 60 ? t('Neuprüfung gegen neue Schwachstellen: stündlich') : t('Neuprüfung gegen neue Schwachstellen: alle {n} Stunden', { n: m / 60 });
    return t('Neuprüfung gegen neue Schwachstellen: alle {n} Minuten', { n: m });
  });
  protected badge = computed(() => {
    const b = this.b();
    if (!b) return '';
    if (b.status === 'active' || b.intern || b.plan === 'enterprise') return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400';
    if ((b.status === 'trial' && b.writable) || b.status === 'free' || b.status === 'canceled') return 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400';
    return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400';
  });

  constructor() {
    this.store.loadBilling();
    if (this.notice() === 'erfolg' || this.notice() === 'installation-erfolg') setTimeout(() => this.store.loadBilling(), 3000); // Webhook abwarten
  }

  protected async go(what: 'checkout' | 'portal' | 'installation') {
    this.busy.set(true);
    this.error.set(null);
    try {
      location.assign(await this.store.billingUrl(what));
    } catch (err) {
      this.error.set((err as Error).message);
      this.busy.set(false);
    }
  }
}
