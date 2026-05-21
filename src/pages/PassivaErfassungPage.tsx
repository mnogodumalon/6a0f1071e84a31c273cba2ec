import { useState, useEffect } from 'react';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import type { PassivaErfassung, Unternehmensstammdaten } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table';
import { IconPencil, IconTrash, IconPlus, IconSearch, IconArrowsUpDown, IconArrowUp, IconArrowDown } from '@tabler/icons-react';
import { PassivaErfassungDialog } from '@/components/dialogs/PassivaErfassungDialog';
import { PassivaErfassungViewDialog } from '@/components/dialogs/PassivaErfassungViewDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageShell } from '@/components/PageShell';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';

export default function PassivaErfassungPage() {
  const [records, setRecords] = useState<PassivaErfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PassivaErfassung | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PassivaErfassung | null>(null);
  const [viewingRecord, setViewingRecord] = useState<PassivaErfassung | null>(null);
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [unternehmensstammdatenList, setUnternehmensstammdatenList] = useState<Unternehmensstammdaten[]>([]);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [mainData, unternehmensstammdatenData] = await Promise.all([
        LivingAppsService.getPassivaErfassung(),
        LivingAppsService.getUnternehmensstammdaten(),
      ]);
      setRecords(mainData);
      setUnternehmensstammdatenList(unternehmensstammdatenData);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(fields: PassivaErfassung['fields']) {
    await LivingAppsService.createPassivaErfassungEntry(fields);
    await loadData();
    setDialogOpen(false);
  }

  async function handleUpdate(fields: PassivaErfassung['fields']) {
    if (!editingRecord) return;
    await LivingAppsService.updatePassivaErfassungEntry(editingRecord.record_id, fields);
    await loadData();
    setEditingRecord(null);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await LivingAppsService.deletePassivaErfassungEntry(deleteTarget.record_id);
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
      title="Passiva-Erfassung"
      subtitle={`${records.length} Passiva-Erfassung im System`}
      action={
        <Button onClick={() => setDialogOpen(true)} className="shrink-0 rounded-full shadow-sm">
          <IconPlus className="h-4 w-4 mr-2" /> Hinzufügen
        </Button>
      }
    >
      <div className="relative w-full max-w-sm">
        <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Passiva-Erfassung suchen..."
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
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('gezeichnetes_kapital')}>
                <span className="inline-flex items-center gap-1">
                  Gezeichnetes Kapital
                  {sortKey === 'gezeichnetes_kapital' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('kapitalruecklage')}>
                <span className="inline-flex items-center gap-1">
                  Kapitalrücklage
                  {sortKey === 'kapitalruecklage' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('gesetzliche_ruecklage')}>
                <span className="inline-flex items-center gap-1">
                  Gewinnrücklagen – Gesetzliche Rücklage
                  {sortKey === 'gesetzliche_ruecklage' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('ruecklage_eigene_anteile')}>
                <span className="inline-flex items-center gap-1">
                  Gewinnrücklagen – Rücklage für eigene Anteile
                  {sortKey === 'ruecklage_eigene_anteile' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('satzungsmaessige_ruecklagen')}>
                <span className="inline-flex items-center gap-1">
                  Gewinnrücklagen – Satzungsmäßige Rücklagen
                  {sortKey === 'satzungsmaessige_ruecklagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('andere_gewinnruecklagen')}>
                <span className="inline-flex items-center gap-1">
                  Gewinnrücklagen – Andere Gewinnrücklagen
                  {sortKey === 'andere_gewinnruecklagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_gewinnruecklagen')}>
                <span className="inline-flex items-center gap-1">
                  Summe Gewinnrücklagen
                  {sortKey === 'summe_gewinnruecklagen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('ausgleichsposten_waehrung')}>
                <span className="inline-flex items-center gap-1">
                  Ausgleichsposten für Währungsumrechnungen
                  {sortKey === 'ausgleichsposten_waehrung' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('anteile_anderer_gesellschafter')}>
                <span className="inline-flex items-center gap-1">
                  Anteile anderer Gesellschafter
                  {sortKey === 'anteile_anderer_gesellschafter' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('bilanzgewinn_verlust')}>
                <span className="inline-flex items-center gap-1">
                  Bilanzgewinn / -verlust
                  {sortKey === 'bilanzgewinn_verlust' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_eigenkapital')}>
                <span className="inline-flex items-center gap-1">
                  Summe Eigenkapital
                  {sortKey === 'summe_eigenkapital' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('sonderposten_ruecklageanteil')}>
                <span className="inline-flex items-center gap-1">
                  Sonderposten mit Rücklageanteil
                  {sortKey === 'sonderposten_ruecklageanteil' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('rueckstellungen_pensionen')}>
                <span className="inline-flex items-center gap-1">
                  Rückstellungen für Pensionen und ähnliche Verpflichtungen
                  {sortKey === 'rueckstellungen_pensionen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('steuerrueckstellungen')}>
                <span className="inline-flex items-center gap-1">
                  Steuerrückstellungen
                  {sortKey === 'steuerrueckstellungen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('rueckstellungen_latente_steuern')}>
                <span className="inline-flex items-center gap-1">
                  Rückstellungen für latente Steuern
                  {sortKey === 'rueckstellungen_latente_steuern' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('sonstige_rueckstellungen')}>
                <span className="inline-flex items-center gap-1">
                  Sonstige Rückstellungen
                  {sortKey === 'sonstige_rueckstellungen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_rueckstellungen')}>
                <span className="inline-flex items-center gap-1">
                  Summe Rückstellungen
                  {sortKey === 'summe_rueckstellungen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('anleihen')}>
                <span className="inline-flex items-center gap-1">
                  Anleihen
                  {sortKey === 'anleihen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('verbindlichkeiten_kreditinstitute')}>
                <span className="inline-flex items-center gap-1">
                  Verbindlichkeiten gegenüber Kreditinstituten
                  {sortKey === 'verbindlichkeiten_kreditinstitute' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('erhaltene_anzahlungen')}>
                <span className="inline-flex items-center gap-1">
                  Erhaltene Anzahlungen auf Bestellungen
                  {sortKey === 'erhaltene_anzahlungen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('verbindlichkeiten_ll')}>
                <span className="inline-flex items-center gap-1">
                  Verbindlichkeiten aus Lieferungen und Leistungen
                  {sortKey === 'verbindlichkeiten_ll' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('verbindlichkeiten_wechsel')}>
                <span className="inline-flex items-center gap-1">
                  Verbindlichkeiten aus Wechseln
                  {sortKey === 'verbindlichkeiten_wechsel' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('verbindlichkeiten_verbundene_unternehmen')}>
                <span className="inline-flex items-center gap-1">
                  Verbindlichkeiten gegenüber verbundenen Unternehmen
                  {sortKey === 'verbindlichkeiten_verbundene_unternehmen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('verbindlichkeiten_beteiligungsunternehmen')}>
                <span className="inline-flex items-center gap-1">
                  Verbindlichkeiten gegenüber Unternehmen mit Beteiligungsverhältnis
                  {sortKey === 'verbindlichkeiten_beteiligungsunternehmen' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('sonstige_verbindlichkeiten')}>
                <span className="inline-flex items-center gap-1">
                  Sonstige Verbindlichkeiten
                  {sortKey === 'sonstige_verbindlichkeiten' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('verbindlichkeiten_steuern')}>
                <span className="inline-flex items-center gap-1">
                  davon: Verbindlichkeiten aus Steuern
                  {sortKey === 'verbindlichkeiten_steuern' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('verbindlichkeiten_soziale_sicherheit')}>
                <span className="inline-flex items-center gap-1">
                  davon: Verbindlichkeiten im Rahmen der sozialen Sicherheit
                  {sortKey === 'verbindlichkeiten_soziale_sicherheit' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_verbindlichkeiten')}>
                <span className="inline-flex items-center gap-1">
                  Summe Verbindlichkeiten
                  {sortKey === 'summe_verbindlichkeiten' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('rap_passiva')}>
                <span className="inline-flex items-center gap-1">
                  Passive Rechnungsabgrenzungsposten
                  {sortKey === 'rap_passiva' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort('summe_passiva')}>
                <span className="inline-flex items-center gap-1">
                  Summe Passiva
                  {sortKey === 'summe_passiva' ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                </span>
              </TableHead>
              <TableHead className="w-24 uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortRecords(filtered).map(record => (
              <TableRow key={record.record_id} className="hover:bg-muted/50 transition-colors cursor-pointer" onClick={(e) => { if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return; setViewingRecord(record); }}>
                <TableCell><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getUnternehmensstammdatenDisplayName(record.fields.unternehmen)}</span></TableCell>
                <TableCell>{record.fields.gezeichnetes_kapital ?? '—'}</TableCell>
                <TableCell>{record.fields.kapitalruecklage ?? '—'}</TableCell>
                <TableCell>{record.fields.gesetzliche_ruecklage ?? '—'}</TableCell>
                <TableCell>{record.fields.ruecklage_eigene_anteile ?? '—'}</TableCell>
                <TableCell>{record.fields.satzungsmaessige_ruecklagen ?? '—'}</TableCell>
                <TableCell>{record.fields.andere_gewinnruecklagen ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_gewinnruecklagen ?? '—'}</TableCell>
                <TableCell>{record.fields.ausgleichsposten_waehrung ?? '—'}</TableCell>
                <TableCell>{record.fields.anteile_anderer_gesellschafter ?? '—'}</TableCell>
                <TableCell>{record.fields.bilanzgewinn_verlust ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_eigenkapital ?? '—'}</TableCell>
                <TableCell>{record.fields.sonderposten_ruecklageanteil ?? '—'}</TableCell>
                <TableCell>{record.fields.rueckstellungen_pensionen ?? '—'}</TableCell>
                <TableCell>{record.fields.steuerrueckstellungen ?? '—'}</TableCell>
                <TableCell>{record.fields.rueckstellungen_latente_steuern ?? '—'}</TableCell>
                <TableCell>{record.fields.sonstige_rueckstellungen ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_rueckstellungen ?? '—'}</TableCell>
                <TableCell>{record.fields.anleihen ?? '—'}</TableCell>
                <TableCell>{record.fields.verbindlichkeiten_kreditinstitute ?? '—'}</TableCell>
                <TableCell>{record.fields.erhaltene_anzahlungen ?? '—'}</TableCell>
                <TableCell>{record.fields.verbindlichkeiten_ll ?? '—'}</TableCell>
                <TableCell>{record.fields.verbindlichkeiten_wechsel ?? '—'}</TableCell>
                <TableCell>{record.fields.verbindlichkeiten_verbundene_unternehmen ?? '—'}</TableCell>
                <TableCell>{record.fields.verbindlichkeiten_beteiligungsunternehmen ?? '—'}</TableCell>
                <TableCell>{record.fields.sonstige_verbindlichkeiten ?? '—'}</TableCell>
                <TableCell>{record.fields.verbindlichkeiten_steuern ?? '—'}</TableCell>
                <TableCell>{record.fields.verbindlichkeiten_soziale_sicherheit ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_verbindlichkeiten ?? '—'}</TableCell>
                <TableCell>{record.fields.rap_passiva ?? '—'}</TableCell>
                <TableCell>{record.fields.summe_passiva ?? '—'}</TableCell>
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
                <TableCell colSpan={32} className="text-center py-16 text-muted-foreground">
                  {search ? 'Keine Ergebnisse gefunden.' : 'Noch keine Passiva-Erfassung. Jetzt hinzufügen!'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <PassivaErfassungDialog
        open={dialogOpen || !!editingRecord}
        onClose={() => { setDialogOpen(false); setEditingRecord(null); }}
        onSubmit={editingRecord ? handleUpdate : handleCreate}
        defaultValues={editingRecord?.fields}
        unternehmensstammdatenList={unternehmensstammdatenList}
        enablePhotoScan={AI_PHOTO_SCAN['PassivaErfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['PassivaErfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Passiva-Erfassung löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
      />

      <PassivaErfassungViewDialog
        open={!!viewingRecord}
        onClose={() => setViewingRecord(null)}
        record={viewingRecord}
        onEdit={(r) => { setViewingRecord(null); setEditingRecord(r); }}
        unternehmensstammdatenList={unternehmensstammdatenList}
      />
    </PageShell>
  );
}