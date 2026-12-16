import React, { useEffect, useRef, useState } from 'react';
import { Users } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import App from './App';
import PatientPortal from './PatientPortal';
import { CollaboratorPortal } from './components/CollaboratorPortal';
import { CollaboratorsManagement } from './components/CollaboratorsManagement';
import { supabase } from './lib/supabase';
import { AuthSessionUser } from './types/clinical';

type AccessState = 'checking' | 'owner' | 'collaborator' | 'pending-collaborator' | 'signed-out' | 'error';

function mapUser(session: Session): AuthSessionUser {
  return {
    id: session.user.id,
    email: session.user.email ?? '',
    fullName: String(session.user.user_metadata?.full_name ?? 'Colaborador'),
    crefito: String(session.user.user_metadata?.crefito ?? ''),
    mode: 'supabase',
  };
}

function WelcomeFlowMark() {
  return (
    <div className="welcome-flow-mark relative mx-auto mb-7 grid h-44 w-44 place-items-center" aria-hidden="true">
      <div className="absolute inset-3 rounded-full border border-cyan-200/20" />
      <div className="absolute inset-7 rounded-full border border-sky-200/15" />
      <svg className="relative z-10 h-36 w-36 overflow-visible" viewBox="0 0 144 144" fill="none">
        <defs>
          <linearGradient id="flowStroke" x1="20" y1="20" x2="124" y2="124" gradientUnits="userSpaceOnUse">
            <stop stopColor="#BAE6FD"/><stop offset=".52" stopColor="#67E8F9"/><stop offset="1" stopColor="#A5B4FC"/>
          </linearGradient>
          <filter id="flowGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>
        <path className="flow-line flow-line-one" d="M24 91C39 91 39 52 58 52C75 52 73 91 91 91C104 91 107 67 121 67" stroke="url(#flowStroke)" strokeWidth="5" strokeLinecap="round" filter="url(#flowGlow)"/>
        <path className="flow-line flow-line-two" d="M23 70C39 70 43 103 60 103C78 103 80 39 99 39C108 39 113 49 121 49" stroke="url(#flowStroke)" strokeWidth="3.5" strokeLinecap="round" opacity=".8"/>
        <circle cx="24" cy="91" r="4" fill="#BAE6FD"/><circle cx="121" cy="67" r="4" fill="#A5B4FC"/>
      </svg>
      <style>{`
        .flow-line-one { stroke-dasharray: 190; stroke-dashoffset: 190; animation: flowDraw 2.8s ease-in-out infinite alternate; }
        .flow-line-two { stroke-dasharray: 190; stroke-dashoffset: -190; animation: flowDrawBack 3.4s ease-in-out infinite alternate; }
        @keyframes flowDraw { to { stroke-dashoffset: 0; } }
        @keyframes flowDrawBack { to { stroke-dashoffset: 0; } }
        @media (prefers-reduced-motion: reduce) { .flow-line { animation: none !important; stroke-dashoffset: 0; } }
      `}</style>
    </div>
  );
}
export default function AccessRouter() {
  const isPatientPortal = window.location.pathname.replace(/\/+$/, '') === '/paciente';
  const [session, setSession] = useState<Session | null>(null);
  const [accessState, setAccessState] = useState<AccessState>('checking');
  const [errorMessage, setErrorMessage] = useState('');
  const [showCollaboratorWelcome, setShowCollaboratorWelcome] = useState(false);
  const pendingCollaboratorLogin = useRef(false);

  useEffect(() => {
    if (!supabase) {
      setAccessState('owner');
      return;
    }

    let active = true;
    const resolveAccess = async (nextSession: Session | null) => {
      if (!active) return;
      setSession(nextSession);
      if (!nextSession?.user) {
        setAccessState('signed-out');
        setErrorMessage('');
        return;
      }

      setAccessState('checking');
      const email = (nextSession.user.email ?? '').trim().toLowerCase();
      if (!email) {
        setAccessState('error');
        setErrorMessage('A conta autenticada não possui e-mail válido para verificar as permissões.');
        return;
      }

      const { data, error } = await supabase
        .from('clinical_collaborator_access')
        .select('id')
        .eq('collaborator_email', email)
        .eq('active', true)
        .limit(1);

      if (!active) return;
      if (error) {
        setAccessState('error');
        setErrorMessage('Não foi possível validar as permissões de colaborador. Tente novamente ou contate o administrador do prontuário.');
        return;
      }
      if (data && data.length > 0) {
        setAccessState('collaborator');
        if (pendingCollaboratorLogin.current) {
          pendingCollaboratorLogin.current = false;
          setShowCollaboratorWelcome(true);
        }
      }
      else if (nextSession.user.user_metadata?.account_type === 'collaborator') { pendingCollaboratorLogin.current = false; setAccessState('pending-collaborator'); }
      else { pendingCollaboratorLogin.current = false; setAccessState('owner'); }
    };

    supabase.auth.getSession().then(({ data }) => resolveAccess(data.session));
    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_IN' && window.sessionStorage.getItem('fisioava:show-collaborator-welcome') === '1') {
        window.sessionStorage.removeItem('fisioava:show-collaborator-welcome');
        pendingCollaboratorLogin.current = true;
      }
      if (event === 'SIGNED_OUT') {
        pendingCollaboratorLogin.current = false;
        setShowCollaboratorWelcome(false);
      }
      window.setTimeout(() => { void resolveAccess(nextSession); }, 0);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!showCollaboratorWelcome) return;
    const timeout = window.setTimeout(() => setShowCollaboratorWelcome(false), 10000);
    return () => window.clearTimeout(timeout);
  }, [showCollaboratorWelcome]);

  if (isPatientPortal) return <PatientPortal />;
  if (!supabase) return <App />;

  if (accessState === 'checking' && session) {
    return <div className="min-h-screen grid place-items-center bg-slate-50 text-sm text-slate-500">Verificando permissões de acesso…</div>;
  }

  if (accessState === 'error') {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">Acesso não validado</h1>
          <p className="mt-2 text-sm text-slate-600">{errorMessage}</p>
          <button type="button" onClick={() => void supabase.auth.signOut()} className="mt-5 rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white">Sair da conta</button>
        </div>
      </div>
    );
  }

  if (accessState === 'pending-collaborator' && session) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-violet-50 text-violet-600"><Users size={24} /></div>
          <h1 className="text-lg font-semibold text-slate-900">Cadastro realizado</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Sua conta de colaborador foi criada, mas o acesso aos prontuários depende da autorização do fisioterapeuta responsável. Peça que ele cadastre este mesmo e-mail na área Colaboradores.</p>
          <button type="button" onClick={() => void supabase.auth.signOut()} className="mt-5 rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white">Sair da conta</button>
        </div>
      </div>
    );
  }

  if (accessState === 'collaborator' && session) {
    return (
      <>
        <CollaboratorPortal user={mapUser(session)} />
        {showCollaboratorWelcome && (
          <div className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-[#071A33] p-5 text-white" role="status" aria-live="polite">
            <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl animate-pulse" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-violet-500/25 blur-3xl animate-pulse" />
            <div className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(rgba(186,230,253,.7) 1px, transparent 1px)', backgroundSize: '34px 34px' }} />
            <div className="relative mx-auto w-full max-w-lg text-center animate-[fadeInUp_800ms_ease-out_both]">
              <WelcomeFlowMark />
              <p className="text-xs font-bold uppercase tracking-[0.32em] text-sky-300 animate-[fadeInUp_900ms_ease-out_both]">FisioAVApro</p>
              <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl animate-[fadeInUp_1s_ease-out_both]">Seja bem-vindo(a), {mapUser(session).fullName}!</h1>
              <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base animate-[fadeInUp_1200ms_ease-out_both]">Cuidar em equipe faz toda a diferença. Que este espaço fortaleça a colaboração, o conhecimento e o cuidado com cada paciente.</p>
              <div className="mx-auto mt-8 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/15 shadow-inner">
                <div className="h-full w-full origin-left rounded-full bg-gradient-to-r from-sky-300 via-cyan-200 to-violet-300 animate-[welcomeProgress_10s_linear_forwards] shadow-[0_0_16px_rgba(125,211,252,0.6)]" />
              </div>
              <p className="mt-3 text-xs text-slate-300">Preparando seu ambiente de trabalho…</p>
              <style>{`@keyframes welcomeProgress { from { transform: scaleX(0); } to { transform: scaleX(1); } }`}</style>
            </div>
          </div>
        )}
      </>
    );
  }

  if (accessState === 'owner' && session && window.location.pathname.replace(/\/+$/, '') === '/colaboradores') {
    return <CollaboratorsManagement user={mapUser(session)} />;
  }

  return <App />;
}
