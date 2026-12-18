import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  AuditEntry,
  AuditQuery,
  ChatMessage,
  CustomerProject,
  Evidence,
  Finding,
  FixJob,
  FixModus,
  ArchLauf,
  ArchHingenommen,
  ArchGesamt,
  ArchFix,
  InfraAsset,
  Policy,
  Product,
  Report,
  Requirement,
  Sbom,
  SbomUpload,
  Supplier,
  VexJustification,
  VexStatus,
  Module,
  Channel,
  ChannelArt,
  JiraConfig,
  Bedingung,
  KomponentenSuche,
  Lizenzgruppe,
  PolicyVerstoss,
  VexErgebnis,
  DependencyTrackConfig,
  Severity,
} from './models';
import { API_URL } from './api-config';
import { Auth, rememberReturn } from './auth.service';
import { lang, t } from '../i18n/i18n';

export type Rolle = 'admin' | 'mitglied' | 'pruefer';

export interface Member {
  userId: string;
  name: string;
  email: string;
  rolle: Rolle;
  seit: string;
  ich: boolean;
}

export interface Invitation {
  id: string;
  email: string;
  rolle: Rolle;
  erstellt: string;
  gueltigBis: string;
}

export interface BillingState {
  status: 'free' | 'trial' | 'active' | 'past_due' | 'canceled';
  trialEndsAt: string | null;
  writable: boolean;
  hasSubscription: boolean;
  stripe: boolean;
  items: { key: string; label: string; cents: number; unitCents: number; menge: number }[];
  totalCents: number;
  /** zahlende Benutzer: Admins und Mitglieder, Prüfer kostenlos */
  seats: number;
  /** free (mit Limits), team (bezahltes Abo) oder enterprise (individuell, auch eigene Firma) */
  plan: 'free' | 'team' | 'enterprise';
  /** Abstand der automatischen Neuprüfung in Minuten (Free 360, Team 180, Enterprise 5); 0 = aus */
  pruefung: number;
  /** Zeitpunkt der Zahlung des Installationspakets */
  installation: string | null;
  installationCents: number;
  /** eigene Firma ohne Limits und ohne Abrechnung */
  intern?: boolean;
  nutzung: { projekte: number; pipelines: number; benutzer: number };
  limits: { projekte: number; pipelines: number; benutzer: number };
}

export interface Herkunft {
  gruppen: { quelle: string; kampagne: string; inhalt: string; nutzer: number; mitFirma: number }[];
  nutzer: { email: string; seit: string; herkunft: Record<string, string>; hatFirma: boolean }[];
}

export interface Org {
  id?: string;
  meineRolle?: Rolle;
  name: string;
  kurz: string;
  rolle: string;
  modules: Module[];
}

/**
 * Zentraler Zustand. Alle Daten kommen aus der Secupipe-API, angemeldet über WorkOS.
 * Ein Nutzer kann Zugriff auf mehrere Firmen haben; die gewählte Firma geht im Header X-Tenant mit.
 */
@Injectable({ providedIn: 'root' })
export class Store {
  private auth = inject(Auth);
  private router = inject(Router);

  /** Firmen, auf die der angemeldete Nutzer Zugriff hat, und die gewählte. */
  readonly tenants = signal<Org[]>([]);
  private readonly _company = signal<string>(readCompany());
  readonly company = this._company.asReadonly();
  /** Rolle des Nutzers in der gewählten Firma. */
  readonly rolle = computed<Rolle>(
    () => this.tenants().find((t) => t.id === this._company())?.meineRolle ?? 'pruefer',
  );
  readonly isAdmin = computed(() => this.rolle() === 'admin');
  readonly canWrite = computed(() => this.rolle() !== 'pruefer');

  readonly billing = signal<BillingState | null>(null);
  readonly members = signal<Member[]>([]);
  readonly invitations = signal<Invitation[]>([]);

  readonly org = signal<Org>({ name: '…', kurz: '', rolle: '', modules: [] });
  readonly modules = computed(() => this.org().modules);
  /** Ist das Modul freigeschaltet? */
  has = (m: Module) => this.modules().includes(m);
  private readonly userName = signal('');
  readonly user = computed(() => ({
    name: this.userName(),
    kurz: initials(this.userName()),
    rolle: 'Security Engineer',
  }));

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);

  /** Sekündlicher Takt für Countdowns. */
  readonly now = signal(Date.now());

  /** Zahlen zu Befunden und SBOMs; die Listen selbst lädt jede Seite seitenweise vom Server. */
  readonly kennzahlen = signal<Kennzahlen>({
    gesamt: 0,
    offen: 0,
    kev: 0,
    bewertet: 0,
    kiOffen: 0,
    code: 0,
    sboms: 0,
    naechste: [],
  });
  /** Zähler, die nach Änderungen an Befunden bzw. SBOMs steigen; Seiten laden dann ihre aktuelle Seite neu. */
  readonly findingsVersion = signal(0);
  readonly sbomsVersion = signal(0);
  readonly reports = signal<Report[]>([]);
  readonly products = signal<Product[]>([]);
  readonly infra = signal<InfraAsset[]>([]);
  readonly requirements = signal<Requirement[]>([]);
  readonly policies = signal<Policy[]>([]);
  readonly projects = signal<CustomerProject[]>([]);
  readonly suppliers = signal<Supplier[]>([]);
  readonly evidence = signal<Evidence[]>([]);
  readonly audit = signal<AuditEntry[]>([]);

  readonly openCount = computed(() => this.kennzahlen().offen);

  // Assistent (Antworten noch lokal vorbereitet)
  readonly assistantOpen = signal(false);
  readonly chat = signal<ChatMessage[]>([
    {
      rolle: 'ki',
      zeit: new Date(),
      text: 'Ich habe Bewertungen vorbereitet, die auf deine Freigabe warten, und eine Meldefrist läuft. Womit fangen wir an?',
      aktionen: [
        { label: 'Offene Vorschläge', route: '/schwachstellen' },
        { label: 'Fällige Meldung', route: '/meldungen' },
      ],
    },
  ]);
  readonly thinking = signal(false);

  constructor() {
    setInterval(() => this.now.set(Date.now()), 1000);
    this.loadAll();
    // Anzeigename für Protokoll und Oberfläche an die API melden
    // lokal (authkit-js) Name und E-Mail an die API melden; online übernimmt das die Anmeldung über die API
    const u = this.auth.user();
    if (u && this.auth.mode === 'authkit')
      this.api('/me/profile', {
        method: 'PUT',
        json: { name: this.auth.name(), email: u.email },
      }).catch(() => undefined);
  }

  /** Link zum Ändern des Passworts anfordern; WorkOS schickt ihn an die Adresse des Kontos. */
  requestPasswordReset(locale: string): Promise<{ email: string }> {
    return this.api<{ email: string }>('/me/password-reset', { method: 'POST', json: { locale } });
  }

  // ---------- Laden ----------

  private async api<T = unknown>(
    path: string,
    init?: RequestInit & { json?: unknown },
  ): Promise<T> {
    const res = await fetch(API_URL + path, {
      ...init,
      credentials: 'include',
      headers: {
        ...(await this.auth.authHeaders()),
        ...(this._company() ? { 'X-Tenant': this._company() } : {}),
        ...(init?.json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers as Record<string, string> | undefined),
      },
      body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    });
    if (res.status === 401 && this.auth.mode === 'cookie') {
      // Sitzung abgelaufen: neu anmelden und danach auf diese Seite zurückkehren
      rememberReturn(location.pathname + location.search);
      this.auth.user.set(null);
      this.router.navigate(['/login']);
    }
    if (!res.ok) {
      const msg = await res
        .json()
        .then((b) => b.error)
        .catch(() => res.statusText);
      throw new Error(msg || t('Fehler {status}', { status: res.status }));
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  }

  async loadAll() {
    this.loading.set(true);
    try {
      const tenants = await this.api<Org[]>('/tenants');
      this.tenants.set(tenants);
      if (!tenants.length) {
        // noch keine Firma: Onboarding
        this.router.navigate(['/willkommen']);
        return;
      }
      if (!tenants.some((t) => t.id === this._company())) this._company.set(tenants[0].id!);
      const [me, k, r, p, i, q, po, pr, su, e, a] = await Promise.all([
        this.api<{ tenant: Org; user: { name: string } }>('/me'),
        this.api<any>('/findings/kennzahlen'),
        this.api<any[]>('/reports'),
        this.api<any[]>('/products'),
        this.api<any[]>('/infra'),
        this.api<Requirement[]>('/requirements'),
        this.api<Policy[]>('/policies'),
        this.api<any[]>('/projects'),
        this.api<any[]>('/suppliers'),
        this.api<any[]>('/evidence'),
        this.api<any[]>('/audit'),
      ]);
      this.org.set(me.tenant);
      this.loadBilling();
      this.userName.set(me.user.name);
      this.kennzahlen.set(toKennzahlen(k));
      this.findingsVersion.update((v) => v + 1);
      this.sbomsVersion.update((v) => v + 1);
      this.reports.set(r.map(toReport));
      this.products.set(p.map(toProduct));
      this.infra.set(i);
      this.requirements.set(q);
      this.policies.set(po);
      this.projects.set(
        pr.map((x) => ({
          ...x,
          releaseDatum: new Date(x.releaseDatum),
          wartungBis: new Date(x.wartungBis),
        })),
      );
      this.suppliers.set(
        su.map((x) => ({
          ...x,
          letzteLieferung: x.letzteLieferung ? new Date(x.letzteLieferung) : undefined,
        })),
      );
      this.evidence.set(e.map(toEvidence));
      this.audit.set(a.map(toAudit));
      this.error.set(null);
    } catch (err) {
      const msg = (err as Error).message;
      this.error.set(
        msg.includes('Failed to fetch')
          ? t('Die Secupipe-API ist nicht erreichbar ({url}).', { url: API_URL })
          : msg,
      );
    } finally {
      this.loading.set(false);
    }
  }

  private async refresh(
    ...parts: (
      | 'findings'
      | 'reports'
      | 'policies'
      | 'projects'
      | 'suppliers'
      | 'evidence'
      | 'audit'
      | 'sboms'
      | 'products'
    )[]
  ) {
    await Promise.all(
      parts.map(async (p) => {
        if (p === 'findings' || p === 'sboms') {
          this.kennzahlen.set(toKennzahlen(await this.api<any>('/findings/kennzahlen')));
          (p === 'findings' ? this.findingsVersion : this.sbomsVersion).update((v) => v + 1);
          return;
        }
        const data = await this.api<any[]>('/' + p);
        if (p === 'reports') this.reports.set(data.map(toReport));
        if (p === 'policies') this.policies.set(data);
        if (p === 'projects')
          this.projects.set(
            data.map((x) => ({
              ...x,
              releaseDatum: new Date(x.releaseDatum),
              wartungBis: new Date(x.wartungBis),
            })),
          );
        if (p === 'suppliers')
          this.suppliers.set(
            data.map((x) => ({
              ...x,
              letzteLieferung: x.letzteLieferung ? new Date(x.letzteLieferung) : undefined,
            })),
          );
        if (p === 'evidence') this.evidence.set(data.map(toEvidence));
        if (p === 'audit') this.audit.set(data.map(toAudit));
        if (p === 'products') this.products.set(data.map(toProduct));
      }),
    );
  }

  /** Führt eine Änderung aus, lädt die betroffenen Daten neu und meldet Fehler. */
  private async act(fn: () => Promise<unknown>, ...parts: Parameters<Store['refresh']>) {
    this.busy.set(true);
    try {
      await fn();
      await this.refresh(...parts, 'audit');
      this.error.set(null);
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  // ---------- Aktionen ----------

  setCompany(token: string) {
    if (token === this._company()) return;
    this._company.set(token);
    try {
      localStorage.setItem('sp-tenant', token);
    } catch {
      /* Speicher nicht verfügbar */
    }
    if (!this.has('ki')) this.assistantOpen.set(false);
    this.loadAll();
  }

  /** Schaltet Module an oder ab. Daten bleiben beim Abschalten erhalten. */
  async setModules(modules: Module[]) {
    this.busy.set(true);
    try {
      const res = await this.api<{ modules: Module[] }>('/modules', {
        method: 'PUT',
        json: { modules },
      });
      this.org.update((o) => ({ ...o, modules: res.modules }));
      if (!res.modules.includes('ki')) this.assistantOpen.set(false);
      await this.loadAll();
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  setVex(
    id: string,
    status: VexStatus,
    justification: VexJustification | undefined,
    begruendung: string,
    viaKi = false,
  ) {
    return this.act(
      () =>
        this.api(`/findings/${id}/vex`, {
          method: 'PUT',
          json: { status, justification: justification ?? null, begruendung, viaKi },
        }),
      'findings',
    );
  }

  dismissAi(id: string) {
    return this.act(() => this.api(`/findings/${id}/ki/dismiss`, { method: 'POST' }), 'findings');
  }

  sendStage(reportId: string, stageIndex: number) {
    return this.act(
      () => this.api(`/reports/${reportId}/stages/${stageIndex}/send`, { method: 'POST' }),
      'reports',
      'evidence',
    );
  }

  saveDraft(reportId: string, text: string) {
    return this.act(
      () => this.api(`/reports/${reportId}/draft`, { method: 'PUT', json: { text } }),
      'reports',
    );
  }

  // ---------- Richtlinien, Lizenzgruppen, Komponentensuche, VEX-Import ----------

  listLizenzgruppen() {
    return this.api<Lizenzgruppe[]>('/lizenzgruppen');
  }
  async saveLizenzgruppe(g: { id?: string; name: string; lizenzen: string[] }) {
    const r = await this.api<{ id: string }>(g.id ? `/lizenzgruppen/${g.id}` : '/lizenzgruppen', {
      method: g.id ? 'PUT' : 'POST',
      json: { name: g.name, lizenzen: g.lizenzen },
    });
    await this.refresh('policies', 'audit');
    return r;
  }
  async deleteLizenzgruppe(id: string) {
    await this.api(`/lizenzgruppen/${id}`, { method: 'DELETE' });
    await this.refresh('audit');
  }
  async savePolicy(p: { id?: string; name: string; modus: string; verknuepfung: string; bedingungen: Bedingung[]; assets: string[] }) {
    const { id, ...body } = p;
    const r = await this.api<{ id: string }>(id ? `/policies/${id}` : '/policies', { method: id ? 'PUT' : 'POST', json: body });
    await this.refresh('policies', 'audit');
    return r;
  }
  async deletePolicy(id: string) {
    await this.api(`/policies/${id}`, { method: 'DELETE' });
    await this.refresh('policies', 'audit');
  }
  listVerstoesse(filter: { policy?: string; sbom?: string } = {}) {
    const q = new URLSearchParams();
    if (filter.policy) q.set('policy', filter.policy);
    if (filter.sbom) q.set('sbom', filter.sbom);
    return this.api<PolicyVerstoss[]>('/policies/verstoesse?' + q);
  }
  /** Namen der Produkte und Systeme mit SBOM, als Vorschläge für »Gilt für« */
  async listSbomAssets(): Promise<string[]> {
    const r = await this.api<{ eintraege: { asset: string }[] }>('/sboms/seite?offset=0&limit=200');
    return [...new Set(r.eintraege.map((e) => e.asset))].sort((a, b) => a.localeCompare(b));
  }
  searchKomponenten(p: { q?: string; lizenz?: string; eol?: boolean; offset?: number; limit?: number }) {
    const q = new URLSearchParams();
    if (p.q?.trim()) q.set('q', p.q.trim());
    if (p.lizenz?.trim()) q.set('lizenz', p.lizenz.trim());
    if (p.eol) q.set('eol', '1');
    q.set('offset', String(p.offset ?? 0));
    q.set('limit', String(p.limit ?? 50));
    return this.api<KomponentenSuche>('/komponenten?' + q);
  }
  /** VEX- oder CSAF-Dokument einlesen; vorschau = nur anzeigen, was sich ändern würde. */
  async importVex(datei: File, opt: { sbom?: string; ueberschreiben?: boolean; vorschau?: boolean }) {
    const q = new URLSearchParams();
    if (opt.sbom) q.set('sbom', opt.sbom);
    if (opt.ueberschreiben) q.set('ueberschreiben', '1');
    if (opt.vorschau) q.set('vorschau', '1');
    const r = await this.api<VexErgebnis>('/vex/import?' + q, { method: 'POST', body: datei, headers: { 'Content-Type': 'application/json' } });
    if (!opt.vorschau) await this.refresh('findings', 'sboms', 'policies', 'audit');
    return r;
  }

  togglePolicy(id: string) {
    return this.act(() => this.api(`/policies/${id}/toggle`, { method: 'POST' }), 'policies');
  }

  deliverProject(projectId: string) {
    return this.act(
      () => this.api(`/projects/${projectId}/deliver`, { method: 'POST' }),
      'projects',
      'evidence',
    );
  }

  requestEvidence(supplierId: string) {
    return this.act(
      () => this.api(`/suppliers/${supplierId}/request`, { method: 'POST' }),
      'suppliers',
    );
  }

  async buildPackage(framework: string): Promise<string | null> {
    let id: string | null = null;
    await this.act(async () => {
      id = (
        await this.api<{ id: string }>('/evidence/packages', {
          method: 'POST',
          json: { framework },
        })
      ).id;
    }, 'evidence');
    return id;
  }

  // ---------- Abo ----------

  /** Lädt eine SBOM hoch; die API gleicht sie sofort mit der Schwachstellendatenbank ab. */
  async uploadSbom(
    datei: File,
    ziel: { produkt?: string; asset?: string; version?: string },
  ): Promise<SbomUpload> {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(ziel)) if (v?.trim()) params.set(k, v.trim());
    const xml = /\.xml$/i.test(datei.name) || (await datei.slice(0, 200).text()).trimStart().startsWith('<');
    const res = await this.api<SbomUpload>('/sboms?' + params, {
      method: 'POST',
      body: datei,
      headers: { 'Content-Type': xml ? 'application/xml' : 'application/json' },
    });
    await this.refresh('sboms', 'findings', 'products', 'audit');
    return res;
  }

  /** Herkunft neuer Nutzer (nur für die eigene Firma). */
  herkunft() {
    return this.api<Herkunft>('/herkunft');
  }

  /** Gleicht eine SBOM erneut ab und meldet die Zahl neuer Befunde. */
  async rescanSbom(id: string): Promise<{ neu: number; gesamt: number }> {
    const res = await this.api<{ neu: number; gesamt: number }>(`/sboms/${id}/abgleich`, {
      method: 'POST',
    });
    await this.refresh('sboms', 'findings', 'products', 'audit');
    return res;
  }

  async loadBilling() {
    try {
      this.billing.set(await this.api<BillingState>('/billing'));
    } catch {
      /* Abo-Status ist nicht kritisch */
    }
  }

  /** URL der Stripe-Checkout- oder Kundenportal-Seite. */
  async billingUrl(what: 'checkout' | 'portal' | 'installation'): Promise<string> {
    return (await this.api<{ url: string }>(`/billing/${what}`, { method: 'POST' })).url;
  }

  // ---------- Protokoll ----------

  async searchAudit(q: AuditQuery): Promise<{ eintraege: AuditEntry[]; gesamt: number }> {
    const r = await this.api<{ eintraege: unknown[]; gesamt: number }>(
      '/audit/suche?' + auditParams(q),
    );
    return { eintraege: r.eintraege.map(toAudit), gesamt: r.gesamt };
  }

  /** Lädt das gefilterte Protokoll als CSV-Datei herunter. */
  async exportAudit(q: AuditQuery) {
    const res = await fetch(API_URL + '/audit/export.csv?' + auditParams(q), {
      credentials: 'include',
      headers: { ...(await this.auth.authHeaders()), 'X-Tenant': this._company() },
    });
    if (!res.ok) throw new Error(t('Export fehlgeschlagen ({status})', { status: res.status }));
    const name =
      /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ??
      'secupipe-protokoll.csv';
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Firmen, Team, Einladungen ----------

  /** Legt eine neue Firma an; der Nutzer wird Administrator und wechselt dorthin. */
  async createTenant(req: {
    name: string;
    rolle: string;
    modules: Module[];
    beispieldaten: boolean;
  }) {
    const t = await this.api<Org>('/tenants', { method: 'POST', json: req });
    this._company.set(t.id!);
    try {
      localStorage.setItem('sp-tenant', t.id!);
    } catch {
      /* Speicher nicht verfügbar */
    }
    await this.loadAll();
    return t;
  }

  // ---------- Pipeline-Tokens ----------

  async listCITokens(): Promise<
    { id: string; name: string; prefix: string; erstellt: Date; zuletztGenutzt?: Date }[]
  > {
    const l = await this.api<any[]>('/ci-tokens');
    return l.map((x) => ({
      ...x,
      erstellt: new Date(x.erstellt),
      zuletztGenutzt: x.zuletztGenutzt ? new Date(x.zuletztGenutzt) : undefined,
    }));
  }

  async createCIToken(name: string): Promise<{ id: string; name: string; token: string }> {
    const r = await this.api<{ id: string; name: string; token: string }>('/ci-tokens', {
      method: 'POST',
      json: { name },
    });
    await this.refresh('audit');
    return r;
  }

  // ---------- Befunde und SBOMs seitenweise ----------

  async findingsPage(f: FindingQuery): Promise<{
    eintraege: Finding[];
    gesamt: number;
    schweren: Partial<Record<Severity, number>>;
  }> {
    const r = await this.api<{
      eintraege: any[];
      gesamt: number;
      schweren: Partial<Record<Severity, number>>;
    }>('/findings/seite?' + queryString(f));
    return { ...r, eintraege: r.eintraege.map(toFinding) };
  }
  async getFinding(id: string): Promise<Finding> {
    return toFinding(await this.api<any>(`/findings/${encodeURIComponent(id)}`));
  }
  async sbomsPage(f: {
    q?: string;
    offset: number;
    limit: number;
  }): Promise<{ eintraege: SbomRow[]; gesamt: number }> {
    const r = await this.api<{ eintraege: any[]; gesamt: number }>(
      '/sboms/seite?' + queryString(f),
    );
    return {
      ...r,
      eintraege: r.eintraege.map((x) => toSbom({ ...x, komponenten: [] }) as SbomRow),
    };
  }
  async getSbom(id: string): Promise<Sbom> {
    return toSbom(await this.api<any>(`/sboms/${encodeURIComponent(id)}`));
  }

  // ---------- Integrationen: Alarme und Jira ----------

  listChannels() {
    return this.api<Channel[]>('/channels');
  }
  createChannel(c: {
    art: ChannelArt;
    name: string;
    ziel?: string;
    geheimnis?: string;
    chat?: string;
    minSchwere: Severity;
    info: boolean;
    bericht: boolean;
  }) {
    return this.api<{ id: string }>('/channels', { method: 'POST', json: c });
  }
  updateChannel(
    id: string,
    c: { aktiv?: boolean; minSchwere?: Severity; info?: boolean; bericht?: boolean },
  ) {
    return this.api(`/channels/${id}`, { method: 'PUT', json: c });
  }
  deleteChannel(id: string) {
    return this.api(`/channels/${id}`, { method: 'DELETE' });
  }
  testChannel(id: string) {
    return this.api(`/channels/${id}/test`, { method: 'POST' });
  }
  sendReport(id: string) {
    return this.api(`/channels/${id}/bericht`, { method: 'POST' });
  }
  getJira() {
    return this.api<JiraConfig>('/jira');
  }
  saveJira(j: {
    url: string;
    email: string;
    token: string;
    projekt: string;
    typ: string;
    autoSchwere: Severity | '';
  }) {
    return this.api('/jira', { method: 'PUT', json: j });
  }
  deleteJira() {
    return this.api('/jira', { method: 'DELETE' });
  }
  getDependencyTrack() {
    return this.api<DependencyTrackConfig>('/dependency-track');
  }
  saveDependencyTrack(d: { url: string; token: string }) {
    return this.api('/dependency-track', { method: 'PUT', json: d });
  }
  deleteDependencyTrack() {
    return this.api('/dependency-track', { method: 'DELETE' });
  }
  syncDependencyTrack() {
    return this.api('/dependency-track/abgleich', { method: 'POST' });
  }
  /** Nach einer Übernahme aus Dependency-Track: SBOMs, Befunde und Protokoll neu laden. */
  afterImport() {
    return this.refresh('sboms', 'findings', 'audit');
  }
  /** Legt ein Jira-Ticket zum Befund an und lädt die Befunde neu. */
  async findingToJira(id: string): Promise<{ key: string; url: string }> {
    const r = await this.api<{ key: string; url: string }>(`/findings/${id}/jira`, {
      method: 'POST',
    });
    await this.refresh('findings', 'audit');
    return r;
  }

  /** Wie Fix-PRs entstehen: nur Update, Update mit KI bei Fehlern, KI-Agent zuerst */
  getFixModus() {
    return this.api<{ modus: FixModus }>('/einstellungen/fix');
  }
  async setFixModus(modus: FixModus) {
    const r = await this.api<{ modus: FixModus }>('/einstellungen/fix', {
      method: 'PUT',
      json: { modus },
    });
    await this.refresh('audit');
    return r.modus;
  }
  /** Architektur-Review: letzter Lauf je Repository und hingenommene Befunde */
  architektur() {
    return this.api<{ repos: ArchLauf[]; gesamt: ArchGesamt[]; hingenommen: ArchHingenommen[] }>(
      '/architektur',
    );
  }
  async hinnehmen(repo: string, schluessel: string, begruendung: string) {
    await this.api('/architektur/hingenommen', {
      method: 'PUT',
      json: { repo, schluessel, begruendung },
    });
    await this.refresh('audit');
  }
  /** KI-Fixes zu Architektur-Befunden: neuester Auftrag je Repository und Befund */
  archFixes() {
    return this.api<ArchFix[]>('/architektur/fixes');
  }
  async requestArchFix(repo: string, schluessel: string): Promise<ArchFix> {
    const r = await this.api<ArchFix>('/architektur/fix', {
      method: 'POST',
      json: { repo, schluessel },
    });
    await this.refresh('audit');
    return r;
  }
  async nichtHinnehmen(repo: string, schluessel: string) {
    await this.api(
      `/architektur/hingenommen?repo=${encodeURIComponent(repo)}&schluessel=${encodeURIComponent(schluessel)}`,
      { method: 'DELETE' },
    );
    await this.refresh('audit');
  }
  /** Fix-Aufträge zu einem Befund (je Repository einer) */
  getFixes(id: string) {
    return this.api<FixJob[]>(`/findings/${id}/fixes`);
  }
  /** Fordert einen Fix-PR an; die Pipeline holt den Auftrag beim nächsten Lauf ab. */
  async requestFix(id: string): Promise<FixJob[]> {
    const r = await this.api<FixJob[]>(`/findings/${id}/fix`, { method: 'POST' });
    await this.refresh('audit');
    return r;
  }

  // ---------- Automatische Dokumentation ----------

  private async fetchFile(path: string): Promise<Response> {
    const res = await fetch(API_URL + path, {
      credentials: 'include',
      headers: { ...(await this.auth.authHeaders()), 'X-Tenant': this._company() },
    });
    if (!res.ok)
      throw new Error(
        await res
          .json()
          .then((b) => b.error)
          .catch(() => t('Fehler {status}', { status: res.status })),
      );
    return res;
  }
  /** Lädt CycloneDX, VEX oder CSAF einer SBOM als Datei herunter. */
  async downloadSbom(id: string, what: 'cyclonedx' | 'vex' | 'csaf') {
    const res = await this.fetchFile(`/sboms/${id}/${what}` + (what === 'csaf' ? `?lang=${lang()}` : ''));
    const name =
      /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `${id}.json`;
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /** Lädt ein Nachweispaket als ZIP herunter. */
  async downloadPackage(id: string) {
    const res = await this.fetchFile(`/evidence/${id}/datei`);
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `${id}.zip`;
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /** Öffnet den druckfertigen Sicherheitsbericht in einem neuen Tab (Drucken → als PDF speichern). */
  async openReport(id: string, win: Window | null) {
    const res = await this.fetchFile(`/sboms/${id}/bericht?lang=${lang()}`);
    const url = URL.createObjectURL(new Blob([await res.text()], { type: 'text/html' }));
    if (win) win.location.href = url;
    else window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async revokeCIToken(id: string) {
    await this.api(`/ci-tokens/${id}`, { method: 'DELETE' });
    await this.refresh('audit');
  }

  async loadTeam() {
    const [m, i] = await Promise.all([
      this.api<Member[]>('/members'),
      this.isAdmin() ? this.api<Invitation[]>('/invitations') : Promise.resolve([]),
    ]);
    this.members.set(m);
    this.invitations.set(i);
  }

  /** Lädt eine Person ein und liefert den Einladungslink zum Weitergeben. */
  async invite(email: string, rolle: Rolle): Promise<string> {
    const res = await this.api<{ link: string }>('/invitations', {
      method: 'POST',
      json: { email, rolle },
    });
    await this.loadTeam();
    await this.refresh('audit');
    return res.link;
  }

  revokeInvitation(id: string) {
    return this.teamAct(() => this.api(`/invitations/${id}`, { method: 'DELETE' }));
  }

  setMemberRole(userId: string, rolle: Rolle) {
    return this.teamAct(() =>
      this.api(`/members/${encodeURIComponent(userId)}`, { method: 'PUT', json: { rolle } }),
    );
  }

  removeMember(userId: string) {
    return this.teamAct(() =>
      this.api(`/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
    );
  }

  private async teamAct(fn: () => Promise<unknown>) {
    this.busy.set(true);
    try {
      await fn();
      this.error.set(null);
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      await this.loadTeam().catch(() => undefined);
      this.busy.set(false);
    }
  }

  /** Nimmt eine Einladung an und wechselt in die Firma. */
  async acceptInvite(token: string) {
    const t = await this.api<Org>(`/invite/${token}/accept`, { method: 'POST' });
    this._company.set(t.id!);
    try {
      localStorage.setItem('sp-tenant', t.id!);
    } catch {
      /* Speicher nicht verfügbar */
    }
    await this.loadAll();
    return t;
  }

  ask(text: string) {
    const msg = text.trim();
    if (!msg) return;
    this.chat.update((c) => [...c, { rolle: 'nutzer', text: msg, zeit: new Date() }]);
    this.thinking.set(true);
    Promise.all([answer(msg, this), new Promise((r) => setTimeout(r, 600))])
      .then(([a]) => this.chat.update((c) => [...c, a]))
      .catch((err) =>
        this.chat.update((c) => [
          ...c,
          { rolle: 'ki', text: (err as Error).message, zeit: new Date() },
        ]),
      )
      .finally(() => this.thinking.set(false));
  }
}

export const VEX_LABEL: Record<VexStatus, string> = {
  in_pruefung: 'in Prüfung',
  betroffen: 'betroffen',
  nicht_betroffen: 'nicht betroffen',
  behoben: 'behoben',
};

export const JUSTIFICATION_LABEL: Record<VexJustification, string> = {
  component_not_present: 'Komponente nicht vorhanden',
  vulnerable_code_not_present: 'Verwundbarer Code nicht enthalten',
  vulnerable_code_not_in_execute_path: 'Verwundbarer Code wird nicht ausgeführt',
  vulnerable_code_cannot_be_controlled_by_adversary: 'Nicht durch Angreifer steuerbar',
  inline_mitigations_already_exist: 'Gegenmaßnahmen vorhanden',
};

// ---------- Umwandlung der API-Antworten (Zeitstempel als ISO-Text → Date) ----------

const toKennzahlen = (x: any): Kennzahlen => ({
  ...x,
  code: x.code ?? 0,
  naechste: (x.naechste ?? []).map(toFinding),
});
const queryString = (f: object) =>
  new URLSearchParams(
    Object.entries(f)
      .filter(([, v]) => v !== undefined && v !== '' && v !== false)
      .map(([k, v]) => [k, v === true ? '1' : String(v)]),
  ).toString();

export interface Kennzahlen {
  gesamt: number;
  offen: number;
  kev: number;
  bewertet: number;
  kiOffen: number;
  /** Befunde aus dem KI-Code-Scan (eigener Code) */
  code: number;
  sboms: number;
  /** die sechs offenen Befunde mit der nächsten Frist */
  naechste: Finding[];
}

export interface FindingQuery {
  q?: string;
  schwere?: string;
  vex?: string;
  kev?: boolean;
  ki?: boolean;
  /** paket = aus dem SBOM-Abgleich, code = aus dem KI-Code-Scan */
  art?: string;
  asset?: string;
  produkt?: string;
  cve?: string;
  offset: number;
  limit: number;
}

/** SBOM in der Liste: ohne Komponenten, mit vorberechneten Zahlen. */
export interface SbomRow extends Sbom {
  komponentenAnzahl: number;
  offeneBefunde: number;
}

const toSbom = (x: any): Sbom => ({
  ...x,
  erstellt: new Date(x.erstellt),
  abgeglichen: x.abgeglichen ? new Date(x.abgeglichen) : undefined,
});
const toFinding = (x: any): Finding => ({
  ...x,
  frist: new Date(x.frist),
  erkannt: x.erkannt ? new Date(x.erkannt) : undefined,
  quelle: x.quelle ?? undefined,
  fixVersion: x.fixVersion ?? undefined,
  justification: x.justification ?? undefined,
  vexBegruendung: x.vexBegruendung ?? undefined,
  ki: x.ki ?? undefined,
  art: x.art ?? 'paket',
  repo: x.repo ?? undefined,
  datei: x.datei ?? undefined,
  zeile: x.zeile ?? undefined,
  funktion: x.funktion ?? undefined,
  empfehlung: x.empfehlung ?? undefined,
  konfidenz: x.konfidenz ?? undefined,
  zuletztGesehen: x.zuletztGesehen ? new Date(x.zuletztGesehen) : undefined,
  commit: x.commit ?? undefined,
});
const toReport = (x: any): Report => ({
  ...x,
  cve: x.cve ?? undefined,
  entwurf: x.entwurf ?? undefined,
  erkannt: new Date(x.erkannt),
  stufen: x.stufen.map((s: any) => ({
    ...s,
    frist: new Date(s.frist),
    gesendet: s.gesendet ? new Date(s.gesendet) : undefined,
  })),
});
const toProduct = (x: any): Product => ({
  ...x,
  supportBis: new Date(x.supportBis),
  versionen: x.versionen.map((v: any) => ({ ...v, release: new Date(v.release) })),
});
const toEvidence = (x: any): Evidence => ({ ...x, erstellt: new Date(x.erstellt) });
const toAudit = (x: any): AuditEntry => ({ ...x, zeit: new Date(x.zeit) });
const auditParams = (q: AuditQuery) => {
  const p = new URLSearchParams();
  if (q.q?.trim()) p.set('q', q.q.trim());
  if (q.art) p.set('art', q.art);
  if (q.tage) p.set('tage', String(q.tage));
  if (q.offset) p.set('offset', String(q.offset));
  return p.toString();
};

function readCompany(): string {
  try {
    return localStorage.getItem('sp-tenant') ?? '';
  } catch {
    return '';
  }
}

function initials(n: string) {
  return n
    .split(' ')
    .map((p) => p[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

async function answer(q: string, s: Store): Promise<ChatMessage> {
  const lc = q.toLowerCase();
  const zeit = new Date();
  const matches = async (k: string) =>
    (await s.findingsPage({ q: k, vex: 'offen', offset: 0, limit: 50 })).eintraege;
  const comp = [
    'openssl',
    'curl',
    'nginx',
    'jackson',
    'glibc',
    'libexpat',
    'busybox',
    'lodash',
    'jsonwebtoken',
  ].find((c) => lc.includes(c));
  if (comp) {
    const hits = await matches(comp);
    return {
      rolle: 'ki',
      zeit,
      text: hits.length
        ? t('{comp} ist von {n} Befund(en) betroffen: {list}.', {
            comp,
            n: hits.length,
            list: hits
              .map((f) => `${f.cve} in ${f.assets.join(', ')} (${t(VEX_LABEL[f.vex])})`)
              .join('; '),
          })
        : t('Für {comp} gibt es aktuell keinen offenen Befund.', { comp }),
      aktionen: hits.length
        ? [{ label: 'Schwachstellen öffnen', route: '/schwachstellen' }]
        : undefined,
    };
  }
  if (
    ['meldung', 'frühwarnung', 'enisa', 'report', 'notification', 'early warning'].some((k) =>
      lc.includes(k),
    )
  ) {
    const r = s.reports().find((x) => x.stufen.some((st) => st.status === 'aktiv'));
    const typ = r?.stufen.find((st) => st.status === 'aktiv')?.typ;
    return {
      rolle: 'ki',
      zeit,
      text: r
        ? t(
            'Für {id} ({anlass}) ist als Nächstes die {typ} an {empfaenger} fällig. Ich kann einen Entwurf aus Befund und SBOM vorbereiten.',
            {
              id: r.id,
              anlass: r.cve ?? r.anlass,
              typ: typ ? t(typ) : '',
              empfaenger: r.empfaenger,
            },
          )
        : t('Aktuell ist keine Meldung offen.'),
      aktionen: [{ label: 'Meldungen öffnen', route: '/meldungen' }],
    };
  }
  if (
    ['grundschutz', 'nis2', 'audit', 'nachweis', 'evidence', 'missing'].some((k) => lc.includes(k))
  ) {
    const open = s.requirements().filter((r) => r.status === 'offen');
    return {
      rolle: 'ki',
      zeit,
      text: t(
        'Für das nächste Audit sind {n} Anforderungen ohne Nachweis: {ids}. {auto} von {total} werden automatisch belegt.',
        {
          n: open.length,
          ids: open.map((r) => r.id).join(', '),
          auto: s.requirements().filter((r) => r.automatisch).length,
          total: s.requirements().length,
        },
      ),
      aktionen: [{ label: 'Anforderungen öffnen', route: '/anforderungen' }],
    };
  }
  return {
    rolle: 'ki',
    zeit,
    text: t(
      'Offen sind {n} Befunde, davon {kev} aktiv ausgenutzt. Ich kann Bewertungen vorschlagen, Meldungen entwerfen oder Nachweise für ein Audit zusammenstellen. Jede Aktion wird erst nach deiner Freigabe übernommen.',
      { n: s.kennzahlen().offen, kev: s.kennzahlen().kev },
    ),
  };
}
