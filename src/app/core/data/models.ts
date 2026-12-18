/** Zubuchbare Module; der Kern ist immer aktiv. */
export type Module = 'produkte' | 'infrastruktur' | 'kundenprojekte' | 'lieferanten' | 'ki';

export type Severity = 'kritisch' | 'hoch' | 'mittel' | 'niedrig';

export type VexStatus = 'in_pruefung' | 'betroffen' | 'nicht_betroffen' | 'behoben';

export type VexJustification =
  | 'component_not_present'
  | 'vulnerable_code_not_present'
  | 'vulnerable_code_not_in_execute_path'
  | 'vulnerable_code_cannot_be_controlled_by_adversary'
  | 'inline_mitigations_already_exist';

export interface AiSuggestion {
  status: VexStatus;
  justification?: VexJustification;
  begruendung: string;
  konfidenz: number;
  quellen: string[];
}

export interface AuditEntry {
  id: string;
  zeit: Date;
  wer: string;
  aktion: string;
  objekt: string;
  ki?: boolean;
  art?: 'person' | 'ki' | 'system';
}

export interface Finding {
  id: string;
  cve: string;
  titel: string;
  beschreibung: string;
  komponente: string;
  version: string;
  fixVersion?: string;
  purl: string;
  schwere: Severity;
  cvss: number | null;
  epss: number | null;
  kev: boolean;
  /** Kennung der europäischen Schwachstellendatenbank (ENISA), z. B. EUVD-2021-0912 */
  euvd?: string | null;
  /** laut ENISA aktiv ausgenutzt */
  euvdAusgenutzt?: boolean;
  erreichbar: boolean | null;
  assets: string[];
  vex: VexStatus;
  justification?: VexJustification;
  vexBegruendung?: string;
  frist: Date;
  zustaendig: string;
  ki?: AiSuggestion;
  /** OSV-Kennung, wenn der Befund aus dem SBOM-Abgleich stammt */
  quelle?: string;
  erkannt?: Date;
  /** Jira-Ticket zum Befund */
  jiraKey?: string | null;
  jiraUrl?: string | null;
  /** paket: Schwachstelle in einem Paket aus einer SBOM; code: Schwachstelle im eigenen Code (KI-Code-Scan, cve = CWE) */
  art: 'paket' | 'code';
  /** nur Code-Befunde: Repository, Ort im Code, Empfehlung und Einschätzung des Agenten */
  repo?: string;
  datei?: string;
  zeile?: number;
  funktion?: string;
  empfehlung?: string;
  konfidenz?: number;
  zuletztGesehen?: Date;
  commit?: string;
}

/** Fix-Auftrag: die Pipeline (secupipe-autofix) hebt die Version an und öffnet einen Pull Request */
export interface FixJob {
  id: string;
  findingId: string;
  repo: string;
  komponente: string;
  version: string;
  fixVersion: string;
  ki: boolean;
  status: 'offen' | 'laeuft' | 'pr_offen' | 'fehlgeschlagen' | 'vex';
  art: 'update' | 'ki' | null;
  prUrl: string | null;
  log?: string | null;
  erstelltVon: string;
  erstellt: string;
  aktualisiert: string;
}

/** Wie Fix-PRs entstehen (Einstellungen) */
export type FixModus = 'update' | 'update_ki' | 'agent';

export type ChannelArt =
  'slack' | 'teams' | 'mattermost' | 'discord' | 'matrix' | 'telegram' | 'webhook' | 'email';

/** Ziel für Alarme über neue Schwachstellen; Adresse und Token liefert die API nie aus. */
export interface Channel {
  id: string;
  art: ChannelArt;
  name: string;
  ziel: string;
  chat?: string;
  minSchwere: Severity;
  /** Rückmeldung nach jedem Upload, auch wenn alles grün ist */
  info: boolean;
  /** Tagesbericht um 8 Uhr */
  bericht: boolean;
  aktiv: boolean;
  erstellt: string;
  letzterVersand: string | null;
  letzterFehler: string | null;
}

export interface JiraConfig {
  verbunden: boolean;
  url?: string;
  email?: string;
  projekt?: string;
  typ?: string;
  autoSchwere?: Severity | '';
}

export interface DependencyTrackConfig {
  verbunden: boolean;
  url?: string;
  /** eine Übernahme ist gerade unterwegs */
  laeuft?: boolean;
  letzterAbgleich?: string | null;
  letzterFehler?: string | null;
  /** beim letzten Lauf übernommene Projekte */
  projekte?: number;
  /** wegen des Limits im Plan Free nicht übernommen */
  ausgelassen?: number;
}

export type ReportStageType = 'Frühwarnung' | 'Meldung' | 'Abschlussbericht';
export type StageStatus = 'erledigt' | 'aktiv' | 'ausstehend' | 'ueberfaellig';

export interface ReportStage {
  typ: ReportStageType;
  label: string;
  frist: Date;
  status: StageStatus;
  gesendet?: Date;
}

export interface Report {
  id: string;
  regelwerk: 'CRA Art. 14' | 'NIS2 Art. 23' | 'Kundenvertrag';
  anlass: string;
  cve?: string;
  produkt: string;
  erkannt: Date;
  empfaenger: string;
  stufen: ReportStage[];
  entwurf?: string;
}

export type CraClass = 'Standard' | 'Wichtig I' | 'Wichtig II' | 'Kritisch';

export interface ProductVersion {
  version: string;
  release: Date;
  sbomId: string;
  offene: number;
  signiert: boolean;
}

export interface Product {
  id: string;
  name: string;
  beschreibung: string;
  klasse: CraClass;
  supportBis: Date;
  versionen: ProductVersion[];
  dokumentation: { punkt: string; erledigt: boolean }[];
}

export type InfraType = 'Server' | 'VM' | 'Cloud-Ressource' | 'Kubernetes' | 'Netzwerk';

export interface InfraAsset {
  id: string;
  name: string;
  typ: InfraType;
  umgebung: 'Rechenzentrum' | 'Cloud' | 'Kubernetes';
  standort: string;
  system: string;
  pakete: number;
  offene: number;
  kritisch: number;
  patchAlterTage: number;
  cis: number;
  erreichbar: boolean;
  bausteine: string[];
}

export interface SbomComponent {
  name: string;
  version: string;
  purl: string;
  lizenz: string;
  /** stärkste Prüfsumme aus der SBOM als »Algorithmus:Wert«, z. B. »SHA-256:…« oder »h1:…« (Go) */
  pruefsumme?: string;
  /** woher eine ergänzte Prüfsumme stammt, z. B. »Debian trixie«; leer = aus der SBOM */
  pruefsummeQuelle?: string;
  herkunft: 'signiert' | 'unsigniert' | 'unbekannt';
  /** Versionszweig erhält keine Sicherheitsupdates mehr (laut endoflife.date) */
  eol: boolean;
  eolProdukt?: string;
  eolZweig?: string;
  /** Ende der Sicherheitsupdates, JJJJ-MM-TT; leer = Datum nicht bekannt */
  eolSeit?: string;
  /** neuester gepflegter Versionszweig */
  eolNeueste?: string;
  befunde: number;
  diff?: 'neu' | 'entfernt' | 'geaendert';
  vorher?: string;
}

export interface Sbom {
  id: string;
  asset: string;
  version: string;
  format: string;
  erstellt: Date;
  quelle: string;
  signiert: boolean;
  vollstaendigkeit: number;
  komponenten: SbomComponent[];
  /** letzter Abgleich mit der Schwachstellendatenbank */
  abgeglichen?: Date;
  /** Herkunft aus der Pipeline (optional) */
  pipeline?: string | null;
  commit?: string | null;
  ref?: string | null;
  commitUrl?: string | null;
  runUrl?: string | null;
  /** Betriebssystem eines Container-Images, z. B. »Debian 13.7« */
  basis?: string | null;
  /** laufender Kernel eines Servers (uname -r) */
  kernel?: string | null;
  /** Warnungen, z. B. neuerer Kernel installiert, aber nicht gestartet */
  hinweise?: SbomHinweis[];
  /** laufende SBOM eines Servers: jeder Upload ersetzt die vorige */
  laufend?: boolean;
}

export interface SbomHinweis {
  art: 'kernel_neustart' | 'kernel_alt' | 'teilpaket' | 'system_eol';
  /** system_eol: Betriebssystem ohne Sicherheitsupdates */
  produkt?: string;
  zweig?: string;
  seit?: string;
  neueste?: string;
  laeuft?: string;
  versionen?: string[];
  /** Teilpaket und sein Quellpaket, z. B. qemu-guest-agent aus qemu */
  paket?: string;
  quelle?: string;
}

export interface SbomUpload {
  id: string;
  asset: string;
  version: string;
  format: string;
  komponenten: number;
  abgleichbar: number;
  vollstaendigkeit: number;
  neu: number;
  gesamt: number;
  fehler?: string;
}

export type ReqStatus = 'erfuellt' | 'teilweise' | 'offen' | 'nicht_bewertet';

export interface Requirement {
  id: string;
  framework: string;
  gruppe: string;
  titel: string;
  referenz: string;
  nachweise: string[];
  status: ReqStatus;
  automatisch: boolean;
}

export interface Policy {
  id: string;
  name: string;
  regel: string;
  geltung: string;
  modus: 'blockieren' | 'warnen';
  aktiv: boolean;
  verstoesse: number;
  /** auswertbare Bedingungen; leer = reine Beschreibung, die Secupipe nicht prüft */
  bedingungen?: Bedingung[];
  verknuepfung?: 'alle' | 'eine';
  /** gilt nur für diese Produkte oder Systeme; leer = für alle */
  assets?: string[];
  geprueft?: string | null;
  automatisch?: boolean;
}

export type BedingungSubjekt = 'lizenz' | 'lizenzgruppe' | 'ohne_lizenz' | 'schwere' | 'epss' | 'ausgenutzt' | 'eol' | 'name' | 'purl' | 'cve';

export interface Bedingung {
  subjekt: BedingungSubjekt;
  operator: string;
  wert: string;
}

export interface Lizenzgruppe {
  id: string;
  name: string;
  lizenzen: string[];
  /** Anzahl Richtlinien, die die Gruppe verwenden */
  richtlinien: number;
}

export interface PolicyVerstoss {
  policyId: string;
  policy: string;
  modus: 'blockieren' | 'warnen';
  sbomId: string;
  asset: string;
  assetVersion: string;
  komponente: string;
  version: string;
  purl: string;
  grund: string;
  seit: string;
}

export interface KomponentenTreffer {
  name: string;
  version: string;
  purl: string;
  lizenz: string;
  eol: boolean;
  eolSeit?: string | null;
  befunde: number;
  sbomId: string;
  asset: string;
  assetVersion: string;
}

export interface KomponentenSuche {
  eintraege: KomponentenTreffer[];
  gesamt: number;
  projekte: number;
  versionen: { version: string; anzahl: number }[];
}

export interface VexErgebnis {
  format: string;
  quelle: string;
  aussagen: number;
  uebernommen: number;
  neu: number;
  unveraendert: number;
  bereitsBewertet: number;
  nichtGefunden: number;
  hinweise: string[];
  aenderungen: { befund: string; cve: string; komponente: string; von: string; nach: string; neu?: boolean }[];
  vorschau: boolean;
}

export interface CustomerProject {
  id: string;
  kunde: string;
  projekt: string;
  letzterRelease: string;
  releaseDatum: Date;
  wartungBis: Date;
  offene: number;
  paket: 'bereit' | 'unvollstaendig' | 'ausgeliefert';
}

export interface Supplier {
  id: string;
  name: string;
  produkt: string;
  kategorie: string;
  sbom: 'aktuell' | 'veraltet' | 'fehlt';
  letzteLieferung?: Date;
  offene: number;
  ampel: 'gruen' | 'gelb' | 'rot';
  fragebogen: 'beantwortet' | 'offen' | 'angefordert';
  dora: boolean;
}

export interface Evidence {
  id: string;
  titel: string;
  typ:
    'SBOM' | 'Scan-Bericht' | 'VEX' | 'Signatur' | 'Konfiguration' | 'Dokument' | 'Nachweispaket';
  framework: string;
  erstellt: Date;
  quelle: string;
  /** Das Nachweispaket liegt als ZIP zum Herunterladen bereit. */
  datei?: boolean;
}

export interface ChatMessage {
  rolle: 'nutzer' | 'ki';
  text: string;
  zeit: Date;
  aktionen?: { label: string; route?: string }[];
}

/** Filter der Protokoll-Seite. */
export interface AuditQuery {
  q?: string;
  art?: 'person' | 'ki' | 'system' | '';
  tage?: number;
  offset?: number;
}

/* ---------- Architektur-Review (Vorlage secupipe-archreview, Modul KI) ---------- */
export type ArchZone = 'nutzer' | 'rand' | 'anwendung' | 'daten' | 'extern';
export type ArchArt =
  | 'nutzer'
  | 'frontend'
  | 'dienst'
  | 'job'
  | 'datenbank'
  | 'speicher'
  | 'warteschlange'
  | 'cache'
  | 'gateway'
  | 'extern';
export type ArchBereich = 'sicherheit' | 'cra' | 'struktur';
export interface ArchKomponente {
  id: string;
  name: string;
  art: ArchArt;
  zone: ArchZone;
  technik: string;
  beschreibung: string;
  belege: string[];
  /** SBOM-Asset aus der Pipeline dieses Repositorys */
  sbom?: string;
  /** nur in der Gesamtarchitektur: Repository, in dem der Code der Komponente liegt */
  repo?: string;
}
export interface ArchFluss {
  von: string;
  nach: string;
  protokoll: string;
  daten: string;
  authentifizierung: string;
  verschluesselt: boolean | null;
}
export interface ArchModell {
  zusammenfassung: string;
  betrieb: string;
  updates: string;
  komponenten: ArchKomponente[];
  fluesse: ArchFluss[];
}
export interface ArchBefund {
  bereich: ArchBereich;
  schluessel: string;
  titel: string;
  beschreibung: string;
  empfehlung: string;
  schwere: Severity;
  komponente: string;
  anforderung: string;
  belege: { datei: string; zeile: number }[];
  konfidenz: number;
  neu: boolean;
}
export interface ArchSbom {
  id: string;
  asset: string;
  version: string;
  erstellt: string;
  pakete: number;
  offen: number;
}
export interface ArchFix {
  id: string;
  repo: string;
  schluessel: string;
  status: 'offen' | 'laeuft' | 'pr_offen' | 'fehlgeschlagen' | 'nicht_moeglich';
  prUrl: string | null;
  log: string | null;
  erstelltVon: string;
  erstellt: string;
  aktualisiert: string;
}
export interface ArchLauf {
  id: string;
  repo: string;
  projekt: string;
  sboms: ArchSbom[];
  commit: string | null;
  umfang: 'voll' | 'diff';
  modell: ArchModell;
  mermaid: string;
  befunde: ArchBefund[];
  entfallen: ArchBefund[];
  erstellt: string;
  laeufe: number;
}
export interface ArchVorschlag {
  schluessel: string;
  titel: string;
  beschreibung: string;
  nutzen: string;
  aufwand: 'klein' | 'mittel' | 'gross';
  prioritaet: 'hoch' | 'mittel' | 'niedrig';
  komponenten: string[];
  repos: string[];
  /** Befunde, die der Vorschlag zusammenfasst: "repo#bereich/schluessel" */
  befunde: string[];
}
/** Gesamtarchitektur eines Projekts aus den Modellen aller Repositorys */
export interface ArchGesamt {
  projekt: string;
  modell: ArchModell;
  mermaid: string;
  vorschlaege: ArchVorschlag[];
  repos: { repo: string; commit: string | null; erstellt: string }[];
  erstelltIn: string;
  erstellt: string;
}
export interface ArchHingenommen {
  repo: string;
  schluessel: string;
  begruendung: string;
  von: string;
  erstellt: string;
}
