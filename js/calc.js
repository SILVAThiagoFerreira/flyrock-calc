// Cálculo puro (sem DOM). Entradas em SI: m, kg, kg/m³.
import { CONFIG } from './config.js';

const M = CONFIG.model;

/**
 * @param {object} v valores de entrada já convertidos para SI
 * @returns {object} resultados em SI (m) e razões adimensionais
 */
export function computeFlyrock(v) {
  const dIn = v.diameter / 0.0254;
  const collarBase =
    M.collarCoefficient * Math.pow(dIn, 2 / 3) * M.metresPerFoot * M.collarCalibration;

  const collarRange = Math.max(0, collarBase + v.collarAdj + v.elevationDiff);
  const faceRange = Math.max(
    0,
    collarBase * (v.stemming / v.minBurden) + v.faceAdj + v.elevationDiff,
  );
  const maxHeight = collarBase * M.heightRatio;
  const minSafeDistance = v.safetyFactor * collarRange;
  const compliant = minSafeDistance <= v.clearance;

  const cbrtMass = Math.cbrt(v.chargeMass);
  const scaledBurden = (v.safetyFactor * v.minBurden) / cbrtMass;
  const collarSDoB = ((v.stemming / v.minBurden) * v.chargeLength) / cbrtMass;

  const probability =
    collarRange > 0
      ? Math.exp(-Math.pow(v.exceedDistance / (M.probabilityScale * collarRange), 2))
      : 0;

  const impliedChargeMass =
    v.density * Math.PI * Math.pow(v.diameter / 2, 2) * v.chargeLength;

  return {
    collarRange,
    faceRange,
    maxHeight,
    minSafeDistance,
    compliant,
    scaledBurden,
    collarSDoB,
    probability,
    impliedChargeMass,
  };
}
