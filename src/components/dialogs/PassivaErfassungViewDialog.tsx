import type { PassivaErfassung, Unternehmensstammdaten } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { IconPencil } from '@tabler/icons-react';

interface PassivaErfassungViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: PassivaErfassung | null;
  onEdit: (record: PassivaErfassung) => void;
  unternehmensstammdatenList: Unternehmensstammdaten[];
}

export function PassivaErfassungViewDialog({ open, onClose, record, onEdit, unternehmensstammdatenList }: PassivaErfassungViewDialogProps) {
  function getUnternehmensstammdatenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return unternehmensstammdatenList.find(r => r.record_id === id)?.fields.unternehmensname ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Passiva-Erfassung anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Unternehmen</Label>
            <p className="text-sm">{getUnternehmensstammdatenDisplayName(record.fields.unternehmen)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gezeichnetes Kapital</Label>
            <p className="text-sm">{record.fields.gezeichnetes_kapital ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kapitalrücklage</Label>
            <p className="text-sm">{record.fields.kapitalruecklage ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gewinnrücklagen – Gesetzliche Rücklage</Label>
            <p className="text-sm">{record.fields.gesetzliche_ruecklage ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gewinnrücklagen – Rücklage für eigene Anteile</Label>
            <p className="text-sm">{record.fields.ruecklage_eigene_anteile ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gewinnrücklagen – Satzungsmäßige Rücklagen</Label>
            <p className="text-sm">{record.fields.satzungsmaessige_ruecklagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gewinnrücklagen – Andere Gewinnrücklagen</Label>
            <p className="text-sm">{record.fields.andere_gewinnruecklagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Gewinnrücklagen</Label>
            <p className="text-sm">{record.fields.summe_gewinnruecklagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ausgleichsposten für Währungsumrechnungen</Label>
            <p className="text-sm">{record.fields.ausgleichsposten_waehrung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Anteile anderer Gesellschafter</Label>
            <p className="text-sm">{record.fields.anteile_anderer_gesellschafter ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bilanzgewinn / -verlust</Label>
            <p className="text-sm">{record.fields.bilanzgewinn_verlust ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Eigenkapital</Label>
            <p className="text-sm">{record.fields.summe_eigenkapital ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Sonderposten mit Rücklageanteil</Label>
            <p className="text-sm">{record.fields.sonderposten_ruecklageanteil ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Rückstellungen für Pensionen und ähnliche Verpflichtungen</Label>
            <p className="text-sm">{record.fields.rueckstellungen_pensionen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Steuerrückstellungen</Label>
            <p className="text-sm">{record.fields.steuerrueckstellungen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Rückstellungen für latente Steuern</Label>
            <p className="text-sm">{record.fields.rueckstellungen_latente_steuern ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Sonstige Rückstellungen</Label>
            <p className="text-sm">{record.fields.sonstige_rueckstellungen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Rückstellungen</Label>
            <p className="text-sm">{record.fields.summe_rueckstellungen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Anleihen</Label>
            <p className="text-sm">{record.fields.anleihen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verbindlichkeiten gegenüber Kreditinstituten</Label>
            <p className="text-sm">{record.fields.verbindlichkeiten_kreditinstitute ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Erhaltene Anzahlungen auf Bestellungen</Label>
            <p className="text-sm">{record.fields.erhaltene_anzahlungen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verbindlichkeiten aus Lieferungen und Leistungen</Label>
            <p className="text-sm">{record.fields.verbindlichkeiten_ll ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verbindlichkeiten aus Wechseln</Label>
            <p className="text-sm">{record.fields.verbindlichkeiten_wechsel ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verbindlichkeiten gegenüber verbundenen Unternehmen</Label>
            <p className="text-sm">{record.fields.verbindlichkeiten_verbundene_unternehmen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verbindlichkeiten gegenüber Unternehmen mit Beteiligungsverhältnis</Label>
            <p className="text-sm">{record.fields.verbindlichkeiten_beteiligungsunternehmen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Sonstige Verbindlichkeiten</Label>
            <p className="text-sm">{record.fields.sonstige_verbindlichkeiten ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">davon: Verbindlichkeiten aus Steuern</Label>
            <p className="text-sm">{record.fields.verbindlichkeiten_steuern ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">davon: Verbindlichkeiten im Rahmen der sozialen Sicherheit</Label>
            <p className="text-sm">{record.fields.verbindlichkeiten_soziale_sicherheit ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Verbindlichkeiten</Label>
            <p className="text-sm">{record.fields.summe_verbindlichkeiten ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Passive Rechnungsabgrenzungsposten</Label>
            <p className="text-sm">{record.fields.rap_passiva ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Passiva</Label>
            <p className="text-sm">{record.fields.summe_passiva ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}