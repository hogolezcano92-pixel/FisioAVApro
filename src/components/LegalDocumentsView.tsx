import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, FileSignature, FileText, Plus, Search, ShieldCheck, PenLine,
  Download, Trash2, X, Save, CalendarDays, Scale,
  Clock3, AlertCircle, FileCheck2, BriefcaseBusiness, LockKeyhole,
} from 'lucide-react';
import jsPDF from 'jspdf';
import { supabase } from '../lib/supabase';
import { AuthSessionUser, PatientRecord } from '../types/clinical';
import { PROFESSIONAL_INFO } from '../utils/calculations';

type LegalCategory = 'contratos' | 'consentimentos' | 'lgpd' | 'declaracoes' | 'relatorios' | 'parcerias' | 'outros';
type LegalStatus = 'rascunho' | 'pendente_assinatura' | 'assinado';
interface LegalDocument {
  id: string;
  user_id: string;
  patient_id: string | null;
  category: LegalCategory;
  document_type: string;
  title: string;
  content: string;
  status: LegalStatus;
  metadata: Record<string, string>;
  signature_data_url: string | null;
  signer_name: string | null;
  signer_email: string | null;
  signed_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}
interface LegalDocumentsViewProps {
  user: AuthSessionUser;
  patients: PatientRecord[];
  onBack: () => void;
}
const CATEGORIES: { id: LegalCategory; label: string; description: string; icon: React.ElementType; color: string }[] = [
  { id: 'contratos', label: 'Contratos', description: 'Prestação de serviços, domicílio e parcerias', icon: BriefcaseBusiness, color: 'blue' },
  { id: 'consentimentos', label: 'Termos e consentimentos', description: 'Consentimento, riscos e autorizações', icon: FileCheck2, color: 'violet' },
  { id: 'lgpd', label: 'Privacidade e LGPD', description: 'Tratamento e proteção de dados pessoais', icon: LockKeyhole, color: 'emerald' },
  { id: 'declaracoes', label: 'Declarações', description: 'Comparecimento e acompanhamento', icon: FileText, color: 'amber' },
  { id: 'relatorios', label: 'Relatórios profissionais', description: 'Documentos administrativos e profissionais', icon: Scale, color: 'cyan' },
  { id: 'parcerias', label: 'Parcerias e empresas', description: 'Clínicas, empresas e prestação de serviços', icon: BriefcaseBusiness, color: 'indigo' },
  { id: 'outros', label: 'Outros documentos', description: 'Modelos personalizados', icon: FileSignature, color: 'slate' },
];
const today = () => new Date().toLocaleDateString('pt-BR');
const isoDate = () => new Date().toISOString().slice(0, 10);
const categoryLabel = (category: LegalCategory) => CATEGORIES.find((item) => item.id === category)?.label ?? 'Documento';
const makeTemplate = (type: string, patient: PatientRecord | undefined, user: AuthSessionUser) => {
  const rawProfessional = user.fullName || PROFESSIONAL_INFO.therapistName;
  const professional = /^Dr\.?\s/i.test(rawProfessional) ? rawProfessional : `Dr. ${rawProfessional}`;
  const registration = user.crefito || PROFESSIONAL_INFO.crefito;
  const patientName = patient?.fullName || '[NOME COMPLETO DO CONTRATANTE/PACIENTE]';
  const cpf = patient?.cpf || '[CPF]';
  const address = patient?.address || '[ENDEREÇO]';
  const common = `PROFISSIONAL: ${professional}\nREGISTRO PROFISSIONAL: ${registration}\nPACIENTE/CONTRATANTE: ${patientName}\nCPF: ${cpf}\nENDEREÇO: ${address}\nDATA: ${today()}\n\n`;
  const templates: Record<string, string> = {
    contrato_fisioterapia: common + `CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE FISIOTERAPIA\n\n1. OBJETO\nO presente instrumento tem por objeto a prestação de serviços de fisioterapia pelo profissional identificado acima, conforme avaliação individual, objetivos terapêuticos e plano de atendimento acordado entre as partes.\n\n2. PLANO DE ATENDIMENTO\nModalidade: [PRESENCIAL / DOMICILIAR / OUTRA]\nFrequência: [FREQUÊNCIA SEMANAL]\nDuração estimada de cada sessão: [DURAÇÃO]\nData prevista de início: [DATA]\n\n3. VALORES E PAGAMENTO\nValor por sessão/pacote: [VALOR]\nForma e prazo de pagamento: [CONDIÇÕES]\nSessões adicionais ou serviços não previstos dependerão de prévio acordo.\n\n4. RESPONSABILIDADES DO PROFISSIONAL\nPrestar assistência dentro de sua competência técnica, observar as normas éticas e profissionais aplicáveis, manter o registro dos atendimentos e fornecer orientações pertinentes ao tratamento.\n\n5. RESPONSABILIDADES DO CONTRATANTE/PACIENTE\nFornecer informações verdadeiras e atualizadas sobre sua saúde, comunicar intercorrências, seguir as orientações acordadas e respeitar os horários e condições de atendimento.\n\n6. AGENDAMENTO, CANCELAMENTO E REMARCAÇÃO\n[DESCREVER PRAZO MÍNIMO PARA CANCELAMENTO, FALTAS E REPOSIÇÕES]\n\n7. VIGÊNCIA E ENCERRAMENTO\nEste contrato terá início em [DATA] e poderá ser encerrado por qualquer das partes mediante comunicação prévia, respeitados os valores de serviços já prestados e as obrigações legais.\n\n8. DISPOSIÇÕES GERAIS\nEste instrumento não garante resultado clínico específico. A evolução depende de fatores individuais, adesão e condições de saúde. Alterações no plano serão discutidas com o paciente/representante.\n\nAs partes declaram que leram e compreenderam as condições acima.\n\nCONTRATANTE/PACIENTE: __________________________________\nPROFISSIONAL: ____________________________________________\nTESTEMUNHA 1: __________________ CPF: ___________________\nTESTEMUNHA 2: __________________ CPF: ___________________`,
    consentimento: common + `TERMO DE CONSENTIMENTO LIVRE E ESCLARECIDO PARA FISIOTERAPIA\n\nDeclaro que recebi explicações compreensíveis sobre a avaliação fisioterapêutica, os objetivos propostos, os procedimentos previstos, os benefícios esperados, as limitações e os riscos/possíveis desconfortos relacionados às intervenções.\n\nTive oportunidade de fazer perguntas, informar condições de saúde, medicamentos, alergias e limitações relevantes. Compreendo que posso solicitar esclarecimentos e comunicar desconfortos a qualquer momento.\n\nO plano terapêutico poderá ser ajustado conforme a resposta clínica e a reavaliação profissional. Não há promessa de resultado específico.\n\nDeclaro que autorizo o início do atendimento de fisioterapia, podendo revogar este consentimento, sem prejuízo dos registros dos serviços já realizados e das obrigações legais.\n\nObservações específicas / riscos discutidos:\n[COMPLEMENTAR]\n\nAssinatura do paciente ou representante: __________________________\nNome e documento do representante (se aplicável): ________________\nAssinatura do profissional: ______________________________________`,
    lgpd: common + `AVISO DE PRIVACIDADE E CIÊNCIA SOBRE TRATAMENTO DE DADOS\n\nPara prestar os serviços de fisioterapia, poderão ser tratados dados de identificação e contato, dados administrativos e dados pessoais sensíveis referentes à saúde, estritamente necessários à assistência, ao prontuário, à segurança do paciente e ao cumprimento de obrigações legais ou regulatórias.\n\nFINALIDADES: avaliação, planejamento e acompanhamento fisioterapêutico; registro de atendimentos; comunicação relacionada ao cuidado; emissão de documentos e cumprimento de obrigações legais.\n\nCOMPARTILHAMENTO: quando necessário e juridicamente permitido, com o próprio paciente/representante, profissionais envolvidos no cuidado, operadoras/serviços autorizados ou autoridades competentes.\n\nSEGURANÇA E RETENÇÃO: os dados serão protegidos por medidas técnicas e administrativas compatíveis e mantidos pelo período necessário ao atendimento e às obrigações legais e profissionais.\n\nDIREITOS: o titular poderá exercer os direitos previstos na LGPD pelos canais de contato informados pelo profissional, observadas as hipóteses legais de conservação e sigilo do prontuário.\n\nCanal de contato para privacidade: [E-MAIL / TELEFONE]\n\nDeclaro que recebi as informações acima. Este termo registra ciência e não substitui a definição da base legal adequada para cada operação de tratamento.\n\nAssinatura do titular/representante: ____________________________`,
    declaracao_comparecimento: common + `DECLARAÇÃO DE COMPARECIMENTO\n\nDeclaramos, para os devidos fins, que ${patientName} compareceu a atendimento fisioterapêutico na data de [DATA DO ATENDIMENTO], no período de [HORÁRIO INICIAL] a [HORÁRIO FINAL].\n\nEsta declaração limita-se à confirmação de comparecimento, não contendo diagnóstico ou outras informações de saúde além do estritamente necessário.\n\nLocal e data: ______________________________\nAssinatura do profissional: ______________________________`,
    alta: common + `TERMO DE ENCERRAMENTO / ALTA FISIOTERAPÊUTICA\n\nData de início do acompanhamento: [DATA]\nData de encerramento: [DATA]\nResumo do acompanhamento: [DESCREVER]\nObjetivos alcançados: [DESCREVER]\nOrientações e recomendações: [DESCREVER]\nNecessidade de acompanhamento futuro: [DESCREVER]\n\nO encerramento foi discutido com o paciente/representante, que recebeu orientações pertinentes.\n\nAssinatura do paciente/representante: __________________________\nAssinatura do profissional: _________________________________`,
    contrato_domiciliar: common + `CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE FISIOTERAPIA DOMICILIAR\n\n1. OBJETO E LOCAL\nAtendimento fisioterapêutico individual no endereço: [ENDEREÇO DO ATENDIMENTO]. O plano será definido após avaliação e poderá ser revisto conforme evolução.\n\n2. FREQUÊNCIA E DURAÇÃO\n[FREQUÊNCIA, DURAÇÃO, DIAS E HORÁRIOS]\n\n3. VALORES E PAGAMENTO\n[VALOR, PACOTE, VENCIMENTO E MEIOS DE PAGAMENTO]\n\n4. CONDIÇÕES DO AMBIENTE\nO contratante deverá disponibilizar espaço seguro e adequado, informar riscos ambientais e manter animais/obstáculos afastados durante a sessão, quando necessário.\n\n5. CANCELAMENTOS E AUSÊNCIAS\n[POLÍTICA DE CANCELAMENTO, ATRASOS E REPOSIÇÕES]\n\n6. DEVERES E LIMITES\nO profissional atuará dentro de sua habilitação e competência. Situações de urgência/emergência não serão substituídas por atendimento fisioterapêutico.\n\n7. VIGÊNCIA E ENCERRAMENTO\n[CONDIÇÕES]\n\nAssinaturas das partes e testemunhas:\nCONTRATANTE: __________________ PROFISSIONAL: __________________\nTESTEMUNHA 1: __________________ TESTEMUNHA 2: __________________`,
    parceria: common + `CONTRATO DE PRESTAÇÃO DE SERVIÇOS PROFISSIONAIS / PARCERIA\n\nCONTRATANTE/EMPRESA: [RAZÃO SOCIAL, CNPJ E ENDEREÇO]\nOBJETO: [DESCRIÇÃO DOS SERVIÇOS]\nESCOPO E RESPONSABILIDADES: [DETALHAR]\nLOCAL, PRAZO E DISPONIBILIDADE: [DETALHAR]\nREMUNERAÇÃO E PAGAMENTO: [VALORES, PRAZOS E DOCUMENTOS FISCAIS]\nCONFIDENCIALIDADE E PROTEÇÃO DE DADOS: as partes deverão observar sigilo profissional, LGPD e controles de acesso compatíveis.\nAUTONOMIA TÉCNICA: a atuação clínica observará a autonomia profissional e as normas éticas aplicáveis.\nRESCISÃO: [PRAZOS E CONDIÇÕES]\nFORO E DISPOSIÇÕES: [REVISÃO JURÍDICA NECESSÁRIA]\n\nAssinaturas: CONTRATANTE __________________ PROFISSIONAL __________________`,
  };
  return templates[type] || common + `DOCUMENTO PROFISSIONAL\n\n[EDITE E COMPLEMENTE O CONTEÚDO DESTE DOCUMENTO]\n\nAssinatura: __________________________________________`;
};
const DOCUMENT_TYPES: { value: string; label: string; category: LegalCategory }[] = [
  { value: 'contrato_fisioterapia', label: 'Contrato de prestação de serviços', category: 'contratos' },
  { value: 'contrato_domiciliar', label: 'Contrato de fisioterapia domiciliar', category: 'contratos' },
  { value: 'consentimento', label: 'Consentimento livre e esclarecido', category: 'consentimentos' },
  { value: 'lgpd', label: 'Ciência e privacidade LGPD', category: 'lgpd' },
  { value: 'declaracao_comparecimento', label: 'Declaração de comparecimento', category: 'declaracoes' },
  { value: 'alta', label: 'Termo de encerramento / alta', category: 'declaracoes' },
  { value: 'parceria', label: 'Contrato com clínica / empresa', category: 'parcerias' },
  { value: 'personalizado', label: 'Documento personalizado', category: 'outros' },
];

export const LegalDocumentsView: React.FC<LegalDocumentsViewProps> = ({ user, patients, onBack }) => {
  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<LegalCategory | 'todos'>('todos');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LegalCategory>('contratos');
  const [documentType, setDocumentType] = useState('contrato_fisioterapia');
  const [patientId, setPatientId] = useState('');
  const [content, setContent] = useState('');
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [signatureData, setSignatureData] = useState('');
  const [signing, setSigning] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const selectedPatient = useMemo(() => patients.find((p) => p.id === patientId), [patients, patientId]);

  const loadDocuments = useCallback(async () => {
    if (!supabase || user.mode !== 'supabase') {
      setError('O armazenamento seguro exige uma sessão conectada ao Supabase. Entre novamente quando a conexão estiver disponível.');
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: loadError } = await supabase.from('legal_documents').select('*').order('updated_at', { ascending: false });
    if (loadError) setError(loadError.message);
    else { setDocuments((data || []) as LegalDocument[]); setError(''); }
    setLoading(false);
  }, [user.mode]);
  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  const filtered = useMemo(() => documents.filter((doc) => {
    const matchesCategory = categoryFilter === 'todos' || doc.category === categoryFilter;
    const q = query.trim().toLocaleLowerCase('pt-BR');
    return matchesCategory && (!q || doc.title.toLocaleLowerCase('pt-BR').includes(q) || doc.content.toLocaleLowerCase('pt-BR').includes(q));
  }), [documents, categoryFilter, query]);

  const resetEditor = () => {
    setEditingId(null); setTitle(''); setCategory('contratos'); setDocumentType('contrato_fisioterapia');
    setPatientId(''); setContent(''); setEditorOpen(false); setSignatureData('');
  };
  const openNew = (presetCategory?: LegalCategory) => {
    const type = DOCUMENT_TYPES.find((item) => item.category === (presetCategory || 'contratos')) || DOCUMENT_TYPES[0];
    setEditingId(null); setCategory(type.category); setDocumentType(type.value);
    setTitle(type.label); setPatientId(''); setContent(makeTemplate(type.value, undefined, user));
    setSignatureData(''); setEditorOpen(true);
  };
  const openExisting = (doc: LegalDocument) => {
    setEditingId(doc.id); setTitle(doc.title); setCategory(doc.category); setDocumentType(doc.document_type);
    setPatientId(doc.patient_id || ''); setContent(doc.content); setSignatureData(doc.signature_data_url || '');
    setEditorOpen(true);
  };
  const changeType = (type: string) => {
    const template = DOCUMENT_TYPES.find((item) => item.value === type);
    if (!template) return;
    setDocumentType(type); setCategory(template.category);
    setTitle(template.label);
    setContent(makeTemplate(type, selectedPatient, user));
  };
  const saveDocument = async (status: LegalStatus = 'rascunho', signature?: string) => {
    if (!supabase || user.mode !== 'supabase') { setError('Não foi possível salvar: conexão segura indisponível.'); return; }
    if (!title.trim() || !content.trim()) { setError('Informe o título e o conteúdo do documento.'); return; }
    setSaving(true); setError('');
    const payload = {
      user_id: user.id, patient_id: patientId || null, category, document_type: documentType,
      title: title.trim(), content, status, signature_data_url: signature ?? signatureData ?? null,
      signer_name: status === 'assinado' ? signerName.trim() : null,
      signer_email: status === 'assinado' ? signerEmail.trim() || null : null,
      signed_at: status === 'assinado' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
      version: editingId ? (documents.find((doc) => doc.id === editingId)?.version || 1) + 1 : 1,
    };
    const result = editingId
      ? await supabase.from('legal_documents').update(payload).eq('id', editingId).eq('user_id', user.id).select().single()
      : await supabase.from('legal_documents').insert(payload).select().single();
    if (result.error) { setError(result.error.message); setSaving(false); return; }
    const saved = result.data as LegalDocument;
    setDocuments((current) => [saved, ...current.filter((doc) => doc.id !== saved.id)]);
    setSaving(false);
    if (status === 'assinado') { setSignatureOpen(false); setSignatureData(signature || ''); }
    setEditorOpen(false);
  };
  const deleteDocument = async (doc: LegalDocument) => {
    if (!supabase || !window.confirm(`Excluir "${doc.title}"? Esta ação não pode ser desfeita.`)) return;
    const { error: deleteError } = await supabase.from('legal_documents').delete().eq('id', doc.id).eq('user_id', user.id);
    if (deleteError) setError(deleteError.message);
    else setDocuments((current) => current.filter((item) => item.id !== doc.id));
  };
  const exportPdf = (doc: LegalDocument | null) => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const docTitle = doc?.title || title || 'Documento profissional';
    const documentProfessionalName = user.fullName || PROFESSIONAL_INFO.therapistName;
    const professionalForPdf = /^Dr\.?\s/i.test(documentProfessionalName) ? documentProfessionalName : `Dr. ${documentProfessionalName}`;
    const docContent = (doc?.content || content).split(documentProfessionalName).join(professionalForPdf);
    const signature = doc?.signature_data_url || signatureData;
    const rawProfessionalName = user.fullName || PROFESSIONAL_INFO.therapistName;
    const professionalName = /^Dr\.?\s/i.test(rawProfessionalName) ? rawProfessionalName : `Dr. ${rawProfessionalName}`;
    const registration = user.crefito || PROFESSIONAL_INFO.crefito;
    const email = user.email || '';
    const website = PROFESSIONAL_INFO.website.replace(/^https?:\/\//, '');
    const instagram = PROFESSIONAL_INFO.instagram;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 19;
    const bodyWidth = pageWidth - margin * 2;
    const navy: [number, number, number] = [11, 31, 58];
    const blue: [number, number, number] = [29, 78, 216];
    const gold: [number, number, number] = [194, 154, 79];
    const muted: [number, number, number] = [100, 116, 139];
    const pale: [number, number, number] = [238, 243, 249];
    const lineHeight = 5.1;
    const bodyTop = 53;
    const bodyBottom = 265;

    pdf.setProperties({
      title: docTitle,
      subject: categoryLabel(doc?.category || category),
      author: professionalName,
      creator: 'FisioAVApro',
      keywords: 'Fisioterapia, documento profissional, FisioAVApro',
    });

    // Área editorial do documento: marca vetorial, sem depender de imagens externas.
    const drawPageChrome = (pageNumber: number, totalPages: number) => {
      pdf.setFillColor(...navy);
      pdf.rect(0, 0, pageWidth, 35, 'F');
      pdf.setFillColor(...gold);
      pdf.rect(0, 35, pageWidth, 1.5, 'F');

      // Marca 3D: figura anatômica com coluna vertebral iluminada, incorporada em Base64.
      const physiotherapyLogoBase64 = 'data:image/jpeg;base64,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';
      pdf.addImage(physiotherapyLogoBase64, 'JPEG', margin, 5.5, 24, 24, undefined, 'FAST');

      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text('FISIOAVAPRO', margin + 27, 15);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.7);
      pdf.setTextColor(215, 225, 239);
      pdf.text('GESTÃO E DOCUMENTAÇÃO EM FISIOTERAPIA', margin + 27, 21);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.setTextColor(255, 255, 255);
      pdf.text('DOCUMENTO PROFISSIONAL', pageWidth - margin, 13, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.5);
      pdf.setTextColor(215, 225, 239);
      pdf.text(categoryLabel(doc?.category || category).toLocaleUpperCase('pt-BR'), pageWidth - margin, 19, { align: 'right' });

      // Identificação profissional repetida em todas as páginas.
      pdf.setTextColor(...navy);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.text(professionalName, margin, 43);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.2);
      pdf.setTextColor(...muted);
      pdf.text(registration, margin, 47);
      pdf.text(today(), pageWidth - margin, 43, { align: 'right' });
      pdf.setDrawColor(...pale);
      pdf.setLineWidth(0.35);
      pdf.line(margin, 49, pageWidth - margin, 49);

      // Rodapé exclusivo do profissional: não inclui nome, e-mail ou qualquer dado do paciente.
      pdf.setDrawColor(...pale);
      pdf.setLineWidth(0.4);
      pdf.line(margin, 277, pageWidth - margin, 277);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.setTextColor(...navy);
      pdf.text(professionalName, margin, 283);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.2);
      pdf.setTextColor(...muted);
      const contactLine = [registration, email, website, instagram].filter(Boolean).join('  •  ');
      const contactLines = pdf.splitTextToSize(contactLine, bodyWidth - 18);
      pdf.text(contactLines.slice(0, 2), margin, 287);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.setTextColor(...blue);
      pdf.text(`${pageNumber}/${totalPages}`, pageWidth - margin, 287, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(5.8);
      pdf.setTextColor(...muted);
      pdf.text('Documento emitido pelo FisioAVApro', pageWidth - margin, 291, { align: 'right' });
    };

    // Título em bloco editorial, com quebra automática para títulos extensos.
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(...navy);
    const titleLines = pdf.splitTextToSize(docTitle, bodyWidth);
    let y = bodyTop;
    titleLines.forEach((line: string) => {
      if (y > bodyBottom) { pdf.addPage(); y = bodyTop; }
      pdf.text(line, margin, y);
      y += 7;
    });
    pdf.setFillColor(...gold);
    pdf.roundedRect(margin, y - 1, 17, 1.1, 0.5, 0.5, 'F');
    y += 6;

    // Conteúdo com espaçamento entre parágrafos e quebra segura entre páginas.
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(45, 55, 72);
    const paragraphs = docContent.replace(/\r/g, '').split('\n');
    paragraphs.forEach((paragraph) => {
      if (!paragraph.trim()) {
        y += 2.8;
        return;
      }
      const isSection = /^\s*(\d+[.)]|[A-ZÁÉÍÓÚÃÕÇ][A-ZÁÉÍÓÚÃÕÇ\s/]{3,}:?)\s*$/.test(paragraph.trim()) ||
        /^\s*(OBJETO|VIGÊNCIA|RESPONSABILIDADES|DISPOSIÇÕES|FINALIDADES|COMPARTILHAMENTO|SEGURANÇA|DIREITOS|PLANO DE ATENDIMENTO|VALORES E PAGAMENTO)/i.test(paragraph.trim());
      if (isSection) {
        y += 1.5;
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(...navy);
      } else {
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(45, 55, 72);
      }
      const lines = pdf.splitTextToSize(paragraph, bodyWidth);
      lines.forEach((line: string) => {
        if (y > bodyBottom) {
          pdf.addPage();
          y = bodyTop;
        }
        pdf.text(line, margin, y);
        y += lineHeight;
      });
      if (isSection) pdf.setFont('helvetica', 'normal');
    });

    if (signature) {
      if (y > bodyBottom - 38) { pdf.addPage(); y = bodyTop; }
      y += 5;
      pdf.setFillColor(247, 249, 252);
      pdf.roundedRect(margin, y, bodyWidth, 34, 2, 2, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(...navy);
      pdf.text('ASSINATURA ELETRÔNICA REGISTRADA', margin + 4, y + 6);
      try { pdf.addImage(signature, 'PNG', margin + 4, y + 9, 45, 18); } catch { /* mantém o documento mesmo se a imagem não puder ser incorporada */ }
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(...muted);
      pdf.text(`Signatário: ${doc?.signer_name || signerName || 'Não informado'}`, margin + 55, y + 15);
      pdf.text(`Registro: ${doc?.signed_at ? new Date(doc.signed_at).toLocaleString('pt-BR') : today()}`, margin + 55, y + 21);
    }

    const totalPages = pdf.getNumberOfPages();
    for (let page = 1; page <= totalPages; page += 1) {
      pdf.setPage(page);
      drawPageChrome(page, totalPages);
    }
    pdf.save(`${docTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`);
  };

  const openSignature = () => {
    setSignerName(selectedPatient?.fullName || '');
    setSignerEmail(selectedPatient?.email || '');
    setSignatureData('');
    setSignatureOpen(true);
  };
  const beginDraw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current; if (!canvas) return;
    drawingRef.current = true; canvas.setPointerCapture(event.pointerId);
    const rect = canvas.getBoundingClientRect(); const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#102a43';
    ctx.beginPath(); ctx.moveTo((event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height);
  };
  const draw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current; const rect = canvas.getBoundingClientRect(); const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.lineTo((event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height); ctx.stroke();
  };
  const endDraw = () => { drawingRef.current = false; if (canvasRef.current) setSignatureData(canvasRef.current.toDataURL('image/png')); };
  const clearSignature = () => { const canvas = canvasRef.current; if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height); setSignatureData(''); };
  const confirmSignature = async () => {
    if (!signerName.trim() || !signatureData) { setError('Informe o nome do signatário e desenhe a assinatura.'); return; }
    setSigning(true);
    await saveDocument('assinado', signatureData);
    setSigning(false);
  };

  const statusLabel: Record<LegalStatus, string> = { rascunho: 'Rascunho', pendente_assinatura: 'Pendente de assinatura', assinado: 'Assinado' };
  const statusStyle: Record<LegalStatus, string> = {
    rascunho: 'bg-slate-100 text-slate-600', pendente_assinatura: 'bg-amber-50 text-amber-700', assinado: 'bg-emerald-50 text-emerald-700',
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-5 px-4 py-5 sm:px-8 sm:py-7">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-blue-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Voltar ao painel</button>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-blue-700"><Scale className="h-5 w-5" /><span className="text-[11px] font-bold uppercase tracking-[.16em]">Gestão documental profissional</span></div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-3xl">Documentos Jurídicos</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Crie, personalize, assine e organize contratos, termos e documentos profissionais em um só lugar.</p>
          </div>
          <button type="button" onClick={() => openNew(categoryFilter === 'todos' ? undefined : categoryFilter)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"><Plus className="h-4 w-4" /> Novo documento</button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total', value: documents.length, icon: FileText },
            { label: 'Rascunhos', value: documents.filter((d) => d.status === 'rascunho').length, icon: PenLine },
            { label: 'Pendentes', value: documents.filter((d) => d.status === 'pendente_assinatura').length, icon: Clock3 },
            { label: 'Assinados', value: documents.filter((d) => d.status === 'assinado').length, icon: ShieldCheck },
          ].map((item) => <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"><div className="flex items-center gap-2 text-slate-500"><item.icon className="h-4 w-4" /><span className="text-xs">{item.label}</span></div><div className="mt-2 text-2xl font-bold tabular-nums text-[#0B1F3A]">{item.value}</div></div>)}
        </div>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0B1F3A]"><ShieldCheck className="h-5 w-5" /></span>
          <div><h2 className="text-sm font-bold text-[#0B1F3A]">Referências profissionais e regulatórias</h2><p className="mt-1 text-xs leading-5 text-slate-500">Identificação regional CREFITO-3 e conselho federal COFFITO. Consulte as normas vigentes antes de emitir documentos.</p><p className="mt-1 text-[11px] text-slate-500">Código de Ética • prontuário e guarda documental • publicidade profissional • registro e identificação.</p></div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 text-xs font-semibold">
          <a href="https://www.crefito3.org.br/" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-blue-700 hover:bg-blue-50">CREFITO-3 ↗</a>
          <a href="https://www.coffito.gov.br/" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-blue-700 hover:bg-blue-50">COFFITO ↗</a>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {CATEGORIES.map((item) => {
          const Icon = item.icon; const count = documents.filter((doc) => doc.category === item.id).length;
          return <button key={item.id} type="button" onClick={() => { setCategoryFilter(item.id); setEditorOpen(false); }} className={`group flex min-h-[118px] items-start gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${categoryFilter === item.id ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200 hover:border-blue-200'}`}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-[#0B1F3A]">{item.label}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{item.description}</span><span className="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{count} documento(s)</span></span>
          </button>;
        })}
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-[#0B1F3A]">Arquivo jurídico</h2><p className="text-xs text-slate-500">Documentos salvos na conta profissional.</p></div>
          <div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar documento..." className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" /></div>
        </div>
        <div className="flex flex-wrap gap-2"><button onClick={() => setCategoryFilter('todos')} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${categoryFilter === 'todos' ? 'bg-[#0B1F3A] text-white' : 'bg-slate-100 text-slate-600'}`}>Todos</button>{CATEGORIES.map((item) => <button key={item.id} onClick={() => setCategoryFilter(item.id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${categoryFilter === item.id ? 'bg-[#0B1F3A] text-white' : 'bg-slate-100 text-slate-600'}`}>{item.label}</button>)}</div>
        {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
        {loading ? <div className="py-10 text-center text-sm text-slate-500">Carregando documentos jurídicos...</div> : filtered.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center"><FileSignature className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700">Nenhum documento encontrado</p><p className="mt-1 text-xs text-slate-500">Crie seu primeiro documento ou ajuste os filtros.</p><button onClick={() => openNew(categoryFilter === 'todos' ? 'contratos' : categoryFilter)} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Criar documento</button></div> : <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((doc) => <article key={doc.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-blue-200 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><FileText className="h-5 w-5" /></span><div className="min-w-0"><h3 className="break-words text-sm font-bold text-[#0B1F3A]">{doc.title}</h3><p className="mt-1 text-[11px] text-slate-500">{categoryLabel(doc.category)} • v{doc.version}</p></div></div><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${statusStyle[doc.status]}`}>{statusLabel[doc.status]}</span></div>
            <p className="mt-3 line-clamp-2 whitespace-pre-line text-xs leading-5 text-slate-500">{doc.content}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><span className="text-[10px] text-slate-400"><CalendarDays className="mr-1 inline h-3 w-3" />{new Date(doc.updated_at).toLocaleDateString('pt-BR')}{doc.signer_name ? ` • ${doc.signer_name}` : ''}</span><div className="flex gap-1"><button title="Editar" onClick={() => openExisting(doc)} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><PenLine className="h-4 w-4" /></button><button title="Exportar PDF" onClick={() => exportPdf(doc)} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Download className="h-4 w-4" /></button><button title="Excluir" onClick={() => void deleteDocument(doc)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></div></div>
          </article>)}
        </div>}
      </section>

      {editorOpen && <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/50 p-2 sm:p-5"><div className="mx-auto my-2 max-w-5xl rounded-2xl bg-white shadow-2xl sm:my-5">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4 sm:px-6"><div><p className="text-[10px] font-bold uppercase tracking-widest text-blue-700">Editor de documentos</p><h2 className="text-lg font-bold text-[#0B1F3A]">{editingId ? 'Editar documento' : 'Novo documento'}</h2></div><button onClick={resetEditor} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
        <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-4">
            <label className="block text-xs font-semibold text-slate-700">Título<input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-400" /></label>
            <div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-slate-700">Tipo de documento<select value={documentType} onChange={(e) => changeType(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal">{DOCUMENT_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="block text-xs font-semibold text-slate-700">Paciente (opcional)<select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="">Documento sem paciente</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}</select></label></div>
            <label className="block text-xs font-semibold text-slate-700">Conteúdo editável<textarea value={content} onChange={(e) => setContent(e.target.value)} rows={22} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm leading-6 outline-none focus:border-blue-400" /></label>
            <p className="text-[11px] leading-5 text-slate-500">Você pode editar livremente, complementar cláusulas e substituir os campos entre colchetes antes de salvar.</p>
          </div>
          <aside className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-4"><h3 className="text-xs font-bold text-[#0B1F3A]">Identificação profissional</h3><p className="mt-2 text-xs leading-5 text-slate-600">{user.fullName || PROFESSIONAL_INFO.therapistName}<br />{user.crefito || PROFESSIONAL_INFO.crefito}</p><p className="mt-2 text-[10px] leading-4 text-slate-400">Confirme seus dados e a situação cadastral junto ao conselho antes de emitir o documento.</p></div>
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"><div className="flex items-center gap-2 text-blue-800"><ShieldCheck className="h-4 w-4" /><h3 className="text-xs font-bold">Assinatura eletrônica</h3></div><p className="mt-2 text-[11px] leading-5 text-blue-900/70">Registre assinatura manuscrita na tela, nome do signatário e data/hora. Para assinatura avançada ou qualificada, utilize um provedor especializado.</p><button onClick={openSignature} className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100"><PenLine className="h-4 w-4" /> Assinar documento</button>{signatureData && <p className="mt-2 text-[10px] font-semibold text-emerald-700">Assinatura preparada para registro</p>}</div>
            <button onClick={() => exportPdf(null)} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-4 w-4" /> Prévia / exportar PDF</button>
            <button onClick={() => void saveDocument('pendente_assinatura')} disabled={saving} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"><Clock3 className="h-4 w-4" />Salvar como pendente de assinatura</button>
            <button disabled={saving} onClick={() => void saveDocument('rascunho')} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'Salvando...' : 'Salvar rascunho'}</button>
            <p className="text-[10px] leading-4 text-slate-400">Os documentos ficam privados na sua conta profissional, protegidos por políticas de acesso do banco de dados.</p>
          </aside>
        </div>
      </div></div>}

      {signatureOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3"><div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between"><div><p className="text-[10px] font-bold uppercase tracking-widest text-blue-700">Registro de assinatura</p><h2 className="mt-1 text-lg font-bold text-[#0B1F3A]">Assinatura eletrônica</h2></div><button onClick={() => setSignatureOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
        <p className="mt-2 text-xs leading-5 text-slate-500">O signatário deve revisar o documento completo antes de assinar. O registro abaixo é uma assinatura eletrônica simples, não um certificado ICP-Brasil.</p>
        <label className="mt-4 block text-xs font-semibold text-slate-700">Nome completo do signatário<input value={signerName} onChange={(e) => setSignerName(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label>
        <label className="mt-3 block text-xs font-semibold text-slate-700">E-mail (opcional)<input type="email" value={signerEmail} onChange={(e) => setSignerEmail(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label>
        <div className="mt-4"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-slate-700">Desenhe a assinatura</span><button onClick={clearSignature} className="text-[11px] font-semibold text-blue-700 hover:underline">Limpar</button></div><canvas ref={canvasRef} width={900} height={260} onPointerDown={beginDraw} onPointerMove={draw} onPointerUp={endDraw} onPointerLeave={endDraw} className="h-36 w-full touch-none rounded-xl border border-dashed border-slate-300 bg-white" /></div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button onClick={() => setSignatureOpen(false)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600">Cancelar</button><button disabled={signing || !signatureData || !signerName.trim()} onClick={() => void confirmSignature()} className="min-h-11 rounded-xl bg-[#1D4ED8] px-5 text-xs font-semibold text-white disabled:opacity-50">{signing ? 'Registrando...' : 'Confirmar assinatura'}</button></div>
      </div></div>}
    </div>
  );
};
