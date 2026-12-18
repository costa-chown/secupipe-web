import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store, VEX_LABEL } from '../core/data/store.service';
import { VexErgebnis, VexStatus } from '../core/data/models';
import { SpIcon } from './ui/ui';
import { TPipe, num, t } from '../core/i18n/i18n';

/**
 * VEX- oder CSAF-Dokument einlesen: Datei wählen, Vorschau ansehen, übernehmen.
 * Mit sbom gilt das Dokument für diese SBOM; ohne nur dort, wo sich die Komponente über ihre Paket-URL zuordnen lässt.
 */
@Component({
  selector: 'sp-vex-import',
  // geöffnet: eigene Zeile unter der Knopfleiste statt mitten darin
  host: { '[class.w-full]': 'offen()', '[class.order-last]': 'offen()', '[class.basis-full]': 'offen()' },
  imports: [FormsModule, SpIcon, TPipe],
  template: `
    @if (!offen()) {
      <button type="button" class="btn btn-outline" [disabled]="!store.canWrite()" (click)="offen.set(true)" [title]="'Bewertungen aus einem CycloneDX-VEX- oder CSAF-Dokument übernehmen, z. B. aus Dependency-Track oder vom Hersteller' | t">
        <sp-icon name="upload" size="18" />{{ 'VEX/CSAF einlesen' | t }}
      </button>
    } @else {
      <section class="card w-full p-4 md:p-5" aria-labelledby="vex-import-titel">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 id="vex-import-titel" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'VEX- oder CSAF-Dokument einlesen' | t }}</h2>
            <p class="mt-1 max-w-3xl text-theme-sm text-gray-500">
              {{ (sbom() ? 'Bewertungen gelten für die Befunde dieser SBOM. Ein Befund, den mehrere Produkte teilen, ändert sich für alle.' : 'Bewertungen gelten für alle Befunde, deren Komponente das Dokument über die Paket-URL nennt.') | t }}
              {{ 'CSAF-Hinweise eines Herstellers mit »betroffen« legen fehlende Befunde an.' | t }}
            </p>
          </div>
          <button type="button" class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5" (click)="schliessen()" [attr.aria-label]="'Schließen' | t"><sp-icon name="x" size="18" /></button>
        </div>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <label class="btn btn-outline cursor-pointer">
            <input type="file" class="sr-only" accept=".json,application/json" (change)="waehlen($event)" />
            <sp-icon name="upload" size="18" />{{ (datei() ? 'Andere Datei' : 'Datei wählen') | t }}
          </label>
          @if (datei(); as d) { <span class="text-theme-sm text-gray-700 dark:text-gray-300">{{ d.name }}</span> }
          <label class="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" class="size-4 accent-brand-500" [ngModel]="ueberschreiben()" (ngModelChange)="ueberschreiben.set($event); pruefen()" [disabled]="!datei()" />
            {{ 'auch von Hand bewertete Befunde überschreiben' | t }}
          </label>
        </div>
        @if (fehler(); as f) {
          <p class="mt-4 rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ f | t }}</p>
        }
        @if (busy()) { <p class="mt-4 text-theme-sm text-gray-500" role="status">{{ 'Wird geprüft …' | t }}</p> }
        @if (ergebnis(); as e) {
          <div class="mt-4 rounded-xl border border-gray-200 p-4 dark:border-gray-800" role="status">
            <p class="text-theme-sm font-medium text-gray-800 dark:text-white/90">
              {{ e.format }}@if (e.quelle && e.quelle !== 'VEX-Dokument') { · {{ e.quelle }} }
              · {{ (e.vorschau ? 'Vorschau' : 'übernommen') | t }}
            </p>
            <ul class="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-theme-sm text-gray-600 dark:text-gray-400">
              <li><b class="text-gray-800 dark:text-white/90">{{ e.uebernommen }}</b> {{ (e.vorschau ? 'Bewertungen würden übernommen' : 'Bewertungen übernommen') | t }}</li>
              @if (e.neu) { <li><b class="text-error-600">{{ e.neu }}</b> {{ (e.vorschau ? 'neue Befunde würden angelegt' : 'neue Befunde angelegt') | t }}</li> }
              <li><b class="text-gray-800 dark:text-white/90">{{ e.unveraendert }}</b> {{ 'schon so bewertet' | t }}</li>
              @if (e.bereitsBewertet) { <li><b class="text-gray-800 dark:text-white/90">{{ e.bereitsBewertet }}</b> {{ 'von Hand bewertet, bleiben' | t }}</li> }
              @if (e.nichtGefunden) { <li><b class="text-gray-800 dark:text-white/90">{{ e.nichtGefunden }}</b> {{ 'ohne passenden Befund' | t }}</li> }
            </ul>
            @if (e.aenderungen.length) {
              <ul class="mt-3 max-h-56 space-y-1 overflow-y-auto text-theme-xs">
                @for (a of e.aenderungen; track a.befund + a.nach) {
                  <li class="flex flex-wrap gap-x-2">
                    <span class="font-mono text-gray-800 dark:text-white/90">{{ a.cve }}</span>
                    <span class="text-gray-500">{{ a.komponente }}</span>
                    @if (a.neu) { <span class="font-medium text-error-600">{{ 'neu' | t }}: {{ label(a.nach) | t }}</span> }
                    @else { <span class="text-gray-600 dark:text-gray-400">{{ label(a.von) | t }} → <b>{{ label(a.nach) | t }}</b></span> }
                  </li>
                }
              </ul>
            }
            @if (e.hinweise.length) {
              <details class="mt-3 text-theme-xs text-gray-600 dark:text-gray-400">
                <summary class="cursor-pointer">{{ '{n} Hinweise' | t: { n: n(e.hinweise.length) } }}</summary>
                <ul class="mt-1 list-disc ps-5">@for (h of e.hinweise; track $index) { <li>{{ h | t }}</li> }</ul>
              </details>
            }
            @if (e.vorschau) {
              <div class="mt-4 flex flex-wrap gap-2">
                <button type="button" class="btn btn-primary" [disabled]="busy() || !aenderbar()" (click)="uebernehmen()">{{ 'Übernehmen' | t }}</button>
                <button type="button" class="btn btn-outline" (click)="schliessen()">{{ 'Abbrechen' | t }}</button>
              </div>
            }
          </div>
        }
      </section>
    }
  `,
})
export class SpVexImport {
  protected store = inject(Store);
  readonly sbom = input<string>('');
  protected offen = signal(false);
  protected datei = signal<File | null>(null);
  protected ueberschreiben = signal(false);
  protected busy = signal(false);
  protected fehler = signal<string | null>(null);
  protected ergebnis = signal<VexErgebnis | null>(null);
  protected aenderbar = computed(() => {
    const e = this.ergebnis();
    return !!e && e.uebernommen + e.neu > 0;
  });
  protected n = num;
  protected label = (v: string) => VEX_LABEL[v as VexStatus] ?? v;

  protected waehlen(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0];
    (ev.target as HTMLInputElement).value = '';
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) {
      this.fehler.set(t('Die Datei ist größer als {n} MB.', { n: num(25) }));
      return;
    }
    this.datei.set(f);
    this.pruefen();
  }

  protected async pruefen() {
    const f = this.datei();
    if (!f) return;
    await this.laden(f, true);
  }

  protected async uebernehmen() {
    const f = this.datei();
    if (f) await this.laden(f, false);
  }

  private async laden(f: File, vorschau: boolean) {
    this.busy.set(true);
    this.fehler.set(null);
    if (vorschau) this.ergebnis.set(null);
    try {
      this.ergebnis.set(await this.store.importVex(f, { sbom: this.sbom() || undefined, ueberschreiben: this.ueberschreiben(), vorschau }));
    } catch (err) {
      this.fehler.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected schliessen() {
    this.offen.set(false);
    this.datei.set(null);
    this.ergebnis.set(null);
    this.fehler.set(null);
    this.ueberschreiben.set(false);
  }
}
