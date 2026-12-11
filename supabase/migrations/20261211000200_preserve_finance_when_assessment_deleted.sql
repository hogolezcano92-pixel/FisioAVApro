ALTER TABLE public.financial_session_entries
  DROP CONSTRAINT IF EXISTS financial_session_entries_assessment_id_fkey;

ALTER TABLE public.financial_session_entries
  ADD CONSTRAINT financial_session_entries_assessment_id_fkey
  FOREIGN KEY (assessment_id, patient_id, user_id)
  REFERENCES public.assessments (id, patient_id, user_id)
  ON DELETE SET NULL (assessment_id);
