import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '../core/data/store.service';
import { API_URL } from '../core/data/api-config';
import { TPipe, t } from '../core/i18n/i18n';
import { DatumPipe, SpIcon } from '../shared/ui/ui';

/** Scanner, die SBOMs im Format CycloneDX oder SPDX (JSON) erzeugen. */
interface Scanner {
  id: string;
  name: string;
  format: string;
  fuer: string; // Ökosysteme
  datei: string; // erzeugte Datei
  befehl: string; // Befehl in der Pipeline
  setup?: { github?: string; gitlab?: string; shell?: string }; // Installation, falls nötig
  github?: string; // fertige GitHub Action statt Befehl
}

const SYFT_INSTALL = 'curl -sSfL https://raw.githubusercontent.com/anchore/syft/main/install.sh | sh -s -- -b /usr/local/bin';
const TRIVY_INSTALL = 'curl -sSfL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh | sh -s -- -b /usr/local/bin';

const SCANNERS: Scanner[] = [
  {
    id: 'syft', name: 'Syft', format: 'CycloneDX, SPDX', fuer: 'Quellcode, Container-Images, Dateisysteme; nahezu alle Sprachen',
    datei: 'sbom.cdx.json', befehl: 'syft dir:. -o cyclonedx-json=sbom.cdx.json',
    setup: { gitlab: SYFT_INSTALL, shell: SYFT_INSTALL },
    github: `- uses: anchore/sbom-action@v0\n        with:\n          path: .\n          format: cyclonedx-json\n          output-file: sbom.cdx.json\n          upload-artifact: false`,
  },
  {
    id: 'syft-image', name: 'Syft (Container-Image)', format: 'CycloneDX, SPDX', fuer: 'gebaute Container-Images inklusive Betriebssystempakete',
    datei: 'sbom.cdx.json', befehl: 'syft registry.example.com/team/app:1.0 -o cyclonedx-json=sbom.cdx.json',
    setup: { gitlab: SYFT_INSTALL, shell: SYFT_INSTALL },
    github: `- uses: anchore/sbom-action@v0\n        with:\n          image: ghcr.io/\${{ github.repository }}:\${{ github.sha }}\n          format: cyclonedx-json\n          output-file: sbom.cdx.json\n          upload-artifact: false`,
  },
  {
    id: 'trivy', name: 'Trivy', format: 'CycloneDX, SPDX', fuer: 'Quellcode, Container-Images, Kubernetes',
    datei: 'sbom.cdx.json', befehl: 'trivy fs --format cyclonedx --output sbom.cdx.json .',
    setup: { github: TRIVY_INSTALL, gitlab: TRIVY_INSTALL, shell: TRIVY_INSTALL },
  },
  {
    id: 'cdxgen', name: 'cdxgen', format: 'CycloneDX', fuer: 'über 20 Sprachen, Monorepos, Container',
    datei: 'sbom.cdx.json', befehl: 'npx --yes @cyclonedx/cdxgen -r -o sbom.cdx.json .',
  },
  {
    id: 'maven', name: 'CycloneDX Maven Plugin', format: 'CycloneDX', fuer: 'Java (Maven)',
    datei: 'target/bom.json', befehl: 'mvn -B org.cyclonedx:cyclonedx-maven-plugin:makeAggregateBom -DoutputFormat=json',
  },
  {
    id: 'gradle', name: 'CycloneDX Gradle Plugin', format: 'CycloneDX', fuer: 'Java, Kotlin (Gradle; Plugin org.cyclonedx.bom eintragen)',
    datei: 'build/reports/bom.json', befehl: './gradlew cyclonedxBom',
  },
  {
    id: 'npm', name: 'CycloneDX npm', format: 'CycloneDX', fuer: 'JavaScript, TypeScript (npm)',
    datei: 'sbom.cdx.json', befehl: 'npx --yes @cyclonedx/cyclonedx-npm --output-file sbom.cdx.json',
  },
  {
    id: 'gomod', name: 'CycloneDX Go', format: 'CycloneDX', fuer: 'Go-Module',
    datei: 'sbom.cdx.json', befehl: 'go run github.com/CycloneDX/cyclonedx-gomod/cmd/cyclonedx-gomod@latest mod -json -output sbom.cdx.json',
  },
  {
    id: 'python', name: 'CycloneDX Python', format: 'CycloneDX', fuer: 'Python (pip, Poetry, Pipenv)',
    datei: 'sbom.cdx.json', befehl: 'pipx run cyclonedx-bom environment -o sbom.cdx.json',
  },
  {
    id: 'sbomtool', name: 'Microsoft SBOM Tool', format: 'SPDX', fuer: '.NET, npm, Python, Go und weitere',
    datei: '_manifest/spdx_2.2/manifest.spdx.json',
    befehl: 'sbom-tool generate -b . -bc . -pn app -pv 1.0.0 -ps example -nsb https://example.com',
  },
  {
    id: 'scout', name: 'Docker Scout', format: 'SPDX, CycloneDX', fuer: 'Container-Images',
    datei: 'sbom.spdx.json', befehl: 'docker scout sbom --format spdx --output sbom.spdx.json registry.example.com/team/app:1.0',
  },
];

type Ci = 'github' | 'gitlab' | 'jenkins' | 'azure' | 'shell';

@Component({
  selector: 'sp-pipelines',
  imports: [FormsModule, RouterLink, TPipe, DatumPipe, SpIcon],
  template: `
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Pipelines' | t }}</h1>
        <p class="mt-1 max-w-3xl text-theme-sm text-gray-500 dark:text-gray-400">{{ 'SBOMs automatisch aus CI/CD hochladen. Jeder Upload wird sofort mit der Schwachstellendatenbank abgeglichen; auf Wunsch stoppt die Pipeline bei offenen kritischen Lücken.' | t }}</p>
      </div>
      <a routerLink="/sboms" class="btn btn-outline">{{ 'Hochgeladene SBOMs' | t }}</a>
    </div>

    <div class="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
      <!-- Tokens -->
      <section class="card min-w-0 p-5 md:p-6" aria-labelledby="tok-h">
        <h2 id="tok-h" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Pipeline-Tokens' | t }}</h2>
        <p class="mt-1 text-theme-sm text-gray-500">{{ 'Ein Token pro CI-System. Es darf nur SBOMs hochladen und sieht keine anderen Daten. Lege es dort als geheime Variable SECUPIPE_TOKEN an.' | t }}</p>

        @if (created(); as c) {
          <div class="mt-4 rounded-xl border border-success-200 bg-success-25 p-4 dark:border-success-500/30 dark:bg-success-500/10" role="status">
            <p class="text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ 'Token für »{name}« erzeugt. Kopiere es jetzt, es wird nur einmal angezeigt.' | t: { name: c.name } }}</p>
            <p class="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">{{ secretHint() | t }}</p>
            <div class="mt-3 flex gap-2">
              <code class="min-w-0 flex-1 truncate rounded-lg bg-white px-3 py-2.5 font-mono text-theme-xs text-gray-800 select-all dark:bg-gray-900 dark:text-white/90">{{ c.token }}</code>
              <button type="button" class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:text-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300" (click)="copy(c.token, 'token')" [attr.aria-label]="(copied() === 'token' ? 'Kopiert' : 'In die Zwischenablage kopieren') | t" [title]="(copied() === 'token' ? 'Kopiert' : 'In die Zwischenablage kopieren') | t">
                <sp-icon [name]="copied() === 'token' ? 'check' : 'copy'" size="18" />
              </button>
            </div>
            <button type="button" class="mt-3 text-theme-xs text-gray-500 hover:text-gray-800 dark:hover:text-white/90" (click)="created.set(null)">{{ 'Ausblenden' | t }}</button>
          </div>
        }

        @if (store.isAdmin()) {
          <form class="mt-4 flex gap-2" (submit)="$event.preventDefault(); create()">
            <input #nameInput class="field min-w-0 flex-1" [class.border-error-500]="nameMissing()" [ngModel]="name()" (ngModelChange)="name.set($event); nameMissing.set(false)" name="name" maxlength="80" [placeholder]="'Name, z. B. GitHub Actions' | t" [attr.aria-label]="'Name des Tokens' | t" [attr.aria-invalid]="nameMissing()" />
            <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ 'Token erzeugen' | t }}</button>
          </form>
          @if (nameMissing()) {
            <p class="mt-2 text-theme-sm text-error-600 dark:text-error-400" role="alert">{{ 'Bitte zuerst einen Namen eingeben, z. B. das CI-System.' | t }}</p>
          }
        } @else {
          <p class="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-theme-sm text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">{{ 'Tokens legen Administratoren an.' | t }}</p>
        }
        @if (error()) {
          <p class="mt-3 rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ error() | t }}</p>
        }

        <ul class="mt-5 divide-y divide-gray-100 dark:divide-gray-800">
          @for (k of tokens(); track k.id) {
            <li class="flex items-center justify-between gap-3 py-3">
              <span class="min-w-0">
                <span class="block truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ k.name }}</span>
                <span class="block font-mono text-theme-xs text-gray-500">{{ k.prefix }}… · {{ 'angelegt' | t }} {{ k.erstellt | datum }} · {{ k.zuletztGenutzt ? (('zuletzt genutzt' | t) + ' ' + (k.zuletztGenutzt | datum: 'zeit')) : ('noch nicht genutzt' | t) }}</span>
              </span>
              @if (store.isAdmin()) {
                <button type="button" class="btn btn-outline btn-sm shrink-0" (click)="revoke(k.id, k.name)">{{ 'Widerrufen' | t }}</button>
              }
            </li>
          } @empty {
            <li class="py-6 text-center text-theme-sm text-gray-500">{{ 'Noch kein Pipeline-Token.' | t }}</li>
          }
        </ul>
      </section>

      <!-- Einbindung -->
      <section class="card min-w-0 p-5 md:p-6" aria-labelledby="ci-h">
        <h2 id="ci-h" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'In die Pipeline einbauen' | t }}</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-3">
          <label class="block">
            <span class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'CI-System' | t }}</span>
            <select class="field w-full" [ngModel]="ci()" (ngModelChange)="ci.set($event)" name="ci">
              @for (c of cis; track c.id) { <option [value]="c.id">{{ c.label | t }}</option> }
            </select>
          </label>
          <label class="block">
            <span class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Scanner' | t }}</span>
            <select class="field w-full" [ngModel]="scannerId()" (ngModelChange)="scannerId.set($event)" name="scanner">
              @for (s of scanners; track s.id) { <option [value]="s.id">{{ s.name | t }}</option> }
            </select>
          </label>
          <label class="block">
            <span class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Pipeline stoppen ab' | t }}</span>
            <select class="field w-full" [ngModel]="failOn()" (ngModelChange)="failOn.set($event)" name="failOn">
              <option value="">{{ 'nie (nur melden)' | t }}</option>
              <option value="kritisch">{{ 'kritisch' | t }}</option>
              <option value="hoch">{{ 'hoch' | t }}</option>
              <option value="mittel">{{ 'mittel' | t }}</option>
            </select>
          </label>
        </div>
        <div class="relative mt-4">
          <pre class="max-h-[420px] overflow-auto rounded-xl bg-gray-900 p-4 font-mono text-theme-xs leading-relaxed text-gray-100 dark:bg-black/40"><code>{{ snippet() }}</code></pre>
          <button type="button" class="absolute end-3 top-3 rounded-md bg-white/10 px-2.5 py-1 text-theme-xs text-white hover:bg-white/20" (click)="copy(snippet(), 'snippet')">{{ (copied() === 'snippet' ? 'Kopiert' : 'Kopieren') | t }}</button>
        </div>
        <p class="mt-3 text-theme-xs text-gray-500">{{ 'Name und Version des Assets kommen aus der Pipeline. Mit »produkt=ID« ordnest du die SBOM direkt einer Produktversion zu. Antwortet Secupipe mit 422, wurde die Freigabe-Schwelle überschritten und der Schritt schlägt fehl.' | t }}</p>
        <p class="mt-1 text-theme-xs text-gray-500">{{ 'Commit, Branch und die Links zu Commit und Pipeline-Lauf (commit, ref, commit_url, run_url) sind optional und erscheinen in der Detailansicht der SBOM.' | t }}</p>
      </section>
    </div>

    <!-- Automatische Fix-PRs -->
    <section id="autofix" class="card mt-6 min-w-0 p-5 md:p-6" aria-labelledby="af-h">
      <h2 id="af-h" class="flex items-center gap-2 text-base font-semibold text-gray-800 dark:text-white/90"><sp-icon name="sparkles" size="18" />{{ 'Fix-PRs automatisch erstellen' | t }}</h2>
      <p class="mt-1 max-w-3xl text-theme-sm text-gray-500">
        {{ 'Ein Container-Job in deiner Pipeline holt die Fix-Aufträge ab, hebt die betroffenen Pakete auf die gefixte Version, lässt Build und Tests laufen und öffnet je Paket einen Pull Request. Schlägt das fehl, passt optional ein KI-Agent den Code an. Alles läuft auf deinem Runner: Secupipe bekommt keinen Quellcode, nur Status und PR-Link.' | t }}
      </p>
      <div class="mt-4 grid gap-4 sm:grid-cols-3">
        <label class="block">
          <span class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'CI-System' | t }}</span>
          <select class="field w-full" [ngModel]="ci()" (ngModelChange)="ci.set($event)" name="ci2">
            @for (c of cis; track c.id) { <option [value]="c.id">{{ c.label | t }}</option> }
          </select>
        </label>
        <label class="block">
          <span class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Automatisch beheben ab' | t }}</span>
          <select class="field w-full" [ngModel]="fixAuto()" (ngModelChange)="fixAuto.set($event)" name="fixAuto">
            <option value="">{{ 'nur angeforderte (Knopf »Fix-PR erstellen«)' | t }}</option>
            <option value="kritisch">{{ 'kritisch' | t }}</option>
            <option value="hoch">{{ 'hoch' | t }}</option>
            <option value="mittel">{{ 'mittel' | t }}</option>
          </select>
        </label>
        <label class="flex items-end gap-2 pb-2.5 text-theme-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" class="size-4 accent-brand-500" [ngModel]="fixKi()" (ngModelChange)="fixKi.set($event)" name="fixKi" />
          {{ 'KI-Agent bei Build- oder Testfehlern' | t }}
        </label>
      </div>
      <div class="relative mt-4">
        <pre class="max-h-[420px] overflow-auto rounded-xl bg-gray-900 p-4 font-mono text-theme-xs leading-relaxed text-gray-100 dark:bg-black/40"><code>{{ fixSnippet() }}</code></pre>
        <button type="button" class="absolute end-3 top-3 rounded-md bg-white/10 px-2.5 py-1 text-theme-xs text-white hover:bg-white/20" (click)="copy(fixSnippet(), 'fix')">{{ (copied() === 'fix' ? 'Kopiert' : 'Kopieren') | t }}</button>
      </div>
      <ul class="mt-3 list-disc space-y-1 ps-5 text-theme-xs text-gray-500">
        <li>{{ 'REPO muss genauso heißen wie »pipeline=…« beim SBOM-Upload, damit Secupipe die Befunde dem Repository zuordnet.' | t }}</li>
        <li>{{ fixHint() | t }}</li>
        @if (fixKi()) {
          <li>{{ 'Der KI-Agent (Claude Code) braucht das Modul KI und einen eigenen Schlüssel als Secret ANTHROPIC_API_KEY. Alternativ Amazon Bedrock oder Google Vertex in einer EU-Region (CLAUDE_CODE_USE_BEDROCK bzw. CLAUDE_CODE_USE_VERTEX). Kosten je Lauf begrenzt KI_BUDGET_USD (Standard 5 USD).' | t }}</li>
        }
        <li>{{ 'Unterstützt: npm, Go und feste Versionen in requirements.txt; andere Ökosysteme mit dem KI-Agenten. Gemergt wird nie automatisch.' | t }}</li>
      </ul>
    </section>

    <!-- KI-Code-Scan -->
    <section id="codescan" class="card mt-6 min-w-0 p-5 md:p-6" aria-labelledby="cs-h">
      <h2 id="cs-h" class="flex items-center gap-2 text-base font-semibold text-gray-800 dark:text-white/90"><sp-icon name="sparkles" size="18" />{{ 'Eigenen Code mit KI prüfen' | t }}</h2>
      <p class="mt-1 max-w-3xl text-theme-sm text-gray-500">
        {{ 'Ein KI-Agent prüft in deiner Pipeline den eigenen Quellcode auf Schwachstellen, etwa Injection, fehlende Rechteprüfung oder fest eingetragene Geheimnisse. Ein zweiter Durchgang prüft jeden Befund nach und streicht Fehlalarme. Die Befunde erscheinen unter Schwachstellen, mit Frist, VEX-Bewertung, Alarm und Jira. Alles läuft auf deinem Runner: Secupipe bekommt keinen Quellcode, nur Datei, Zeile, CWE und Beschreibung.' | t }}
      </p>
      @if (!store.has('ki')) {
        <p class="mt-3 rounded-lg bg-warning-50 px-3 py-2 text-theme-sm text-warning-700 dark:bg-warning-500/15 dark:text-warning-400">
          {{ 'Der Code-Scan gehört zum Modul KI.' | t }} @if (store.isAdmin()) { <a class="underline" routerLink="/einstellungen">{{ 'Modul buchen' | t }}</a> }
        </p>
      }
      <div class="mt-4 grid gap-4 sm:grid-cols-3">
        <label class="block">
          <span class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'CI-System' | t }}</span>
          <select class="field w-full" [ngModel]="ci()" (ngModelChange)="ci.set($event)" name="ci3">
            @for (c of cis; track c.id) { <option [value]="c.id">{{ c.label | t }}</option> }
          </select>
        </label>
        <label class="block">
          <span class="mb-1.5 block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Pipeline schlägt fehl ab' | t }}</span>
          <select class="field w-full" [ngModel]="codeFail()" (ngModelChange)="codeFail.set($event)" name="codeFail">
            <option value="">{{ 'nie (nur melden)' | t }}</option>
            <option value="kritisch">{{ 'kritisch' | t }}</option>
            <option value="hoch">{{ 'hoch' | t }}</option>
            <option value="mittel">{{ 'mittel' | t }}</option>
          </select>
        </label>
      </div>
      <div class="relative mt-4">
        <pre class="max-h-[420px] overflow-auto rounded-xl bg-gray-900 p-4 font-mono text-theme-xs leading-relaxed text-gray-100 dark:bg-black/40"><code>{{ codeSnippet() }}</code></pre>
        <button type="button" class="absolute end-3 top-3 rounded-md bg-white/10 px-2.5 py-1 text-theme-xs text-white hover:bg-white/20" (click)="copy(codeSnippet(), 'code')">{{ (copied() === 'code' ? 'Kopiert' : 'Kopieren') | t }}</button>
      </div>
      <ul class="mt-3 list-disc space-y-1 ps-5 text-theme-xs text-gray-500">
        <li>{{ 'In Pull Requests prüft der Agent nur die geänderten Dateien, nach Zeitplan das ganze Repository. Mit UMFANG=voll oder UMFANG=diff legst du das selbst fest.' | t }}</li>
        <li>{{ 'Der Agent braucht einen eigenen Schlüssel als Secret ANTHROPIC_API_KEY. Alternativ Amazon Bedrock oder Google Vertex in einer EU-Region (CLAUDE_CODE_USE_BEDROCK bzw. CLAUDE_CODE_USE_VERTEX). Kosten je Durchgang begrenzt KI_BUDGET_USD (Standard 10 USD).' | t }}</li>
        <li>{{ 'Der Agent liest nur: Er ändert keine Dateien, führt keinen Code aus und hat keinen Netzzugriff. Befunde unter 60 % Konfidenz werden nicht gemeldet (MIN_KONFIDENZ).' | t }}</li>
        <li>{{ 'Bekannte Befunde prüft jeder Lauf erneut. Hält der Agent eine Stelle für behoben, erscheint das als Vorschlag am Befund; gültig ist es erst nach deiner Freigabe.' | t }}</li>
      </ul>
    </section>

    <!-- Scanner -->
    <section class="card mt-6 overflow-x-auto" aria-labelledby="sc-h">
      <div class="p-5 pb-0 md:p-6 md:pb-0">
        <h2 id="sc-h" class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Unterstützte Scanner' | t }}</h2>
        <p class="mt-1 text-theme-sm text-gray-500">{{ 'Secupipe liest jede SBOM im Format CycloneDX oder SPDX als JSON. Diese Werkzeuge sind erprobt:' | t }}</p>
      </div>
      <table class="mt-4 min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5 md:ps-6">{{ 'Scanner' | t }}</th><th class="th">{{ 'Format' | t }}</th><th class="th">{{ 'Geeignet für' | t }}</th><th class="th pe-5 md:pe-6">{{ 'Befehl' | t }}</th></tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (s of scanners; track s.id) {
            <tr>
              <td class="td ps-5 font-medium whitespace-nowrap text-gray-800 md:ps-6 dark:text-white/90">{{ s.name | t }}</td>
              <td class="td whitespace-nowrap">{{ s.format }}</td>
              <td class="td">{{ s.fuer | t }}</td>
              <td class="td pe-5 md:pe-6"><code class="font-mono text-theme-xs text-gray-600 dark:text-gray-400">{{ s.befehl }}</code></td>
            </tr>
          }
        </tbody>
      </table>
      <p class="px-5 py-4 text-theme-xs text-gray-500 md:px-6">{{ 'Ebenfalls möglich: der SBOM-Export von GitHub (Dependency Graph, SPDX) und von GitLab (Dependency Scanning, CycloneDX). Komponenten brauchen eine Paket-URL mit Version, sonst können sie nicht abgeglichen werden.' | t }}</p>
    </section>
  `,
})
export class Pipelines {
  protected store = inject(Store);
  protected scanners = SCANNERS;
  protected cis: { id: Ci; label: string }[] = [
    { id: 'github', label: 'GitHub Actions' },
    { id: 'gitlab', label: 'GitLab CI' },
    { id: 'jenkins', label: 'Jenkins' },
    { id: 'azure', label: 'Azure DevOps' },
    { id: 'shell', label: 'Andere (Shell)' },
  ];
  protected tokens = signal<{ id: string; name: string; prefix: string; erstellt: Date; zuletztGenutzt?: Date }[]>([]);
  protected created = signal<{ name: string; token: string } | null>(null);
  protected name = signal('');
  protected busy = signal(false);
  protected nameMissing = signal(false);
  private nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  protected error = signal('');
  protected copied = signal<string | null>(null);
  protected ci = signal<Ci>('github');
  protected scannerId = signal('syft');
  protected failOn = signal('kritisch');
  protected fixAuto = signal('');
  protected fixKi = signal(true);

  /** Hinweis zu Rechten für Branch und Pull Request je CI-System */
  protected fixHint = computed(() => {
    switch (this.ci()) {
      case 'github':
        return 'In den Repository-Einstellungen unter Actions → General »Allow GitHub Actions to create and approve pull requests« einschalten. PRs mit github.token starten keine weiteren Workflows; für CI-Läufe auf dem PR ein Token einer GitHub App oder ein Fine-grained Token als GITHUB_TOKEN übergeben.';
      case 'gitlab':
        return 'GITLAB_TOKEN ist ein Projekt-Access-Token mit api und write_repository (CI_JOB_TOKEN darf keine Merge Requests anlegen). Den Job über einen Pipeline-Zeitplan (stündlich) oder von Hand starten.';
      default:
        return 'Das Repository muss auf GitHub oder GitLab liegen; GITHUB_TOKEN bzw. GITLAB_TOKEN braucht Schreibrechte für Branches und Pull Requests.';
    }
  });

  /** KI-Code-Scan: Freigabe-Schwelle für die Pipeline, leer = nur melden */
  protected codeFail = signal('');
  /** Container-Job secupipe-codescan je CI-System */
  protected codeSnippet = computed(() => {
    const img = 'ghcr.io/costa-chown/secupipe-autofix:1';
    const fail = this.codeFail();
    const docker = (ws: string) => [
      `docker run --rm -v "${ws}:/repo" -w /repo --entrypoint secupipe-codescan \\`,
      `  -e SECUPIPE_TOKEN -e ANTHROPIC_API_KEY -e REPO=acme/shop${fail ? ` -e FAIL_ON=${fail}` : ''} \\`,
      `  ${img}`,
    ];
    switch (this.ci()) {
      case 'github':
        return [
          `# .github/workflows/secupipe-codescan.yml`,
          `name: Secupipe Code-Scan`,
          `on:`,
          `  pull_request:              # nur geänderte Dateien`,
          `  schedule:`,
          `    - cron: '23 3 * * 1'     # montags das ganze Repository`,
          `  workflow_dispatch:`,
          `permissions:`,
          `  contents: read`,
          `jobs:`,
          `  codescan:`,
          `    runs-on: ubuntu-latest`,
          `    container: ${img}`,
          `    steps:`,
          `      - uses: actions/checkout@v5`,
          `        with:`,
          `          fetch-depth: 0`,
          `      - run: secupipe-codescan`,
          `        env:`,
          `          SECUPIPE_TOKEN: \${{ secrets.SECUPIPE_TOKEN }}`,
          `          ANTHROPIC_API_KEY: \${{ secrets.ANTHROPIC_API_KEY }}`,
          `          REPO: \${{ github.repository }}`,
          ...(fail ? [`          FAIL_ON: ${fail}`] : []),
        ].join('\n');
      case 'gitlab':
        return [
          `# .gitlab-ci.yml (SECUPIPE_TOKEN und ANTHROPIC_API_KEY als maskierte Variablen)`,
          `secupipe-codescan:`,
          `  image:`,
          `    name: ${img}`,
          `    entrypoint: [""]`,
          `  rules:`,
          `    - if: $CI_PIPELINE_SOURCE == "merge_request_event"   # nur geänderte Dateien`,
          `    - if: $CI_PIPELINE_SOURCE == "schedule"              # das ganze Repository`,
          `  variables:`,
          `    GIT_DEPTH: "0"`,
          `    REPO: $CI_PROJECT_PATH`,
          ...(fail ? [`    FAIL_ON: ${fail}`] : []),
          `  script:`,
          `    - secupipe-codescan`,
        ].join('\n');
      case 'jenkins':
        return [
          `// Jenkinsfile`,
          `stage('Secupipe Code-Scan') {`,
          `  steps {`,
          `    withCredentials([string(credentialsId: 'SECUPIPE_TOKEN', variable: 'SECUPIPE_TOKEN'),`,
          `                     string(credentialsId: 'ANTHROPIC_API_KEY', variable: 'ANTHROPIC_API_KEY')]) {`,
          `      sh \'\'\'`,
          ...docker('$WORKSPACE').map((l) => '        ' + l),
          `      \'\'\'`,
          `    }`,
          `  }`,
          `}`,
        ].join('\n');
      case 'azure':
        return [
          `# azure-pipelines.yml (Variablen als geheim markieren)`,
          `steps:`,
          `  - script: |`,
          ...docker('$(Build.SourcesDirectory)').map((l) => '      ' + l),
          `    displayName: Secupipe Code-Scan`,
          `    env:`,
          `      SECUPIPE_TOKEN: $(SECUPIPE_TOKEN)`,
          `      ANTHROPIC_API_KEY: $(ANTHROPIC_API_KEY)`,
        ].join('\n');
      default:
        return [`# beliebiges CI-System oder lokal, im ausgecheckten Repository`, ...docker('$PWD'), `# Probelauf ohne Meldung an Secupipe: zusätzlich -e DRY_RUN=1`].join('\n');
    }
  });

  /** Container-Job secupipe-autofix je CI-System */
  protected fixSnippet = computed(() => {
    const img = 'ghcr.io/costa-chown/secupipe-autofix:1';
    const auto = this.fixAuto();
    const ki = this.fixKi();
    switch (this.ci()) {
      case 'github':
        return [
          `# .github/workflows/secupipe-autofix.yml`,
          `name: Secupipe Autofix`,
          `on:`,
          `  schedule:`,
          `    - cron: '17 * * * *'   # stündlich`,
          `  workflow_dispatch:`,
          `permissions:`,
          `  contents: write`,
          `  pull-requests: write`,
          `jobs:`,
          `  autofix:`,
          `    runs-on: ubuntu-latest`,
          `    container: ${img}`,
          `    steps:`,
          `      - uses: actions/checkout@v5`,
          `      - run: secupipe-autofix`,
          `        env:`,
          `          SECUPIPE_TOKEN: \${{ secrets.SECUPIPE_TOKEN }}`,
          `          GITHUB_TOKEN: \${{ github.token }}`,
          `          REPO: \${{ github.repository }}`,
          ...(auto ? [`          AUTO: ${auto}`] : []),
          ...(ki ? [`          ANTHROPIC_API_KEY: \${{ secrets.ANTHROPIC_API_KEY }}`] : []),
        ].join('\n');
      case 'gitlab':
        return [
          `# .gitlab-ci.yml (SECUPIPE_TOKEN, GITLAB_TOKEN${ki ? ', ANTHROPIC_API_KEY' : ''} als maskierte Variablen;`,
          `# Pipeline-Zeitplan unter Build → Pipeline schedules, z. B. stündlich)`,
          `secupipe-autofix:`,
          `  image:`,
          `    name: ${img}`,
          `    entrypoint: [""]`,
          `  rules:`,
          `    - if: $CI_PIPELINE_SOURCE == "schedule" || $CI_PIPELINE_SOURCE == "web"`,
          `  variables:`,
          `    GIT_DEPTH: "0"`,
          `    REPO: $CI_PROJECT_PATH`,
          ...(auto ? [`    AUTO: ${auto}`] : []),
          `  script:`,
          `    - secupipe-autofix`,
        ].join('\n');
      case 'jenkins':
        return [
          `// Jenkinsfile, z. B. mit triggers { cron('H * * * *') }`,
          `stage('Secupipe Autofix') {`,
          `  steps {`,
          `    withCredentials([string(credentialsId: 'SECUPIPE_TOKEN', variable: 'SECUPIPE_TOKEN'),`,
          `                     string(credentialsId: 'GITHUB_TOKEN', variable: 'GITHUB_TOKEN')${ki ? `,\n                     string(credentialsId: 'ANTHROPIC_API_KEY', variable: 'ANTHROPIC_API_KEY')` : ''}]) {`,
          `      sh '''`,
          `        docker run --rm -v "$WORKSPACE:/repo" -w /repo \\`,
          `          -e SECUPIPE_TOKEN -e GITHUB_TOKEN${ki ? ' -e ANTHROPIC_API_KEY' : ''} -e PLATTFORM=github \\`,
          `          -e REPO=acme/shop${auto ? ` -e AUTO=${auto}` : ''} -e BASE_BRANCH=main \\`,
          `          ${img}`,
          `      '''`,
          `    }`,
          `  }`,
          `}`,
        ].join('\n');
      case 'azure':
        return [
          `# azure-pipelines.yml (Repository auf GitHub; Variablen als geheim markieren)`,
          `schedules:`,
          `  - cron: '17 * * * *'`,
          `    branches: { include: [main] }`,
          `    always: true`,
          `steps:`,
          `  - script: |`,
          `      docker run --rm -v "$(Build.SourcesDirectory):/repo" -w /repo \\`,
          `        -e SECUPIPE_TOKEN -e GITHUB_TOKEN${ki ? ' -e ANTHROPIC_API_KEY' : ''} -e PLATTFORM=github \\`,
          `        -e REPO=acme/shop${auto ? ` -e AUTO=${auto}` : ''} -e BASE_BRANCH=main \\`,
          `        ${img}`,
          `    displayName: Secupipe Autofix`,
          `    env:`,
          `      SECUPIPE_TOKEN: $(SECUPIPE_TOKEN)`,
          `      GITHUB_TOKEN: $(GITHUB_TOKEN)`,
          ...(ki ? [`      ANTHROPIC_API_KEY: $(ANTHROPIC_API_KEY)`] : []),
        ].join('\n');
      default:
        return [
          `# beliebiges CI-System oder lokal, im ausgecheckten Repository`,
          `docker run --rm -v "$PWD:/repo" -w /repo \\`,
          `  -e SECUPIPE_TOKEN -e GITHUB_TOKEN${ki ? ' -e ANTHROPIC_API_KEY' : ''} -e PLATTFORM=github \\`,
          `  -e REPO=acme/shop${auto ? ` -e AUTO=${auto}` : ''} -e BASE_BRANCH=main \\`,
          `  ${img}`,
          `# Probelauf ohne Push und PR: zusätzlich -e DRY_RUN=1`,
        ].join('\n');
    }
  });

  constructor() {
    this.load();
  }

  private async load() {
    try {
      this.tokens.set(await this.store.listCITokens());
      this.error.set('');
    } catch (e) {
      this.error.set(e instanceof TypeError ? 'Die Secupipe-API ist nicht erreichbar.' : (e as Error).message);
    }
  }

  /** Wo das Token im gewählten CI-System als Secret hingehört. */
  protected secretHint = computed(() => {
    switch (this.ci()) {
      case 'github':
        return 'Nächster Schritt: In GitHub unter Settings → Secrets and variables → Actions als Repository-Secret SECUPIPE_TOKEN einfügen.';
      case 'gitlab':
        return 'Nächster Schritt: In GitLab unter Settings → CI/CD → Variables als maskierte Variable SECUPIPE_TOKEN einfügen.';
      case 'jenkins':
        return 'Nächster Schritt: In Jenkins unter Manage Jenkins → Credentials als »Secret text« mit der ID SECUPIPE_TOKEN einfügen.';
      case 'azure':
        return 'Nächster Schritt: In Azure DevOps in der Pipeline unter Variables als geheime Variable SECUPIPE_TOKEN einfügen.';
      default:
        return 'Nächster Schritt: Als geheime Umgebungsvariable SECUPIPE_TOKEN in deinem CI-System hinterlegen.';
    }
  });

  /** Erzeugt ein Token unter dem eingegebenen Namen; der Klartext wird einmal angezeigt. */
  protected async create() {
    if (!this.name().trim()) {
      this.nameMissing.set(true);
      this.nameInput()?.nativeElement.focus();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await this.store.createCIToken(this.name().trim());
      this.created.set({ name: r.name, token: r.token });
      this.name.set('');
      await this.load();
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async revoke(id: string, name: string) {
    if (!confirm(t('Token »{name}« widerrufen? Pipelines mit diesem Token können dann nichts mehr hochladen.', { name }))) return;
    try {
      await this.store.revokeCIToken(id);
      await this.load();
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  protected async copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(what);
      setTimeout(() => this.copied.set(null), 2000);
    } catch {
      /* Zwischenablage nicht verfügbar */
    }
  }

  /** Fertiger Pipeline-Schritt: SBOM erzeugen und an Secupipe senden. */
  protected snippet = computed(() => {
    const s = SCANNERS.find((x) => x.id === this.scannerId()) ?? SCANNERS[0];
    const gate = this.failOn() ? `&fail_on=${this.failOn()}` : '';
    // herkunft: Commit, Branch und Links zu Commit und Lauf; erscheinen in der App in der Detailansicht der SBOM
    const url = (asset: string, version: string, pipeline: string, herkunft: string) =>
      `${API_URL}/ci/sboms?asset=${asset}&version=${version}${gate}&pipeline=${pipeline}${herkunft}`;
    const curl = (asset: string, version: string, indent: string, pipeline = asset, herkunft = '') =>
      [
        `curl --fail-with-body -sS -X POST \\`,
        `${indent}  -H "Authorization: Bearer $SECUPIPE_TOKEN" -H "Content-Type: application/json" \\`,
        `${indent}  --data-binary @${s.datei} \\`,
        `${indent}  "${url(asset, version, pipeline, herkunft)}"`,
      ].join('\n' + indent);

    switch (this.ci()) {
      case 'github': {
        const gen = s.github
          ? `      ${s.github}`
          : [
              `      - name: SBOM erzeugen (${s.name})`,
              `        run: |`,
              ...(s.setup?.github ? [`          ${s.setup.github}`] : []),
              `          ${s.befehl}`,
            ].join('\n');
        return [
          `# .github/workflows/secupipe.yml`,
          `name: SBOM`,
          `on:`,
          `  push:`,
          `    branches: [main]`,
          `jobs:`,
          `  sbom:`,
          `    runs-on: ubuntu-latest`,
          `    steps:`,
          `      - uses: actions/checkout@v5`,
          gen,
          `      - name: SBOM an Secupipe senden`,
          `        env:`,
          `          SECUPIPE_TOKEN: \${{ secrets.SECUPIPE_TOKEN }}`,
          `        run: |`,
          `          ${curl('${{ github.event.repository.name }}', '${{ github.ref_name }}-${GITHUB_SHA::7}', '          ', '${{ github.repository }}', '&commit=${{ github.sha }}&ref=${{ github.ref_name }}&commit_url=${{ github.server_url }}/${{ github.repository }}/commit/${{ github.sha }}&run_url=${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}')}`,
        ].join('\n');
      }
      case 'gitlab':
        return [
          `# .gitlab-ci.yml (SECUPIPE_TOKEN als maskierte CI/CD-Variable anlegen)`,
          `secupipe-sbom:`,
          `  stage: test`,
          `  image: alpine:3.22`,
          `  rules:`,
          `    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH`,
          `  script:`,
          `    - apk add --no-cache curl`,
          ...(s.setup?.gitlab ? [`    - ${s.setup.gitlab}`] : []),
          `    - ${s.befehl}`,
          `    - |`,
          `      ${curl('$CI_PROJECT_NAME', '$CI_COMMIT_REF_NAME-$CI_COMMIT_SHORT_SHA', '      ', '$CI_PROJECT_PATH', '&commit=$CI_COMMIT_SHA&ref=$CI_COMMIT_REF_NAME&commit_url=$CI_PROJECT_URL/-/commit/$CI_COMMIT_SHA&run_url=$CI_PIPELINE_URL')}`,
        ].join('\n');
      case 'jenkins':
        return [
          `// Jenkinsfile (SECUPIPE_TOKEN als Credential vom Typ »Secret text« anlegen)`,
          `stage('SBOM') {`,
          `  steps {`,
          `    sh '${s.befehl.replace(/'/g, "\\'")}'`,
          `    withCredentials([string(credentialsId: 'SECUPIPE_TOKEN', variable: 'SECUPIPE_TOKEN')]) {`,
          `      sh '''`,
          `        ${curl('${JOB_BASE_NAME}', '${BRANCH_NAME:-main}-${GIT_COMMIT}', '        ', '${JOB_NAME}', '&commit=${GIT_COMMIT}&ref=${BRANCH_NAME:-main}&run_url=${BUILD_URL}')}`,
          `      '''`,
          `    }`,
          `  }`,
          `}`,
        ].join('\n');
      case 'azure':
        return [
          `# azure-pipelines.yml (SECUPIPE_TOKEN als geheime Pipeline-Variable anlegen)`,
          `steps:`,
          `  - script: |`,
          ...(s.setup?.shell ? [`      ${s.setup.shell}`] : []),
          `      ${s.befehl}`,
          `    displayName: SBOM erzeugen (${s.name})`,
          `  - script: |`,
          `      ${curl('$(Build.Repository.Name)', '$(Build.SourceBranchName)-$(Build.SourceVersion)', '      ', '$(Build.DefinitionName)', '&commit=$(Build.SourceVersion)&ref=$(Build.SourceBranchName)&run_url=$(System.CollectionUri)$(System.TeamProject)/_build/results?buildId=$(Build.BuildId)')}`,
          `    displayName: SBOM an Secupipe senden`,
          `    env:`,
          `      SECUPIPE_TOKEN: $(SECUPIPE_TOKEN)`,
        ].join('\n');
      default:
        return [
          `# beliebiges CI-System oder lokal; SECUPIPE_TOKEN als geheime Variable setzen`,
          `ASSET=mein-produkt`,
          `VERSION=1.0.0`,
          ...(s.setup?.shell ? [s.setup.shell] : []),
          s.befehl,
          curl('$ASSET', '$VERSION', '', '$ASSET', '&commit=$(git rev-parse HEAD)'),
        ].join('\n');
    }
  });
}
