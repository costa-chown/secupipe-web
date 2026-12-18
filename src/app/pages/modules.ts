import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '../core/data/store.service';
import { Channel, ChannelArt, FixModus, JiraConfig, Module, Supplier } from '../core/data/models';
import { DEPLOYMENT, MODULES } from '../core/data/api-config';
import { DatumPipe, SpIcon, SpStatus, SpPager, paged } from '../shared/ui/ui';
import { SpModuleOff } from '../shared/ui/ui';
import { TPipe, t } from '../core/i18n/i18n';

const HEAD = 'mb-6 flex flex-wrap items-end justify-between gap-4';

/* ---------------- Kundenprojekte (Modul C) ---------------- */
@Component({
  selector: 'sp-projects',
  imports: [SpModuleOff, SpStatus, SpIcon, DatumPipe, TPipe, SpPager],
  template: `
    @if (!store.loading() && !store.has('kundenprojekte')) {
      <sp-module-off label="Kundenprojekte" />
    } @else {
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Kundenprojekte' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Pro Release ein Lieferpaket aus SBOM, VEX, Scan-Bericht und Signatur für den Kunden' | t }}</p>
      </div>
    </div>
    <div class="card overflow-hidden"><div class="overflow-x-auto">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Kunde · Projekt' | t }}</th><th class="th">{{ 'Letztes Release' | t }}</th><th class="th">{{ 'Wartung bis' | t }}</th><th class="th">{{ 'Offene Befunde' | t }}</th><th class="th">{{ 'Lieferpaket' | t }}</th><th class="th pe-5"></th></tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (p of pgProjects.rows(); track p.id) {
            <tr>
              <td class="td ps-5"><span class="font-medium text-gray-800 dark:text-white/90">{{ p.kunde }}</span><span class="block text-theme-xs text-gray-500">{{ p.projekt }}</span></td>
              <td class="td"><span class="font-mono">{{ p.letzterRelease }}</span><span class="block text-theme-xs text-gray-500">{{ p.releaseDatum | datum }}</span></td>
              <td class="td whitespace-nowrap" [class.text-warning-700]="expiring(p.wartungBis)" [class.font-medium]="expiring(p.wartungBis)">{{ p.wartungBis | datum }}</td>
              <td class="td" [class.font-semibold]="p.offene > 0">{{ p.offene }}</td>
              <td class="td"><sp-status [label]="label[p.paket] | t" [tone]="p.paket === 'ausgeliefert' ? 'green' : p.paket === 'bereit' ? 'blue' : 'amber'" /></td>
              <td class="td pe-5 text-end">
                @if (p.paket !== 'ausgeliefert') {
                  <button type="button" class="btn btn-outline btn-sm" [disabled]="p.paket === 'unvollstaendig'" (click)="store.deliverProject(p.id)" [attr.title]="p.paket === 'unvollstaendig' ? ('VEX-Bewertungen fehlen noch' | t) : null">
                    <sp-icon name="send" size="15" />{{ 'Ausliefern' | t }}
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div><sp-pager [p]="pgProjects" />
    </div>
    <p class="mt-3 text-theme-xs text-gray-500">{{ 'Unvollständige Pakete brauchen noch VEX-Bewertungen zu offenen Befunden. Der Kunde sieht ausgelieferte Pakete im Kundenportal.' | t }}</p>
    }
  `,
})
export class Projects {
  protected pgProjects = paged(computed(() => this.store.projects()));
  protected store = inject(Store);
  protected label = { bereit: 'bereit', unvollstaendig: 'unvollständig', ausgeliefert: 'ausgeliefert' };
  protected expiring = (d: Date) => d.getTime() - Date.now() < 90 * 86_400_000;
}

/* ---------------- Lieferanten (Modul D) ---------------- */
@Component({
  selector: 'sp-suppliers',
  imports: [SpModuleOff, SpStatus, SpIcon, DatumPipe, TPipe, SpPager],
  template: `
    @if (!store.loading() && !store.has('lieferanten')) {
      <sp-module-off label="Lieferanten" />
    } @else {
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Lieferanten' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Nachweise von Lieferanten einfordern und eingekaufte Software laufend überwachen (NIS2 Art. 21, DORA)' | t }}</p>
      </div>
      <button type="button" class="btn btn-primary">{{ 'Lieferant einladen' | t }}</button>
    </div>
    <div class="card overflow-hidden"><div class="overflow-x-auto">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Lieferant' | t }}</th><th class="th">{{ 'Kategorie' | t }}</th><th class="th">SBOM</th><th class="th">{{ 'Offene Befunde' | t }}</th><th class="th">{{ 'Fragebogen' | t }}</th><th class="th">{{ 'Bewertung' | t }}</th><th class="th pe-5"></th></tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (s of pgSuppliers.rows(); track s.id) {
            <tr>
              <td class="td ps-5">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ s.name }}</span>
                @if (s.dora) { <span class="ms-2 rounded bg-gray-100 px-1.5 py-0.5 text-theme-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">DORA</span> }
                <span class="block text-theme-xs text-gray-500">{{ s.produkt }}</span>
              </td>
              <td class="td">{{ s.kategorie | t }}</td>
              <td class="td">
                <sp-status [label]="s.sbom | t" [tone]="s.sbom === 'aktuell' ? 'green' : s.sbom === 'veraltet' ? 'amber' : 'red'" />
                @if (s.letzteLieferung) { <span class="mt-1 block text-theme-xs text-gray-500">{{ s.letzteLieferung | datum }}</span> }
              </td>
              <td class="td" [class.font-semibold]="s.offene > 0">{{ s.offene }}</td>
              <td class="td">{{ s.fragebogen | t }}</td>
              <td class="td"><sp-status [label]="ampel[s.ampel] | t" [tone]="s.ampel === 'gruen' ? 'green' : s.ampel === 'gelb' ? 'amber' : 'red'" [strong]="s.ampel === 'rot'" /></td>
              <td class="td pe-5 text-end">
                @if (needs(s)) {
                  <button type="button" class="btn btn-outline btn-sm" (click)="store.requestEvidence(s.id)">{{ 'Nachweise anfordern' | t }}</button>
                } @else if (s.fragebogen === 'angefordert') {
                  <span class="inline-flex items-center gap-1 text-theme-xs text-gray-500"><sp-icon name="check" size="14" />{{ 'angefordert' | t }}</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div><sp-pager [p]="pgSuppliers" />
    </div>
    }
  `,
})
export class Suppliers {
  protected pgSuppliers = paged(computed(() => this.store.suppliers()));
  protected store = inject(Store);
  protected ampel = { gruen: 'unkritisch', gelb: 'beobachten', rot: 'handeln' };
  protected needs = (s: Supplier) => s.fragebogen !== 'angefordert' && (s.sbom !== 'aktuell' || s.fragebogen === 'offen');
}

/* ---------------- Einstellungen ---------------- */
const KANAL_NAME: Partial<Record<ChannelArt, string>> = {
  slack: 'Slack', teams: 'Microsoft Teams', mattermost: 'Mattermost', discord: 'Discord', matrix: 'Matrix', telegram: 'Telegram', webhook: 'Webhook', email: 'E-Mail',
};

@Component({
  selector: 'sp-settings',
  imports: [FormsModule, TPipe, SpIcon, RouterLink],
  template: `
    <div class="${HEAD}">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Einstellungen' | t }}</h1>
        <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Module, Fix-PRs, Anbindungen und Betrieb' | t }}</p>
      </div>
    </div>
    <section class="card mb-6 p-5 md:p-6">
      <div class="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Module' | t }}</h2>
          <p class="text-theme-sm text-gray-500">{{ 'Der Kern ist immer aktiv: Schwachstellen, SBOMs, Policies, Anforderungen, Nachweise und Protokoll. Beim Abschalten bleiben Daten erhalten.' | t }}</p>
        </div>
        @if (store.busy()) { <span class="text-theme-sm text-gray-500" role="status">{{ 'Wird gespeichert …' | t }}</span> }
      </div>
      <ul class="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        @for (m of modules; track m.id) {
          <li class="flex items-start justify-between gap-4 rounded-xl border p-4" [class]="store.has(m.id) ? 'border-brand-200 bg-brand-25 dark:border-brand-500/30 dark:bg-brand-500/10' : 'border-gray-200 dark:border-gray-800'">
            <div>
              <p class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ m.label | t }}</p>
              <p class="mt-0.5 text-theme-xs text-gray-600 dark:text-gray-400">{{ m.beschreibung | t }}</p>
              <p class="mt-1 text-theme-xs text-gray-500">{{ 'Für {fuer}' | t: { fuer: (m.fuer | t) } }}</p>
            </div>
            <button
              type="button"
              role="switch"
              [attr.aria-checked]="store.has(m.id)"
              [attr.aria-label]="'{label} freigeschaltet' | t: { label: (m.label | t) }"
              [disabled]="store.busy()"
              class="relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60"
              [class]="store.has(m.id) ? 'bg-brand-500' : 'bg-gray-200 dark:bg-white/10'"
              (click)="toggleModule(m.id)"
            >
              <span class="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-theme-sm transition-transform duration-200" [class.translate-x-5]="store.has(m.id)"></span>
            </button>
          </li>
        }
      </ul>
    </section>

    <section class="card mb-6 p-5 md:p-6" aria-labelledby="fix-h">
      <div class="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="fix-h" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Fix-PRs' | t }}</h2>
          <p class="max-w-3xl text-theme-sm text-gray-500">{{ 'Wie die Pipeline (secupipe-autofix) Schwachstellen behebt. Alles läuft auf eurem CI-Runner; gemergt wird nie automatisch, VEX-Vorschläge gelten erst nach Freigabe.' | t }}</p>
        </div>
        @if (fixSaving()) { <span class="text-theme-sm text-gray-500" role="status">{{ 'Wird gespeichert …' | t }}</span> }
        @else if (fixSaved()) { <span class="text-theme-sm text-success-600 dark:text-success-500" role="status">{{ 'Gespeichert' | t }}</span> }
      </div>
      <div class="grid gap-3 lg:grid-cols-3" role="radiogroup" [attr.aria-label]="'Fix-Modus' | t">
        @for (m of fixModi; track m.id) {
          @let gesperrt = m.ki && !store.has('ki');
          <label class="flex items-start gap-3 rounded-xl border p-4"
            [class]="wirksamerFix() === m.id ? 'border-brand-300 bg-brand-25 dark:border-brand-500/40 dark:bg-brand-500/10' : 'border-gray-200 dark:border-gray-800'"
            [class.cursor-pointer]="store.isAdmin() && !gesperrt" [class.opacity-60]="gesperrt">
            <input type="radio" name="fixModus" class="mt-1 accent-brand-500" [value]="m.id" [checked]="wirksamerFix() === m.id"
              [disabled]="!store.isAdmin() || gesperrt || fixSaving()" (change)="setFix(m.id)" />
            <span>
              <span class="flex items-center gap-1.5 text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                @if (m.ki) { <sp-icon name="sparkles" size="14" /> }{{ m.label | t }}
              </span>
              <span class="mt-0.5 block text-theme-xs text-gray-600 dark:text-gray-400">{{ m.desc | t }}</span>
              @if (gesperrt) { <span class="mt-1 block text-theme-xs text-gray-500">{{ 'Braucht das Modul KI-Assistenz.' | t }}</span> }
            </span>
          </label>
        }
      </div>
      @if (fixError()) { <p class="mt-3 text-theme-sm text-error-600 dark:text-error-400" role="alert">{{ fixError() }}</p> }
      <p class="mt-3 text-theme-xs text-gray-500">
        {{ 'Für die KI-Stufen hinterlegt ihr in der Pipeline einen eigenen Schlüssel (ANTHROPIC_API_KEY oder Bedrock/Vertex in der EU).' | t }}
        <a class="text-brand-500 hover:underline" routerLink="/pipelines" fragment="autofix">{{ 'Pipeline einrichten' | t }}</a>
        @if (!store.isAdmin()) { · {{ 'Nur Administratoren können den Modus ändern.' | t }} }
      </p>
    </section>

    <div class="grid gap-6 xl:grid-cols-2">
      <section class="card p-5 md:p-6" aria-labelledby="int-h">
        <h2 id="int-h" class="mb-1 text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Anbindungen' | t }}</h2>
        <p class="mb-3 text-theme-sm text-gray-500">{{ 'Echter Stand; eingerichtet wird auf den verlinkten Seiten.' | t }}</p>
        <ul class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (i of anbindungen(); track i.name) {
            <li class="flex items-center justify-between gap-3 py-3">
              <div class="min-w-0">
                <p class="flex items-center gap-2 text-theme-sm font-medium text-gray-800 dark:text-white/90">
                  <span class="size-2 shrink-0 rounded-full" [class]="i.zustand === 'ok' ? 'bg-success-500' : i.zustand === 'fehler' ? 'bg-error-500' : 'bg-gray-300 dark:bg-gray-600'" aria-hidden="true"></span>
                  {{ i.name | t }}
                </p>
                <p class="text-theme-xs" [class]="i.zustand === 'fehler' ? 'text-error-600 dark:text-error-400' : 'text-gray-500'">{{ i.text }}</p>
              </div>
              <a class="btn btn-outline btn-sm shrink-0" [routerLink]="i.link" [fragment]="i.fragment">{{ (i.zustand === 'aus' ? 'Einrichten' : 'Verwalten') | t }}</a>
            </li>
          } @empty {
            <li class="py-3 text-theme-sm text-gray-500">{{ anbindungenFehler() ?? ('Wird geladen …' | t) }}</li>
          }
        </ul>
      </section>
      <section class="card p-5 md:p-6" aria-labelledby="betrieb-h">
        <h2 id="betrieb-h" class="mb-4 text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Betrieb' | t }}</h2>
        <dl class="grid grid-cols-[160px_1fr] gap-y-2 text-theme-sm">
          <dt class="text-gray-500">{{ 'Hosting' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ (selfHosted ? 'selbst betrieben' : 'Hetzner, Rechenzentrum Falkenstein (Deutschland)') | t }}</dd>
          <dt class="text-gray-500">{{ 'Schwachstellen-Daten' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ 'OSV (mit GitHub Advisories), FIRST EPSS, CISA KEV' | t }}</dd>
          <dt class="text-gray-500">{{ 'Neuprüfung der SBOMs' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ (selfHosted ? 'laut Einstellung SECUPIPE_RESCAN' : 'Free alle 6 h, Team alle 3 h, Enterprise alle 5 min') | t }}</dd>
          <dt class="text-gray-500">{{ 'KI-Agent für Fixes' | t }}</dt><dd class="text-gray-800 dark:text-white/90">{{ 'läuft in eurer Pipeline mit eurem Schlüssel (siehe Fix-PRs)' | t }}</dd>
        </dl>
      </section>
    </div>
  `,
})
export class Settings {
  protected readonly selfHosted = DEPLOYMENT === 'self';
  protected store = inject(Store);
  protected modules = MODULES;
  protected fixModi: { id: FixModus; label: string; desc: string; ki: boolean }[] = [
    { id: 'update', label: 'Nur Versions-Update', desc: 'Paket auf die gefixte Version heben, Build und Tests laufen lassen. Bricht etwas, entsteht ein PR-Entwurf mit Protokoll. Ohne KI.', ki: false },
    { id: 'update_ki', label: 'Update, KI bei Fehlern', desc: 'Wie oben; bricht das Update Build oder Tests, passt ein KI-Agent den Code an. Kosten nur im Fehlerfall.', ki: true },
    { id: 'agent', label: 'KI-Agent zuerst', desc: 'Der Agent prüft jeden Auftrag: wo das Paket genutzt wird, ob die Lücke erreichbar ist, passt den Code an und fasst im PR zusammen. Ist das Update nicht sinnvoll machbar und die Lücke nicht erreichbar, schlägt er »nicht betroffen« als VEX-Bewertung vor.', ki: true },
  ];
  protected fixModus = signal<FixModus | null>(null);
  /** ohne Modul KI gilt immer »nur Update«, egal was gespeichert ist */
  protected wirksamerFix = computed(() => (this.store.has('ki') ? this.fixModus() : this.fixModus() && 'update'));
  protected fixSaving = signal(false);
  protected fixSaved = signal(false);
  protected fixError = signal<string | null>(null);
  constructor() {
    this.store.getFixModus().then((r) => this.fixModus.set(r.modus), () => undefined);
    this.ladeAnbindungen();
  }
  protected async setFix(m: FixModus) {
    const vorher = this.fixModus();
    this.fixModus.set(m);
    this.fixSaving.set(true);
    this.fixSaved.set(false);
    this.fixError.set(null);
    try {
      this.fixModus.set(await this.store.setFixModus(m));
      this.fixSaved.set(true);
      setTimeout(() => this.fixSaved.set(false), 2500);
    } catch (err) {
      this.fixModus.set(vorher);
      this.fixError.set((err as Error).message);
    } finally {
      this.fixSaving.set(false);
    }
  }
  protected toggleModule(id: Module) {
    const cur = this.store.modules();
    this.store.setModules(cur.includes(id) ? cur.filter((m) => m !== id) : [...cur, id]);
  }
  /** Echter Stand der Anbindungen: Pipeline-Tokens, Jira, Alarm-Kanäle */
  protected anbindungen = signal<{ name: string; text: string; zustand: 'ok' | 'aus' | 'fehler'; link: string; fragment?: string }[]>([]);
  protected anbindungenFehler = signal<string | null>(null);
  private async ladeAnbindungen() {
    try {
      const [tokens, jira, kanaele] = await Promise.all([
        this.store.listCITokens(),
        this.store.getJira().catch(() => ({ verbunden: false }) as JiraConfig),
        this.store.listChannels().catch(() => [] as Channel[]),
      ]);
      const zuletzt = tokens.map((x) => x.zuletztGenutzt?.getTime() ?? 0).reduce((a, b) => Math.max(a, b), 0);
      const aktiv = kanaele.filter((k) => k.aktiv);
      const fehler = aktiv.filter((k) => k.letzterFehler);
      const arten = [...new Set(aktiv.map((k) => KANAL_NAME[k.art] ?? k.art))].join(', ');
      this.anbindungen.set([
        {
          name: 'CI/CD-Pipelines (GitHub, GitLab, Jenkins, Azure)',
          zustand: tokens.length ? 'ok' : 'aus',
          text: tokens.length
            ? t('{n} aktive Pipeline-Tokens', { n: tokens.length }) + (zuletzt ? ' · ' + t('zuletzt genutzt {d}', { d: new Date(zuletzt).toLocaleString() }) : ' · ' + t('noch nie genutzt'))
            : t('Kein Pipeline-Token angelegt'),
          link: '/pipelines',
        },
        {
          name: 'Fix-PRs (secupipe-autofix)',
          zustand: tokens.length ? 'ok' : 'aus',
          text: tokens.length ? t('nutzt die Pipeline-Tokens; Modus siehe oben') : t('braucht ein Pipeline-Token'),
          link: '/pipelines',
          fragment: 'autofix',
        },
        {
          name: 'Jira',
          zustand: jira.verbunden ? 'ok' : 'aus',
          text: jira.verbunden ? t('verbunden mit {url}, Projekt {p}', { url: jira.url ?? '', p: jira.projekt ?? '' }) : t('nicht verbunden'),
          link: '/integrationen',
        },
        {
          name: 'Alarme (Slack, Teams, Mattermost, Discord, Matrix, Telegram, Webhook)',
          zustand: fehler.length ? 'fehler' : aktiv.length ? 'ok' : 'aus',
          text: fehler.length
            ? t('{n} Kanäle mit Zustellfehler', { n: fehler.length })
            : aktiv.length
              ? t('{n} aktive Kanäle: {arten}', { n: aktiv.length, arten })
              : t('kein Kanal eingerichtet'),
          link: '/integrationen',
        },
      ]);
    } catch (err) {
      this.anbindungenFehler.set((err as Error).message);
    }
  }
}
