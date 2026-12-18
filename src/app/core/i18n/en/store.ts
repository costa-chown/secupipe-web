/** Englische Texte: store. Schlüssel ist der deutsche Text, genau wie er im Code steht. */
export const STORE: Record<string, string> = {
  // VEX-Status (VEX_LABEL)
  'in Prüfung': 'under review',
  betroffen: 'affected',
  'nicht betroffen': 'not affected',
  behoben: 'fixed',

  // CISA-Begründungen (JUSTIFICATION_LABEL)
  'Komponente nicht vorhanden': 'Component not present',
  'Verwundbarer Code nicht enthalten': 'Vulnerable code not present',
  'Verwundbarer Code wird nicht ausgeführt': 'Vulnerable code not in execute path',
  'Nicht durch Angreifer steuerbar': 'Vulnerable code cannot be controlled by adversary',
  'Gegenmaßnahmen vorhanden': 'Inline mitigations already exist',

  // Meldestufen (im Assistenten)
  Frühwarnung: 'Early warning',
  Meldung: 'Notification',
  Abschlussbericht: 'Final report',

  // Fehler
  'Fehler {status}': 'Error {status}',
  'Die Secupipe-API ist nicht erreichbar ({url}).': 'The Secupipe API is unreachable ({url}).',
  'Export fehlgeschlagen ({status})': 'Export failed ({status})',

  // Assistent
  'Ich habe Bewertungen vorbereitet, die auf deine Freigabe warten, und eine Meldefrist läuft. Womit fangen wir an?':
    'I have prepared assessments that are awaiting your approval, and a reporting deadline is running. Where shall we start?',
  'Offene Vorschläge': 'Open suggestions',
  'Fällige Meldung': 'Report due',
  'Schwachstellen öffnen': 'Open vulnerabilities',
  'Meldungen öffnen': 'Open reports',
  'Anforderungen öffnen': 'Open requirements',
  '{comp} ist von {n} Befund(en) betroffen: {list}.': '{comp} is affected by {n} finding(s): {list}.',
  'Für {comp} gibt es aktuell keinen offenen Befund.': 'There are currently no open findings for {comp}.',
  'Für {id} ({anlass}) ist als Nächstes die {typ} an {empfaenger} fällig. Ich kann einen Entwurf aus Befund und SBOM vorbereiten.':
    'Next up for {id} ({anlass}): {typ} to {empfaenger} is due. I can prepare a draft from the finding and SBOM.',
  'Aktuell ist keine Meldung offen.': 'There are currently no open reports.',
  'Für das nächste Audit sind {n} Anforderungen ohne Nachweis: {ids}. {auto} von {total} werden automatisch belegt.':
    'For the next audit, {n} requirements have no evidence: {ids}. {auto} of {total} are evidenced automatically.',
  'Offen sind {n} Befunde, davon {kev} aktiv ausgenutzt. Ich kann Bewertungen vorschlagen, Meldungen entwerfen oder Nachweise für ein Audit zusammenstellen. Jede Aktion wird erst nach deiner Freigabe übernommen.':
    '{n} findings are open, {kev} of them actively exploited. I can suggest assessments, draft reports or compile evidence for an audit. No action is applied until you approve it.',
};
