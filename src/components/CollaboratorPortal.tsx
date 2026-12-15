import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, FileText, LogOut, ShieldCheck, Sparkles, Users, X } from 'lucide-react';
import { loadClinicalSnapshot, signOutClinicalSession, ClinicalStoreSnapshot } from '../services/clinicalRepository';
import { AuthSessionUser, PatientRecord } from '../types/clinical';
import { generateCompletePatientRecordPdf } from '../utils/pdfGenerator';
import { Logo } from './Logo';

interface Props { user: AuthSessionUser; onClosePreview?: () => void }

export const CollaboratorPortal: React.FC<Props> = ({ user, onClosePreview }) => {
  const [snapshot, setSnapshot] = useState<ClinicalStoreSnapshot | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<{ url: string; title: string } | null>(null);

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

  useEffect(() => {
    if (!preview?.url) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview?.url]);

  const createCompleteRecordPdf = (target: PatientRecord) => {
    if (!snapshot) throw new Error('Os dados clínicos ainda não foram carregados.');
    return generateCompletePatientRecordPdf({
      patient: target,
      assessments: snapshot.assessments.filter((item) => item.patientId === target.id),
      evolutions: snapshot.evolutions.filter((item) => item.patientId === target.id),
      reassessments: snapshot.reassessments.filter((item) => item.patientId === target.id),
      treatmentPlans: snapshot.treatmentPlans.filter((item) => item.patientId === target.id),
      appointments: snapshot.appointments.filter((item) => item.patientId === target.id),
    });
  };

  const handleRecordAction = (action: 'preview' | 'download') => {
    if (!patient) return;
    setNotice('');
    try {
      const generated = createCompleteRecordPdf(patient);
      if (action === 'preview') {
        setPreview({ url: URL.createObjectURL(generated.blob), title: `Prontuário completo — ${patient.fullName}` });
        return;
      }
      const url = URL.createObjectURL(generated.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = generated.filename || `Prontuario_Completo_${patient.fullName}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setNotice('Download do prontuário completo iniciado.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Não foi possível gerar o prontuário completo.');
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
        <section className="relative overflow-hidden rounded-3xl border border-sky-100 bg-gradient-to-br from-sky-100 via-white to-violet-100 p-6 shadow-sm sm:p-8 animate-[fadeInUp_700ms_ease-out_both]">
          <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-violet-200/40 blur-2xl" />
          <div className="relative flex items-start gap-4">
            <div className="rounded-2xl bg-white/90 p-3 text-violet-700 shadow-sm animate-[pulse_3s_ease-in-out_infinite]"><Sparkles className="h-6 w-6" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Seja bem-vindo(a)!</p>
              <h1 className="mt-1 text-xl font-bold text-[#0B1F3A] sm:text-2xl">É muito bom ter você com a gente.</h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">Este espaço foi preparado para facilitar sua consulta aos prontuários clínicos compartilhados. Obrigado por fazer parte de uma equipe que cuida com atenção, respeito e compromisso.</p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3 py-1.5 text-xs font-semibold text-sky-800"><ShieldCheck className="h-4 w-4" /> Acesso seguro e somente para consulta</div>
            </div>
          </div>
        </section>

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
                <div><h2 className="font-semibold text-[#0B1F3A]">Documentos Clínicos</h2><p className="text-xs text-slate-500">Prontuário completo consolidado do paciente autorizado.</p></div>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-50 to-sky-50 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="rounded-xl bg-white p-3 text-violet-700 shadow-sm"><FileText className="h-6 w-6" /></span>
                  <div className="min-w-0"><h3 className="text-sm font-semibold text-slate-800">Prontuário Completo</h3><p className="mt-1 text-xs text-slate-500">Reúne identificação, avaliações, planos terapêuticos, evoluções e atendimentos registrados.</p></div>
                </div>
                <div className="mt-4 flex shrink-0 gap-2 sm:mt-0">
                  <button type="button" onClick={() => handleRecordAction('preview')} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"><Eye className="h-3.5 w-3.5" /> Visualizar</button>
                  <button type="button" onClick={() => handleRecordAction('download')} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-violet-800"><Download className="h-3.5 w-3.5" /> Baixar PDF</button>
                </div>
              </div>
            </section>
          </>
        ) : null}

        {preview ? <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/80 p-2 sm:p-6" role="dialog" aria-modal="true" aria-label={`Pré-visualização: ${preview.title}`}>
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{preview.title}</p><p className="text-[11px] text-slate-500">Pré-visualização do PDF</p></div>
              <button type="button" onClick={() => { setPreview(null); onClosePreview?.(); }} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Fechar pré-visualização"><X className="h-5 w-5" /></button>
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
