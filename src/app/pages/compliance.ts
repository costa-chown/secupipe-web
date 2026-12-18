import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/data/store.service';
import { Requirement } from '../core/data/models';
import { DatumPipe, SpIcon, SpReqStatus, SpStatus, SpPager, paged } from '../shared/ui/ui';
import { TPipe } from '../core/i18n/i18n';

const HEAD = 'mb-6 flex flex-wrap items-end justify-between gap-4';

/* ---------------- Anforderungen ---------------- */
@Component({
  selector: 'sp-requirements',
  imports: [SpReqStatus, SpIcon, TPipe],
  template: `
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Anforderungen' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Regelwerke mit automatisch verknüpften Nachweisen' | t }}</p>
      </div>
      <div class="flex flex-wrap rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900" role="group" [attr.aria-label]="'Regelwerk' | t">
        @for (f of frameworks(); track f) {
          <button type="button" class="h-9 rounded-md px-3 text-theme-sm font-medium" [class]="fw() === f ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400'" (click)="fw.set(f)">{{ f | t }}</button>
        }
      </div>
    </div>

    <div class="mb-6 card p-5 md:p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-theme-sm text-gray-500">{{ 'Erfüllungsgrad' | t }} {{ fw() | t }}</p>
          <p class="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">{{ score() }} %</p>
        </div>
        <div class="flex flex-wrap gap-4 text-theme-sm text-gray-600 dark:text-gray-400">
          @for (c of counts(); track c.label) { <span><span class="font-semibold text-gray-800 dark:text-white/90">{{ c.n }}</span> {{ c.label | t }}</span> }
        </div>
      </div>
      <div class="mt-4 flex h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <div class="bg-success-500" [style.width.%]="share('erfuellt')"></div>
        <div class="bg-warning-500" [style.width.%]="share('teilweise')"></div>
        <div class="bg-error-500" [style.width.%]="share('offen')"></div>
      </div>
    </div>

    <div class="card overflow-x-auto">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">ID</th><th class="th">{{ 'Anforderung' | t }}</th><th class="th">{{ 'Nachweise' | t }}</th><th class="th">{{ 'Status' | t }}</th><th class="th pe-5"></th></tr></thead>
        @for (g of groups(); track g.name) {
          <tbody>
            <tr class="bg-gray-50 dark:bg-white/[0.02]"><td colspan="5" class="px-5 py-2 text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ g.name }} <span class="text-gray-500">{{ g.items.length }}</span></td></tr>
            @for (r of g.items; track r.id) {
              <tr class="border-b border-gray-100 last:border-0 dark:border-gray-800">
                <td class="td ps-5 font-mono text-theme-xs whitespace-nowrap text-gray-600 dark:text-gray-400">{{ r.id }}</td>
                <td class="td"><span class="font-medium text-gray-800 dark:text-white/90">{{ r.titel }}</span><span class="block text-theme-xs text-gray-500">{{ r.referenz }}</span></td>
                <td class="td">
                  <div class="flex flex-wrap gap-1">
                    @for (n of r.nachweise; track n) { <span class="inline-flex items-center gap-1 rounded-md border border-gray-200 px-1.5 py-0.5 font-mono text-theme-xs dark:border-gray-800"><span class="size-1.5 rounded-full bg-success-500"></span>{{ n }}</span> }
                    @if (!r.nachweise.length) { <span class="text-theme-xs text-gray-500">{{ 'kein Nachweis' | t }}</span> }
                  </div>
                  @if (r.automatisch) { <span class="mt-1 block text-theme-xs text-gray-500">{{ 'wird automatisch aktualisiert' | t }}</span> }
                </td>
                <td class="td"><sp-req [value]="r.status" /></td>
                <td class="td pe-5 text-end">
                  @if (r.status !== 'erfuellt') {
                    <button type="button" class="btn btn-outline btn-sm"><sp-icon name="sparkles" size="15" />{{ 'Zuordnen' | t }}</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        }
      </table>
    </div>
  `,
})
export class Requirements {
  protected store = inject(Store);
  protected frameworks = computed(() => [...new Set(this.store.requirements().map((r) => r.framework))]);
  protected fw = signal(this.store.has('produkte') ? 'CRA Anhang I' : this.store.has('infrastruktur') ? 'BSI IT-Grundschutz' : 'NIS2 Art. 21');
  protected rows = computed(() => this.store.requirements().filter((r) => r.framework === this.fw()));
  protected groups = computed(() => {
    const m = new Map<string, Requirement[]>();
    for (const r of this.rows()) m.set(r.gruppe, [...(m.get(r.gruppe) ?? []), r]);
    return [...m].map(([name, items]) => ({ name, items }));
  });
  protected score = computed(() => {
    const r = this.rows();
    const pts = r.reduce((s, x) => s + (x.status === 'erfuellt' ? 1 : x.status === 'teilweise' ? 0.5 : 0), 0);
    return Math.round((pts / Math.max(1, r.length)) * 100);
  });
  protected counts = computed(() => {
    const r = this.rows();
    return [
      { label: 'erfüllt', n: r.filter((x) => x.status === 'erfuellt').length },
      { label: 'teilweise', n: r.filter((x) => x.status === 'teilweise').length },
      { label: 'offen', n: r.filter((x) => x.status === 'offen').length },
      { label: 'nicht bewertet', n: r.filter((x) => x.status === 'nicht_bewertet').length },
    ];
  });
  protected share = (s: string) => (this.rows().filter((x) => x.status === s).length / Math.max(1, this.rows().length)) * 100;
}

/* ---------------- Nachweise ---------------- */
@Component({
  selector: 'sp-evidence',
  imports: [FormsModule, SpIcon, DatumPipe, TPipe, SpPager],
  template: `
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Nachweise' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Belege aus Pipelines, Agenten und Entscheidungen, gebündelt als Nachweispaket für Audit oder Behörde' | t }}</p>
      </div>
      <form class="flex flex-wrap items-center gap-2" (submit)="build($event)">
        <select class="field" name="fw" [(ngModel)]="pkgFw" [attr.aria-label]="'Regelwerk für das Paket' | t">
          <option>CRA</option><option>BSI IT-Grundschutz</option><option>NIS2</option><option>ISO 27001</option>
        </select>
        <button type="submit" class="btn btn-primary" [disabled]="building()"><sp-icon name="download" size="18" />{{ (building() ? 'Wird erstellt …' : 'Nachweispaket erstellen') | t }}</button>
      </form>
    </div>
    @if (last()) {
      <div class="mb-6 flex items-center gap-3 rounded-xl border border-success-200 bg-success-25 px-4 py-3 text-theme-sm text-success-800 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-300" role="status">
        <sp-icon name="check" size="18" />
        <span class="flex-1">{{ 'Nachweispaket {id} erstellt: Übersicht, Anforderungen, SBOMs, VEX, Sicherheitsberichte, Meldungen und Protokoll als ZIP.' | t: { id: last()! } }}</span>
        <button type="button" class="btn btn-outline btn-sm" (click)="download(last()!)"><sp-icon name="download" size="16" />{{ 'Herunterladen' | t }}</button>
      </div>
    }
    @if (error()) {
      <p class="mb-6 rounded-xl bg-error-25 px-4 py-3 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ error() }}</p>
    }
    <div class="card overflow-hidden"><div class="overflow-x-auto">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">ID</th><th class="th">{{ 'Nachweis' | t }}</th><th class="th">{{ 'Typ' | t }}</th><th class="th">{{ 'Regelwerk' | t }}</th><th class="th">{{ 'Quelle' | t }}</th><th class="th pe-5">{{ 'Erstellt' | t }}</th></tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (e of pgEvidence.rows(); track e.id) {
            <tr>
              <td class="td ps-5 font-mono text-theme-xs">{{ e.id }}</td>
              <td class="td font-medium text-gray-800 dark:text-white/90">{{ e.titel }}@if (e.datei) { <button type="button" class="ms-2 inline-flex items-center gap-1 text-theme-xs font-medium text-brand-500" (click)="download(e.id)"><sp-icon name="download" size="14" />{{ 'Herunterladen' | t }}</button> }</td>
              <td class="td">{{ e.typ | t }}</td>
              <td class="td">{{ e.framework | t }}</td>
              <td class="td">{{ e.quelle }}</td>
              <td class="td pe-5 whitespace-nowrap">{{ e.erstellt | datum: 'zeit' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div><sp-pager [p]="pgEvidence" />
    </div>
  `,
})
export class EvidencePage {
  protected pgEvidence = paged(computed(() => this.store.evidence()));
  protected store = inject(Store);
  protected pkgFw = 'CRA';
  protected building = signal(false);
  protected last = signal<string | null>(null);
  protected error = signal<string | null>(null);
  protected build(e: Event) {
    e.preventDefault();
    this.building.set(true);
    this.store
      .buildPackage(this.pkgFw)
      .then((id) => this.last.set(id))
      .finally(() => this.building.set(false));
  }
  protected async download(id: string) {
    this.error.set(null);
    try {
      await this.store.downloadPackage(id);
    } catch (err) {
      this.error.set((err as Error).message);
    }
  }
}
