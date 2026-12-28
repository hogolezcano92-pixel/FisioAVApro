import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  ClipboardCheck,
  CalendarDays,
  FileText,
  GitCompare,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Scale,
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
import { NotificationsBell } from './NotificationsBell';
import { ActiveRoute } from './Sidebar';

interface MobileNavProps {
  route: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  activeSessionSpecialtyIds: Set<SpecialtyId>;
  patientsCount: number;
  documentsCount: number;
  user: AuthSessionUser;
  onSignOut: () => void;
  onOpenNotification: (patientId: string) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  route,
  onNavigate,
  activeSessionSpecialtyIds,
  patientsCount,
  documentsCount,
  user,
  onSignOut,
  onOpenNotification,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [specialtiesExpanded, setSpecialtiesExpanded] = useState(false);
  const [compactBar, setCompactBar] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollY.current;

      if (drawerOpen || currentY < 24) setCompactBar(false);
      else if (delta > 7 && currentY > 90) setCompactBar(true);
      else if (delta < -7) setCompactBar(false);

      lastScrollY.current = currentY;
    };

    lastScrollY.current = Math.max(0, window.scrollY);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [drawerOpen]);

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

        <div className="flex items-center gap-2">
          <NotificationsBell onOpenNotification={(item) => onOpenNotification(item.patient_id)} />
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 min-h-[40px]"
            aria-label="Abrir menu de navegação"
          >
            <Menu className="h-4 w-4" />
            <span>Menu</span>
          </button>
        </div>
      </header>


      <nav
        className={`fixed bottom-[max(10px,env(safe-area-inset-bottom))] left-1/2 z-40 flex items-center justify-around rounded-full border border-white/75 bg-white/90 shadow-[0_8px_24px_rgba(15,23,42,0.16)] backdrop-blur-xl transition-all duration-300 ease-out lg:hidden ${
          compactBar
            ? 'w-[min(68%,280px)] -translate-x-1/2 px-1 py-1'
            : 'w-[calc(100%-32px)] max-w-sm -translate-x-1/2 px-1.5 py-1.5'
        }`}
        aria-label="Atalhos principais"
      >
        {[
          { label: 'Início', icon: LayoutDashboard, active: route.type === 'dashboard', target: { type: 'dashboard' } as ActiveRoute },
          { label: 'Pacientes', icon: Users, active: route.type === 'patients' || route.type === 'patient-record', target: { type: 'patients' } as ActiveRoute },
          { label: 'Agenda', icon: CalendarDays, active: route.type === 'calendar', target: { type: 'calendar' } as ActiveRoute },
          { label: 'Evoluções', icon: ClipboardCheck, active: route.type === 'evolution', target: { type: 'evolution' } as ActiveRoute },
          { label: 'Financeiro', icon: Wallet, active: route.type === 'finance', target: { type: 'finance' } as ActiveRoute },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigateAndClose(item.target)}
              aria-current={item.active ? 'page' : undefined}
              aria-label={item.label}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center rounded-full transition-all duration-300 active:scale-95 ${
                compactBar ? 'gap-0 px-0.5 py-1' : 'gap-0.5 px-1 py-1'
              } ${item.active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <span className={`flex items-center justify-center rounded-full transition-all duration-300 ${
                compactBar ? 'h-7 w-8' : 'h-7 w-9'
              } ${item.active ? 'bg-blue-50' : ''}`}>
                <Icon className={compactBar ? "h-[17px] w-[17px]" : "h-[18px] w-[18px]"} strokeWidth={item.active ? 2.5 : 2} />
              </span>
              <span className={`max-w-full truncate text-[9px] leading-none transition-all duration-200 ${
                compactBar ? 'hidden' : item.active ? 'font-bold' : 'font-medium'
              }`}>{item.label}</span>
              {item.active && <span className="absolute -bottom-0.5 h-0.5 w-4 rounded-full bg-blue-600" />}
            </button>
          );
        })}
      </nav>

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
                onClick={() => navigateAndClose({ type: 'archive' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'archive' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Archive className="h-4 w-4" />
                Arquivos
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
              <a
                href="/colaboradores"
                onClick={() => setDrawerOpen(false)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10"
              >
                <Users className="h-4 w-4" />
                Colaboradores
              </a>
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
                onClick={() => navigateAndClose({ type: 'legal-documents' })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  route.type === 'legal-documents' ? 'bg-[#1D4ED8] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Scale className="h-4 w-4" />
                Documentos Jurídicos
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
                <div className="menu-brand-depth" />
                <div className="menu-brand-scene relative z-10 flex h-[108px] w-full items-center justify-center overflow-hidden">
                  <span className="menu-brand-particle menu-brand-particle-a" />
                  <span className="menu-brand-particle menu-brand-particle-b" />
                  <span className="menu-brand-particle menu-brand-particle-c" />
                  <span className="menu-brand-particle menu-brand-particle-d" />
                  <div className="menu-brand-wordmark">
                    <span className="menu-brand-main">MATRIX<span className="menu-brand-accent">HEALTH</span></span>
                    <span className="menu-brand-reflection">MATRIX HEALTH</span>
                  </div>
                </div>
                <div className="relative z-10 mt-0 shrink-0 pb-1">
                  <p className="text-[11px] leading-tight font-semibold tracking-wide text-cyan-100 whitespace-normal">A evolução da fisioterapia</p>
                  <p className="mt-1 text-[9px] tracking-[0.18em] text-blue-200/60">TECNOLOGIA • SAÚDE • MOVIMENTO</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
