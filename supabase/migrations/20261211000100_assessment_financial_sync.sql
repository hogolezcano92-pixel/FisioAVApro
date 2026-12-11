ALTER TABLE public.financial_session_entries
  ADD COLUMN IF NOT EXISTS assessment_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'assessments_id_patient_user_key'
      AND conrelid = 'public.assessments'::regclass
  ) THEN
    ALTER TABLE public.assessments
      ADD CONSTRAINT assessments_id_patient_user_key
      UNIQUE (id, patient_id, user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'financial_session_entries_assessment_id_fkey'
      AND conrelid = 'public.financial_session_entries'::regclass
  ) THEN
    ALTER TABLE public.financial_session_entries
      ADD CONSTRAINT financial_session_entries_assessment_id_fkey
      FOREIGN KEY (assessment_id, patient_id, user_id)
      REFERENCES public.assessments (id, patient_id, user_id)
      ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'financial_session_entries_assessment_id_key'
      AND conrelid = 'public.financial_session_entries'::regclass
  ) THEN
    ALTER TABLE public.financial_session_entries
      ADD CONSTRAINT financial_session_entries_assessment_id_key
      UNIQUE (assessment_id);
  END IF;
END $$;
