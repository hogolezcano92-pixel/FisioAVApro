import React, { useState } from 'react';
import { Lock, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  createSessionModeUser,
  signInWithSupabase,
  signUpWithSupabase,
} from '../services/clinicalRepository';
import { AuthSessionUser } from '../types/clinical';
import { PROFESSIONAL_INFO } from '../utils/calculations';
import { Logo } from './Logo';

interface AuthGateProps {
  onAuthenticated: (user: AuthSessionUser) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [accountType, setAccountType] = useState<'professional' | 'collaborator'>('professional');
  const [email, setEmail] = useState(
    isSupabaseConfigured ? '' : 'dr.hugo@lezcanofisioterapia.com.br'
  );
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(PROFESSIONAL_INFO.therapistName);
  const [crefito, setCrefito] = useState(PROFESSIONAL_INFO.crefito);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Informe seu e-mail profissional para receber o link de recuperação.');
      return;
    }
    if (!supabase) {
      setErrorMsg('O serviço de recuperação não está disponível neste ambiente.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + '/?recovery=1',
      });
      if (error) throw error;
      setInfoMsg('Se este e-mail estiver cadastrado, enviaremos um link para redefinir sua senha. Verifique também a caixa de spam.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível solicitar a recuperação de senha.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!isSupabaseConfigured) {
      if (!email.trim() || !fullName.trim()) {
        setErrorMsg('Informe identificação profissional e e-mail para iniciar a sessão.');
        return;
      }
      onAuthenticated(createSessionModeUser(email, fullName, crefito));
      return;
    }

    if (!email.trim() || password.length < 6) {
      setErrorMsg('Informe um e-mail válido e senha com no mínimo 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        if (accountType === 'collaborator') window.sessionStorage.setItem('fisioava:show-collaborator-welcome', '1');
        const user = await signInWithSupabase(email.trim(), password);
        onAuthenticated(user);
      } else {
        const res = accountType === 'collaborator'
          ? await (async () => {
              if (!supabase) throw new Error('Supabase não está configurado neste ambiente.');
              const { data, error } = await supabase.auth.signUp({
                email: email.trim(),
                password,
                options: { data: { full_name: fullName.trim(), account_type: 'collaborator' } },
              });
              if (error) throw error;
              return {
                needsEmailConfirmation: !data.session || !data.user,
                user: data.session && data.user ? {
                  id: data.user.id,
                  email: data.user.email ?? email.trim(),
                  fullName: fullName.trim(),
                  crefito: '',
                  mode: 'supabase' as const,
                } : null,
              };
            })()
          : await signUpWithSupabase(email.trim(), password, fullName, crefito);
        if (res.needsEmailConfirmation) {
          setInfoMsg(
            'Cadastro realizado. Confirme o link enviado ao seu e-mail antes de acessar o prontuário.'
          );
          setMode('login');
        } else if (res.user) {
          onAuthenticated(res.user);
        }
      }
    } catch (err) {
      window.sessionStorage.removeItem('fisioava:show-collaborator-welcome');
      setErrorMsg(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-3 border-b border-slate-100 pb-5">
            <Logo />
            <div>
              <h1 className="font-display text-xl font-bold text-[#0B1F3A]">
                Acesso ao FisioAVApro
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Escolha seu perfil para entrar ou criar uma conta. O acesso clínico é liberado conforme as permissões cadastradas.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => { setAccountType('professional'); setFullName(PROFESSIONAL_INFO.therapistName); setMode('signup'); setErrorMsg(''); setInfoMsg(''); }} className={`rounded-xl border p-3 text-left transition-colors ${accountType === 'professional' ? 'border-[#1D4ED8] bg-blue-50' : 'border-slate-200 bg-white'}`}>
              <UserCheck className="mb-2 h-5 w-5 text-[#1D4ED8]"/><span className="block text-sm font-semibold text-[#0B1F3A]">Sou fisioterapeuta</span><span className="mt-1 block text-[11px] text-slate-500">Acesso profissional completo</span>
            </button>
            <button type="button" onClick={() => { setAccountType('collaborator'); setFullName(''); setCrefito(''); setMode('signup'); setErrorMsg(''); setInfoMsg(''); }} className={`rounded-xl border p-3 text-left transition-colors ${accountType === 'collaborator' ? 'border-violet-400 bg-violet-50' : 'border-slate-200 bg-white'}`}>
              <Users className="mb-2 h-5 w-5 text-violet-600"/><span className="block text-sm font-semibold text-[#0B1F3A]">Sou colaborador</span><span className="mt-1 block text-[11px] text-slate-500">Prontuários autorizados</span>
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 space-y-1">
              <div className="font-semibold">Ambiente sem credenciais Supabase ativas</div>
              <p className="leading-relaxed">
                As variáveis <code className="font-mono text-[11px]">VITE_SUPABASE_URL</code> e{' '}
                <code className="font-mono text-[11px]">VITE_SUPABASE_ANON_KEY</code> não estão configuradas neste runtime. A sessão operará exclusivamente em memória ativa (sem armazenamento em <code className="font-mono text-[11px]">localStorage</code>).
              </p>
            </div>
          )}

          {isSupabaseConfigured && (
            <div className="flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === 'login' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === 'signup' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                }`}
              >
                Criar conta
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(!isSupabaseConfigured || mode === 'signup') && accountType === 'professional' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome completo
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registro Profissional (CREFITO)
                  </label>
                  <input
                    type="text"
                    value={crefito}
                    onChange={(e) => setCrefito(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </>
            )}

            {mode === 'signup' && accountType === 'collaborator' && (
              <div><label className="block text-xs font-semibold text-slate-700 mb-1">Nome completo</label><input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none" /></div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                E-mail
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="seuemail@exemplo.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            {isSupabaseConfigured && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Senha de Acesso
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            )}

            {isSupabaseConfigured && mode === 'login' && (
              <button type="button" onClick={() => void handleForgotPassword()} disabled={loading} className="text-xs font-semibold text-[#1D4ED8] hover:underline disabled:opacity-50">
                Esqueci minha senha
              </button>
            )}

            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50 min-h-[44px]"
            >
              {isSupabaseConfigured ? (
                <Lock className="h-4 w-4" />
              ) : (
                <UserCheck className="h-4 w-4" />
              )}
              <span>
                {loading
                  ? 'Autenticando...'
                  : !isSupabaseConfigured
                    ? 'Iniciar Sessão Clínica Segura'
                    : mode === 'login'
                      ? 'Acessar Prontuário Digital'
                      : accountType === 'collaborator' ? 'Criar Conta de Colaborador' : 'Criar Conta Profissional'}
              </span>
            </button>
          </form>

          <div className="border-t border-slate-100 pt-5">
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1F3A]">
                <UserCheck className="h-4 w-4 text-[#1D4ED8]" />
                Sou paciente
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Acesse sua área para consultar avaliações e documentos compartilhados pelo fisioterapeuta. O cadastro e o vínculo do prontuário são feitos por lá.
              </p>
              <a
                href="/paciente"
                className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#1D4ED8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-100"
              >
                Entrar na Área do Paciente
              </a>
            </div>
          </div>

          <div className="flex items-start gap-2.5 border-t border-slate-100 pt-4 text-[11px] leading-relaxed text-slate-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#1D4ED8] mt-0.5" />
            <span>
              Acesso restrito ao fisioterapeuta autenticado com isolamento por conta (RLS), links temporários assinados para documentos PDF e registro auditável de datas.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
