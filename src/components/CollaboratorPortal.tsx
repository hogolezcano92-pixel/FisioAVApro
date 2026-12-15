import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, FileText, LogOut, ShieldCheck, Users, X } from 'lucide-react';
import { loadClinicalSnapshot, signOutClinicalSession } from '../services/clinicalRepository';
import { supabase, CLINICAL_DOCUMENTS_BUCKET } from '../lib/supabase';
import { AssessmentRecord, AuthSessionUser, ClinicalDocumentRecord, DailyEvolutionRecord, PatientRecord, ReassessmentRecord, TreatmentPlanRecord } from '../types/clinical';
import { generateAssessmentPdf, generateEvolutionPdf, generateReassessmentPdf, generateTreatmentPlanPdf } from '../utils/pdfGenerator';
import { ClinicalStoreSnapshot } from '../services/clinicalRepository';
import { Logo } from './Logo';

interface Props { user: AuthSessionUser }

type PortalPdfItem =
  | { id: string; title: string; date: string; category: string; kind: 'stored'; document: ClinicalDocumentRecord }
  | { id: string; title: string; date: string; category: string; kind: 'assessment'; record: AssessmentRecord }
  | { id: string; title: string; date: string; category: string; kind: 'evolution'; record: DailyEvolutionRecord }
  | { id: string; title: string; date: string; category: string; kind: 'reassessment'; record: ReassessmentRecord }
  | { id: string; title: string; date: string; category: string; kind: 'plan'; record: TreatmentPlanRecord };

const DocumentCard: React.FC<{ item: PortalPdfItem; onPreview: () => void; onDownload: () => void }> = ({ item, onPreview, onDownload }) => (
  <div className="flex flex-col justify-between gap-4 rounded-2xl p-4">
    <div className="flex min-w-0 items-start gap-3">
      <span className="rounded-xl bg-white/80 p-2 text-violet-700 shadow-sm"><FileText className="h-5 w-5" /></span>
      <div className="min-w-0"><p className="break-words text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 break-all text-xs text-slate-500">{item.date || 'Data não informada'}{item.kind === 'stored' ? ` · ${item.document.fileName}` : ' · PDF gerado para consulta'}</p></div>
    </div>
    <div className="flex shrink-0 gap-2">
      <button type="button" onClick={onPreview} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/80 bg-white/90 px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-white"><Eye className="h-3.5 w-3.5" /> Pré-visualizar</button>
      <button type="button" onClick={onDownload} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-violet-800"><Download className="h-3.5 w-3.5" /> Baixar PDF</button>
    </div>
  </div>
);

export const CollaboratorPortal: React.FC<Props> = ({ user }) => {
  const [snapshot, setSnapshot] = useState<ClinicalStoreSnapshot | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const data = await loadClinicalSnapshot(user);
        if (!active) return;
        setSnapshot(data);
        setSelectedPatientId((current) =>
          data.patients.some((item) => item.id === current) ? current : (data.patients[0]?.id ?? '')
        );
        setError('');
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Não foi possível carregar os prontuários liberados.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void refresh();
    const handleFocus = () => { void refresh(); };
    window.addEventListener('focus', handleFocus);
    const refreshInterval = window.setInterval(handleFocus, 60000);
    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
      window.clearInterval(refreshInterval);
    };
  }, [user]);

  const patient = useMemo(
    () => snapshot?.patients.find((item) => item.id === selectedPatientId) ?? null,
    [snapshot, selectedPatientId]
  );

  const [preview, setPreview] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (!preview?.url) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview?.url]);

  const documentGroups = useMemo(() => {
    if (!snapshot || !patient) return [] as Array<[string, PortalPdfItem[]]>;
    const labels: Record<string, string> = {
      avaliacao_inicial: 'Avaliações iniciais', ficha_anamnese: 'Fichas de anamnese',
      relatorio_fisioterapeutico: 'Relatórios fisioterapêuticos', evolucao_clinica: 'Evoluções clínicas',
      reavaliacao_funcional: 'Reavaliações funcionais', relatorio_comparativo: 'Relatórios comparativos',
      plano_terapeutico: 'Planos terapêuticos', prontuario_completo: 'Prontuários completos',
      relatorio_alta: 'Relatórios de alta', encaminhamento: 'Encaminhamentos',
      declaracao_outros: 'Declarações e outros documentos',
    };
    const items: PortalPdfItem[] = snapshot.documents.filter((doc) => doc.patientId === patient.id).map((doc) => ({
      id: `doc-${doc.id}`, title: doc.title || doc.fileName || 'Documento clínico',
      date: doc.documentDate, category: labels[doc.documentType] || 'Outros documentos',
      kind: 'stored' as const, document: doc,
    }));
    snapshot.assessments.filter((record) => record.patientId === patient.id).forEach((record) => items.push({
      id: `assessment-${record.id}`, title: 'Avaliação fisioterapêutica',
      date: record.identification?.evaluationDate || record.createdAt, category: 'Avaliações iniciais', kind: 'assessment', record,
    }));
    snapshot.evolutions.filter((record) => record.patientId === patient.id).forEach((record) => items.push({
      id: `evolution-${record.id}`, title: 'Evolução fisioterapêutica', date: record.date,
      category: 'Evoluções clínicas', kind: 'evolution', record,
    }));
    snapshot.reassessments.filter((record) => record.patientId === patient.id).forEach((record) => items.push({
      id: `reassessment-${record.id}`, title: 'Reavaliação funcional', date: record.evaluationDate,
      category: 'Reavaliações funcionais', kind: 'reassessment', record,
    }));
    snapshot.treatmentPlans.filter((record) => record.patientId === patient.id).forEach((record) => items.push({
      id: `plan-${record.id}`, title: record.title || 'Plano terapêutico', date: record.startDate,
      category: 'Planos terapêuticos', kind: 'plan', record,
    }));
    const grouped = new Map<string, PortalPdfItem[]>();
    items.forEach((item) => grouped.set(item.category, [...(grouped.get(item.category) || []), item]));
    return Array.from(grouped.entries()).map(([category, entries]) =>
      [category, entries.sort((left, right) => (right.date || '').localeCompare(left.date || ''))] as [string, PortalPdfItem[]]
    ).sort(([left], [right]) => left.localeCompare(right, 'pt-BR'));
  }, [snapshot, patient]);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename || 'documento.pdf';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const handleDocumentAction = async (item: PortalPdfItem, action: 'preview' | 'download') => {
    setNotice('');
    try {
      let blob: Blob;
      let filename = `${item.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
      if (item.kind === 'stored') {
        if (!supabase) throw new Error('Armazenamento de documentos indisponível nesta sessão.');
        const { data, error: storageError } = await supabase.storage
          .from(item.document.storageBucket || CLINICAL_DOCUMENTS_BUCKET)
          .download(item.document.storagePath);
        if (storageError || !data) throw storageError ?? new Error('Arquivo não encontrado no armazenamento.');
        blob = data;
        filename = item.document.fileName || filename;
      } else {
        const generated = item.kind === 'assessment'
          ? generateAssessmentPdf(item.record, { download: false })
          : item.kind === 'evolution'
            ? generateEvolutionPdf(item.record, { download: false })
            : item.kind === 'reassessment'
              ? generateReassessmentPdf(item.record, true, { download: false })
              : generateTreatmentPlanPdf(patient!, item.record, { download: false });
        blob = generated.blob;
        filename = generated.filename;
      }
      if (action === 'preview') {
        setPreview({ url: URL.createObjectURL(blob), title: item.title });
        return;
      }
      downloadBlob(blob, filename);
      setNotice('Download do PDF iniciado.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Não foi possível abrir ou baixar este documento.');
    }
  };

  const signOut = async () => {
    await signOutClinicalSession(user);
  };



  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div><Logo compact /><p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">Área do colaborador</p></div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">{user.email}</span>
            <button onClick={() => void signOut()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><LogOut className="h-4 w-4" /> Sair</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-700"><ShieldCheck className="h-5 w-5" /></div>
            <div><h1 className="text-lg font-semibold text-[#0B1F3A]">Prontuários compartilhados</h1><p className="mt-1 max-w-2xl text-sm text-slate-500">Acesso somente para consulta aos documentos dos pacientes autorizados. Você pode abrir a pré-visualização e baixar os arquivos em PDF.</p></div>
          </div>
        </div>

        {loading ? <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">Carregando prontuários…</div> : null}
        {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div> : null}
        {!loading && !error && snapshot && snapshot.patients.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-3 font-semibold text-slate-800">Nenhum paciente liberado</h2>
            <p className="mt-1 text-sm text-slate-500">Quando o responsável liberar um prontuário para seu e-mail, ele aparecerá aqui.</p>
          </div>
        ) : null}

        {!loading && patient ? (
          <>
            <div className="rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50 via-white to-violet-50 p-4 shadow-sm">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-sky-700">Paciente autorizado</label>
              <select value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} className="w-full rounded-xl border border-sky-100 bg-white/90 px-3 py-3 text-sm font-semibold text-[#0B1F3A] outline-none focus:border-sky-400">
                {snapshot?.patients.map((item: PatientRecord) => <option key={item.id} value={item.id}>{item.fullName}</option>)}
              </select>
            </div>


            <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <span className="rounded-xl bg-violet-100 p-2 text-violet-700"><FileText className="h-5 w-5" /></span>
                <div><h2 className="font-semibold text-[#0B1F3A]">Documentos e PDFs</h2><p className="text-xs text-slate-500">Todos os registros clínicos e arquivos anexados deste paciente, organizados por categoria.</p></div>
                <span className="ml-auto rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-semibold text-violet-700">{documentGroups.reduce((sum, [, group]) => sum + group.length, 0)}</span>
              </div>
              {documentGroups.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-400">Nenhum documento ou registro clínico encontrado para este paciente.</p> : <div className="space-y-6">
                {documentGroups.map(([category, categoryItems], groupIndex) => <div key={category}>
                  <div className="mb-3 flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-slate-700">{category}</h3><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{categoryItems.length}</span></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {categoryItems.map((item, index) => <div key={item.id} className={["rounded-2xl border border-sky-100 bg-sky-50/70","rounded-2xl border border-violet-100 bg-violet-50/70","rounded-2xl border border-emerald-100 bg-emerald-50/70","rounded-2xl border border-amber-100 bg-amber-50/70"][(index + groupIndex) % 4]}>
                      <DocumentCard item={item} onPreview={() => void handleDocumentAction(item, 'preview')} onDownload={() => void handleDocumentAction(item, 'download')} />
                    </div>)}
                  </div>
                </div>)}
              </div>}
            </section>
          </>
        ) : null}

        {preview ? <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/80 p-2 sm:p-6" role="dialog" aria-modal="true" aria-label={`Pré-visualização: ${preview.title}`}>
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{preview.title}</p><p className="text-[11px] text-slate-500">Pré-visualização do PDF</p></div>
              <button type="button" onClick={() => setPreview(null)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Fechar pré-visualização"><X className="h-5 w-5" /></button>
            </div>
            <iframe title={`PDF: ${preview.title}`} src={preview.url} className="min-h-0 w-full flex-1 bg-slate-100" />
          </div>
        </div> : null}
        {notice ? <div role="status" className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">{notice}</div> : null}
        <p className="pb-4 text-center text-[11px] text-slate-400">Acesso restrito aos pacientes autorizados pelo responsável do prontuário.</p>
      </main>
    </div>
  );
};
