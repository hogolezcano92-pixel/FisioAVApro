import React, { useState } from 'react';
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
