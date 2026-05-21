import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichAktivaErfassung, enrichPassivaErfassung } from '@/lib/enrich';
import type { Unternehmensstammdaten } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency, displayLookup } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck, IconPlus, IconPencil, IconTrash,
  IconBuilding, IconChartBar, IconScale, IconCoin, IconSearch, IconChevronDown,
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { UnternehmensstammdatenDialog } from '@/components/dialogs/UnternehmensstammdatenDialog';
import { AktivaErfassungDialog } from '@/components/dialogs/AktivaErfassungDialog';
import { PassivaErfassungDialog } from '@/components/dialogs/PassivaErfassungDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts';

const APPGROUP_ID = '6a0f1071e84a31c273cba2ec';
const REPAIR_ENDPOINT = '/claude/build/repair';

function fmt(v: number | undefined): string {
  if (v == null) return '—';
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)} Mio.`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)} T`;
  return String(v);
}

function fmtFull(v: number | undefined): string {
  if (v == null) return '—';
  return new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(v);
}

export default function DashboardOverview() {
  const {
    unternehmensstammdaten, aktivaErfassung, passivaErfassung,
    unternehmensstammdatenMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedAktiva = enrichAktivaErfassung(aktivaErfassung, { unternehmensstammdatenMap });
  const enrichedPassiva = enrichPassivaErfassung(passivaErfassung, { unternehmensstammdatenMap });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectorOpen, setSelectorOpen] = useState(false);

  // Dialog state
  const [unterDialog, setUnterDialog] = useState(false);
  const [unterEdit, setUnterEdit] = useState<Unternehmensstammdaten | null>(null);
  const [aktivaDialog, setAktivaDialog] = useState(false);
  const [aktivaEditId, setAktivaEditId] = useState<string | null>(null);
  const [passivaDialog, setPassivaDialog] = useState(false);
  const [passivaEditId, setPassivaEditId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'unter' | 'aktiva' | 'passiva'; id: string } | null>(null);

  const filtered = useMemo(() =>
    unternehmensstammdaten.filter(u =>
      !search || (u.fields.unternehmensname ?? '').toLowerCase().includes(search.toLowerCase())
    ),
    [unternehmensstammdaten, search]
  );

  const selected = useMemo(() =>
    selectedId ? unternehmensstammdatenMap.get(selectedId) ?? null : null,
    [selectedId, unternehmensstammdatenMap]
  );

  const aktivaRecord = useMemo(() =>
    enrichedAktiva.find(a => {
      if (!selectedId) return false;
      const url = a.fields.unternehmen;
      return typeof url === 'string' && url.endsWith(selectedId);
    }) ?? null,
    [enrichedAktiva, selectedId]
  );

  const passivaRecord = useMemo(() =>
    enrichedPassiva.find(p => {
      if (!selectedId) return false;
      const url = p.fields.unternehmen;
      return typeof url === 'string' && url.endsWith(selectedId);
    }) ?? null,
    [enrichedPassiva, selectedId]
  );

  const aktivaEditRecord = useMemo(() =>
    aktivaEditId ? aktivaErfassung.find(a => a.record_id === aktivaEditId) ?? null : null,
    [aktivaErfassung, aktivaEditId]
  );

  const passivaEditRecord = useMemo(() =>
    passivaEditId ? passivaErfassung.find(p => p.record_id === passivaEditId) ?? null : null,
    [passivaErfassung, passivaEditId]
  );

  // KPIs for all companies
  const totalUnternehmen = unternehmensstammdaten.length;
  const totalAktiva = aktivaErfassung.reduce((s, a) => s + (a.fields.summe_aktiva ?? 0), 0);
  const totalEigenkapital = passivaErfassung.reduce((s, p) => s + (p.fields.summe_eigenkapital ?? 0), 0);
  const totalVerbindlichkeiten = passivaErfassung.reduce((s, p) => s + (p.fields.summe_verbindlichkeiten ?? 0), 0);

  // Eigenkapitalquote (falls ausgewähltes Unternehmen)
  const ekQuote = passivaRecord && passivaRecord.fields.summe_eigenkapital && passivaRecord.fields.summe_passiva
    ? ((passivaRecord.fields.summe_eigenkapital / passivaRecord.fields.summe_passiva) * 100).toFixed(1)
    : null;

  // Chart data für ausgewähltes Unternehmen
  const bilanzsumme = aktivaRecord?.fields.summe_aktiva ?? passivaRecord?.fields.summe_passiva ?? 0;

  const aktivaChartData = aktivaRecord ? [
    { name: 'Anlagevermögen', value: aktivaRecord.fields.summe_anlagevermoegen ?? 0 },
    { name: 'Umlaufvermögen', value: aktivaRecord.fields.summe_umlaufvermoegen ?? 0 },
    { name: 'Ausstehende\nEinlagen', value: aktivaRecord.fields.ausstehende_einlagen ?? 0 },
  ].filter(d => d.value > 0) : [];

  const passivaChartData = passivaRecord ? [
    { name: 'Eigenkapital', value: passivaRecord.fields.summe_eigenkapital ?? 0 },
    { name: 'Rückstellungen', value: passivaRecord.fields.summe_rueckstellungen ?? 0 },
    { name: 'Verbindlichkeiten', value: passivaRecord.fields.summe_verbindlichkeiten ?? 0 },
  ].filter(d => d.value > 0) : [];

  const COLORS_AKTIVA = ['#3b82f6', '#60a5fa', '#93c5fd'];
  const COLORS_PASSIVA = ['#10b981', '#f59e0b', '#ef4444'];

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'unter') {
        await LivingAppsService.deleteUnternehmensstammdatenEntry(deleteTarget.id);
        if (selectedId === deleteTarget.id) setSelectedId(null);
      } else if (deleteTarget.type === 'aktiva') {
        await LivingAppsService.deleteAktivaErfassungEntry(deleteTarget.id);
      } else {
        await LivingAppsService.deletePassivaErfassungEntry(deleteTarget.id);
      }
      fetchAll();
    } finally {
      setDeleteTarget(null);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header + KPI-Zeile */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-foreground truncate">Bilanzanalyse</h1>
        <Button size="sm" onClick={() => { setUnterEdit(null); setUnterDialog(true); }}>
          <IconPlus size={14} className="mr-1 shrink-0" />
          <span className="hidden sm:inline">Unternehmen anlegen</span>
          <span className="sm:hidden">Neu</span>
        </Button>
      </div>

      {/* KPI-Karten */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Unternehmen"
          value={String(totalUnternehmen)}
          description="erfasst"
          icon={<IconBuilding size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Bilanzsumme Gesamt"
          value={fmt(totalAktiva)}
          description="Summe Aktiva"
          icon={<IconScale size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Eigenkapital Gesamt"
          value={fmt(totalEigenkapital)}
          description="alle Unternehmen"
          icon={<IconChartBar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Verbindlichkeiten"
          value={fmt(totalVerbindlichkeiten)}
          description="alle Unternehmen"
          icon={<IconCoin size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Unternehmensauswahl + Bilanzdaten */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Linke Spalte: Unternehmensliste */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 pt-4 pb-3 border-b border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-foreground">Unternehmen</span>
            </div>
            <div className="relative">
              <IconSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
              <input
                className="w-full pl-8 pr-3 py-1.5 text-sm bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/40"
                placeholder="Suchen..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto max-h-[420px]">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                <IconBuilding size={32} stroke={1.5} className="mb-2" />
                <span className="text-sm">Keine Unternehmen gefunden</span>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {filtered.map(u => {
                  const hasAktiva = enrichedAktiva.some(a => typeof a.fields.unternehmen === 'string' && a.fields.unternehmen.endsWith(u.record_id));
                  const hasPassiva = enrichedPassiva.some(p => typeof p.fields.unternehmen === 'string' && p.fields.unternehmen.endsWith(u.record_id));
                  const isSelected = selectedId === u.record_id;
                  return (
                    <li key={u.record_id}>
                      <button
                        className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-2 ${isSelected ? 'bg-primary/10' : 'hover:bg-muted/40'}`}
                        onClick={() => setSelectedId(isSelected ? null : u.record_id)}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-foreground truncate">{u.fields.unternehmensname ?? '—'}</div>
                          <div className="text-xs text-muted-foreground truncate">
                            {u.fields.geschaeftsjahr ? `GJ ${u.fields.geschaeftsjahr}` : ''}
                            {u.fields.rechtsform && u.fields.geschaeftsjahr ? ' · ' : ''}
                            {displayLookup(u.fields.rechtsform, LOOKUP_OPTIONS.unternehmensstammdaten?.rechtsform)}
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          {hasAktiva && <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">A</span>}
                          {hasPassiva && <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">P</span>}
                        </div>
                      </button>
                      {isSelected && (
                        <div className="flex gap-1 px-4 pb-2 bg-primary/5">
                          <Button size="sm" variant="outline" className="h-7 text-xs px-2"
                            onClick={e => { e.stopPropagation(); setUnterEdit(u); setUnterDialog(true); }}>
                            <IconPencil size={12} className="mr-1 shrink-0" />Bearbeiten
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs px-2 text-destructive hover:text-destructive"
                            onClick={e => { e.stopPropagation(); setDeleteTarget({ type: 'unter', id: u.record_id }); }}>
                            <IconTrash size={12} className="shrink-0" />
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Rechte Spalte: Bilanzdaten */}
        <div className="lg:col-span-2 space-y-4">
          {!selected ? (
            <div className="bg-card border border-border rounded-2xl flex flex-col items-center justify-center py-16 text-muted-foreground">
              <IconBuilding size={40} stroke={1.5} className="mb-3" />
              <p className="text-sm font-medium">Unternehmen auswählen</p>
              <p className="text-xs mt-1">Klicke links auf ein Unternehmen, um die Bilanzdaten anzuzeigen</p>
            </div>
          ) : (
            <>
              {/* Unternehmensdetails */}
              <div className="bg-card border border-border rounded-2xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-foreground truncate">{selected.fields.unternehmensname ?? '—'}</h2>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {selected.fields.branche && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{selected.fields.branche}</span>
                      )}
                      {selected.fields.rechtsform && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{displayLookup(selected.fields.rechtsform, LOOKUP_OPTIONS.unternehmensstammdaten?.rechtsform)}</span>
                      )}
                      {selected.fields.waehrung && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{displayLookup(selected.fields.waehrung, LOOKUP_OPTIONS.unternehmensstammdaten?.waehrung)}</span>
                      )}
                      {selected.fields.geschaeftsjahr && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">GJ {selected.fields.geschaeftsjahr}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end text-xs text-muted-foreground shrink-0 gap-0.5">
                    {selected.fields.analysedatum && <span>Analyse: {formatDate(selected.fields.analysedatum)}</span>}
                    {selected.fields.analyst && <span>Analyst: {selected.fields.analyst}</span>}
                  </div>
                </div>
                {selected.fields.anmerkungen && (
                  <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{selected.fields.anmerkungen}</p>
                )}
              </div>

              {/* Aktiva-Karte */}
              <div className="bg-card border border-border rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold">A</span>
                    Aktiva
                  </h3>
                  <div className="flex gap-1">
                    {aktivaRecord ? (
                      <>
                        <Button size="sm" variant="outline" className="h-7 text-xs px-2"
                          onClick={() => { setAktivaEditId(aktivaRecord.record_id); setAktivaDialog(true); }}>
                          <IconPencil size={12} className="mr-1 shrink-0" />Bearbeiten
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs px-2 text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget({ type: 'aktiva', id: aktivaRecord.record_id })}>
                          <IconTrash size={12} className="shrink-0" />
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" className="h-7 text-xs px-2"
                        onClick={() => { setAktivaEditId(null); setAktivaDialog(true); }}>
                        <IconPlus size={12} className="mr-1 shrink-0" />Erfassen
                      </Button>
                    )}
                  </div>
                </div>
                {aktivaRecord ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { label: 'Anlagevermögen', val: aktivaRecord.fields.summe_anlagevermoegen },
                        { label: 'Umlaufvermögen', val: aktivaRecord.fields.summe_umlaufvermoegen },
                        { label: 'Bilanzsumme', val: aktivaRecord.fields.summe_aktiva },
                        { label: 'Immaterielle AV', val: aktivaRecord.fields.summe_immat_av },
                        { label: 'Sachanlagen', val: aktivaRecord.fields.summe_sachanlagen },
                        { label: 'Finanzanlagen', val: aktivaRecord.fields.summe_finanzanlagen },
                      ].map(item => (
                        <div key={item.label} className="bg-muted/40 rounded-xl p-2.5">
                          <div className="text-[11px] text-muted-foreground truncate">{item.label}</div>
                          <div className="text-sm font-semibold text-foreground truncate">{fmtFull(item.val)}</div>
                        </div>
                      ))}
                    </div>
                    {aktivaChartData.length > 0 && (
                      <div className="h-40 mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={aktivaChartData} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
                            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} tickFormatter={v => fmt(v)} />
                            <Tooltip formatter={(v: number) => [fmtFull(v), '']} />
                            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                              {aktivaChartData.map((_, i) => (
                                <Cell key={i} fill={COLORS_AKTIVA[i % COLORS_AKTIVA.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
                    <IconChartBar size={28} stroke={1.5} className="mb-1" />
                    <span className="text-xs">Noch keine Aktiva erfasst</span>
                  </div>
                )}
              </div>

              {/* Passiva-Karte */}
              <div className="bg-card border border-border rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-bold">P</span>
                    Passiva
                    {ekQuote && (
                      <span className="text-[11px] bg-green-50 text-green-700 border border-green-200 px-1.5 py-0.5 rounded-full font-medium">
                        EK-Quote: {ekQuote}%
                      </span>
                    )}
                  </h3>
                  <div className="flex gap-1">
                    {passivaRecord ? (
                      <>
                        <Button size="sm" variant="outline" className="h-7 text-xs px-2"
                          onClick={() => { setPassivaEditId(passivaRecord.record_id); setPassivaDialog(true); }}>
                          <IconPencil size={12} className="mr-1 shrink-0" />Bearbeiten
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs px-2 text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget({ type: 'passiva', id: passivaRecord.record_id })}>
                          <IconTrash size={12} className="shrink-0" />
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" className="h-7 text-xs px-2"
                        onClick={() => { setPassivaEditId(null); setPassivaDialog(true); }}>
                        <IconPlus size={12} className="mr-1 shrink-0" />Erfassen
                      </Button>
                    )}
                  </div>
                </div>
                {passivaRecord ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { label: 'Eigenkapital', val: passivaRecord.fields.summe_eigenkapital },
                        { label: 'Rückstellungen', val: passivaRecord.fields.summe_rueckstellungen },
                        { label: 'Verbindlichkeiten', val: passivaRecord.fields.summe_verbindlichkeiten },
                        { label: 'Gez. Kapital', val: passivaRecord.fields.gezeichnetes_kapital },
                        { label: 'Bilanzgewinn/-verlust', val: passivaRecord.fields.bilanzgewinn_verlust },
                        { label: 'Bilanzsumme', val: passivaRecord.fields.summe_passiva },
                      ].map(item => (
                        <div key={item.label} className="bg-muted/40 rounded-xl p-2.5">
                          <div className="text-[11px] text-muted-foreground truncate">{item.label}</div>
                          <div className={`text-sm font-semibold truncate ${item.val != null && item.val < 0 ? 'text-destructive' : 'text-foreground'}`}>
                            {fmtFull(item.val)}
                          </div>
                        </div>
                      ))}
                    </div>
                    {passivaChartData.length > 0 && (
                      <div className="h-40 mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={passivaChartData} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
                            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} tickFormatter={v => fmt(v)} />
                            <Tooltip formatter={(v: number) => [fmtFull(v), '']} />
                            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                              {passivaChartData.map((_, i) => (
                                <Cell key={i} fill={COLORS_PASSIVA[i % COLORS_PASSIVA.length]} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
                    <IconScale size={28} stroke={1.5} className="mb-1" />
                    <span className="text-xs">Noch keine Passiva erfasst</span>
                  </div>
                )}
              </div>

              {/* Bilanzcheck: Aktiva = Passiva? */}
              {aktivaRecord && passivaRecord && aktivaRecord.fields.summe_aktiva != null && passivaRecord.fields.summe_passiva != null && (
                <div className={`rounded-2xl px-4 py-3 border text-sm flex items-center gap-2 ${
                  Math.abs((aktivaRecord.fields.summe_aktiva ?? 0) - (passivaRecord.fields.summe_passiva ?? 0)) < 1
                    ? 'bg-green-50 border-green-200 text-green-700'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}>
                  <IconScale size={16} className="shrink-0" />
                  {Math.abs((aktivaRecord.fields.summe_aktiva ?? 0) - (passivaRecord.fields.summe_passiva ?? 0)) < 1
                    ? 'Bilanz ausgeglichen: Aktiva = Passiva'
                    : `Bilanz nicht ausgeglichen: Differenz ${fmtFull(Math.abs((aktivaRecord.fields.summe_aktiva ?? 0) - (passivaRecord.fields.summe_passiva ?? 0)))}`
                  }
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Unternehmensübersicht Tabelle */}
      {unternehmensstammdaten.length > 0 && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-4 pt-4 pb-3 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">Alle Unternehmen im Überblick</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Unternehmen</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground hidden sm:table-cell">Rechtsform</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground hidden md:table-cell">Geschäftsjahr</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Bilanzsumme</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground hidden sm:table-cell">Eigenkapital</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground hidden lg:table-cell">EK-Quote</th>
                  <th className="px-4 py-2 text-xs font-medium text-muted-foreground text-center hidden sm:table-cell">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {unternehmensstammdaten.map(u => {
                  const aRec = enrichedAktiva.find(a => typeof a.fields.unternehmen === 'string' && a.fields.unternehmen.endsWith(u.record_id));
                  const pRec = enrichedPassiva.find(p => typeof p.fields.unternehmen === 'string' && p.fields.unternehmen.endsWith(u.record_id));
                  const bilanzsummeRow = aRec?.fields.summe_aktiva ?? pRec?.fields.summe_passiva;
                  const ekRow = pRec?.fields.summe_eigenkapital;
                  const passivaSumRow = pRec?.fields.summe_passiva;
                  const ekQuoteRow = ekRow != null && passivaSumRow ? ((ekRow / passivaSumRow) * 100).toFixed(1) + '%' : '—';
                  return (
                    <tr
                      key={u.record_id}
                      className={`hover:bg-muted/30 cursor-pointer transition-colors ${selectedId === u.record_id ? 'bg-primary/5' : ''}`}
                      onClick={() => setSelectedId(u.record_id === selectedId ? null : u.record_id)}
                    >
                      <td className="px-4 py-2.5 font-medium text-foreground truncate max-w-[160px]">{u.fields.unternehmensname ?? '—'}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">{displayLookup(u.fields.rechtsform, LOOKUP_OPTIONS.unternehmensstammdaten?.rechtsform)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">{u.fields.geschaeftsjahr ?? '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm">{bilanzsummeRow != null ? fmtFull(bilanzsummeRow) : '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm hidden sm:table-cell">{ekRow != null ? fmtFull(ekRow) : '—'}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm hidden lg:table-cell">{ekQuoteRow}</td>
                      <td className="px-4 py-2.5 text-center hidden sm:table-cell">
                        <div className="flex justify-center gap-1">
                          {aRec ? <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">A</span> : <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">A</span>}
                          {pRec ? <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">P</span> : <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">P</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dialoge */}
      <UnternehmensstammdatenDialog
        open={unterDialog}
        onClose={() => { setUnterDialog(false); setUnterEdit(null); }}
        onSubmit={async (fields) => {
          if (unterEdit) {
            await LivingAppsService.updateUnternehmensstammdatenEntry(unterEdit.record_id, fields);
          } else {
            await LivingAppsService.createUnternehmensstammdatenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={unterEdit?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Unternehmensstammdaten']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Unternehmensstammdaten']}
      />

      <AktivaErfassungDialog
        open={aktivaDialog}
        onClose={() => { setAktivaDialog(false); setAktivaEditId(null); }}
        onSubmit={async (fields) => {
          if (aktivaEditRecord) {
            await LivingAppsService.updateAktivaErfassungEntry(aktivaEditRecord.record_id, fields);
          } else {
            const defaultFields = selectedId
              ? { ...fields, unternehmen: createRecordUrl(APP_IDS.UNTERNEHMENSSTAMMDATEN, selectedId) }
              : fields;
            await LivingAppsService.createAktivaErfassungEntry(defaultFields);
          }
          fetchAll();
        }}
        defaultValues={aktivaEditRecord ? aktivaEditRecord.fields : (selectedId ? { unternehmen: createRecordUrl(APP_IDS.UNTERNEHMENSSTAMMDATEN, selectedId) } : undefined)}
        unternehmensstammdatenList={unternehmensstammdaten}
        enablePhotoScan={AI_PHOTO_SCAN['AktivaErfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['AktivaErfassung']}
      />

      <PassivaErfassungDialog
        open={passivaDialog}
        onClose={() => { setPassivaDialog(false); setPassivaEditId(null); }}
        onSubmit={async (fields) => {
          if (passivaEditRecord) {
            await LivingAppsService.updatePassivaErfassungEntry(passivaEditRecord.record_id, fields);
          } else {
            const defaultFields = selectedId
              ? { ...fields, unternehmen: createRecordUrl(APP_IDS.UNTERNEHMENSSTAMMDATEN, selectedId) }
              : fields;
            await LivingAppsService.createPassivaErfassungEntry(defaultFields);
          }
          fetchAll();
        }}
        defaultValues={passivaEditRecord ? passivaEditRecord.fields : (selectedId ? { unternehmen: createRecordUrl(APP_IDS.UNTERNEHMENSSTAMMDATEN, selectedId) } : undefined)}
        unternehmensstammdatenList={unternehmensstammdaten}
        enablePhotoScan={AI_PHOTO_SCAN['PassivaErfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['PassivaErfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="lg:col-span-2 h-80 rounded-2xl" />
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
