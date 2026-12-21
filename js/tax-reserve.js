// Pure helpers for Tax Reserve (Conta de Provisão Tributária - Regime de Competência).
// No Vue or Firebase dependency, matching js/invoice.js and js/pix.js conventions.

export const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const SHORT_MONTHS_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

const CONCILIATION_SENTINELS = new Set([
  'MANTIDO_NA_RESERVA',
  'ABSORVIDO_PELA_RESERVA',
  'SEM_DIFERENCA',
]);

export function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function todayLocalISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function monthLabelToKey(monthLabel) {
  if (!monthLabel || typeof monthLabel !== 'string') return '';
  const parts = monthLabel.trim().split(/\s+/);
  if (parts.length < 2) return '';
  const monthIndex = MONTHS_PT.indexOf(parts[0]);
  const year = parseInt(parts[1], 10);
  if (monthIndex === -1 || !Number.isFinite(year)) return '';
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function shortMonthLabel(monthLabel) {
  if (!monthLabel || typeof monthLabel !== 'string') return '';
  const parts = monthLabel.trim().split(/\s+/);
  if (parts.length < 2) return monthLabel;
  const monthIndex = MONTHS_PT.indexOf(parts[0]);
  const yearShort = String(parts[1]).slice(-2);
  if (monthIndex === -1) return monthLabel;
  return `${SHORT_MONTHS_PT[monthIndex]}/${yearShort}`;
}

export function defaultTaxReserve() {
  return {
    enabled: false,
    aliquotaProvisaoPadrao: 9.2,
    destinoSobraConciliacao: 'DEVOLVER_AO_LUCRO',
    rbt12Limit: 180000,
    rbt12AlertPct: 90,
    transitionLiability: null,
    movements: [],
  };
}

export function normalizeTaxReserve(raw) {
  const base = defaultTaxReserve();
  if (!raw || typeof raw !== 'object') return base;

  const aliquota = Number(raw.aliquotaProvisaoPadrao);
  const rbt12Limit = Number(raw.rbt12Limit);
  const rbt12AlertPct = Number(raw.rbt12AlertPct);
  const policy = raw.destinoSobraConciliacao === 'MANTER_NA_RESERVA'
    ? 'MANTER_NA_RESERVA'
    : 'DEVOLVER_AO_LUCRO';

  let transitionLiability = null;
  if (raw.transitionLiability && typeof raw.transitionLiability === 'object') {
    const tl = raw.transitionLiability;
    const estimatedAmount = roundMoney(tl.estimatedAmount ?? 0);
    const hasAllocated = tl.allocatedAmount !== undefined && tl.allocatedAmount !== null && tl.allocatedAmount !== '';
    transitionLiability = {
      enabled: Boolean(tl.enabled),
      month: String(tl.month || ''),
      estimatedAmount,
      allocatedAmount: hasAllocated ? roundMoney(tl.allocatedAmount) : estimatedAmount,
      status: tl.status === 'CONCILIADO' ? 'CONCILIADO' : 'PENDENTE',
      dasReal: tl.dasReal !== undefined && tl.dasReal !== null ? roundMoney(tl.dasReal) : null,
      darfReal: tl.darfReal !== undefined && tl.darfReal !== null ? roundMoney(tl.darfReal) : null,
      conciliadoEm: tl.conciliadoEm || null,
      diferencaConciliacao:
        tl.diferencaConciliacao !== undefined && tl.diferencaConciliacao !== null
          ? roundMoney(tl.diferencaConciliacao)
          : null,
      ajustePendenteValor:
        tl.ajustePendenteValor !== undefined && tl.ajustePendenteValor !== null
          ? roundMoney(tl.ajustePendenteValor)
          : null,
      absorbedByCushion:
        tl.absorbedByCushion !== undefined && tl.absorbedByCushion !== null
          ? roundMoney(tl.absorbedByCushion)
          : 0,
      ajusteAplicadoNoFechamentoId: tl.ajusteAplicadoNoFechamentoId || null,
    };
  }

  return {
    enabled: Boolean(raw.enabled),
    aliquotaProvisaoPadrao: Number.isFinite(aliquota) && aliquota >= 0 ? roundMoney(aliquota) : base.aliquotaProvisaoPadrao,
    destinoSobraConciliacao: policy,
    rbt12Limit: Number.isFinite(rbt12Limit) && rbt12Limit > 0 ? roundMoney(rbt12Limit) : base.rbt12Limit,
    rbt12AlertPct: Number.isFinite(rbt12AlertPct) && rbt12AlertPct > 0 ? roundMoney(rbt12AlertPct) : base.rbt12AlertPct,
    transitionLiability,
    movements: Array.isArray(raw.movements) ? raw.movements : [],
  };
}

export function normalizeExpenseClosing(expense) {
  if (!expense || typeof expense !== 'object') return expense;
  const regime = expense.regime === 'COMPETENCIA' ? 'COMPETENCIA' : 'CAIXA';
  const defaultStatus = regime === 'COMPETENCIA' ? 'PROVISIONADO' : 'HISTORICO';
  const status = ['HISTORICO', 'PROVISIONADO', 'CONCILIADO'].includes(expense.status)
    ? expense.status
    : defaultStatus;

  return {
    ...expense,
    regime,
    status,
    adendos: Array.isArray(expense.adendos) ? expense.adendos : [],
  };
}

export function getExpenseAddendumRevenue(expense) {
  if (!expense || !Array.isArray(expense.adendos)) return 0;
  return roundMoney(
    expense.adendos.reduce((sum, a) => sum + (Number(a && a.faturamentoExtra) || 0), 0),
  );
}

export function getExpenseTotalRevenue(expense) {
  if (!expense) return 0;
  return roundMoney((Number(expense.faturamento) || 0) + getExpenseAddendumRevenue(expense));
}

export function getExpenseAddendumTax(expense) {
  if (!expense || !Array.isArray(expense.adendos)) return 0;
  return roundMoney(
    expense.adendos.reduce((sum, a) => sum + (Number(a && a.impostoProvisionadoExtra) || 0), 0),
  );
}

export function getExpenseProvisionTotal(expense) {
  if (!expense) return 0;
  return roundMoney((Number(expense.impostoProvisionado) || 0) + getExpenseAddendumTax(expense));
}

export function getExpenseEffectiveTax(expense) {
  if (!expense) return 0;
  if (expense.regime === 'COMPETENCIA' && expense.status === 'PROVISIONADO') {
    return getExpenseProvisionTotal(expense);
  }
  return roundMoney((Number(expense.das) || 0) + (Number(expense.darf) || 0));
}

export function getExpenseTotalNetProfit(expense) {
  if (!expense) return 0;
  return roundMoney((Number(expense.proLaboreLiquido) || 0) + (Number(expense.lucro) || 0));
}

export function calculateReserveBalance(movements) {
  if (!Array.isArray(movements)) return 0;
  return roundMoney(movements.reduce((sum, m) => sum + (Number(m && m.amount) || 0), 0));
}

export function calculateOpenTaxLiability(expensesHistory, taxReserve) {
  let total = 0;
  if (Array.isArray(expensesHistory)) {
    for (const expense of expensesHistory) {
      if (expense && expense.regime === 'COMPETENCIA' && expense.status === 'PROVISIONADO') {
        total += getExpenseProvisionTotal(expense);
      }
    }
  }
  const tl = taxReserve && taxReserve.transitionLiability;
  if (tl && tl.enabled && tl.status === 'PENDENTE') {
    total += Number(tl.estimatedAmount) || 0;
  }
  return roundMoney(total);
}

export function calculateCoverage(balance, openLiability) {
  const bal = roundMoney(balance);
  const liab = roundMoney(openLiability);

  if (liab <= 0) {
    const ok = bal >= 0;
    return {
      ratioPct: ok ? 100 : 0,
      status: ok ? 'ok' : 'danger',
      label: ok ? 'Coberto' : 'Descoberto',
    };
  }

  const ratioPct = bal <= 0 ? 0 : roundMoney((bal / liab) * 100);
  if (ratioPct >= 100) {
    return { ratioPct, status: 'ok', label: 'Coberto' };
  }
  if (ratioPct >= 80) {
    return { ratioPct, status: 'warning', label: 'Atenção' };
  }
  return { ratioPct, status: 'danger', label: 'Descoberto' };
}

export function calculateRbt12(sortedExpenses, limit = 180000, alertPct = 90) {
  const list = Array.isArray(sortedExpenses) ? sortedExpenses : [];
  const slice = list.slice(0, 12);
  const total = roundMoney(slice.reduce((sum, e) => sum + getExpenseTotalRevenue(e), 0));
  const safeLimit = Number(limit) > 0 ? roundMoney(limit) : 180000;
  const safeAlertPct = Number(alertPct) > 0 ? Number(alertPct) : 90;
  const pct = roundMoney((total / safeLimit) * 100);
  const remaining = roundMoney(safeLimit - total);
  const windowLabel = slice.length > 0
    ? `${shortMonthLabel(slice[slice.length - 1].month)} – ${shortMonthLabel(slice[0].month)}`
    : '';

  return {
    total,
    monthsCount: slice.length,
    limit: safeLimit,
    remaining,
    pct,
    isWarning: pct >= safeAlertPct && pct <= 100,
    isExceeded: pct > 100,
    windowLabel,
  };
}

export function computeReconciliationResult({
  provisionedAmount = 0,
  dasReal = 0,
  darfReal = 0,
  policy = 'DEVOLVER_AO_LUCRO',
  currentReserveBalance = 0,
  openLiabilityAfterThis = 0,
} = {}) {
  const provisioned = roundMoney(provisionedAmount);
  const das = roundMoney(dasReal);
  const darf = roundMoney(darfReal);
  const impostoRealTotal = roundMoney(das + darf);
  const diferencaConciliacao = roundMoney(provisioned - impostoRealTotal);
  const reserveBalanceAfter = roundMoney(Number(currentReserveBalance || 0) - impostoRealTotal);
  const safeOpenAfter = roundMoney(Math.max(0, Number(openLiabilityAfterThis) || 0));

  let outcome = 'EXATO';
  let ajusteAplicadoNoFechamentoId = 'SEM_DIFERENCA';
  let ajustePendenteValor = 0;
  let absorbedByCushion = 0;

  if (Math.abs(diferencaConciliacao) >= 0.01) {
    if (policy === 'MANTER_NA_RESERVA') {
      if (diferencaConciliacao > 0) {
        outcome = 'SOBRA_MANTIDA_NA_RESERVA';
        ajusteAplicadoNoFechamentoId = 'MANTIDO_NA_RESERVA';
        ajustePendenteValor = 0;
      } else {
        const shortfall = roundMoney(Math.max(0, safeOpenAfter - reserveBalanceAfter));
        const absDiff = roundMoney(Math.abs(diferencaConciliacao));
        if (shortfall < 0.01) {
          outcome = 'DEFICIT_ABSORVIDO_PELA_RESERVA';
          ajusteAplicadoNoFechamentoId = 'ABSORVIDO_PELA_RESERVA';
          ajustePendenteValor = 0;
          absorbedByCushion = absDiff;
        } else {
          const recompositionNeeded = roundMoney(Math.min(absDiff, shortfall));
          absorbedByCushion = roundMoney(absDiff - recompositionNeeded);
          outcome = absorbedByCushion > 0 ? 'DEFICIT_PARCIALMENTE_ABSORVIDO' : 'DEFICIT_PROXIMO_FECHAMENTO';
          ajusteAplicadoNoFechamentoId = null;
          ajustePendenteValor = -recompositionNeeded;
        }
      }
    } else {
      outcome = diferencaConciliacao > 0 ? 'SOBRA_PROXIMO_FECHAMENTO' : 'DEFICIT_PROXIMO_FECHAMENTO';
      ajusteAplicadoNoFechamentoId = null;
      ajustePendenteValor = diferencaConciliacao;
    }
  }

  return {
    provisionedAmount: provisioned,
    dasReal: das,
    darfReal: darf,
    impostoRealTotal,
    diferencaConciliacao,
    reserveBalanceAfter,
    openLiabilityAfterThis: safeOpenAfter,
    coverageAfter: calculateCoverage(reserveBalanceAfter, safeOpenAfter),
    outcome,
    ajusteAplicadoNoFechamentoId,
    ajustePendenteValor: roundMoney(ajustePendenteValor),
    absorbedByCushion: roundMoney(absorbedByCushion),
  };
}

export function getPendingAdjustments(expensesHistory, taxReserve) {
  const conciliationItems = [];
  const addendumItems = [];

  const tl = taxReserve && taxReserve.transitionLiability;
  if (tl && tl.enabled && tl.status === 'CONCILIADO' && !tl.ajusteAplicadoNoFechamentoId) {
    const rawAmount =
      tl.ajustePendenteValor !== undefined && tl.ajustePendenteValor !== null
        ? Number(tl.ajustePendenteValor)
        : Number(tl.diferencaConciliacao || 0);
    const amount = roundMoney(rawAmount);
    if (Math.abs(amount) >= 0.01) {
      conciliationItems.push({
        sourceType: 'transition',
        sourceId: '__transition__',
        month: tl.month || 'Transição',
        amount,
        diferencaOriginal: roundMoney(tl.diferencaConciliacao || 0),
        absorbedByCushion: roundMoney(tl.absorbedByCushion || 0),
      });
    }
  }

  if (Array.isArray(expensesHistory)) {
    for (const expense of expensesHistory) {
      if (!expense) continue;
      if (
        expense.regime === 'COMPETENCIA' &&
        expense.status === 'CONCILIADO' &&
        !expense.ajusteAplicadoNoFechamentoId
      ) {
        const rawAmount =
          expense.ajustePendenteValor !== undefined && expense.ajustePendenteValor !== null
            ? Number(expense.ajustePendenteValor)
            : Number(expense.diferencaConciliacao || 0);
        const amount = roundMoney(rawAmount);
        if (Math.abs(amount) >= 0.01) {
          conciliationItems.push({
            sourceType: 'expense',
            sourceId: expense.id,
            month: expense.month,
            amount,
            diferencaOriginal: roundMoney(expense.diferencaConciliacao || 0),
            absorbedByCushion: roundMoney(expense.absorbedByCushion || 0),
          });
        }
      }

      if (Array.isArray(expense.adendos)) {
        for (const addendum of expense.adendos) {
          if (
            addendum &&
            addendum.destinoSaldoLiquido === 'PROXIMO_FECHAMENTO' &&
            !addendum.aplicadoNoFechamentoId &&
            Number(addendum.saldoLiquido) > 0
          ) {
            addendumItems.push({
              expenseId: expense.id,
              addendumId: addendum.id,
              month: expense.month,
              description: addendum.description || 'Nota pós-fechamento',
              amount: roundMoney(addendum.saldoLiquido),
            });
          }
        }
      }
    }
  }

  const totalConciliationAdjustment = roundMoney(
    conciliationItems.reduce((sum, item) => sum + item.amount, 0),
  );
  const totalAddendumCredit = roundMoney(
    addendumItems.reduce((sum, item) => sum + item.amount, 0),
  );

  return {
    conciliationItems,
    totalConciliationAdjustment,
    addendumItems,
    totalAddendumCredit,
  };
}

export function computeCompetenciaPreview({
  faturamento = 0,
  aliquotaProvisao = 0,
  custos = 0,
  proLaboreBruto = 0,
  darfEstimado = 0,
  ajusteCompetencia = 0,
  creditoAdendos = 0,
  currentReserveBalance = 0,
  currentOpenLiability = 0,
} = {}) {
  const fat = roundMoney(faturamento);
  const aliq = Number.isFinite(Number(aliquotaProvisao)) ? Number(aliquotaProvisao) : 0;
  const cust = roundMoney(custos);
  const plBruto = roundMoney(proLaboreBruto);
  const darfEst = roundMoney(darfEstimado);
  const ajuste = roundMoney(ajusteCompetencia);
  const adendos = roundMoney(creditoAdendos);

  const impostoProvisionado = roundMoney(fat * (aliq / 100));
  const proLaboreLiquido = roundMoney(plBruto - darfEst);
  const lucroLiquidoTotal = roundMoney(fat - impostoProvisionado - cust + ajuste + adendos);
  const antecipacaoLucros = roundMoney(lucroLiquidoTotal - proLaboreLiquido);
  const transferenciaLiquidaReserva = roundMoney(impostoProvisionado - ajuste);
  const aliquotaEfetiva = fat > 0 ? roundMoney((impostoProvisionado / fat) * 100) : roundMoney(aliq);
  const projectedReserveBalance = roundMoney(Number(currentReserveBalance || 0) + transferenciaLiquidaReserva);
  const projectedOpenLiability = roundMoney(Number(currentOpenLiability || 0) + impostoProvisionado);
  const projectedCoverage = calculateCoverage(projectedReserveBalance, projectedOpenLiability);

  return {
    faturamento: fat,
    aliquotaProvisao: roundMoney(aliq),
    custos: cust,
    proLaboreBruto: plBruto,
    darfEstimado: darfEst,
    ajusteCompetencia: ajuste,
    creditoAdendos: adendos,
    impostoProvisionado,
    proLaboreLiquido,
    lucroLiquidoTotal,
    antecipacaoLucros,
    transferenciaLiquidaReserva,
    aliquotaEfetiva,
    projectedReserveBalance,
    projectedOpenLiability,
    projectedCoverage,
    isReserveWithdrawal: transferenciaLiquidaReserva < 0,
    isNegativeAntecipacao: antecipacaoLucros < 0,
    isNegativeProLabore: proLaboreLiquido < 0,
  };
}

function findExpenseMonth(expensesHistory, id) {
  if (!Array.isArray(expensesHistory) || !id) return null;
  const found = expensesHistory.find((e) => e && e.id === id);
  return found ? found.month : null;
}

export function canDeleteExpense(expense, expensesHistory) {
  if (!expense) return { allowed: false, reason: 'Fechamento inválido.' };
  const refId = expense.ajusteAplicadoNoFechamentoId;
  if (refId && !CONCILIATION_SENTINELS.has(refId) && refId !== expense.id) {
    const month = findExpenseMonth(expensesHistory, refId);
    if (month) {
      return {
        allowed: false,
        reason: `A sobra/déficit deste mês já foi absorvida no fechamento de ${month}. Exclua ${month} primeiro para manter o caixa consistente.`,
      };
    }
  }
  if (Array.isArray(expense.adendos)) {
    for (const addendum of expense.adendos) {
      if (addendum && addendum.aplicadoNoFechamentoId) {
        const month = findExpenseMonth(expensesHistory, addendum.aplicadoNoFechamentoId);
        if (month) {
          return {
            allowed: false,
            reason: `Um adendo deste mês já foi aplicado no fechamento de ${month}. Exclua ${month} primeiro.`,
          };
        }
      }
    }
  }
  return { allowed: true, reason: '' };
}

export function canUndoReconciliation(target, expensesHistory) {
  if (!target) return { allowed: false, reason: 'Registro inválido.' };
  const refId = target.ajusteAplicadoNoFechamentoId;
  if (refId && !CONCILIATION_SENTINELS.has(refId)) {
    const month = findExpenseMonth(expensesHistory, refId);
    if (month) {
      return {
        allowed: false,
        reason: `O ajuste desta conciliação já foi absorvido no fechamento de ${month}. Exclua ${month} primeiro para desfazer.`,
      };
    }
  }
  return { allowed: true, reason: '' };
}

export function canDeleteLedgerMovement(movement, taxReserve) {
  if (!movement) return false;
  if (movement.type === 'AJUSTE_MANUAL' && !movement.fechamentoId && !movement.adendoId) {
    return true;
  }
  if (movement.type === 'SALDO_INICIAL') {
    return taxReserve?.transitionLiability?.status !== 'CONCILIADO';
  }
  return false;
}
