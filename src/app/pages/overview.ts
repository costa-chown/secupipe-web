import { DEPLOYMENT } from '../core/data/api-config';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '../core/data/store.service';
import { DatumPipe, SpFristenuhr, SpIcon, SpSeverity, SpVex, relUntil } from '../shared/ui/ui';
import { TPipe, lang, num, t } from '../core/i18n/i18n';

@Component({
  selector: 'sp-overview',
  imports: [RouterLink, SpFristenuhr, SpSeverity, SpVex, SpIcon, DatumPipe, TPipe],
  template: `
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Übersicht' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ store.org().name }} · {{ 'Stand' | t }} {{ today | datum: 'lang' }}</p>
      </div>
      <a routerLink="/meldungen" class="btn btn-primary"><sp-icon name="alarm" size="18" />{{ 'Meldungen bearbeiten' | t }}</a>
    </div>

    @if (firstSteps(); as fs) {
      <!-- Erste Schritte: bis die erste SBOM da ist -->
      <section class="card mb-6 p-5 md:p-6" aria-labelledby="start-h">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="start-h" class="text-lg font-semibold text-gray-800 dark:text-white/90">{{ 'Erste Schritte' | t }}</h2>
            <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Secupipe zeigt Schwachstellen und CRA-Status, sobald die erste SBOM da ist. Am einfachsten liefert sie deine Pipeline bei jedem Build.' | t }}</p>
          </div>
          <span class="rounded-full bg-brand-50 px-2.5 py-1 text-theme-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">{{ '{n} von {m} erledigt' | t: { n: fs.done, m: fs.steps.length } }}</span>
        </div>
        <ol class="mt-5 grid gap-3 lg:grid-cols-4">
          @for (s of fs.steps; track s.id; let i = $index) {
            <li class="flex flex-col rounded-xl border p-4" [class]="s.done ? 'border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]' : s.next ? 'border-brand-300 bg-brand-25 dark:border-brand-500/40 dark:bg-brand-500/10' : 'border-gray-200 dark:border-gray-800'">
              <div class="flex items-center gap-2">
                <span class="flex size-7 shrink-0 items-center justify-center rounded-full text-theme-xs font-semibold" [class]="s.done ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400' : 'bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700'">
                  @if (s.done) { <sp-icon name="check" size="15" /> } @else { {{ i + 1 }} }
                </span>
                <h3 class="text-theme-sm font-semibold" [class]="s.done ? 'text-gray-500 line-through dark:text-gray-400' : 'text-gray-800 dark:text-white/90'">{{ s.title | t }}</h3>
              </div>
              <p class="mt-2 flex-1 text-theme-xs text-gray-500 dark:text-gray-400">{{ s.text | t }}</p>
              @if (!s.done && s.link) {
                <a [routerLink]="s.link" [queryParams]="s.query" class="btn btn-sm mt-3 self-start" [class]="s.next ? 'btn-primary' : 'btn-outline'">{{ s.action | t }}</a>
              }
            </li>
          }
        </ol>
        @if (!selfHosted) {
        <p class="mt-4 text-theme-sm text-gray-600 dark:text-gray-400">
          {{ 'Lieber einrichten lassen? Mit dem Startpaket binden wir bis zu 5 Pipelines für dich an, drei Monate Team inklusive.' | t }}
          <a routerLink="/abo" class="font-medium text-brand-500 hover:text-brand-600">{{ 'Startpaket ansehen' | t }}</a>
        </p>
        }
      </section>
    }

    <!-- Kennzahlen -->
    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4 md:gap-6">
      @for (k of kpis(); track k.label) {
        <a [routerLink]="k.link" [queryParams]="k.query" class="card group p-5 transition-colors hover:border-brand-300 md:p-6 dark:hover:border-brand-500/40">
          <div class="flex size-12 items-center justify-center rounded-xl bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-white/90">
            <sp-icon [name]="k.icon" size="22" />
          </div>
          <p class="mt-5 text-theme-sm text-gray-500 dark:text-gray-400">{{ k.label }}</p>
          <div class="mt-2 flex items-end justify-between gap-2">
            <span class="text-title-sm font-bold text-gray-800 dark:text-white/90">{{ k.value }}</span>
            <span class="rounded-full px-2 py-0.5 text-theme-xs font-medium" [class]="k.tone">{{ k.hint }}</span>
          </div>
        </a>
      }
    </div>

    <!-- Fristenuhr -->
    <section class="card mt-6 p-5 md:p-6">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-lg font-semibold text-gray-800 dark:text-white/90">{{ 'Laufende Meldepflichten' | t }}</h2>
          <p class="text-theme-sm text-gray-500 dark:text-gray-400">
            {{ duty() }}
          </p>
        </div>
        <a routerLink="/meldungen" class="text-theme-sm font-medium text-brand-500 hover:text-brand-600">{{ 'Alle Meldungen' | t }}</a>
      </div>
      <div class="divide-y divide-gray-100 dark:divide-gray-800">
        @for (r of active(); track r.id) {
          <div class="grid gap-4 py-4 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ r.cve ?? r.id }}</span>
                <span class="rounded-md bg-gray-100 px-1.5 py-0.5 text-theme-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">{{ r.regelwerk | t }}</span>
              </div>
              <p class="mt-1 truncate text-theme-sm text-gray-600 dark:text-gray-400">{{ r.produkt }} · {{ r.anlass }}</p>
              <p class="text-theme-xs text-gray-500">{{ 'an {x}' | t: { x: r.empfaenger } }}</p>
            </div>
            <sp-fristenuhr [report]="r" />
          </div>
        } @empty {
          <p class="py-6 text-center text-theme-sm text-gray-500">{{ 'Keine offene Meldepflicht.' | t }}</p>
        }
      </div>
    </section>

    <div class="mt-6 grid gap-6 2xl:grid-cols-[minmax(0,1fr)_360px]">
      <!-- Nächste Fristen -->
      <section class="card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-3 md:px-6">
          <div>
            <h2 class="text-lg font-semibold text-gray-800 dark:text-white/90">{{ 'Als Nächstes fällig' | t }}</h2>
            <p class="text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Offene Befunde, sortiert nach Frist' | t }}</p>
          </div>
          <a routerLink="/schwachstellen" class="btn btn-outline btn-sm">{{ 'Alle ansehen' | t }}</a>
        </div>
        <div class="overflow-x-auto">
          <table class="min-w-full">
            <thead class="border-y border-gray-100 dark:border-gray-800">
              <tr>
                <th class="th ps-5 md:ps-6">{{ 'Schwachstelle' | t }}</th>
                <th class="th">{{ 'Komponente' | t }}</th>
                <th class="th">{{ 'Schwere' | t }}</th>
                <th class="th">VEX</th>
                <th class="th">{{ 'Frist' | t }}</th>
                <th class="th pe-5 md:pe-6">{{ 'Zuständig' | t }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
              @for (f of next(); track f.id) {
                <tr class="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.02]" [routerLink]="['/schwachstellen']" [queryParams]="{ id: f.id }">
                  <td class="td ps-5 md:ps-6">
                    <span class="font-mono text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ f.cve }}</span>
                    @if (f.kev) {
                      <span class="ms-2 rounded bg-error-50 px-1.5 py-0.5 text-theme-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400">{{ 'ausgenutzt' | t }}</span>
                    }
                    <span class="block max-w-[320px] truncate text-theme-xs text-gray-500">{{ f.titel }}</span>
                  </td>
                  <td class="td whitespace-nowrap">{{ f.komponente }} <span class="font-mono text-theme-xs text-gray-500">{{ f.version }}</span></td>
                  <td class="td"><sp-sev [value]="f.schwere" /></td>
                  <td class="td"><sp-vex [value]="f.vex" /></td>
                  <td class="td whitespace-nowrap" [class.text-error-600]="soon(f.frist)" [class.font-medium]="soon(f.frist)">{{ rel(f.frist) }}</td>
                  <td class="td pe-5 whitespace-nowrap md:pe-6">{{ f.zustaendig }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Aktivität -->
      <section class="card p-5 md:p-6">
        <div class="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-gray-800 dark:text-white/90">{{ 'Protokoll' | t }}</h2>
            <p class="text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Jede Entscheidung ist nachvollziehbar' | t }}</p>
          </div>
          <a routerLink="/protokoll" class="shrink-0 text-theme-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400">{{ 'Alle anzeigen' | t }}</a>
        </div>
        <ol class="space-y-4">
          @for (a of store.audit().slice(0, 6); track a.id) {
            <li class="flex gap-3">
              <span class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-theme-xs font-medium" [class]="a.ki ? 'bg-brand-50 text-brand-500 dark:bg-brand-500/15' : 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400'">
                @if (a.ki) { <sp-icon name="sparkles" size="15" /> } @else { {{ initials(a.wer) }} }
              </span>
              <div class="min-w-0 text-theme-sm">
                <p class="text-gray-700 dark:text-gray-300"><span class="font-medium text-gray-800 dark:text-white/90">{{ a.wer }}</span> {{ a.aktion | t }} <span class="font-mono text-theme-xs">{{ a.objekt }}</span></p>
                <p class="text-theme-xs text-gray-500">{{ a.zeit | datum: 'zeit' }}</p>
              </div>
            </li>
          }
        </ol>
      </section>
    </div>
  `,
})
export class Overview {
  protected readonly selfHosted = DEPLOYMENT === 'self';
  protected store = inject(Store);
  protected today = new Date();
  /** Hat die Firma schon ein Pipeline-Token? (nur für Administratoren sichtbar) */
  private hasToken = signal(false);

  constructor() {
    if (this.store.isAdmin()) {
      this.store.listCITokens().then((t) => this.hasToken.set(t.length > 0)).catch(() => {});
      this.store.loadTeam().catch(() => {});
    }
  }

  /** Checkliste für neue Firmen; verschwindet, sobald die erste SBOM da ist. */
  protected firstSteps = computed(() => {
    if (this.store.loading() || this.store.kennzahlen().sboms > 0) return null;
    const admin = this.store.isAdmin();
    const team = this.store.members().length > 1 || this.store.invitations().length > 0;
    const steps: { id: string; title: string; text: string; action: string; link?: string; query?: Record<string, string>; done: boolean; next?: boolean }[] = [
      { id: 'firma', title: 'Firma angelegt', text: 'Deine Firma ist eingerichtet, du bist Administrator.', action: '', done: true },
      {
        id: 'pipeline',
        title: 'Pipeline verbinden',
        text: 'Token erzeugen und den fertigen Schritt für GitHub Actions, GitLab CI, Jenkins oder Azure DevOps kopieren.',
        action: 'Pipeline verbinden',
        link: admin ? '/pipelines' : undefined,
        done: this.hasToken(),
      },
      {
        id: 'sbom',
        title: 'Erste SBOM',
        text: 'Kommt automatisch aus der Pipeline. Oder lade eine CycloneDX- oder SPDX-Datei von Hand hoch.',
        action: 'SBOM hochladen',
        link: '/sboms',
        query: { hochladen: '1' },
        done: false,
      },
      { id: 'team', title: 'Team einladen', text: 'Entwickler, Security und Prüfer dazuholen.', action: 'Team einladen', link: admin ? '/team' : undefined, done: team },
    ];
    const next = steps.find((s) => !s.done && s.link);
    if (next) next.next = true;
    return { steps, done: steps.filter((s) => s.done).length };
  });

  protected active = computed(() => this.store.reports().filter((r) => r.stufen.some((s) => s.status === 'aktiv')));
  protected next = computed(() => this.store.kennzahlen().naechste);

  protected kpis = computed(() => {
    lang();
    const k = this.store.kennzahlen();
    const open = { length: k.offen };
    const all = { length: k.gesamt };
    const assessed = k.bewertet;
    const kev = k.kev;
    const pending = k.kiOffen;
    const viol = this.store.policies().filter((p) => p.aktiv && p.verstoesse > 0).length;
    const activeRules = this.store.policies().filter((p) => p.aktiv).length;
    const gray = 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300';
    const green = 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400';
    return [
      { label: t('Offene Befunde'), value: open.length, hint: kev ? t('{n} ausgenutzt', { n: kev }) : t('keiner ausgenutzt'), tone: kev ? 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400' : green, icon: 'shieldAlert', link: '/schwachstellen', query: {} as Record<string, string> },
      all.length
        ? { label: t('VEX bewertet'), value: t('{n} %', { n: num(Math.round((assessed / all.length) * 100)) }), hint: t('{n} offen', { n: all.length - assessed }), tone: all.length - assessed ? gray : green, icon: 'check', link: '/schwachstellen', query: {} as Record<string, string> }
        : { label: t('VEX bewertet'), value: '–', hint: t('keine Befunde'), tone: gray, icon: 'check', link: '/schwachstellen', query: {} as Record<string, string> },
      this.store.has('ki')
        ? { label: t('KI-Vorschläge'), value: pending, hint: pending ? t('warten auf Freigabe') : t('keine offen'), tone: pending ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400' : gray, icon: 'sparkles', link: '/schwachstellen', query: { ki: '1' } as Record<string, string> }
        : { label: 'SBOMs', value: this.store.kennzahlen().sboms, hint: t('überwacht'), tone: gray, icon: 'tree', link: '/sboms', query: {} as Record<string, string> },
      { label: t('Policy-Verstöße'), value: viol, hint: viol ? t('{n} aktive Regeln', { n: activeRules }) : t('keine Verstöße'), tone: viol ? 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400' : green, icon: 'shieldCheck', link: '/policies', query: {} as Record<string, string> },
    ];
  });

  protected duty = computed(() => {
    lang();
    const text: Record<string, string> = {
      'CRA Art. 14': 'CRA Art. 14: Frühwarnung 24 h, Meldung 72 h, Abschluss 14 Tage',
      'NIS2 Art. 23': 'NIS2 Art. 23: Frühwarnung 24 h, Meldung 72 h, Abschluss 1 Monat',
      Kundenvertrag: 'Kundenverträge: Erstinfo 12 h, Analyse 48 h, Abschluss 7 Tage',
    };
    return [...new Set(this.store.reports().map((r) => r.regelwerk))].map((r) => t(text[r])).join(' · ');
  });
  protected rel = (d: Date) => relUntil(d, this.store.now());
  protected soon = (d: Date) => d.getTime() - this.store.now() < 3 * 86_400_000;
  protected initials = (n: string) => n.split(' ').map((p) => p[0]).join('').slice(0, 2);
}
