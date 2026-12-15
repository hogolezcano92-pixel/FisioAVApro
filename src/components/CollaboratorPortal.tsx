import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, FileText, LogOut, ShieldCheck, Users } from 'lucide-react';
import { loadClinicalSnapshot, signOutClinicalSession } from '../services/clinicalRepository';
import { supabase, CLINICAL_DOCUMENTS_BUCKET } from '../lib/supabase';
import { AuthSessionUser, ClinicalDocumentRecord, PatientRecord } from '../types/clinical';
import { ClinicalStoreSnapshot } from '../services/clinicalRepository';
import { Logo } from './Logo';

interface Props { user: AuthSessionUser }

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

  const documents = useMemo(() => {
    if (!snapshot || !patient) return [];
    return snapshot.documents.filter((item) => item.patientId === patient.id);
  }, [snapshot, patient]);

  const documentGroups = useMemo(() => {
    const labels: Record<string, string> = {
      avaliacao_inicial: 'Avaliações iniciais',
      ficha_anamnese: 'Fichas de anamnese',
      relatorio_fisioterapeutico: 'Relatórios fisioterapêuticos',
      evolucao_clinica: 'Evoluções clínicas',
      reavaliacao_funcional: 'Reavaliações funcionais',
      relatorio_comparativo: 'Relatórios comparativos',
      plano_terapeutico: 'Planos terapêuticos',
      prontuario_completo: 'Prontuários completos',
      relatorio_alta: 'Relatórios de alta',
      encaminhamento: 'Encaminhamentos',
      declaracao_outros: 'Declarações e outros documentos',
    };
    const grouped = new Map<string, ClinicalDocumentRecord[]>();
    documents.forEach((doc) => {
      const category = labels[doc.documentType] || 'Outros documentos';
      grouped.set(category, [...(grouped.get(category) || []), doc]);
    });
    return Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
  }, [documents]);

  const downloadDocument = async (doc: ClinicalDocumentRecord) => {
    if (!supabase) return;
    setNotice('');
    try {
      const { data, error: downloadError } = await supabase.storage
        .from(doc.storageBucket || CLINICAL_DOCUMENTS_BUCKET)
        .download(doc.storagePath);
      if (downloadError || !data) throw downloadError ?? new Error('Arquivo indisponível.');
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = doc.fileName || 'documento.pdf';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setNotice('Download do PDF iniciado.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Não foi possível baixar o PDF.');
    }
  };

  const previewDocument = async (doc: ClinicalDocumentRecord) => {
    if (!supabase) return;
    const popup = window.open('about:blank', '_blank');
    if (!popup) {
      setNotice('Permita a abertura de novas janelas para visualizar o PDF.');
      return;
    }
    setNotice('');
    try {
      const { data, error: urlError } = await supabase.storage
        .from(doc.storageBucket || CLINICAL_DOCUMENTS_BUCKET)
        .createSignedUrl(doc.storagePath, 60);
      if (urlError || !data?.signedUrl) throw urlError ?? new Error('Arquivo indisponível.');
      popup.location.href = data.signedUrl;
    } catch (err) {
      popup.close();
      setNotice(err instanceof Error ? err.message : 'Não foi possível abrir o PDF.');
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
              <div className="mb-4 flex items-center gap-2"><span className="rounded-xl bg-violet-100 p-2 text-violet-700"><FileText className="h-5 w-5" /></span><div><h2 className="font-semibold text-[#0B1F3A]">Documentos e PDFs</h2><p className="text-xs text-slate-500">Pré-visualize ou baixe os arquivos disponíveis</p></div><span className="ml-auto rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-semibold text-violet-700">{documents.length}</span></div>
              {documents.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-400">Nenhum documento anexado para este paciente.</p> : <div className="space-y-5">
                {documentGroups.map(([category, categoryDocuments], groupIndex) => <div key={category}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-slate-700">{category}</h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{categoryDocuments.length}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {categoryDocuments.map((doc, index) => <div key={doc.id} className={["rounded-2xl border border-sky-100 bg-sky-50/70 p-4","rounded-2xl border border-violet-100 bg-violet-50/70 p-4","rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4","rounded-2xl border border-amber-100 bg-amber-50/70 p-4"][(index + groupIndex) % 4] + " flex flex-col justify-between gap-4"}>
                      <div className="flex min-w-0 items-start gap-3"><span className="rounded-xl bg-white/80 p-2 text-violet-700 shadow-sm"><FileText className="h-5 w-5" /></span><div className="min-w-0"><p className="break-words text-sm font-semibold text-slate-800">{doc.title}</p><p className="mt-1 break-all text-xs text-slate-500">{doc.documentDate} · {doc.fileName}</p></div></div>
                      <div className="flex shrink-0 gap-2">
                        <button onClick={() => void previewDocument(doc)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/80 bg-white/90 px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-white"><Eye className="h-3.5 w-3.5" /> Pré-visualizar</button>
                        <button onClick={() => void downloadDocument(doc)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-violet-800"><Download className="h-3.5 w-3.5" /> Baixar PDF</button>
                      </div>
                    </div>)}
                  </div>
                </div>)}
              </div>}
            </section>
          </>
        ) : null}

        {notice ? <div role="status" className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">{notice}</div> : null}
        <p className="pb-4 text-center text-[11px] text-slate-400">Acesso restrito aos pacientes autorizados pelo responsável do prontuário.</p>
      </main>
    </div>
  );
};
