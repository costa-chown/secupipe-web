import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { Auth, rememberReturn } from './core/data/auth.service';
import { DEPLOYMENT } from './core/data/api-config';
import { Shell } from './layout/shell';
import { Login } from './pages/login';
import { InviteAccept, Onboarding } from './pages/onboarding';
import { Team } from './pages/team';
import { BillingPage } from './pages/billing';
import { HerkunftPage } from './pages/herkunft';
import { Overview } from './pages/overview';
import { Findings } from './pages/findings';
import { Reports } from './pages/reports';
import { Infra, ProductDetail, Products, SbomDetail, Sboms } from './pages/inventory';
import { EvidencePage, Requirements } from './pages/compliance';
import { Policies } from './pages/richtlinien';
import { Komponenten } from './pages/komponenten';
import { Projects, Settings, Suppliers } from './pages/modules';
import { Protocol } from './pages/protocol';
import { Pipelines } from './pages/pipelines';
import { Integrations } from './pages/integrations';
import { ArchitekturPage } from './pages/architektur';

/** Nur angemeldete Nutzer sehen die App; alle anderen landen auf der Login-Seite. */
const signedIn = (_route: unknown, state: { url: string }) => {
  if (!inject(Auth).user()) {
    // nach der Anmeldung zur aufgerufenen Seite zurückkehren
    rememberReturn(state.url);
    return inject(Router).parseUrl('/login');
  }
  // nach der Anmeldung zurück zu einer offenen Einladung
  const invite = pendingInvite();
  return invite ? inject(Router).parseUrl(`/einladung/${invite}`) : true;
};

function pendingInvite(): string | null {
  try {
    return localStorage.getItem('sp-invite');
  } catch {
    return null;
  }
}
const signedOut = () => (inject(Auth).user() ? inject(Router).parseUrl('/') : true);

export const routes: Routes = [
  { path: 'login', component: Login, canActivate: [signedOut], title: 'Anmelden · Secupipe' },
  { path: 'callback', redirectTo: '' },
  { path: 'einladung/:token', component: InviteAccept, title: 'Einladung · Secupipe' },
  { path: 'willkommen', component: Onboarding, canActivate: [signedIn], title: 'Firma anlegen · Secupipe' },
  {
    path: '',
    component: Shell,
    canActivate: [signedIn],
    children: [
      { path: '', component: Overview, title: 'Übersicht · Secupipe' },
      { path: 'schwachstellen', component: Findings, title: 'Schwachstellen · Secupipe' },
      { path: 'meldungen', component: Reports, title: 'Meldungen · Secupipe' },
      { path: 'produkte', component: Products, title: 'Produkte · Secupipe' },
      { path: 'produkte/:id', component: ProductDetail, title: 'Produkt · Secupipe' },
      { path: 'infrastruktur', component: Infra, title: 'Infrastruktur · Secupipe' },
      { path: 'sboms', component: Sboms, title: 'SBOMs · Secupipe' },
      { path: 'sboms/:id', component: SbomDetail, title: 'SBOM · Secupipe' },
      { path: 'komponenten', component: Komponenten, title: 'Komponenten · Secupipe' },
      { path: 'pipelines', component: Pipelines, title: 'Pipelines · Secupipe' },
      { path: 'integrationen', component: Integrations, title: 'Integrationen · Secupipe' },
      { path: 'policies', component: Policies, title: 'Policies · Secupipe' },
      { path: 'architektur', component: ArchitekturPage, title: 'Architektur · Secupipe' },
      { path: 'anforderungen', component: Requirements, title: 'Anforderungen · Secupipe' },
      { path: 'nachweise', component: EvidencePage, title: 'Nachweise · Secupipe' },
      { path: 'protokoll', component: Protocol, title: 'Protokoll · Secupipe' },
      { path: 'kundenprojekte', component: Projects, title: 'Kundenprojekte · Secupipe' },
      { path: 'lieferanten', component: Suppliers, title: 'Lieferanten · Secupipe' },
      { path: 'team', component: Team, title: 'Team · Secupipe' },
      { path: 'abo', component: BillingPage, canActivate: [() => DEPLOYMENT !== 'self' || inject(Router).parseUrl('/')], title: 'Abo & Rechnung · Secupipe' },
      { path: 'herkunft', component: HerkunftPage, title: 'Herkunft · Secupipe' },
      { path: 'einstellungen', component: Settings, title: 'Einstellungen · Secupipe' },
    ],
  },
  { path: '**', redirectTo: '' },
];
