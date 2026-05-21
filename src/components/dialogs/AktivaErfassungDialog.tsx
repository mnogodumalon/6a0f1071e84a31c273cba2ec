import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { AktivaErfassung, Unternehmensstammdaten } from '@/types/app';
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
import { formEnhancements, computedDeps, computedApplookupRefs } from '@/config/form-enhancements/AktivaErfassung';
import { Textarea } from '@/components/ui/textarea';
import { Combobox } from '@/components/Combobox';
import { UnternehmensstammdatenDialog } from '@/components/dialogs/UnternehmensstammdatenDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { IconCamera, IconChevronDown, IconCircleCheck, IconClipboard, IconFileText, IconLoader2, IconPhotoPlus, IconSparkles, IconUpload, IconX } from '@tabler/icons-react';
import { fileToDataUri, extractFromInput, extractPhotoMeta, reverseGeocode } from '@/lib/ai';

interface AktivaErfassungDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (fields: AktivaErfassung['fields']) => Promise<void>;
  defaultValues?: AktivaErfassung['fields'];
  unternehmensstammdatenList: Unternehmensstammdaten[];
  enablePhotoScan?: boolean;
  enablePhotoLocation?: boolean;
}

export function AktivaErfassungDialog({ open, onClose, onSubmit, defaultValues, unternehmensstammdatenList, enablePhotoScan = true, enablePhotoLocation = true }: AktivaErfassungDialogProps) {
  const [fields, setFields] = useState<Partial<AktivaErfassung['fields']>>({});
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
      setFields(applyDefaults((defaultValues ?? {}) as Record<string, unknown>, formEnhancements.defaults) as Partial<AktivaErfassung['fields']>);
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
      const clean = cleanFieldsForApi(merged, 'aktiva_erfassung');
      await onSubmit(clean as AktivaErfassung['fields']);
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
      const schema = `{\n  "unternehmen": string | null, // Display name from Unternehmensstammdaten (see <available-records>)\n  "ausstehende_einlagen": number | null, // Ausstehende Einlagen auf das gezeichnete Kapital\n  "ingangsetzungsaufwand": number | null, // Aufwendungen für die Ingangsetzung und Erweiterung des Geschäftsbetriebs\n  "konzessionen_schutzrechte": number | null, // Konzessionen, gewerbliche Schutzrechte und ähnliche Rechte sowie Lizenzen\n  "geschaefts_firmenwert": number | null, // Geschäfts- oder Firmenwert\n  "aktivierte_entwicklungskosten": number | null, // Aktivierte Entwicklungskosten\n  "summe_immat_av": number | null, // Summe Immaterielle Vermögensgegenstände\n  "grundstuecke_bauten": number | null, // Grundstücke, grundstücksgleiche Rechte und Bauten\n  "summe_finanzanlagen": number | null, // Summe Finanzanlagen\n  "summe_anlagevermoegen": number | null, // Summe Anlagevermögen\n  "roh_hilfs_betriebsstoffe": number | null, // Roh-, Hilfs- und Betriebsstoffe\n  "unfertige_erzeugnisse": number | null, // Unfertige Erzeugnisse und unfertige Leistungen\n  "fertige_erzeugnisse_waren": number | null, // Fertige Erzeugnisse und Waren\n  "geleistete_anzahlungen_vorraete": number | null, // Geleistete Anzahlungen (Vorräte)\n  "summe_vorraete": number | null, // Summe Vorräte\n  "forderungen_ll": number | null, // Forderungen aus Lieferungen und Leistungen\n  "forderungen_verbundene_unternehmen": number | null, // Forderungen gegen verbundene Unternehmen\n  "forderungen_beteiligungsunternehmen": number | null, // Forderungen gegen Unternehmen mit Beteiligungsverhältnis\n  "eingeforderte_einlagen": number | null, // Eingeforderte Einlagen auf das gezeichnete Kapital\n  "sonstige_vermoegensgegenstaende": number | null, // Sonstige Vermögensgegenstände\n  "summe_forderungen": number | null, // Summe Forderungen und sonstige Vermögensgegenstände\n  "anteile_verbundene_unternehmen_uv": number | null, // Anteile an verbundenen Unternehmen (Umlaufvermögen)\n  "eigene_anteile": number | null, // Eigene Anteile\n  "sonstige_wertpapiere": number | null, // Sonstige Wertpapiere\n  "summe_wertpapiere_uv": number | null, // Summe Wertpapiere (Umlaufvermögen)\n  "kassenbestand": number | null, // Kassenbestand\n  "bundesbankguthaben": number | null, // Bundesbankguthaben\n  "guthaben_kreditinstitute": number | null, // Guthaben bei Kreditinstituten\n  "schecks": number | null, // Schecks\n  "summe_liquide_mittel": number | null, // Summe Liquide Mittel\n  "aktive_latente_steuern": number | null, // Aktive latente Steuern\n  "summe_umlaufvermoegen": number | null, // Summe Umlaufvermögen\n  "disagio": number | null, // Disagio\n  "andere_rap_aktiva": number | null, // Andere Rechnungsabgrenzungsposten (Aktiva)\n  "nicht_gedeckter_fehlbetrag": number | null, // Nicht durch Eigenkapital gedeckter Fehlbetrag\n  "summe_aktiva": number | null, // Summe Aktiva\n  "technische_anlagen_maschinen": number | null, // Technische Anlagen und Maschinen\n  "betriebs_geschaeftsausstattung": number | null, // Andere Anlagen, Betriebs- und Geschäftsausstattung\n  "geleistete_anzahlungen_anlagen": number | null, // Geleistete Anzahlungen und Anlagen im Bau\n  "summe_sachanlagen": number | null, // Summe Sachanlagen\n  "anteile_verbundene_unternehmen_av": number | null, // Anteile an verbundenen Unternehmen\n  "ausleihungen_verbundene_unternehmen": number | null, // Ausleihungen an verbundene Unternehmen\n  "beteiligungen": number | null, // Beteiligungen\n  "ausleihungen_beteiligungsunternehmen": number | null, // Ausleihungen an Unternehmen mit Beteiligungsverhältnis\n  "wertpapiere_av": number | null, // Wertpapiere des Anlagevermögens\n  "sonstige_ausleihungen": number | null, // Sonstige Ausleihungen\n}`;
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
        return merged as Partial<AktivaErfassung['fields']>;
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

  const DIALOG_INTENT = defaultValues ? 'Aktiva-Erfassung bearbeiten' : 'Aktiva-Erfassung hinzufügen';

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
    'ausstehende_einlagen': (
      <div key="ausstehende_einlagen" className="space-y-1.5">
        <Label htmlFor="ausstehende_einlagen">Ausstehende Einlagen auf das gezeichnete Kapital</Label>
        <Input
          id="ausstehende_einlagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'ausstehende_einlagen')}
          placeholder="z. B. 50000"
          value={fields.ausstehende_einlagen !== undefined ? fields.ausstehende_einlagen : (computedValues['ausstehende_einlagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, ausstehende_einlagen: clampNumberValue(formEnhancements, 'ausstehende_einlagen', e.target.value) }))}
        />
      </div>
    ),
    'ingangsetzungsaufwand': (
      <div key="ingangsetzungsaufwand" className="space-y-1.5">
        <Label htmlFor="ingangsetzungsaufwand">Aufwendungen für die Ingangsetzung und Erweiterung des Geschäftsbetriebs</Label>
        <Input
          id="ingangsetzungsaufwand"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'ingangsetzungsaufwand')}
          placeholder="z. B. 25000"
          value={fields.ingangsetzungsaufwand !== undefined ? fields.ingangsetzungsaufwand : (computedValues['ingangsetzungsaufwand'] ?? '')}
          onChange={e => setFields(f => ({ ...f, ingangsetzungsaufwand: clampNumberValue(formEnhancements, 'ingangsetzungsaufwand', e.target.value) }))}
        />
      </div>
    ),
    'konzessionen_schutzrechte': (
      <div key="konzessionen_schutzrechte" className="space-y-1.5">
        <Label htmlFor="konzessionen_schutzrechte">Konzessionen, gewerbliche Schutzrechte und ähnliche Rechte sowie Lizenzen</Label>
        <Input
          id="konzessionen_schutzrechte"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'konzessionen_schutzrechte')}
          placeholder="z. B. 15000"
          value={fields.konzessionen_schutzrechte !== undefined ? fields.konzessionen_schutzrechte : (computedValues['konzessionen_schutzrechte'] ?? '')}
          onChange={e => setFields(f => ({ ...f, konzessionen_schutzrechte: clampNumberValue(formEnhancements, 'konzessionen_schutzrechte', e.target.value) }))}
        />
      </div>
    ),
    'geschaefts_firmenwert': (
      <div key="geschaefts_firmenwert" className="space-y-1.5">
        <Label htmlFor="geschaefts_firmenwert">Geschäfts- oder Firmenwert</Label>
        <Input
          id="geschaefts_firmenwert"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'geschaefts_firmenwert')}
          placeholder="z. B. 100000"
          value={fields.geschaefts_firmenwert !== undefined ? fields.geschaefts_firmenwert : (computedValues['geschaefts_firmenwert'] ?? '')}
          onChange={e => setFields(f => ({ ...f, geschaefts_firmenwert: clampNumberValue(formEnhancements, 'geschaefts_firmenwert', e.target.value) }))}
        />
      </div>
    ),
    'aktivierte_entwicklungskosten': (
      <div key="aktivierte_entwicklungskosten" className="space-y-1.5">
        <Label htmlFor="aktivierte_entwicklungskosten">Aktivierte Entwicklungskosten</Label>
        <Input
          id="aktivierte_entwicklungskosten"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'aktivierte_entwicklungskosten')}
          placeholder="z. B. 35000"
          value={fields.aktivierte_entwicklungskosten !== undefined ? fields.aktivierte_entwicklungskosten : (computedValues['aktivierte_entwicklungskosten'] ?? '')}
          onChange={e => setFields(f => ({ ...f, aktivierte_entwicklungskosten: clampNumberValue(formEnhancements, 'aktivierte_entwicklungskosten', e.target.value) }))}
        />
      </div>
    ),
    'summe_immat_av': (
      <div key="summe_immat_av" className="space-y-1.5">
        <Label htmlFor="summe_immat_av">Summe Immaterielle Vermögensgegenstände</Label>
        <Input
          id="summe_immat_av"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_immat_av')}
          placeholder="Auto-Summe"
          value={fields.summe_immat_av !== undefined ? fields.summe_immat_av : (computedValues['summe_immat_av'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_immat_av: clampNumberValue(formEnhancements, 'summe_immat_av', e.target.value) }))}
        />
      </div>
    ),
    'grundstuecke_bauten': (
      <div key="grundstuecke_bauten" className="space-y-1.5">
        <Label htmlFor="grundstuecke_bauten">Grundstücke, grundstücksgleiche Rechte und Bauten</Label>
        <Input
          id="grundstuecke_bauten"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'grundstuecke_bauten')}
          placeholder="z. B. 500000"
          value={fields.grundstuecke_bauten !== undefined ? fields.grundstuecke_bauten : (computedValues['grundstuecke_bauten'] ?? '')}
          onChange={e => setFields(f => ({ ...f, grundstuecke_bauten: clampNumberValue(formEnhancements, 'grundstuecke_bauten', e.target.value) }))}
        />
      </div>
    ),
    'summe_finanzanlagen': (
      <div key="summe_finanzanlagen" className="space-y-1.5">
        <Label htmlFor="summe_finanzanlagen">Summe Finanzanlagen</Label>
        <Input
          id="summe_finanzanlagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_finanzanlagen')}
          placeholder="Auto-Summe"
          value={fields.summe_finanzanlagen !== undefined ? fields.summe_finanzanlagen : (computedValues['summe_finanzanlagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_finanzanlagen: clampNumberValue(formEnhancements, 'summe_finanzanlagen', e.target.value) }))}
        />
      </div>
    ),
    'summe_anlagevermoegen': (
      <div key="summe_anlagevermoegen" className="space-y-1.5">
        <Label htmlFor="summe_anlagevermoegen">Summe Anlagevermögen</Label>
        <Input
          id="summe_anlagevermoegen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_anlagevermoegen')}
          placeholder="Auto-Summe"
          value={fields.summe_anlagevermoegen !== undefined ? fields.summe_anlagevermoegen : (computedValues['summe_anlagevermoegen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_anlagevermoegen: clampNumberValue(formEnhancements, 'summe_anlagevermoegen', e.target.value) }))}
        />
      </div>
    ),
    'roh_hilfs_betriebsstoffe': (
      <div key="roh_hilfs_betriebsstoffe" className="space-y-1.5">
        <Label htmlFor="roh_hilfs_betriebsstoffe">Roh-, Hilfs- und Betriebsstoffe</Label>
        <Input
          id="roh_hilfs_betriebsstoffe"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'roh_hilfs_betriebsstoffe')}
          placeholder="z. B. 80000"
          value={fields.roh_hilfs_betriebsstoffe !== undefined ? fields.roh_hilfs_betriebsstoffe : (computedValues['roh_hilfs_betriebsstoffe'] ?? '')}
          onChange={e => setFields(f => ({ ...f, roh_hilfs_betriebsstoffe: clampNumberValue(formEnhancements, 'roh_hilfs_betriebsstoffe', e.target.value) }))}
        />
      </div>
    ),
    'unfertige_erzeugnisse': (
      <div key="unfertige_erzeugnisse" className="space-y-1.5">
        <Label htmlFor="unfertige_erzeugnisse">Unfertige Erzeugnisse und unfertige Leistungen</Label>
        <Input
          id="unfertige_erzeugnisse"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'unfertige_erzeugnisse')}
          placeholder="z. B. 45000"
          value={fields.unfertige_erzeugnisse !== undefined ? fields.unfertige_erzeugnisse : (computedValues['unfertige_erzeugnisse'] ?? '')}
          onChange={e => setFields(f => ({ ...f, unfertige_erzeugnisse: clampNumberValue(formEnhancements, 'unfertige_erzeugnisse', e.target.value) }))}
        />
      </div>
    ),
    'fertige_erzeugnisse_waren': (
      <div key="fertige_erzeugnisse_waren" className="space-y-1.5">
        <Label htmlFor="fertige_erzeugnisse_waren">Fertige Erzeugnisse und Waren</Label>
        <Input
          id="fertige_erzeugnisse_waren"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'fertige_erzeugnisse_waren')}
          placeholder="z. B. 120000"
          value={fields.fertige_erzeugnisse_waren !== undefined ? fields.fertige_erzeugnisse_waren : (computedValues['fertige_erzeugnisse_waren'] ?? '')}
          onChange={e => setFields(f => ({ ...f, fertige_erzeugnisse_waren: clampNumberValue(formEnhancements, 'fertige_erzeugnisse_waren', e.target.value) }))}
        />
      </div>
    ),
    'geleistete_anzahlungen_vorraete': (
      <div key="geleistete_anzahlungen_vorraete" className="space-y-1.5">
        <Label htmlFor="geleistete_anzahlungen_vorraete">Geleistete Anzahlungen (Vorräte)</Label>
        <Input
          id="geleistete_anzahlungen_vorraete"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'geleistete_anzahlungen_vorraete')}
          placeholder="z. B. 10000"
          value={fields.geleistete_anzahlungen_vorraete !== undefined ? fields.geleistete_anzahlungen_vorraete : (computedValues['geleistete_anzahlungen_vorraete'] ?? '')}
          onChange={e => setFields(f => ({ ...f, geleistete_anzahlungen_vorraete: clampNumberValue(formEnhancements, 'geleistete_anzahlungen_vorraete', e.target.value) }))}
        />
      </div>
    ),
    'summe_vorraete': (
      <div key="summe_vorraete" className="space-y-1.5">
        <Label htmlFor="summe_vorraete">Summe Vorräte</Label>
        <Input
          id="summe_vorraete"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_vorraete')}
          placeholder="Auto-Summe"
          value={fields.summe_vorraete !== undefined ? fields.summe_vorraete : (computedValues['summe_vorraete'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_vorraete: clampNumberValue(formEnhancements, 'summe_vorraete', e.target.value) }))}
        />
      </div>
    ),
    'forderungen_ll': (
      <div key="forderungen_ll" className="space-y-1.5">
        <Label htmlFor="forderungen_ll">Forderungen aus Lieferungen und Leistungen</Label>
        <Input
          id="forderungen_ll"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'forderungen_ll')}
          placeholder="z. B. 250000"
          value={fields.forderungen_ll !== undefined ? fields.forderungen_ll : (computedValues['forderungen_ll'] ?? '')}
          onChange={e => setFields(f => ({ ...f, forderungen_ll: clampNumberValue(formEnhancements, 'forderungen_ll', e.target.value) }))}
        />
      </div>
    ),
    'forderungen_verbundene_unternehmen': (
      <div key="forderungen_verbundene_unternehmen" className="space-y-1.5">
        <Label htmlFor="forderungen_verbundene_unternehmen">Forderungen gegen verbundene Unternehmen</Label>
        <Input
          id="forderungen_verbundene_unternehmen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'forderungen_verbundene_unternehmen')}
          placeholder="z. B. 75000"
          value={fields.forderungen_verbundene_unternehmen !== undefined ? fields.forderungen_verbundene_unternehmen : (computedValues['forderungen_verbundene_unternehmen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, forderungen_verbundene_unternehmen: clampNumberValue(formEnhancements, 'forderungen_verbundene_unternehmen', e.target.value) }))}
        />
      </div>
    ),
    'forderungen_beteiligungsunternehmen': (
      <div key="forderungen_beteiligungsunternehmen" className="space-y-1.5">
        <Label htmlFor="forderungen_beteiligungsunternehmen">Forderungen gegen Unternehmen mit Beteiligungsverhältnis</Label>
        <Input
          id="forderungen_beteiligungsunternehmen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'forderungen_beteiligungsunternehmen')}
          placeholder="z. B. 50000"
          value={fields.forderungen_beteiligungsunternehmen !== undefined ? fields.forderungen_beteiligungsunternehmen : (computedValues['forderungen_beteiligungsunternehmen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, forderungen_beteiligungsunternehmen: clampNumberValue(formEnhancements, 'forderungen_beteiligungsunternehmen', e.target.value) }))}
        />
      </div>
    ),
    'eingeforderte_einlagen': (
      <div key="eingeforderte_einlagen" className="space-y-1.5">
        <Label htmlFor="eingeforderte_einlagen">Eingeforderte Einlagen auf das gezeichnete Kapital</Label>
        <Input
          id="eingeforderte_einlagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'eingeforderte_einlagen')}
          placeholder="z. B. 30000"
          value={fields.eingeforderte_einlagen !== undefined ? fields.eingeforderte_einlagen : (computedValues['eingeforderte_einlagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, eingeforderte_einlagen: clampNumberValue(formEnhancements, 'eingeforderte_einlagen', e.target.value) }))}
        />
      </div>
    ),
    'sonstige_vermoegensgegenstaende': (
      <div key="sonstige_vermoegensgegenstaende" className="space-y-1.5">
        <Label htmlFor="sonstige_vermoegensgegenstaende">Sonstige Vermögensgegenstände</Label>
        <Input
          id="sonstige_vermoegensgegenstaende"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'sonstige_vermoegensgegenstaende')}
          placeholder="z. B. 20000"
          value={fields.sonstige_vermoegensgegenstaende !== undefined ? fields.sonstige_vermoegensgegenstaende : (computedValues['sonstige_vermoegensgegenstaende'] ?? '')}
          onChange={e => setFields(f => ({ ...f, sonstige_vermoegensgegenstaende: clampNumberValue(formEnhancements, 'sonstige_vermoegensgegenstaende', e.target.value) }))}
        />
      </div>
    ),
    'summe_forderungen': (
      <div key="summe_forderungen" className="space-y-1.5">
        <Label htmlFor="summe_forderungen">Summe Forderungen und sonstige Vermögensgegenstände</Label>
        <Input
          id="summe_forderungen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_forderungen')}
          placeholder="Auto-Summe"
          value={fields.summe_forderungen !== undefined ? fields.summe_forderungen : (computedValues['summe_forderungen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_forderungen: clampNumberValue(formEnhancements, 'summe_forderungen', e.target.value) }))}
        />
      </div>
    ),
    'anteile_verbundene_unternehmen_uv': (
      <div key="anteile_verbundene_unternehmen_uv" className="space-y-1.5">
        <Label htmlFor="anteile_verbundene_unternehmen_uv">Anteile an verbundenen Unternehmen (Umlaufvermögen)</Label>
        <Input
          id="anteile_verbundene_unternehmen_uv"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'anteile_verbundene_unternehmen_uv')}
          placeholder="z. B. 100000"
          value={fields.anteile_verbundene_unternehmen_uv !== undefined ? fields.anteile_verbundene_unternehmen_uv : (computedValues['anteile_verbundene_unternehmen_uv'] ?? '')}
          onChange={e => setFields(f => ({ ...f, anteile_verbundene_unternehmen_uv: clampNumberValue(formEnhancements, 'anteile_verbundene_unternehmen_uv', e.target.value) }))}
        />
      </div>
    ),
    'eigene_anteile': (
      <div key="eigene_anteile" className="space-y-1.5">
        <Label htmlFor="eigene_anteile">Eigene Anteile</Label>
        <Input
          id="eigene_anteile"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'eigene_anteile')}
          placeholder="z. B. 50000"
          value={fields.eigene_anteile !== undefined ? fields.eigene_anteile : (computedValues['eigene_anteile'] ?? '')}
          onChange={e => setFields(f => ({ ...f, eigene_anteile: clampNumberValue(formEnhancements, 'eigene_anteile', e.target.value) }))}
        />
      </div>
    ),
    'sonstige_wertpapiere': (
      <div key="sonstige_wertpapiere" className="space-y-1.5">
        <Label htmlFor="sonstige_wertpapiere">Sonstige Wertpapiere</Label>
        <Input
          id="sonstige_wertpapiere"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'sonstige_wertpapiere')}
          placeholder="z. B. 75000"
          value={fields.sonstige_wertpapiere !== undefined ? fields.sonstige_wertpapiere : (computedValues['sonstige_wertpapiere'] ?? '')}
          onChange={e => setFields(f => ({ ...f, sonstige_wertpapiere: clampNumberValue(formEnhancements, 'sonstige_wertpapiere', e.target.value) }))}
        />
      </div>
    ),
    'summe_wertpapiere_uv': (
      <div key="summe_wertpapiere_uv" className="space-y-1.5">
        <Label htmlFor="summe_wertpapiere_uv">Summe Wertpapiere (Umlaufvermögen)</Label>
        <Input
          id="summe_wertpapiere_uv"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_wertpapiere_uv')}
          placeholder="Auto-Summe"
          value={fields.summe_wertpapiere_uv !== undefined ? fields.summe_wertpapiere_uv : (computedValues['summe_wertpapiere_uv'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_wertpapiere_uv: clampNumberValue(formEnhancements, 'summe_wertpapiere_uv', e.target.value) }))}
        />
      </div>
    ),
    'kassenbestand': (
      <div key="kassenbestand" className="space-y-1.5">
        <Label htmlFor="kassenbestand">Kassenbestand</Label>
        <Input
          id="kassenbestand"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'kassenbestand')}
          placeholder="z. B. 15000"
          value={fields.kassenbestand !== undefined ? fields.kassenbestand : (computedValues['kassenbestand'] ?? '')}
          onChange={e => setFields(f => ({ ...f, kassenbestand: clampNumberValue(formEnhancements, 'kassenbestand', e.target.value) }))}
        />
      </div>
    ),
    'bundesbankguthaben': (
      <div key="bundesbankguthaben" className="space-y-1.5">
        <Label htmlFor="bundesbankguthaben">Bundesbankguthaben</Label>
        <Input
          id="bundesbankguthaben"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'bundesbankguthaben')}
          placeholder="z. B. 5000"
          value={fields.bundesbankguthaben !== undefined ? fields.bundesbankguthaben : (computedValues['bundesbankguthaben'] ?? '')}
          onChange={e => setFields(f => ({ ...f, bundesbankguthaben: clampNumberValue(formEnhancements, 'bundesbankguthaben', e.target.value) }))}
        />
      </div>
    ),
    'guthaben_kreditinstitute': (
      <div key="guthaben_kreditinstitute" className="space-y-1.5">
        <Label htmlFor="guthaben_kreditinstitute">Guthaben bei Kreditinstituten</Label>
        <Input
          id="guthaben_kreditinstitute"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'guthaben_kreditinstitute')}
          placeholder="z. B. 450000"
          value={fields.guthaben_kreditinstitute !== undefined ? fields.guthaben_kreditinstitute : (computedValues['guthaben_kreditinstitute'] ?? '')}
          onChange={e => setFields(f => ({ ...f, guthaben_kreditinstitute: clampNumberValue(formEnhancements, 'guthaben_kreditinstitute', e.target.value) }))}
        />
      </div>
    ),
    'schecks': (
      <div key="schecks" className="space-y-1.5">
        <Label htmlFor="schecks">Schecks</Label>
        <Input
          id="schecks"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'schecks')}
          placeholder="z. B. 10000"
          value={fields.schecks !== undefined ? fields.schecks : (computedValues['schecks'] ?? '')}
          onChange={e => setFields(f => ({ ...f, schecks: clampNumberValue(formEnhancements, 'schecks', e.target.value) }))}
        />
      </div>
    ),
    'summe_liquide_mittel': (
      <div key="summe_liquide_mittel" className="space-y-1.5">
        <Label htmlFor="summe_liquide_mittel">Summe Liquide Mittel</Label>
        <Input
          id="summe_liquide_mittel"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_liquide_mittel')}
          placeholder="Auto-Summe"
          value={fields.summe_liquide_mittel !== undefined ? fields.summe_liquide_mittel : (computedValues['summe_liquide_mittel'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_liquide_mittel: clampNumberValue(formEnhancements, 'summe_liquide_mittel', e.target.value) }))}
        />
      </div>
    ),
    'aktive_latente_steuern': (
      <div key="aktive_latente_steuern" className="space-y-1.5">
        <Label htmlFor="aktive_latente_steuern">Aktive latente Steuern</Label>
        <Input
          id="aktive_latente_steuern"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'aktive_latente_steuern')}
          placeholder="z. B. 35000"
          value={fields.aktive_latente_steuern !== undefined ? fields.aktive_latente_steuern : (computedValues['aktive_latente_steuern'] ?? '')}
          onChange={e => setFields(f => ({ ...f, aktive_latente_steuern: clampNumberValue(formEnhancements, 'aktive_latente_steuern', e.target.value) }))}
        />
      </div>
    ),
    'summe_umlaufvermoegen': (
      <div key="summe_umlaufvermoegen" className="space-y-1.5">
        <Label htmlFor="summe_umlaufvermoegen">Summe Umlaufvermögen</Label>
        <Input
          id="summe_umlaufvermoegen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_umlaufvermoegen')}
          placeholder="Auto-Summe"
          value={fields.summe_umlaufvermoegen !== undefined ? fields.summe_umlaufvermoegen : (computedValues['summe_umlaufvermoegen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_umlaufvermoegen: clampNumberValue(formEnhancements, 'summe_umlaufvermoegen', e.target.value) }))}
        />
      </div>
    ),
    'disagio': (
      <div key="disagio" className="space-y-1.5">
        <Label htmlFor="disagio">Disagio</Label>
        <Input
          id="disagio"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'disagio')}
          placeholder="z. B. 5000"
          value={fields.disagio !== undefined ? fields.disagio : (computedValues['disagio'] ?? '')}
          onChange={e => setFields(f => ({ ...f, disagio: clampNumberValue(formEnhancements, 'disagio', e.target.value) }))}
        />
      </div>
    ),
    'andere_rap_aktiva': (
      <div key="andere_rap_aktiva" className="space-y-1.5">
        <Label htmlFor="andere_rap_aktiva">Andere Rechnungsabgrenzungsposten (Aktiva)</Label>
        <Input
          id="andere_rap_aktiva"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'andere_rap_aktiva')}
          placeholder="z. B. 8000"
          value={fields.andere_rap_aktiva !== undefined ? fields.andere_rap_aktiva : (computedValues['andere_rap_aktiva'] ?? '')}
          onChange={e => setFields(f => ({ ...f, andere_rap_aktiva: clampNumberValue(formEnhancements, 'andere_rap_aktiva', e.target.value) }))}
        />
      </div>
    ),
    'nicht_gedeckter_fehlbetrag': (
      <div key="nicht_gedeckter_fehlbetrag" className="space-y-1.5">
        <Label htmlFor="nicht_gedeckter_fehlbetrag">Nicht durch Eigenkapital gedeckter Fehlbetrag</Label>
        <Input
          id="nicht_gedeckter_fehlbetrag"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'nicht_gedeckter_fehlbetrag')}
          placeholder="z. B. 0"
          value={fields.nicht_gedeckter_fehlbetrag !== undefined ? fields.nicht_gedeckter_fehlbetrag : (computedValues['nicht_gedeckter_fehlbetrag'] ?? '')}
          onChange={e => setFields(f => ({ ...f, nicht_gedeckter_fehlbetrag: clampNumberValue(formEnhancements, 'nicht_gedeckter_fehlbetrag', e.target.value) }))}
        />
      </div>
    ),
    'summe_aktiva': (
      <div key="summe_aktiva" className="space-y-1.5">
        <Label htmlFor="summe_aktiva">Summe Aktiva</Label>
        <Input
          id="summe_aktiva"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_aktiva')}
          placeholder="Auto-Summe"
          value={fields.summe_aktiva !== undefined ? fields.summe_aktiva : (computedValues['summe_aktiva'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_aktiva: clampNumberValue(formEnhancements, 'summe_aktiva', e.target.value) }))}
        />
      </div>
    ),
    'technische_anlagen_maschinen': (
      <div key="technische_anlagen_maschinen" className="space-y-1.5">
        <Label htmlFor="technische_anlagen_maschinen">Technische Anlagen und Maschinen</Label>
        <Input
          id="technische_anlagen_maschinen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'technische_anlagen_maschinen')}
          placeholder="z. B. 300000"
          value={fields.technische_anlagen_maschinen !== undefined ? fields.technische_anlagen_maschinen : (computedValues['technische_anlagen_maschinen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, technische_anlagen_maschinen: clampNumberValue(formEnhancements, 'technische_anlagen_maschinen', e.target.value) }))}
        />
      </div>
    ),
    'betriebs_geschaeftsausstattung': (
      <div key="betriebs_geschaeftsausstattung" className="space-y-1.5">
        <Label htmlFor="betriebs_geschaeftsausstattung">Andere Anlagen, Betriebs- und Geschäftsausstattung</Label>
        <Input
          id="betriebs_geschaeftsausstattung"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'betriebs_geschaeftsausstattung')}
          placeholder="z. B. 150000"
          value={fields.betriebs_geschaeftsausstattung !== undefined ? fields.betriebs_geschaeftsausstattung : (computedValues['betriebs_geschaeftsausstattung'] ?? '')}
          onChange={e => setFields(f => ({ ...f, betriebs_geschaeftsausstattung: clampNumberValue(formEnhancements, 'betriebs_geschaeftsausstattung', e.target.value) }))}
        />
      </div>
    ),
    'geleistete_anzahlungen_anlagen': (
      <div key="geleistete_anzahlungen_anlagen" className="space-y-1.5">
        <Label htmlFor="geleistete_anzahlungen_anlagen">Geleistete Anzahlungen und Anlagen im Bau</Label>
        <Input
          id="geleistete_anzahlungen_anlagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'geleistete_anzahlungen_anlagen')}
          placeholder="z. B. 25000"
          value={fields.geleistete_anzahlungen_anlagen !== undefined ? fields.geleistete_anzahlungen_anlagen : (computedValues['geleistete_anzahlungen_anlagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, geleistete_anzahlungen_anlagen: clampNumberValue(formEnhancements, 'geleistete_anzahlungen_anlagen', e.target.value) }))}
        />
      </div>
    ),
    'summe_sachanlagen': (
      <div key="summe_sachanlagen" className="space-y-1.5">
        <Label htmlFor="summe_sachanlagen">Summe Sachanlagen</Label>
        <Input
          id="summe_sachanlagen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'summe_sachanlagen')}
          placeholder="Auto-Summe"
          value={fields.summe_sachanlagen !== undefined ? fields.summe_sachanlagen : (computedValues['summe_sachanlagen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, summe_sachanlagen: clampNumberValue(formEnhancements, 'summe_sachanlagen', e.target.value) }))}
        />
      </div>
    ),
    'anteile_verbundene_unternehmen_av': (
      <div key="anteile_verbundene_unternehmen_av" className="space-y-1.5">
        <Label htmlFor="anteile_verbundene_unternehmen_av">Anteile an verbundenen Unternehmen</Label>
        <Input
          id="anteile_verbundene_unternehmen_av"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'anteile_verbundene_unternehmen_av')}
          placeholder="z. B. 200000"
          value={fields.anteile_verbundene_unternehmen_av !== undefined ? fields.anteile_verbundene_unternehmen_av : (computedValues['anteile_verbundene_unternehmen_av'] ?? '')}
          onChange={e => setFields(f => ({ ...f, anteile_verbundene_unternehmen_av: clampNumberValue(formEnhancements, 'anteile_verbundene_unternehmen_av', e.target.value) }))}
        />
      </div>
    ),
    'ausleihungen_verbundene_unternehmen': (
      <div key="ausleihungen_verbundene_unternehmen" className="space-y-1.5">
        <Label htmlFor="ausleihungen_verbundene_unternehmen">Ausleihungen an verbundene Unternehmen</Label>
        <Input
          id="ausleihungen_verbundene_unternehmen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'ausleihungen_verbundene_unternehmen')}
          placeholder="z. B. 100000"
          value={fields.ausleihungen_verbundene_unternehmen !== undefined ? fields.ausleihungen_verbundene_unternehmen : (computedValues['ausleihungen_verbundene_unternehmen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, ausleihungen_verbundene_unternehmen: clampNumberValue(formEnhancements, 'ausleihungen_verbundene_unternehmen', e.target.value) }))}
        />
      </div>
    ),
    'beteiligungen': (
      <div key="beteiligungen" className="space-y-1.5">
        <Label htmlFor="beteiligungen">Beteiligungen</Label>
        <Input
          id="beteiligungen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'beteiligungen')}
          placeholder="z. B. 150000"
          value={fields.beteiligungen !== undefined ? fields.beteiligungen : (computedValues['beteiligungen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, beteiligungen: clampNumberValue(formEnhancements, 'beteiligungen', e.target.value) }))}
        />
      </div>
    ),
    'ausleihungen_beteiligungsunternehmen': (
      <div key="ausleihungen_beteiligungsunternehmen" className="space-y-1.5">
        <Label htmlFor="ausleihungen_beteiligungsunternehmen">Ausleihungen an Unternehmen mit Beteiligungsverhältnis</Label>
        <Input
          id="ausleihungen_beteiligungsunternehmen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'ausleihungen_beteiligungsunternehmen')}
          placeholder="z. B. 75000"
          value={fields.ausleihungen_beteiligungsunternehmen !== undefined ? fields.ausleihungen_beteiligungsunternehmen : (computedValues['ausleihungen_beteiligungsunternehmen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, ausleihungen_beteiligungsunternehmen: clampNumberValue(formEnhancements, 'ausleihungen_beteiligungsunternehmen', e.target.value) }))}
        />
      </div>
    ),
    'wertpapiere_av': (
      <div key="wertpapiere_av" className="space-y-1.5">
        <Label htmlFor="wertpapiere_av">Wertpapiere des Anlagevermögens</Label>
        <Input
          id="wertpapiere_av"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'wertpapiere_av')}
          placeholder="z. B. 80000"
          value={fields.wertpapiere_av !== undefined ? fields.wertpapiere_av : (computedValues['wertpapiere_av'] ?? '')}
          onChange={e => setFields(f => ({ ...f, wertpapiere_av: clampNumberValue(formEnhancements, 'wertpapiere_av', e.target.value) }))}
        />
      </div>
    ),
    'sonstige_ausleihungen': (
      <div key="sonstige_ausleihungen" className="space-y-1.5">
        <Label htmlFor="sonstige_ausleihungen">Sonstige Ausleihungen</Label>
        <Input
          id="sonstige_ausleihungen"
          type="number"
          step="any"
          {...numberInputProps(formEnhancements, 'sonstige_ausleihungen')}
          placeholder="z. B. 50000"
          value={fields.sonstige_ausleihungen !== undefined ? fields.sonstige_ausleihungen : (computedValues['sonstige_ausleihungen'] ?? '')}
          onChange={e => setFields(f => ({ ...f, sonstige_ausleihungen: clampNumberValue(formEnhancements, 'sonstige_ausleihungen', e.target.value) }))}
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
  const FIELD_LABELS: Record<string, string> = {"unternehmen": "Unternehmen", "ausstehende_einlagen": "Ausstehende Einlagen auf das gezeichnete Kapital", "ingangsetzungsaufwand": "Aufwendungen für die Ingangsetzung und Erweiterung des Geschäftsbetriebs", "konzessionen_schutzrechte": "Konzessionen, gewerbliche Schutzrechte und ähnliche Rechte sowie Lizenzen", "geschaefts_firmenwert": "Geschäfts- oder Firmenwert", "aktivierte_entwicklungskosten": "Aktivierte Entwicklungskosten", "summe_immat_av": "Summe Immaterielle Vermögensgegenstände", "grundstuecke_bauten": "Grundstücke, grundstücksgleiche Rechte und Bauten", "summe_finanzanlagen": "Summe Finanzanlagen", "summe_anlagevermoegen": "Summe Anlagevermögen", "roh_hilfs_betriebsstoffe": "Roh-, Hilfs- und Betriebsstoffe", "unfertige_erzeugnisse": "Unfertige Erzeugnisse und unfertige Leistungen", "fertige_erzeugnisse_waren": "Fertige Erzeugnisse und Waren", "geleistete_anzahlungen_vorraete": "Geleistete Anzahlungen (Vorräte)", "summe_vorraete": "Summe Vorräte", "forderungen_ll": "Forderungen aus Lieferungen und Leistungen", "forderungen_verbundene_unternehmen": "Forderungen gegen verbundene Unternehmen", "forderungen_beteiligungsunternehmen": "Forderungen gegen Unternehmen mit Beteiligungsverhältnis", "eingeforderte_einlagen": "Eingeforderte Einlagen auf das gezeichnete Kapital", "sonstige_vermoegensgegenstaende": "Sonstige Vermögensgegenstände", "summe_forderungen": "Summe Forderungen und sonstige Vermögensgegenstände", "anteile_verbundene_unternehmen_uv": "Anteile an verbundenen Unternehmen (Umlaufvermögen)", "eigene_anteile": "Eigene Anteile", "sonstige_wertpapiere": "Sonstige Wertpapiere", "summe_wertpapiere_uv": "Summe Wertpapiere (Umlaufvermögen)", "kassenbestand": "Kassenbestand", "bundesbankguthaben": "Bundesbankguthaben", "guthaben_kreditinstitute": "Guthaben bei Kreditinstituten", "schecks": "Schecks", "summe_liquide_mittel": "Summe Liquide Mittel", "aktive_latente_steuern": "Aktive latente Steuern", "summe_umlaufvermoegen": "Summe Umlaufvermögen", "disagio": "Disagio", "andere_rap_aktiva": "Andere Rechnungsabgrenzungsposten (Aktiva)", "nicht_gedeckter_fehlbetrag": "Nicht durch Eigenkapital gedeckter Fehlbetrag", "summe_aktiva": "Summe Aktiva", "technische_anlagen_maschinen": "Technische Anlagen und Maschinen", "betriebs_geschaeftsausstattung": "Andere Anlagen, Betriebs- und Geschäftsausstattung", "geleistete_anzahlungen_anlagen": "Geleistete Anzahlungen und Anlagen im Bau", "summe_sachanlagen": "Summe Sachanlagen", "anteile_verbundene_unternehmen_av": "Anteile an verbundenen Unternehmen", "ausleihungen_verbundene_unternehmen": "Ausleihungen an verbundene Unternehmen", "beteiligungen": "Beteiligungen", "ausleihungen_beteiligungsunternehmen": "Ausleihungen an Unternehmen mit Beteiligungsverhältnis", "wertpapiere_av": "Wertpapiere des Anlagevermögens", "sonstige_ausleihungen": "Sonstige Ausleihungen"};
  const CURRENCY_KEYS = new Set<string>(["aktivierte_entwicklungskosten", "summe_immat_av", "summe_finanzanlagen", "summe_anlagevermoegen", "geleistete_anzahlungen_vorraete", "summe_vorraete", "summe_forderungen", "summe_wertpapiere_uv", "summe_liquide_mittel", "summe_umlaufvermoegen", "nicht_gedeckter_fehlbetrag", "summe_aktiva", "geleistete_anzahlungen_anlagen", "summe_sachanlagen"]);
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