// Validação das entradas (SI). Nada é corrigido em silêncio: erros bloqueiam o cálculo.
import { CONFIG } from './config.js';

const isNum = (x) => Number.isFinite(x);

/**
 * @returns {{issues: {field: string, message: string}[], warnings: {field: string, message: string}[]}}
 */
export function validate(v) {
  const issues = [];
  const warnings = [];
  const need = (ok, field, message) => {
    if (!ok) issues.push({ field, message });
  };

  need(isNum(v.clearance) && v.clearance > 0, 'clearance', 'Clearance must be a number greater than 0.');
  need(isNum(v.safetyFactor) && v.safetyFactor > 0, 'safetyFactor', 'Safety Factor must be a number greater than 0.');
  need(isNum(v.minBurden) && v.minBurden > 0, 'minBurden', 'Min. Burden must be a number greater than 0.');
  need(isNum(v.diameter) && v.diameter > 0, 'diameter', 'Diameter must be a number greater than 0.');
  need(isNum(v.length) && v.length > 0, 'length', 'Length must be a number greater than 0.');
  need(isNum(v.stemming) && v.stemming >= 0, 'stemming', 'Stemming must be a number of 0 or more.');
  if (v.hasAir) {
    need(isNum(v.air) && v.air >= 0, 'air', 'Air must be a number of 0 or more.');
  }
  need(isNum(v.chargeLength) && v.chargeLength > 0, 'chargeLength', 'Charge Length must be a number greater than 0.');
  need(isNum(v.density) && v.density > 0, 'density', 'Density must be a number greater than 0.');
  need(isNum(v.chargeMass) && v.chargeMass > 0, 'chargeMass', 'Charge Wt. must be a number greater than 0.');
  need(isNum(v.elevationDiff), 'elevationDiff', 'Elevation Difference must be a number.');
  need(isNum(v.collarAdj), 'collarAdj', 'Collar Range Adj. must be a number.');
  need(isNum(v.faceAdj), 'faceAdj', 'Face Range Adj. must be a number.');
  need(isNum(v.exceedDistance) && v.exceedDistance >= 0, 'exceedDistance', 'Exceed Distance must be 0 or more.');

  if (issues.length === 0) {
    const air = v.hasAir ? v.air : 0;
    if (v.stemming + air + v.chargeLength > v.length + 1e-9) {
      issues.push({
        field: 'chargeLength',
        message: 'Stemming + air + charge length exceed the hole length.',
      });
    }

    const implied = v.density * Math.PI * Math.pow(v.diameter / 2, 2) * v.chargeLength;
    const deviation = Math.abs(implied - v.chargeMass) / v.chargeMass;
    if (deviation > CONFIG.model.chargeMassTolerance) {
      warnings.push({
        field: 'chargeMass',
        message: `Charge Wt. differs from density × hole volume (${implied.toFixed(1)} kg) by ${(deviation * 100).toFixed(1)}%.`,
      });
    }
  }

  return { issues, warnings };
}
