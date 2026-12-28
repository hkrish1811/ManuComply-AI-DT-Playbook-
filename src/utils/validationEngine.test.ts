import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeKpis,
  validateBatch,
  validateParameter,
} from './validationEngine';
import { createSeedInspections, SEED_SPECS } from '../data/seedData';

test('Steel Shaft B-2026-041 triggers CRITICAL FAIL on diameter 20.18 mm', () => {
  const shaft = SEED_SPECS.find((s) => s.id === 'PRD-SHF-001')!;
  const result = validateBatch(shaft, {
    diameter: 20.18,
    length: 150.2,
    hardness: 62,
    surfaceRoughness: 1.2,
  });

  assert.equal(result.overallStatus, 'FAIL');
  assert.equal(result.maxSeverity, 'CRITICAL');
  assert.equal(result.failCount, 1);
  assert.equal(result.passCount, 3);

  const diam = result.parameterResults.find((p) => p.key === 'diameter')!;
  assert.equal(diam.status, 'FAIL');
  assert.equal(diam.severity, 'CRITICAL');
  assert.equal(diam.diffFromNominal, 0.18);
  assert.equal(diam.limitBreach, 0.08);
});

test('Brake Caliper B-2026-118 flags borderline WARNING within 10% margin', () => {
  const caliper = SEED_SPECS.find((s) => s.id === 'PRD-AUT-104')!;
  const result = validateBatch(caliper, {
    boreDiameter: 42.046,
    wallThickness: 7.3,
    flatness: 0.038,
    tensileStrength: 334,
  });

  assert.equal(result.overallStatus, 'WARNING');
  assert.equal(result.warningCount, 2);
  assert.equal(result.failCount, 0);
  const bore = result.parameterResults.find((p) => p.key === 'boreDiameter')!;
  const flat = result.parameterResults.find((p) => p.key === 'flatness')!;
  assert.equal(bore.status, 'WARNING');
  assert.equal(flat.status, 'WARNING');
});

test('PCB B-2026-204 catches dual failure on Solder Mask and Trace Impedance', () => {
  const pcb = SEED_SPECS.find((s) => s.id === 'PRD-PCB-209')!;
  const result = validateBatch(pcb, {
    boardThickness: 1.61,
    copperWeight: 1.02,
    solderMaskThickness: 11.0,
    traceImpedance: 58.4,
  });

  assert.equal(result.overallStatus, 'FAIL');
  assert.equal(result.failCount, 2);
  assert.equal(result.maxSeverity, 'CRITICAL');
});

test('Steel Pipe B-2026-309 marks missing Hydrostatic Pressure as PENDING', () => {
  const pipe = SEED_SPECS.find((s) => s.id === 'PRD-PIP-312')!;
  const result = validateBatch(pipe, {
    outerDiameter: 114.28,
    wallThickness: 5.98,
    hydrostaticPressure: null,
    ovality: 0.51,
  });

  assert.equal(result.overallStatus, 'PENDING');
  assert.equal(result.missingCount, 1);
  assert.equal(result.failCount, 0);
  const hydro = result.parameterResults.find((p) => p.key === 'hydrostaticPressure')!;
  assert.equal(hydro.status, 'MISSING');
});

test('Bearing B-2026-411 fails both Radial Clearance and Vibration Level', () => {
  const bearing = SEED_SPECS.find((s) => s.id === 'PRD-BRG-405')!;
  const result = validateBatch(bearing, {
    innerBore: 25.001,
    outerDiameter: 52.002,
    radialClearance: 0.028,
    vibrationLevel: 34.5,
  });

  assert.equal(result.overallStatus, 'FAIL');
  assert.equal(result.failCount, 2);
  const clearance = result.parameterResults.find((p) => p.key === 'radialClearance')!;
  const vibration = result.parameterResults.find((p) => p.key === 'vibrationLevel')!;
  assert.equal(clearance.severity, 'CRITICAL');
  assert.equal(vibration.severity, 'MAJOR');
});

test('validateParameter handles exact min/max boundaries accurately', () => {
  const param = {
    key: 'pressure',
    label: 'Pressure',
    unit: 'bar',
    ruleType: 'min' as const,
    min: 120,
    toleranceDisplay: 'Min 120 bar',
    decimals: 0,
  };
  assert.equal(validateParameter(param, 119.9).status, 'FAIL');
  assert.equal(validateParameter(param, 125).status, 'WARNING');
  assert.equal(validateParameter(param, 145).status, 'PASS');
});

test('KPI aggregation computes exact seeded batch metrics', () => {
  const seeded = createSeedInspections();
  const kpis = computeKpis(seeded);
  assert.equal(kpis.totalInspections, 9);
  assert.equal(kpis.passed, 4);
  assert.equal(kpis.failed, 3);
  assert.equal(kpis.warning, 1);
  assert.equal(kpis.pending, 1);
  assert.equal(kpis.pendingApprovals, 3);
});
