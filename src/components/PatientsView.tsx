import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AssessmentRecord,
  ClinicalDocumentRecord,
  DailyEvolutionRecord,
  FinancialSessionEntry,
  PatientRecord,
  ReassessmentRecord,
  SessionPackage,
  TreatmentStatus,
} from '../types/clinical';
import {
  calculateAgeFromBirthDate,
  formatDatePtBr,
  TREATMENT_STATUS_LABELS,
} from '../utils/calculations';

interface PatientsViewProps {
  patients: PatientRecord[];
  assessments: AssessmentRecord[];
  evolutions: DailyEvolutionRecord[];
  reassessments: ReassessmentRecord[];
  documents: ClinicalDocumentRecord[];
  onSavePatient: (
    patient: Omit<PatientRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<PatientRecord>;
  onRequestDeletePatient: (patient: PatientRecord) => void;
  onArchivePatient: (patient: PatientRecord) => void;
  onOpenPatientRecord: (patientId: string) => void;
  onBackToDashboard: () => void;
}

type PatientFormState = Omit<PatientRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

const createEmptyForm = (): PatientFormState => ({
  fullName: '',
  birthDate: '',
  sex: '',
  phone: '',
  email: '',
  cpf: '',
  address: '',
  emergencyContact: '',
  medicalDiagnosis: '',
  physiotherapyDiagnosis: '',
  clinicalHistory: '',
  comorbidities: '',
  medications: '',
  allergies: '',
  clinicalNotes: '',
  treatmentStatus: 'em_acompanhamento',
  lgpdConsent: true,
});

export const PatientsView: React.FC<PatientsViewProps> = ({
  patients,
  assessments,
  evolutions,
  reassessments,
  documents,
  onSavePatient,
  onRequestDeletePatient,
  onArchivePatient,
  onOpenPatientRecord,
  onBackToDashboard,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | TreatmentStatus>('todos');
  const [diagnosisFilter, setDiagnosisFilter] = useState('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<PatientFormState>(createEmptyForm);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patients.filter((p) => {
      const matchesStatus = statusFilter === 'todos' || p.treatmentStatus === statusFilter;
      const patientDiagnosis = p.physiotherapyDiagnosis || p.medicalDiagnosis;
      const matchesDiagnosis = diagnosisFilter === 'todos' || patientDiagnosis === diagnosisFilter;
      const matchesSearch =
        !q ||
        p.fullName.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.cpf.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.medicalDiagnosis.toLowerCase().includes(q);
      return matchesStatus && matchesDiagnosis && matchesSearch;
    });
  }, [patients, searchQuery, statusFilter, diagnosisFilter]);

  const countsByPatient = useMemo(() => {
    const map = new Map<
      string,
      { assessments: number; evolutions: number; reassessments: number; documents: number }
    >();
    const ensure = (pid: string) => {
      let cur = map.get(pid);
      if (!cur) {
        cur = { assessments: 0, evolutions: 0, reassessments: 0, documents: 0 };
        map.set(pid, cur);
      }
      return cur;
    };
    assessments.forEach((a) => {
      if (a.patientId) ensure(a.patientId).assessments++;
    });
    evolutions.forEach((e) => {
      if (e.patientId) ensure(e.patientId).evolutions++;
    });
    reassessments.forEach((r) => {
      if (r.patientId) ensure(r.patientId).reassessments++;
    });
    documents.forEach((d) => {
      if (d.patientId) ensure(d.patientId).documents++;
    });
    return map;
  }, [assessments, evolutions, reassessments, documents]);

  const openCreateModal = () => {
    setForm(createEmptyForm());
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (p: PatientRecord) => {
    setForm({
      id: p.id,
      userId: p.userId,
      fullName: p.fullName,
      birthDate: p.birthDate,
      sex: p.sex,
      phone: p.phone,
      email: p.email,
      cpf: p.cpf,
      address: p.address,
      emergencyContact: p.emergencyContact,
      medicalDiagnosis: p.medicalDiagnosis,
      physiotherapyDiagnosis: p.physiotherapyDiagnosis,
      clinicalHistory: p.clinicalHistory,
      comorbidities: p.comorbidities,
      medications: p.medications,
      allergies: p.allergies,
      clinicalNotes: p.clinicalNotes,
      treatmentStatus: p.treatmentStatus,
      archivedAt: p.archivedAt ?? null,
      lgpdConsent: p.lgpdConsent,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setErrorMsg('Informe o nome completo do paciente.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await onSavePatient(form);
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar cadastro.');
    } finally {
      setSaving(false);
    }
  };

  const computedAge = calculateAgeFromBirthDate(form.birthDate);

  const diagnosisOptions = useMemo(() => {
    return Array.from(new Set(
      patients
        .map((p) => p.physiotherapyDiagnosis || p.medicalDiagnosis)
        .map((value) => value.trim())
        .filter(Boolean)
    )).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [patients]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Cabeçalho compacto */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Voltar ao Painel Inicial</span>
            </button>
            <h1 className="font-display text-xl font-bold text-[#0B1F3A] sm:text-2xl">
              Pacientes e Prontuários
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              Cadastros, histórico clínico e documentos em um só lugar.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] sm:w-auto"
          >
            <UserPlus className="h-4 w-4" />
            <span>Novo Paciente</span>
          </button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
          <div className="rounded-lg bg-slate-50 px-2 py-2 text-center">
            <div className="text-lg font-bold tabular-nums text-[#0B1F3A]">{patients.length}</div>
            <div className="text-[10px] font-medium text-slate-500 sm:text-xs">Cadastrados</div>
          </div>
          <div className="rounded-lg bg-blue-50 px-2 py-2 text-center">
            <div className="text-lg font-bold tabular-nums text-blue-700">
              {patients.filter((p) => p.treatmentStatus === 'em_acompanhamento').length}
            </div>
            <div className="text-[10px] font-medium text-slate-500 sm:text-xs">Em acompanhamento</div>
          </div>
          <div className="rounded-lg bg-slate-50 px-2 py-2 text-center">
            <div className="text-lg font-bold tabular-nums text-[#0B1F3A]">{filteredPatients.length}</div>
            <div className="text-[10px] font-medium text-slate-500 sm:text-xs">Encontrados</div>
          </div>
        </div>
      </section>

      {/* Busca e filtros */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nome, telefone, CPF, diagnóstico ou ID..."
            aria-label="Buscar pacientes"
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">Situação do tratamento</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'todos' | TreatmentStatus)}
              className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="todos">Todas as situações ({patients.length})</option>
              {(Object.keys(TREATMENT_STATUS_LABELS) as TreatmentStatus[]).map((st) => (
                <option key={st} value={st}>{TREATMENT_STATUS_LABELS[st]}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">Diagnóstico</span>
            <select
              value={diagnosisFilter}
              onChange={(e) => setDiagnosisFilter(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="todos">Todos os diagnósticos</option>
              {diagnosisOptions.map((diagnosis) => (
                <option key={diagnosis} value={diagnosis}>{diagnosis}</option>
              ))}
            </select>
          </label>
        </div>
        {(searchQuery || statusFilter !== 'todos' || diagnosisFilter !== 'todos') && (
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setStatusFilter('todos'); setDiagnosisFilter('todos'); }}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            <X className="h-3.5 w-3.5" /> Limpar filtros
          </button>
        )}
      </section>

      {/* Lista responsiva de pacientes */}
      {filteredPatients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center sm:p-10">
          <FolderOpen className="mx-auto mb-3 h-8 w-8 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">
            {patients.length === 0 ? 'Nenhum paciente cadastrado até o momento.' : 'Nenhum paciente encontrado.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {patients.length === 0
              ? 'Cadastre o primeiro paciente para organizar avaliações, evoluções e documentos.'
              : 'Experimente alterar a busca ou os filtros aplicados.'}
          </p>
          {patients.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-3.5 w-3.5" /> Cadastrar primeiro paciente
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filteredPatients.map((p) => {
            const ageStr = calculateAgeFromBirthDate(p.birthDate);
            const stats = countsByPatient.get(p.id) ?? {
              assessments: 0, evolutions: 0, reassessments: 0, documents: 0,
            };
            const diagnosis = p.physiotherapyDiagnosis || p.medicalDiagnosis || 'Diagnóstico não informado';
            return (
              <article key={p.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenPatientRecord(p.id)}
                      className="break-words text-left font-display text-base font-bold text-[#0B1F3A] hover:text-[#1D4ED8] hover:underline sm:text-lg"
                    >
                      {p.fullName}
                    </button>
                    <p className="mt-1 text-xs text-slate-500">
                      {ageStr || 'Idade não informada'}{p.phone ? ` · ${p.phone}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700 sm:text-xs">
                    {TREATMENT_STATUS_LABELS[p.treatmentStatus]}
                  </span>
                </div>
                <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Diagnóstico</div>
                  <p className="mt-0.5 break-words text-xs font-medium text-slate-700">{diagnosis}</p>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                  <div className="rounded-lg border border-slate-100 px-1 py-2">
                    <div className="text-sm font-bold tabular-nums text-[#0B1F3A]">{stats.assessments}</div>
                    <div className="text-[9px] text-slate-500 sm:text-[10px]">Avaliações</div>
                  </div>
                  <div className="rounded-lg border border-slate-100 px-1 py-2">
                    <div className="text-sm font-bold tabular-nums text-[#0B1F3A]">{stats.evolutions}</div>
                    <div className="text-[9px] text-slate-500 sm:text-[10px]">Evoluções</div>
                  </div>
                  <div className="rounded-lg border border-slate-100 px-1 py-2">
                    <div className="text-sm font-bold tabular-nums text-[#0B1F3A]">{stats.reassessments}</div>
                    <div className="text-[9px] text-slate-500 sm:text-[10px]">Reavaliações</div>
                  </div>
                  <div className="rounded-lg border border-slate-100 px-1 py-2">
                    <div className="text-sm font-bold tabular-nums text-[#0B1F3A]">{stats.documents}</div>
                    <div className="text-[9px] text-slate-500 sm:text-[10px]">Documentos</div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="min-w-0 truncate font-mono text-[10px] text-slate-400">ID {p.id.slice(0, 8)} · Atualizado {formatDatePtBr(p.updatedAt || p.createdAt)}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(p)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      aria-label={`Editar cadastro de ${p.fullName}`}
                      title="Editar cadastro"
                    >
                      <Pencil className="h-3.5 w-3.5" /><span className="hidden sm:inline">Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onArchivePatient(p)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-amber-200 px-2.5 text-xs font-medium text-amber-700 hover:bg-amber-50"
                      aria-label={`Arquivar paciente ${p.fullName}`}
                      title="Arquivar paciente"
                    >
                      <Archive className="h-3.5 w-3.5" /><span className="hidden sm:inline">Arquivar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeletePatient(p)}
                      className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-2.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Excluir paciente ${p.fullName}`}
                      title="Excluir paciente"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPatientRecord(p.id)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                    >
                      <FolderOpen className="h-3.5 w-3.5" /><span>Prontuário</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create/Edit Patient Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="patient-modal-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="patient-modal-title" className="font-display text-lg font-bold text-[#0B1F3A]">
                  {form.id ? 'Editar Cadastro do Paciente' : 'Cadastrar Novo Paciente'}
                </h2>
                <p className="text-xs text-slate-500">
                  Identificador único (UUID) e dados clínicos protegidos conforme LGPD.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Situação do Tratamento
                  </label>
                  <select
                    value={form.treatmentStatus}
                    onChange={(e) =>
                      setForm({ ...form, treatmentStatus: e.target.value as TreatmentStatus })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {(Object.keys(TREATMENT_STATUS_LABELS) as TreatmentStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {TREATMENT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de Nascimento
                  </label>
                  <input
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Idade Calculada
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={computedAge || 'Informe a data'}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sexo (quando clinicamente pertinente)
                  </label>
                  <select
                    value={form.sex}
                    onChange={(e) =>
                      setForm({ ...form, sex: e.target.value as PatientRecord['sex'] })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Selecionar...</option>
                    <option value="Feminino">Feminino</option>
                    <option value="Masculino">Masculino</option>
                    <option value="Outro">Outro</option>
                    <option value="Não informado">Não informado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="(00) 00000-0000"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CPF (quando necessário)
                  </label>
                  <input
                    type="text"
                    value={form.cpf}
                    onChange={(e) => setForm({ ...form, cpf: e.target.value })}
                    placeholder="000.000.000-00"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Endereço</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contato de Emergência
                  </label>
                  <input
                    type="text"
                    value={form.emergencyContact}
                    onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                    placeholder="Nome e telefone"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Diagnóstico Médico
                  </label>
                  <input
                    type="text"
                    value={form.medicalDiagnosis}
                    onChange={(e) => setForm({ ...form, medicalDiagnosis: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Diagnóstico Fisioterapêutico
                  </label>
                  <input
                    type="text"
                    value={form.physiotherapyDiagnosis}
                    onChange={(e) => setForm({ ...form, physiotherapyDiagnosis: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Histórico Clínico
                  </label>
                  <textarea
                    rows={2}
                    value={form.clinicalHistory}
                    onChange={(e) => setForm({ ...form, clinicalHistory: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Comorbidades
                  </label>
                  <textarea
                    rows={2}
                    value={form.comorbidities}
                    onChange={(e) => setForm({ ...form, comorbidities: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medicamentos Informados
                  </label>
                  <input
                    type="text"
                    value={form.medications}
                    onChange={(e) => setForm({ ...form, medications: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alergias
                  </label>
                  <input
                    type="text"
                    value={form.allergies}
                    onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Observações Clínicas
                  </label>
                  <textarea
                    rows={2}
                    value={form.clinicalNotes}
                    onChange={(e) => setForm({ ...form, clinicalNotes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.lgpdConsent}
                  onChange={(e) => setForm({ ...form, lgpdConsent: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                />
                <span>
                  Consentimento LGPD registrado: paciente ou responsável legal informado sobre o tratamento de dados clínicos para fins exclusivamente assistenciais e de prontuário fisioterapêutico (Lei nº 13.709/2018).
                </span>
              </label>

              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  {saving ? 'Salvando...' : form.id ? 'Atualizar Paciente' : 'Salvar Paciente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};


export const ArchiveView: React.FC<{
  patients: PatientRecord[];
  sessionFinances: FinancialSessionEntry[];
  sessionPackages: SessionPackage[];
  onRestorePatient: (patient: PatientRecord) => void;
  onOpenPatientRecord: (patientId: string) => void;
  onBackToDashboard: () => void;
}> = ({ patients, sessionFinances, sessionPackages, onRestorePatient, onOpenPatientRecord, onBackToDashboard }) => {
  const [query, setQuery] = useState('');
  const filtered = patients.filter((patient) => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    return !q || patient.fullName.toLocaleLowerCase('pt-BR').includes(q) ||
      patient.cpf.toLowerCase().includes(q) || patient.phone.toLowerCase().includes(q);
  });

  return (
    <div className="mx-auto max-w-[1280px] space-y-4 px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <button type="button" onClick={onBackToDashboard} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao Painel Inicial
        </button>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-[#0B1F3A] sm:text-2xl">Arquivos</h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">Pacientes inativos e todo o histórico clínico e financeiro preservado.</p>
          </div>
          <div className="rounded-xl bg-slate-100 px-4 py-2 text-center">
            <div className="text-xl font-bold tabular-nums text-[#0B1F3A]">{patients.length}</div>
            <div className="text-[10px] font-medium text-slate-500">Arquivados</div>
          </div>
        </div>
        <div className="relative mt-4">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar paciente por nome, telefone ou CPF..." className="min-h-11 w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100" />
        </div>
      </section>
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Archive className="mx-auto mb-3 h-8 w-8 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">{patients.length ? 'Nenhum paciente encontrado.' : 'Nenhum paciente arquivado.'}</p>
          <p className="mt-1 text-xs text-slate-500">Pacientes arquivados manualmente ou com status Alta aparecerão aqui.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filtered.map((patient) => {
            const entries = sessionFinances.filter((entry) => entry.patientId === patient.id);
            const packages = sessionPackages.filter((item) => item.patientId === patient.id);
            const received = entries.filter((entry) => entry.paymentStatus === 'pago').reduce((sum, entry) => sum + entry.sessionValue, 0);
            const pending = entries.filter((entry) => entry.paymentStatus === 'pendente').reduce((sum, entry) => sum + entry.sessionValue, 0);
            const currency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
            return (
            <article key={patient.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button type="button" onClick={() => onOpenPatientRecord(patient.id)} className="break-words text-left font-display text-base font-bold text-[#0B1F3A] hover:text-[#1D4ED8] hover:underline">{patient.fullName}</button>
                  <p className="mt-1 text-xs text-slate-500">{patient.phone || 'Telefone não informado'} · Arquivado em {formatDatePtBr(patient.archivedAt || patient.updatedAt)}</p>
                  <p className="mt-2 text-xs text-slate-600">{patient.physiotherapyDiagnosis || patient.medicalDiagnosis || 'Diagnóstico não informado'}</p>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">Inativo</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div><div className="text-[10px] text-slate-500">Lançamentos</div><div className="text-sm font-bold text-[#0B1F3A]">{entries.length}</div></div>
                <div><div className="text-[10px] text-slate-500">Recebido</div><div className="text-xs font-bold text-emerald-700">{currency(received)}</div></div>
                <div><div className="text-[10px] text-slate-500">Pendente</div><div className="text-xs font-bold text-amber-700">{currency(pending)}</div></div>
                <div className="col-span-3 border-t border-slate-200 pt-2 text-[10px] text-slate-500">
                  {packages.length} pacote(s) arquivado(s) · Valores e pagamentos mantidos no histórico.
                </div>
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => onOpenPatientRecord(patient.id)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8]">
                  <FolderOpen className="h-3.5 w-3.5" /> Abrir histórico completo
                </button>
                <button type="button" onClick={() => onRestorePatient(patient)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-200 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                  Restaurar paciente
                </button>
              </div>
            </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
