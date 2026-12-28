import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

import { validatePixPayload, buildQrCodeDataUrl } from "./pix.js";
import {
  MONTHS,
  formatDocument,
  formatZip,
  formatDateBR,
  formatMoneyBR,
  cityLine,
  buildInvoiceNumber,
  emissionTotals,
  currentMonthLabel,
  previousMonthLabel,
  isAnticipatedPeriod,
  suggestNextInvoicePeriod,
  validateManualInvoice,
  defaultEmission,
  validateEmission,
  invoiceFileName,
} from "./invoice.js";
import {
  roundMoney,
  todayLocalISO,
  shortMonthLabel,
  defaultTaxReserve,
  normalizeTaxReserve,
  normalizeExpenseClosing,
  getExpenseAddendumRevenue,
  getExpenseTotalRevenue,
  getExpenseAddendumTax,
  getExpenseProvisionTotal,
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
} from "./tax-reserve.js";

const firebaseConfig = {
  apiKey: "AIzaSyCXG1lmJacdOFfr4zZTkz5lHaA9oGk6NJo",
  authDomain: "bbex-management.firebaseapp.com",
  projectId: "bbex-management",
  storageBucket: "bbex-management.firebasestorage.app",
  messagingSenderId: "678795799098",
  appId: "1:678795799098:web:ae0819bc0f0c62239ae303",
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

const { createApp, nextTick } = Vue;

const THEME_STORAGE_KEY = "bbex-theme";
const VALUES_HIDDEN_STORAGE_KEY = "bbex-values-hidden";
const systemPrefersDark = () =>
  !!(
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
const resolveInitialTheme = () => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark") return true;
    if (stored === "light") return false;
  } catch (e) {
    /* localStorage unavailable */
  }
  return systemPrefersDark();
};
const resolveInitialValuesHidden = () => {
  try {
    return localStorage.getItem(VALUES_HIDDEN_STORAGE_KEY) === "true";
  } catch (e) {
    return false;
  }
};

const emptyClientForm = () => ({
  name: "",
  description: "",
  document: "",
  address: "",
  district: "",
  city: "",
  state: "",
  zip: "",
  email: "",
  phone: "",
});

const app = createApp({
  data() {
    return {
      isInitializing: true,
      isDataReady: false,
      loadError: "",
      isAuthenticated: false,
      userEmail: "",
      userUid: null,
      loginForm: { email: "", password: "" },
      loginError: "",
      isLoggingIn: false,
      isMobileMenuOpen: false,
      showUserMenu: false,
      showLogoutModal: false,

      syncStatus: "synced",
      syncTimeout: null,

      isDark: resolveInitialTheme(),
      hideValues: resolveInitialValuesHidden(),
      globalParams: {
        hourlyRate: 60,
        profitMargin: 50,
        taxMargin: 15,
      },
      issuer: {
        legalName: "",
        document: "",
        address: "",
        district: "",
        city: "",
        state: "",
        zip: "",
        email: "",
        phone: "",
        site: "",
        footerNote: "",
        bank: { name: "", agency: "", account: "" },
      },
      showIssuerBank: false,
      clients: [],
      expensesHistory: [],
      taxReserve: defaultTaxReserve(),

      selectedClientId: null,
      openServiceMenuId: null,
      serviceMenuOpenUp: false,
      serviceMenuMaxHeight: "280px",
      serviceFilters: {
        active: true,
        inactive: false,
        recurring: true,
        oneTime: true,
        onTime: true,
        overdue: true,
      },

      // Modals
      showNewClientModal: false,
      showNewServiceModal: false,
      showNewItemModal: false,
      showNewBufferModal: false,

      // Forms
      newClient: emptyClientForm(),
      newService: {
        name: "",
        type: "one-time",
        isActive: true,
      },

      targetServiceIdForNewItem: null,
      newItem: { name: "", type: "hourly", value: null },
      newBuffer: { value: null },

      // Edit Forms
      showEditClientModal: false,
      editClientData: { id: "", ...emptyClientForm() },

      showEditServiceModal: false,
      editServiceData: {
        id: "",
        name: "",
        type: "one-time",
        hourlyRate: 0,
        profitMargin: 0,
        taxMargin: 0,
        isActive: true,
      },

      showEditItemModal: false,
      showEditBufferModal: false,
      editItemServiceId: null,
      editItemData: { id: "", name: "", type: "hourly", value: null },
      editBufferData: { id: "", value: null },

      // Duplicate Service Modal
      showDuplicateServiceModal: false,
      targetServiceIdForDuplication: null,
      duplicateServiceName: "",

      // Expenses Modal
      showNewExpenseModal: false,
      showMonthPicker: false,
      monthAlreadyExistsError: false,
      editingExpenseId: null,
      pickerYear: new Date().getFullYear(),
      expenseChartPeriod: 6,
      newExpense: {
        month: "",
        rawMonth: "",
        regime: "CAIXA",
        faturamento: null,
        das: null,
        darf: null,
        aliquotaProvisao: 9.2,
        darfEstimado: null,
        proLaboreBruto: null,
        custos: null,
        aplicarAjustesPendentes: true,
      },

      // Tax Reserve Modals (UI-only, not persisted)
      showReserveSetupModal: false,
      reserveSetupForm: {
        saldoInicial: "",
        aliquotaProvisaoPadrao: 9.2,
        destinoSobraConciliacao: "DEVOLVER_AO_LUCRO",
        hasTransitionLiability: true,
        transitionMonth: "",
        transitionEstimatedAmount: "",
        transitionAllocatedAmount: "",
        transitionAllocatedTouched: false,
      },
      showReconcileModal: false,
      reconcileTargetType: null, // 'expense' | 'transition'
      reconcileTargetId: null,
      reconcileForm: {
        das: "",
        darf: "",
        date: "",
      },
      showReserveLedgerModal: false,
      showReserveManualForm: false,
      reserveManualForm: {
        direction: "credit",
        amount: "",
        date: "",
        description: "",
      },
      showAddendumModal: false,
      addendumExpenseId: null,
      addendumForm: {
        date: "",
        description: "",
        faturamentoExtra: "",
        aliquotaAplicada: 9.2,
        destinoSaldoLiquido: "PROXIMO_FECHAMENTO",
      },

      // Delete Confirmation Modal
      showDeleteModal: false,
      deleteEntityType: null, // 'client', 'service', 'item', 'expense'
      deleteTargetEntity: null,
      deleteParentEntityId: null, // Needed for items
      deleteConfirmationInput: "",
      deleteError: false,

      // UI states
      currentView: "dashboard",
      hoveredServiceCostsId: null,

      // Invoice / Billing
      selectedInvoiceServiceId: null,
      showBillingSettingsModal: false,
      billingSettingsForm: {
        enabled: false,
        startDate: "",
        dayOfMonth: 1,
        dueDays: 7,
        lateFeeType: 'percent',
        lateFeeValue: 2.0,
        dailyInterestRate: 0.033,
      },
      showMarkPaidModal: false,
      markPaidInvoiceId: null,
      receiptDownloading: false,
      markPaidForm: {
        date: "",
        paidAmount: "",
        notes: "",
        receiptBase64: null,
        receiptName: null,
        receiptMimeType: null,
        showProportional: false,
        proportionalDays: null,
        proportionalTotal: null,
      },
      showCreateInvoiceModal: false,
      createInvoiceForm: {
        periodMode: "month",
        periodMonth: "01",
        periodYear: new Date().getFullYear(),
        issueDate: "",
        dueDate: "",
        dueDateTouched: false,
        baseAmount: "",
      },
      showEditInvoiceModal: false,
      editInvoiceId: null,
      editInvoiceServiceId: null,
      editInvoiceForm: {
        issueDate: "",
        dueDate: "",
        baseAmount: "",
        hasCarryOver: false,
        carryOverLateFee: "",
        carryOverInterest: "",
        carryOverFromPeriod: "",
      },
      showInvoiceDetailModal: false,
      detailInvoice: null,
      showPixModal: false,
      pixInvoiceId: null,
      pixModalForm: {
        code: "",
        qrCodeDataUrl: null,
      },
      pixCopyStatus: null,
      pixSaveSuccess: false,
      pixSaveTimeout: null,

      // Invoice emission
      showEmissionModal: false,
      emissionTab: "preview",
      emissionInvoiceId: null,
      emissionForm: {
        number: "",
        issuedAt: "",
        dueDate: "",
        periodLabel: "",
        payer: {},
        receiver: {},
        lines: [],
        discount: 0,
        notes: "",
        instructions: "",
        pixPayload: "",
      },
      emissionPeriodMode: "prev",
      emissionQrDataUrl: null,
      isGeneratingPdf: false,
      emissionToast: null,
      emissionToastTimeout: null,

      // Client-Facing Invoice Breakdown
      showClientInvoiceModal: false,
      clientInvoiceServiceId: null,
      clientInvoiceCopyStatus: false,
      clientInvoiceCopyTimeout: null,
    };
  },
  computed: {
    selectedClient() {
      return this.clients.find((c) => c.id === this.selectedClientId);
    },
    filteredServices() {
      if (!this.selectedClient || !Array.isArray(this.selectedClient.services)) {
        return [];
      }
      const f = this.serviceFilters;
      return this.selectedClient.services.filter((service) => {
        const isRecurring = service.type === "recurring";
        const isInactive = isRecurring && service.isActive === false;
        const matchesActivity = isInactive ? f.inactive : f.active;
        const matchesType = isRecurring ? f.recurring : f.oneTime;
        const isOverdue = !!(
          ((service.billing && service.billing.enabled) ||
            (service.invoices && service.invoices.length > 0)) &&
          this.getServiceInvoiceSummary(service).overdue > 0
        );
        const matchesBilling = isOverdue ? f.overdue : f.onTime;
        return matchesActivity && matchesType && matchesBilling;
      });
    },
    isDefaultServiceFilter() {
      const f = this.serviceFilters;
      return (
        f.active === true &&
        f.inactive === false &&
        f.recurring === true &&
        f.oneTime === true &&
        f.onTime === true &&
        f.overdue === true
      );
    },
    clientInvoiceService() {
      if (!this.selectedClient || !this.clientInvoiceServiceId)
        return null;
      return (
        this.selectedClient.services.find(
          (service) => service.id === this.clientInvoiceServiceId,
        ) || null
      );
    },
    clientInvoiceBreakdown() {
      const service = this.clientInvoiceService;
      if (!service) return { items: [], total: 0 };

      // Buffer items are internal pricing adjustments and must not be
      // exposed to the client. Their value is diluted into the real items.
      const realItems = (service.items || [])
        .filter((item) => item.type !== "buffer")
        .map((item) => ({
          id: item.id,
          name: item.name,
          subtotal: this.calculateItemSubtotal(service, item),
        }))
        .filter((item) => item.subtotal > 0);

      const finalPrice = this.calculateFinalPrice(service);
      const totalCents = Math.round(finalPrice * 100);
      if (realItems.length === 0) {
        // Services priced only through an adjustment have no real item to
        // list, so present the amount as a single lump-sum line.
        const items =
          totalCents > 0
            ? [
                {
                  id: "__service__",
                  name: "Serviço",
                  value: totalCents / 100,
                },
              ]
            : [];
        return { items, total: totalCents / 100 };
      }

      const realCosts = realItems.reduce(
        (sum, item) => sum + item.subtotal,
        0,
      );
      const factor = realCosts > 0 ? finalPrice / realCosts : 0;

      const entries = realItems.map((item) => {
        const exactCents = item.subtotal * factor * 100;
        const cents = Math.floor(exactCents);
        return {
          id: item.id,
          name: item.name,
          cents,
          remainder: exactCents - cents,
        };
      });

      // Largest remainder method: distribute the leftover cents so the
      // lines add up exactly to the final price shown to the admin.
      let missingCents =
        totalCents - entries.reduce((sum, entry) => sum + entry.cents, 0);
      const byRemainder = [...entries].sort(
        (a, b) => b.remainder - a.remainder,
      );
      let cursor = 0;
      while (missingCents > 0) {
        byRemainder[cursor % byRemainder.length].cents += 1;
        missingCents -= 1;
        cursor += 1;
      }

      return {
        items: entries.map((entry) => ({
          id: entry.id,
          name: entry.name,
          value: entry.cents / 100,
        })),
        total: totalCents / 100,
      };
    },
    pixInvoice() {
      if (!this.selectedInvoiceService || !this.pixInvoiceId) return null;
      return (this.selectedInvoiceService.invoices || []).find((i) => i.id === this.pixInvoiceId) || null;
    },
    isPixCodeUnsaved() {
      const savedCode = (this.pixInvoice && this.pixInvoice.pixCode) ? this.pixInvoice.pixCode.trim() : '';
      const currentCode = this.pixModalForm.code ? this.pixModalForm.code.trim() : '';
      return currentCode !== savedCode;
    },
    emissionInvoice() {
      if (!this.selectedInvoiceService || !this.emissionInvoiceId) return null;
      return (this.selectedInvoiceService.invoices || []).find((i) => i.id === this.emissionInvoiceId) || null;
    },
    emissionSummary() {
      return emissionTotals(this.emissionForm.lines || [], this.emissionForm.discount);
    },
    emissionPixValidation() {
      return validatePixPayload(this.emissionForm.pixPayload);
    },
    emissionBlockers() {
      if (!this.showEmissionModal) return [];
      return validateEmission({
        emission: this.emissionForm,
        pixValidation: this.emissionPixValidation,
      });
    },
    emissionServiceName() {
      return this.selectedInvoiceService ? this.selectedInvoiceService.name : "";
    },
    emissionPeriodOptions() {
      return [
        { value: "prev", label: `${previousMonthLabel()} (padrão)` },
        { value: "current", label: currentMonthLabel() },
        { value: "custom", label: "Personalizado" },
      ];
    },
    getDeleteEntityTypeName() {
      if (this.deleteEntityType === "client") return "Cliente";
      if (this.deleteEntityType === "service") return "Serviço";
      if (this.deleteEntityType === "item") return "Item";
      if (this.deleteEntityType === "expense") return "Fechamento";
      if (this.deleteEntityType === "invoice") return "Fatura";
      return "";
    },
    isDeleteConfirmed() {
      if (!this.deleteTargetEntity) return false;
      if (this.deleteEntityType === "expense") {
        return this.deleteExpenseCheck.allowed;
      }
      // Items and invoices do not require string confirmation
      if (
        this.deleteEntityType === "item" ||
        this.deleteEntityType === "invoice"
      )
        return true;
      return (
        this.deleteConfirmationInput.trim() ===
        this.deleteTargetEntity.name.trim()
      );
    },
    deleteExpenseCheck() {
      if (this.deleteEntityType !== "expense" || !this.deleteTargetEntity) {
        return { allowed: true, reason: "" };
      }
      return canDeleteExpense(this.deleteTargetEntity, this.expensesHistory);
    },
    dashboardTotalClients() {
      return this.clients.length;
    },
    dashboardAReceber() {
      let total = 0;
      this.clients.forEach(client => {
        client.services.forEach(service => {
          if (!service.invoices) return;
          service.invoices.forEach(inv => {
            if (inv.status === 'pending' || inv.status === 'overdue') {
              total += this.getInvoiceTotal(inv);
            }
          });
        });
      });
      return total;
    },
    dashboardReceitaRecorrente() {
      return this.clients.reduce((total, client) => {
        return (
          total +
          client.services.reduce((srvTotal, service) => {
            if (
              service.type === "recurring" &&
              service.isActive !== false
            ) {
              return srvTotal + this.calculateFinalPrice(service);
            }
            return srvTotal;
          }, 0)
        );
      }, 0);
    },
    dashboardImpostosRecorrentes() {
      return this.clients.reduce((total, client) => {
        return (
          total +
          client.services.reduce((srvTotal, service) => {
            if (
              service.type === "recurring" &&
              service.isActive !== false
            ) {
              return srvTotal + this.calculateImpostos(service);
            }
            return srvTotal;
          }, 0)
        );
      }, 0);
    },
    dashboardLucroRecorrente() {
      return this.clients.reduce((total, client) => {
        return (
          total +
          client.services.reduce((srvTotal, service) => {
            if (
              service.type === "recurring" &&
              service.isActive !== false
            ) {
              return srvTotal + this.calculateLucro(service);
            }
            return srvTotal;
          }, 0)
        );
      }, 0);
    },
    sortedExpensesHistory() {
      // Sort by year and month descending
      const monthsOrder = {
        'Janeiro': 1, 'Fevereiro': 2, 'Março': 3, 'Abril': 4,
        'Maio': 5, 'Junho': 6, 'Julho': 7, 'Agosto': 8,
        'Setembro': 9, 'Outubro': 10, 'Novembro': 11, 'Dezembro': 12
      };
      return [...this.expensesHistory].sort((a, b) => {
        const [monthA, yearA] = a.month.split(' ');
        const [monthB, yearB] = b.month.split(' ');
        if (yearA !== yearB) {
          return parseInt(yearB) - parseInt(yearA);
        }
        return monthsOrder[monthB] - monthsOrder[monthA];
      });
    },
    selectedInvoiceService() {
      if (!this.selectedClientId || !this.selectedInvoiceServiceId) return null;
      const client = this.clients.find(c => c.id === this.selectedClientId);
      if (!client) return null;
      return client.services.find(s => s.id === this.selectedInvoiceServiceId) || null;
    },
    selectedServiceHasInvoicesOrBilling() {
      const service = this.selectedInvoiceService;
      if (!service) return false;
      return Boolean(
        (service.billing && service.billing.enabled) ||
        (service.invoices && service.invoices.length > 0)
      );
    },
    invoiceMonthOptions() {
      return MONTHS.map((label, idx) => ({
        value: String(idx + 1).padStart(2, "0"),
        label,
      }));
    },
    createInvoicePeriod() {
      if (this.createInvoiceForm.periodMode === "one-time") return "one-time";
      const year = String(this.createInvoiceForm.periodYear || "").trim().padStart(4, "0");
      const month = String(this.createInvoiceForm.periodMonth || "").trim().padStart(2, "0");
      return `${year}-${month}`;
    },
    createInvoiceValidation() {
      if (!this.showCreateInvoiceModal || !this.selectedInvoiceService) {
        return { ok: false, errors: {}, warning: "" };
      }
      return validateManualInvoice({
        service: this.selectedInvoiceService,
        period: this.createInvoicePeriod,
        issueDate: this.createInvoiceForm.issueDate,
        dueDate: this.createInvoiceForm.dueDate,
        baseAmount: this.parseBrCurrency(this.createInvoiceForm.baseAmount),
      });
    },
    isCreateInvoiceAnticipated() {
      if (this.createInvoiceForm.periodMode !== "month") return false;
      return isAnticipatedPeriod(this.createInvoicePeriod);
    },
    unlinkedPaidInvoices() {
      let count = 0;
      let total = 0;
      this.clients.forEach(c => {
        (c.services || []).forEach(s => {
          (s.invoices || []).forEach(inv => {
            if (inv.payment && !inv.fechamentoId && !inv.ignoredInClosing) {
              count++;
              total += this.getInvoiceTotal(inv);
            }
          });
        });
      });
      return { count, total };
    },
    isReserveConfigured() {
      return (
        (this.taxReserve.movements || []).length > 0 ||
        Boolean(this.taxReserve.transitionLiability)
      );
    },
    reserveBalance() {
      return calculateReserveBalance(this.taxReserve.movements);
    },
    openTaxLiability() {
      return calculateOpenTaxLiability(this.expensesHistory, this.taxReserve);
    },
    reserveCoverage() {
      return calculateCoverage(this.reserveBalance, this.openTaxLiability);
    },
    rbt12Summary() {
      return calculateRbt12(
        this.sortedExpensesHistory,
        this.taxReserve.rbt12Limit,
        this.taxReserve.rbt12AlertPct,
      );
    },
    pendingReserveAdjustments() {
      return getPendingAdjustments(this.expensesHistory, this.taxReserve);
    },
    sortedReserveMovements() {
      return [...(this.taxReserve.movements || [])].sort((a, b) => {
        const byDate = (b.date || "").localeCompare(a.date || "");
        if (byDate !== 0) return byDate;
        return (b.timestamp || 0) - (a.timestamp || 0);
      });
    },
    lastReserveMovement() {
      return this.sortedReserveMovements[0] || null;
    },
    openCompetenciaCount() {
      let count = this.expensesHistory.filter(
        (e) => e.regime === "COMPETENCIA" && e.status === "PROVISIONADO",
      ).length;
      if (
        this.taxReserve.transitionLiability?.enabled &&
        this.taxReserve.transitionLiability.status === "PENDENTE"
      ) {
        count += 1;
      }
      return count;
    },
    editingExpenseObject() {
      if (!this.editingExpenseId) return null;
      return (
        this.expensesHistory.find((e) => e.id === this.editingExpenseId) || null
      );
    },
    isEditingConciliatedExpense() {
      return Boolean(
        this.editingExpenseObject &&
          this.editingExpenseObject.regime === "COMPETENCIA" &&
          this.editingExpenseObject.status === "CONCILIADO",
      );
    },
    newExpenseCompetenciaPreview() {
      const editing = this.editingExpenseObject;
      const isEditingComp = editing && editing.regime === "COMPETENCIA";
      const faturamento = this.isEditingConciliatedExpense
        ? Number(editing.faturamento || 0)
        : this.parseBrCurrency(this.newExpense.faturamento);
      const aliquotaProvisao = this.isEditingConciliatedExpense
        ? Number(editing.aliquotaProvisao || 0)
        : Number(this.newExpense.aliquotaProvisao) || 0;
      const custos = this.parseBrCurrency(this.newExpense.custos);
      const proLaboreBruto = this.parseBrCurrency(this.newExpense.proLaboreBruto);
      const darfEstimado = this.parseBrCurrency(this.newExpense.darfEstimado);

      const ajusteCompetencia = isEditingComp
        ? Number(editing.ajusteCompetenciaAplicado || 0)
        : this.newExpense.aplicarAjustesPendentes
          ? this.pendingReserveAdjustments.totalConciliationAdjustment
          : 0;
      const creditoAdendos = isEditingComp
        ? Number(editing.creditoAdendosAplicado || 0)
        : this.newExpense.aplicarAjustesPendentes
          ? this.pendingReserveAdjustments.totalAddendumCredit
          : 0;

      // In edit mode for a PROVISIONADO closing, exclude its own existing provision from the baseline
      let baseBalance = this.reserveBalance;
      let baseLiability = this.openTaxLiability;
      if (isEditingComp && editing.status === "PROVISIONADO") {
        const ownProvision = Number(editing.impostoProvisionado || 0);
        baseBalance = roundMoney(baseBalance - ownProvision + ajusteCompetencia);
        baseLiability = roundMoney(Math.max(0, baseLiability - ownProvision));
      }

      return computeCompetenciaPreview({
        faturamento,
        aliquotaProvisao,
        custos,
        proLaboreBruto,
        darfEstimado,
        ajusteCompetencia,
        creditoAdendos,
        currentReserveBalance: baseBalance,
        currentOpenLiability: baseLiability,
      });
    },
    reconcileTargetExpense() {
      if (this.reconcileTargetType !== "expense" || !this.reconcileTargetId) {
        return null;
      }
      return (
        this.expensesHistory.find((e) => e.id === this.reconcileTargetId) || null
      );
    },
    reconcileTargetLabel() {
      if (this.reconcileTargetType === "transition") {
        return this.taxReserve.transitionLiability?.month || "Passivo de Transição";
      }
      return this.reconcileTargetExpense?.month || "";
    },
    reconcilePreview() {
      const dasReal = this.parseBrCurrency(this.reconcileForm.das);
      const darfReal = this.parseBrCurrency(this.reconcileForm.darf);
      const policy = this.taxReserve.destinoSobraConciliacao;

      if (this.reconcileTargetType === "transition") {
        const tl = this.taxReserve.transitionLiability;
        if (!tl) return null;
        const previousDebit = (this.taxReserve.movements || [])
          .filter((m) => m.fechamentoId === "__transition__" && m.type === "DEBITO_GUIA")
          .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
        const currentBalanceWithoutPrevDebit = roundMoney(this.reserveBalance - previousDebit);
        const openLiabilityAfterThis =
          tl.status === "PENDENTE"
            ? roundMoney(Math.max(0, this.openTaxLiability - Number(tl.estimatedAmount || 0)))
            : this.openTaxLiability;
        const provisionedAmount = roundMoney(tl.allocatedAmount ?? tl.estimatedAmount ?? 0);
        return computeReconciliationResult({
          provisionedAmount,
          dasReal,
          darfReal,
          policy,
          currentReserveBalance: currentBalanceWithoutPrevDebit,
          openLiabilityAfterThis,
        });
      }

      const exp = this.reconcileTargetExpense;
      if (!exp) return null;
      const previousDebit = (this.taxReserve.movements || [])
        .filter((m) => m.fechamentoId === exp.id && m.type === "DEBITO_GUIA")
        .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
      const currentBalanceWithoutPrevDebit = roundMoney(this.reserveBalance - previousDebit);
      const provisionedAmount = getExpenseProvisionTotal(exp);
      const openLiabilityAfterThis =
        exp.status === "PROVISIONADO"
          ? roundMoney(Math.max(0, this.openTaxLiability - provisionedAmount))
          : this.openTaxLiability;
      return computeReconciliationResult({
        provisionedAmount,
        dasReal,
        darfReal,
        policy,
        currentReserveBalance: currentBalanceWithoutPrevDebit,
        openLiabilityAfterThis,
      });
    },
    canUndoCurrentReconciliation() {
      if (this.reconcileTargetType === "transition") {
        const tl = this.taxReserve.transitionLiability;
        if (!tl || tl.status !== "CONCILIADO") return { allowed: false, reason: "" };
        return canUndoReconciliation(tl, this.expensesHistory);
      }
      const exp = this.reconcileTargetExpense;
      if (!exp || exp.status !== "CONCILIADO") return { allowed: false, reason: "" };
      return canUndoReconciliation(exp, this.expensesHistory);
    },
    addendumTargetExpense() {
      if (!this.addendumExpenseId) return null;
      return (
        this.expensesHistory.find((e) => e.id === this.addendumExpenseId) || null
      );
    },
    addendumPreview() {
      const faturamentoExtra = this.parseBrCurrency(this.addendumForm.faturamentoExtra);
      const aliq =
        this.addendumForm.destinoSaldoLiquido === "APENAS_RBT12"
          ? 0
          : Math.max(0, Number(this.addendumForm.aliquotaAplicada) || 0);
      const impostoProvisionadoExtra = roundMoney(faturamentoExtra * (aliq / 100));
      const saldoLiquido =
        this.addendumForm.destinoSaldoLiquido === "APENAS_RBT12"
          ? 0
          : roundMoney(faturamentoExtra - impostoProvisionadoExtra);
      const target = this.addendumTargetExpense;
      const inRbt12Window = target
        ? this.sortedExpensesHistory.slice(0, 12).some((e) => e.id === target.id)
        : false;
      const projectedRbt12 = inRbt12Window
        ? roundMoney(this.rbt12Summary.total + faturamentoExtra)
        : this.rbt12Summary.total;
      const reserveDelta =
        this.addendumForm.destinoSaldoLiquido === "MANTER_NA_RESERVA"
          ? roundMoney(impostoProvisionadoExtra + saldoLiquido)
          : impostoProvisionadoExtra;
      return {
        faturamentoExtra,
        aliquotaAplicada: roundMoney(aliq),
        impostoProvisionadoExtra,
        saldoLiquido,
        inRbt12Window,
        projectedRbt12,
        reserveDelta,
        projectedReserveBalance: roundMoney(this.reserveBalance + reserveDelta),
      };
    },
    reserveManualPreview() {
      const rawAmount = Math.abs(this.parseBrCurrency(this.reserveManualForm.amount));
      const delta = this.reserveManualForm.direction === "debit" ? -rawAmount : rawAmount;
      const projectedBalance = roundMoney(this.reserveBalance + delta);
      return {
        amount: rawAmount,
        delta: roundMoney(delta),
        projectedBalance,
        projectedCoverage: calculateCoverage(projectedBalance, this.openTaxLiability),
      };
    },
  },
  methods: {
    switchView(view) {
      this.currentView = view;
      if (view !== 'invoices') {
        this.selectedInvoiceServiceId = null;
      }
      if (view === "formulas" || view === "expenses") {
        this.selectedClientId = null;
      }
      // Sync URL hash — include client ID when on dashboard with a client
      const newHash = (view === 'dashboard' && this.selectedClientId)
        ? `#dashboard/${this.selectedClientId}`
        : `#${view}`;
      if (window.location.hash !== newHash) {
        window.location.hash = newHash;
      }
      nextTick(() => {
        this.refreshIcons();
      });
    },

    toggleServiceMenu(serviceId, event) {
      if (this.openServiceMenuId === serviceId) {
        this.openServiceMenuId = null;
        return;
      }
      if (event && event.currentTarget) {
        const rect = event.currentTarget.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom - 12;
        const spaceAbove = rect.top - 12;
        // Prefer the side of the viewport with more room for the popup.
        this.serviceMenuOpenUp = spaceBelow < spaceAbove;
        this.serviceMenuMaxHeight = `${Math.max(
          120,
          this.serviceMenuOpenUp ? spaceAbove : spaceBelow,
        )}px`;
      }
      this.openServiceMenuId = serviceId;
    },

    closeServiceMenu() {
      this.openServiceMenuId = null;
    },

    toggleServiceFilter(key) {
      if (Object.prototype.hasOwnProperty.call(this.serviceFilters, key)) {
        this.serviceFilters[key] = !this.serviceFilters[key];
        this.closeServiceMenu();
        this.refreshIcons();
      }
    },

    resetServiceFilters() {
      this.serviceFilters = {
        active: true,
        inactive: false,
        recurring: true,
        oneTime: true,
        onTime: true,
        overdue: true,
      };
      this.closeServiceMenu();
      this.refreshIcons();
    },

    showAllServiceFilters() {
      this.serviceFilters = {
        active: true,
        inactive: true,
        recurring: true,
        oneTime: true,
        onTime: true,
        overdue: true,
      };
      this.closeServiceMenu();
      this.refreshIcons();
    },

    serviceMenuAction(action, service) {
      if (!service) return;
      this.closeServiceMenu();
      if (action === "breakdown") this.openClientInvoiceModal(service);
      else if (action === "invoices") this.openInvoiceView(service.id);
      else if (action === "edit") this.openEditServiceModal(service);
      else if (action === "duplicate") this.openDuplicateServiceModal(service);
      else if (action === "delete") this.confirmDeleteService(service);
    },

    getClientReceitaRecorrente(client) {
      return client.services.reduce((total, service) => {
        if (service.type === "recurring" && service.isActive !== false) {
          return total + this.calculateFinalPrice(service);
        }
        return total;
      }, 0);
    },

    getClientLucroRecorrente(client) {
      return client.services.reduce((total, service) => {
        if (service.type === "recurring" && service.isActive !== false) {
          return total + this.calculateLucro(service);
        }
        return total;
      }, 0);
    },

    getClientLucroAjustado(client) {
      // calculateLucro already includes buffer subtotal, so no need to add separately
      return client.services.reduce((total, service) => {
        if (service.type === "recurring" && service.isActive !== false) {
          return total + this.calculateLucro(service);
        }
        return total;
      }, 0);
    },

    getClientImpostosRecorrentes(client) {
      return client.services.reduce((total, service) => {
        if (service.type === "recurring" && service.isActive !== false) {
          return total + this.calculateImpostos(service);
        }
        return total;
      }, 0);
    },

    getClientAReceber(client) {
      let total = 0;
      client.services.forEach(service => {
        if (!service.invoices) return;
        service.invoices.forEach(inv => {
          if (inv.status === 'pending' || inv.status === 'overdue') {
            total += this.getInvoiceTotal(inv);
          }
        });
      });
      return total;
    },

    // -- Core Math --
    calculateItemSubtotal(service, item) {
      if (item.type === "hourly") {
        const rate =
          service.hourlyRate !== undefined
            ? service.hourlyRate
            : this.globalParams.hourlyRate;
        return Number(item.value || 0) * rate;
      }
      if (item.type === "buffer") {
        const targetFinalPrice = Number(item.value || 0);
        const divisor = this.getDivisor(service);

        const otherCosts = (service.items || [])
          .filter((i) => i.id !== item.id && i.type !== "buffer")
          .reduce(
            (sum, i) => sum + this.calculateItemSubtotal(service, i),
            0,
          );

        const requiredSubtotal = targetFinalPrice * divisor - otherCosts;
        return requiredSubtotal > 0 ? requiredSubtotal : 0;
      }
      return Number(item.value || 0);
    },
    calculateServiceTotalCosts(service) {
      if (!service.items) return 0;
      return service.items.reduce(
        (sum, item) => sum + this.calculateItemSubtotal(service, item),
        0,
      );
    },
    getDivisor(service) {
      const taxMargin =
        service.taxMargin !== undefined
          ? service.taxMargin
          : this.globalParams.taxMargin;
      const profitMargin =
        service.profitMargin !== undefined
          ? service.profitMargin
          : this.globalParams.profitMargin;
      const taxMarginDec = taxMargin / 100;
      const profitMarginDec = profitMargin / 100;
      return 1 - (taxMarginDec + profitMarginDec);
    },
    canAddBuffer(serviceId, currentItemId = null) {
      if (!this.selectedClient) return false;
      const service = this.selectedClient.services.find(
        (s) => s.id === serviceId,
      );
      if (!service || !service.items) return false;

      const existingBuffer = service.items.find(
        (i) => i.type === "buffer",
      );
      if (!existingBuffer) return true; // No buffer exists yet

      // If editing the existing buffer item, allow it
      if (currentItemId && existingBuffer.id === currentItemId)
        return true;

      return false;
    },
    calculateCustosParaPainel(service) {
      if (!service.items) return 0;
      // Exclude buffer and BBex items from cost display
      return service.items
        .filter((i) => i.type !== "buffer" && !i.isBBEX)
        .reduce(
          (sum, item) => sum + this.calculateItemSubtotal(service, item),
          0,
        );
    },
    calculateFinalPrice(service) {
      const costs = this.calculateServiceTotalCosts(service);
      if (costs === 0) return 0;

      const divisor = this.getDivisor(service);

      if (divisor <= 0) return costs; // Prevent bad math but show basic costs instead of R$ 0,00
      return costs / divisor;
    },
    calculateImpostos(service) {
      if (
        this.calculateFinalPrice(service) === 0 ||
        this.getDivisor(service) <= 0
      )
        return 0;

      const finalPrice = this.calculateFinalPrice(service);
      const taxMargin =
        service.taxMargin !== undefined
          ? service.taxMargin
          : this.globalParams.taxMargin;

      return finalPrice * (taxMargin / 100);
    },
    calculateLucro(service) {
      if (
        this.calculateFinalPrice(service) === 0 ||
        this.getDivisor(service) <= 0
      )
        return 0;

      // Buffer adjustment contributes to profit, on top of markup-based profit
      const bufferSubtotal = (service.items || [])
        .filter((i) => i.type === "buffer")
        .reduce(
          (sum, i) => sum + this.calculateItemSubtotal(service, i),
          0,
        );

      const bbexSubtotal = (service.items || [])
        .filter((i) => i.isBBEX)
        .reduce(
          (sum, i) => sum + this.calculateItemSubtotal(service, i),
          0,
        );

      const finalPrice = this.calculateFinalPrice(service);
      const profitMargin =
        service.profitMargin !== undefined
          ? service.profitMargin
          : this.globalParams.profitMargin;

      return finalPrice * (profitMargin / 100) + bufferSubtotal + bbexSubtotal;
    },
    getServicePriceBreakdownPct(service) {
      const finalPrice = this.calculateFinalPrice(service);
      if (finalPrice <= 0 || this.getDivisor(service) <= 0) {
        return { costs: 0, profit: 0, tax: 0 };
      }
      const costsVal = Math.max(0, this.calculateCustosParaPainel(service));
      const profitVal = Math.max(0, this.calculateLucro(service));
      const taxVal = Math.max(0, this.calculateImpostos(service));
      const total = costsVal + profitVal + taxVal;
      if (total <= 0) return { costs: 0, profit: 0, tax: 0 };
      return {
        costs: (costsVal / total) * 100,
        profit: (profitVal / total) * 100,
        tax: (taxVal / total) * 100,
      };
    },

    // -- Helpers --
    formatCurrency(value) {
      return new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(value || 0);
    },
    /* Presentation-only mask: never use this when building strings that get persisted. */
    money(value) {
      return this.hideValues ? "R$ ••••" : this.formatCurrency(value);
    },
    maskMoneyInText(text) {
      if (!text) return "";
      return this.hideValues
        ? String(text).replace(/R\$\s?[\d.,-]+/g, "R$ ••••")
        : text;
    },
    toggleValues() {
      this.hideValues = !this.hideValues;
      try {
        localStorage.setItem(VALUES_HIDDEN_STORAGE_KEY, String(this.hideValues));
      } catch (e) {
        /* localStorage unavailable */
      }
    },
    parseBrCurrency(val) {
      if (!val) return 0;
      if (typeof val === 'number') return val;
      let str = String(val).replace(/R\$/gi, '').replace(/\s+/g, '').trim();
      if (!str) return 0;
      if (str.includes('.') && str.includes(',')) {
         str = str.replace(/\./g, '').replace(',', '.');
      } else if (str.includes(',')) {
         str = str.replace(',', '.');
      }
      const num = Number(str);
      return isNaN(num) ? 0 : num;
    },
    formatInputCurrency(statePath) {
      const keys = statePath.split(".");
      let obj = this;
      for (let i = 0; i < keys.length - 1; i++) {
        obj = obj[keys[i]];
      }
      const finalKey = keys[keys.length - 1];
      if (obj[finalKey] !== null && obj[finalKey] !== "") {
        const num = this.parseBrCurrency(obj[finalKey]);
        if (!isNaN(num)) {
          obj[finalKey] = num.toFixed(2).replace('.', ',');
        }
      }
    },
    generateId() {
      return Math.random().toString(36).substring(2, 9);
    },

    // -- Actions --
    selectClient(id) {
      this.selectedClientId = id;
      const newHash = id ? `#dashboard/${id}` : '#dashboard';
      if (window.location.hash !== newHash) {
        window.location.hash = newHash;
      }
    },
    applyRoute() {
      const hash = window.location.hash.replace('#', '') || 'dashboard';
      if (hash.startsWith('dashboard/')) {
        const parts = hash.split('/');
        const clientId = parts[1];
        const clientExists = this.clients.find(c => c.id === clientId);
        if (parts[2] === 'invoices' && parts[3] && clientExists) {
          const serviceId = parts[3];
          const serviceExists = clientExists.services.find(s => s.id === serviceId);
          if (serviceExists) {
            this.currentView = 'invoices';
            this.selectedClientId = clientId;
            this.selectedInvoiceServiceId = serviceId;
          } else {
            this.currentView = 'dashboard';
            this.selectedClientId = clientId;
            this.selectedInvoiceServiceId = null;
          }
        } else {
          this.currentView = 'dashboard';
          this.selectedClientId = clientExists ? clientId : null;
          this.selectedInvoiceServiceId = null;
        }
      } else if (['expenses', 'settings', 'formulas', 'dashboard'].includes(hash)) {
        this.currentView = hash;
        this.selectedClientId = null;
        this.selectedInvoiceServiceId = null;
      } else {
        this.currentView = 'dashboard';
        this.selectedClientId = null;
        this.selectedInvoiceServiceId = null;
      }
      nextTick(() => { this.refreshIcons(); });
    },

    createClient() {
      if (!this.newClient.name.trim()) return;
      const id = this.generateId();
      this.clients.push({
        id,
        ...this.newClient,
        name: this.newClient.name,
        services: [],
      });
      this.newClient = emptyClientForm();
      this.showNewClientModal = false;
      this.selectedClientId = id;
      this.refreshIcons();
    },

    openNewServiceModal() {
      this.newService = {
        name: "",
        type: "one-time",
        isActive: true,
      };
      this.showNewServiceModal = true;
    },
    createService() {
      if (!this.newService.name.trim() || !this.selectedClient) return;
      this.selectedClient.services.push({
        id: this.generateId(),
        name: this.newService.name,
        type: this.newService.type,
        isActive:
          this.newService.type === "recurring"
            ? this.newService.isActive
            : null,
        profitMargin: this.globalParams.profitMargin,
        taxMargin: this.globalParams.taxMargin,
        hourlyRate: this.globalParams.hourlyRate,
        isCollapsed: false,
        items: [],
        billing: { enabled: false, startDate: "", dayOfMonth: 1, dueDays: 7, lateFeeType: 'percent', lateFeeValue: 2.0, dailyInterestRate: 0.033 },
        invoices: [],
      });
      if (this.newService.type === "recurring" && this.newService.isActive === false) {
        this.serviceFilters.inactive = true;
      } else {
        this.serviceFilters.active = true;
      }
      if (this.newService.type === "recurring") {
        this.serviceFilters.recurring = true;
      } else {
        this.serviceFilters.oneTime = true;
      }
      this.serviceFilters.onTime = true;
      this.showNewServiceModal = false;
      this.refreshIcons();
    },

    openDuplicateServiceModal(service) {
      this.targetServiceIdForDuplication = service.id;
      this.duplicateServiceName = service.name + " (Cópia)";
      this.showDuplicateServiceModal = true;
    },
    confirmDuplicateService() {
      if (
        !this.duplicateServiceName.trim() ||
        !this.selectedClient ||
        !this.targetServiceIdForDuplication
      )
        return;

      const originalService = this.selectedClient.services.find(
        (s) => s.id === this.targetServiceIdForDuplication,
      );
      if (originalService) {
        const duplicatedService = JSON.parse(
          JSON.stringify(originalService),
        );
        duplicatedService.id = this.generateId();
        duplicatedService.name = this.duplicateServiceName;
        duplicatedService.isCollapsed = false;
        // Reset billing and invoices — they are unique per service instance
        duplicatedService.billing = { enabled: false, startDate: "", dayOfMonth: 1, dueDays: 7, lateFeeType: 'percent', lateFeeValue: 2.0, dailyInterestRate: 0.033 };
        duplicatedService.invoices = [];

        // Generate new IDs for items
        if (duplicatedService.items) {
          duplicatedService.items.forEach((item) => {
            item.id = this.generateId();
          });
        }

        this.selectedClient.services.push(duplicatedService);
      }

      this.showDuplicateServiceModal = false;
      this.refreshIcons();
    },

    openItemModal(serviceId) {
      this.targetServiceIdForNewItem = serviceId;
      this.newItem = { name: "", type: "hourly", value: null, isBBEX: false };
      this.showNewItemModal = true;
    },
    createItem() {
      if (
        !this.newItem.name.trim() ||
        !this.targetServiceIdForNewItem ||
        !this.selectedClient
      )
        return;
      const service = this.selectedClient.services.find(
        (s) => s.id === this.targetServiceIdForNewItem,
      );
      if (service) {
        service.items.push({
          id: this.generateId(),
          name: this.newItem.name,
          type: this.newItem.type,
          value: Number(this.newItem.value || 0),
          isBBEX: !!this.newItem.isBBEX,
        });
      }
      this.showNewItemModal = false;
      this.refreshIcons();
    },

    openBufferModal(serviceId) {
      this.targetServiceIdForNewItem = serviceId;
      this.newBuffer = { value: null };
      this.showNewBufferModal = true;
    },
    createBuffer() {
      if (!this.targetServiceIdForNewItem || !this.selectedClient) return;
      const service = this.selectedClient.services.find(
        (s) => s.id === this.targetServiceIdForNewItem,
      );
      if (service) {
        service.items.push({
          id: this.generateId(),
          name: "Ajuste de Preço",
          type: "buffer",
          value: Number(this.newBuffer.value || 0),
        });
      }
      this.showNewBufferModal = false;
      this.refreshIcons();
    },

    // -- Delete Confirmation Logic --
    confirmDeleteClient(client) {
      this.deleteEntityType = "client";
      this.deleteTargetEntity = client;
      this.deleteParentEntityId = null;
      this.openDeleteModal();
    },
    confirmDeleteService(service) {
      this.deleteEntityType = "service";
      this.deleteTargetEntity = service;
      this.deleteParentEntityId = this.selectedClientId;
      this.openDeleteModal();
    },
    confirmDeleteItem(service, item) {
      this.deleteEntityType = "item";
      this.deleteTargetEntity = item;
      this.deleteParentEntityId = service.id;
      this.openDeleteModal();
    },
    confirmDeleteExpense(expense) {
      this.deleteEntityType = "expense";
      this.deleteTargetEntity = expense; // We attach the ref to track id, will use dummy name down the line if needed
      this.deleteParentEntityId = null;
      this.openDeleteModal();
    },
    openDeleteModal() {
      this.deleteConfirmationInput = "";
      this.deleteError = false;
      this.showDeleteModal = true;
      this.refreshIcons();
    },
    closeDeleteModal() {
      this.showDeleteModal = false;
      setTimeout(() => {
        this.deleteEntityType = null;
        this.deleteTargetEntity = null;
        this.deleteParentEntityId = null;
      }, 300); // Wait for transition
    },
    executeDelete() {
      if (!this.isDeleteConfirmed) {
        this.deleteError = true;
        return;
      }

      if (this.deleteEntityType === "client") {
        this.clients = this.clients.filter(
          (c) => c.id !== this.deleteTargetEntity.id,
        );
        if (this.selectedClientId === this.deleteTargetEntity.id)
          this.selectedClientId = null;
      } else if (this.deleteEntityType === "service") {
        const client = this.clients.find(
          (c) => c.id === this.deleteParentEntityId,
        );
        if (client) {
          client.services = client.services.filter(
            (s) => s.id !== this.deleteTargetEntity.id,
          );
        }
      } else if (this.deleteEntityType === "item") {
        const client = this.clients.find(
          (c) => c.id === this.selectedClientId,
        );
        if (client) {
          const service = client.services.find(
            (s) => s.id === this.deleteParentEntityId,
          );
          if (service) {
            service.items = service.items.filter(
              (i) => i.id !== this.deleteTargetEntity.id,
            );
          }
        }
      } else if (this.deleteEntityType === "expense") {
        const check = canDeleteExpense(this.deleteTargetEntity, this.expensesHistory);
        if (!check.allowed) {
          this.deleteError = true;
          return;
        }
        const deletedId = this.deleteTargetEntity.id;
        this.expensesHistory = this.expensesHistory.filter(
          (e) => e.id !== deletedId,
        );
        // Release any adjustments/addendums that had been absorbed by this fechamento
        this.expensesHistory.forEach((e) => {
          if (e.ajusteAplicadoNoFechamentoId === deletedId) {
            e.ajusteAplicadoNoFechamentoId = null;
          }
          if (Array.isArray(e.adendos)) {
            e.adendos.forEach((a) => {
              if (a.aplicadoNoFechamentoId === deletedId) {
                a.aplicadoNoFechamentoId = null;
              }
            });
          }
        });
        if (
          this.taxReserve.transitionLiability &&
          this.taxReserve.transitionLiability.ajusteAplicadoNoFechamentoId === deletedId
        ) {
          this.taxReserve.transitionLiability.ajusteAplicadoNoFechamentoId = null;
        }
        // Remove ledger movements linked to this fechamento
        this.taxReserve.movements = (this.taxReserve.movements || []).filter(
          (m) => m.fechamentoId !== deletedId,
        );
        // Unlink any invoices that were tied to this fechamento
        this.clients.forEach(c => {
          (c.services || []).forEach(s => {
            (s.invoices || []).forEach(inv => {
              if (inv.fechamentoId === deletedId) {
                delete inv.fechamentoId;
              }
            });
          });
        });
        this.saveData();
      } else if (this.deleteEntityType === "invoice") {
        const client = this.clients.find(c => c.id === this.selectedClientId);
        if (client) {
          const service = client.services.find(s => s.id === this.deleteParentEntityId);
          if (service) {
            service.invoices = service.invoices.filter(i => i.id !== this.deleteTargetEntity.id);
          }
        }
      }

      this.closeDeleteModal();
    },

    // -- Tax Reserve Helpers exposed to template --
    getExpenseAddendumRevenue,
    getExpenseTotalRevenue,
    getExpenseAddendumTax,
    getExpenseProvisionTotal,
    getExpenseEffectiveTax,
    getExpenseTotalNetProfit,
    shortMonthLabel,
    canUndoReconciliation(target) {
      return canUndoReconciliation(target, this.expensesHistory);
    },
    canDeleteLedgerMovement(movement) {
      return canDeleteLedgerMovement(movement, this.taxReserve);
    },
    formatBrInput(value) {
      if (value === null || value === undefined || value === "") return "";
      const num = Number(value);
      if (!Number.isFinite(num)) return "";
      return num.toFixed(2).replace(".", ",");
    },
    ledgerTypeMeta(type) {
      const map = {
        SALDO_INICIAL: { label: "Saldo Inicial", cls: "bg-brand-500/10 text-brand-700 dark:text-brand-300" },
        CREDITO_PROVISAO: { label: "Provisão", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
        CREDITO_PROVISAO_ADENDO: { label: "Provisão Adendo", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
        APORTE_ADENDO: { label: "Aporte Adendo", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
        DEBITO_GUIA: { label: "Pagamento Guia", cls: "bg-rose-500/10 text-rose-700 dark:text-rose-400" },
        AJUSTE_CONCILIACAO: { label: "Conciliação", cls: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
        AJUSTE_MANUAL: { label: "Manual", cls: "bg-slate-500/10 text-slate-700 dark:text-slate-300" },
      };
      return map[type] || { label: type || "Outro", cls: "bg-slate-500/10 text-slate-700 dark:text-slate-300" };
    },
    reconciliationOutcomeMeta(outcome) {
      const map = {
        EXATO: {
          title: "Valor exato",
          tone: "emerald",
          badge: "Sem diferença",
        },
        SOBRA_PROXIMO_FECHAMENTO: {
          title: "Sobra será devolvida ao lucro",
          tone: "emerald",
          badge: "Sobra p/ próximo mês",
        },
        SOBRA_MANTIDA_NA_RESERVA: {
          title: "Sobra permanece na reserva como colchão",
          tone: "emerald",
          badge: "Mantido na reserva",
        },
        DEFICIT_ABSORVIDO_PELA_RESERVA: {
          title: "Déficit absorvido pelo colchão da reserva",
          tone: "amber",
          badge: "Absorvido pelo colchão",
        },
        DEFICIT_PARCIALMENTE_ABSORVIDO: {
          title: "Déficit parcialmente absorvido pelo colchão",
          tone: "amber",
          badge: "Recomposição parcial",
        },
        DEFICIT_PROXIMO_FECHAMENTO: {
          title: "Déficit será recomposto no próximo fechamento",
          tone: "rose",
          badge: "Recompor no próximo mês",
        },
      };
      return map[outcome] || map.EXATO;
    },

    // -- Tax Reserve Setup & Settings --
    openReserveSetupModal() {
      const latest = this.sortedExpensesHistory[0] || null;
      const defaultAliq = this.taxReserve.aliquotaProvisaoPadrao || 9.2;
      const suggestedEstimated = latest
        ? roundMoney(getExpenseTotalRevenue(latest) * (defaultAliq / 100))
        : 0;
      const existingTl = this.taxReserve.transitionLiability;
      this.reserveSetupForm = {
        saldoInicial: "",
        aliquotaProvisaoPadrao: defaultAliq,
        destinoSobraConciliacao: this.taxReserve.destinoSobraConciliacao || "DEVOLVER_AO_LUCRO",
        hasTransitionLiability: existingTl ? Boolean(existingTl.enabled) : Boolean(latest),
        transitionMonth: existingTl?.month || (latest ? latest.month : ""),
        transitionEstimatedAmount: existingTl
          ? this.formatBrInput(existingTl.estimatedAmount)
          : suggestedEstimated > 0
            ? this.formatBrInput(suggestedEstimated)
            : "",
        transitionAllocatedAmount: existingTl
          ? this.formatBrInput(existingTl.allocatedAmount)
          : "",
        transitionAllocatedTouched: Boolean(existingTl),
      };
      this.showReserveSetupModal = true;
      this.refreshIcons();
    },
    syncTransitionAllocatedFromSaldo() {
      if (!this.reserveSetupForm.transitionAllocatedTouched) {
        this.reserveSetupForm.transitionAllocatedAmount = this.reserveSetupForm.saldoInicial;
      }
    },
    saveReserveSetup() {
      const aliq = Math.max(0, Number(this.reserveSetupForm.aliquotaProvisaoPadrao) || 0);
      const policy =
        this.reserveSetupForm.destinoSobraConciliacao === "MANTER_NA_RESERVA"
          ? "MANTER_NA_RESERVA"
          : "DEVOLVER_AO_LUCRO";
      const saldoInicial = Math.max(0, this.parseBrCurrency(this.reserveSetupForm.saldoInicial));

      this.taxReserve.enabled = true;
      this.taxReserve.aliquotaProvisaoPadrao = roundMoney(aliq);
      this.taxReserve.destinoSobraConciliacao = policy;

      if (!Array.isArray(this.taxReserve.movements)) {
        this.taxReserve.movements = [];
      }
      const hasInitial = this.taxReserve.movements.some((m) => m.type === "SALDO_INICIAL");
      if (saldoInicial > 0 && !hasInitial) {
        this.taxReserve.movements.push({
          id: this.generateId(),
          date: todayLocalISO(),
          type: "SALDO_INICIAL",
          amount: roundMoney(saldoInicial),
          description: "Saldo inicial reservado na ativação da Conta de Provisão",
          fechamentoId: null,
          adendoId: null,
          referenceMonth: this.reserveSetupForm.transitionMonth || "",
          timestamp: Date.now(),
        });
      }

      const existingTl = this.taxReserve.transitionLiability;
      if (!existingTl || existingTl.status !== "CONCILIADO") {
        if (this.reserveSetupForm.hasTransitionLiability && this.reserveSetupForm.transitionMonth.trim()) {
          const estimatedAmount = Math.max(
            0,
            this.parseBrCurrency(this.reserveSetupForm.transitionEstimatedAmount),
          );
          const allocatedRaw = this.reserveSetupForm.transitionAllocatedAmount;
          const allocatedAmount =
            allocatedRaw !== "" && allocatedRaw !== null && allocatedRaw !== undefined
              ? Math.max(0, this.parseBrCurrency(allocatedRaw))
              : saldoInicial;
          this.taxReserve.transitionLiability = {
            enabled: true,
            month: this.reserveSetupForm.transitionMonth.trim(),
            estimatedAmount: roundMoney(estimatedAmount),
            allocatedAmount: roundMoney(allocatedAmount),
            status: "PENDENTE",
            dasReal: null,
            darfReal: null,
            conciliadoEm: null,
            diferencaConciliacao: null,
            ajustePendenteValor: null,
            absorbedByCushion: 0,
            ajusteAplicadoNoFechamentoId: null,
          };
        } else if (!existingTl) {
          this.taxReserve.transitionLiability = null;
        }
      }

      this.showReserveSetupModal = false;
      this.saveData();
      this.refreshIcons();
    },
    toggleReserveEnabled() {
      if (this.taxReserve.enabled) {
        this.taxReserve.enabled = false;
        this.saveData();
        this.refreshIcons();
        return;
      }
      if (!this.isReserveConfigured) {
        this.openReserveSetupModal();
        return;
      }
      this.taxReserve.enabled = true;
      this.saveData();
      this.refreshIcons();
    },

    // -- Reconciliation Actions --
    openReconcileModal(type, expense = null) {
      this.reconcileTargetType = type;
      if (type === "transition") {
        const tl = this.taxReserve.transitionLiability;
        if (!tl || !tl.enabled) return;
        this.reconcileTargetId = "__transition__";
        this.reconcileForm = {
          das: tl.dasReal !== null && tl.dasReal !== undefined ? this.formatBrInput(tl.dasReal) : "",
          darf: tl.darfReal !== null && tl.darfReal !== undefined ? this.formatBrInput(tl.darfReal) : "",
          date: tl.conciliadoEm || todayLocalISO(),
        };
      } else {
        if (!expense || expense.regime !== "COMPETENCIA") return;
        this.reconcileTargetId = expense.id;
        this.reconcileForm = {
          das: expense.status === "CONCILIADO" ? this.formatBrInput(expense.das) : "",
          darf: expense.status === "CONCILIADO" ? this.formatBrInput(expense.darf) : "",
          date: expense.conciliadoEm || todayLocalISO(),
        };
      }
      this.showReconcileModal = true;
      this.refreshIcons();
    },
    saveReconciliation() {
      const dasReal = Math.max(0, this.parseBrCurrency(this.reconcileForm.das));
      const darfReal = Math.max(0, this.parseBrCurrency(this.reconcileForm.darf));
      const date = this.reconcileForm.date || todayLocalISO();
      const policy = this.taxReserve.destinoSobraConciliacao;

      if (this.reconcileTargetType === "transition") {
        const tl = this.taxReserve.transitionLiability;
        if (!tl) return;
        if (tl.status === "CONCILIADO" && !canUndoReconciliation(tl, this.expensesHistory).allowed) {
          return;
        }
        // Remove previous transition debit for idempotency
        this.taxReserve.movements = (this.taxReserve.movements || []).filter(
          (m) => !(m.fechamentoId === "__transition__" && m.type === "DEBITO_GUIA"),
        );
        const currentBalance = calculateReserveBalance(this.taxReserve.movements);
        const openAfter =
          tl.status === "PENDENTE"
            ? roundMoney(Math.max(0, calculateOpenTaxLiability(this.expensesHistory, this.taxReserve) - Number(tl.estimatedAmount || 0)))
            : calculateOpenTaxLiability(this.expensesHistory, this.taxReserve);
        const provisionedAmount = roundMoney(tl.allocatedAmount ?? tl.estimatedAmount ?? 0);
        const result = computeReconciliationResult({
          provisionedAmount,
          dasReal,
          darfReal,
          policy,
          currentReserveBalance: currentBalance,
          openLiabilityAfterThis: openAfter,
        });
        Object.assign(tl, {
          status: "CONCILIADO",
          dasReal: result.dasReal,
          darfReal: result.darfReal,
          conciliadoEm: date,
          diferencaConciliacao: result.diferencaConciliacao,
          ajustePendenteValor: result.ajustePendenteValor,
          absorbedByCushion: result.absorbedByCushion,
          ajusteAplicadoNoFechamentoId: result.ajusteAplicadoNoFechamentoId,
        });
        if (result.impostoRealTotal > 0) {
          this.taxReserve.movements.push({
            id: this.generateId(),
            date,
            type: "DEBITO_GUIA",
            amount: roundMoney(-result.impostoRealTotal),
            description: `Guias de transição ${tl.month} (DAS ${this.formatCurrency(result.dasReal)} + DARF ${this.formatCurrency(result.darfReal)})`,
            fechamentoId: "__transition__",
            adendoId: null,
            referenceMonth: tl.month,
            timestamp: Date.now(),
          });
        }
      } else {
        const exp = this.reconcileTargetExpense;
        if (!exp) return;
        if (exp.status === "CONCILIADO" && !canUndoReconciliation(exp, this.expensesHistory).allowed) {
          return;
        }
        // Remove previous guide debit for idempotency
        this.taxReserve.movements = (this.taxReserve.movements || []).filter(
          (m) => !(m.fechamentoId === exp.id && m.type === "DEBITO_GUIA"),
        );
        const currentBalance = calculateReserveBalance(this.taxReserve.movements);
        const provisionedAmount = getExpenseProvisionTotal(exp);
        const totalRevenue = getExpenseTotalRevenue(exp);
        const openAfter =
          exp.status === "PROVISIONADO"
            ? roundMoney(Math.max(0, calculateOpenTaxLiability(this.expensesHistory, this.taxReserve) - provisionedAmount))
            : calculateOpenTaxLiability(this.expensesHistory, this.taxReserve);
        const result = computeReconciliationResult({
          provisionedAmount,
          dasReal,
          darfReal,
          policy,
          currentReserveBalance: currentBalance,
          openLiabilityAfterThis: openAfter,
        });
        exp.das = result.dasReal;
        exp.darf = result.darfReal;
        exp.status = "CONCILIADO";
        exp.conciliadoEm = date;
        exp.diferencaConciliacao = result.diferencaConciliacao;
        exp.ajustePendenteValor = result.ajustePendenteValor;
        exp.absorbedByCushion = result.absorbedByCushion;
        exp.ajusteAplicadoNoFechamentoId = result.ajusteAplicadoNoFechamentoId;
        exp.aliquotaEfetiva =
          totalRevenue > 0 ? roundMoney((result.impostoRealTotal / totalRevenue) * 100) : 0;
        if (result.impostoRealTotal > 0) {
          this.taxReserve.movements.push({
            id: this.generateId(),
            date,
            type: "DEBITO_GUIA",
            amount: roundMoney(-result.impostoRealTotal),
            description: `Guias ${exp.month} (DAS ${this.formatCurrency(result.dasReal)} + DARF ${this.formatCurrency(result.darfReal)})`,
            fechamentoId: exp.id,
            adendoId: null,
            referenceMonth: exp.month,
            timestamp: Date.now(),
          });
        }
      }

      this.showReconcileModal = false;
      this.saveData();
      this.refreshIcons();
    },
    undoReconciliation(type = null, expense = null) {
      const targetType = type || this.reconcileTargetType;
      if (targetType === "transition") {
        const tl = this.taxReserve.transitionLiability;
        if (!tl || !canUndoReconciliation(tl, this.expensesHistory).allowed) return;
        tl.status = "PENDENTE";
        tl.dasReal = null;
        tl.darfReal = null;
        tl.conciliadoEm = null;
        tl.diferencaConciliacao = null;
        tl.ajustePendenteValor = null;
        tl.absorbedByCushion = 0;
        tl.ajusteAplicadoNoFechamentoId = null;
        this.taxReserve.movements = (this.taxReserve.movements || []).filter(
          (m) => !(m.fechamentoId === "__transition__" && m.type === "DEBITO_GUIA"),
        );
      } else {
        const exp = expense || this.reconcileTargetExpense;
        if (!exp || !canUndoReconciliation(exp, this.expensesHistory).allowed) return;
        const provTotal = getExpenseProvisionTotal(exp);
        const totalRevenue = getExpenseTotalRevenue(exp);
        exp.das = 0;
        exp.darf = 0;
        exp.status = "PROVISIONADO";
        exp.conciliadoEm = null;
        exp.diferencaConciliacao = null;
        exp.ajustePendenteValor = null;
        exp.absorbedByCushion = 0;
        exp.ajusteAplicadoNoFechamentoId = null;
        exp.aliquotaEfetiva =
          totalRevenue > 0
            ? roundMoney((provTotal / totalRevenue) * 100)
            : Number(exp.aliquotaProvisao || 0);
        this.taxReserve.movements = (this.taxReserve.movements || []).filter(
          (m) => !(m.fechamentoId === exp.id && m.type === "DEBITO_GUIA"),
        );
      }
      this.showReconcileModal = false;
      this.saveData();
      this.refreshIcons();
    },

    // -- Addendum (Post-closing Invoices) Actions --
    openAddendumModal(expense) {
      if (!expense) return;
      this.addendumExpenseId = expense.id;
      const isComp = expense.regime === "COMPETENCIA";
      this.addendumForm = {
        date: todayLocalISO(),
        description: "",
        faturamentoExtra: "",
        aliquotaAplicada: isComp
          ? expense.aliquotaProvisao ?? this.taxReserve.aliquotaProvisaoPadrao
          : 0,
        destinoSaldoLiquido: isComp ? "PROXIMO_FECHAMENTO" : "APENAS_RBT12",
      };
      this.showAddendumModal = true;
      this.refreshIcons();
    },
    saveClosingAddendum() {
      const exp = this.addendumTargetExpense;
      if (!exp) return;
      const preview = this.addendumPreview;
      if (preview.faturamentoExtra <= 0) return;
      const adendoId = this.generateId();
      const date = this.addendumForm.date || todayLocalISO();
      const description =
        this.addendumForm.description.trim() || "Nota emitida após fechamento";
      const destinoSaldoLiquido = this.addendumForm.destinoSaldoLiquido;

      if (!Array.isArray(exp.adendos)) exp.adendos = [];
      exp.adendos.push({
        id: adendoId,
        date,
        description,
        faturamentoExtra: preview.faturamentoExtra,
        aliquotaAplicada: preview.aliquotaAplicada,
        impostoProvisionadoExtra: preview.impostoProvisionadoExtra,
        saldoLiquido: preview.saldoLiquido,
        destinoSaldoLiquido,
        aplicadoNoFechamentoId: null,
        timestamp: Date.now(),
      });

      if (preview.impostoProvisionadoExtra > 0) {
        this.taxReserve.movements.push({
          id: this.generateId(),
          date,
          type: "CREDITO_PROVISAO_ADENDO",
          amount: preview.impostoProvisionadoExtra,
          description: `Provisão adendo ${exp.month}: ${description} (${preview.aliquotaAplicada.toFixed(2).replace(".", ",")}%)`,
          fechamentoId: exp.id,
          adendoId,
          referenceMonth: exp.month,
          timestamp: Date.now(),
        });
      }
      if (destinoSaldoLiquido === "MANTER_NA_RESERVA" && preview.saldoLiquido > 0) {
        this.taxReserve.movements.push({
          id: this.generateId(),
          date,
          type: "APORTE_ADENDO",
          amount: preview.saldoLiquido,
          description: `Saldo líquido adendo mantido na reserva (${exp.month}): ${description}`,
          fechamentoId: exp.id,
          adendoId,
          referenceMonth: exp.month,
          timestamp: Date.now(),
        });
      }
      if (exp.regime === "COMPETENCIA" && exp.status === "CONCILIADO") {
        const totalRevenue = getExpenseTotalRevenue(exp);
        const realTax = roundMoney((Number(exp.das) || 0) + (Number(exp.darf) || 0));
        exp.aliquotaEfetiva =
          totalRevenue > 0 ? roundMoney((realTax / totalRevenue) * 100) : 0;
      }

      this.addendumForm.description = "";
      this.addendumForm.faturamentoExtra = "";
      this.saveData();
      this.refreshIcons();
    },
    deleteClosingAddendum(expense, addendum) {
      if (!expense || !addendum || addendum.aplicadoNoFechamentoId) return;
      expense.adendos = (expense.adendos || []).filter((a) => a.id !== addendum.id);
      this.taxReserve.movements = (this.taxReserve.movements || []).filter(
        (m) => m.adendoId !== addendum.id,
      );
      if (expense.regime === "COMPETENCIA" && expense.status === "CONCILIADO") {
        const totalRevenue = getExpenseTotalRevenue(expense);
        const realTax = roundMoney((Number(expense.das) || 0) + (Number(expense.darf) || 0));
        expense.aliquotaEfetiva =
          totalRevenue > 0 ? roundMoney((realTax / totalRevenue) * 100) : 0;
      }
      this.saveData();
      this.refreshIcons();
    },

    // -- Reserve Ledger Manual Movements --
    openReserveLedgerModal() {
      this.showReserveManualForm = false;
      this.reserveManualForm = {
        direction: "credit",
        amount: "",
        date: todayLocalISO(),
        description: "",
      };
      this.showReserveLedgerModal = true;
      this.refreshIcons();
    },
    toggleReserveManualForm() {
      this.showReserveManualForm = !this.showReserveManualForm;
      if (this.showReserveManualForm && !this.reserveManualForm.date) {
        this.reserveManualForm.date = todayLocalISO();
      }
      this.refreshIcons();
    },
    saveReserveManualMovement() {
      const amount = Math.abs(this.parseBrCurrency(this.reserveManualForm.amount));
      const description = this.reserveManualForm.description.trim();
      if (amount <= 0 || !description) return;
      const signed =
        this.reserveManualForm.direction === "debit"
          ? roundMoney(-amount)
          : roundMoney(amount);
      this.taxReserve.movements.push({
        id: this.generateId(),
        date: this.reserveManualForm.date || todayLocalISO(),
        type: "AJUSTE_MANUAL",
        amount: signed,
        description,
        fechamentoId: null,
        adendoId: null,
        referenceMonth: "",
        timestamp: Date.now(),
      });
      this.reserveManualForm = {
        direction: "credit",
        amount: "",
        date: todayLocalISO(),
        description: "",
      };
      this.showReserveManualForm = false;
      this.saveData();
      this.refreshIcons();
    },
    deleteReserveManualMovement(movement) {
      if (!canDeleteLedgerMovement(movement, this.taxReserve)) return;
      this.taxReserve.movements = (this.taxReserve.movements || []).filter(
        (m) => m.id !== movement.id,
      );
      this.saveData();
      this.refreshIcons();
    },

    // -- Expense Actions --
    openNewExpenseModal() {
      this.showMonthPicker = false;
      this.monthAlreadyExistsError = false;
      this.editingExpenseId = null;
      this.newExpense = {
        month: "",
        rawMonth: "",
        regime: this.taxReserve.enabled ? "COMPETENCIA" : "CAIXA",
        faturamento: null,
        das: null,
        darf: null,
        aliquotaProvisao: this.taxReserve.aliquotaProvisaoPadrao || 9.2,
        darfEstimado: null,
        proLaboreBruto: null,
        custos: null,
        aplicarAjustesPendentes: true,
      };
      this.showNewExpenseModal = true;
    },
    openEditExpenseModal(expense) {
      this.showMonthPicker = false;
      this.monthAlreadyExistsError = false;
      this.editingExpenseId = expense.id;

      const [monthStr, year] = expense.month.split(' ');
      const monthsObj = {'Janeiro': '01', 'Fevereiro': '02', 'Março': '03', 'Abril': '04', 'Maio': '05', 'Junho': '06', 'Julho': '07', 'Agosto': '08', 'Setembro': '09', 'Outubro': '10', 'Novembro': '11', 'Dezembro': '12'};
      const rawMonthStr = `${year}-${monthsObj[monthStr]}`;

      this.newExpense = {
        month: expense.month,
        rawMonth: rawMonthStr,
        regime: expense.regime || "CAIXA",
        faturamento: expense.faturamento ? this.formatBrInput(expense.faturamento) : null,
        das: expense.das ? this.formatBrInput(expense.das) : null,
        darf: expense.darf ? this.formatBrInput(expense.darf) : null,
        aliquotaProvisao:
          expense.aliquotaProvisao !== undefined && expense.aliquotaProvisao !== null
            ? expense.aliquotaProvisao
            : this.taxReserve.aliquotaProvisaoPadrao || 9.2,
        darfEstimado:
          expense.darfEstimado !== undefined && expense.darfEstimado !== null
            ? this.formatBrInput(expense.darfEstimado)
            : null,
        proLaboreBruto: expense.proLaboreBruto ? this.formatBrInput(expense.proLaboreBruto) : null,
        custos: expense.custos ? this.formatBrInput(expense.custos) : null,
        aplicarAjustesPendentes: false,
      };
      this.showNewExpenseModal = true;
    },
    saveNewExpense() {
      this.monthAlreadyExistsError = false;
      if (!this.newExpense.rawMonth) return;

      const [year, monthStr] = this.newExpense.rawMonth.split('-');
      const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
      const formattedMonth = `${months[parseInt(monthStr, 10) - 1]} ${year}`;

      // Check for duplicates
      const isDuplicate = this.expensesHistory.some(e => e.month === formattedMonth && e.id !== this.editingExpenseId);
      if (isDuplicate) {
        this.monthAlreadyExistsError = true;
        return;
      }

      this.newExpense.month = formattedMonth;

      if (this.newExpense.regime === "COMPETENCIA") {
        const preview = this.newExpenseCompetenciaPreview;
        const aliqStr = preview.aliquotaProvisao.toFixed(2).replace(".", ",");

        if (this.editingExpenseId) {
          const expenseIndex = this.expensesHistory.findIndex(e => e.id === this.editingExpenseId);
          if (expenseIndex !== -1) {
            const existing = this.expensesHistory[expenseIndex];
            if (existing.status === "CONCILIADO") {
              // Conciliated closing: do not alter revenue, provision or ledger amounts
              this.expensesHistory[expenseIndex] = {
                ...existing,
                month: formattedMonth,
                custos: preview.custos,
                proLaboreBruto: preview.proLaboreBruto,
                darfEstimado: preview.darfEstimado,
                proLaboreLiquido: preview.proLaboreLiquido,
                lucro: preview.antecipacaoLucros,
              };
            } else {
              this.expensesHistory[expenseIndex] = {
                ...existing,
                month: formattedMonth,
                faturamento: preview.faturamento,
                aliquotaProvisao: preview.aliquotaProvisao,
                impostoProvisionado: preview.impostoProvisionado,
                darfEstimado: preview.darfEstimado,
                proLaboreBruto: preview.proLaboreBruto,
                custos: preview.custos,
                proLaboreLiquido: preview.proLaboreLiquido,
                lucro: preview.antecipacaoLucros,
                aliquotaEfetiva: preview.aliquotaEfetiva,
              };
              const movIdx = (this.taxReserve.movements || []).findIndex(
                (m) => m.fechamentoId === existing.id && m.type === "CREDITO_PROVISAO",
              );
              if (preview.impostoProvisionado > 0) {
                if (movIdx !== -1) {
                  this.taxReserve.movements[movIdx] = {
                    ...this.taxReserve.movements[movIdx],
                    amount: preview.impostoProvisionado,
                    referenceMonth: formattedMonth,
                    description: `Provisão ${formattedMonth} (${aliqStr}%)`,
                  };
                } else {
                  this.taxReserve.movements.push({
                    id: this.generateId(),
                    date: todayLocalISO(),
                    type: "CREDITO_PROVISAO",
                    amount: preview.impostoProvisionado,
                    description: `Provisão ${formattedMonth} (${aliqStr}%)`,
                    fechamentoId: existing.id,
                    adendoId: null,
                    referenceMonth: formattedMonth,
                    timestamp: Date.now(),
                  });
                }
              } else if (movIdx !== -1) {
                this.taxReserve.movements.splice(movIdx, 1);
              }
              (this.taxReserve.movements || []).forEach((m) => {
                if (m.fechamentoId === existing.id && m.type === "AJUSTE_CONCILIACAO") {
                  m.referenceMonth = formattedMonth;
                }
              });
            }
          }
        } else {
          const novoFechamentoId = this.generateId();
          const pending = this.newExpense.aplicarAjustesPendentes
            ? this.pendingReserveAdjustments
            : { conciliationItems: [], totalConciliationAdjustment: 0, addendumItems: [], totalAddendumCredit: 0 };

          this.expensesHistory.push({
            id: novoFechamentoId,
            month: formattedMonth,
            regime: "COMPETENCIA",
            status: "PROVISIONADO",
            faturamento: preview.faturamento,
            das: 0,
            darf: 0,
            aliquotaProvisao: preview.aliquotaProvisao,
            impostoProvisionado: preview.impostoProvisionado,
            darfEstimado: preview.darfEstimado,
            proLaboreBruto: preview.proLaboreBruto,
            custos: preview.custos,
            proLaboreLiquido: preview.proLaboreLiquido,
            lucro: preview.antecipacaoLucros,
            aliquotaEfetiva: preview.aliquotaEfetiva,
            conciliadoEm: null,
            diferencaConciliacao: null,
            ajustePendenteValor: null,
            absorbedByCushion: 0,
            ajusteAplicadoNoFechamentoId: null,
            ajusteCompetenciaAplicado: pending.totalConciliationAdjustment,
            creditoAdendosAplicado: pending.totalAddendumCredit,
            adendos: [],
            timestamp: Date.now(),
          });

          // Mark absorbed conciliation adjustments and addendums
          pending.conciliationItems.forEach((item) => {
            if (item.sourceType === "transition" && this.taxReserve.transitionLiability) {
              this.taxReserve.transitionLiability.ajusteAplicadoNoFechamentoId = novoFechamentoId;
            } else {
              const target = this.expensesHistory.find((e) => e.id === item.sourceId);
              if (target) target.ajusteAplicadoNoFechamentoId = novoFechamentoId;
            }
          });
          pending.addendumItems.forEach((item) => {
            const target = this.expensesHistory.find((e) => e.id === item.expenseId);
            const ad = target && Array.isArray(target.adendos)
              ? target.adendos.find((a) => a.id === item.addendumId)
              : null;
            if (ad) ad.aplicadoNoFechamentoId = novoFechamentoId;
          });

          // Record ledger movements
          const movDate = todayLocalISO();
          if (preview.impostoProvisionado > 0) {
            this.taxReserve.movements.push({
              id: this.generateId(),
              date: movDate,
              type: "CREDITO_PROVISAO",
              amount: preview.impostoProvisionado,
              description: `Provisão ${formattedMonth} (${aliqStr}%)`,
              fechamentoId: novoFechamentoId,
              adendoId: null,
              referenceMonth: formattedMonth,
              timestamp: Date.now(),
            });
          }
          if (Math.abs(pending.totalConciliationAdjustment) >= 0.01) {
            const isSurplus = pending.totalConciliationAdjustment > 0;
            this.taxReserve.movements.push({
              id: this.generateId(),
              date: movDate,
              type: "AJUSTE_CONCILIACAO",
              amount: roundMoney(-pending.totalConciliationAdjustment),
              description: isSurplus
                ? `Devolução de sobra de conciliação ao lucro (${formattedMonth}): ${this.formatCurrency(pending.totalConciliationAdjustment)}`
                : `Recomposição de déficit de conciliação (${formattedMonth}): ${this.formatCurrency(Math.abs(pending.totalConciliationAdjustment))}`,
              fechamentoId: novoFechamentoId,
              adendoId: null,
              referenceMonth: formattedMonth,
              timestamp: Date.now() + 1,
            });
          }

          // Link all eligible paid invoices to this new fechamento
          this.clients.forEach(c => {
            (c.services || []).forEach(s => {
              (s.invoices || []).forEach(inv => {
                if (inv.payment && !inv.fechamentoId && !inv.ignoredInClosing) {
                  inv.fechamentoId = novoFechamentoId;
                }
              });
            });
          });
        }

        this.showNewExpenseModal = false;
        this.saveData();
        this.refreshIcons();
        return;
      }

      // Legacy CAIXA mode (unchanged formulas)
      const faturamento = this.parseBrCurrency(this.newExpense.faturamento);
      const das = this.parseBrCurrency(this.newExpense.das);
      const darf = this.parseBrCurrency(this.newExpense.darf);
      const proLaboreBruto = this.parseBrCurrency(this.newExpense.proLaboreBruto);
      const custos = this.parseBrCurrency(this.newExpense.custos);

      const proLaboreLiquido = roundMoney(proLaboreBruto - darf);
      const lucro = roundMoney(faturamento - das - darf - custos - proLaboreLiquido);
      const aliquotaEfetiva =
        faturamento > 0 ? ((das + darf) / faturamento) * 100 : 0;

      if (this.editingExpenseId) {
        const expenseIndex = this.expensesHistory.findIndex(e => e.id === this.editingExpenseId);
        if (expenseIndex !== -1) {
          this.expensesHistory[expenseIndex] = {
            ...this.expensesHistory[expenseIndex],
            month: this.newExpense.month,
            faturamento,
            das,
            darf,
            proLaboreBruto,
            custos,
            proLaboreLiquido,
            lucro,
            aliquotaEfetiva
          };
        }
      } else {
        const novoFechamentoId = this.generateId();
        this.expensesHistory.push({
          id: novoFechamentoId,
          month: this.newExpense.month,
          regime: "CAIXA",
          status: "HISTORICO",
          faturamento,
          das,
          darf,
          proLaboreBruto,
          custos,
          proLaboreLiquido,
          lucro,
          aliquotaEfetiva,
          adendos: [],
          timestamp: Date.now(),
        });
        // Link all eligible paid invoices to this new fechamento
        this.clients.forEach(c => {
          (c.services || []).forEach(s => {
            (s.invoices || []).forEach(inv => {
              if (inv.payment && !inv.fechamentoId && !inv.ignoredInClosing) {
                inv.fechamentoId = novoFechamentoId;
              }
            });
          });
        });
      }

      this.showNewExpenseModal = false;
      this.saveData();
      this.refreshIcons();
    },

    // -- Month Picker Actions --
    openMonthPicker() {
      if (this.newExpense.rawMonth) {
        const [y] = this.newExpense.rawMonth.split('-');
        this.pickerYear = parseInt(y, 10);
      } else {
        this.pickerYear = new Date().getFullYear();
      }
      this.showMonthPicker = true;
      this.refreshIcons(); // to render chevron icons in dropdown
    },
    selectMonth(monthIndex) {
      const m = (monthIndex + 1).toString().padStart(2, '0');
      this.newExpense.rawMonth = `${this.pickerYear}-${m}`;
      this.showMonthPicker = false;
    },
    prevPickerYear() {
      this.pickerYear--;
    },
    nextPickerYear() {
      this.pickerYear++;
    },
    getFormattedDisplayMonth() {
      if (!this.newExpense.rawMonth) return '';
      const [y, m] = this.newExpense.rawMonth.split('-');
      const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
      return `${months[parseInt(m, 10) - 1]} ${y}`;
    },

    // -- Edit Actions --
    openEditClientModal() {
      if (this.selectedClient) {
        this.editClientData = { ...this.selectedClient };
        this.showEditClientModal = true;
      }
    },
    saveEditClient() {
      if (!this.editClientData.name.trim()) return;
      const client = this.clients.find(
        (c) => c.id === this.editClientData.id,
      );
      if (client) {
        Object.assign(client, {
          name: this.editClientData.name,
          description: this.editClientData.description,
          document: this.editClientData.document,
          address: this.editClientData.address,
          district: this.editClientData.district,
          city: this.editClientData.city,
          state: this.editClientData.state,
          zip: this.editClientData.zip,
          email: this.editClientData.email,
          phone: this.editClientData.phone,
        });
      }
      if (this.showEmissionModal) this.applyPayerFromClient();
      this.showEditClientModal = false;
      this.refreshIcons();
    },

    openEditServiceModal(service) {
      this.editServiceData = { ...service };
      this.showEditServiceModal = true;
    },
    saveEditService() {
      if (!this.editServiceData.name.trim() || !this.selectedClient)
        return;
      const service = this.selectedClient.services.find(
        (s) => s.id === this.editServiceData.id,
      );
      if (service) {
        service.name = this.editServiceData.name;
        service.type = this.editServiceData.type;
        service.isActive =
          this.editServiceData.type === "recurring"
            ? this.editServiceData.isActive
            : null;
        service.hourlyRate = this.editServiceData.hourlyRate;
        service.profitMargin = this.editServiceData.profitMargin;
        service.taxMargin = this.editServiceData.taxMargin;
      }
      this.showEditServiceModal = false;
      this.refreshIcons();
    },

    openEditItemModal(serviceId, item) {
      this.editItemServiceId = serviceId;
      this.editItemData = { ...item };
      this.showEditItemModal = true;
    },
    saveEditItem() {
      if (
        !this.editItemData.name.trim() ||
        !this.editItemServiceId ||
        !this.selectedClient
      )
        return;
      const service = this.selectedClient.services.find(
        (s) => s.id === this.editItemServiceId,
      );
      if (service) {
        const item = service.items.find(
          (i) => i.id === this.editItemData.id,
        );
        if (item) {
          item.name = this.editItemData.name;
          item.type = this.editItemData.type;
          item.value = Number(this.editItemData.value || 0);
          item.isBBEX = !!this.editItemData.isBBEX;
        }
      }
      this.showEditItemModal = false;
      this.refreshIcons();
    },

    openEditBufferModal(serviceId, item) {
      this.editItemServiceId = serviceId;
      this.editBufferData = { id: item.id, value: item.value };
      this.showEditBufferModal = true;
    },
    saveEditBuffer() {
      if (!this.editItemServiceId || !this.selectedClient) return;
      const service = this.selectedClient.services.find(
        (s) => s.id === this.editItemServiceId,
      );
      if (service) {
        const item = service.items.find(
          (i) => i.id === this.editBufferData.id,
        );
        if (item) {
          item.value = Number(this.editBufferData.value || 0);
        }
      }
      this.showEditBufferModal = false;
      this.refreshIcons();
    },

    // -- Invoice / Billing --
    formatDate(dateStr) {
      if (!dateStr) return '-';
      const [y, m, d] = dateStr.split('-');
      return `${d}/${m}/${y}`;
    },
    formatPeriod(period) {
      if (!period) return '-';
      if (period === 'one-time') return 'Pagamento Único';
      const [y, m] = period.split('-');
      const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
      return `${months[parseInt(m, 10) - 1]} ${y}`;
    },
    addDays(dateStr, days) {
      const [y, m, d] = String(dateStr || '').split('-').map(Number);
      if (!y || !m || !d) return '';
      return todayLocalISO(new Date(y, m - 1, d + Number(days || 0)));
    },
    daysInMonth(year, month) {
      return new Date(year, month, 0).getDate();
    },
    getInvoiceTotal(invoice) {
      const carryFee = invoice.carryOver
        ? (Number(invoice.carryOver.lateFee || 0) + Number(invoice.carryOver.interest || 0))
        : 0;
      return Number(invoice.baseAmount || 0) + carryFee;
    },
    getServiceInvoiceSummary(service) {
      if (!service || !service.invoices) return { paid: 0, pending: 0, overdue: 0, totalPaid: 0, totalPending: 0, totalOverdue: 0 };
      const result = { paid: 0, pending: 0, overdue: 0, totalPaid: 0, totalPending: 0, totalOverdue: 0 };
      service.invoices.forEach(inv => {
        const total = this.getInvoiceTotal(inv);
        if (inv.status === 'paid') {
          result.paid++;
          result.totalPaid += inv.payment ? Number(inv.payment.paidAmount || 0) : total;
        } else if (inv.status === 'pending') {
          result.pending++;
          result.totalPending += total;
        } else if (inv.status === 'overdue') {
          result.overdue++;
          result.totalOverdue += total;
        }
      });
      return result;
    },
    computeAllInvoices() {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = todayLocalISO(today);
      this.clients.forEach(client => {
        client.services.forEach(service => {
          if (!service.invoices) service.invoices = [];
          const billing = service.billing;
          const billingEnabled = Boolean(billing && billing.enabled && billing.startDate);

          if (billingEnabled) {
            const dueDays = billing.dueDays !== undefined && billing.dueDays !== null
              ? Number(billing.dueDays)
              : 7;

            if (service.type === 'one-time') {
              const existing = service.invoices.find(inv => inv.period === 'one-time');
              if (!existing) {
                const dueDate = this.addDays(billing.startDate, dueDays);
                service.invoices.push({
                  id: this.generateId(),
                  period: 'one-time',
                  issueDate: billing.startDate,
                  dueDate: dueDate,
                  baseAmount: this.calculateFinalPrice(service),
                  status: 'pending',
                  ignoredInClosing: false,
                });
              }
            } else if (service.type === 'recurring') {
              const startDate = new Date(billing.startDate + 'T00:00:00');
              let cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
              while (true) {
                const year = cursor.getFullYear();
                const monthNum = cursor.getMonth() + 1;
                const month = monthNum.toString().padStart(2, '0');
                const day = Math.min(billing.dayOfMonth || 1, this.daysInMonth(year, monthNum));
                const issueDate = `${year}-${month}-${day.toString().padStart(2, '0')}`;
                // Only create invoices whose issue date has already been reached
                if (issueDate > todayStr) break;
                const period = `${year}-${month}`;
                const existing = service.invoices.find(inv => inv.period === period);
                if (!existing) {
                  const dueDate = this.addDays(issueDate, dueDays);
                  service.invoices.push({
                    id: this.generateId(),
                    period: period,
                    issueDate: issueDate,
                    dueDate: dueDate,
                    baseAmount: this.calculateFinalPrice(service),
                    status: 'pending',
                    ignoredInClosing: false,
                  });
                }
                cursor = new Date(year, cursor.getMonth() + 1, 1);
              }
            }
          }

          if (service.invoices.length === 0) return;

          // Sort ascending by period, then issueDate, then id
          const periodKey = inv => inv.period === 'one-time' ? '0000-00' : inv.period;
          service.invoices.sort((a, b) => {
            const byPeriod = periodKey(a).localeCompare(periodKey(b));
            if (byPeriod !== 0) return byPeriod;
            const byIssue = String(a.issueDate || '').localeCompare(String(b.issueDate || ''));
            if (byIssue !== 0) return byIssue;
            return String(a.id || '').localeCompare(String(b.id || ''));
          });

          // Recompute status and carry-over
          service.invoices.forEach((inv, idx) => {
            if (inv.payment) {
              inv.status = 'paid';
            } else if (inv.dueDate < todayStr) {
              inv.status = 'overdue';
            } else {
              inv.status = 'pending';
            }
            // Inject carry-over into next unpaid invoice when billing is enabled and this one is overdue
            if (billingEnabled && inv.status === 'overdue' && idx < service.invoices.length - 1) {
              const nextInv = service.invoices[idx + 1];
              if (!nextInv.carryOver && !nextInv.payment) {
                const dueDateObj = new Date(inv.dueDate + 'T00:00:00');
                const daysLate = Math.max(0, Math.floor((today - dueDateObj) / (1000 * 60 * 60 * 24)));
                let lateFeeAmt = 0;
                if (billing.lateFeeType === 'percent') {
                  lateFeeAmt = (Number(billing.lateFeeValue || 0) / 100) * Number(inv.baseAmount || 0);
                } else {
                  lateFeeAmt = Number(billing.lateFeeValue || 0);
                }
                const interest = (Number(billing.dailyInterestRate || 0) / 100) * daysLate * Number(inv.baseAmount || 0);
                nextInv.carryOver = {
                  lateFee: lateFeeAmt,
                  interest: interest,
                  fromPeriod: inv.period,
                  description: `Encargos de ${this.formatPeriod(inv.period)}: multa ${this.formatCurrency(lateFeeAmt)} + juros ${this.formatCurrency(interest)} (${daysLate} dia(s) de atraso)`,
                };
              }
            }
          });
        });
      });
    },
    openClientInvoiceModal(service) {
      this.clientInvoiceServiceId = service.id;
      this.showClientInvoiceModal = true;
      this.clientInvoiceCopyStatus = false;
      this.refreshIcons();
    },
    closeClientInvoiceModal() {
      this.showClientInvoiceModal = false;
      this.clientInvoiceServiceId = null;
      this.clientInvoiceCopyStatus = false;
      if (this.clientInvoiceCopyTimeout) {
        clearTimeout(this.clientInvoiceCopyTimeout);
        this.clientInvoiceCopyTimeout = null;
      }
    },
    copyClientInvoiceTable() {
      const breakdown = this.clientInvoiceBreakdown;
      if (!breakdown.items.length) return;

      const money = (value) => value.toFixed(2).replace(".", ",");
      const rows = [
        ["Item", "Valor (R$)"],
        ...breakdown.items.map((item) => [item.name, money(item.value)]),
        ["Total", money(breakdown.total)],
      ];
      const tsv = rows.map((row) => row.join("\t")).join("\n");

      const escapeHtml = (value) =>
        String(value).replace(
          /[&<>"']/g,
          (char) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;",
            })[char],
        );
      const htmlRows = rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`,
        )
        .join("");
      const html = `<table border="1" cellspacing="0" cellpadding="4">${htmlRows}</table>`;

      const showCopied = () => {
        this.clientInvoiceCopyStatus = true;
        if (this.clientInvoiceCopyTimeout)
          clearTimeout(this.clientInvoiceCopyTimeout);
        this.clientInvoiceCopyTimeout = setTimeout(() => {
          this.clientInvoiceCopyStatus = false;
          this.clientInvoiceCopyTimeout = null;
        }, 2500);
      };

      const fallbackCopy = () => {
        const el = document.createElement("textarea");
        el.value = tsv;
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
        showCopied();
      };

      if (navigator.clipboard && window.ClipboardItem) {
        navigator.clipboard
          .write([
            new window.ClipboardItem({
              "text/plain": new Blob([tsv], { type: "text/plain" }),
              "text/html": new Blob([html], { type: "text/html" }),
            }),
          ])
          .then(showCopied)
          .catch((err) => {
            console.error("Erro ao copiar tabela:", err);
            fallbackCopy();
          });
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(tsv)
          .then(showCopied)
          .catch(() => fallbackCopy());
      } else {
        fallbackCopy();
      }
    },
    openInvoiceView(serviceId) {
      if (!this.selectedClientId) return;
      this.selectedInvoiceServiceId = serviceId;
      this.currentView = 'invoices';
      const newHash = `#dashboard/${this.selectedClientId}/invoices/${serviceId}`;
      if (window.location.hash !== newHash) window.location.hash = newHash;
      this.computeAllInvoices();
      nextTick(() => { this.refreshIcons(); });
    },
    openBillingSettingsModal() {
      const service = this.selectedInvoiceService;
      if (!service) return;
      const b = service.billing || {};
      this.billingSettingsForm = {
        enabled: !!b.enabled,
        startDate: b.startDate || '',
        dayOfMonth: b.dayOfMonth || 1,
        dueDays: b.dueDays || 7,
        lateFeeType: b.lateFeeType || 'percent',
        lateFeeValue: b.lateFeeValue !== undefined ? b.lateFeeValue : 2.0,
        dailyInterestRate: b.dailyInterestRate !== undefined ? b.dailyInterestRate : 0.033,
      };
      this.showBillingSettingsModal = true;
    },
    saveBillingSettings() {
      const service = this.selectedInvoiceService;
      if (!service) return;
      if (this.billingSettingsForm.enabled && !this.billingSettingsForm.startDate) return;
      service.billing = {
        enabled: this.billingSettingsForm.enabled,
        startDate: this.billingSettingsForm.startDate,
        dayOfMonth: Number(this.billingSettingsForm.dayOfMonth) || 1,
        dueDays: Number(this.billingSettingsForm.dueDays) || 7,
        lateFeeType: this.billingSettingsForm.lateFeeType,
        lateFeeValue: Number(this.billingSettingsForm.lateFeeValue) || 0,
        dailyInterestRate: Number(this.billingSettingsForm.dailyInterestRate) || 0,
      };
      this.computeAllInvoices();
      this.showBillingSettingsModal = false;
      this.saveData();
      nextTick(() => { this.refreshIcons(); });
    },
    openMarkPaidModal(invoiceId) {
      const service = this.selectedInvoiceService;
      if (!service) return;
      const inv = service.invoices.find(i => i.id === invoiceId);
      if (!inv) return;
      this.markPaidInvoiceId = invoiceId;
      const today = todayLocalISO();
      const defaultAmount = this.getInvoiceTotal(inv);
      this.markPaidForm = {
        date: today,
        paidAmount: defaultAmount.toFixed(2).replace('.', ','),
        notes: '',
        receiptBase64: null,
        receiptName: null,
        receiptMimeType: null,
        showProportional: false,
        proportionalDays: null,
        proportionalTotal: null,
      };
      this.showMarkPaidModal = true;
    },
    recalcProportionalAmount() {
      const service = this.selectedInvoiceService;
      if (!service) return;
      const inv = service.invoices.find(i => i.id === this.markPaidInvoiceId);
      if (!inv) return;
      const days = Number(this.markPaidForm.proportionalDays || 0);
      const total = Number(this.markPaidForm.proportionalTotal || 0);
      if (days > 0 && total > 0) {
        const proportional = (Number(inv.baseAmount || 0) / total) * days;
        this.markPaidForm.paidAmount = proportional.toFixed(2).replace('.', ',');
      }
    },
    async handleReceiptUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        this.markPaidForm.receiptBase64 = e.target.result.split(',')[1];
        this.markPaidForm.receiptName = file.name;
        this.markPaidForm.receiptMimeType = file.type;
      };
      reader.readAsDataURL(file);
    },
    async saveMarkPaid() {
      const service = this.selectedInvoiceService;
      if (!service) return;
      const inv = service.invoices.find(i => i.id === this.markPaidInvoiceId);
      if (!inv) return;
      const paidAmount = this.parseBrCurrency(this.markPaidForm.paidAmount);
      // Save receipt blob to its own subcollection document (avoids 1MB limit on main doc)
      if (this.markPaidForm.receiptBase64 && this.userUid) {
        await setDoc(doc(db, "users", this.userUid, "receipts", inv.id), {
          base64: this.markPaidForm.receiptBase64,
          mimeType: this.markPaidForm.receiptMimeType || '',
          name: this.markPaidForm.receiptName || 'nota-fiscal',
        });
      }
      inv.payment = {
        date: this.markPaidForm.date,
        paidAmount: paidAmount,
        notes: this.markPaidForm.notes,
        receiptName: this.markPaidForm.receiptName || null,
        receiptMimeType: this.markPaidForm.receiptMimeType || null,
      };
      inv.status = 'paid';
      this.computeAllInvoices();
      this.showMarkPaidModal = false;
      this.saveData();
      nextTick(() => { this.refreshIcons(); });
    },
    openInvoiceDetailModal(invoice) {
      this.detailInvoice = invoice;
      this.showInvoiceDetailModal = true;
    },
    closeInvoiceDetailModal() {
      this.showInvoiceDetailModal = false;
      setTimeout(() => { this.detailInvoice = null; }, 300);
    },
    async undoMarkPaid() {
      const service = this.selectedInvoiceService;
      if (!service || !this.detailInvoice) return;
      const inv = service.invoices.find(i => i.id === this.detailInvoice.id);
      if (!inv) return;
      // Delete receipt from subcollection if one was attached
      if (inv.payment?.receiptName && this.userUid) {
        try {
          await deleteDoc(doc(db, "users", this.userUid, "receipts", inv.id));
        } catch (e) {
          console.error('Erro ao deletar recibo da subcoleção', e);
        }
      }
      delete inv.payment;
      this.computeAllInvoices();
      this.closeInvoiceDetailModal();
      this.saveData();
      nextTick(() => { this.refreshIcons(); });
    },
    async downloadReceipt(invoice) {
      if (!invoice.payment || !invoice.payment.receiptName) return;
      this.receiptDownloading = true;
      try {
        const snap = await getDoc(doc(db, "users", this.userUid, "receipts", invoice.id));
        if (!snap.exists()) {
          alert('Recibo não encontrado no servidor.');
          return;
        }
        const { base64, mimeType, name } = snap.data();
        const a = document.createElement('a');
        a.href = `data:${mimeType};base64,${base64}`;
        a.download = name || 'nota-fiscal';
        a.click();
      } catch (e) {
        console.error('Erro ao baixar recibo', e);
        alert('Erro ao baixar o recibo.');
      } finally {
        this.receiptDownloading = false;
      }
    },
    openCreateInvoiceModal() {
      const service = this.selectedInvoiceService;
      if (!service) return;
      const now = new Date();
      const suggested = suggestNextInvoicePeriod(service, now);
      let periodMode = "month";
      let periodMonth = String(now.getMonth() + 1).padStart(2, "0");
      let periodYear = now.getFullYear();
      if (suggested === "one-time") {
        periodMode = "one-time";
      } else {
        const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(suggested);
        if (match) {
          periodYear = parseInt(match[1], 10);
          periodMonth = match[2];
        }
      }
      const issueDate = todayLocalISO(now);
      const dueDays = service.billing && service.billing.dueDays !== undefined && service.billing.dueDays !== null
        ? Number(service.billing.dueDays)
        : 7;
      const dueDate = this.addDays(issueDate, dueDays);
      const baseAmount = this.calculateFinalPrice(service).toFixed(2).replace(".", ",");
      this.createInvoiceForm = {
        periodMode,
        periodMonth,
        periodYear,
        issueDate,
        dueDate,
        dueDateTouched: false,
        baseAmount,
      };
      this.showCreateInvoiceModal = true;
      this.refreshIcons();
    },
    onCreateInvoiceIssueDateChange() {
      const service = this.selectedInvoiceService;
      if (!service || this.createInvoiceForm.dueDateTouched || !this.createInvoiceForm.issueDate) return;
      const dueDays = service.billing && service.billing.dueDays !== undefined && service.billing.dueDays !== null
        ? Number(service.billing.dueDays)
        : 7;
      this.createInvoiceForm.dueDate = this.addDays(this.createInvoiceForm.issueDate, dueDays);
    },
    closeCreateInvoiceModal() {
      this.showCreateInvoiceModal = false;
    },
    saveCreateInvoice() {
      const service = this.selectedInvoiceService;
      if (!service || !this.createInvoiceValidation.ok) return;
      if (!service.invoices) service.invoices = [];
      const dueDate = this.createInvoiceForm.dueDate;
      service.invoices.push({
        id: this.generateId(),
        period: this.createInvoicePeriod,
        issueDate: this.createInvoiceForm.issueDate,
        dueDate,
        baseAmount: roundMoney(this.parseBrCurrency(this.createInvoiceForm.baseAmount)),
        status: dueDate < todayLocalISO() ? "overdue" : "pending",
        ignoredInClosing: false,
        manual: true,
      });
      this.computeAllInvoices();
      this.showCreateInvoiceModal = false;
      this.saveData();
      nextTick(() => { this.refreshIcons(); });
    },
    openEditInvoiceModal(invoice) {
      this.editInvoiceId = invoice.id;
      this.editInvoiceServiceId = this.selectedInvoiceServiceId;
      this.editInvoiceForm = {
        issueDate: invoice.issueDate || '',
        dueDate: invoice.dueDate || '',
        baseAmount: Number(invoice.baseAmount || 0).toFixed(2).replace('.', ','),
        hasCarryOver: !!invoice.carryOver,
        carryOverLateFee: invoice.carryOver ? String(Number(invoice.carryOver.lateFee || 0).toFixed(2)).replace('.', ',') : '',
        carryOverInterest: invoice.carryOver ? String(Number(invoice.carryOver.interest || 0).toFixed(2)).replace('.', ',') : '',
        carryOverFromPeriod: invoice.carryOver ? invoice.carryOver.fromPeriod : '',
      };
      this.showEditInvoiceModal = true;
    },
    saveEditInvoice() {
      if (!this.selectedClientId) return;
      const client = this.clients.find(c => c.id === this.selectedClientId);
      if (!client) return;
      const service = client.services.find(s => s.id === this.editInvoiceServiceId);
      if (!service) return;
      const inv = service.invoices.find(i => i.id === this.editInvoiceId);
      if (!inv) return;
      inv.issueDate = this.editInvoiceForm.issueDate;
      inv.dueDate = this.editInvoiceForm.dueDate;
      inv.baseAmount = this.parseBrCurrency(this.editInvoiceForm.baseAmount);
      if (this.editInvoiceForm.hasCarryOver) {
        const lateFee = this.parseBrCurrency(this.editInvoiceForm.carryOverLateFee);
        const interest = this.parseBrCurrency(this.editInvoiceForm.carryOverInterest);
        inv.carryOver = {
          lateFee,
          interest,
          fromPeriod: this.editInvoiceForm.carryOverFromPeriod,
          description: `Encargos de ${this.formatPeriod(this.editInvoiceForm.carryOverFromPeriod)}: multa ${this.formatCurrency(lateFee)} + juros ${this.formatCurrency(interest)}`,
        };
      } else {
        delete inv.carryOver;
      }
      // Recompute status for this invoice only
      const todayStr = todayLocalISO();
      if (!inv.payment) {
        inv.status = inv.dueDate < todayStr ? 'overdue' : 'pending';
      }
      this.showEditInvoiceModal = false;
      this.saveData();
      nextTick(() => { this.refreshIcons(); });
    },
    confirmDeleteInvoice(invoice) {
      this.deleteEntityType = 'invoice';
      this.deleteTargetEntity = invoice;
      this.deleteParentEntityId = this.selectedInvoiceServiceId;
      this.openDeleteModal();
    },
    toggleInvoiceIgnored(inv) {
      inv.ignoredInClosing = !inv.ignoredInClosing;
      this.saveData();
      nextTick(() => { this.refreshIcons(); });
    },
    openPixModal(invoice) {
      this.pixInvoiceId = invoice.id;
      this.pixModalForm = {
        code: invoice.pixCode || '',
        qrCodeDataUrl: null,
      };
      this.pixCopyStatus = null;
      this.pixSaveSuccess = false;
      if (this.pixSaveTimeout) clearTimeout(this.pixSaveTimeout);
      this.showPixModal = true;
      if (invoice.pixCode && invoice.pixCode.trim()) {
        nextTick(() => { this.generatePixQrCode(); });
      }
    },
    savePixCode() {
      if (!this.selectedInvoiceService || !this.pixInvoiceId || !this.isPixCodeUnsaved) return;
      const inv = (this.selectedInvoiceService.invoices || []).find(i => i.id === this.pixInvoiceId);
      if (!inv) return;
      inv.pixCode = this.pixModalForm.code.trim();
      if (this.showEmissionModal && this.pixInvoiceId === this.emissionInvoiceId) {
        this.emissionForm.pixPayload = inv.pixCode;
        this.refreshEmissionQr();
      }
      this.saveData();
      this.pixSaveSuccess = true;
      if (this.pixSaveTimeout) clearTimeout(this.pixSaveTimeout);
      this.pixSaveTimeout = setTimeout(() => {
        this.pixSaveSuccess = false;
      }, 5000);
      nextTick(() => { this.refreshIcons(); });
    },
    generatePixQrCode() {
      const code = this.pixModalForm.code ? this.pixModalForm.code.trim() : '';
      this.pixModalForm.qrCodeDataUrl = code ? buildQrCodeDataUrl(code, 6) : null;
      nextTick(() => { this.refreshIcons(); });
    },
    copyPixCodeText() {
      const code = this.pixModalForm.code ? this.pixModalForm.code.trim() : '';
      if (!code) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code);
      } else {
        const el = document.createElement('textarea');
        el.value = code;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      this.pixCopyStatus = 'code';
      setTimeout(() => { this.pixCopyStatus = null; }, 2500);
    },
    async copyPixQrCodeImage() {
      if (!this.pixModalForm.qrCodeDataUrl) return;
      try {
        const res = await fetch(this.pixModalForm.qrCodeDataUrl);
        const blob = await res.blob();
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
          ]);
          this.pixCopyStatus = 'image';
          setTimeout(() => { this.pixCopyStatus = null; }, 2500);
        } else {
          alert('O seu navegador não suporta cópia direta de imagem. Você pode clicar com o botão direito na imagem e selecionar "Copiar Imagem".');
        }
      } catch (err) {
        console.error('Erro ao copiar imagem do QR Code:', err);
        alert('Não foi possível copiar a imagem diretamente. Você pode clicar com o botão direito na imagem do QR Code e selecionar "Copiar Imagem".');
      }
    },

    // -- Invoice emission --
    formatDocument,
    formatZip,
    formatDateBR,
    formatMoneyBR,
    cityLine,

    openEmissionModal(invoice) {
      if (!this.selectedInvoiceService || !this.selectedClient) return;
      const service = this.selectedInvoiceService;
      this.emissionInvoiceId = invoice.id;

      let form;
      if (invoice.emission && Array.isArray(invoice.emission.lines)) {
        form = JSON.parse(JSON.stringify(invoice.emission));
      } else {
        form = defaultEmission({
          invoice,
          service,
          client: this.selectedClient,
          issuer: this.issuer,
          items: (service.items || []).map((item) => ({
            id: item.id,
            name: item.name,
            type: item.type,
            value: item.value,
            subtotal: this.calculateItemSubtotal(service, item),
          })),
          number: buildInvoiceNumber({ invoice, service, client: this.selectedClient }),
        });
      }

      this.emissionForm = {
        ...form,
        discount: Number(form.discount || 0),
        notes: form.notes || "",
        instructions: form.instructions || "",
        pixPayload: form.pixPayload || invoice.pixCode || "",
      };
      this.emissionPeriodMode = this.resolvePeriodMode(this.emissionForm.periodLabel);
      this.emissionTab = "preview";
      this.refreshEmissionQr();
      this.showEmissionModal = true;
      nextTick(() => { this.refreshIcons(); });
    },
    closeEmissionModal() {
      this.showEmissionModal = false;
      this.emissionInvoiceId = null;
    },
    resolvePeriodMode(label) {
      const value = String(label || "").trim();
      if (value === previousMonthLabel()) return "prev";
      if (value === currentMonthLabel()) return "current";
      return "custom";
    },
    selectEmissionPeriod(mode) {
      this.emissionPeriodMode = mode;
      if (mode === "prev") this.emissionForm.periodLabel = previousMonthLabel();
      else if (mode === "current") this.emissionForm.periodLabel = currentMonthLabel();
      nextTick(() => { this.refreshIcons(); });
    },
    refreshEmissionQr() {
      this.emissionQrDataUrl = buildQrCodeDataUrl(this.emissionForm.pixPayload, 10);
    },
    applyPayerFromClient() {
      const client = this.selectedClient;
      if (!client) return;
      this.emissionForm.payer = {
        name: client.name || "",
        document: client.document || "",
        address: client.address || "",
        district: client.district || "",
        city: client.city || "",
        state: client.state || "",
        zip: client.zip || "",
        email: client.email || "",
        phone: client.phone || "",
      };
    },
    applyReceiverFromIssuer() {
      const issuer = this.issuer;
      this.emissionForm.receiver = {
        legalName: issuer.legalName || "",
        document: issuer.document || "",
        address: issuer.address || "",
        district: issuer.district || "",
        city: issuer.city || "",
        state: issuer.state || "",
        zip: issuer.zip || "",
        email: issuer.email || "",
        phone: issuer.phone || "",
        site: issuer.site || "",
        footerNote: issuer.footerNote || "",
      };
    },
    restoreEmissionDefaults() {
      const invoice = this.emissionInvoice;
      const service = this.selectedInvoiceService;
      if (!invoice || !service || !this.selectedClient) return;
      const defaults = defaultEmission({
        invoice,
        service,
        client: this.selectedClient,
        issuer: this.issuer,
        items: (service.items || []).map((item) => ({
          id: item.id,
          name: item.name,
          type: item.type,
          value: item.value,
          subtotal: this.calculateItemSubtotal(service, item),
        })),
        number: this.emissionForm.number || buildInvoiceNumber({ invoice, service, client: this.selectedClient }),
      });
      this.emissionForm = {
        ...defaults,
        number: this.emissionForm.number || defaults.number,
        discount: 0,
        notes: "",
        pixPayload: invoice.pixCode || "",
      };
      this.emissionPeriodMode = this.resolvePeriodMode(this.emissionForm.periodLabel);
      this.refreshEmissionQr();
      nextTick(() => { this.refreshIcons(); });
    },
    addEmissionLine() {
      this.emissionForm.lines.push({
        id: "line-" + Date.now().toString(36),
        description: "",
        detail: "",
        amount: 0,
      });
      nextTick(() => { this.refreshIcons(); });
    },
    removeEmissionLine(index) {
      this.emissionForm.lines.splice(index, 1);
    },
    blockerActionLabel(action) {
      if (action === "issuer") return "Configurar emitente";
      if (action === "client") return "Editar cliente";
      if (action === "pix") return "Cadastrar Pix";
      return "Corrigir";
    },
    resolveEmissionBlocker(action) {
      if (action === "client") {
        this.openEditClientModal();
        return;
      }
      if (action === "pix") {
        if (this.emissionInvoice) this.openPixModal(this.emissionInvoice);
        return;
      }
      if (action === "issuer") {
        this.showEmissionModal = false;
        this.switchView("settings");
        return;
      }
      this.emissionTab = "data";
    },
    persistEmission() {
      const invoice = this.emissionInvoice;
      if (!invoice) return;
      invoice.emission = {
        ...JSON.parse(JSON.stringify(this.emissionForm)),
        pixPayload: this.emissionPixValidation.payload,
        total: this.emissionSummary.total,
        emittedAt: new Date().toISOString(),
      };
      this.saveData();
    },
    notifyEmission(message) {
      this.emissionToast = message;
      if (this.emissionToastTimeout) clearTimeout(this.emissionToastTimeout);
      this.emissionToastTimeout = setTimeout(() => {
        this.emissionToast = null;
      }, 6000);
    },
    createDocumentStage() {
      const source = this.$refs.invoiceDoc;
      if (!source) return null;
      const stage = document.createElement("div");
      stage.id = "pdf-stage";
      const clone = source.cloneNode(true);
      stage.appendChild(clone);
      document.body.appendChild(stage);
      return { stage, clone };
    },
    measureTextNodeLines(textNode) {
      const raw = textNode.nodeValue || "";
      let startOffset = 0;
      while (startOffset < raw.length && /\s/.test(raw[startOffset])) startOffset++;
      let endOffset = raw.length;
      while (endOffset > startOffset && /\s/.test(raw[endOffset - 1])) endOffset--;
      if (startOffset >= endOffset) return [];

      const range = document.createRange();
      const slice = raw.slice(startOffset, endOffset);
      range.setStart(textNode, startOffset);
      range.setEnd(textNode, endOffset);
      const clientRects = range.getClientRects();
      if (
        clientRects.length === 1 &&
        clientRects[0].width > 0 &&
        clientRects[0].height > 0 &&
        !/[\r\n]/.test(slice)
      ) {
        const rect = clientRects[0];
        return [{ text: slice, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }];
      }

      const lines = [];
      let current = null;

      for (let i = startOffset; i < endOffset; i++) {
        range.setStart(textNode, i);
        range.setEnd(textNode, i + 1);
        const rect = range.getBoundingClientRect();
        const hasBox = rect.height > 0 && rect.width > 0;

        if (!current) {
          current = {
            start: i,
            end: i + 1,
            left: hasBox ? rect.left : Infinity,
            right: hasBox ? rect.right : -Infinity,
            top: hasBox ? rect.top : 0,
            bottom: hasBox ? rect.bottom : 0,
            height: hasBox ? rect.height : 0,
            hasBox,
          };
          continue;
        }

        if (hasBox && current.hasBox && Math.abs(rect.top - current.top) > current.height * 0.5) {
          lines.push({
            text: raw.slice(current.start, current.end),
            left: current.left,
            right: current.right,
            top: current.top,
            bottom: current.bottom,
          });
          current = {
            start: i,
            end: i + 1,
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            height: rect.height,
            hasBox: true,
          };
        } else {
          current.end = i + 1;
          if (hasBox) {
            if (!current.hasBox) {
              current.left = rect.left;
              current.right = rect.right;
              current.top = rect.top;
              current.bottom = rect.bottom;
              current.height = rect.height;
              current.hasBox = true;
            } else {
              current.left = Math.min(current.left, rect.left);
              current.right = Math.max(current.right, rect.right);
              current.top = Math.min(current.top, rect.top);
              current.bottom = Math.max(current.bottom, rect.bottom);
            }
          }
        }
      }

      if (current && current.hasBox) {
        lines.push({
          text: raw.slice(current.start, current.end),
          left: current.left,
          right: current.right,
          top: current.top,
          bottom: current.bottom,
        });
      }

      return lines;
    },
    normalizePdfSelectableText(text, style, isPixCode) {
      if (isPixCode) {
        return String(text || "").replace(/[\r\n\t]+/g, "");
      }
      let out = String(text || "")
        .replace(/\u00A0/g, " ")
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/\u2022/g, "\u00B7")
        .replace(/\u2026/g, "...")
        .replace(/\s+/g, " ")
        .trim();
      if (!out) return "";
      if (style.textTransform === "uppercase") {
        out = out.toLocaleUpperCase("pt-BR");
      } else if (style.textTransform === "lowercase") {
        out = out.toLocaleLowerCase("pt-BR");
      }
      return out;
    },
    overlaySelectableText(pdf, docElement, imageWidth, imageHeight, pageCount) {
      const docRect = docElement.getBoundingClientRect();
      if (!docRect.width || !docRect.height) return;

      const walker = document.createTreeWalker(docElement, NodeFilter.SHOW_TEXT);
      let textNode;
      while ((textNode = walker.nextNode())) {
        const parentEl = textNode.parentElement;
        if (!parentEl) continue;
        const tag = parentEl.tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") continue;

        const style = window.getComputedStyle(parentEl);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          parseFloat(style.opacity) === 0
        ) {
          continue;
        }

        const lines = this.measureTextNodeLines(textNode);
        if (!lines.length) continue;

        const isPixCode = Boolean(parentEl.closest(".doc-pix-code"));
        const fontFamily =
          isPixCode || /mono|courier|consolas|menlo/i.test(style.fontFamily)
            ? "courier"
            : "helvetica";
        const fontWeight = parseInt(style.fontWeight, 10) >= 600 ? "bold" : "normal";
        const computedFontSizePx = parseFloat(style.fontSize) || 10.13;
        const fontSizePt = (computedFontSizePx / docRect.width) * imageWidth * (72 / 25.4);

        for (const line of lines) {
          const lineText = this.normalizePdfSelectableText(line.text, style, isPixCode);
          if (!lineText) continue;

          const pdfX = ((line.left - docRect.left) / docRect.width) * imageWidth;
          const pdfY = ((line.top - docRect.top) / docRect.height) * imageHeight;
          const lineWidthMm = ((line.right - line.left) / docRect.width) * imageWidth;
          const pageIndex = Math.min(pageCount - 1, Math.max(0, Math.floor(pdfY / 297)));
          const pageY = pdfY - pageIndex * 297;

          pdf.setPage(pageIndex + 1);
          pdf.saveGraphicsState();
          pdf.setFont(fontFamily, fontWeight);
          pdf.setFontSize(fontSizePt);
          const naturalWidth = pdf.getTextWidth(lineText);
          const horizontalScale = naturalWidth > 0 && lineWidthMm > 0 ? lineWidthMm / naturalWidth : 1;
          pdf.text(lineText, pdfX, pageY, {
            baseline: "top",
            renderingMode: "invisible",
            horizontalScale,
          });
          pdf.restoreGraphicsState();
        }
      }
    },
    async emitInvoice(mode) {
      if (this.emissionBlockers.length > 0) return;
      this.persistEmission();
      if (this.emissionTab !== "preview") this.emissionTab = "preview";
      // The document node must be in the DOM (and visible) before cloning.
      await nextTick();
      const staged = this.createDocumentStage();
      if (!staged) return;
      const number = this.emissionForm.number;

      if (mode === "print") {
        this.showEmissionModal = false;
        const previousTitle = document.title;
        document.title = invoiceFileName(this.emissionForm).replace(/\.pdf$/i, "");
        const cleanup = () => {
          document.title = previousTitle;
          window.removeEventListener("afterprint", cleanup);
          if (staged.stage.isConnected) staged.stage.remove();
        };
        window.addEventListener("afterprint", cleanup);
        setTimeout(() => {
          window.print();
          setTimeout(cleanup, 1000);
        }, 80);
        this.notifyEmission(`Fatura ${number} pronta para impressão.`);
        return;
      }

      const hasPdfLibs =
        typeof window.html2canvas === "function" &&
        window.jspdf &&
        typeof window.jspdf.jsPDF === "function";
      if (!hasPdfLibs) {
        staged.stage.remove();
        this.notifyEmission(
          'O gerador de PDF não carregou. Use "Imprimir" e escolha "Salvar como PDF".',
        );
        return;
      }

      this.isGeneratingPdf = true;
      try {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
        const canvas = await window.html2canvas(staged.clone, {
          scale: 3,
          useCORS: true,
          backgroundColor: "#ffffff",
          logging: false,
        });
        // html2canvas leaves sub-pixel seams with alpha < 1 along element edges;
        // JPEG has no alpha and would composite them over black, printing gray
        // hairlines that do not exist in the document. Flatten over white first.
        const flat = document.createElement("canvas");
        flat.width = canvas.width;
        flat.height = canvas.height;
        const flatCtx = flat.getContext("2d");
        flatCtx.fillStyle = "#ffffff";
        flatCtx.fillRect(0, 0, flat.width, flat.height);
        flatCtx.drawImage(canvas, 0, 0);

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
        const imageWidth = 210;
        const imageHeight = (canvas.height * imageWidth) / canvas.width;
        const image = flat.toDataURL("image/jpeg", 0.98);

        // Draws the same image shifted up on each page, so content taller than
        // one A4 sheet is sliced instead of squeezed.
        let pageCount = 0;
        for (let offset = 0, page = 0; offset < imageHeight - 0.5; offset += 297, page++) {
          if (page > 0) pdf.addPage();
          pdf.addImage(image, "JPEG", 0, -offset, imageWidth, imageHeight);
          pageCount = page + 1;
        }

        this.overlaySelectableText(pdf, staged.clone, imageWidth, imageHeight, pageCount);

        pdf.save(invoiceFileName(this.emissionForm));
        this.showEmissionModal = false;
        this.notifyEmission(`Fatura ${number} emitida em PDF.`);
      } catch (error) {
        console.error("Falha ao gerar o PDF da fatura:", error);
        this.notifyEmission(
          'Não foi possível gerar o PDF. Use "Imprimir" e escolha "Salvar como PDF".',
        );
      } finally {
        this.isGeneratingPdf = false;
        staged.stage.remove();
      }
    },

    // -- Auth --
    async login() {
      this.loginError = "";
      this.isLoggingIn = true;
      try {
        await signInWithEmailAndPassword(
          auth,
          this.loginForm.email,
          this.loginForm.password,
        );
      } catch (err) {
        console.error("Login failed:", err);
        this.loginError = "Email ou senha incorretos.";
      } finally {
        this.isLoggingIn = false;
      }
    },
    applyTheme() {
      document.documentElement.classList.toggle("dark", this.isDark);
      document.documentElement.classList.toggle("hide-values", this.hideValues);
      const themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) themeColor.setAttribute("content", this.isDark ? "#0C1236" : "#FFFCFC");
    },
    toggleTheme() {
      this.isDark = !this.isDark;
      try {
        localStorage.setItem(
          THEME_STORAGE_KEY,
          this.isDark ? "dark" : "light",
        );
      } catch (e) {
        /* localStorage unavailable */
      }
    },
    toggleUserMenu() {
      this.showUserMenu = !this.showUserMenu;
    },
    closeUserMenu() {
      this.showUserMenu = false;
    },
    openLogoutModal() {
      this.closeUserMenu();
      this.showLogoutModal = true;
    },
    confirmLogout() {
      this.showLogoutModal = false;
      this.logout();
    },
    async logout() {
      this.isDataReady = false;
      this.loadError = "";
      this.showUserMenu = false;
      this.showLogoutModal = false;
      if (this.syncTimeout) {
        clearTimeout(this.syncTimeout);
        this.syncTimeout = null;
      }
      await signOut(auth);
    },
    async retryLoad() {
      if (!this.userUid) return;
      this.loadError = "";
      this.isInitializing = true;
      const loaded = await this.loadData();
      if (!loaded) {
        this.loadError =
          "Não foi possível carregar seus dados. Verifique sua conexão e tente novamente.";
        this.refreshIcons();
        return;
      }
      this.applyTheme();
      this.applyRoute();
      this.isInitializing = false;
      this.$nextTick(() => {
        if (this.currentView === "dashboard") this.renderExpenseChart();
      });
      this.refreshIcons();
    },

    // -- Persistence --
    saveData() {
      if (!this.isDataReady || !this.isAuthenticated || !this.userUid) return;

      this.syncStatus = "syncing";

      if (this.syncTimeout) {
        clearTimeout(this.syncTimeout);
      }

      this.syncTimeout = setTimeout(async () => {
        const data = {
          globalParams: this.globalParams,
          issuer: this.issuer,
          clients: this.clients,
          expensesHistory: this.expensesHistory,
          taxReserve: this.taxReserve,
        };
        try {
          await setDoc(doc(db, "users", this.userUid), data);
          this.syncStatus = "synced";
        } catch (error) {
          console.error("Failed to save to Firestore:", error);
          this.syncStatus = "error";
        }
      }, 1000);
    },
    async loadData() {
      if (!this.userUid) return false;

      this.isDataReady = false;
      if (this.syncTimeout) {
        clearTimeout(this.syncTimeout);
        this.syncTimeout = null;
      }

      let migrationNeedsSave = false;
      try {
        const docSnap = await getDoc(doc(db, "users", this.userUid));
        if (docSnap.exists()) {
          const parsed = docSnap.data();
          if (parsed.globalParams)
            this.globalParams = {
              ...this.globalParams,
              ...parsed.globalParams,
            };
          if (parsed.issuer)
            this.issuer = {
              ...this.issuer,
              ...parsed.issuer,
              bank: { ...this.issuer.bank, ...(parsed.issuer.bank || {}) },
            };
          if (parsed.clients) {
            // MIGRATION: Fix margins for pre-existing services
            parsed.clients.forEach((c) => {
              if (c.services) {
                c.services.forEach((s) => {
                  if (s.profitMargin === undefined)
                    s.profitMargin = this.globalParams.profitMargin;
                  if (s.taxMargin === undefined)
                    s.taxMargin = this.globalParams.taxMargin;
                  if (s.hourlyRate === undefined)
                    s.hourlyRate = this.globalParams.hourlyRate;
                  if (s.isCollapsed === undefined) s.isCollapsed = false;
                  if (s.type === "recurring" && s.isActive === undefined)
                    s.isActive = true;
                  // MIGRATION: billing/invoices defaults
                  if (!s.billing) {
                    s.billing = { enabled: false, startDate: "", dayOfMonth: 1, dueDays: 7, lateFeeType: 'percent', lateFeeValue: 2.0, dailyInterestRate: 0.033 };
                  }
                  if (!s.invoices) {
                    s.invoices = [];
                  }
                  // MIGRATION: paid field → invoice
                  if (s.paid === true && s.invoices.length === 0 && !s.billing.enabled) {
                    const today = todayLocalISO();
                    const fp = this.calculateFinalPrice(s);
                    s.billing.enabled = true;
                    s.billing.startDate = today;
                    s.invoices.push({
                      id: this.generateId(),
                      period: 'one-time',
                      issueDate: today,
                      dueDate: today,
                      baseAmount: fp,
                      status: 'paid',
                      payment: {
                        date: today,
                        paidAmount: fp,
                        notes: 'Migrado do campo "pago"',
                        receiptBase64: null,
                        receiptName: null,
                        receiptMimeType: null,
                      }
                    });
                  }
                  delete s.paid;
                });
              }
            });
            this.clients = parsed.clients;
            // MIGRATION: Mark all pre-existing invoices (no fechamentoId, no ignoredInClosing set) as ignored in closing
            this.clients.forEach(c => {
              (c.services || []).forEach(s => {
                (s.invoices || []).forEach(inv => {
                  if (inv.ignoredInClosing === undefined) {
                    inv.ignoredInClosing = true;
                    migrationNeedsSave = true;
                  }
                });
              });
            });
            // MIGRATION: Move receiptBase64 out of main document into receipts subcollection
            this.clients.forEach(c => {
              (c.services || []).forEach(s => {
                (s.invoices || []).forEach(inv => {
                  if (inv.payment && inv.payment.receiptBase64) {
                    // Write to subcollection (fire-and-forget; main doc cleaned by saveData below)
                    setDoc(doc(db, "users", this.userUid, "receipts", inv.id), {
                      base64: inv.payment.receiptBase64,
                      mimeType: inv.payment.receiptMimeType || '',
                      name: inv.payment.receiptName || 'nota-fiscal',
                    }).catch(e => console.error('Erro ao migrar recibo', inv.id, e));
                    delete inv.payment.receiptBase64;
                    migrationNeedsSave = true;
                  }
                });
              });
            });
            // Compute invoice statuses after loading and migration
            this.computeAllInvoices();
          }
          if (parsed.expensesHistory) {
            this.expensesHistory = parsed.expensesHistory.map((e) => {
              if (!e.regime || !e.status || !Array.isArray(e.adendos)) {
                migrationNeedsSave = true;
              }
              return normalizeExpenseClosing(e);
            });
          }
          if (parsed.taxReserve) {
            this.taxReserve = normalizeTaxReserve(parsed.taxReserve);
          } else {
            this.taxReserve = defaultTaxReserve();
          }
        }
        // Let watchers triggered by hydration run while writes are still blocked,
        // so loading data never causes a Firestore write.
        await this.$nextTick();
        this.isDataReady = true;
        if (migrationNeedsSave) this.saveData();
        return true;
      } catch (e) {
        console.error("Failed to read from Firestore", e);
        return false;
      }
    },
    renderExpenseChart() {
      this.$nextTick(() => {
        const canvas = document.getElementById("expenseEvolutionChart");
        if (!canvas) return;

        const ctx = canvas.getContext("2d");

        if (this.expenseChartInstance) {
          this.expenseChartInstance.destroy();
          this.expenseChartInstance = null;
        }

        // Slice the sorted data based on period (newest to oldest), then reverse to show oldest to newest on the plot
        const dataSlice = this.sortedExpensesHistory.slice(0, this.expenseChartPeriod).reverse();

        const labels = dataSlice.map(e => e.month.substring(0, 3) + e.month.substring(e.month.indexOf(' ')));
        const faturamentoData = dataSlice.map(e => getExpenseTotalRevenue(e));
        const impostosData = dataSlice.map(e => getExpenseEffectiveTax(e));
        const custosData = dataSlice.map(e => e.custos);
        const lucroData = dataSlice.map(e => getExpenseTotalNetProfit(e));

        Chart.defaults.color = this.isDark ? '#9A99B3' : '#6A6B8C';
      Chart.defaults.font.family = "'Inter', sans-serif";

      this.expenseChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Faturamento',
              data: faturamentoData,
              borderColor: this.isDark ? '#7D96D7' : '#3C57A9', // brand-400 / brand-600 (navy)
              backgroundColor: 'transparent',
              borderWidth: 2,
              tension: 0.4
            },
            {
              label: 'Impostos',
              data: impostosData,
              borderColor: '#e11d48', // rose-600
              backgroundColor: 'transparent',
              borderWidth: 2,
              tension: 0.4
            },
            {
              label: 'Custos',
              data: custosData,
              borderColor: '#f59e0b', // amber-500
              backgroundColor: 'transparent',
              borderWidth: 2,
              borderDash: [5, 5],
              tension: 0.4
            },
            {
              label: 'Lucro Líquido',
              data: lucroData,
              borderColor: '#10B981', // emerald-500 (lucro)
              backgroundColor: 'transparent',
              borderWidth: 3,
              tension: 0.4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false,
          },
          plugins: {
            tooltip: {
              callbacks: {
                label: (context) => {
                  let label = context.dataset.label || '';
                  if (label) label += ': ';
                  if (context.parsed.y !== null) {
                    label += this.money(context.parsed.y);
                  }
                  return label;
                }
              }
            },
            legend: {
              position: 'bottom',
              labels: {
                usePointStyle: true,
                padding: 20
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: (value) => {
                  if (this.hideValues) return 'R$ ••••';
                  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
                }
              },
              grid: {
                color: this.isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'
              }
            },
            x: {
              grid: {
                display: false
              }
            }
          }
        }
      });


      });
    },
    refreshIcons() {
      nextTick(() => {
        if (window.lucide) {
          window.lucide.createIcons();
        }
      });
    },
  },
  mounted() {
    this.applyTheme();
    const schemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = (event) => {
      let stored = null;
      try {
        stored = localStorage.getItem(THEME_STORAGE_KEY);
      } catch (e) {
        /* localStorage unavailable */
      }
      if (!stored) this.isDark = event.matches;
    };
    if (schemeQuery.addEventListener) {
      schemeQuery.addEventListener("change", onSchemeChange);
    } else if (schemeQuery.addListener) {
      schemeQuery.addListener(onSchemeChange);
    }

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        this.userUid = user.uid;
        this.userEmail = user.email;
        this.isAuthenticated = true;
        this.isInitializing = true;
        this.loadError = "";
        const loaded = await this.loadData();
        if (!loaded) {
          this.loadError =
            "Não foi possível carregar seus dados. Verifique sua conexão e tente novamente.";
          this.refreshIcons();
          return;
        }
        this.applyTheme();
        // Restore view from URL hash after data is available
        this.isMobileMenuOpen = false;
        this.openServiceMenuId = null;
        this.showUserMenu = false;
        this.showLogoutModal = false;
        this.applyRoute();
        this.isInitializing = false;
      } else {
        this.isAuthenticated = false;
        this.isDataReady = false;
        this.userUid = null;
        this.userEmail = "";
        this.clients = [];
        this.expensesHistory = [];
        this.taxReserve = defaultTaxReserve();
        this.isMobileMenuOpen = false;
        this.openServiceMenuId = null;
        this.showUserMenu = false;
        this.showLogoutModal = false;
        this.isInitializing = false;
      }
      this.$nextTick(() => {
        if (this.currentView === "dashboard") {
          this.renderExpenseChart();
        }
      });
      this.refreshIcons();
    });

    // Handle browser back/forward navigation
    window.addEventListener('hashchange', () => {
      this.applyRoute();
    });
  },
  watch: {
    isDark() {
      this.applyTheme();
      if (this.currentView === "dashboard" && document.getElementById("expenseEvolutionChart")) {
        this.renderExpenseChart();
      }
    },
    hideValues(hidden) {
      document.documentElement.classList.toggle("hide-values", hidden);
      if (this.currentView === "dashboard" && document.getElementById("expenseEvolutionChart")) {
        this.renderExpenseChart();
      }
    },    globalParams: {
      deep: true,
      handler() {
        this.saveData();
      },
    },
    issuer: {
      deep: true,
      handler() {
        this.saveData();
      },
    },
    "emissionForm.pixPayload"() {
      this.refreshEmissionQr();
    },
    showEmissionModal(val) {
      if (val) this.refreshIcons();
    },
    createInvoicePeriod() {
      if (this.showCreateInvoiceModal) this.refreshIcons();
    },
    emissionToast(val) {
      if (val) nextTick(() => { this.refreshIcons(); });
    },
    isGeneratingPdf() {
      nextTick(() => { this.refreshIcons(); });
    },
    clients: {
      deep: true,
      handler() {
        this.saveData();
      },
    },
    expensesHistory: {
      deep: true,
      handler() {
        this.saveData();
        if (this.currentView === "dashboard" && !this.selectedClientId) {
          this.$nextTick(() => {
            this.renderExpenseChart();
          });
        }
      },
    },
    taxReserve: {
      deep: true,
      handler() {
        this.saveData();
      },
    },
    showReserveSetupModal(val) {
      if (val) this.refreshIcons();
    },
    showReconcileModal(val) {
      if (val) this.refreshIcons();
    },
    showReserveLedgerModal(val) {
      if (val) this.refreshIcons();
    },
    showReserveManualForm() {
      this.refreshIcons();
    },
    showAddendumModal(val) {
      if (val) this.refreshIcons();
    },
    showNewClientModal(val) {
      if (val) this.refreshIcons();
    },
    showNewServiceModal(val) {
      if (val) this.refreshIcons();
    },
    showNewItemModal(val) {
      if (val) this.refreshIcons();
    },
    showNewExpenseModal(val) {
      if (val) this.refreshIcons();
    },
    showMonthPicker(val) {
      if (val) this.refreshIcons();
    },
    showEditClientModal(val) {
      if (val) this.refreshIcons();
    },
    showEditServiceModal(val) {
      if (val) this.refreshIcons();
    },
    showEditItemModal(val) {
      if (val) this.refreshIcons();
    },
    showBillingSettingsModal(val) {
      if (val) this.refreshIcons();
    },
    showMarkPaidModal(val) {
      if (val) this.refreshIcons();
    },
    showEditInvoiceModal(val) {
      if (val) this.refreshIcons();
    },
    showInvoiceDetailModal(val) {
      if (val) this.refreshIcons();
    },
    showPixModal(val) {
      if (val) this.refreshIcons();
    },
    showLogoutModal(val) {
      if (val) this.refreshIcons();
    },
    showUserMenu(val) {
      if (val) this.refreshIcons();
    },
    currentView(newVal) {
      this.isMobileMenuOpen = false;
      this.closeServiceMenu();
      this.showUserMenu = false;
      if (newVal === "dashboard" && !this.selectedClientId) {
        this.$nextTick(() => {
          this.$nextTick(() => {
            this.renderExpenseChart();
          });
        });
      }
    },
    selectedClientId(newVal) {
      this.isMobileMenuOpen = false;
      this.closeServiceMenu();
      this.resetServiceFilters();
      this.showUserMenu = false;
      this.refreshIcons();
      if (newVal === null && this.currentView === "dashboard") {
        this.$nextTick(() => {
          this.$nextTick(() => {
            this.renderExpenseChart();
          });
        });
      }
    },
    serviceFilters: {
      handler() {
        this.refreshIcons();
      },
      deep: true,
    },
    openServiceMenuId(val) {
      if (val) this.refreshIcons();
    },
  },
});

app.mount("#app");

// Initial icons
if (window.lucide) {
  window.lucide.createIcons();
}
