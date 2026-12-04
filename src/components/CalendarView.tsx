import React, { useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus, X } from 'lucide-react';
import { AppointmentRecord, PatientRecord, SpecialtyId } from '../types/clinical';
import { SPECIALTIES } from '../data/specialties';
import { formatDatePtBr } from '../utils/calculations';

interface CalendarViewProps {
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
  onSaveAppointment: (value: Omit<AppointmentRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<AppointmentRecord>;
  onDeleteAppointment: (id: string) => Promise<void>;
  onBack: () => void;
  onOpenPatient: (patientId: string) => void;
}

const localDate = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
const weekdays = [
  { value: 1, label: 'Seg' }, { value: 2, label: 'Ter' }, { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' }, { value: 5, label: 'Sex' }, { value: 6, label: 'Sáb' },
  { value: 0, label: 'Dom' },
];

export const CalendarView: React.FC<CalendarViewProps> = ({ patients, appointments, onSaveAppointment, onDeleteAppointment, onBack, onOpenPatient }) => {
  const today = localDate(new Date());
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(today);
  const [modalOpen, setModalOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [repeat, setRepeat] = useState(false);
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [time, setTime] = useState('08:00');
  const [duration, setDuration] = useState(50);
  const [specialtyId, setSpecialtyId] = useState<SpecialtyId>('ortopedia');
  const [notes, setNotes] = useState('');
  const [sessionValue, setSessionValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [pendingAction, setPendingAction] = useState<{ appointment: AppointmentRecord; action: 'cancel' | 'delete' | 'reschedule' } | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(today);
  const [rescheduleTime, setRescheduleTime] = useState('08:00');
  const [actionBusy, setActionBusy] = useState(false);

  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const monthDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells: Array<string | null> = Array(offset).fill(null);
    for (let d = 1; d <= count; d++) cells.push(localDate(new Date(month.getFullYear(), month.getMonth(), d)));
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [month]);
  const monthPrefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const monthAppointments = appointments.filter((a) => a.scheduledDate.startsWith(monthPrefix) && a.status !== 'cancelado');
  const selectedAppointments = appointments
    .filter((a) => a.scheduledDate === selectedDate && a.status !== 'cancelado')
    .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  const upcoming = appointments.filter((a) => a.scheduledDate >= today && a.status === 'agendado')
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.scheduledTime.localeCompare(b.scheduledTime)).slice(0, 6);

  const executeAppointmentAction = async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    try {
      if (pendingAction.action === 'cancel') {
        await onSaveAppointment({ ...pendingAction.appointment, status: 'cancelado' });
        setSuccessMessage('Agendamento cancelado. O histórico foi preservado.');
      } else if (pendingAction.action === 'reschedule') {
        const original = pendingAction.appointment;
        const start = Number(rescheduleTime.slice(0, 2)) * 60 + Number(rescheduleTime.slice(3, 5));
        const conflict = appointments.some((a) => {
          if (a.id === original.id || a.scheduledDate !== rescheduleDate || a.status !== 'agendado') return false;
          const existingStart = Number(a.scheduledTime.slice(0, 2)) * 60 + Number(a.scheduledTime.slice(3, 5));
          return start < existingStart + a.durationMinutes && existingStart < start + original.durationMinutes;
        });
        if (conflict) { setError('Este horário conflita com outro atendimento já agendado. Escolha outro horário.'); return; }
        await onSaveAppointment({ ...original, status: 'cancelado' });
        await onSaveAppointment({ patientId: original.patientId, specialtyId: original.specialtyId, scheduledDate: rescheduleDate, scheduledTime: rescheduleTime, durationMinutes: original.durationMinutes, attendanceMode: original.attendanceMode, appointmentType: original.appointmentType, status: 'agendado', notes: original.notes, sessionValue: original.sessionValue ?? null });
        setSelectedDate(rescheduleDate);
        const newMonth = new Date(`${rescheduleDate}T12:00:00`);
        setMonth(new Date(newMonth.getFullYear(), newMonth.getMonth(), 1));
        setSuccessMessage(`Sessão reagendada para ${formatDatePtBr(rescheduleDate)} às ${rescheduleTime}. O agendamento anterior foi preservado como cancelado.`);
      } else {
        await onDeleteAppointment(pendingAction.appointment.id);
        setSuccessMessage('Agendamento excluído definitivamente.');
      }
      setPendingAction(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar o agendamento.');
    } finally {
      setActionBusy(false);
    }
  };

  const openModal = () => {
    setPatientId(patients[0]?.id || '');
    setStartDate(selectedDate);
    setEndDate(selectedDate);
    setRepeat(false);
    setDays([1, 3, 5]);
    setTime('08:00');
    setDuration(50);
    setSpecialtyId('ortopedia');
    setNotes('');
    setSessionValue('');
    setError('');
    setSuccessMessage('');
    setModalOpen(true);
  };

  const toggleDay = (day: number) => setDays((current) => current.includes(day) ? current.filter((d) => d !== day) : [...current, day]);

  const createAppointments = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!patientId) { setError('Selecione um paciente.'); return; }
    if (!startDate || !endDate || endDate < startDate) { setError('Confira o período selecionado.'); return; }
    if (repeat && days.length === 0) { setError('Selecione pelo menos um dia da semana.'); return; }

    const dates: string[] = [];
    const cursor = new Date(`${startDate}T12:00:00`);
    const last = new Date(`${(repeat ? endDate : startDate)}T12:00:00`);
    while (cursor <= last) {
      if (!repeat || days.includes(cursor.getDay())) dates.push(localDate(cursor));
      cursor.setDate(cursor.getDate() + 1);
      if (dates.length > 250) break;
    }
    if (!dates.length) { setError('Nenhuma data corresponde aos dias selecionados neste período.'); return; }

    const startMinutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const endMinutes = startMinutes + duration;
    const available = dates.filter((date) => {
      return !appointments.some((a) => {
        if (a.scheduledDate !== date || a.status === 'cancelado') return false;
        const existingStart = Number(a.scheduledTime.slice(0, 2)) * 60 + Number(a.scheduledTime.slice(3, 5));
        const existingEnd = existingStart + a.durationMinutes;
        return startMinutes < existingEnd && existingStart < endMinutes;
      });
    });
    if (!available.length) { setError('Todos os horários do período conflitam com atendimentos já agendados.'); return; }

    setSaving(true);
    try {
      for (const date of available) {
        await onSaveAppointment({
          patientId,
          specialtyId,
          scheduledDate: date,
          scheduledTime: time,
          durationMinutes: duration,
          attendanceMode: 'Domiciliar',
          appointmentType: 'sessao',
          status: 'agendado',
          notes: notes.trim(),
          sessionValue: sessionValue.trim() ? Number(sessionValue.replace(',', '.')) : null,
        });
      }
      setSelectedDate(available[0]);
      const firstSavedDate = new Date(`${available[0]}T12:00:00`);
      setMonth(new Date(firstSavedDate.getFullYear(), firstSavedDate.getMonth(), 1));
      setSuccessMessage(`${available.length} atendimento(s) agendado(s).${dates.length > available.length ? ` ${dates.length - available.length} data(s) foram ignoradas por conflito de horário.` : ''}`);
      setModalOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir os agendamentos.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-3 py-4 sm:px-6 sm:py-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Painel inicial</button>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div><h1 className="text-2xl font-bold text-[#0B1F3A]">Agenda inteligente</h1><p className="mt-1 text-sm text-slate-500">Organize sessões, recorrências e horários por paciente.</p></div>
          <button type="button" onClick={openModal} disabled={!patients.length} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"><Plus className="h-4 w-4" /> Agendar atendimento</button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-blue-50 p-3"><strong className="block text-xl text-blue-800">{appointments.filter(a=>a.status==='agendado' && a.scheduledDate>=today).length}</strong><span className="text-xs text-slate-600">Agendados</span></div>
          <div className="rounded-xl bg-emerald-50 p-3"><strong className="block text-xl text-emerald-800">{appointments.filter(a=>a.status==='realizado').length}</strong><span className="text-xs text-slate-600">Realizados</span></div>
          <div className="rounded-xl bg-slate-50 p-3"><strong className="block text-xl text-slate-800">{monthAppointments.length}</strong><span className="text-xs text-slate-600">Neste mês</span></div>
        </div>
      </section>

      {successMessage && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{successMessage}</div>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_0.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <button type="button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Mês anterior"><ChevronLeft className="h-5 w-5"/></button>
            <h2 className="font-semibold capitalize text-[#0B1F3A]">{month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</h2>
            <button type="button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Próximo mês"><ChevronRight className="h-5 w-5"/></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d=><div key={d} className="py-2 text-[11px] font-semibold text-slate-500">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((date,index)=>{
              const count = date ? monthAppointments.filter(a=>a.scheduledDate===date).length : 0;
              const active = date===selectedDate;
              return <button key={date||`empty-${index}`} type="button" disabled={!date} onClick={()=>date&&setSelectedDate(date)} className={`relative flex min-h-12 flex-col items-center justify-center rounded-lg text-sm ${active?'bg-blue-700 text-white':date===today?'bg-blue-50 font-bold text-blue-800':'text-slate-700 hover:bg-slate-100'} ${!date?'invisible':''}`}>
                {date ? Number(date.slice(-2)) : ''}
                {count>0&&<span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${active?'bg-white':'bg-blue-600'}`} />}
              </button>;
            })}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="mb-3 font-semibold text-[#0B1F3A]">Atendimentos de {formatDatePtBr(selectedDate)}</h3>
            {selectedAppointments.length===0?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Nenhum atendimento nesta data.</p>:<div className="space-y-2">
              {selectedAppointments.map(a=><div key={a.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="flex min-w-0 items-center gap-3"><div className="shrink-0 rounded-lg bg-blue-50 p-2 text-blue-700"><Clock3 className="h-4 w-4"/></div><div className="min-w-0"><div className="break-words font-semibold text-sm text-slate-800">{a.scheduledTime} · {patientMap.get(a.patientId)?.fullName||'Paciente'}</div><div className="mt-0.5 text-xs text-slate-500">{a.durationMinutes} min · {a.status}</div></div></div>
                <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:shrink-0 sm:flex-wrap sm:items-center sm:justify-end">
                  <button type="button" onClick={()=>onOpenPatient(a.patientId)} className="min-h-9 rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50">Prontuário</button>
                  {a.status === 'agendado' && <button type="button" onClick={()=>{setError('');setRescheduleDate(a.scheduledDate);setRescheduleTime(a.scheduledTime);setPendingAction({appointment:a,action:'reschedule'});}} className="min-h-9 rounded-lg border border-blue-200 px-3 py-2 text-center text-xs font-semibold text-blue-800 hover:bg-blue-50">Reagendar</button>}
                  {a.status === 'agendado' && <button type="button" onClick={()=>{setError('');setPendingAction({appointment:a,action:'cancel'});}} className="min-h-9 rounded-lg border border-amber-200 px-3 py-2 text-center text-xs font-semibold text-amber-800 hover:bg-amber-50">Cancelar</button>}
                  {a.status !== 'realizado' && <button type="button" onClick={()=>{setError('');setPendingAction({appointment:a,action:'delete'});}} className="min-h-9 rounded-lg border border-red-200 px-3 py-2 text-center text-xs font-semibold text-red-700 hover:bg-red-50">Excluir</button>}
                </div>
              </div>)}
            </div>}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-[#0B1F3A]"><CalendarDays className="h-4 w-4 text-blue-700"/> Próximos atendimentos</h2>
            {upcoming.length===0?<p className="text-sm text-slate-500">Nenhum atendimento futuro agendado.</p>:<div className="space-y-3">{upcoming.map(a=><button key={a.id} type="button" onClick={()=>{setSelectedDate(a.scheduledDate);setMonth(new Date(new Date(a.scheduledDate+'T12:00:00').getFullYear(),new Date(a.scheduledDate+'T12:00:00').getMonth(),1));}} className="w-full rounded-lg border border-slate-100 p-3 text-left hover:border-blue-200 hover:bg-blue-50/40"><div className="flex items-center justify-between gap-2"><strong className="text-sm text-slate-800">{patientMap.get(a.patientId)?.fullName||'Paciente'}</strong><span className="text-xs font-semibold text-blue-700">{a.scheduledTime}</span></div><span className="text-xs text-slate-500">{formatDatePtBr(a.scheduledDate)}</span></button>)}</div>}
          </section>
          {!patients.length&&<div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Cadastre um paciente antes de criar um agendamento.</div>}
        </aside>
      </div>

      {pendingAction && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
        <div role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
          <h2 className="text-lg font-bold text-[#0B1F3A]">{pendingAction.action === 'cancel' ? 'Cancelar agendamento?' : pendingAction.action === 'reschedule' ? 'Reagendar sessão?' : 'Excluir agendamento?'}</h2>
          <p className="text-sm text-slate-600">{pendingAction.action === 'cancel'
            ? 'A sessão será marcada como cancelada e deixará de aparecer entre os atendimentos ativos. O registro será preservado no histórico.'
            : pendingAction.action === 'reschedule'
              ? 'Escolha a nova data e horário. O agendamento original será preservado como cancelado e uma nova sessão será criada para o mesmo paciente.'
              : 'Esta ação removerá definitivamente este agendamento da agenda. Ela não apaga evoluções ou documentos já registrados no prontuário.'}</p>
          <div className="rounded-lg bg-slate-50 p-3 text-sm"><strong>{patientMap.get(pendingAction.appointment.patientId)?.fullName || 'Paciente'}</strong><div className="text-xs text-slate-500">{formatDatePtBr(pendingAction.appointment.scheduledDate)} às {pendingAction.appointment.scheduledTime}</div></div>
          {pendingAction.action === 'reschedule' && <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium text-slate-700">Nova data<input type="date" min={today} value={rescheduleDate} onChange={e=>setRescheduleDate(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" /></label><label className="text-sm font-medium text-slate-700">Novo horário<input type="time" value={rescheduleTime} onChange={e=>setRescheduleTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" /></label></div>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2"><button type="button" disabled={actionBusy} onClick={()=>{setPendingAction(null);setError('');}} className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Voltar</button><button type="button" disabled={actionBusy} onClick={executeAppointmentAction} className={`min-h-10 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-60 ${pendingAction.action === 'cancel' ? 'bg-amber-700 hover:bg-amber-800' : pendingAction.action === 'reschedule' ? 'bg-blue-700 hover:bg-blue-800' : 'bg-red-700 hover:bg-red-800'}`}>{actionBusy ? 'Processando...' : pendingAction.action === 'cancel' ? 'Confirmar cancelamento' : pendingAction.action === 'reschedule' ? 'Confirmar reagendamento' : 'Excluir definitivamente'}</button></div>
        </div>
      </div>}
      {modalOpen&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"><form onSubmit={createAppointments} className="max-h-[92vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between"><div><h2 className="text-lg font-bold text-[#0B1F3A]">Novo agendamento</h2><p className="text-xs text-slate-500">Vinculado diretamente ao prontuário.</p></div><button type="button" onClick={()=>setModalOpen(false)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Fechar"><X className="h-5 w-5"/></button></div>
        <label className="block text-sm font-medium text-slate-700">Paciente<select required value={patientId} onChange={e=>setPatientId(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"><option value="">Selecione</option>{patients.map(p=><option key={p.id} value={p.id}>{p.fullName}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium text-slate-700">Data inicial<input required type="date" value={startDate} onChange={e=>{setStartDate(e.target.value);if(!repeat)setEndDate(e.target.value);}} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"/></label><label className="text-sm font-medium text-slate-700">Data final<input required type="date" min={startDate} disabled={!repeat} value={endDate} onChange={e=>setEndDate(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 disabled:bg-slate-100"/></label></div>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={repeat} onChange={e=>{setRepeat(e.target.checked);if(!e.target.checked)setEndDate(startDate);}} className="h-4 w-4"/> Repetir atendimento em dias da semana até a data final</label>
        {repeat&&<div><div className="mb-2 text-xs font-semibold text-slate-600">Dias da semana</div><div className="flex flex-wrap gap-2">{weekdays.map(d=><button key={d.value} type="button" onClick={()=>toggleDay(d.value)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${days.includes(d.value)?'border-blue-700 bg-blue-50 text-blue-800':'border-slate-200 text-slate-600'}`}>{d.label}</button>)}</div></div>}
        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium text-slate-700">Horário<input required type="time" value={time} onChange={e=>setTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"/></label><label className="text-sm font-medium text-slate-700">Duração<select value={duration} onChange={e=>setDuration(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"><option value={30}>30 minutos</option><option value={40}>40 minutos</option><option value={50}>50 minutos</option><option value={60}>60 minutos</option><option value={90}>90 minutos</option></select></label></div>
        <label className="block text-sm font-medium text-slate-700">Especialidade<select value={specialtyId} onChange={e=>setSpecialtyId(e.target.value as SpecialtyId)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3">{SPECIALTIES.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="block text-sm font-medium text-slate-700">Valor da sessão (R$) <span className="font-normal text-slate-500">— opcional</span><input type="number" min="0" step="0.01" value={sessionValue} onChange={e=>setSessionValue(e.target.value)} placeholder="Ex.: 150,00" className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"/><span className="mt-1 block text-xs font-normal text-slate-500">Será lançado como A receber somente quando o atendimento for marcado como realizado.</span></label>
        <label className="block text-sm font-medium text-slate-700">Observações (opcional)<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 p-3"/></label>
        {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={()=>setModalOpen(false)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Cancelar</button><button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white disabled:opacity-60">{saving?'Salvando agenda...':'Criar agendamentos'}</button></div>
      </form></div>}
    </div>
  );
};
