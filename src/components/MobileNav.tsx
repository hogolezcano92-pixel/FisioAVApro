import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  CalendarDays,
  FileText,
  GitCompare,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Share2,
  Stethoscope,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { SPECIALTIES } from '../data/specialties';
import { AuthSessionUser, SpecialtyId } from '../types/clinical';
import { PROFESSIONAL_INFO } from '../utils/calculations';
import { Logo } from './Logo';
import { ActiveRoute } from './Sidebar';

interface MobileNavProps {
  route: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  activeSessionSpecialtyIds: Set<SpecialtyId>;
  patientsCount: number;
  documentsCount: number;
  user: AuthSessionUser;
  onSignOut: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  route,
  onNavigate,
  activeSessionSpecialtyIds,
  patientsCount,
  documentsCount,
  user,
  onSignOut,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [specialtiesExpanded, setSpecialtiesExpanded] = useState(false);

  const navigateAndClose = (target: ActiveRoute) => {
    onNavigate(target);
    setDrawerOpen(false);
  };

  return (
    <>
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-[#0B1F3A] text-white px-4 py-3 border-b border-white/10">
        <button
          type="button"
          onClick={() => navigateAndClose({ type: 'dashboard' })}
          className="text-left focus-visible:outline-blue-400 rounded-md"
        >
          <Logo compact darkSurface />
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 min-h-[40px]"
          aria-label="Abrir menu de navegação"
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-[85vw] max-w-xs flex-col bg-[#0B1F3A] text-white h-[100dvh] max-h-[100dvh] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <div>
                <div className="font-display text-sm font-bold">{PROFESSIONAL_INFO.appName}</div>
                <div className="text-[11px] text-slate-300">{user.crefito || PROFESSIONAL_INFO.crefito}</div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-3 space-y-1 border-b border-white/10">
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'dashboard' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'dashboard' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'patients' })}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'patients' || route.type === 'patient-record'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Users className="h-4 w-4" />
                  Pacientes
                </span>
                <span className="font-mono text-xs">{patientsCount}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'calendar' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'calendar' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <CalendarDays className="h-4 w-4" />
                Agenda
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'patient-portal' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'patient-portal' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Share2 className="h-4 w-4" />
                Área do Paciente
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'assessment', specialtyId: route.type === 'assessment' ? route.specialtyId : 'ortopedia' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'assessment' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Stethoscope className="h-4 w-4" />
                Avaliações
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'evolution' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'evolution' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <ClipboardCheck className="h-4 w-4" />
                Evoluções
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'reassessment' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'reassessment' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <GitCompare className="h-4 w-4" />
                Reavaliações
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'documents' })}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'documents' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3">
                  <FileText className="h-4 w-4" />
                  Documentos
                </span>
                <span className="font-mono text-xs">{documentsCount}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'finance' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'finance' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Wallet className="h-4 w-4" />
                Financeiro
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'library' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'library' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                Escalas e Instrumentos
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose({ type: 'settings' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'settings' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Settings className="h-4 w-4" />
                Configurações
              </button>
            </div>

            {specialtiesExpanded && (
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              <div className="px-2 pb-1 text-xs font-semibold text-slate-400">
                Especialidades Clínicas (22)
              </div>
              {SPECIALTIES.map((spec) => {
                const isActive = route.type === 'assessment' && route.specialtyId === spec.id;
                const hasData = activeSessionSpecialtyIds.has(spec.id);
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => navigateAndClose({ type: 'assessment', specialtyId: spec.id })}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs ${
                      isActive ? 'bg-[#2563EB] text-white font-semibold' : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono opacity-75 mr-1.5">{spec.code}.</span>
                      {spec.name}
                    </span>
                    {hasData && <span className="text-[10px] text-blue-200 ml-2 shrink-0">Ativa</span>}
                  </button>
                );
              })}
            </div>
            )}

            <div className="mt-auto flex shrink-0 flex-col border-t border-white/10 px-3 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onSignOut();
                }}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Encerrar Sessão</span>
              </button>

              <div className="menu-motion-art relative flex h-[158px] min-h-[158px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl px-2 py-2 text-center" aria-hidden="true">
                <div className="menu-motion-glow" />
                <svg className="menu-motion-figure relative z-10 h-[108px] w-full max-w-[190px] shrink-0" viewBox="0 0 240 170" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id="motionBody" x1="75" y1="22" x2="170" y2="150" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#E0F7FF" />
                      <stop offset=".34" stopColor="#67D5F2" />
                      <stop offset=".72" stopColor="#2589C9" />
                      <stop offset="1" stopColor="#15518F" />
                    </linearGradient>
                    <linearGradient id="motionHighlight" x1="90" y1="30" x2="145" y2="112" gradientUnits="userSpaceOnUse">
                      <stop stopColor="white" stopOpacity=".95" />
                      <stop offset="1" stopColor="#8BE7FF" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="motionRing" x1="42" y1="70" x2="205" y2="120" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#67E8F9" stopOpacity="0" />
                      <stop offset=".48" stopColor="#67E8F9" stopOpacity=".8" />
                      <stop offset="1" stopColor="#60A5FA" stopOpacity="0" />
                    </linearGradient>
                    <radialGradient id="motionHead" cx="0" cy="0" r="1" gradientTransform="matrix(15 20 -18 13 111 17)" gradientUnits="userSpaceOnUse">
                      <stop stopColor="white" />
                      <stop offset=".42" stopColor="#A5ECFF" />
                      <stop offset="1" stopColor="#2589C9" />
                    </radialGradient>
                    <filter id="motionShadow" x="48" y="2" width="150" height="168" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
                      <feGaussianBlur stdDeviation="5" />
                    </filter>
                  </defs>
                  <ellipse cx="122" cy="151" rx="53" ry="8" fill="#38BDF8" opacity=".2" filter="url(#motionShadow)" />
                  <ellipse className="menu-motion-orbit" cx="122" cy="92" rx="79" ry="28" stroke="url(#motionRing)" strokeWidth="1.5" transform="rotate(-17 122 92)" />
                  <ellipse cx="122" cy="92" rx="63" ry="20" stroke="#BAF4FF" strokeOpacity=".18" transform="rotate(22 122 92)" />
                  <g className="menu-motion-person">
                    <circle cx="116" cy="19" r="13" fill="url(#motionHead)" />
                    <path d="M105 38C111 34 123 34 130 40L140 72L128 83L123 111L101 111L100 82L87 70L96 45C98 42 101 40 105 38Z" fill="url(#motionBody)" />
                    <path d="M105 40C110 37 117 37 122 40L130 70L119 83L115 108L103 108L106 81L96 68L100 48C101 44 102 42 105 40Z" fill="url(#motionHighlight)" opacity=".55" />
                    <path d="M96 47C85 54 76 65 69 78" stroke="url(#motionBody)" strokeWidth="11" strokeLinecap="round" />
                    <path d="M132 47C145 52 153 62 162 72" stroke="url(#motionBody)" strokeWidth="11" strokeLinecap="round" />
                    <path d="M69 78L58 93" stroke="#55BFEA" strokeWidth="9" strokeLinecap="round" />
                    <path d="M162 72L177 83" stroke="#55BFEA" strokeWidth="9" strokeLinecap="round" />
                    <path d="M105 108C100 122 91 133 83 144" stroke="url(#motionBody)" strokeWidth="13" strokeLinecap="round" />
                    <path d="M123 108C132 119 141 130 151 140" stroke="url(#motionBody)" strokeWidth="13" strokeLinecap="round" />
                    <path d="M83 144L72 151M151 140L164 148" stroke="#65D5F2" strokeWidth="9" strokeLinecap="round" />
                    <path d="M107 44C111 42 116 42 120 44" stroke="white" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round" />
                  </g>
                  <circle className="menu-motion-particle menu-motion-particle-one" cx="48" cy="44" r="3" fill="#A5F3FC" />
                  <circle className="menu-motion-particle menu-motion-particle-two" cx="190" cy="49" r="2.5" fill="#60A5FA" />
                  <circle className="menu-motion-particle menu-motion-particle-three" cx="188" cy="128" r="2" fill="#A5F3FC" />
                </svg>
                <div className="relative z-10 mt-0 shrink-0 pb-1">
                  <p className="text-[11px] leading-tight font-semibold tracking-wide text-cyan-100 whitespace-normal">Movimento que transforma vidas</p>
                  <p className="mt-1 text-[9px] tracking-[0.18em] text-blue-200/60">FISIOAVAPRO</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
