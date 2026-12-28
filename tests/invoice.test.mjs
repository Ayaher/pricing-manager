import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatPeriodKey,
  addMonthsToPeriod,
  defaultPeriodLabelForInvoice,
  isAnticipatedPeriod,
  suggestNextInvoicePeriod,
  validateManualInvoice,
  defaultEmission,
  buildInvoiceNumber,
} from '../js/invoice.js';

const dec28 = new Date(2026, 11, 28, 14, 0, 0);

test('formatPeriodKey and addMonthsToPeriod shift periods safely across years', () => {
  assert.equal(formatPeriodKey(2026, 12), '2026-12');
  assert.equal(formatPeriodKey(2027, 1), '2027-01');
  assert.equal(addMonthsToPeriod('2026-12', 1), '2027-01');
  assert.equal(addMonthsToPeriod('2027-01', -1), '2026-12');
  assert.equal(addMonthsToPeriod('invalid', 1), '');
});

test('suggestNextInvoicePeriod handles all recurring and one-time scenarios', () => {
  // 1. Active recurring with 2026-12 existing on Dec 28 -> 2027-01
  assert.equal(
    suggestNextInvoicePeriod(
      {
        type: 'recurring',
        billing: { enabled: true, startDate: '2026-10-01', dayOfMonth: 1 },
        invoices: [{ period: '2026-11' }, { period: '2026-12' }],
      },
      dec28,
    ),
    '2027-01',
  );

  // 2. After 2027-01 already created manually -> 2027-02
  assert.equal(
    suggestNextInvoicePeriod(
      {
        type: 'recurring',
        billing: { enabled: true, startDate: '2026-10-01', dayOfMonth: 1 },
        invoices: [{ period: '2026-12' }, { period: '2027-01' }],
      },
      dec28,
    ),
    '2027-02',
  );

  // 3. Before dayOfMonth (Dec 1, dayOfMonth 10, last invoice is Nov) -> current month 2026-12
  assert.equal(
    suggestNextInvoicePeriod(
      {
        type: 'recurring',
        billing: { enabled: true, startDate: '2026-10-01', dayOfMonth: 10 },
        invoices: [{ period: '2026-11' }],
      },
      new Date(2026, 11, 1, 9, 0, 0),
    ),
    '2026-12',
  );

  // 4. Future startDate with no invoices yet -> startDate month
  assert.equal(
    suggestNextInvoicePeriod(
      {
        type: 'recurring',
        billing: { enabled: true, startDate: '2027-03-05', dayOfMonth: 5 },
        invoices: [],
      },
      dec28,
    ),
    '2027-03',
  );

  // 5. Empty recurring service without billing enabled -> current month
  assert.equal(
    suggestNextInvoicePeriod(
      {
        type: 'recurring',
        billing: { enabled: false, startDate: '' },
        invoices: [],
      },
      dec28,
    ),
    '2026-12',
  );

  // 6. One-time service -> 'one-time'
  assert.equal(
    suggestNextInvoicePeriod(
      {
        type: 'one-time',
        billing: { enabled: false, startDate: '' },
        invoices: [],
      },
      dec28,
    ),
    'one-time',
  );
});

test('defaultPeriodLabelForInvoice and defaultEmission derive month label from invoice.period', () => {
  assert.equal(defaultPeriodLabelForInvoice({ period: '2027-01' }, dec28), 'Dezembro 2026');
  assert.equal(defaultPeriodLabelForInvoice({ period: '2026-12' }, dec28), 'Novembro 2026');
  assert.equal(defaultPeriodLabelForInvoice({ period: 'one-time' }, dec28), 'Novembro 2026');
  assert.equal(defaultPeriodLabelForInvoice(null, dec28), 'Novembro 2026');

  const emission = defaultEmission({
    invoice: {
      id: 'inv-jan',
      period: '2027-01',
      issueDate: '2026-12-28',
      dueDate: '2027-01-05',
      baseAmount: 1500,
    },
    service: { id: 'srv-1', name: 'Consultoria', billing: {} },
    client: { id: 'cli-1', name: 'Acme' },
    issuer: { legalName: 'BBEX' },
    items: [],
  });
  assert.equal(emission.periodLabel, 'Dezembro 2026');
  assert.match(emission.number, /^BBX-202701-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
});

test('isAnticipatedPeriod identifies future YYYY-MM periods', () => {
  assert.equal(isAnticipatedPeriod('2027-01', dec28), true);
  assert.equal(isAnticipatedPeriod('2026-12', dec28), false);
  assert.equal(isAnticipatedPeriod('2026-11', dec28), false);
  assert.equal(isAnticipatedPeriod('one-time', dec28), false);
});

test('validateManualInvoice blocks invalid states and warns on duplicate one-time', () => {
  const recurringService = {
    type: 'recurring',
    invoices: [{ id: 'a', period: '2026-12' }],
  };

  // Duplicate recurring period blocked
  const dupRecurring = validateManualInvoice({
    service: recurringService,
    period: '2026-12',
    issueDate: '2026-12-28',
    dueDate: '2027-01-05',
    baseAmount: 1000,
  });
  assert.equal(dupRecurring.ok, false);
  assert.ok(dupRecurring.errors.period);

  // dueDate < issueDate blocked
  const badDates = validateManualInvoice({
    service: recurringService,
    period: '2027-01',
    issueDate: '2026-12-28',
    dueDate: '2026-12-20',
    baseAmount: 1000,
  });
  assert.equal(badDates.ok, false);
  assert.ok(badDates.errors.dueDate);

  // baseAmount <= 0 blocked
  const badAmount = validateManualInvoice({
    service: recurringService,
    period: '2027-01',
    issueDate: '2026-12-28',
    dueDate: '2027-01-05',
    baseAmount: 0,
  });
  assert.equal(badAmount.ok, false);
  assert.ok(badAmount.errors.baseAmount);

  // Valid anticipated recurring invoice passes
  const validAnticipated = validateManualInvoice({
    service: recurringService,
    period: '2027-01',
    issueDate: '2026-12-28',
    dueDate: '2027-01-05',
    baseAmount: 2500,
  });
  assert.equal(validAnticipated.ok, true);
  assert.deepEqual(validAnticipated.errors, {});
  assert.equal(validAnticipated.warning, '');

  // Duplicate one-time invoice allowed with warning
  const dupOneTime = validateManualInvoice({
    service: { type: 'one-time', invoices: [{ id: 'x', period: 'one-time' }] },
    period: 'one-time',
    issueDate: '2026-12-28',
    dueDate: '2027-01-04',
    baseAmount: 500,
  });
  assert.equal(dupOneTime.ok, true);
  assert.ok(dupOneTime.warning);
});

test('buildInvoiceNumber produces deterministic BBX-YYYYMM-XXXX code for anticipated 2027-01 invoice', () => {
  const input = {
    invoice: { id: 'inv-123', period: '2027-01', issueDate: '2026-12-28' },
    service: { id: 'srv-456' },
    client: { id: 'cli-789' },
  };
  const first = buildInvoiceNumber(input);
  const second = buildInvoiceNumber(input);
  assert.equal(first, second);
  assert.match(first, /^BBX-202701-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
});
