import test from 'node:test';
import assert from 'node:assert/strict';

import {
  roundMoney,
  todayLocalISO,
  monthLabelToKey,
  shortMonthLabel,
  defaultTaxReserve,
  normalizeTaxReserve,
  normalizeExpenseClosing,
  getExpenseTotalRevenue,
  getExpenseEffectiveTax,
  getExpenseTotalNetProfit,
  calculateReserveBalance,
  calculateOpenTaxLiability,
  calculateCoverage,
  calculateRbt12,
  computeReconciliationResult,
  getPendingAdjustments,
  computeCompetenciaPreview,
  canDeleteExpense,
  canUndoReconciliation,
  canDeleteLedgerMovement,
} from '../js/tax-reserve.js';

test('roundMoney avoids floating point drift', () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(14000 * 0.092), 1288);
  assert.equal(roundMoney(1900.94 - 1665.19), 235.75);
  assert.equal(roundMoney('invalid'), 0);
});

test('monthLabelToKey and shortMonthLabel parse Portuguese labels', () => {
  assert.equal(monthLabelToKey('Dezembro 2026'), '2026-12');
  assert.equal(monthLabelToKey('Janeiro 2027'), '2027-01');
  assert.equal(shortMonthLabel('Dezembro 2026'), 'Dez/26');
  assert.match(todayLocalISO(new Date(2026, 11, 21, 23, 30)), /^2026-12-21$/);
});

test('normalizeExpenseClosing preserves historical CAIXA values untouched', () => {
  const legacy = {
    id: 'dec26',
    month: 'Dezembro 2026',
    faturamento: 18442.66,
    das: 1100.12,
    darf: 410.55,
    proLaboreBruto: 3920,
    custos: 250,
    proLaboreLiquido: 3509.45,
    lucro: 13172.54,
    aliquotaEfetiva: 8.19,
    timestamp: 123,
  };
  const normalized = normalizeExpenseClosing(legacy);
  assert.equal(normalized.regime, 'CAIXA');
  assert.equal(normalized.status, 'HISTORICO');
  assert.deepEqual(normalized.adendos, []);
  assert.equal(normalized.faturamento, legacy.faturamento);
  assert.equal(normalized.proLaboreLiquido, legacy.proLaboreLiquido);
  assert.equal(normalized.lucro, legacy.lucro);
  assert.equal(getExpenseEffectiveTax(normalized), 1510.67);
  assert.equal(getExpenseTotalNetProfit(normalized), 16681.99);
});

test('normalizeTaxReserve defaults allocatedAmount to estimatedAmount for legacy transition objects', () => {
  const normalized = normalizeTaxReserve({
    enabled: true,
    transitionLiability: {
      enabled: true,
      month: 'Dezembro 2026',
      estimatedAmount: 1665.19,
      status: 'PENDENTE',
    },
  });
  assert.equal(normalized.transitionLiability.allocatedAmount, 1665.19);
  assert.equal(normalized.aliquotaProvisaoPadrao, 9.2);
});

test('real migration scenario Dez/26 -> Jan/27 balances to the exact cent', () => {
  const dec26 = normalizeExpenseClosing({
    id: 'dec26',
    month: 'Dezembro 2026',
    faturamento: 18442.66,
    das: 1000,
    darf: 400,
    proLaboreBruto: 3920,
    custos: 250,
    proLaboreLiquido: 3520,
    lucro: 13272.66,
    aliquotaEfetiva: 7.59,
    timestamp: 1,
    adendos: [
      {
        id: 'ad1',
        date: '2026-12-28',
        description: '3 notas após fechamento',
        faturamentoExtra: 1969.65,
        aliquotaAplicada: 0,
        impostoProvisionadoExtra: 0,
        saldoLiquido: 0,
        destinoSaldoLiquido: 'APENAS_RBT12',
        aplicadoNoFechamentoId: null,
        timestamp: 2,
      },
    ],
  });

  // Historical revenue + addendum = 20.412,31
  assert.equal(getExpenseTotalRevenue(dec26), 20412.31);

  // RBT12 check: 174.863,77 total (remaining 5.136,23 under 180k)
  const rbt12 = calculateRbt12([
    dec26,
    { month: 'Janeiro 2026', faturamento: 154451.46, adendos: [] },
  ], 180000, 90);
  assert.equal(rbt12.total, 174863.77);
  assert.equal(rbt12.remaining, 5136.23);
  assert.equal(rbt12.isWarning, true);
  assert.equal(rbt12.isExceeded, false);
  assert.equal(rbt12.windowLabel, 'Jan/26 – Dez/26');

  // Tax reserve initialized with R$ 1.900,94 and transition estimated R$ 1.665,19
  const taxReserve = normalizeTaxReserve({
    enabled: true,
    aliquotaProvisaoPadrao: 9.2,
    destinoSobraConciliacao: 'DEVOLVER_AO_LUCRO',
    transitionLiability: {
      enabled: true,
      month: 'Dezembro 2026',
      estimatedAmount: 1665.19,
      allocatedAmount: 1900.94,
      status: 'PENDENTE',
    },
    movements: [
      { id: 'm1', type: 'SALDO_INICIAL', amount: 1900.94, date: '2026-12-21' },
    ],
  });

  assert.equal(calculateReserveBalance(taxReserve.movements), 1900.94);
  assert.equal(calculateOpenTaxLiability([dec26], taxReserve), 1665.19);

  // Reconcile transition using allocatedAmount (1.900,94), NOT current balance
  const recon = computeReconciliationResult({
    provisionedAmount: taxReserve.transitionLiability.allocatedAmount,
    dasReal: 1224.74,
    darfReal: 440.45,
    policy: taxReserve.destinoSobraConciliacao,
    currentReserveBalance: 1900.94,
    openLiabilityAfterThis: 0,
  });

  assert.equal(recon.impostoRealTotal, 1665.19);
  assert.equal(recon.diferencaConciliacao, 235.75);
  assert.equal(recon.reserveBalanceAfter, 235.75);
  assert.equal(recon.outcome, 'SOBRA_PROXIMO_FECHAMENTO');
  assert.equal(recon.ajustePendenteValor, 235.75);
  assert.equal(recon.ajusteAplicadoNoFechamentoId, null);

  taxReserve.transitionLiability = {
    ...taxReserve.transitionLiability,
    status: 'CONCILIADO',
    dasReal: recon.dasReal,
    darfReal: recon.darfReal,
    diferencaConciliacao: recon.diferencaConciliacao,
    ajustePendenteValor: recon.ajustePendenteValor,
    ajusteAplicadoNoFechamentoId: recon.ajusteAplicadoNoFechamentoId,
  };
  taxReserve.movements.push({ id: 'm2', type: 'DEBITO_GUIA', amount: -1665.19, date: '2027-01-20' });

  const pending = getPendingAdjustments([dec26], taxReserve);
  assert.equal(pending.totalConciliationAdjustment, 235.75);
  assert.equal(pending.totalAddendumCredit, 0);

  // Close January 2027
  const janPreview = computeCompetenciaPreview({
    faturamento: 14000,
    aliquotaProvisao: 9.2,
    custos: 255,
    proLaboreBruto: 3920,
    darfEstimado: 431.2,
    ajusteCompetencia: pending.totalConciliationAdjustment,
    creditoAdendos: pending.totalAddendumCredit,
    currentReserveBalance: calculateReserveBalance(taxReserve.movements),
    currentOpenLiability: calculateOpenTaxLiability([dec26], taxReserve),
  });

  assert.equal(janPreview.impostoProvisionado, 1288);
  assert.equal(janPreview.proLaboreLiquido, 3488.8);
  assert.equal(janPreview.lucroLiquidoTotal, 12692.75);
  assert.equal(janPreview.antecipacaoLucros, 9203.95);
  assert.equal(janPreview.transferenciaLiquidaReserva, 1052.25);
  assert.equal(janPreview.projectedReserveBalance, 1288);
  assert.equal(janPreview.projectedOpenLiability, 1288);
  assert.equal(janPreview.projectedCoverage.ratioPct, 100);
  assert.equal(janPreview.projectedCoverage.status, 'ok');
  assert.equal(janPreview.isReserveWithdrawal, false);

  // Cash proof: faturamento = custos + proLaboreLiquido + antecipacao + net reserve transfer
  assert.equal(
    roundMoney(janPreview.custos + janPreview.proLaboreLiquido + janPreview.antecipacaoLucros + janPreview.transferenciaLiquidaReserva),
    14000,
  );
});

test('deficit under DEVOLVER_AO_LUCRO generates negative adjustment to replenish reserve', () => {
  const res = computeReconciliationResult({
    provisionedAmount: 1000,
    dasReal: 750,
    darfReal: 300,
    policy: 'DEVOLVER_AO_LUCRO',
    currentReserveBalance: 1000,
    openLiabilityAfterThis: 0,
  });
  assert.equal(res.diferencaConciliacao, -50);
  assert.equal(res.ajustePendenteValor, -50);
  assert.equal(res.ajusteAplicadoNoFechamentoId, null);
  assert.equal(res.outcome, 'DEFICIT_PROXIMO_FECHAMENTO');
  assert.equal(res.reserveBalanceAfter, -50);
});

test('MANTER_NA_RESERVA keeps surplus and absorbs deficit with cushion', () => {
  // Surplus stays in reserve
  const surplus = computeReconciliationResult({
    provisionedAmount: 1200,
    dasReal: 800,
    darfReal: 200,
    policy: 'MANTER_NA_RESERVA',
    currentReserveBalance: 1200,
    openLiabilityAfterThis: 0,
  });
  assert.equal(surplus.outcome, 'SOBRA_MANTIDA_NA_RESERVA');
  assert.equal(surplus.ajusteAplicadoNoFechamentoId, 'MANTIDO_NA_RESERVA');
  assert.equal(surplus.ajustePendenteValor, 0);

  // Deficit 100% absorbed by cushion (200 cushion vs 50 deficit)
  const absorbed = computeReconciliationResult({
    provisionedAmount: 1000,
    dasReal: 750,
    darfReal: 300,
    policy: 'MANTER_NA_RESERVA',
    currentReserveBalance: 2200, // 1000 this + 1000 next + 200 cushion
    openLiabilityAfterThis: 1000,
  });
  assert.equal(absorbed.outcome, 'DEFICIT_ABSORVIDO_PELA_RESERVA');
  assert.equal(absorbed.ajusteAplicadoNoFechamentoId, 'ABSORVIDO_PELA_RESERVA');
  assert.equal(absorbed.ajustePendenteValor, 0);
  assert.equal(absorbed.absorbedByCushion, 50);
  assert.equal(absorbed.reserveBalanceAfter, 1150);
  assert.equal(absorbed.coverageAfter.status, 'ok');

  // Deficit partially absorbed by cushion (30 cushion vs 80 deficit -> 50 shortfall)
  const partial = computeReconciliationResult({
    provisionedAmount: 1000,
    dasReal: 780,
    darfReal: 300,
    policy: 'MANTER_NA_RESERVA',
    currentReserveBalance: 2030, // 1000 this + 1000 next + 30 cushion
    openLiabilityAfterThis: 1000,
  });
  assert.equal(partial.outcome, 'DEFICIT_PARCIALMENTE_ABSORVIDO');
  assert.equal(partial.ajusteAplicadoNoFechamentoId, null);
  assert.equal(partial.absorbedByCushion, 30);
  assert.equal(partial.ajustePendenteValor, -50);
  assert.equal(partial.reserveBalanceAfter, 950);
});

test('competencia addendum and reserve withdrawal preview', () => {
  const jan = {
    id: 'jan27',
    month: 'Janeiro 2027',
    regime: 'COMPETENCIA',
    status: 'PROVISIONADO',
    faturamento: 14000,
    impostoProvisionado: 1288,
    adendos: [
      {
        id: 'ad-jan',
        faturamentoExtra: 1000,
        aliquotaAplicada: 9.2,
        impostoProvisionadoExtra: 92,
        saldoLiquido: 908,
        destinoSaldoLiquido: 'PROXIMO_FECHAMENTO',
        aplicadoNoFechamentoId: null,
      },
    ],
  };
  const pending = getPendingAdjustments([jan], defaultTaxReserve());
  assert.equal(pending.totalAddendumCredit, 908);
  assert.equal(calculateOpenTaxLiability([jan], defaultTaxReserve()), 1380);

  // Surplus bigger than current month provision -> reserve withdrawal
  const feb = computeCompetenciaPreview({
    faturamento: 5000,
    aliquotaProvisao: 9.2, // 460
    custos: 200,
    proLaboreBruto: 2000,
    darfEstimado: 200,
    ajusteCompetencia: 600,
    creditoAdendos: 908,
    currentReserveBalance: 1000,
    currentOpenLiability: 0,
  });
  assert.equal(feb.transferenciaLiquidaReserva, -140);
  assert.equal(feb.isReserveWithdrawal, true);
  assert.equal(feb.projectedReserveBalance, 860);
});

test('deletion, undo, and ledger deletion guards', () => {
  const jan = {
    id: 'jan27',
    month: 'Janeiro 2027',
    regime: 'COMPETENCIA',
    status: 'CONCILIADO',
    ajusteAplicadoNoFechamentoId: 'feb27',
    adendos: [],
  };
  const feb = {
    id: 'feb27',
    month: 'Fevereiro 2027',
    regime: 'COMPETENCIA',
    status: 'PROVISIONADO',
    adendos: [],
  };
  const history = [jan, feb];

  assert.equal(canDeleteExpense(jan, history).allowed, false);
  assert.match(canDeleteExpense(jan, history).reason, /Fevereiro 2027/);
  assert.equal(canDeleteExpense(feb, history).allowed, true);
  assert.equal(canUndoReconciliation(jan, history).allowed, false);

  const kept = { ...jan, ajusteAplicadoNoFechamentoId: 'MANTIDO_NA_RESERVA' };
  assert.equal(canUndoReconciliation(kept, history).allowed, true);
  assert.equal(canDeleteExpense(kept, history).allowed, true);

  const tlPending = { transitionLiability: { status: 'PENDENTE' } };
  const tlDone = { transitionLiability: { status: 'CONCILIADO' } };
  assert.equal(canDeleteLedgerMovement({ type: 'AJUSTE_MANUAL' }, tlDone), true);
  assert.equal(canDeleteLedgerMovement({ type: 'APORTE_ADENDO', fechamentoId: 'jan27', adendoId: 'a1' }, tlPending), false);
  assert.equal(canDeleteLedgerMovement({ type: 'SALDO_INICIAL' }, tlPending), true);
  assert.equal(canDeleteLedgerMovement({ type: 'SALDO_INICIAL' }, tlDone), false);
});
