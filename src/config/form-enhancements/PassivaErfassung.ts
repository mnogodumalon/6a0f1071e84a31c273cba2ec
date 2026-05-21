import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [
    'unternehmen',
    'gezeichnetes_kapital',
    'kapitalruecklage',
    'gesetzliche_ruecklage',
    'ruecklage_eigene_anteile',
    'satzungsmaessige_ruecklagen',
    'andere_gewinnruecklagen',
    'summe_gewinnruecklagen',
    'ausgleichsposten_waehrung',
    'anteile_anderer_gesellschafter',
    'bilanzgewinn_verlust',
    'summe_eigenkapital',
    'sonderposten_ruecklageanteil',
    'rueckstellungen_pensionen',
    'steuerrueckstellungen',
    'rueckstellungen_latente_steuern',
    'sonstige_rueckstellungen',
    'summe_rueckstellungen',
    'anleihen',
    'verbindlichkeiten_kreditinstitute',
    'erhaltene_anzahlungen',
    'verbindlichkeiten_ll',
    'verbindlichkeiten_wechsel',
    'verbindlichkeiten_verbundene_unternehmen',
    'verbindlichkeiten_beteiligungsunternehmen',
    'sonstige_verbindlichkeiten',
    'verbindlichkeiten_steuern',
    'verbindlichkeiten_soziale_sicherheit',
    'summe_verbindlichkeiten',
    'rap_passiva',
    'summe_passiva',
  ],
  defaults: {},
  computed: {
    'summe_gewinnruecklagen': { op: 'add', left: { op: 'add', left: { op: 'add', left: { kind: 'field', key: 'gesetzliche_ruecklage' }, right: { kind: 'field', key: 'ruecklage_eigene_anteile' } }, right: { kind: 'field', key: 'satzungsmaessige_ruecklagen' } }, right: { kind: 'field', key: 'andere_gewinnruecklagen' } },
    'summe_eigenkapital': { op: 'add', left: { op: 'add', left: { op: 'add', left: { op: 'add', left: { op: 'add', left: { kind: 'field', key: 'gezeichnetes_kapital' }, right: { kind: 'field', key: 'kapitalruecklage' } }, right: { kind: 'field', key: 'summe_gewinnruecklagen' } }, right: { kind: 'field', key: 'ausgleichsposten_waehrung' } }, right: { kind: 'field', key: 'anteile_anderer_gesellschafter' } }, right: { kind: 'field', key: 'bilanzgewinn_verlust' } },
    'summe_rueckstellungen': { op: 'add', left: { op: 'add', left: { op: 'add', left: { kind: 'field', key: 'rueckstellungen_pensionen' }, right: { kind: 'field', key: 'steuerrueckstellungen' } }, right: { kind: 'field', key: 'rueckstellungen_latente_steuern' } }, right: { kind: 'field', key: 'sonstige_rueckstellungen' } },
    'summe_verbindlichkeiten': { op: 'add', left: { op: 'add', left: { op: 'add', left: { op: 'add', left: { op: 'add', left: { op: 'add', left: { op: 'add', left: { kind: 'field', key: 'anleihen' }, right: { kind: 'field', key: 'verbindlichkeiten_kreditinstitute' } }, right: { kind: 'field', key: 'erhaltene_anzahlungen' } }, right: { kind: 'field', key: 'verbindlichkeiten_ll' } }, right: { kind: 'field', key: 'verbindlichkeiten_wechsel' } }, right: { kind: 'field', key: 'verbindlichkeiten_verbundene_unternehmen' } }, right: { kind: 'field', key: 'verbindlichkeiten_beteiligungsunternehmen' } }, right: { kind: 'field', key: 'sonstige_verbindlichkeiten' } },
    'summe_passiva': { op: 'add', left: { op: 'add', left: { op: 'add', left: { op: 'add', left: { kind: 'field', key: 'summe_eigenkapital' }, right: { kind: 'field', key: 'sonderposten_ruecklageanteil' } }, right: { kind: 'field', key: 'summe_rueckstellungen' } }, right: { kind: 'field', key: 'summe_verbindlichkeiten' } }, right: { kind: 'field', key: 'rap_passiva' } },
  },
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
