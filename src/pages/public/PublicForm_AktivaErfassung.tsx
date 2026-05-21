import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Empty PROXY_BASE → relative URLs (dashboard and form-proxy share the domain).
const PROXY_BASE = '';
const APP_ID = '6a0f102d02b767e7d76198db';
const SUBMIT_PATH = `/rest/apps/${APP_ID}/records`;
const ALTCHA_SCRIPT_SRC = 'https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js';

async function submitPublicForm(fields: Record<string, unknown>, captchaToken: string) {
  const res = await fetch(`${PROXY_BASE}/api${SUBMIT_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Captcha-Token': captchaToken,
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Submission failed');
  }
  return res.json();
}


function cleanFields(fields: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value == null) continue;
    if (typeof value === 'object' && !Array.isArray(value) && 'key' in (value as any)) {
      cleaned[key] = (value as any).key;
    } else if (Array.isArray(value)) {
      cleaned[key] = value.map(item =>
        typeof item === 'object' && item !== null && 'key' in item ? item.key : item
      );
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export default function PublicFormAktivaErfassung() {
  const [fields, setFields] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captchaRef = useRef<HTMLElement | null>(null);

  // Load the ALTCHA web component script once per page.
  useEffect(() => {
    if (document.querySelector(`script[src="${ALTCHA_SCRIPT_SRC}"]`)) return;
    const s = document.createElement('script');
    s.src = ALTCHA_SCRIPT_SRC;
    s.defer = true;
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    const qIdx = hash.indexOf('?');
    if (qIdx === -1) return;
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const prefill: Record<string, any> = {};
    params.forEach((value, key) => { prefill[key] = value; });
    if (Object.keys(prefill).length) setFields(prev => ({ ...prefill, ...prev }));
  }, []);

  function readCaptchaToken(): string | null {
    const el = captchaRef.current as any;
    if (!el) return null;
    return el.value || el.getAttribute('value') || null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const token = readCaptchaToken();
    if (!token) {
      setError('Bitte warte auf die Spam-Prüfung und versuche es erneut.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitPublicForm(cleanFields(fields), token);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Etwas ist schiefgelaufen. Bitte versuche es erneut.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="h-16 w-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <svg className="h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold">Vielen Dank!</h2>
          <p className="text-muted-foreground">Deine Eingabe wurde erfolgreich übermittelt.</p>
          <Button variant="outline" className="mt-4" onClick={() => { setSubmitted(false); setFields({}); }}>
            Weitere Eingabe
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground">Aktiva-Erfassung — Formular</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-card rounded-xl border border-border p-6 shadow-md">
          <div className="space-y-2">
            <Label htmlFor="ausstehende_einlagen">Ausstehende Einlagen auf das gezeichnete Kapital</Label>
            <Input
              id="ausstehende_einlagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.ausstehende_einlagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, ausstehende_einlagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ingangsetzungsaufwand">Aufwendungen für die Ingangsetzung und Erweiterung des Geschäftsbetriebs</Label>
            <Input
              id="ingangsetzungsaufwand"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.ingangsetzungsaufwand ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, ingangsetzungsaufwand: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="konzessionen_schutzrechte">Konzessionen, gewerbliche Schutzrechte und ähnliche Rechte sowie Lizenzen</Label>
            <Input
              id="konzessionen_schutzrechte"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.konzessionen_schutzrechte ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, konzessionen_schutzrechte: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="geschaefts_firmenwert">Geschäfts- oder Firmenwert</Label>
            <Input
              id="geschaefts_firmenwert"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.geschaefts_firmenwert ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, geschaefts_firmenwert: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="aktivierte_entwicklungskosten">Aktivierte Entwicklungskosten</Label>
            <Input
              id="aktivierte_entwicklungskosten"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.aktivierte_entwicklungskosten ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, aktivierte_entwicklungskosten: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_immat_av">Summe Immaterielle Vermögensgegenstände</Label>
            <Input
              id="summe_immat_av"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_immat_av ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_immat_av: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="grundstuecke_bauten">Grundstücke, grundstücksgleiche Rechte und Bauten</Label>
            <Input
              id="grundstuecke_bauten"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.grundstuecke_bauten ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, grundstuecke_bauten: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_finanzanlagen">Summe Finanzanlagen</Label>
            <Input
              id="summe_finanzanlagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_finanzanlagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_finanzanlagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_anlagevermoegen">Summe Anlagevermögen</Label>
            <Input
              id="summe_anlagevermoegen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_anlagevermoegen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_anlagevermoegen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="roh_hilfs_betriebsstoffe">Roh-, Hilfs- und Betriebsstoffe</Label>
            <Input
              id="roh_hilfs_betriebsstoffe"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.roh_hilfs_betriebsstoffe ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, roh_hilfs_betriebsstoffe: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="unfertige_erzeugnisse">Unfertige Erzeugnisse und unfertige Leistungen</Label>
            <Input
              id="unfertige_erzeugnisse"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.unfertige_erzeugnisse ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, unfertige_erzeugnisse: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fertige_erzeugnisse_waren">Fertige Erzeugnisse und Waren</Label>
            <Input
              id="fertige_erzeugnisse_waren"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.fertige_erzeugnisse_waren ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, fertige_erzeugnisse_waren: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="geleistete_anzahlungen_vorraete">Geleistete Anzahlungen (Vorräte)</Label>
            <Input
              id="geleistete_anzahlungen_vorraete"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.geleistete_anzahlungen_vorraete ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, geleistete_anzahlungen_vorraete: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_vorraete">Summe Vorräte</Label>
            <Input
              id="summe_vorraete"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_vorraete ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_vorraete: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="forderungen_ll">Forderungen aus Lieferungen und Leistungen</Label>
            <Input
              id="forderungen_ll"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.forderungen_ll ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, forderungen_ll: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="forderungen_verbundene_unternehmen">Forderungen gegen verbundene Unternehmen</Label>
            <Input
              id="forderungen_verbundene_unternehmen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.forderungen_verbundene_unternehmen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, forderungen_verbundene_unternehmen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="forderungen_beteiligungsunternehmen">Forderungen gegen Unternehmen mit Beteiligungsverhältnis</Label>
            <Input
              id="forderungen_beteiligungsunternehmen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.forderungen_beteiligungsunternehmen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, forderungen_beteiligungsunternehmen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="eingeforderte_einlagen">Eingeforderte Einlagen auf das gezeichnete Kapital</Label>
            <Input
              id="eingeforderte_einlagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.eingeforderte_einlagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, eingeforderte_einlagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sonstige_vermoegensgegenstaende">Sonstige Vermögensgegenstände</Label>
            <Input
              id="sonstige_vermoegensgegenstaende"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.sonstige_vermoegensgegenstaende ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, sonstige_vermoegensgegenstaende: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_forderungen">Summe Forderungen und sonstige Vermögensgegenstände</Label>
            <Input
              id="summe_forderungen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_forderungen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_forderungen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anteile_verbundene_unternehmen_uv">Anteile an verbundenen Unternehmen (Umlaufvermögen)</Label>
            <Input
              id="anteile_verbundene_unternehmen_uv"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.anteile_verbundene_unternehmen_uv ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, anteile_verbundene_unternehmen_uv: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="eigene_anteile">Eigene Anteile</Label>
            <Input
              id="eigene_anteile"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.eigene_anteile ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, eigene_anteile: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sonstige_wertpapiere">Sonstige Wertpapiere</Label>
            <Input
              id="sonstige_wertpapiere"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.sonstige_wertpapiere ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, sonstige_wertpapiere: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_wertpapiere_uv">Summe Wertpapiere (Umlaufvermögen)</Label>
            <Input
              id="summe_wertpapiere_uv"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_wertpapiere_uv ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_wertpapiere_uv: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kassenbestand">Kassenbestand</Label>
            <Input
              id="kassenbestand"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.kassenbestand ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, kassenbestand: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bundesbankguthaben">Bundesbankguthaben</Label>
            <Input
              id="bundesbankguthaben"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.bundesbankguthaben ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, bundesbankguthaben: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guthaben_kreditinstitute">Guthaben bei Kreditinstituten</Label>
            <Input
              id="guthaben_kreditinstitute"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.guthaben_kreditinstitute ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, guthaben_kreditinstitute: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="schecks">Schecks</Label>
            <Input
              id="schecks"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.schecks ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, schecks: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_liquide_mittel">Summe Liquide Mittel</Label>
            <Input
              id="summe_liquide_mittel"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_liquide_mittel ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_liquide_mittel: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="aktive_latente_steuern">Aktive latente Steuern</Label>
            <Input
              id="aktive_latente_steuern"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.aktive_latente_steuern ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, aktive_latente_steuern: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_umlaufvermoegen">Summe Umlaufvermögen</Label>
            <Input
              id="summe_umlaufvermoegen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_umlaufvermoegen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_umlaufvermoegen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="disagio">Disagio</Label>
            <Input
              id="disagio"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.disagio ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, disagio: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="andere_rap_aktiva">Andere Rechnungsabgrenzungsposten (Aktiva)</Label>
            <Input
              id="andere_rap_aktiva"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.andere_rap_aktiva ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, andere_rap_aktiva: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nicht_gedeckter_fehlbetrag">Nicht durch Eigenkapital gedeckter Fehlbetrag</Label>
            <Input
              id="nicht_gedeckter_fehlbetrag"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.nicht_gedeckter_fehlbetrag ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, nicht_gedeckter_fehlbetrag: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_aktiva">Summe Aktiva</Label>
            <Input
              id="summe_aktiva"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_aktiva ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_aktiva: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="technische_anlagen_maschinen">Technische Anlagen und Maschinen</Label>
            <Input
              id="technische_anlagen_maschinen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.technische_anlagen_maschinen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, technische_anlagen_maschinen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="betriebs_geschaeftsausstattung">Andere Anlagen, Betriebs- und Geschäftsausstattung</Label>
            <Input
              id="betriebs_geschaeftsausstattung"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.betriebs_geschaeftsausstattung ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, betriebs_geschaeftsausstattung: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="geleistete_anzahlungen_anlagen">Geleistete Anzahlungen und Anlagen im Bau</Label>
            <Input
              id="geleistete_anzahlungen_anlagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.geleistete_anzahlungen_anlagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, geleistete_anzahlungen_anlagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_sachanlagen">Summe Sachanlagen</Label>
            <Input
              id="summe_sachanlagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_sachanlagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_sachanlagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anteile_verbundene_unternehmen_av">Anteile an verbundenen Unternehmen</Label>
            <Input
              id="anteile_verbundene_unternehmen_av"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.anteile_verbundene_unternehmen_av ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, anteile_verbundene_unternehmen_av: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ausleihungen_verbundene_unternehmen">Ausleihungen an verbundene Unternehmen</Label>
            <Input
              id="ausleihungen_verbundene_unternehmen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.ausleihungen_verbundene_unternehmen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, ausleihungen_verbundene_unternehmen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="beteiligungen">Beteiligungen</Label>
            <Input
              id="beteiligungen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.beteiligungen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, beteiligungen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ausleihungen_beteiligungsunternehmen">Ausleihungen an Unternehmen mit Beteiligungsverhältnis</Label>
            <Input
              id="ausleihungen_beteiligungsunternehmen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.ausleihungen_beteiligungsunternehmen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, ausleihungen_beteiligungsunternehmen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wertpapiere_av">Wertpapiere des Anlagevermögens</Label>
            <Input
              id="wertpapiere_av"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.wertpapiere_av ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, wertpapiere_av: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sonstige_ausleihungen">Sonstige Ausleihungen</Label>
            <Input
              id="sonstige_ausleihungen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.sonstige_ausleihungen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, sonstige_ausleihungen: n })); }}
            />
          </div>

          <altcha-widget
            ref={captchaRef as any}
            challengeurl={`${PROXY_BASE}/api/_challenge?path=${encodeURIComponent(SUBMIT_PATH)}`}
            auto="onsubmit"
            hidefooter
          />

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 rounded-lg p-3">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Wird gesendet...' : 'Absenden'}
          </Button>
        </form>

        <p className="text-xs text-muted-foreground text-center mt-4">
          Powered by Klar
        </p>
      </div>
    </div>
  );
}
