import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/data/store.service';
import { AuditEntry, AuditQuery } from '../core/data/models';
import { SpIcon } from '../shared/ui/ui';
import { TPipe, lang, locale, num, t } from '../core/i18n/i18n';

type Art = '' | 'person' | 'ki' | 'system';

const ARTEN: { value: Art; label: string }[] = [
  { value: '', label: 'Alle' },
  { value: 'person', label: 'Personen' },
  { value: 'ki', label: 'KI' },
  { value: 'system', label: 'Systeme' },
];

const ZEITRAEUME = [
  { value: 7, label: 'Letzte 7 Tage' },
  { value: 30, label: 'Letzte 30 Tage' },
  { value: 90, label: 'Letzte 90 Tage' },
  { value: 0, label: 'Gesamter Zeitraum' },
];

const uhrzeit = (d: Date) => d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const tagKey = (d: Date) => d.toLocaleDateString('sv-SE');

@Component({
  selector: 'sp-protocol',
  imports: [FormsModule, SpIcon, TPipe],
  template: `
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Protokoll' | t }}</h1>
        <p class="mt-1 max-w-2xl text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Jede Änderung mit Zeitpunkt und Urheber, ob Person, KI oder angebundenes System. Einträge lassen sich nachträglich nicht ändern.' | t }}</p>
      </div>
      <button type="button" class="btn btn-outline" [disabled]="exporting() || !gesamt()" (click)="exportCsv()">
        <sp-icon name="download" size="18" />{{ (exporting() ? 'Wird exportiert …' : 'Als CSV exportieren') | t }}
      </button>
    </div>

    <div class="card">
      <!-- Filter -->
      <div class="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4 md:px-5 dark:border-gray-800">
        <label class="relative min-w-[220px] flex-1">
          <span class="sr-only">{{ 'Protokoll durchsuchen' | t }}</span>
          <sp-icon name="search" size="18" class="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="search" class="field w-full ps-10" [placeholder]="'Person, Aktion oder Objekt suchen …' | t" [ngModel]="suche()" (ngModelChange)="onSearch($event)" />
        </label>
        <div class="flex rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900" role="radiogroup" [attr.aria-label]="'Herkunft' | t">
          @for (a of arten; track a.value) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="art() === a.value"
              class="rounded-md px-3 py-1.5 text-theme-sm font-medium"
              [class]="art() === a.value ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'"
              (click)="art.set(a.value)"
            >{{ a.label | t }}</button>
          }
        </div>
        <select class="field" [attr.aria-label]="'Zeitraum' | t" [ngModel]="tage()" (ngModelChange)="tage.set(+$event)">
          @for (z of zeitraeume; track z.value) { <option [value]="z.value">{{ z.label | t }}</option> }
        </select>
      </div>

      <p class="px-4 pt-4 text-theme-xs text-gray-500 md:px-5" aria-live="polite">
        @if (loading() && !eintraege().length) { {{ 'Wird geladen …' | t }} }
        @else { {{ gesamt() === 1 ? ('1 Eintrag' | t) : ('{n} Einträge' | t: { n: fmt(gesamt()) }) }} }
      </p>

      @if (error()) {
        <p class="mx-4 mt-3 rounded-lg bg-error-25 px-3 py-2 text-theme-sm text-error-700 md:mx-5 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ error() }}</p>
      }

      @if (!loading() && !eintraege().length && !error()) {
        <div class="px-6 py-14 text-center">
          <p class="text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ 'Keine Einträge für diese Filter' | t }}</p>
          @if (gefiltert()) {
            <button type="button" class="btn btn-outline btn-sm mt-4" (click)="reset()">{{ 'Filter zurücksetzen' | t }}</button>
          }
        </div>
      }

      <!-- Einträge nach Tagen -->
      <div class="pb-2">
        @for (tag of gruppen(); track tag.key) {
          <section [attr.aria-label]="tag.label">
            <h2 class="sticky top-0 z-[1] mt-2 bg-white/95 px-4 py-2 text-theme-xs font-medium text-gray-500 backdrop-blur md:px-5 dark:bg-gray-900/95 dark:text-gray-400">{{ tag.label }}</h2>
            <ol>
              @for (e of tag.eintraege; track e.id) {
                <li class="flex items-start gap-3 px-4 py-2.5 hover:bg-gray-50 md:px-5 dark:hover:bg-white/[0.02]">
                  <time class="w-11 shrink-0 pt-1.5 font-mono text-theme-xs tabular-nums text-gray-500" [attr.datetime]="e.zeit.toISOString()" [title]="e.zeit.toLocaleString(loc())">{{ zeit(e.zeit) }}</time>
                  <span
                    class="flex size-8 shrink-0 items-center justify-center rounded-full text-theme-xs font-medium"
                    [class]="e.art === 'ki' ? 'bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400' : e.art === 'system' ? 'bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400' : 'bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300'"
                    aria-hidden="true"
                  >
                    @if (e.art === 'ki') { <sp-icon name="sparkles" size="15" /> }
                    @else if (e.art === 'system') { <sp-icon name="server" size="15" /> }
                    @else { {{ initials(e.wer) }} }
                  </span>
                  <p class="min-w-0 flex-1 pt-1 text-theme-sm text-gray-600 dark:text-gray-400">
                    <span class="font-medium text-gray-800 dark:text-white/90">{{ e.wer }}</span>
                    @if (e.art !== 'person') {
                      <span class="ms-1.5 rounded px-1.5 py-0.5 align-[1px] text-[11px] font-medium" [class]="e.art === 'ki' ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400' : 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400'">{{ (e.art === 'ki' ? 'KI' : 'System') | t }}</span>
                    }
                    {{ ' ' + (e.aktion | t) + ' ' }}<span class="break-words text-gray-800 dark:text-gray-200">{{ e.objekt }}</span>
                  </p>
                </li>
              }
            </ol>
          </section>
        }
      </div>

      @if (eintraege().length < gesamt()) {
        <div class="border-t border-gray-100 p-4 text-center dark:border-gray-800">
          <button type="button" class="btn btn-outline btn-sm" [disabled]="loading()" (click)="more()">
            {{ loading() ? ('Wird geladen …' | t) : ('Ältere Einträge laden ({n} weitere)' | t: { n: fmt(gesamt() - eintraege().length) }) }}
          </button>
        </div>
      }
    </div>
  `,
})
export class Protocol {
  private store = inject(Store);
  protected arten = ARTEN;
  protected zeitraeume = ZEITRAEUME;
  protected zeit = uhrzeit;
  protected fmt = (n: number) => num(n);
  protected loc = locale;

  protected suche = signal('');
  private q = signal('');
  protected art = signal<Art>('');
  protected tage = signal(30);

  protected eintraege = signal<AuditEntry[]>([]);
  protected gesamt = signal(0);
  protected loading = signal(false);
  protected exporting = signal(false);
  protected error = signal<string | null>(null);
  protected gefiltert = computed(() => !!this.q().trim() || !!this.art() || this.tage() !== 30);

  private debounce?: ReturnType<typeof setTimeout>;
  private request = 0;

  protected gruppen = computed(() => {
    lang();
    const heute = tagKey(new Date());
    const gestern = tagKey(new Date(Date.now() - 86_400_000));
    const out: { key: string; label: string; eintraege: AuditEntry[] }[] = [];
    for (const e of this.eintraege()) {
      const key = tagKey(e.zeit);
      let tag = out.at(-1);
      if (tag?.key !== key) {
        const datum = e.zeit.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: e.zeit.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
        tag = { key, label: key === heute ? t('Heute · {datum}', { datum }) : key === gestern ? t('Gestern · {datum}', { datum }) : datum, eintraege: [] };
        out.push(tag);
      }
      tag.eintraege.push(e);
    }
    return out;
  });

  constructor() {
    // Firmenwechsel oder geänderte Filter laden neu
    effect(() => {
      const query = this.query();
      this.store.company();
      untracked(() => this.load(query, false));
    });
  }

  private query(): AuditQuery {
    return { q: this.q(), art: this.art(), tage: this.tage() || undefined };
  }

  private async load(query: AuditQuery, append: boolean) {
    const id = ++this.request;
    this.loading.set(true);
    this.error.set(null);
    try {
      const r = await this.store.searchAudit({ ...query, offset: append ? this.eintraege().length : 0 });
      if (id !== this.request) return; // veraltete Antwort
      this.eintraege.set(append ? [...this.eintraege(), ...r.eintraege] : r.eintraege);
      this.gesamt.set(r.gesamt);
    } catch (err) {
      if (id === this.request) this.error.set(err instanceof TypeError ? t('Das Protokoll konnte nicht geladen werden. Die Verbindung zur API fehlt.') : (err as Error).message);
    } finally {
      if (id === this.request) this.loading.set(false);
    }
  }

  protected onSearch(v: string) {
    this.suche.set(v);
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.q.set(v), 250);
  }

  protected more() {
    this.load(this.query(), true);
  }

  protected reset() {
    clearTimeout(this.debounce);
    this.suche.set('');
    this.q.set('');
    this.art.set('');
    this.tage.set(30);
  }

  protected async exportCsv() {
    this.exporting.set(true);
    try {
      await this.store.exportAudit(this.query());
    } catch (err) {
      this.error.set(err instanceof TypeError ? t('Der Export ist fehlgeschlagen. Die Verbindung zur API fehlt.') : (err as Error).message);
    } finally {
      this.exporting.set(false);
    }
  }

  protected initials(name: string) {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('');
  }
}
