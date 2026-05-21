import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Unternehmensstammdaten, AktivaErfassung, PassivaErfassung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [unternehmensstammdaten, setUnternehmensstammdaten] = useState<Unternehmensstammdaten[]>([]);
  const [aktivaErfassung, setAktivaErfassung] = useState<AktivaErfassung[]>([]);
  const [passivaErfassung, setPassivaErfassung] = useState<PassivaErfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [unternehmensstammdatenData, aktivaErfassungData, passivaErfassungData] = await Promise.all([
        LivingAppsService.getUnternehmensstammdaten(),
        LivingAppsService.getAktivaErfassung(),
        LivingAppsService.getPassivaErfassung(),
      ]);
      setUnternehmensstammdaten(unternehmensstammdatenData);
      setAktivaErfassung(aktivaErfassungData);
      setPassivaErfassung(passivaErfassungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [unternehmensstammdatenData, aktivaErfassungData, passivaErfassungData] = await Promise.all([
          LivingAppsService.getUnternehmensstammdaten(),
          LivingAppsService.getAktivaErfassung(),
          LivingAppsService.getPassivaErfassung(),
        ]);
        setUnternehmensstammdaten(unternehmensstammdatenData);
        setAktivaErfassung(aktivaErfassungData);
        setPassivaErfassung(passivaErfassungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const unternehmensstammdatenMap = useMemo(() => {
    const m = new Map<string, Unternehmensstammdaten>();
    unternehmensstammdaten.forEach(r => m.set(r.record_id, r));
    return m;
  }, [unternehmensstammdaten]);

  return { unternehmensstammdaten, setUnternehmensstammdaten, aktivaErfassung, setAktivaErfassung, passivaErfassung, setPassivaErfassung, loading, error, fetchAll, unternehmensstammdatenMap };
}