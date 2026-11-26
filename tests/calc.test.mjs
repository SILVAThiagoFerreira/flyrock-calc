// Testes do cálculo e da validação. Rodar: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeFlyrock } from '../js/calc.js';
import { validate } from '../js/validate.js';

// Exemplo da tela de referência, em SI.
const example = {
  clearance: 500,
  safetyFactor: 2,
  minBurden: 2.93,
  diameter: 0.127,
  length: 10,
  stemming: 2,
  air: 0.8,
  hasAir: true,
  chargeLength: 7.2,
  density: 1150,
  chargeMass: 105,
  elevationDiff: 0,
  collarAdj: 0,
  faceAdj: 0,
  exceedDistance: 100,
};

const close = (actual, expected, tol, label) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${label}: got ${actual}, expected ${expected} ± ${tol}`);

test('reproduces the reference screen (display rounding)', () => {
  const r = computeFlyrock(example);
  assert.equal(Math.round(r.collarRange), 224, 'Collar Range');
  assert.equal(Math.round(r.faceRange), 153, 'Face Range');
  assert.equal(Math.round(r.maxHeight), 147, 'Maximum Height');
  assert.equal(Math.round(r.minSafeDistance), 449, 'Min. Safe Distance');
  assert.equal(r.compliant, true, 'Compliant');
  assert.equal(Math.round(r.probability * 100), 2, 'Probability From Collar');
  close(r.scaledBurden, 1.243, 0.0015, 'Scaled Burden');
  close(r.collarSDoB, 1.042, 0.0015, 'Collar SDoB');
});

test('compliance flips when safe distance exceeds clearance', () => {
  const r = computeFlyrock({ ...example, clearance: 400 });
  assert.equal(r.compliant, false);
});

test('probability falls as exceed distance grows', () => {
  const near = computeFlyrock({ ...example, exceedDistance: 50 }).probability;
  const far = computeFlyrock({ ...example, exceedDistance: 300 }).probability;
  assert.ok(near > far, `expected ${near} > ${far}`);
});

test('elevation adjustments shift the ranges', () => {
  const base = computeFlyrock(example);
  const up = computeFlyrock({ ...example, elevationDiff: 10 });
  close(up.collarRange - base.collarRange, 10, 1e-9, 'collar shift');
  close(up.faceRange - base.faceRange, 10, 1e-9, 'face shift');
});

test('validation rejects geometry that does not fit the hole', () => {
  const { issues } = validate({ ...example, chargeLength: 9 });
  assert.ok(issues.some((i) => i.field === 'chargeLength'));
});

test('validation rejects non-numeric and non-positive inputs without silent fallback', () => {
  const { issues } = validate({ ...example, diameter: NaN, clearance: 0 });
  assert.ok(issues.some((i) => i.field === 'diameter'));
  assert.ok(issues.some((i) => i.field === 'clearance'));
});

test('warns when charge weight disagrees with density × hole volume', () => {
  const { issues, warnings } = validate({ ...example, chargeMass: 150 });
  assert.equal(issues.length, 0);
  assert.ok(warnings.some((w) => w.field === 'chargeMass'));
});

test('example inputs pass validation without warnings', () => {
  const { issues, warnings } = validate(example);
  assert.equal(issues.length, 0);
  assert.equal(warnings.length, 0);
});
