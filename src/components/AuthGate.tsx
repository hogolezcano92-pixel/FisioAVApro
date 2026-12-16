import React, { useState } from 'react';
import {
  Activity, HeartPulse, Lock, Mail, ShieldCheck, UserRoundCheck, Users,
} from 'lucide-react';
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

  const selectAccountType = (type: 'professional' | 'collaborator') => {
    setAccountType(type);
    setFullName(type === 'professional' ? PROFESSIONAL_INFO.therapistName : '');
    setCrefito(type === 'professional' ? PROFESSIONAL_INFO.crefito : '');
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Informe seu e-mail para receber o link de recuperação.');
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
          setInfoMsg('Cadastro realizado. Confirme o link enviado ao seu e-mail antes de acessar o prontuário.');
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

  const profileCard = 'group flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2';
  const inputClass = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#1D4ED8] focus:ring-4 focus:ring-blue-100';

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#F7FAFF] px-4 py-7 sm:py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-32 top-20 h-72 w-72 rounded-full bg-blue-100/70 blur-3xl" />
        <div className="absolute -right-28 bottom-10 h-80 w-80 rounded-full bg-sky-100/80 blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-blue-100/70 to-transparent" />
      </div>

      <div className="w-full max-w-[470px]">
        <section className="overflow-hidden rounded-[30px] border border-white/80 bg-white/95 shadow-[0_24px_80px_rgba(15,45,85,0.10)] backdrop-blur">
          <div className="px-5 pb-7 pt-8 sm:px-9 sm:pb-9 sm:pt-9">
            <header className="flex flex-col items-center text-center">
              <div className="mb-6 rounded-2xl bg-white p-2">
                <Logo />
              </div>
              <h1 className="font-display text-[26px] font-bold leading-tight tracking-tight text-[#0B1F3A] sm:text-3xl">
                Bem-vindo ao <span className="block text-[36px] text-[#1557C0] sm:text-[42px]">FisioAVApro</span>
              </h1>
              <p className="mt-2 text-sm text-slate-500 sm:text-base">Acesse seu ambiente digital.</p>
            </header>

            <div className="my-7 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-blue-200" />
              <Activity className="h-7 w-7 text-[#1D65D8]" strokeWidth={1.8} />
              <span className="h-px flex-1 bg-blue-200" />
            </div>

            <h2 className="mb-4 text-center text-xl font-bold text-[#0B1F3A] sm:text-2xl">Selecione seu perfil</h2>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <button
                type="button"
                aria-pressed={accountType === 'professional'}
                onClick={() => selectAccountType('professional')}
                className={`${profileCard} ${accountType === 'professional' ? 'border-[#1D5FD1] bg-blue-50 shadow-[0_5px_18px_rgba(29,95,209,0.10)]' : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-blue-50/40'}`}
              >
                <UserRoundCheck className={`h-9 w-9 ${accountType === 'professional' ? 'text-[#1765D8]' : 'text-blue-500'}`} strokeWidth={1.7} />
                <span className={`text-xs font-semibold sm:text-sm ${accountType === 'professional' ? 'text-[#1557C0]' : 'text-[#0B1F3A]'}`}>Fisioterapeuta</span>
              </button>
              <button
                type="button"
                aria-pressed={accountType === 'collaborator'}
                onClick={() => selectAccountType('collaborator')}
                className={`${profileCard} ${accountType === 'collaborator' ? 'border-violet-400 bg-violet-50 shadow-[0_5px_18px_rgba(124,58,237,0.08)]' : 'border-slate-200 bg-white hover:border-violet-200 hover:bg-violet-50/40'}`}
              >
                <Users className="h-9 w-9 text-violet-600" strokeWidth={1.7} />
                <span className="text-xs font-semibold text-[#0B1F3A] sm:text-sm">Colaborador</span>
              </button>
              <a
                href="/paciente"
                className={`${profileCard} border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/50`}
              >
                <HeartPulse className="h-9 w-9 text-teal-500" strokeWidth={1.7} />
                <span className="text-xs font-semibold text-[#0B1F3A] sm:text-sm">Paciente</span>
              </a>
            </div>

            {!isSupabaseConfigured && (
              <div className="mt-5 space-y-1 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
                <div className="font-semibold">Ambiente sem credenciais Supabase ativas</div>
                <p className="leading-relaxed">
                  As variáveis <code className="font-mono text-[11px]">VITE_SUPABASE_URL</code> e <code className="font-mono text-[11px]">VITE_SUPABASE_ANON_KEY</code> não estão configuradas neste runtime. A sessão operará exclusivamente em memória ativa.
                </p>
              </div>
            )}

            {isSupabaseConfigured && (
              <div className="mt-6 flex rounded-xl bg-slate-100 p-1">
                <button type="button" onClick={() => { setMode('login'); setErrorMsg(''); setInfoMsg(''); }} className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition ${mode === 'login' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>Entrar</button>
                <button type="button" onClick={() => { setMode('signup'); setErrorMsg(''); setInfoMsg(''); }} className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition ${mode === 'signup' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>Criar conta</button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {(!isSupabaseConfigured || mode === 'signup') && accountType === 'professional' && (
                <>
                  <label className="block text-sm font-semibold text-[#0B1F3A]">Nome completo
                    <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required className={inputClass} />
                  </label>
                  <label className="block text-sm font-semibold text-[#0B1F3A]">Registro profissional (CREFITO)
                    <input type="text" value={crefito} onChange={(e) => setCrefito(e.target.value)} required className={inputClass} />
                  </label>
                </>
              )}

              {mode === 'signup' && accountType === 'collaborator' && (
                <label className="block text-sm font-semibold text-[#0B1F3A]">Nome completo
                  <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required className={inputClass} />
                </label>
              )}

              <label className="block text-sm font-semibold text-[#0B1F3A]">E-mail
                <span className="relative block">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                  <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="seuemail@exemplo.com" className={`${inputClass} pl-12`} />
                </span>
              </label>

              {isSupabaseConfigured && (
                <label className="block text-sm font-semibold text-[#0B1F3A]">Senha
                  <span className="relative block">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                    <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} placeholder="Mínimo 6 caracteres" className={`${inputClass} pl-12`} />
                  </span>
                </label>
              )}

              {isSupabaseConfigured && mode === 'login' && (
                <button type="button" onClick={() => void handleForgotPassword()} disabled={loading} className="text-sm font-semibold text-[#1557C0] hover:underline disabled:opacity-50">Esqueci minha senha</button>
              )}

              {errorMsg && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{errorMsg}</div>}
              {infoMsg && <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">{infoMsg}</div>}

              <button type="submit" disabled={loading} className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl bg-[#0B1F3A] px-5 py-4 text-base font-bold text-white shadow-[0_8px_20px_rgba(11,31,58,0.16)] transition hover:bg-[#1557C0] disabled:cursor-wait disabled:opacity-60">
                <Lock className="h-5 w-5" />
                <span>{loading ? 'Autenticando...' : !isSupabaseConfigured ? 'Iniciar sessão clínica segura' : mode === 'login' ? 'Acessar Prontuário Digital' : accountType === 'collaborator' ? 'Criar Conta de Colaborador' : 'Criar Conta Profissional'}</span>
              </button>
            </form>

            {isSupabaseConfigured && (
              <div className="mt-6 flex items-center gap-3 text-sm text-slate-500">
                <span className="h-px flex-1 bg-slate-200" />
                <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setErrorMsg(''); setInfoMsg(''); }} className="whitespace-nowrap">Ou <span className="font-semibold text-[#1557C0]">{mode === 'login' ? 'crie sua conta' : 'volte para entrar'}</span></button>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            )}

            <footer className="mt-7 flex items-center justify-center gap-2 rounded-full bg-blue-50 px-4 py-3.5 text-xs font-medium text-[#334B70] sm:text-sm">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#1D5FD1]" />
              <span>Ambiente seguro · FisioAVApro</span>
            </footer>
          </div>
          <div aria-hidden="true" className="h-2 bg-gradient-to-r from-blue-200 via-blue-500 to-sky-200" />
        </section>
      </div>
    </main>
  );
};
