import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '../core/data/store.service';
import { Channel, ChannelArt, DependencyTrackConfig, JiraConfig, Severity } from '../core/data/models';
import { TPipe, lang, t } from '../core/i18n/i18n';
import { DatumPipe, SpIcon } from '../shared/ui/ui';

interface Art {
  id: ChannelArt;
  name: string;
  /** Felder: url = Webhook-Adresse, homeserver/token/room = Matrix, bot/chat = Telegram, secret = Signaturschlüssel, mail = E-Mail-Adresse */
  felder: ('url' | 'homeserver' | 'token' | 'room' | 'bot' | 'chat' | 'secret' | 'mail')[];
  hilfe: string;
  platzhalter?: string;
}

const ARTEN: Art[] = [
  { id: 'email', name: 'E-Mail', felder: ['mail'], platzhalter: 'security@firma.de',
    hilfe: 'Alarme als E-Mail. Die Adresse muss einem Mitglied Ihrer Firma gehören oder in Ihrer eigenen E-Mail-Domain liegen, z. B. ein Verteiler wie security@firma.de.' },
  { id: 'slack', name: 'Slack', felder: ['url'], platzhalter: 'https://hooks.slack.com/services/…',
    hilfe: 'In Slack eine App mit »Incoming Webhooks« anlegen, den Kanal wählen und die Webhook-URL hier einfügen.' },
  { id: 'teams', name: 'Microsoft Teams', felder: ['url'], platzhalter: 'https://…logic.azure.com/workflows/…',
    hilfe: 'Im Teams-Kanal unter »Workflows« die Vorlage »Bei Empfang einer Webhook-Anforderung in einem Kanal posten« wählen und die erzeugte URL einfügen.' },
  { id: 'mattermost', name: 'Mattermost', felder: ['url'], platzhalter: 'https://chat.example.com/hooks/…',
    hilfe: 'In Mattermost unter Integrationen → Eingehende Webhooks einen Webhook für den Kanal anlegen und die URL einfügen.' },
  { id: 'discord', name: 'Discord', felder: ['url'], platzhalter: 'https://discord.com/api/webhooks/…',
    hilfe: 'In Discord unter Servereinstellungen → Integrationen → Webhooks einen Webhook anlegen und die URL kopieren.' },
  { id: 'matrix', name: 'Matrix / Element', felder: ['homeserver', 'token', 'room'],
    hilfe: 'Homeserver-Adresse, Zugriffstoken eines Bot-Kontos und die Raum-ID (beginnt mit !). Den Bot vorher in den Raum einladen.' },
  { id: 'telegram', name: 'Telegram', felder: ['bot', 'chat'],
    hilfe: 'Mit @BotFather einen Bot anlegen, das Token einfügen, den Bot in die Gruppe holen und die Chat-ID eintragen (Gruppen beginnen mit -100).' },
  { id: 'webhook', name: 'Webhook (JSON)', felder: ['url', 'secret'], platzhalter: 'https://example.com/secupipe',
    hilfe: 'Secupipe sendet JSON per POST, z. B. an ServiceNow, PagerDuty, n8n oder eigene Systeme. Mit Signaturschlüssel steht im Header X-Secupipe-Signature eine HMAC-SHA256-Signatur des Inhalts.' },
];

const SCHWEREN: Severity[] = ['kritisch', 'hoch', 'mittel', 'niedrig'];

@Component({
  selector: 'sp-integrations',
  imports: [FormsModule, RouterLink, TPipe, DatumPipe, SpIcon],
  template: `
    <div class="mb-6">
      <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Integrationen' | t }}</h1>
      <p class="mt-1 max-w-3xl text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Erfahrt von neuen Schwachstellen in euren Artefakten, bevor es jemand von außen tut: Secupipe meldet jeden neuen Befund sofort nach dem Upload und bei jeder Neuprüfung, in eurem Chat oder als Jira-Ticket.' | t }}</p>
    </div>

    @if (free()) {
      <div class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-25 px-4 py-3 dark:border-brand-500/30 dark:bg-brand-500/10">
        <p class="text-theme-sm text-gray-700 dark:text-gray-300">{{ 'Alarme in Slack, Teams und Co. sowie Jira gibt es ab dem Plan Team. In Free siehst du neue Befunde in der App und im Protokoll.' | t }}</p>
        <a routerLink="/abo" class="btn btn-primary btn-sm">{{ 'Auf Team wechseln' | t }}</a>
      </div>
    }
    @if (error()) {
      <p class="mb-4 rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ error() | t }}</p>
    }
    @if (notice()) {
      <p class="mb-4 rounded-lg bg-success-25 px-3 py-2 text-theme-sm text-success-800 dark:bg-success-500/10 dark:text-success-300" role="status">{{ notice() | t }}</p>
    }

    <div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <section class="card overflow-hidden">
        <div class="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
          <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Alarme' | t }}</h2>
          <p class="mt-0.5 text-theme-sm text-gray-500">{{ 'Aktiv ausgenutzte Lücken (CISA KEV) werden immer gemeldet, unabhängig von der Mindestschwere.' | t }}</p>
        </div>
        <ul class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (c of channels(); track c.id) {
            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ c.name }}</span>
                  <span class="rounded-full border border-gray-200 px-2 py-0.5 text-theme-xs text-gray-600 dark:border-gray-700 dark:text-gray-400">{{ artName(c.art) }}</span>
                  @if (!c.aktiv) { <span class="text-theme-xs text-gray-500">{{ 'pausiert' | t }}</span> }
                </div>
                <p class="mt-0.5 truncate font-mono text-theme-xs text-gray-500">{{ c.ziel }}{{ c.chat ? ' · ' + c.chat : '' }}</p>
                <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-theme-xs text-gray-600 dark:text-gray-400">
                  <label class="inline-flex items-center gap-1.5" [class.cursor-pointer]="store.isAdmin()">
                    <input type="checkbox" class="size-3.5 accent-brand-500" [disabled]="!store.isAdmin()" [checked]="c.info" (change)="setFlag(c, 'info', $any($event.target).checked)" />
                    {{ 'Info, auch wenn alles grün ist' | t }}
                  </label>
                  <label class="inline-flex items-center gap-1.5" [class.cursor-pointer]="store.isAdmin()">
                    <input type="checkbox" class="size-3.5 accent-brand-500" [disabled]="!store.isAdmin()" [checked]="c.bericht" (change)="setFlag(c, 'bericht', $any($event.target).checked)" />
                    {{ 'Tagesbericht um 8 Uhr' | t }}
                  </label>
                  @if (c.bericht && store.isAdmin()) {
                    <button type="button" class="text-brand-500 hover:underline disabled:opacity-50" [disabled]="busy() === c.id" (click)="reportNow(c)">{{ 'Bericht jetzt senden' | t }}</button>
                  }
                </div>
                <p class="mt-0.5 text-theme-xs" [class]="c.letzterFehler ? 'text-error-600 dark:text-error-400' : 'text-gray-500'">
                  @if (c.letzterFehler) { {{ 'Letzter Versand fehlgeschlagen:' | t }} {{ c.letzterFehler }} }
                  @else if (c.letzterVersand) { {{ 'Zuletzt zugestellt' | t }} {{ date(c.letzterVersand) | datum: 'zeit' }} }
                  @else { {{ 'Noch nichts gesendet' | t }} }
                </p>
              </div>
              <label class="flex items-center gap-2 text-theme-xs text-gray-500">
                {{ 'ab' | t }}
                <select class="h-8 rounded-md border border-gray-200 bg-transparent px-2 text-theme-sm text-gray-700 disabled:opacity-60 dark:border-gray-700 dark:text-gray-300" [disabled]="!store.isAdmin()" [ngModel]="c.minSchwere" (ngModelChange)="setMin(c, $event)" [attr.aria-label]="'Mindestschwere' | t">
                  @for (s of schweren; track s) { <option [value]="s">{{ s | t }}</option> }
                </select>
              </label>
              @if (store.isAdmin() && !free()) {
                <div class="flex gap-2">
                  <button type="button" class="btn btn-outline btn-sm" [disabled]="busy() === c.id" (click)="test(c)">{{ (busy() === c.id ? 'Sendet …' : 'Testen') | t }}</button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="toggle(c)">{{ (c.aktiv ? 'Pausieren' : 'Fortsetzen') | t }}</button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="remove(c)" [attr.aria-label]="('Entfernen' | t) + ': ' + c.name"><sp-icon name="x" size="16" /></button>
                </div>
              }
            </li>
          } @empty {
            <li class="px-5 py-8 text-center text-theme-sm text-gray-500">{{ 'Noch kein Kanal. Richte unten den ersten ein, damit neue Schwachstellen nicht unbemerkt bleiben.' | t }}</li>
          }
        </ul>

        @if (store.isAdmin() && !free()) {
          <form class="border-t border-gray-100 px-5 py-5 dark:border-gray-800" (submit)="$event.preventDefault(); create()">
            <h3 class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Kanal hinzufügen' | t }}</h3>
            <div class="mt-3 flex flex-wrap gap-2" role="radiogroup" [attr.aria-label]="'Dienst' | t">
              @for (a of arten; track a.id) {
                <button type="button" role="radio" class="rounded-lg border px-3 py-1.5 text-theme-sm" [attr.aria-checked]="art().id === a.id"
                  [class]="art().id === a.id ? 'border-brand-500 bg-brand-25 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400' : 'border-gray-200 text-gray-700 hover:border-gray-300 dark:border-gray-700 dark:text-gray-300'"
                  (click)="pick(a)">{{ a.name }}</button>
              }
            </div>
            <p class="mt-3 text-theme-sm text-gray-500">{{ art().hilfe | t }}</p>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Name' | t }}
                <input class="field mt-1.5 w-full" name="name" [(ngModel)]="form.name" maxlength="80" [placeholder]="'z. B. #security oder Team Plattform' | t" required />
              </label>
              <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Melden ab Schwere' | t }}
                <select class="field mt-1.5 w-full" name="min" [(ngModel)]="form.minSchwere">
                  @for (s of schweren; track s) { <option [value]="s">{{ s | t }}</option> }
                </select>
              </label>
              @if (has('url')) {
                <label class="text-theme-sm font-medium text-gray-700 sm:col-span-2 dark:text-gray-300">{{ 'Webhook-URL' | t }}
                  <input class="field mt-1.5 w-full font-mono text-theme-xs" name="url" type="url" autocomplete="off" [(ngModel)]="form.ziel" [placeholder]="art().platzhalter ?? 'https://…'" required />
                </label>
              }
              @if (has('mail')) {
                <label class="text-theme-sm font-medium text-gray-700 sm:col-span-2 dark:text-gray-300">{{ 'E-Mail-Adresse' | t }}
                  <input class="field mt-1.5 w-full" name="mail" type="email" autocomplete="off" [(ngModel)]="form.ziel" [placeholder]="art().platzhalter ?? ''" required />
                </label>
              }
              @if (has('homeserver')) {
                <label class="text-theme-sm font-medium text-gray-700 sm:col-span-2 dark:text-gray-300">{{ 'Homeserver' | t }}
                  <input class="field mt-1.5 w-full font-mono text-theme-xs" name="hs" type="url" [(ngModel)]="form.ziel" placeholder="https://matrix.org" required />
                </label>
              }
              @if (has('token') || has('bot')) {
                <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ (has('bot') ? 'Bot-Token' : 'Zugriffstoken') | t }}
                  <input class="field mt-1.5 w-full font-mono text-theme-xs" name="tok" type="password" autocomplete="off" [(ngModel)]="form.geheimnis" required />
                </label>
              }
              @if (has('room') || has('chat')) {
                <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ (has('room') ? 'Raum-ID' : 'Chat-ID') | t }}
                  <input class="field mt-1.5 w-full font-mono text-theme-xs" name="chat" [(ngModel)]="form.chat" [placeholder]="has('room') ? '!abc123:matrix.org' : '-1001234567890'" required />
                </label>
              }
              @if (has('secret')) {
                <label class="text-theme-sm font-medium text-gray-700 sm:col-span-2 dark:text-gray-300">{{ 'Signaturschlüssel (optional)' | t }}
                  <input class="field mt-1.5 w-full font-mono text-theme-xs" name="sec" type="password" autocomplete="off" [(ngModel)]="form.geheimnis" />
                </label>
              }
            </div>
            <fieldset class="mt-4 space-y-2 text-theme-sm text-gray-700 dark:text-gray-300">
              <legend class="sr-only">{{ 'Weitere Meldungen' | t }}</legend>
              <label class="flex items-start gap-2">
                <input type="checkbox" class="mt-0.5 size-4 accent-brand-500" name="info" [(ngModel)]="form.info" />
                <span>{{ 'Info-Meldungen' | t }} <span class="block text-theme-xs text-gray-500">{{ 'Nach jedem Upload und jeder manuellen Prüfung eine Rückmeldung mit Link, auch wenn alles grün ist.' | t }}</span></span>
              </label>
              <label class="flex items-start gap-2">
                <input type="checkbox" class="mt-0.5 size-4 accent-brand-500" name="bericht" [(ngModel)]="form.bericht" />
                <span>{{ 'Tagesbericht' | t }} <span class="block text-theme-xs text-gray-500">{{ 'Jeden Morgen um 8 Uhr eine Zusammenfassung: Pipeline-Läufe der letzten 24 Stunden, wie viele grün sind, neue und offene Schwachstellen, überschrittene Fristen.' | t }}</span></span>
              </label>
            </fieldset>
            <div class="mt-4 flex flex-wrap items-center gap-3">
              <button type="submit" class="btn btn-primary" [disabled]="busy() === 'neu'">{{ (busy() === 'neu' ? 'Wird gespeichert …' : 'Kanal hinzufügen') | t }}</button>
              <span class="text-theme-xs text-gray-500">{{ 'Adresse und Token werden verschlüsselt übertragen und später nicht mehr angezeigt.' | t }}</span>
            </div>
            @if (formMsg(); as m) {
              <p class="mt-3 rounded-lg px-3 py-2 text-theme-sm" [class]="m.ok ? 'bg-success-25 text-success-800 dark:bg-success-500/10 dark:text-success-300' : 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400'" [attr.role]="m.ok ? 'status' : 'alert'">{{ m.text | t }}</p>
            }
          </form>
        } @else {
          <p class="border-t border-gray-100 px-5 py-4 text-theme-sm text-gray-500 dark:border-gray-800">{{ (free() ? 'Verfügbar ab dem Plan Team.' : 'Kanäle richten Administratoren ein.') | t }}</p>
        }
        <p class="border-t border-gray-100 bg-gray-50 px-5 py-3 text-theme-xs text-gray-500 dark:border-gray-800 dark:bg-white/[0.02]">{{ 'Signal und WhatsApp binden wir auf Anfrage an:' | t }} <a class="text-brand-500 hover:underline" href="mailto:mail@secupipe.com?subject=Secupipe%20Alarme">mail&#64;secupipe.com</a></p>
      </section>

      <section class="card p-5 md:p-6">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">Jira</h2>
          @if (jira()?.verbunden) {
            <span class="rounded-full bg-success-50 px-2.5 py-0.5 text-theme-xs font-medium text-success-700 dark:bg-success-500/15 dark:text-success-400">{{ 'Verbunden' | t }}</span>
          }
        </div>
        <p class="mt-1 text-theme-sm text-gray-500">{{ 'Aus einem Befund wird mit einem Klick ein Ticket, auf Wunsch automatisch für neue Befunde ab einer Schwere. Jedes Ticket steht am Befund und im Protokoll.' | t }}</p>
        @if (store.isAdmin() && !free()) {
          <form class="mt-4 grid gap-3" (submit)="$event.preventDefault(); saveJira()">
            <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Jira-Adresse' | t }}
              <input class="field mt-1.5 w-full" name="jurl" type="url" [(ngModel)]="jf.url" placeholder="https://firma.atlassian.net" required />
            </label>
            <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'E-Mail des Kontos' | t }}
              <input class="field mt-1.5 w-full" name="jmail" type="email" autocomplete="off" [(ngModel)]="jf.email" placeholder="security@firma.de" />
              <span class="mt-1 block text-theme-xs font-normal text-gray-500">{{ 'Für Jira Cloud. Leer lassen bei Jira Data Center mit persönlichem Zugriffstoken.' | t }}</span>
            </label>
            <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'API-Token' | t }}
              <input class="field mt-1.5 w-full font-mono text-theme-xs" name="jtok" type="password" autocomplete="off" [(ngModel)]="jf.token" [placeholder]="jira()?.verbunden ? ('gespeichert – leer lassen, um es zu behalten' | t) : ''" />
            </label>
            <div class="grid grid-cols-2 gap-3">
              <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Projektschlüssel' | t }}
                <input class="field mt-1.5 w-full uppercase" name="jproj" [(ngModel)]="jf.projekt" placeholder="SEC" maxlength="40" required />
              </label>
              <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Vorgangstyp' | t }}
                <input class="field mt-1.5 w-full" name="jtyp" [(ngModel)]="jf.typ" placeholder="Task" maxlength="60" />
              </label>
            </div>
            <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Tickets automatisch anlegen' | t }}
              <select class="field mt-1.5 w-full" name="jauto" [(ngModel)]="jf.autoSchwere">
                <option value="">{{ 'Nein, nur von Hand' | t }}</option>
                @for (s of schweren; track s) { <option [value]="s">{{ 'für neue Befunde ab {s}' | t: { s: (s | t) } }}</option> }
              </select>
            </label>
            <div class="mt-1 flex flex-wrap gap-2">
              <button type="submit" class="btn btn-primary" [disabled]="busy() === 'jira'">{{ (busy() === 'jira' ? 'Verbindung wird geprüft …' : (jira()?.verbunden ? 'Speichern' : 'Verbinden')) | t }}</button>
              @if (jira()?.verbunden) {
                <button type="button" class="btn btn-outline" (click)="disconnect()">{{ 'Trennen' | t }}</button>
              }
            </div>
            @if (jiraMsg(); as m) {
              <p class="rounded-lg px-3 py-2 text-theme-sm" [class]="m.ok ? 'bg-success-25 text-success-800 dark:bg-success-500/10 dark:text-success-300' : 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400'" [attr.role]="m.ok ? 'status' : 'alert'">{{ m.text | t }}</p>
            }
            <p class="text-theme-xs text-gray-500">{{ 'Das API-Token legst du in Jira Cloud unter id.atlassian.com → Sicherheit → API-Tokens an. Secupipe prüft die Verbindung vor dem Speichern.' | t }}</p>
          </form>
        } @else if (jira()?.verbunden) {
          <p class="mt-4 text-theme-sm text-gray-700 dark:text-gray-300">{{ jira()?.projekt }} · {{ jira()?.url }}</p>
        } @else {
          <p class="mt-4 text-theme-sm text-gray-500">{{ (free() ? 'Verfügbar ab dem Plan Team.' : 'Jira verbinden Administratoren.') | t }}</p>
        }
      </section>

      <section class="card p-5 md:p-6 xl:col-span-2">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">Dependency-Track</h2>
          @if (dt()?.verbunden) {
            <span class="rounded-full bg-success-50 px-2.5 py-0.5 text-theme-xs font-medium text-success-700 dark:bg-success-500/15 dark:text-success-400">{{ 'Verbunden' | t }}</span>
          }
        </div>
        <p class="mt-1 max-w-3xl text-theme-sm text-gray-500">{{ 'Ihr nutzt schon OWASP Dependency-Track? Secupipe holt die SBOMs eurer Projekte von dort, gleicht sie alle sechs Stunden ab und ergänzt Fristen, Nachweise und Fixes. An euren Pipelines ändert sich nichts.' | t }}</p>
        @if (dt()?.verbunden) {
          <p class="mt-4 text-theme-sm text-gray-700 dark:text-gray-300" role="status">
            @if (dt()?.laeuft) {
              {{ 'Übernahme läuft …' | t }}
            } @else if (dt()?.letzterAbgleich; as z) {
              {{ 'Zuletzt übernommen: {n} Projekte,' | t: { n: dt()?.projekte ?? 0 } }} {{ date(z) | datum: 'zeit' }}
            } @else {
              {{ 'Noch nichts übernommen.' | t }}
            }
          </p>
          @if (!dt()?.laeuft && dt()?.letzterFehler; as f) {
            <p class="mt-2 rounded-lg bg-error-50 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/15 dark:text-error-400" role="alert">{{ f | t }}</p>
          }
          @if (!dt()?.laeuft && (dt()?.ausgelassen ?? 0) > 0) {
            <p class="mt-2 rounded-lg bg-warning-50 px-3 py-2 text-theme-sm text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">{{ '{n} weitere Projekte wurden nicht übernommen: Im kostenlosen Plan ist ein Projekt enthalten.' | t: { n: dt()?.ausgelassen ?? 0 } }}</p>
          }
        }
        @if (store.isAdmin()) {
          <form class="mt-4 grid max-w-3xl gap-3 md:grid-cols-2" (submit)="$event.preventDefault(); saveDT()">
            <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'Adresse der API' | t }}
              <input class="field mt-1.5 w-full" name="dturl" type="url" [(ngModel)]="df.url" placeholder="https://dtrack.firma.de" required />
            </label>
            <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ 'API-Schlüssel' | t }}
              <input class="field mt-1.5 w-full font-mono text-theme-xs" name="dttok" type="password" autocomplete="off" [(ngModel)]="df.token" [placeholder]="dt()?.verbunden ? ('gespeichert – leer lassen, um es zu behalten' | t) : ''" />
            </label>
            <div class="flex flex-wrap gap-2 md:col-span-2">
              <button type="submit" class="btn btn-primary" [disabled]="busy() === 'dt'">{{ (busy() === 'dt' ? 'Verbindung wird geprüft …' : (dt()?.verbunden ? 'Speichern' : 'Verbinden')) | t }}</button>
              @if (dt()?.verbunden) {
                <button type="button" class="btn btn-outline" [disabled]="busy() === 'dt' || dt()?.laeuft" (click)="syncDT()">{{ 'Jetzt übernehmen' | t }}</button>
                <button type="button" class="btn btn-outline" [disabled]="busy() === 'dt'" (click)="disconnectDT()">{{ 'Trennen' | t }}</button>
              }
            </div>
            @if (dtMsg(); as m) {
              <p class="rounded-lg px-3 py-2 text-theme-sm md:col-span-2" [class]="m.ok ? 'bg-success-25 text-success-800 dark:bg-success-500/10 dark:text-success-300' : 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400'" [attr.role]="m.ok ? 'status' : 'alert'">{{ m.text | t }}</p>
            }
            <p class="text-theme-xs text-gray-500 md:col-span-2">{{ 'Den API-Schlüssel legt ihr in Dependency-Track unter Administration → Access Management → Teams an; das Team braucht nur die Berechtigung VIEW_PORTFOLIO. Die Instanz muss aus dem Internet über https erreichbar sein. Übernommen werden aktive Projekte, die eine SBOM enthalten.' | t }}</p>
          </form>
        } @else if (!dt()?.verbunden) {
          <p class="mt-4 text-theme-sm text-gray-500">{{ 'Dependency-Track verbinden Administratoren.' | t }}</p>
        }
      </section>
    </div>
  `,
})
export class Integrations {
  protected store = inject(Store);
  protected arten = ARTEN;
  protected schweren = SCHWEREN;
  /** Integrationen gibt es erst mit bezahltem Plan (Team, Enterprise) */
  protected free = computed(() => this.store.billing()?.plan === 'free');
  protected channels = signal<Channel[]>([]);
  protected jira = signal<JiraConfig | null>(null);
  protected dt = signal<DependencyTrackConfig | null>(null);
  protected art = signal<Art>(ARTEN[0]);
  protected busy = signal<string | null>(null);
  protected error = signal<string | null>(null);
  protected notice = signal<string | null>(null);
  /** Rückmeldung direkt unter dem jeweiligen Formular, damit sie beim Klick sichtbar ist */
  protected formMsg = signal<{ ok: boolean; text: string } | null>(null);
  protected jiraMsg = signal<{ ok: boolean; text: string } | null>(null);
  protected dtMsg = signal<{ ok: boolean; text: string } | null>(null);
  protected df = { url: '', token: '' };
  private dtTimer: ReturnType<typeof setTimeout> | null = null;
  protected form = { name: '', ziel: '', geheimnis: '', chat: '', minSchwere: 'hoch' as Severity, info: false, bericht: false };
  protected jf = { url: '', email: '', token: '', projekt: '', typ: 'Task', autoSchwere: '' as Severity | '' };
  protected date = (s: string) => new Date(s);
  protected artName = (a: ChannelArt) => ARTEN.find((x) => x.id === a)?.name ?? a;
  protected has = (f: Art['felder'][number]) => this.art().felder.includes(f);

  constructor() {
    this.load();
  }

  private async load() {
    try {
      const [c, j, d] = await Promise.all([this.store.listChannels(), this.store.getJira(), this.store.getDependencyTrack()]);
      this.channels.set(c);
      this.jira.set(j);
      this.setDT(d);
      if (j.verbunden) this.jf = { url: j.url ?? '', email: j.email ?? '', token: '', projekt: j.projekt ?? '', typ: j.typ ?? 'Task', autoSchwere: j.autoSchwere ?? '' };
    } catch (err) {
      this.error.set((err as Error).message);
    }
  }

  private async run(key: string, fn: () => Promise<unknown>, ok?: string) {
    this.busy.set(key);
    // Meldungen gehören zum Formular (Kanal anlegen, Jira) oder zur Liste oben
    const target = key === 'neu' ? this.formMsg : key === 'jira' ? this.jiraMsg : key === 'dt' ? this.dtMsg : null;
    this.error.set(null);
    this.notice.set(null);
    target?.set(null);
    try {
      await fn();
      if (ok) target ? target.set({ ok: true, text: ok }) : this.notice.set(ok);
      return true;
    } catch (err) {
      const text = (err as Error).message;
      target ? target.set({ ok: false, text }) : this.error.set(text);
      return false;
    } finally {
      this.busy.set(null);
    }
  }

  /** Pflichtfelder vor dem Absenden prüfen; die Browser-Prüfung ist in Angular-Formularen abgeschaltet */
  private missingChannel(): string | null {
    const f = this.form;
    if (!f.name.trim()) return t('Bitte einen Namen angeben, z. B. den Kanal oder das Team.');
    if (this.has('url') || this.has('homeserver')) {
      if (!f.ziel.trim()) return t(this.has('homeserver') ? 'Bitte die Adresse des Homeservers angeben.' : 'Bitte die Webhook-URL einfügen.');
      if (!/^https:\/\/\S+$/.test(f.ziel.trim())) return t('Bitte eine vollständige https-Adresse angeben.');
    }
    if (this.has('mail') && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(f.ziel.trim())) return t('Bitte eine gültige E-Mail-Adresse angeben.');
    if ((this.has('token') || this.has('bot')) && !f.geheimnis.trim()) return t(this.has('bot') ? 'Bitte das Bot-Token einfügen.' : 'Bitte das Zugriffstoken einfügen.');
    if ((this.has('room') || this.has('chat')) && !f.chat.trim()) return t(this.has('room') ? 'Bitte die Raum-ID angeben.' : 'Bitte die Chat-ID angeben.');
    return null;
  }

  private missingJira(): string | null {
    const j = this.jf;
    if (!/^https:\/\/\S+$/.test(j.url.trim())) return t('Bitte die Jira-Adresse angeben, z. B. https://firma.atlassian.net.');
    if (!j.projekt.trim()) return t('Bitte den Projektschlüssel angeben, z. B. SEC.');
    if (!j.token.trim() && !this.jira()?.verbunden) return t('Bitte das API-Token angeben.');
    return null;
  }

  protected pick(a: Art) {
    this.art.set(a);
    this.formMsg.set(null);
    this.form = { ...this.form, ziel: '', geheimnis: '', chat: '' };
  }

  protected async create() {
    const missing = this.missingChannel();
    if (missing) {
      this.formMsg.set({ ok: false, text: missing });
      return;
    }
    const a = this.art();
    const ok = await this.run('neu', () =>
      this.store.createChannel({ art: a.id, name: this.form.name.trim(), ziel: this.form.ziel.trim(), geheimnis: this.form.geheimnis.trim(), chat: this.form.chat.trim(), minSchwere: this.form.minSchwere, info: this.form.info, bericht: this.form.bericht }),
      t('Kanal angelegt. Mit »Testen« prüfst du, ob die Nachricht ankommt.'),
    );
    if (ok) {
      this.form = { name: '', ziel: '', geheimnis: '', chat: '', minSchwere: this.form.minSchwere, info: this.form.info, bericht: this.form.bericht };
      this.channels.set(await this.store.listChannels());
    }
  }

  protected async test(c: Channel) {
    await this.run(c.id, () => this.store.testChannel(c.id), t('Testnachricht an »{name}« zugestellt.', { name: c.name }));
    this.channels.set(await this.store.listChannels());
  }

  protected async toggle(c: Channel) {
    if (await this.run(c.id, () => this.store.updateChannel(c.id, { aktiv: !c.aktiv }))) this.channels.set(await this.store.listChannels());
  }

  protected async setMin(c: Channel, s: Severity) {
    if (await this.run(c.id, () => this.store.updateChannel(c.id, { minSchwere: s }))) this.channels.set(await this.store.listChannels());
  }

  protected async setFlag(c: Channel, flag: 'info' | 'bericht', on: boolean) {
    if (await this.run(c.id, () => this.store.updateChannel(c.id, { [flag]: on }))) this.channels.set(await this.store.listChannels());
  }

  protected async reportNow(c: Channel) {
    await this.run(c.id, () => this.store.sendReport(c.id), t('Tagesbericht an »{name}« zugestellt.', { name: c.name }));
    this.channels.set(await this.store.listChannels());
  }

  protected async remove(c: Channel) {
    if (!confirm(t('Kanal »{name}« entfernen? Er bekommt dann keine Alarme mehr.', { name: c.name }))) return;
    if (await this.run(c.id, () => this.store.deleteChannel(c.id))) this.channels.set(await this.store.listChannels());
  }

  protected async saveJira() {
    const missing = this.missingJira();
    if (missing) {
      this.jiraMsg.set({ ok: false, text: missing });
      return;
    }
    const ok = await this.run('jira', () => this.store.saveJira({ ...this.jf, projekt: this.jf.projekt.trim().toUpperCase() }), t('Jira ist verbunden.'));
    if (ok) {
      this.jf.token = '';
      this.jira.set(await this.store.getJira());
    }
  }

  protected async disconnect() {
    if (!confirm(t('Jira-Verbindung trennen? Bestehende Tickets bleiben in Jira erhalten.'))) return;
    if (await this.run('jira', () => this.store.deleteJira(), t('Jira-Verbindung getrennt.'))) {
      this.jira.set({ verbunden: false });
      this.jf = { url: '', email: '', token: '', projekt: '', typ: 'Task', autoSchwere: '' };
    }
  }

  /** Stand der Anbindung übernehmen; solange eine Übernahme läuft, alle drei Sekunden nachfragen */
  private setDT(d: DependencyTrackConfig) {
    this.dt.set(d);
    if (d.verbunden && !this.df.url) this.df.url = d.url ?? '';
    if (this.dtTimer) clearTimeout(this.dtTimer);
    this.dtTimer = null;
    if (d.laeuft) {
      this.dtTimer = setTimeout(async () => {
        try {
          const next = await this.store.getDependencyTrack();
          this.setDT(next);
          if (!next.laeuft) await this.store.afterImport();
        } catch {
          // nächster Besuch der Seite zeigt den Stand
        }
      }, 3000);
    }
  }

  protected async saveDT() {
    if (!/^https?:\/\/\S+$/.test(this.df.url.trim())) {
      this.dtMsg.set({ ok: false, text: t('Bitte die Adresse eurer Dependency-Track-API angeben, z. B. https://dtrack.firma.de.') });
      return;
    }
    if (!this.df.token.trim() && !this.dt()?.verbunden) {
      this.dtMsg.set({ ok: false, text: t('Bitte den API-Schlüssel angeben.') });
      return;
    }
    const ok = await this.run('dt', () => this.store.saveDependencyTrack({ url: this.df.url.trim(), token: this.df.token.trim() }), t('Dependency-Track ist verbunden. Die Projekte werden jetzt übernommen.'));
    if (ok) {
      this.df = { url: '', token: '' };
      this.setDT({ ...(await this.store.getDependencyTrack()), laeuft: true });
    }
  }

  protected async syncDT() {
    if (await this.run('dt', () => this.store.syncDependencyTrack())) this.setDT({ ...this.dt()!, laeuft: true });
  }

  protected async disconnectDT() {
    if (!confirm(t('Verbindung zu Dependency-Track trennen? Bereits übernommene SBOMs und Befunde bleiben erhalten.'))) return;
    if (await this.run('dt', () => this.store.deleteDependencyTrack(), t('Verbindung zu Dependency-Track getrennt.'))) {
      this.df = { url: '', token: '' };
      this.setDT({ verbunden: false });
    }
  }

  // lang() wird gelesen, damit Texte beim Sprachwechsel neu gerendert werden
  protected _l = computed(() => lang());
}
