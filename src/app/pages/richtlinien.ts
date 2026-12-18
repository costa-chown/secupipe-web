import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Store } from '../core/data/store.service';
import { Bedingung, BedingungSubjekt, Lizenzgruppe, Policy, PolicyVerstoss, Severity } from '../core/data/models';
import { SpIcon, SpPager, SpStatus, paged } from '../shared/ui/ui';
import { TPipe, num, t } from '../core/i18n/i18n';

const HEAD = 'mb-6 flex flex-wrap items-end justify-between gap-4';

type WertArt = 'keiner' | 'schwere' | 'gruppe' | 'zahl' | 'text';

/** Bedingungen, die Secupipe prüfen kann: Beschriftung, Operatoren und welcher Wert dazugehört */
export const SUBJEKTE: { id: BedingungSubjekt; label: string; ops: { id: string; label: string }[]; wert: WertArt; hinweis?: string }[] = [
  { id: 'schwere', label: 'Offene Schwachstelle', ops: [{ id: 'mindestens', label: 'ab Schwere' }], wert: 'schwere' },
  { id: 'ausgenutzt', label: 'Offene Schwachstelle wird aktiv ausgenutzt', ops: [{ id: 'ist', label: 'laut CISA KEV oder ENISA EUVD' }], wert: 'keiner' },
  { id: 'epss', label: 'Offene Schwachstelle mit EPSS', ops: [{ id: 'groesser', label: 'größer als' }], wert: 'zahl', hinweis: 'Wahrscheinlichkeit von 0 bis 1, z. B. 0,1' },
  { id: 'cve', label: 'Bestimmte Schwachstelle', ops: [{ id: 'ist', label: 'ist offen' }], wert: 'text', hinweis: 'z. B. CVE-2021-44228' },
  { id: 'lizenzgruppe', label: 'Lizenz', ops: [{ id: 'in', label: 'gehört zur Gruppe' }, { id: 'nicht_in', label: 'gehört nicht zur Gruppe' }], wert: 'gruppe' },
  { id: 'lizenz', label: 'Lizenz (SPDX)', ops: [{ id: 'ist', label: 'ist' }, { id: 'ist_nicht', label: 'ist nicht' }, { id: 'enthaelt', label: 'enthält' }], wert: 'text', hinweis: 'z. B. GPL-3.0-only' },
  { id: 'ohne_lizenz', label: 'Keine Lizenz angegeben', ops: [{ id: 'ist', label: '' }], wert: 'keiner' },
  { id: 'eol', label: 'Version ohne Sicherheitsupdates', ops: [{ id: 'ist', label: '(End of Life)' }], wert: 'keiner' },
  { id: 'name', label: 'Name der Komponente', ops: [{ id: 'ist', label: 'ist' }, { id: 'enthaelt', label: 'enthält' }, { id: 'beginnt_mit', label: 'beginnt mit' }], wert: 'text' },
  { id: 'purl', label: 'Paket-URL', ops: [{ id: 'beginnt_mit', label: 'beginnt mit' }, { id: 'enthaelt', label: 'enthält' }], wert: 'text', hinweis: 'z. B. pkg:maven/org.apache' },
];

const SCHWEREN: Severity[] = ['kritisch', 'hoch', 'mittel', 'niedrig'];

interface Entwurf {
  id?: string;
  name: string;
  modus: 'warnen' | 'blockieren';
  verknuepfung: 'alle' | 'eine';
  bedingungen: Bedingung[];
  assets: string;
}

@Component({
  selector: 'sp-policies',
  imports: [FormsModule, RouterLink, SpStatus, SpPager, SpIcon, TPipe],
  template: `
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Policies' | t }}</h1>
        <p class="mt-1 max-w-3xl text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Regeln zu Lizenzen, Schwachstellen und Support. Secupipe prüft sie nach jedem Abgleich am aktuellen Stand jeder SBOM; blockierende Regeln lassen die Pipeline scheitern.' | t }}</p>
      </div>
      @if (store.canWrite()) {
        <button type="button" class="btn btn-primary" (click)="neu()">{{ 'Neue Policy' | t }}</button>
      }
    </div>

    @if (entwurf(); as e) {
      <section class="card mb-6 p-5 md:p-6" aria-labelledby="pol-editor">
        <h2 id="pol-editor" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ (e.id ? 'Policy {id} bearbeiten' : 'Neue Policy') | t: { id: e.id ?? '' } }}</h2>
        <form class="mt-4 grid gap-4" (submit)="$event.preventDefault(); speichern()">
          <div class="grid gap-4 md:grid-cols-[1fr_auto_auto]">
            <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Name' | t }}
              <input class="field mt-1.5 w-full" name="name" [(ngModel)]="e.name" maxlength="120" required [placeholder]="'z. B. Keine starke Copyleft-Lizenz in Firmware' | t" />
            </label>
            <fieldset class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">
              <legend>{{ 'Bei Verstoß' | t }}</legend>
              <div class="mt-1.5 flex rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900">
                @for (m of modi; track m) {
                  <button type="button" class="h-9 rounded-md px-3 text-theme-sm font-medium" [class]="e.modus === m ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white' : 'text-gray-500'" [attr.aria-pressed]="e.modus === m" (click)="e.modus = m">{{ m | t }}</button>
                }
              </div>
            </fieldset>
            <fieldset class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">
              <legend>{{ 'Verstoß, wenn' | t }}</legend>
              <div class="mt-1.5 flex rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900">
                <button type="button" class="h-9 rounded-md px-3 text-theme-sm font-medium" [class]="e.verknuepfung === 'alle' ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white' : 'text-gray-500'" [attr.aria-pressed]="e.verknuepfung === 'alle'" (click)="e.verknuepfung = 'alle'">{{ 'alle zutreffen' | t }}</button>
                <button type="button" class="h-9 rounded-md px-3 text-theme-sm font-medium" [class]="e.verknuepfung === 'eine' ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white' : 'text-gray-500'" [attr.aria-pressed]="e.verknuepfung === 'eine'" (click)="e.verknuepfung = 'eine'">{{ 'eine zutrifft' | t }}</button>
              </div>
            </fieldset>
          </div>

          <div>
            <p class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Bedingungen an einer Komponente' | t }}</p>
            <ul class="mt-2 space-y-2">
              @for (b of e.bedingungen; track $index; let i = $index) {
                <li class="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 p-2 dark:border-gray-800">
                  @if (i > 0) { <span class="w-10 text-center text-theme-xs font-semibold text-gray-500">{{ (e.verknuepfung === 'alle' ? 'UND' : 'ODER') | t }}</span> }
                  <select class="field w-auto" [ngModel]="b.subjekt" (ngModelChange)="setSubjekt(b, $event)" [ngModelOptions]="{ standalone: true }" [attr.aria-label]="'Bedingung' | t">
                    @for (s of subjekte; track s.id) { <option [value]="s.id">{{ s.label | t }}</option> }
                  </select>
                  @if (sub(b.subjekt); as s) {
                    @if (s.ops.length > 1) {
                      <select class="field w-auto" [(ngModel)]="b.operator" [ngModelOptions]="{ standalone: true }" [attr.aria-label]="'Vergleich' | t">
                        @for (o of s.ops; track o.id) { <option [value]="o.id">{{ o.label | t }}</option> }
                      </select>
                    } @else if (s.ops[0].label) {
                      <span class="text-theme-sm text-gray-600 dark:text-gray-400">{{ s.ops[0].label | t }}</span>
                    }
                    @switch (s.wert) {
                      @case ('schwere') {
                        <select class="field w-auto" [(ngModel)]="b.wert" [ngModelOptions]="{ standalone: true }" [attr.aria-label]="'Schwere' | t">
                          @for (x of schweren; track x) { <option [value]="x">{{ x | t }}</option> }
                        </select>
                      }
                      @case ('gruppe') {
                        <select class="field w-auto" [(ngModel)]="b.wert" [ngModelOptions]="{ standalone: true }" [attr.aria-label]="'Lizenzgruppe' | t">
                          @for (g of gruppen(); track g.id) { <option [value]="g.id">{{ g.name | t }}</option> }
                        </select>
                      }
                      @case ('zahl') {
                        <input class="field w-28" inputmode="decimal" [(ngModel)]="b.wert" [ngModelOptions]="{ standalone: true }" [placeholder]="'0,1'" [attr.aria-label]="s.hinweis! | t" [title]="s.hinweis! | t" />
                      }
                      @case ('text') {
                        <input class="field min-w-[200px] flex-1" [(ngModel)]="b.wert" [ngModelOptions]="{ standalone: true }" maxlength="200" [placeholder]="(s.hinweis ?? '') | t" [attr.aria-label]="s.label | t" />
                      }
                    }
                  }
                  <button type="button" class="ms-auto inline-flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-white/5" [disabled]="e.bedingungen.length === 1" (click)="e.bedingungen.splice(i, 1)" [attr.aria-label]="'Bedingung entfernen' | t"><sp-icon name="x" size="16" /></button>
                </li>
              }
            </ul>
            @if (e.bedingungen.length < 10) {
              <button type="button" class="mt-2 text-theme-sm font-medium text-brand-500 hover:underline" (click)="e.bedingungen.push(leer())">{{ '+ Bedingung' | t }}</button>
            }
          </div>

          <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Gilt für' | t }}
            <input class="field mt-1.5 w-full" name="assets" [(ngModel)]="e.assets" list="pol-assets" [placeholder]="'alle Produkte und Systeme, oder Namen mit Komma getrennt' | t" />
            <datalist id="pol-assets">@for (a of assets(); track a) { <option [value]="a"></option> }</datalist>
          </label>

          @if (fehler(); as f) { <p class="rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ f | t }}</p> }
          <div class="flex flex-wrap gap-2">
            <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ (busy() ? 'Wird gespeichert …' : 'Speichern und prüfen') | t }}</button>
            <button type="button" class="btn btn-outline" (click)="entwurf.set(null)">{{ 'Abbrechen' | t }}</button>
          </div>
        </form>
      </section>
    }

    <div class="card overflow-hidden"><div class="overflow-x-auto">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Policy' | t }}</th><th class="th">{{ 'Regel' | t }}</th><th class="th">{{ 'Gilt für' | t }}</th><th class="th">{{ 'Modus' | t }}</th><th class="th">{{ 'Verstöße' | t }}</th><th class="th">{{ 'Aktiv' | t }}</th><th class="th pe-5"><span class="sr-only">{{ 'Aktionen' | t }}</span></th></tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (p of pgPolicies.rows(); track p.id) {
            <tr [class.opacity-60]="!p.aktiv">
              <td class="td ps-5"><span class="font-medium text-gray-800 dark:text-white/90">{{ p.name }}</span><span class="block font-mono text-theme-xs text-gray-500">{{ p.id }}</span></td>
              <td class="td max-w-[380px]">
                <span class="font-mono text-theme-xs">{{ p.regel }}</span>
                @if (!p.automatisch) { <span class="mt-1 block text-theme-xs text-gray-500">{{ 'nur Beschreibung, Secupipe prüft sie nicht' | t }}</span> }
              </td>
              <td class="td">{{ p.geltung | t }}</td>
              <td class="td"><sp-status [label]="p.modus | t" [tone]="p.modus === 'blockieren' ? 'red' : 'amber'" /></td>
              <td class="td">
                @if (p.automatisch) {
                  <button type="button" class="font-semibold hover:underline" [class.text-error-600]="p.verstoesse > 0 && p.modus === 'blockieren'" [class.text-warning-600]="p.verstoesse > 0 && p.modus === 'warnen'" (click)="filter.set(p.id)" [title]="'Verstöße anzeigen' | t">{{ p.verstoesse }}</button>
                } @else { <span class="text-gray-400">–</span> }
              </td>
              <td class="td">
                <button type="button" role="switch" [attr.aria-checked]="p.aktiv" [attr.aria-label]="'{name} aktiv' | t: { name: p.name }" [disabled]="!store.canWrite()"
                  class="relative h-6 w-11 rounded-full transition-colors" [class]="p.aktiv ? 'bg-brand-500' : 'bg-gray-200 dark:bg-white/10'" (click)="store.togglePolicy(p.id)">
                  <span class="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-theme-sm transition-transform duration-200" [class.translate-x-5]="p.aktiv"></span>
                </button>
              </td>
              <td class="td pe-5 text-end whitespace-nowrap">
                @if (store.canWrite()) {
                  <button type="button" class="btn btn-outline btn-sm" (click)="bearbeiten(p)">{{ (p.automatisch ? 'Bearbeiten' : 'Bedingungen ergänzen') | t }}</button>
                  <button type="button" class="ms-1 inline-flex size-8 items-center justify-center rounded-lg align-middle text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5" (click)="loeschen(p)" [attr.aria-label]="'{name} löschen' | t: { name: p.name }"><sp-icon name="x" size="16" /></button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div><sp-pager [p]="pgPolicies" />
      <p class="border-t border-gray-100 px-5 py-3 text-theme-xs text-gray-500 dark:border-gray-800">
        {{ 'In der Pipeline: Mit' | t }} <code class="font-mono">?richtlinien=1</code> {{ 'am Upload scheitert der Schritt bei Verstößen gegen blockierende Policies (Status 422). Ohne den Schalter stehen die Verstöße nur in der Antwort.' | t }}
      </p>
    </div>

    <section class="card mt-6 overflow-hidden" aria-labelledby="pol-verstoesse">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4 dark:border-gray-800">
        <h2 id="pol-verstoesse" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Verstöße' | t }} <span class="text-theme-sm font-normal text-gray-500">{{ n(gefiltert().length) }}</span></h2>
        <select class="field w-auto" [ngModel]="filter()" (ngModelChange)="filter.set($event)" [attr.aria-label]="'Nach Policy filtern' | t">
          <option value="">{{ 'Alle Policies' | t }}</option>
          @for (p of auswertbar(); track p.id) { <option [value]="p.id">{{ p.id }} {{ p.name }}</option> }
        </select>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full">
          <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Komponente' | t }}</th><th class="th">{{ 'Produkt oder System' | t }}</th><th class="th">{{ 'Policy' | t }}</th><th class="th pe-5">{{ 'Grund' | t }}</th></tr></thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            @for (v of pgVerstoesse.rows(); track v.policyId + v.sbomId + v.komponente + v.version + v.purl) {
              <tr>
                <td class="td ps-5"><span class="font-medium text-gray-800 dark:text-white/90">{{ v.komponente }}</span><span class="ms-1.5 font-mono text-theme-xs text-gray-500">{{ v.version }}</span></td>
                <td class="td"><a class="text-brand-500 hover:underline" [routerLink]="['/sboms', v.sbomId]">{{ v.asset }} <span class="font-mono text-theme-xs">{{ v.assetVersion }}</span></a></td>
                <td class="td"><span class="inline-flex items-center gap-1.5"><sp-status [label]="v.policyId" [tone]="v.modus === 'blockieren' ? 'red' : 'amber'" /><span class="text-theme-sm">{{ v.policy }}</span></span></td>
                <td class="td pe-5 text-theme-sm text-gray-600 dark:text-gray-400">{{ v.grund }}</td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="td py-10 text-center text-gray-500">{{ (laedt() ? 'Wird geladen …' : 'Keine Verstöße. Alle geprüften Komponenten halten die Policies ein.') | t }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      <sp-pager [p]="pgVerstoesse" />
    </section>

    <section class="card mt-6 p-5 md:p-6" aria-labelledby="pol-gruppen">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="pol-gruppen" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Lizenzgruppen' | t }}</h2>
          <p class="mt-1 text-theme-sm text-gray-500">{{ 'Lizenzen, die eine Policy gemeinsam behandelt, als SPDX-Kennungen.' | t }}</p>
        </div>
        @if (store.canWrite() && !gEntwurf()) {
          <button type="button" class="btn btn-outline" (click)="gEntwurf.set({ name: '', text: '' })">{{ 'Neue Lizenzgruppe' | t }}</button>
        }
      </div>
      @if (gEntwurf(); as g) {
        <form class="mt-4 grid gap-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800" (submit)="$event.preventDefault(); gruppeSpeichern()">
          <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Name' | t }}
            <input class="field mt-1.5 w-full" name="gname" [(ngModel)]="g.name" maxlength="80" required />
          </label>
          <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Lizenzen (SPDX-Kennungen, durch Komma oder Zeilenumbruch getrennt)' | t }}
            <textarea class="field mt-1.5 min-h-[96px] w-full font-mono text-theme-xs" name="gliz" [(ngModel)]="g.text" placeholder="GPL-3.0-only, AGPL-3.0-only"></textarea>
          </label>
          @if (gFehler(); as f) { <p class="rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ f | t }}</p> }
          <div class="flex gap-2">
            <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ 'Speichern' | t }}</button>
            <button type="button" class="btn btn-outline" (click)="gEntwurf.set(null); gFehler.set(null)">{{ 'Abbrechen' | t }}</button>
          </div>
        </form>
      }
      <ul class="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
        @for (g of gruppen(); track g.id) {
          <li class="flex flex-wrap items-start justify-between gap-3 py-3">
            <div class="min-w-0 flex-1">
              <p class="font-medium text-gray-800 dark:text-white/90">{{ g.name | t }} <span class="text-theme-xs font-normal text-gray-500">· {{ '{n} Lizenzen' | t: { n: n(g.lizenzen.length) } }}@if (g.richtlinien) { · {{ (g.richtlinien === 1 ? 'in 1 Policy' : 'in {n} Policies') | t: { n: g.richtlinien } }} }</span></p>
              <p class="mt-1 flex flex-wrap gap-1">
                @for (l of g.lizenzen.slice(0, 12); track l) { <span class="rounded border border-gray-200 px-1.5 py-px font-mono text-[11px] text-gray-600 dark:border-gray-700 dark:text-gray-400">{{ l }}</span> }
                @if (g.lizenzen.length > 12) { <span class="text-theme-xs text-gray-500">{{ '+{n} weitere' | t: { n: g.lizenzen.length - 12 } }}</span> }
              </p>
            </div>
            @if (store.canWrite()) {
              <span class="flex shrink-0 gap-1">
                <button type="button" class="btn btn-outline btn-sm" (click)="gEntwurf.set({ id: g.id, name: g.name, text: g.lizenzen.join(', ') })">{{ 'Bearbeiten' | t }}</button>
                <button type="button" class="inline-flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-white/5" [disabled]="g.richtlinien > 0" [title]="(g.richtlinien > 0 ? 'Wird von einer Policy verwendet' : 'Löschen') | t" (click)="gruppeLoeschen(g)" [attr.aria-label]="'{name} löschen' | t: { name: g.name }"><sp-icon name="x" size="16" /></button>
              </span>
            }
          </li>
        }
      </ul>
    </section>
  `,
})
export class Policies {
  protected store = inject(Store);
  protected pgPolicies = paged(computed(() => this.store.policies()));
  protected subjekte = SUBJEKTE;
  protected schweren = SCHWEREN;
  protected modi: ('warnen' | 'blockieren')[] = ['warnen', 'blockieren'];
  protected n = num;
  protected gruppen = signal<Lizenzgruppe[]>([]);
  protected verstoesse = signal<PolicyVerstoss[]>([]);
  protected laedt = signal(true);
  protected assets = signal<string[]>([]);
  protected filter = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('policy') ?? '');
  protected gefiltert = computed(() => (this.filter() ? this.verstoesse().filter((v) => v.policyId === this.filter()) : this.verstoesse()));
  protected pgVerstoesse = paged(this.gefiltert);
  protected auswertbar = computed(() => this.store.policies().filter((p) => p.automatisch));
  protected entwurf = signal<Entwurf | null>(null);
  protected fehler = signal<string | null>(null);
  protected busy = signal(false);
  protected gEntwurf = signal<{ id?: string; name: string; text: string } | null>(null);
  protected gFehler = signal<string | null>(null);

  // nach jeder Änderung an Policies (auch Schalter) Verstöße und Gruppen neu laden
  private _laden = effect(() => {
    this.store.policies();
    this.store.sbomsVersion();
    untracked(() => this.laden());
  });

  private async laden() {
    try {
      const [g, v] = await Promise.all([this.store.listLizenzgruppen(), this.store.listVerstoesse()]);
      this.gruppen.set(g);
      this.verstoesse.set(v);
    } catch (err) {
      this.store.error.set((err as Error).message);
    } finally {
      this.laedt.set(false);
    }
  }

  protected sub = (id: BedingungSubjekt) => SUBJEKTE.find((s) => s.id === id);

  protected leer(): Bedingung {
    const g = this.gruppen().find((x) => x.name === 'Starkes Copyleft') ?? this.gruppen()[0];
    return { subjekt: 'lizenzgruppe', operator: 'in', wert: g?.id ?? '' };
  }

  protected setSubjekt(b: Bedingung, id: BedingungSubjekt) {
    const s = this.sub(id)!;
    b.subjekt = id;
    b.operator = s.ops[0].id;
    b.wert = s.wert === 'schwere' ? 'hoch' : s.wert === 'gruppe' ? (this.gruppen()[0]?.id ?? '') : s.wert === 'zahl' ? '0,1' : '';
  }

  private async assetsLaden() {
    if (this.assets().length) return;
    try {
      this.assets.set(await this.store.listSbomAssets());
    } catch {
      // Vorschläge sind nur eine Hilfe
    }
  }

  protected neu() {
    this.fehler.set(null);
    this.entwurf.set({ name: '', modus: 'warnen', verknuepfung: 'alle', bedingungen: [this.leer()], assets: '' });
    this.assetsLaden();
  }

  protected bearbeiten(p: Policy) {
    this.fehler.set(null);
    const bed = (p.bedingungen ?? []).map((b) => ({ ...b, wert: b.subjekt === 'epss' ? b.wert.replace('.', ',') : b.wert }));
    this.entwurf.set({ id: p.id, name: p.name, modus: p.modus, verknuepfung: p.verknuepfung ?? 'alle', bedingungen: bed.length ? bed : [this.leer()], assets: (p.assets ?? []).join(', ') });
    this.assetsLaden();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected async speichern() {
    const e = this.entwurf();
    if (!e) return;
    if (!e.name.trim()) {
      this.fehler.set(t('Bitte einen Namen für die Policy angeben.'));
      return;
    }
    this.busy.set(true);
    this.fehler.set(null);
    try {
      const assets = e.assets.split(',').map((a) => a.trim()).filter(Boolean);
      await this.store.savePolicy({ id: e.id, name: e.name.trim(), modus: e.modus, verknuepfung: e.verknuepfung, bedingungen: e.bedingungen, assets });
      this.entwurf.set(null);
    } catch (err) {
      this.fehler.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async loeschen(p: Policy) {
    if (!confirm(t('Policy »{name}« löschen? Ihre Verstöße verschwinden mit.', { name: p.name }))) return;
    try {
      await this.store.deletePolicy(p.id);
      if (this.filter() === p.id) this.filter.set('');
    } catch (err) {
      this.store.error.set((err as Error).message);
    }
  }

  protected async gruppeSpeichern() {
    const g = this.gEntwurf();
    if (!g) return;
    this.busy.set(true);
    this.gFehler.set(null);
    try {
      await this.store.saveLizenzgruppe({ id: g.id, name: g.name.trim(), lizenzen: g.text.split(/[\s,;]+/).filter(Boolean) });
      this.gEntwurf.set(null);
      await this.laden();
    } catch (err) {
      this.gFehler.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async gruppeLoeschen(g: Lizenzgruppe) {
    if (!confirm(t('Lizenzgruppe »{name}« löschen?', { name: g.name }))) return;
    try {
      await this.store.deleteLizenzgruppe(g.id);
      await this.laden();
    } catch (err) {
      this.store.error.set((err as Error).message);
    }
  }
}
