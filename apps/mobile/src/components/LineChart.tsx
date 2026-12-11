import { useMemo, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, View } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Path, Circle, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/lib/theme';

export interface Point {
  label: string; // shown under the axis, e.g. "12 Nov"
  value: number;
}

const BRAND = '#D92D20';
const H = 220;
const PAD = { top: 14, right: 12, bottom: 26, left: 44 };

/** Rounds the top of the scale up to a tidy number: 1 380 -> 1 500 */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function compact(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${+(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n * 10) / 10);
}

/** A smooth "wave" through the points (Catmull-Rom turned into bezier curves), never dipping below zero. */
function smoothPath(pts: { x: number; y: number }[], floorY: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = Math.min(floorY, p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = Math.min(floorY, p2.y - (p3.y - p1.y) / 6);
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

export default function LineChart({
  data,
  selected,
  onSelect,
}: {
  data: Point[];
  selected: number | null;
  onSelect: (index: number | null) => void;
}) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const geo = useMemo(() => {
    const innerW = Math.max(0, width - PAD.left - PAD.right);
    const innerH = H - PAD.top - PAD.bottom;
    const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
    const x = (i: number) => PAD.left + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
    const pts = data.map((d, i) => ({ x: x(i), y: y(d.value) }));
    const floorY = PAD.top + innerH;
    const line = smoothPath(pts, floorY);
    const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x},${floorY} L${pts[0].x},${floorY} Z` : '';
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ v: max * t, y: y(max * t) }));
    // a handful of x labels, always including the first and last day
    const every = Math.max(1, Math.ceil(data.length / 5));
    const xLabels = data.map((d, i) => ({ i, label: d.label })).filter(({ i }) => i % every === 0 || i === data.length - 1);
    return { innerW, pts, line, area, ticks, floorY, xLabels };
  }, [data, width]);

  function touch(e: GestureResponderEvent) {
    if (data.length === 0 || geo.innerW === 0) return;
    const rel = (e.nativeEvent.locationX - PAD.left) / geo.innerW;
    const i = Math.round(rel * (data.length - 1));
    onSelect(Math.min(data.length - 1, Math.max(0, i)));
  }

  const sel = selected != null ? geo.pts[selected] : null;

  return (
    <View onLayout={onLayout} onStartShouldSetResponder={() => true} onResponderGrant={touch} onResponderMove={touch}>
      {width > 0 ? (
        <Svg width={width} height={H}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={BRAND} stopOpacity={0.28} />
              <Stop offset="1" stopColor={BRAND} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>

          {geo.ticks.map((t, i) => (
            <G key={i}>
              <Line x1={PAD.left} x2={width - PAD.right} y1={t.y} y2={t.y} stroke={c.border} strokeWidth={1} />
              <SvgText x={PAD.left - 6} y={t.y + 4} fontSize={10} fill={c.muted} textAnchor="end">
                {compact(t.v)}
              </SvgText>
            </G>
          ))}

          {geo.area ? <Path d={geo.area} fill="url(#fill)" /> : null}
          <Path d={geo.line} fill="none" stroke={BRAND} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          {data.length === 1 ? <Circle cx={geo.pts[0].x} cy={geo.pts[0].y} r={4} fill={BRAND} /> : null}

          {geo.xLabels.map(({ i, label }) => (
            <SvgText
              key={i}
              x={geo.pts[i].x}
              y={H - 8}
              fontSize={10}
              fill={c.muted}
              textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
            >
              {label}
            </SvgText>
          ))}

          {sel && selected != null ? (
            <G>
              <Line x1={sel.x} x2={sel.x} y1={PAD.top} y2={geo.floorY} stroke={c.placeholder} strokeWidth={1} strokeDasharray="3,3" />
              <Circle cx={sel.x} cy={sel.y} r={5} fill={c.surface} stroke={BRAND} strokeWidth={2.5} />
            </G>
          ) : null}
        </Svg>
      ) : (
        <View style={{ height: H }} />
      )}
    </View>
  );
}
