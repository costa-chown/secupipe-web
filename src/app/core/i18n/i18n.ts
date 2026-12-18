import { Injectable, Pipe, PipeTransform, isDevMode, signal } from '@angular/core';
import { EN } from './en';

/**
 * Sprachen der App. Deutsch ist die Quellsprache: Jeder Text im Code ist zugleich sein Schlüssel,
 * die englischen Fassungen stehen je Bereich in ./en/*.ts. Fehlt eine Übersetzung, bleibt der deutsche Text stehen.
 */
export type Lang = 'de' | 'en';

const STORAGE_KEY = 'sp-lang';

function initialLang(): Lang {
  try {
    const fromUrl = new URLSearchParams(location.search).get('lang');
    if (fromUrl === 'de' || fromUrl === 'en') {
      localStorage.setItem(STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'de' || saved === 'en') return saved;
  } catch {
    /* Speicher nicht verfügbar */
  }
  return (navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en';
}

/** Aktuelle Sprache; Templates und computed() reagieren auf Änderungen. */
export const lang = signal<Lang>(initialLang());
document.documentElement.lang = lang();

/** Locale für Datums- und Zahlenformate. */
export const locale = () => (lang() === 'en' ? 'en-GB' : 'de-DE');

const missing = new Set<string>();
let enValues: Set<string> | null = null;
const englishValues = () => (enValues ??= new Set(Object.values(EN)));

/**
 * Übersetzt einen deutschen Text. Platzhalter wie {n} werden aus params ersetzt (in beiden Sprachen).
 *   t('Die Testphase endet in {n} Tagen.', { n: 3 })
 */
export function t(text: string, params?: Record<string, string | number>): string {
  let s = text;
  if (lang() === 'en') {
    const en = EN[text];
    if (en !== undefined) s = en;
    // bereits englische Texte (z. B. schon übersetzte Fehlermeldungen) nicht als fehlend melden
    else if (isDevMode() && text && !missing.has(text) && !englishValues().has(text)) {
      missing.add(text);
      console.warn('[i18n] fehlt:', JSON.stringify(text));
    }
  }
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
  return s;
}

export function setLang(l: Lang) {
  lang.set(l);
  document.documentElement.lang = l;
  try {
    localStorage.setItem(STORAGE_KEY, l);
  } catch {
    /* Speicher nicht verfügbar */
  }
}

/** Zahl im Format der aktuellen Sprache. */
export const num = (n: number, opts?: Intl.NumberFormatOptions) => n.toLocaleString(locale(), opts);

/** {{ 'Text' | t }} oder {{ 'Noch {n} Tage' | t: { n: 3 } }} */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  transform(text: string | null | undefined, params?: Record<string, string | number>): string {
    return text == null ? '' : t(text, params);
  }
}

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = lang;
  readonly t = t;
  set = setLang;
}

/** Für alle, die wissen wollen, welche Texte noch fehlen: im Browser window.__i18nMissing() aufrufen. */
(window as unknown as { __i18nMissing: () => string[] }).__i18nMissing = () => [...missing];
