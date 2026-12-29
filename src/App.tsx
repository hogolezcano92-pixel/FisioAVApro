import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { AssessmentWorkspace } from './components/AssessmentWorkspace';
import { AuthGate } from './components/AuthGate';
import { PasswordRecoveryPage } from './components/PasswordRecoveryPage';
import { ConfirmModal } from './components/ConfirmModal';
import { Dashboard } from './components/Dashboard';
import { NotificationsBell } from './components/NotificationsBell';
import { CalendarView } from './components/CalendarView';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { DocumentsHubView } from './components/DocumentsHubView';
import { LegalDocumentsView } from './components/LegalDocumentsView';
import { EvolutionView } from './components/EvolutionView';
import { FinancialView } from './components/FinancialView';
import { InstrumentsLibraryView } from './components/InstrumentsLibraryView';
import { MobileNav } from './components/MobileNav';
import { PatientRecordView } from './components/PatientRecordView';
import { ArchiveView, PatientsView } from './components/PatientsView';
import { PatientPortalManagement } from './components/PatientPortalManagement';
import { ReassessmentView } from './components/ReassessmentView';
import { SettingsView } from './components/SettingsView';
import { ActiveRoute, Sidebar } from './components/Sidebar';
import { INSTRUMENTS_BY_ID } from './data/scalesAndTests';
import { SPECIALTIES, SPECIALTIES_BY_ID } from './data/specialties';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  archiveClinicalPdf,
  ClinicalStoreSnapshot,
  deleteAppointment,
  deleteFinancialExpense,
  deleteAssessmentRecord,
  deleteClinicalDocument,
  deleteEvolutionRecord,
  deletePatient,
  deleteReassessmentRecord,
  deleteTreatmentPlan,
  getActiveSessionUser,
  getDocumentAccessUrl,
  loadClinicalSnapshot,
  saveAppointment,
  saveFinancialExpense,
  saveFinancialSessionEntry,
  linkAppointmentToSessionPackage,
  createSessionPackage,
  cancelSessionPackage,
  markSessionPackageRefunded,
  markSessionPackagePaid,
  savePatientExerciseLog,
  savePatientExercisePrescription,
  saveAssessmentRecord,
  saveEvolutionRecord,
  savePatient,
  saveReassessmentRecord,
  saveTreatmentPlan,
  signOutClinicalSession,
} from './services/clinicalRepository';
import {
  AssessmentRecord,
  AssessmentStepId,
  AuthSessionUser,
  ClinicalDocumentRecord,
  ClinicalDocumentType,
  DailyEvolutionRecord,
  PatientRecord,
  ReassessmentComparisonItem,
  ReassessmentRecord,
  SpecialtyId,
  TreatmentStatus,
} from './types/clinical';
import { createNewAssessment, formatDatePtBr, generateUuid } from './utils/calculations';

function createInitialAssessmentsMap(): Record<SpecialtyId, AssessmentRecord> {
  const map = {} as Record<SpecialtyId, AssessmentRecord>;
  SPECIALTIES.forEach((s) => {
    map[s.id] = createNewAssessment(s.id);
  });
  return map;
}

function createInitialReassessment(patient?: PatientRecord): ReassessmentRecord {
  const today = new Date().toISOString().split('T')[0];
  return {
    id: generateUuid(),
    patientId: patient?.id,
    linkedAssessmentId: null,
    specialtyId: 'ortopedia',
    patientName: patient?.fullName ?? '',
    evaluationDate: today,
    initialDate: '',
    clinicalEvolutionSummary: '',
    painInitialEva: '',
    painCurrentEva: '',
    romComparisonNotes: '',
    strengthComparisonNotes: '',
    balanceComparisonNotes: '',
    functionalityComparisonNotes: '',
    comparisons: [
      {
        id: 'cmp-1',
        domain: 'Dor',
        parameter: 'EVA / END',
        initialValue: '',
        currentValue: '',
        deltaNotes: '',
      },
    ],
    achievedGoals: '',
    pendingGoals: '',
    newKineticDiagnosis: '',
    newTreatmentPlan: '',
    observations: '',
  };
}

function createInitialEvolution(patient?: PatientRecord): DailyEvolutionRecord {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const hhmm = now.toTimeString().slice(0, 5);
  return {
    id: generateUuid(),
    patientId: patient?.id,
    patientName: patient?.fullName ?? '',
    specialtyId: 'ortopedia',
    date: today,
    time: hhmm,
    reportedComplaint: '',
    initialClinicalCondition: '',
    vitalSignsBefore: '',
    vitalSignsAfter: '',
    proceduresPerformed: '',
    exercises: [
      { id: 'ex-1', exercise: '', sets: '', reps: '', timeOrLoad: '', intensity: '' },
    ],
    resourcesUsed: '',
    patientResponse: '',
    intercurrences: '',
    endingCondition: '',
    guidance: '',
    observations: '',
  };
}

type ConfirmAction =
  | { type: 'assessment'; specialtyId: SpecialtyId }
  | { type: 'reassessment' }
  | { type: 'evolution' }
  | { type: 'all' }
  | { type: 'delete-patient'; patient: PatientRecord }
  | {
      type: 'delete-record';
      kind:
        | 'assessment'
        | 'evolution'
        | 'reassessment'
        | 'document'
        | 'treatment_plan'
        | 'appointment';
      id: string;
      label: string;
    }
  | null;

interface ToastBanner {
  id: number;
  kind: 'success' | 'error';
  message: string;
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(isSupabaseConfigured);
  const [showWelcome, setShowWelcome] = useState(false);
  const [welcomeAnimationKey, setWelcomeAnimationKey] = useState(0);
  const [snapshot, setSnapshot] = useState<ClinicalStoreSnapshot>({
    patients: [],
    assessments: [],
    evolutions: [],
    reassessments: [],
    documents: [],
    treatmentPlans: [],
    appointments: [],
    sessionFinances: [],
    sessionPackages: [],
    sessionPackageAppointments: [],
    expenses: [],
    exercisePrescriptions: [],
    exerciseLogs: [],
  });

  const [route, setRoute] = useState<ActiveRoute>(() => {
    // Ao voltar do visualizador externo de PDF no celular, restaura a tela
    // financeira que originou o relatório, sem interferir na navegação normal.
    try {
      const returnAt = Number(window.sessionStorage.getItem('fisioava:return-to-finance-after-pdf') || 0);
      window.sessionStorage.removeItem('fisioava:return-to-finance-after-pdf');
      return returnAt > 0 && Date.now() - returnAt < 10 * 60 * 1000
        ? { type: 'finance' }
        : { type: 'dashboard' };
    } catch {
      return { type: 'dashboard' };
    }
  });
  const [portalPatientFocus, setPortalPatientFocus] = useState<string | undefined>(undefined);

  useLayoutEffect(() => {
    if (route.type === 'patient-record') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [route]);

  // A animação é disparada exclusivamente pelo fluxo explícito de autenticação.
  // Restaurar sessão, navegar ou fechar modais/relatórios não deve reexibi-la.
  const [workspaceInitialStep, setWorkspaceInitialStep] = useState<AssessmentStepId>('identificacao');
  const [assessments, setAssessments] = useState<Record<SpecialtyId, AssessmentRecord>>(
    createInitialAssessmentsMap
  );
  const [activeSpecialtyIds, setActiveSpecialtyIds] = useState<SpecialtyId[]>([]);
  const [reassessment, setReassessment] = useState<ReassessmentRecord>(() =>
    createInitialReassessment()
  );
  const [evolution, setEvolution] = useState<DailyEvolutionRecord>(() => createInitialEvolution());
  const [pendingAppointmentId, setPendingAppointmentId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmAction>(null);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const [previewState, setPreviewState] = useState<{
    doc: ClinicalDocumentRecord;
    url: string;
    isObjectUrl: boolean;
  } | null>(null);

  const notify = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ id: Date.now(), kind, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshSnapshot = useCallback(
    async (user: AuthSessionUser) => {
      try {
        const next = await loadClinicalSnapshot(user);
        setSnapshot(next);
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Erro ao carregar dados clínicos.');
      }
    },
    [notify]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setCheckingAuth(false);
      return;
    }
    let mounted = true;
    getActiveSessionUser()
      .then((user) => {
        if (!mounted) return;
        setAuthUser(user);
        if (user) void refreshSnapshot(user);
      })
      .finally(() => {
        if (mounted) setCheckingAuth(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setAuthUser(null);
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [refreshSnapshot]);

  useEffect(() => {
    if (!showWelcome) return;
    const timeout = window.setTimeout(() => setShowWelcome(false), 5000);
    return () => window.clearTimeout(timeout);
  }, [showWelcome]);

  const handleAuthenticated = async (user: AuthSessionUser) => {
    // Esta função só é chamada após o envio bem-sucedido do formulário de login.
    setWelcomeAnimationKey((current) => current + 1);
    setShowWelcome(true);
    setAuthUser(user);
    await refreshSnapshot(user);
  };

  const handleSignOut = async () => {
    setShowWelcome(false);
    await signOutClinicalSession(authUser);
    setAuthUser(null);
    setSnapshot({
      patients: [],
      assessments: [],
      evolutions: [],
      reassessments: [],
      documents: [],
      treatmentPlans: [],
      appointments: [],
      sessionFinances: [],
      sessionPackages: [],
      sessionPackageAppointments: [],
      expenses: [],
      exercisePrescriptions: [],
      exerciseLogs: [],
    });
    setAssessments(createInitialAssessmentsMap());
    setActiveSpecialtyIds([]);
    setReassessment(createInitialReassessment());
    setEvolution(createInitialEvolution());
    setPendingAppointmentId(null);
    setRoute({ type: 'dashboard' });
  };

  const activeSet = useMemo(() => new Set(activeSpecialtyIds), [activeSpecialtyIds]);

  const activeSnapshot = useMemo(() => {
    const patients = snapshot.patients.filter((patient) => !patient.archivedAt);
    const patientIds = new Set(patients.map((patient) => patient.id));
    const packages = snapshot.sessionPackages.filter((item) => patientIds.has(item.patientId));
    const packageIds = new Set(packages.map((item) => item.id));
    return {
      ...snapshot,
      patients,
      assessments: snapshot.assessments.filter((item) => !!item.patientId && patientIds.has(item.patientId)),
      evolutions: snapshot.evolutions.filter((item) => !!item.patientId && patientIds.has(item.patientId)),
      reassessments: snapshot.reassessments.filter((item) => !!item.patientId && patientIds.has(item.patientId)),
      documents: snapshot.documents.filter((item) => patientIds.has(item.patientId)),
      treatmentPlans: snapshot.treatmentPlans.filter((item) => patientIds.has(item.patientId)),
      appointments: snapshot.appointments.filter((item) => patientIds.has(item.patientId)),
      sessionFinances: snapshot.sessionFinances.filter((item) => patientIds.has(item.patientId)),
      sessionPackages: packages,
      sessionPackageAppointments: snapshot.sessionPackageAppointments.filter((item) => packageIds.has(item.packageId)),
      exercisePrescriptions: snapshot.exercisePrescriptions.filter((item) => patientIds.has(item.patientId)),
      exerciseLogs: snapshot.exerciseLogs.filter((item) => patientIds.has(item.patientId)),
    };
  }, [snapshot]);

  const sessionAssessmentsList = useMemo(
    () => activeSpecialtyIds.map((id) => assessments[id]).filter(Boolean),
    [activeSpecialtyIds, assessments]
  );

  const openSpecialty = (
    specialtyId: SpecialtyId,
    initialStep: AssessmentStepId = 'identificacao'
  ) => {
    setWorkspaceInitialStep(initialStep);
    setActiveSpecialtyIds((prev) => (prev.includes(specialtyId) ? prev : [...prev, specialtyId]));
    setRoute({ type: 'assessment', specialtyId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (nextRoute: ActiveRoute) => {
    if (nextRoute.type === 'assessment') {
      openSpecialty(nextRoute.specialtyId, 'identificacao');
      return;
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateAssessment = (updated: AssessmentRecord) => {
    setAssessments((prev) => ({ ...prev, [updated.specialtyId]: updated }));
    setActiveSpecialtyIds((prev) =>
      prev.includes(updated.specialtyId) ? prev : [...prev, updated.specialtyId]
    );
  };

  const handleImportAssessmentToReassessment = (source: AssessmentRecord) => {
    const compRows: ReassessmentComparisonItem[] = [];

    if (source.pain.evaScore !== null) {
      compRows.push({
        id: `cmp-pain-${Date.now()}`,
        domain: 'Dor',
        parameter: 'Escala EVA',
        initialValue: `${source.pain.evaScore}/10`,
        currentValue: '',
        deltaNotes: '',
      });
    }

    source.goniometry
      .filter((g) => g.status === 'avaliado' && (g.activeRight || g.activeLeft))
      .slice(0, 6)
      .forEach((g, idx) => {
        compRows.push({
          id: `cmp-gonio-${idx}-${Date.now()}`,
          domain: 'Amplitude de Movimento',
          parameter: `${g.joint} — ${g.movement}`,
          initialValue: `D: ${g.activeRight || '-'} / E: ${g.activeLeft || '-'}`,
          currentValue: '',
          deltaNotes: '',
        });
      });

    Object.values(source.scales)
      .filter((s) => s.status === 'avaliado' && s.score)
      .forEach((s, idx) => {
        compRows.push({
          id: `cmp-scale-${idx}-${Date.now()}`,
          domain: 'Escala / Teste',
          parameter: INSTRUMENTS_BY_ID[s.scaleId]?.name || s.scaleId,
          initialValue: s.score,
          currentValue: '',
          deltaNotes: '',
        });
      });

    if (compRows.length === 0) {
      compRows.push({
        id: `cmp-default-${Date.now()}`,
        domain: 'Funcionalidade',
        parameter: 'Parâmetro funcional principal',
        initialValue: '',
        currentValue: '',
        deltaNotes: '',
      });
    }

    const linkedPatient = snapshot.patients.find((p) => p.id === source.patientId);
    setReassessment({
      ...createInitialReassessment(linkedPatient),
      patientId: source.patientId,
      linkedAssessmentId: source.id,
      specialtyId: source.specialtyId,
      patientName: source.identification.fullName || linkedPatient?.fullName || '',
      initialDate: source.identification.evaluationDate,
      painInitialEva: source.pain.evaScore !== null ? String(source.pain.evaScore) : '',
      comparisons: compRows,
      pendingGoals: [
        source.synthesis.shortTermGoals,
        source.synthesis.mediumTermGoals,
        source.synthesis.longTermGoals,
      ]
        .filter(Boolean)
        .join('\n'),
    });
    setRoute({ type: 'reassessment' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ==================== REPOSITORY HANDLERS ====================

  const handleSaveAssessmentToRecord = async (record: AssessmentRecord) => {
    if (!authUser) return;
    try {
      const savedAssessment = await saveAssessmentRecord(authUser, record);
      const evaluationValue = Number(savedAssessment.evaluationValue ?? 0);

      if (savedAssessment.patientId && Number.isFinite(evaluationValue) && evaluationValue > 0) {
        const existingFinance = snapshot.sessionFinances.find(
          (item) => item.assessmentId === savedAssessment.id
        );
        try {
          await saveFinancialSessionEntry(authUser, {
            id: existingFinance?.id,
            patientId: savedAssessment.patientId,
            appointmentId: null,
            assessmentId: savedAssessment.id,
            sessionDate: savedAssessment.identification.evaluationDate || new Date().toISOString().slice(0, 10),
            sessionTime: '',
            sessionValue: evaluationValue,
            paymentStatus: existingFinance?.paymentStatus ?? 'pendente',
            paymentMethod: existingFinance?.paymentMethod ?? null,
            paymentReceivedAt: existingFinance?.paymentReceivedAt ?? null,
          });
        } catch (financeError) {
          await refreshSnapshot(authUser);
          notify(
            'error',
            `Avaliação salva no prontuário, mas não foi possível lançar no Financeiro: ${financeError instanceof Error ? financeError.message : 'erro desconhecido'}`
          );
          return;
        }
      }

      await refreshSnapshot(authUser);
      notify(
        'success',
        evaluationValue > 0
          ? 'Avaliação salva e valor lançado no Financeiro como A receber.'
          : 'Avaliação salva no prontuário do paciente.'
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao salvar avaliação.');
    }
  };

  const handleImportClinicalDocument = async (params: {
    patientId: string;
    documentType: ClinicalDocumentType;
    title: string;
    specialtyId: SpecialtyId;
    documentDate: string;
    blob: Blob;
    fileName: string;
  }) => {
    if (!authUser) throw new Error('Faça login para importar um documento.');
    await archiveClinicalPdf(authUser, {
      patientId: params.patientId,
      documentType: params.documentType,
      title: params.title,
      specialtyId: params.specialtyId,
      documentDate: params.documentDate,
      blob: params.blob,
      fileName: params.fileName,
    });
    await refreshSnapshot(authUser);
    notify('success', 'Documento PDF arquivado e vinculado ao prontuário, sem criar avaliação.');
  };

  const handleImportAssessmentPdf = async (assessment: AssessmentRecord, file: File) => {
    if (!authUser) throw new Error('Faça login para importar uma avaliação.');
    const saved = await saveAssessmentRecord(authUser, {
      ...assessment,
      patientId: assessment.patientId,
    });
    try {
      await archiveClinicalPdf(authUser, {
        patientId: assessment.patientId || '',
        relatedRecordId: saved.id,
        documentType: 'avaliacao_inicial',
        title: `Avaliação importada — ${SPECIALTIES_BY_ID[assessment.specialtyId]?.name || 'Fisioterapia'}`,
        specialtyId: assessment.specialtyId,
        documentDate: assessment.identification.evaluationDate,
        blob: file,
        fileName: file.name,
      });
    } catch (error) {
      await refreshSnapshot(authUser);
      notify('error', `A avaliação foi salva, mas o PDF original não foi arquivado: ${error instanceof Error ? error.message : 'erro desconhecido'}`);
      return;
    }
    await refreshSnapshot(authUser);
    notify('success', 'Avaliação importada, salva e vinculada ao prontuário. O PDF original foi arquivado.');
  };

  const handleArchivePdfParams = async (params: {
    patientId: string;
    relatedRecordId?: string | null;
    documentType: ClinicalDocumentType;
    title: string;
    specialtyId?: SpecialtyId | null;
    documentDate: string;
    blob: Blob;
    fileName: string;
  }) => {
    if (!authUser) return;
    try {
      const savedDoc = await archiveClinicalPdf(authUser, params);

      // Se o atendimento/evolução já foi liberado ao paciente, libera também o PDF vinculado.
      if (params.relatedRecordId && supabase) {
        const [appointmentShare, evolutionShare, documentShare] = await Promise.all([
          supabase.from('patient_portal_shares').select('record_id').eq('patient_id', params.patientId).eq('record_type', 'appointment').eq('record_id', params.relatedRecordId).maybeSingle(),
          supabase.from('patient_portal_shares').select('record_id').eq('patient_id', params.patientId).eq('record_type', 'evolution').eq('record_id', params.relatedRecordId).maybeSingle(),
          supabase.from('patient_portal_shares').select('record_id').eq('patient_id', params.patientId).eq('record_type', 'document').eq('record_id', savedDoc.id).maybeSingle(),
        ]);
        if (appointmentShare.error) throw appointmentShare.error;
        if (evolutionShare.error) throw evolutionShare.error;
        if (documentShare.error) throw documentShare.error;
        if ((appointmentShare.data || evolutionShare.data) && !documentShare.data) {
          const { error: shareError } = await supabase.from('patient_portal_shares').insert({
            patient_id: params.patientId,
            professional_user_id: authUser.id,
            record_type: 'document',
            record_id: savedDoc.id,
          });
          if (shareError) throw shareError;
        }
      }

      await refreshSnapshot(authUser);
      notify(
        'success',
        `PDF arquivado automaticamente no prontuário (${savedDoc.title} — v${savedDoc.version}).`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Falha ao arquivar documento PDF.');
    }
  };

  const handleStartScheduledAppointment = (appointment: import('./types/clinical').AppointmentRecord) => {
    const patient = snapshot.patients.find((item) => item.id === appointment.patientId);
    if (!patient) {
      notify('error', 'O paciente vinculado a este agendamento não foi encontrado.');
      return;
    }
    setEvolution({
      ...createInitialEvolution(patient),
      specialtyId: appointment.specialtyId,
      date: appointment.scheduledDate,
      time: appointment.scheduledTime,
    });
    setPendingAppointmentId(appointment.id);
    setRoute({ type: 'evolution' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveEvolutionToRecord = async (evo: DailyEvolutionRecord) => {
    if (!authUser) return;
    try {
      const saved = await saveEvolutionRecord(authUser, evo);
      setEvolution(saved);
      let linkedAppointment = pendingAppointmentId
        ? snapshot.appointments.find((item) => item.id === pendingAppointmentId)
        : snapshot.appointments.find((item) => item.patientId === saved.patientId && item.scheduledDate === saved.date && item.scheduledTime === saved.time);

      if (pendingAppointmentId && !linkedAppointment) {
        notify('error', 'A evolução foi salva, mas o agendamento vinculado não foi localizado.');
        return;
      }

      if (linkedAppointment) {
        linkedAppointment = await saveAppointment(authUser, {
          ...linkedAppointment,
          status: 'realizado',
          sessionValue: saved.sessionValue != null && saved.sessionValue > 0 ? saved.sessionValue : linkedAppointment.sessionValue,
        });
        setPendingAppointmentId(null);
      } else if (saved.sessionValue != null && saved.sessionValue > 0) {
        const now = new Date().toISOString();
        linkedAppointment = await saveAppointment(authUser, {
          id: generateUuid(),
          appointmentType: 'sessao',
          patientId: saved.patientId!,
          specialtyId: saved.specialtyId,
          scheduledDate: saved.date,
          scheduledTime: saved.time,
          durationMinutes: 50,
          attendanceMode: 'Consultório / Clínica',
          status: 'realizado',
          notes: 'Atendimento originado pela Evolução Fisioterapêutica por Sessão.',
          sessionValue: saved.sessionValue,
          createdAt: now,
          updatedAt: now,
        });
      }

      const appointmentUsesPackage = Boolean(linkedAppointment && snapshot.sessionPackageAppointments.some((link) => link.appointmentId === linkedAppointment!.id));
      if (saved.sessionValue != null && saved.sessionValue > 0 && linkedAppointment && !appointmentUsesPackage) {
        const existingFinance = snapshot.sessionFinances.find((item) => item.appointmentId === linkedAppointment!.id);
        await saveFinancialSessionEntry(authUser, {
          id: existingFinance?.id,
          patientId: saved.patientId!,
          appointmentId: linkedAppointment.id,
          sessionDate: saved.date,
          sessionTime: saved.time,
          sessionValue: saved.sessionValue,
          paymentStatus: existingFinance?.paymentStatus ?? 'pendente',
          paymentMethod: existingFinance?.paymentMethod ?? null,
          paymentReceivedAt: existingFinance?.paymentReceivedAt ?? null,
        });
      }

      await refreshSnapshot(authUser);
      notify('success', appointmentUsesPackage
        ? 'Evolução salva e sessão descontada do pacote, sem gerar nova receita.'
        : saved.sessionValue != null && saved.sessionValue > 0
          ? 'Evolução salva e valor da sessão lançado no Financeiro.'
          : 'Evolução cronológica registrada no prontuário.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao salvar evolução ou atualizar agendamento.');
    }
  };

  const handleSaveReassessmentToRecord = async (reav: ReassessmentRecord) => {
    if (!authUser) return;
    try {
      const saved = await saveReassessmentRecord(authUser, reav);
      setReassessment(saved);
      await refreshSnapshot(authUser);
      notify('success', 'Reavaliação registrada no prontuário.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Erro ao salvar reavaliação.');
    }
  };

  const handlePreviewOrPrintDocument = async (doc: ClinicalDocumentRecord) => {
    if (!authUser) return;
    try {
      const access = await getDocumentAccessUrl(authUser, doc);
      setPreviewState({ doc, url: access.url, isObjectUrl: access.isObjectUrl });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Não foi possível abrir o PDF.');
    }
  };

  const handleDownloadDocument = async (doc: ClinicalDocumentRecord) => {
    if (!authUser) return;
    try {
      const access = await getDocumentAccessUrl(authUser, doc);
      const a = document.createElement('a');
      a.href = access.url;
      a.download = doc.fileName;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (access.isObjectUrl) {
        setTimeout(() => URL.revokeObjectURL(access.url), 1000);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Não foi possível baixar o PDF.');
    }
  };

  const executeConfirmAction = async () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.type === 'assessment') {
      const sId = pendingConfirm.specialtyId;
      setAssessments((prev) => ({ ...prev, [sId]: createNewAssessment(sId) }));
      setActiveSpecialtyIds((prev) => prev.filter((id) => id !== sId));
    } else if (pendingConfirm.type === 'reassessment') {
      setReassessment(createInitialReassessment());
    } else if (pendingConfirm.type === 'evolution') {
      setEvolution(createInitialEvolution());
    } else if (pendingConfirm.type === 'all') {
      setAssessments(createInitialAssessmentsMap());
      setActiveSpecialtyIds([]);
      setReassessment(createInitialReassessment());
      setEvolution(createInitialEvolution());
      setRoute({ type: 'dashboard' });
    } else if (pendingConfirm.type === 'delete-patient' && authUser) {
      try {
        const deletionResult = await deletePatient(authUser, pendingConfirm.patient.id);
        await refreshSnapshot(authUser);
        if (
          route.type === 'patient-record' &&
          route.patientId === pendingConfirm.patient.id
        ) {
          setRoute({ type: 'patients' });
        }
        notify(
          deletionResult.storageCleanupPending ? 'error' : 'success',
          deletionResult.storageCleanupPending
            ? `Paciente ${pendingConfirm.patient.fullName} excluído. Alguns arquivos privados não puderam ser removidos do Storage e precisam de limpeza técnica; os registros e vínculos do prontuário já foram removidos.`
            : `Paciente ${pendingConfirm.patient.fullName} removido com segurança.`
        );
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Erro ao excluir paciente.');
      }
    } else if (pendingConfirm.type === 'delete-record' && authUser) {
      try {
        const { kind, id } = pendingConfirm;
        if (kind === 'assessment') await deleteAssessmentRecord(authUser, id);
        else if (kind === 'evolution') await deleteEvolutionRecord(authUser, id);
        else if (kind === 'reassessment') await deleteReassessmentRecord(authUser, id);
        else if (kind === 'treatment_plan') await deleteTreatmentPlan(authUser, id);
        else if (kind === 'appointment') await deleteAppointment(authUser, id);
        else if (kind === 'document') {
          const targetDoc = snapshot.documents.find((d) => d.id === id);
          if (targetDoc) await deleteClinicalDocument(authUser, targetDoc);
        }
        await refreshSnapshot(authUser);
        notify('success', 'Registro excluído do prontuário.');
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Erro ao excluir registro.');
      }
    }
    setPendingConfirm(null);
  };

  const confirmModalCopy = (() => {
    if (!pendingConfirm) return { title: '', description: '', confirmLabel: 'Confirmar' };
    if (pendingConfirm.type === 'assessment') {
      const name = SPECIALTIES_BY_ID[pendingConfirm.specialtyId].name;
      return {
        title: `Limpar ficha de ${name}?`,
        description:
          'Os dados preenchidos neste formulário em edição serão limpos. Avaliações já salvas no prontuário do paciente permanecem preservadas.',
        confirmLabel: 'Confirmar limpeza',
      };
    }
    if (pendingConfirm.type === 'reassessment') {
      return {
        title: 'Limpar rascunho da reavaliação?',
        description: 'Os campos atuais desta tela serão limpos.',
        confirmLabel: 'Confirmar limpeza',
      };
    }
    if (pendingConfirm.type === 'evolution') {
      return {
        title: 'Limpar rascunho da evolução?',
        description: 'Os campos atuais desta tela serão limpos.',
        confirmLabel: 'Confirmar limpeza',
      };
    }
    if (pendingConfirm.type === 'all') {
      return {
        title: 'Limpar formulários em edição?',
        description:
          'Os formulários abertos nesta sessão serão reiniciados. Os prontuários já salvos não serão apagados.',
        confirmLabel: 'Confirmar limpeza',
      };
    }
    if (pendingConfirm.type === 'delete-patient') {
      const pid = pendingConfirm.patient.id;
      const linkedCount =
        snapshot.assessments.filter((a) => a.patientId === pid).length +
        snapshot.evolutions.filter((e) => e.patientId === pid).length +
        snapshot.reassessments.filter((r) => r.patientId === pid).length +
        snapshot.documents.filter((d) => d.patientId === pid).length;
      return {
        title: `Excluir paciente ${pendingConfirm.patient.fullName}?`,
        description:
          linkedCount > 0
            ? `Atenção: existem ${linkedCount} registro(s) vinculados (avaliações, evoluções, reavaliações ou PDFs) neste prontuário. A exclusão removerá permanentemente o paciente e todos os seus documentos vinculados.`
            : 'Deseja excluir permanentemente o cadastro deste paciente? Esta ação não pode ser desfeita.',
        confirmLabel: 'Excluir permanentemente',
      };
    }
    return {
      title: `Excluir ${pendingConfirm.label}?`,
      description: 'Esta ação removerá permanentemente o registro do prontuário e não pode ser desfeita.',
      confirmLabel: 'Excluir registro',
    };
  })();

  if (new URLSearchParams(window.location.search).get('recovery') === '1') {
    return <PasswordRecoveryPage accountType="professional" />;
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Verificando sessão clínica segura...
      </div>
    );
  }

  if (!authUser) {
    return <AuthGate onAuthenticated={handleAuthenticated} />;
  }

  const activePatientRecord =
    route.type === 'patient-record'
      ? snapshot.patients.find((p) => p.id === route.patientId) ?? null
      : null;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {showWelcome && (
        <div key={welcomeAnimationKey} className="auth-welcome-overlay" role="status" aria-live="polite" aria-label="Bem-vindo ao Fisio Health">
          <div className="auth-welcome-glow auth-welcome-glow-one" />
          <div className="auth-welcome-glow auth-welcome-glow-two" />
          <div className="auth-welcome-content">
            <div className="auth-welcome-orbit" aria-hidden="true">
              <span className="auth-welcome-orbit-dot" />
            </div>
            <div className="auth-welcome-wordmark">FISIO<span>HEALTH</span></div>
            <div className="auth-welcome-rule" />
            <p className="auth-welcome-tagline">A EVOLUÇÃO DA FISIOTERAPIA</p>
            <p className="auth-welcome-caption">Tecnologia • Saúde • Movimento</p>
          </div>
        </div>
      )}
      <Sidebar
        route={route}
        onNavigate={handleNavigate}
        sessionAssessmentsCount={activeSpecialtyIds.length}
        activeSessionSpecialtyIds={activeSet}
        patientsCount={activeSnapshot.patients.length}
        documentsCount={activeSnapshot.documents.length}
        user={authUser}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <MobileNav
          route={route}
          onNavigate={handleNavigate}
          activeSessionSpecialtyIds={activeSet}
          patientsCount={activeSnapshot.patients.length}
          documentsCount={activeSnapshot.documents.length}
          user={authUser}
          onSignOut={handleSignOut}
          onOpenNotification={(patientId) => { setPortalPatientFocus(patientId); handleNavigate({ type: 'patient-portal' }); }}
        />
        <main className="flex-1 pb-28 lg:pb-12">
          {route.type === 'dashboard' && (
            <Dashboard
              assessments={assessments}
              activeSpecialtyIds={activeSpecialtyIds}
              savedAssessments={activeSnapshot.assessments}
              onOpenSavedAssessment={(asm) => {
                setAssessments((prev) => ({ ...prev, [asm.specialtyId]: asm }));
                setActiveSpecialtyIds((prev) =>
                  prev.includes(asm.specialtyId) ? prev : [...prev, asm.specialtyId]
                );
                setWorkspaceInitialStep('identificacao');
                setRoute({ type: 'assessment', specialtyId: asm.specialtyId });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              patientsCount={activeSnapshot.patients.length}
              documentsCount={activeSnapshot.documents.length}
              evolutionsCount={activeSnapshot.evolutions.length}
              appointments={activeSnapshot.appointments}
              patients={activeSnapshot.patients}
              evolutions={activeSnapshot.evolutions}
              onOpenSpecialty={(id, initialStep) => openSpecialty(id, initialStep)}
              onNavigate={handleNavigate}
              onStartAppointment={handleStartScheduledAppointment}
              onRequestClearAssessment={(specialtyId) =>
                setPendingConfirm({ type: 'assessment', specialtyId })
              }
              onRequestClearAll={() => setPendingConfirm({ type: 'all' })}
            />
          )}

          {route.type === 'calendar' && (
            <CalendarView
              patients={activeSnapshot.patients}
              appointments={activeSnapshot.appointments}
              onSaveAppointment={async (appt) => {
                const saved = await saveAppointment(authUser, appt);
                await refreshSnapshot(authUser);
                notify('success', `Agendamento de ${formatDatePtBr(saved.scheduledDate)} salvo.`);
                return saved;
              }}
              onDeleteAppointment={async (id) => {
                if (!authUser) throw new Error('Sessão não autenticada.');
                await deleteAppointment(authUser, id);
                await refreshSnapshot(authUser);
              }}
              onBack={() => handleNavigate({ type: 'dashboard' })}
              onOpenPatient={(patientId) => handleNavigate({ type: 'patient-record', patientId })}
            />
          )}

          {route.type === 'patients' && (
            <PatientsView
              patients={activeSnapshot.patients}
              assessments={activeSnapshot.assessments}
              evolutions={activeSnapshot.evolutions}
              reassessments={activeSnapshot.reassessments}
              documents={activeSnapshot.documents}
              onSavePatient={async (patientInput) => {
                const saved = await savePatient(authUser, patientInput);
                await refreshSnapshot(authUser);
                notify('success', `Cadastro de ${saved.fullName} salvo no sistema.`);
                return saved;
              }}
              onArchivePatient={async (patient) => {
                await savePatient(authUser, { ...patient, archivedAt: new Date().toISOString() });
                await refreshSnapshot(authUser);
                notify('success', `${patient.fullName} foi movido para Arquivos. Todo o histórico foi preservado.`);
              }}
              onRequestDeletePatient={(patient) =>
                setPendingConfirm({ type: 'delete-patient', patient })
              }
              onOpenPatientRecord={(patientId) =>
                handleNavigate({ type: 'patient-record', patientId })
              }
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
            />
          )}

          {route.type === 'archive' && (
            <ArchiveView
              patients={snapshot.patients.filter((patient) => !!patient.archivedAt)}
              sessionFinances={snapshot.sessionFinances}
              sessionPackages={snapshot.sessionPackages}
              onRestorePatient={async (patient) => {
                const restoredStatus = patient.treatmentStatus === 'alta' ? 'em_acompanhamento' : patient.treatmentStatus;
                await savePatient(authUser, { ...patient, treatmentStatus: restoredStatus, archivedAt: null });
                await refreshSnapshot(authUser);
                notify('success', `${patient.fullName} foi restaurado para Pacientes.`);
              }}
              onOpenPatientRecord={(patientId) => handleNavigate({ type: 'patient-record', patientId })}
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
            />
          )}

          {route.type === 'patient-portal' && (
            <PatientPortalManagement
              patients={activeSnapshot.patients}
              assessments={activeSnapshot.assessments}
              documents={activeSnapshot.documents}
              initialPatientId={portalPatientFocus}
              onBack={() => handleNavigate({ type: 'dashboard' })}
            />
          )}

          {route.type === 'patient-record' && activePatientRecord && (
            <PatientRecordView
              patient={activePatientRecord}
              assessments={snapshot.assessments}
              evolutions={snapshot.evolutions}
              reassessments={snapshot.reassessments}
              documents={snapshot.documents}
              treatmentPlans={snapshot.treatmentPlans}
              appointments={snapshot.appointments}
              sessionFinances={snapshot.sessionFinances}
              exercisePrescriptions={snapshot.exercisePrescriptions.filter((x) => x.patientId === activePatientRecord.id)}
              exerciseLogs={snapshot.exerciseLogs.filter((x) => x.patientId === activePatientRecord.id)}
              onSaveExercisePrescription={async (value) => {
                await savePatientExercisePrescription(authUser, value);
                await refreshSnapshot(authUser);
                notify('success', 'Exercício vinculado ao paciente.');
              }}
              onLogExercise={async (value) => {
                await savePatientExerciseLog(authUser, value);
                await refreshSnapshot(authUser);
                notify('success', value.status === 'realizado' ? 'Execução registrada como realizada.' : 'Registro de não realização salvo.');
              }}
              onUpdateExercisePrescription={async (value) => {
                await savePatientExercisePrescription(authUser, value);
                await refreshSnapshot(authUser);
                notify('success', 'Prescrição de exercício atualizada.');
              }}
              onBackToPatients={() => handleNavigate({ type: activePatientRecord.archivedAt ? 'archive' : 'patients' })}
              onUpdatePatientStatus={async (patient: PatientRecord, status: TreatmentStatus) => {
                await savePatient(authUser, { ...patient, treatmentStatus: status });
                await refreshSnapshot(authUser);
                notify('success', 'Situação do tratamento atualizada.');
              }}
              onStartNewAssessment={(patient, specialtyId) => {
                const fresh = createNewAssessment(specialtyId, patient);
                setAssessments((prev) => ({ ...prev, [specialtyId]: fresh }));
                setActiveSpecialtyIds((prev) =>
                  prev.includes(specialtyId) ? prev : [...prev, specialtyId]
                );
                setWorkspaceInitialStep('identificacao');
                setRoute({ type: 'assessment', specialtyId });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenExistingAssessment={(asm) => {
                // Older/imported records may have incomplete nested objects. Merge with
                // a specialty-specific template before rendering controlled form fields.
                const patient = snapshot.patients.find((item) => item.id === asm.patientId);
                const defaults = createNewAssessment(asm.specialtyId, patient);
                const normalized: AssessmentRecord = {
                  ...defaults,
                  ...asm,
                  identification: { ...defaults.identification, ...(asm.identification ?? {}) },
                  baseAnamnesis: { ...defaults.baseAnamnesis, ...(asm.baseAnamnesis ?? {}) },
                  customAnamnesis: asm.customAnamnesis ?? {},
                  pain: { ...defaults.pain, ...(asm.pain ?? {}) },
                  vitalSigns: { ...defaults.vitalSigns, ...(asm.vitalSigns ?? {}) },
                  customPhysicalExam: asm.customPhysicalExam ?? {},
                  goniometry: Array.isArray(asm.goniometry) ? asm.goniometry : defaults.goniometry,
                  strength: Array.isArray(asm.strength) ? asm.strength : defaults.strength,
                  perimetry: Array.isArray(asm.perimetry) ? asm.perimetry : defaults.perimetry,
                  specialTests: asm.specialTests ?? {},
                  scales: asm.scales ?? {},
                  synthesis: { ...defaults.synthesis, ...(asm.synthesis ?? {}) },
                };
                setAssessments((prev) => ({ ...prev, [normalized.specialtyId]: normalized }));
                setActiveSpecialtyIds((prev) =>
                  prev.includes(normalized.specialtyId) ? prev : [...prev, normalized.specialtyId]
                );
                setWorkspaceInitialStep('identificacao');
                setRoute({ type: 'assessment', specialtyId: normalized.specialtyId });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onStartNewEvolution={(patient) => {
                setEvolution(createInitialEvolution(patient));
                handleNavigate({ type: 'evolution' });
              }}
              onOpenExistingEvolution={(evo) => {
                setEvolution(evo);
                handleNavigate({ type: 'evolution' });
              }}
              onStartNewReassessment={(patient, baseAssessment) => {
                if (baseAssessment) {
                  handleImportAssessmentToReassessment({
                    ...baseAssessment,
                    patientId: patient.id,
                  });
                } else {
                  setReassessment(createInitialReassessment(patient));
                  handleNavigate({ type: 'reassessment' });
                }
              }}
              onOpenExistingReassessment={(reav) => {
                setReassessment(reav);
                handleNavigate({ type: 'reassessment' });
              }}
              onArchiveGeneratedPdf={handleArchivePdfParams}
              onImportAssessment={handleImportAssessmentPdf}
              onImportClinicalDocument={handleImportClinicalDocument}
              onSaveTreatmentPlan={async (plan) => {
                const saved = await saveTreatmentPlan(authUser, plan);
                await refreshSnapshot(authUser);
                notify('success', 'Plano terapêutico salvo no prontuário.');
                return saved;
              }}
              onSaveAppointment={async (appt) => {
                const saved = await saveAppointment(authUser, appt);
                await refreshSnapshot(authUser);
                notify('success', 'Atendimento registrado no prontuário.');
                return saved;
              }}
              onSaveSessionFinance={async (entry) => {
                await saveFinancialSessionEntry(authUser, entry);
                await refreshSnapshot(authUser);
                notify('success', 'Valor da sessão lançado no financeiro.');
              }}
              onPreviewDocument={handlePreviewOrPrintDocument}
              onDownloadDocument={handleDownloadDocument}
              onPrintDocument={handlePreviewOrPrintDocument}
              onRequestDeleteItem={(kind, id, label) =>
                setPendingConfirm({ type: 'delete-record', kind, id, label })
              }
            />
          )}

          {route.type === 'assessment' && (
            <AssessmentWorkspace
              key={`${route.specialtyId}-${workspaceInitialStep}-${assessments[route.specialtyId].id}`}
              assessment={assessments[route.specialtyId]}
              patients={activeSnapshot.patients}
              initialStep={workspaceInitialStep}
              onChangeSpecialty={(specialtyId) => openSpecialty(specialtyId, 'identificacao')}
              onChange={handleUpdateAssessment}
              onSaveToRecord={handleSaveAssessmentToRecord}
              onArchivePdf={async (asm, blob, filename) => {
                if (!asm.patientId) return;
                const spec = SPECIALTIES_BY_ID[asm.specialtyId];
                await handleArchivePdfParams({
                  patientId: asm.patientId,
                  relatedRecordId: asm.id,
                  documentType: 'avaliacao_inicial',
                  title: `Avaliação — ${spec.name}`,
                  specialtyId: asm.specialtyId,
                  documentDate: asm.identification.evaluationDate,
                  blob,
                  fileName: filename,
                });
              }}
              onOpenPatientRecord={(patientId) =>
                handleNavigate({ type: 'patient-record', patientId })
              }
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
              onRequestClear={() =>
                setPendingConfirm({ type: 'assessment', specialtyId: route.specialtyId })
              }
              onCreateReassessment={handleImportAssessmentToReassessment}
            />
          )}

          {route.type === 'reassessment' && (
            <ReassessmentView
              reassessment={reassessment}
              patients={activeSnapshot.patients}
              sessionAssessments={sessionAssessmentsList}
              savedAssessments={activeSnapshot.assessments}
              onChange={setReassessment}
              onImportFromAssessment={handleImportAssessmentToReassessment}
              onSaveToRecord={handleSaveReassessmentToRecord}
              onArchivePdf={async (reav, isComparative, blob, filename) => {
                if (!reav.patientId) return;
                const spec = SPECIALTIES_BY_ID[reav.specialtyId];
                await handleArchivePdfParams({
                  patientId: reav.patientId,
                  relatedRecordId: reav.id,
                  documentType: isComparative
                    ? 'relatorio_comparativo'
                    : 'reavaliacao_funcional',
                  title: isComparative
                    ? `Relatório Comparativo — ${spec.shortName}`
                    : `Reavaliação Funcional — ${spec.shortName}`,
                  specialtyId: reav.specialtyId,
                  documentDate: reav.evaluationDate,
                  blob,
                  fileName: filename,
                });
              }}
              onOpenPatientRecord={(patientId) =>
                handleNavigate({ type: 'patient-record', patientId })
              }
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
              onRequestClear={() => setPendingConfirm({ type: 'reassessment' })}
            />
          )}

          {route.type === 'evolution' && (
            <EvolutionView
              evolution={evolution}
              patients={activeSnapshot.patients}
              savedEvolutions={activeSnapshot.evolutions}
              onChange={setEvolution}
              onSaveToRecord={handleSaveEvolutionToRecord}
              onArchivePdf={async (evo, blob, filename) => {
                if (!evo.patientId) return;
                await handleArchivePdfParams({
                  patientId: evo.patientId,
                  relatedRecordId: evo.id,
                  documentType: 'evolucao_clinica',
                  title: `Evolução Clínica — ${formatDatePtBr(evo.date)}`,
                  specialtyId: evo.specialtyId,
                  documentDate: evo.date,
                  blob,
                  fileName: filename,
                });
              }}
              onNewEvolutionDraft={(patient) => setEvolution(createInitialEvolution(patient))}
              onOpenPatientRecord={(patientId) =>
                handleNavigate({ type: 'patient-record', patientId })
              }
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
              onRequestClear={() => setPendingConfirm({ type: 'evolution' })}
            />
          )}

          {route.type === 'finance' && (
            <FinancialView
              user={authUser}
              sessionFinances={activeSnapshot.sessionFinances}
              sessionPackages={activeSnapshot.sessionPackages}
              sessionPackageAppointments={activeSnapshot.sessionPackageAppointments}
              appointments={activeSnapshot.appointments}
              onCreateSessionPackage={async (input) => {
                await createSessionPackage(authUser, input);
                await refreshSnapshot(authUser);
                notify('success', 'Pacote criado e valor lançado uma única vez no financeiro.');
              }}
              onMarkPackageRefunded={async (input) => {
                await markSessionPackageRefunded(authUser, input);
                await refreshSnapshot(authUser);
                notify('success', 'Devolução registrada no histórico financeiro.');
              }}
              onMarkPackagePaid={async (input) => {
                await markSessionPackagePaid(authUser, input);
                await refreshSnapshot(authUser);
                notify('success', 'Pagamento do pacote confirmado e lançamento financeiro atualizado.');
              }}
              onCancelSessionPackage={async (input) => {
                await cancelSessionPackage(authUser, input);
                await refreshSnapshot(authUser);
                notify('success', 'Pacote cancelado e histórico de estorno registrado.');
              }}
              onLinkPackageAppointment={async (packageId, appointmentId) => {
                await linkAppointmentToSessionPackage(authUser, packageId, appointmentId);
                await refreshSnapshot(authUser);
                notify('success', 'Atendimento vinculado ao pacote. O saldo é atualizado automaticamente quando o atendimento fica como realizado.');
              }}
              expenses={snapshot.expenses}
              patients={activeSnapshot.patients}
              onSaveSessionFinance={async (entry) => {
                await saveFinancialSessionEntry(authUser, entry);
                await refreshSnapshot(authUser);
                notify('success', entry.paymentStatus === 'pago' ? 'Recebimento atualizado.' : 'Pagamento reaberto como pendente.');
              }}
              onSaveExpense={async (expense) => {
                await saveFinancialExpense(authUser, expense);
                await refreshSnapshot(authUser);
                notify('success', 'Despesa registrada no financeiro.');
              }}
              onDeleteExpense={async (id) => {
                await deleteFinancialExpense(authUser, id);
                await refreshSnapshot(authUser);
                notify('success', 'Despesa excluída.');
              }}
              onBack={() => handleNavigate({ type: 'dashboard' })}
            />
          )}

          {route.type === 'documents' && (
            <DocumentsHubView
              documents={activeSnapshot.documents}
              patients={activeSnapshot.patients}
              onPreviewDocument={handlePreviewOrPrintDocument}
              onDownloadDocument={handleDownloadDocument}
              onPrintDocument={handlePreviewOrPrintDocument}
              onRequestDeleteDocument={(doc) =>
                setPendingConfirm({
                  type: 'delete-record',
                  kind: 'document',
                  id: doc.id,
                  label: doc.title,
                })
              }
              onOpenPatientRecord={(patientId) =>
                handleNavigate({ type: 'patient-record', patientId })
              }
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
            />
          )}

          {route.type === 'legal-documents' && (
            <LegalDocumentsView
              user={authUser}
              patients={activeSnapshot.patients}
              onBack={() => handleNavigate({ type: 'dashboard' })}
            />
          )}

          {route.type === 'library' && (
            <InstrumentsLibraryView
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
              onOpenSpecialty={(id) => openSpecialty(id, 'testes')}
            />
          )}

          {route.type === 'settings' && (
            <SettingsView
              user={authUser}
              snapshot={snapshot}
              onSignOut={handleSignOut}
              onBackToDashboard={() => handleNavigate({ type: 'dashboard' })}
            />
          )}
        </main>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
            toast.kind === 'success'
              ? 'border-blue-200 bg-white text-[#0B1F3A]'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-[#1D4ED8] shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Fechar aviso"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <DocumentPreviewModal
        doc={previewState?.doc ?? null}
        previewUrl={previewState?.url ?? null}
        isObjectUrl={previewState?.isObjectUrl ?? false}
        onClose={() => setPreviewState(null)}
      />

      <ConfirmModal
        open={pendingConfirm !== null}
        title={confirmModalCopy.title}
        description={confirmModalCopy.description}
        confirmLabel={confirmModalCopy.confirmLabel}
        onConfirm={executeConfirmAction}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
