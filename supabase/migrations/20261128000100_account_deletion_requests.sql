create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  requested_email text not null,
  status text not null default 'pending'
    check (status in ('pending', 'in_review', 'completed', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  resolution_note text
);

create index account_deletion_requests_user_created_idx
  on public.account_deletion_requests (user_id, created_at desc);

create unique index account_deletion_requests_one_open_per_user_idx
  on public.account_deletion_requests (user_id)
  where user_id is not null and status in ('pending', 'in_review');

alter table public.account_deletion_requests enable row level security;

grant select, insert on public.account_deletion_requests to authenticated;

create policy account_deletion_requests_select_own
  on public.account_deletion_requests
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy account_deletion_requests_insert_own
  on public.account_deletion_requests
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and lower(requested_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and status = 'pending'
  );

comment on table public.account_deletion_requests is
  'Solicitações autenticadas de encerramento de conta. Não apaga automaticamente dados clínicos ou arquivos.';
