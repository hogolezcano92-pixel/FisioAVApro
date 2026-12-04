import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, Download, Eye, FileText, Printer, Search, Trash2,
  ClipboardList, Activity, FileCheck2, Files, CalendarDays, Users,
} from 'lucide-react';
import { SPECIALTIES_BY_ID } from '../data/specialties';
import { ClinicalDocumentRecord, ClinicalDocumentType, PatientRecord } from '../types/clinical';
import { DOCUMENT_TYPE_LABELS, formatDatePtBr } from '../utils/calculations';

interface DocumentsHubViewProps {
  documents: ClinicalDocumentRecord[];
  patients: PatientRecord[];
  onPreviewDocument: (doc: ClinicalDocumentRecord) => void;
  onDownloadDocument: (doc: ClinicalDocumentRecord) => void;
  onPrintDocument: (doc: ClinicalDocumentRecord) => void;
  onRequestDeleteDocument: (doc: ClinicalDocumentRecord) => void;
  onOpenPatientRecord: (patientId: string) => void;
  onBackToDashboard: () => void;
}

type Category = 'todos' | 'avaliacoes' | 'evolucoes' | 'reavaliacoes' | 'relatorios' | 'outros';
const CATEGORY_TYPES: Record<Exclude<Category, 'todos'>, ClinicalDocumentType[]> = {
  avaliacoes: ['avaliacao_inicial', 'ficha_anamnese'],
  evolucoes: ['evolucao_clinica'],
  reavaliacoes: ['reavaliacao_funcional', 'relatorio_comparativo'],
  relatorios: ['relatorio_fisioterapeutico', 'plano_terapeutico', 'relatorio_alta', 'prontuario_completo'],
  outros: ['encaminhamento', 'declaracao_outros'],
};
const CATEGORY_LABELS: Record<Category, string> = {
  todos: 'Todos', avaliacoes: 'Avaliações', evolucoes: 'Evoluções',
  reavaliacoes: 'Reavaliações', relatorios: 'Relatórios e planos', outros: 'Outros documentos',
};

export const DocumentsHubView: React.FC<DocumentsHubViewProps> = ({
  documents, patients, onPreviewDocument, onDownloadDocument, onPrintDocument,
  onRequestDeleteDocument, onOpenPatientRecord, onBackToDashboard,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<Category>('todos');
  const [typeFilter, setTypeFilter] = useState<'todos' | ClinicalDocumentType>('todos');
  const [patientFilter, setPatientFilter] = useState('todos');
  const [periodFilter, setPeriodFilter] = useState<'todos' | '30' | '90'>('todos');

  const patientsMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const uniquePatients = useMemo(() => new Set(documents.map((doc) => doc.patientId)).size, [documents]);
  const pdfCount = useMemo(() => documents.filter((doc) =>
    doc.mimeType === 'application/pdf' || doc.fileName.toLowerCase().endsWith('.pdf')
  ).length, [documents]);
  const recentCount = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    return documents.filter((doc) => new Date(doc.documentDate + 'T00:00:00') >= cutoff).length;
  }, [documents]);

  const sortedDocs = useMemo(() => [...documents].sort((a, b) =>
    (b.documentDate || '').localeCompare(a.documentDate || '') ||
    (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '') ||
    b.version - a.version
  ), [documents]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('pt-BR');
    const cutoff = periodFilter === 'todos' ? null : new Date(Date.now() - Number(periodFilter) * 86400000);
    return sortedDocs.filter((doc) => {
      const patient = patientsMap.get(doc.patientId);
      const matchesCategory = category === 'todos' || CATEGORY_TYPES[category].includes(doc.documentType);
      const matchesType = typeFilter === 'todos' || doc.documentType === typeFilter;
      const matchesPatient = patientFilter === 'todos' || doc.patientId === patientFilter;
      const matchesSearch = !q || doc.title.toLocaleLowerCase('pt-BR').includes(q) ||
        doc.fileName.toLocaleLowerCase('pt-BR').includes(q) ||
        (patient?.fullName.toLocaleLowerCase('pt-BR').includes(q) ?? false);
      const docDate = new Date((doc.documentDate || '') + 'T00:00:00');
      const matchesPeriod = !cutoff || (!Number.isNaN(docDate.getTime()) && docDate >= cutoff);
      return matchesCategory && matchesType && matchesPatient && matchesSearch && matchesPeriod;
    });
  }, [sortedDocs, patientsMap, category, typeFilter, patientFilter, searchQuery, periodFilter]);

  const formatBytes = (bytes: number) => {
    if (!bytes) return 'Tamanho indisponível';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };
  const categoryCounts = (key: Category) => key === 'todos' ? documents.length :
    documents.filter((doc) => CATEGORY_TYPES[key].includes(doc.documentType)).length;

  return (
    <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-5 sm:px-8 sm:py-7">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <button type="button" onClick={onBackToDashboard} className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao Painel Inicial
        </button>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="mb-2 flex items-center gap-2 text-blue-700">
              <Files className="h-5 w-5" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em]">Arquivo profissional</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Central de Documentos</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              PDFs clínicos organizados por paciente, categoria e data. Cada arquivo permanece vinculado ao registro correspondente.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-3 md:min-w-44">
            <div className="text-3xl font-bold tabular-nums text-slate-900">{documents.length}</div>
            <div className="text-xs font-medium text-slate-500">documentos arquivados</div>
          </div>
        </div>
      </header>

      <section aria-label="Resumo dos documentos" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-slate-500"><Files className="h-4 w-4" /><span className="text-xs">Total arquivado</span></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{documents.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-slate-500"><FileCheck2 className="h-4 w-4" /><span className="text-xs">Arquivos PDF</span></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{pdfCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-slate-500"><Users className="h-4 w-4" /><span className="text-xs">Pacientes vinculados</span></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{uniquePatients}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-slate-500"><CalendarDays className="h-4 w-4" /><span className="text-xs">Últimos 30 dias</span></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{recentCount}</div>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2"><Search className="h-4 w-4 text-blue-700" /><h2 className="text-sm font-bold text-slate-900">Localizar documento</h2></div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative xl:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por paciente, título ou nome do arquivo"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100" />
          </div>
          <select value={patientFilter} onChange={(e) => setPatientFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            <option value="todos">Todos os pacientes</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
          </select>
          <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value as typeof periodFilter)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            <option value="todos">Qualquer período</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'todos' | ClinicalDocumentType)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 md:col-span-2 xl:col-span-4">
            <option value="todos">Todos os tipos de documento</option>
            {(Object.keys(DOCUMENT_TYPE_LABELS) as ClinicalDocumentType[]).map((type) =>
              <option key={type} value={type}>{DOCUMENT_TYPE_LABELS[type]}</option>
            )}
          </select>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {(Object.keys(CATEGORY_LABELS) as Category[]).map((key) => (
            <button key={key} type="button" onClick={() => { setCategory(key); setTypeFilter('todos'); }}
              aria-pressed={category === key}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${category === key
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'}`}>
              {CATEGORY_LABELS[key]} <span className={category === key ? 'text-blue-100' : 'text-slate-400'}>({categoryCounts(key)})</span>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Documentos arquivados</h2>
            <p className="text-xs text-slate-500">{filteredDocs.length} resultado(s), ordenados do mais recente para o mais antigo</p>
          </div>
          {(searchQuery || category !== 'todos' || typeFilter !== 'todos' || patientFilter !== 'todos' || periodFilter !== 'todos') && (
            <button type="button" onClick={() => { setSearchQuery(''); setCategory('todos'); setTypeFilter('todos'); setPatientFilter('todos'); setPeriodFilter('todos'); }}
              className="text-xs font-semibold text-blue-700 hover:underline">Limpar filtros</button>
          )}
        </div>
        {filteredDocs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">Nenhum documento encontrado</p>
            <p className="mt-1 text-xs text-slate-500">Tente alterar a busca ou os filtros selecionados.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredDocs.map((doc) => {
              const patient = patientsMap.get(doc.patientId);
              const specialty = doc.specialtyId ? SPECIALTIES_BY_ID[doc.specialtyId]?.name : null;
              return (
                <article key={doc.id} className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><FileText className="h-5 w-5" /></div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-slate-900">{doc.title}</h3>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">v{doc.version}</span>
                        </div>
                        <p className="mt-1 truncate font-mono text-[11px] text-slate-400">{doc.fileName} · {formatBytes(doc.fileSizeBytes)}</p>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5"><ClipboardList className="h-3.5 w-3.5 text-slate-400" />{DOCUMENT_TYPE_LABELS[doc.documentType]}</span>
                          {specialty && <span className="inline-flex items-center gap-1.5"><Activity className="h-3.5 w-3.5 text-slate-400" />{specialty}</span>}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          {patient ? <button type="button" onClick={() => onOpenPatientRecord(patient.id)} className="font-semibold text-blue-700 hover:underline">{patient.fullName}</button> : <span className="text-slate-400">Paciente não localizado</span>}
                          <span className="text-slate-500">{formatDatePtBr(doc.documentDate)}</span>
                          <span className="text-slate-400">{doc.professionalName} · {doc.professionalCrefito}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
                      <button type="button" onClick={() => onPreviewDocument(doc)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                        <Eye className="h-3.5 w-3.5" /> Visualizar PDF
                      </button>
                      <button type="button" onClick={() => onDownloadDocument(doc)} title="Baixar PDF" aria-label="Baixar PDF" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Download className="h-4 w-4" /></button>
                      <button type="button" onClick={() => onPrintDocument(doc)} title="Imprimir PDF" aria-label="Imprimir PDF" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Printer className="h-4 w-4" /></button>
                      <button type="button" onClick={() => onRequestDeleteDocument(doc)} title="Excluir documento" aria-label="Excluir documento" className="rounded-lg border border-slate-200 p-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
