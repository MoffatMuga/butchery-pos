import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T } from '@/components/ui';
import { useTheme } from '@/lib/theme';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const p2 = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number) => `${y}-${p2(m + 1)}-${p2(d)}`;

/**
 * A month calendar where you tap the first day and then the last day. Tapping again starts a new range.
 * Days are plain YYYY-MM-DD text, the shop's own calendar days, and days after `max` cannot be picked.
 */
export default function RangeCalendar({
  from,
  to,
  max,
  onChange,
}: {
  from: string;
  to: string;
  max: string;
  onChange: (from: string, to: string) => void;
}) {
  const { c } = useTheme();
  const start = new Date(`${to || max}T00:00:00Z`);
  const [year, setYear] = useState(start.getUTCFullYear());
  const [month, setMonth] = useState(start.getUTCMonth());
  const [picking, setPicking] = useState(false); // true after the first tap, waiting for the last day

  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const maxY = Number(max.slice(0, 4));
  const maxM = Number(max.slice(5, 7)) - 1;
  const atMax = year > maxY || (year === maxY && month >= maxM);

  function shift(by: number) {
    const d = new Date(Date.UTC(year, month + by, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
  }

  function tap(day: number) {
    const k = key(year, month, day);
    if (k > max) return;
    if (!picking) {
      onChange(k, k);
      setPicking(true);
    } else {
      onChange(k < from ? k : from, k < from ? from : k);
      setPicking(false);
    }
  }

  return (
    <View>
      <View className="flex-row items-center justify-between mb-2">
        <Pressable onPress={() => shift(-1)} className="h-10 w-10 rounded-full items-center justify-center active:bg-stone-100" accessibilityLabel="Previous month">
          <Ionicons name="chevron-back" size={22} color={c.icon} />
        </Pressable>
        <T weight="semibold" className="text-base">
          {MONTHS[month]} {year}
        </T>
        <Pressable onPress={() => !atMax && shift(1)} className={`h-10 w-10 rounded-full items-center justify-center ${atMax ? 'opacity-30' : 'active:bg-stone-100'}`} accessibilityLabel="Next month">
          <Ionicons name="chevron-forward" size={22} color={c.icon} />
        </Pressable>
      </View>
      <View className="flex-row">
        {DOW.map((d, i) => (
          <View key={i} className="flex-1 items-center py-1">
            <T className="text-xs text-stone-400">{d}</T>
          </View>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} className="flex-row">
          {cells.slice(row * 7, row * 7 + 7).map((day, i) => {
            if (day === null) return <View key={i} className="flex-1" style={{ height: 42 }} />;
            const k = key(year, month, day);
            const disabled = k > max;
            const isEdge = k === from || k === to;
            const inside = k > from && k < to;
            return (
              <Pressable key={i} onPress={() => tap(day)} disabled={disabled} className="flex-1 items-center justify-center" style={{ height: 42 }}>
                <View
                  className={`items-center justify-center ${inside ? 'bg-brand-100' : ''}`}
                  style={{ width: '100%', height: 34, borderTopLeftRadius: k === from ? 17 : 0, borderBottomLeftRadius: k === from ? 17 : 0, borderTopRightRadius: k === to ? 17 : 0, borderBottomRightRadius: k === to ? 17 : 0, backgroundColor: isEdge ? '#D92D20' : undefined }}
                >
                  <T weight={isEdge ? 'bold' : 'regular'} className={`text-sm ${isEdge ? 'text-white' : disabled ? 'text-stone-300' : 'text-ink'}`}>
                    {day}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <T className="text-xs text-stone-500 mt-2 text-center">{picking ? 'Now tap the last day' : 'Tap the first day, then the last day'}</T>
    </View>
  );
}
