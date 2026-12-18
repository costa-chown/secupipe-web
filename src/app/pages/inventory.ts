import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SbomRow, Store } from '../core/data/store.service';
import { Finding, InfraAsset, PolicyVerstoss, Sbom, SbomComponent, SbomUpload } from '../core/data/models';
import { SpVexImport } from '../shared/vex-import';
import { DatumPipe, SpIcon, SpStatus, SpTip, SpVex, SpPager, ServerPaged, paged } from '../shared/ui/ui';
import { SpModuleOff } from '../shared/ui/ui';
import { TPipe, lang, num, t } from '../core/i18n/i18n';

/** Text mit Platzhaltern, wird erst beim Anzeigen übersetzt (folgt dem Sprachwechsel). */
type Msg = { k: string; p?: Record<string, string | number> };

const HEAD = 'mb-6 flex flex-wrap items-end justify-between gap-4';

/* ---------------- Produkte ---------------- */
@Component({
  selector: 'sp-products',
  imports: [SpModuleOff, RouterLink, SpStatus, DatumPipe, TPipe],
  template: `
    @if (!store.loading() && !store.has('produkte')) {
      <sp-module-off label="Produkte & CRA" />
    } @else {
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Produkte' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Produkte mit digitalen Elementen nach CRA, mit Einstufung, Supportzeitraum und Dokumentation' | t }}</p>
      </div>
    </div>
    <div class="grid gap-6 md:grid-cols-2 2xl:grid-cols-4">
      @for (p of store.products(); track p.id) {
        <a [routerLink]="['/produkte', p.id]" class="card flex flex-col p-5 transition-colors hover:border-brand-300 md:p-6 dark:hover:border-brand-500/40">
          <div class="flex items-start justify-between gap-2">
            <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">{{ p.name }}</h2>
            <sp-status [label]="p.klasse | t" [tone]="p.klasse === 'Standard' ? 'gray' : 'amber'" />
          </div>
          <p class="mt-1 text-theme-sm text-gray-500">{{ p.beschreibung }}</p>
          <dl class="mt-5 grid grid-cols-2 gap-3 text-theme-sm">
            <div><dt class="text-theme-xs text-gray-500">{{ 'Aktuelle Version' | t }}</dt><dd class="font-mono text-gray-800 dark:text-white/90">{{ p.versionen[0].version }}</dd></div>
            <div><dt class="text-theme-xs text-gray-500">{{ 'Support bis' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ p.supportBis | datum }}</dd></div>
            <div><dt class="text-theme-xs text-gray-500">{{ 'Offene Befunde' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ open(p.versionen) }}</dd></div>
            <div><dt class="text-theme-xs text-gray-500">{{ 'Versionen im Markt' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ p.versionen.length }}</dd></div>
          </dl>
          <div class="mt-5">
            <div class="flex justify-between text-theme-xs text-gray-500"><span>{{ 'Technische Dokumentation' | t }}</span><span>{{ done(p.dokumentation) }}/{{ p.dokumentation.length }}</span></div>
            <div class="mt-1.5 h-2 rounded-full bg-gray-100 dark:bg-gray-800">
              <div class="h-2 rounded-full bg-brand-500" [style.width.%]="(done(p.dokumentation) / p.dokumentation.length) * 100"></div>
            </div>
          </div>
        </a>
      }
    </div>
    }
  `,
})
export class Products {
  protected store = inject(Store);
  protected open = (v: { offene: number }[]) => v.reduce((s, x) => s + x.offene, 0);
  protected done = (d: { erledigt: boolean }[]) => d.filter((x) => x.erledigt).length;
}

@Component({
  selector: 'sp-product-detail',
  imports: [RouterLink, SpIcon, SpStatus, SpVex, DatumPipe, TPipe, SpPager],
  template: `
    @if (product(); as p) {
      <a routerLink="/produkte" class="mb-4 inline-flex items-center gap-1.5 text-theme-sm text-gray-500 hover:text-gray-800 dark:hover:text-white/90"><sp-icon name="arrowLeft" size="16" />{{ 'Alle Produkte' | t }}</a>
      <div class="${HEAD}">
        <div>
          <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ p.name }}</h1>
          <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ p.beschreibung }} · {{ 'CRA-Klasse' | t }} {{ p.klasse | t }} · {{ 'Support bis' | t }} {{ p.supportBis | datum }}</p>
        </div>
      </div>
      <div class="tabs mb-6 flex gap-1 border-b border-gray-200 dark:border-gray-800">
        @for (tb of tabs; track tb) {
          <button type="button" class="-mb-px border-b-2 px-3 py-2.5 text-theme-sm font-medium" [class]="tab() === tb ? 'border-brand-500 text-brand-500' : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-white/90'" (click)="tab.set(tb)">{{ tb | t }}</button>
        }
      </div>

      @switch (tab()) {
        @case ('Versionen') {
          <div class="card overflow-x-auto">
            <table class="min-w-full">
              <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Version' | t }}</th><th class="th">{{ 'Veröffentlicht' | t }}</th><th class="th">SBOM</th><th class="th">{{ 'Signatur' | t }}</th><th class="th pe-5">{{ 'Offene Befunde' | t }}</th></tr></thead>
              <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
                @for (v of p.versionen; track v.version) {
                  <tr>
                    <td class="td ps-5 font-mono font-medium text-gray-800 dark:text-white/90">{{ v.version }}</td>
                    <td class="td">{{ v.release | datum }}</td>
                    <td class="td"><a class="font-mono text-theme-xs text-brand-500 hover:underline" [routerLink]="['/sboms', v.sbomId]">{{ v.sbomId }}</a></td>
                    <td class="td"><sp-status [label]="(v.signiert ? 'cosign gültig' : 'unsigniert') | t" [tone]="v.signiert ? 'green' : 'red'" /></td>
                    <td class="td pe-5">{{ v.offene }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        @case ('Befunde') {
          <div class="card overflow-hidden"><div class="overflow-x-auto">
            <table class="min-w-full">
              <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Schwachstelle' | t }}</th><th class="th">{{ 'Komponente' | t }}</th><th class="th pe-5">VEX</th></tr></thead>
              <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
                @for (f of pgFindings.rows(); track f.id) {
                  <tr class="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.02]" [routerLink]="['/schwachstellen']" [queryParams]="{ id: f.id }">
                    <td class="td ps-5 font-mono text-gray-800 dark:text-white/90">{{ f.cve }}</td>
                    <td class="td">{{ f.komponente }} {{ f.version }}</td>
                    <td class="td pe-5"><sp-vex [value]="f.vex" /></td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="td py-10 text-center text-gray-500">{{ 'Keine Befunde für dieses Produkt.' | t }}</td></tr>
                }
              </tbody>
            </table>
          </div><sp-pager [p]="pgFindings" />
    </div>
        }
        @case ('Dokumentation') {
          <div class="card p-5 md:p-6">
            <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Technische Dokumentation nach Anhang VII' | t }}</h2>
            <p class="mb-4 text-theme-sm text-gray-500">{{ 'Aufbewahrung 10 Jahre oder Supportzeitraum, je nachdem was länger ist.' | t }}</p>
            <ul class="divide-y divide-gray-100 dark:divide-gray-800">
              @for (d of p.dokumentation; track d.punkt) {
                <li class="flex items-center justify-between gap-3 py-3">
                  <span class="flex items-center gap-3 text-theme-sm text-gray-700 dark:text-gray-300">
                    <span class="flex size-6 items-center justify-center rounded-full" [class]="d.erledigt ? 'bg-success-50 text-success-600 dark:bg-success-500/15' : 'border border-dashed border-gray-300 text-transparent dark:border-gray-700'"><sp-icon name="check" size="14" /></span>
                    {{ d.punkt }}
                  </span>
                  @if (!d.erledigt) {
                    <button type="button" class="btn btn-outline btn-sm"><sp-icon name="sparkles" size="15" />{{ 'Entwurf erstellen' | t }}</button>
                  } @else {
                    <span class="text-theme-xs text-gray-500">{{ 'vorhanden' | t }}</span>
                  }
                </li>
              }
            </ul>
          </div>
        }
      }
    }
  `,
})
export class ProductDetail {
  protected store = inject(Store);
  private id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected product = computed(() => this.store.products().find((p) => p.id === this.id));
  protected tabs = ['Versionen', 'Befunde', 'Dokumentation'] as const;
  protected tab = signal<(typeof this.tabs)[number]>('Versionen');
  /** Befunde aller Versionen des Produkts, seitenweise vom Server */
  protected pgFindings = new ServerPaged<Finding, { produkt: string }>(
    () => ({ produkt: this.product()?.name ?? '' }),
    (q, offset, limit) => (q.produkt ? this.store.findingsPage({ ...q, offset, limit }) : Promise.resolve({ eintraege: [], gesamt: 0 })),
    () => this.store.findingsVersion(),
  );
}

/* ---------------- Infrastruktur ---------------- */
@Component({
  selector: 'sp-infra',
  imports: [SpModuleOff, FormsModule, SpStatus, SpIcon, TPipe, SpPager],
  template: `
    @if (!store.loading() && !store.has('infrastruktur')) {
      <sp-module-off label="Infrastruktur" />
    } @else {
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Infrastruktur' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Rechenzentrum, Cloud und Kubernetes in einer Sicht, mit Patch-Stand und Grundschutz-Bausteinen' | t }}</p>
      </div>
      <div class="flex rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900" role="group" [attr.aria-label]="'Umgebung' | t">
        @for (e of envs; track e) {
          <button type="button" class="h-9 rounded-md px-3 text-theme-sm font-medium" [class]="env() === e ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400'" (click)="env.set(e)">{{ e | t }}</button>
        }
      </div>
    </div>

    <div class="mb-6 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
      @for (s of stats(); track s.label) {
        <div class="card p-5">
          <p class="text-theme-sm text-gray-500">{{ s.label | t }}</p>
          <p class="mt-2 text-title-sm font-bold text-gray-800 dark:text-white/90">{{ s.value }}</p>
        </div>
      }
    </div>

    <div class="card overflow-hidden"><div class="overflow-x-auto">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800">
          <th class="th ps-5">{{ 'System' | t }}</th><th class="th">{{ 'Typ' | t }}</th><th class="th">{{ 'Standort' | t }}</th><th class="th">{{ 'Offene Befunde' | t }}</th><th class="th">{{ 'Patch-Stand' | t }}</th><th class="th">CIS</th><th class="th pe-5">{{ 'Bausteine' | t }}</th>
        </tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (a of pgInfra.rows(); track a.id) {
            <tr>
              <td class="td ps-5">
                <span class="font-mono font-medium text-gray-800 dark:text-white/90">{{ a.name }}</span>
                @if (a.erreichbar) { <span class="ms-2 rounded bg-warning-50 px-1.5 py-0.5 text-theme-xs text-warning-700 dark:bg-warning-500/15 dark:text-warning-400">{{ 'von außen erreichbar' | t }}</span> }
                <span class="block text-theme-xs text-gray-500">{{ a.system }}</span>
              </td>
              <td class="td">{{ a.typ | t }}</td>
              <td class="td whitespace-nowrap">{{ a.standort }}</td>
              <td class="td">{{ a.offene }} @if (a.kritisch) { <span class="text-theme-xs font-medium text-error-600">· {{ '{n} kritisch' | t: { n: a.kritisch } }}</span> }</td>
              <td class="td">
                @if (a.pakete) {
                  <sp-status [label]="(a.patchAlterTage === 1 ? '{n} Tag alt' : '{n} Tage alt') | t: { n: a.patchAlterTage }" [tone]="a.patchAlterTage > 30 ? 'red' : a.patchAlterTage > 14 ? 'amber' : 'green'" />
                } @else { <span class="text-gray-500">{{ 'verwaltet' | t }}</span> }
              </td>
              <td class="td">
                <div class="flex items-center gap-2">
                  <div class="h-1.5 w-16 rounded-full bg-gray-100 dark:bg-gray-800"><div class="h-1.5 rounded-full" [class]="a.cis >= 85 ? 'bg-success-500' : a.cis >= 75 ? 'bg-warning-500' : 'bg-error-500'" [style.width.%]="a.cis"></div></div>
                  <span class="font-mono text-theme-xs">{{ a.cis }}</span>
                </div>
              </td>
              <td class="td pe-5"><div class="flex flex-wrap gap-1">@for (b of a.bausteine; track b) { <span class="rounded border border-gray-200 px-1.5 py-0.5 font-mono text-theme-xs dark:border-gray-800">{{ b }}</span> }</div></td>
            </tr>
          }
        </tbody>
      </table>
    </div><sp-pager [p]="pgInfra" />
    </div>
    <p class="mt-3 flex items-center gap-1.5 text-theme-xs text-gray-500"><sp-icon name="link" size="14" />{{ 'Daten aus Server-Agent, vCenter, Proxmox, STACKIT, Open Telekom Cloud und Kubernetes-Agent' | t }}</p>
    }
  `,
})
export class Infra {
  protected pgInfra = paged(computed(() => this.rows()));
  protected store = inject(Store);
  protected envs = ['Alle', 'Rechenzentrum', 'Cloud', 'Kubernetes'] as const;
  protected env = signal<(typeof this.envs)[number]>('Alle');
  protected rows = computed<InfraAsset[]>(() => this.store.infra().filter((a) => this.env() === 'Alle' || a.umgebung === this.env()));
  protected stats = computed(() => {
    const r = this.rows();
    return [
      { label: 'Systeme', value: r.length },
      { label: 'Offene Befunde', value: r.reduce((s, a) => s + a.offene, 0) },
      { label: 'Patch älter als 30 Tage', value: r.filter((a) => a.pakete && a.patchAlterTage > 30).length },
      { label: 'Ø CIS-Wert', value: Math.round(r.reduce((s, a) => s + a.cis, 0) / Math.max(1, r.length)) },
    ];
  });
}

/** Ökosystem einer Komponente aus dem Typ der Paket-URL. */
const ECOSYSTEMS: Record<string, string> = {
  golang: 'Go', npm: 'npm', github: 'GitHub Actions', maven: 'Maven', pypi: 'PyPI', deb: 'Debian', apk: 'Alpine',
  rpm: 'RPM', nuget: 'NuGet', cargo: 'Cargo', gem: 'RubyGems', composer: 'Composer', docker: 'Docker', oci: 'OCI', generic: 'Sonstige',
};
function ecosystem(purl: string): { id: string; label: string } {
  const type = /^pkg:([a-z0-9.+-]+)\//i.exec(purl ?? '')?.[1]?.toLowerCase();
  if (!type) return { id: '-', label: 'ohne PURL' };
  // deb-Pakete: Ubuntu nicht als Debian beschriften
  if (type === 'deb' && /^pkg:deb\/ubuntu\//i.test(purl)) return { id: type, label: 'Ubuntu' };
  return { id: type, label: ECOSYSTEMS[type] ?? type };
}

/* ---------------- SBOMs ---------------- */
@Component({
  selector: 'sp-sboms',
  imports: [RouterLink, FormsModule, SpIcon, SpStatus, DatumPipe, TPipe, SpTip, SpPager],
  template: `
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">SBOMs</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Stücklisten aus CI/CD, Agenten und Firmware-Analyse, geprüft nach BSI TR-03183' | t }}</p>
      </div>
      @if (!open()) {
        <button type="button" class="btn btn-primary" (click)="openUpload()"><sp-icon name="upload" size="18" />{{ 'SBOM hochladen' | t }}</button>
      }
    </div>

    @if (open()) {
      <section class="card mb-6 p-5 md:p-6" aria-labelledby="upload-title">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 id="upload-title" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'SBOM hochladen' | t }}</h2>
            <p class="mt-1 text-theme-sm text-gray-500">{{ 'Jede Komponente wird sofort mit der Schwachstellendatenbank OSV abgeglichen. Danach prüft Secupipe die SBOM regelmäßig erneut.' | t }}</p>
          </div>
          <button type="button" class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5" (click)="close()" [attr.aria-label]="'Hochladen schließen' | t"><sp-icon name="x" size="18" /></button>
        </div>

        @if (result(); as r) {
          <div class="mt-5 rounded-xl border p-5" [class]="r.gesamt ? 'border-error-200 bg-error-25 dark:border-error-500/30 dark:bg-error-500/10' : 'border-success-200 bg-success-25 dark:border-success-500/30 dark:bg-success-500/10'" role="status">
            <p class="text-base font-semibold text-gray-800 dark:text-white/90">
              @if (r.fehler) {
                {{ 'SBOM gespeichert, Abgleich fehlgeschlagen' | t }}
              } @else if (r.gesamt) {
                {{ (r.gesamt === 1 ? '{n} Schwachstelle in {asset} {version}' : '{n} Schwachstellen in {asset} {version}') | t: { n: r.gesamt, asset: r.asset, version: r.version } }}
              } @else {
                {{ 'Keine bekannten Schwachstellen in {asset} {version}' | t: { asset: r.asset, version: r.version } }}
              }
            </p>
            <p class="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">
              @if (r.fehler) { {{ r.fehler | t }} } @else {
                {{ (r.komponenten === 1 ? '{n} Komponente gelesen ({format}), {m} davon abgeglichen.' : '{n} Komponenten gelesen ({format}), {m} davon abgeglichen.') | t: { n: r.komponenten, format: r.format, m: r.abgleichbar } }}
                @if (r.gesamt && r.neu < r.gesamt) { {{ (r.neu === 1 ? '{n} Befund ist neu, die übrigen waren schon bekannt.' : '{n} Befunde sind neu, die übrigen waren schon bekannt.') | t: { n: r.neu } }} }
                @if (r.abgleichbar < r.komponenten) { {{ (r.komponenten - r.abgleichbar === 1 ? '{n} Komponente hat keine Paket-URL mit Version und konnte nicht geprüft werden.' : '{n} Komponenten haben keine Paket-URL mit Version und konnten nicht geprüft werden.') | t: { n: r.komponenten - r.abgleichbar } }} }
              }
            </p>
            <div class="mt-4 flex flex-wrap gap-2">
              @if (r.gesamt) {
                <a class="btn btn-primary btn-sm" routerLink="/schwachstellen">{{ 'Befunde bewerten' | t }}</a>
              }
              <a class="btn btn-outline btn-sm" [routerLink]="['/sboms', r.id]">{{ 'SBOM öffnen' | t }}</a>
              <button type="button" class="btn btn-outline btn-sm" (click)="reset()">{{ 'Weitere SBOM hochladen' | t }}</button>
            </div>
          </div>
        } @else {
          <form class="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]" (submit)="$event.preventDefault(); submit()">
            <label
              class="flex min-h-[176px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors"
              [class]="drag() ? 'border-brand-500 bg-brand-25 dark:bg-brand-500/10' : file() ? 'border-gray-300 bg-gray-50 dark:border-gray-700 dark:bg-white/[0.02]' : 'border-gray-300 hover:border-brand-300 dark:border-gray-700'"
              (dragover)="$event.preventDefault(); drag.set(true)" (dragleave)="drag.set(false)" (drop)="onDrop($event)"
            >
              <input type="file" class="sr-only" accept=".json,.xml,application/json,application/xml,text/xml" (change)="onPick($event)" />
              <span class="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"><sp-icon name="upload" size="20" /></span>
              @if (file(); as f) {
                <span class="mt-3 font-medium text-gray-800 dark:text-white/90">{{ f.name }}</span>
                <span class="mt-1 text-theme-sm text-gray-500">{{ info() ? msg(info()!) : kb(f.size) }} · {{ 'andere Datei wählen' | t }}</span>
              } @else {
                <span class="mt-3 font-medium text-gray-800 dark:text-white/90">{{ 'Datei hierher ziehen oder auswählen' | t }}</span>
                <span class="mt-1 text-theme-sm text-gray-500">{{ 'CycloneDX als JSON oder XML, SPDX als JSON, bis 25 MB' | t }}</span>
              }
            </label>

            <div class="flex flex-col gap-4">
              @if (store.has('produkte') && store.products().length) {
                <div>
                  <label class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300" for="sb-produkt">{{ 'Gehört zu' | t }}</label>
                  <select id="sb-produkt" class="field w-full" [ngModel]="produkt()" (ngModelChange)="produkt.set($event)" name="produkt">
                    @for (p of store.products(); track p.id) { <option [value]="p.id">{{ 'Produkt: {name}' | t: { name: p.name } }}</option> }
                    <option value="">{{ 'Anderes System oder Anwendung' | t }}</option>
                  </select>
                </div>
              }
              @if (!produkt()) {
                <div>
                  <label class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300" for="sb-asset">{{ 'System oder Anwendung' | t }}</label>
                  <input id="sb-asset" class="field w-full" [ngModel]="asset()" (ngModelChange)="asset.set($event)" name="asset" [placeholder]="'z. B. Kundenportal' | t" maxlength="200" />
                </div>
              }
              <div>
                <label class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300" for="sb-version">{{ 'Version' | t }}</label>
                <input id="sb-version" class="field w-full font-mono" [ngModel]="version()" (ngModelChange)="version.set($event)" name="version" [placeholder]="'z. B. 3.1.0' | t" maxlength="100" />
              </div>
              @if (error()) {
                <p class="rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ msg(error()!) }}</p>
              }
              <div class="mt-auto flex flex-wrap items-center gap-3">
                <button type="submit" class="btn btn-primary" [disabled]="!file() || busy() || (!produkt() && !asset().trim())">
                  {{ (busy() ? 'Wird abgeglichen …' : 'Hochladen und prüfen') | t }}
                </button>
                @if (busy()) { <span class="text-theme-sm text-gray-500">{{ 'Das dauert bei großen SBOMs bis zu einer Minute.' | t }}</span> }
              </div>
            </div>
          </form>
        }
      </section>
    }

    <div class="card overflow-hidden">
      <!-- Telefon: eine Karte je SBOM statt der breiten Tabelle -->
      <ul class="divide-y divide-gray-100 md:hidden dark:divide-gray-800">
        @for (s of pgSboms.rows(); track s.id) {
          <li>
            <a class="block px-4 py-3.5 active:bg-gray-50 dark:active:bg-white/[0.02]" [routerLink]="['/sboms', s.id]">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="truncate font-medium text-gray-800 dark:text-white/90">{{ s.asset }}</p>
                  <p class="mt-0.5 break-all font-mono text-theme-xs text-gray-500">{{ s.version }}</p>
                </div>
                <span class="shrink-0 text-end text-theme-sm" [class.font-semibold]="offene(s) > 0" [class.text-error-600]="offene(s) > 0" [class.text-gray-500]="!offene(s)">
                  {{ (offene(s) === 1 ? '{n} Befund' : '{n} Befunde') | t: { n: offene(s) } }}
                </span>
              </div>
              <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-theme-xs text-gray-500">
                <sp-status [label]="'{n} % vollständig' | t: { n: s.vollstaendigkeit }" [tone]="s.vollstaendigkeit >= 95 ? 'green' : s.vollstaendigkeit >= 85 ? 'amber' : 'red'" />
                <span>{{ (s.komponentenAnzahl === 1 ? '{n} Komponente' : '{n} Komponenten') | t: { n: s.komponentenAnzahl } }}</span>
                <time class="whitespace-nowrap">{{ s.erstellt | datum: 'voll' }}</time>
              </div>
              <p class="mt-1 truncate text-theme-xs text-gray-400">{{ s.id }} · {{ s.format }} · {{ s.quelle }}</p>
            </a>
          </li>
        } @empty {
          <li class="px-4 py-12 text-center text-theme-sm text-gray-500">{{ pgSboms.loading() ? ('Wird geladen …' | t) : ('Noch keine SBOM. Lade die erste hoch, um deine Komponenten auf Schwachstellen zu prüfen.' | t) }}</li>
        }
      </ul>
      <div class="hidden overflow-x-auto md:block">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Asset' | t }}</th><th class="th">{{ 'Version' | t }}</th><th class="th">{{ 'Format' | t }}</th><th class="th">{{ 'Komponenten' | t }}</th><th class="th">{{ 'Offene Befunde' | t }}</th><th class="th"><span class="inline-flex cursor-help items-center gap-1" tabindex="0" [spTip]="trTip()">TR-03183 <sp-icon name="info" size="14" class="text-gray-400" /></span></th><th class="th pe-5">{{ 'Erstellt' | t }}</th></tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (s of pgSboms.rows(); track s.id) {
            <tr class="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.02]" [routerLink]="['/sboms', s.id]">
              <td class="td ps-5"><span class="font-medium text-gray-800 dark:text-white/90">{{ s.asset }}</span><span class="block font-mono text-theme-xs text-gray-500">{{ s.id }} · {{ s.quelle }}</span></td>
              <td class="td font-mono text-theme-xs">{{ s.version }}</td>
              <td class="td whitespace-nowrap">{{ s.format }}</td>
              <td class="td">{{ s.komponentenAnzahl }}</td>
              <td class="td" [class.font-semibold]="offene(s) > 0" [class.text-error-600]="offene(s) > 0">{{ offene(s) }}</td>
              <td class="td" (click)="$event.stopPropagation()"><span class="inline-flex cursor-help" tabindex="0" [spTip]="trTip()"><sp-status [label]="'{n} % vollständig' | t: { n: s.vollstaendigkeit }" [tone]="s.vollstaendigkeit >= 95 ? 'green' : s.vollstaendigkeit >= 85 ? 'amber' : 'red'" /></span></td>
              <td class="td pe-5 whitespace-nowrap">{{ s.erstellt | datum: 'voll' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="td py-12 text-center text-gray-500">{{ pgSboms.loading() ? ('Wird geladen …' | t) : ('Noch keine SBOM. Lade die erste hoch, um deine Komponenten auf Schwachstellen zu prüfen.' | t) }}</td></tr>
          }
        </tbody>
      </table>
    </div><sp-pager [p]="pgSboms" />
    </div>
  `,
})
export class Sboms {
  /** SBOMs seitenweise vom Server, ohne Komponentenlisten */
  protected pgSboms = new ServerPaged<SbomRow, object>(
    () => ({}),
    (_, offset, limit) => this.store.sbomsPage({ offset, limit }),
    () => this.store.sbomsVersion(),
  );
  protected store = inject(Store);
  /** Erklärung der Prozentzahl, in der aktuellen Sprache */
  protected trTip = computed(() => {
    lang();
    return t('Vollständigkeit nach BSI TR-03183-2: Anteil der Pflichtangaben je Komponente – Version, Paket-URL (PURL), Lizenz und Prüfsumme. Grün ab 95 %, Gelb ab 85 %, darunter Rot. Für den Schwachstellenabgleich reichen Version und PURL; für den Nachweis nach CRA sollten auch Lizenz und Prüfsumme vorhanden sein.');
  });
  protected open = signal(false);
  protected file = signal<File | null>(null);
  protected info = signal<Msg | null>(null);
  protected drag = signal(false);
  protected produkt = signal('');
  protected asset = signal('');
  protected version = signal('');
  protected busy = signal(false);
  protected error = signal<Msg | null>(null);
  protected result = signal<SbomUpload | null>(null);

  /** Summe der offenen Befunde aller Komponenten */
  protected offene = (s: SbomRow) => s.offeneBefunde;
  protected kb = (n: number) =>
    n < 1024 * 1024 ? num(Math.max(1, Math.round(n / 1024))) + ' KB' : num(n / 1024 / 1024, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB';
  protected msg = (m: Msg) => t(m.k, m.p);

  constructor() {
    // »Erste Schritte« auf der Übersicht verlinkt direkt auf das Hochladen
    if (inject(ActivatedRoute).snapshot.queryParamMap.get('hochladen') === '1' && this.store.canWrite()) this.open.set(true);
  }

  protected openUpload() {
    this.reset();
    this.open.set(true);
  }

  protected close() {
    this.open.set(false);
  }

  protected reset() {
    this.file.set(null);
    this.info.set(null);
    this.error.set(null);
    this.result.set(null);
    this.asset.set('');
    this.version.set('');
    this.produkt.set(this.store.has('produkte') ? (this.store.products()[0]?.id ?? '') : '');
  }

  protected onPick(e: Event) {
    const input = e.target as HTMLInputElement;
    if (input.files?.[0]) this.pick(input.files[0]);
    input.value = '';
  }

  protected onDrop(e: DragEvent) {
    e.preventDefault();
    this.drag.set(false);
    if (e.dataTransfer?.files[0]) this.pick(e.dataTransfer.files[0]);
  }

  /** Liest Format, Name und Version aus der Datei, um die Felder vorzubelegen. */
  private async pick(f: File) {
    this.error.set(null);
    this.info.set(null);
    if (f.size > 25 * 1024 * 1024) {
      this.file.set(null);
      this.error.set({ k: 'Die Datei ist größer als {n} MB.', p: { n: num(25) } });
      return;
    }
    this.file.set(f);
    const text = await f.text();
    if (text.trimStart().startsWith('<')) {
      this.pickXml(text);
      return;
    }
    try {
      const doc = JSON.parse(text);
      let name = '';
      let ver = '';
      if (doc.bomFormat === 'CycloneDX') {
        const n = (doc.components ?? []).length;
        this.info.set({ k: n === 1 ? 'CycloneDX {v} · {n} Komponente' : 'CycloneDX {v} · {n} Komponenten', p: { v: doc.specVersion ?? '', n: num(n) } });
        name = doc.metadata?.component?.name ?? '';
        ver = doc.metadata?.component?.version ?? '';
      } else if (typeof doc.spdxVersion === 'string') {
        const n = (doc.packages ?? []).length;
        this.info.set({ k: n === 1 ? '{v} · {n} Paket' : '{v} · {n} Pakete', p: { v: doc.spdxVersion.replace('-', ' '), n: num(n) } });
        name = doc.name ?? '';
      } else {
        this.error.set({ k: 'Das ist keine CycloneDX- oder SPDX-SBOM.' });
        return;
      }
      if (!this.asset()) this.asset.set(name);
      if (!this.version()) this.version.set(ver);
      const match = this.store.products().find((p) => p.name.toLowerCase() === String(name).toLowerCase());
      if (match && this.store.has('produkte')) this.produkt.set(match.id);
    } catch {
      this.error.set({ k: 'Die Datei ist weder JSON noch XML.' });
    }
  }

  /** CycloneDX als XML: Version aus dem Namensraum, Name und Version der Hauptkomponente, Anzahl der Komponenten. */
  private pickXml(text: string) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    const bom = doc.documentElement;
    if (doc.getElementsByTagName('parsererror').length || bom.localName !== 'bom' || !/cyclonedx\.org\/schema\/bom/.test(bom.namespaceURI ?? '')) {
      this.error.set({ k: 'Das ist keine CycloneDX-SBOM. Als XML lesen wir nur CycloneDX, SPDX bitte als JSON.' });
      return;
    }
    const v = (bom.namespaceURI ?? '').split('/').pop() ?? '';
    const n = Array.from(bom.getElementsByTagNameNS('*', 'component')).filter((c) => c.parentElement?.localName === 'components' && c.getAttribute('type') !== 'operating-system' && c.getAttribute('type') !== 'file').length;
    this.info.set({ k: n === 1 ? 'CycloneDX {v} (XML) · {n} Komponente' : 'CycloneDX {v} (XML) · {n} Komponenten', p: { v, n: num(n) } });
    const haupt = Array.from(bom.getElementsByTagNameNS('*', 'metadata'))[0]?.querySelector(':scope > component');
    const kind = (el: Element | null | undefined, name: string) => (el ? Array.from(el.children).find((c) => c.localName === name)?.textContent?.trim() ?? '' : '');
    const name = kind(haupt, 'name');
    if (!this.asset()) this.asset.set(name);
    if (!this.version()) this.version.set(kind(haupt, 'version'));
    const match = this.store.products().find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (match && this.store.has('produkte')) this.produkt.set(match.id);
  }

  protected async submit() {
    const f = this.file();
    if (!f || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.result.set(await this.store.uploadSbom(f, { produkt: this.produkt(), asset: this.produkt() ? '' : this.asset(), version: this.version() }));
    } catch (err) {
      const msg = (err as Error).message;
      this.error.set({ k: err instanceof TypeError ? 'Die Secupipe-API ist nicht erreichbar. Bitte später erneut versuchen.' : msg });
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'sp-sbom-detail',
  imports: [RouterLink, FormsModule, SpIcon, SpStatus, DatumPipe, TPipe, SpPager, SpVexImport],
  template: `
    @if (sbom(); as s) {
      <a routerLink="/sboms" class="mb-4 inline-flex items-center gap-1.5 text-theme-sm text-gray-500 hover:text-gray-800 dark:hover:text-white/90"><sp-icon name="arrowLeft" size="16" />{{ 'Alle SBOMs' | t }}</a>
      <div class="${HEAD}">
        <div>
          <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ s.asset }} <span class="font-mono text-lg font-medium text-gray-500">{{ s.version }}</span></h1>
          <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ s.format }} · {{ s.quelle }} · {{ s.erstellt | datum }}</p>
          <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400" role="status">
            @if (scanMsg(); as m) { {{ msg(m) }} } @else if (s.abgeglichen) { {{ 'Zuletzt mit OSV abgeglichen:' | t }} {{ s.abgeglichen | datum: 'zeit' }}@if (pruefText()) { · {{ pruefText() }} } } @else { {{ 'Noch nicht mit der Schwachstellendatenbank abgeglichen' | t }} }
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn btn-primary" [disabled]="scanning()" (click)="rescan(s.id)"><sp-icon name="refresh" size="18" />{{ (scanning() ? 'Wird geprüft …' : 'Jetzt prüfen') | t }}</button>
          <button type="button" class="btn btn-outline" [disabled]="dl() !== null" (click)="download(s.id, 'cyclonedx')" [title]="'SBOM als CycloneDX 1.6 herunterladen' | t"><sp-icon name="download" size="18" />CycloneDX</button>
          <button type="button" class="btn btn-outline" [disabled]="dl() !== null" (click)="download(s.id, 'vex')" [title]="'VEX-Dokument mit allen Bewertungen herunterladen' | t"><sp-icon name="download" size="18" />VEX</button>
          <button type="button" class="btn btn-outline" [disabled]="dl() !== null" (click)="download(s.id, 'csaf')" [title]="'Bewertungen als CSAF 2.0 (VEX-Profil) herunterladen, z. B. für Kunden oder das BSI' | t"><sp-icon name="download" size="18" />CSAF</button>
          <sp-vex-import [sbom]="s.id" />
          <button type="button" class="btn btn-outline" [disabled]="dl() !== null" (click)="report(s.id)" [title]="'Druckfertiger Sicherheitsbericht, als PDF speicherbar' | t"><sp-icon name="fileCheck" size="18" />{{ 'Bericht' | t }}</button>
        </div>
      </div>
      @for (h of s.hinweise ?? []; track $index) {
        @if (h.art === 'system_eol') {
          <div class="mb-4 flex items-start gap-3 rounded-xl border border-warning-500/40 bg-warning-50 px-4 py-3 text-theme-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400" role="alert">
            <sp-icon name="info" size="20" class="mt-0.5 shrink-0" />
            <div>
              <p class="font-medium">{{ '{p} {z} erhält keine Sicherheitsupdates mehr' | t: { p: h.produkt ?? '', z: h.zweig ?? '' } }}@if (h.seit) { {{ '(seit {d})' | t: { d: h.seit } }} }.</p>
              <p class="mt-0.5">{{ 'Neue Lücken im Betriebssystem werden nicht mehr behoben. Für den CRA zählt das als bekannte Schwachstelle ohne Korrektur.' | t }}@if (h.neueste) { {{ 'Aktuell gepflegt: {v}.' | t: { v: h.produkt + ' ' + h.neueste } }} }</p>
            </div>
          </div>
        } @else if (h.art === 'teilpaket') {
          <div class="mb-4 flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-theme-sm text-gray-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400" role="note">
            <sp-icon name="info" size="20" class="mt-0.5 shrink-0" />
            <p><span class="font-medium text-gray-800 dark:text-white/90">{{ 'Nur ein Teil installiert:' | t }}</span> {{ 'Vom Quellpaket' | t }} <span class="font-mono">{{ h.quelle }}</span> {{ 'liegt hier nur' | t }} <span class="font-mono">{{ h.paket }}</span>. {{ 'Es zählen nur Lücken, die diesen Teil betreffen. Meldungen zum übrigen Code des Quellpakets gelten für dieses System nicht.' | t }}</p>
          </div>
        } @else {
        <div class="mb-4 flex items-start gap-3 rounded-xl border border-warning-500/40 bg-warning-50 px-4 py-3 text-theme-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400" role="alert">
          <sp-icon name="alert" size="20" class="mt-0.5 shrink-0" />
          <div>
            @if (h.art === 'kernel_neustart') {
              <p class="font-medium">{{ 'Neustart nötig: Ein neuerer Kernel ist installiert, läuft aber noch nicht.' | t }}</p>
              <p class="mt-0.5">{{ 'Es läuft' | t }} <span class="font-mono">{{ h.laeuft }}</span>, {{ 'installiert ist auch' | t }} <span class="font-mono">{{ (h.versionen ?? []).join(', ') }}</span>. {{ 'Die Korrekturen des neueren Kernels wirken erst nach einem Neustart. Bis dahin zählen die Befunde des laufenden Kernels.' | t }}</p>
            } @else {
              <p class="font-medium">{{ 'Alte Kernel-Pakete sind noch installiert.' | t }}</p>
              <p class="mt-0.5">{{ 'Es läuft' | t }} <span class="font-mono">{{ h.laeuft }}</span>, {{ 'installiert ist auch' | t }} <span class="font-mono">{{ (h.versionen ?? []).join(', ') }}</span>. {{ 'Die alten Pakete zählen beim Abgleich nicht mit. Entfernen Sie sie mit »apt autoremove«, damit niemand versehentlich einen alten Kernel startet.' | t }}</p>
            }
          </div>
        </div>
        }
      }
      @if (s.commit || s.runUrl || s.pipeline || s.ref || s.basis) {
        <dl class="card mb-6 grid gap-x-8 gap-y-3 p-4 text-theme-sm sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 md:px-5">
          @if (s.pipeline) {
            <div class="min-w-0"><dt class="text-theme-xs text-gray-500">{{ 'Pipeline' | t }}</dt><dd class="mt-0.5 truncate font-medium text-gray-800 dark:text-white/90" [title]="s.pipeline">{{ s.pipeline }}</dd></div>
          }
          @if (s.ref) {
            <div class="min-w-0"><dt class="text-theme-xs text-gray-500">{{ 'Branch' | t }}</dt><dd class="mt-0.5 truncate font-mono text-theme-xs text-gray-800 dark:text-white/90" [title]="s.ref">{{ s.ref }}</dd></div>
          }
          @if (s.commit) {
            <div class="min-w-0">
              <dt class="text-theme-xs text-gray-500">{{ 'Commit' | t }}</dt>
              <dd class="mt-0.5 flex items-center gap-1.5">
                @if (s.commitUrl) {
                  <a class="inline-flex items-center gap-1 font-mono text-theme-xs text-brand-500 hover:underline" [href]="s.commitUrl" target="_blank" rel="noopener noreferrer" [title]="s.commit">{{ s.commit.slice(0, 12) }}<sp-icon name="link" size="12" /></a>
                } @else {
                  <span class="font-mono text-theme-xs text-gray-800 dark:text-white/90" [title]="s.commit">{{ s.commit.slice(0, 12) }}</span>
                }
                <button type="button" class="inline-flex size-6 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5" (click)="copyCommit(s.commit)" [attr.aria-label]="'Commit-ID kopieren' | t" [title]="(copied() ? 'Kopiert' : 'Commit-ID kopieren') | t"><sp-icon [name]="copied() ? 'check' : 'copy'" size="14" /></button>
              </dd>
            </div>
          }
          @if (s.kernel) {
            <div class="min-w-0"><dt class="text-theme-xs text-gray-500">{{ 'Laufender Kernel' | t }}</dt><dd class="mt-0.5 truncate font-mono text-theme-xs font-medium text-gray-800 dark:text-white/90">{{ s.kernel }}</dd></div>
          }
          @if (s.basis) {
            <div class="min-w-0"><dt class="text-theme-xs text-gray-500">{{ 'Betriebssystem' | t }}</dt><dd class="mt-0.5 truncate font-medium text-gray-800 dark:text-white/90" [title]="'Basis des Container-Images, aus der SBOM' | t">{{ s.basis }}</dd></div>
          }
          @if (s.runUrl) {
            <div class="min-w-0"><dt class="text-theme-xs text-gray-500">{{ 'Pipeline-Lauf' | t }}</dt><dd class="mt-0.5"><a class="inline-flex items-center gap-1 font-medium text-brand-500 hover:underline" [href]="s.runUrl" target="_blank" rel="noopener noreferrer">{{ 'Lauf öffnen' | t }}<sp-icon name="link" size="12" /></a></dd></div>
          }
        </dl>
      }
      @if (verstoesse().length) {
        <section class="card mb-6 p-4 md:p-5" aria-labelledby="pv-title">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pv-title" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Policy-Verstöße' | t }} <span class="text-theme-sm font-normal text-gray-500">{{ verstoesse().length }}</span></h2>
            <a class="text-theme-sm font-medium text-brand-500 hover:underline" routerLink="/policies">{{ 'Policies ansehen' | t }}</a>
          </div>
          <ul class="mt-3 space-y-1.5 text-theme-sm">
            @for (v of verstoesse().slice(0, 8); track v.policyId + v.komponente + v.version + v.purl) {
              <li class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <sp-status [label]="v.policyId" [tone]="v.modus === 'blockieren' ? 'red' : 'amber'" />
                <span class="font-medium text-gray-800 dark:text-white/90">{{ v.komponente }} <span class="font-mono text-theme-xs text-gray-500">{{ v.version }}</span></span>
                <span class="text-gray-500">{{ v.grund }}</span>
              </li>
            }
          </ul>
          @if (verstoesse().length > 8) {
            <a class="mt-2 inline-block text-theme-sm text-brand-500 hover:underline" routerLink="/policies">{{ '+{n} weitere' | t: { n: verstoesse().length - 8 } }}</a>
          }
        </section>
      }
      @if (tr(); as v) {
        <section class="card mb-6 p-4 md:p-5" aria-labelledby="tr-title">
          <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="tr-title" class="text-base font-semibold text-gray-800 dark:text-white/90">
              {{ 'Vollständigkeit nach BSI TR-03183-2' | t }}:
              <span [class]="v.prozent >= 95 ? 'text-success-600' : v.prozent >= 85 ? 'text-warning-600' : 'text-error-600'">{{ v.prozent }} %</span>
            </h2>
            <p class="text-theme-sm text-gray-500">{{ '{ok} von {max} Pflichtangaben ({n} Komponenten × 4)' | t: { ok: v.ok, max: v.max, n: v.n } }}</p>
          </div>
          <ul class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            @for (k of v.kriterien; track k.label) {
              <li class="min-w-0">
                <div class="flex items-baseline justify-between gap-2 text-theme-sm">
                  <span class="font-medium text-gray-700 dark:text-gray-300">{{ k.label | t }}</span>
                  <span class="tabular-nums" [class]="k.fehlt.length ? 'font-semibold text-warning-600' : 'text-gray-500'">{{ v.n - k.fehlt.length }}/{{ v.n }}</span>
                </div>
                <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800" role="presentation">
                  <div class="h-full rounded-full" [class]="k.fehlt.length ? 'bg-warning-500' : 'bg-success-500'" [style.width.%]="((v.n - k.fehlt.length) / v.n) * 100"></div>
                </div>
                @if (k.fehlt.length) {
                  <p class="mt-1.5 text-theme-xs text-gray-500">
                    {{ 'fehlt bei' | t }} {{ k.fehlt.slice(0, 3).join(', ') }}@if (k.fehlt.length > 3) { {{ '+{n} weitere' | t: { n: k.fehlt.length - 3 } }} }
                    @if (k.filter) { · <button type="button" class="font-medium text-brand-500 hover:underline" (click)="view.set(k.filter)">{{ 'anzeigen' | t }}</button> }
                  </p>
                } @else {
                  <p class="mt-1.5 text-theme-xs text-success-600 dark:text-success-400">{{ 'bei allen vorhanden' | t }}</p>
                }
              </li>
            }
          </ul>
        </section>
      }
      <div class="mb-6 grid grid-cols-2 gap-4" [class.lg:grid-cols-4]="kpis().length === 4" [class.lg:grid-cols-5]="kpis().length === 5" [class.lg:grid-cols-3]="kpis().length === 6" [class.2xl:grid-cols-6]="kpis().length === 6">
        @for (k of kpis(); track k.label) {
          <button type="button" class="card p-4 text-start transition-colors hover:border-brand-300 disabled:cursor-default disabled:hover:border-gray-200 dark:hover:border-brand-500/40" [disabled]="!k.filter" (click)="k.filter && view.set(k.filter)" [class.border-brand-500]="k.filter && view() === k.filter">
            <p class="text-theme-sm text-gray-500">{{ k.label | t }}</p>
            <p class="mt-1 text-title-sm font-bold" [class]="k.tone">{{ k.value }}</p>
          </button>
        }
      </div>

      <div class="card overflow-hidden">
        <div class="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4 dark:border-gray-800">
          <input class="field min-w-[200px] flex-1" [placeholder]="'Komponente, Lizenz oder PURL suchen' | t" [ngModel]="q()" (ngModelChange)="q.set($event)" [attr.aria-label]="'Komponenten filtern' | t" />
          <div class="flex rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900" role="group" [attr.aria-label]="'Ansicht' | t">
            @for (v of views; track v.id) { @if (v.id !== 'pruefsumme' || showPruef()) {
              <button type="button" class="h-9 rounded-md px-3 text-theme-sm font-medium whitespace-nowrap" [class]="view() === v.id ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400'" [attr.aria-pressed]="view() === v.id" (click)="view.set(v.id)">{{ v.label | t }}</button>
            } }
          </div>
          @if (ecosystems().length > 1) {
            <select class="field w-auto" [ngModel]="eco()" (ngModelChange)="eco.set($event)" [attr.aria-label]="'Ökosystem' | t">
              <option value="">{{ 'Alle Ökosysteme' | t }}</option>
              @for (e of ecosystems(); track e.id) { <option [value]="e.id">{{ e.label | t }} ({{ e.n }})</option> }
            </select>
          }
          @if (hasDiff()) {
            <label class="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
              <input type="checkbox" class="size-4 accent-brand-500" [ngModel]="diff()" (ngModelChange)="diff.set($event)" />
              {{ 'nur Änderungen zur Vorversion' | t }}
            </label>
          }
        </div>
        <div class="overflow-x-auto">
          <table class="w-full table-fixed">
            <colgroup>
              <col />
              <col class="w-[150px]" />
              <col class="w-[180px]" />
              @if (showPruef()) { <col class="w-[230px]" /> }
              @if (showHerkunft()) { <col class="w-[130px]" /> }
              <col class="w-[110px]" />
            </colgroup>
            <thead><tr class="border-b border-gray-100 dark:border-gray-800">
              <th class="th ps-5">{{ 'Komponente' | t }}</th><th class="th">{{ 'Version' | t }}</th><th class="th">{{ 'Lizenz' | t }}</th>
              @if (showPruef()) { <th class="th">{{ 'Prüfsumme' | t }}</th> }
              @if (showHerkunft()) { <th class="th">{{ 'Herkunft' | t }}</th> }
              <th class="th pe-5 text-end">{{ 'Befunde' | t }}</th>
            </tr></thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
              @for (c of pgComp.rows(); track c.purl + c.name + (c.diff ?? '')) {
                <tr [class.opacity-60]="c.diff === 'entfernt'" [class.bg-error-25]="c.befunde > 0" [class.dark:bg-error-500/5]="c.befunde > 0">
                  <td class="td ps-5">
                    <div class="flex min-w-0 items-center gap-2">
                      <span class="truncate font-medium text-gray-800 dark:text-white/90" [class.line-through]="c.diff === 'entfernt'" [title]="c.name">{{ c.name }}</span>
                      <span class="shrink-0 rounded border border-gray-200 px-1.5 py-px text-[11px] font-medium text-gray-500 dark:border-gray-700 dark:text-gray-400">{{ ecoLabel(c.purl) | t }}</span>
                      @if (c.diff) {
                        <span class="shrink-0 rounded px-1.5 py-0.5 text-theme-xs font-medium" [class]="c.diff === 'neu' ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400' : c.diff === 'entfernt' ? 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400' : 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'">{{ c.diff | t }}</span>
                      }
                      @if (c.eol) { <span class="shrink-0 cursor-help rounded bg-warning-50 px-1.5 py-0.5 text-theme-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" tabindex="0" [title]="eolText(c)">End of Life</span> }
                    </div>
                    @if (c.purl) {
                      <span class="mt-0.5 block truncate font-mono text-[11px] text-gray-500" [title]="c.purl">{{ c.purl }}</span>
                    } @else {
                      <span class="mt-0.5 block text-[11px] text-warning-600 dark:text-warning-400">{{ 'ohne Paket-URL, nicht abgleichbar' | t }}</span>
                    }
                  </td>
                  <td class="td truncate font-mono text-theme-xs" [title]="c.version">
                    @if (c.vorher) { <span class="text-gray-500">{{ c.vorher }} → </span> }
                    @if (known(c.version)) { {{ c.version }} } @else { <span class="text-gray-400">–</span> }
                  </td>
                  <td class="td truncate font-mono text-theme-xs" [title]="c.lizenz">
                    @if (c.lizenz) { {{ c.lizenz }} } @else { <span class="font-sans text-gray-400">{{ 'fehlt' | t }}</span> }
                  </td>
                  @if (showPruef()) {
                    <td class="td">
                      @if (hash(c.pruefsumme); as h) {
                        <div class="flex min-w-0 items-center gap-1.5">
                          <span class="shrink-0 rounded border border-gray-200 px-1.5 py-px text-[11px] font-medium text-gray-500 dark:border-gray-700 dark:text-gray-400" [title]="h.alg === 'h1' ? ('Go-Modul-Prüfsumme (SHA-256 wie in go.sum)' | t) : h.alg">{{ h.alg }}</span>
                          <span class="truncate font-mono text-[11px] text-gray-700 dark:text-gray-300" [title]="h.wert">{{ h.wert }}</span>
                          @if (c.pruefsummeQuelle) {
                            <span class="shrink-0 cursor-help rounded bg-brand-50 px-1.5 py-px text-[11px] font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400" tabindex="0" [title]="'Nicht aus der SBOM: SHA-256 der .deb-Datei, ergänzt aus dem Paketarchiv ({quelle})' | t: { quelle: c.pruefsummeQuelle }">{{ 'Archiv' | t }}</span>
                          }
                          <button type="button" class="inline-flex size-6 shrink-0 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5" (click)="copyHash(c.pruefsumme!)" [attr.aria-label]="'Prüfsumme kopieren' | t" [title]="(copiedHash() === c.pruefsumme ? 'Kopiert' : 'Prüfsumme kopieren') | t"><sp-icon [name]="copiedHash() === c.pruefsumme ? 'check' : 'copy'" size="14" /></button>
                        </div>
                      } @else {
                        <span class="text-theme-xs text-gray-400">{{ 'fehlt' | t }}</span>
                      }
                    </td>
                  }
                  @if (showHerkunft()) {
                    <td class="td"><sp-status [label]="c.herkunft | t" [tone]="c.herkunft === 'signiert' ? 'green' : c.herkunft === 'unsigniert' ? 'amber' : 'gray'" /></td>
                  }
                  <td class="td pe-5 text-end">
                    @if (c.befunde > 0) {
                      <a class="inline-flex min-w-7 items-center justify-center rounded-full bg-error-50 px-2 py-0.5 text-theme-xs font-semibold text-error-700 hover:bg-error-100 dark:bg-error-500/15 dark:text-error-400" [routerLink]="['/schwachstellen']" [queryParams]="{ q: c.name }" [title]="'Befunde ansehen' | t">{{ c.befunde }}</a>
                    } @else {
                      <span class="text-gray-400">–</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td [attr.colspan]="4 + (showHerkunft() ? 1 : 0) + (showPruef() ? 1 : 0)" class="td py-10 text-center text-gray-500">{{ 'Keine Komponenten für diese Filter.' | t }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <sp-pager [p]="pgComp" />
        <p class="border-t border-gray-100 px-5 py-3 text-theme-xs text-gray-500 dark:border-gray-800">{{ '{n} von {total} Komponenten' | t: { n: rows().length, total: all().length } }}</p>
      </div>
    } @else {
      <a routerLink="/sboms" class="mb-4 inline-flex items-center gap-1.5 text-theme-sm text-gray-500 hover:text-gray-800 dark:hover:text-white/90"><sp-icon name="arrowLeft" size="16" />{{ 'Alle SBOMs' | t }}</a>
      <div class="card px-6 py-12 text-center text-theme-sm text-gray-500">{{ (notFound() ? 'SBOM nicht gefunden' : 'Wird geladen …') | t }}</div>
    }
  `,
})
export class SbomDetail {
  protected pgComp = paged(computed(() => this.rows()));
  protected store = inject(Store);
  private id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** die SBOM mit allen Komponenten; neu geladen nach Prüfung oder Änderungen */
  protected sbom = signal<Sbom | undefined>(undefined);
  protected notFound = signal(false);
  private _load = effect(() => {
    this.store.sbomsVersion();
    this.store.findingsVersion();
    if (!this.id) return;
    this.store.getSbom(this.id).then(
      (s) => this.sbom.set(s),
      () => this.notFound.set(true),
    );
    this.store.listVerstoesse({ sbom: this.id }).then(
      (v) => this.verstoesse.set(v),
      () => this.verstoesse.set([]),
    );
  });
  protected verstoesse = signal<PolicyVerstoss[]>([]);
  protected scanning = signal(false);
  protected scanMsg = signal<Msg | null>(null);
  protected msg = (m: Msg) => t(m.k, m.p);
  protected q = signal('');
  protected diff = signal(false);
  protected hasDiff = computed(() => !!this.sbom()?.komponenten.some((c) => c.diff));
  protected dl = signal<string | null>(null);
  protected async download(id: string, what: 'cyclonedx' | 'vex' | 'csaf') {
    this.dl.set(what);
    this.scanMsg.set(null);
    try {
      await this.store.downloadSbom(id, what);
    } catch (err) {
      this.scanMsg.set({ k: (err as Error).message });
    } finally {
      this.dl.set(null);
    }
  }
  protected async report(id: string) {
    // Tab sofort öffnen, sonst blockiert der Browser das Pop-up nach dem Laden
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    this.dl.set('bericht');
    this.scanMsg.set(null);
    try {
      await this.store.openReport(id, win);
    } catch (err) {
      win?.close();
      this.scanMsg.set({ k: (err as Error).message });
    } finally {
      this.dl.set(null);
    }
  }
  protected copied = signal(false);
  protected async copyCommit(c: string) {
    try {
      await navigator.clipboard.writeText(c);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      /* Zwischenablage nicht verfügbar */
    }
  }
  /** Abstand der automatischen Neuprüfung laut Plan */
  protected pruefText = computed(() => {
    lang();
    const m = this.store.billing()?.pruefung;
    if (!m) return '';
    if (m <= 15) return t('automatische Neuprüfung laufend, in Echtzeit');
    if (m % 60 === 0) return m === 60 ? t('automatische Neuprüfung stündlich') : t('automatische Neuprüfung alle {n} Stunden', { n: m / 60 });
    return t('automatische Neuprüfung alle {n} Minuten', { n: m });
  });

  protected async rescan(id: string) {
    this.scanning.set(true);
    this.scanMsg.set(null);
    try {
      const r = await this.store.rescanSbom(id);
      this.scanMsg.set(
        r.neu
          ? { k: r.neu === 1 ? '{n} neue Schwachstelle gefunden, insgesamt {total}.' : '{n} neue Schwachstellen gefunden, insgesamt {total}.', p: { n: r.neu, total: r.gesamt } }
          : { k: 'Geprüft: keine neuen Schwachstellen ({total} bekannt).', p: { total: r.gesamt } },
      );
    } catch (err) {
      this.scanMsg.set({ k: err instanceof TypeError ? 'Die Secupipe-API ist nicht erreichbar.' : (err as Error).message });
    } finally {
      this.scanning.set(false);
    }
  }
  protected view = signal<'alle' | 'befunde' | 'lizenz' | 'pruefsumme' | 'eol'>('alle');
  protected eco = signal('');
  protected views = [
    { id: 'alle' as const, label: 'Alle' },
    { id: 'befunde' as const, label: 'Mit Befunden' },
    { id: 'lizenz' as const, label: 'Ohne Lizenz' },
    { id: 'pruefsumme' as const, label: 'Ohne Prüfsumme' },
    { id: 'eol' as const, label: 'Ohne Support' },
  ];
  /** Erklärung zum Etikett »End of Life« */
  protected eolText(c: SbomComponent) {
    const was = c.eolProdukt ? `${c.eolProdukt} ${c.eolZweig ?? ''}`.trim() : t('Diese Version');
    let s = c.eolSeit ? t('{was} erhält seit {d} keine Sicherheitsupdates mehr.', { was, d: c.eolSeit }) : t('{was} erhält keine Sicherheitsupdates mehr.', { was });
    if (c.eolNeueste) s += ' ' + t('Aktuell gepflegt: {v}.', { v: `${c.eolProdukt ?? ''} ${c.eolNeueste}`.trim() });
    return s + ' ' + t('Quelle: endoflife.date');
  }
  /** »SHA-256:abc« → { alg: 'SHA-256', wert: 'abc' } */
  protected hash = (p?: string) => {
    if (!p) return null;
    const i = p.indexOf(':');
    return i > 0 ? { alg: p.slice(0, i), wert: p.slice(i + 1) } : { alg: '', wert: p };
  };
  protected copiedHash = signal('');
  protected copyHash(p: string) {
    const h = this.hash(p);
    navigator.clipboard?.writeText(h?.wert ?? p).then(() => {
      this.copiedHash.set(p);
      setTimeout(() => this.copiedHash() === p && this.copiedHash.set(''), 1500);
    });
  }
  protected known = (v: string) => !!v && v.toUpperCase() !== 'UNKNOWN';
  protected ecoLabel = (purl: string) => ecosystem(purl).label;

  /** Komponenten ohne doppelte Einträge; geänderte ersetzen den Basiseintrag gleichen Namens. */
  protected all = computed(() => {
    const list = this.sbom()?.komponenten ?? [];
    const seen = new Set<string>();
    return list.filter((c) => {
      if (!c.diff && list.some((x) => x.name === c.name && x.diff === 'geaendert')) return false;
      if (seen.has(c.name + c.diff)) return false;
      seen.add(c.name + c.diff);
      return true;
    });
  });
  protected showHerkunft = computed(() => this.all().some((c) => c.herkunft !== 'unbekannt'));
  /** ältere SBOMs ohne gespeicherte Prüfsummen: Spalte und Kennzahl ausblenden statt überall »fehlt« */
  protected showPruef = computed(() => this.all().some((c) => !!c.pruefsumme));
  protected ecosystems = computed(() => {
    const m = new Map<string, { id: string; label: string; n: number }>();
    for (const c of this.all()) {
      const e = ecosystem(c.purl);
      m.set(e.id, { ...e, n: (m.get(e.id)?.n ?? 0) + 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  });
  /**
   * Aufschlüsselung der Vollständigkeit: je Komponente 4 Pflichtangaben (Version, PURL, Lizenz, Prüfsumme),
   * wie sie die API beim Hochladen berechnet. Nur für SBOMs mit gespeicherten Prüfsummen, sonst passt die Rechnung nicht.
   */
  protected tr = computed(() => {
    if (!this.showPruef()) return null;
    const list = this.all().filter((c) => c.diff !== 'entfernt');
    const n = list.length;
    if (!n) return null;
    const names = (f: (c: SbomComponent) => boolean) => list.filter(f).map((c) => c.name);
    const kriterien = [
      { label: 'Version', fehlt: names((c) => !this.known(c.version)), filter: null },
      { label: 'Paket-URL (PURL)', fehlt: names((c) => !c.purl), filter: null },
      { label: 'Lizenz', fehlt: names((c) => !c.lizenz), filter: 'lizenz' as const },
      { label: 'Prüfsumme', fehlt: names((c) => !c.pruefsumme), filter: 'pruefsumme' as const },
    ];
    const max = n * 4;
    const ok = max - kriterien.reduce((s, k) => s + k.fehlt.length, 0);
    return { n, max, ok, prozent: Math.floor((ok * 100) / max), kriterien };
  });
  protected kpis = computed(() => {
    const all = this.all();
    const mit = all.filter((c) => c.befunde > 0).length;
    const ohneLizenz = all.filter((c) => !c.lizenz).length;
    const nicht = all.filter((c) => !c.purl || !this.known(c.version)).length;
    const ohnePruef = all.filter((c) => !c.pruefsumme).length;
    const eol = all.filter((c) => c.eol && c.diff !== 'entfernt').length;
    return [
      { label: 'Komponenten', value: all.length, tone: 'text-gray-800 dark:text-white/90', filter: 'alle' as const },
      { label: 'Mit offenen Befunden', value: mit, tone: mit ? 'text-error-600' : 'text-gray-800 dark:text-white/90', filter: 'befunde' as const },
      { label: 'Ohne Lizenzangabe', value: ohneLizenz, tone: ohneLizenz ? 'text-warning-600' : 'text-gray-800 dark:text-white/90', filter: 'lizenz' as const },
      { label: 'Nicht abgleichbar', value: nicht, tone: 'text-gray-800 dark:text-white/90', filter: null },
      ...(this.showPruef()
        ? [{ label: 'Ohne Prüfsumme', value: ohnePruef, tone: ohnePruef ? 'text-warning-600' : 'text-gray-800 dark:text-white/90', filter: 'pruefsumme' as const }]
        : []),
      ...(eol ? [{ label: 'Ohne Sicherheitsupdates', value: eol, tone: 'text-warning-600', filter: 'eol' as const }] : []),
    ];
  });
  protected rows = computed(() => {
    const q = this.q().toLowerCase().trim();
    return this.all()
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.lizenz.toLowerCase().includes(q) || c.purl.toLowerCase().includes(q))
      .filter((c) => !this.diff() || !!c.diff)
      .filter((c) => this.view() !== 'befunde' || c.befunde > 0)
      .filter((c) => this.view() !== 'lizenz' || !c.lizenz)
      .filter((c) => this.view() !== 'pruefsumme' || !c.pruefsumme)
      .filter((c) => this.view() !== 'eol' || c.eol)
      .filter((c) => !this.eco() || ecosystem(c.purl).id === this.eco())
      .sort((a, b) => b.befunde - a.befunde || a.name.localeCompare(b.name));
  });
}
