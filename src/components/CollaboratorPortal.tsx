import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, FileText, LogOut, ShieldCheck, Users } from 'lucide-react';
import { loadClinicalSnapshot, signOutClinicalSession } from '../services/clinicalRepository';
import { supabase, CLINICAL_DOCUMENTS_BUCKET } from '../lib/supabase';
import { AuthSessionUser, ClinicalDocumentRecord, PatientRecord } from '../types/clinical';
import { ClinicalStoreSnapshot } from '../services/clinicalRepository';
import { Logo } from './Logo';

interface Props { user: AuthSessionUser }

const HIDDEN_FIELDS = new Set([
  'id', 'userId', 'patientId', 'createdAt', 'updatedAt', 'localBlob',
  'storagePath', 'storageBucket', 'fileSizeBytes', 'contentSha256',
  'sessionValue', 'evaluationValue', 'paymentStatus', 'paymentMethod',
  'paymentReceivedAt', 'amount', 'dueDate', 'paidAt', 'financial',
]);

function labelFor(key: string) {
  return key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

const ValueView: React.FC<{ value: unknown; depth?: number }> = ({ value, depth = 0 }) => {
  if (value === null || value === undefined || value === '') return null;
  if (Array.isArray(value)) {
    if (!value.length) return null;
    return <div className="space-y-2">{value.map((item, index) => (
      <div key={index} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3"><ValueView value={item} depth={depth + 1} /></div>
    ))}</div>;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([key, item]) => !HIDDEN_FIELDS.has(key) && item !== null && item !== '' && item !== undefined);
    if (!entries.length) return null;
    return <dl className={depth === 0 ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-2 sm:grid-cols-2'}>
      {entries.map(([key, item]) => (
        <div key={key} className="min-w-0">
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{labelFor(key)}</dt>
          <dd className="mt-0.5 break-words text-sm text-slate-700"><ValueView value={item} depth={depth + 1} /></dd>
        </div>
      ))}
    </dl>;
  }
  if (typeof value === 'boolean') return <span>{value ? 'Sim' : 'Não'}</span>;
  return <span>{String(value)}</span>;
};

function recordTitle(record: Record<string, unknown>, fallback: string) {
  return String(record.title ?? record.specialtyId ?? record.professionalName ?? record.exerciseName ?? fallback);
}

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

  const related = useMemo(() => {
    if (!snapshot || !patient) return null;
    return {
      assessments: snapshot.assessments.filter((item) => item.patientId === patient.id),
      evolutions: snapshot.evolutions.filter((item) => item.patientId === patient.id),
      reassessments: snapshot.reassessments.filter((item) => item.patientId === patient.id),
      treatmentPlans: snapshot.treatmentPlans.filter((item) => item.patientId === patient.id),
      appointments: snapshot.appointments.filter((item) => item.patientId === patient.id),
      exercisePrescriptions: snapshot.exercisePrescriptions.filter((item) => item.patientId === patient.id),
      exerciseLogs: snapshot.exerciseLogs.filter((item) => item.patientId === patient.id),
      documents: snapshot.documents.filter((item) => item.patientId === patient.id),
    };
  }, [snapshot, patient]);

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

  const sections = related ? [
    { title: 'Avaliações', records: related.assessments, dateKey: 'evaluationDate' },
    { title: 'Evoluções clínicas', records: related.evolutions, dateKey: 'date' },
    { title: 'Reavaliações', records: related.reassessments, dateKey: 'evaluationDate' },
    { title: 'Planos terapêuticos', records: related.treatmentPlans, dateKey: 'startDate' },
    { title: 'Atendimentos', records: related.appointments, dateKey: 'scheduledDate' },
    { title: 'Exercícios prescritos', records: related.exercisePrescriptions, dateKey: 'createdAt' },
    { title: 'Registros de exercícios', records: related.exerciseLogs, dateKey: 'performedAt' },
  ] : [];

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
            <div><h1 className="text-lg font-semibold text-[#0B1F3A]">Prontuários compartilhados</h1><p className="mt-1 max-w-2xl text-sm text-slate-500">Acesso somente para consulta. Você pode visualizar informações clínicas e baixar documentos PDF dos pacientes autorizados. Edições e dados financeiros não estão disponíveis.</p></div>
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

        {!loading && patient && related ? (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">Paciente autorizado</label>
              <select value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-[#0B1F3A] outline-none focus:border-blue-500">
                {snapshot?.patients.map((item: PatientRecord) => <option key={item.id} value={item.id}>{item.fullName}</option>)}
              </select>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-semibold text-[#0B1F3A]">Identificação e dados clínicos</h2>
              <ValueView value={patient} />
            </section>

            {sections.map((section) => (
              <section key={section.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-[#0B1F3A]">{section.title}</h2><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">{section.records.length}</span></div>
                {section.records.length === 0 ? <p className="text-sm text-slate-400">Nenhum registro disponível.</p> : (
                  <div className="space-y-3">{section.records.map((item, index) => {
                    const record = item as unknown as Record<string, unknown>;
                    return <details key={String(record.id ?? index)} className="rounded-xl border border-slate-200 p-4" open={index === 0}>
                      <summary className="cursor-pointer list-none font-medium text-slate-800"><span>{recordTitle(record, section.title)}</span><span className="ml-2 text-xs font-normal text-slate-400">{String(record[section.dateKey] ?? '')}</span></summary>
                      <div className="mt-4 border-t border-slate-100 pt-4"><ValueView value={record} /></div>
                    </details>;
                  })}</div>
                )}
              </section>
            ))}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2"><FileText className="h-5 w-5 text-blue-700" /><h2 className="font-semibold text-[#0B1F3A]">Documentos e PDFs</h2><span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">{related.documents.length}</span></div>
              {related.documents.length === 0 ? <p className="text-sm text-slate-400">Nenhum documento anexado.</p> : <div className="space-y-3">
                {related.documents.map((doc) => <div key={doc.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{doc.title}</p><p className="mt-1 text-xs text-slate-500">{doc.documentDate} · v{doc.version} · {doc.fileName}</p></div>
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => void previewDocument(doc)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Eye className="h-3.5 w-3.5" /> Visualizar</button>
                    <button onClick={() => void downloadDocument(doc)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"><Download className="h-3.5 w-3.5" /> Baixar PDF</button>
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
