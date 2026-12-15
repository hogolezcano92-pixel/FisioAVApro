-- Acesso de colaboradores a prontuários específicos, somente leitura.
-- O e-mail é comparado com o claim assinado do Supabase Auth (não com user_metadata).

DO $
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'patients_id_user_id_unique') THEN
    ALTER TABLE public.patients ADD CONSTRAINT patients_id_user_id_unique UNIQUE (id, user_id);
  END IF;
END $;

CREATE TABLE IF NOT EXISTS public.clinical_collaborator_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL,
  collaborator_email text NOT NULL CHECK (length(trim(collaborator_email)) > 3),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_collaborator_access_patient_owner_fkey
    FOREIGN KEY (patient_id, owner_user_id)
    REFERENCES public.patients(id, user_id) ON DELETE CASCADE,
  CONSTRAINT clinical_collaborator_access_unique
    UNIQUE (owner_user_id, patient_id, collaborator_email)
);

DO $
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clinical_collaborator_email_normalized') THEN
    ALTER TABLE public.clinical_collaborator_access
      ADD CONSTRAINT clinical_collaborator_email_normalized
      CHECK (collaborator_email = lower(trim(collaborator_email)));
  END IF;
END $;

CREATE INDEX IF NOT EXISTS clinical_collaborator_access_email_active_idx
  ON public.clinical_collaborator_access (lower(collaborator_email), patient_id)
  WHERE active = true;

ALTER TABLE public.clinical_collaborator_access ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinical_collaborator_access TO authenticated;

DROP POLICY IF EXISTS clinical_collaborator_owner_select ON public.clinical_collaborator_access;
CREATE POLICY clinical_collaborator_owner_select
  ON public.clinical_collaborator_access FOR SELECT TO authenticated
  USING (owner_user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS clinical_collaborator_email_select ON public.clinical_collaborator_access;
CREATE POLICY clinical_collaborator_email_select
  ON public.clinical_collaborator_access FOR SELECT TO authenticated
  USING (active = true AND lower(collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), '')));
DROP POLICY IF EXISTS clinical_collaborator_owner_insert ON public.clinical_collaborator_access;
CREATE POLICY clinical_collaborator_owner_insert
  ON public.clinical_collaborator_access FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS clinical_collaborator_owner_update ON public.clinical_collaborator_access;
CREATE POLICY clinical_collaborator_owner_update
  ON public.clinical_collaborator_access FOR UPDATE TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (owner_user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS clinical_collaborator_owner_delete ON public.clinical_collaborator_access;
CREATE POLICY clinical_collaborator_owner_delete
  ON public.clinical_collaborator_access FOR DELETE TO authenticated
  USING (owner_user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS patients_collaborator_select ON public.patients;
CREATE POLICY patients_collaborator_select
  ON public.patients FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = patients.id AND a.owner_user_id = patients.user_id
      AND a.active = true
      AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS assessments_collaborator_select ON public.assessments;
CREATE POLICY assessments_collaborator_select
  ON public.assessments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = assessments.patient_id AND a.owner_user_id = assessments.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS evolutions_collaborator_select ON public.evolutions;
CREATE POLICY evolutions_collaborator_select
  ON public.evolutions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = evolutions.patient_id AND a.owner_user_id = evolutions.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS reassessments_collaborator_select ON public.reassessments;
CREATE POLICY reassessments_collaborator_select
  ON public.reassessments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = reassessments.patient_id AND a.owner_user_id = reassessments.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS treatment_plans_collaborator_select ON public.treatment_plans;
CREATE POLICY treatment_plans_collaborator_select
  ON public.treatment_plans FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = treatment_plans.patient_id AND a.owner_user_id = treatment_plans.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS appointments_collaborator_select ON public.appointments;
CREATE POLICY appointments_collaborator_select
  ON public.appointments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = appointments.patient_id AND a.owner_user_id = appointments.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS clinical_documents_collaborator_select ON public.clinical_documents;
CREATE POLICY clinical_documents_collaborator_select
  ON public.clinical_documents FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = clinical_documents.patient_id AND a.owner_user_id = clinical_documents.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS patient_exercise_prescriptions_collaborator_select ON public.patient_exercise_prescriptions;
CREATE POLICY patient_exercise_prescriptions_collaborator_select
  ON public.patient_exercise_prescriptions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = patient_exercise_prescriptions.patient_id AND a.owner_user_id = patient_exercise_prescriptions.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));
DROP POLICY IF EXISTS patient_exercise_logs_collaborator_select ON public.patient_exercise_logs;
CREATE POLICY patient_exercise_logs_collaborator_select
  ON public.patient_exercise_logs FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clinical_collaborator_access a
    WHERE a.patient_id = patient_exercise_logs.patient_id AND a.owner_user_id = patient_exercise_logs.user_id
      AND a.active = true AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
  ));

DROP POLICY IF EXISTS clinical_docs_storage_collaborator_select ON storage.objects;
CREATE POLICY clinical_docs_storage_collaborator_select
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'clinical-documents'
    AND EXISTS (
      SELECT 1 FROM public.clinical_documents d
      JOIN public.clinical_collaborator_access a
        ON a.patient_id = d.patient_id AND a.owner_user_id = d.user_id AND a.active = true
      WHERE d.storage_bucket = objects.bucket_id AND d.storage_path = objects.name
        AND lower(a.collaborator_email) = lower(coalesce((SELECT auth.jwt() ->> 'email'), ''))
    )
  );
