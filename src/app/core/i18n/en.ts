// Alle englischen Texte, je Bereich in einer eigenen Datei.
import { SHELL } from './en/shell';
import { UI } from './en/ui';
import { STORE } from './en/store';
import { API } from './en/api';
import { OVERVIEW } from './en/overview';
import { FINDINGS } from './en/findings';
import { REPORTS } from './en/reports';
import { INVENTORY } from './en/inventory';
import { COMPLIANCE } from './en/compliance';
import { MODULES } from './en/modules';
import { PROTOCOL } from './en/protocol';
import { BILLING } from './en/billing';
import { TEAM } from './en/team';
import { ONBOARDING } from './en/onboarding';
import { LOGIN } from './en/login';
import { LEGAL } from './en/legal';
import { PIPELINES } from './en/pipelines';
import { INTEGRATIONS } from './en/integrations';
import { ARCHITEKTUR } from './en/architektur';
import { RICHTLINIEN } from './en/richtlinien';

export const EN: Record<string, string> = {
  ...SHELL,
  ...UI,
  ...STORE,
  ...API,
  ...OVERVIEW,
  ...FINDINGS,
  ...REPORTS,
  ...INVENTORY,
  ...COMPLIANCE,
  ...ARCHITEKTUR,
  ...RICHTLINIEN,
  ...MODULES,
  ...PROTOCOL,
  ...BILLING,
  ...TEAM,
  ...ONBOARDING,
  ...LOGIN,
  ...LEGAL,
  ...PIPELINES,
  ...INTEGRATIONS,
};
