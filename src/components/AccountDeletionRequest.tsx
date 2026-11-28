import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, LoaderCircle, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

type RequestStatus = { id: string; status: 'pending' | 'in_review'; created_at: string };

export const AccountDeletionRequest: React.FC<{ accountType: 'paciente' | 'profissional' }> = ({ accountType }) => {
  const [request, setRequest] = useState<RequestStatus | null>(null);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) { if (active) setLoading(false); return; }
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user || auth.user.is_anonymous || !auth.user.email) {
          if (active) setAvailable(false);
          return;
        }
        const { data, error: requestError } = await supabase
          .from('account_deletion_requests')
          .select('id,status,created_at')
          .eq('user_id', auth.user.id)
          .in('status', ['pending', 'in_review'])
          .maybeSingle();
        if (requestError) throw requestError;
        if (active) {
          setAvailable(true);
          setRequest(data as RequestStatus | null);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Não foi possível consultar a solicitação.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const submit = async () => {
    if (!supabase || busy) return;
    const confirmed = window.confirm(
      'Deseja registrar uma solicitação de encerramento desta conta?\n\nIsso NÃO apagará sua conta nem seus dados clínicos automaticamente. A solicitação será analisada para preservar os registros que precisem ser mantidos por obrigação legal ou profissional.'
    );
    if (!confirmed) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user || auth.user.is_anonymous || !auth.user.email) {
        throw new Error('Entre com uma conta vinculada a um e-mail para solicitar o encerramento.');
      }
      const { data, error: insertError } = await supabase
        .from('account_deletion_requests')
        .insert({ user_id: auth.user.id, requested_email: auth.user.email, status: 'pending' })
        .select('id,status,created_at')
        .single();
      if (insertError) {
        if (insertError.code === '23505') throw new Error('Já existe uma solicitação de encerramento em análise para esta conta.');
        throw insertError;
      }
      setRequest(data as RequestStatus);
      setMessage('Solicitação registrada. A conta permanece ativa até a análise e a confirmação do encerramento.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível registrar a solicitação.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-amber-200 bg-white p-5 space-y-3">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 text-amber-600" />
        <h2 className="font-display text-base font-bold text-[#0B1F3A]">Encerramento da conta</h2>
      </div>
      <p className="text-xs leading-relaxed text-slate-600">
        Você pode solicitar o encerramento da sua conta de {accountType}. Por segurança, isso não exclui automaticamente prontuários, avaliações ou PDFs. Os registros clínicos serão avaliados e preservados quando houver obrigação legal ou profissional.
      </p>
      {loading ? (
        <p className="text-xs text-slate-500"><LoaderCircle className="mr-1 inline h-3.5 w-3.5 animate-spin" /> Consultando solicitações...</p>
      ) : request ? (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
          <p className="font-semibold"><CheckCircle2 className="mr-1 inline h-4 w-4" /> Solicitação registrada</p>
          <p className="mt-1">Status: {request.status === 'pending' ? 'Aguardando análise' : 'Em análise'} · {new Date(request.created_at).toLocaleDateString('pt-BR')}</p>
        </div>
      ) : available ? (
        <button type="button" onClick={() => void submit()} disabled={busy} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60">
          {busy ? 'Registrando...' : 'Solicitar encerramento da conta'}
        </button>
      ) : (
        <p className="text-xs text-slate-500">O encerramento pelo portal está disponível para contas autenticadas com e-mail. Acesso anônimo por código não possui uma conta de e-mail para encerrar.</p>
      )}
      {message && <p role="status" className="text-xs text-emerald-700">{message}</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Nenhum dado é apagado por este botão. A solicitação fica vinculada somente à sua própria conta.</p>
    </section>
  );
};
