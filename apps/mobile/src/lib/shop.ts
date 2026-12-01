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

/** Laundry and gas are sold only by the scale reading, so the "by amount" option is hidden for them. */
export function useWeighOnly(): boolean {
  const { dataVersion } = useSession();
  const [only, setOnly] = useState(false);
  useEffect(() => {
    kvGet('weigh_only').then((v) => setOnly(v === '1'));
  }, [dataVersion]);
  return only;
}
