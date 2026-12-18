import { Component, Directive, ElementRef, Input, OnDestroy, Pipe, PipeTransform, Signal, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Store, VEX_LABEL } from '../../core/data/store.service';
import { ReqStatus, Report, Severity, VexStatus } from '../../core/data/models';
import { TPipe, locale, num, t } from '../../core/i18n/i18n';

/* ---------- Icons (Lucide-Pfade, ISC-Lizenz) ---------- */
const P: Record<string, string> = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  shieldAlert: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  alarm: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/>',
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/>',
  server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01"/><path d="M6 18h.01"/>',
  tree: '<path d="M21 12h-8"/><path d="M21 6H8"/><path d="M21 18h-8"/><path d="M3 6v4c0 1.1.9 2 2 2h3"/><path d="M3 10v6c0 1.1.9 2 2 2h3"/>',
  shieldCheck: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  fileCheck: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect x="2" y="6" width="20" height="14" rx="2"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  upload: '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  network: '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
};

export function iconSvg(name: string, size = '1em'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] ?? ''}</svg>`;
}

@Component({
  selector: 'sp-icon',
  template: `<span class="inline-flex shrink-0" [innerHTML]="svg()"></span>`,
  host: { class: 'inline-flex' },
})
export class SpIcon {
  private s = inject(DomSanitizer);
  readonly name = input.required<string>();
  readonly size = input<string>('18');
  readonly svg = computed<SafeHtml>(() => this.s.bypassSecurityTrustHtml(iconSvg(this.name(), this.size())));
}

/* ---------- Status-Badges mit Punkt + Text (nie nur Farbe) ---------- */
type Tone = 'red' | 'amber' | 'green' | 'gray' | 'blue';
const TONE: Record<Tone, { dot: string; text: string }> = {
  red: { dot: 'bg-error-500', text: 'text-error-700 dark:text-error-400' },
  amber: { dot: 'bg-warning-500', text: 'text-warning-700 dark:text-warning-400' },
  green: { dot: 'bg-success-500', text: 'text-success-700 dark:text-success-400' },
  gray: { dot: 'bg-gray-400', text: 'text-gray-600 dark:text-gray-400' },
  blue: { dot: 'bg-brand-500', text: 'text-brand-600 dark:text-brand-400' },
};

@Component({
  selector: 'sp-status',
  template: `<span
    class="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-0.5 text-theme-xs font-medium whitespace-nowrap dark:border-gray-800 dark:bg-white/[0.03] {{ t().text }}"
    ><span class="size-1.5 rounded-full {{ t().dot }}" [class.ring-2]="strong" [class.ring-error-500/25]="strong"></span>{{ label }}</span
  >`,
})
export class SpStatus {
  @Input() label = '';
  @Input() tone: Tone = 'gray';
  @Input() strong = false;
  t = () => TONE[this.tone];
}

const SEV_TONE: Record<Severity, Tone> = { kritisch: 'red', hoch: 'amber', mittel: 'blue', niedrig: 'gray' };
@Component({
  selector: 'sp-sev',
  imports: [SpStatus],
  template: `<sp-status [label]="label()" [tone]="tone()" />`,
})
export class SpSeverity {
  @Input() value: Severity = 'mittel';
  label = () => t(this.value);
  tone = () => SEV_TONE[this.value];
}

const VEX_TONE: Record<VexStatus, Tone> = { betroffen: 'red', in_pruefung: 'gray', nicht_betroffen: 'green', behoben: 'green' };
@Component({
  selector: 'sp-vex',
  imports: [SpStatus],
  template: `<sp-status [label]="label()" [tone]="tone()" />`,
})
export class SpVex {
  @Input() value: VexStatus = 'in_pruefung';
  label = () => t(VEX_LABEL[this.value]);
  tone = () => VEX_TONE[this.value];
}

const REQ: Record<ReqStatus, [string, Tone]> = {
  erfuellt: ['erfüllt', 'green'],
  teilweise: ['teilweise', 'amber'],
  offen: ['offen', 'red'],
  nicht_bewertet: ['nicht bewertet', 'gray'],
};
@Component({
  selector: 'sp-req',
  imports: [SpStatus],
  template: `<sp-status [label]="label()" [tone]="r()[1]" />`,
})
export class SpReqStatus {
  @Input() value: ReqStatus = 'offen';
  r = () => REQ[this.value];
  label = () => t(REQ[this.value][0]);
}

/* ---------- Zeitformatierung ---------- */
export function relUntil(target: Date, now: number): string {
  const ms = target.getTime() - now;
  const abs = Math.abs(ms);
  const hrs = abs / 3_600_000;
  let s: string;
  if (hrs < 1) s = t('{n} Min.', { n: Math.max(1, Math.round(abs / 60_000)) });
  else if (hrs < 48) s = t('{n} Std.', { n: Math.floor(hrs) });
  else s = t('{n} Tage', { n: Math.round(hrs / 24) });
  return ms < 0 ? t('seit {s}', { s }) : t('in {s}', { s });
}

export function clock(target: Date, now: number): string {
  const ms = Math.max(0, target.getTime() - now);
  const hh = Math.floor(ms / 3_600_000);
  const mm = Math.floor((ms % 3_600_000) / 60_000);
  const ss = Math.floor((ms % 60_000) / 1000);
  if (hh >= 48) return t('{d} T {h} Std.', { d: Math.floor(hh / 24), h: hh % 24 });
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** Unrein, damit sich Datumsangaben beim Sprachwechsel mitändern. */
@Pipe({ name: 'datum', pure: false })
export class DatumPipe implements PipeTransform {
  transform(d: Date | undefined, mode: 'kurz' | 'zeit' | 'lang' | 'voll' = 'kurz'): string {
    if (!d) return '–';
    if (mode === 'voll')
      return d.toLocaleString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    if (mode === 'zeit') return d.toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    if (mode === 'lang') return d.toLocaleDateString(locale(), { day: '2-digit', month: 'long', year: 'numeric' });
    return d.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
}

/* ---------- Fristenuhr: das Secupipe-Markenzeichen ---------- */
@Component({
  selector: 'sp-fristenuhr',
  imports: [TPipe],
  template: `
    <div class="grid grid-cols-3 gap-2">
      @for (st of report.stufen; track st.typ; let i = $index) {
        <div
          class="relative overflow-hidden rounded-lg border px-3 py-2"
          [class]="
            st.status === 'aktiv'
              ? (urgent(st.frist) ? 'border-error-300 bg-error-25 dark:border-error-500/40 dark:bg-error-500/10' : 'border-warning-300 bg-warning-25 dark:border-warning-500/40 dark:bg-warning-500/10')
              : st.status === 'erledigt'
                ? 'border-success-200 bg-success-25 dark:border-success-500/30 dark:bg-success-500/10'
                : 'border-dashed border-gray-300 dark:border-gray-700'
          "
        >
          <div class="flex items-center justify-between gap-2 text-theme-xs">
            <span class="font-medium text-gray-700 dark:text-gray-300">{{ st.label | t }} · {{ st.typ | t }}</span>
            @if (st.status === 'erledigt') {
              <span class="text-success-700 dark:text-success-400">{{ 'gesendet' | t }}</span>
            }
          </div>
          <div
            class="mt-0.5 font-mono text-sm tabular-nums"
            [class.font-semibold]="st.status === 'aktiv'"
            [class.text-error-700]="st.status === 'aktiv' && urgent(st.frist)"
            [class.dark:text-error-400]="st.status === 'aktiv' && urgent(st.frist)"
            [class.text-gray-800]="!(st.status === 'aktiv' && urgent(st.frist))"
            [class.dark:text-white/90]="!(st.status === 'aktiv' && urgent(st.frist))"
            [class.opacity-60]="st.status === 'ausstehend'"
          >
            {{ st.status === 'erledigt' ? fmt(st.gesendet!) : countdown(st.frist) }}
          </div>
          @if (st.status === 'aktiv') {
            <span
              class="absolute inset-x-0 bottom-0 h-0.5 origin-left transition-transform duration-1000"
              [class.bg-error-500]="urgent(st.frist)"
              [class.bg-warning-500]="!urgent(st.frist)"
              [style.transform]="'scaleX(' + elapsed(i) + ')'"
            ></span>
          }
        </div>
      }
    </div>
  `,
})
export class SpFristenuhr {
  @Input({ required: true }) report!: Report;
  private store = inject(Store);
  countdown = (d: Date) => clock(d, this.store.now());
  urgent = (d: Date) => d.getTime() - this.store.now() < 24 * 3_600_000;
  fmt = (d: Date) => d.toLocaleString(locale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  elapsed(i: number): number {
    const st = this.report.stufen[i];
    const start = i === 0 ? this.report.erkannt.getTime() : this.report.stufen[i - 1].frist.getTime();
    const total = st.frist.getTime() - start;
    return Math.min(1, Math.max(0, (this.store.now() - start) / total));
  }
}

/* ---------- Hinweis bei nicht freigeschaltetem Modul ---------- */
@Component({
  selector: 'sp-module-off',
  imports: [RouterLink, TPipe],
  template: `
    <div class="card px-6 py-16 text-center">
      <p class="font-medium text-gray-800 dark:text-white/90">{{ 'Das Modul »{label}« ist für diese Firma nicht freigeschaltet.' | t: { label: (label | t) } }}</p>
      <p class="mt-1 text-theme-sm text-gray-500">{{ 'Module lassen sich unter Einstellungen jederzeit an- und abschalten. Vorhandene Daten bleiben erhalten.' | t }}</p>
      <a routerLink="/einstellungen" class="btn btn-primary mt-5">{{ 'Module verwalten' | t }}</a>
    </div>
  `,
})
export class SpModuleOff {
  @Input() label = '';
}

/** Was die Blätterleiste braucht; erfüllt von Paged (im Browser) und ServerPaged (vom Server). */
export interface Pager {
  readonly sizes: number[];
  readonly size: Signal<number>;
  readonly total: Signal<number>;
  readonly pages: Signal<number>;
  readonly current: Signal<number>;
  go(p: number): void;
  resize(n: number): void;
}

/**
 * Seitenweises Laden vom Server: lädt die aktuelle Seite, sobald sich Filter, Seite, Seitengröße
 * oder deps (z. B. ein Versionszähler nach Änderungen) ändern. Geänderte Filter springen auf Seite 1;
 * Texteingaben werden kurz entprellt. Muss im Injektionskontext (Feld einer Komponente) entstehen.
 */
export class ServerPaged<T, Q, X = unknown> implements Pager {
  readonly sizes = [25, 50, 100];
  readonly size = signal(25);
  readonly page = signal(0);
  readonly total = signal(0);
  readonly rows = signal<T[]>([]);
  /** weitere Angaben der Antwort, z. B. Zahl je Schwere */
  readonly extra = signal<X | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
  readonly current = computed(() => this.page());

  constructor(
    query: () => Q,
    load: (q: Q, offset: number, limit: number) => Promise<{ eintraege: T[]; gesamt: number } & X>,
    deps: () => unknown = () => 0,
  ) {
    let lastKey = '';
    let seq = 0;
    effect((onCleanup) => {
      const q = query();
      deps();
      const key = JSON.stringify(q);
      const first = lastKey === '';
      const changed = key !== lastKey;
      if (changed && !first) untracked(() => this.page.set(0));
      lastKey = key;
      const offset = untracked(() => this.page()) * this.size();
      this.page(); // Seitenwechsel lädt neu
      const limit = this.size();
      const my = ++seq;
      const timer = setTimeout(() => {
        this.loading.set(true);
        load(q, offset, limit).then(
          (r) => {
            if (my !== seq) return;
            this.rows.set(r.eintraege);
            this.total.set(r.gesamt);
            this.extra.set(r);
            this.error.set(null);
            // Seite hinter dem Ende (z. B. nach Filter oder Löschen): auf die letzte gültige springen
            if (r.eintraege.length === 0 && offset > 0 && r.gesamt > 0) this.page.set(Math.max(0, Math.ceil(r.gesamt / limit) - 1));
          },
          (err) => my === seq && this.error.set((err as Error).message),
        ).finally(() => my === seq && this.loading.set(false));
      }, changed && !first ? 250 : 0);
      onCleanup(() => clearTimeout(timer));
    });
  }
  go(p: number) {
    this.page.set(Math.max(0, Math.min(p, this.pages() - 1)));
  }
  resize(n: number) {
    const first = this.page() * this.size();
    this.size.set(n);
    this.page.set(Math.floor(first / n));
  }
}

/** Seitenweise Anzeige einer Liste: rows ist der aktuelle Ausschnitt; bei geänderten Filtern bleibt die Seite gültig. */
export class Paged<T> implements Pager {
  readonly page = signal(0);
  readonly sizes = [25, 50, 100];
  readonly size = signal(25);
  readonly total = computed(() => this.all().length);
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
  /** aktuelle Seite, auf den gültigen Bereich begrenzt (z. B. nach dem Filtern) */
  readonly current = computed(() => Math.min(this.page(), this.pages() - 1));
  readonly rows = computed(() => this.all().slice(this.current() * this.size(), (this.current() + 1) * this.size()));
  constructor(private all: Signal<T[]>) {}
  go(p: number) {
    this.page.set(Math.max(0, Math.min(p, this.pages() - 1)));
  }
  resize(n: number) {
    const first = this.current() * this.size();
    this.size.set(n);
    this.page.set(Math.floor(first / n));
  }
}

export const paged = <T,>(all: Signal<T[]>) => new Paged(all);

/** Blätterleiste unter einer Tabelle; erscheint erst, wenn die Liste mehr als eine kleine Seite hat. */
@Component({
  selector: 'sp-pager',
  imports: [TPipe, SpIcon],
  template: `
    @if (p().total() > p().sizes[0]) {
      <nav class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-3 text-theme-sm text-gray-500 dark:border-gray-800" [attr.aria-label]="'Seiten' | t">
        <span class="tabular-nums">{{ '{von}–{bis} von {gesamt}' | t: { von: n(from()), bis: n(to()), gesamt: n(p().total()) } }}</span>
        <div class="flex items-center gap-3">
          <label class="flex items-center gap-2">
            <span class="hidden sm:inline">{{ 'Pro Seite' | t }}</span>
            <select class="h-8 rounded-md border border-gray-200 bg-transparent px-2 text-theme-sm text-gray-700 dark:border-gray-700 dark:text-gray-300" [value]="p().size()" (change)="p().resize(+$any($event.target).value)">
              @for (s of p().sizes; track s) { <option [value]="s" [selected]="s === p().size()">{{ s }}</option> }
            </select>
          </label>
          <div class="flex items-center gap-1">
            <button type="button" class="inline-flex size-8 items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent dark:border-gray-700 dark:text-gray-400 dark:hover:bg-white/5" [disabled]="p().current() === 0" (click)="p().go(p().current() - 1)" [attr.aria-label]="'Vorherige Seite' | t"><sp-icon name="arrowLeft" size="16" /></button>
            <span class="min-w-16 text-center tabular-nums">{{ '{seite} / {seiten}' | t: { seite: p().current() + 1, seiten: p().pages() } }}</span>
            <button type="button" class="inline-flex size-8 items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent dark:border-gray-700 dark:text-gray-400 dark:hover:bg-white/5" [disabled]="p().current() >= p().pages() - 1" (click)="p().go(p().current() + 1)" [attr.aria-label]="'Nächste Seite' | t"><sp-icon name="chevronRight" size="16" /></button>
          </div>
        </div>
      </nav>
    }
  `,
})
export class SpPager {
  p = input.required<Pager>();
  protected n = num;
  protected from = computed(() => this.p().current() * this.p().size() + 1);
  protected to = computed(() => Math.min(this.p().total(), (this.p().current() + 1) * this.p().size()));
}

export const SP_UI = [SpIcon, SpStatus, SpSeverity, SpVex, SpReqStatus, SpFristenuhr, DatumPipe, SpPager] as const;

/**
 * Tooltip über der Seite (wird nicht von Tabellen mit overflow abgeschnitten).
 *   <span [spTip]="'Erklärung' | t" tabindex="0">…</span>
 * Erscheint bei Maus, Tastaturfokus und Antippen; Escape schließt.
 */
@Directive({
  selector: '[spTip]',
  host: {
    '(mouseenter)': 'show()',
    '(mouseleave)': 'hide()',
    '(focusin)': 'show()',
    '(focusout)': 'hide()',
    '(click)': 'toggle($event)',
    '(document:keydown.escape)': 'hide()',
    '[attr.aria-describedby]': 'tip ? id : null',
  },
})
export class SpTip implements OnDestroy {
  readonly spTip = input.required<string>();
  private el = inject(ElementRef<HTMLElement>);
  protected tip: HTMLDivElement | null = null;
  protected id = 'sp-tip-' + Math.random().toString(36).slice(2, 8);

  show() {
    if (this.tip || !this.spTip()) return;
    const tip = document.createElement('div');
    tip.id = this.id;
    tip.setAttribute('role', 'tooltip');
    tip.textContent = this.spTip();
    tip.className = 'fixed z-[200] max-w-xs rounded-lg bg-gray-900 px-3 py-2 text-theme-xs leading-relaxed text-white shadow-theme-lg dark:bg-gray-700';
    tip.style.visibility = 'hidden';
    document.body.append(tip);
    const r = this.el.nativeElement.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    const left = Math.min(Math.max(8, r.left + r.width / 2 - tr.width / 2), window.innerWidth - tr.width - 8);
    const above = r.top - tr.height - 8;
    tip.style.left = `${left}px`;
    tip.style.top = `${above >= 8 ? above : r.bottom + 8}px`;
    tip.style.visibility = 'visible';
    this.tip = tip;
  }

  hide() {
    this.tip?.remove();
    this.tip = null;
  }

  toggle(e: Event) {
    // auf Touch-Geräten öffnet Antippen den Tooltip
    if (this.tip && e.type === 'click' && matchMedia('(hover: none)').matches) this.hide();
    else this.show();
  }

  ngOnDestroy() {
    this.hide();
  }
}
