import type { EnrichedAktivaErfassung, EnrichedPassivaErfassung } from '@/types/enriched';
import type { AktivaErfassung, PassivaErfassung, Unternehmensstammdaten } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface AktivaErfassungMaps {
  unternehmensstammdatenMap: Map<string, Unternehmensstammdaten>;
}

export function enrichAktivaErfassung(
  aktivaErfassung: AktivaErfassung[],
  maps: AktivaErfassungMaps
): EnrichedAktivaErfassung[] {
  return aktivaErfassung.map(r => ({
    ...r,
    unternehmenName: resolveDisplay(r.fields.unternehmen, maps.unternehmensstammdatenMap, 'unternehmensname'),
  }));
}

interface PassivaErfassungMaps {
  unternehmensstammdatenMap: Map<string, Unternehmensstammdaten>;
}

export function enrichPassivaErfassung(
  passivaErfassung: PassivaErfassung[],
  maps: PassivaErfassungMaps
): EnrichedPassivaErfassung[] {
  return passivaErfassung.map(r => ({
    ...r,
    unternehmenName: resolveDisplay(r.fields.unternehmen, maps.unternehmensstammdatenMap, 'unternehmensname'),
  }));
}
