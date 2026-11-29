drop policy if exists account_deletion_requests_admin_select on public.account_deletion_requests;
drop policy if exists account_deletion_requests_admin_update on public.account_deletion_requests;

create policy account_deletion_requests_admin_select
  on public.account_deletion_requests
  for select to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'lezcanohugo662@gmail.com'
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  );

create policy account_deletion_requests_admin_update
  on public.account_deletion_requests
  for update to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'lezcanohugo662@gmail.com'
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  )
  with check (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'lezcanohugo662@gmail.com'
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  );
