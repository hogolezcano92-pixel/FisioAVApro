drop policy if exists account_deletion_requests_select_own on public.account_deletion_requests;
drop policy if exists account_deletion_requests_insert_own on public.account_deletion_requests;

create policy account_deletion_requests_select_own
  on public.account_deletion_requests
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  );

create policy account_deletion_requests_insert_own
  on public.account_deletion_requests
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and lower(requested_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and status = 'pending'
    and (select (auth.jwt() ->> 'is_anonymous')::boolean) is false
  );
