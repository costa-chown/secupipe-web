/** Englische Texte: ui. Schlüssel ist der deutsche Text, genau wie er im Code steht. */
export const UI: Record<string, string> = {
  // Schweregrade
  kritisch: 'critical',
  hoch: 'high',
  mittel: 'medium',
  niedrig: 'low',

  // VEX-Status
  'in Prüfung': 'under review',
  betroffen: 'affected',
  'nicht betroffen': 'not affected',
  behoben: 'fixed',

  // Anforderungsstatus
  erfüllt: 'met',
  teilweise: 'partial',
  offen: 'open',
  'nicht bewertet': 'not assessed',

  // Zeitangaben
  '{n} Min.': '{n} min',
  '{n} Std.': '{n} h',
  '{n} Tage': '{n} days',
  'seit {s}': '{s} ago',
  'in {s}': 'in {s}',
  '{d} T {h} Std.': '{d} d {h} h',

  // Fristenuhr (Stufen-Fristen kommen aus der API)
  gesendet: 'sent',
  '12 h': '12 h',
  '24 h': '24 h',
  '48 h': '48 h',
  '72 h': '72 h',
  '7 Tage': '7 days',
  '14 Tage': '14 days',
  '1 Monat': '1 month',

  // Modul nicht freigeschaltet
  'Das Modul »{label}« ist für diese Firma nicht freigeschaltet.': 'The »{label}« module is not enabled for this company.',
  'Module lassen sich unter Einstellungen jederzeit an- und abschalten. Vorhandene Daten bleiben erhalten.':
    'Modules can be turned on and off at any time under Settings. Existing data is kept.',
  'Module verwalten': 'Manage modules',
  'Seiten': 'Pages',
  '{von}–{bis} von {gesamt}': '{von}–{bis} of {gesamt}',
  'Pro Seite': 'Per page',
  'Vorherige Seite': 'Previous page',
  'Nächste Seite': 'Next page',
  '{seite} / {seiten}': '{seite} / {seiten}',
};
