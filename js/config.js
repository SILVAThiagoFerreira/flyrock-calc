// Configuração do Flyrock Calc.
// Constantes de modelo, unidades, valores iniciais e presets ficam aqui (nada hardcoded na lógica).

export const CONFIG = {
  appName: 'Flyrock Calc',
  algorithm: 'Stemmed Hole',

  // Valores iniciais exibidos (mesmo exemplo da tela de referência).
  inputs: {
    clearance: { value: 500, unit: 'Metres' },
    safetyFactor: { value: 2, unit: null },
    minBurden: { value: 2.93, unit: 'Metres' },
    diameter: { value: 127, unit: 'Millimetres' },
    length: { value: 10, unit: 'Metres' },
    stemming: { value: 2, unit: 'Metres' },
    air: { value: 0.8, unit: 'Metres' },
    hasAir: true,
    chargeLength: { value: 7.2, unit: 'Metres' },
    density: { value: 1.15, unit: 'g/cc' },
    chargeMass: { value: 105, unit: 'Kilograms' },
    elevationDiff: { value: 0, unit: 'Metres' },
    collarAdj: { value: 0, unit: 'Metres' },
    faceAdj: { value: 0, unit: 'Metres' },
    exceedDistance: { value: 100, unit: 'Metres' },
  },

  // Unidade padrão das saídas calculadas.
  outputUnit: 'Metres',

  // Fatores de conversão para SI (metro, quilograma, kg/m³).
  units: {
    length: { Metres: 1, Millimetres: 0.001, Feet: 0.3048, Inches: 0.0254 },
    mass: { Kilograms: 1, Pounds: 0.45359237, Tonnes: 1000 },
    density: { 'g/cc': 1000, 'kg/m³': 1, 'lb/ft³': 16.018463 },
  },

  // Presets do botão ▾ ao lado de Density (g/cc).
  densityPresets: [
    { label: 'ANFO (0.85 g/cc)', value: 0.85 },
    { label: 'Emulsion (1.15 g/cc)', value: 1.15 },
    { label: 'Emulsion bulk (1.25 g/cc)', value: 1.25 },
    { label: 'Water gel (1.20 g/cc)', value: 1.2 },
  ],

  // Parâmetros do modelo (reconstrução calibrada, ver README).
  model: {
    collarCoefficient: 260, // Lmax(ft) = 260 · d(in)^(2/3)
    metresPerFoot: 0.3048,
    collarCalibration: 0.9684, // ajuste de calibração ao exemplo de referência
    heightRatio: 0.6565, // altura máxima / alcance de colar (ajustado às duas telas de referência)
    probabilityScale: 0.2177, // escala da cauda de probabilidade (ajustado às duas telas de referência)
    chargeMassTolerance: 0.05, // aviso se peso informado diferir da densidade × volume > 5%
  },
};
