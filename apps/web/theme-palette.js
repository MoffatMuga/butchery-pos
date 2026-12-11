// One palette for light and dark, used by tailwind.config.js and written into globals.css.
// (mobile/theme-palette.js is a copy of this file, so the app and the website match.)
const tw = require('tailwindcss/colors');

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
const BG = hex('#0B0F17');

const brand = {
  50: '#FEF3F2', 100: '#FEE4E2', 200: '#FECDCA', 300: '#FDA29B', 400: '#F97066',
  500: '#F04438', 600: '#D92D20', 700: '#B42318', 800: '#912018', 900: '#7A271A',
};
const brandDark = {
  50: '#3B1512', 100: '#4C1A15', 200: '#6E241D', 300: '#9C352B', 400: '#F97066',
  500: '#F04438', 600: '#D92D20', 700: '#FF8F85', 800: '#FDB1AA', 900: '#FECDCA',
};

// light mode: warm greys. dark mode: deep navy-slate, so the red accents stand out
const stone = {
  50: '#FAFAF9', 100: '#F5F5F4', 200: '#E7E5E4', 300: '#D6D3D1', 400: '#A8A29E',
  500: '#78716C', 600: '#57534E', 700: '#44403C', 800: '#292524', 900: '#1C1917',
};
const stoneDark = {
  50: '#0F1520', 100: '#1A2230', 200: '#263040', 300: '#364254', 400: '#6B7788',
  500: '#94A0B2', 600: '#B4BECC', 700: '#CDD5E0', 800: '#E2E8F0', 900: '#F1F5F9',
};

// tinted families (status colours): soft tints become deep tints, dark text becomes light text
function tintedDark(f) {
  const base = hex(f[600]);
  const o = { 400: f[400], 500: f[500], 600: f[600] };
  o[50] = mix(BG, base, 0.16); o[100] = mix(BG, base, 0.24); o[200] = mix(BG, base, 0.36);
  o[300] = mix(BG, base, 0.55);
  o[700] = hex(f[300]); o[800] = hex(f[200]); o[900] = hex(f[100]);
  return o;
}
const toHex = (c) => (Array.isArray(c) ? '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('') : c);

const families = {
  brand: [brand, brandDark],
  stone: [stone, stoneDark],
  red: [tw.red, tintedDark(tw.red)],
  amber: [tw.amber, tintedDark(tw.amber)],
  green: [tw.green, tintedDark(tw.green)],
  emerald: [tw.emerald, tintedDark(tw.emerald)],
  sky: [tw.sky, tintedDark(tw.sky)],
};
const singles = {
  surface: ['#FFFFFF', '#111827'],
  paper: ['#FAF7F5', '#0B0F17'],
  ink: ['#1C1917', '#F1F5F9'],
};

const light = {};
const dark = {};
for (const [name, [l, d]] of Object.entries(families)) {
  for (const s of SHADES) {
    light[`--c-${name}-${s}`] = hex(toHex(l[s])).join(' ');
    dark[`--c-${name}-${s}`] = hex(toHex(d[s])).join(' ');
  }
}
for (const [name, [l, d]] of Object.entries(singles)) {
  light[`--c-${name}`] = hex(l).join(' ');
  dark[`--c-${name}`] = hex(d).join(' ');
}

const ref = (v) => `rgb(var(${v}) / <alpha-value>)`;
const colors = {};
for (const name of Object.keys(families)) {
  colors[name] = {};
  for (const s of SHADES) colors[name][s] = ref(`--c-${name}-${s}`);
}
for (const name of Object.keys(singles)) colors[name] = ref(`--c-${name}`);

const block = (sel, vars) => `${sel} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`;
module.exports = { colors, light, dark, block };
