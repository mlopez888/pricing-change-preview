import { scenario as seededScenario } from './scenario.mjs';
import { parsePreviewRequest } from './contract.mjs';
import { calculateInvoiceCents } from './calculation.mjs';
import { eligibilityWarnings } from './eligibility.mjs';
import { snapshotIdFor } from './snapshot.mjs';

export function createPreview(request, scenario = seededScenario) {
  const proposedUnitAmountCents = parsePreviewRequest(request);
  const rows = scenario.customers.map(customer => {
    const input = { ...customer };
    const blocking = eligibilityWarnings(input);
    if (blocking.length) {
      return {
        customerId: input.id, input, status: 'unsupported',
        currentAmountCents: input.referenceCurrentInvoiceCents ?? null,
        proposedAmountCents: null, deltaCents: null, warnings: blocking,
      };
    }

    const currentAmountCents = calculateInvoiceCents(scenario.currentUnitAmountCents, input.quantity, input.discountPercent);
    const proposedAmountCents = calculateInvoiceCents(proposedUnitAmountCents, input.quantity, input.discountPercent);
    const warnings = input.discountPercent > 0 ? [{
      code: 'PERCENT_DISCOUNT_APPLIED', severity: 'info',
      message: `${input.discountPercent}% discount applies to the full ${input.quantity}-seat line; the result is rounded once to the nearest cent.`,
    }] : [];
    return {
      customerId: input.id, input, status: 'previewed', currentAmountCents,
      proposedAmountCents, deltaCents: proposedAmountCents - currentAmountCents, warnings,
    };
  });

  const included = rows.filter(row => row.status === 'previewed');
  const totals = {
    includedCount: included.length,
    excludedCount: rows.length - included.length,
    currentAmountCents: included.reduce((sum, row) => sum + row.currentAmountCents, 0),
    proposedAmountCents: included.reduce((sum, row) => sum + row.proposedAmountCents, 0),
    deltaCents: included.reduce((sum, row) => sum + row.deltaCents, 0),
  };

  const preview = {
    scenarioId: scenario.id, asOfDate: scenario.asOfDate,
    operation: scenario.operation, currency: scenario.currency,
    currentUnitAmountCents: scenario.currentUnitAmountCents,
    proposedUnitAmountCents,
    provenance: { kind: 'simulated', verifiedByStripe: false },
    assumptions: [
      'Next monthly renewal only; no change is scheduled or applied.',
      'One licensed USD item with fixed seat quantity; no tax or proration.',
      'Percentage discounts apply to the line total and round once to the nearest cent.',
    ],
    rows, totals,
  };
  return { ...preview, snapshotId: snapshotIdFor(preview) };
}
