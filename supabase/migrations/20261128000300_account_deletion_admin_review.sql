alter table public.account_deletion_requests
  drop constraint if exists account_deletion_requests_status_check;

alter table public.account_deletion_requests
  add constraint account_deletion_requests_status_check
  check (status in ('pending', 'in_review', 'approved', 'completed', 'rejected'));

create policy account_deletion_requests_admin_select
  on public.account_deletion_requests
  for select to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'lezcanohugo662@gmail.com');

grant update (status, reviewed_at, resolution_note)
  on public.account_deletion_requests to authenticated;

create policy account_deletion_requests_admin_update
  on public.account_deletion_requests
  for update to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'lezcanohugo662@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'lezcanohugo662@gmail.com');

comment on policy account_deletion_requests_admin_select on public.account_deletion_requests is
  'Acesso administrativo restrito ao e-mail autorizado para revisar solicitações de encerramento.';
