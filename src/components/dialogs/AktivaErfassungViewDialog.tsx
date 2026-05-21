import type { AktivaErfassung, Unternehmensstammdaten } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { IconPencil } from '@tabler/icons-react';

interface AktivaErfassungViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: AktivaErfassung | null;
  onEdit: (record: AktivaErfassung) => void;
  unternehmensstammdatenList: Unternehmensstammdaten[];
}

export function AktivaErfassungViewDialog({ open, onClose, record, onEdit, unternehmensstammdatenList }: AktivaErfassungViewDialogProps) {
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
          <DialogTitle>Aktiva-Erfassung anzeigen</DialogTitle>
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
            <Label className="text-xs text-muted-foreground">Ausstehende Einlagen auf das gezeichnete Kapital</Label>
            <p className="text-sm">{record.fields.ausstehende_einlagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Aufwendungen für die Ingangsetzung und Erweiterung des Geschäftsbetriebs</Label>
            <p className="text-sm">{record.fields.ingangsetzungsaufwand ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Konzessionen, gewerbliche Schutzrechte und ähnliche Rechte sowie Lizenzen</Label>
            <p className="text-sm">{record.fields.konzessionen_schutzrechte ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geschäfts- oder Firmenwert</Label>
            <p className="text-sm">{record.fields.geschaefts_firmenwert ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Aktivierte Entwicklungskosten</Label>
            <p className="text-sm">{record.fields.aktivierte_entwicklungskosten ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Immaterielle Vermögensgegenstände</Label>
            <p className="text-sm">{record.fields.summe_immat_av ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Grundstücke, grundstücksgleiche Rechte und Bauten</Label>
            <p className="text-sm">{record.fields.grundstuecke_bauten ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Finanzanlagen</Label>
            <p className="text-sm">{record.fields.summe_finanzanlagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Anlagevermögen</Label>
            <p className="text-sm">{record.fields.summe_anlagevermoegen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Roh-, Hilfs- und Betriebsstoffe</Label>
            <p className="text-sm">{record.fields.roh_hilfs_betriebsstoffe ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Unfertige Erzeugnisse und unfertige Leistungen</Label>
            <p className="text-sm">{record.fields.unfertige_erzeugnisse ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Fertige Erzeugnisse und Waren</Label>
            <p className="text-sm">{record.fields.fertige_erzeugnisse_waren ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geleistete Anzahlungen (Vorräte)</Label>
            <p className="text-sm">{record.fields.geleistete_anzahlungen_vorraete ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Vorräte</Label>
            <p className="text-sm">{record.fields.summe_vorraete ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Forderungen aus Lieferungen und Leistungen</Label>
            <p className="text-sm">{record.fields.forderungen_ll ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Forderungen gegen verbundene Unternehmen</Label>
            <p className="text-sm">{record.fields.forderungen_verbundene_unternehmen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Forderungen gegen Unternehmen mit Beteiligungsverhältnis</Label>
            <p className="text-sm">{record.fields.forderungen_beteiligungsunternehmen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Eingeforderte Einlagen auf das gezeichnete Kapital</Label>
            <p className="text-sm">{record.fields.eingeforderte_einlagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Sonstige Vermögensgegenstände</Label>
            <p className="text-sm">{record.fields.sonstige_vermoegensgegenstaende ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Forderungen und sonstige Vermögensgegenstände</Label>
            <p className="text-sm">{record.fields.summe_forderungen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Anteile an verbundenen Unternehmen (Umlaufvermögen)</Label>
            <p className="text-sm">{record.fields.anteile_verbundene_unternehmen_uv ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Eigene Anteile</Label>
            <p className="text-sm">{record.fields.eigene_anteile ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Sonstige Wertpapiere</Label>
            <p className="text-sm">{record.fields.sonstige_wertpapiere ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Wertpapiere (Umlaufvermögen)</Label>
            <p className="text-sm">{record.fields.summe_wertpapiere_uv ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kassenbestand</Label>
            <p className="text-sm">{record.fields.kassenbestand ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bundesbankguthaben</Label>
            <p className="text-sm">{record.fields.bundesbankguthaben ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Guthaben bei Kreditinstituten</Label>
            <p className="text-sm">{record.fields.guthaben_kreditinstitute ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Schecks</Label>
            <p className="text-sm">{record.fields.schecks ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Liquide Mittel</Label>
            <p className="text-sm">{record.fields.summe_liquide_mittel ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Aktive latente Steuern</Label>
            <p className="text-sm">{record.fields.aktive_latente_steuern ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Umlaufvermögen</Label>
            <p className="text-sm">{record.fields.summe_umlaufvermoegen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Disagio</Label>
            <p className="text-sm">{record.fields.disagio ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Andere Rechnungsabgrenzungsposten (Aktiva)</Label>
            <p className="text-sm">{record.fields.andere_rap_aktiva ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Nicht durch Eigenkapital gedeckter Fehlbetrag</Label>
            <p className="text-sm">{record.fields.nicht_gedeckter_fehlbetrag ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Aktiva</Label>
            <p className="text-sm">{record.fields.summe_aktiva ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Technische Anlagen und Maschinen</Label>
            <p className="text-sm">{record.fields.technische_anlagen_maschinen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Andere Anlagen, Betriebs- und Geschäftsausstattung</Label>
            <p className="text-sm">{record.fields.betriebs_geschaeftsausstattung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geleistete Anzahlungen und Anlagen im Bau</Label>
            <p className="text-sm">{record.fields.geleistete_anzahlungen_anlagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Summe Sachanlagen</Label>
            <p className="text-sm">{record.fields.summe_sachanlagen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Anteile an verbundenen Unternehmen</Label>
            <p className="text-sm">{record.fields.anteile_verbundene_unternehmen_av ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ausleihungen an verbundene Unternehmen</Label>
            <p className="text-sm">{record.fields.ausleihungen_verbundene_unternehmen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Beteiligungen</Label>
            <p className="text-sm">{record.fields.beteiligungen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ausleihungen an Unternehmen mit Beteiligungsverhältnis</Label>
            <p className="text-sm">{record.fields.ausleihungen_beteiligungsunternehmen ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Wertpapiere des Anlagevermögens</Label>
            <p className="text-sm">{record.fields.wertpapiere_av ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Sonstige Ausleihungen</Label>
            <p className="text-sm">{record.fields.sonstige_ausleihungen ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}