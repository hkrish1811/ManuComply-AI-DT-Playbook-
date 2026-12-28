import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvReport,
  buildJsonAuditBundle,
  parseDocumentTextLocally,
  SAMPLE_DOCUMENTS,
  validateUploadFile,
} from './documentParser';
import { createSeedInspections, SEED_SPECS } from '../data/seedData';

test('validateUploadFile accepts allowed extensions within 10 MB', () => {
  assert.equal(validateUploadFile({ name: 'report.csv', size: 1024 }).valid, true);
  assert.equal(validateUploadFile({ name: 'scan.PDF', size: 5 * 1024 * 1024 }).valid, true);
  assert.equal(validateUploadFile({ name: 'image.png', size: 9000 }).valid, true);
  assert.equal(validateUploadFile({ name: 'script.exe', size: 1024 }).valid, false);
  assert.equal(validateUploadFile({ name: 'huge.csv', size: 12 * 1024 * 1024 }).valid, false);
});

test('parseDocumentTextLocally extracts all 3 built-in sample documents accurately', () => {
  const shaft = parseDocumentTextLocally(SAMPLE_DOCUMENTS[0].content, SEED_SPECS);
  assert.equal(shaft.productId, 'PRD-SHF-001');
  assert.equal(shaft.batchNumber, 'B-2026-049');
  assert.equal(shaft.measurements.diameter, 20.21);

  const pcb = parseDocumentTextLocally(SAMPLE_DOCUMENTS[1].content, SEED_SPECS);
  assert.equal(pcb.productId, 'PRD-PCB-209');
  assert.equal(pcb.measurements.solderMaskThickness, 12.2);
  assert.equal(pcb.measurements.traceImpedance, 56.8);

  const pipe = parseDocumentTextLocally(SAMPLE_DOCUMENTS[2].content, SEED_SPECS);
  assert.equal(pipe.productId, 'PRD-PIP-312');
  assert.equal(pipe.measurements.hydrostaticPressure, null);
  assert.equal(pipe.measurements.outerDiameter, 114.42);
});

test('CSV and JSON exporters separate Section A deterministic data from Section B AI advisory', () => {
  const record = createSeedInspections().find((r) => r.batchNumber === 'B-2026-041')!;
  const csv = buildCsvReport(record);
  assert.ok(csv.includes('Section A: Verified Deterministic Inspection Data'));
  assert.ok(csv.includes('Section B: AI-Generated Advisory Recommendations'));
  assert.ok(csv.includes('20.18 mm'));

  const bundle = JSON.parse(buildJsonAuditBundle(record));
  assert.ok(bundle.sectionA_verifiedDeterministicData);
  assert.ok(bundle.sectionB_aiAdvisory);
  assert.equal(bundle.sectionA_verifiedDeterministicData.batchNumber, 'B-2026-041');
});
