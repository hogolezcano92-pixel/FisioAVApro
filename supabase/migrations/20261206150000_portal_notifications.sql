-- Notificações bidirecionais para mensagens e documentos compartilhados no portal.
create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  patient_id uuid not null,
  notification_type text not null check (notification_type in ('message', 'document_shared')),
  title text not null,
  message text not null,
  entity_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists user_notifications_user_created_idx
  on public.user_notifications (user_id, created_at desc);
create index if not exists user_notifications_user_unread_idx
  on public.user_notifications (user_id, created_at desc)
  where read_at is null;

alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from anon;
grant select on public.user_notifications to authenticated;
grant update (read_at) on public.user_notifications to authenticated;

drop policy if exists "Users read their own notifications" on public.user_notifications;
create policy "Users read their own notifications"
  on public.user_notifications for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users mark their own notifications read" on public.user_notifications;
create policy "Users mark their own notifications read"
  on public.user_notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.notify_portal_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
  notification_title text;
  notification_message text;
begin
  if new.sender_role = 'patient' then
    target_user_id := new.professional_user_id;
    notification_title := 'Nova mensagem do paciente';
    notification_message := 'Você recebeu uma nova mensagem na Central do Paciente.';
  else
    select access.patient_user_id into target_user_id
    from public.patient_portal_access as access
    where access.patient_id = new.patient_id
      and access.professional_user_id = new.professional_user_id
      and access.active = true
    order by access.linked_at desc
    limit 1;
    notification_title := 'Nova mensagem do fisioterapeuta';
    notification_message := 'Seu fisioterapeuta enviou uma nova mensagem.';
  end if;

  if target_user_id is not null and target_user_id <> new.sender_user_id then
    insert into public.user_notifications
      (user_id, patient_id, notification_type, title, message, entity_id)
    values
      (target_user_id, new.patient_id, 'message', notification_title, notification_message, new.id);
  end if;
  return new;
end;
$$;

create or replace function private.notify_portal_document_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
begin
  if new.record_type <> 'document' then
    return new;
  end if;

  select access.patient_user_id into target_user_id
  from public.patient_portal_access as access
  where access.patient_id = new.patient_id
    and access.professional_user_id = new.professional_user_id
    and access.active = true
  order by access.linked_at desc
  limit 1;

  if target_user_id is not null then
    insert into public.user_notifications
      (user_id, patient_id, notification_type, title, message, entity_id)
    values
      (target_user_id, new.patient_id, 'document_shared',
       'Novo documento disponível', 'Seu fisioterapeuta compartilhou um documento com você.', new.record_id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_portal_message on public.patient_portal_messages;
create trigger trg_notify_portal_message
  after insert on public.patient_portal_messages
  for each row execute function private.notify_portal_message();

drop trigger if exists trg_notify_portal_document_share on public.patient_portal_shares;
create trigger trg_notify_portal_document_share
  after insert on public.patient_portal_shares
  for each row execute function private.notify_portal_document_share();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_notifications'
  ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
end $$;
