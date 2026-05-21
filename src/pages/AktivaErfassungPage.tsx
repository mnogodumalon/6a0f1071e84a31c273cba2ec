import { useState, useEffect } from 'react';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import type { AktivaErfassung, Unternehmensstammdaten } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table';
import { IconPencil, IconTrash, IconPlus, IconSearch, IconArrowsUpDown, IconArrowUp, IconArrowDown } from '@tabler/icons-react';
import { AktivaErfassungDialog } from '@/components/dialogs/AktivaErfassungDialog';
import { AktivaErfassungViewDialog } from '@/components/dialogs/AktivaErfassungViewDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageShell } from '@/components/PageShell';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';

export default function AktivaErfassungPage() {
  const [records, setRecords] = useState<AktivaErfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AktivaErfassung | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AktivaErfassung | null>(null);
  const [viewingRecord, setViewingRecord] = useState<AktivaErfassung | null>(null);
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [unternehmensstammdatenList, setUnternehmensstammdatenList] = useState<Unternehmensstammdaten[]>([]);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [mainData, unternehmensstammdatenData] = await Promise.all([
        LivingAppsService.getAktivaErfassung(),
        LivingAppsService.getUnternehmensstammdaten(),
      ]);
      setRecords(mainData);
      setUnternehmensstammdatenList(unternehmensstammdatenData);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(fields: AktivaErfassung['fields']) {
    await LivingAppsService.createAktivaErfassungEntry(fields);
    await loadData();
    setDialogOpen(false);
  }

  async function handleUpdate(fields: AktivaErfassung['fields']) {
    if (!editingRecord) return;
    await LivingAppsService.updateAktivaErfassungEntry(editingRecord.record_id, fields);
    await loadData();
    setEditingRecord(null);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await LivingAppsService.deleteAktivaErfassungEntry(deleteTarget.record_id);
    setRecords(prev => prev.filter(r => r.record_id !== deleteTarget.record_id));
    setDeleteTarget(null);
  }

  function getUnternehmensstammdatenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return unternehmensstammdatenList.find(r => r.record_id === id)?.fields.unternehmensname ?? '—';
  }

  const filtered = records.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return Object.values(r.fields).some(v => {
      if (v == null) return false;
      if (Array.isArray(v)) return v.some(item => typeof item === 'object' && item !== null && 'label' in item ? String((item as any).label).toLowerCase().includes(s) : String(item).toLowerCase().includes(s));
      if (typeof v === 'object' && 'label' in (v as any)) return String((v as any).label).toLowerCase().includes(s);
      return String(v).toLowerCase().includes(s);
    });
  });

  function toggleSort(key: string) {
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc');
      else { setSortKey(''); setSortDir('asc'); }
    } else { setSortKey(key); setSortDir('asc'); }
  }

  function sortRecords<T extends { fields: Record<string, any> }>(recs: T[]): T[] {
    if (!sortKey) return recs;
    return [...recs].sort((a, b) => {
      let va: any = a.fields[sortKey], vb: any = b.fields[sortKey];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'object' && 'label' in va) va = va.label;
      if (typeof vb === 'object' && 'label' in vb) vb = vb.label;
      if (typeof va === 'number' && typeof vb === 'number') return sortDir === 'asc' ? va - vb : vb - va;
      return sortDir === 'asc' ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <PageShell
      title="Aktiva-Erfassung"
      subtitle={`${records.length} Aktiva-Erfassung im System`}
      action={
        <Button onClick={() => setDialogOpen(true)} className="shrink-0 rounded-full shadow-sm">
          <IconPlus className="h-4 w-4 mr-2" /> Hinzufügen
        </Button>
      }
    >
      <div className="relative w-full max-w-sm">
        <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Aktiva-Erfassung suchen..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>
      <div className="rounded-[27px] bg-card shadow-lg overflow-hidden">
        <Table className="[&_tbody_td]:px-6 [&_tbody_td]:py-2 [&_tbody_td]:text-base [&_tbody_td]:font-medium [&_tbody_tr:first-child_td]:pt-6 [&_tbody_tr:last-child_td]:pb-10">
          <TableHeader className="bg-secondary">
            <TableRow className="border-b border-input">
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('unternehmen')}>
                <span className="inline-flex items-center gap-1">
                  Unternehmen
                  {sortKey === 'unternehmen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('ausstehende_einlagen')}>
                <span className="inline-flex items-center gap-1">
                  Ausstehende Einlagen auf das gezeichnete Kapital
                  {sortKey === 'ausstehende_einlagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('ingangsetzungsaufwand')}>
                <span className="inline-flex items-center gap-1">
                  Aufwendungen für die Ingangsetzung und Erweiterung des Geschäftsbetriebs
                  {sortKey === 'ingangsetzungsaufwand' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('konzessionen_schutzrechte')}>
                <span className="inline-flex items-center gap-1">
                  Konzessionen, gewerbliche Schutzrechte und ähnliche Rechte sowie Lizenzen
                  {sortKey === 'konzessionen_schutzrechte' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('geschaefts_firmenwert')}>
                <span className="inline-flex items-center gap-1">
                  Geschäfts- oder Firmenwert
                  {sortKey === 'geschaefts_firmenwert' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('aktivierte_entwicklungskosten')}>
                <span className="inline-flex items-center gap-1">
                  Aktivierte Entwicklungskosten
                  {sortKey === 'aktivierte_entwicklungskosten' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_immat_av')}>
                <span className="inline-flex items-center gap-1">
                  Summe Immaterielle Vermögensgegenstände
                  {sortKey === 'summe_immat_av' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('grundstuecke_bauten')}>
                <span className="inline-flex items-center gap-1">
                  Grundstücke, grundstücksgleiche Rechte und Bauten
                  {sortKey === 'grundstuecke_bauten' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_finanzanlagen')}>
                <span className="inline-flex items-center gap-1">
                  Summe Finanzanlagen
                  {sortKey === 'summe_finanzanlagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_anlagevermoegen')}>
                <span className="inline-flex items-center gap-1">
                  Summe Anlagevermögen
                  {sortKey === 'summe_anlagevermoegen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('roh_hilfs_betriebsstoffe')}>
                <span className="inline-flex items-center gap-1">
                  Roh-, Hilfs- und Betriebsstoffe
                  {sortKey === 'roh_hilfs_betriebsstoffe' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('unfertige_erzeugnisse')}>
                <span className="inline-flex items-center gap-1">
                  Unfertige Erzeugnisse und unfertige Leistungen
                  {sortKey === 'unfertige_erzeugnisse' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('fertige_erzeugnisse_waren')}>
                <span className="inline-flex items-center gap-1">
                  Fertige Erzeugnisse und Waren
                  {sortKey === 'fertige_erzeugnisse_waren' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('geleistete_anzahlungen_vorraete')}>
                <span className="inline-flex items-center gap-1">
                  Geleistete Anzahlungen (Vorräte)
                  {sortKey === 'geleistete_anzahlungen_vorraete' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_vorraete')}>
                <span className="inline-flex items-center gap-1">
                  Summe Vorräte
                  {sortKey === 'summe_vorraete' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('forderungen_ll')}>
                <span className="inline-flex items-center gap-1">
                  Forderungen aus Lieferungen und Leistungen
                  {sortKey === 'forderungen_ll' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('forderungen_verbundene_unternehmen')}>
                <span className="inline-flex items-center gap-1">
                  Forderungen gegen verbundene Unternehmen
                  {sortKey === 'forderungen_verbundene_unternehmen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('forderungen_beteiligungsunternehmen')}>
                <span className="inline-flex items-center gap-1">
                  Forderungen gegen Unternehmen mit Beteiligungsverhältnis
                  {sortKey === 'forderungen_beteiligungsunternehmen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('eingeforderte_einlagen')}>
                <span className="inline-flex items-center gap-1">
                  Eingeforderte Einlagen auf das gezeichnete Kapital
                  {sortKey === 'eingeforderte_einlagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('sonstige_vermoegensgegenstaende')}>
                <span className="inline-flex items-center gap-1">
                  Sonstige Vermögensgegenstände
                  {sortKey === 'sonstige_vermoegensgegenstaende' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_forderungen')}>
                <span className="inline-flex items-center gap-1">
                  Summe Forderungen und sonstige Vermögensgegenstände
                  {sortKey === 'summe_forderungen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('anteile_verbundene_unternehmen_uv')}>
                <span className="inline-flex items-center gap-1">
                  Anteile an verbundenen Unternehmen (Umlaufvermögen)
                  {sortKey === 'anteile_verbundene_unternehmen_uv' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('eigene_anteile')}>
                <span className="inline-flex items-center gap-1">
                  Eigene Anteile
                  {sortKey === 'eigene_anteile' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('sonstige_wertpapiere')}>
                <span className="inline-flex items-center gap-1">
                  Sonstige Wertpapiere
                  {sortKey === 'sonstige_wertpapiere' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_wertpapiere_uv')}>
                <span className="inline-flex items-center gap-1">
                  Summe Wertpapiere (Umlaufvermögen)
                  {sortKey === 'summe_wertpapiere_uv' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('kassenbestand')}>
                <span className="inline-flex items-center gap-1">
                  Kassenbestand
                  {sortKey === 'kassenbestand' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('bundesbankguthaben')}>
                <span className="inline-flex items-center gap-1">
                  Bundesbankguthaben
                  {sortKey === 'bundesbankguthaben' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('guthaben_kreditinstitute')}>
                <span className="inline-flex items-center gap-1">
                  Guthaben bei Kreditinstituten
                  {sortKey === 'guthaben_kreditinstitute' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('schecks')}>
                <span className="inline-flex items-center gap-1">
                  Schecks
                  {sortKey === 'schecks' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_liquide_mittel')}>
                <span className="inline-flex items-center gap-1">
                  Summe Liquide Mittel
                  {sortKey === 'summe_liquide_mittel' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('aktive_latente_steuern')}>
                <span className="inline-flex items-center gap-1">
                  Aktive latente Steuern
                  {sortKey === 'aktive_latente_steuern' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_umlaufvermoegen')}>
                <span className="inline-flex items-center gap-1">
                  Summe Umlaufvermögen
                  {sortKey === 'summe_umlaufvermoegen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('disagio')}>
                <span className="inline-flex items-center gap-1">
                  Disagio
                  {sortKey === 'disagio' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('andere_rap_aktiva')}>
                <span className="inline-flex items-center gap-1">
                  Andere Rechnungsabgrenzungsposten (Aktiva)
                  {sortKey === 'andere_rap_aktiva' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('nicht_gedeckter_fehlbetrag')}>
                <span className="inline-flex items-center gap-1">
                  Nicht durch Eigenkapital gedeckter Fehlbetrag
                  {sortKey === 'nicht_gedeckter_fehlbetrag' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_aktiva')}>
                <span className="inline-flex items-center gap-1">
                  Summe Aktiva
                  {sortKey === 'summe_aktiva' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('technische_anlagen_maschinen')}>
                <span className="inline-flex items-center gap-1">
                  Technische Anlagen und Maschinen
                  {sortKey === 'technische_anlagen_maschinen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('betriebs_geschaeftsausstattung')}>
                <span className="inline-flex items-center gap-1">
                  Andere Anlagen, Betriebs- und Geschäftsausstattung
                  {sortKey === 'betriebs_geschaeftsausstattung' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('geleistete_anzahlungen_anlagen')}>
                <span className="inline-flex items-center gap-1">
                  Geleistete Anzahlungen und Anlagen im Bau
                  {sortKey === 'geleistete_anzahlungen_anlagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_sachanlagen')}>
                <span className="inline-flex items-center gap-1">
                  Summe Sachanlagen
                  {sortKey === 'summe_sachanlagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('anteile_verbundene_unternehmen_av')}>
                <span className="inline-flex items-center gap-1">
                  Anteile an verbundenen Unternehmen
                  {sortKey === 'anteile_verbundene_unternehmen_av' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('ausleihungen_verbundene_unternehmen')}>
                <span className="inline-flex items-center gap-1">
                  Ausleihungen an verbundene Unternehmen
                  {sortKey === 'ausleihungen_verbundene_unternehmen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('beteiligungen')}>
                <span className="inline-flex items-center gap-1">
                  Beteiligungen
                  {sortKey === 'beteiligungen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('ausleihungen_beteiligungsunternehmen')}>
                <span className="inline-flex items-center gap-1">
                  Ausleihungen an Unternehmen mit Beteiligungsverhältnis
                  {sortKey === 'ausleihungen_beteiligungsunternehmen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('wertpapiere_av')}>
                <span className="inline-flex items-center gap-1">
                  Wertpapiere des Anlagevermögens
                  {sortKey === 'wertpapiere_av' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('sonstige_ausleihungen')}>
                <span className="inline-flex items-center gap-1">
                  Sonstige Ausleihungen
                  {sortKey === 'sonstige_ausleihungen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="w-24 uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortRecords(filtered).map(record => (
              <TableRow key={record.record_id} className="hover:bg-muted/50 transition-colors cursor-pointer" onClick={(e) => { if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return; setViewingRecord(record); }}>
                <TableCell><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getUnternehmensstammdatenDisplayName(record.fields.unternehmen)}</span></TableCell>
                <TableCell>{record.fields.ausstehende_einlagen ?? '—'}</TableCell>
                <TableCell>{record.fields.ingangsetzungsaufwand ?? '—'}</TableCell>
                <TableCell>{record.fields.konzessionen_schutzrechte ?? '—'}</TableCell>
                <TableCell>{record.fields.geschaefts_firmenwert ?? '—'}</TableCell>
                <TableCell>{record.fields.aktivierte_entwicklungskosten ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_immat_av ?? '—'}</TableCell>
                <TableCell>{record.fields.grundstuecke_bauten ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_finanzanlagen ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_anlagevermoegen ?? '—'}</TableCell>
                <TableCell>{record.fields.roh_hilfs_betriebsstoffe ?? '—'}</TableCell>
                <TableCell>{record.fields.unfertige_erzeugnisse ?? '—'}</TableCell>
                <TableCell>{record.fields.fertige_erzeugnisse_waren ?? '—'}</TableCell>
                <TableCell>{record.fields.geleistete_anzahlungen_vorraete ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_vorraete ?? '—'}</TableCell>
                <TableCell>{record.fields.forderungen_ll ?? '—'}</TableCell>
                <TableCell>{record.fields.forderungen_verbundene_unternehmen ?? '—'}</TableCell>
                <TableCell>{record.fields.forderungen_beteiligungsunternehmen ?? '—'}</TableCell>
                <TableCell>{record.fields.eingeforderte_einlagen ?? '—'}</TableCell>
                <TableCell>{record.fields.sonstige_vermoegensgegenstaende ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_forderungen ?? '—'}</TableCell>
                <TableCell>{record.fields.anteile_verbundene_unternehmen_uv ?? '—'}</TableCell>
                <TableCell>{record.fields.eigene_anteile ?? '—'}</TableCell>
                <TableCell>{record.fields.sonstige_wertpapiere ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_wertpapiere_uv ?? '—'}</TableCell>
                <TableCell>{record.fields.kassenbestand ?? '—'}</TableCell>
                <TableCell>{record.fields.bundesbankguthaben ?? '—'}</TableCell>
                <TableCell>{record.fields.guthaben_kreditinstitute ?? '—'}</TableCell>
                <TableCell>{record.fields.schecks ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_liquide_mittel ?? '—'}</TableCell>
                <TableCell>{record.fields.aktive_latente_steuern ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_umlaufvermoegen ?? '—'}</TableCell>
                <TableCell>{record.fields.disagio ?? '—'}</TableCell>
                <TableCell>{record.fields.andere_rap_aktiva ?? '—'}</TableCell>
                <TableCell>{record.fields.nicht_gedeckter_fehlbetrag ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_aktiva ?? '—'}</TableCell>
                <TableCell>{record.fields.technische_anlagen_maschinen ?? '—'}</TableCell>
                <TableCell>{record.fields.betriebs_geschaeftsausstattung ?? '—'}</TableCell>
                <TableCell>{record.fields.geleistete_anzahlungen_anlagen ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_sachanlagen ?? '—'}</TableCell>
                <TableCell>{record.fields.anteile_verbundene_unternehmen_av ?? '—'}</TableCell>
                <TableCell>{record.fields.ausleihungen_verbundene_unternehmen ?? '—'}</TableCell>
                <TableCell>{record.fields.beteiligungen ?? '—'}</TableCell>
                <TableCell>{record.fields.ausleihungen_beteiligungsunternehmen ?? '—'}</TableCell>
                <TableCell>{record.fields.wertpapiere_av ?? '—'}</TableCell>
                <TableCell>{record.fields.sonstige_ausleihungen ?? '—'}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setEditingRecord(record)}>
                      <IconPencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(record)}>
                      <IconTrash className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={47} className="text-center py-16 text-muted-foreground">
                  {search ? 'Keine Ergebnisse gefunden.' : 'Noch keine Aktiva-Erfassung. Jetzt hinzufügen!'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <AktivaErfassungDialog
        open={dialogOpen || !!editingRecord}
        onClose={() => { setDialogOpen(false); setEditingRecord(null); }}
        onSubmit={editingRecord ? handleUpdate : handleCreate}
        defaultValues={editingRecord?.fields}
        unternehmensstammdatenList={unternehmensstammdatenList}
        enablePhotoScan={AI_PHOTO_SCAN['AktivaErfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['AktivaErfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Aktiva-Erfassung löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
      />

      <AktivaErfassungViewDialog
        open={!!viewingRecord}
        onClose={() => setViewingRecord(null)}
        record={viewingRecord}
        onEdit={(r) => { setViewingRecord(null); setEditingRecord(r); }}
        unternehmensstammdatenList={unternehmensstammdatenList}
      />
    </PageShell>
  );
}