import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Check, FileText, MessageCircle, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

type NotificationRow = {
  id: string;
  patient_id: string;
  notification_type: 'message' | 'document_shared';
  title: string;
  message: string;
  entity_id: string | null;
  created_at: string;
  read_at: string | null;
};

type Props = {
  onOpenNotification?: (notification: NotificationRow) => void;
};

const formatTime = (value: string) => new Date(value).toLocaleString('pt-BR', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
});

export const NotificationsBell: React.FC<Props> = ({ onOpenNotification }) => {
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const unreadCount = useMemo(() => items.filter(item => !item.read_at).length, [items]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!active || error || !data.user) return;
      setUserId(data.user.id);
      void supabase.from('user_notifications')
        .select('id,patient_id,notification_type,title,message,entity_id,created_at,read_at')
        .eq('user_id', data.user.id)
        .order('created_at', { ascending: false })
        .limit(40)
        .then(({ data: rows }) => {
          if (active) setItems((rows ?? []) as NotificationRow[]);
        });
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUserId(session?.user.id ?? null);
      if (!session?.user) setItems([]);
    });
    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase.channel('user-notifications-' + userId)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'user_notifications',
        filter: 'user_id=eq.' + userId,
      }, payload => {
        const incoming = payload.new as NotificationRow;
        if (incoming?.id) setItems(current => current.some(item => item.id === incoming.id)
          ? current : [incoming, ...current].slice(0, 40));
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'user_notifications',
        filter: 'user_id=eq.' + userId,
      }, payload => {
        const updated = payload.new as NotificationRow;
        if (updated?.id) setItems(current => current.map(item => item.id === updated.id ? updated : item));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId]);

  const markRead = async (item: NotificationRow) => {
    if (!supabase || item.read_at) return;
    const readAt = new Date().toISOString();
    setItems(current => current.map(row => row.id === item.id ? { ...row, read_at: readAt } : row));
    const { error } = await supabase.from('user_notifications').update({ read_at: readAt }).eq('id', item.id);
    if (error) setItems(current => current.map(row => row.id === item.id ? { ...row, read_at: null } : row));
  };

  const markAllRead = async () => {
    if (!supabase || !userId || unreadCount === 0) return;
    setBusy(true);
    const readAt = new Date().toISOString();
    setItems(current => current.map(row => row.read_at ? row : { ...row, read_at: readAt }));
    const { error } = await supabase.from('user_notifications').update({ read_at: readAt })
      .eq('user_id', userId).is('read_at', null);
    if (error) {
      const { data } = await supabase.from('user_notifications')
        .select('id,patient_id,notification_type,title,message,entity_id,created_at,read_at')
        .eq('user_id', userId).order('created_at', { ascending: false }).limit(40);
      setItems((data ?? []) as NotificationRow[]);
    }
    setBusy(false);
  };

  if (!userId) return null;

  return (
    <div className="relative z-[80]">
      <button type="button" onClick={() => setOpen(value => !value)}
        aria-label={unreadCount ? `Notificações: ${unreadCount} não lidas` : 'Notificações'}
        aria-expanded={open}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
        <Bell size={20}/>
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && <>
        <button aria-label="Fechar notificações" className="fixed inset-0 z-[81] cursor-default" onClick={() => setOpen(false)}/>
        <section className="fixed right-3 top-[4.5rem] z-[82] w-[min(390px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:right-0 sm:top-14 sm:w-[min(92vw,390px)]">
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div><h2 className="font-bold text-[#0B1F3A]">Notificações</h2><p className="text-xs text-slate-500">{unreadCount} não lida(s)</p></div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && <button type="button" disabled={busy} onClick={() => void markAllRead()} className="text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50">Marcar todas como lidas</button>}
              <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={17}/></button>
            </div>
          </header>
          <div className="max-h-[min(65vh,440px)] overflow-y-auto">
            {items.length === 0 ? <div className="px-5 py-10 text-center"><Bell className="mx-auto mb-2 text-slate-300" size={27}/><p className="text-sm font-semibold text-slate-600">Tudo em dia</p><p className="mt-1 text-xs text-slate-400">Suas notificações aparecerão aqui.</p></div> :
              items.map(item => <button key={item.id} type="button" onClick={() => { void markRead(item); setOpen(false); onOpenNotification?.(item); }}
                className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-blue-50/70 ${item.read_at ? 'bg-white' : 'bg-blue-50/50'}`}>
                <span className={`mt-0.5 rounded-xl p-2 ${item.notification_type === 'message' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {item.notification_type === 'message' ? <MessageCircle size={17}/> : <FileText size={17}/>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-800">{item.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{item.message}</span>
                  <span className="mt-1 block text-[11px] text-slate-400">{formatTime(item.created_at)}</span>
                </span>
                {!item.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Não lida"/>}
                {item.read_at && <Check className="mt-2 shrink-0 text-slate-300" size={14}/>}
              </button>)}
          </div>
        </section>
      </>}
    </div>
  );
};
