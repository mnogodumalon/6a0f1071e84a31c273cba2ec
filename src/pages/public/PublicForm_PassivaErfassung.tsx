import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Empty PROXY_BASE → relative URLs (dashboard and form-proxy share the domain).
const PROXY_BASE = '';
const APP_ID = '6a0f102f02155211fd963880';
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

export default function PublicFormPassivaErfassung() {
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
          <h1 className="text-2xl font-bold text-foreground">Passiva-Erfassung — Formular</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-card rounded-xl border border-border p-6 shadow-md">
          <div className="space-y-2">
            <Label htmlFor="gezeichnetes_kapital">Gezeichnetes Kapital</Label>
            <Input
              id="gezeichnetes_kapital"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.gezeichnetes_kapital ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, gezeichnetes_kapital: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kapitalruecklage">Kapitalrücklage</Label>
            <Input
              id="kapitalruecklage"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.kapitalruecklage ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, kapitalruecklage: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gesetzliche_ruecklage">Gewinnrücklagen – Gesetzliche Rücklage</Label>
            <Input
              id="gesetzliche_ruecklage"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.gesetzliche_ruecklage ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, gesetzliche_ruecklage: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ruecklage_eigene_anteile">Gewinnrücklagen – Rücklage für eigene Anteile</Label>
            <Input
              id="ruecklage_eigene_anteile"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.ruecklage_eigene_anteile ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, ruecklage_eigene_anteile: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="satzungsmaessige_ruecklagen">Gewinnrücklagen – Satzungsmäßige Rücklagen</Label>
            <Input
              id="satzungsmaessige_ruecklagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.satzungsmaessige_ruecklagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, satzungsmaessige_ruecklagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="andere_gewinnruecklagen">Gewinnrücklagen – Andere Gewinnrücklagen</Label>
            <Input
              id="andere_gewinnruecklagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.andere_gewinnruecklagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, andere_gewinnruecklagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_gewinnruecklagen">Summe Gewinnrücklagen</Label>
            <Input
              id="summe_gewinnruecklagen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_gewinnruecklagen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_gewinnruecklagen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ausgleichsposten_waehrung">Ausgleichsposten für Währungsumrechnungen</Label>
            <Input
              id="ausgleichsposten_waehrung"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.ausgleichsposten_waehrung ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, ausgleichsposten_waehrung: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anteile_anderer_gesellschafter">Anteile anderer Gesellschafter</Label>
            <Input
              id="anteile_anderer_gesellschafter"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.anteile_anderer_gesellschafter ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, anteile_anderer_gesellschafter: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bilanzgewinn_verlust">Bilanzgewinn / -verlust</Label>
            <Input
              id="bilanzgewinn_verlust"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.bilanzgewinn_verlust ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, bilanzgewinn_verlust: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_eigenkapital">Summe Eigenkapital</Label>
            <Input
              id="summe_eigenkapital"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_eigenkapital ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_eigenkapital: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sonderposten_ruecklageanteil">Sonderposten mit Rücklageanteil</Label>
            <Input
              id="sonderposten_ruecklageanteil"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.sonderposten_ruecklageanteil ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, sonderposten_ruecklageanteil: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rueckstellungen_pensionen">Rückstellungen für Pensionen und ähnliche Verpflichtungen</Label>
            <Input
              id="rueckstellungen_pensionen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.rueckstellungen_pensionen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, rueckstellungen_pensionen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="steuerrueckstellungen">Steuerrückstellungen</Label>
            <Input
              id="steuerrueckstellungen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.steuerrueckstellungen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, steuerrueckstellungen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rueckstellungen_latente_steuern">Rückstellungen für latente Steuern</Label>
            <Input
              id="rueckstellungen_latente_steuern"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.rueckstellungen_latente_steuern ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, rueckstellungen_latente_steuern: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sonstige_rueckstellungen">Sonstige Rückstellungen</Label>
            <Input
              id="sonstige_rueckstellungen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.sonstige_rueckstellungen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, sonstige_rueckstellungen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_rueckstellungen">Summe Rückstellungen</Label>
            <Input
              id="summe_rueckstellungen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_rueckstellungen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_rueckstellungen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anleihen">Anleihen</Label>
            <Input
              id="anleihen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.anleihen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, anleihen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verbindlichkeiten_kreditinstitute">Verbindlichkeiten gegenüber Kreditinstituten</Label>
            <Input
              id="verbindlichkeiten_kreditinstitute"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.verbindlichkeiten_kreditinstitute ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, verbindlichkeiten_kreditinstitute: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="erhaltene_anzahlungen">Erhaltene Anzahlungen auf Bestellungen</Label>
            <Input
              id="erhaltene_anzahlungen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.erhaltene_anzahlungen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, erhaltene_anzahlungen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verbindlichkeiten_ll">Verbindlichkeiten aus Lieferungen und Leistungen</Label>
            <Input
              id="verbindlichkeiten_ll"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.verbindlichkeiten_ll ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, verbindlichkeiten_ll: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verbindlichkeiten_wechsel">Verbindlichkeiten aus Wechseln</Label>
            <Input
              id="verbindlichkeiten_wechsel"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.verbindlichkeiten_wechsel ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, verbindlichkeiten_wechsel: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verbindlichkeiten_verbundene_unternehmen">Verbindlichkeiten gegenüber verbundenen Unternehmen</Label>
            <Input
              id="verbindlichkeiten_verbundene_unternehmen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.verbindlichkeiten_verbundene_unternehmen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, verbindlichkeiten_verbundene_unternehmen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verbindlichkeiten_beteiligungsunternehmen">Verbindlichkeiten gegenüber Unternehmen mit Beteiligungsverhältnis</Label>
            <Input
              id="verbindlichkeiten_beteiligungsunternehmen"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.verbindlichkeiten_beteiligungsunternehmen ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, verbindlichkeiten_beteiligungsunternehmen: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sonstige_verbindlichkeiten">Sonstige Verbindlichkeiten</Label>
            <Input
              id="sonstige_verbindlichkeiten"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.sonstige_verbindlichkeiten ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, sonstige_verbindlichkeiten: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verbindlichkeiten_steuern">davon: Verbindlichkeiten aus Steuern</Label>
            <Input
              id="verbindlichkeiten_steuern"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.verbindlichkeiten_steuern ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, verbindlichkeiten_steuern: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verbindlichkeiten_soziale_sicherheit">davon: Verbindlichkeiten im Rahmen der sozialen Sicherheit</Label>
            <Input
              id="verbindlichkeiten_soziale_sicherheit"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.verbindlichkeiten_soziale_sicherheit ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, verbindlichkeiten_soziale_sicherheit: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_verbindlichkeiten">Summe Verbindlichkeiten</Label>
            <Input
              id="summe_verbindlichkeiten"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_verbindlichkeiten ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_verbindlichkeiten: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rap_passiva">Passive Rechnungsabgrenzungsposten</Label>
            <Input
              id="rap_passiva"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.rap_passiva ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, rap_passiva: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="summe_passiva">Summe Passiva</Label>
            <Input
              id="summe_passiva"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.summe_passiva ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, summe_passiva: n })); }}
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
