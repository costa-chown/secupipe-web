/** Englische Texte: api. Schlüssel ist der deutsche Text, genau wie er im Code steht. */
export const API: Record<string, string> = {
  'Im kostenlosen Plan ist ein Projekt enthalten. Für weitere Projekte bitte auf Team wechseln.': 'The free plan includes one project. Please upgrade to Team for more projects.',
  'Im kostenlosen Plan ist eine Pipeline enthalten. Für weitere Pipelines bitte auf Team wechseln.': 'The free plan includes one pipeline. Please upgrade to Team for more pipelines.',
  'Im kostenlosen Plan sind drei Benutzer enthalten. Prüfer mit Lesezugriff sind unbegrenzt; für weitere Benutzer bitte auf Team wechseln.': 'The free plan includes three users. Read-only auditors are unlimited; please upgrade to Team for more users.',
  'Module gibt es ab dem Plan Team.': 'Modules are available from the Team plan.',
  // Allgemein
  'nicht gefunden': 'not found',
  'interner Fehler': 'internal error',
  'ungültiger Body': 'invalid body',
  'Datenbank nicht erreichbar': 'Database unreachable',

  // Anmeldung und Zugriff
  'Anmeldung erforderlich': 'Sign-in required',
  'Sitzung abgelaufen': 'Session expired',
  'Token ungültig oder abgelaufen': 'Token invalid or expired',
  'Anmeldung über WorkOS ist nicht konfiguriert': 'Sign-in via WorkOS is not configured',
  'Kein Zugriff auf diese Firma': 'No access to this company',
  'Diesem Konto ist noch keine Firma zugeordnet': 'No company is assigned to this account yet',
  'Prüfer haben nur Lesezugriff': 'Auditors have read-only access',
  'Nur Administratoren dürfen das': 'Only administrators can do this',

  // Firmen, Team, Einladungen
  'Firmen anlegen geht nur mit Anmeldung über WorkOS': 'Creating companies requires sign-in via WorkOS',
  'Einladungen annehmen geht nur mit Anmeldung über WorkOS': 'Accepting invitations requires sign-in via WorkOS',
  'Maximal 10 eigene Firmen pro Konto': 'Maximum of 10 own companies per account',
  'Firmenname fehlt': 'Company name missing',
  'Zu viele offene Einladungen': 'Too many open invitations',
  'Einladung ungültig, abgelaufen oder schon angenommen': 'Invitation invalid, expired or already accepted',
  'E-Mail-Adresse ungültig': 'Invalid email address',
  'unbekannte Rolle': 'unknown role',
  'Die Firma braucht mindestens einen Administrator': 'The company needs at least one administrator',

  // Abo und Zahlung
  'Zahlung ist noch nicht eingerichtet (Stripe-Schlüssel fehlt)': 'Payment is not set up yet (Stripe key missing)',
  'Stripe ist gerade nicht erreichbar': 'Stripe is currently unreachable',
  'Webhook nicht eingerichtet': 'Webhook not set up',
  'Signatur ungültig': 'Invalid signature',
  'Noch kein Abo abgeschlossen': 'No subscription yet',
  'Es gibt bereits ein Abo. Änderungen bitte über »Abo verwalten«.': 'A subscription already exists. Please make changes via “Manage subscription”.',
  'Die Testphase ist abgelaufen. Bitte ein Abo abschließen, um weiterzuarbeiten.': 'The trial has ended. Please subscribe to continue working.',

  // Schwachstellen, Meldungen, Nachweise
  'unbekannter VEX-Status': 'unknown VEX status',
  'für »nicht betroffen« ist eine Begründung nach CISA nötig': '“not affected” requires a CISA justification',
  'Diese Stufe ist nicht fällig': 'This stage is not due',
  'ungültige Stufe': 'invalid stage',
  'unbekanntes Regelwerk': 'unknown framework',
  'Lieferpaket ist nicht vollständig: VEX-Bewertungen fehlen': 'Delivery package is incomplete: VEX assessments missing',
  'Erläuterung für Prüfer fehlt': 'Explanation for auditors missing',

  // SBOM
  'Produkt nicht gefunden': 'Product not found',
  'Bitte angeben, zu welchem Produkt oder System die SBOM gehört.': 'Please specify which product or system the SBOM belongs to.',
  'Die Datei ist größer als 25 MB.': 'The file is larger than 25 MB.',
  'Unbekanntes Format: Bitte eine CycloneDX- oder SPDX-SBOM als JSON hochladen.': 'Unknown format: please upload a CycloneDX or SPDX SBOM as JSON.',
  'XML wird noch nicht unterstützt: Bitte die SBOM als JSON exportieren (z. B. syft -o cyclonedx-json).':
    'XML is not supported yet: please export the SBOM as JSON (e.g. syft -o cyclonedx-json).',
  'Die SBOM enthält keine Komponenten.': 'The SBOM contains no components.',
  'Die SBOM enthält mehr als 20000 Komponenten.': 'The SBOM contains more than 20000 components.',
  'Der Abgleich mit der Schwachstellendatenbank ist fehlgeschlagen. Bitte später erneut versuchen.':
    'Matching against the vulnerability database failed. Please try again later.',
  'Bitte eine vollständige https-Adresse angeben.': 'Please enter a complete https address.',
  'Bitte einen Namen angeben, z. B. den Kanal oder das Team.': 'Please enter a name, e.g. the channel or team.',
  'Für Telegram werden Bot-Token und Chat-ID gebraucht.': 'Telegram needs a bot token and chat ID.',
  'Für Matrix werden Zugriffstoken und Raum-ID (beginnt mit !) gebraucht.': 'Matrix needs an access token and room ID (starts with !).',
  'Höchstens 20 Kanäle je Firma.': 'At most 20 channels per company.',
  'Jira ist noch nicht verbunden. Ein Administrator richtet es unter Integrationen ein.': 'Jira is not connected yet. An admin can set it up under Integrations.',
  'Jira lehnt die Anmeldung ab. Bitte E-Mail und API-Token prüfen.': 'Jira rejected the sign-in. Please check the email and API token.',
  'Jira-Projekt oder Adresse nicht gefunden.': 'Jira project or address not found.',
  'Bitte den Projektschlüssel angeben, z. B. SEC.': 'Please enter the project key, e.g. SEC.',
  'Bitte das API-Token angeben.': 'Please enter the API token.',
  'Für eine neue Jira-Adresse bitte das API-Token erneut eingeben.': 'Please enter the API token again for a new Jira address.',
  'Der KI-Code-Scan gehört zum Modul KI. Ein Administrator bucht es in den Einstellungen.': 'The AI code scan is part of the AI module. An administrator adds it in Settings.',
  'SBOM nicht gefunden': 'SBOM not found',
  'Alarme in Slack, Teams und Co. sowie Jira gibt es ab dem Plan Team.': 'Alerts in Slack, Teams and more, plus Jira, are available from the Team plan.',
};
