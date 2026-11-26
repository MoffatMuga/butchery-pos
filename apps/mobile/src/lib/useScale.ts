import { useEffect, useState } from 'react';
import { getScale, Scale, ScaleReading } from './scale';

/** Live weight from whichever scale is plugged in (today: the simulator). */
export function useScale(): { scale: Scale; reading: ScaleReading } {
  const scale = getScale();
  const [reading, setReading] = useState<ScaleReading>(scale.getReading());
  useEffect(() => scale.subscribe(setReading), [scale]);
  return { scale, reading };
}
