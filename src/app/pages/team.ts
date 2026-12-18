import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Rolle, Store } from '../core/data/store.service';
import { DatumPipe, SpIcon } from '../shared/ui/ui';
import { TPipe, t } from '../core/i18n/i18n';

const ROLLEN: { id: Rolle; label: string; text: string }[] = [
  { id: 'admin', label: 'Administrator', text: 'Alles, inklusive Team, Einladungen und Module' },
  { id: 'mitglied', label: 'Mitglied', text: 'Fachliche Arbeit: Bewertungen, Meldungen, Policies' },
  { id: 'pruefer', label: 'Prüfer', text: 'Nur lesen, etwa für Auditoren' },
];

@Component({
  selector: 'sp-team',
  imports: [FormsModule, SpIcon, DatumPipe, TPipe],
  template: `
    <div class="mb-6">
      <h1 class="text-title-sm font-semibold text-gray-800 dark:text-white/90">{{ 'Team' | t }}</h1>
      <p class="mt-1 text-theme-sm text-gray-500 dark:text-gray-400">{{ 'Wer in {firma} mit Secupipe arbeitet. Jede Firma hat ihr eigenes Team und ihre eigenen Daten.' | t: { firma: store.org().name } }}</p>
    </div>

    @if (store.isAdmin()) {
      <section class="card mb-6 p-5 md:p-6">
        <h2 class="text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Person einladen' | t }}</h2>
        <p class="mb-4 text-theme-sm text-gray-500">{{ 'Du bekommst einen Einladungslink, den du per E-Mail oder Chat weitergibst. Er gilt einmal und 7 Tage.' | t }}</p>
        <form class="flex flex-wrap items-end gap-3" (submit)="invite($event)">
          <label class="min-w-[240px] flex-1 text-theme-sm font-medium text-gray-700 dark:text-gray-300">
            {{ 'E-Mail' | t }}
            <input class="field mt-1.5 w-full" type="email" name="email" [(ngModel)]="email" required [placeholder]="'name@firma.de' | t" autocomplete="off" />
          </label>
          <label class="text-theme-sm font-medium text-gray-700 dark:text-gray-300">
            {{ 'Rolle' | t }}
            <select class="field mt-1.5 block" name="rolle" [(ngModel)]="rolle">
              @for (r of rollen; track r.id) { <option [value]="r.id">{{ r.label | t }}</option> }
            </select>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="sending() || !email.includes('@')">{{ (sending() ? 'Wird erstellt …' : 'Einladen') | t }}</button>
        </form>
        @if (link()) {
          <div class="mt-4 rounded-xl border border-success-200 bg-success-25 p-4 dark:border-success-500/30 dark:bg-success-500/10" role="status">
            <p class="text-theme-sm font-medium text-success-800 dark:text-success-300">{{ 'Einladungslink für {email}' | t: { email: lastEmail() } }}</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <input class="field min-w-0 flex-1 font-mono text-theme-xs" [value]="link()" readonly [attr.aria-label]="'Einladungslink' | t" (focus)="$any($event.target).select()" />
              <button type="button" class="btn btn-outline btn-sm h-10" (click)="copy()">{{ (copied() ? 'Kopiert' : 'Kopieren') | t }}</button>
              <a class="btn btn-outline btn-sm h-10" [href]="mailto()">{{ 'Per E-Mail senden' | t }}</a>
            </div>
          </div>
        }
        @if (error()) {
          <p class="mt-3 rounded-lg bg-error-25 px-3 py-2 text-theme-sm text-error-700 dark:bg-error-500/10 dark:text-error-400" role="alert">{{ error() }}</p>
        }
      </section>
    }

    <section class="card overflow-x-auto">
      <table class="min-w-full">
        <thead><tr class="border-b border-gray-100 dark:border-gray-800"><th class="th ps-5">{{ 'Person' | t }}</th><th class="th">{{ 'Rolle' | t }}</th><th class="th">{{ 'Dabei seit' | t }}</th><th class="th pe-5"></th></tr></thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          @for (m of store.members(); track m.userId) {
            <tr>
              <td class="td ps-5">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ m.name || m.email || ('Unbekannt' | t) }}</span>
                @if (m.ich) { <span class="ms-2 rounded bg-gray-100 px-1.5 py-0.5 text-theme-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">{{ 'du' | t }}</span> }
                <span class="block text-theme-xs text-gray-500">{{ m.email }}</span>
              </td>
              <td class="td">
                @if (store.isAdmin()) {
                  <select class="field h-9" [ngModel]="m.rolle" (ngModelChange)="store.setMemberRole(m.userId, $event)" [attr.aria-label]="'Rolle von {name}' | t: { name: m.name || m.email }" [disabled]="store.busy()">
                    @for (r of rollen; track r.id) { <option [value]="r.id">{{ r.label | t }}</option> }
                  </select>
                } @else {
                  {{ label(m.rolle) }}
                }
              </td>
              <td class="td whitespace-nowrap">{{ date(m.seit) | datum }}</td>
              <td class="td pe-5 text-end">
                @if (store.isAdmin() && !m.ich) {
                  <button type="button" class="btn btn-outline btn-sm" [disabled]="store.busy()" (click)="remove(m.userId, m.name || m.email)">{{ 'Entfernen' | t }}</button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </section>

    @if (store.isAdmin() && store.invitations().length) {
      <section class="card mt-6 overflow-x-auto">
        <h2 class="px-5 pt-5 pb-2 text-base font-semibold text-gray-800 dark:text-white/90">{{ 'Offene Einladungen' | t }}</h2>
        <table class="min-w-full">
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            @for (i of store.invitations(); track i.id) {
              <tr>
                <td class="td ps-5">{{ i.email }}</td>
                <td class="td">{{ label(i.rolle) }}</td>
                <td class="td whitespace-nowrap text-gray-500">{{ 'gültig bis {datum}' | t: { datum: (date(i.gueltigBis) | datum) } }}</td>
                <td class="td pe-5 text-end"><button type="button" class="btn btn-outline btn-sm" (click)="store.revokeInvitation(i.id)">{{ 'Zurückziehen' | t }}</button></td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    }

    <section class="mt-6 grid gap-3 md:grid-cols-3">
      @for (r of rollen; track r.id) {
        <div class="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
          <p class="flex items-center gap-2 text-theme-sm font-semibold text-gray-800 dark:text-white/90"><sp-icon name="shieldCheck" size="16" />{{ r.label | t }}</p>
          <p class="mt-1 text-theme-xs text-gray-500">{{ r.text | t }}</p>
        </div>
      }
    </section>
  `,
})
export class Team {
  protected store = inject(Store);
  protected rollen = ROLLEN;
  protected email = '';
  protected rolle: Rolle = 'mitglied';
  protected sending = signal(false);
  protected link = signal<string | null>(null);
  protected lastEmail = signal('');
  protected copied = signal(false);
  protected error = signal<string | null>(null);

  constructor() {
    this.store.loadTeam().catch((e) => this.error.set(e.message));
  }

  protected label = (r: Rolle) => t(ROLLEN.find((x) => x.id === r)?.label ?? r);
  protected date = (s: string) => new Date(s);

  protected async invite(e: Event) {
    e.preventDefault();
    this.sending.set(true);
    this.error.set(null);
    this.copied.set(false);
    try {
      this.link.set(await this.store.invite(this.email.trim(), this.rolle));
      this.lastEmail.set(this.email.trim());
      this.email = '';
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.sending.set(false);
    }
  }

  protected async copy() {
    await navigator.clipboard.writeText(this.link()!);
    this.copied.set(true);
  }

  protected mailto() {
    const firma = this.store.org().name;
    const subject = t('Einladung zu {firma} auf Secupipe', { firma });
    const body = t('Hallo,\n\nich lade dich zu {firma} auf Secupipe ein:\n{link}\n\nDer Link gilt 7 Tage.', { firma, link: this.link() ?? '' });
    return `mailto:${encodeURIComponent(this.lastEmail())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  protected remove(userId: string, name: string) {
    if (confirm(t('{name} aus dem Team entfernen?', { name }))) this.store.removeMember(userId);
  }
}
