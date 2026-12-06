import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, CalendarDays, CheckCircle2, ClipboardList, FileText, MessageCircle, Send, ShieldCheck, Clock3, Dumbbell, Home, RefreshCw, ArrowRight, ArrowLeft, ClipboardCheck, Stethoscope, FileDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { NotificationsBell } from './NotificationsBell';
import { AccountDeletionRequest } from './AccountDeletionRequest';
import { EXERCISE_ATLAS } from '../assets/exerciseAtlas';
import { BELL_EXERCISE_IMAGES } from '../assets/bellExerciseImages';
import { BELL_SMILE_IMAGE } from '../assets/bellSmileImage';

type Assessment = { id:string; specialty_id:string; evaluation_date:string; data:any };
type Document = { id:string; title:string; document_type:string; document_date:string; professional_name:string; professional_crefito:string; storage_bucket:string; storage_path:string; file_name:string };
type Exercise = { id:string; exercise_id:string; exercise_name:string; category:string; objective:string; instructions:string; precautions:string; sets:number; reps:string; hold_seconds:number; frequency:string };
type ExerciseLog = { id:string; prescription_id:string; performed_at:string; status:'realizado'|'nao_realizado'; notes:string };
type Evolution = { id:string; specialty_id:string; session_date:string; session_time:string; professional_name:string; data:any };
type Appointment = { id:string; scheduled_date:string; scheduled_time:string; duration_minutes:number; attendance_mode:string; appointment_type:string; status:string; specialty_id:string };
type Reassessment = { id:string; specialty_id:string; evaluation_date:string; data:any };
type Plan = { id:string; title:string; kinetic_diagnosis:string; short_term_goals:string; medium_term_goals:string; long_term_goals:string; interventions:string; frequency:string; precautions:string; status:string; start_date:string; expected_end_date:string|null };
type Message = { id:string; sender_role:'patient'|'professional'; body:string; created_at:string };
type Tab = 'inicio'|'evolucao'|'exercicios'|'agenda'|'documentos'|'mensagens';

const specialties:Record<string,string> = { ortopedia:'Ortopedia e Traumatologia','neurologia-adulto':'Neurologia Adulto','paralisia-facial':'Paralisia Facial',geriatria:'Fisioterapia em Geriatria',cardiorrespiratoria:'Cardiorrespiratória',pediatria:'Fisioterapia Pediátrica' };
const documentTypeNames:Record<string,string> = { avaliacao_inicial:'Avaliação fisioterapêutica',ficha_anamnese:'Ficha de anamnese',relatorio_fisioterapeutico:'Relatório fisioterapêutico',evolucao_clinica:'Evolução clínica',reavaliacao_funcional:'Reavaliação funcional',relatorio_comparativo:'Relatório comparativo',plano_terapeutico:'Plano terapêutico',prontuario_completo:'Prontuário completo',relatorio_alta:'Relatório de alta',encaminhamento:'Encaminhamento',declaracao_outros:'Declaração / Outros' };
const datePt=(v?:string|null)=>v?new Date(v+'T12:00:00').toLocaleDateString('pt-BR'):'—';
const dateTimePt=(v:string)=>new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const exerciseImagePositions:Record<string,{col:number;row:number}>={'ankle-pumps':{col:0,row:0},'sit-to-stand':{col:1,row:0},'heel-raises':{col:2,row:0},'knee-extension':{col:3,row:0},'seated-march':{col:0,row:1},'shoulder-flexion':{col:1,row:1},'scapular-retraction':{col:2,row:1},bridging:{col:3,row:1},'seated-weight-shift':{col:0,row:2},'diaphragmatic-breathing':{col:1,row:2},'facial-smile':{col:2,row:2}};
const PortalCard:React.FC<{title:string;children:React.ReactNode;icon?:React.ReactNode}> = ({title,children,icon})=><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2 text-[#0B1F3A]">{icon}<h2 className="font-bold">{title}</h2></div>{children}</section>;

const ExerciseThumbnail:React.FC<{id:string;name:string}> = ({id,name})=>{const p=exerciseImagePositions[id];const facialImage=id==='facial-smile'?BELL_SMILE_IMAGE:BELL_EXERCISE_IMAGES[id];if(facialImage)return <div className="h-28 w-32 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-50"><img src={facialImage} alt={'Ilustração de '+name} className="h-full w-full object-cover" loading="lazy"/></div>;return p?<div role="img" aria-label={'Ilustração de '+name} className="h-28 w-32 shrink-0 rounded-xl border border-slate-100 bg-slate-50" style={{backgroundImage:'url('+EXERCISE_ATLAS+')',backgroundRepeat:'no-repeat',backgroundSize:'400% 300%',backgroundPosition:((p.col/3)*100)+'% '+((p.row/2)*100)+'%'}}/>:<div className="flex h-28 w-32 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Dumbbell size={30}/></div>};
const lines=(v:string)=>String(v||'').split(/\n|\r/).map(x=>x.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean);

export const PatientPortalWorkspace:React.FC<{patientId:string;patientName:string;assessments:Assessment[];documents:Document[];onOpenDocument:(doc:Document)=>void}> = ({patientId,patientName,assessments,documents,onOpenDocument})=>{
  const [tab,setTab]=useState<Tab>('inicio');
  const [selectedDocumentCategory,setSelectedDocumentCategory]=useState<string|null>(null);
  const [exercises,setExercises]=useState<Exercise[]>([]);
  const [logs,setLogs]=useState<ExerciseLog[]>([]);
  const [evolutions,setEvolutions]=useState<Evolution[]>([]);
  const [appointments,setAppointments]=useState<Appointment[]>([]);
  const [plans,setPlans]=useState<Plan[]>([]);
  const [reassessments,setReassessments]=useState<Reassessment[]>([]);
  const [messages,setMessages]=useState<Message[]>([]);
  const messagesListRef=useRef<HTMLDivElement|null>(null);
  const [professionalId,setProfessionalId]=useState('');
  const [draft,setDraft]=useState('');
  const [logNotes,setLogNotes]=useState<Record<string,string>>({});
  const [loading,setLoading]=useState(true);
  const [sending,setSending]=useState(false);
  const [busyExercise,setBusyExercise]=useState('');
  const [error,setError]=useState('');

  const load=useCallback(async()=>{
    if(!supabase)return;
    setLoading(true);setError('');
    try{
      const access=await supabase.from('patient_portal_access').select('professional_user_id').eq('patient_id',patientId).eq('active',true).maybeSingle();
      if(access.error)throw access.error;
      if(!access.data)throw new Error('Vínculo de acesso não encontrado. Entre novamente com seu código.');
      setProfessionalId(access.data.professional_user_id);
      const [ex,lg,ev,ap,tp,ra,msg]=await Promise.all([
        supabase.from('patient_exercise_prescriptions').select('id,exercise_id,exercise_name,category,objective,instructions,precautions,sets,reps,hold_seconds,frequency').eq('patient_id',patientId).eq('status','ativo').order('created_at',{ascending:false}),
        supabase.from('patient_portal_exercise_logs').select('id,prescription_id,performed_at,status,notes').eq('patient_id',patientId).order('performed_at',{ascending:false}),
        supabase.from('evolutions').select('id,specialty_id,session_date,session_time,professional_name,data').eq('patient_id',patientId).order('session_date',{ascending:false}),
        supabase.from('appointments').select('id,scheduled_date,scheduled_time,duration_minutes,attendance_mode,appointment_type,status,specialty_id').eq('patient_id',patientId).order('scheduled_date',{ascending:true}),
        supabase.from('treatment_plans').select('id,title,kinetic_diagnosis,short_term_goals,medium_term_goals,long_term_goals,interventions,frequency,precautions,status,start_date,expected_end_date').eq('patient_id',patientId).order('start_date',{ascending:false}),
        supabase.from('reassessments').select('id,specialty_id,evaluation_date,data').eq('patient_id',patientId).order('evaluation_date',{ascending:false}),
        supabase.from('patient_portal_messages').select('id,sender_role,body,created_at').eq('patient_id',patientId).order('created_at',{ascending:true}),
      ]);
      for(const result of [ex,lg,ev,ap,tp,ra,msg])if(result.error)throw result.error;
      setExercises((ex.data||[]) as Exercise[]);setLogs((lg.data||[]) as ExerciseLog[]);
      setEvolutions((ev.data||[]) as Evolution[]);setAppointments((ap.data||[]) as Appointment[]);
      setPlans((tp.data||[]) as Plan[]);setReassessments((ra.data||[]) as Reassessment[]);setMessages((msg.data||[]) as Message[]);
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível carregar as informações.');}
    finally{setLoading(false);}
  },[patientId]);

  useEffect(()=>{void load();},[load]);

  // Atualiza evolução e agenda sem reiniciar o carregamento de todo o portal.
  const refreshClinicalRecords=useCallback(async()=>{
    if(!supabase||!patientId)return;
    const [ev,ap]=await Promise.all([
      supabase.from('evolutions').select('id,specialty_id,session_date,session_time,professional_name,data').eq('patient_id',patientId).order('session_date',{ascending:false}),
      supabase.from('appointments').select('id,scheduled_date,scheduled_time,duration_minutes,attendance_mode,appointment_type,status,specialty_id').eq('patient_id',patientId).order('scheduled_date',{ascending:true}),
    ]);
    if(ev.error)throw ev.error;
    if(ap.error)throw ap.error;
    setEvolutions((ev.data||[]) as Evolution[]);
    setAppointments((ap.data||[]) as Appointment[]);
  },[patientId]);

  useEffect(()=>{
    if(!supabase||!patientId||!professionalId)return;
    const refresh=()=>{void refreshClinicalRecords().catch(e=>setError(e instanceof Error?e.message:'Não foi possível atualizar a evolução e a agenda.'));};
    const channel=supabase.channel('patient-portal-live-'+patientId)
      .on('postgres_changes',{event:'*',schema:'public',table:'evolutions',filter:'patient_id=eq.'+patientId},refresh)
      .on('postgres_changes',{event:'*',schema:'public',table:'appointments',filter:'patient_id=eq.'+patientId},refresh)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'patient_portal_messages',filter:'patient_id=eq.'+patientId},payload=>{
        const incoming=payload.new as Message;
        if(incoming?.id&&incoming.sender_role&&incoming.body){
          setMessages(current=>current.some(item=>item.id===incoming.id)?current:[...current,incoming].sort((a,b)=>a.created_at.localeCompare(b.created_at)));
        }
      })
      .subscribe();
    const onFocus=()=>refresh();
    const onVisibility=()=>{if(document.visibilityState==='visible')refresh();};
    window.addEventListener('focus',onFocus);
    document.addEventListener('visibilitychange',onVisibility);
    return ()=>{
      void supabase.removeChannel(channel);
      window.removeEventListener('focus',onFocus);
      document.removeEventListener('visibilitychange',onVisibility);
    };
  },[patientId,professionalId,refreshClinicalRecords]);

  // Rola apenas a lista interna quando chega uma mensagem.
  // Evita scrollIntoView na página inteira, que pode tirar o foco do textarea
  // e fechar o teclado virtual no Safari/iOS.
  useEffect(()=>{
    if(tab==='mensagens' && messagesListRef.current){
      messagesListRef.current.scrollTop=messagesListRef.current.scrollHeight;
    }
  },[messages]);
  const nextAppointment=useMemo(()=>appointments.filter(a=>a.status==='agendado'&&a.scheduled_date>=new Date().toISOString().slice(0,10)).sort((a,b)=>a.scheduled_date.localeCompare(b.scheduled_date))[0],[appointments]);
  // Sessões concluídas ficam visíveis mesmo quando não existe evolução clínica associada.
  const completedAppointments=useMemo(()=>appointments.filter(a=>String(a.status||'').toLowerCase()==='realizado').sort((a,b)=>b.scheduled_date.localeCompare(a.scheduled_date)||(b.scheduled_time||'').localeCompare(a.scheduled_time||'')),[appointments]);
  const registeredSessionCount=useMemo(()=>completedAppointments.filter(a=>!evolutions.some(e=>e.session_date===a.scheduled_date&&(!a.scheduled_time||!e.session_time||a.scheduled_time.slice(0,5)===e.session_time.slice(0,5)))).length+evolutions.length,[completedAppointments,evolutions]);
  const doneCount=logs.filter(l=>l.status==='realizado').length;
  const latestLogByExercise=(id:string)=>logs.find(l=>l.prescription_id===id);

  const markExercise=async(ex:Exercise,status:'realizado'|'nao_realizado')=>{
    if(!supabase)return;setBusyExercise(ex.id);setError('');
    try{
      const {data:userData,error:userError}=await supabase.auth.getUser();if(userError)throw userError;
      if(!userData.user)throw new Error('Sua sessão expirou. Entre novamente.');
      const {error:insertError}=await supabase.from('patient_portal_exercise_logs').insert({patient_id:patientId,prescription_id:ex.id,patient_user_id:userData.user.id,status,notes:logNotes[ex.id]||''});
      if(insertError)throw insertError;
      setLogNotes(v=>({...v,[ex.id]:''}));await load();
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível registrar o exercício.');}
    finally{setBusyExercise('');}
  };

  const sendMessage=async(e:React.FormEvent)=>{
    e.preventDefault();if(!supabase||!draft.trim()||!professionalId)return;
    setSending(true);setError('');
    try{
      const {data:userData,error:userError}=await supabase.auth.getUser();if(userError)throw userError;
      if(!userData.user)throw new Error('Sua sessão expirou. Entre novamente.');
      const {error:insertError}=await supabase.from('patient_portal_messages').insert({patient_id:patientId,professional_user_id:professionalId,sender_user_id:userData.user.id,sender_role:'patient',body:draft.trim()});
      if(insertError)throw insertError;setDraft('');await load();
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível enviar sua mensagem.');}
    finally{setSending(false);}
  };

  const tabs:[Tab,string,React.ReactNode][]=[
    ['inicio','Início',<Home size={16}/>],['agenda','Agenda',<CalendarDays size={16}/>],['exercicios','Meus exercícios',<Dumbbell size={16}/>],['evolucao','Minha evolução',<Activity size={16}/>],['documentos','Avaliações e docs.',<FileText size={16}/>],['mensagens','Mensagens',<MessageCircle size={16}/>]
  ];
  return <div className="space-y-5">
    <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#07182D] via-[#0B2B50] to-[#1D4ED8] p-6 text-white shadow-xl shadow-blue-950/10 sm:p-8"><div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full border-[28px] border-white/5"/><div className="pointer-events-none absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-cyan-300/10 blur-3xl"/><div className="relative flex flex-wrap items-center justify-between gap-4"><div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-blue-100"><ShieldCheck size={14}/> ACOMPANHAMENTO INDIVIDUAL</div><p className="text-sm text-blue-100">Olá, seja bem-vindo(a)!</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{patientName}</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-blue-100/90">Aqui você acompanha sua evolução, consulta seus exercícios e encontra as informações compartilhadas pelo seu fisioterapeuta.</p></div><div className="hidden h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-inner sm:flex"><Activity className="h-8 w-8 text-cyan-100"/></div></div></section>
    <section className="rounded-3xl border border-slate-200/80 bg-white/90 p-3 shadow-[0_12px_35px_-25px_rgba(15,35,65,0.35)] sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-3 px-1"><div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600">Seu espaço</p><h2 className="mt-0.5 text-base font-bold text-[#0B1F3A]">O que deseja consultar?</h2></div><div className="flex shrink-0 items-center gap-2"><NotificationsBell onOpenNotification={(item) => setTab(item.notification_type === 'message' ? 'mensagens' : 'documentos')} /><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">Menu do paciente</span></div></div>
      <nav className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Navegação da área do paciente">{tabs.map(([id,label,icon])=>{
        const theme:Record<Tab,{active:string;idle:string;icon:string}>={
          inicio:{active:'from-slate-700 to-slate-900',idle:'from-slate-50 to-slate-100 border-slate-200 text-slate-700 hover:border-slate-300',icon:'text-slate-700'},
          agenda:{active:'from-blue-600 to-cyan-600',idle:'from-blue-50 to-cyan-50 border-blue-100 text-blue-800 hover:border-blue-300',icon:'text-blue-700'},
          exercicios:{active:'from-emerald-600 to-teal-600',idle:'from-emerald-50 to-teal-50 border-emerald-100 text-emerald-800 hover:border-emerald-300',icon:'text-emerald-700'},
          evolucao:{active:'from-violet-600 to-purple-600',idle:'from-violet-50 to-purple-50 border-violet-100 text-violet-800 hover:border-violet-300',icon:'text-violet-700'},
          documentos:{active:'from-sky-600 to-indigo-600',idle:'from-sky-50 to-indigo-50 border-sky-100 text-sky-800 hover:border-sky-300',icon:'text-sky-700'},
          mensagens:{active:'from-amber-500 to-orange-500',idle:'from-amber-50 to-orange-50 border-amber-100 text-amber-900 hover:border-amber-300',icon:'text-amber-700'}
        }[id];
        return <button key={id} type="button" aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)} className={`group flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-2xl border bg-gradient-to-br px-2 py-3 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${tab===id?'border-transparent '+theme.active+' text-white shadow-lg':' '+theme.idle}`}><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tab===id?'bg-white/20 text-white':'bg-white/90 '+theme.icon+' shadow-sm'}`}>{icon}</span><span className="text-[11px] font-bold leading-tight sm:text-xs">{label}</span></button>;
      })}</nav>
    </section>
    {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {loading?<div className="rounded-xl bg-white p-8 text-center text-slate-500"><RefreshCw className="mx-auto mb-2 animate-spin"/>Carregando seu acompanhamento...</div>:<>
      {tab==='inicio'&&<div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {label:'Avaliações',value:assessments.length,tab:'documentos' as Tab,style:'from-sky-500 to-blue-600',icon:<Activity size={19}/>},
            {label:'Exercícios ativos',value:exercises.length,tab:'exercicios' as Tab,style:'from-emerald-500 to-teal-600',icon:<Dumbbell size={19}/>},
            {label:'Sessões registradas',value:registeredSessionCount,tab:'evolucao' as Tab,style:'from-violet-500 to-purple-600',icon:<Clock3 size={19}/>},
            {label:'Reavaliações',value:reassessments.length,tab:'evolucao' as Tab,style:'from-amber-500 to-orange-500',icon:<ClipboardList size={19}/>}
          ].map(item=><button key={item.label} type="button" onClick={()=>setTab(item.tab)} className={`group flex min-h-[112px] items-center justify-between gap-2 rounded-2xl bg-gradient-to-br ${item.style} p-4 text-left text-white shadow-md transition duration-200 hover:-translate-y-1 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600`}>
            <span><span className="block text-3xl font-extrabold tabular-nums">{item.value}</span><span className="mt-1 block text-xs font-semibold text-white/90">{item.label}</span></span><span className="rounded-xl bg-white/20 p-2.5">{item.icon}</span>
          </button>)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 via-blue-600 to-cyan-500 p-5 text-white shadow-lg shadow-blue-900/10">
            <div className="absolute -right-7 -top-8 h-32 w-32 rounded-full border-[18px] border-white/10"/>
            <div className="relative flex items-start gap-3"><span className="rounded-xl bg-white/15 p-3"><CalendarDays size={23}/></span><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-wider text-blue-100">Sua agenda</p><h2 className="mt-1 text-lg font-bold">Próximo atendimento</h2>
              {nextAppointment?<><p className="mt-3 text-2xl font-extrabold">{datePt(nextAppointment.scheduled_date)}</p><p className="mt-1 text-sm text-white/95">{nextAppointment.scheduled_time||'Horário a confirmar'} · {nextAppointment.duration_minutes} min</p><p className="mt-1 text-xs text-blue-100">{specialties[nextAppointment.specialty_id]||nextAppointment.specialty_id} · {nextAppointment.attendance_mode}</p></>:<p className="mt-3 text-sm text-blue-50">Nenhum atendimento futuro foi liberado na agenda.</p>}
              <button type="button" onClick={()=>setTab('agenda')} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-700 transition hover:bg-blue-50">Ver minha agenda <ArrowRight size={16}/></button>
            </div></div>
          </section>
          <PortalCard title="Plano de tratamento" icon={<ClipboardList className="text-violet-600"/>}>{plans.length?plans.slice(0,1).map(p=><div key={p.id}><p className="font-semibold">{p.title}</p><p className="mt-1 text-sm text-slate-600">{p.kinetic_diagnosis}</p><p className="mt-2 text-xs text-slate-500">Frequência: {p.frequency||'A combinar'}</p></div>):<p className="text-sm text-slate-500">Nenhum plano foi compartilhado.</p>}</PortalCard>
        </div>
        <PortalCard title="Últimas atualizações" icon={<Clock3 className="text-blue-700"/>}>{evolutions.slice(0,3).length?evolutions.slice(0,3).map(e=><div key={e.id} className="border-b py-2 last:border-0"><p className="text-sm font-semibold">{specialties[e.specialty_id]||e.specialty_id} · {datePt(e.session_date)}</p><p className="text-xs text-slate-500">{e.data?.patientResponse||e.data?.endingCondition||'Atendimento registrado pelo fisioterapeuta'}</p></div>):<p className="text-sm text-slate-500">Nenhuma evolução foi liberada ainda.</p>}</PortalCard>
      </div>}
      {tab==='evolucao'&&<div className="space-y-5">
        <PortalCard title="Sessões realizadas" icon={<CheckCircle2 className="text-emerald-600"/>}>{completedAppointments.length===0?<p className="text-sm text-slate-500">Nenhuma sessão concluída foi registrada na agenda.</p>:<div className="divide-y">{completedAppointments.map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold">{datePt(a.scheduled_date)} · {a.scheduled_time||'Horário não informado'}</p><p className="text-sm text-slate-600">{specialties[a.specialty_id]||a.specialty_id} · {a.appointment_type==='avaliacao'?'Avaliação':'Sessão'} · {a.duration_minutes} min</p><p className="text-xs text-slate-500">Atendimento concluído conforme registro da agenda.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Realizado</span></div>)}</div>}</PortalCard>
        <PortalCard title="Minha evolução funcional" icon={<Activity className="text-emerald-600"/>}>{assessments.length===0&&evolutions.length===0&&plans.length===0&&reassessments.length===0?<p className="text-sm text-slate-500">Seu fisioterapeuta ainda não compartilhou registros de evolução.</p>:<>
          {assessments.map(a=><article key={a.id} className="mb-3 rounded-xl border p-4"><p className="font-semibold">{specialties[a.specialty_id]||a.specialty_id} · Avaliação de {datePt(a.evaluation_date)}</p>{a.data?.synthesis?.kineticFunctionalDiagnosis&&<p className="mt-2 text-sm"><strong>Diagnóstico funcional:</strong> {a.data.synthesis.kineticFunctionalDiagnosis}</p>}{a.data?.synthesis?.shortTermGoals&&<p className="mt-2 text-sm"><strong>Objetivos iniciais:</strong> {a.data.synthesis.shortTermGoals}</p>}{a.data?.synthesis?.functionalPrognosis&&<p className="mt-2 text-sm"><strong>Prognóstico:</strong> {a.data.synthesis.functionalPrognosis}</p>}</article>)}
          {plans.map(p=><article key={p.id} className="mb-3 rounded-xl border p-4"><p className="font-semibold">{p.title}</p>{p.short_term_goals&&<p className="mt-2 text-sm"><strong>Curto prazo:</strong> {p.short_term_goals}</p>}{p.medium_term_goals&&<p className="mt-2 text-sm"><strong>Médio prazo:</strong> {p.medium_term_goals}</p>}{p.long_term_goals&&<p className="mt-2 text-sm"><strong>Longo prazo:</strong> {p.long_term_goals}</p>}{p.interventions&&<p className="mt-2 text-sm"><strong>Condutas:</strong> {p.interventions}</p>}</article>)}
          {reassessments.map(r=><article key={r.id} className="mb-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4"><p className="font-semibold">Reavaliação · {specialties[r.specialty_id]||r.specialty_id} · {datePt(r.evaluation_date)}</p>{r.data?.clinicalEvolutionSummary&&<p className="mt-2 text-sm">{r.data.clinicalEvolutionSummary}</p>}{r.data?.achievedGoals&&<p className="mt-2 text-sm"><strong>Metas alcançadas:</strong> {r.data.achievedGoals}</p>}{r.data?.pendingGoals&&<p className="mt-2 text-sm"><strong>Metas em andamento:</strong> {r.data.pendingGoals}</p>}{r.data?.newTreatmentPlan&&<p className="mt-2 text-sm"><strong>Plano atualizado:</strong> {r.data.newTreatmentPlan}</p>}</article>)}
          {evolutions.map(e=><article key={e.id} className="mb-3 rounded-xl border p-4"><p className="font-semibold">{datePt(e.session_date)} · {e.session_time||''}</p>{e.data?.patientResponse&&<p className="mt-2 text-sm"><strong>Resposta ao atendimento:</strong> {e.data.patientResponse}</p>}{e.data?.guidance&&<p className="mt-2 text-sm"><strong>Orientações:</strong> {e.data.guidance}</p>}{e.data?.proceduresPerformed&&<p className="mt-2 text-sm"><strong>Procedimentos:</strong> {e.data.proceduresPerformed}</p>}</article>)}
        </>}</PortalCard>
      </div>}
      {tab==='exercicios'&&<div className="space-y-4">{exercises.length===0?<PortalCard title="Meus exercícios" icon={<Dumbbell className="text-blue-700"/>}><p className="text-sm text-slate-500">Nenhum exercício domiciliar foi liberado ainda. Quando seu fisioterapeuta prescrever e compartilhar, ele aparecerá aqui.</p></PortalCard>:exercises.map(ex=><article key={ex.id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-2"><div className="flex min-w-0 items-start gap-3"><ExerciseThumbnail id={ex.exercise_id} name={ex.exercise_name}/><div><span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">{ex.category}</span><h2 className="mt-2 text-lg font-bold text-[#0B1F3A]">{ex.exercise_name}</h2></div></div><span className="text-xs text-slate-500">{ex.frequency||'Frequência a combinar'}</span></div>{ex.objective&&<p className="mt-2 text-sm text-slate-600">{ex.objective}</p>}<div className="mt-3 grid gap-3 sm:grid-cols-3"><div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Séries</p><p className="font-semibold">{ex.sets}</p></div><div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Repetições</p><p className="font-semibold">{ex.reps}</p></div><div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Sustentação</p><p className="font-semibold">{ex.hold_seconds?ex.hold_seconds+' s':'Não se aplica'}</p></div></div><div className="mt-4"><p className="text-sm font-semibold">Como realizar</p><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">{lines(ex.instructions).map((step,i)=><li key={i}>{step}</li>)}</ol></div>{ex.precautions&&<p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900"><strong>Atenção:</strong> {ex.precautions}</p>}<div className="mt-4 border-t pt-3"><label className="block text-xs font-medium text-slate-600">Observação (opcional)<textarea value={logNotes[ex.id]||''} onChange={e=>setLogNotes(v=>({...v,[ex.id]:e.target.value}))} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" placeholder="Conte como foi a realização..."/></label><div className="mt-3 flex flex-wrap gap-2"><button disabled={busyExercise===ex.id} onClick={()=>void markExercise(ex,'realizado')} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><CheckCircle2 className="mr-1 inline" size={15}/>Consegui realizar</button><button disabled={busyExercise===ex.id} onClick={()=>void markExercise(ex,'nao_realizado')} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Não consegui realizar</button></div>{latestLogByExercise(ex.id)&&<p className="mt-2 text-xs text-slate-500">Último registro: {dateTimePt(latestLogByExercise(ex.id)!.performed_at)} · {latestLogByExercise(ex.id)!.status==='realizado'?'Realizado':'Não realizado'}</p>}</div></article>)}</div>}
      {tab==='agenda'&&<PortalCard title="Minha agenda" icon={<CalendarDays className="text-blue-700"/>}>{appointments.length===0?<p className="text-sm text-slate-500">Nenhum atendimento foi compartilhado.</p>:<div className="divide-y">{appointments.map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold">{datePt(a.scheduled_date)} · {a.scheduled_time||'Horário a confirmar'}</p><p className="text-sm text-slate-600">{specialties[a.specialty_id]||a.specialty_id} · {a.appointment_type==='avaliacao'?'Avaliação':'Sessão'} · {a.duration_minutes} min</p><p className="text-xs text-slate-500">{a.attendance_mode}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${a.status==='agendado'?'bg-blue-50 text-blue-700':a.status==='realizado'?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-600'}`}>{a.status}</span></div>)}</div>}</PortalCard>}
      {tab==='documentos'&&<div className="space-y-5">
        {!selectedDocumentCategory ? (
          <>
            {assessments.length>0&&<div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-blue-800"><Activity size={18}/><h2 className="font-bold">Minhas avaliações</h2><span className="ml-auto rounded-full bg-white px-2.5 py-1 text-xs font-bold text-blue-800">{assessments.length}</span></div>
              <p className="mt-1 text-xs text-blue-700">Avaliações clínicas compartilhadas pelo seu fisioterapeuta.</p>
              <div className="mt-3 space-y-2">{assessments.map(a=><article key={a.id} className="rounded-xl border border-blue-100 bg-white p-3">
                <p className="font-semibold text-slate-900">{specialties[a.specialty_id]||a.specialty_id}</p>
                <p className="text-xs text-slate-500">Avaliação de {datePt(a.evaluation_date)}</p>
                {a.data?.synthesis?.kineticFunctionalDiagnosis&&<p className="mt-2 text-sm text-slate-700">{a.data.synthesis.kineticFunctionalDiagnosis}</p>}
              </article>)}</div>
            </div>}
            <div>
              <div className="mb-3"><h2 className="font-bold text-[#0B1F3A]">Meus documentos</h2><p className="mt-1 text-xs text-slate-500">Escolha uma categoria para consultar os PDFs liberados pelo seu fisioterapeuta.</p></div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {([
                  {id:'avaliacoes',label:'Avaliações e anamnese',description:'Avaliações iniciais e fichas de anamnese',types:['avaliacao_inicial','ficha_anamnese'],icon:ClipboardCheck,iconClass:'text-blue-700',bg:'bg-blue-50',count:documents.filter(d=>['avaliacao_inicial','ficha_anamnese'].includes(d.document_type)).length},
                  {id:'evolucoes',label:'Evoluções clínicas',description:'Registros de evolução por sessão',types:['evolucao_clinica'],icon:Activity,iconClass:'text-emerald-700',bg:'bg-emerald-50',count:documents.filter(d=>d.document_type==='evolucao_clinica').length},
                  {id:'reavaliacoes',label:'Reavaliações',description:'Reavaliações funcionais e relatórios comparativos',types:['reavaliacao_funcional','relatorio_comparativo'],icon:Stethoscope,iconClass:'text-violet-700',bg:'bg-violet-50',count:documents.filter(d=>['reavaliacao_funcional','relatorio_comparativo'].includes(d.document_type)).length},
                  {id:'relatorios',label:'Relatórios e planos',description:'Relatórios, planos terapêuticos, prontuários e altas',types:['relatorio_fisioterapeutico','plano_terapeutico','prontuario_completo','relatorio_alta'],icon:FileText,iconClass:'text-amber-700',bg:'bg-amber-50',count:documents.filter(d=>['relatorio_fisioterapeutico','plano_terapeutico','prontuario_completo','relatorio_alta'].includes(d.document_type)).length},
                  {id:'outros',label:'Encaminhamentos e outros',description:'Encaminhamentos, declarações e documentos diversos',types:['encaminhamento','declaracao_outros'],icon:FileDown,iconClass:'text-slate-700',bg:'bg-slate-100',count:documents.filter(d=>['encaminhamento','declaracao_outros'].includes(d.document_type)).length}
                ]).map(category=>{
                  const Icon=category.icon;
                  const count=category.count+(category.id==='avaliacoes'?assessments.length:0);
                  return <button key={category.id} type="button" onClick={()=>setSelectedDocumentCategory(category.id)} className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-200">
                    <div className="flex items-start justify-between gap-3"><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${category.bg} ${category.iconClass}`}><Icon size={21}/></span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700">{count}</span></div>
                    <h3 className="mt-3 font-bold text-slate-900">{category.label}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{category.description}</p>
                    <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-blue-700">Abrir documentos <ArrowRight size={13}/></div>
                  </button>;
                })}
              </div>
            </div>
            {documents.length===0&&assessments.length===0&&<div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-500">Nenhuma avaliação ou documento foi compartilhado ainda.</div>}
          </>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-slate-100 pb-3">
              <button type="button" onClick={()=>setSelectedDocumentCategory(null)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"><ArrowLeft size={14}/> Voltar às categorias</button>
              <div><h2 className="font-bold text-[#0B1F3A]">{({avaliacoes:'Avaliações e anamnese',evolucoes:'Evoluções clínicas',reavaliacoes:'Reavaliações',relatorios:'Relatórios e planos',outros:'Encaminhamentos e outros'} as Record<string,string>)[selectedDocumentCategory]}</h2>
              <p className="text-xs text-slate-500">{documents.filter(d=>({avaliacoes:['avaliacao_inicial','ficha_anamnese'],evolucoes:['evolucao_clinica'],reavaliacoes:['reavaliacao_funcional','relatorio_comparativo'],relatorios:['relatorio_fisioterapeutico','plano_terapeutico','prontuario_completo','relatorio_alta'],outros:['encaminhamento','declaracao_outros']} as Record<string,string[]>)[selectedDocumentCategory]?.includes(d.document_type)).length+(selectedDocumentCategory==='avaliacoes'?assessments.length:0)} item(ns) compartilhado(s)</p></div>
            </div>
            {selectedDocumentCategory==='avaliacoes'&&assessments.map(a=><article key={a.id} className="mb-3 rounded-xl border border-blue-100 bg-blue-50/40 p-4">
              <div className="flex items-center gap-2"><Activity size={16} className="text-blue-700"/><h3 className="font-semibold text-slate-900">{specialties[a.specialty_id]||a.specialty_id}</h3></div>
              <p className="mt-1 text-xs text-slate-500">Avaliação de {datePt(a.evaluation_date)}</p>
              {a.data?.synthesis?.kineticFunctionalDiagnosis&&<p className="mt-2 text-sm text-slate-700">{a.data.synthesis.kineticFunctionalDiagnosis}</p>}
            </article>)}
            {documents.filter(d=>({avaliacoes:['avaliacao_inicial','ficha_anamnese'],evolucoes:['evolucao_clinica'],reavaliacoes:['reavaliacao_funcional','relatorio_comparativo'],relatorios:['relatorio_fisioterapeutico','plano_terapeutico','prontuario_completo','relatorio_alta'],outros:['encaminhamento','declaracao_outros']} as Record<string,string[]>)[selectedDocumentCategory]?.includes(d.document_type)).length===0&&!(selectedDocumentCategory==='avaliacoes'&&assessments.length>0)?(
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">Ainda não há documentos nesta categoria.</div>
            ):documents.filter(d=>({avaliacoes:['avaliacao_inicial','ficha_anamnese'],evolucoes:['evolucao_clinica'],reavaliacoes:['reavaliacao_funcional','relatorio_comparativo'],relatorios:['relatorio_fisioterapeutico','plano_terapeutico','prontuario_completo','relatorio_alta'],outros:['encaminhamento','declaracao_outros']} as Record<string,string[]>)[selectedDocumentCategory]?.includes(d.document_type)).map(d=><article key={d.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0">
              <div className="min-w-0"><p className="font-semibold text-slate-900">{d.title}</p><p className="mt-1 text-xs text-slate-500">{documentTypeNames[d.document_type]||d.document_type.replace(/_/g,' ')} · {datePt(d.document_date)}</p><p className="mt-1 text-xs text-slate-400">{d.professional_name}{d.professional_crefito?' · '+d.professional_crefito:''}</p></div>
              <button type="button" onClick={()=>onOpenDocument(d)} className="shrink-0 rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"><FileText className="mr-1 inline" size={15}/>Abrir PDF</button>
            </article>)}
          </section>
        )}
      </div>}
      {tab==='mensagens'&&<PortalCard title="Fale com seu fisioterapeuta" icon={<MessageCircle className="text-blue-700"/>}><p className="mb-3 text-sm text-slate-500">Use este espaço para dúvidas sobre orientações e exercícios. Em caso de urgência, procure atendimento imediato.</p><div ref={messagesListRef} className="mb-4 max-h-[420px] space-y-3 overflow-y-auto overscroll-contain rounded-xl bg-slate-50 p-3">{messages.length===0?<p className="py-6 text-center text-sm text-slate-500">Ainda não há mensagens nesta conversa.</p>:messages.map(m=><div key={m.id} className={`flex ${m.sender_role==='patient'?'justify-end':'justify-start'}`}><div className={`max-w-[85%] rounded-xl p-3 ${m.sender_role==='patient'?'bg-blue-700 text-white':'border bg-white text-slate-800'}`}><p className="whitespace-pre-wrap text-sm">{m.body}</p><p className={`mt-1 text-right text-[10px] ${m.sender_role==='patient'?'text-blue-100':'text-slate-400'}`}>{m.sender_role==='patient'?'Você':'Fisioterapeuta'} · {dateTimePt(m.created_at)}</p></div></div>)}</div><form onSubmit={sendMessage} className="space-y-2"><textarea required maxLength={2000} rows={3} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Digite sua mensagem..." className="w-full rounded-xl border border-slate-300 p-3 text-sm"/><div className="flex items-center justify-between gap-2"><span className="text-xs text-slate-400">{draft.length}/2000</span><button disabled={sending||!draft.trim()} className="rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Send className="mr-2 inline" size={15}/>{sending?'Enviando...':'Enviar mensagem'}</button></div></form></PortalCard>}
    </>}
    <AccountDeletionRequest accountType="paciente" />
    <p className="flex items-start gap-2 text-xs text-slate-400"><ShieldCheck size={15} className="shrink-0"/> Conteúdo individual e protegido. As informações exibidas foram liberadas pelo seu fisioterapeuta.</p>
  </div>;
};
