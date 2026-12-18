import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { JUSTIFICATION_LABEL, Store, VEX_LABEL } from '../core/data/store.service';
import { Finding, FixJob, Severity, VexJustification, VexStatus } from '../core/data/models';
import { DatumPipe, SpIcon, SpSeverity, SpVex, relUntil, SpPager, ServerPaged } from '../shared/ui/ui';
import { TPipe, num, t } from '../core/i18n/i18n';
import { SpVexImport } from '../shared/vex-import';

const ORDER: Severity[] = ['kritisch', 'hoch', 'mittel', 'niedrig'];

@Component({
  selector: 'sp-findings',
  imports: [FormsModule, RouterLink, SpIcon, SpSeverity, SpVex, DatumPipe, TPipe, SpPager, SpVexImport],
  template: `
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Schwachstellen' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Befunde aus SBOM-Abgleich und KI-Code-Scan, bewertet als VEX. KI-Vorschläge gelten erst nach Freigabe.' | t }}</p>
      </div>
      <sp-vex-import />
    </div>

    <div class="grid items-start gap-6" [class.2xl:grid-cols-[minmax(0,1fr)_440px]]="!!selected()">
      <section class="card overflow-hidden">
        <div class="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4 dark:border-gray-800">
          <div class="relative min-w-[220px] flex-1">
            <sp-icon name="search" size="18" class="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input class="field w-full ps-10" [placeholder]="'CVE, Komponente, Asset' | t" [ngModel]="q()" (ngModelChange)="q.set($event)" [attr.aria-label]="'Befunde filtern' | t" />
          </div>
          <select class="field" [ngModel]="sev()" (ngModelChange)="sev.set($event)" [attr.aria-label]="'Schwere' | t">
            <option value="">{{ 'Alle Schweregrade' | t }}</option>
            @for (s of order; track s) { <option [value]="s">{{ s | t }}</option> }
          </select>
          <select class="field" [ngModel]="vex()" (ngModelChange)="vex.set($event)" [attr.aria-label]="'VEX-Status' | t">
            <option value="">{{ 'Alle VEX-Status' | t }}</option>
            @for (v of vexKeys; track v) { <option [value]="v">{{ vexLabel[v] | t }}</option> }
          </select>
          @if (store.kennzahlen().code || art()) {
          <select class="field" [ngModel]="art()" (ngModelChange)="art.set($event)" [attr.aria-label]="'Quelle' | t">
            <option value="">{{ 'Alle Quellen' | t }}</option>
            <option value="paket">{{ 'Pakete (SBOM)' | t }}</option>
            <option value="code">{{ 'Eigener Code (KI-Scan)' | t }}</option>
          </select>
          }
          <label class="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" class="size-4 accent-brand-500" [ngModel]="kev()" (ngModelChange)="kev.set($event)" />
            {{ 'nur ausgenutzt' | t }}
          </label>
          @if (store.has('ki')) {
          <label class="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" class="size-4 accent-brand-500" [ngModel]="aiOnly()" (ngModelChange)="aiOnly.set($event)" />
            {{ 'mit KI-Vorschlag' | t }}
          </label>
          }
        </div>

        <div class="overflow-x-auto">
          <!-- Die erste Spalte nimmt den Rest der Breite und kürzt ihren Text; so bleiben VEX und Frist sichtbar.
               Unter 680 px Breite scrollt die Tabelle waagerecht, statt die erste Spalte zu quetschen.
               Schmale Fenster blenden zuerst »Betroffen«, dann EPSS aus (beides steht in den Details). -->
          <table class="w-full min-w-[680px]">
            <thead>
              <tr class="border-b border-gray-100 dark:border-gray-800">
                <th class="th w-full min-w-[280px] ps-5">{{ 'Schwachstelle' | t }}</th>
                <th class="th">{{ 'Komponente / Datei' | t }}</th>
                <th class="th hidden" [class.xl:table-cell]="!selected()">{{ 'Betroffen' | t }}</th>
                <th class="th hidden md:table-cell">EPSS</th>
                <th class="th">VEX</th>
                <th class="th pe-5">{{ 'Frist' | t }}</th>
              </tr>
            </thead>
            @for (g of groups(); track g.sev) {
              <tbody>
                <tr class="bg-gray-50 dark:bg-white/[0.02]">
                  <td colspan="6" class="px-5 py-2">
                    <button type="button" class="flex items-center gap-2 text-theme-sm font-medium text-gray-700 dark:text-gray-300" (click)="toggle(g.sev)" [attr.aria-expanded]="!collapsed().has(g.sev)">
                      <sp-icon [name]="collapsed().has(g.sev) ? 'chevronRight' : 'chevronDown'" size="16" />
                      <sp-sev [value]="g.sev" />
                      <span class="text-gray-500">{{ g.total }}</span>
                    </button>
                  </td>
                </tr>
                @if (!collapsed().has(g.sev)) {
                  @for (f of g.items; track f.id) {
                    <tr
                      class="cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.02]"
                      [class.bg-brand-25]="selected()?.id === f.id"
                      [class.dark:bg-brand-500/10]="selected()?.id === f.id"
                      (click)="select(f.id)"
                      tabindex="0"
                      (keydown.enter)="select(f.id)"
                    >
                      <td class="td w-full max-w-0 overflow-hidden ps-5">
                        <div class="flex min-w-[200px] flex-wrap items-center gap-x-2 gap-y-1">
                          <span class="font-mono text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ f.cve }}</span>
                          @if (f.art === 'code') {
                            <span class="rounded bg-gray-100 px-1.5 py-0.5 text-theme-xs font-medium text-gray-700 dark:bg-white/10 dark:text-gray-300">{{ 'Code' | t }}</span>
                          }
                          @if (f.kev || f.euvdAusgenutzt) {
                            <span class="rounded bg-error-50 px-1.5 py-0.5 text-theme-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400" [title]="ausgenutztVon(f)">{{ 'ausgenutzt' | t }}</span>
                          }
                          @if (f.ki && store.has('ki')) {
                            <span class="inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-theme-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"><sp-icon name="sparkles" size="12" />{{ 'Vorschlag' | t }}</span>
                          }
                        </div>
                        <span class="block truncate text-theme-xs text-gray-500" [title]="f.titel">{{ f.titel }}</span>
                      </td>
                      @if (f.art === 'code') {
                        <!-- Dateiname und Zeile zuerst, das Verzeichnis darunter: so wird nie der Dateiname abgeschnitten -->
                        <td class="td max-w-[240px]" [title]="ort(f)">
                          <span class="block truncate font-mono text-theme-xs text-gray-800 dark:text-white/90">{{ dateiName(f) }}</span>
                          @if (dateiOrdner(f); as o) { <span class="block truncate font-mono text-theme-xs text-gray-500">{{ o }}</span> }
                        </td>
                      } @else {
                        <td class="td max-w-[240px] truncate" [title]="f.komponente + ' ' + f.version">{{ f.komponente }} <span class="font-mono text-theme-xs text-gray-500">{{ f.version }}</span></td>
                      }
                      <td class="td hidden max-w-[220px] truncate" [class.xl:table-cell]="!selected()" [title]="f.assets.join(', ')">{{ f.assets.join(', ') }}</td>
                      <td class="td hidden font-mono text-theme-xs whitespace-nowrap md:table-cell">{{ pct(f.epss) }}</td>
                      <td class="td whitespace-nowrap"><sp-vex [value]="f.vex" /></td>
                      <td class="td pe-5 whitespace-nowrap" [class.font-medium]="soon(f)" [class.text-error-600]="soon(f)">{{ rel(f.frist) }}</td>
                    </tr>
                  }
                }
              </tbody>
            }
          </table>
          <sp-pager [p]="pgFindings" />
          @if (pgFindings.error()) {
            <p class="px-6 py-4 text-theme-sm text-error-600 dark:text-error-400" role="alert">{{ pgFindings.error() }}</p>
          } @else if (!groups().length && !pgFindings.loading()) {
            <div class="px-6 py-14 text-center">
              <p class="font-medium text-gray-800 dark:text-white/90">{{ 'Keine Befunde für diese Filter.' | t }}</p>
              <button type="button" class="mt-3 btn btn-outline btn-sm" (click)="reset()">{{ 'Filter zurücksetzen' | t }}</button>
            </div>
          }
        </div>
      </section>

      @if (selected(); as f) {
        <div class="fixed inset-0 z-40 bg-gray-900/40 2xl:hidden" (click)="select(null)" aria-hidden="true"></div>
        <aside
          class="fixed inset-y-0 end-0 z-50 flex w-full max-w-[460px] flex-col overflow-y-auto overscroll-contain border-s border-gray-200 bg-white shadow-theme-xl dark:border-gray-800 dark:bg-gray-900 2xl:sticky 2xl:inset-auto 2xl:top-24 2xl:z-auto 2xl:max-w-none 2xl:overflow-hidden 2xl:rounded-2xl 2xl:border 2xl:shadow-none 2xl:dark:bg-white/[0.03]"
          [attr.aria-label]="'Details zum Befund' | t"
        >
          <!-- Schmal scrollt das ganze Fenster (auch mit dem Zeiger über dem Kopf), der Kopf bleibt oben stehen;
               breit (2xl) scrollt nur der Inhalt. -->
          <div class="sticky top-0 z-10 flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 2xl:static 2xl:bg-transparent 2xl:dark:bg-transparent">
            <div class="min-w-0">
              <p class="font-mono text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ f.cve }}</p>
              <h2 class="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">{{ f.titel }}</h2>
              <div class="mt-3 flex flex-wrap gap-2"><sp-sev [value]="f.schwere" /><sp-vex [value]="f.vex" /></div>
            </div>
            <button type="button" class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5" (click)="select(null)" [attr.aria-label]="'Details schließen' | t"><sp-icon name="x" size="18" /></button>
          </div>

          <div class="shrink-0 space-y-5 p-5 2xl:max-h-[calc(100vh-14rem)] 2xl:overflow-y-auto 2xl:overscroll-contain">
            <p class="text-theme-sm text-gray-700 dark:text-gray-300" [class.line-clamp-5]="!beschreibungOffen()">{{ klartext(f.beschreibung) }}</p>
            @if (klartext(f.beschreibung).length > 320) {
              <button type="button" class="mt-1 text-theme-xs font-medium text-brand-500" [attr.aria-expanded]="beschreibungOffen()" (click)="beschreibungOffen.set(!beschreibungOffen())">{{ (beschreibungOffen() ? 'Weniger anzeigen' : 'Mehr anzeigen') | t }}</button>
            }

            <dl class="grid grid-cols-[120px_1fr] gap-x-3 gap-y-2 text-theme-sm">
              @if (f.art === 'code') {
                <dt class="text-gray-500">{{ 'Datei' | t }}</dt><dd class="font-mono text-theme-xs break-all text-gray-800 dark:text-white/90">{{ ort(f) }}</dd>
                <dt class="text-gray-500">{{ 'Funktion' | t }}</dt><dd class="font-mono text-theme-xs break-all text-gray-800 dark:text-white/90">{{ f.funktion ?? '–' }}</dd>
                <dt class="text-gray-500">{{ 'Repository' | t }}</dt><dd class="font-mono text-theme-xs break-all text-gray-800 dark:text-white/90">{{ f.repo }}</dd>
                <dt class="text-gray-500">{{ 'Konfidenz' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ f.konfidenz === undefined ? '–' : ('{n} %' | t: { n: (f.konfidenz * 100).toFixed(0) }) }}</dd>
              } @else {
              <dt class="text-gray-500">{{ 'Komponente' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ f.komponente }} {{ f.version }}</dd>
              <dt class="text-gray-500">{{ 'Behoben in' | t }}</dt><dd class="font-mono text-theme-xs text-gray-800 dark:text-white/90">{{ f.fixVersion ?? '–' }}</dd>
              <dt class="text-gray-500">PURL</dt><dd class="font-mono text-theme-xs break-all text-gray-800 dark:text-white/90">{{ f.purl }}</dd>
              <dt class="text-gray-500">CVSS / EPSS</dt><dd class="text-gray-800 dark:text-white/90">{{ f.cvss ?? '–' }} · {{ pct(f.epss) }} {{ 'Ausnutzungswahrscheinlichkeit' | t }}</dd>
              <dt class="text-gray-500">CISA KEV</dt><dd class="text-gray-800 dark:text-white/90">{{ (f.kev ? 'ja, aktiv ausgenutzt' : 'nein') | t }}</dd>
              <dt class="text-gray-500">ENISA EUVD</dt>
              <dd class="text-gray-800 dark:text-white/90">
                @if (f.euvd) {
                  <a class="inline-flex items-center gap-1 font-mono text-theme-xs text-brand-500 hover:underline" [href]="'https://euvd.enisa.europa.eu/vulnerability/' + f.euvd" target="_blank" rel="noopener noreferrer">{{ f.euvd }}<sp-icon name="link" size="12" /></a>
                  @if (f.euvdAusgenutzt) { <span class="ms-1 text-error-600 dark:text-error-400">· {{ 'laut ENISA aktiv ausgenutzt' | t }}</span> }
                } @else { <span class="text-gray-500">{{ 'nicht verzeichnet' | t }}</span> }
              </dd>
              <dt class="text-gray-500">{{ 'Erreichbar' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ (f.erreichbar === null ? 'nicht analysiert' : f.erreichbar ? 'ja, Pfad im Aufrufgraph' : 'nein') | t }}</dd>
              <dt class="text-gray-500">{{ 'Betroffen' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ f.assets.join(', ') }}</dd>
              }
              <dt class="text-gray-500">{{ 'Frist' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ f.frist | datum: 'zeit' }} ({{ rel(f.frist) }})</dd>
              <dt class="text-gray-500">{{ 'Zuständig' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ f.zustaendig }}</dd>
              <dt class="text-gray-500">Jira</dt>
              <dd class="text-gray-800 dark:text-white/90">
                @if (f.jiraKey) {
                  <a class="inline-flex items-center gap-1 font-mono text-theme-xs text-brand-500 hover:underline" [href]="f.jiraUrl" target="_blank" rel="noopener noreferrer">{{ f.jiraKey }}<sp-icon name="link" size="12" /></a>
                } @else if (store.billing()?.plan === 'free') {
                  <a class="text-theme-xs text-brand-500 hover:underline" routerLink="/integrationen">{{ 'ab Team' | t }}</a>
                } @else if (jiraOn() && store.canWrite()) {
                  <button type="button" class="btn btn-outline btn-sm" [disabled]="jiraBusy()" (click)="toJira(f.id)">{{ (jiraBusy() ? 'Wird angelegt …' : 'Ticket anlegen') | t }}</button>
                } @else if (jiraOn() === false) {
                  <span class="text-theme-xs text-gray-500">{{ 'nicht verbunden' | t }}@if (store.isAdmin()) { · <a class="text-brand-500 hover:underline" routerLink="/integrationen">{{ 'verbinden' | t }}</a> }</span>
                } @else { – }
                @if (jiraError()) { <p class="mt-1 text-theme-xs text-error-600 dark:text-error-400" role="alert">{{ jiraError() }}</p> }
              </dd>
              @if (f.art !== 'code') {
              <dt class="text-gray-500">{{ 'Fix-PR' | t }}</dt>
              <dd class="text-gray-800 dark:text-white/90">
                @for (j of fixes(); track j.id) {
                  <p class="flex flex-wrap items-center gap-x-1.5 text-theme-xs">
                    <span class="font-mono">{{ j.repo }}</span> ·
                    @if (j.prUrl) {
                      <a class="inline-flex items-center gap-1 text-brand-500 hover:underline" [href]="j.prUrl" target="_blank" rel="noopener noreferrer">{{ fixLabel(j) | t }}<sp-icon name="link" size="12" /></a>
                    } @else {
                      <span [class]="j.status === 'fehlgeschlagen' ? 'text-error-600 dark:text-error-400' : 'text-gray-600 dark:text-gray-400'">{{ fixLabel(j) | t }}</span>
                    }
                    @if (j.art === 'ki') { <span class="inline-flex items-center gap-0.5 text-brand-700 dark:text-brand-300"><sp-icon name="sparkles" size="12" />{{ 'mit KI' | t }}</span> }
                  </p>
                }
                @if (!f.fixVersion) {
                  <span class="text-theme-xs text-gray-500">{{ 'noch keine gefixte Version' | t }}</span>
                } @else if (f.vex === 'nicht_betroffen' || f.vex === 'behoben') {
                  @if (!fixes().length) { – }
                } @else if (store.billing()?.plan === 'free') {
                  <a class="text-theme-xs text-brand-500 hover:underline" routerLink="/abo">{{ 'ab Team' | t }}</a>
                } @else if (store.canWrite() && !fixActive()) {
                  <button type="button" class="btn btn-outline btn-sm" [class.mt-1]="fixes().length" [disabled]="fixBusy()" (click)="requestFix(f.id)">
                    <sp-icon name="sparkles" size="14" />{{ (fixBusy() ? 'Wird angefordert …' : fixes().length ? 'Erneut anfordern' : 'Fix-PR erstellen') | t }}
                  </button>
                }
                @if (fixActive()) {
                  <p class="mt-1 text-theme-xs text-gray-500">{{ 'Die Pipeline öffnet den Pull Request beim nächsten Lauf.' | t }} <a class="text-brand-500 hover:underline" routerLink="/pipelines" fragment="autofix">{{ 'Einrichten' | t }}</a></p>
                }
                @if (fixError()) { <p class="mt-1 text-theme-xs text-error-600 dark:text-error-400" role="alert">{{ fixError() }}</p> }
              </dd>
              }
              @if (f.art === 'code') {
                <dt class="text-gray-500">{{ 'Gefunden' | t }}</dt>
                <dd class="text-gray-800 dark:text-white/90">
                  @if (f.erkannt) { {{ f.erkannt | datum: 'zeit' }} · }{{ 'KI-Code-Scan' | t }}
                  @if (f.zuletztGesehen) { <span class="block text-theme-xs text-gray-500">{{ 'zuletzt gesehen' | t }} {{ f.zuletztGesehen | datum: 'zeit' }}@if (f.commit) { · <span class="font-mono">{{ f.commit.slice(0, 10) }}</span> }</span> }
                </dd>
              } @else if (f.quelle) {
                <dt class="text-gray-500">{{ 'Gefunden' | t }}</dt>
                <dd class="text-gray-800 dark:text-white/90">
                  @if (f.erkannt) { {{ f.erkannt | datum: 'zeit' }} · }{{ 'SBOM-Abgleich' | t }},
                  <a class="font-mono text-theme-xs text-brand-500 hover:underline" [href]="'https://osv.dev/vulnerability/' + f.quelle" target="_blank" rel="noopener">{{ f.quelle }}</a>
                </dd>
              }
            </dl>

            @if (f.art === 'code' && f.empfehlung) {
              <div class="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
                <h3 class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Empfehlung' | t }}</h3>
                <p class="mt-1 text-theme-sm text-gray-700 dark:text-gray-300">{{ f.empfehlung }}</p>
                <p class="mt-2 text-theme-xs text-gray-500">{{ 'Vom KI-Agenten auf deinem Runner erstellt. Secupipe hat den Quellcode nicht gesehen; bitte an der Stelle prüfen.' | t }}</p>
              </div>
            }

            @if (store.has('ki') && f.ki; as ki) {
              <div class="rounded-xl border border-brand-200 bg-brand-25 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
                <div class="flex items-center justify-between gap-2">
                  <p class="flex items-center gap-1.5 text-theme-sm font-semibold text-brand-700 dark:text-brand-300"><sp-icon name="sparkles" size="16" />{{ 'KI-Vorschlag:' | t }} {{ vexLabel[ki.status] | t }}</p>
                  <span class="text-theme-xs text-brand-700 dark:text-brand-300">{{ 'Konfidenz {n} %' | t: { n: (ki.konfidenz * 100).toFixed(0) } }}</span>
                </div>
                @if (ki.justification) {
                  <p class="mt-1 text-theme-xs text-gray-600 dark:text-gray-400">{{ 'Begründung:' | t }} {{ justLabel[ki.justification] | t }}</p>
                }
                <p class="mt-2 text-theme-sm text-gray-700 dark:text-gray-300">{{ ki.begruendung }}</p>
                <p class="mt-2 text-theme-xs text-gray-500">{{ 'Quellen:' | t }} {{ ki.quellen.join(' · ') }}</p>
                <div class="mt-3 flex flex-wrap gap-2">
                  <button type="button" class="btn btn-primary btn-sm" (click)="acceptAi(f)"><sp-icon name="check" size="16" />{{ 'Übernehmen und freigeben' | t }}</button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="editAi(f)">{{ 'Anpassen' | t }}</button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="store.dismissAi(f.id)">{{ 'Verwerfen' | t }}</button>
                </div>
              </div>
            }

            <form class="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800" (submit)="approve($event, f)">
              <h3 class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ 'VEX-Bewertung' | t }}</h3>
              <label class="block text-theme-xs font-medium text-gray-700 dark:text-gray-400">
                {{ 'Status' | t }}
                <select class="field mt-1 w-full" name="st" [(ngModel)]="formStatus">
                  @for (v of vexKeys; track v) { <option [value]="v">{{ vexLabel[v] | t }}</option> }
                </select>
              </label>
              @if (formStatus === 'nicht_betroffen') {
                <label class="block text-theme-xs font-medium text-gray-700 dark:text-gray-400">
                  {{ 'Begründung nach CISA' | t }}
                  <select class="field mt-1 w-full" name="ju" [(ngModel)]="formJust">
                    @for (j of justKeys; track j) { <option [value]="j">{{ justLabel[j] | t }}</option> }
                  </select>
                </label>
              }
              <label class="block text-theme-xs font-medium text-gray-700 dark:text-gray-400">
                {{ 'Erläuterung für Prüfer' | t }}
                <textarea class="field mt-1 h-24 w-full resize-y py-2" name="tx" [(ngModel)]="formText" [placeholder]="(f.art === 'code' ? 'Ist die Stelle ausnutzbar? Was wurde geprüft oder geändert?' : 'Warum ist das Produkt (nicht) betroffen? Was wurde geprüft?') | t"></textarea>
              </label>
              <div class="flex items-center justify-between gap-2">
                <span class="text-theme-xs text-gray-500">{{ 'Wird mit Name und Zeit protokolliert.' | t }}</span>
                <button type="submit" class="btn btn-primary btn-sm" [disabled]="!formText.trim()">{{ 'Bewertung freigeben' | t }}</button>
              </div>
              @if (f.vexBegruendung) {
                <p class="border-t border-gray-100 pt-3 text-theme-xs text-gray-500 dark:border-gray-800">{{ 'Aktuell:' | t }} {{ f.vexBegruendung }}</p>
              }
            </form>

            <div>
              <h3 class="mb-2 text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Verlauf' | t }}</h3>
              <ol class="space-y-2">
                @for (a of history(); track a.id) {
                  <li class="text-theme-xs text-gray-600 dark:text-gray-400"><span class="font-medium text-gray-800 dark:text-white/90">{{ a.wer }}</span> {{ a.aktion }} · {{ a.zeit | datum: 'zeit' }}</li>
                } @empty {
                  <li class="text-theme-xs text-gray-500">{{ 'Noch keine Entscheidung protokolliert.' | t }}</li>
                }
              </ol>
            </div>
          </div>
        </aside>
      }
    </div>
  `,
})
export class Findings {
  protected store = inject(Store);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected order = ORDER;
  protected vexLabel = VEX_LABEL;
  protected justLabel = JUSTIFICATION_LABEL;
  protected jiraOn = signal<boolean | null>(null);
  protected jiraBusy = signal(false);
  protected jiraError = signal<string | null>(null);
  protected async toJira(id: string) {
    this.jiraBusy.set(true);
    this.jiraError.set(null);
    try {
      await this.store.findingToJira(id);
    } catch (err) {
      this.jiraError.set((err as Error).message);
    } finally {
      this.jiraBusy.set(false);
    }
  }
  protected fixes = signal<FixJob[]>([]);
  private fixTick = signal(0);
  protected fixBusy = signal(false);
  protected fixError = signal<string | null>(null);
  protected fixActive = computed(() => this.fixes().some((j) => j.status === 'offen' || j.status === 'laeuft'));
  protected fixLabel = (j: FixJob) =>
    ({ offen: 'wartet auf die Pipeline', laeuft: 'läuft', pr_offen: 'PR offen', fehlgeschlagen: j.prUrl ? 'PR-Entwurf, bitte prüfen' : 'fehlgeschlagen', vex: 'KI: nicht betroffen, Vorschlag prüfen' })[j.status];
  protected async requestFix(id: string) {
    this.fixBusy.set(true);
    this.fixError.set(null);
    try {
      this.fixes.set(await this.store.requestFix(id));
      this.fixTick.update((n) => n + 1);
    } catch (err) {
      this.fixError.set((err as Error).message);
    } finally {
      this.fixBusy.set(false);
    }
  }
  protected vexKeys = Object.keys(VEX_LABEL) as VexStatus[];
  protected justKeys = Object.keys(JUSTIFICATION_LABEL) as VexJustification[];

  protected q = signal('');
  protected sev = signal('');
  protected vex = signal('');
  protected kev = signal(false);
  /** wer die Ausnutzung meldet: CISA, ENISA oder beide */
  protected ausgenutztVon(f: Finding) {
    return [f.kev ? 'CISA KEV' : '', f.euvdAusgenutzt ? 'ENISA EUVD' : ''].filter(Boolean).join(' · ');
  }
  protected aiOnly = signal(false);
  /** Quelle: '' = alle, paket = SBOM-Abgleich, code = KI-Code-Scan */
  protected art = signal('');
  protected collapsed = signal(new Set<Severity>());
  protected selectedId = signal<string | null>(null);

  protected formStatus: VexStatus = 'in_pruefung';
  protected formJust: VexJustification = 'vulnerable_code_not_in_execute_path';
  protected formText = '';

  /** Filter für den Server; die Liste kommt seitenweise, sortiert nach Schwere und Frist */
  protected query = computed(() => ({ q: this.q().trim(), schwere: this.sev(), vex: this.vex(), kev: this.kev(), ki: this.aiOnly(), art: this.art() }));
  protected pgFindings = new ServerPaged<Finding, ReturnType<typeof this.query>, { schweren: Partial<Record<Severity, number>> }>(
    () => this.query(),
    (q, offset, limit) => this.store.findingsPage({ ...q, offset, limit }),
    () => this.store.findingsVersion(),
  );
  /** Gruppen der aktuellen Seite; die Zahl im Kopf ist die Gesamtzahl je Schwere */
  protected groups = computed(() => {
    const page = this.pgFindings.rows();
    const totals = this.pgFindings.extra()?.schweren ?? {};
    return ORDER.map((sev) => ({ sev, items: page.filter((f) => f.schwere === sev), total: totals[sev] ?? 0 })).filter((g) => g.items.length);
  });
  /** gewählter Befund: aus der aktuellen Seite oder einzeln geladen (Deep Link, andere Seite) */
  private loadedSel = signal<Finding | null>(null);
  protected beschreibungOffen = signal(false);
  /** Beschreibungen aus OSV sind Markdown: Überschriften, Links und Code-Zeichen für die Anzeige entfernen. */
  protected klartext(s: string): string {
    return s
      .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
      .replace(/(^|\s)#{1,6}\s+(Summary|Description|Impact|Details|Overview)\b:?/gi, '$1')
      .replace(/(^|\s)#{1,6}\s+/g, '$1')
      .replace(/`+|\*\*/g, '')
      .trim();
  }
  protected selected = computed(() => {
    const id = this.selectedId();
    if (!id) return null;
    return this.pgFindings.rows().find((f) => f.id === id) ?? (this.loadedSel()?.id === id ? this.loadedSel() : null);
  });
  protected history = computed(() => {
    const f = this.selected();
    // Code-Befunde stehen mit ihrer Nummer im Protokoll (dieselbe CWE kommt an mehreren Stellen vor)
    return f ? this.store.audit().filter((a) => (f.art === 'code' ? new RegExp(`\\b${f.id}\\b`).test(a.objekt) : a.objekt.includes(f.cve))) : [];
  });

  constructor() {
    this.store.getJira().then((j) => this.jiraOn.set(j.verbunden), () => this.jiraOn.set(null));
    this.route.queryParamMap.subscribe((p) => {
      if (p.get('q') !== null) this.q.set(p.get('q') ?? '');
      if (p.get('art') === 'code' || p.get('art') === 'paket') this.art.set(p.get('art')!);
      // Karte »KI-Vorschläge« der Übersicht: direkt die Befunde mit offenem Vorschlag zeigen
      if (p.get('ki') === '1') this.aiOnly.set(true);
      if (p.get('id')) this.select(p.get('id'));
    });
    effect(() => {
      const id = this.selectedId();
      this.store.findingsVersion();
      if (id && !untracked(() => this.pgFindings.rows()).some((f) => f.id === id)) {
        this.store.getFinding(id).then((f) => this.loadedSel.set(f), () => this.loadedSel.set(null));
      }
    });
    // Fix-Aufträge des gewählten Befunds; solange einer wartet oder läuft, alle 15 s neu laden
    effect((onCleanup) => {
      const id = this.selectedId();
      untracked(() => this.beschreibungOffen.set(false));
      this.fixTick();
      untracked(() => this.fixes.set(this.fixes().filter((j) => j.findingId === id)));
      this.fixError.set(null);
      if (!id) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const load = () =>
        this.store.getFixes(id).then(
          (j) => {
            if (this.selectedId() !== id) return;
            this.fixes.set(j);
            if (j.some((x) => x.status === 'offen' || x.status === 'laeuft')) timer = setTimeout(load, 15_000);
          },
          () => undefined,
        );
      load();
      onCleanup(() => clearTimeout(timer));
    });
    effect(() => {
      const f = this.selected();
      if (f) {
        this.formStatus = f.vex;
        this.formJust = f.justification ?? 'vulnerable_code_not_in_execute_path';
        this.formText = '';
      }
    });
  }

  protected select(id: string | null) {
    this.selectedId.set(id);
    this.router.navigate([], { queryParams: { id }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected toggle(s: Severity) {
    this.collapsed.update((c) => {
      const n = new Set(c);
      n.has(s) ? n.delete(s) : n.add(s);
      return n;
    });
  }
  protected reset() {
    this.q.set('');
    this.sev.set('');
    this.vex.set('');
    this.kev.set(false);
    this.aiOnly.set(false);
    this.art.set('');
  }
  protected acceptAi(f: Finding) {
    if (!f.ki) return;
    this.store.setVex(f.id, f.ki.status, f.ki.justification, f.ki.begruendung, true);
  }
  protected editAi(f: Finding) {
    if (!f.ki) return;
    this.formStatus = f.ki.status;
    if (f.ki.justification) this.formJust = f.ki.justification;
    this.formText = f.ki.begruendung;
  }
  protected approve(e: Event, f: Finding) {
    e.preventDefault();
    this.store.setVex(f.id, this.formStatus, this.formStatus === 'nicht_betroffen' ? this.formJust : undefined, this.formText.trim());
    this.formText = '';
  }
  protected rel = (d: Date) => relUntil(d, this.store.now());
  /** Ort eines Code-Befunds: Datei und Zeile */
  protected ort = (f: Finding) => (f.datei ?? f.komponente) + (f.zeile ? ':' + f.zeile : '');
  /** Dateiname mit Zeile und das Verzeichnis davor, für die zweizeilige Anzeige in der Liste */
  protected dateiName = (f: Finding) => this.ort(f).split('/').pop() ?? '';
  protected dateiOrdner = (f: Finding) => (f.datei ?? f.komponente).split('/').slice(0, -1).join('/');
  /** EPSS als Prozent; kleine Werte mit einer Nachkommastelle */
  protected pct = (v: number | null) =>
    v === null ? '–' : v < 0.001 ? t('< 0,1 %') : t('{n} %', { n: num(v * 100, { maximumFractionDigits: v < 0.1 ? 1 : 0 }) });
  protected soon = (f: Finding) => f.frist.getTime() - this.store.now() < 3 * 86_400_000;
}
