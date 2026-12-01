import { useEffect, useState } from 'react';
import { kvGet } from '@/lib/db';
import { useSession } from '@/lib/session';

/** Laundry shops do not track stock, so every stock screen and warning is hidden for them. True until the phone has heard otherwise. */
export function useTracksStock(): boolean {
  const { dataVersion } = useSession();
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    kvGet('tracks_stock').then((v) => setTracks(v !== '0'));
  }, [dataVersion]);
  return tracks;
}
