import { Component, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Store } from '../core/data/store.service';
import { KomponentenSuche } from '../core/data/models';
import { SpIcon } from '../shared/ui/ui';
import { TPipe, num } from '../core/i18n/i18n';

const SEITE = 50;

/** Komponentensuche über alle Produkte und Systeme: »Wo nutzen wir log4j, und in welcher Version?« */
@Component({
  selector: 'sp-komponenten',
  imports: [FormsModule, RouterLink, SpIcon, TPipe],
  template: `
    <div class="mb-6">
      <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Komponenten' | t }}</h1>
      <p class="mt-1 max-w-3xl text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Wo steckt eine Bibliothek, und in welcher Version? Gesucht wird im aktuellen Stand: je Produkt und Version die neueste SBOM.' | t }}</p>
    </div>

    <section class="card overflow-hidden">
      <form class="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4 dark:border-gray-800" (submit)="$event.preventDefault(); suchen(0)" role="search">
        <div class="relative min-w-[260px] flex-1">
          <sp-icon name="search" size="18" class="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input class="field w-full ps-10" name="q" [(ngModel)]="q" [placeholder]="'z. B. log4j-core, log4j-core@2.14 oder pkg:npm/lodash' | t" [attr.aria-label]="'Komponente suchen' | t" autofocus />
        </div>
        <input class="field w-44" name="lizenz" [(ngModel)]="lizenz" [placeholder]="'Lizenz enthält …' | t" [attr.aria-label]="'Nach Lizenz filtern' | t" />
        <label class="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" class="size-4 accent-brand-500" name="eol" [(ngModel)]="eol" />
          {{ 'nur ohne Sicherheitsupdates (End of Life)' | t }}
        </label>
        <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ 'Suchen' | t }}</button>
      </form>

      @if (fehler(); as f) {
        <p class="m-4 rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ f | t }}</p>
      }

      @if (ergebnis(); as e) {
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-gray-100 px-5 py-3 text-theme-sm dark:border-gray-800" role="status">
          <span><b class="text-gray-800 dark:text-white/90">{{ n(e.gesamt) }}</b> {{ (e.gesamt === 1 ? 'Fundstelle' : 'Fundstellen') | t }} {{ 'in' | t }} <b class="text-gray-800 dark:text-white/90">{{ n(e.projekte) }}</b> {{ (e.projekte === 1 ? 'Produkt oder System' : 'Produkten oder Systemen') | t }}</span>
          @if (e.versionen.length > 1) {
            <span class="flex flex-wrap items-center gap-1.5">
              <span class="text-gray-500">{{ 'Versionen:' | t }}</span>
              @for (v of e.versionen; track v.version) {
                <button type="button" class="rounded-md border border-gray-200 px-1.5 py-0.5 font-mono text-theme-xs text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:text-gray-300" (click)="nurVersion(v.version)" [title]="'nur diese Version anzeigen' | t">{{ v.version || '–' }} <span class="text-gray-500">×{{ v.anzahl }}</span></button>
              }
            </span>
          }
        </div>
        <div class="overflow-x-auto">
          <table class="min-w-full">
            <thead><tr class="border-b border-gray-100 dark:border-gray-800">
              <th class="th ps-5">{{ 'Komponente' | t }}</th><th class="th">{{ 'Version' | t }}</th><th class="th">{{ 'Lizenz' | t }}</th>
              <th class="th">{{ 'Produkt oder System' | t }}</th><th class="th pe-5 text-end">{{ 'Befunde' | t }}</th>
            </tr></thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
              @for (k of e.eintraege; track k.sbomId + k.purl + k.name + k.version) {
                <tr>
                  <td class="td ps-5">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-medium text-gray-800 dark:text-white/90">{{ k.name }}</span>
                      @if (k.eol) { <span class="rounded bg-warning-50 px-1.5 py-0.5 text-theme-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" [title]="k.eolSeit ? ('ohne Sicherheitsupdates seit {d}' | t: { d: k.eolSeit }) : ('ohne Sicherheitsupdates' | t)">End of Life</span> }
                    </div>
                    @if (k.purl) { <span class="block font-mono text-[11px] text-gray-500 break-all">{{ k.purl }}</span> }
                  </td>
                  <td class="td font-mono text-theme-xs">{{ k.version || '–' }}</td>
                  <td class="td font-mono text-theme-xs">@if (k.lizenz) { {{ k.lizenz }} } @else { <span class="font-sans text-gray-400">{{ 'fehlt' | t }}</span> }</td>
                  <td class="td"><a class="font-medium text-brand-500 hover:underline" [routerLink]="['/sboms', k.sbomId]">{{ k.asset }} <span class="font-mono text-theme-xs">{{ k.assetVersion }}</span></a></td>
                  <td class="td pe-5 text-end">
                    @if (k.befunde > 0) {
                      <a class="inline-flex min-w-7 items-center justify-center rounded-full bg-error-50 px-2 py-0.5 text-theme-xs font-semibold text-error-700 hover:bg-error-100 dark:bg-error-500/15 dark:text-error-400" routerLink="/schwachstellen" [queryParams]="{ q: k.name }">{{ k.befunde }}</a>
                    } @else { <span class="text-gray-400">–</span> }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="td py-10 text-center text-gray-500">{{ 'Keine Komponente gefunden.' | t }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        @if (e.gesamt > seite) {
          <div class="flex items-center justify-between gap-3 border-t border-gray-100 px-5 py-3 text-theme-sm text-gray-500 dark:border-gray-800">
            <span>{{ '{a}–{b} von {n}' | t: { a: n(offset() + 1), b: n(min(offset() + seite, e.gesamt)), n: n(e.gesamt) } }}</span>
            <span class="flex gap-2">
              <button type="button" class="btn btn-outline btn-sm" [disabled]="offset() === 0 || busy()" (click)="suchen(offset() - seite)">{{ 'Zurück' | t }}</button>
              <button type="button" class="btn btn-outline btn-sm" [disabled]="offset() + seite >= e.gesamt || busy()" (click)="suchen(offset() + seite)">{{ 'Weiter' | t }}</button>
            </span>
          </div>
        }
      } @else if (!fehler()) {
        <div class="px-6 py-12 text-center text-theme-sm text-gray-500">
          <p>{{ 'Name, Paket-URL oder Name mit Version eingeben.' | t }}</p>
          <p class="mt-2">
            {{ 'Beispiele:' | t }}
            @for (b of beispiele; track b) { <button type="button" class="ms-2 font-mono text-brand-500 hover:underline" (click)="q = b; suchen(0)">{{ b }}</button> }
            <button type="button" class="ms-2 text-brand-500 hover:underline" (click)="q = ''; eol = true; suchen(0)">{{ 'alles ohne Support' | t }}</button>
          </p>
        </div>
      }
    </section>
  `,
})
export class Komponenten {
  private store = inject(Store);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected q = '';
  protected lizenz = '';
  protected eol = false;
  protected seite = SEITE;
  protected offset = signal(0);
  protected busy = signal(false);
  protected fehler = signal<string | null>(null);
  protected ergebnis = signal<KomponentenSuche | null>(null);
  protected n = num;
  protected min = Math.min;
  protected beispiele = ['log4j-core', 'lodash@4.17', 'openssl'];

  // Suche aus der Adresse (?q=…&lizenz=…&eol=1), damit Links und Zurück funktionieren
  private _aus = effect(() => {
    this.store.sbomsVersion();
    const p = this.route.snapshot.queryParamMap;
    untracked(() => {
      this.q = p.get('q') ?? '';
      this.lizenz = p.get('lizenz') ?? '';
      this.eol = p.get('eol') === '1';
      if (this.q || this.lizenz || this.eol) this.suchen(Number(p.get('offset') ?? 0) || 0, false);
    });
  });

  protected nurVersion(v: string) {
    const name = this.q.replace(/@[^@/]*$/, '');
    this.q = `${name}@${v}`;
    this.suchen(0);
  }

  protected async suchen(offset: number, merken = true) {
    this.offset.set(Math.max(0, offset));
    this.fehler.set(null);
    if (merken) {
      this.router.navigate([], {
        queryParams: { q: this.q.trim() || null, lizenz: this.lizenz.trim() || null, eol: this.eol ? 1 : null, offset: offset || null },
        replaceUrl: true,
      });
    }
    this.busy.set(true);
    try {
      this.ergebnis.set(await this.store.searchKomponenten({ q: this.q, lizenz: this.lizenz, eol: this.eol, offset: this.offset(), limit: SEITE }));
    } catch (err) {
      this.ergebnis.set(null);
      this.fehler.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
