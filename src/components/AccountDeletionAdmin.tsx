import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, LoaderCircle, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';

type DeletionStatus = 'pending' | 'in_review' | 'approved' | 'completed' | 'rejected';
type DeletionRequest = {
  id: string;
  requested_email: string;
  status: DeletionStatus;
  created_at: string;
  reviewed_at: string | null;
  resolution_note: string | null;
};

const statusLabel: Record<DeletionStatus, string> = {
  pending: 'Aguardando análise',
  in_review: 'Em análise',
  approved: 'Aprovado — aguardando procedimento de encerramento',
  completed: 'Concluído',
  rejected: 'Rejeitado',
};

export const AccountDeletionAdmin: React.FC = () => {
  const [requests, setRequests] = useState<DeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadRequests = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const { data, error: queryError } = await supabase
        .from('account_deletion_requests')
        .select('id,requested_email,status,created_at,reviewed_at,resolution_note')
        .order('created_at', { ascending: false });
      if (queryError) throw queryError;
      setRequests((data ?? []) as DeletionRequest[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar as solicitações.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadRequests(); }, [loadRequests]);

  const decide = async (request: DeletionRequest, decision: 'approved' | 'rejected') => {
    if (!supabase || busyId) return;
    const action = decision === 'approved' ? 'aprovar' : 'rejeitar';
    const explanation = decision === 'approved'
      ? 'A solicitação será marcada como aprovada. A conta ainda não será apagada; a exclusão definitiva exige procedimento separado para preservar os registros clínicos obrigatórios.'
      : 'A solicitação será marcada como rejeitada. A conta e os dados permanecerão ativos.';
    if (!window.confirm(`Deseja ${action} o encerramento solicitado por ${request.requested_email}?\n\n${explanation}`)) return;
    setBusyId(request.id); setError(''); setMessage('');
    try {
      const note = decision === 'approved'
        ? 'Aprovado pelo administrador. Exclusão efetiva pendente de procedimento seguro e preservação dos registros clínicos.'
        : 'Solicitação rejeitada pelo administrador.';
      const { error: updateError } = await supabase
        .from('account_deletion_requests')
        .update({ status: decision, reviewed_at: new Date().toISOString(), resolution_note: note })
        .eq('id', request.id);
      if (updateError) throw updateError;
      setMessage(decision === 'approved'
        ? 'Solicitação aprovada. A conta continua ativa até a execução segura do encerramento.'
        : 'Solicitação rejeitada. A conta permanece ativa.');
      await loadRequests();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível registrar a decisão.');
    } finally { setBusyId(null); }
  };

  return (
    <section className="rounded-xl border border-indigo-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-indigo-700" />
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">Administração — Encerramento de contas</h2>
            <p className="text-xs text-slate-500">Área restrita ao administrador autorizado.</p>
          </div>
        </div>
        <button type="button" onClick={() => void loadRequests()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
        Aprovar registra sua decisão, mas não exclui a conta automaticamente. A exclusão definitiva deverá ser executada em etapa própria, após verificar e preservar prontuários, PDFs e demais registros sujeitos à retenção legal/profissional.
      </div>

      {message && <p role="status" className="text-xs text-emerald-700">{message}</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {loading ? (
        <p className="text-xs text-slate-500"><LoaderCircle className="mr-1 inline h-4 w-4 animate-spin" /> Carregando solicitações...</p>
      ) : requests.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">Nenhuma solicitação encontrada.</p>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <article key={request.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{request.requested_email}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Solicitado em {new Date(request.created_at).toLocaleString('pt-BR')}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">{statusLabel[request.status]}</span>
              </div>
              {request.resolution_note && <p className="text-xs text-slate-600">{request.resolution_note}</p>}
              {(request.status === 'pending' || request.status === 'in_review') && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void decide(request, 'approved')} disabled={busyId !== null} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
                    {busyId === request.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Aprovar
                  </button>
                  <button type="button" onClick={() => void decide(request, 'rejected')} disabled={busyId !== null} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                    <XCircle className="h-4 w-4" /> Rejeitar
                  </button>
                </div>
              )}
              {request.reviewed_at && <p className="text-[11px] text-slate-500">Decisão registrada em {new Date(request.reviewed_at).toLocaleString('pt-BR')}</p>}
            </article>
          ))}
        </div>
      )}
      <p className="flex items-start gap-1.5 text-[11px] text-slate-500"><Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> O histórico das decisões permanece registrado para auditoria.</p>
    </section>
  );
};
