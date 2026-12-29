import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight, ArrowLeft, ArrowUpRight, CalendarDays, CheckCircle2,
  Clock3, Plus, ReceiptText, Trash2, TrendingDown, TrendingUp,
  Wallet, X, FileDown, Scale,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppointmentRecord, AuthSessionUser, FinancialExpense, FinancialSessionEntry, PatientRecord, SessionPackage, SessionPackageAppointment } from '../types/clinical';
import { formatDatePtBr, PROFESSIONAL_INFO } from '../utils/calculations';

interface FinancialViewProps {
  user: AuthSessionUser;
  sessionFinances: FinancialSessionEntry[];
  sessionPackages: SessionPackage[];
  sessionPackageAppointments: SessionPackageAppointment[];
  appointments: AppointmentRecord[];
  onLinkPackageAppointment: (packageId: string, appointmentId: string) => Promise<void>;
  onCancelSessionPackage: (input: { packageId: string; reason: string; refundStatus: 'none' | 'pending' | 'refunded'; refundDate?: string | null; refundMethod?: string | null }) => Promise<void>;
  onMarkPackageRefunded: (input: { packageId: string; refundDate: string; refundMethod: string }) => Promise<void>;
  onMarkPackagePaid: (input: { packageId: string; paymentDate: string; paymentMethod: string }) => Promise<void>;
  onCreateSessionPackage: (input: { patientId: string; totalSessions: number; totalValue: number; paymentStatus: 'pago' | 'pendente'; paymentMethod?: string | null; paymentDate: string }) => Promise<void>;
  expenses: FinancialExpense[];
  patients: PatientRecord[];
  onSaveSessionFinance: (entry: Omit<FinancialSessionEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onSaveExpense: (expense: Omit<FinancialExpense, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onBack: () => void;
}

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const PAYMENT_METHODS = [
  { value: 'pix', label: 'Pix' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'cartao', label: 'Cartão' },
  { value: 'transferencia', label: 'Transferência' },
  { value: 'convenio', label: 'Convênio' },
  { value: 'outro', label: 'Outro' },
];
const EXPENSE_CATEGORIES = ['Materiais e equipamentos', 'Transporte', 'Aluguel e estrutura', 'Impostos e taxas', 'Marketing', 'Cursos e formação', 'Serviços', 'Outros'];

export const FinancialView: React.FC<FinancialViewProps> = ({
  user, sessionFinances, sessionPackages, sessionPackageAppointments, appointments, onLinkPackageAppointment, onCancelSessionPackage, onMarkPackageRefunded, onMarkPackagePaid, onCreateSessionPackage, expenses, patients, onSaveSessionFinance, onSaveExpense, onDeleteExpense, onBack,
}) => {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [viewMode, setViewMode] = useState<'month' | 'general'>('month');
  const [expenseModal, setExpenseModal] = useState(false);
  const [packageModal, setPackageModal] = useState(false);
  const [cancelPackage, setCancelPackage] = useState<SessionPackage | null>(null);
  const [cancelForm, setCancelForm] = useState({ reason: '', refundStatus: 'pending' as 'none' | 'pending' | 'refunded', refundDate: today(), refundMethod: 'pix' });
  const [cancelSaving, setCancelSaving] = useState(false);
  const [refundPackage, setRefundPackage] = useState<SessionPackage | null>(null);
  const [refundForm, setRefundForm] = useState({ refundDate: today(), refundMethod: 'pix' });
  const [refundSaving, setRefundSaving] = useState(false);
  const [paidPackage, setPaidPackage] = useState<SessionPackage | null>(null);
  const [paidForm, setPaidForm] = useState({ paymentDate: today(), paymentMethod: 'pix' });
  const [paidSaving, setPaidSaving] = useState(false);
  const [packageForm, setPackageForm] = useState({ patientId: '', totalSessions: '5', totalValue: '', paymentStatus: 'pago' as 'pago' | 'pendente', paymentMethod: 'pix', paymentDate: today() });
  const [reportPatientId, setReportPatientId] = useState('');
  const [patientSearch, setPatientSearch] = useState('');
  const [packageAppointmentSelection, setPackageAppointmentSelection] = useState<Record<string, string>>({});
  const [linkingPackageId, setLinkingPackageId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [expenseForm, setExpenseForm] = useState({
    description: '', category: 'Outros', amount: '', dueDate: today(),
    paymentStatus: 'pago' as 'pago' | 'pendente', paymentMethod: 'pix',
    paidAt: today(), notes: '',
  });
  const patientNames = useMemo(() => new Map(patients.map((patient) => [patient.id, patient.fullName])), [patients]);

  const monthSessionFinances = useMemo(
    () => sessionFinances.filter((entry) => {
      const effectiveDate = entry.paymentStatus === 'pago'
        ? (entry.paymentReceivedAt || entry.sessionDate)
        : entry.sessionDate;
      return effectiveDate.startsWith(month);
    }),
    [sessionFinances, month]
  );
  const monthExpenses = useMemo(
    () => expenses.filter((expense) =>
      (expense.paymentStatus === 'pago'
        ? (expense.paidAt || expense.dueDate || expense.createdAt.slice(0, 10))
        : (expense.dueDate || expense.createdAt.slice(0, 10))).startsWith(month)
    ),
    [expenses, month]
  );
  const activeSessionFinances = viewMode === 'general' ? sessionFinances : monthSessionFinances;
  const activeExpenses = viewMode === 'general' ? expenses : monthExpenses;
  const refundPackagesInPeriod = sessionPackages.filter((pkg) => {
    if (!pkg.cancellationStatus || pkg.cancellationStatus === 'active') return false;
    if (viewMode === 'general') return true;
    const effectiveRefundDate = pkg.refundStatus === 'refunded' ? (pkg.refundDate || pkg.canceledAt || '') : (pkg.canceledAt || '');
    return effectiveRefundDate.slice(0, 7) === month;
  });
  const paidRefunds = refundPackagesInPeriod.filter((pkg) => pkg.refundStatus === 'refunded')
    .reduce((sum, pkg) => sum + (pkg.refundAmount || 0), 0);
  const pendingRefunds = refundPackagesInPeriod.filter((pkg) => pkg.refundStatus === 'pending')
    .reduce((sum, pkg) => sum + (pkg.refundAmount || 0), 0);
  const canceledUnpaidValue = refundPackagesInPeriod.filter((pkg) => pkg.paymentStatus !== 'pago')
    .reduce((sum, pkg) => sum + (pkg.cancellationValue || 0), 0);
  const receivedGross = activeSessionFinances.filter((item) => item.paymentStatus === 'pago')
    .reduce((sum, item) => sum + item.sessionValue, 0);
  const received = receivedGross - paidRefunds;
  const receivable = activeSessionFinances.filter((item) => item.paymentStatus !== 'pago')
    .reduce((sum, item) => sum + item.sessionValue, 0) - canceledUnpaidValue;
  const paidExpenses = activeExpenses.filter((item) => item.paymentStatus === 'pago')
    .reduce((sum, item) => sum + item.amount, 0);
  const pendingExpenses = activeExpenses.filter((item) => item.paymentStatus !== 'pago')
    .reduce((sum, item) => sum + item.amount, 0) + pendingRefunds;
  const balance = received - paidExpenses;
  const totalIncome = received + receivable - pendingRefunds;
  const maxBar = Math.max(received, paidExpenses, 1);

  const entries = [
    ...activeSessionFinances.map((entry) => ({
      id: entry.id, kind: 'income' as const,
      date: entry.paymentStatus === 'pago' ? (entry.paymentReceivedAt || entry.sessionDate) : entry.sessionDate,
      title: patientNames.get(entry.patientId) || 'Paciente',
      subtitle: sessionPackages.some((pkg) => pkg.sourceFinancialEntryId === entry.id)
        ? 'Pacote de sessões'
        : entry.assessmentId
          ? 'Avaliação fisioterapêutica'
          : entry.appointmentId
            ? `Sessão de fisioterapia · ${entry.sessionTime || '--:--'}`
            : 'Receita avulsa',
      amount: entry.sessionValue,
      status: entry.paymentStatus,
      sessionEntry: entry,
    })),
    ...refundPackagesInPeriod.filter((pkg) => (pkg.refundAmount || 0) > 0 && pkg.refundStatus !== 'none').map((pkg) => ({
      id: 'refund-' + pkg.id, kind: 'expense' as const,
      date: pkg.refundStatus === 'refunded' ? (pkg.refundDate || (pkg.canceledAt || '').slice(0, 10)) : (pkg.canceledAt || '').slice(0, 10),
      title: 'Estorno de pacote · ' + (patientNames.get(pkg.patientId) || 'Paciente'),
      subtitle: 'Devolução de sessões não realizadas',
      amount: pkg.refundAmount || 0,
      status: pkg.refundStatus === 'refunded' ? 'pago' as const : 'pendente' as const,
    })),
    ...activeExpenses.map((expense) => ({
      id: expense.id, kind: 'expense' as const,
      date: expense.paymentStatus === 'pago' ? (expense.paidAt || expense.dueDate || expense.createdAt.slice(0, 10)) : (expense.dueDate || expense.createdAt.slice(0, 10)), title: expense.description,
      subtitle: expense.category, amount: expense.amount, status: expense.paymentStatus,
      expense,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const patientGroups = useMemo(() => {
    const grouped = new Map<string, FinancialSessionEntry[]>();
    activeSessionFinances.forEach((entry) => {
      const currentEntries = grouped.get(entry.patientId) || [];
      currentEntries.push(entry);
      grouped.set(entry.patientId, currentEntries);
    });
    const normalizedSearch = patientSearch.trim().toLocaleLowerCase('pt-BR');
    return Array.from(grouped.entries())
      .map(([patientId, patientEntries]) => {
        const name = patientNames.get(patientId) || 'Paciente não identificado';
        const sortedEntries = patientEntries.slice().sort((a, b) =>
          (b.paymentReceivedAt || b.sessionDate).localeCompare(a.paymentReceivedAt || a.sessionDate)
        );
        const patientReceived = patientEntries.filter((entry) => entry.paymentStatus === 'pago').reduce((sum, entry) => sum + entry.sessionValue, 0);
        const patientPending = patientEntries.filter((entry) => entry.paymentStatus !== 'pago').reduce((sum, entry) => sum + entry.sessionValue, 0);
        return { patientId, name, entries: sortedEntries, received: patientReceived, pending: patientPending, total: patientReceived + patientPending };
      })
      .filter((group) => group.name.toLocaleLowerCase('pt-BR').includes(normalizedSearch))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [activeSessionFinances, patientNames, patientSearch]);

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const periodLabel = viewMode === 'general'
      ? 'Balanço geral acumulado'
      : `Período: ${month.slice(5, 7)}/${month.slice(0, 4)}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Relatório financeiro', 14, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(periodLabel, 14, 25);
    doc.text(`Emitido em: ${formatDatePtBr(today())}`, 14, 31);
    autoTable(doc, {
      startY: 38,
      head: [['Resumo', 'Valor']],
      body: [
        ['Recebido', money(received)],
        ['A receber', money(receivable)],
        ['Despesas pagas', money(paidExpenses)],
        ['Despesas pendentes', money(pendingExpenses)],
        ['Saldo (recebido - despesas pagas)', money(balance)],
      ],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [11, 31, 58] },
    });
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 8,
      head: [['Data', 'Tipo', 'Descrição', 'Situação', 'Valor']],
      body: entries.map((entry) => [
        formatDatePtBr(entry.date),
        entry.kind === 'income' ? 'Receita' : 'Despesa',
        entry.kind === 'income' && entry.subtitle
          ? `${entry.title} — ${entry.subtitle}`
          : entry.title,
        entry.status === 'pago' ? 'Pago' : entry.kind === 'income' ? 'A receber' : 'Pendente',
        `${entry.kind === 'income' ? '+' : '-'} ${money(entry.amount)}`,
      ]),
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 2.5, overflow: 'linebreak' },
      headStyles: { fillColor: [29, 78, 216] },
      columnStyles: { 2: { cellWidth: 65 } },
    });
    // O PDF pode abrir no visualizador do navegador e recarregar o app ao fechar.
    // Guarda a origem para retornar à área financeira nessa situação.
    try { window.sessionStorage.setItem('fisioava:return-to-finance-after-pdf', String(Date.now())); } catch { /* sessão indisponível */ }
    doc.save(`relatorio-financeiro-${viewMode === 'general' ? 'geral' : month}.pdf`);
  };

  const generatePatientMonthlyReport = () => {
    const patient = patients.find((item) => item.id === reportPatientId) || patients[0];
    if (!patient) return;
    const reportDate = (entry: FinancialSessionEntry) =>
      entry.paymentStatus === 'pago' ? (entry.paymentReceivedAt || entry.sessionDate) : entry.sessionDate;
    const patientEntries = sessionFinances
      .filter((entry) => entry.patientId === patient.id && reportDate(entry).startsWith(month))
      .sort((a, b) => reportDate(a).localeCompare(reportDate(b)) || (a.sessionTime || '').localeCompare(b.sessionTime || ''));
    if (patientEntries.length === 0) {
      window.alert('Não há atendimentos financeiros registrados para este paciente no mês selecionado.');
      return;
    }

    const patientRefunds = sessionPackages.filter((pkg) => pkg.patientId === patient.id && pkg.cancellationStatus !== 'active' && (pkg.refundStatus === 'refunded' ? (pkg.refundDate || pkg.canceledAt || '') : (pkg.canceledAt || '')).slice(0, 7) === month);
    const refundedAmount = patientRefunds.filter((pkg) => pkg.refundStatus === 'refunded').reduce((sum, pkg) => sum + (pkg.refundAmount || 0), 0);
    const pendingRefundAmount = patientRefunds.filter((pkg) => pkg.refundStatus === 'pending').reduce((sum, pkg) => sum + (pkg.refundAmount || 0), 0);
    const totalGross = patientEntries.reduce((sum, entry) => sum + entry.sessionValue, 0);
    const canceledUnpaid = patientRefunds.filter((pkg) => pkg.paymentStatus !== 'pago').reduce((sum, pkg) => sum + (pkg.cancellationValue || 0), 0);
    const totalReceived = patientEntries.filter((entry) => entry.paymentStatus === 'pago').reduce((sum, entry) => sum + entry.sessionValue, 0) - refundedAmount;
    const totalPending = patientEntries.filter((entry) => entry.paymentStatus !== 'pago').reduce((sum, entry) => sum + entry.sessionValue, 0) - canceledUnpaid + pendingRefundAmount;
    const total = totalGross - refundedAmount - pendingRefundAmount - canceledUnpaid;
    const paymentMethodLabel = (method?: string | null) =>
      (method || '').toLowerCase().includes('pacote de 5 sessões')
        ? 'Pacote de 5 sessões'
        : PAYMENT_METHODS.find((item) => item.value === method)?.label || (method ? 'Outro' : '—');

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const monthLabel = month.slice(5, 7) + '/' + month.slice(0, 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('Relatório Financeiro Mensal', 14, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('IDENTIFICAÇÃO DO FISIOTERAPEUTA', 14, 27);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Profissional: ' + (user.fullName || PROFESSIONAL_INFO.therapistName), 14, 33);
    doc.text('Registro profissional: ' + (user.crefito || PROFESSIONAL_INFO.crefito), 14, 38);
    doc.text('E-mail: ' + user.email, 14, 43);
    doc.text('Site: ' + PROFESSIONAL_INFO.website, 14, 48);
    doc.text('Instagram: ' + PROFESSIONAL_INFO.instagram, 14, 53);
    doc.setFont('helvetica', 'bold');
    doc.text('DADOS DO RELATÓRIO', 14, 63);
    doc.setFont('helvetica', 'normal');
    doc.text('Paciente: ' + patient.fullName, 14, 69);
    doc.text('Competência: ' + monthLabel, 14, 74);
    doc.text('Emitido em: ' + formatDatePtBr(today()), 14, 79);

    autoTable(doc, {
      startY: 85,
      head: [['Resumo do mês', 'Quantidade / Valor']],
      body: [
        ['Atendimentos registrados', String(patientEntries.length)],
        ['Total bruto dos atendimentos', money(totalGross)],
        ['Valor cancelado não recebido', money(canceledUnpaid)],
        ['Estornos já devolvidos', money(refundedAmount)],
        ['Estornos pendentes', money(pendingRefundAmount)],
        ['Receita líquida prevista', money(total)],
        ['Total recebido líquido', money(totalReceived)],
        ['Total pendente / devoluções', money(totalPending)],
      ],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [11, 31, 58] },
    });
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 8,
      head: [['Data', 'Horário', 'Descrição', 'Pagamento', 'Forma', 'Valor']],
      body: patientEntries.map((entry) => [
        formatDatePtBr(reportDate(entry)),
        entry.sessionTime || '—',
        sessionPackages.some((pkg) => pkg.sourceFinancialEntryId === entry.id)
          ? 'Pacote de sessões'
          : entry.assessmentId ? 'Avaliação fisioterapêutica' : entry.appointmentId ? 'Sessão de fisioterapia' : 'Atendimento',
        entry.paymentStatus === 'pago' ? 'Recebido' : 'Pendente',
        paymentMethodLabel(entry.paymentMethod),
        money(entry.sessionValue),
      ]).concat(patientRefunds.filter((pkg) => (pkg.refundAmount || 0) > 0 && pkg.refundStatus !== 'none').map((pkg) => [formatDatePtBr((pkg.refundDate || (pkg.canceledAt || '').slice(0, 10))), '—', 'Estorno de pacote', pkg.refundStatus === 'refunded' ? 'Devolvido' : 'Pendente', pkg.refundMethod || '—', '-' + money(pkg.refundAmount || 0)])),
      foot: [['', '', '', '', 'Total líquido', money(total)]],
      showFoot: 'lastPage',
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 2.5, overflow: 'linebreak' },
      headStyles: { fillColor: [29, 78, 216] },
      footStyles: { fillColor: [239, 246, 255], textColor: [11, 31, 58], fontStyle: 'bold' },
      columnStyles: { 2: { cellWidth: 52 } },
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Documento de controle financeiro. Não substitui recibo ou nota fiscal.', 14, 285);
    const safeName = patient.fullName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
    // Mantém a origem financeira ao retornar do visualizador de PDF no celular.
    try { window.sessionStorage.setItem('fisioava:return-to-finance-after-pdf', String(Date.now())); } catch { /* sessão indisponível */ }
    doc.save('relatorio-financeiro-' + safeName + '-' + month + '.pdf');
  };

  const markSessionPaid = async (entry: FinancialSessionEntry) => {
    await onSaveSessionFinance({ ...entry, paymentStatus: 'pago', paymentReceivedAt: entry.paymentReceivedAt || today() });
  };
  const markPatientPendingAsPaid = async (group: typeof patientGroups[number]) => {
    const pendingEntries = group.entries.filter((entry) => entry.paymentStatus !== 'pago');
    if (pendingEntries.length === 0 || saving) return;
    const periodLabel = viewMode === 'general' ? 'todo o histórico' : 'o mês selecionado';
    if (!window.confirm(`Marcar ${pendingEntries.length} lançamento(s) de ${group.name} como recebidos em ${periodLabel}?`)) return;
    setSaving(true);
    setError('');
    try {
      for (const entry of pendingEntries) {
        await markSessionPaid(entry);
      }
    } catch {
      setError(`Não foi possível atualizar todos os lançamentos de ${group.name}. Confira os pagamentos e tente novamente.`);
    } finally {
      setSaving(false);
    }
  };
  const markSessionPending = async (entry: FinancialSessionEntry) => {
    await onSaveSessionFinance({ ...entry, paymentStatus: 'pendente', paymentReceivedAt: null });
  };
  const submitPackage = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const totalSessions = Number(packageForm.totalSessions);
    const totalValue = Number(packageForm.totalValue.replace(',', '.'));
    if (!packageForm.patientId) { setError('Selecione o paciente do pacote.'); return; }
    if (!Number.isInteger(totalSessions) || totalSessions < 1) { setError('Informe uma quantidade válida de sessões.'); return; }
    if (!Number.isFinite(totalValue) || totalValue <= 0) { setError('Informe o valor total do pacote.'); return; }
    if (!packageForm.paymentDate) { setError('Informe a data do pagamento ou vencimento.'); return; }
    setSaving(true);
    try {
      await onCreateSessionPackage({
        patientId: packageForm.patientId, totalSessions, totalValue,
        paymentStatus: packageForm.paymentStatus,
        paymentMethod: packageForm.paymentStatus === 'pago' ? packageForm.paymentMethod : null,
        paymentDate: packageForm.paymentDate,
      });
      setPackageModal(false);
      setPackageForm({ patientId: '', totalSessions: '5', totalValue: '', paymentStatus: 'pago', paymentMethod: 'pix', paymentDate: today() });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível criar o pacote.');
    } finally {
      setSaving(false);
    }
  };

  const submitExpense = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const amount = Number(expenseForm.amount.replace(',', '.'));
    if (!expenseForm.description.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Informe uma descrição e um valor válido.');
      return;
    }
    setSaving(true);
    try {
      await onSaveExpense({
        description: expenseForm.description.trim(), category: expenseForm.category,
        amount, dueDate: expenseForm.dueDate || null,
        paymentStatus: expenseForm.paymentStatus,
        paymentMethod: expenseForm.paymentStatus === 'pago' ? expenseForm.paymentMethod : null,
        paidAt: expenseForm.paymentStatus === 'pago' ? expenseForm.paidAt : null,
        notes: expenseForm.notes,
      });
      setExpenseModal(false);
      setExpenseForm({ description: '', category: 'Outros', amount: '', dueDate: today(), paymentStatus: 'pago', paymentMethod: 'pix', paidAt: today(), notes: '' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a despesa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] space-y-5 px-3 py-4 sm:px-6 sm:py-6">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1F3A] via-[#123B68] to-[#1D4ED8] p-5 text-white shadow-lg sm:p-7">
        <button type="button" onClick={onBack} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-blue-100 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Painel inicial
        </button>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-blue-100"><Wallet className="h-5 w-5" /><span className="text-xs font-semibold uppercase tracking-[0.18em]">Gestão financeira</span></div>
            <h1 className="text-2xl font-bold sm:text-3xl">Financeiro</h1>
            <p className="mt-1 max-w-xl text-sm text-blue-100">Acompanhe seus atendimentos, recebimentos, despesas e resultado financeiro.</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block text-xs font-semibold text-blue-100">Período
              <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} disabled={viewMode === 'general'} className="mt-1 block min-h-11 rounded-xl border border-white/20 bg-white/10 px-3 text-sm text-white [color-scheme:dark] disabled:opacity-50" />
            </label>
            <button type="button" onClick={() => setViewMode(viewMode === 'month' ? 'general' : 'month')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20">
              <Scale className="h-4 w-4" /> {viewMode === 'month' ? 'Ver balanço geral' : 'Ver mês selecionado'}
            </button>
            <button type="button" onClick={exportPdf} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-xs font-semibold text-[#0B1F3A] hover:bg-blue-50">
              <FileDown className="h-4 w-4" /> Baixar PDF
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#0B1F3A]"><ReceiptText className="h-5 w-5 text-blue-700" /><h2 className="font-bold">Relatório Financeiro Mensal</h2></div>
            <p className="mt-1 text-xs text-slate-500">Gere um PDF individual com os atendimentos, valores recebidos e pendências do mês selecionado.</p>
          </div>
          <div className="flex flex-col gap-2 sm:min-w-[340px] sm:flex-row">
            <label className="flex-1 text-xs font-semibold text-slate-700">Paciente
              <select value={reportPatientId || patients[0]?.id || ''} onChange={(event) => setReportPatientId(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm" disabled={patients.length === 0}>
                {patients.length === 0 ? <option value="">Nenhum paciente cadastrado</option> : patients.slice().sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR')).map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}
              </select>
            </label>
            <button type="button" onClick={generatePatientMonthlyReport} disabled={patients.length === 0} className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-xl bg-[#0B1F3A] px-4 text-xs font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50">
              <FileDown className="h-4 w-4" /> Gerar PDF do paciente
            </button>
          </div>
        </div>
      </section>


      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-[#0B1F3A]">Pacotes de sessões</h2><p className="mt-1 text-xs text-slate-500">Cadastre pacotes por paciente e acompanhe o saldo conforme os atendimentos vinculados são realizados.</p></div><div className="flex items-center gap-2"><span className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800">{sessionPackages.length} pacote(s)</span><button type="button" onClick={() => { setError(""); setPackageModal(true); }} disabled={patients.length===0} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0B1F3A] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-50"><Plus className="h-4 w-4" /> Novo pacote</button></div></div>
        {sessionPackages.length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">Nenhum pacote cadastrado.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{sessionPackages.map((pkg) => {
          const patientAppointments = appointments.filter((a) => a.patientId === pkg.patientId && a.appointmentType === 'sessao' && a.status !== 'realizado' && !sessionPackageAppointments.some((link) => link.appointmentId === a.id));
          const remaining = Math.max(0, pkg.totalSessions - pkg.completedSessions);
          const packagePaymentStatus = sessionFinances.find((entry) => entry.id === pkg.sourceFinancialEntryId)?.paymentStatus || pkg.paymentStatus;
          const selected = packageAppointmentSelection[pkg.id] || '';
          return <article key={pkg.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex items-start justify-between gap-2"><div><p className="font-semibold text-slate-800">{patientNames.get(pkg.patientId) || 'Paciente'}</p><p className="text-xs text-slate-500">{pkg.packageName} · {money(pkg.totalValue)}</p></div><span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + (pkg.cancellationStatus && pkg.cancellationStatus !== 'active' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700')}>{pkg.cancellationStatus === 'cancelled' ? 'Cancelado' : pkg.cancellationStatus === 'partially_cancelled' ? 'Cancelado parcialmente' : packagePaymentStatus === 'pago' ? 'Pago' : 'Pendente'}</span></div><div className="mt-4 flex items-end justify-between"><div><p className="text-2xl font-bold tabular-nums text-[#0B1F3A]">{remaining}<span className="ml-1 text-sm font-medium text-slate-500">{pkg.cancellationStatus && pkg.cancellationStatus !== 'active' ? 'canceladas' : 'restantes'}</span></p><p className="text-xs text-slate-500">{pkg.completedSessions} de {pkg.totalSessions} realizadas</p></div><div className="text-right"><p className="text-sm font-bold text-slate-700">{money(pkg.totalValue)}</p><p className="text-[10px] text-slate-500">valor do pacote</p></div></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-600 transition-all" style={{width: (Math.min(100,pkg.completedSessions/pkg.totalSessions*100)) + '%'}} /></div><div className="mt-4 flex flex-col gap-2 sm:flex-row">{remaining > 0 && (!pkg.cancellationStatus || pkg.cancellationStatus === 'active') && <><select value={selected} onChange={(e) => setPackageAppointmentSelection((prev) => ({...prev,[pkg.id]:e.target.value}))} className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs"><option value="">Vincular atendimento do paciente...</option>{patientAppointments.map((a) => <option key={a.id} value={a.id}>{formatDatePtBr(a.scheduledDate)} · {a.status === 'realizado' ? 'Realizado' : a.status} · {a.scheduledTime || '--:--'}</option>)}</select><button type="button" disabled={!selected || linkingPackageId===pkg.id} onClick={async()=>{setLinkingPackageId(pkg.id);setError('');try{await onLinkPackageAppointment(pkg.id,selected);setPackageAppointmentSelection((prev)=>({...prev,[pkg.id]:''}));}catch(e){setError(e instanceof Error?e.message:'Não foi possível vincular.');}finally{setLinkingPackageId('');}}} className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white disabled:opacity-50">{linkingPackageId===pkg.id?'Vinculando...':'Vincular sessão'}</button></>}{packagePaymentStatus !== 'pago' && (!pkg.cancellationStatus || pkg.cancellationStatus === 'active') && <button type="button" onClick={() => { setError(''); setPaidPackage(pkg); setPaidForm({ paymentDate: today(), paymentMethod: 'pix' }); }} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800">Marcar como Pago</button>}{(!pkg.cancellationStatus || pkg.cancellationStatus === 'active') && <button type="button" onClick={() => { setCancelPackage(pkg); setCancelForm({ reason: '', refundStatus: packagePaymentStatus === 'pago' ? 'pending' : 'none', refundDate: today(), refundMethod: 'pix' }); }} className="min-h-10 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50">Cancelar pacote</button>}</div>{pkg.cancellationStatus && pkg.cancellationStatus !== 'active' && <div className="mt-3 rounded-lg border border-rose-100 bg-white p-3 text-xs"><p className="font-semibold text-rose-700">Cancelamento registrado</p><p className="mt-1 text-slate-600">Motivo: {pkg.cancellationReason || '—'}</p><p className="text-slate-600">Estorno: {money(pkg.refundAmount || 0)} · {pkg.refundStatus === 'refunded' ? 'Devolvido' : pkg.refundStatus === 'pending' ? 'Pendente' : 'Não aplicável'}</p>{pkg.refundStatus === 'pending' && <button type="button" onClick={() => { setRefundPackage(pkg); setRefundForm({ refundDate: today(), refundMethod: pkg.refundMethod || 'pix' }); }} className="mt-2 min-h-9 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800">Registrar devolução</button>}{pkg.refundDate && <p className="text-slate-600">Data da devolução: {formatDatePtBr(pkg.refundDate)}</p>}</div>}<p className="mt-2 text-[10px] text-slate-500">Atendimentos já vinculados não podem ser usados novamente. O desconto ocorre quando o status fica como “realizado”.</p></article>;
        })}</div>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
      </section>
      {paidPackage && (
        <div className="fixed inset-0 z-[77] flex items-center justify-center bg-slate-950/50 p-3" role="dialog" aria-modal="true" aria-labelledby="pay-package-title">
          <form onSubmit={async (event) => { event.preventDefault(); if (!paidPackage || paidSaving) return; setPaidSaving(true); setError(''); try { await onMarkPackagePaid({ packageId: paidPackage.id, paymentDate: paidForm.paymentDate, paymentMethod: paidForm.paymentMethod }); setPaidPackage(null); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível registrar o pagamento do pacote.'); } finally { setPaidSaving(false); } }} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
            <div><h3 id="pay-package-title" className="text-lg font-bold text-[#0B1F3A]">Registrar pagamento do pacote</h3><p className="mt-1 text-xs text-slate-500">Confirme o recebimento para atualizar o pacote e o lançamento financeiro existente, sem duplicar a receita.</p></div>
            <div className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-semibold">{paidPackage.packageName}</p><p className="text-slate-600">{patientNames.get(paidPackage.patientId) || 'Paciente'} · {money(paidPackage.totalValue)}</p></div>
            <label className="block text-xs font-semibold text-slate-700">Forma de pagamento<select required value={paidForm.paymentMethod} onChange={e => setPaidForm(p => ({ ...p, paymentMethod: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm">{PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-700">Data do recebimento<input required type="date" value={paidForm.paymentDate} onChange={e => setPaidForm(p => ({ ...p, paymentDate: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setPaidPackage(null)} className="min-h-11 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700">Voltar</button><button type="submit" disabled={paidSaving || !paidForm.paymentDate} className="min-h-11 rounded-xl bg-emerald-700 px-5 text-xs font-semibold text-white disabled:opacity-50">{paidSaving ? 'Salvando...' : 'Confirmar pagamento'}</button></div>
          </form>
        </div>
      )}
      {refundPackage && (
        <div className="fixed inset-0 z-[76] flex items-center justify-center bg-slate-950/50 p-3" role="dialog" aria-modal="true" aria-labelledby="refund-package-title">
          <form onSubmit={async (event) => { event.preventDefault(); if (!refundPackage) return; setRefundSaving(true); setError(''); try { await onMarkPackageRefunded({ packageId: refundPackage.id, refundDate: refundForm.refundDate, refundMethod: refundForm.refundMethod }); setRefundPackage(null); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível registrar a devolução.'); } finally { setRefundSaving(false); } }} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
            <div><h3 id="refund-package-title" className="text-lg font-bold text-[#0B1F3A]">Confirmar devolução</h3><p className="mt-1 text-xs text-slate-500">Registre quando e como o valor foi efetivamente devolvido ao paciente.</p></div>
            <div className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-semibold">{refundPackage.packageName}</p><p className="text-slate-600">Valor a devolver: {money(refundPackage.refundAmount || 0)}</p></div>
            <label className="block text-xs font-semibold text-slate-700">Data da devolução<input required type="date" value={refundForm.refundDate} onChange={e => setRefundForm(p => ({ ...p, refundDate: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
            <label className="block text-xs font-semibold text-slate-700">Forma de devolução<select value={refundForm.refundMethod} onChange={e => setRefundForm(p => ({ ...p, refundMethod: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm">{PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setRefundPackage(null)} className="min-h-11 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700">Voltar</button><button type="submit" disabled={refundSaving} className="min-h-11 rounded-xl bg-emerald-700 px-5 text-xs font-semibold text-white disabled:opacity-50">{refundSaving ? 'Salvando...' : 'Confirmar devolução'}</button></div>
          </form>
        </div>
      )}
      {cancelPackage && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/50 p-3" role="dialog" aria-modal="true" aria-labelledby="cancel-package-title">
          <form onSubmit={async (event) => { event.preventDefault(); if (!cancelPackage) return; setCancelSaving(true); setError(''); try { await onCancelSessionPackage({ packageId: cancelPackage.id, reason: cancelForm.reason, refundStatus: cancelForm.refundStatus, refundDate: cancelForm.refundStatus === 'refunded' ? cancelForm.refundDate : null, refundMethod: cancelForm.refundStatus === 'none' ? null : cancelForm.refundMethod }); setCancelPackage(null); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível cancelar o pacote.'); } finally { setCancelSaving(false); } }} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
            <div><h3 id="cancel-package-title" className="text-lg font-bold text-[#0B1F3A]">Cancelar pacote</h3><p className="mt-1 text-xs text-slate-500">As sessões realizadas e os vínculos serão preservados. O valor de devolução será calculado proporcionalmente às sessões não realizadas.</p></div>
            <div className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-semibold">{patientNames.get(cancelPackage.patientId) || 'Paciente'} · {cancelPackage.packageName}</p><p className="text-slate-600">{cancelPackage.completedSessions} de {cancelPackage.totalSessions} realizadas · {money(cancelPackage.totalValue)}</p><p className="mt-1 font-semibold text-blue-800">{cancelPackage.paymentStatus === 'pago' ? 'Estorno estimado:' : 'Valor retirado de pendência:'} {money(Math.round((cancelPackage.totalValue / cancelPackage.totalSessions) * Math.max(0, cancelPackage.totalSessions - cancelPackage.completedSessions) * 100) / 100)}</p></div>
            <label className="block text-xs font-semibold text-slate-700">Motivo do cancelamento<textarea required minLength={3} value={cancelForm.reason} onChange={e => setCancelForm(p => ({ ...p, reason: e.target.value }))} className="mt-1 min-h-20 w-full rounded-xl border border-slate-300 p-3 text-sm" placeholder="Descreva o motivo..." /></label>
            {cancelPackage.paymentStatus === 'pago' && <label className="block text-xs font-semibold text-slate-700">Situação do estorno<select value={cancelForm.refundStatus} onChange={e => setCancelForm(p => ({ ...p, refundStatus: e.target.value as 'none' | 'pending' | 'refunded' }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"><option value="pending">Pendente de devolução</option><option value="refunded">Já devolvido</option><option value="none">Sem devolução</option></select></label>}
            {cancelPackage.paymentStatus === 'pago' && cancelForm.refundStatus !== 'none' && <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-700">Forma de devolução<select value={cancelForm.refundMethod} onChange={e => setCancelForm(p => ({ ...p, refundMethod: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm">{PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>{cancelForm.refundStatus === 'refunded' && <label className="block text-xs font-semibold text-slate-700">Data da devolução<input required type="date" value={cancelForm.refundDate} onChange={e => setCancelForm(p => ({ ...p, refundDate: e.target.value }))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>}</div>}
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setCancelPackage(null)} className="min-h-11 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700">Voltar</button><button type="submit" disabled={cancelSaving} className="min-h-11 rounded-xl bg-rose-700 px-5 text-xs font-semibold text-white disabled:opacity-50">{cancelSaving ? 'Cancelando...' : 'Confirmar cancelamento'}</button></div>
          </form>
        </div>
      )}
      {packageModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-3" role="dialog" aria-modal="true" aria-labelledby="new-package-title">
          <form onSubmit={submitPackage} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><h3 id="new-package-title" className="text-lg font-bold text-[#0B1F3A]">Novo pacote de sessões</h3><p className="mt-1 text-xs text-slate-500">O pacote será vinculado ao paciente e o valor será lançado uma única vez no financeiro.</p></div><button type="button" onClick={() => setPackageModal(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar"><X className="h-4 w-4" /></button></div>
            <label className="block text-xs font-semibold text-slate-700">Paciente<select required value={packageForm.patientId} onChange={e=>setPackageForm(p=>({...p,patientId:e.target.value}))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"><option value="">Selecione o paciente</option>{patients.slice().sort((a,b)=>a.fullName.localeCompare(b.fullName,'pt-BR')).map(p=><option key={p.id} value={p.id}>{p.fullName}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">Quantidade de sessões<input required type="number" min="1" step="1" value={packageForm.totalSessions} onChange={e=>setPackageForm(p=>({...p,totalSessions:e.target.value}))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
              <label className="block text-xs font-semibold text-slate-700">Valor total (R$)<input required inputMode="decimal" placeholder="Ex.: 750,00" value={packageForm.totalValue} onChange={e=>setPackageForm(p=>({...p,totalValue:e.target.value}))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">Situação do pagamento<select value={packageForm.paymentStatus} onChange={e=>setPackageForm(p=>({...p,paymentStatus:e.target.value as 'pago'|'pendente'}))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"><option value="pago">Pago</option><option value="pendente">Pendente</option></select></label>
              <label className="block text-xs font-semibold text-slate-700">{packageForm.paymentStatus==='pago'?'Forma de pagamento':'Forma prevista'}<select value={packageForm.paymentMethod} onChange={e=>setPackageForm(p=>({...p,paymentMethod:e.target.value}))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm">{PAYMENT_METHODS.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
            </div>
            <label className="block text-xs font-semibold text-slate-700">{packageForm.paymentStatus==='pago'?'Data do recebimento':'Data de vencimento'}<input required type="date" value={packageForm.paymentDate} onChange={e=>setPackageForm(p=>({...p,paymentDate:e.target.value}))} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
            <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={()=>setPackageModal(false)} className="min-h-11 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700">Cancelar</button><button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white disabled:opacity-50">{saving?'Salvando...':'Criar pacote'}</button></div>
          </form>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50 p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">{viewMode === 'general' ? 'Total recebido' : 'Recebido no mês'}</span><span className="rounded-xl bg-emerald-100 p-2 text-emerald-700"><TrendingUp className="h-5 w-5" /></span></div>
          <div className="mt-3 text-2xl font-bold tabular-nums text-emerald-800">{money(received)}</div>
          <p className="mt-1 text-xs text-slate-500">Pagamentos confirmados</p>
        </article>
        <article className="rounded-2xl border border-amber-100 bg-gradient-to-br from-white to-amber-50 p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">A receber</span><span className="rounded-xl bg-amber-100 p-2 text-amber-700"><Clock3 className="h-5 w-5" /></span></div>
          <div className="mt-3 text-2xl font-bold tabular-nums text-amber-800">{money(receivable)}</div>
          <p className="mt-1 text-xs text-slate-500">Sessões realizadas e pendentes</p>
        </article>
        <article className="rounded-2xl border border-rose-100 bg-gradient-to-br from-white to-rose-50 p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">Despesas pagas</span><span className="rounded-xl bg-rose-100 p-2 text-rose-700"><TrendingDown className="h-5 w-5" /></span></div>
          <div className="mt-3 text-2xl font-bold tabular-nums text-rose-800">{money(paidExpenses)}</div>
          <p className="mt-1 text-xs text-slate-500">{money(pendingExpenses)} ainda pendentes</p>
        </article>
        <article className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50 p-4 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-500">{viewMode === 'general' ? 'Saldo geral' : 'Saldo do mês'}</span><span className="rounded-xl bg-blue-100 p-2 text-blue-700"><Wallet className="h-5 w-5" /></span></div>
          <div className={`mt-3 text-2xl font-bold tabular-nums ${balance >= 0 ? 'text-blue-900' : 'text-rose-700'}`}>{money(balance)}</div>
          <p className="mt-1 text-xs text-slate-500">Recebido menos despesas pagas</p>
        </article>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2"><div className="rounded-xl bg-blue-50 p-2 text-blue-700"><ReceiptText className="h-5 w-5" /></div><div><h2 className="font-bold text-[#0B1F3A]">{viewMode === 'general' ? 'Balanço geral' : 'Resumo do período'}</h2><p className="text-xs text-slate-500">Visão rápida do movimento</p></div></div>
          <div className="space-y-4">
            <div><div className="mb-1 flex justify-between text-xs"><span className="font-medium text-slate-600">Receita prevista</span><strong>{money(totalIncome)}</strong></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.min(100, (totalIncome / Math.max(totalIncome, totalIncome + pendingExpenses, 1)) * 100)}%` }} /></div></div>
            <div><div className="mb-1 flex justify-between text-xs"><span className="font-medium text-slate-600">Recebimentos confirmados</span><strong className="text-emerald-700">{money(received)}</strong></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (received / Math.max(totalIncome, 1)) * 100)}%` }} /></div></div>
            <div><div className="mb-1 flex justify-between text-xs"><span className="font-medium text-slate-600">Despesas pagas</span><strong className="text-rose-700">{money(paidExpenses)}</strong></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-400" style={{ width: `${Math.min(100, (paidExpenses / maxBar) * 100)}%` }} /></div></div>
          </div>
          <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <div className="flex items-center justify-between"><span>Resultado após despesas pagas</span><strong className={balance >= 0 ? 'text-emerald-700' : 'text-rose-700'}>{money(balance)}</strong></div>
          </div>
        </section>

                <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div><h2 className="font-bold text-[#0B1F3A]">Receitas por paciente</h2><p className="text-xs text-slate-500">Pagamentos, valores pendentes e histórico de cada paciente em um só lugar.</p></div>
              <label className="block text-xs font-semibold text-slate-700 sm:min-w-[240px]">Buscar paciente
                <input type="search" value={patientSearch} onChange={(event) => setPatientSearch(event.target.value)} placeholder="Digite o nome do paciente" className="mt-1 min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
              </label>
            </div>
            {patientGroups.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-7 text-center"><CalendarDays className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-600">{patientSearch.trim() ? 'Nenhum paciente encontrado' : 'Nenhuma receita neste período'}</p><p className="mt-1 text-xs text-slate-500">{patientSearch.trim() ? 'Tente buscar por outro nome.' : 'Os lançamentos de atendimentos aparecerão agrupados aqui.'}</p></div>
            ) : (
              <div className="mt-4 space-y-3">
                {patientGroups.map((group) => (
                  <details key={group.patientId} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <summary className="cursor-pointer list-none p-4 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2"><span className="font-semibold text-slate-800">{group.name}</span><span className="shrink-0 text-xs font-medium text-blue-700">{group.entries.length} lançamento(s) <span aria-hidden="true">▾</span></span></div>
                        <div className="grid grid-cols-3 gap-2">
                          <div><p className="text-[10px] text-slate-500">Recebido</p><p className="text-xs font-bold tabular-nums text-emerald-700">{money(group.received)}</p></div>
                          <div><p className="text-[10px] text-slate-500">Pendente</p><p className="text-xs font-bold tabular-nums text-amber-700">{money(group.pending)}</p></div>
                          <div><p className="text-[10px] text-slate-500">Total</p><p className="text-xs font-bold tabular-nums text-slate-800">{money(group.total)}</p></div>
                        </div>
                      </div>
                    </summary>
                    <div className="space-y-2 border-t border-slate-100 bg-slate-50/70 p-3">
                      {group.pending > 0 && (
                        <div className="flex justify-end">
                          <button type="button" onClick={() => void markPatientPendingAsPaid(group)} disabled={saving} className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50">
                            <CheckCircle2 className="h-4 w-4" /> {saving ? 'Atualizando...' : `Marcar pendências deste paciente como recebidas (${group.entries.filter((entry) => entry.paymentStatus !== 'pago').length})`}
                          </button>
                        </div>
                      )}
                      {group.entries.map((entry) => (
                        <div key={entry.id} className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0"><p className="text-sm font-semibold text-slate-800">{(entry.paymentMethod || '').toLowerCase().includes('pacote de 5 sessões') ? 'Pacote de 5 sessões' : entry.assessmentId ? 'Avaliação fisioterapêutica' : entry.appointmentId ? `Sessão de fisioterapia · ${entry.sessionTime || '--:--'}` : 'Receita avulsa'}</p><p className="text-xs text-slate-500">{formatDatePtBr(entry.sessionDate)}</p></div>
                          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                            <div className="text-right"><p className="text-sm font-bold tabular-nums text-emerald-700">{money(entry.sessionValue)}</p><span className={`text-[10px] font-semibold uppercase ${entry.paymentStatus === 'pago' ? 'text-emerald-700' : 'text-amber-700'}`}>{entry.paymentStatus === 'pago' ? 'Recebido' : 'Pendente'}</span></div>
                            <button type="button" onClick={() => entry.paymentStatus === 'pago' ? void markSessionPending(entry) : void markSessionPaid(entry)} className={`min-h-9 rounded-lg border px-3 text-[11px] font-semibold ${entry.paymentStatus === 'pago' ? 'border-slate-200 text-slate-600 hover:bg-slate-50' : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'}`}>{entry.paymentStatus === 'pago' ? 'Reabrir' : 'Marcar recebido'}</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="font-bold text-[#0B1F3A]">Despesas profissionais</h2><p className="text-xs text-slate-500">Custos separados das receitas dos pacientes.</p></div><button type="button" onClick={() => { setError(''); setExpenseModal(true); }} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-900"><Plus className="h-4 w-4" /> Nova despesa</button></div>
            {activeExpenses.length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">Nenhuma despesa registrada neste período.</p> : (
              <div className="mt-4 space-y-2">
                {activeExpenses.slice().sort((a, b) => {
                  const dateA = a.paymentStatus === 'pago' ? (a.paidAt || a.dueDate || a.createdAt.slice(0, 10)) : (a.dueDate || a.createdAt.slice(0, 10));
                  const dateB = b.paymentStatus === 'pago' ? (b.paidAt || b.dueDate || b.createdAt.slice(0, 10)) : (b.dueDate || b.createdAt.slice(0, 10));
                  return dateB.localeCompare(dateA);
                }).map((expense) => {
                  const expenseDate = expense.paymentStatus === 'pago' ? (expense.paidAt || expense.dueDate || expense.createdAt.slice(0, 10)) : (expense.dueDate || expense.createdAt.slice(0, 10));
                  return <div key={expense.id} className="flex flex-col gap-2 rounded-xl border border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-3"><div className="rounded-xl bg-rose-50 p-2 text-rose-700"><ArrowUpRight className="h-4 w-4" /></div><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{expense.description}</p><p className="text-xs text-slate-500">{expense.category} · {formatDatePtBr(expenseDate)}</p></div></div><div className="flex items-center justify-between gap-3 sm:justify-end"><div className="text-right"><p className="text-sm font-bold tabular-nums text-rose-700">− {money(expense.amount)}</p><span className={`text-[10px] font-semibold uppercase ${expense.paymentStatus === 'pago' ? 'text-emerald-700' : 'text-amber-700'}`}>{expense.paymentStatus === 'pago' ? 'Pago' : 'Pendente'}</span></div><button type="button" onClick={() => { if (window.confirm('Excluir esta despesa?')) void onDeleteExpense(expense.id); }} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700" aria-label="Excluir despesa"><Trash2 className="h-4 w-4" /></button></div></div>;
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900">
        <div className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /><p><strong>Controle separado do prontuário:</strong> os valores financeiros ficam visíveis somente na área profissional. O valor da sessão não é compartilhado no portal do paciente nem incluído automaticamente no PDF clínico.</p></div>
      </section>

      {expenseModal && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4">
        <form onSubmit={submitExpense} className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-bold text-[#0B1F3A]">Nova despesa</h2><p className="text-xs text-slate-500">Registre um custo da sua atividade profissional.</p></div><button type="button" onClick={() => setExpenseModal(false)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Fechar"><X className="h-5 w-5" /></button></div>
          <label className="block text-xs font-semibold text-slate-700">Descrição<input required value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} placeholder="Ex.: Faixas elásticas" className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-slate-700">Valor (R$)<input required inputMode="decimal" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} placeholder="0,00" className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
            <label className="text-xs font-semibold text-slate-700">Categoria<select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-2 text-sm">{EXPENSE_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="text-xs font-semibold text-slate-700">Data<input type="date" value={expenseForm.dueDate} onChange={(e) => setExpenseForm({ ...expenseForm, dueDate: e.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
            <label className="text-xs font-semibold text-slate-700">Situação<select value={expenseForm.paymentStatus} onChange={(e) => setExpenseForm({ ...expenseForm, paymentStatus: e.target.value as 'pago' | 'pendente' })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"><option value="pago">Pago</option><option value="pendente">Pendente</option></select></label>
          </div>
          {expenseForm.paymentStatus === 'pago' && <div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-slate-700">Forma de pagamento<select value={expenseForm.paymentMethod} onChange={(e) => setExpenseForm({ ...expenseForm, paymentMethod: e.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm">{PAYMENT_METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</select></label><label className="text-xs font-semibold text-slate-700">Data do pagamento<input type="date" value={expenseForm.paidAt} onChange={(e) => setExpenseForm({ ...expenseForm, paidAt: e.target.value })} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label></div>}
          <label className="block text-xs font-semibold text-slate-700">Observações (opcional)<textarea rows={2} value={expenseForm.notes} onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm" /></label>
          {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" onClick={() => setExpenseModal(false)} className="min-h-10 rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-700">Cancelar</button><button type="submit" disabled={saving} className="min-h-10 rounded-lg bg-blue-700 px-5 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Salvando...' : 'Salvar despesa'}</button></div>
        </form>
      </div>}
    </div>
  );
};
