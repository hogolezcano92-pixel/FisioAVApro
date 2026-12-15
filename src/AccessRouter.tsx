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

function WelcomeHumanFigure() {
  return (
    <div className="welcome-human-scene mx-auto mb-5 h-64 w-56 sm:h-72 sm:w-64" aria-hidden="true">
      <div className="welcome-orbit welcome-orbit-one" />
      <div className="welcome-orbit welcome-orbit-two" />
      <div className="welcome-human-glow" />
      <svg className="welcome-human-svg relative z-10 h-full w-full overflow-visible" viewBox="0 0 240 300" fill="none" role="presentation">
        <defs>
          <linearGradient id="humanBody" x1="52" y1="38" x2="190" y2="270" gradientUnits="userSpaceOnUse">
            <stop stopColor="#E4FAFF" />
            <stop offset=".28" stopColor="#7DD3FC" />
            <stop offset=".62" stopColor="#38BDF8" />
            <stop offset="1" stopColor="#6366F1" />
          </linearGradient>
          <linearGradient id="humanHighlight" x1="80" y1="60" x2="160" y2="230" gradientUnits="userSpaceOnUse">
            <stop stopColor="white" stopOpacity=".95" />
            <stop offset="1" stopColor="#A5F3FC" stopOpacity=".08" />
          </linearGradient>
          <radialGradient id="humanJoint">
            <stop stopColor="#FFFFFF" />
            <stop offset=".35" stopColor="#A5F3FC" />
            <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
          <filter id="humanShadow" x="10" y="8" width="220" height="286" filterUnits="userSpaceOnUse">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        <ellipse cx="120" cy="278" rx="58" ry="9" fill="#38BDF8" opacity=".2" filter="url(#humanShadow)" />
        <g className="human-body-float">
          <g className="human-arm-left">
            <path d="M91 91 C76 99 69 119 63 143 L49 190 C46 199 51 207 59 208 C66 209 71 204 74 196 L91 153 L106 119" fill="url(#humanBody)" stroke="#CFFAFE" strokeOpacity=".75" strokeWidth="2" />
            <path d="M85 104 C76 126 70 150 61 184" stroke="url(#humanHighlight)" strokeWidth="4" strokeLinecap="round" opacity=".75" />
          </g>
          <g className="human-arm-right">
            <path d="M149 91 C164 99 171 119 177 143 L191 190 C194 199 189 207 181 208 C174 209 169 204 166 196 L149 153 L134 119" fill="url(#humanBody)" stroke="#CFFAFE" strokeOpacity=".75" strokeWidth="2" />
            <path d="M155 104 C164 126 170 150 179 184" stroke="url(#humanHighlight)" strokeWidth="4" strokeLinecap="round" opacity=".75" />
          </g>
          <path d="M101 81 C108 74 132 74 139 81 L151 95 C157 102 157 114 153 124 L145 153 C141 168 139 180 139 194 L101 194 C101 180 99 168 95 153 L87 124 C83 114 83 102 89 95 Z" fill="url(#humanBody)" stroke="#D9F9FF" strokeWidth="2" />
          <path d="M105 91 C112 86 128 86 135 91 L141 113 L132 151 L120 163 L108 151 L99 113 Z" fill="url(#humanHighlight)" opacity=".42" />
          <path d="M105 194 C108 211 105 229 99 248 L91 273 C89 280 94 285 102 285 C109 285 113 281 115 274 L125 238 L130 202" fill="url(#humanBody)" stroke="#CFFAFE" strokeOpacity=".8" strokeWidth="2" />
          <path d="M135 194 C132 211 135 229 141 248 L149 273 C151 280 146 285 138 285 C131 285 127 281 125 274 L115 238 L110 202" fill="url(#humanBody)" stroke="#CFFAFE" strokeOpacity=".8" strokeWidth="2" />
          <path d="M108 207 C107 229 100 255 96 272" stroke="url(#humanHighlight)" strokeWidth="4" strokeLinecap="round" opacity=".75" />
          <path d="M132 207 C133 229 140 255 144 272" stroke="url(#humanHighlight)" strokeWidth="4" strokeLinecap="round" opacity=".75" />
          <path d="M105 79 C106 70 134 70 135 79 L132 91 C126 96 114 96 108 91 Z" fill="#7DD3FC" />
          <ellipse cx="120" cy="53" rx="22" ry="27" fill="url(#humanBody)" stroke="#E0FBFF" strokeWidth="2" />
          <path d="M105 43 C111 29 130 27 139 42" stroke="white" strokeOpacity=".65" strokeWidth="3" strokeLinecap="round" />
          <path d="M112 82 L120 100 L128 82" stroke="#E0FBFF" strokeOpacity=".7" strokeWidth="2" />
          <path d="M120 101 L120 185" stroke="#E0FBFF" strokeOpacity=".35" strokeWidth="2" strokeDasharray="4 7" />
          <g className="human-joints">
            <circle cx="63" cy="143" r="12" fill="url(#humanJoint)" />
            <circle cx="177" cy="143" r="12" fill="url(#humanJoint)" />
            <circle cx="120" cy="194" r="13" fill="url(#humanJoint)" />
            <circle cx="99" cy="248" r="10" fill="url(#humanJoint)" />
            <circle cx="141" cy="248" r="10" fill="url(#humanJoint)" />
          </g>
        </g>
      </svg>
      <div className="welcome-data-pulse welcome-data-pulse-one" />
      <div className="welcome-data-pulse welcome-data-pulse-two" />
      <style>{`
        .welcome-human-scene { position: relative; isolation: isolate; perspective: 900px; }
        .welcome-human-glow { position:absolute; inset:18% 12%; border-radius:50%; background:radial-gradient(ellipse,rgba(56,189,248,.28),rgba(99,102,241,.12) 48%,transparent 72%); filter:blur(18px); animation:humanGlow 3.2s ease-in-out infinite; }
        .welcome-human-svg { filter:drop-shadow(0 10px 22px rgba(56,189,248,.24)); animation:humanTurn 7s ease-in-out infinite; }
        .human-body-float { transform-origin:120px 150px; animation:humanFloat 3.6s ease-in-out infinite; }
        .human-arm-left { transform-origin:94px 100px; animation:humanArmLeft 3.6s ease-in-out infinite; }
        .human-arm-right { transform-origin:146px 100px; animation:humanArmRight 3.6s ease-in-out infinite; }
        .human-joints { animation:jointPulse 2s ease-in-out infinite; }
        .welcome-orbit { position:absolute; left:50%; top:48%; border:1px solid rgba(125,211,252,.28); border-radius:50%; transform:translate(-50%,-50%) rotate(-22deg); }
        .welcome-orbit-one { width:190px; height:250px; animation:orbitSpin 13s linear infinite; }
        .welcome-orbit-two { width:230px; height:170px; border-color:rgba(196,181,253,.25); transform:translate(-50%,-50%) rotate(48deg); animation:orbitSpinReverse 16s linear infinite; }
        .welcome-data-pulse { position:absolute; width:7px; height:7px; border-radius:50%; background:#A5F3FC; box-shadow:0 0 16px 5px rgba(56,189,248,.5); }
        .welcome-data-pulse-one { top:25%; left:17%; animation:dataDrift 4s ease-in-out infinite; }
        .welcome-data-pulse-two { right:13%; bottom:23%; animation:dataDrift 4.8s ease-in-out infinite reverse; }
        @keyframes humanFloat { 0%,100% { transform:translateY(2px) rotateY(-5deg); } 50% { transform:translateY(-9px) rotateY(5deg); } }
        @keyframes humanTurn { 0%,100% { transform:rotateY(-7deg) scale(1); } 50% { transform:rotateY(7deg) scale(1.025); } }
        @keyframes humanArmLeft { 0%,12%,100% { transform:rotate(0); } 24%,38% { transform:rotate(-58deg); } 50%,62% { transform:rotate(-24deg); } 76%,88% { transform:rotate(-8deg); } }
        @keyframes humanArmRight { 0%,12%,100% { transform:rotate(0); } 24%,38% { transform:rotate(58deg); } 50%,62% { transform:rotate(24deg); } 70% { transform:rotate(-42deg); } 80% { transform:rotate(48deg); } 90% { transform:rotate(0); } }
        @keyframes humanGlow { 0%,100% { opacity:.65; transform:scale(.92); } 50% { opacity:1; transform:scale(1.08); } }
        @keyframes jointPulse { 0%,100% { opacity:.65; } 50% { opacity:1; } }
        @keyframes orbitSpin { to { transform:translate(-50%,-50%) rotate(338deg); } }
        @keyframes orbitSpinReverse { to { transform:translate(-50%,-50%) rotate(-312deg); } }
        @keyframes dataDrift { 0%,100% { transform:translate(0,0); opacity:.4; } 50% { transform:translate(12px,-16px); opacity:1; } }
        @media (prefers-reduced-motion: reduce) { .welcome-human-svg,.human-body-float,.human-arm-left,.human-arm-right,.human-joints,.welcome-orbit,.welcome-human-glow,.welcome-data-pulse { animation:none !important; } }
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
      else if (nextSession.user.user_metadata?.account_type === 'collaborator') setAccessState('pending-collaborator');
      else setAccessState('owner');
    };

    supabase.auth.getSession().then(({ data }) => resolveAccess(data.session));
    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_IN') pendingCollaboratorLogin.current = true;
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
        <CollaboratorPortal user={mapUser(session)} onClosePreview={() => setShowCollaboratorWelcome(true)} />
        {showCollaboratorWelcome && (
          <div className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-[#071A33] p-5 text-white" role="status" aria-live="polite">
            <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl animate-pulse" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-violet-500/25 blur-3xl animate-pulse" />
            <div className="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(rgba(186,230,253,.7) 1px, transparent 1px)', backgroundSize: '34px 34px' }} />
            <div className="relative mx-auto w-full max-w-lg text-center animate-[fadeInUp_800ms_ease-out_both]">
              <WelcomeHumanFigure />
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
