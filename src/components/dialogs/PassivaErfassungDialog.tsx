import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { PassivaErfassung, Unternehmensstammdaten } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId, createRecordUrl, cleanFieldsForApi, getUserProfile, LivingAppsService } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ComputedContext } from '@/config/form-enhancements/types';
import { applyFieldOrder, flattenFieldOrder, applyDefaults, evalComputed, numberInputProps, clampNumberValue, classifyComputed, extractApplookupRefs, mergeApplookupRefs, resolveApplookupRef } from '@/config/form-enhancements/types';
import { formEnhancements, computedDeps, computedApplookupRefs } from '@/config/form-enhancements/PassivaErfassung';
import { Textarea } from '@/components/ui/textarea';
import { Combobox } from '@/components/Combobox';
import { UnternehmensstammdatenDialog } from '@/components/dialogs/UnternehmensstammdatenDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { IconCamera, IconChevronDown, IconCircleCheck, IconClipboard, IconFileText, IconLoader2, IconPhotoPlus, IconSparkles, IconUpload, IconX } from '@tabler/icons-react';
import { fileToDataUri, extractFromInput, extractPhotoMeta, reverseGeocode } from '@/lib/ai';

interface PassivaErfassungDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (fields: PassivaErfassung['fields']) => Promise<void>;
  defaultValues?: PassivaErfassung['fields'];
  unternehmensstammdatenList: Unternehmensstammdaten[];
  enablePhotoScan?: boolean;
  enablePhotoLocation?: boolean;
}

export function PassivaErfassungDialog({ open, onClose, onSubmit, defaultValues, unternehmensstammdatenList, enablePhotoScan = true, enablePhotoLocation = true }: PassivaErfassungDialogProps) {
  const [fields, setFields] = useState<Partial<PassivaErfassung['fields']>>({});
  const [saving, setSaving] = useState(false);
  // Inline-Create state for "Unternehmensstammdaten" target. The dropdown's
  // "+ Neuer …" option opens a sub-dialog; on submit we POST, add the new
  // record to the local `extraUnternehmensstammdaten` list, and select it in
  // the originating Combobox via the captured `createUnternehmensstammdatenField`.
  const [createUnternehmensstammdatenOpen, setCreateUnternehmensstammdatenOpen] = useState(false);
  const [createUnternehmensstammdatenInitial, setCreateUnternehmensstammdatenInitial] = useState('');
  const [createUnternehmensstammdatenField, setCreateUnternehmensstammdatenField] = useState<string>('');
  const [extraUnternehmensstammdaten, setExtraUnternehmensstammdaten] = useState< Unternehmensstammdaten[]>([]);
  const unternehmensstammdatenListAll = useMemo(
    () => [...unternehmensstammdatenList, ...extraUnternehmensstammdaten],
    [unternehmensstammdatenList, extraUnternehmensstammdaten],
  );
  function openCreateUnternehmensstammdaten(fieldKey: string, q: string) {
    setCreateUnternehmensstammdatenField(fieldKey);
    setCreateUnternehmensstammdatenInitial(q);
    setCreateUnternehmensstammdatenOpen(true);
  }
  const [aiOpen, setAiOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanSuccess, setScanSuccess] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [usePersonalInfo, setUsePersonalInfo] = useState(() => {
    try { return localStorage.getItem('ai-use-personal-info') === 'true'; } catch { return false; }
  });
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const [profileData, setProfileData] = useState<Record<string, unknown> | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [aiText, setAiText] = useState('');

  // Computed-field plumbing. Pure no-op when formEnhancements.computed is {}.
  // The number renderer uses computedValues only as a fallback when the user
  // hasn't typed anything — clearing the input always restores the computation.
  // computedContext exposes applookup list props so { kind: 'applookup', ... }
  // operands can resolve to numeric fields on the target record.
  const computedContext = useMemo<ComputedContext>(() => ({
    lookupLists: {
      'unternehmen': unternehmensstammdatenList,
    },
  }), [unternehmensstammdatenList, ]);
  const computedValues = useMemo<Record<string, number | null>>(() => {
    let out: Record<string, number | null> = {};
    const entries = Object.entries(formEnhancements.computed);
    for (let i = 0; i < 5; i++) {
      const merged: Record<string, unknown> = { ...(fields as Record<string, unknown>) };
      for (const [k, v] of Object.entries(out)) {
        if (v === null) continue;
        const cur = merged[k];
        if (cur === undefined || cur === null || cur === '') merged[k] = v;
      }
      const next: Record<string, number | null> = {};
      let changed = false;
      for (const [key, spec] of entries) {
        const v = evalComputed(spec, merged, computedContext);
        next[key] = v;
        if (v !== out[key]) changed = true;
      }
      out = next;
      if (!changed) break;
    }
    return out;
  }, [fields, computedContext]);

  useEffect(() => {
    if (open) {
      setFields(applyDefaults((defaultValues ?? {}) as Record<string, unknown>, formEnhancements.defaults) as Partial<PassivaErfassung['fields']>);
      setPreview(null);
      setScanSuccess(false);
      setAiText('');
    }
  }, [open, defaultValues]);
  useEffect(() => {
    try { localStorage.setItem('ai-use-personal-info', String(usePersonalInfo)); } catch {}
  }, [usePersonalInfo]);
  async function handleShowProfileInfo() {
    if (showProfileInfo) { setShowProfileInfo(false); return; }
    setProfileLoading(true);
    try {
      const p = await getUserProfile();
      setProfileData(p);
    } catch {
      setProfileData(null);
    } finally {
      setProfileLoading(false);
      setShowProfileInfo(true);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      // Fill empty number slots from computed values; user-typed values always win.
      // CRITICAL: only backend-mapped keys may be backfilled. Virtual computeds
      // (sub-agent invents `_netto`, `_bestellung_gesamtbetrag` etc. for the
      // "Berechnungen" display) have no backend counterpart — writing them
      // triggers a 422 from the Living-Apps API ("field does not exist").
      const merged = { ...fields };
      for (const [key, val] of Object.entries(computedValues)) {
        if (val === null) continue;
        if (!backendFieldSet.has(key)) continue;
        const cur = (merged as Record<string, unknown>)[key];
        if (cur === undefined || cur === null || cur === '') {
          (merged as Record<string, unknown>)[key] = val;
        }
      }
      const clean = cleanFieldsForApi(merged, 'passiva_erfassung');
      await onSubmit(clean as PassivaErfassung['fields']);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleAiExtract(file?: File) {
    if (!file && !aiText.trim()) return;
    setScanning(true);
    setScanSuccess(false);
    try {
      let uri: string | undefined;
      let gps: { latitude: number; longitude: number } | null = null;
      let geoAddr = '';
      const parts: string[] = [];
      if (file) {
        const [dataUri, meta] = await Promise.all([fileToDataUri(file), extractPhotoMeta(file)]);
        uri = dataUri;
        if (file.type.startsWith('image/')) setPreview(uri);
        gps = enablePhotoLocation ? meta?.gps ?? null : null;
        if (gps) {
          geoAddr = await reverseGeocode(gps.latitude, gps.longitude);
          parts.push(`Location coordinates: ${gps.latitude}, ${gps.longitude}`);
          if (geoAddr) parts.push(`Reverse-geocoded address: ${geoAddr}`);
        }
        if (meta?.dateTime) {
          parts.push(`Date taken: ${meta.dateTime.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')}`);
        }
      }
      const contextParts: string[] = [];
      if (parts.length) {
        contextParts.push(`<photo-metadata>\nThe following metadata was extracted from the photo\'s EXIF data:\n${parts.join('\n')}\n</photo-metadata>`);
      }
      contextParts.push(`<available-records field="unternehmen" entity="Unternehmensstammdaten">\n${JSON.stringify(unternehmensstammdatenList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      if (usePersonalInfo) {
        try {
          const profile = await getUserProfile();
          contextParts.push(`<user-profile>\nThe following is the logged-in user\'s personal information. Use this to pre-fill relevant fields like name, email, address, company etc. when appropriate:\n${JSON.stringify(profile, null, 2)}\n</user-profile>`);
        } catch (err) {
          console.warn('Failed to fetch user profile:', err);
        }
      }
      const photoContext = contextParts.length ? contextParts.join('\n') : undefined;
      const schema = `{\n  "unternehmen": string | null, // Display name from Unternehmensstammdaten (see <available-records>)\n  "gezeichnetes_kapital": number | null, // Gezeichnetes Kapital\n  "kapitalruecklage": number | null, // Kapitalrücklage\n  "gesetzliche_ruecklage": number | null, // Gewinnrücklagen – Gesetzliche Rücklage\n  "ruecklage_eigene_anteile": number | null, // Gewinnrücklagen – Rücklage für eigene Anteile\n  "satzungsmaessige_ruecklagen": number | null, // Gewinnrücklagen – Satzungsmäßige Rücklagen\n  "andere_gewinnruecklagen": number | null, // Gewinnrücklagen – Andere Gewinnrücklagen\n  "summe_gewinnruecklagen": number | null, // Summe Gewinnrücklagen\n  "ausgleichsposten_waehrung": number | null, // Ausgleichsposten für Währungsumrechnungen\n  "anteile_anderer_gesellschafter": number | null, // Anteile anderer Gesellschafter\n  "bilanzgewinn_verlust": number | null, // Bilanzgewinn / -verlust\n  "summe_eigenkapital": number | null, // Summe Eigenkapital\n  "sonderposten_ruecklageanteil": number | null, // Sonderposten mit Rücklageanteil\n  "rueckstellungen_pensionen": number | null, // Rückstellungen für Pensionen und ähnliche Verpflichtungen\n  "steuerrueckstellungen": number | null, // Steuerrückstellungen\n  "rueckstellungen_latente_steuern": number | null, // Rückstellungen für latente Steuern\n  "sonstige_rueckstellungen": number | null, // Sonstige Rückstellungen\n  "summe_rueckstellungen": number | null, // Summe Rückstellungen\n  "anleihen": number | null, // Anleihen\n  "verbindlichkeiten_kreditinstitute": number | null, // Verbindlichkeiten gegenüber Kreditinstituten\n  "erhaltene_anzahlungen": number | null, // Erhaltene Anzahlungen auf Bestellungen\n  "verbindlichkeiten_ll": number | null, // Verbindlichkeiten aus Lieferungen und Leistungen\n  "verbindlichkeiten_wechsel": number | null, // Verbindlichkeiten aus Wechseln\n  "verbindlichkeiten_verbundene_unternehmen": number | null, // Verbindlichkeiten gegenüber verbundenen Unternehmen\n  "verbindlichkeiten_beteiligungsunternehmen": number | null, // Verbindlichkeiten gegenüber Unternehmen mit Beteiligungsverhältnis\n  "sonstige_verbindlichkeiten": number | null, // Sonstige Verbindlichkeiten\n  "verbindlichkeiten_steuern": number | null, // davon: Verbindlichkeiten aus Steuern\n  "verbindlichkeiten_soziale_sicherheit": number | null, // davon: Verbindlichkeiten im Rahmen der sozialen Sicherheit\n  "summe_verbindlichkeiten": number | null, // Summe Verbindlichkeiten\n  "rap_passiva": number | null, // Passive Rechnungsabgrenzungsposten\n  "summe_passiva": number | null, // Summe Passiva\n}`;
      const raw = await extractFromInput<Record<string, unknown>>(schema, {
        dataUri: uri,
        userText: aiText.trim() || undefined,
        photoContext,
        intent: DIALOG_INTENT,
      });
      setFields(prev => {
        const merged = { ...prev } as Record<string, unknown>;
        function matchName(name: string, candidates: string[]): boolean {
          const n = name.toLowerCase().trim();
          return candidates.some(c => c.toLowerCase().includes(n) || n.includes(c.toLowerCase()));
        }
        const applookupKeys = new Set<string>(["unternehmen"]);
        for (const [k, v] of Object.entries(raw)) {
          if (applookupKeys.has(k)) continue;
          if (v != null) merged[k] = v;
        }
        const unternehmenName = raw['unternehmen'] as string | null;
        if (unternehmenName) {
          const unternehmenMatch = unternehmensstammdatenList.find(r => matchName(unternehmenName!, [String(r.fields.unternehmensname ?? '')]));
          if (unternehmenMatch) merged['unternehmen'] = createRecordUrl(APP_IDS.UNTERNEHMENSSTAMMDATEN, unternehmenMatch.record_id);
        }
        return merged as Partial<PassivaErfassung['fields']>;
      });
      setAiText('');
      setScanSuccess(true);
      setTimeout(() => setScanSuccess(false), 3000);
    } catch (err) {
      console.error('Scan fehlgeschlagen:', err);
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setScanning(false);
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) handleAiExtract(f);
    e.target.value = '';
  }

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type.startsWith('image/') || file.type === 'application/pdf')) {
      handleAiExtract(file);
    }
  }, []);

  const DIALOG_INTENT = defaultValues ? 'Passiva-Erfassung bearbeiten' : 'Passiva-Erfassung hinzufügen';

  const fieldBlocks: Record<string, React.ReactNode> = {
    'unternehmen': (
      <div key="unternehmen" className="space-y-1.5">
        <Label htmlFor="unternehmen">Unternehmen</Label>
        <Combobox
          id="unternehmen"
          placeholder="Welches Unternehmen?"
          items={unternehmensstammdatenListAll.map(r => ({
            id: r.record_id,
            label: String(r.fields.unternehmensname ?? r.record_id),
          }))}
          value={extractRecordId(fields.unternehmen)}
          onChange={id => setFields(f => ({ ...f, unternehmen: id ? createRecordUrl(APP_IDS.UNTERNEHMENSSTAMMDATEN, id) : undefined }))}
          searchPlaceholder="Suchen…"
          emptyText="Kein Treffer"
          onCreateNew={(q) => openCreateUnternehmensstammdaten("unternehmen", q)}
          createLabel="Neu in Unternehmensstammdaten"
        />
      </div>
    ),
    'gezeichnetes_kapital': (
      <div key="gezeichnetes_kapital" className="space-y-1.5">
        <Label htmlFor="gezeichnetes_kapital">Gezeichnetes Kapital</Label>
        <Input
          id="gezeichnetes_kapital"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'gezeichnetes_kapital')}
          placeholder="z. B. 100000"
          value={fields.gezeichnetes_kapital !== undefined ? fields.gezeichnetes_kapital : (computedValues['gezeichnetes_kapital'] ?? '')}
          onChange={e => setFields(f => ({ ...f, gezeichnetes_kapital: clampNumberValue(formEnhancements, 'gezeichnetes_kapital', e.target.value) }))}
        />
      </div>
    ),
    'kapitalruecklage': (
      <div key="kapitalruecklage" className="space-y-1.5">
        <Label htmlFor="kapitalruecklage">Kapitalrücklage</Label>
        <Input
          id="kapitalruecklage"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'kapitalruecklage')}
          placeholder="z. B. 50000"
          value={fields.kapitalruecklage !== undefined ? fields.kapitalruecklage : (computedValues['kapitalruecklage'] ?? '')}
          onChange={e => setFields(f => ({ ...f, kapitalruecklage: clampNumberValue(formEnhancements, 'kapitalruecklage', e.target.value) }))}
        />
      </div>
    ),
    'gesetzliche_ruecklage': (
      <div key="gesetzliche_ruecklage" className="space-y-1.5">
        <Label htmlFor="gesetzliche_ruecklage">Gewinnrücklagen – Gesetzliche Rücklage</Label>
        <Input
          id="gesetzliche_ruecklage"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'gesetzliche_ruecklage')}
          placeholder="z. B. 30000"
          value={fields.gesetzliche_ruecklage !== undefined ? fields.gesetzliche_ruecklage : (computedValues['gesetzliche_ruecklage'] ?? '')}
          onChange={e => setFields(f => ({ ...f, gesetzliche_ruecklage: clampNumberValue(formEnhancements, 'gesetzliche_ruecklage', e.target.value) }))}
        />
      </div>
    ),
    'ruecklage_eigene_anteile': (
      <div key="ruecklage_eigene_anteile" className="space-y-1.5">
        <Label htmlFor="ruecklage_eigene_anteile">Gewinnrücklagen – Rücklage für eigene Anteile</Label>
        <Input
          id="ruecklage_eigene_anteile"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'ruecklage_eigene_anteile')}
          placeholder="z. B. 10000"
          value={fields.ruecklage_eigene_anteile !== undefined ? fields.ruecklage_eigene_anteile : (computedValues['ruecklage_eigene_anteile'] ?? '')}
          onChange={e => setFields(f => ({ ...f, ruecklage_eigene_anteile: clampNumberValue(formEnhancements, 'ruecklage_eigene_anteile', e.target.value) }))}
        />
      </div>
    ),
    'satzungsmaessige_ruecklagen': (
      <div key="satzungsmaessige_ruecklagen" className="space-y-1.5">
        <Label htmlFor="satzungsmaessige_ruecklagen">Gewinnrücklagen – Satzungsmäßige Rücklagen</Label>
        <Input
          id="satzungsmaessige_ruecklagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'satzungsmaessige_ruecklagen')}
          placeholder="z. B. 20000"
          value={fields.satzungsmaessige_ruecklagen !== undefined ? fields.satzungsmaessige_ruecklagen : (computedValues['satzungsmaessige_ruecklagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, satzungsmaessige_ruecklagen: clampNumberValue(formEnhancements, 'satzungsmaessige_ruecklagen', e.target.value) }))}
        />
      </div>
    ),
    'andere_gewinnruecklagen': (
      <div key="andere_gewinnruecklagen" className="space-y-1.5">
        <Label htmlFor="andere_gewinnruecklagen">Gewinnrücklagen – Andere Gewinnrücklagen</Label>
        <Input
          id="andere_gewinnruecklagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'andere_gewinnruecklagen')}
          placeholder="z. B. 15000"
          value={fields.andere_gewinnruecklagen !== undefined ? fields.andere_gewinnruecklagen : (computedValues['andere_gewinnruecklagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, andere_gewinnruecklagen: clampNumberValue(formEnhancements, 'andere_gewinnruecklagen', e.target.value) }))}
        />
      </div>
    ),
    'summe_gewinnruecklagen': (
      <div key="summe_gewinnruecklagen" className="space-y-1.5">
        <Label htmlFor="summe_gewinnruecklagen">Summe Gewinnrücklagen</Label>
        <Input
          id="summe_gewinnruecklagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_gewinnruecklagen')}
          placeholder="Auto-Summe"
          value={fields.summe_gewinnruecklagen !== undefined ? fields.summe_gewinnruecklagen : (computedValues['summe_gewinnruecklagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_gewinnruecklagen: clampNumberValue(formEnhancements, 'summe_gewinnruecklagen', e.target.value) }))}
        />
      </div>
    ),
    'ausgleichsposten_waehrung': (
      <div key="ausgleichsposten_waehrung" className="space-y-1.5">
        <Label htmlFor="ausgleichsposten_waehrung">Ausgleichsposten für Währungsumrechnungen</Label>
        <Input
          id="ausgleichsposten_waehrung"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'ausgleichsposten_waehrung')}
          placeholder="z. B. 5000"
          value={fields.ausgleichsposten_waehrung !== undefined ? fields.ausgleichsposten_waehrung : (computedValues['ausgleichsposten_waehrung'] ?? '')}
          onChange={e => setFields(f => ({ ...f, ausgleichsposten_waehrung: clampNumberValue(formEnhancements, 'ausgleichsposten_waehrung', e.target.value) }))}
        />
      </div>
    ),
    'anteile_anderer_gesellschafter': (
      <div key="anteile_anderer_gesellschafter" className="space-y-1.5">
        <Label htmlFor="anteile_anderer_gesellschafter">Anteile anderer Gesellschafter</Label>
        <Input
          id="anteile_anderer_gesellschafter"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'anteile_anderer_gesellschafter')}
          placeholder="z. B. 0"
          value={fields.anteile_anderer_gesellschafter !== undefined ? fields.anteile_anderer_gesellschafter : (computedValues['anteile_anderer_gesellschafter'] ?? '')}
          onChange={e => setFields(f => ({ ...f, anteile_anderer_gesellschafter: clampNumberValue(formEnhancements, 'anteile_anderer_gesellschafter', e.target.value) }))}
        />
      </div>
    ),
    'bilanzgewinn_verlust': (
      <div key="bilanzgewinn_verlust" className="space-y-1.5">
        <Label htmlFor="bilanzgewinn_verlust">Bilanzgewinn / -verlust</Label>
        <Input
          id="bilanzgewinn_verlust"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'bilanzgewinn_verlust')}
          placeholder="z. B. 25000"
          value={fields.bilanzgewinn_verlust !== undefined ? fields.bilanzgewinn_verlust : (computedValues['bilanzgewinn_verlust'] ?? '')}
          onChange={e => setFields(f => ({ ...f, bilanzgewinn_verlust: clampNumberValue(formEnhancements, 'bilanzgewinn_verlust', e.target.value) }))}
        />
      </div>
    ),
    'summe_eigenkapital': (
      <div key="summe_eigenkapital" className="space-y-1.5">
        <Label htmlFor="summe_eigenkapital">Summe Eigenkapital</Label>
        <Input
          id="summe_eigenkapital"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_eigenkapital')}
          placeholder="Auto-Summe"
          value={fields.summe_eigenkapital !== undefined ? fields.summe_eigenkapital : (computedValues['summe_eigenkapital'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_eigenkapital: clampNumberValue(formEnhancements, 'summe_eigenkapital', e.target.value) }))}
        />
      </div>
    ),
    'sonderposten_ruecklageanteil': (
      <div key="sonderposten_ruecklageanteil" className="space-y-1.5">
        <Label htmlFor="sonderposten_ruecklageanteil">Sonderposten mit Rücklageanteil</Label>
        <Input
          id="sonderposten_ruecklageanteil"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'sonderposten_ruecklageanteil')}
          placeholder="z. B. 10000"
          value={fields.sonderposten_ruecklageanteil !== undefined ? fields.sonderposten_ruecklageanteil : (computedValues['sonderposten_ruecklageanteil'] ?? '')}
          onChange={e => setFields(f => ({ ...f, sonderposten_ruecklageanteil: clampNumberValue(formEnhancements, 'sonderposten_ruecklageanteil', e.target.value) }))}
        />
      </div>
    ),
    'rueckstellungen_pensionen': (
      <div key="rueckstellungen_pensionen" className="space-y-1.5">
        <Label htmlFor="rueckstellungen_pensionen">Rückstellungen für Pensionen und ähnliche Verpflichtungen</Label>
        <Input
          id="rueckstellungen_pensionen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'rueckstellungen_pensionen')}
          placeholder="z. B. 80000"
          value={fields.rueckstellungen_pensionen !== undefined ? fields.rueckstellungen_pensionen : (computedValues['rueckstellungen_pensionen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, rueckstellungen_pensionen: clampNumberValue(formEnhancements, 'rueckstellungen_pensionen', e.target.value) }))}
        />
      </div>
    ),
    'steuerrueckstellungen': (
      <div key="steuerrueckstellungen" className="space-y-1.5">
        <Label htmlFor="steuerrueckstellungen">Steuerrückstellungen</Label>
        <Input
          id="steuerrueckstellungen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'steuerrueckstellungen')}
          placeholder="z. B. 40000"
          value={fields.steuerrueckstellungen !== undefined ? fields.steuerrueckstellungen : (computedValues['steuerrueckstellungen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, steuerrueckstellungen: clampNumberValue(formEnhancements, 'steuerrueckstellungen', e.target.value) }))}
        />
      </div>
    ),
    'rueckstellungen_latente_steuern': (
      <div key="rueckstellungen_latente_steuern" className="space-y-1.5">
        <Label htmlFor="rueckstellungen_latente_steuern">Rückstellungen für latente Steuern</Label>
        <Input
          id="rueckstellungen_latente_steuern"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'rueckstellungen_latente_steuern')}
          placeholder="z. B. 30000"
          value={fields.rueckstellungen_latente_steuern !== undefined ? fields.rueckstellungen_latente_steuern : (computedValues['rueckstellungen_latente_steuern'] ?? '')}
          onChange={e => setFields(f => ({ ...f, rueckstellungen_latente_steuern: clampNumberValue(formEnhancements, 'rueckstellungen_latente_steuern', e.target.value) }))}
        />
      </div>
    ),
    'sonstige_rueckstellungen': (
      <div key="sonstige_rueckstellungen" className="space-y-1.5">
        <Label htmlFor="sonstige_rueckstellungen">Sonstige Rückstellungen</Label>
        <Input
          id="sonstige_rueckstellungen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'sonstige_rueckstellungen')}
          placeholder="z. B. 25000"
          value={fields.sonstige_rueckstellungen !== undefined ? fields.sonstige_rueckstellungen : (computedValues['sonstige_rueckstellungen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, sonstige_rueckstellungen: clampNumberValue(formEnhancements, 'sonstige_rueckstellungen', e.target.value) }))}
        />
      </div>
    ),
    'summe_rueckstellungen': (
      <div key="summe_rueckstellungen" className="space-y-1.5">
        <Label htmlFor="summe_rueckstellungen">Summe Rückstellungen</Label>
        <Input
          id="summe_rueckstellungen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_rueckstellungen')}
          placeholder="Auto-Summe"
          value={fields.summe_rueckstellungen !== undefined ? fields.summe_rueckstellungen : (computedValues['summe_rueckstellungen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_rueckstellungen: clampNumberValue(formEnhancements, 'summe_rueckstellungen', e.target.value) }))}
        />
      </div>
    ),
    'anleihen': (
      <div key="anleihen" className="space-y-1.5">
        <Label htmlFor="anleihen">Anleihen</Label>
        <Input
          id="anleihen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'anleihen')}
          placeholder="z. B. 150000"
          value={fields.anleihen !== undefined ? fields.anleihen : (computedValues['anleihen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, anleihen: clampNumberValue(formEnhancements, 'anleihen', e.target.value) }))}
        />
      </div>
    ),
    'verbindlichkeiten_kreditinstitute': (
      <div key="verbindlichkeiten_kreditinstitute" className="space-y-1.5">
        <Label htmlFor="verbindlichkeiten_kreditinstitute">Verbindlichkeiten gegenüber Kreditinstituten</Label>
        <Input
          id="verbindlichkeiten_kreditinstitute"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'verbindlichkeiten_kreditinstitute')}
          placeholder="z. B. 500000"
          value={fields.verbindlichkeiten_kreditinstitute !== undefined ? fields.verbindlichkeiten_kreditinstitute : (computedValues['verbindlichkeiten_kreditinstitute'] ?? '')}
          onChange={e => setFields(f => ({ ...f, verbindlichkeiten_kreditinstitute: clampNumberValue(formEnhancements, 'verbindlichkeiten_kreditinstitute', e.target.value) }))}
        />
      </div>
    ),
    'erhaltene_anzahlungen': (
      <div key="erhaltene_anzahlungen" className="space-y-1.5">
        <Label htmlFor="erhaltene_anzahlungen">Erhaltene Anzahlungen auf Bestellungen</Label>
        <Input
          id="erhaltene_anzahlungen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'erhaltene_anzahlungen')}
          placeholder="z. B. 75000"
          value={fields.erhaltene_anzahlungen !== undefined ? fields.erhaltene_anzahlungen : (computedValues['erhaltene_anzahlungen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, erhaltene_anzahlungen: clampNumberValue(formEnhancements, 'erhaltene_anzahlungen', e.target.value) }))}
        />
      </div>
    ),
    'verbindlichkeiten_ll': (
      <div key="verbindlichkeiten_ll" className="space-y-1.5">
        <Label htmlFor="verbindlichkeiten_ll">Verbindlichkeiten aus Lieferungen und Leistungen</Label>
        <Input
          id="verbindlichkeiten_ll"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'verbindlichkeiten_ll')}
          placeholder="z. B. 200000"
          value={fields.verbindlichkeiten_ll !== undefined ? fields.verbindlichkeiten_ll : (computedValues['verbindlichkeiten_ll'] ?? '')}
          onChange={e => setFields(f => ({ ...f, verbindlichkeiten_ll: clampNumberValue(formEnhancements, 'verbindlichkeiten_ll', e.target.value) }))}
        />
      </div>
    ),
    'verbindlichkeiten_wechsel': (
      <div key="verbindlichkeiten_wechsel" className="space-y-1.5">
        <Label htmlFor="verbindlichkeiten_wechsel">Verbindlichkeiten aus Wechseln</Label>
        <Input
          id="verbindlichkeiten_wechsel"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'verbindlichkeiten_wechsel')}
          placeholder="z. B. 50000"
          value={fields.verbindlichkeiten_wechsel !== undefined ? fields.verbindlichkeiten_wechsel : (computedValues['verbindlichkeiten_wechsel'] ?? '')}
          onChange={e => setFields(f => ({ ...f, verbindlichkeiten_wechsel: clampNumberValue(formEnhancements, 'verbindlichkeiten_wechsel', e.target.value) }))}
        />
      </div>
    ),
    'verbindlichkeiten_verbundene_unternehmen': (
      <div key="verbindlichkeiten_verbundene_unternehmen" className="space-y-1.5">
        <Label htmlFor="verbindlichkeiten_verbundene_unternehmen">Verbindlichkeiten gegenüber verbundenen Unternehmen</Label>
        <Input
          id="verbindlichkeiten_verbundene_unternehmen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'verbindlichkeiten_verbundene_unternehmen')}
          placeholder="z. B. 100000"
          value={fields.verbindlichkeiten_verbundene_unternehmen !== undefined ? fields.verbindlichkeiten_verbundene_unternehmen : (computedValues['verbindlichkeiten_verbundene_unternehmen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, verbindlichkeiten_verbundene_unternehmen: clampNumberValue(formEnhancements, 'verbindlichkeiten_verbundene_unternehmen', e.target.value) }))}
        />
      </div>
    ),
    'verbindlichkeiten_beteiligungsunternehmen': (
      <div key="verbindlichkeiten_beteiligungsunternehmen" className="space-y-1.5">
        <Label htmlFor="verbindlichkeiten_beteiligungsunternehmen">Verbindlichkeiten gegenüber Unternehmen mit Beteiligungsverhältnis</Label>
        <Input
          id="verbindlichkeiten_beteiligungsunternehmen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'verbindlichkeiten_beteiligungsunternehmen')}
          placeholder="z. B. 75000"
          value={fields.verbindlichkeiten_beteiligungsunternehmen !== undefined ? fields.verbindlichkeiten_beteiligungsunternehmen : (computedValues['verbindlichkeiten_beteiligungsunternehmen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, verbindlichkeiten_beteiligungsunternehmen: clampNumberValue(formEnhancements, 'verbindlichkeiten_beteiligungsunternehmen', e.target.value) }))}
        />
      </div>
    ),
    'sonstige_verbindlichkeiten': (
      <div key="sonstige_verbindlichkeiten" className="space-y-1.5">
        <Label htmlFor="sonstige_verbindlichkeiten">Sonstige Verbindlichkeiten</Label>
        <Input
          id="sonstige_verbindlichkeiten"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'sonstige_verbindlichkeiten')}
          placeholder="z. B. 60000"
          value={fields.sonstige_verbindlichkeiten !== undefined ? fields.sonstige_verbindlichkeiten : (computedValues['sonstige_verbindlichkeiten'] ?? '')}
          onChange={e => setFields(f => ({ ...f, sonstige_verbindlichkeiten: clampNumberValue(formEnhancements, 'sonstige_verbindlichkeiten', e.target.value) }))}
        />
      </div>
    ),
    'verbindlichkeiten_steuern': (
      <div key="verbindlichkeiten_steuern" className="space-y-1.5">
        <Label htmlFor="verbindlichkeiten_steuern">davon: Verbindlichkeiten aus Steuern</Label>
        <Input
          id="verbindlichkeiten_steuern"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'verbindlichkeiten_steuern')}
          placeholder="z. B. 40000"
          value={fields.verbindlichkeiten_steuern !== undefined ? fields.verbindlichkeiten_steuern : (computedValues['verbindlichkeiten_steuern'] ?? '')}
          onChange={e => setFields(f => ({ ...f, verbindlichkeiten_steuern: clampNumberValue(formEnhancements, 'verbindlichkeiten_steuern', e.target.value) }))}
        />
      </div>
    ),
    'verbindlichkeiten_soziale_sicherheit': (
      <div key="verbindlichkeiten_soziale_sicherheit" className="space-y-1.5">
        <Label htmlFor="verbindlichkeiten_soziale_sicherheit">davon: Verbindlichkeiten im Rahmen der sozialen Sicherheit</Label>
        <Input
          id="verbindlichkeiten_soziale_sicherheit"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'verbindlichkeiten_soziale_sicherheit')}
          placeholder="z. B. 35000"
          value={fields.verbindlichkeiten_soziale_sicherheit !== undefined ? fields.verbindlichkeiten_soziale_sicherheit : (computedValues['verbindlichkeiten_soziale_sicherheit'] ?? '')}
          onChange={e => setFields(f => ({ ...f, verbindlichkeiten_soziale_sicherheit: clampNumberValue(formEnhancements, 'verbindlichkeiten_soziale_sicherheit', e.target.value) }))}
        />
      </div>
    ),
    'summe_verbindlichkeiten': (
      <div key="summe_verbindlichkeiten" className="space-y-1.5">
        <Label htmlFor="summe_verbindlichkeiten">Summe Verbindlichkeiten</Label>
        <Input
          id="summe_verbindlichkeiten"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_verbindlichkeiten')}
          placeholder="Auto-Summe"
          value={fields.summe_verbindlichkeiten !== undefined ? fields.summe_verbindlichkeiten : (computedValues['summe_verbindlichkeiten'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_verbindlichkeiten: clampNumberValue(formEnhancements, 'summe_verbindlichkeiten', e.target.value) }))}
        />
      </div>
    ),
    'rap_passiva': (
      <div key="rap_passiva" className="space-y-1.5">
        <Label htmlFor="rap_passiva">Passive Rechnungsabgrenzungsposten</Label>
        <Input
          id="rap_passiva"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'rap_passiva')}
          placeholder="z. B. 12000"
          value={fields.rap_passiva !== undefined ? fields.rap_passiva : (computedValues['rap_passiva'] ?? '')}
          onChange={e => setFields(f => ({ ...f, rap_passiva: clampNumberValue(formEnhancements, 'rap_passiva', e.target.value) }))}
        />
      </div>
    ),
    'summe_passiva': (
      <div key="summe_passiva" className="space-y-1.5">
        <Label htmlFor="summe_passiva">Summe Passiva</Label>
        <Input
          id="summe_passiva"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_passiva')}
          placeholder="Auto-Summe"
          value={fields.summe_passiva !== undefined ? fields.summe_passiva : (computedValues['summe_passiva'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_passiva: clampNumberValue(formEnhancements, 'summe_passiva', e.target.value) }))}
        />
      </div>
    ),
  };
  const orderedFields = applyFieldOrder(Object.keys(fieldBlocks), formEnhancements.fieldOrder);
  const orderedFieldsKey = orderedFields.map((it) => typeof it === 'string' ? it : it.row.join('+')).join(',');

  // Render-Modell für Computed-Felder:
  //
  //   • BACKEND-FELDER mit computed-Eintrag (z.B. gesamtpreis bei einer
  //     Katzenpension) bleiben als normales Eingabe-Feld stehen. Der Number-
  //     Input nutzt den computed-Wert als Vorschlag, der User kann jederzeit
  //     überschreiben (clearing → restore computed).
  //   • VIRTUELLE computed-Keys (Eintrag in formEnhancements.computed, ABER
  //     kein passendes Backend-Feld in orderedFields) erscheinen NICHT als
  //     Input, sondern unten als kompakte 'Berechnungen'-Übersicht oder als
  //     Inline-Hint unter dem letzten beitragenden Input.
  const FIELD_LABELS: Record<string, string> = {"unternehmen": "Unternehmen", "gezeichnetes_kapital": "Gezeichnetes Kapital", "kapitalruecklage": "Kapitalrücklage", "gesetzliche_ruecklage": "Gewinnrücklagen – Gesetzliche Rücklage", "ruecklage_eigene_anteile": "Gewinnrücklagen – Rücklage für eigene Anteile", "satzungsmaessige_ruecklagen": "Gewinnrücklagen – Satzungsmäßige Rücklagen", "andere_gewinnruecklagen": "Gewinnrücklagen – Andere Gewinnrücklagen", "summe_gewinnruecklagen": "Summe Gewinnrücklagen", "ausgleichsposten_waehrung": "Ausgleichsposten für Währungsumrechnungen", "anteile_anderer_gesellschafter": "Anteile anderer Gesellschafter", "bilanzgewinn_verlust": "Bilanzgewinn / -verlust", "summe_eigenkapital": "Summe Eigenkapital", "sonderposten_ruecklageanteil": "Sonderposten mit Rücklageanteil", "rueckstellungen_pensionen": "Rückstellungen für Pensionen und ähnliche Verpflichtungen", "steuerrueckstellungen": "Steuerrückstellungen", "rueckstellungen_latente_steuern": "Rückstellungen für latente Steuern", "sonstige_rueckstellungen": "Sonstige Rückstellungen", "summe_rueckstellungen": "Summe Rückstellungen", "anleihen": "Anleihen", "verbindlichkeiten_kreditinstitute": "Verbindlichkeiten gegenüber Kreditinstituten", "erhaltene_anzahlungen": "Erhaltene Anzahlungen auf Bestellungen", "verbindlichkeiten_ll": "Verbindlichkeiten aus Lieferungen und Leistungen", "verbindlichkeiten_wechsel": "Verbindlichkeiten aus Wechseln", "verbindlichkeiten_verbundene_unternehmen": "Verbindlichkeiten gegenüber verbundenen Unternehmen", "verbindlichkeiten_beteiligungsunternehmen": "Verbindlichkeiten gegenüber Unternehmen mit Beteiligungsverhältnis", "sonstige_verbindlichkeiten": "Sonstige Verbindlichkeiten", "verbindlichkeiten_steuern": "davon: Verbindlichkeiten aus Steuern", "verbindlichkeiten_soziale_sicherheit": "davon: Verbindlichkeiten im Rahmen der sozialen Sicherheit", "summe_verbindlichkeiten": "Summe Verbindlichkeiten", "rap_passiva": "Passive Rechnungsabgrenzungsposten", "summe_passiva": "Summe Passiva"};
  const CURRENCY_KEYS = new Set<string>(["summe_gewinnruecklagen", "summe_eigenkapital", "summe_rueckstellungen", "erhaltene_anzahlungen", "summe_verbindlichkeiten", "summe_passiva"]);
  // Applookup-Referenz-Labels: pro applookup-Feld in dieser Form (ownKey)
  // eine Map { lookupKey: label } für ALLE Felder des Target-Schemas. Wird
  // beim Render-Walk gefiltert auf die in der computed-Formel tatsächlich
  // referenzierten lookupKeys (siehe applookupRefs unten).
  const APPLOOKUP_LABELS: Record<string, Record<string, string>> = {"unternehmen": {"unternehmensname": "Unternehmensname", "geschaeftsjahr": "Geschäftsjahr", "waehrung": "Währung", "branche": "Branche", "rechtsform": "Rechtsform", "analysedatum": "Analysedatum", "analyst": "Erstellt von", "anmerkungen": "Anmerkungen"}};
  const inputFields = useMemo(() => flattenFieldOrder(orderedFields), [orderedFieldsKey]);
  const backendFieldSet = useMemo(() => new Set(inputFields), [inputFields.join(',')]);
  const virtualComputed = useMemo(
    () => Object.fromEntries(
      Object.entries(formEnhancements.computed).filter(([k]) => !backendFieldSet.has(k)),
    ),
    [backendFieldSet],
  );
  const virtualFormEnhancements = useMemo(
    () => ({ ...formEnhancements, computed: virtualComputed }),
    [virtualComputed],
  );
  const computedLayout = useMemo(
    () => classifyComputed(virtualFormEnhancements, inputFields, computedDeps),
    [virtualFormEnhancements, inputFields.join(',')],
  );
  // Applookup-Referenzen: pro ownKey (Lookup-Feld im Form) die Liste der
  // lookupKeys, die in irgendeiner computed-Formel referenziert werden.
  // MODUS-1: aus dem Spec-Tree extrahiert. MODUS-2: aus dem Build-Time-
  // Export computedApplookupRefs (parse-formulas hat Regex-Pairs gesammelt).
  // Pro (ownKey, lookupKey)-Paar nur einmal; pro ownKey können aber mehrere
  // lookupKeys gleichzeitig auftauchen (z.B. einzelpreis UND karten10_preis
  // beim Yoga-Kurs), und alle werden separat als Inline-Hint gerendert.
  const applookupRefs = useMemo(
    () => mergeApplookupRefs(
      extractApplookupRefs(formEnhancements.computed),
      computedApplookupRefs,
    ),
    [],
  );
  function summaryLabel(k: string): string {
    if (FIELD_LABELS[k]) return FIELD_LABELS[k];
    // Leading underscore(s) als Virtual-Marker abstreifen; Unterstriche zu
    // Leerzeichen, jedes Wort kapitalisieren. Umlaute kommen vom Sub-Agent
    // direkt im Key (z. B. `_buchung_dauer_nächte`) — JS/TS/Vite unterstützen
    // Unicode-Identifier nativ, daher keine ASCII-Transliteration nötig.
    return k.replace(/^_+/, '')
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  function formatSummaryValue(k: string, v: unknown): string {
    if (v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) return '—';
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) return String(v);
    // Backend-Feld mit €-Label ODER virtueller Computed-Key, dessen Name nach Geld aussieht.
    const looksLikeCurrency = CURRENCY_KEYS.has(k) || /(?:kosten|preis|betrag|gesamt|netto|brutto|summe|mwst|rabatt|anzahlung|umsatz|saldo)/i.test(k);
    if (looksLikeCurrency) {
      return n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  }

  return (
    <>
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] flex flex-col overflow-hidden p-0 gap-0">
        <DialogHeader className="px-6 pt-5 pb-3 border-b flex flex-row items-center gap-3 space-y-0">
          <DialogTitle className="flex-1 truncate text-left">{DIALOG_INTENT}</DialogTitle>
          {enablePhotoScan && (
            <button
              type="button"
              onClick={() => setAiOpen(o => !o)}
              aria-expanded={aiOpen}
              aria-controls="ai-fill-panel"
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all mr-7 shadow-sm ${
                aiOpen
                  ? 'bg-primary text-primary-foreground ring-2 ring-primary/30'
                  : 'bg-primary/10 text-primary border border-primary/30 hover:bg-primary/15 hover:border-primary/50'
              }`}
            >
              <IconSparkles className={`h-3.5 w-3.5 ${aiOpen ? '' : 'text-primary'}`} />
              <span className="hidden sm:inline">KI-Ausfüllen</span>
              <IconChevronDown className={`h-3 w-3 transition-transform ${aiOpen ? 'rotate-180' : ''}`} />
            </button>
          )}
        </DialogHeader>
        {enablePhotoScan && aiOpen && (
          <div id="ai-fill-panel" className="border-b bg-muted/20 px-6 py-4 space-y-3">
            <p className="text-xs text-muted-foreground">Versteht Fotos, Dokumente und Text und füllt alles für dich aus</p>
            <div className="flex items-start gap-2 pl-0.5">
              <Checkbox
                id="ai-use-personal-info"
                checked={usePersonalInfo}
                onCheckedChange={(v) => setUsePersonalInfo(!!v)}
                className="mt-0.5"
              />
              <span className="text-xs text-muted-foreground leading-snug">
                <Label htmlFor="ai-use-personal-info" className="text-xs font-normal text-muted-foreground cursor-pointer inline">
                  KI-Assistent darf zusätzlich Informationen zu meiner Person verwenden
                </Label>
                {' '}
                <button type="button" onClick={handleShowProfileInfo} className="text-xs text-primary hover:underline whitespace-nowrap">
                  {profileLoading ? 'Lade...' : '(mehr Infos)'}
                </button>
              </span>
            </div>
            {showProfileInfo && (
              <div className="rounded-md border bg-muted/50 p-2 text-xs max-h-40 overflow-y-auto">
                <p className="font-medium mb-1">Folgende Infos über dich können von der KI genutzt werden:</p>
                {profileData ? Object.values(profileData).map((v, i) => (
                  <span key={i}>{i > 0 && ", "}{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                )) : (
                  <span className="text-muted-foreground">Profil konnte nicht geladen werden</span>
                )}
              </div>
            )}

            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileSelect} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !scanning && fileInputRef.current?.click()}
              className={`
                relative rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer
                ${scanning
                  ? 'border-primary/40 bg-primary/5'
                  : scanSuccess
                    ? 'border-green-500/40 bg-green-50/50 dark:bg-green-950/20'
                    : dragOver
                      ? 'border-primary bg-primary/10 scale-[1.01]'
                      : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50'
                }
              `}
            >
              {scanning ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <IconLoader2 className="h-7 w-7 text-primary animate-spin" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">KI analysiert...</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Felder werden automatisch ausgefüllt</p>
                  </div>
                </div>
              ) : scanSuccess ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <IconCircleCheck className="h-7 w-7 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-green-700 dark:text-green-400">Felder ausgefüllt!</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Prüfe die Werte und passe sie ggf. an</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/8 flex items-center justify-center">
                    <IconPhotoPlus className="h-7 w-7 text-primary/70" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">Foto oder Dokument hierher ziehen oder auswählen</p>
                  </div>
                </div>
              )}

              {preview && !scanning && (
                <div className="absolute top-2 right-2">
                  <div className="relative group">
                    <img src={preview} alt="" className="h-10 w-10 rounded-md object-cover border shadow-sm" />
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); setPreview(null); }}
                      className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-muted-foreground/80 text-white flex items-center justify-center"
                    >
                      <IconX className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); cameraInputRef.current?.click(); }}>
                <IconCamera className="h-3.5 w-3.5 mr-1" />Kamera
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                <IconUpload className="h-3.5 w-3.5 mr-1" />Foto wählen
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-10 text-xs" disabled={scanning}
                onClick={e => {
                  e.stopPropagation();
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = 'application/pdf,.pdf';
                    fileInputRef.current.click();
                    setTimeout(() => { if (fileInputRef.current) fileInputRef.current.accept = 'image/*,application/pdf'; }, 100);
                  }
                }}>
                <IconFileText className="h-3.5 w-3.5 mr-1" />Dokument
              </Button>
            </div>

            <div className="relative">
              <Textarea
                placeholder="Text eingeben oder einfügen, z.B. Notizen, E-Mails, Beschreibungen..."
                value={aiText}
                onChange={e => {
                  setAiText(e.target.value);
                  const el = e.target;
                  el.style.height = 'auto';
                  el.style.height = Math.min(Math.max(el.scrollHeight, 56), 96) + 'px';
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && aiText.trim() && !scanning) {
                    e.preventDefault();
                    handleAiExtract();
                  }
                }}
                disabled={scanning}
                rows={2}
                className="pr-12 resize-none text-sm overflow-y-auto"
              />
              <button
                type="button"
                className="absolute right-2 top-2 h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                disabled={scanning}
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) setAiText(prev => prev ? prev + '\n' + text : text);
                  } catch {}
                }}
                title="Paste"
              >
                <IconClipboard className="h-4 w-4" />
              </button>
            </div>
            {aiText.trim() && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full h-9 text-xs"
                disabled={scanning}
                onClick={() => handleAiExtract()}
              >
                <IconSparkles className="h-3.5 w-3.5 mr-1.5" />Analysieren
              </Button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0 min-w-0">
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 space-y-4 min-w-0">
            {(() => {
              const renderField = (k: string) => {
                const inlineHints = computedLayout.anchors[k] ?? [];
                const refs = applookupRefs[k] ?? [];
                return (
                  <div key={k} className="space-y-1.5 min-w-0">
                    {fieldBlocks[k]}
                    {refs.map(({ lookupKey }) => {
                      // Show the live numeric value the formula will pull from
                      // the selected lookup target (e.g. "Monatspreis: 34,90 €"
                      // under the Tarif combobox). Hidden while no lookup is
                      // selected or the target field is non-numeric.
                      const v = resolveApplookupRef(k, lookupKey, fields as Record<string, unknown>, computedContext);
                      if (v === null) return null;
                      const lbl = APPLOOKUP_LABELS[k]?.[lookupKey] ?? lookupKey;
                      const text = formatSummaryValue(lookupKey, v);
                      return (
                        <div key={`alh-${k}-${lookupKey}`} className="flex items-center gap-1.5 pl-3 text-xs text-muted-foreground">
                          <span className="text-primary/70">→</span>
                          <span>{lbl}</span>
                          <span className="ml-auto font-medium tabular-nums text-foreground">{text}</span>
                        </div>
                      );
                    })}
                    {inlineHints.map((cKey) => {
                      const v = computedValues[cKey];
                      const text = formatSummaryValue(cKey, v);
                      if (text === '—') return null;
                      return (
                        <div key={cKey} className="flex items-center gap-1.5 pl-3 text-xs text-muted-foreground">
                          <span className="text-primary/70">→</span>
                          <span>{summaryLabel(cKey)}</span>
                          <span className="ml-auto font-medium tabular-nums text-foreground">{text}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              };
              return orderedFields.map((item, idx) => {
                if (typeof item === 'string') return renderField(item);
                const cols = item.cols ?? `repeat(${item.row.length}, minmax(0, 1fr))`;
                return (
                  <div key={`row-${idx}`} className="grid gap-3" style={{ gridTemplateColumns: cols }}>
                    {item.row.map(renderField)}
                  </div>
                );
              });
            })()}
            {(computedLayout.aggregates.length > 0 || computedLayout.finalTotal) && (
              <div className="mt-6 pt-4 border-t border-border space-y-1.5">
                {computedLayout.aggregates.length > 0 && (
                  <dl className="space-y-1.5 pb-2">
                    {computedLayout.aggregates.map((k) => {
                      const userVal = (fields as Record<string, unknown>)[k];
                      const computed = computedValues[k];
                      const v = userVal !== undefined && userVal !== null && userVal !== '' ? userVal : computed;
                      return (
                        <div key={k} className="flex justify-between items-baseline gap-3">
                          <dt className="text-sm text-muted-foreground truncate">{summaryLabel(k)}</dt>
                          <dd className="text-sm font-medium tabular-nums whitespace-nowrap">{formatSummaryValue(k, v)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
                {computedLayout.finalTotal && (() => {
                  const k = computedLayout.finalTotal;
                  const userVal = (fields as Record<string, unknown>)[k];
                  const computed = computedValues[k];
                  const v = userVal !== undefined && userVal !== null && userVal !== '' ? userVal : computed;
                  // Innere Border nur wenn aggregates existieren — sonst hätten wir
                  // zwei direkt aufeinanderfolgende Striche (Outer + Inner) mit nur
                  // einer Aggregat-Zeile dazwischen → zu viel visuelles Rauschen.
                  const sep = computedLayout.aggregates.length > 0 ? 'pt-3 border-t border-border' : 'pt-1';
                  return (
                    <div className={`flex justify-between items-baseline gap-3 ${sep}`}>
                      <span className="text-base font-semibold text-foreground">{summaryLabel(k)}</span>
                      <span className="text-lg font-bold tabular-nums whitespace-nowrap text-foreground">{formatSummaryValue(k, v)}</span>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
          <DialogFooter className="sticky bottom-0 border-t bg-background/95 backdrop-blur px-6 py-3 gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Abbrechen</Button>
            <Button
              type="submit"
              disabled={saving}
            >
              {saving ? 'Speichern...' : defaultValues ? 'Speichern' : 'Erstellen'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {createUnternehmensstammdatenOpen && (
      <UnternehmensstammdatenDialog
        open={createUnternehmensstammdatenOpen}
        onClose={() => setCreateUnternehmensstammdatenOpen(false)}
        onSubmit={async (newFields) => {
          const result = await LivingAppsService.createUnternehmensstammdatenEntry(newFields as any) as { id?: string };
          if (result?.id) {
            const newRec = { record_id: result.id, fields: newFields } as unknown as Unternehmensstammdaten;
            setExtraUnternehmensstammdaten(prev => [...prev, newRec]);
            const url = createRecordUrl(APP_IDS.UNTERNEHMENSSTAMMDATEN, result.id);
            setFields(prev => ({ ...prev, [createUnternehmensstammdatenField]: url } as any));
          }
          setCreateUnternehmensstammdatenOpen(false);
        }}
        defaultValues={createUnternehmensstammdatenInitial
          ? ({ unternehmensname: createUnternehmensstammdatenInitial } as any)
          : undefined}
      />
    )}
    </>
  );
}