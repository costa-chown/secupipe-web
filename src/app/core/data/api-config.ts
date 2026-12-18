import { Module } from './models';

/**
 * Wo die App läuft:
 * - dev: Entwicklungsserver (ng serve, Port 4300) mit lokaler API auf 127.0.0.1:8090 und WorkOS-Staging
 * - hosted: app.secupipe.com mit der API auf api.secupipe.com
 * - self: Selbstbetrieb (Docker Compose); App und API unter derselben Adresse, die API unter /v1
 */
export const DEPLOYMENT: 'dev' | 'hosted' | 'self' =
  location.hostname === 'app.secupipe.com' ? 'hosted' : location.hostname === 'localhost' && location.port === '4300' ? 'dev' : 'self';

/** Adresse der Secupipe-API (Repo secupipe-api). */
export const API_URL =
  DEPLOYMENT === 'hosted' ? 'https://api.secupipe.com/v1' : DEPLOYMENT === 'dev' ? 'http://127.0.0.1:8090/v1' : `${location.origin}/v1`;

/** Öffentliche Client-ID der WorkOS-Anwendung (kein Geheimnis). */
export const WORKOS_CLIENT_ID = 'client_01M6QTBCNX1XC2TWX71CT38TY9';


export const MODULES: { id: Module; label: string; beschreibung: string; fuer: string }[] = [
  { id: 'produkte', label: 'Produkte & CRA', beschreibung: 'Produkt-Einstufung, Meldeassistent (ENISA), technische Dokumentation', fuer: 'Hersteller' },
  { id: 'infrastruktur', label: 'Infrastruktur', beschreibung: 'Server, Cloud, Kubernetes, Patch-Stand, Grundschutz, NIS2-Meldungen', fuer: 'Betreiber, interne IT, KRITIS' },
  { id: 'kundenprojekte', label: 'Kundenprojekte', beschreibung: 'Lieferpakete pro Release, vertragliche Meldefristen, Wartungsverträge', fuer: 'Dienstleister, Systemhäuser, MSPs' },
  { id: 'lieferanten', label: 'Lieferanten', beschreibung: 'Nachweise einfordern, eingekaufte Software überwachen, DORA', fuer: 'Einkauf, Banken, NIS2-Unternehmen' },
  { id: 'ki', label: 'KI-Assistenz', beschreibung: 'Bewertungsvorschläge, Entwürfe, Fragen in natürlicher Sprache', fuer: 'alle' },
];
