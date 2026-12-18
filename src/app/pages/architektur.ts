import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/data/store.service';
import {
  ArchBefund,
  ArchFix,
  ArchGesamt,
  ArchVorschlag,
  ArchBereich,
  ArchFluss,
  ArchHingenommen,
  ArchKomponente,
  ArchLauf,
  ArchZone,
  Severity,
} from '../core/data/models';
import { DatumPipe, SpIcon, SpModuleOff, SpSeverity, SpStatus } from '../shared/ui/ui';
import { TPipe, t } from '../core/i18n/i18n';

/* ---------- Diagramm: oben eine Spalte je Zone von außen nach innen, darunter ein Band mit Diensten Dritter ---------- */
const W = 196;
const H = 58;
const GAP_Y = 14;
const PAD = 14;
const HEAD = 30;
const GAP_X = 92;

const SPALTEN: ArchZone[] = ['nutzer', 'rand', 'anwendung', 'daten'];
const BAND_GAP = 56;
const BAND_X = 24;
const ZONE_NAME: Record<ArchZone, string> = {
  nutzer: 'Nutzer und Clients',
  rand: 'Rand',
  anwendung: 'Anwendung',
  daten: 'Daten',
  extern: 'Dienste Dritter',
};
const ART_NAME: Record<string, string> = {
  nutzer: 'Nutzer',
  frontend: 'Frontend',
  dienst: 'Dienst',
  job: 'Job',
  datenbank: 'Datenbank',
  speicher: 'Speicher',
  warteschlange: 'Warteschlange',
  cache: 'Cache',
  gateway: 'Gateway',
  extern: 'Drittdienst',
};
const BEREICH_NAME: Record<ArchBereich, string> = {
  sicherheit: 'Sicherheit',
  cra: 'CRA Anhang I',
  struktur: 'Struktur und Betrieb',
};
const RANG: Record<Severity, number> = { kritisch: 0, hoch: 1, mittel: 2, niedrig: 3 };

interface Knoten extends ArchKomponente {
  x: number;
  y: number;
  befunde: number;
  schwerste: Severity | null;
}
interface Zonenbox {
  zone: ArchZone;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Kante {
  d: string;
  lx: number;
  ly: number;
  label: string;
  art: 'sicher' | 'offen' | 'unklar';
  titel: string;
  aktiv: boolean;
}

function kuerzen(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/** Ordnet Komponenten in Spalten an und berechnet Kanten als Bézierkurven. */
function layout(
  komp: ArchKomponente[],
  fluesse: ArchFluss[],
  befunde: ArchBefund[],
  auswahl: string,
) {
  const zonen: Zonenbox[] = [];
  const knoten = new Map<string, Knoten>();
  const setze = (k: ArchKomponente, x: number, y: number) => {
    const eigene = befunde.filter((b) => b.komponente === k.id);
    const schwerste = eigene.length
      ? eigene.reduce((a, b) => (RANG[b.schwere] < RANG[a.schwere] ? b : a)).schwere
      : null;
    knoten.set(k.id, { ...k, x, y, befunde: eigene.length, schwerste });
  };
  const zoneHoehe = (n: number) => HEAD + PAD + n * (H + GAP_Y) - GAP_Y + PAD;

  // obere Reihe: eine Spalte je Zone von außen nach innen, oben bündig
  const spalten = SPALTEN.filter((z) => komp.some((k) => k.zone === z));
  let oben = 0;
  spalten.forEach((z, si) => {
    const x = si * (W + 2 * PAD + GAP_X);
    const ks = komp.filter((k) => k.zone === z);
    zonen.push({ zone: z, x, y: 0, w: W + 2 * PAD, h: zoneHoehe(ks.length) });
    ks.forEach((k, i) => setze(k, x + PAD, HEAD + PAD / 2 + i * (H + GAP_Y)));
    oben = Math.max(oben, zoneHoehe(ks.length));
  });
  let breite = Math.max(spalten.length * (W + 2 * PAD) + (spalten.length - 1) * GAP_X, W + 2 * PAD);

  // Dienste Dritter als Band darunter, in Reihen über die ganze Breite
  const extern = komp.filter((k) => k.zone === 'extern');
  let hoehe = oben;
  if (extern.length) {
    const y0 = spalten.length ? oben + BAND_GAP : 0;
    const proReihe = Math.max(
      1,
      Math.min(extern.length, Math.floor((breite - 2 * PAD + BAND_X) / (W + BAND_X))),
    );
    const reihen = Math.ceil(extern.length / proReihe);
    const h = HEAD + PAD + reihen * (H + GAP_Y) - GAP_Y + PAD;
    zonen.push({ zone: 'extern', x: 0, y: y0, w: breite, h });
    // Reihe mittig in der Breite
    extern.forEach((k, i) => {
      const r = Math.floor(i / proReihe);
      const inReihe = Math.min(proReihe, extern.length - r * proReihe);
      const start = (breite - (inReihe * W + (inReihe - 1) * BAND_X)) / 2;
      setze(k, start + (i % proReihe) * (W + BAND_X), y0 + HEAD + PAD / 2 + r * (H + GAP_Y));
    });
    hoehe = y0 + h;
  }

  const kanten: Kante[] = [];
  for (const f of fluesse) {
    const a = knoten.get(f.von);
    const b = knoten.get(f.nach);
    if (!a || !b) continue;
    let p0: [number, number], p3: [number, number], c1: [number, number], c2: [number, number];
    const senkrecht = (a.zone === 'extern') !== (b.zone === 'extern');
    if (senkrecht) {
      // zwischen oberer Reihe und Band: unten heraus, oben hinein (oder umgekehrt)
      const runter = b.y > a.y;
      p0 = [a.x + W / 2, runter ? a.y + H : a.y];
      p3 = [b.x + W / 2, runter ? b.y - 2 : b.y + H + 2];
      const dy = (p3[1] - p0[1]) / 2;
      c1 = [p0[0], p0[1] + dy];
      c2 = [p3[0], p3[1] - dy];
    } else if (b.x > a.x + W / 2) {
      p0 = [a.x + W, a.y + H / 2];
      p3 = [b.x - 2, b.y + H / 2];
      const dx = (p3[0] - p0[0]) / 2;
      c1 = [p0[0] + dx, p0[1]];
      c2 = [p3[0] - dx, p3[1]];
    } else if (b.x < a.x - W / 2) {
      p0 = [a.x, a.y + H / 2];
      p3 = [b.x + W + 2, b.y + H / 2];
      const dx = (p0[0] - p3[0]) / 2;
      c1 = [p0[0] - dx, p0[1]];
      c2 = [p3[0] + dx, p3[1]];
    } else {
      p0 = [a.x + W, a.y + H / 2];
      p3 = [b.x + W + 2, b.y + H / 2];
      c1 = [p0[0] + 56, p0[1]];
      c2 = [p3[0] + 56, p3[1]];
      breite = Math.max(breite, p0[0] + 60);
    }
    const lx = (p0[0] + 3 * c1[0] + 3 * c2[0] + p3[0]) / 8;
    const ly = (p0[1] + 3 * c1[1] + 3 * c2[1] + p3[1]) / 8;
    const art =
      f.verschluesselt === true ? 'sicher' : f.verschluesselt === false ? 'offen' : 'unklar';
    const aktiv = !auswahl || f.von === auswahl || f.nach === auswahl;
    const titel = `${a.name} → ${b.name}: ${f.protokoll}${f.daten ? ' · ' + f.daten : ''}${f.authentifizierung ? ' · ' + f.authentifizierung : ''}`;
    // Beschriftung nur bei waagrechten Kanten; im Bündel nach unten würden sie sich überdecken
    kanten.push({
      d: `M${p0} C${c1} ${c2} ${p3}`,
      lx,
      ly,
      label: senkrecht ? '' : kuerzen(f.protokoll, 18),
      art,
      titel,
      aktiv,
    });
  }
  return { zonen, knoten: [...knoten.values()], kanten, breite, hoehe };
}

/** Architekturdiagramm: Zonen, Komponenten (Zahl der Befunde, SBOM-Markierung) und Datenflüsse; Klick wählt eine Komponente. */
@Component({
  selector: 'sp-arch-diagramm',
  imports: [TPipe],
  template: `
    @if (plan(); as p) {
      <svg
        [attr.viewBox]="'-4 -4 ' + (p.breite + 8) + ' ' + (p.hoehe + 8)"
        [style.max-width.px]="p.breite + 8"
        class="mx-auto block h-auto w-full min-w-[640px] font-sans"
        role="img"
        [attr.aria-label]="
          'Architekturdiagramm mit {k} Komponenten und {f} Datenflüssen'
            | t: { k: p.knoten.length, f: p.kanten.length }
        "
      >
        <defs>
          <marker
            id="pfeil"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 10 5 0 10z" class="fill-gray-400" />
          </marker>
          <marker
            id="pfeil-rot"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 10 5 0 10z" class="fill-error-500" />
          </marker>
        </defs>
        @for (z of p.zonen; track z.zone) {
          <rect
            [attr.x]="z.x"
            [attr.y]="z.y"
            [attr.width]="z.w"
            [attr.height]="z.h"
            rx="14"
            class="fill-gray-50 stroke-gray-200 dark:fill-white/[0.02] dark:stroke-gray-800"
            stroke-dasharray="4 4"
          />
          <text
            [attr.x]="z.x + 14"
            [attr.y]="z.y + 20"
            class="fill-gray-500 text-[11px] font-semibold uppercase tracking-wide"
          >
            {{ zoneName(z.zone) | t }}
          </text>
        }
        @for (k of p.kanten; track $index) {
          <path
            [attr.d]="k.d"
            fill="none"
            stroke-width="1.5"
            [attr.marker-end]="k.art === 'offen' ? 'url(#pfeil-rot)' : 'url(#pfeil)'"
            [attr.stroke-dasharray]="k.art === 'offen' ? '5 3' : k.art === 'unklar' ? '2 3' : null"
            [class]="
              (k.art === 'offen' ? 'stroke-error-500' : 'stroke-gray-400 dark:stroke-gray-500') +
              (k.aktiv ? '' : ' opacity-15')
            "
          >
            <title>{{ k.titel }}</title>
          </path>
        }
        @for (k of p.kanten; track $index) {
          @if (k.label && k.aktiv) {
            <text
              [attr.x]="k.lx"
              [attr.y]="k.ly + 3.5"
              text-anchor="middle"
              paint-order="stroke"
              stroke-width="4"
              stroke-linejoin="round"
              class="fill-gray-600 stroke-white text-[10px] dark:fill-gray-300 dark:stroke-gray-900"
            >
              {{ k.label }}
            </text>
          }
        }
        @for (n of p.knoten; track n.id) {
          <g
            role="button"
            tabindex="0"
            class="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-brand-500"
            [class.opacity-40]="auswahl() && auswahl() !== n.id && !nachbar(n.id)"
            [attr.aria-pressed]="auswahl() === n.id"
            (click)="waehle(n.id)"
            (keydown.enter)="waehle(n.id)"
            (keydown.space)="$event.preventDefault(); waehle(n.id)"
          >
            <title>
              {{ n.name }}{{ n.technik ? ' · ' + n.technik : ''
              }}{{
                n.beschreibung
                  ? '
    ' + n.beschreibung
                  : ''
              }}
            </title>
            <rect
              [attr.x]="n.x"
              [attr.y]="n.y"
              [attr.width]="W"
              [attr.height]="H"
              [attr.rx]="
                n.art === 'datenbank' || n.art === 'speicher' || n.art === 'cache'
                  ? 18
                  : n.art === 'nutzer'
                    ? 29
                    : 10
              "
              [attr.stroke-width]="auswahl() === n.id ? 2 : 1"
              [class]="
                auswahl() === n.id
                  ? 'fill-brand-50 stroke-brand-500 dark:fill-brand-500/15'
                  : 'fill-white stroke-gray-300 dark:fill-gray-900 dark:stroke-gray-700'
              "
            />
            <text
              [attr.x]="n.x + 14"
              [attr.y]="n.y + 24"
              class="fill-gray-800 text-[13px] font-medium dark:fill-white/90"
            >
              {{ kurz(n.name, 23) }}
            </text>
            <text [attr.x]="n.x + 14" [attr.y]="n.y + 42" class="fill-gray-500 text-[11px]">
              {{
                kurz((artName(n.art) | t) + (n.technik ? ' · ' + n.technik : ''), n.sbom ? 22 : 30)
              }}
            </text>
            @if (n.sbom) {
              <text
                [attr.x]="n.x + W - 12"
                [attr.y]="n.y + 42"
                text-anchor="end"
                class="fill-brand-500 text-[10px] font-semibold"
              >
                SBOM
              </text>
            }
            @if (n.befunde) {
              <circle
                [attr.cx]="n.x + W - 2"
                [attr.cy]="n.y + 2"
                r="10"
                [class]="sevFill(n.schwerste!)"
              />
              <text
                [attr.x]="n.x + W - 2"
                [attr.y]="n.y + 6"
                text-anchor="middle"
                class="fill-white text-[11px] font-semibold"
              >
                {{ n.befunde }}
              </text>
            }
          </g>
        }
      </svg>
    }
  `,
})
export class SpArchDiagramm {
  readonly komponenten = input.required<ArchKomponente[]>();
  readonly fluesse = input.required<ArchFluss[]>();
  readonly befunde = input<ArchBefund[]>([]);
  readonly auswahl = model('');
  protected readonly W = W;
  protected readonly H = H;
  protected plan = computed(() =>
    layout(this.komponenten(), this.fluesse(), this.befunde(), this.auswahl()),
  );
  protected kurz = kuerzen;
  protected zoneName = (z: ArchZone) => ZONE_NAME[z];
  protected artName = (a: string) => ART_NAME[a] ?? a;
  protected sevFill = (s: Severity) =>
    ({
      kritisch: 'fill-error-600',
      hoch: 'fill-warning-500',
      mittel: 'fill-brand-500',
      niedrig: 'fill-gray-400',
    })[s];
  protected nachbar = (id: string) => {
    const a = this.auswahl();
    return this.fluesse().some(
      (f) => (f.von === a && f.nach === id) || (f.nach === a && f.von === id),
    );
  };
  protected waehle(id: string) {
    this.auswahl.set(this.auswahl() === id ? '' : id);
  }
}

@Component({
  selector: 'sp-architektur',
  imports: [
    FormsModule,
    RouterLink,
    SpArchDiagramm,
    SpStatus,
    DatumPipe,
    SpIcon,
    SpModuleOff,
    SpSeverity,
    TPipe,
  ],
  template: `
    @if (!store.has('ki')) {
      <sp-module-off label="KI-Assistenz" />
    } @else {
      <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-0">
          <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">
            {{ 'Architektur' | t }}
          </h1>
          <p class="mt-1 max-w-3xl text-theme-sm text-gray-500 dark:text-gray-400">
            {{
              'KI-Agenten beschreiben in eurer Pipeline Komponenten, Vertrauenszonen und Datenflüsse und prüfen sie auf Sicherheit, CRA Anhang I und Struktur. Jeder Befund ist mit Datei und Zeile belegt und nachgeprüft.'
                | t
            }}
          </p>
        </div>
        @if (lauf(); as l) {
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="btn btn-outline h-10"
              (click)="gesamtAktiv() ? berichtGesamt(gesamtAktiv()!) : bericht(l)"
            >
              <sp-icon name="download" size="16" />{{ 'Bericht (Markdown)' | t }}
            </button>
          </div>
        }
      </div>

      @if (fehler()) {
        <div class="card p-5 text-theme-sm text-error-700 dark:text-error-400" role="alert">
          {{ fehler() }}
        </div>
      } @else if (!daten()) {
        <p class="text-theme-sm text-gray-500">{{ 'Lädt …' | t }}</p>
      } @else if (lauf(); as l) {
        <nav class="mb-4 space-y-3" [attr.aria-label]="'Projekte und Repositorys' | t">
          <div class="flex flex-wrap gap-2">
            @for (p of projekte(); track p.name) {
              <button
                type="button"
                class="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-theme-sm font-medium"
                [class]="
                  p.name === l.projekt
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-white/5'
                "
                [attr.aria-pressed]="p.name === l.projekt"
                (click)="waehleProjekt(p.name)"
              >
                {{ p.name }}
                <span class="text-theme-xs font-normal opacity-70"
                  >{{ (p.repos === 1 ? '1 Repository' : '{n} Repositorys') | t: { n: p.repos } }} ·
                  {{ (p.offen === 1 ? '1 Befund' : '{n} Befunde') | t: { n: p.offen } }}</span
                >
              </button>
            }
          </div>
          @if (reposImProjekt().length > 1 || gesamtVon(l.projekt)) {
            <div class="flex flex-wrap gap-1" role="group" [attr.aria-label]="'Repository' | t">
              @if (gesamtVon(l.projekt)) {
                <button
                  type="button"
                  class="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-theme-xs font-medium"
                  [class]="
                    gesamtAktiv()
                      ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                      : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5'
                  "
                  [attr.aria-pressed]="!!gesamtAktiv()"
                  (click)="waehleGesamt()"
                >
                  <sp-icon name="network" size="14" />{{ 'Gesamtarchitektur' | t }}
                </button>
                <span class="mx-1 self-center text-gray-300 dark:text-gray-700" aria-hidden="true"
                  >|</span
                >
              }
              @for (r of reposImProjekt(); track r.repo) {
                <button
                  type="button"
                  class="h-8 rounded-lg px-3 text-theme-xs font-medium"
                  [class]="
                    !gesamtAktiv() && r.repo === l.repo
                      ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                      : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5'
                  "
                  [attr.aria-pressed]="!gesamtAktiv() && r.repo === l.repo"
                  (click)="waehleRepo(r.repo)"
                >
                  {{ kurzRepo(r.repo) }}
                </button>
              }
            </div>
          }
        </nav>
        @if (gesamtAktiv(); as g) {
          <p class="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-theme-xs text-gray-500">
            <span class="font-medium text-gray-700 dark:text-gray-300">{{
              'Projekt {p}' | t: { p: g.projekt }
            }}</span>
            <span>{{
              (g.repos.length === 1 ? '1 Repository' : '{n} Repositorys') | t: { n: g.repos.length }
            }}</span>
            <span>{{ 'Stand' | t }} {{ date(g.erstellt) | datum: 'voll' }}</span>
            <span>{{ 'zusammengefasst aus den Modellen, ohne Quellcode' | t }}</span>
          </p>
          <section class="card mb-6 overflow-hidden">
            <div
              class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800"
            >
              <h2 class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                {{ 'Gesamtarchitektur' | t }}
              </h2>
              @if (auswahl()) {
                <button type="button" class="btn btn-outline btn-sm h-7" (click)="auswahl.set('')">
                  <sp-icon name="x" size="14" />{{ 'Auswahl aufheben' | t }}
                </button>
              }
            </div>
            <div class="overflow-x-auto p-5">
              <sp-arch-diagramm
                [komponenten]="g.modell.komponenten"
                [fluesse]="g.modell.fluesse"
                [(auswahl)]="auswahl"
              />
            </div>
            @if (gesamtKomponente(g); as k) {
              <div class="border-t border-gray-100 px-5 py-4 text-theme-sm dark:border-gray-800">
                <p class="font-medium text-gray-800 dark:text-white/90">
                  {{ k.name }}
                  <span class="font-normal text-gray-500"
                    >· {{ artName(k.art) | t }}{{ k.technik ? ' · ' + k.technik : '' }}</span
                  >
                </p>
                @if (k.beschreibung) {
                  <p class="mt-1 text-gray-600 dark:text-gray-400">{{ k.beschreibung }}</p>
                }
                <div class="mt-3 flex flex-wrap gap-2">
                  @if (k.repo) {
                    <button
                      type="button"
                      class="btn btn-outline btn-sm"
                      (click)="waehleRepo(k.repo)"
                    >
                      <sp-icon name="link" size="14" />{{
                        'Repository {r} ansehen' | t: { r: kurzRepo(k.repo) }
                      }}
                    </button>
                  }
                  @if (sbomIn(k.repo, k.sbom); as s) {
                    <a [routerLink]="['/sboms', s.id]" class="btn btn-outline btn-sm">
                      <sp-icon name="tree" size="14" />{{ 'SBOM' | t }} {{ s.asset }}
                      {{ s.version }} ·
                      {{
                        (s.offen === 1 ? '1 offene Schwachstelle' : '{n} offene Schwachstellen')
                          | t: { n: s.offen }
                      }}
                    </a>
                  }
                </div>
              </div>
            }
          </section>

          <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section class="card min-w-0 overflow-hidden">
              <h2
                class="border-b border-gray-100 px-5 py-4 text-theme-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90"
              >
                {{ 'Verbesserungsvorschläge' | t }}
                <span class="font-normal text-gray-500">· {{ vorschlaege(g).length }}</span>
              </h2>
              @if (vorschlaege(g).length) {
                <ul class="divide-y divide-gray-100 dark:divide-gray-800">
                  @for (v of vorschlaege(g); track v.schluessel) {
                    <li class="px-5 py-4">
                      <button
                        type="button"
                        class="flex w-full items-start gap-3 text-start"
                        (click)="
                          offen.set(offen() === 'v:' + v.schluessel ? '' : 'v:' + v.schluessel)
                        "
                        [attr.aria-expanded]="offen() === 'v:' + v.schluessel"
                      >
                        <sp-status
                          class="mt-0.5"
                          [label]="'Priorität ' + v.prioritaet | t"
                          [tone]="
                            v.prioritaet === 'hoch'
                              ? 'red'
                              : v.prioritaet === 'mittel'
                                ? 'amber'
                                : 'gray'
                          "
                        />
                        <span class="min-w-0 flex-1">
                          <span
                            class="block text-theme-sm font-medium text-gray-800 dark:text-white/90"
                            >{{ v.titel }}</span
                          >
                          <span class="mt-0.5 block text-theme-xs text-gray-500">
                            {{ 'Aufwand ' + v.aufwand | t }}
                            @if (v.repos.length) {
                              · {{ kurzRepos(v.repos) }}
                            }
                            @if (v.befunde.length) {
                              ·
                              {{
                                (v.befunde.length === 1
                                  ? 'fasst 1 Befund zusammen'
                                  : 'fasst {n} Befunde zusammen'
                                ) | t: { n: v.befunde.length }
                              }}
                            }
                          </span>
                        </span>
                        <sp-icon
                          [name]="offen() === 'v:' + v.schluessel ? 'chevronDown' : 'chevronRight'"
                          size="16"
                          class="mt-0.5 text-gray-400"
                        />
                      </button>
                      @if (offen() === 'v:' + v.schluessel) {
                        <div
                          class="mt-3 space-y-3 ps-1 text-theme-sm text-gray-700 dark:text-gray-300"
                        >
                          <p>{{ v.beschreibung }}</p>
                          @if (v.nutzen) {
                            <p>
                              <span class="font-medium">{{ 'Nutzen' | t }}:</span> {{ v.nutzen }}
                            </p>
                          }
                          @if (v.komponenten.length) {
                            <div class="flex flex-wrap gap-1.5">
                              @for (id of v.komponenten; track id) {
                                <button
                                  type="button"
                                  class="rounded bg-gray-100 px-1.5 py-0.5 text-theme-xs text-gray-700 hover:bg-brand-50 dark:bg-white/5 dark:text-gray-300"
                                  (click)="auswahl.set(id)"
                                >
                                  {{ gesamtName(g, id) }}
                                </button>
                              }
                            </div>
                          }
                          @if (v.befunde.length) {
                            <div>
                              <p class="text-theme-xs font-medium text-gray-500">
                                {{ 'Zugehörige Befunde' | t }}
                              </p>
                              <ul class="mt-1 space-y-1 text-theme-xs">
                                @for (ref of v.befunde; track ref) {
                                  <li>
                                    <button
                                      type="button"
                                      class="text-start text-brand-600 underline-offset-2 hover:underline dark:text-brand-400"
                                      (click)="zeigeBefund(ref)"
                                    >
                                      {{ befundTitel(ref) }}
                                    </button>
                                    <span class="text-gray-500">
                                      · {{ kurzRepo(ref.split('#')[0]) }}</span
                                    >
                                  </li>
                                }
                              </ul>
                            </div>
                          }
                        </div>
                      }
                    </li>
                  }
                </ul>
              } @else {
                <p class="px-5 py-8 text-center text-theme-sm text-gray-500">
                  {{ 'Keine Vorschläge.' | t }}
                </p>
              }
            </section>
            <aside class="space-y-6">
              <section class="card p-5 text-theme-sm">
                <h2 class="font-semibold text-gray-800 dark:text-white/90">
                  {{ 'Beschreibung' | t }}
                </h2>
                <p class="mt-2 text-gray-600 dark:text-gray-400">{{ g.modell.zusammenfassung }}</p>
                @if (g.modell.betrieb) {
                  <h3 class="mt-4 text-theme-xs font-medium uppercase tracking-wide text-gray-500">
                    {{ 'Betrieb' | t }}
                  </h3>
                  <p class="mt-1 text-gray-600 dark:text-gray-400">{{ g.modell.betrieb }}</p>
                }
                @if (g.modell.updates) {
                  <h3 class="mt-4 text-theme-xs font-medium uppercase tracking-wide text-gray-500">
                    {{ 'Sicherheitsupdates' | t }}
                  </h3>
                  <p class="mt-1 text-gray-600 dark:text-gray-400">{{ g.modell.updates }}</p>
                }
              </section>
              <section class="card overflow-hidden">
                <h2
                  class="border-b border-gray-100 px-5 py-4 text-theme-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90"
                >
                  {{ 'Repositorys' | t }}
                </h2>
                <ul class="divide-y divide-gray-100 text-theme-xs dark:divide-gray-800">
                  @for (r of g.repos; track r.repo) {
                    <li class="px-5 py-3">
                      <button
                        type="button"
                        class="font-medium text-gray-800 hover:text-brand-600 dark:text-white/90"
                        (click)="waehleRepo(r.repo)"
                      >
                        {{ r.repo }}
                      </button>
                      <p class="mt-0.5 text-gray-500">
                        @if (r.commit) {
                          <code class="font-mono">{{ r.commit.slice(0, 12) }}</code> ·
                        }
                        {{ date(r.erstellt) | datum }}
                      </p>
                    </li>
                  }
                </ul>
              </section>
            </aside>
          </div>
        } @else {
          <p class="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-theme-xs text-gray-500">
            <span
              ><span class="font-medium text-gray-700 dark:text-gray-300">{{ l.repo }}</span></span
            >
            @if (l.commit) {
              <span
                >{{ 'Commit' | t }} <code class="font-mono">{{ l.commit.slice(0, 12) }}</code></span
              >
            }
            <span>{{ date(l.erstellt) | datum: 'voll' }}</span>
            <span>{{
              (l.umfang === 'diff' ? 'Lauf im Pull Request (nur Änderungen)' : 'ganzes Repository')
                | t
            }}</span>
            <span>{{ (l.laeufe === 1 ? '1 Lauf' : '{n} Läufe') | t: { n: l.laeufe } }}</span>
          </p>

          <!-- Diagramm -->
          <section class="card mb-6 overflow-hidden">
            <div
              class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800"
            >
              <h2 class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                {{ 'Komponenten und Datenflüsse' | t }}
              </h2>
              <div class="flex flex-wrap items-center gap-4 text-theme-xs text-gray-500">
                <span class="inline-flex items-center gap-1.5"
                  ><svg width="26" height="6" aria-hidden="true">
                    <line
                      x1="0"
                      y1="3"
                      x2="26"
                      y2="3"
                      class="stroke-gray-400"
                      stroke-width="1.5"
                    /></svg
                  >{{ 'verschlüsselt' | t }}</span
                >
                <span class="inline-flex items-center gap-1.5"
                  ><svg width="26" height="6" aria-hidden="true">
                    <line
                      x1="0"
                      y1="3"
                      x2="26"
                      y2="3"
                      class="stroke-error-500"
                      stroke-width="1.5"
                      stroke-dasharray="5 3"
                    /></svg
                  >{{ 'unverschlüsselt' | t }}</span
                >
                <span class="inline-flex items-center gap-1.5"
                  ><svg width="26" height="6" aria-hidden="true">
                    <line
                      x1="0"
                      y1="3"
                      x2="26"
                      y2="3"
                      class="stroke-gray-400"
                      stroke-width="1.5"
                      stroke-dasharray="2 3"
                    /></svg
                  >{{ 'nicht erkennbar' | t }}</span
                >
                @if (auswahl()) {
                  <button
                    type="button"
                    class="btn btn-outline btn-sm h-7"
                    (click)="auswahl.set('')"
                  >
                    <sp-icon name="x" size="14" />{{ 'Auswahl aufheben' | t }}
                  </button>
                }
              </div>
            </div>
            <div class="overflow-x-auto p-5">
              <sp-arch-diagramm
                [komponenten]="l.modell.komponenten"
                [fluesse]="l.modell.fluesse"
                [befunde]="l.befunde"
                [(auswahl)]="auswahl"
              />
            </div>
            @if (gewaehlt(); as k) {
              <div class="border-t border-gray-100 px-5 py-4 text-theme-sm dark:border-gray-800">
                <p class="font-medium text-gray-800 dark:text-white/90">
                  {{ k.name }}
                  <span class="font-normal text-gray-500"
                    >· {{ artName(k.art) | t }}{{ k.technik ? ' · ' + k.technik : '' }}</span
                  >
                </p>
                @if (k.beschreibung) {
                  <p class="mt-1 text-gray-600 dark:text-gray-400">{{ k.beschreibung }}</p>
                }
                @if (sbomVon(k); as s) {
                  <a
                    [routerLink]="['/sboms', s.id]"
                    class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-gray-200 px-3 py-2 hover:border-brand-500 hover:bg-brand-50/50 dark:border-gray-800 dark:hover:bg-brand-500/10"
                  >
                    <sp-icon name="tree" size="16" class="text-brand-500" />
                    <span class="font-medium text-gray-800 dark:text-white/90"
                      >{{ 'SBOM' | t }} {{ s.asset }} {{ s.version }}</span
                    >
                    <span class="text-theme-xs text-gray-500"
                      >{{ '{n} Pakete' | t: { n: s.pakete } }} ·
                      {{
                        (s.offen === 1 ? '1 offene Schwachstelle' : '{n} offene Schwachstellen')
                          | t: { n: s.offen }
                      }}</span
                    >
                    <sp-icon name="chevronRight" size="14" class="ms-auto text-gray-400" />
                  </a>
                }
                @if (k.belege.length) {
                  <p class="mt-2 flex flex-wrap gap-1.5">
                    @for (d of k.belege; track d) {
                      <code
                        class="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-theme-xs text-gray-700 dark:bg-white/5 dark:text-gray-300"
                        >{{ d }}</code
                      >
                    }
                  </p>
                }
              </div>
            }
          </section>

          <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <!-- Befunde -->
            <section class="card min-w-0 overflow-hidden">
              <div
                class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800"
              >
                <h2 class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                  {{ 'Befunde' | t }}
                  @if (auswahl()) {
                    <span class="font-normal text-gray-500">· {{ gewaehlt()?.name }}</span>
                  }
                </h2>
                <div class="flex flex-wrap gap-1" role="group" [attr.aria-label]="'Bereich' | t">
                  @for (b of bereiche; track b.id) {
                    <button
                      type="button"
                      class="h-8 rounded-lg px-3 text-theme-xs font-medium"
                      [attr.aria-pressed]="bereich() === b.id"
                      [class]="
                        bereich() === b.id
                          ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                          : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5'
                      "
                      (click)="bereich.set(b.id)"
                    >
                      {{ b.label | t }}
                      <span class="tabular-nums opacity-70">{{ anzahl(b.id) }}</span>
                    </button>
                  }
                </div>
              </div>
              @if (liste().length) {
                <ul class="divide-y divide-gray-100 dark:divide-gray-800">
                  @for (b of liste(); track b.bereich + b.schluessel) {
                    <li class="px-5 py-4">
                      <button
                        type="button"
                        class="flex w-full items-start gap-3 text-start"
                        (click)="offen.set(offen() === key(b) ? '' : key(b))"
                        [attr.aria-expanded]="offen() === key(b)"
                      >
                        <sp-sev [value]="b.schwere" class="mt-0.5" />
                        <span class="min-w-0 flex-1">
                          <span
                            class="block font-medium text-theme-sm text-gray-800 dark:text-white/90"
                            >{{ b.titel }}</span
                          >
                          <span class="mt-0.5 block text-theme-xs text-gray-500">
                            {{ bereichName(b.bereich) | t }} · {{ b.anforderung }}
                            @if (b.komponente) {
                              · {{ name(b.komponente) }}
                            }
                            @if (b.neu) {
                              ·
                              <span class="font-medium text-brand-600 dark:text-brand-400">{{
                                'neu seit dem letzten Lauf' | t
                              }}</span>
                            }
                            @if (fixVon(b); as f) {
                              ·
                              <span class="font-medium text-gray-700 dark:text-gray-300">{{
                                fixLabel(f) | t
                              }}</span>
                            }
                            @if (hingenommen(b); as h) {
                              ·
                              <span class="font-medium text-success-700 dark:text-success-400">{{
                                'hingenommen' | t
                              }}</span>
                            }
                          </span>
                        </span>
                        <sp-icon
                          [name]="offen() === key(b) ? 'chevronDown' : 'chevronRight'"
                          size="16"
                          class="mt-0.5 text-gray-400"
                        />
                      </button>
                      @if (offen() === key(b)) {
                        <div
                          class="mt-3 space-y-3 ps-1 text-theme-sm text-gray-700 dark:text-gray-300"
                        >
                          <p>{{ b.beschreibung }}</p>
                          <p>
                            <span class="font-medium">{{ 'Empfehlung' | t }}:</span>
                            {{ b.empfehlung }}
                          </p>
                          <div>
                            <p class="text-theme-xs font-medium text-gray-500">
                              {{ 'Belege' | t }}
                            </p>
                            @if (b.belege.length) {
                              <p class="mt-1 flex flex-wrap gap-1.5">
                                @for (o of b.belege; track $index) {
                                  <code
                                    class="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-theme-xs dark:bg-white/5"
                                    >{{ o.datei }}{{ o.zeile ? ':' + o.zeile : '' }}</code
                                  >
                                }
                              </p>
                            } @else {
                              <p class="mt-1 text-theme-xs text-gray-500">
                                {{ 'keine Stelle: fehlende Maßnahme' | t }}
                              </p>
                            }
                          </div>
                          <p class="text-theme-xs text-gray-500">
                            {{ 'Konfidenz {n} %' | t: { n: round(b.konfidenz * 100) } }} ·
                            {{ 'Schlüssel' | t }} <code class="font-mono">{{ key(b) }}</code>
                          </p>
                          @if (!hingenommen(b)) {
                            <div
                              class="rounded-lg border border-gray-200 p-3 text-theme-xs dark:border-gray-800"
                            >
                              <p class="font-medium text-gray-700 dark:text-gray-300">
                                {{ 'KI-Fix' | t }}
                              </p>
                              @if (fixVon(b); as f) {
                                <p class="mt-1 text-gray-600 dark:text-gray-400">
                                  @switch (f.status) {
                                    @case ('offen') {
                                      {{
                                        'Angefordert. Die Pipeline (secupipe-archfix) holt den Auftrag beim nächsten Lauf ab.'
                                          | t
                                      }}
                                    }
                                    @case ('laeuft') {
                                      {{ 'Der KI-Agent arbeitet daran.' | t }}
                                    }
                                    @case ('pr_offen') {
                                      {{ 'Pull Request offen:' | t }}
                                      <a
                                        [href]="f.prUrl"
                                        target="_blank"
                                        rel="noopener"
                                        class="font-medium text-brand-600 underline dark:text-brand-400"
                                        >{{ f.prUrl }}</a
                                      >
                                    }
                                    @case ('fehlgeschlagen') {
                                      {{ 'Fehlgeschlagen.' | t }}
                                    }
                                    @case ('nicht_moeglich') {
                                      {{ 'Nicht im Repository zu beheben.' | t }}
                                    }
                                  }
                                </p>
                                @if (f.log && f.status !== 'offen' && f.status !== 'laeuft') {
                                  <p class="mt-1 whitespace-pre-line text-gray-500">
                                    {{ f.log.slice(0, 1200) }}
                                  </p>
                                }
                              } @else {
                                <p class="mt-1 text-gray-500">
                                  {{
                                    'Ein KI-Agent setzt die Empfehlung in eurer Pipeline um, prüft Build und Tests und öffnet einen Pull Request. Gemergt wird nie automatisch.'
                                      | t
                                  }}
                                </p>
                              }
                              @if (
                                store.canWrite() &&
                                (!fixVon(b) ||
                                  fixVon(b)!.status === 'fehlgeschlagen' ||
                                  fixVon(b)!.status === 'nicht_moeglich')
                              ) {
                                <button
                                  type="button"
                                  class="btn btn-outline btn-sm mt-2"
                                  [disabled]="busy()"
                                  (click)="fixAnfordern(b)"
                                >
                                  <sp-icon name="sparkles" size="14" />{{
                                    (fixVon(b) ? 'Erneut versuchen' : 'KI-Fix anfordern') | t
                                  }}
                                </button>
                              }
                            </div>
                          }
                          @if (hingenommen(b); as h) {
                            <div
                              class="rounded-lg bg-success-50 p-3 text-theme-xs text-success-800 dark:bg-success-500/10 dark:text-success-300"
                            >
                              {{
                                'Hingenommen von {von} am {datum}'
                                  | t: { von: h.von, datum: (date(h.erstellt) | datum) }
                              }}: {{ h.begruendung }}
                              @if (store.canWrite()) {
                                <button
                                  type="button"
                                  class="ms-2 font-medium underline"
                                  [disabled]="busy()"
                                  (click)="wiederOeffnen(b)"
                                >
                                  {{ 'Wieder öffnen' | t }}
                                </button>
                              }
                            </div>
                          } @else if (store.canWrite()) {
                            @if (begruenden() === key(b)) {
                              <form class="space-y-2" (ngSubmit)="hinnehmen(b)">
                                <label
                                  class="block text-theme-xs font-medium text-gray-600 dark:text-gray-400"
                                  [attr.for]="'grund-' + key(b)"
                                  >{{ 'Warum nehmt ihr das hin?' | t }}</label
                                >
                                <textarea
                                  [id]="'grund-' + key(b)"
                                  name="grund"
                                  rows="2"
                                  class="input h-auto py-2"
                                  [(ngModel)]="grund"
                                  maxlength="1000"
                                  [placeholder]="
                                    'z. B. Ratenbegrenzung übernimmt Cloudflare vor dem Server.' | t
                                  "
                                ></textarea>
                                <div class="flex gap-2">
                                  <button
                                    type="submit"
                                    class="btn btn-primary btn-sm"
                                    [disabled]="busy() || grund.trim().length < 10"
                                  >
                                    {{ 'Hinnehmen' | t }}
                                  </button>
                                  <button
                                    type="button"
                                    class="btn btn-outline btn-sm"
                                    (click)="begruenden.set('')"
                                  >
                                    {{ 'Abbrechen' | t }}
                                  </button>
                                </div>
                              </form>
                            } @else {
                              <button
                                type="button"
                                class="btn btn-outline btn-sm"
                                (click)="grund = ''; begruenden.set(key(b))"
                              >
                                {{ 'Als hingenommen markieren' | t }}
                              </button>
                            }
                          }
                          @if (aktionsFehler()) {
                            <p
                              class="text-theme-xs text-error-700 dark:text-error-400"
                              role="alert"
                            >
                              {{ aktionsFehler() }}
                            </p>
                          }
                        </div>
                      }
                    </li>
                  }
                </ul>
              } @else {
                <p class="px-5 py-8 text-center text-theme-sm text-gray-500">
                  {{ 'Keine Befunde in dieser Auswahl.' | t }}
                </p>
              }
              @if (l.entfallen.length) {
                <details class="border-t border-gray-100 px-5 py-4 dark:border-gray-800">
                  <summary
                    class="cursor-pointer text-theme-xs font-medium text-gray-600 dark:text-gray-400"
                  >
                    {{ 'Seit dem letzten Lauf entfallen ({n})' | t: { n: l.entfallen.length } }}
                  </summary>
                  <ul class="mt-2 space-y-1 text-theme-xs text-gray-500">
                    @for (b of l.entfallen; track b.bereich + b.schluessel) {
                      <li>
                        <span class="line-through">{{ b.titel }}</span> ·
                        {{ bereichName(b.bereich) | t }}
                      </li>
                    }
                  </ul>
                </details>
              }
            </section>

            <!-- Beschreibung -->
            <aside class="space-y-6">
              <section class="card p-5 text-theme-sm">
                <h2 class="font-semibold text-gray-800 dark:text-white/90">
                  {{ 'Beschreibung' | t }}
                </h2>
                <p class="mt-2 text-gray-600 dark:text-gray-400">{{ l.modell.zusammenfassung }}</p>
                @if (l.modell.betrieb) {
                  <h3 class="mt-4 text-theme-xs font-medium uppercase tracking-wide text-gray-500">
                    {{ 'Betrieb' | t }}
                  </h3>
                  <p class="mt-1 text-gray-600 dark:text-gray-400">{{ l.modell.betrieb }}</p>
                }
                @if (l.modell.updates) {
                  <h3 class="mt-4 text-theme-xs font-medium uppercase tracking-wide text-gray-500">
                    {{ 'Sicherheitsupdates' | t }}
                  </h3>
                  <p class="mt-1 text-gray-600 dark:text-gray-400">{{ l.modell.updates }}</p>
                }
                <p class="mt-4 text-theme-xs text-gray-500">
                  {{
                    'Teil der technischen Dokumentation nach CRA Anhang VII. Der Bericht enthält Diagramm, Komponenten, Datenflüsse und Befunde.'
                      | t
                  }}
                </p>
              </section>
              <section class="card overflow-hidden">
                <h2
                  class="border-b border-gray-100 px-5 py-4 text-theme-sm font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90"
                >
                  {{ 'Datenflüsse über Zonengrenzen' | t }}
                </h2>
                <ul class="divide-y divide-gray-100 text-theme-xs dark:divide-gray-800">
                  @for (f of grenzen(); track $index) {
                    <li class="px-5 py-3">
                      <p class="font-medium text-gray-800 dark:text-white/90">
                        {{ name(f.von) }} → {{ name(f.nach) }}
                      </p>
                      <p class="mt-0.5 text-gray-500">
                        {{ f.protokoll || '–' }} ·
                        {{
                          (f.verschluesselt === true
                            ? 'verschlüsselt'
                            : f.verschluesselt === false
                              ? 'unverschlüsselt'
                              : 'Verschlüsselung nicht erkennbar'
                          ) | t
                        }}
                        @if (f.authentifizierung) {
                          · {{ f.authentifizierung }}
                        }
                      </p>
                    </li>
                  } @empty {
                    <li class="px-5 py-3 text-gray-500">{{ 'Keine.' | t }}</li>
                  }
                </ul>
              </section>
            </aside>
          </div>
        }
      } @else {
        <!-- noch kein Lauf -->
        <section class="card p-6">
          <h2 class="font-semibold text-gray-800 dark:text-white/90">
            {{ 'Noch kein Architektur-Review' | t }}
          </h2>
          <p class="mt-2 max-w-3xl text-theme-sm text-gray-600 dark:text-gray-400">
            {{
              'Das Review läuft als Job in eurer Pipeline, im selben Container wie Autofix und Code-Scan. Fünf Schritte: Fakten ohne KI, Architekturmodell, drei Prüfer parallel (Sicherheit, CRA, Struktur), Nachprüfung jedes Befunds, Meldung an Secupipe. Secupipe bekommt keinen Quellcode, nur Modell und Befunde.'
                | t
            }}
          </p>
          <p class="mt-4 text-theme-xs font-medium text-gray-500">
            GitHub Actions · .github/workflows/secupipe-architektur.yml
          </p>
          <pre
            class="mt-2 overflow-x-auto rounded-lg bg-gray-900 p-4 font-mono text-theme-xs leading-relaxed text-gray-100"
            >{{ vorlage }}</pre>
          <p class="mt-3 text-theme-xs text-gray-500">
            {{
              'Secrets: SECUPIPE_TOKEN (unter Pipelines) und ANTHROPIC_API_KEY. Der Schlüssel bleibt auf eurem Runner.'
                | t
            }}
          </p>
        </section>
      }
    }
  `,
})
export class ArchitekturPage {
  protected store = inject(Store);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected readonly W = W;
  protected readonly H = H;

  protected daten = signal<{ repos: ArchLauf[]; gesamt?: ArchGesamt[]; hingenommen: ArchHingenommen[] } | null>(null);
  protected fixes = signal<ArchFix[]>([]);
  protected projekt = signal(this.route.snapshot.queryParamMap.get('projekt') ?? '');
  /** Gesamtansicht des Projekts statt eines Repositorys (Standard, wenn kein Repository gewählt ist) */
  protected gesamtGewaehlt = signal(!this.route.snapshot.queryParamMap.get('repo'));
  protected fehler = signal('');
  protected aktionsFehler = signal('');
  protected repo = signal(this.route.snapshot.queryParamMap.get('repo') ?? '');
  protected auswahl = signal('');
  protected bereich = signal<ArchBereich | ''>('');
  protected offen = signal('');
  protected begruenden = signal('');
  protected busy = signal(false);
  protected grund = '';

  protected bereiche: { id: ArchBereich | ''; label: string }[] = [
    { id: '', label: 'Alle' },
    { id: 'sicherheit', label: 'Sicherheit' },
    { id: 'cra', label: 'CRA' },
    { id: 'struktur', label: 'Struktur' },
  ];

  /** Projekte mit Anzahl Repositorys und offenen (nicht hingenommenen) Befunden */
  protected projekte = computed(() => {
    const d = this.daten();
    if (!d) return [];
    const m = new Map<string, { name: string; repos: number; offen: number }>();
    for (const r of d.repos) {
      const p = m.get(r.projekt) ?? { name: r.projekt, repos: 0, offen: 0 };
      p.repos++;
      p.offen += r.befunde.filter(
        (b) => !d.hingenommen.some((h) => h.repo === r.repo && h.schluessel === this.key(b)),
      ).length;
      m.set(r.projekt, p);
    }
    return [...m.values()];
  });
  private aktivesProjekt = computed(() => {
    const ps = this.projekte();
    const r = this.daten()?.repos.find((x) => x.repo === this.repo());
    return ps.find((p) => p.name === this.projekt())?.name ?? r?.projekt ?? ps[0]?.name ?? '';
  });
  protected gesamtVon = (projekt: string) =>
    this.daten()?.gesamt?.find((g) => g.projekt === projekt) ?? null;
  protected gesamtAktiv = computed(() =>
    this.gesamtGewaehlt() ? this.gesamtVon(this.aktivesProjekt()) : null,
  );
  protected reposImProjekt = computed(() =>
    (this.daten()?.repos ?? []).filter((r) => r.projekt === this.aktivesProjekt()),
  );
  protected lauf = computed(() => {
    const rs = this.reposImProjekt();
    if (!rs.length) return null;
    return rs.find((r) => r.repo === this.repo()) ?? rs[0];
  });
  protected plan = computed(() => {
    const l = this.lauf();
    return l ? layout(l.modell.komponenten, l.modell.fluesse, l.befunde, this.auswahl()) : null;
  });
  protected gewaehlt = computed(
    () => this.lauf()?.modell.komponenten.find((k) => k.id === this.auswahl()) ?? null,
  );
  private sichtbar = computed(() => {
    const l = this.lauf();
    if (!l) return [];
    return l.befunde
      .filter((b) => !this.auswahl() || b.komponente === this.auswahl())
      .sort(
        (a, b) =>
          Number(!!this.hingenommen(a)) - Number(!!this.hingenommen(b)) ||
          RANG[a.schwere] - RANG[b.schwere] ||
          b.konfidenz - a.konfidenz,
      );
  });
  protected liste = computed(() =>
    this.sichtbar().filter((b) => !this.bereich() || b.bereich === this.bereich()),
  );
  protected grenzen = computed(() => {
    const l = this.lauf();
    if (!l) return [];
    const zone = new Map(l.modell.komponenten.map((k) => [k.id, k.zone]));
    return l.modell.fluesse.filter(
      (f) =>
        zone.get(f.von) !== zone.get(f.nach) &&
        (!this.auswahl() || f.von === this.auswahl() || f.nach === this.auswahl()),
    );
  });

  protected vorlage = `name: Secupipe Architektur-Review
on:
  workflow_dispatch:   # von Hand: Actions → Run workflow
permissions:
  contents: read
jobs:
  architektur:
    runs-on: ubuntu-latest
    container: ghcr.io/costa-chown/secupipe-autofix:1
    steps:
      - uses: actions/checkout@v5
        with:
          fetch-depth: 0
      - run: secupipe-archreview
        env:
          SECUPIPE_TOKEN: \${{ secrets.SECUPIPE_TOKEN }}
          ANTHROPIC_API_KEY: \${{ secrets.ANTHROPIC_API_KEY }}
          REPO: \${{ github.repository }}`;

  protected date = (s: string) => new Date(s);
  protected round = Math.round;
  protected kurz = kuerzen;
  protected key = (b: ArchBefund) => `${b.bereich}/${b.schluessel}`;
  protected zoneName = (z: ArchZone) => ZONE_NAME[z];
  protected artName = (a: string) => ART_NAME[a] ?? a;
  protected bereichName = (b: ArchBereich) => BEREICH_NAME[b];
  protected name = (id: string) =>
    this.lauf()?.modell.komponenten.find((k) => k.id === id)?.name ?? id;
  protected sevFill = (s: Severity) =>
    ({
      kritisch: 'fill-error-600',
      hoch: 'fill-warning-500',
      mittel: 'fill-brand-500',
      niedrig: 'fill-gray-400',
    })[s];
  protected anzahl = (b: ArchBereich | '') =>
    this.sichtbar().filter((x) => !b || x.bereich === b).length;
  protected hingenommen = (b: ArchBefund) => {
    const l = this.lauf();
    return l
      ? (this.daten()?.hingenommen.find((h) => h.repo === l.repo && h.schluessel === this.key(b)) ??
          null)
      : null;
  };
  protected nachbar = (id: string) => {
    const a = this.auswahl();
    return !!this.lauf()?.modell.fluesse.some(
      (f) => (f.von === a && f.nach === id) || (f.nach === a && f.von === id),
    );
  };

  protected kurzRepo = (repo: string) => repo.slice(repo.lastIndexOf('/') + 1);
  protected kurzRepos = (rs: string[]) => rs.map(this.kurzRepo).join(', ');
  protected vorschlaege = (g: ArchGesamt) => {
    const r = { hoch: 0, mittel: 1, niedrig: 2 } as const;
    const a = { klein: 0, mittel: 1, gross: 2 } as const;
    return [...g.vorschlaege].sort(
      (x, y) => r[x.prioritaet] - r[y.prioritaet] || a[x.aufwand] - a[y.aufwand],
    );
  };
  protected gesamtKomponente = (g: ArchGesamt) =>
    g.modell.komponenten.find((k) => k.id === this.auswahl()) ?? null;
  protected gesamtName = (g: ArchGesamt, id: string) =>
    g.modell.komponenten.find((k) => k.id === id)?.name ?? id;
  protected sbomIn = (repo?: string, asset?: string) =>
    repo && asset
      ? (this.daten()
          ?.repos.find((r) => r.repo === repo)
          ?.sboms.find((s) => s.asset === asset) ?? null)
      : null;
  /** Titel eines Befunds aus "repo#bereich/schluessel" */
  protected befundTitel = (ref: string) => {
    const [repo, key] = ref.split('#');
    return (
      this.daten()
        ?.repos.find((r) => r.repo === repo)
        ?.befunde.find((b) => this.key(b) === key)?.titel ??
      key ??
      ref
    );
  };
  protected zeigeBefund(ref: string) {
    const [repo, key] = ref.split('#');
    this.waehleRepo(repo);
    this.bereich.set('');
    this.offen.set(key ?? '');
  }
  protected waehleGesamt() {
    this.gesamtGewaehlt.set(true);
    this.auswahl.set('');
    this.router.navigate([], { queryParams: { projekt: this.aktivesProjekt() }, replaceUrl: true });
  }
  protected sbomVon = (k: ArchKomponente) =>
    k.sbom ? ((this.lauf()?.sboms ?? []).find((s) => s.asset === k.sbom) ?? null) : null;
  protected fixVon = (b: ArchBefund) => {
    const l = this.lauf();
    return l
      ? (this.fixes().find((f) => f.repo === l.repo && f.schluessel === this.key(b)) ?? null)
      : null;
  };
  protected fixLabel = (f: ArchFix) =>
    ({
      offen: 'KI-Fix angefordert',
      laeuft: 'KI-Fix läuft',
      pr_offen: 'PR offen',
      fehlgeschlagen: 'KI-Fix fehlgeschlagen',
      nicht_moeglich: 'nicht im Repository möglich',
    })[f.status];

  constructor() {
    // laden, sobald die Module der Firma bekannt sind, und neu laden bei Wechsel der Firma
    effect(() => {
      const firma = this.store.company();
      if (!this.store.has('ki')) return;
      untracked(() => this.laden(firma));
    });
  }

  private laden(firma: string) {
    this.daten.set(null);
    this.fehler.set('');
    this.auswahl.set('');
    this.store
      .architektur()
      .then((d) => firma === this.store.company() && this.daten.set(d))
      .then(() => this.store.archFixes())
      .then((f) => f && firma === this.store.company() && this.fixes.set(f))
      .catch((e) => this.fehler.set(e?.message || String(e)));
  }

  protected waehle(id: string) {
    this.auswahl.set(this.auswahl() === id ? '' : id);
  }
  protected waehleProjekt(projekt: string) {
    this.projekt.set(projekt);
    this.gesamtGewaehlt.set(true);
    this.repo.set('');
    this.auswahl.set('');
    this.router.navigate([], { queryParams: { projekt }, replaceUrl: true });
  }
  protected waehleRepo(repo: string) {
    this.gesamtGewaehlt.set(false);
    this.repo.set(repo);
    this.auswahl.set('');
    this.router.navigate([], {
      queryParams: { projekt: this.aktivesProjekt(), repo },
      replaceUrl: true,
    });
  }
  protected async fixAnfordern(b: ArchBefund) {
    const l = this.lauf();
    if (!l) return;
    this.busy.set(true);
    this.aktionsFehler.set('');
    try {
      const f = await this.store.requestArchFix(l.repo, this.key(b));
      this.fixes.set([
        ...this.fixes().filter((x) => !(x.repo === f.repo && x.schluessel === f.schluessel)),
        f,
      ]);
    } catch (e) {
      this.aktionsFehler.set((e as Error)?.message || String(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async hinnehmen(b: ArchBefund) {
    const l = this.lauf();
    if (!l) return;
    this.busy.set(true);
    this.aktionsFehler.set('');
    try {
      await this.store.hinnehmen(l.repo, this.key(b), this.grund.trim());
      this.begruenden.set('');
      this.daten.set(await this.store.architektur());
    } catch (e) {
      this.aktionsFehler.set((e as Error)?.message || String(e));
    } finally {
      this.busy.set(false);
    }
  }
  protected async wiederOeffnen(b: ArchBefund) {
    const l = this.lauf();
    if (!l) return;
    this.busy.set(true);
    this.aktionsFehler.set('');
    try {
      await this.store.nichtHinnehmen(l.repo, this.key(b));
      this.daten.set(await this.store.architektur());
    } catch (e) {
      this.aktionsFehler.set((e as Error)?.message || String(e));
    } finally {
      this.busy.set(false);
    }
  }

  /** Markdown der Gesamtarchitektur: Beschreibung, Diagramm, Komponenten mit Repository, Vorschläge */
  protected berichtGesamt(g: ArchGesamt) {
    const m = g.modell;
    const zelle = (s: string) => (s || '').replace(/\|/g, '/').replace(/\n/g, ' ');
    const zeilen = [
      `# ${t('Gesamtarchitektur')}: ${g.projekt}`,
      '',
      `${t('Stand')} ${new Date(g.erstellt).toLocaleString()} · ${g.repos.map((r) => r.repo + (r.commit ? ' @' + r.commit.slice(0, 12) : '')).join(', ')}`,
      '',
      m.zusammenfassung,
      '',
      '```mermaid',
      g.mermaid.trim(),
      '```',
      '',
      `**${t('Betrieb')}:** ${m.betrieb}`,
      '',
      `**${t('Sicherheitsupdates')}:** ${m.updates}`,
      '',
      `## ${t('Komponenten')}`,
      '',
      `| ${t('Komponente')} | ${t('Zone')} | ${t('Technik')} | ${t('Repository')} | SBOM |`,
      '|---|---|---|---|---|',
      ...m.komponenten.map(
        (k) =>
          `| ${zelle(k.name)} | ${t(ZONE_NAME[k.zone])} | ${zelle(k.technik)} | ${k.repo || '–'} | ${k.sbom || '–'} |`,
      ),
      '',
      `## ${t('Verbesserungsvorschläge')}`,
      '',
      ...this.vorschlaege(g).flatMap((v) => [
        `### ${v.titel}`,
        '',
        `*${t('Priorität ' + v.prioritaet)} · ${t('Aufwand ' + v.aufwand)}${v.repos.length ? ' · ' + v.repos.join(', ') : ''}*`,
        '',
        v.beschreibung,
        '',
        ...(v.nutzen ? [`**${t('Nutzen')}:** ${v.nutzen}`, ''] : []),
        ...(v.befunde.length
          ? [
              `**${t('Zugehörige Befunde')}:** ${v.befunde.map((b) => this.befundTitel(b)).join('; ')}`,
              '',
            ]
          : []),
      ]),
    ];
    const blob = new Blob([zeilen.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gesamtarchitektur-${g.projekt.replace(/[^A-Za-z0-9._-]+/g, '-')}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** Markdown für die technische Dokumentation: Beschreibung, Diagramm (Mermaid), Tabellen, Befunde. */
  protected bericht(l: ArchLauf) {
    const m = l.modell;
    const zelle = (s: string) => (s || '').replace(/\|/g, '/').replace(/\n/g, ' ');
    const name = (id: string) => m.komponenten.find((k) => k.id === id)?.name ?? id;
    const offen = l.befunde.filter((b) => !this.hingenommen(b));
    const zeilen = [
      `# ${t('Architektur')}: ${l.repo}`,
      '',
      `${t('Commit')} ${l.commit?.slice(0, 12) ?? '–'} · ${new Date(l.erstellt).toLocaleString()} · ${t('Secupipe Architektur-Review (KI-Agenten, nachgeprüft)')}`,
      '',
      m.zusammenfassung,
      '',
      '```mermaid',
      l.mermaid.trim(),
      '```',
      '',
      `**${t('Betrieb')}:** ${m.betrieb}`,
      '',
      `**${t('Sicherheitsupdates')}:** ${m.updates}`,
      '',
      `## ${t('Komponenten')}`,
      '',
      `| ${t('Komponente')} | ${t('Zone')} | ${t('Technik')} | SBOM | ${t('Aufgabe')} |`,
      '|---|---|---|---|---|',
      ...m.komponenten.map(
        (k) =>
          `| ${zelle(k.name)} | ${t(ZONE_NAME[k.zone])} | ${zelle(k.technik)} | ${k.sbom ? zelle(k.sbom) : '–'} | ${zelle(k.beschreibung)} |`,
      ),
      '',
      `## ${t('Datenflüsse')}`,
      '',
      `| ${t('Von')} | ${t('Nach')} | ${t('Protokoll')} | ${t('Daten')} | ${t('Anmeldung')} | ${t('Verschlüsselt')} |`,
      '|---|---|---|---|---|---|',
      ...m.fluesse.map(
        (f) =>
          `| ${zelle(name(f.von))} | ${zelle(name(f.nach))} | ${zelle(f.protokoll)} | ${zelle(f.daten)} | ${zelle(f.authentifizierung)} | ${t(f.verschluesselt === true ? 'ja' : f.verschluesselt === false ? 'nein' : 'unklar')} |`,
      ),
      '',
      `## ${t('Befunde')} (${offen.length} ${t('offen')})`,
      '',
      ...l.befunde.flatMap((b) => {
        const h = this.hingenommen(b);
        return [
          `### ${t(b.schwere).toUpperCase()}: ${b.titel}`,
          '',
          `*${t(BEREICH_NAME[b.bereich])} · ${b.anforderung}${b.komponente ? ' · ' + name(b.komponente) : ''}*`,
          '',
          b.beschreibung,
          '',
          `**${t('Empfehlung')}:** ${b.empfehlung}`,
          '',
          `**${t('Belege')}:** ${b.belege.length ? b.belege.map((o) => '`' + o.datei + (o.zeile ? ':' + o.zeile : '') + '`').join(', ') : t('keine Stelle: fehlende Maßnahme')}`,
          ...(h ? ['', `**${t('Hingenommen')}** (${h.von}): ${h.begruendung}`] : []),
          '',
        ];
      }),
    ];
    const blob = new Blob([zeilen.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `architektur-${l.repo.replace(/[^A-Za-z0-9._-]+/g, '-')}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}
