// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Unternehmensstammdaten {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    unternehmensname?: string;
    geschaeftsjahr?: string;
    waehrung?: LookupValue;
    branche?: string;
    rechtsform?: LookupValue;
    analysedatum?: string; // Format: YYYY-MM-DD oder ISO String
    analyst?: string;
    anmerkungen?: string;
  };
}

export interface AktivaErfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    unternehmen?: string; // applookup -> URL zu 'Unternehmensstammdaten' Record
    ausstehende_einlagen?: number;
    ingangsetzungsaufwand?: number;
    konzessionen_schutzrechte?: number;
    geschaefts_firmenwert?: number;
    aktivierte_entwicklungskosten?: number;
    summe_immat_av?: number;
    grundstuecke_bauten?: number;
    summe_finanzanlagen?: number;
    summe_anlagevermoegen?: number;
    roh_hilfs_betriebsstoffe?: number;
    unfertige_erzeugnisse?: number;
    fertige_erzeugnisse_waren?: number;
    geleistete_anzahlungen_vorraete?: number;
    summe_vorraete?: number;
    forderungen_ll?: number;
    forderungen_verbundene_unternehmen?: number;
    forderungen_beteiligungsunternehmen?: number;
    eingeforderte_einlagen?: number;
    sonstige_vermoegensgegenstaende?: number;
    summe_forderungen?: number;
    anteile_verbundene_unternehmen_uv?: number;
    eigene_anteile?: number;
    sonstige_wertpapiere?: number;
    summe_wertpapiere_uv?: number;
    kassenbestand?: number;
    bundesbankguthaben?: number;
    guthaben_kreditinstitute?: number;
    schecks?: number;
    summe_liquide_mittel?: number;
    aktive_latente_steuern?: number;
    summe_umlaufvermoegen?: number;
    disagio?: number;
    andere_rap_aktiva?: number;
    nicht_gedeckter_fehlbetrag?: number;
    summe_aktiva?: number;
    technische_anlagen_maschinen?: number;
    betriebs_geschaeftsausstattung?: number;
    geleistete_anzahlungen_anlagen?: number;
    summe_sachanlagen?: number;
    anteile_verbundene_unternehmen_av?: number;
    ausleihungen_verbundene_unternehmen?: number;
    beteiligungen?: number;
    ausleihungen_beteiligungsunternehmen?: number;
    wertpapiere_av?: number;
    sonstige_ausleihungen?: number;
  };
}

export interface PassivaErfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    unternehmen?: string; // applookup -> URL zu 'Unternehmensstammdaten' Record
    gezeichnetes_kapital?: number;
    kapitalruecklage?: number;
    gesetzliche_ruecklage?: number;
    ruecklage_eigene_anteile?: number;
    satzungsmaessige_ruecklagen?: number;
    andere_gewinnruecklagen?: number;
    summe_gewinnruecklagen?: number;
    ausgleichsposten_waehrung?: number;
    anteile_anderer_gesellschafter?: number;
    bilanzgewinn_verlust?: number;
    summe_eigenkapital?: number;
    sonderposten_ruecklageanteil?: number;
    rueckstellungen_pensionen?: number;
    steuerrueckstellungen?: number;
    rueckstellungen_latente_steuern?: number;
    sonstige_rueckstellungen?: number;
    summe_rueckstellungen?: number;
    anleihen?: number;
    verbindlichkeiten_kreditinstitute?: number;
    erhaltene_anzahlungen?: number;
    verbindlichkeiten_ll?: number;
    verbindlichkeiten_wechsel?: number;
    verbindlichkeiten_verbundene_unternehmen?: number;
    verbindlichkeiten_beteiligungsunternehmen?: number;
    sonstige_verbindlichkeiten?: number;
    verbindlichkeiten_steuern?: number;
    verbindlichkeiten_soziale_sicherheit?: number;
    summe_verbindlichkeiten?: number;
    rap_passiva?: number;
    summe_passiva?: number;
  };
}

export const APP_IDS = {
  UNTERNEHMENSSTAMMDATEN: '6a0f1023571bbf0fb758881a',
  AKTIVA_ERFASSUNG: '6a0f102d02b767e7d76198db',
  PASSIVA_ERFASSUNG: '6a0f102f02155211fd963880',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'unternehmensstammdaten': {
    waehrung: [{ key: "dm", label: "Deutsche Mark (DM)" }, { key: "usd", label: "US-Dollar ($)" }, { key: "chf", label: "Schweizer Franken (CHF)" }, { key: "eur", label: "Euro (€)" }],
    rechtsform: [{ key: "gmbh", label: "GmbH" }, { key: "ag", label: "AG" }, { key: "gmbh_co_kg", label: "GmbH & Co. KG" }, { key: "kg", label: "KG" }, { key: "ohg", label: "OHG" }, { key: "einzelunternehmen", label: "Einzelunternehmen" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'unternehmensstammdaten': {
    'unternehmensname': 'string/text',
    'geschaeftsjahr': 'string/text',
    'waehrung': 'lookup/select',
    'branche': 'string/text',
    'rechtsform': 'lookup/select',
    'analysedatum': 'date/date',
    'analyst': 'string/text',
    'anmerkungen': 'string/textarea',
  },
  'aktiva_erfassung': {
    'unternehmen': 'applookup/select',
    'ausstehende_einlagen': 'number',
    'ingangsetzungsaufwand': 'number',
    'konzessionen_schutzrechte': 'number',
    'geschaefts_firmenwert': 'number',
    'aktivierte_entwicklungskosten': 'number',
    'summe_immat_av': 'number',
    'grundstuecke_bauten': 'number',
    'summe_finanzanlagen': 'number',
    'summe_anlagevermoegen': 'number',
    'roh_hilfs_betriebsstoffe': 'number',
    'unfertige_erzeugnisse': 'number',
    'fertige_erzeugnisse_waren': 'number',
    'geleistete_anzahlungen_vorraete': 'number',
    'summe_vorraete': 'number',
    'forderungen_ll': 'number',
    'forderungen_verbundene_unternehmen': 'number',
    'forderungen_beteiligungsunternehmen': 'number',
    'eingeforderte_einlagen': 'number',
    'sonstige_vermoegensgegenstaende': 'number',
    'summe_forderungen': 'number',
    'anteile_verbundene_unternehmen_uv': 'number',
    'eigene_anteile': 'number',
    'sonstige_wertpapiere': 'number',
    'summe_wertpapiere_uv': 'number',
    'kassenbestand': 'number',
    'bundesbankguthaben': 'number',
    'guthaben_kreditinstitute': 'number',
    'schecks': 'number',
    'summe_liquide_mittel': 'number',
    'aktive_latente_steuern': 'number',
    'summe_umlaufvermoegen': 'number',
    'disagio': 'number',
    'andere_rap_aktiva': 'number',
    'nicht_gedeckter_fehlbetrag': 'number',
    'summe_aktiva': 'number',
    'technische_anlagen_maschinen': 'number',
    'betriebs_geschaeftsausstattung': 'number',
    'geleistete_anzahlungen_anlagen': 'number',
    'summe_sachanlagen': 'number',
    'anteile_verbundene_unternehmen_av': 'number',
    'ausleihungen_verbundene_unternehmen': 'number',
    'beteiligungen': 'number',
    'ausleihungen_beteiligungsunternehmen': 'number',
    'wertpapiere_av': 'number',
    'sonstige_ausleihungen': 'number',
  },
  'passiva_erfassung': {
    'unternehmen': 'applookup/select',
    'gezeichnetes_kapital': 'number',
    'kapitalruecklage': 'number',
    'gesetzliche_ruecklage': 'number',
    'ruecklage_eigene_anteile': 'number',
    'satzungsmaessige_ruecklagen': 'number',
    'andere_gewinnruecklagen': 'number',
    'summe_gewinnruecklagen': 'number',
    'ausgleichsposten_waehrung': 'number',
    'anteile_anderer_gesellschafter': 'number',
    'bilanzgewinn_verlust': 'number',
    'summe_eigenkapital': 'number',
    'sonderposten_ruecklageanteil': 'number',
    'rueckstellungen_pensionen': 'number',
    'steuerrueckstellungen': 'number',
    'rueckstellungen_latente_steuern': 'number',
    'sonstige_rueckstellungen': 'number',
    'summe_rueckstellungen': 'number',
    'anleihen': 'number',
    'verbindlichkeiten_kreditinstitute': 'number',
    'erhaltene_anzahlungen': 'number',
    'verbindlichkeiten_ll': 'number',
    'verbindlichkeiten_wechsel': 'number',
    'verbindlichkeiten_verbundene_unternehmen': 'number',
    'verbindlichkeiten_beteiligungsunternehmen': 'number',
    'sonstige_verbindlichkeiten': 'number',
    'verbindlichkeiten_steuern': 'number',
    'verbindlichkeiten_soziale_sicherheit': 'number',
    'summe_verbindlichkeiten': 'number',
    'rap_passiva': 'number',
    'summe_passiva': 'number',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateUnternehmensstammdaten = StripLookup<Unternehmensstammdaten['fields']>;
export type CreateAktivaErfassung = StripLookup<AktivaErfassung['fields']>;
export type CreatePassivaErfassung = StripLookup<PassivaErfassung['fields']>;