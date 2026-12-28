import React, { useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  Activity,
  ActivitySquare,
  ArrowRight,
  Baby,
  Bone,
  BookOpen,
  Brain,
  Briefcase,
  ClipboardCheck,
  CalendarDays,
  Compass,
  Droplets,
  ExternalLink,
  Eye,
  FileDown,
  FilePlus2,
  Flame,
  GitCompare,
  Hand,
  Heart,
  HeartHandshake,
  HeartPulse,
  Ribbon,
  Users,
  FileText,
  ScanFace,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  Waves,
  Wind,
} from 'lucide-react';
import { SPECIALTIES, SPECIALTIES_BY_ID } from '../data/specialties';
import {
  AppointmentRecord,
  AssessmentRecord,
  DailyEvolutionRecord,
  PatientRecord,
  SpecialtyCategory,
  SpecialtyId,
} from '../types/clinical';
import {
  calculateAssessmentCompletion,
  formatDatePtBr,
  PROFESSIONAL_INFO,
} from '../utils/calculations';
import { generateAssessmentPdf, generateMonthlyAppointmentsPdf } from '../utils/pdfGenerator';
import { LgpdBanner } from './LgpdBanner';
import { Logo } from './Logo';
import { ActiveRoute } from './Sidebar';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Bone,
  Brain,
  Smile,
  HeartHandshake,
  HeartPulse,
  Baby,
  Wind,
  Activity,
  ShieldAlert,
  Sparkles,
  ShieldCheck,
  Heart,
  Compass,
  Ribbon,
  ActivitySquare,
  Droplets,
  Accessibility,
  ScanFace,
  Hand,
  Briefcase,
  Waves,
  Flame,
};


const CATEGORY_STYLE: Record<string, { icon: string; badge: string; border: string }> = {
  'Musculoesquelética': { icon: 'bg-sky-100 text-sky-700', badge: 'bg-sky-50 text-sky-700', border: 'hover:border-sky-300' },
  'Neurofuncional': { icon: 'bg-violet-100 text-violet-700', badge: 'bg-violet-50 text-violet-700', border: 'hover:border-violet-300' },
  'Cardiorrespiratória e Hospitalar': { icon: 'bg-emerald-100 text-emerald-700', badge: 'bg-emerald-50 text-emerald-700', border: 'hover:border-emerald-300' },
  'Saúde da Mulher e Ciclos de Vida': { icon: 'bg-pink-100 text-pink-700', badge: 'bg-pink-50 text-pink-700', border: 'hover:border-pink-300' },
  'Especialidades Clínicas': { icon: 'bg-amber-100 text-amber-700', badge: 'bg-amber-50 text-amber-700', border: 'hover:border-amber-300' },
};

const SPECIALTY_ICON_STYLE: Record<string, string> = {
  Bone: 'bg-sky-100 text-sky-700 group-hover:bg-sky-600 group-hover:text-white',
  Brain: 'bg-violet-100 text-violet-700 group-hover:bg-violet-600 group-hover:text-white',
  Smile: 'bg-rose-100 text-rose-700 group-hover:bg-rose-600 group-hover:text-white',
  HeartHandshake: 'bg-pink-100 text-pink-700 group-hover:bg-pink-600 group-hover:text-white',
  HeartPulse: 'bg-emerald-100 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white',
  Baby: 'bg-fuchsia-100 text-fuchsia-700 group-hover:bg-fuchsia-600 group-hover:text-white',
  Wind: 'bg-cyan-100 text-cyan-700 group-hover:bg-cyan-600 group-hover:text-white',
  Activity: 'bg-teal-100 text-teal-700 group-hover:bg-teal-600 group-hover:text-white',
  ShieldAlert: 'bg-orange-100 text-orange-700 group-hover:bg-orange-600 group-hover:text-white',
  Sparkles: 'bg-amber-100 text-amber-700 group-hover:bg-amber-600 group-hover:text-white',
  ShieldCheck: 'bg-lime-100 text-lime-700 group-hover:bg-lime-600 group-hover:text-white',
  Heart: 'bg-red-100 text-red-700 group-hover:bg-red-600 group-hover:text-white',
  Compass: 'bg-indigo-100 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white',
  Ribbon: 'bg-purple-100 text-purple-700 group-hover:bg-purple-600 group-hover:text-white',
  ActivitySquare: 'bg-blue-100 text-blue-700 group-hover:bg-blue-600 group-hover:text-white',
  Droplets: 'bg-sky-100 text-sky-700 group-hover:bg-sky-600 group-hover:text-white',
  Accessibility: 'bg-cyan-100 text-cyan-700 group-hover:bg-cyan-600 group-hover:text-white',
  ScanFace: 'bg-fuchsia-100 text-fuchsia-700 group-hover:bg-fuchsia-600 group-hover:text-white',
  Hand: 'bg-orange-100 text-orange-700 group-hover:bg-orange-600 group-hover:text-white',
  Briefcase: 'bg-slate-100 text-slate-700 group-hover:bg-slate-700 group-hover:text-white',
  Waves: 'bg-blue-100 text-blue-700 group-hover:bg-blue-600 group-hover:text-white',
  Flame: 'bg-orange-100 text-orange-700 group-hover:bg-orange-600 group-hover:text-white',
};

const CATEGORIES: SpecialtyCategory[] = [
  'Todas',
  'Musculoesquelética',
  'Neurofuncional',
  'Cardiorrespiratória e Hospitalar',
  'Saúde da Mulher e Ciclos de Vida',
  'Especialidades Clínicas',
];

interface DashboardProps {
  assessments: Record<SpecialtyId, AssessmentRecord>;
  savedAssessments: AssessmentRecord[];
  activeSpecialtyIds: SpecialtyId[];
  onOpenSavedAssessment: (assessment: AssessmentRecord) => void;
  patientsCount: number;
  documentsCount: number;
  evolutionsCount: number;
  appointments: AppointmentRecord[];
  patients: PatientRecord[];
  evolutions: DailyEvolutionRecord[];
  onOpenSpecialty: (specialtyId: SpecialtyId, initialStep?: 'identificacao' | 'relatorio') => void;
  onNavigate: (route: ActiveRoute) => void;
  onStartAppointment: (appointment: AppointmentRecord) => void;
  onRequestClearAssessment: (specialtyId: SpecialtyId) => void;
  onRequestClearAll: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  assessments,
  savedAssessments,
  activeSpecialtyIds,
  onOpenSavedAssessment,
  patientsCount,
  documentsCount,
  evolutionsCount,
  appointments,
  patients,
  evolutions,
  onOpenSpecialty,
  onNavigate,
  onStartAppointment,
  onRequestClearAssessment,
  onRequestClearAll,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<SpecialtyCategory[]>([]);
  const [newAssessmentModalOpen, setNewAssessmentModalOpen] = useState(false);
  const [savedSearch, setSavedSearch] = useState('');
  const [savedSectionOpen, setSavedSectionOpen] = useState(false);
  const [monthlyReportOpen, setMonthlyReportOpen] = useState(false);
  const [monthlyReportMonth, setMonthlyReportMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [monthlyReportType, setMonthlyReportType] = useState<'administrativo' | 'clinico'>('administrativo');
  const [monthlyReportPatientId, setMonthlyReportPatientId] = useState('');
  const [monthlyReportError, setMonthlyReportError] = useState('');
  const [monthlyReportSignerName, setMonthlyReportSignerName] = useState('');
  const [patientSignature, setPatientSignature] = useState('');
  const [professionalSignature, setProfessionalSignature] = useState('');

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const todaysAppointments = useMemo(
    () => appointments
      .filter((item) => item.scheduledDate === todayKey && item.status === 'agendado')
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [appointments, todayKey]
  );
  const patientById = useMemo(() => new Map(patients.map((patient) => [patient.id, patient])), [patients]);

  const filteredSpecialties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SPECIALTIES.filter((s) =>
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.code.includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const specialtyGroups = useMemo(
    () => CATEGORIES.filter((category) => category !== 'Todas').map((category) => ({
      category,
      specialties: filteredSpecialties.filter((specialty) => specialty.category === category),
    })).filter((group) => group.specialties.length > 0),
    [filteredSpecialties]
  );

  const toggleCategory = (category: SpecialtyCategory) => {
    setExpandedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    );
  };

  const activeRecords = useMemo(() => {
    return activeSpecialtyIds
      .map((id) => assessments[id])
      .filter(Boolean)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [assessments, activeSpecialtyIds]);

  const savedRecords = useMemo(
    () => [...savedAssessments].sort((a, b) =>
      (b.identification.evaluationDate || b.createdAt).localeCompare(
        a.identification.evaluationDate || a.createdAt
      )
    ),
    [savedAssessments]
  );

  const filteredSavedRecords = useMemo(() => {
    const query = savedSearch.trim().toLowerCase();
    if (!query) return savedRecords;
    return savedRecords.filter((record) => {
      const specialty = SPECIALTIES_BY_ID[record.specialtyId];
      return record.identification.fullName.toLowerCase().includes(query) || specialty.name.toLowerCase().includes(query) || specialty.code.toLowerCase().includes(query);
    });
  }, [savedRecords, savedSearch]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      {/* Top Clinical Identification Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="space-y-5">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-3">
              <Logo />
              <div className="space-y-1">
                <h1 className="font-display text-xl font-bold tracking-tight text-[#0B1F3A] sm:text-2xl">
                  Sistema Clínico de Avaliação Fisioterapêutica
                </h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 sm:text-sm">
                  <span className="font-semibold text-slate-900">{PROFESSIONAL_INFO.therapistName}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono text-[11px] font-medium text-[#1D4ED8] tabular-nums">{PROFESSIONAL_INFO.crefito}</span>
                  <a
                    href={PROFESSIONAL_INFO.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-[#1D4ED8] hover:underline"
                  >
                    <span>lezcanofisioterapia.com.br</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              {activeRecords.length > 0 && (
                <button
                  type="button"
                  onClick={onRequestClearAll}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Limpar sessão</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'patients' })}
              aria-label={`Abrir pacientes, ${patientsCount} cadastrados`}
              className="group flex min-h-[112px] flex-1 items-center justify-between gap-4 rounded-2xl bg-[#0B1F3A] px-5 py-4 text-left text-white shadow-sm transition-all hover:bg-[#132d52] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:px-6"
            >
              <span className="flex min-w-0 items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
                  <Users className="h-6 w-6" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-blue-100">Sua carteira clínica</span>
                  <span className="mt-0.5 block font-display text-2xl font-bold tabular-nums">{patientsCount} pacientes</span>
                  <span className="mt-0.5 block text-xs text-blue-100">Acessar prontuários e históricos</span>
                </span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
            </button>

            <div className="grid flex-1 grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => { setMonthlyReportError(''); setPatientSignature(''); setProfessionalSignature(''); setMonthlyReportSignerName(patients.find((item) => item.id === monthlyReportPatientId)?.fullName || ''); setMonthlyReportOpen(true); }}
                className="group flex min-h-[112px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#0B1F3A] transition-colors group-hover:bg-blue-50 group-hover:text-[#1D4ED8]">
                  <FileDown className="h-5 w-5" />
                </span>
                <span className="mt-3 block font-display text-sm font-bold leading-tight text-[#0B1F3A] sm:text-base">Relatório mensal</span>
                <span className="mt-1 text-[11px] text-slate-500">Gerar PDF de atendimentos</span>
              </button>

              <button
                type="button"
                onClick={() => setNewAssessmentModalOpen(true)}
                className="group flex min-h-[112px] flex-col items-start justify-between rounded-2xl bg-[#1D4ED8] p-4 text-left text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#1E40AF] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
                  <FilePlus2 className="h-5 w-5" />
                </span>
                <span className="mt-3 block font-display text-sm font-bold leading-tight sm:text-base">Nova avaliação</span>
                <span className="mt-1 text-[11px] text-blue-100">Iniciar ficha clínica</span>
              </button>
            </div>
          </div>
        </div>

        {/* Atalhos principais em cards */}
        <section aria-label="Acesso rápido às ferramentas clínicas" className="mt-6 border-t border-slate-100 pt-6">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">Acesso rápido</h2>
              <p className="text-xs text-slate-500">Suas principais ferramentas clínicas em um só lugar.</p>
            </div>
            <span className="text-[11px] font-medium text-slate-400">7 ferramentas</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'patients' })}
              aria-label={`Abrir prontuários, ${patientsCount} pacientes cadastrados`}
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:min-h-[154px] sm:p-5"
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition-colors group-hover:bg-blue-600 group-hover:text-white sm:h-11 sm:w-11"><Users className="h-5 w-5" /></span>
                <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold tabular-nums text-blue-700">{patientsCount}</span>
              </div>
              <div className="mt-4 min-w-0">
                <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">Prontuário</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 sm:text-xs">Cadastro e histórico dos pacientes</span>
              </div>
              <ArrowRight className="absolute sr-only" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ type: 'calendar' })}
              aria-label="Abrir agenda inteligente"
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:min-h-[154px] sm:p-5"
            >
              <div className="flex w-full items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white sm:h-11 sm:w-11"><CalendarDays className="h-5 w-5" /></span>
                <ArrowRight className="mt-1 h-4 w-4 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-emerald-600" />
              </div>
              <div className="mt-4 min-w-0">
                <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">Agenda inteligente</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 sm:text-xs">Sessões, horários e recorrências</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ type: 'reassessment' })}
              aria-label="Abrir reavaliações"
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:min-h-[154px] sm:p-5"
            >
              <div className="flex w-full items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-violet-600 group-hover:text-white sm:h-11 sm:w-11"><GitCompare className="h-5 w-5" /></span>
                <ArrowRight className="mt-1 h-4 w-4 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-violet-600" />
              </div>
              <div className="mt-4 min-w-0">
                <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">Reavaliação</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 sm:text-xs">Comparativo da evolução funcional</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ type: 'evolution' })}
              aria-label={`Abrir evoluções, ${evolutionsCount} registros`}
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:min-h-[154px] sm:p-5"
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700 transition-colors group-hover:bg-orange-600 group-hover:text-white sm:h-11 sm:w-11"><ClipboardCheck className="h-5 w-5" /></span>
                <span className="rounded-full bg-orange-50 px-2 py-1 text-[10px] font-bold tabular-nums text-orange-700">{evolutionsCount}</span>
              </div>
              <div className="mt-4 min-w-0">
                <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">Evoluções</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 sm:text-xs">Registros e histórico por sessão</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ type: 'documents' })}
              aria-label={`Abrir documentos, ${documentsCount} documentos`}
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:min-h-[154px] sm:p-5"
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition-colors group-hover:bg-sky-600 group-hover:text-white sm:h-11 sm:w-11"><FileText className="h-5 w-5" /></span>
                <span className="rounded-full bg-sky-50 px-2 py-1 text-[10px] font-bold tabular-nums text-sky-700">{documentsCount}</span>
              </div>
              <div className="mt-4 min-w-0">
                <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">Documentos</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 sm:text-xs">Relatórios, fichas e PDFs</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ type: 'legal-documents' })}
              aria-label="Abrir documentos jurídicos"
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:min-h-[154px] sm:p-5"
            >
              <div className="flex w-full items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 transition-colors group-hover:bg-indigo-600 group-hover:text-white sm:h-11 sm:w-11"><FileText className="h-5 w-5" /></span>
                <ArrowRight className="mt-1 h-4 w-4 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-indigo-600" />
              </div>
              <div className="mt-4 min-w-0">
                <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">Documentos Jurídicos</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 sm:text-xs">Contratos, termos e assinaturas</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ type: 'library' })}
              aria-label="Abrir instrumentos e escalas"
              className="group flex min-h-[142px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:min-h-[154px] sm:p-5"
            >
              <div className="flex w-full items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700 transition-colors group-hover:bg-rose-600 group-hover:text-white sm:h-11 sm:w-11"><BookOpen className="h-5 w-5" /></span>
                <ArrowRight className="mt-1 h-4 w-4 text-slate-300 transition-all group-hover:translate-x-1 group-hover:text-rose-600" />
              </div>
              <div className="mt-4 min-w-0">
                <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">Instrumentos</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-500 sm:text-xs">Escalas e testes funcionais</span>
              </div>
            </button>
          </div>
        </section>
</section>

      {/* Sessões agendadas para hoje */}
      {todaysAppointments.length > 0 && (
        <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B1F3A]">
                <CalendarDays className="h-5 w-5 text-blue-700" /> Atendimentos de hoje
              </h2>
              <p className="mt-1 text-xs text-slate-500">{formatDatePtBr(todayKey)} · {todaysAppointments.length} sessão(ões) aguardando registro</p>
            </div>
            <button type="button" onClick={() => onNavigate({ type: 'calendar' })} className="text-xs font-semibold text-blue-700 hover:underline">Abrir agenda</button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {todaysAppointments.map((appointment) => {
              const patient = patientById.get(appointment.patientId);
              return (
                <div key={appointment.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0B1F3A]">
                      <span className="rounded-lg bg-blue-50 px-2 py-1 text-blue-800">{appointment.scheduledTime}</span>
                      <span className="truncate">{patient?.fullName || 'Paciente não encontrado'}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{appointment.durationMinutes} min · {appointment.attendanceMode}</p>
                    {appointment.notes && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{appointment.notes}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={!patient}
                    onClick={() => onStartAppointment(appointment)}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <ClipboardCheck className="h-4 w-4" /> Registrar atendimento
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Interactive clinical overview */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Resumo clínico">
        <button type="button" onClick={() => onNavigate({ type: 'patients' })} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md sm:p-5">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pacientes</span><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Users className="h-4 w-4" /></span></div>
          <div className="mt-3 flex items-end justify-between"><strong className="font-display text-3xl text-[#0B1F3A] tabular-nums">{patientsCount}</strong><span className="text-xs font-semibold text-blue-700 group-hover:underline">Ver pacientes <ArrowRight className="ml-1 inline h-3 w-3" /></span></div>
        </button>
        <button type="button" onClick={() => document.getElementById('session-assessments')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md sm:p-5">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Em andamento</span><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Activity className="h-4 w-4" /></span></div>
          <div className="mt-3 flex items-end justify-between"><strong className="font-display text-3xl text-[#0B1F3A] tabular-nums">{activeRecords.length}</strong><span className="text-xs font-semibold text-blue-700 group-hover:underline">Ver fichas <ArrowRight className="ml-1 inline h-3 w-3" /></span></div>
        </button>
        <button type="button" onClick={() => { setSavedSectionOpen(true); document.getElementById('saved-assessments')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md sm:p-5">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Avaliações salvas</span><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ClipboardCheck className="h-4 w-4" /></span></div>
          <div className="mt-3 flex items-end justify-between"><strong className="font-display text-3xl text-[#0B1F3A] tabular-nums">{savedRecords.length}</strong><span className="text-xs font-semibold text-blue-700 group-hover:underline">Ver prontuário <ArrowRight className="ml-1 inline h-3 w-3" /></span></div>
        </button>
        <button type="button" onClick={() => onNavigate({ type: 'documents' })} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md sm:p-5">
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Documentos</span><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><FileText className="h-4 w-4" /></span></div>
          <div className="mt-3 flex items-end justify-between"><strong className="font-display text-3xl text-[#0B1F3A] tabular-nums">{documentsCount}</strong><span className="text-xs font-semibold text-blue-700 group-hover:underline">Abrir arquivos <ArrowRight className="ml-1 inline h-3 w-3" /></span></div>
        </button>
      </section>

      {/* Session Assessments Section */}
      <section id="session-assessments" className="scroll-mt-6 space-y-3" aria-labelledby="session-assessments-title">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="session-assessments-title" className="font-display text-lg font-bold text-[#0B1F3A]">
              Avaliações Realizadas na Sessão Atual
            </h2>
            <p className="text-xs text-slate-500">
              Registros mantidos exclusivamente na memória da sessão até o encerramento ou limpeza manual.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
            {activeRecords.length} {activeRecords.length === 1 ? 'ficha ativa' : 'fichas ativas'}
          </span>
        </div>

        {activeRecords.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              Nenhuma avaliação iniciada nesta sessão.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Selecione uma das 22 especialidades abaixo ou clique em Nova Avaliação para começar.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-emerald-100 bg-emerald-50/70 text-xs font-semibold text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Especialidade</th>
                    <th className="px-4 py-3">Paciente</th>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Preenchimento</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeRecords.map((rec) => {
                    const spec = SPECIALTIES_BY_ID[rec.specialtyId];
                    const pct = calculateAssessmentCompletion(rec);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-medium text-[#0B1F3A]">
                          <span className="font-mono text-xs text-slate-400 mr-1.5 tabular-nums">{spec.code}.</span>
                          {spec.name}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {rec.identification.fullName.trim() || (
                            <span className="italic text-slate-400">Paciente não informado</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDatePtBr(rec.identification.evaluationDate)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5 min-w-[130px]">
                            <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#1D4ED8] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums w-9 text-right">
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenSpecialty(rec.specialtyId, 'identificacao')}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenSpecialty(rec.specialtyId, 'relatorio')}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Pré-visualizar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => generateAssessmentPdf(rec)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132d52] whitespace-nowrap"
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestClearAssessment(rec.specialtyId)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Limpar avaliação de ${spec.name}`}
                              title="Limpar avaliação"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Saved assessments loaded from the clinical record */}
      <section id="saved-assessments" className="scroll-mt-6 overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm transition-all duration-200 hover:shadow-md" aria-labelledby="saved-assessments-title">
        <button
          type="button"
          onClick={() => setSavedSectionOpen((open) => !open)}
          aria-expanded={savedSectionOpen}
          aria-controls="saved-assessments-content"
          className="flex w-full flex-col gap-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 px-4 py-5 text-left transition-colors hover:from-emerald-100 hover:via-teal-100 hover:to-cyan-100 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-200 transition-transform duration-200">
              <ClipboardCheck className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span id="saved-assessments-title" className="block font-display text-lg font-bold text-[#0B1F3A]">
                Avaliações Salvas no Prontuário
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Clique para {savedSectionOpen ? 'recolher' : 'consultar'} as fichas registradas no prontuário.
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white/90 px-3 py-2 text-xs font-bold text-emerald-800 shadow-sm tabular-nums whitespace-nowrap">
              <ClipboardCheck className="h-3.5 w-3.5" />
              {savedRecords.length} {savedRecords.length === 1 ? 'avaliação salva' : 'avaliações salvas'}
            </span>
            <span className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-emerald-700 shadow-sm transition-transform duration-200 ${savedSectionOpen ? 'rotate-180' : ''}`}>
              <ArrowRight className="h-4 w-4 rotate-90" />
            </span>
          </span>
        </button>

        {savedSectionOpen && (
          <div id="saved-assessments-content" className="space-y-4 border-t border-emerald-100 bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">Histórico de avaliações</p>
                <p className="text-xs text-slate-500">Pesquise pelo nome do paciente para localizar rapidamente uma ficha.</p>
              </div>
              <label className="relative block w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={savedSearch}
                  onChange={(event) => setSavedSearch(event.target.value)}
                  placeholder="Pesquisar por paciente..."
                  aria-label="Pesquisar avaliações por paciente"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
            </div>

            {savedRecords.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center">
                <ClipboardCheck className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">Nenhuma avaliação salva no prontuário.</p>
                <p className="mt-1 text-xs text-slate-500">Quando uma avaliação for salva e vinculada a um paciente, ela aparecerá aqui.</p>
              </div>
            ) : filteredSavedRecords.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center">
                <Search className="mx-auto h-7 w-7 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">Nenhuma avaliação encontrada para essa pesquisa.</p>
                <button type="button" onClick={() => setSavedSearch('')} className="mt-2 text-xs font-semibold text-emerald-700 hover:underline">Limpar pesquisa</button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-emerald-100 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Especialidade</th>
                        <th className="px-4 py-3">Paciente</th>
                        <th className="px-4 py-3">Data da avaliação</th>
                        <th className="px-4 py-3">Preenchimento</th>
                        <th className="px-4 py-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSavedRecords.map((rec) => {
                        const spec = SPECIALTIES_BY_ID[rec.specialtyId];
                        const pct = calculateAssessmentCompletion(rec);
                        return (
                          <tr key={rec.id} className="transition-colors hover:bg-emerald-50/30">
                            <td className="px-4 py-3 font-medium text-[#0B1F3A]">
                              <span className="mr-1.5 font-mono text-xs text-slate-400 tabular-nums">{spec.code}.</span>
                              {spec.name}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {rec.identification.fullName.trim() || (
                                <span className="italic text-slate-400">Paciente não informado</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                              {formatDatePtBr(rec.identification.evaluationDate || rec.createdAt.slice(0, 10))}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex min-w-[130px] items-center gap-2.5">
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                                </div>
                                <span className="w-9 text-right font-mono text-xs font-semibold text-slate-700 tabular-nums">{pct}%</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenSavedAssessment(rec)}
                                  className="whitespace-nowrap rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:from-emerald-700 hover:to-teal-700 hover:shadow-md"
                                >
                                  Abrir ficha
                                </button>
                                <button
                                  type="button"
                                  onClick={() => generateAssessmentPdf(rec)}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <FileDown className="h-3.5 w-3.5" />
                                  <span>PDF</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Specialties Directory */}
      <section className="space-y-4" aria-labelledby="specialties-grid-title">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="specialties-grid-title" className="font-display text-xl font-bold text-[#0B1F3A]">
              Fichas Clínicas por Especialidade
            </h2>
            <p className="text-sm text-slate-600">
              Cada especialidade possui anamnese, exame físico, testes específicos e escalas próprias.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar especialidade ou área..."
              aria-label="Pesquisar especialidades"
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>

        {/* Specialties grouped by clinical area */}
        {specialtyGroups.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-700">Nenhuma especialidade encontrada para &ldquo;{searchQuery}&rdquo;.</p>
            <button type="button" onClick={() => setSearchQuery('')} className="mt-3 text-xs font-semibold text-[#1D4ED8] hover:underline">Limpar pesquisa</button>
          </div>
        ) : (
          <div className="space-y-3">
            {specialtyGroups.map(({ category, specialties }) => {
              const isExpanded = searchQuery.trim().length > 0 || expandedCategories.includes(category);
              return (
                <section key={category} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
                  <button
                    type="button"
                    onClick={() => toggleCategory(category)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-slate-50 sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 hover:scale-110 ${CATEGORY_STYLE[category]?.icon || 'bg-slate-100 text-slate-700'}`}><Activity className="h-5 w-5" /></span>
                      <span className="min-w-0">
                        <span className="block font-display text-sm font-bold text-[#0B1F3A] sm:text-base">{category}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">{specialties.length} {specialties.length === 1 ? 'especialidade' : 'especialidades'}</span>
                      </span>
                    </div>
                    <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-slate-500">
                      {isExpanded ? 'Recolher' : 'Ver áreas'}
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 transition-transform ${isExpanded ? 'rotate-180' : ''}`}><ArrowRight className="h-4 w-4 rotate-90" /></span>
                    </span>
                  </button>
                  {isExpanded && (
                    <div className="grid grid-cols-1 gap-3 border-t border-slate-100 bg-slate-50/50 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-3">
                      {specialties.map((spec) => {
                        const IconComp = ICON_MAP[spec.iconName] || Activity;
                        const isStarted = activeSpecialtyIds.includes(spec.id);
                        const pct = isStarted ? calculateAssessmentCompletion(assessments[spec.id]) : 0;
                        return (
                          <article key={spec.id} className="group flex min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg focus-within:ring-2 focus-within:ring-blue-200">
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-all duration-200 group-hover:scale-110 ${SPECIALTY_ICON_STYLE[spec.iconName] || 'bg-slate-100 text-slate-700'}`}><IconComp className="h-5 w-5" /></span>
                                <span className="font-mono text-xs font-semibold text-slate-400">{spec.code}</span>
                              </div>
                              <h3 className="mt-3 font-display text-sm font-bold text-[#0B1F3A]">{spec.name}</h3>
                              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">{spec.description}</p>
                            </div>
                            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                              {isStarted ? <span className="text-xs font-semibold text-[#1D4ED8]">Em sessão · {pct}%</span> : <span className="text-xs text-slate-400">Ficha clínica</span>}
                              <button type="button" onClick={() => onOpenSpecialty(spec.id, 'identificacao')} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]">
                                {isStarted ? 'Continuar' : 'Abrir ficha'} <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>

      <LgpdBanner />

      {/* Nova Avaliação Modal */}
      {newAssessmentModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nova-avaliacao-title"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="nova-avaliacao-title" className="font-display text-lg font-bold text-[#0B1F3A]">
                  Iniciar Nova Avaliação Fisioterapêutica
                </h3>
                <p className="text-xs text-slate-500">
                  Selecione a especialidade clínica para abrir a ficha dedicada em 9 etapas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewAssessmentModalOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Fechar
              </button>
            </div>
            <div className="overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SPECIALTIES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setNewAssessmentModalOpen(false);
                    onOpenSpecialty(s.id, 'identificacao');
                  }}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3 text-left hover:border-[#1D4ED8] hover:bg-blue-50/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-display text-sm font-semibold text-slate-900 truncate">
                      <span className="font-mono text-xs text-slate-400 mr-1.5">{s.code}.</span>
                      {s.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{s.category}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Relatório Mensal de Atendimentos */}
      {monthlyReportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="monthly-report-title">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="monthly-report-title" className="font-display text-lg font-bold text-[#0B1F3A]">Relatório Mensal de Atendimentos</h3>
                <p className="text-xs text-slate-500">Feche o mês de um paciente por vez, com as assinaturas dos envolvidos.</p>
              </div>
              <button type="button" onClick={() => setMonthlyReportOpen(false)} className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">Fechar</button>
            </div>
            <div className="space-y-4 p-6">
              <div>
                <label htmlFor="monthly-report-month" className="mb-1 block text-xs font-semibold text-slate-700">Mês de referência</label>
                <input id="monthly-report-month" type="month" value={monthlyReportMonth} onChange={(e) => setMonthlyReportMonth(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label htmlFor="monthly-report-patient" className="mb-1 block text-xs font-semibold text-slate-700">Paciente</label>
                <select id="monthly-report-patient" value={monthlyReportPatientId} onChange={(e) => { const id = e.target.value; setMonthlyReportPatientId(id); setMonthlyReportSignerName(patients.find((item) => item.id === id)?.fullName || ''); setPatientSignature(''); setProfessionalSignature(''); }} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">
                  <option value="">Selecione um paciente</option>
                  {[...patients].sort((a, b) => a.fullName.localeCompare(b.fullName)).map((patient) => (
                    <option key={patient.id} value={patient.id}>{patient.fullName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="monthly-report-type" className="mb-1 block text-xs font-semibold text-slate-700">Tipo de relatório</label>
                <select id="monthly-report-type" value={monthlyReportType} onChange={(e) => setMonthlyReportType(e.target.value as 'administrativo' | 'clinico')} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">
                  <option value="administrativo">Administrativo — lista, datas, duração e status</option>
                  <option value="clinico">Clínico detalhado — inclui evoluções disponíveis</option>
                </select>
              </div>
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs leading-relaxed text-slate-600">
                O relatório será individual. Antes de gerar o PDF, paciente ou responsável e fisioterapeuta deverão assinar na tela. O clínico também inclui as evoluções salvas do mesmo paciente e data.
              </div>
              {monthlyReportPatientId && (
                <div className="space-y-4 border-t border-slate-100 pt-4">
                  <div>
                    <label htmlFor="monthly-report-signer" className="mb-1 block text-xs font-semibold text-slate-700">Nome de quem assinará pelo paciente</label>
                    <input id="monthly-report-signer" type="text" value={monthlyReportSignerName} onChange={(e) => setMonthlyReportSignerName(e.target.value)} placeholder="Nome do paciente ou responsável" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
                    <p className="mt-1 text-[11px] text-slate-500">Se assinar um responsável, informe o nome dele neste campo.</p>
                  </div>
                  <SignaturePad title="Assinatura do paciente ou responsável" value={patientSignature} onChange={setPatientSignature} />
                  <SignaturePad title="Sua assinatura profissional" value={professionalSignature} onChange={setProfessionalSignature} />
                  <p className="text-[11px] leading-relaxed text-slate-500">As assinaturas manuscritas capturadas na tela serão inseridas como imagens no PDF, com identificação dos signatários e data de emissão.</p>
                </div>
              )}
              {monthlyReportError && <p role="alert" className="text-xs font-medium text-red-700">{monthlyReportError}</p>}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setMonthlyReportOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
                <button
                  type="button"
                  onClick={() => {
                    if (monthlyReportMonth.length !== 7 || monthlyReportMonth[4] !== '-' || !/^[0-9]{4}-[0-9]{2}$/.test(monthlyReportMonth)) {
                      setMonthlyReportError('Selecione um mês válido para gerar o relatório.');
                      return;
                    }
                    if (!monthlyReportPatientId) {
                      setMonthlyReportError('Selecione um paciente para gerar o relatório individual.');
                      return;
                    }
                    if (!monthlyReportSignerName.trim()) {
                      setMonthlyReportError('Informe o nome do paciente ou responsável que assinará.');
                      return;
                    }
                    if (!patientSignature || !professionalSignature) {
                      setMonthlyReportError('As duas assinaturas são obrigatórias para fechar o relatório.');
                      return;
                    }
                    const monthRecords = appointments.filter((item) =>
                      item.scheduledDate.startsWith(monthlyReportMonth) && item.patientId === monthlyReportPatientId
                    );
                    if (!monthRecords.length) {
                      setMonthlyReportError('Não há atendimentos registrados nesse mês.');
                      return;
                    }
                    generateMonthlyAppointmentsPdf({
                      appointments,
                      patients,
                      evolutions,
                      month: monthlyReportMonth,
                      reportType: monthlyReportType,
                      patientId: monthlyReportPatientId,
                      patientSignature,
                      professionalSignature,
                      patientSignerName: monthlyReportSignerName.trim(),
                    });
                    setMonthlyReportOpen(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <FileDown className="h-4 w-4" /> Gerar PDF Mensal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface SignaturePadProps {
  title: string;
  value: string;
  onChange: (signature: string) => void;
}

const SignaturePad: React.FC<SignaturePadProps> = ({ title, value, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  const getPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * (canvas.width / rect.width), y: (event.clientY - rect.top) * (canvas.height / rect.height) };
  };

  const startDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const point = getPoint(event);
    const context = canvas?.getContext('2d');
    if (!canvas || !point || !context) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    context.beginPath();
    context.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
    context.fillStyle = '#0B1F3A';
    context.fill();
    context.beginPath();
    context.moveTo(point.x, point.y);
  };

  const draw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const point = getPoint(event);
    const context = canvas?.getContext('2d');
    if (!canvas || !point || !context) return;
    event.preventDefault();
    context.lineTo(point.x, point.y);
    context.strokeStyle = '#0B1F3A';
    context.lineWidth = 3.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke();
  };

  const finishDrawing = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) onChange(canvas.toDataURL('image/png'));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    onChange('');
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">{title}</label>
        <button type="button" onClick={clear} className="text-[11px] font-medium text-blue-700 hover:underline">Limpar assinatura</button>
      </div>
      <canvas ref={canvasRef} width={900} height={240} aria-label={title} className="h-36 w-full touch-none rounded-lg border border-dashed border-slate-300 bg-white sm:h-40" onPointerDown={startDrawing} onPointerMove={draw} onPointerUp={finishDrawing} onPointerCancel={finishDrawing} onLostPointerCapture={finishDrawing} />
      <p className="mt-1 text-[10px] text-slate-400">Assine no espaço acima usando o dedo, mouse ou caneta digital.</p>
      {value && <p className="text-[10px] font-medium text-emerald-700">Assinatura capturada</p>}
    </div>
  );
};

