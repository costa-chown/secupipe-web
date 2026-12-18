import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/data/store.service';
import { Report } from '../core/data/models';
import { DatumPipe, SpFristenuhr, SpIcon } from '../shared/ui/ui';
import { TPipe, lang, locale, t } from '../core/i18n/i18n';

@Component({
  selector: 'sp-reports',
  imports: [FormsModule, SpFristenuhr, SpIcon, DatumPipe, TPipe],
  template: `
    <div class="mb-6">
      <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Meldungen' | t }}</h1>
      <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">
        {{ subtitle() }}
      </p>
    </div>

    <div class="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
      <section class="card overflow-hidden" [attr.aria-label]="'Meldungen' | t">
        <ul class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (r of store.reports(); track r.id) {
            <li>
              <button type="button" class="w-full p-4 text-start hover:bg-gray-50 dark:hover:bg-white/[0.02]" [class.bg-brand-25]="r.id === sel()?.id" [class.dark:bg-brand-500/10]="r.id === sel()?.id" (click)="selId.set(r.id)">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ r.id }}</span>
                  <span class="rounded-full px-2 py-0.5 text-theme-xs font-medium" [class]="stateTone(r)">{{ state(r) }}</span>
                </div>
                <p class="mt-1 truncate text-theme-sm text-gray-600 dark:text-gray-400">{{ r.cve ?? r.anlass }} · {{ r.produkt }}</p>
                <p class="text-theme-xs text-gray-500">{{ 'erkannt' | t }} {{ r.erkannt | datum: 'zeit' }}</p>
              </button>
            </li>
          }
        </ul>
      </section>

      @if (sel(); as r) {
        <section class="space-y-6">
          <div class="card p-5 md:p-6">
            <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p class="text-theme-xs text-gray-500">{{ r.regelwerk | t }} · {{ r.anlass }}</p>
                <h2 class="mt-1 text-lg font-semibold text-gray-800 dark:text-white/90"><span class="font-mono">{{ r.cve ?? r.id }}</span> · {{ r.produkt }}</h2>
                <p class="text-theme-sm text-gray-500">{{ 'Empfänger:' | t }} {{ r.empfaenger }}</p>
              </div>
            </div>
            <sp-fristenuhr [report]="r" />
          </div>

          @if (activeIndex(r) >= 0) {
            <div class="card p-5 md:p-6">
              <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-base font-semibold text-gray-800 dark:text-white/90">{{ '{typ} vorbereiten' | t: { typ: t(r.stufen[activeIndex(r)].typ) } }}</h3>
                @if (store.has('ki')) {
                <button type="button" class="btn btn-outline btn-sm" (click)="draft(r)" [disabled]="drafting()">
                  <sp-icon name="sparkles" size="16" />{{ (drafting() ? 'Entwurf wird erstellt …' : 'Entwurf mit KI erstellen') | t }}
                </button>
                }
              </div>
              <textarea class="field h-64 w-full resize-y py-3 font-mono text-theme-xs leading-relaxed" [ngModel]="text()" (ngModelChange)="text.set($event)" [placeholder]="'Meldetext. Der KI-Entwurf nutzt Befund, SBOM, betroffene Versionen und Gegenmaßnahmen.' | t" [attr.aria-label]="'Meldetext' | t"></textarea>
              <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
                <label class="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
                  <input type="checkbox" class="size-4 accent-brand-500" [(ngModel)]="checked" />
                  {{ 'Inhalt geprüft und freigegeben' | t }}
                </label>
                <div class="flex gap-2">
                  <button type="button" class="btn btn-outline btn-sm" (click)="store.saveDraft(r.id, text())">{{ 'Entwurf speichern' | t }}</button>
                  <button type="button" class="btn btn-primary btn-sm" [disabled]="!checked || !text().trim()" (click)="send(r)">
                    <sp-icon name="check" size="16" />{{ 'Als übermittelt vermerken' | t }}
                  </button>
                </div>
              </div>
              <p class="mt-2 text-theme-xs text-gray-500">{{ 'Secupipe versendet nichts. Reiche die Meldung selbst beim Empfänger ein ({x}) und vermerke sie dann hier.' | t: { x: r.empfaenger } }}</p>
            </div>
          } @else {
            <div class="card px-6 py-12 text-center">
              <p class="font-medium text-gray-800 dark:text-white/90">{{ 'Alle Stufen übermittelt.' | t }}</p>
              <p class="mt-1 text-theme-sm text-gray-500">{{ 'Die Meldung ist abgeschlossen und liegt in den Nachweisen.' | t }}</p>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class Reports {
  protected store = inject(Store);
  protected selId = signal<string | null>(null);
  protected sel = computed(() => {
    const list = this.store.reports();
    return list.find((r) => r.id === this.selId()) ?? list[0] ?? null;
  });
  protected readonly t = t;
  protected subtitle = computed(() => {
    lang();
    const parts: string[] = [];
    if (this.store.has('produkte')) parts.push(t('CRA Art. 14 an ENISA und CSIRT'));
    if (this.store.has('infrastruktur')) parts.push(t('NIS2 Art. 23 an die BSI-Meldestelle'));
    if (this.store.has('kundenprojekte')) parts.push(t('vertragliche Fristen gegenüber Kunden'));
    return parts.length ? t('Meldepflichten: {list}', { list: parts.join(' · ') }) : t('Keine meldepflichtigen Module freigeschaltet');
  });
  protected text = signal('');
  protected drafting = signal(false);
  protected checked = false;

  protected activeIndex = (r: Report) => r.stufen.findIndex((s) => s.status === 'aktiv');
  protected state(r: Report) {
    const a = r.stufen.find((s) => s.status === 'aktiv');
    return a ? t('{typ} offen', { typ: t(a.typ) }) : t('abgeschlossen');
  }
  protected stateTone(r: Report) {
    const a = r.stufen.find((s) => s.status === 'aktiv');
    if (!a) return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400';
    return a.frist.getTime() - this.store.now() < 86_400_000
      ? 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400'
      : 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400';
  }

  protected async draft(r: Report) {
    this.drafting.set(true);
    const stufe = r.stufen[this.activeIndex(r)];
    const f = r.cve ? (await this.store.findingsPage({ cve: r.cve, offset: 0, limit: 1 }).catch(() => null))?.eintraege[0] : undefined;
    setTimeout(() => {
      this.text.set(
        [
          t('{typ} gemäß {regelwerk}', { typ: t(stufe.typ), regelwerk: t(r.regelwerk) }),
          t('Meldende Stelle: {org}', { org: this.store.org().name }),
          t('Kennung: {id}', { id: r.id }),
          '',
          t('Betroffenes Produkt: {produkt}', { produkt: r.produkt }),
          r.cve
            ? t('Schwachstelle: {cve}', { cve: r.cve }) + (f?.kev ? t(' (aktiv ausgenutzt laut CISA KEV)') : '')
            : t('Anlass: {anlass}', { anlass: r.anlass }),
          t('Erkannt am: {zeit}', { zeit: r.erkannt.toLocaleString(locale()) }),
          '',
          ...(f
            ? [
                t('Beschreibung: {titel}. {text}', { titel: f.titel, text: f.beschreibung }),
                t('Betroffene Komponente laut SBOM: {komponente} {version} in {assets}.', { komponente: f.komponente, version: f.version, assets: f.assets.join(', ') }),
                t('Sofortmaßnahmen: betroffene Funktion eingeschränkt, Kunden per Sicherheitshinweis (CSAF) informiert.'),
                t('Korrektur: Update auf {komponente} {fix}, Release innerhalb von 48 Stunden geplant.', { komponente: f.komponente, fix: f.fixVersion ?? t('(Fix ausstehend)') }),
              ]
            : [t('Beschreibung und Auswirkung: siehe Vorfallbericht im Anhang.')]),
          '',
          t('Kontakt: Security-Team {org}', { org: this.store.org().name }),
        ].join('\n'),
      );
      this.drafting.set(false);
    }, 1100);
  }

  protected send(r: Report) {
    this.store.sendStage(r.id, this.activeIndex(r));
    this.text.set('');
    this.checked = false;
  }
}
