import { Component, inject, signal } from '@angular/core';
import { Herkunft, Store } from '../core/data/store.service';
import { DatumPipe } from '../shared/ui/ui';
import { TPipe } from '../core/i18n/i18n';

/** Woher neue Nutzer kamen (UTM-Parameter bei der Registrierung). Nur für die eigene Firma sichtbar. */
@Component({
  selector: 'sp-herkunft',
  imports: [DatumPipe, TPipe],
  template: `
    <div class="mb-6">
      <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Herkunft neuer Nutzer' | t }}</h1>
      <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Aus den UTM-Parametern der Seite, über die sich jemand registriert hat. Ohne Cookies und ohne Daten an Dritte. Erfasst seit dem 8. November 2026.' | t }}</p>
    </div>

    @if (fehler()) {
      <div class="card p-5 text-theme-sm text-error-700 dark:text-error-400" role="alert">{{ fehler() }}</div>
    } @else if (d(); as d) {
      <section class="card mb-6 overflow-hidden">
        <h2 class="border-b border-gray-100 px-5 py-4 text-theme-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90">{{ 'Nach Quelle und Anzeige' | t }}</h2>
        @if (d.gruppen.length) {
          <div class="overflow-x-auto">
            <table class="min-w-full text-theme-sm">
              <thead class="text-left text-theme-xs text-gray-500">
                <tr>
                  <th class="px-5 py-3 font-medium">{{ 'Quelle' | t }}</th>
                  <th class="px-5 py-3 font-medium">{{ 'Kampagne' | t }}</th>
                  <th class="px-5 py-3 font-medium">{{ 'Anzeige' | t }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ 'Registriert' | t }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ 'Mit Firma' | t }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
                @for (g of d.gruppen; track $index) {
                  <tr>
                    <td class="px-5 py-3 text-gray-800 dark:text-white/90">{{ g.quelle || ('direkt / unbekannt' | t) }}</td>
                    <td class="px-5 py-3 text-gray-600 dark:text-gray-400">{{ g.kampagne || '–' }}</td>
                    <td class="px-5 py-3 text-gray-600 dark:text-gray-400">{{ g.inhalt || '–' }}</td>
                    <td class="px-5 py-3 text-right tabular-nums text-gray-800 dark:text-white/90">{{ g.nutzer }}</td>
                    <td class="px-5 py-3 text-right tabular-nums text-gray-800 dark:text-white/90">{{ g.mitFirma }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="px-5 py-6 text-theme-sm text-gray-500">{{ 'Noch keine Registrierungen seit Beginn der Erfassung.' | t }}</p>
        }
      </section>

      @if (d.nutzer.length) {
        <section class="card overflow-hidden">
          <h2 class="border-b border-gray-100 px-5 py-4 text-theme-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90">{{ 'Neueste Registrierungen' | t }}</h2>
          <ul class="divide-y divide-gray-100 dark:divide-gray-800">
            @for (n of d.nutzer; track n.email) {
              <li class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3 text-theme-sm">
                <span class="min-w-0 break-all text-gray-800 dark:text-white/90">{{ n.email }}</span>
                <span class="text-gray-500">
                  {{ n.herkunft['source'] || ('direkt / unbekannt' | t) }}@if (n.herkunft['content']) { · {{ n.herkunft['content'] }} }
                  · {{ (n.hatFirma ? 'mit Firma' : 'ohne Firma') | t }} · {{ date(n.seit) | datum: 'voll' }}
                </span>
              </li>
            }
          </ul>
        </section>
      }
    } @else {
      <p class="text-theme-sm text-gray-500">{{ 'Lädt …' | t }}</p>
    }
  `,
})
export class HerkunftPage {
  private store = inject(Store);
  protected d = signal<Herkunft | null>(null);
  protected fehler = signal('');
  protected date = (s: string) => new Date(s);

  constructor() {
    this.store
      .herkunft()
      .then((d) => this.d.set(d))
      .catch((e) => this.fehler.set(e?.message || String(e)));
  }
}
