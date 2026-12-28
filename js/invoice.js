// Pure helpers for invoice emission (no Vue/Firebase dependency).

export const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function onlyDigits(value) {
  return String(value || '').replace(/\D+/g, '');
}

export function formatDocument(value) {
  const raw = String(value || '').trim();
  const digits = onlyDigits(raw);
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  }
  if (digits.length === 11) {
    return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  }
  return raw;
}

export function formatZip(value) {
  const digits = onlyDigits(value);
  if (digits.length === 8) return digits.replace(/^(\d{5})(\d{3})$/, '$1-$2');
  return String(value || '').trim();
}

export function formatDateBR(isoDate) {
  const value = String(isoDate || '').substring(0, 10);
  const [y, m, d] = value.split('-');
  if (!y || !m || !d) return '—';
  return `${d}/${m}/${y}`;
}

export function formatMoneyBR(value) {
  const number = Number(value || 0);
  return number.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function periodLabel(period) {
  if (!period) return '';
  if (period === 'one-time') return 'Pagamento Único';
  const [year, month] = String(period).split('-');
  const index = parseInt(month, 10) - 1;
  if (!MONTHS[index]) return period;
  return `${MONTHS[index]} ${year}`;
}

export function monthLabel(date = new Date()) {
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function currentMonthLabel(from = new Date()) {
  return monthLabel(new Date(from.getFullYear(), from.getMonth(), 1));
}

export function previousMonthLabel(from = new Date()) {
  return monthLabel(new Date(from.getFullYear(), from.getMonth() - 1, 1));
}

export function formatPeriodKey(year, month) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function addMonthsToPeriod(period, delta = 1) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(period || '').trim());
  if (!match) return '';
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const shifted = new Date(year, month - 1 + Number(delta || 0), 1);
  return formatPeriodKey(shifted.getFullYear(), shifted.getMonth() + 1);
}

export function defaultPeriodLabelForInvoice(invoice, from = new Date()) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String((invoice && invoice.period) || '').trim());
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    return monthLabel(new Date(year, month - 2, 1));
  }
  return previousMonthLabel(from);
}

export function isAnticipatedPeriod(period, from = new Date()) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(period || '').trim());
  if (!match) return false;
  const currentKey = formatPeriodKey(from.getFullYear(), from.getMonth() + 1);
  return String(period).trim() > currentKey;
}

export function suggestNextInvoicePeriod(service, from = new Date()) {
  const currentKey = formatPeriodKey(from.getFullYear(), from.getMonth() + 1);
  if (!service) return currentKey;
  if (service.type === 'one-time') return 'one-time';

  const existing = (service.invoices || [])
    .map((inv) => String(inv.period || '').trim())
    .filter((p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p));
  const existingSet = new Set(existing);

  let candidate = currentKey;
  if (existing.length > 0) {
    const maxExisting = existing.reduce((max, p) => (p > max ? p : max), existing[0]);
    const afterMax = addMonthsToPeriod(maxExisting, 1);
    if (afterMax > candidate) candidate = afterMax;
  } else if (service.billing && service.billing.startDate) {
    const startMatch = /^(\d{4})-(0[1-9]|1[0-2])/.exec(String(service.billing.startDate).trim());
    if (startMatch) {
      const startKey = `${startMatch[1]}-${startMatch[2]}`;
      if (startKey > candidate) candidate = startKey;
    }
  }

  while (existingSet.has(candidate)) {
    candidate = addMonthsToPeriod(candidate, 1);
  }
  return candidate;
}

export function validateManualInvoice({ service, period, issueDate, dueDate, baseAmount }) {
  const errors = {};
  let warning = '';
  const periodStr = String(period || '').trim();
  const isMonthPeriod = /^\d{4}-(0[1-9]|1[0-2])$/.test(periodStr);
  const invoices = (service && Array.isArray(service.invoices)) ? service.invoices : [];

  if (service && service.type === 'recurring') {
    if (!isMonthPeriod) {
      errors.period = 'Selecione um mês e ano válidos (ex.: Janeiro de 2027).';
    } else if (invoices.some((inv) => inv.period === periodStr)) {
      errors.period = `Já existe uma fatura para ${periodLabel(periodStr)} neste serviço.`;
    }
  } else {
    if (periodStr !== 'one-time' && !isMonthPeriod) {
      errors.period = 'Selecione um período válido.';
    } else if (periodStr !== 'one-time' && invoices.some((inv) => inv.period === periodStr)) {
      errors.period = `Já existe uma fatura para ${periodLabel(periodStr)} neste serviço.`;
    } else if (periodStr === 'one-time' && invoices.some((inv) => inv.period === 'one-time')) {
      warning = 'Este serviço já possui uma fatura de pagamento único. Uma nova fatura avulsa será adicionada.';
    }
  }

  const issueStr = String(issueDate || '').trim();
  const dueStr = String(dueDate || '').trim();
  const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;

  if (!isoDateRe.test(issueStr)) {
    errors.issueDate = 'Informe uma data de emissão válida.';
  }
  if (!isoDateRe.test(dueStr)) {
    errors.dueDate = 'Informe uma data de vencimento válida.';
  } else if (isoDateRe.test(issueStr) && dueStr < issueStr) {
    errors.dueDate = 'O vencimento não pode ser anterior à data de emissão.';
  }

  const amount = Number(baseAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    errors.baseAmount = 'Informe um valor base maior que zero.';
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    warning,
  };
}

export function cityLine(entity) {
  if (!entity) return '';
  const city = [entity.city, entity.state].filter(Boolean).join(' / ');
  return [city, entity.zip ? `CEP ${formatZip(entity.zip)}` : '']
    .filter(Boolean)
    .join(' · ');
}

// Unambiguous 32-char alphabet (omits 0, O, 1, I) for short tracking codes.
const INVOICE_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function shortInvoiceCode(seed) {
  const input = seed || Math.random().toString(36).slice(2);
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  let bits = (hash ^ (hash >>> 12)) >>> 0;
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += INVOICE_CODE_ALPHABET[bits & 31];
    bits >>>= 5;
  }
  return code;
}

// Deterministic per-invoice tracking code: BBX-YYYYMM-XXXX (or BBX-YYYYMMDD-XXXX for one-time).
export function buildInvoiceNumber({ invoice, service, client } = {}) {
  const periodMatch = /^(\d{4})-(\d{2})$/.exec(String((invoice && invoice.period) || ''));
  const issueDigits = onlyDigits(invoice && invoice.issueDate).slice(0, 8);
  const todayDigits = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const stamp = periodMatch
    ? `${periodMatch[1]}${periodMatch[2]}`
    : issueDigits.length === 8
      ? issueDigits
      : todayDigits;
  const seed = [
    client && client.id,
    service && service.id,
    invoice && invoice.id,
    invoice && invoice.period,
    invoice && invoice.issueDate,
  ]
    .filter(Boolean)
    .join(':');
  return `BBX-${stamp}-${shortInvoiceCode(seed)}`;
}

/**
 * Distributes `amount` across the real service items proportionally to their
 * cost, using the largest remainder method so the lines add up exactly.
 * Buffer items are internal adjustments and stay hidden from the client.
 */
export function buildRateioLines(items, amount) {
  const realItems = (items || [])
    .filter((item) => item.type !== 'buffer')
    .map((item) => ({
      id: item.id,
      name: item.name,
      detail: item.type === 'hourly' && item.value ? `${item.value}h` : '',
      subtotal: Number(item.subtotal || 0),
    }))
    .filter((item) => item.subtotal > 0);

  const totalCents = Math.round(Number(amount || 0) * 100);
  if (totalCents <= 0) return [];

  if (realItems.length === 0) {
    return [{ id: 'service', description: 'Serviço prestado no período', detail: '', amount: totalCents / 100 }];
  }

  const realCosts = realItems.reduce((sum, item) => sum + item.subtotal, 0);
  const factor = realCosts > 0 ? Number(amount || 0) / realCosts : 0;
  const entries = realItems.map((item) => {
    const exactCents = item.subtotal * factor * 100;
    const cents = Math.floor(exactCents);
    return { item, cents, remainder: exactCents - cents };
  });

  let missing = totalCents - entries.reduce((sum, entry) => sum + entry.cents, 0);
  const byRemainder = [...entries].sort((a, b) => b.remainder - a.remainder);
  let cursor = 0;
  while (missing > 0 && byRemainder.length > 0) {
    byRemainder[cursor % byRemainder.length].cents += 1;
    missing -= 1;
    cursor += 1;
  }

  return entries.map((entry) => ({
    id: entry.item.id,
    description: entry.item.name,
    detail: entry.item.detail,
    amount: entry.cents / 100,
  }));
}

export function emissionTotals(lines = [], discount = 0) {
  const subtotal = lines.reduce((sum, line) => sum + Number(line.amount || 0), 0);
  const off = Number(discount || 0);
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discount: Math.round(off * 100) / 100,
    total: Math.round((subtotal - off) * 100) / 100,
  };
}

// Default text for the payment instructions, derived from the billing rules.
export function defaultInstructions(billing, invoice) {
  const parts = [];
  if (billing && billing.lateFeeValue) {
    const fee = billing.lateFeeType === 'fixed'
      ? formatMoneyBR(billing.lateFeeValue)
      : `${billing.lateFeeValue}%`;
    parts.push(`Multa de ${fee} após o vencimento.`);
  }
  if (billing && billing.dailyInterestRate) {
    parts.push(`Juros de ${billing.dailyInterestRate}% ao dia após o vencimento.`);
  }
  if (invoice && invoice.carryOver && invoice.carryOver.fromPeriod) {
    parts.push(`Encargos de períodos anteriores já incluídos nesta fatura.`);
  }
  return parts.join(' ');
}

export function defaultEmission({ invoice, service, client, issuer, items, number }) {
  const lines = buildRateioLines(items, invoice.baseAmount);
  if (invoice.carryOver) {
    const charges = Number(invoice.carryOver.lateFee || 0) + Number(invoice.carryOver.interest || 0);
    if (charges > 0) {
      lines.push({
        id: 'carry-over',
        description: `Encargos de ${periodLabel(invoice.carryOver.fromPeriod) || 'períodos anteriores'}`,
        detail: 'Multa e juros por atraso',
        amount: Math.round(charges * 100) / 100,
      });
    }
  }
  return {
    number: number || buildInvoiceNumber({ invoice, service, client }),
    issuedAt: invoice.issueDate || new Date().toISOString().substring(0, 10),
    dueDate: invoice.dueDate || '',
    periodLabel: defaultPeriodLabelForInvoice(invoice),
    serviceName: service ? service.name : '',
    payer: {
      name: client ? client.name : '',
      document: client ? client.document || '' : '',
      address: client ? client.address || '' : '',
      district: client ? client.district || '' : '',
      city: client ? client.city || '' : '',
      state: client ? client.state || '' : '',
      zip: client ? client.zip || '' : '',
      email: client ? client.email || '' : '',
      phone: client ? client.phone || '' : '',
    },
    receiver: {
      legalName: issuer.legalName || '',
      document: issuer.document || '',
      address: issuer.address || '',
      district: issuer.district || '',
      city: issuer.city || '',
      state: issuer.state || '',
      zip: issuer.zip || '',
      email: issuer.email || '',
      phone: issuer.phone || '',
      site: issuer.site || '',
      footerNote: issuer.footerNote || '',
    },
    lines,
    discount: 0,
    notes: '',
    instructions: defaultInstructions(service ? service.billing : null, invoice),
    pixPayload: invoice.pixCode || '',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Every item that prevents the invoice from being issued.
 * `action` tells the UI where the user must go to fix it.
 */
export function validateEmission({ emission, pixValidation }) {
  const blockers = [];
  const push = (code, message, action) => blockers.push({ code, message, action });
  const receiver = emission.receiver || {};
  const payer = emission.payer || {};
  const totals = emissionTotals(emission.lines || [], emission.discount);

  if (!String(receiver.legalName || '').trim()) push('receiver.legalName', 'Razão social do emitente não informada.', 'issuer');
  if (onlyDigits(receiver.document).length !== 14 && onlyDigits(receiver.document).length !== 11) {
    push('receiver.document', 'CNPJ do emitente ausente ou inválido.', 'issuer');
  }
  if (!String(receiver.address || '').trim()) push('receiver.address', 'Endereço do emitente não informado.', 'issuer');
  if (!String(receiver.city || '').trim()) push('receiver.city', 'Cidade do emitente não informada.', 'issuer');
  if (!String(receiver.state || '').trim()) push('receiver.state', 'UF do emitente não informada.', 'issuer');
  if (onlyDigits(receiver.zip).length !== 8) push('receiver.zip', 'CEP do emitente ausente ou inválido.', 'issuer');
  if (!String(receiver.email || '').trim()) push('receiver.email', 'E-mail de contato do emitente não informado.', 'issuer');

  if (!String(payer.name || '').trim()) push('payer.name', 'Nome do pagador não informado.', 'client');
  const payerDoc = onlyDigits(payer.document).length;
  if (payerDoc !== 14 && payerDoc !== 11) push('payer.document', 'CNPJ/CPF do pagador ausente ou inválido.', 'client');
  if (!String(payer.address || '').trim()) push('payer.address', 'Endereço do pagador não informado.', 'client');
  if (!String(payer.city || '').trim()) push('payer.city', 'Cidade do pagador não informada.', 'client');
  if (!String(payer.state || '').trim()) push('payer.state', 'UF do pagador não informada.', 'client');
  if (onlyDigits(payer.zip).length !== 8) push('payer.zip', 'CEP do pagador ausente ou inválido.', 'client');

  if (!String(emission.number || '').trim()) push('emission.number', 'Número da fatura não informado.', 'form');
  if (!String(emission.issuedAt || '').trim()) push('emission.issuedAt', 'Data de emissão não informada.', 'form');
  if (!String(emission.dueDate || '').trim()) push('emission.dueDate', 'Vencimento não informado.', 'form');
  if (!String(emission.periodLabel || '').trim()) push('emission.periodLabel', 'Mês referente não informado.', 'form');
  if (!(emission.lines || []).some((line) => String(line.description || '').trim() && Number(line.amount) > 0)) {
    push('emission.lines', 'A discriminação precisa de ao menos uma linha com descrição e valor.', 'form');
  }
  if (!(totals.total > 0)) push('emission.total', 'O total da fatura precisa ser maior que zero.', 'form');
  if (pixValidation && !pixValidation.ok) push('pix', pixValidation.reason, 'pix');

  return blockers;
}

export function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// <cliente>-fatura-<mes-referencia>.pdf
export function invoiceFileName(emission) {
  const payer = slugify((emission.payer || {}).name) || 'cliente';
  const period = slugify(emission.periodLabel) || 'periodo';
  return `${payer}-fatura-${period}.pdf`;
}
