import { DEPLOYMENT } from '../core/data/api-config';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Store } from '../core/data/store.service';
import { SpIcon } from '../shared/ui/ui';
import { SpLegalLinks } from '../shared/legal/legal';
import { Lang, TPipe, lang, setLang, t } from '../core/i18n/i18n';
import { Auth } from '../core/data/auth.service';
import { Module } from '../core/data/models';
import { NavHistory } from '../core/nav-history';

interface NavItem {
  label: string;
  icon: string;
  path: string;
  module?: Module;
  /** nur für die eigene Firma (INTERNAL_TENANTS) */
  intern?: boolean;
  /** nur im gehosteten Dienst (Abrechnung, Herkunft), nicht im Selbstbetrieb */
  hosted?: boolean;
  count?: () => number;
}

@Component({
  selector: 'sp-logo',
  template: `
    <span class="flex items-center gap-2.5">
      <svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="12" class="fill-brand-500" />
        <path d="M24 8.5 37 13.5v9.5c0 8-5.6 13.6-13 16.5C16.6 36.6 11 31 11 23v-9.5z" fill="none" stroke="#fff" stroke-width="3.2" stroke-linejoin="round" />
        <path d="M4 24h13" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".7" />
        <path d="m18.5 24 4 4 7.5-8" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      @if (full) {
        <span class="text-xl font-semibold tracking-tight text-gray-900 dark:text-white">secu<span class="text-brand-500 dark:text-brand-400">pipe</span></span>
      }
    </span>
  `,
  inputs: ['full'],
})
export class SpLogo {
  full = true;
}

@Component({
  selector: 'sp-shell',
  host: { '(document:click)': 'closeMenus($event)', '(document:keydown.escape)': 'orgMenu.set(false); userMenu.set(false)' },
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, SpIcon, SpLogo, TPipe, SpLegalLinks],
  template: `
    <div class="min-h-screen xl:flex">
      <!-- Seitenleiste -->
      <aside
        class="fixed inset-y-0 start-0 z-50 flex flex-col border-e border-gray-200 bg-white px-5 transition-all duration-300 dark:border-gray-800 dark:bg-gray-900"
        [class.w-[290px]]="wide()"
        [class.w-[90px]]="!wide()"
        [class.max-xl:-translate-x-full]="!mobileOpen()"
        [class.translate-x-0]="mobileOpen()"
        (mouseenter)="hover.set(true)"
        (mouseleave)="hover.set(false)"
        [attr.aria-label]="'Hauptnavigation' | t"
      >
        <a routerLink="/" class="flex py-7" [class.xl:justify-center]="!wide()">
          <sp-logo [full]="wide()" />
        </a>

        @if (wide()) {
          @if (store.tenants().length < 2) {
          <div class="mb-5 flex items-center gap-3 rounded-xl border border-gray-200 p-2.5 dark:border-gray-800">
            <span class="flex size-9 items-center justify-center rounded-lg bg-brand-50 text-theme-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">{{ store.org().kurz }}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ store.org().name }}</span>
            </span>
          </div>
          } @else {
          <div class="relative mb-5" #orgBox>
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-xl border border-gray-200 p-2.5 text-start hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5"
            (click)="orgMenu.set(!orgMenu())"
            [attr.aria-expanded]="orgMenu()"
            aria-haspopup="listbox"
            [title]="'Firma wechseln' | t"
          >
            <span class="flex size-9 items-center justify-center rounded-lg bg-brand-50 text-theme-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">{{ store.org().kurz }}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ store.org().name }}</span>
            </span>
            <sp-icon name="chevronDown" size="16" class="text-gray-400" />
          </button>
          @if (orgMenu()) {
            <ul class="absolute inset-x-0 top-full z-10 mt-1 rounded-xl border border-gray-200 bg-white p-1 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900" role="listbox" [attr.aria-label]="'Firma wählen' | t">
              @for (c of store.tenants(); track c.id) {
                <li>
                  <button type="button" role="option" [attr.aria-selected]="store.company() === c.id" class="flex w-full flex-col rounded-lg px-3 py-2 text-start hover:bg-gray-100 dark:hover:bg-white/5" [class]="store.company() === c.id ? 'bg-brand-50 dark:bg-brand-500/15' : ''" (click)="pick(c.id!)">
                    <span class="text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ c.name }}</span>
                  </button>
                </li>
              }
              <li class="mt-1 border-t border-gray-100 pt-1 dark:border-gray-800">
                <a routerLink="/willkommen" class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-theme-sm font-medium text-brand-600 hover:bg-gray-100 dark:text-brand-400 dark:hover:bg-white/5" (click)="orgMenu.set(false)">+ {{ 'Neue Firma anlegen' | t }}</a>
              </li>
            </ul>
          }
          </div>
          }
        }

        <nav class="no-scrollbar flex flex-1 flex-col gap-6 overflow-y-auto pb-6">
          @for (group of groups(); track group.title) {
            <div>
              <h2 class="mb-3 flex text-xs leading-5 text-gray-400 uppercase" [class.xl:justify-center]="!wide()">
                {{ wide() ? (group.title | t) : '···' }}
              </h2>
              <ul class="flex flex-col gap-1">
                @for (item of group.items; track item.path) {
                  <li>
                    <a
                      [routerLink]="item.path"
                      [state]="{ menu: true }"
                      routerLinkActive="menu-item-active"
                      #rla="routerLinkActive"
                      [routerLinkActiveOptions]="{ exact: item.path === '/' }"
                      class="menu-item"
                      [class.menu-item-inactive]="!rla.isActive"
                      [class.xl:justify-center]="!wide()"
                      [attr.title]="wide() ? null : (item.label | t)"
                      (click)="mobileOpen.set(false)"
                    >
                      <sp-icon [name]="item.icon" size="22" [class.text-brand-500]="rla.isActive" [class.text-gray-500]="!rla.isActive" />
                      @if (wide()) {
                        <span>{{ item.label | t }}</span>
                        @if (item.count && item.count() > 0) {
                          <span class="ms-auto rounded-full bg-brand-50 px-2 py-0.5 text-theme-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">{{ item.count() }}</span>
                        }
                      }
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
        </nav>

        @if (wide() && !selfHosted) {
          <p class="mb-3 rounded-xl bg-gray-50 px-4 py-3 text-theme-xs text-gray-500 dark:bg-white/[0.03] dark:text-gray-400">
            {{ 'Beispieldaten: Firmen, Produkte und CVE-Nummern sind erfunden.' | t }}
          </p>
          <sp-legal-links class="mb-5 block px-1" />
        }
      </aside>
      @if (mobileOpen()) {
        <div class="fixed inset-0 z-40 bg-gray-900/50 xl:hidden" (click)="mobileOpen.set(false)" aria-hidden="true"></div>
      }

      <!-- Inhalt -->
      <div class="min-w-0 flex-1 transition-all duration-300" [class.xl:ms-[290px]]="wide()" [class.xl:ms-[90px]]="!wide()" [class.xl:me-[380px]]="store.assistantOpen()">
        <header class="sticky top-0 z-30 flex w-full items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 xl:px-6 xl:py-4 dark:border-gray-800 dark:bg-gray-900">
          <button
            type="button"
            class="inline-flex size-10 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 lg:size-11 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-white/5"
            (click)="toggleSidebar()"
            [attr.aria-label]="'Seitenleiste umschalten' | t"
          >
            <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden="true"><rect y="0" width="16" height="1.5" rx=".75" /><rect y="5.25" width="9" height="1.5" rx=".75" /><rect y="10.5" width="16" height="1.5" rx=".75" /></svg>
          </button>

          <form class="relative hidden lg:block" (submit)="search($event)">
            <sp-icon name="search" size="18" class="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              #searchBox
              name="q"
              [(ngModel)]="q"
              class="field h-11 w-[360px] ps-11 pe-14 xl:w-[430px]"
              [placeholder]="'CVE, Komponente oder Asset suchen …' | t"
              [attr.aria-label]="'Suche' | t"
            />
            <kbd class="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-outfit text-theme-xs text-gray-500 dark:border-gray-800 dark:bg-white/[0.03]">⌘K</kbd>
          </form>

          <div class="ms-auto flex items-center gap-3">
            @if (!store.canWrite()) {
              <span class="hidden rounded-full bg-warning-50 px-3 py-1 text-theme-xs font-medium text-warning-700 md:inline dark:bg-warning-500/15 dark:text-warning-400" [title]="'Als Prüfer kannst du lesen, aber nichts ändern' | t">{{ 'Nur Lesezugriff' | t }}</span>
            }
            <button
              type="button"
              class="relative inline-flex size-11 items-center justify-center rounded-full border border-gray-200 text-gray-500 hover:bg-gray-100 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-white/5"
              (click)="toggleDark()"
              [attr.aria-label]="(dark() ? 'Helles Design' : 'Dunkles Design') | t"
            >
              @if (dark()) {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
              } @else {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
              }
            </button>
            @if (store.has('ki')) {
            <button
              type="button"
              class="inline-flex h-11 items-center gap-2 rounded-full border px-4 text-theme-sm font-medium transition-colors"
              [class]="store.assistantOpen() ? 'border-brand-500 bg-brand-500 text-white' : 'border-gray-200 text-gray-700 hover:bg-gray-100 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-white/5'"
              (click)="store.assistantOpen.set(!store.assistantOpen())"
              [attr.aria-pressed]="store.assistantOpen()"
            >
              <sp-icon name="sparkles" size="18" />
              <span class="hidden sm:inline">{{ 'KI-Assistent' | t }}</span>
            </button>
            }
            <div class="relative" #userBox>
              <button type="button" class="flex items-center gap-3 rounded-full text-start" (click)="userMenu.set(!userMenu())" [attr.aria-expanded]="userMenu()" aria-haspopup="menu" [attr.aria-label]="'Benutzermenü' | t">
                <span class="flex size-11 items-center justify-center rounded-full bg-gray-100 text-theme-sm font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300">{{ initials(auth.name()) }}</span>
                <span class="hidden 2xl:block">
                  <span class="block text-theme-sm font-medium text-gray-700 dark:text-gray-300">{{ auth.name() }}</span>
                  <span class="block text-theme-xs text-gray-500">{{ auth.user()?.email }}</span>
                </span>
                <sp-icon name="chevronDown" size="16" class="hidden text-gray-400 sm:block" />
              </button>
              @if (userMenu()) {
                <div class="absolute end-0 top-full z-30 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-1 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900" role="menu">
                  <div class="border-b border-gray-100 px-3 py-2.5 dark:border-gray-800">
                    <p class="truncate text-theme-sm font-medium text-gray-800 dark:text-white/90">{{ auth.name() }}</p>
                    <p class="truncate text-theme-xs text-gray-500">{{ auth.user()?.email }}</p>
                  </div>
                  @if (store.isAdmin() || store.tenants().length > 1) {
                    <a routerLink="/willkommen" role="menuitem" class="mt-1 flex w-full items-center rounded-lg px-3 py-2 text-theme-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5" (click)="userMenu.set(false)">{{ 'Neue Firma anlegen' | t }}</a>
                  }
                  <div class="mt-1 flex items-center justify-between gap-2 px-3 py-2" role="group" [attr.aria-label]="'Sprache' | t">
                    <span class="text-theme-sm text-gray-700 dark:text-gray-300">{{ 'Sprache' | t }}</span>
                    <span class="flex rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800">
                      @for (l of langs; track l.id) {
                        <button type="button" class="h-7 rounded-md px-2.5 text-theme-xs font-medium" [class]="tab(lang() === l.id)" [attr.aria-pressed]="lang() === l.id" [attr.lang]="l.id" (click)="setLang(l.id)">{{ l.label }}</button>
                      }
                    </span>
                  </div>
                  @if (auth.mode === 'cookie') {
                    <button type="button" role="menuitem" class="flex w-full items-center rounded-lg px-3 py-2 text-start text-theme-sm text-gray-700 hover:bg-gray-100 disabled:opacity-60 dark:text-gray-300 dark:hover:bg-white/5" [disabled]="pwState() === 'busy'" (click)="changePassword()">{{ 'Passwort ändern' | t }}</button>
                    @if (pwState() === 'sent') {
                      <p class="px-3 pb-2 text-theme-xs text-success-600 dark:text-success-500" role="status">{{ 'Wir haben Ihnen einen Link zum Ändern des Passworts per E-Mail geschickt.' | t }}</p>
                    } @else if (pwState() === 'error') {
                      <p class="px-3 pb-2 text-theme-xs text-error-600 dark:text-error-500" role="alert">{{ pwError() }}</p>
                    }
                  }
                  <button type="button" role="menuitem" class="flex w-full items-center rounded-lg px-3 py-2 text-start text-theme-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5" (click)="auth.signOut()">{{ 'Abmelden' | t }}</button>
                </div>
              }
            </div>
          </div>
        </header>

        @if (store.loading()) {
          <div class="h-0.5 w-full overflow-hidden bg-brand-50 dark:bg-brand-500/10" role="progressbar" [attr.aria-label]="'Daten werden geladen' | t"><div class="h-full w-1/3 animate-pulse bg-brand-500"></div></div>
        }
        <main class="mx-auto w-full max-w-(--breakpoint-2xl) p-4 md:p-6">
          @if (trialNotice(); as n) {
            <div class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-theme-sm" [class]="n.expired ? 'border-error-200 bg-error-25 text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400' : 'border-brand-200 bg-brand-25 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300'" role="status">
              <span>{{ n.text }}</span>
              <a routerLink="/abo" class="btn btn-sm" [class]="n.expired ? 'btn-primary' : 'btn-outline'">{{ 'Abo ansehen' | t }}</a>
            </div>
          }
          @if (store.error()) {
            <div class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error-200 bg-error-25 px-4 py-3 text-theme-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400" role="alert">
              <span>{{ store.error() | t }}</span>
              <button type="button" class="btn btn-outline btn-sm" (click)="store.loadAll()">{{ 'Erneut laden' | t }}</button>
            </div>
          }
          @if (backLabel(); as label) {
            <button type="button" class="mb-4 inline-flex items-center gap-1.5 text-theme-sm text-gray-500 hover:text-gray-800 dark:hover:text-white/90" (click)="history.back()">
              <sp-icon name="arrowLeft" size="16" />{{ label }}
            </button>
          }
          <router-outlet />
        </main>
      </div>

      <!-- KI-Assistent -->
      @if (store.assistantOpen()) {
        <aside
          class="fixed inset-y-0 end-0 z-50 flex w-full max-w-[380px] flex-col border-s border-gray-200 bg-white shadow-theme-xl xl:z-20 xl:shadow-none dark:border-gray-800 dark:bg-gray-900"
          [attr.aria-label]="'KI-Assistent' | t"
        >
          <div class="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-800">
            <div class="flex items-center gap-2">
              <span class="flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15"><sp-icon name="sparkles" size="18" /></span>
              <div>
                <h2 class="text-theme-sm font-semibold text-gray-800 dark:text-white/90">{{ 'KI-Assistent' | t }}</h2>
                <p class="text-theme-xs text-gray-500">{{ 'Mistral Large · eigene Infrastruktur' | t }}</p>
              </div>
            </div>
            <button type="button" class="inline-flex size-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5" (click)="store.assistantOpen.set(false)" [attr.aria-label]="'Assistent schließen' | t">
              <sp-icon name="x" size="18" />
            </button>
          </div>
          <div #chatScroll class="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            @for (m of store.chat(); track $index) {
              @if (m.rolle === 'nutzer') {
                <div class="ms-10 rounded-2xl rounded-tr-sm bg-brand-500 px-4 py-2.5 text-theme-sm text-white">{{ m.text }}</div>
              } @else {
                <div class="me-6">
                  <div class="rounded-2xl rounded-tl-sm bg-gray-100 px-4 py-3 text-theme-sm text-gray-800 dark:bg-white/5 dark:text-white/90">{{ m.text | t }}</div>
                  @if (m.aktionen?.length) {
                    <div class="mt-2 flex flex-wrap gap-2">
                      @for (a of m.aktionen; track a.label) {
                        <a [routerLink]="a.route" class="btn btn-outline btn-sm h-8 rounded-full text-theme-xs">{{ a.label | t }}</a>
                      }
                    </div>
                  }
                </div>
              }
            }
            @if (store.thinking()) {
              <div class="me-6 inline-flex gap-1 rounded-2xl bg-gray-100 px-4 py-3 dark:bg-white/5" [attr.aria-label]="'Assistent schreibt' | t">
                <span class="size-1.5 animate-pulse rounded-full bg-gray-400"></span>
                <span class="size-1.5 animate-pulse rounded-full bg-gray-400 [animation-delay:150ms]"></span>
                <span class="size-1.5 animate-pulse rounded-full bg-gray-400 [animation-delay:300ms]"></span>
              </div>
            }
          </div>
          <div class="border-t border-gray-200 p-4 dark:border-gray-800">
            <div class="mb-2 flex flex-wrap gap-1.5">
              @for (s of suggestions; track s) {
                <button type="button" class="rounded-full border border-gray-200 px-2.5 py-1 text-theme-xs text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-white/5" (click)="store.ask(t(s))">{{ s | t }}</button>
              }
            </div>
            <form class="flex items-end gap-2" (submit)="send($event)">
              <textarea
                name="msg"
                [(ngModel)]="msg"
                rows="2"
                class="field h-auto min-h-11 flex-1 resize-none py-2.5"
                [placeholder]="'Frage stellen oder Aufgabe geben …' | t"
                (keydown.enter)="send($event)"
                [attr.aria-label]="'Nachricht an den Assistenten' | t"
              ></textarea>
              <button type="submit" class="btn btn-primary size-11 px-0" [disabled]="!msg.trim()" [attr.aria-label]="'Senden' | t"><sp-icon name="send" size="18" /></button>
            </form>
            <p class="mt-2 text-theme-xs text-gray-500">{{ 'Vorschläge werden erst nach deiner Freigabe übernommen und protokolliert.' | t }}</p>
          </div>
        </aside>
      }
    </div>
  `,
})
export class Shell {
  protected readonly selfHosted = DEPLOYMENT === 'self';
  protected store = inject(Store);
  private router = inject(Router);
  protected expanded = signal(true);
  protected hover = signal(false);
  protected mobileOpen = signal(false);
  protected dark = signal(readDark());
  protected wide = computed(() => this.expanded() || this.hover() || this.mobileOpen());
  protected q = '';
  protected msg = '';
  protected auth = inject(Auth);
  protected orgMenu = signal(false);
  protected lang = lang;
  protected setLang = setLang;
  protected t = t;
  protected langs: { id: Lang; label: string }[] = [
    { id: 'de', label: 'Deutsch' },
    { id: 'en', label: 'English' },
  ];
  protected userMenu = signal(false);
  protected pwState = signal<'' | 'busy' | 'sent' | 'error'>('');
  protected pwError = signal('');
  /** Passwort ändern: Die Anmeldung liegt bei WorkOS, das den Link an die Adresse des Kontos schickt. */
  protected async changePassword() {
    this.pwState.set('busy');
    try {
      await this.store.requestPasswordReset(lang());
      this.pwState.set('sent');
    } catch (e) {
      this.pwError.set(e instanceof Error && e.message ? e.message : t('Das hat nicht geklappt. Bitte später noch einmal versuchen.'));
      this.pwState.set('error');
    }
  }
  private orgBox = viewChild<ElementRef<HTMLElement>>('orgBox');
  private userBox = viewChild<ElementRef<HTMLElement>>('userBox');
  /** Firmenauswahl schließen, wenn außerhalb geklickt wird. */
  protected closeMenus(e: Event) {
    const t = e.target as Node;
    if (this.orgMenu() && !this.orgBox()?.nativeElement.contains(t)) this.orgMenu.set(false);
    if (this.userMenu() && !this.userBox()?.nativeElement.contains(t)) this.userMenu.set(false);
  }

  /** Hinweis in der letzten Woche der Testphase und danach. */
  protected trialNotice = computed(() => {
    lang();
    const b = this.store.billing();
    if (!b || b.status === 'active') return null;
    if (b.status === 'past_due') return { expired: false, text: t('Die letzte Zahlung ist offen. Bitte Zahlungsweise in »Abo & Rechnung« prüfen.') };
    if (b.status === 'canceled') return { expired: false, text: t('Das Abo ist beendet. Es gelten wieder die Limits des kostenlosen Plans.') };
    if (!b.trialEndsAt) return null;
    const days = Math.ceil((new Date(b.trialEndsAt).getTime() - this.store.now()) / 86_400_000);
    if (days <= 0) return { expired: true, text: t('Die Testphase ist abgelaufen. Daten bleiben lesbar; zum Weiterarbeiten bitte ein Abo abschließen.') };
    if (days <= 7) return { expired: false, text: t(days === 1 ? 'Die Testphase endet in 1 Tag.' : 'Die Testphase endet in {n} Tagen.', { n: days }) };
    return null;
  });
  protected suggestions = ['Welche Produkte nutzen openssl?', 'Nächste Meldung vorbereiten', 'Was fehlt fürs Audit?'];
  private searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');
  private chatScroll = viewChild<ElementRef<HTMLElement>>('chatScroll');

  protected history = inject(NavHistory);
  /** Beschriftung des Zurück-Links, z. B. »Zurück zu SBOMs«; null = kein Link (Start im Menü oder eigene Liste der Detailseite) */
  protected backLabel = computed(() => {
    const prev = this.history.previous();
    if (!prev) return null;
    lang();
    const path = prev.split(/[?#]/)[0];
    // Detailseiten haben schon einen eigenen Link zu ihrer Liste (»Alle SBOMs«)
    if (this.router.url.split(/[?#]/)[0].startsWith(path === '/' ? '//' : path + '/')) return null;
    const item = this.all.flatMap((g) => g.items).filter((i) => (i.path === '/' ? path === '/' : path === i.path || path.startsWith(i.path + '/')))[0];
    return item ? `${t('Zurück zu')} ${t(item.label)}` : t('Zurück');
  });

  private all: { title: string; items: NavItem[] }[] = [
    {
      title: 'Arbeit',
      items: [
        { label: 'Übersicht', icon: 'dashboard', path: '/' },
        { label: 'Schwachstellen', icon: 'shieldAlert', path: '/schwachstellen', count: () => this.store.openCount() },
        { label: 'Meldungen', icon: 'alarm', path: '/meldungen', count: () => this.store.reports().filter((r) => r.stufen.some((s) => s.status === 'aktiv')).length },
      ],
    },
    {
      title: 'Bestand',
      items: [
        { label: 'Produkte', icon: 'package', path: '/produkte', module: 'produkte' },
        { label: 'Infrastruktur', icon: 'server', path: '/infrastruktur', module: 'infrastruktur' },
        { label: 'SBOMs', icon: 'tree', path: '/sboms' },
        { label: 'Komponenten', icon: 'search', path: '/komponenten' },
        { label: 'Pipelines', icon: 'link', path: '/pipelines' },
        { label: 'Integrationen', icon: 'send', path: '/integrationen' },
        { label: 'Policies', icon: 'shieldCheck', path: '/policies' },
      ],
    },
    {
      title: 'Compliance',
      items: [
        { label: 'Architektur', icon: 'network', path: '/architektur', module: 'ki' },
        { label: 'Anforderungen', icon: 'clipboard', path: '/anforderungen' },
        { label: 'Nachweise', icon: 'fileCheck', path: '/nachweise' },
        { label: 'Protokoll', icon: 'history', path: '/protokoll' },
      ],
    },
    {
      title: 'Weitere',
      items: [
        { label: 'Kundenprojekte', icon: 'briefcase', path: '/kundenprojekte', module: 'kundenprojekte' },
        { label: 'Lieferanten', icon: 'truck', path: '/lieferanten', module: 'lieferanten' },
        { label: 'Team', icon: 'users', path: '/team' },
        { label: 'Abo & Rechnung', icon: 'card', path: '/abo', hosted: true },
        { label: 'Herkunft', icon: 'send', path: '/herkunft', intern: true, hosted: true },
        { label: 'Einstellungen', icon: 'settings', path: '/einstellungen' },
      ],
    },
  ];
  protected groups = computed(() => {
    this.store.modules();
    const intern = !!this.store.billing()?.intern;
    return this.all
      .map((g) => ({ ...g, items: g.items.filter((i) => (!i.module || this.store.has(i.module)) && (!i.intern || intern) && (!i.hosted || DEPLOYMENT !== 'self')) }))
      .filter((g) => g.items.length);
  });

  constructor() {
    document.documentElement.classList.toggle('dark', this.dark());
    effect(() => {
      this.store.chat();
      this.store.thinking();
      const el = this.chatScroll()?.nativeElement;
      if (el) setTimeout(() => (el.scrollTop = el.scrollHeight));
    });
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.searchBox()?.nativeElement.focus();
      }
    });
  }

  protected tab(on: boolean) {
    return on
      ? 'bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white'
      : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white';
  }

  protected initials = (n: string) => n.split(/[ @.]/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  protected pick(token: string) {
    this.orgMenu.set(false);
    this.store.setCompany(token);
    this.router.navigate(['/']);
  }

  protected toggleSidebar() {
    if (window.innerWidth >= 1280) this.expanded.update((v) => !v);
    else this.mobileOpen.update((v) => !v);
  }

  protected toggleDark() {
    this.dark.update((v) => !v);
    document.documentElement.classList.toggle('dark', this.dark());
    try {
      localStorage.setItem('sp-theme', this.dark() ? 'dark' : 'light');
    } catch {
      /* ignorieren */
    }
  }

  protected search(e: Event) {
    e.preventDefault();
    this.router.navigate(['/schwachstellen'], { queryParams: { q: this.q || null } });
  }

  protected send(e: Event) {
    e.preventDefault();
    if (!this.msg.trim()) return;
    this.store.ask(this.msg);
    this.msg = '';
  }
}

function readDark(): boolean {
  try {
    return localStorage.getItem('sp-theme') === 'dark';
  } catch {
    return false;
  }
}
