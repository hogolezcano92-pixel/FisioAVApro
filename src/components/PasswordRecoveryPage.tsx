import React, { useEffect, useState } from 'react';
import { KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

export const PasswordRecoveryPage: React.FC<{ accountType: 'patient' | 'professional' }> = ({ accountType }) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sessionReady, setSessionReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!supabase) {
      setError('O serviço de autenticação não está configurado.');
      setChecking(false);
      return;
    }
    let active = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session?.user) setSessionReady(true);
    });
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      if (data.session?.user) setSessionReady(true);
      setChecking(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword.length < 8) {
      setError('A nova senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }
    if (!supabase || !sessionReady) {
      setError('O link de recuperação ainda não foi validado. Abra novamente o link recebido por e-mail.');
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setSuccess('Senha alterada com sucesso. Você já pode entrar com a nova senha.');
      setNewPassword('');
      setConfirmPassword('');
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar a senha.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 flex items-center justify-center">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><KeyRound /></div>
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Criar nova senha</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Defina uma nova senha para sua conta de {accountType === 'patient' ? 'paciente' : 'profissional'}.
        </p>
        {checking && <p className="mt-5 text-sm text-slate-500"><LoaderCircle className="mr-2 inline h-4 w-4 animate-spin" /> Validando o link de recuperação...</p>}
        {!checking && !sessionReady && <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Não foi possível validar o link. Solicite uma nova recuperação de senha e abra o link mais recente recebido por e-mail.</p>}
        {sessionReady && !success && <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-slate-700">Nova senha
            <input required type="password" minLength={8} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3" placeholder="Mínimo de 8 caracteres" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Confirmar nova senha
            <input required type="password" minLength={8} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3" placeholder="Digite novamente a senha" />
          </label>
          <button disabled={busy} className="w-full rounded-xl bg-[#1D4ED8] px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? 'Salvando...' : 'Atualizar senha'}</button>
        </form>}
        {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {success && <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"><ShieldCheck className="mr-1 inline h-4 w-4" />{success}<a href={accountType === 'patient' ? '/paciente' : '/'} className="mt-3 block font-semibold underline">Ir para a tela de acesso</a></div>}
        <p className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500"><ShieldCheck className="h-4 w-4 shrink-0 text-blue-600" /> Por segurança, este link é individual e pode expirar ou ser usado uma única vez.</p>
      </section>
    </main>
  );
};
