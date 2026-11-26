// Camada de interface: monta o formulário, lê/escreve campos, desenha o furo e exporta a regra.
import { CONFIG } from './config.js';
import { computeFlyrock } from './calc.js';
import { validate } from './validate.js';

const U = CONFIG.units;
const $ = (id) => document.getElementById(id);
const mobileQuery = window.matchMedia('(max-width: 800px)');

// Layout do painel. kind: 'in' entrada, 'out' saída somente leitura, 'check', 'text', 'badge'.
const LEFT = [
  { title: 'Safety Settings', rows: [
    { key: 'clearance', label: 'Clearance', kind: 'in', dim: 'length' },
    { key: 'safetyFactor', label: 'Safety Factor', kind: 'in', dim: null, span: true },
    { key: 'minBurden', label: 'Min. Burden', kind: 'in', dim: 'length' },
  ] },
  { title: 'Hole Properties', rows: [
    { key: 'diameter', label: 'Diameter', kind: 'in', dim: 'length' },
    { key: 'length', label: 'Length', kind: 'in', dim: 'length' },
    { key: 'stemming', label: 'Stemming', kind: 'in', dim: 'length' },
    { key: 'air', label: 'Air', kind: 'in', dim: 'length' },
    { key: 'hasAir', kind: 'check', label: 'Charge Has Air Section' },
  ] },
  { title: 'Charge Properties', rows: [
    { key: 'chargeLength', label: 'Charge Length', kind: 'in', dim: 'length' },
    { key: 'density', label: 'Density', kind: 'in', dim: 'density', preset: true },
    { key: 'chargeMass', label: 'Charge Wt.', kind: 'in', dim: 'mass' },
    { key: 'collarSDoB', label: 'Collar SDoB', kind: 'out', dim: null, span: true },
    { key: 'scaledBurden', label: 'Scaled Burden', kind: 'out', dim: null, span: true },
  ] },
];

const RIGHT = [
  { title: 'Flyrock Predictions', rows: [
    { key: 'algorithm', label: 'Algorithm', kind: 'text' },
    { key: 'collarRange', label: 'Collar Range', kind: 'out', dim: 'length' },
    { key: 'faceRange', label: 'Face Range', kind: 'out', dim: 'length' },
    { key: 'maxHeight', label: 'Maximum Height', kind: 'out', dim: 'length' },
    { key: 'minSafe', label: 'Min. Safe Distance', kind: 'out', dim: 'length' },
    { key: 'compliance', kind: 'badge' },
  ] },
  { title: 'Elevation Adjustment', rows: [
    { key: 'elevationDiff', label: 'Elevation Difference', kind: 'in', dim: 'length' },
    { key: 'collarAdj', label: 'Collar Range Adj.', kind: 'in', dim: 'length' },
    { key: 'faceAdj', label: 'Face Range Adj.', kind: 'in', dim: 'length' },
  ] },
  { title: 'Probability of Exceeding', rows: [
    { key: 'exceedDistance', label: 'Exceed Distance', kind: 'in', dim: 'length' },
    { key: 'probability', label: 'Probability From Collar', kind: 'out', dim: 'pct', span: true },
  ] },
];

const SPEC = {};
for (const sec of [...LEFT, ...RIGHT]) for (const row of sec.rows) if (row.key) SPEC[row.key] = row;

const state = {};   // key -> { raw: string, unit: string }
const els = {};     // key -> { input, unit }
const flags = { hasAir: CONFIG.inputs.hasAir };
let dragging = null;

// ---------- utilidades ----------
function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

function parseNum(raw) {
  if (typeof raw !== 'string') return NaN;
  const t = raw.trim().replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN;
  return Number(t);
}

function fmtRaw(x) {
  return String(Number(x.toFixed(4)));
}

function factor(dim, unit) {
  return U[dim][unit];
}

function readSI(key) {
  const spec = SPEC[key];
  const v = parseNum(state[key].raw);
  if (!Number.isFinite(v)) return NaN;
  return spec.dim ? v * factor(spec.dim, state[key].unit) : v;
}

function setSI(key, si) {
  const spec = SPEC[key];
  state[key].raw = fmtRaw(si / factor(spec.dim, state[key].unit));
  els[key].input.value = state[key].raw;
}

function fmtLength(m) {
  const a = Math.abs(m);
  if (a >= 100) return m.toFixed(0);
  if (a >= 10) return m.toFixed(1);
  return m.toFixed(2);
}

function fmtRatio(x) {
  return x.toFixed(3);
}

function fmtPct(p) {
  const pct = p * 100;
  return pct >= 1 ? `${pct.toFixed(0)}%` : `${pct.toFixed(1)}%`;
}

// ---------- construção do formulário ----------
function unitSelect(key, dim) {
  const sel = h('select', { class: 'unit', id: `u-${key}`, 'aria-label': `${SPEC[key].label} unit` });
  for (const name of Object.keys(U[dim])) sel.append(new Option(name, name));
  sel.value = state[key].unit;
  sel.addEventListener('change', () => onUnitChange(key, sel.value));
  return sel;
}

function onUnitChange(key, newUnit) {
  const spec = SPEC[key];
  if (spec.kind === 'in') {
    const oldF = factor(spec.dim, state[key].unit);
    const newF = factor(spec.dim, newUnit);
    const v = parseNum(state[key].raw);
    if (Number.isFinite(v)) {
      state[key].raw = fmtRaw((v * oldF) / newF);
      els[key].input.value = state[key].raw;
    }
  }
  state[key].unit = newUnit;
  recalc();
}

function buildRow(spec) {
  const { key, label, kind } = spec;

  if (kind === 'check') {
    const cb = h('input', { type: 'checkbox', id: 'f-hasAir', class: 'cb' });
    cb.checked = flags.hasAir;
    cb.addEventListener('change', () => {
      flags.hasAir = cb.checked;
      autoFillCharge();
      recalc();
    });
    return h('div', { class: 'row check' },
      cb,
      h('label', { class: 'check-label', for: 'f-hasAir' },
        h('span', { class: 'box' }), h('span', { text: label })));
  }

  if (kind === 'badge') {
    return h('div', { class: 'badge neutral', id: 'badge', role: 'status', text: 'Check inputs' });
  }

  if (kind === 'text') {
    return h('div', { class: 'row span-all' },
      h('label', { class: 'lab', for: 'o-algorithm', text: label }),
      h('span', { class: 'plain', id: 'o-algorithm', text: CONFIG.algorithm }));
  }

  const labelEl = h('label', { class: 'lab', for: `${kind === 'in' ? 'f' : 'o'}-${key}`, text: label });
  const row = h('div', { class: 'row' }, labelEl);

  if (kind === 'in') {
    const input = h('input', {
      class: 'field', id: `f-${key}`, type: 'text', inputmode: 'decimal', autocomplete: 'off',
    });
    input.value = state[key].raw;
    input.addEventListener('input', () => {
      state[key].raw = input.value;
      if (AUTO_KEYS.includes(key)) autoFillCharge();
      recalc();
    });
    els[key] = { input };

    if (row_isSpan(row_spec(key))) {
      row.classList.add('span-rest');
      row.append(h('div', { class: 'ctl span-2' }, input));
      return row;
    }

    if (row_spec(key).preset) {
      const wrap = h('div', { class: 'ctl dd-wrap' }, input);
      const btn = h('button', { type: 'button', class: 'dd-btn', 'aria-label': 'Density presets', text: '▾' });
      const menu = h('ul', { class: 'dd-menu', hidden: '' });
      for (const p of CONFIG.densityPresets) {
        const li = h('li', { text: p.label });
        li.addEventListener('click', () => {
          const unit = state[key].unit;
          const value = (p.value * factor('density', 'g/cc')) / factor('density', unit);
          state[key].raw = fmtRaw(value);
          input.value = state[key].raw;
          menu.hidden = true;
          recalc();
        });
        menu.append(li);
      }
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.hidden = !menu.hidden;
      });
      document.addEventListener('click', () => { menu.hidden = true; });
      wrap.append(btn, menu);
      row.append(wrap);
    } else {
      row.append(h('div', { class: 'ctl' }, input));
    }

    const u = unitSelect(key, row_spec(key).dim);
    els[key].unit = u;
    row.append(u);
    return row;
  }

  // kind === 'out'
  const out = h('input', { class: 'field ro', id: `o-${key}`, type: 'text', readonly: '', tabindex: '-1' });
  out.value = '—';
  els[key] = { input: out };
  if (row_spec(key).span || !row_spec(key).dim) {
    row.classList.add('span-rest');
    if (key === 'probability') row.classList.add('wide-label');
    if (key === 'collarSDoB' || key === 'scaledBurden') row.classList.add('indent');
    row.append(h('div', { class: 'ctl span-2' }, out));
    return row;
  }
  row.append(h('div', { class: 'ctl' }, out));
  const u = unitSelect(key, row_spec(key).dim);
  els[key].unit = u;
  row.append(u);
  return row;
}

function row_spec(key) { return SPEC[key]; }
function row_isSpan(spec) { return Boolean(spec.span) && spec.kind === 'in'; }

function buildSection(sec) {
  return h('section', { class: 'sec' },
    h('h3', { text: sec.title }),
    ...sec.rows.map(buildRow));
}

function initState() {
  for (const [key, spec] of Object.entries(CONFIG.inputs)) {
    if (typeof spec === 'object') state[key] = { raw: String(spec.value), unit: spec.unit };
  }
  for (const key of Object.keys(SPEC)) {
    if (!state[key] && SPEC[key].kind === 'out') {
      state[key] = { raw: '', unit: CONFIG.outputUnit };
    }
  }
  // Safety Factor não tem unidade.
  state.safetyFactor.unit = null;
}

// ---------- cálculo e saída ----------
function collectSI() {
  return {
    clearance: readSI('clearance'),
    safetyFactor: readSI('safetyFactor'),
    minBurden: readSI('minBurden'),
    diameter: readSI('diameter'),
    length: readSI('length'),
    stemming: readSI('stemming'),
    air: readSI('air'),
    hasAir: flags.hasAir,
    chargeLength: readSI('chargeLength'),
    density: readSI('density'),
    chargeMass: readSI('chargeMass'),
    elevationDiff: readSI('elevationDiff'),
    collarAdj: readSI('collarAdj'),
    faceAdj: readSI('faceAdj'),
    exceedDistance: readSI('exceedDistance'),
  };
}

function setOut(key, text) {
  els[key].input.value = text;
}

function writeOutLength(key, m) {
  const unit = state[key].unit;
  setOut(key, fmtLength(m / factor('length', unit)));
}

function recalc() {
  const si = collectSI();
  const { issues, warnings } = validate(si);

  for (const key of Object.keys(els)) {
    const bad = issues.some((i) => i.field === key);
    els[key].input.classList.toggle('invalid', bad);
  }

  const msgs = $('msgs');
  msgs.replaceChildren(
    ...issues.map((i) => h('div', { class: 'msg err', text: i.message })),
    ...warnings.map((w) => h('div', { class: 'msg warn', text: w.message })),
  );

  let res = null;
  if (issues.length === 0) {
    res = computeFlyrock(si);
    if (!(res.collarRange > 0)) {
      msgs.append(h('div', { class: 'msg err', text: 'Collar Range is not positive. Check the Collar Range Adj. value.' }));
      res = null;
    }
  }

  if (res) {
    writeOutLength('collarRange', res.collarRange);
    writeOutLength('faceRange', res.faceRange);
    writeOutLength('maxHeight', res.maxHeight);
    writeOutLength('minSafe', res.minSafeDistance);
    setOut('collarSDoB', fmtRatio(res.collarSDoB));
    setOut('scaledBurden', fmtRatio(res.scaledBurden));
    setOut('probability', fmtPct(res.probability));
  } else {
    for (const key of ['collarRange', 'faceRange', 'maxHeight', 'minSafe', 'collarSDoB', 'scaledBurden', 'probability']) {
      setOut(key, '—');
    }
  }

  const badge = $('badge');
  if (res) {
    badge.className = res.compliant ? 'badge ok' : 'badge bad';
    badge.textContent = res.compliant ? 'Compliant' : 'Not Compliant';
  } else {
    badge.className = 'badge neutral';
    badge.textContent = 'Check inputs';
  }
  $('btnRule').disabled = !res;
  drawHole(si);
  return res;
}

// ---------- desenho do furo ----------
function clamp(x, lo, hi) {
  return Math.min(Math.max(x, lo), hi);
}

function drawHole(si) {
  const bar = $('bar');
  const L = si.length;
  const ok = Number.isFinite(L) && L > 0;
  const T = ok ? clamp(si.stemming || 0, 0, L) : 0;
  const A = ok && si.hasAir ? clamp(si.air || 0, 0, L) : 0;
  const C = ok ? clamp(si.chargeLength || 0, 0, L) : 0;
  const t = ok ? T / L : 0;
  const a = ok ? A / L : 0;
  const c = ok ? C / L : 0;
  const g = Math.max(0, 1 - t - a - c);

  bar.style.setProperty('--t', `${t * 100}%`);
  bar.style.setProperty('--a', `${a * 100}%`);
  bar.style.setProperty('--c', `${c * 100}%`);
  bar.style.setProperty('--g', `${g * 100}%`);
  bar.style.setProperty('--hs', `${t * 100}%`);
  bar.style.setProperty('--ha', `${(t + a) * 100}%`);

  $('segAir').hidden = !si.hasAir;
  $('hAir').hidden = !si.hasAir;
  $('lblStem').textContent = ok ? `${T.toFixed(T % 1 ? 1 : 0)} m` : '';
  $('lblCharge').textContent = ok ? `${C.toFixed(C % 1 ? 1 : 0)} m` : '';
  $('lblAir').textContent = ok && si.hasAir ? `${A.toFixed(A % 1 ? 1 : 0)} m` : '';
  $('lblAir').hidden = !(si.hasAir && a > 0.06);
  $('lblStem').hidden = !(t > 0.06);
  $('lblCharge').hidden = !(c > 0.06);
}

// Campos que mudam a carga: ao alterar, a carga ocupa o restante do furo (Length − Stemming − Air)
// e o peso passa a ser densidade × volume da carga.
const AUTO_KEYS = ['length', 'stemming', 'air'];

function autoFillCharge() {
  const L = readSI('length');
  const T = readSI('stemming');
  const A = flags.hasAir ? readSI('air') : 0;
  if (![L, T, A].every(Number.isFinite)) return;
  const C = L - T - A;
  if (!(C > 0)) return;
  const before = parseNum(state.chargeLength.raw) * factor('length', state.chargeLength.unit);
  setSI('chargeLength', C);
  if (Math.abs(before - C) < 1e-9) return; // carga não mudou: mantém o peso digitado
  const d = readSI('diameter');
  const rho = readSI('density');
  if (Number.isFinite(d) && d > 0 && Number.isFinite(rho) && rho > 0) {
    const kg = rho * Math.PI * Math.pow(d / 2, 2) * C;
    const f = factor('mass', state.chargeMass.unit);
    state.chargeMass.raw = String(Number((kg / f).toFixed(1)));
    els.chargeMass.input.value = state.chargeMass.raw;
  }
}

function moveHandle(e, which) {
  const si = collectSI();
  const L = si.length;
  if (!(L > 0) || !Number.isFinite(si.stemming)) return;
  const bar = $('bar');
  const r = bar.getBoundingClientRect();
  const frac = mobileQuery.matches
    ? (e.clientX - r.left) / r.width
    : (e.clientY - r.top) / r.height;
  const m = clamp(frac, 0, 1) * L;
  const A = si.hasAir && Number.isFinite(si.air) ? si.air : 0;
  if (which === 'stem') {
    setSI('stemming', clamp(m, 0, Math.max(0, L - A)));
  } else {
    setSI('air', clamp(m - si.stemming, 0, Math.max(0, L - si.stemming)));
  }
  autoFillCharge();
  recalc();
}

function wireHandles() {
  for (const [id, which] of [['hStem', 'stem'], ['hAir', 'air']]) {
    const hd = $(id);
    hd.addEventListener('pointerdown', (e) => {
      dragging = which;
      hd.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    hd.addEventListener('pointermove', (e) => {
      if (dragging === which) moveHandle(e, which);
    });
    const stop = () => { dragging = null; };
    hd.addEventListener('pointerup', stop);
    hd.addEventListener('pointercancel', stop);
    hd.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.5 : 0.05;
      const dir = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      const si = collectSI();
      if (!Number.isFinite(si.stemming)) return;
      if (which === 'stem') {
        setSI('stemming', Math.max(0, si.stemming + dir * step));
      } else {
        setSI('air', Math.max(0, si.air + dir * step));
      }
      autoFillCharge();
      recalc();
    });
  }
}

// ---------- exportar regra ----------
function exportRule() {
  const res = recalc();
  if (!res) return;
  const si = collectSI();
  const stamp = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const name = `flyrock-charge-rule_${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}.json`;
  const doc = {
    application: CONFIG.appName,
    algorithm: CONFIG.algorithm,
    generatedAt: stamp.toISOString(),
    units: 'SI (m, kg, kg/m³) in inputs and outputs',
    inputs: {
      clearance_m: si.clearance,
      safetyFactor: si.safetyFactor,
      minBurden_m: si.minBurden,
      diameter_m: si.diameter,
      length_m: si.length,
      stemming_m: si.stemming,
      air_m: si.hasAir ? si.air : 0,
      hasAirSection: si.hasAir,
      chargeLength_m: si.chargeLength,
      density_kgm3: si.density,
      chargeMass_kg: si.chargeMass,
      elevationDifference_m: si.elevationDiff,
      collarRangeAdj_m: si.collarAdj,
      faceRangeAdj_m: si.faceAdj,
      exceedDistance_m: si.exceedDistance,
    },
    outputs: {
      collarRange_m: res.collarRange,
      faceRange_m: res.faceRange,
      maxHeight_m: res.maxHeight,
      minSafeDistance_m: res.minSafeDistance,
      compliant: res.compliant,
      collarSDoB: res.collarSDoB,
      scaledBurden: res.scaledBurden,
      probabilityFromCollar: res.probability,
      impliedChargeMass_kg: res.impliedChargeMass,
    },
  };
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- arranque ----------
function init() {
  initState();

  const left = $('colLeft');
  const right = $('colRight');
  left.replaceChildren(...LEFT.map(buildSection));
  right.replaceChildren(...RIGHT.map(buildSection));

  $('btnRule').addEventListener('click', exportRule);
  wireHandles();
  recalc();
}

init();
