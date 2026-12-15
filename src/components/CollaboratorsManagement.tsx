import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, LogOut, ShieldCheck, UserPlus, UserX, Users } from 'lucide-react';
import { loadClinicalSnapshot, signOutClinicalSession } from '../services/clinicalRepository';
import { supabase } from '../lib/supabase';
import { AuthSessionUser, PatientRecord } from '../types/clinical';
import { Logo } from './Logo';

interface Props { user: AuthSessionUser }
interface AccessRow { id: string; patient_id: string; collaborator_email: string; active: boolean; created_at: string }

export const CollaboratorsManagement: React.FC<Props> = ({ user }) => {
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [accessRows, setAccessRows] = useState<AccessRow[]>([]);
  const [patientId, setPatientId] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const reload = async () => {
    if (!supabase) return;
    setLoading(true);
    setError('');
    try {
      const [snapshot, access] = await Promise.all([
        loadClinicalSnapshot(user),
        supabase.from('clinical_collaborator_access').select('id, patient_id, collaborator_email, active, created_at').eq('owner_user_id', user.id).order('created_at', { ascending: false }),
      ]);
      if (access.error) throw access.error;
      setPatients(snapshot.patients);
      setAccessRows((access.data ?? []) as AccessRow[]);
      setPatientId((current) => current || snapshot.patients[0]?.id || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os colaboradores.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void reload(); }, [user.id]);

  const patientNames = useMemo(() => new Map(patients.map((patient) => [patient.id, patient.fullName])), [patients]);

  const addCollaborator = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !patientId || !email.trim()) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === user.email.trim().toLowerCase()) {
      setError('Você não pode adicionar o próprio e-mail como colaborador.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: saveError } = await supabase.from('clinical_collaborator_access').upsert({
        owner_user_id: user.id,
        patient_id: patientId,
        collaborator_email: normalizedEmail,
        active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'owner_user_id,patient_id,collaborator_email' });
      if (saveError) throw saveError;
      setEmail('');
      setNotice('Acesso liberado. O colaborador deve entrar com este mesmo e-mail no FisioAVApro.');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível liberar o acesso.');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (row: AccessRow) => {
    if (!supabase || !window.confirm(`Revogar o acesso de ${row.collaborator_email} ao prontuário de ${patientNames.get(row.patient_id) ?? 'paciente'}?`)) return;
    setError('');
    setNotice('');
    const { error: revokeError } = await supabase.from('clinical_collaborator_access').update({ active: false, updated_at: new Date().toISOString() }).eq('id', row.id).eq('owner_user_id', user.id);
    if (revokeError) setError(revokeError.message);
    else {
      setNotice('Acesso revogado. O colaborador não poderá abrir novos dados ou PDFs.');
      await reload();
    }
  };

  const copyLoginLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setNotice('Endereço de acesso copiado. Envie junto com o e-mail autorizado.');
    } catch {
      setNotice(window.location.origin);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB]">
      <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6"><div><Logo compact /><p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">Gestão de colaboradores</p></div><button onClick={() => void signOutClinicalSession(user)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"><LogOut className="h-4 w-4" /> Sair</button></div></header>
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <a href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-blue-700"><ArrowLeft className="h-3.5 w-3.5" /> Voltar ao sistema</a>
        <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start gap-3"><div className="rounded-xl bg-blue-50 p-3 text-blue-700"><ShieldCheck className="h-5 w-5" /></div><div><h1 className="text-lg font-semibold text-[#0B1F3A]">Controle de acesso clínico</h1><p className="mt-1 text-sm text-slate-500">Libere o prontuário individualmente por paciente e e-mail. O colaborador poderá consultar dados clínicos e visualizar ou baixar PDFs, sem editar registros e sem acessar o financeiro.</p></div></div></section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2"><UserPlus className="h-5 w-5 text-blue-700" /><h2 className="font-semibold text-[#0B1F3A]">Liberar paciente para colaborador</h2></div>
          <form onSubmit={addCollaborator} className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Paciente</span><select required value={patientId} onChange={(event) => setPatientId(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500"><option value="">Selecione um paciente</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}</select></label>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">E-mail do colaborador</span><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="colaborador@email.com" className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500" /></label>
            <button disabled={saving || !patientId} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><UserPlus className="h-4 w-4" /> {saving ? 'Liberando…' : 'Liberar acesso'}</button>
          </form>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"><p className="text-xs leading-relaxed text-slate-500">O colaborador precisa criar uma conta e confirmar o cadastro usando exatamente o e-mail autorizado. O acesso será reconhecido automaticamente no login.</p><button type="button" onClick={() => void copyLoginLink()} className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700"><Copy className="h-3.5 w-3.5" /> Copiar endereço do sistema</button></div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-blue-700" /><h2 className="font-semibold text-[#0B1F3A]">Acessos por paciente</h2></div><span className="text-xs text-slate-400">{accessRows.filter((row) => row.active).length} ativos</span></div>
          {loading ? <p className="py-6 text-center text-sm text-slate-400">Carregando acessos…</p> : accessRows.length === 0 ? <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-400">Nenhum colaborador cadastrado.</p> : <div className="space-y-2">{accessRows.map((row) => <div key={row.id} className="flex flex-col justify-between gap-3 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center"><div className="min-w-0"><p className="text-sm font-semibold text-slate-800">{patientNames.get(row.patient_id) ?? 'Paciente'}</p><p className="mt-0.5 text-xs text-slate-500">{row.collaborator_email}</p><p className="mt-1 text-[11px] text-slate-400">{row.active ? 'Acesso ativo' : 'Acesso revogado'}</p></div><div className="flex items-center gap-2">{row.active ? <button onClick={() => void revoke(row)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"><UserX className="h-3.5 w-3.5" /> Revogar</button> : <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-400">Inativo</span>}</div></div>)}</div>}
        </section>
        {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div> : null}
        {notice ? <div role="status" className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">{notice}</div> : null}
      </main>
    </div>
  );
};
