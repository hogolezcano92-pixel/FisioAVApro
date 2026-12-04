alter table public.appointments
  add column if not exists session_value numeric(10,2);
