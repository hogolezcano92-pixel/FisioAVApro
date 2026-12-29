import { CLINICAL_DOCUMENTS_BUCKET, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AppointmentRecord,
  FinancialExpense,
  FinancialSessionEntry,
  SessionPackage,
  SessionPackageAppointment,
  AssessmentRecord,
  AuthSessionUser,
  ClinicalDocumentRecord,
  ClinicalDocumentType,
  DailyEvolutionRecord,
  PatientRecord,
  ReassessmentRecord,
  SpecialtyId,
  TreatmentPlanRecord,
} from '../types/clinical';
import { PatientExerciseLog, PatientExercisePrescription } from '../types/exercises';
import {
  calculateAssessmentCompletion,
  generateUuid,
  PROFESSIONAL_INFO,
  sanitizeFilePart,
} from '../utils/calculations';

// ============================================================================
// REPOSITÓRIO CLÍNICO (Supabase Auth + Postgres + Private Storage, com fallback
// estritamente em memória de sessão quando credenciais Supabase não estão definidas)
// ============================================================================

export interface ClinicalStoreSnapshot {
  patients: PatientRecord[];
  assessments: AssessmentRecord[];
  evolutions: DailyEvolutionRecord[];
  reassessments: ReassessmentRecord[];
  documents: ClinicalDocumentRecord[];
  treatmentPlans: TreatmentPlanRecord[];
  appointments: AppointmentRecord[];
  sessionFinances: FinancialSessionEntry[];
  sessionPackages: SessionPackage[];
  sessionPackageAppointments: SessionPackageAppointment[];
  expenses: FinancialExpense[];
  exercisePrescriptions: PatientExercisePrescription[];
  exerciseLogs: PatientExerciseLog[];
}

const emptySnapshot = (): ClinicalStoreSnapshot => ({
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

// Armazenamento apenas em memória ativa da aba quando Supabase não está configurado
// (Nunca utiliza localStorage/IndexedDB para dados clínicos).
let sessionMemoryStore: ClinicalStoreSnapshot = emptySnapshot();

export function resetSessionMemoryStore() {
  sessionMemoryStore = emptySnapshot();
}

function mapPatientFromDb(row: Record<string, unknown>): PatientRecord {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    fullName: String(row.full_name ?? ''),
    birthDate: row.birth_date ? String(row.birth_date) : '',
    sex: (row.sex as PatientRecord['sex']) || '',
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
    cpf: String(row.cpf ?? ''),
    address: String(row.address ?? ''),
    emergencyContact: String(row.emergency_contact ?? ''),
    medicalDiagnosis: String(row.medical_diagnosis ?? ''),
    physiotherapyDiagnosis: String(row.physiotherapy_diagnosis ?? ''),
    clinicalHistory: String(row.clinical_history ?? ''),
    comorbidities: String(row.comorbidities ?? ''),
    medications: String(row.medications ?? ''),
    allergies: String(row.allergies ?? ''),
    clinicalNotes: String(row.clinical_notes ?? ''),
    treatmentStatus: (row.treatment_status as PatientRecord['treatmentStatus']) || 'em_acompanhamento',
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    lgpdConsent: Boolean(row.lgpd_consent ?? true),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapDocumentFromDb(row: Record<string, unknown>): ClinicalDocumentRecord {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    patientId: String(row.patient_id),
    relatedRecordId: row.related_record_id ? String(row.related_record_id) : null,
    documentType: row.document_type as ClinicalDocumentType,
    title: String(row.title ?? ''),
    specialtyId: (row.specialty_id as SpecialtyId | null) ?? null,
    documentDate: String(row.document_date ?? ''),
    professionalName: String(row.professional_name ?? PROFESSIONAL_INFO.therapistName),
    professionalCrefito: String(row.professional_crefito ?? PROFESSIONAL_INFO.crefito),
    version: Number(row.version ?? 1),
    storageBucket: String(row.storage_bucket ?? CLINICAL_DOCUMENTS_BUCKET),
    storagePath: String(row.storage_path ?? ''),
    fileName: String(row.file_name ?? 'documento.pdf'),
    fileSizeBytes: Number(row.file_size_bytes ?? 0),
    mimeType: String(row.mime_type ?? 'application/pdf'),
    contentSha256: row.content_sha256 ? String(row.content_sha256) : undefined,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapTreatmentPlanFromDb(row: Record<string, unknown>): TreatmentPlanRecord {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    patientId: String(row.patient_id),
    specialtyId: row.specialty_id as SpecialtyId,
    title: String(row.title ?? ''),
    kineticDiagnosis: String(row.kinetic_diagnosis ?? ''),
    shortTermGoals: String(row.short_term_goals ?? ''),
    mediumTermGoals: String(row.medium_term_goals ?? ''),
    longTermGoals: String(row.long_term_goals ?? ''),
    interventions: String(row.interventions ?? ''),
    frequency: String(row.frequency ?? ''),
    precautions: String(row.precautions ?? ''),
    status: (row.status as TreatmentPlanRecord['status']) || 'ativo',
    startDate: String(row.start_date ?? ''),
    expectedEndDate: row.expected_end_date ? String(row.expected_end_date) : '',
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function convertDbExercisePrescription(row: Record<string, unknown>): PatientExercisePrescription {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    patientId: String(row.patient_id),
    exerciseId: String(row.exercise_id ?? ''),
    exerciseName: String(row.exercise_name ?? ''),
    category: String(row.category ?? ''),
    objective: String(row.objective ?? ''),
    instructions: String(row.instructions ?? ''),
    precautions: String(row.precautions ?? ''),
    sets: Number(row.sets ?? 2),
    reps: String(row.reps ?? ''),
    holdSeconds: Number(row.hold_seconds ?? 0),
    frequency: String(row.frequency ?? ''),
    status: (row.status as PatientExercisePrescription['status']) || 'ativo',
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapExerciseLogFromDb(row: Record<string, unknown>): PatientExerciseLog {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    patientId: String(row.patient_id),
    prescriptionId: String(row.prescription_id),
    performedAt: String(row.performed_at ?? new Date().toISOString()),
    status: (row.status as PatientExerciseLog['status']) || 'nao_realizado',
    performedSets: Number(row.performed_sets ?? 0),
    performedReps: String(row.performed_reps ?? ''),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapAppointmentFromDb(row: Record<string, unknown>): AppointmentRecord {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    patientId: String(row.patient_id),
    specialtyId: row.specialty_id as SpecialtyId,
    scheduledDate: String(row.scheduled_date ?? ''),
    scheduledTime: String(row.scheduled_time ?? ''),
    durationMinutes: Number(row.duration_minutes ?? 50),
    attendanceMode: String(row.attendance_mode ?? 'Consultório / Clínica'),
    appointmentType: (row.appointment_type as AppointmentRecord['appointmentType']) || 'sessao',
    status: (row.status as AppointmentRecord['status']) || 'realizado',
    notes: String(row.notes ?? ''),
    sessionValue: row.session_value == null ? null : Number(row.session_value),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapFinancialSessionEntryFromDb(row: Record<string, unknown>): FinancialSessionEntry {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    patientId: String(row.patient_id),
    appointmentId: row.appointment_id ? String(row.appointment_id) : null,
    assessmentId: row.assessment_id ? String(row.assessment_id) : null,
    sessionDate: String(row.session_date ?? ''),
    sessionTime: row.session_time ? String(row.session_time) : '',
    sessionValue: Number(row.session_value ?? 0),
    paymentStatus: (row.payment_status as FinancialSessionEntry['paymentStatus']) || 'pendente',
    paymentMethod: row.payment_method ? String(row.payment_method) : null,
    paymentReceivedAt: row.payment_received_at ? String(row.payment_received_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapFinancialExpenseFromDb(row: Record<string, unknown>): FinancialExpense {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    description: String(row.description ?? ''),
    category: String(row.category ?? 'outros'),
    amount: Number(row.amount ?? 0),
    dueDate: row.due_date ? String(row.due_date) : null,
    paymentStatus: (row.payment_status as FinancialExpense['paymentStatus']) || 'pago',
    paymentMethod: row.payment_method ? String(row.payment_method) : null,
    paidAt: row.paid_at ? String(row.paid_at) : null,
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

// ============================================================================
// AUTENTICAÇÃO
// ============================================================================

export async function getActiveSessionUser(): Promise<AuthSessionUser | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) return null;
  const u = data.session.user;
  return {
    id: u.id,
    email: u.email ?? '',
    fullName: (u.user_metadata?.full_name as string | undefined) || PROFESSIONAL_INFO.therapistName,
    crefito: (u.user_metadata?.crefito as string | undefined) || PROFESSIONAL_INFO.crefito,
    mode: 'supabase',
  };
}

export async function signInWithSupabase(email: string, password: string): Promise<AuthSessionUser> {
  if (!supabase) throw new Error('Supabase não está configurado neste ambiente.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    throw new Error(error?.message || 'Não foi possível autenticar.');
  }
  return {
    id: data.user.id,
    email: data.user.email ?? email,
    fullName:
      (data.user.user_metadata?.full_name as string | undefined) || PROFESSIONAL_INFO.therapistName,
    crefito: (data.user.user_metadata?.crefito as string | undefined) || PROFESSIONAL_INFO.crefito,
    mode: 'supabase',
  };
}

export async function signUpWithSupabase(
  email: string,
  password: string,
  fullName: string,
  crefito: string
): Promise<{ user: AuthSessionUser | null; needsEmailConfirmation: boolean }> {
  if (!supabase) throw new Error('Supabase não está configurado neste ambiente.');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName.trim() || PROFESSIONAL_INFO.therapistName,
        crefito: crefito.trim() || PROFESSIONAL_INFO.crefito,
      },
    },
  });
  if (error) throw new Error(error.message);
  if (!data.session || !data.user) {
    return { user: null, needsEmailConfirmation: true };
  }
  return {
    needsEmailConfirmation: false,
    user: {
      id: data.user.id,
      email: data.user.email ?? email,
      fullName: fullName.trim() || PROFESSIONAL_INFO.therapistName,
      crefito: crefito.trim() || PROFESSIONAL_INFO.crefito,
      mode: 'supabase',
    },
  };
}

export async function signOutClinicalSession(user: AuthSessionUser | null): Promise<void> {
  if (user?.mode === 'supabase' && supabase) {
    await supabase.auth.signOut();
  }
  resetSessionMemoryStore();
}

export function createSessionModeUser(email: string, fullName: string, crefito: string): AuthSessionUser {
  return {
    id: generateUuid(),
    email: email.trim() || 'profissional@clinica.local',
    fullName: fullName.trim() || PROFESSIONAL_INFO.therapistName,
    crefito: crefito.trim() || PROFESSIONAL_INFO.crefito,
    mode: 'session',
  };
}

// ============================================================================
// CARREGAMENTO COMPLETO DO PRONTUÁRIO
// ============================================================================

export async function loadClinicalSnapshot(user: AuthSessionUser): Promise<ClinicalStoreSnapshot> {
  if (user.mode !== 'supabase' || !supabase) {
    return {
      patients: [...sessionMemoryStore.patients],
      assessments: [...sessionMemoryStore.assessments],
      evolutions: [...sessionMemoryStore.evolutions],
      reassessments: [...sessionMemoryStore.reassessments],
      documents: [...sessionMemoryStore.documents],
      treatmentPlans: [...sessionMemoryStore.treatmentPlans],
      appointments: [...sessionMemoryStore.appointments],
      sessionFinances: [...sessionMemoryStore.sessionFinances],
      sessionPackages: [...sessionMemoryStore.sessionPackages],
      sessionPackageAppointments: [...sessionMemoryStore.sessionPackageAppointments],
      expenses: [...sessionMemoryStore.expenses],
      exercisePrescriptions: [...sessionMemoryStore.exercisePrescriptions],
      exerciseLogs: [...sessionMemoryStore.exerciseLogs],
    };
  }

  const [pRes, aRes, eRes, rRes, dRes, tpRes, apRes, fsRes, spRes, spaRes, fxRes, epRes, elRes] = await Promise.all([
    supabase.from('patients').select('*').order('full_name', { ascending: true }),
    supabase.from('assessments').select('*').order('evaluation_date', { ascending: false }),
    supabase.from('evolutions').select('*').order('session_date', { ascending: false }),
    supabase.from('reassessments').select('*').order('evaluation_date', { ascending: false }),
    supabase.from('clinical_documents').select('*').order('created_at', { ascending: false }),
    supabase.from('treatment_plans').select('*').order('start_date', { ascending: false }),
    supabase.from('appointments').select('*').order('scheduled_date', { ascending: false }),
    supabase.from('financial_session_entries').select('*').order('session_date', { ascending: false }),
    supabase.from('session_packages').select('*').order('created_at', { ascending: false }),
    supabase.from('session_package_appointments').select('*'),
    supabase.from('financial_expenses').select('*').order('due_date', { ascending: false }),
    supabase.from('patient_exercise_prescriptions').select('*').order('created_at', { ascending: false }),
    supabase.from('patient_exercise_logs').select('*').order('performed_at', { ascending: false }),
  ]);

  const firstError =
    pRes.error || aRes.error || eRes.error || rRes.error || dRes.error || tpRes.error || apRes.error || fsRes.error || spRes.error || spaRes.error || fxRes.error || epRes.error || elRes.error;
  if (firstError) {
    throw new Error(`Erro ao carregar prontuários: ${firstError.message}`);
  }

  return {
    patients: (pRes.data ?? []).map((r) => mapPatientFromDb(r as Record<string, unknown>)),
    assessments: (aRes.data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      const payload = (row.data ?? {}) as AssessmentRecord;
      const storedSpecialtyId = String(row.specialty_id ?? payload.specialtyId ?? '');
      // Compatibilidade com avaliações antigas que usavam o identificador legado "neurologia".
      const specialtyId = (storedSpecialtyId === 'neurologia' ? 'neurologia-adulto' : storedSpecialtyId) as SpecialtyId;
      return {
        ...payload,
        id: String(row.id),
        patientId: String(row.patient_id),
        isInitial: Boolean(row.is_initial),
        specialtyId,
        createdAt: String(row.created_at ?? payload.createdAt),
        updatedAt: String(row.updated_at ?? payload.updatedAt),
      };
    }),
    evolutions: (eRes.data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      const payload = (row.data ?? {}) as DailyEvolutionRecord;
      return {
        ...payload,
        id: String(row.id),
        patientId: String(row.patient_id),
        specialtyId: row.specialty_id as SpecialtyId,
        professionalName: String(row.professional_name ?? payload.professionalName ?? PROFESSIONAL_INFO.therapistName),
        createdAt: String(row.created_at ?? ''),
        updatedAt: String(row.updated_at ?? ''),
      };
    }),
    reassessments: (rRes.data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      const payload = (row.data ?? {}) as ReassessmentRecord;
      return {
        ...payload,
        id: String(row.id),
        patientId: String(row.patient_id),
        linkedAssessmentId: row.linked_assessment_id ? String(row.linked_assessment_id) : null,
        specialtyId: row.specialty_id as SpecialtyId,
        createdAt: String(row.created_at ?? ''),
        updatedAt: String(row.updated_at ?? ''),
      };
    }),
    documents: (dRes.data ?? []).map((r) => mapDocumentFromDb(r as Record<string, unknown>)),
    treatmentPlans: (tpRes.data ?? []).map((r) => mapTreatmentPlanFromDb(r as Record<string, unknown>)),
    appointments: (apRes.data ?? []).map((r) => mapAppointmentFromDb(r as Record<string, unknown>)),
    sessionFinances: (fsRes.data ?? []).map((r) => mapFinancialSessionEntryFromDb(r as Record<string, unknown>)),
    sessionPackages: (spRes.data ?? []).map((r) => ({ id: String(r.id), userId: String(r.user_id), patientId: String(r.patient_id), packageName: String(r.package_name ?? 'Pacote'), totalSessions: Number(r.total_sessions), completedSessions: Number(r.completed_sessions), totalValue: Number(r.total_value), paymentStatus: r.payment_status as 'pago' | 'pendente', paymentReceivedAt: r.payment_received_at ? String(r.payment_received_at) : null, sourceFinancialEntryId: r.source_financial_entry_id ? String(r.source_financial_entry_id) : null, cancellationStatus: (r.cancellation_status ?? 'active') as SessionPackage['cancellationStatus'], cancellationValue: Number(r.cancellation_value ?? 0), canceledAt: r.canceled_at ? String(r.canceled_at) : null, cancellationReason: r.cancellation_reason ? String(r.cancellation_reason) : null, refundAmount: Number(r.refund_amount ?? 0), refundStatus: (r.refund_status ?? 'none') as SessionPackage['refundStatus'], refundDate: r.refund_date ? String(r.refund_date) : null, refundMethod: r.refund_method ? String(r.refund_method) : null })),
    sessionPackageAppointments: (spaRes.data ?? []).map((r) => ({ id: String(r.id), packageId: String(r.package_id), appointmentId: String(r.appointment_id) })),
    expenses: (fxRes.data ?? []).map((r) => mapFinancialExpenseFromDb(r as Record<string, unknown>)),
    exercisePrescriptions: (epRes.data ?? []).map((r) => convertDbExercisePrescription(r as Record<string, unknown>)),
    exerciseLogs: (elRes.data ?? []).map((r) => mapExerciseLogFromDb(r as Record<string, unknown>)),
  };
}

// ============================================================================
// CRUD PACIENTES
// ============================================================================

export async function savePatient(
  user: AuthSessionUser,
  patient: Omit<PatientRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<PatientRecord> {
  if (!patient.fullName.trim()) {
    throw new Error('O nome completo do paciente é obrigatório.');
  }
  const now = new Date().toISOString();
  const id = patient.id || generateUuid();

  if (user.mode !== 'supabase' || !supabase) {
    const existing = sessionMemoryStore.patients.find((p) => p.id === id);
    const saved: PatientRecord = {
      ...patient,
      id,
      userId: user.id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      archivedAt: patient.archivedAt || (patient.treatmentStatus === 'alta' ? now : null),
    };
    sessionMemoryStore = {
      ...sessionMemoryStore,
      patients: existing
        ? sessionMemoryStore.patients.map((p) => (p.id === id ? saved : p))
        : [saved, ...sessionMemoryStore.patients],
    };
    return saved;
  }

  const dbPayload = {
    id,
    user_id: user.id,
    full_name: patient.fullName.trim(),
    birth_date: patient.birthDate || null,
    sex: patient.sex,
    phone: patient.phone.trim(),
    email: patient.email.trim(),
    cpf: patient.cpf.trim(),
    address: patient.address.trim(),
    emergency_contact: patient.emergencyContact.trim(),
    medical_diagnosis: patient.medicalDiagnosis.trim(),
    physiotherapy_diagnosis: patient.physiotherapyDiagnosis.trim(),
    clinical_history: patient.clinicalHistory.trim(),
    comorbidities: patient.comorbidities.trim(),
    medications: patient.medications.trim(),
    allergies: patient.allergies.trim(),
    clinical_notes: patient.clinicalNotes.trim(),
    treatment_status: patient.treatmentStatus,
    archived_at: patient.archivedAt || (patient.treatmentStatus === 'alta' ? now : null),
    lgpd_consent: patient.lgpdConsent,
  };

  const { data, error } = await supabase
    .from('patients')
    .upsert(dbPayload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Erro ao salvar paciente: ${error?.message || 'resposta vazia'}`);
  }
  return mapPatientFromDb(data as Record<string, unknown>);
}

export async function deletePatient(
  user: AuthSessionUser,
  patientId: string
): Promise<{ storageCleanupPending: boolean }> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = {
      patients: sessionMemoryStore.patients.filter((p) => p.id !== patientId),
      assessments: sessionMemoryStore.assessments.filter((a) => a.patientId !== patientId),
      evolutions: sessionMemoryStore.evolutions.filter((e) => e.patientId !== patientId),
      reassessments: sessionMemoryStore.reassessments.filter((r) => r.patientId !== patientId),
      documents: sessionMemoryStore.documents.filter((d) => d.patientId !== patientId),
      treatmentPlans: sessionMemoryStore.treatmentPlans.filter((t) => t.patientId !== patientId),
      appointments: sessionMemoryStore.appointments.filter((ap) => ap.patientId !== patientId),
      sessionFinances: sessionMemoryStore.sessionFinances.filter((entry) => entry.patientId !== patientId),
      expenses: sessionMemoryStore.expenses,
      exercisePrescriptions: sessionMemoryStore.exercisePrescriptions.filter((x) => x.patientId !== patientId),
      exerciseLogs: sessionMemoryStore.exerciseLogs.filter((x) => x.patientId !== patientId),
    };
    return { storageCleanupPending: false };
  }

  // Capture private Storage locations before the database cascades delete document metadata.
  const { data: docs, error: docsError } = await supabase
    .from('clinical_documents')
    .select('storage_bucket, storage_path')
    .eq('patient_id', patientId)
    .eq('user_id', user.id);
  if (docsError) {
    throw new Error(`Não foi possível verificar os PDFs vinculados; paciente preservado: ${docsError.message}`);
  }

  // Delete only a patient owned by the current professional. Database cascades remove
  // dependent clinical records, portal access/shares, appointments and linked finances atomically.
  const { data: deletedPatient, error: deleteError } = await supabase
    .from('patients')
    .delete()
    .eq('id', patientId)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle();

  if (deleteError) {
    throw new Error(`Erro ao excluir paciente: ${deleteError.message}`);
  }
  if (!deletedPatient) {
    throw new Error('Paciente não encontrado ou você não tem permissão para excluí-lo.');
  }

  // Storage cleanup happens after the database transaction so a Storage outage can never
  // leave live document rows pointing to PDFs that were already deleted.
  let storageCleanupPending = false;
  const pathsByBucket = new Map<string, string[]>();
  for (const doc of docs ?? []) {
    const bucket = String(doc.storage_bucket || CLINICAL_DOCUMENTS_BUCKET);
    const path = String(doc.storage_path || '');
    if (!path) continue;
    pathsByBucket.set(bucket, [...(pathsByBucket.get(bucket) ?? []), path]);
  }

  for (const [bucket, paths] of pathsByBucket) {
    const { error: storageError } = await supabase.storage.from(bucket).remove(paths);
    if (storageError) storageCleanupPending = true;
  }

  return { storageCleanupPending };
}

// ============================================================================
// CRUD AVALIAÇÕES, EVOLUÇÕES E REAVALIAÇÕES
// ============================================================================

export async function saveAssessmentRecord(
  user: AuthSessionUser,
  assessment: AssessmentRecord
): Promise<AssessmentRecord> {
  if (!assessment.patientId) {
    throw new Error('Selecione ou vincule um paciente antes de salvar no prontuário.');
  }
  const now = new Date().toISOString();
  const id = assessment.id && assessment.id.length === 36 ? assessment.id : generateUuid();
  const completionPct = calculateAssessmentCompletion(assessment);
  const normalized: AssessmentRecord = {
    ...assessment,
    id,
    updatedAt: now,
  };

  if (user.mode !== 'supabase' || !supabase) {
    const exists = sessionMemoryStore.assessments.some((a) => a.id === id);
    sessionMemoryStore = {
      ...sessionMemoryStore,
      assessments: exists
        ? sessionMemoryStore.assessments.map((a) => (a.id === id ? normalized : a))
        : [normalized, ...sessionMemoryStore.assessments],
    };
    return normalized;
  }

  const { data, error } = await supabase
    .from('assessments')
    .upsert(
      {
        id,
        user_id: user.id,
        patient_id: assessment.patientId,
        specialty_id: assessment.specialtyId,
        evaluation_date: assessment.identification.evaluationDate || now.split('T')[0],
        is_initial: assessment.isInitial ?? true,
        completion_pct: completionPct,
        data: normalized,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Erro ao salvar avaliação: ${error?.message || 'falha desconhecida'}`);
  }
  return normalized;
}

export async function deleteAssessmentRecord(user: AuthSessionUser, id: string): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = {
      ...sessionMemoryStore,
      assessments: sessionMemoryStore.assessments.filter((a) => a.id !== id),
    };
    return;
  }
  const { error } = await supabase.from('assessments').delete().eq('id', id);
  if (error) throw new Error(`Erro ao excluir avaliação: ${error.message}`);
}

export async function saveEvolutionRecord(
  user: AuthSessionUser,
  evolution: DailyEvolutionRecord
): Promise<DailyEvolutionRecord> {
  if (!evolution.patientId) {
    throw new Error('Selecione ou vincule um paciente antes de registrar a evolução.');
  }
  const now = new Date().toISOString();
  const id = evolution.id && evolution.id.length === 36 ? evolution.id : generateUuid();
  const normalized: DailyEvolutionRecord = {
    ...evolution,
    id,
    professionalName: evolution.professionalName || user.fullName || PROFESSIONAL_INFO.therapistName,
    createdAt: evolution.createdAt || now,
    updatedAt: now,
  };

  if (user.mode !== 'supabase' || !supabase) {
    const exists = sessionMemoryStore.evolutions.some((e) => e.id === id);
    sessionMemoryStore = {
      ...sessionMemoryStore,
      evolutions: exists
        ? sessionMemoryStore.evolutions.map((e) => (e.id === id ? normalized : e))
        : [normalized, ...sessionMemoryStore.evolutions],
    };
    return normalized;
  }

  const { error } = await supabase.from('evolutions').upsert(
    {
      id,
      user_id: user.id,
      patient_id: evolution.patientId,
      specialty_id: evolution.specialtyId,
      session_date: evolution.date || now.split('T')[0],
      session_time: evolution.time || '',
      professional_name: normalized.professionalName,
      data: normalized,
    },
    { onConflict: 'id' }
  );

  if (error) throw new Error(`Erro ao salvar evolução: ${error.message}`);

  // Toda evolução clínica salva deve aparecer automaticamente na conta do paciente vinculado.
  const { error: shareError } = await supabase.from('patient_portal_shares').upsert(
    {
      patient_id: evolution.patientId,
      professional_user_id: user.id,
      record_type: 'evolution',
      record_id: id,
    },
    { onConflict: 'patient_id,record_type,record_id', ignoreDuplicates: true }
  );
  if (shareError) throw new Error(`Evolução salva, mas não foi possível disponibilizá-la no portal do paciente: ${shareError.message}`);

  return normalized;
}

export async function deleteEvolutionRecord(user: AuthSessionUser, id: string): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = {
      ...sessionMemoryStore,
      evolutions: sessionMemoryStore.evolutions.filter((e) => e.id !== id),
    };
    return;
  }
  const { error } = await supabase.from('evolutions').delete().eq('id', id);
  if (error) throw new Error(`Erro ao excluir evolução: ${error.message}`);
}

export async function saveReassessmentRecord(
  user: AuthSessionUser,
  reassessment: ReassessmentRecord
): Promise<ReassessmentRecord> {
  if (!reassessment.patientId) {
    throw new Error('Selecione ou vincule um paciente antes de salvar a reavaliação.');
  }
  const now = new Date().toISOString();
  const id = reassessment.id && reassessment.id.length === 36 ? reassessment.id : generateUuid();
  const normalized: ReassessmentRecord = {
    ...reassessment,
    id,
    createdAt: reassessment.createdAt || now,
    updatedAt: now,
  };

  if (user.mode !== 'supabase' || !supabase) {
    const exists = sessionMemoryStore.reassessments.some((r) => r.id === id);
    sessionMemoryStore = {
      ...sessionMemoryStore,
      reassessments: exists
        ? sessionMemoryStore.reassessments.map((r) => (r.id === id ? normalized : r))
        : [normalized, ...sessionMemoryStore.reassessments],
    };
    return normalized;
  }

  const { error } = await supabase.from('reassessments').upsert(
    {
      id,
      user_id: user.id,
      patient_id: reassessment.patientId,
      linked_assessment_id:
        reassessment.linkedAssessmentId && reassessment.linkedAssessmentId.length === 36
          ? reassessment.linkedAssessmentId
          : null,
      specialty_id: reassessment.specialtyId,
      initial_date: reassessment.initialDate || null,
      evaluation_date: reassessment.evaluationDate || now.split('T')[0],
      data: normalized,
    },
    { onConflict: 'id' }
  );

  if (error) throw new Error(`Erro ao salvar reavaliação: ${error.message}`);
  return normalized;
}

export async function deleteReassessmentRecord(user: AuthSessionUser, id: string): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = {
      ...sessionMemoryStore,
      reassessments: sessionMemoryStore.reassessments.filter((r) => r.id !== id),
    };
    return;
  }
  const { error } = await supabase.from('reassessments').delete().eq('id', id);
  if (error) throw new Error(`Erro ao excluir reavaliação: ${error.message}`);
}

// ============================================================================
// PLANOS TERAPÊUTICOS E HISTÓRICO DE ATENDIMENTOS
// ============================================================================

export async function saveTreatmentPlan(
  user: AuthSessionUser,
  plan: Omit<TreatmentPlanRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<TreatmentPlanRecord> {
  if (!plan.patientId) throw new Error('Paciente não vinculado.');
  const now = new Date().toISOString();
  const id = plan.id || generateUuid();

  if (user.mode !== 'supabase' || !supabase) {
    const existing = sessionMemoryStore.treatmentPlans.find((p) => p.id === id);
    const saved: TreatmentPlanRecord = {
      ...plan,
      id,
      userId: user.id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    sessionMemoryStore = {
      ...sessionMemoryStore,
      treatmentPlans: existing
        ? sessionMemoryStore.treatmentPlans.map((p) => (p.id === id ? saved : p))
        : [saved, ...sessionMemoryStore.treatmentPlans],
    };
    return saved;
  }

  const { data, error } = await supabase
    .from('treatment_plans')
    .upsert(
      {
        id,
        user_id: user.id,
        patient_id: plan.patientId,
        specialty_id: plan.specialtyId,
        title: plan.title.trim(),
        kinetic_diagnosis: plan.kineticDiagnosis.trim(),
        short_term_goals: plan.shortTermGoals.trim(),
        medium_term_goals: plan.mediumTermGoals.trim(),
        long_term_goals: plan.longTermGoals.trim(),
        interventions: plan.interventions.trim(),
        frequency: plan.frequency.trim(),
        precautions: plan.precautions.trim(),
        status: plan.status,
        start_date: plan.startDate || now.split('T')[0],
        expected_end_date: plan.expectedEndDate || null,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error || !data) throw new Error(`Erro ao salvar plano terapêutico: ${error?.message}`);
  return mapTreatmentPlanFromDb(data as Record<string, unknown>);
}

export async function deleteTreatmentPlan(user: AuthSessionUser, id: string): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = {
      ...sessionMemoryStore,
      treatmentPlans: sessionMemoryStore.treatmentPlans.filter((p) => p.id !== id),
    };
    return;
  }
  const { error } = await supabase.from('treatment_plans').delete().eq('id', id);
  if (error) throw new Error(`Erro ao excluir plano terapêutico: ${error.message}`);
}

export async function saveAppointment(
  user: AuthSessionUser,
  appt: Omit<AppointmentRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<AppointmentRecord> {
  if (!appt.patientId) throw new Error('Paciente não vinculado.');
  const now = new Date().toISOString();
  const id = appt.id || generateUuid();

  if (user.mode !== 'supabase' || !supabase) {
    const existing = sessionMemoryStore.appointments.find((a) => a.id === id);
    const saved: AppointmentRecord = {
      ...appt,
      id,
      userId: user.id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    sessionMemoryStore = {
      ...sessionMemoryStore,
      appointments: existing
        ? sessionMemoryStore.appointments.map((a) => (a.id === id ? saved : a))
        : [saved, ...sessionMemoryStore.appointments],
    };
    return saved;
  }

  const { data, error } = await supabase
    .from('appointments')
    .upsert(
      {
        id,
        user_id: user.id,
        patient_id: appt.patientId,
        specialty_id: appt.specialtyId,
        scheduled_date: appt.scheduledDate,
        scheduled_time: appt.scheduledTime,
        duration_minutes: appt.durationMinutes,
        attendance_mode: appt.attendanceMode,
        appointment_type: appt.appointmentType || 'sessao',
        status: appt.status,
        notes: appt.notes.trim(),
        session_value: appt.sessionValue ?? null,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error || !data) throw new Error(`Erro ao salvar atendimento: ${error?.message}`);

  // Mantém a agenda e o status (inclusive "realizado") sincronizados com o portal do paciente.
  const { error: shareError } = await supabase.from('patient_portal_shares').upsert(
    {
      patient_id: appt.patientId,
      professional_user_id: user.id,
      record_type: 'appointment',
      record_id: id,
    },
    { onConflict: 'patient_id,record_type,record_id', ignoreDuplicates: true }
  );
  if (shareError) throw new Error(`Atendimento salvo, mas não foi possível disponibilizá-lo no portal do paciente: ${shareError.message}`);

  return mapAppointmentFromDb(data as Record<string, unknown>);
}

export async function saveFinancialSessionEntry(
  user: AuthSessionUser,
  entry: Omit<FinancialSessionEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<FinancialSessionEntry> {
  if ((!entry.appointmentId && !entry.assessmentId) || !entry.patientId) throw new Error('Vincule o lançamento a uma avaliação ou atendimento e paciente.');
  if (!Number.isFinite(entry.sessionValue) || entry.sessionValue <= 0) throw new Error('Informe um valor financeiro válido.');
  const now = new Date().toISOString();
  const matchesEntry = (item: FinancialSessionEntry) => entry.assessmentId
    ? item.assessmentId === entry.assessmentId
    : item.appointmentId === entry.appointmentId;
  if (user.mode !== 'supabase' || !supabase) {
    const existing = sessionMemoryStore.sessionFinances.find(matchesEntry);
    const saved: FinancialSessionEntry = { ...entry, id: existing?.id || entry.id || generateUuid(), userId: user.id, createdAt: existing?.createdAt ?? now, updatedAt: now };
    sessionMemoryStore = {
      ...sessionMemoryStore,
      sessionFinances: existing
        ? sessionMemoryStore.sessionFinances.map((item) => matchesEntry(item) ? saved : item)
        : [saved, ...sessionMemoryStore.sessionFinances],
    };
    return saved;
  }
  const { data, error } = await supabase.from('financial_session_entries').upsert({
    id: entry.id || generateUuid(),
    user_id: user.id,
    patient_id: entry.patientId,
    appointment_id: entry.appointmentId || null,
    assessment_id: entry.assessmentId || null,
    session_date: entry.sessionDate,
    session_time: entry.sessionTime || '',
    session_value: entry.sessionValue,
    payment_status: entry.paymentStatus,
    payment_method: entry.paymentMethod || null,
    payment_received_at: entry.paymentReceivedAt || null,
  }, { onConflict: entry.assessmentId ? 'assessment_id' : 'appointment_id' }).select('*').single();
  if (error || !data) throw new Error(`Erro ao salvar lançamento da sessão: ${error?.message || 'registro não retornado'}`);
  return mapFinancialSessionEntryFromDb(data as Record<string, unknown>);
}


export async function createSessionPackage(
  user: AuthSessionUser,
  input: { patientId: string; totalSessions: number; totalValue: number; paymentStatus: 'pago' | 'pendente'; paymentMethod?: string | null; paymentDate: string; packageName?: string }
): Promise<SessionPackage> {
  if (!input.patientId) throw new Error('Selecione o paciente do pacote.');
  if (!Number.isInteger(input.totalSessions) || input.totalSessions < 1) throw new Error('Informe uma quantidade válida de sessões.');
  if (!Number.isFinite(input.totalValue) || input.totalValue <= 0) throw new Error('Informe um valor total válido.');
  const now = new Date().toISOString();
  const packageId = generateUuid();
  const financeId = generateUuid();
  const packageName = input.packageName?.trim() || `Pacote de ${input.totalSessions} sessões`;
  if (user.mode !== 'supabase' || !supabase) {
    const financeEntry: FinancialSessionEntry = {
      id: financeId, userId: user.id, patientId: input.patientId, appointmentId: null, assessmentId: null,
      sessionDate: input.paymentDate, sessionTime: '', sessionValue: input.totalValue,
      paymentStatus: input.paymentStatus, paymentMethod: input.paymentMethod || 'pacote',
      paymentReceivedAt: input.paymentStatus === 'pago' ? input.paymentDate : null, createdAt: now, updatedAt: now,
    };
    const pkg: SessionPackage = {
      id: packageId, userId: user.id, patientId: input.patientId, packageName,
      totalSessions: input.totalSessions, completedSessions: 0, totalValue: input.totalValue,
      paymentStatus: input.paymentStatus, paymentReceivedAt: input.paymentStatus === 'pago' ? input.paymentDate : null,
      sourceFinancialEntryId: financeId,
    };
    sessionMemoryStore = {
      ...sessionMemoryStore,
      sessionFinances: [financeEntry, ...sessionMemoryStore.sessionFinances],
      sessionPackages: [pkg, ...sessionMemoryStore.sessionPackages],
    };
    return pkg;
  }
  const { data: patient, error: patientError } = await supabase.from('patients').select('id').eq('id', input.patientId).eq('user_id', user.id).single();
  if (patientError || !patient) throw new Error('Paciente não encontrado ou sem acesso.');
  const { data: finance, error: financeError } = await supabase.from('financial_session_entries').insert({
    id: financeId, user_id: user.id, patient_id: input.patientId, appointment_id: null, assessment_id: null,
    session_date: input.paymentDate, session_time: '', session_value: input.totalValue,
    payment_status: input.paymentStatus, payment_method: input.paymentMethod || 'pacote',
    payment_received_at: input.paymentStatus === 'pago' ? input.paymentDate : null,
  }).select('id').single();
  if (financeError || !finance) throw new Error('Não foi possível registrar o valor do pacote no financeiro: ' + financeError?.message);
  const { data, error } = await supabase.from('session_packages').insert({
    id: packageId, user_id: user.id, patient_id: input.patientId, source_financial_entry_id: financeId,
    package_name: packageName, total_sessions: input.totalSessions, completed_sessions: 0,
    initial_completed_sessions: 0, total_value: input.totalValue, payment_status: input.paymentStatus,
    payment_received_at: input.paymentStatus === 'pago' ? input.paymentDate : null,
  }).select('*').single();
  if (error || !data) {
    await supabase.from('financial_session_entries').delete().eq('id', financeId).eq('user_id', user.id);
    throw new Error('Não foi possível criar o pacote: ' + (error?.message || 'registro não retornado'));
  }
  return {
    id: String(data.id), userId: String(data.user_id), patientId: String(data.patient_id),
    packageName: String(data.package_name), totalSessions: Number(data.total_sessions),
    completedSessions: Number(data.completed_sessions), totalValue: Number(data.total_value),
    paymentStatus: data.payment_status as 'pago' | 'pendente',
    paymentReceivedAt: data.payment_received_at ? String(data.payment_received_at) : null,
    sourceFinancialEntryId: data.source_financial_entry_id ? String(data.source_financial_entry_id) : null,
  };
}

export async function markSessionPackagePaid(
  user: AuthSessionUser,
  input: { packageId: string; paymentDate: string; paymentMethod: string }
): Promise<void> {
  if (!input.packageId || !input.paymentDate || !input.paymentMethod) throw new Error('Informe o pacote, a data e a forma de pagamento.');
  const now = new Date().toISOString();
  if (user.mode !== 'supabase' || !supabase) {
    const pkg = sessionMemoryStore.sessionPackages.find((item) => item.id === input.packageId && item.userId === user.id);
    if (!pkg) throw new Error('Pacote não encontrado ou sem acesso.');
    if (pkg.cancellationStatus && pkg.cancellationStatus !== 'active') throw new Error('Não é possível receber um pacote cancelado.');
    if (pkg.paymentStatus === 'pago') return;
    if (!pkg.sourceFinancialEntryId) throw new Error('Este pacote não possui lançamento financeiro vinculado. Não foi criado outro lançamento para evitar duplicidade.');
    const finance = sessionMemoryStore.sessionFinances.find((item) => item.id === pkg.sourceFinancialEntryId && item.patientId === pkg.patientId);
    if (!finance) throw new Error('Lançamento financeiro original do pacote não encontrado. Nenhum novo lançamento foi criado.');
    sessionMemoryStore = {
      ...sessionMemoryStore,
      sessionFinances: sessionMemoryStore.sessionFinances.map((item) => item.id === finance.id
        ? { ...item, paymentStatus: 'pago', paymentMethod: input.paymentMethod, paymentReceivedAt: input.paymentDate, updatedAt: now }
        : item),
      sessionPackages: sessionMemoryStore.sessionPackages.map((item) => item.id === pkg.id
        ? { ...item, paymentStatus: 'pago', paymentReceivedAt: input.paymentDate }
        : item),
    };
    return;
  }

  const { data: pkg, error: packageError } = await supabase
    .from('session_packages')
    .select('id, patient_id, user_id, source_financial_entry_id, payment_status, cancellation_status')
    .eq('id', input.packageId)
    .eq('user_id', user.id)
    .single();
  if (packageError || !pkg) throw new Error('Pacote não encontrado ou sem acesso.');
  if (pkg.cancellation_status && pkg.cancellation_status !== 'active') throw new Error('Não é possível receber um pacote cancelado.');
  if (pkg.payment_status === 'pago') return;
  if (!pkg.source_financial_entry_id) throw new Error('Este pacote não possui lançamento financeiro vinculado. Não foi criado outro lançamento para evitar duplicidade.');

  const { data: finance, error: financeError } = await supabase
    .from('financial_session_entries')
    .update({ payment_status: 'pago', payment_method: input.paymentMethod, payment_received_at: input.paymentDate })
    .eq('id', pkg.source_financial_entry_id)
    .eq('user_id', user.id)
    .eq('patient_id', pkg.patient_id)
    .select('id')
    .maybeSingle();
  if (financeError || !finance) throw new Error('Não foi possível atualizar o lançamento financeiro original do pacote: ' + (financeError?.message || 'lançamento não encontrado.'));

  const { data: updatedPackage, error: updatePackageError } = await supabase
    .from('session_packages')
    .update({ payment_status: 'pago', payment_received_at: input.paymentDate, updated_at: now })
    .eq('id', input.packageId)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle();
  if (updatePackageError || !updatedPackage) {
    throw new Error('O lançamento financeiro foi atualizado, mas não foi possível sincronizar o status do pacote. Atualize a tela e tente novamente: ' + (updatePackageError?.message || 'pacote não encontrado.'));
  }
}

export async function linkAppointmentToSessionPackage(user: AuthSessionUser, packageId: string, appointmentId: string): Promise<void> {
 if (!packageId || !appointmentId) throw new Error('Selecione o pacote e o atendimento.');
 if (user.mode !== 'supabase' || !supabase) throw new Error('O controle de pacotes exige conexão com o Supabase.');
 const { data: pkg, error: pkgError } = await supabase.from('session_packages').select('id,patient_id,user_id,total_sessions,completed_sessions,cancellation_status').eq('id', packageId).eq('user_id', user.id).single();
 if (pkgError || !pkg) throw new Error('Pacote não encontrado ou sem acesso.');
 const { data: appt, error: apptError } = await supabase.from('appointments').select('id,patient_id,user_id').eq('id', appointmentId).eq('user_id', user.id).single();
 if (apptError || !appt || appt.patient_id !== pkg.patient_id) throw new Error('O atendimento não pertence ao paciente deste pacote.');
 if (pkg.cancellation_status !== 'active') throw new Error('Este pacote está cancelado e não aceita novas sessões.');
 if (Number(pkg.completed_sessions) >= Number(pkg.total_sessions)) throw new Error('Este pacote já foi totalmente utilizado.');
 const { error } = await supabase.from('session_package_appointments').insert({ user_id: user.id, package_id: packageId, appointment_id: appointmentId });
 if (error) throw new Error(error.code === '23505' ? 'Este atendimento já está vinculado a um pacote.' : 'Não foi possível vincular a sessão: ' + error.message);
}

export async function cancelSessionPackage(
  user: AuthSessionUser,
  input: { packageId: string; reason: string; refundStatus: 'none' | 'pending' | 'refunded'; refundDate?: string | null; refundMethod?: string | null }
): Promise<SessionPackage> {
  if (!input.packageId) throw new Error('Pacote não informado.');
  if (input.reason.trim().length < 3) throw new Error('Informe o motivo do cancelamento.');
  if (user.mode !== 'supabase' || !supabase) throw new Error('O cancelamento de pacotes exige conexão com o Supabase.');
  const { data, error } = await supabase.rpc('cancel_session_package', { p_package_id: input.packageId, p_reason: input.reason.trim(), p_refund_status: input.refundStatus, p_refund_date: input.refundDate || null, p_refund_method: input.refundMethod || null }).single();
  if (error || !data) throw new Error('Não foi possível cancelar o pacote: ' + (error?.message || 'registro não retornado'));
  const row = data as Record<string, unknown>;
  return { id: String(row.id), userId: String(row.user_id), patientId: String(row.patient_id), packageName: String(row.package_name), totalSessions: Number(row.total_sessions), completedSessions: Number(row.completed_sessions), totalValue: Number(row.total_value), paymentStatus: row.payment_status as 'pago' | 'pendente', paymentReceivedAt: row.payment_received_at ? String(row.payment_received_at) : null, sourceFinancialEntryId: row.source_financial_entry_id ? String(row.source_financial_entry_id) : null, cancellationStatus: row.cancellation_status as SessionPackage['cancellationStatus'], cancellationValue: Number(row.cancellation_value ?? 0), canceledAt: row.canceled_at ? String(row.canceled_at) : null, cancellationReason: row.cancellation_reason ? String(row.cancellation_reason) : null, refundAmount: Number(row.refund_amount ?? 0), refundStatus: row.refund_status as SessionPackage['refundStatus'], refundDate: row.refund_date ? String(row.refund_date) : null, refundMethod: row.refund_method ? String(row.refund_method) : null };
}

export async function markSessionPackageRefunded(
  user: AuthSessionUser,
  input: { packageId: string; refundDate: string; refundMethod: string }
): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) throw new Error('O controle de estornos exige conexão com o Supabase.');
  const { error } = await supabase.rpc('mark_session_package_refunded', { p_package_id: input.packageId, p_refund_date: input.refundDate, p_refund_method: input.refundMethod });
  if (error) throw new Error('Não foi possível registrar a devolução: ' + error.message);
}

export async function saveFinancialExpense(
  user: AuthSessionUser,
  expense: Omit<FinancialExpense, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<FinancialExpense> {
  if (!expense.description.trim()) throw new Error('Informe a descrição da despesa.');
  if (!Number.isFinite(expense.amount) || expense.amount <= 0) throw new Error('Informe um valor válido para a despesa.');
  const now = new Date().toISOString();
  const id = expense.id || generateUuid();
  if (user.mode !== 'supabase' || !supabase) {
    const existing = sessionMemoryStore.expenses.find((item) => item.id === id);
    const saved: FinancialExpense = { ...expense, id, userId: user.id, createdAt: existing?.createdAt ?? now, updatedAt: now };
    sessionMemoryStore = {
      ...sessionMemoryStore,
      expenses: existing
        ? sessionMemoryStore.expenses.map((item) => item.id === id ? saved : item)
        : [saved, ...sessionMemoryStore.expenses],
    };
    return saved;
  }
  const { data, error } = await supabase.from('financial_expenses').upsert({
    id,
    user_id: user.id,
    description: expense.description.trim(),
    category: expense.category,
    amount: expense.amount,
    due_date: expense.dueDate || null,
    payment_status: expense.paymentStatus,
    payment_method: expense.paymentMethod || null,
    paid_at: expense.paidAt || null,
    notes: expense.notes || '',
  }, { onConflict: 'id' }).select('*').single();
  if (error || !data) throw new Error(`Erro ao salvar despesa: ${error?.message || 'registro não retornado'}`);
  return mapFinancialExpenseFromDb(data as Record<string, unknown>);
}

export async function deleteFinancialExpense(user: AuthSessionUser, id: string): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = { ...sessionMemoryStore, expenses: sessionMemoryStore.expenses.filter((item) => item.id !== id) };
    return;
  }
  const { error } = await supabase.from('financial_expenses').delete().eq('id', id).eq('user_id', user.id);
  if (error) throw new Error(`Erro ao excluir despesa: ${error.message}`);
}

export async function deleteAppointment(user: AuthSessionUser, id: string): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = {
      ...sessionMemoryStore,
      appointments: sessionMemoryStore.appointments.filter((a) => a.id !== id),
      sessionFinances: sessionMemoryStore.sessionFinances.map((entry) =>
        entry.appointmentId === id ? { ...entry, appointmentId: null } : entry
      ),
    };
    return;
  }
  const { error } = await supabase
    .from('appointments')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);
  if (error) throw new Error(`Erro ao excluir atendimento: ${error.message}`);
}


export async function savePatientExercisePrescription(
  user: AuthSessionUser,
  value: Omit<PatientExercisePrescription, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<PatientExercisePrescription> {
  if (!value.patientId) throw new Error('Paciente não vinculado ao exercício.');
  const now = new Date().toISOString();
  const id = value.id || generateUuid();
  if (user.mode !== 'supabase' || !supabase) {
    const existing = sessionMemoryStore.exercisePrescriptions.find(x => x.id === id);
    const saved: PatientExercisePrescription = { ...value, id, userId: user.id, createdAt: existing?.createdAt ?? now, updatedAt: now };
    sessionMemoryStore = { ...sessionMemoryStore, exercisePrescriptions: existing
      ? sessionMemoryStore.exercisePrescriptions.map(x => x.id === id ? saved : x)
      : [saved, ...sessionMemoryStore.exercisePrescriptions] };
    return saved;
  }
  const { data, error } = await supabase.from('patient_exercise_prescriptions').upsert({
    id, user_id: user.id, patient_id: value.patientId, exercise_id: value.exerciseId,
    exercise_name: value.exerciseName, category: value.category, objective: value.objective,
    instructions: value.instructions, precautions: value.precautions, sets: value.sets,
    reps: value.reps, hold_seconds: value.holdSeconds, frequency: value.frequency,
    status: value.status, updated_at: now,
  }, { onConflict: 'id' }).select('*').single();
  if (error || !data) throw new Error(`Erro ao salvar exercício: ${error?.message}`);
  return convertDbExercisePrescription(data as Record<string, unknown>);
}

export async function savePatientExerciseLog(
  user: AuthSessionUser,
  value: Omit<PatientExerciseLog, 'id' | 'createdAt'> & { id?: string }
): Promise<PatientExerciseLog> {
  if (!value.patientId || !value.prescriptionId) throw new Error('Exercício ou paciente não vinculado.');
  const id = value.id || generateUuid();
  const now = new Date().toISOString();
  if (user.mode !== 'supabase' || !supabase) {
    const saved: PatientExerciseLog = { ...value, id, userId: user.id, createdAt: now };
    sessionMemoryStore = { ...sessionMemoryStore, exerciseLogs: [saved, ...sessionMemoryStore.exerciseLogs] };
    return saved;
  }
  const { data, error } = await supabase.from('patient_exercise_logs').insert({
    id, user_id: user.id, patient_id: value.patientId, prescription_id: value.prescriptionId,
    performed_at: value.performedAt || now, status: value.status,
    performed_sets: value.performedSets, performed_reps: value.performedReps, notes: value.notes.trim(),
  }).select('*').single();
  if (error || !data) throw new Error(`Erro ao registrar execução do exercício: ${error?.message}`);
  return mapExerciseLogFromDb(data as Record<string, unknown>);
}

export async function deletePatientExercisePrescription(user: AuthSessionUser, id: string): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = { ...sessionMemoryStore,
      exercisePrescriptions: sessionMemoryStore.exercisePrescriptions.filter(x => x.id !== id),
      exerciseLogs: sessionMemoryStore.exerciseLogs.filter(x => x.prescriptionId !== id) };
    return;
  }
  const { error } = await supabase.from('patient_exercise_prescriptions').delete().eq('id', id);
  if (error) throw new Error(`Erro ao remover exercício: ${error.message}`);
}

// ============================================================================
// ARQUIVAMENTO AUTOMÁTICO DE PDFs (Storage privado + metadados no banco)
// ============================================================================

export async function archiveClinicalPdf(
  user: AuthSessionUser,
  params: {
    patientId: string;
    relatedRecordId?: string | null;
    documentType: ClinicalDocumentType;
    title: string;
    specialtyId?: SpecialtyId | null;
    documentDate: string;
    blob: Blob;
    fileName: string;
  }
): Promise<ClinicalDocumentRecord> {
  if (!params.patientId) {
    throw new Error('Documento não pode ser arquivado sem vínculo com o ID do paciente.');
  }
  if (!params.blob || params.blob.size === 0) {
    throw new Error('Arquivo PDF inválido ou vazio.');
  }

  const now = new Date().toISOString();
  const id = generateUuid();
  const contentDigest = await crypto.subtle.digest('SHA-256', await params.blob.arrayBuffer());
  const contentSha256 = Array.from(new Uint8Array(contentDigest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  const safeFile = `${sanitizeFilePart(params.fileName.replace(/\.pdf$/i, ''), 'Documento')}.pdf`;
  const storagePath = `${user.id}/${params.patientId}/${params.documentType}/${Date.now()}_${safeFile}`;

  if (user.mode !== 'supabase' || !supabase) {
    const duplicate = sessionMemoryStore.documents.find((d) =>
      d.patientId === params.patientId &&
      d.relatedRecordId === (params.relatedRecordId ?? null) &&
      d.documentType === params.documentType &&
      d.contentSha256 === contentSha256
    );
    if (duplicate) return duplicate;

    const existingVersions = sessionMemoryStore.documents.filter(
      (d) => d.patientId === params.patientId && d.documentType === params.documentType
    );
    const nextVersion =
      existingVersions.length > 0
        ? Math.max(...existingVersions.map((d) => d.version)) + 1
        : 1;

    const record: ClinicalDocumentRecord = {
      id,
      userId: user.id,
      patientId: params.patientId,
      relatedRecordId: params.relatedRecordId ?? null,
      documentType: params.documentType,
      title: params.title,
      specialtyId: params.specialtyId ?? null,
      documentDate: params.documentDate || now.split('T')[0],
      professionalName: user.fullName || PROFESSIONAL_INFO.therapistName,
      professionalCrefito: user.crefito || PROFESSIONAL_INFO.crefito,
      version: nextVersion,
      storageBucket: CLINICAL_DOCUMENTS_BUCKET,
      storagePath,
      fileName: params.fileName,
      fileSizeBytes: params.blob.size,
      mimeType: 'application/pdf',
      contentSha256,
      createdAt: now,
      updatedAt: now,
      localBlob: params.blob,
    };

    sessionMemoryStore = {
      ...sessionMemoryStore,
      documents: [record, ...sessionMemoryStore.documents],
    };
    return record;
  }

  // Pré-verificação rápida; a proteção definitiva contra concorrência é o índice único no PostgreSQL.
  if (params.relatedRecordId) {
    const { data: duplicate, error: duplicateError } = await supabase
      .from('clinical_documents')
      .select('*')
      .eq('user_id', user.id)
      .eq('patient_id', params.patientId)
      .eq('related_record_id', params.relatedRecordId)
      .eq('document_type', params.documentType)
      .eq('content_sha256', contentSha256)
      .maybeSingle();
    if (duplicateError) throw new Error(`Não foi possível verificar documentos existentes: ${duplicateError.message}`);
    if (duplicate) return mapDocumentFromDb(duplicate as Record<string, unknown>);
  }

  // 1. Upload binário para o Storage privado.
  // Em Safari/iOS, falhas transitórias de rede podem aparecer como "Load failed"
  // sem que a requisição chegue a gerar um registro de erro no Storage.
  const storage = supabase.storage.from(CLINICAL_DOCUMENTS_BUCKET);
  let uploadError: { message: string } | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await storage.upload(storagePath, params.blob, {
        contentType: 'application/pdf',
        // Reutiliza o mesmo caminho: se a primeira resposta se perdeu após
        // o servidor gravar o arquivo, a segunda tentativa substitui o mesmo objeto.
        upsert: attempt > 0,
      });

      uploadError = result.error;
    } catch (error) {
      uploadError = {
        message: error instanceof Error ? error.message : String(error || 'erro de rede desconhecido'),
      };
    }

    if (!uploadError) break;

    const isNetworkFailure = /load failed|failed to fetch|network|timeout|connection|abort/i.test(uploadError.message);
    if (!isNetworkFailure || attempt === 1) break;

    await new Promise((resolve) => window.setTimeout(resolve, 900));
  }

  if (uploadError) {
    throw new Error(
      `Falha ao enviar PDF para o Storage: ${uploadError.message}. O PDF foi gerado, mas não foi possível confirmar o arquivamento. Verifique a conexão e tente novamente.`
    );
  }

  // 2. Calcular próxima versão do tipo de documento para este paciente
  const { data: existingRows } = await supabase
    .from('clinical_documents')
    .select('version')
    .eq('patient_id', params.patientId)
    .eq('document_type', params.documentType)
    .order('version', { ascending: false })
    .limit(1);

  const nextVersion = existingRows && existingRows.length > 0 ? Number(existingRows[0].version) + 1 : 1;

  // 3. Inserir metadados confirmados no PostgreSQL (sem Base64!)
  const { data: inserted, error: dbError } = await supabase
    .from('clinical_documents')
    .insert({
      id,
      user_id: user.id,
      patient_id: params.patientId,
      related_record_id:
        params.relatedRecordId && params.relatedRecordId.length === 36
          ? params.relatedRecordId
          : null,
      document_type: params.documentType,
      title: params.title,
      specialty_id: params.specialtyId ?? null,
      document_date: params.documentDate || now.split('T')[0],
      professional_name: user.fullName || PROFESSIONAL_INFO.therapistName,
      professional_crefito: user.crefito || PROFESSIONAL_INFO.crefito,
      version: nextVersion,
      storage_bucket: CLINICAL_DOCUMENTS_BUCKET,
      storage_path: storagePath,
      file_name: params.fileName,
      file_size_bytes: params.blob.size,
      mime_type: 'application/pdf',
      content_sha256: contentSha256,
    })
    .select('*')
    .single();

  if (dbError || !inserted) {
    // Se outra chamada arquivou o mesmo conteúdo simultaneamente, retorna o registro vencedor.
    if (dbError?.code === '23505' && params.relatedRecordId) {
      await supabase.storage.from(CLINICAL_DOCUMENTS_BUCKET).remove([storagePath]);
      const { data: duplicate, error: lookupError } = await supabase
        .from('clinical_documents')
        .select('*')
        .eq('user_id', user.id)
        .eq('patient_id', params.patientId)
        .eq('related_record_id', params.relatedRecordId)
        .eq('document_type', params.documentType)
        .eq('content_sha256', contentSha256)
        .maybeSingle();
      if (!lookupError && duplicate) return mapDocumentFromDb(duplicate as Record<string, unknown>);
    }
    // Rollback do arquivo no Storage para manter integridade transacional
    await supabase.storage.from(CLINICAL_DOCUMENTS_BUCKET).remove([storagePath]);
    throw new Error(`Falha ao registrar metadados do documento: ${dbError?.message || 'erro desconhecido'}`);
  }

  return mapDocumentFromDb(inserted as Record<string, unknown>);
}

export async function getDocumentAccessUrl(
  user: AuthSessionUser,
  doc: ClinicalDocumentRecord
): Promise<{ url: string; isObjectUrl: boolean }> {
  if (user.mode !== 'supabase' || !supabase) {
    if (!doc.localBlob) {
      throw new Error('Arquivo PDF disponível apenas durante a sessão em que foi gerado (configure o Supabase para armazenamento permanente).');
    }
    return {
      url: URL.createObjectURL(doc.localBlob),
      isObjectUrl: true,
    };
  }

  const { data, error } = await supabase.storage
    .from(doc.storageBucket || CLINICAL_DOCUMENTS_BUCKET)
    .createSignedUrl(doc.storagePath, 120);

  if (error || !data?.signedUrl) {
    throw new Error(`Não foi possível gerar URL assinada temporária: ${error?.message || 'arquivo indisponível'}`);
  }

  return {
    url: data.signedUrl,
    isObjectUrl: false,
  };
}

export async function deleteClinicalDocument(
  user: AuthSessionUser,
  doc: ClinicalDocumentRecord
): Promise<void> {
  if (user.mode !== 'supabase' || !supabase) {
    sessionMemoryStore = {
      ...sessionMemoryStore,
      documents: sessionMemoryStore.documents.filter((d) => d.id !== doc.id),
    };
    return;
  }

  if (doc.storagePath) {
    await supabase.storage
      .from(doc.storageBucket || CLINICAL_DOCUMENTS_BUCKET)
      .remove([doc.storagePath]);
  }

  const { error } = await supabase.from('clinical_documents').delete().eq('id', doc.id);
  if (error) {
    throw new Error(`Erro ao excluir documento: ${error.message}`);
  }
}

export function buildClinicalBackupPayload(
  user: AuthSessionUser,
  snapshot: ClinicalStoreSnapshot
): string {
  const sanitizedDocs = snapshot.documents.map(({ localBlob: _omit, ...rest }) => rest);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      application: PROFESSIONAL_INFO.appName,
      responsibleProfessional: user.fullName,
      crefito: user.crefito,
      dataMode: user.mode,
      counts: {
        patients: snapshot.patients.length,
        assessments: snapshot.assessments.length,
        evolutions: snapshot.evolutions.length,
        reassessments: snapshot.reassessments.length,
        treatmentPlans: snapshot.treatmentPlans.length,
        appointments: snapshot.appointments.length,
        documents: sanitizedDocs.length,
      },
      records: {
        ...snapshot,
        documents: sanitizedDocs,
      },
    },
    null,
    2
  );
}
