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

function WelcomePhysioMark() {
  return (
    <div className="welcome-physio-mark relative mx-auto mb-7 grid h-52 w-44 place-items-center" aria-hidden="true">
      <svg className="relative z-10 h-full w-full overflow-visible" viewBox="0 0 180 220" fill="none">
        <defs>
          <linearGradient id="physioGold" x1="90" y1="24" x2="90" y2="194" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FDE68A"/><stop offset=".48" stopColor="#EAB308"/><stop offset="1" stopColor="#CA8A04"/>
          </linearGradient>
          <filter id="physioGlow" x="-50%" y="-30%" width="200%" height="160%">
            <feGaussianBlur stdDeviation="2.8" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>
        <ellipse className="physio-outline" cx="90" cy="108" rx="79" ry="101" stroke="#A87955" strokeWidth="3"/>
        <ellipse className="physio-outline-inner" cx="90" cy="108" rx="73" ry="95" stroke="#D6B59B" strokeWidth="1.5"/>
        <path className="physio-bolt" d="M101 19 L68 91 L91 84 L76 126 L108 113 L88 198 L116 105 L94 112 L111 72 L91 80 Z" fill="url(#physioGold)" stroke="#FDE68A" strokeWidth="1.5" strokeLinejoin="round" filter="url(#physioGlow)"/>
        <path className="physio-snake physio-snake-one" d="M48 52 C32 45 26 55 31 66 C38 82 75 82 112 94 C139 103 137 122 111 130 C84 139 51 128 47 145 C43 161 74 168 101 178 C112 182 110 192 96 199" stroke="#087443" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
        <path className="physio-snake physio-snake-two" d="M132 52 C148 45 154 55 149 66 C142 82 105 82 68 94 C41 103 43 122 69 130 C96 139 129 128 133 145 C137 161 106 168 79 178 C68 182 70 192 84 199" stroke="#087443" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
        <path className="physio-head" d="M29 58 C23 49 31 40 43 42 C51 43 56 47 61 51 C55 57 47 60 38 60 Z M151 58 C157 49 149 40 137 42 C129 43 124 47 119 51 C125 57 133 60 142 60 Z" fill="#087443" stroke="#064E3B" strokeWidth="1.5"/>
        <path className="physio-eye" d="M39 48 L44 49 M141 48 L136 49" stroke="#071A33" strokeWidth="2.2" strokeLinecap="round"/>
        <path className="physio-caption" d="M42 205 Q90 216 138 205" stroke="#D6B59B" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      <style>{'.physio-outline,.physio-outline-inner{stroke-dasharray:570;stroke-dashoffset:570;animation:physioDraw 2.1s ease-out .1s forwards}.physio-outline-inner{animation-delay:.35s}.physio-bolt{stroke-dasharray:360;stroke-dashoffset:360;animation:physioDraw 2.1s ease-out 1.7s forwards}.physio-snake{fill:none;stroke-dasharray:430;stroke-dashoffset:430;animation:physioDraw 3.1s ease-in-out 3.1s forwards}.physio-snake-two{animation-delay:4.1s}.physio-head{opacity:0;animation:physioFade .7s ease-out 6.4s forwards}.physio-eye{opacity:0;animation:physioFade .5s ease-out 6.8s forwards}.physio-caption{stroke-dasharray:120;stroke-dashoffset:120;animation:physioDraw 1s ease-out 7.1s forwards}@keyframes physioDraw{to{stroke-dashoffset:0}}@keyframes physioFade{to{opacity:1}}@media(prefers-reduced-motion:reduce){.physio-outline,.physio-outline-inner,.physio-bolt,.physio-snake,.physio-caption{animation:none!important;stroke-dashoffset:0}.physio-head,.physio-eye{animation:none!important;opacity:1}}'}</style>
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
            <div className="welcome-light-field pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <span className="welcome-light-beam welcome-light-beam-one" />
              <span className="welcome-light-beam welcome-light-beam-two" />
              <span className="welcome-light-beam welcome-light-beam-three" />
              <span className="welcome-light-orb welcome-light-orb-one" />
              <span className="welcome-light-orb welcome-light-orb-two" />
              <span className="welcome-light-floor" />
            </div>
            <div className="relative mx-auto w-full max-w-lg text-center animate-[fadeInUp_800ms_ease-out_both]">
              <WelcomePhysioMark />
              <p className="welcome-brand text-xs font-bold uppercase tracking-[0.32em] text-sky-300">FisioAVApro</p>
              <h1 className="welcome-title mt-4 text-3xl font-bold leading-tight sm:text-4xl">Seja bem-vindo(a), {mapUser(session).fullName}!</h1>
              <p className="welcome-message mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base">Cuidar em equipe faz toda a diferença. Que este espaço fortaleça a colaboração, o conhecimento e o cuidado com cada paciente.</p>
              <style>{`
                .welcome-light-beam { position:absolute; top:-35%; width:clamp(90px,18vw,190px); height:155%; opacity:0; transform-origin:top center; filter:blur(13px); mix-blend-mode:screen; }
                .welcome-light-beam-one { left:12%; background:linear-gradient(180deg,rgba(56,189,248,0),rgba(56,189,248,.28) 38%,rgba(34,211,238,.08) 75%,transparent); clip-path:polygon(42% 0,58% 0,100% 100%,0 100%); animation:welcomeBeamSweep 5.8s ease-in-out .4s both; }
                .welcome-light-beam-two { right:12%; background:linear-gradient(180deg,rgba(167,139,250,0),rgba(167,139,250,.25) 40%,rgba(56,189,248,.08) 78%,transparent); clip-path:polygon(42% 0,58% 0,100% 100%,0 100%); animation:welcomeBeamSweep 6.6s ease-in-out 1.1s both; }
                .welcome-light-beam-three { left:47%; width:clamp(70px,12vw,130px); background:linear-gradient(180deg,rgba(103,232,249,0),rgba(103,232,249,.18) 42%,transparent); clip-path:polygon(46% 0,54% 0,100% 100%,0 100%); animation:welcomeBeamCenter 5s ease-in-out 2s both; }
                .welcome-light-orb { position:absolute; width:clamp(150px,28vw,300px); aspect-ratio:1; border-radius:50%; filter:blur(48px); opacity:0; mix-blend-mode:screen; }
                .welcome-light-orb-one { left:-8%; top:28%; background:rgba(14,165,233,.22); animation:welcomeOrb 6s ease-in-out .3s both; }
                .welcome-light-orb-two { right:-8%; top:22%; background:rgba(139,92,246,.2); animation:welcomeOrb 6.5s ease-in-out 1s both; }
                .welcome-light-floor { position:absolute; left:15%; right:15%; bottom:7%; height:2px; background:linear-gradient(90deg,transparent,rgba(56,189,248,.5),rgba(167,139,250,.5),transparent); box-shadow:0 0 35px 12px rgba(56,189,248,.12); opacity:0; animation:welcomeFloorGlow 4s ease-out 2s both; }
                @keyframes welcomeBeamSweep { 0% { opacity:0; transform:rotate(-17deg) scaleY(.72); } 22% { opacity:.85; } 65% { opacity:.48; transform:rotate(9deg) scaleY(1); } 100% { opacity:0; transform:rotate(17deg) scaleY(1.05); } }
                @keyframes welcomeBeamCenter { 0%,100% { opacity:0; transform:scaleY(.7); } 35% { opacity:.65; } 65% { opacity:.3; transform:scaleY(1); } }
                @keyframes welcomeOrb { 0%,100% { opacity:0; transform:scale(.72); } 35% { opacity:.8; transform:scale(1.12); } 70% { opacity:.35; transform:scale(1); } }
                @keyframes welcomeFloorGlow { 0%,100% { opacity:0; transform:scaleX(.5); } 55% { opacity:1; transform:scaleX(1); } }
                .welcome-brand { opacity: 0; animation: welcomeBrandIn 1s cubic-bezier(.2,.8,.2,1) 1.4s forwards; }
                .welcome-title { opacity: 0; transform: translateY(22px) scale(.98); filter: blur(7px); animation: welcomeTitleIn 1.15s cubic-bezier(.16,1,.3,1) 2.2s forwards; }
                .welcome-message { opacity: 0; clip-path: inset(0 0 100% 0); animation: welcomeMessageIn 1.2s cubic-bezier(.2,.8,.2,1) 3.5s forwards; }
                @keyframes welcomeBrandIn { 0% { opacity:0; letter-spacing:.55em; filter:blur(5px); } 100% { opacity:1; letter-spacing:.32em; filter:blur(0); } }
                @keyframes welcomeTitleIn { to { opacity:1; transform:translateY(0) scale(1); filter:blur(0); } }
                @keyframes welcomeMessageIn { 0% { opacity:0; clip-path:inset(0 0 100% 0); } 100% { opacity:1; clip-path:inset(0 0 0 0); } }
                @media (prefers-reduced-motion: reduce) { .welcome-brand,.welcome-title,.welcome-message { animation:none!important; opacity:1; transform:none; filter:none; clip-path:none; } .welcome-light-beam,.welcome-light-orb,.welcome-light-floor { animation:none!important; opacity:.2; } }
              `}</style>
              <div className="welcome-dna-loader mx-auto mt-7 w-full max-w-xs" role="progressbar" aria-label="Preparando ambiente de trabalho" aria-valuemin={0} aria-valuemax={100}>
                <svg className="welcome-dna-visual mx-auto block w-full overflow-visible" viewBox="0 0 320 104" role="img" aria-label="Dupla hélice digital animada">
                  <defs>
                    <linearGradient id="welcomeDnaCyan" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#67e8f9"/><stop offset="1" stopColor="#0ea5e9"/></linearGradient>
                    <linearGradient id="welcomeDnaViolet" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c4b5fd"/><stop offset="1" stopColor="#818cf8"/></linearGradient>
                    <filter id="welcomeDnaGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
                  </defs>
                  <g className="welcome-dna-rungs" stroke="#7dd3fc" strokeWidth="1.4" opacity=".48">
                    <path d="M24 25 Q160 94 296 25 M24 79 Q160 10 296 79 M48 19 L48 85 M72 28 L72 76 M96 40 L96 64 M120 51 L120 53 M144 57 L144 47 M168 57 L168 47 M192 51 L192 53 M216 40 L216 64 M240 28 L240 76 M264 19 L264 85"/>
                  </g>
                  <path className="welcome-dna-strand welcome-dna-strand-cyan" d="M24 25 C70 2 105 2 160 52 S250 102 296 79" fill="none" stroke="url(#welcomeDnaCyan)" strokeWidth="4" strokeLinecap="round" filter="url(#welcomeDnaGlow)"/>
                  <path className="welcome-dna-strand welcome-dna-strand-violet" d="M24 79 C70 102 105 102 160 52 S250 2 296 25" fill="none" stroke="url(#welcomeDnaViolet)" strokeWidth="4" strokeLinecap="round" filter="url(#welcomeDnaGlow)"/>
                  <circle r="4" fill="#a5f3fc" filter="url(#welcomeDnaGlow)"><animateMotion dur="3.8s" repeatCount="indefinite" path="M24 25 C70 2 105 2 160 52 S250 102 296 79"/></circle>
                  <circle r="3.5" fill="#c4b5fd" filter="url(#welcomeDnaGlow)"><animateMotion dur="4.6s" repeatCount="indefinite" path="M24 79 C70 102 105 102 160 52 S250 2 296 25"/></circle>
                </svg>
                <div className="welcome-dna-track relative mt-1 h-1.5 overflow-hidden rounded-full">
                  <div className="welcome-dna-progress absolute inset-y-0 left-0 w-full origin-left rounded-full"/>
                  <div className="welcome-dna-scan absolute inset-y-0 left-0 w-12"/>
                </div>
                <div className="mt-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.2em] text-sky-200/75">
                  <span>Sincronizando movimento</span>
                  <span className="welcome-dna-status">Preparando módulos</span>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-300">Preparando seu ambiente de trabalho…</p>
              <style>{`
                .welcome-dna-strand { stroke-dasharray:460; stroke-dashoffset:0; animation:welcomeDnaFlow 5s linear infinite; }
                .welcome-dna-strand-violet { animation-direction:reverse; animation-duration:6s; }
                .welcome-dna-rungs { transform-origin:center; animation:welcomeDnaDepth 4s ease-in-out infinite; }
                .welcome-dna-track { background:rgba(148,163,184,.13); border:1px solid rgba(125,211,252,.2); box-shadow:inset 0 0 9px rgba(56,189,248,.12),0 0 16px rgba(56,189,248,.08); }
                .welcome-dna-progress { transform:scaleX(0); background:linear-gradient(90deg,#0ea5e9,#67e8f9 55%,#a78bfa); box-shadow:0 0 12px rgba(103,232,249,.85); animation:welcomeDnaProgress 10s linear forwards; }
                .welcome-dna-scan { opacity:0; background:linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent); filter:blur(2px); animation:welcomeDnaScan 10s linear forwards; }
                .welcome-dna-status { animation:welcomeDnaPulse 1.8s ease-in-out infinite; }
                @keyframes welcomeDnaFlow { to { stroke-dashoffset:-460; } }
                @keyframes welcomeDnaDepth { 0%,100% { opacity:.35; transform:scaleY(.72); } 50% { opacity:.8; transform:scaleY(1); } }
                @keyframes welcomeDnaProgress { from { transform:scaleX(0); } to { transform:scaleX(1); } }
                @keyframes welcomeDnaScan { 0% { left:0;opacity:0; } 4% { opacity:1; } 96% { opacity:1; } 100% { left:calc(100% - 3rem);opacity:0; } }
                @keyframes welcomeDnaPulse { 0%,100% { opacity:.55; } 50% { opacity:1; text-shadow:0 0 8px rgba(103,232,249,.8); } }
                @media(prefers-reduced-motion:reduce) { .welcome-dna-strand,.welcome-dna-rungs,.welcome-dna-progress,.welcome-dna-scan,.welcome-dna-status { animation:none!important; } .welcome-dna-progress { transform:scaleX(1); } .welcome-dna-scan { display:none; } }
              `}</style>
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
