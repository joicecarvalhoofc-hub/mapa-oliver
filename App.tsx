
import React, { useState, useRef, useEffect } from 'react';
import { 
  FileText, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  Copy, 
  Trash2, 
  Send, 
  Stethoscope, 
  Activity, 
  Sparkles, 
  Image as ImageIcon,
  X,
  Download,
  LogIn,
  LogOut,
  Menu,
  Users,
  UserPlus,
  Settings,
  ShieldCheck,
  Loader2,
  Files,
  UserCircle,
  History,
  Search,
  Eye,
  FilePlus2,
  Edit3,
  Save,
  ChevronLeft,
  ArrowRight,
  Shield,
  Zap,
  Globe,
  CheckSquare,
  Square,
  FileDown,
  UserCheck,
  UserMinus,
  Database,
  UploadCloud,
  DownloadCloud,
  AlertTriangle,
  FileDown as FileExport
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { extractTextFromPdf } from './services/pdfService';
import { generateExtraction } from './services/geminiService';

interface SavedReport {
  id: string;
  patientName: string;
  content: string;
  fileName: string;
  timestamp: string;
  doctorName: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isReport?: boolean;
  fileName?: string;
  fileData?: ArrayBuffer;
  isEditing?: boolean;
}

interface FileItem {
  id: string;
  file: File;
  status: 'pending' | 'processing' | 'completed' | 'error';
  error?: string;
  result?: string;
}

interface UserAccount {
  email: string;
  password: string;
  role: 'master' | 'doctor';
  name: string;
}

const MASTER_USER: UserAccount = {
  email: 'shaquille@2026',
  password: 'VIDA6124',
  role: 'master',
  name: 'Mestre Administrador'
};

const App: React.FC = () => {
  const [view, setView] = useState<'landing' | 'login' | 'app'>('landing');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [registeredUsers, setRegisteredUsers] = useState<UserAccount[]>([]);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<'chat' | 'config' | 'archive'>('chat');
  const [configSubTab, setConfigSubTab] = useState<'profile' | 'users' | 'data'>('profile');
  const [fileQueue, setFileQueue] = useState<FileItem[]>([]);
  const [doctorName, setDoctorName] = useState('');
  const [doctorCRM, setDoctorCRM] = useState('');
  const [signatureImg, setSignatureImg] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReport, setSelectedReport] = useState<SavedReport | null>(null);
  const [isEditingInModal, setIsEditingInModal] = useState(false);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  
  const [selectedArchiveIds, setSelectedArchiveIds] = useState<Set<string>>(new Set());
  const [newUser, setNewUser] = useState<UserAccount>({ name: '', email: '', password: '', role: 'doctor' });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sigInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = () => {
    const storedUsers = localStorage.getItem('mapa_users');
    if (storedUsers) {
      setRegisteredUsers(JSON.parse(storedUsers));
    } else {
      setRegisteredUsers([MASTER_USER]);
      localStorage.setItem('mapa_users', JSON.stringify([MASTER_USER]));
    }
    const storedReports = localStorage.getItem('mapa_reports');
    if (storedReports) setSavedReports(JSON.parse(storedReports));
    
    const storedDoctor = localStorage.getItem('mapa_doctor_info');
    if (storedDoctor) {
      const info = JSON.parse(storedDoctor);
      setDoctorName(info.name || '');
      setDoctorCRM(info.crm || '');
      setSignatureImg(info.signature || null);
    }
  };

  useEffect(() => {
    localStorage.setItem('mapa_doctor_info', JSON.stringify({
      name: doctorName,
      crm: doctorCRM,
      signature: signatureImg
    }));
  }, [doctorName, doctorCRM, signatureImg]);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (view === 'app') scrollToBottom();
  }, [messages, view, isBatchProcessing]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = registeredUsers.find(u => u.email === loginEmail && u.password === loginPassword);
    if (user) {
      setIsAuthenticated(true);
      setCurrentUser(user);
      setView('app');
      setAuthError('');
      if (!doctorName) setDoctorName(user.name);
    } else {
      setAuthError('Usuário ou senha incorretos.');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    setMessages([]);
    setFileQueue([]);
    setLoginEmail('');
    setLoginPassword('');
    setView('landing');
    setActiveTab('chat');
  };

  const exportBackup = () => {
    const backupData = {
      reports: savedReports,
      users: registeredUsers,
      doctorInfo: { name: doctorName, crm: doctorCRM, signature: signatureImg },
      version: "1.0",
      exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MAPA_PRO_BACKUP_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const importBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (confirm("Isso irá sobrescrever seus dados atuais. Deseja continuar?")) {
          if (data.reports) {
            setSavedReports(data.reports);
            localStorage.setItem('mapa_reports', JSON.stringify(data.reports));
          }
          if (data.users) {
            setRegisteredUsers(data.users);
            localStorage.setItem('mapa_users', JSON.stringify(data.users));
          }
          if (data.doctorInfo) {
            setDoctorName(data.doctorInfo.name || '');
            setDoctorCRM(data.doctorInfo.crm || '');
            setSignatureImg(data.doctorInfo.signature || null);
          }
          alert("Backup restaurado com sucesso!");
        }
      } catch (err) {
        alert("Erro ao ler o arquivo de backup.");
      }
    };
    reader.readAsText(file);
    if (backupInputRef.current) backupInputRef.current.value = '';
  };

  const clearAllData = () => {
    if (confirm("VOCÊ TEM CERTEZA? Isso apagará todos os laudos permanentemente!")) {
      if (confirm("ESTA É A ÚLTIMA CHANCE. Apagar tudo?")) {
        localStorage.removeItem('mapa_reports');
        setSavedReports([]);
        setMessages([]);
        alert("Banco de dados de laudos foi resetado.");
      }
    }
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name || !newUser.email || !newUser.password) {
      alert("Preencha todos os campos do usuário.");
      return;
    }
    if (registeredUsers.find(u => u.email === newUser.email)) {
      alert("Este e-mail já está cadastrado.");
      return;
    }
    const updatedUsers = [...registeredUsers, newUser];
    setRegisteredUsers(updatedUsers);
    localStorage.setItem('mapa_users', JSON.stringify(updatedUsers));
    setNewUser({ name: '', email: '', password: '', role: 'doctor' });
    alert("Usuário cadastrado com sucesso!");
  };

  const removeUser = (email: string) => {
    if (email === currentUser?.email) {
      alert("Você não pode excluir sua própria conta.");
      return;
    }
    if (email === MASTER_USER.email) {
      alert("A conta mestre original não pode ser removida.");
      return;
    }
    if (confirm(`Deseja remover o acesso de ${email}?`)) {
      const updated = registeredUsers.filter(u => u.email !== email);
      setRegisteredUsers(updated);
      localStorage.setItem('mapa_users', JSON.stringify(updated));
    }
  };

  const saveReportToArchive = (content: string, fileName: string, id?: string) => {
    const nameMatch = content.match(/NOME DO PACIENTE:\s*(.*)/i);
    const patientName = nameMatch ? nameMatch[1].trim() : 'Paciente Não Identificado';
    const reportId = id || Math.random().toString(36).substr(2, 9);
    setSavedReports(prev => {
      const existingIdx = prev.findIndex(r => r.id === reportId);
      const newReport: SavedReport = {
        id: reportId,
        patientName,
        content,
        fileName,
        timestamp: existingIdx >= 0 ? prev[existingIdx].timestamp : new Date().toLocaleString('pt-BR'),
        doctorName: doctorName || currentUser?.name || 'Médico'
      };
      let updated;
      if (existingIdx >= 0) {
        updated = [...prev];
        updated[existingIdx] = newReport;
      } else {
        updated = [newReport, ...prev];
      }
      localStorage.setItem('mapa_reports', JSON.stringify(updated));
      return updated;
    });
    return reportId;
  };

  const deleteSavedReport = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Deseja excluir este laudo permanentemente?')) {
      const updated = savedReports.filter(r => r.id !== id);
      setSavedReports(updated);
      localStorage.setItem('mapa_reports', JSON.stringify(updated));
      if (selectedReport?.id === id) setSelectedReport(null);
      const newSelected = new Set(selectedArchiveIds);
      newSelected.delete(id);
      setSelectedArchiveIds(newSelected);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const pdfFiles = files.filter(f => f.type === 'application/pdf');
    const newItems: FileItem[] = pdfFiles.map(f => ({
      id: Math.random().toString(36).substr(2, 9),
      file: f,
      status: 'pending'
    }));
    setFileQueue(prev => [...prev, ...newItems]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (window.innerWidth < 768) setShowMobileSidebar(false);
  };

  const processBatch = async () => {
    if (isBatchProcessing || fileQueue.length === 0) return;
    setIsBatchProcessing(true);
    const pendingItems = fileQueue.filter(item => item.status === 'pending' || item.status === 'error');
    for (const item of pendingItems) {
      setFileQueue(prev => prev.map(i => i.id === item.id ? { ...i, status: 'processing' } : i));
      try {
        const fileBuffer = await item.file.arrayBuffer();
        const text = await extractTextFromPdf(item.file);
        const aiResponse = await generateExtraction(text, "Gere o laudo médico completo deste exame de MAPA.", { name: doctorName, crm: doctorCRM });
        const reportId = saveReportToArchive(aiResponse, item.file.name);
        setFileQueue(prev => prev.map(i => i.id === item.id ? { ...i, status: 'completed', result: aiResponse } : i));
        const aiMsg: Message = {
          id: reportId,
          role: 'assistant',
          content: aiResponse,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isReport: true,
          fileName: item.file.name,
          fileData: fileBuffer,
          isEditing: false
        };
        setMessages(prev => [...prev, aiMsg]);
      } catch (error: any) {
        setFileQueue(prev => prev.map(i => i.id === item.id ? { ...i, status: 'error', error: error.message } : i));
      }
    }
    setIsBatchProcessing(false);
  };

  const toggleMessageEdit = (id: string) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, isEditing: !m.isEditing } : m));
  };

  const updateMessageContent = (id: string, newContent: string) => {
    setMessages(prev => prev.map(m => {
      if (m.id === id) {
        saveReportToArchive(newContent, m.fileName || 'exame', m.id);
        return { ...m, content: newContent, isEditing: false };
      }
      return m;
    }));
  };

  const downloadCompletePDF = async (content: string, originalBuffer: ArrayBuffer, fileName: string) => {
    try {
      const originalDoc = await PDFDocument.load(originalBuffer);
      const newDoc = await PDFDocument.create();
      const helveticaFont = await newDoc.embedFont(StandardFonts.Helvetica);
      const helveticaBold = await newDoc.embedFont(StandardFonts.HelveticaBold);
      const coverPage = newDoc.addPage([595.28, 841.89]);
      const { width, height } = coverPage.getSize();
      coverPage.drawText('RELATÓRIO DE MONITORIZAÇÃO (MAPA)', { x: 50, y: height - 60, size: 16, font: helveticaBold, color: rgb(0, 0.39, 0.58) });
      coverPage.drawLine({ start: { x: 50, y: height - 75 }, end: { x: width - 50, y: height - 75 }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
      const cleanContent = content.split('__________________________________________')[0].trim(); 
      const lines = cleanContent.split('\n');
      let currentY = height - 110;
      const margin = 50;
      const maxWidth = width - (margin * 2);
      for (const line of lines) {
        const words = line.split(' ');
        let currentLine = '';
        for (const word of words) {
          const testLine = currentLine + (currentLine ? ' ' : '') + word;
          const textWidth = helveticaFont.widthOfTextAtSize(testLine, 11);
          if (textWidth > maxWidth) {
            coverPage.drawText(currentLine, { x: margin, y: currentY, size: 11, font: helveticaFont, color: rgb(0, 0, 0) });
            currentY -= 15;
            currentLine = word;
          } else { currentLine = testLine; }
        }
        coverPage.drawText(currentLine, { x: margin, y: currentY, size: 11, font: helveticaFont, color: rgb(0, 0, 0) });
        currentY -= 17;
        if (currentY < 250) break;
      }
      const footerY = 160;
      if (signatureImg) {
        try {
          const imageBytes = await fetch(signatureImg).then((res) => res.arrayBuffer());
          let signatureImage;
          if (signatureImg.includes('image/png')) signatureImage = await newDoc.embedPng(imageBytes);
          else signatureImage = await newDoc.embedJpg(imageBytes);
          const sigDims = signatureImage.scale(0.3);
          coverPage.drawImage(signatureImage, { x: (width / 2) - (sigDims.width / 2), y: footerY, width: sigDims.width, height: sigDims.height });
        } catch (e) {}
      }
      const docNameText = doctorName || 'Médico Responsável';
      const crmText = `CRM: ${doctorCRM || 'Não informado'}`;
      coverPage.drawText(docNameText, { x: (width / 2) - (helveticaBold.widthOfTextAtSize(docNameText, 11) / 2), y: footerY - 18, size: 11, font: helveticaBold, color: rgb(0, 0, 0) });
      coverPage.drawText(crmText, { x: (width / 2) - (helveticaBold.widthOfTextAtSize(crmText, 10) / 2), y: footerY - 32, size: 10, font: helveticaBold, color: rgb(0, 0, 0) });
      const copiedPages = await newDoc.copyPages(originalDoc, originalDoc.getPageIndices());
      copiedPages.forEach((page) => newDoc.addPage(page));
      const pdfBytes = await newDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `MAPA_LAUDADO_${fileName}`;
      link.click();
    } catch (error) { alert("Erro ao mesclar laudo."); }
  };

  const downloadLaudoPDF = (content: string, fileName?: string, dName?: string) => {
    const doc = new jsPDF();
    const margin = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(0, 100, 150);
    doc.text("RELATÓRIO DE MONITORIZAÇÃO (MAPA)", margin, 20);
    doc.setDrawColor(200, 200, 200); doc.line(margin, 25, pageWidth - margin, 25);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(0, 0, 0); 
    const splitText = doc.splitTextToSize(content, pageWidth - (margin * 2));
    doc.text(splitText, margin, 35);
    const yPosition = 230; 
    if (signatureImg) { try { doc.addImage(signatureImg, 'PNG', (pageWidth / 2) - 25, yPosition - 10, 50, 20); } catch (e) {} }
    doc.setFont("helvetica", "bold");
    doc.text(dName || doctorName || "Médico Responsável", pageWidth / 2, yPosition + 15, { align: 'center' });
    doc.text(`CRM: ${doctorCRM || 'Não informado'}`, pageWidth / 2, yPosition + 20, { align: 'center' });
    doc.save(`laudo_${fileName?.replace('.pdf', '') || 'mapa'}.pdf`);
  };

  const handleExportSelected = () => {
    if (selectedArchiveIds.size === 0) return;
    const doc = new jsPDF();
    const margin = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    let isFirst = true;
    savedReports.forEach(report => {
      if (selectedArchiveIds.has(report.id)) {
        if (!isFirst) doc.addPage();
        isFirst = false;
        doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(0, 100, 150);
        doc.text("RELATÓRIO DE MONITORIZAÇÃO (MAPA)", margin, 20);
        doc.setDrawColor(200, 200, 200); doc.line(margin, 25, pageWidth - margin, 25);
        doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(0, 0, 0); 
        const splitText = doc.splitTextToSize(report.content, pageWidth - (margin * 2));
        doc.text(splitText, margin, 35);
        const yPosition = 230;
        if (signatureImg) { try { doc.addImage(signatureImg, 'PNG', (pageWidth / 2) - 25, yPosition - 10, 50, 20); } catch (e) {} }
        doc.setFont("helvetica", "bold");
        doc.text(report.doctorName || doctorName || "Médico Responsável", pageWidth / 2, yPosition + 15, { align: 'center' });
        doc.text(`CRM: ${doctorCRM || 'Não informado'}`, pageWidth / 2, yPosition + 20, { align: 'center' });
      }
    });
    doc.save(`Lote_Laudos_${new Date().toLocaleDateString().replace(/\//g, '-')}.pdf`);
    setSelectedArchiveIds(new Set());
  };

  const toggleReportSelection = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSelected = new Set(selectedArchiveIds);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedArchiveIds(newSelected);
  };

  const filteredReports = savedReports.filter(r => r.patientName.toLowerCase().includes(searchQuery.toLowerCase()));

  // LANDING PAGE VIEW
  if (view === 'landing') {
    return (
      <div className="min-h-screen bg-white flex flex-col font-inter">
        <header className="fixed top-0 w-full bg-white/80 backdrop-blur-md z-50 border-b border-slate-100 px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-cyan-600 p-2 rounded-xl"><Stethoscope className="text-white w-5 h-5" /></div>
            <h1 className="text-xl font-black text-black tracking-tight">MAPA Pro</h1>
          </div>
          <button onClick={() => setView('login')} className="px-6 py-2.5 bg-black text-white rounded-full text-sm font-bold hover:bg-cyan-600 transition-all flex items-center gap-2">
            Acessar Sistema <LogIn className="w-4 h-4" />
          </button>
        </header>
        <main className="pt-32 pb-20 px-6">
          <section className="max-w-6xl mx-auto text-center space-y-8 animate-in fade-in slide-in-from-bottom-10 duration-1000">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-50 text-cyan-700 rounded-full text-xs font-black uppercase tracking-widest">
              <Sparkles className="w-4 h-4" /> Inteligência Artificial para Cardiologia
            </div>
            <h2 className="text-5xl md:text-7xl font-black text-black leading-[1.1] tracking-tighter">
              Laudos de MAPA <br/> <span className="text-cyan-600">em segundos.</span>
            </h2>
            <p className="text-xl text-slate-500 max-w-2xl mx-auto font-medium">
              Armazenamento local seguro e geração instantânea de laudos clínicos com revisão humana.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <button onClick={() => setView('login')} className="w-full sm:w-auto px-10 py-5 bg-black text-white rounded-3xl font-black text-lg hover:scale-105 transition-all shadow-2xl flex items-center justify-center gap-3">
                Começar Agora <ArrowRight className="w-6 h-6" />
              </button>
            </div>
          </section>
        </main>
        <footer className="mt-auto py-10 border-t border-slate-100 text-center">
          <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">© 2024 MAPA Pro Reporter • Tecnologia para Cardiologistas</p>
        </footer>
      </div>
    );
  }

  // LOGIN VIEW
  if (view === 'login') {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden p-8 md:p-12 relative animate-in fade-in zoom-in duration-500">
          <button onClick={() => setView('landing')} className="absolute top-8 left-8 p-2 text-slate-300 hover:text-black hover:bg-slate-100 rounded-full transition-all">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex flex-col items-center mb-10 mt-6">
            <div className="bg-cyan-100 p-4 rounded-3xl mb-4"><ShieldCheck className="w-10 h-10 text-cyan-600" /></div>
            <h1 className="text-3xl font-black text-black tracking-tight">Acesso ao Portal</h1>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mt-2">Identificação Profissional</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-black uppercase tracking-widest ml-1">Usuário</label>
              <input type="text" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Ex: shaquille@2026" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-cyan-500/20 font-bold text-black" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-black uppercase tracking-widest ml-1">Senha</label>
              <input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••••" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-cyan-500/20 font-bold text-black" />
            </div>
            {authError && <p className="text-red-500 text-[10px] font-bold uppercase text-center">{authError}</p>}
            <button type="submit" className="w-full bg-black text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-cyan-600 transition-all shadow-xl flex items-center justify-center gap-2">
              Entrar no Sistema <LogIn className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // MAIN APP VIEW
  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] h-screen overflow-hidden font-inter text-slate-900">
      <header className="bg-white border-b border-slate-200 shrink-0 z-20 shadow-sm px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => setShowMobileSidebar(!showMobileSidebar)} className="md:hidden p-2 text-slate-500"><Menu className="w-6 h-6" /></button>
          <div className="flex items-center gap-2" onClick={() => setView('landing')} style={{cursor:'pointer'}}>
            <div className="bg-cyan-600 p-1.5 rounded-lg"><Stethoscope className="text-white w-4 h-4" /></div>
            <h1 className="text-sm font-bold text-black">MAPA Pro</h1>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] font-black text-black uppercase">{currentUser?.name}</span>
            <span className="text-[8px] font-bold text-cyan-600 uppercase tracking-widest">{currentUser?.role === 'master' ? 'Administrador' : 'Médico'}</span>
          </div>
          <button onClick={handleLogout} className="p-2.5 text-red-500 hover:bg-red-50 rounded-xl transition-colors"><LogOut className="w-5 h-5" /></button>
        </div>
      </header>
      
      <main className="flex-grow flex flex-col md:flex-row overflow-hidden relative">
        <aside className={`fixed inset-0 z-30 transform md:relative md:translate-x-0 transition-transform duration-300 ease-in-out w-full md:w-80 bg-white border-r border-slate-200 overflow-y-auto p-4 space-y-4 chat-scroll ${showMobileSidebar ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex items-center justify-between md:hidden mb-4">
            <h2 className="text-xs font-bold text-black">Menu</h2>
            <button onClick={() => setShowMobileSidebar(false)} className="p-2 text-black"><X className="w-5 h-5" /></button>
          </div>
          <nav className="flex flex-col gap-1">
            <button onClick={() => {setActiveTab('chat'); setShowMobileSidebar(false);}} className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${activeTab === 'chat' ? 'bg-black text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50'}`}><Activity className="w-4 h-4" /> Novo Exame</button>
            <button onClick={() => {setActiveTab('archive'); setShowMobileSidebar(false);}} className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${activeTab === 'archive' ? 'bg-black text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50'}`}><History className="w-4 h-4" /> Arquivo ({savedReports.length})</button>
            <button onClick={() => {setActiveTab('config'); setShowMobileSidebar(false);}} className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all ${activeTab === 'config' ? 'bg-black text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50'}`}><Settings className="w-4 h-4" /> Configurações</button>
          </nav>
          {activeTab === 'chat' && (
            <div className="pt-4 space-y-4">
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                <h2 className="text-[9px] font-black text-black uppercase tracking-widest mb-3">Upload de PDFs</h2>
                <button onClick={() => fileInputRef.current?.click()} className="w-full py-8 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center gap-2 text-slate-400 hover:bg-white transition-all">
                  <Upload className="w-6 h-6" />
                  <span className="text-[10px] font-bold">Escolher Arquivos</span>
                </button>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="application/pdf" multiple />
              </div>
              {fileQueue.length > 0 && (
                <button onClick={processBatch} disabled={isBatchProcessing} className="w-full flex items-center justify-center gap-2 p-4 bg-cyan-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-cyan-700 shadow-xl disabled:opacity-50">
                  {isBatchProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Laudar Selecionados
                </button>
              )}
            </div>
          )}
        </aside>
        
        <section className="flex-grow flex flex-col overflow-hidden bg-white">
          {activeTab === 'chat' && (
            <div className="flex-grow flex flex-col overflow-hidden">
              <div className="flex-grow overflow-y-auto p-4 md:p-8 space-y-6 chat-scroll bg-slate-50/20">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-4">
                    <div className="bg-slate-100 p-8 rounded-[3rem] shadow-inner"><Files className="w-12 h-12 text-slate-300" /></div>
                    <p className="text-sm font-black text-black uppercase tracking-widest">Aguardando Exames...</p>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <div key={idx} className="flex justify-start">
                      <div className="max-w-[95%] md:max-w-[85%] rounded-[1.5rem] p-5 shadow-lg border bg-white text-black border-slate-200">
                        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                          <div className="flex items-center gap-2">
                            <span className="text-[9px] font-black uppercase opacity-60">{msg.isEditing ? 'Revisão Médica' : 'Laudo Gerado'}</span>
                            <span className="text-[8px] bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded font-bold">{msg.fileName}</span>
                          </div>
                          {!msg.isEditing && (
                            <div className="flex gap-1">
                              <button onClick={() => toggleMessageEdit(msg.id)} className="p-1.5 hover:bg-slate-100 text-slate-400 rounded-lg"><Edit3 className="w-4 h-4" /></button>
                              <button onClick={() => msg.fileData && downloadCompletePDF(msg.content, msg.fileData, msg.fileName || 'exame')} className="flex items-center gap-2 px-3 py-1.5 bg-black text-white rounded-lg text-[9px] font-black uppercase hover:bg-cyan-600 transition-all">
                                <FilePlus2 className="w-3.5 h-3.5" /> Mesclar com Assinatura
                              </button>
                            </div>
                          )}
                        </div>
                        {msg.isEditing ? (
                          <div className="space-y-3">
                            <textarea className="w-full h-80 p-4 font-arial text-[14px] bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-cyan-500/20" defaultValue={msg.content} id={`edit-${msg.id}`} />
                            <div className="flex justify-end gap-2">
                              <button onClick={() => toggleMessageEdit(msg.id)} className="px-4 py-2 text-[10px] font-black uppercase text-slate-400">Cancelar</button>
                              <button onClick={() => {
                                const area = document.getElementById(`edit-${msg.id}`) as HTMLTextAreaElement;
                                updateMessageContent(msg.id, area.value);
                              }} className="px-4 py-2 bg-black text-white rounded-lg text-[10px] font-black uppercase flex items-center gap-2"><Save className="w-3.5 h-3.5" /> Salvar Edição</button>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[14px] leading-relaxed whitespace-pre-wrap font-arial text-black font-medium">{msg.content}</div>
                        )}
                      </div>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>
            </div>
          )}

          {activeTab === 'archive' && (
            <div className="flex-grow flex flex-col overflow-hidden relative">
              <div className="p-6 border-b border-slate-100 bg-white">
                <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-black text-black">Histórico de Laudos</h2>
                    <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-1">Total de {savedReports.length} laudos armazenados localmente</p>
                  </div>
                  <div className="relative w-full md:w-80">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Paciente ou arquivo..." className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-black focus:ring-2 focus:ring-black/5 outline-none" />
                  </div>
                </div>
              </div>
              <div className="flex-grow overflow-y-auto p-4 md:p-8 bg-slate-50/50 pb-24">
                <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredReports.map((report) => (
                    <div key={report.id} onClick={() => {setSelectedReport(report); setIsEditingInModal(false);}} className={`bg-white p-5 rounded-[2rem] border transition-all cursor-pointer group relative overflow-hidden ${selectedArchiveIds.has(report.id) ? 'border-cyan-500 ring-2 ring-cyan-500/10 shadow-xl' : 'border-slate-200 shadow-sm hover:shadow-xl hover:border-black'}`}>
                      <button onClick={(e) => toggleReportSelection(report.id, e)} className={`absolute top-4 left-4 z-20 p-1.5 rounded-lg ${selectedArchiveIds.has(report.id) ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                        {selectedArchiveIds.has(report.id) ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                      </button>
                      <div className="flex flex-col h-full pt-6 relative z-10">
                        <div className="flex justify-end mb-2">
                           <button onClick={(e) => deleteSavedReport(report.id, e)} className="p-2 text-red-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"><Trash2 className="w-4 h-4" /></button>
                        </div>
                        <h3 className="text-sm font-black text-black mb-1 uppercase line-clamp-1">{report.patientName}</h3>
                        <p className="text-[10px] font-bold text-slate-400 mb-4 truncate">{report.fileName}</p>
                        <div className="mt-auto flex items-center justify-between border-t border-slate-50 pt-4">
                          <span className="text-[9px] font-bold text-slate-300">{report.timestamp.split(',')[0]}</span>
                          <div className="flex gap-1">
                            <button onClick={(e) => {e.stopPropagation(); downloadLaudoPDF(report.content, report.fileName, report.doctorName)}} className="p-2 bg-slate-50 rounded-lg hover:bg-black hover:text-white transition-all"><Download className="w-3.5 h-3.5" /></button>
                            <button className="p-2 bg-slate-50 rounded-lg hover:bg-black hover:text-white transition-all"><Eye className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {selectedArchiveIds.size > 0 && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-md px-4 z-40">
                  <div className="bg-slate-900 text-white p-4 rounded-3xl shadow-2xl flex items-center justify-between border border-white/10">
                    <span className="text-xs font-black uppercase">{selectedArchiveIds.size} Selecionados</span>
                    <button onClick={handleExportSelected} className="px-6 py-2 bg-cyan-600 text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-2">Exportar Lote <ArrowRight className="w-4 h-4" /></button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'config' && (
            <div className="flex-grow flex flex-col overflow-hidden bg-white">
              <div className="px-6 pt-6 border-b border-slate-100 shrink-0">
                <div className="max-w-4xl mx-auto flex items-center gap-8 scrollbar-hide overflow-x-auto">
                  <button onClick={() => setConfigSubTab('profile')} className={`pb-4 text-xs font-black uppercase tracking-widest whitespace-nowrap relative ${configSubTab === 'profile' ? 'text-black' : 'text-slate-300'}`}>
                    Meu Perfil
                    {configSubTab === 'profile' && <div className="absolute bottom-0 left-0 w-full h-1 bg-black rounded-t-full" />}
                  </button>
                  {currentUser?.role === 'master' && (
                    <>
                      <button onClick={() => setConfigSubTab('users')} className={`pb-4 text-xs font-black uppercase tracking-widest whitespace-nowrap relative ${configSubTab === 'users' ? 'text-black' : 'text-slate-300'}`}>
                        Equipe
                        {configSubTab === 'users' && <div className="absolute bottom-0 left-0 w-full h-1 bg-black rounded-t-full" />}
                      </button>
                      <button onClick={() => setConfigSubTab('data')} className={`pb-4 text-xs font-black uppercase tracking-widest whitespace-nowrap relative ${configSubTab === 'data' ? 'text-black' : 'text-slate-300'}`}>
                        Banco de Dados
                        {configSubTab === 'data' && <div className="absolute bottom-0 left-0 w-full h-1 bg-black rounded-t-full" />}
                      </button>
                    </>
                  )}
                </div>
              </div>
              
              <div className="flex-grow overflow-y-auto p-6 md:p-12">
                <div className="max-w-4xl mx-auto">
                  {configSubTab === 'profile' && (
                    <div className="space-y-8 animate-in fade-in duration-300">
                      <div><h2 className="text-2xl font-black text-black">Identidade Médica</h2><p className="text-slate-400 text-xs font-bold uppercase mt-1">Dados para o carimbo dos laudos.</p></div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1.5"><label className="text-[10px] font-black text-black uppercase tracking-widest ml-1">Nome Completo</label><input type="text" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-black" /></div>
                        <div className="space-y-1.5"><label className="text-[10px] font-black text-black uppercase tracking-widest ml-1">CRM / UF</label><input type="text" value={doctorCRM} onChange={(e) => setDoctorCRM(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-black" /></div>
                      </div>
                      <div className="space-y-4">
                        <label className="text-[10px] font-black text-black uppercase tracking-widest ml-1">Assinatura Digital</label>
                        {!signatureImg ? (
                          <button onClick={() => sigInputRef.current?.click()} className="w-full h-40 border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center gap-3 text-slate-300 hover:border-black transition-all">
                            <ImageIcon className="w-8 h-8" />
                            <span className="text-[10px] font-black uppercase">Subir imagem da assinatura</span>
                          </button>
                        ) : (
                          <div className="relative p-6 bg-white rounded-3xl border-2 border-slate-100 flex items-center justify-center shadow-sm">
                            <img src={signatureImg} alt="Assinatura" className="max-h-24 object-contain mix-blend-multiply" />
                            <button onClick={() => setSignatureImg(null)} className="absolute top-4 right-4 p-2.5 text-red-500 bg-white shadow-lg rounded-full"><X className="w-5 h-5" /></button>
                          </div>
                        )}
                        <input type="file" ref={sigInputRef} onChange={(e) => {
                          const f = e.target.files?.[0];
                          if(f) { const r = new FileReader(); r.onloadend = () => setSignatureImg(r.result as string); r.readAsDataURL(f); }
                        }} className="hidden" accept="image/*" />
                      </div>
                    </div>
                  )}

                  {configSubTab === 'users' && currentUser?.role === 'master' && (
                    <div className="space-y-12 animate-in fade-in duration-300">
                      <div><h2 className="text-2xl font-black text-black">Gestão de Equipe</h2><p className="text-slate-400 text-xs font-bold uppercase mt-1">Gerencie quem pode acessar o sistema.</p></div>
                      <form onSubmit={handleAddUser} className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-200 space-y-6">
                        <h3 className="text-sm font-black text-black uppercase">Novo Cadastro</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <input type="text" placeholder="Nome" value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} className="p-4 rounded-2xl border border-slate-200 text-sm font-bold bg-white outline-none" />
                          <input type="email" placeholder="E-mail" value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} className="p-4 rounded-2xl border border-slate-200 text-sm font-bold bg-white outline-none" />
                          <input type="password" placeholder="Senha" value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} className="p-4 rounded-2xl border border-slate-200 text-sm font-bold bg-white outline-none" />
                          <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value as 'master' | 'doctor'})} className="p-4 rounded-2xl border border-slate-200 text-sm font-bold bg-white outline-none">
                            <option value="doctor">Médico</option>
                            <option value="master">Mestre (ADM)</option>
                          </select>
                        </div>
                        <button type="submit" className="w-full py-4 bg-black text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg">Cadastrar</button>
                      </form>
                      <div className="space-y-3">
                        {registeredUsers.map((user, idx) => (
                          <div key={idx} className="flex items-center justify-between p-5 bg-white border border-slate-100 rounded-[1.5rem]">
                            <div className="flex items-center gap-4">
                              <div className={`p-3 rounded-2xl ${user.role === 'master' ? 'bg-black text-white' : 'bg-slate-100 text-slate-500'}`}>
                                <UserCircle className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="text-sm font-black text-black uppercase leading-none mb-1">{user.name}</p>
                                <p className="text-[10px] font-bold text-slate-400">{user.email} • <span className="text-cyan-600 uppercase">{user.role}</span></p>
                              </div>
                            </div>
                            <button onClick={() => removeUser(user.email)} className="p-3 text-red-300 hover:text-red-500 hover:bg-red-50 rounded-xl"><UserMinus className="w-5 h-5" /></button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {configSubTab === 'data' && currentUser?.role === 'master' && (
                    <div className="space-y-12 animate-in fade-in duration-300">
                      <div>
                        <div className="flex items-center gap-3 text-cyan-600 mb-2"><Database className="w-6 h-6" /><h2 className="text-2xl font-black text-black">Banco de Dados</h2></div>
                        <p className="text-slate-400 text-xs font-bold uppercase">Gerencie a exportação, importação e limpeza de dados locais.</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="p-8 bg-slate-50 border border-slate-200 rounded-[2.5rem] space-y-4">
                          <div className="bg-cyan-100 p-4 rounded-2xl w-fit"><DownloadCloud className="w-6 h-6 text-cyan-600" /></div>
                          <h3 className="text-lg font-black text-black">Exportar Backup</h3>
                          <p className="text-xs text-slate-500 font-medium">Baixe um arquivo contendo todos os laudos, usuários e configurações atuais.</p>
                          <button onClick={exportBackup} className="w-full py-4 bg-black text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-cyan-600 transition-all">Baixar Backup .JSON</button>
                        </div>

                        <div className="p-8 bg-slate-50 border border-slate-200 rounded-[2.5rem] space-y-4">
                          <div className="bg-blue-100 p-4 rounded-2xl w-fit"><UploadCloud className="w-6 h-6 text-blue-600" /></div>
                          <h3 className="text-lg font-black text-black">Importar Backup</h3>
                          <p className="text-xs text-slate-500 font-medium">Restaure dados a partir de um arquivo .JSON exportado anteriormente.</p>
                          <button onClick={() => backupInputRef.current?.click()} className="w-full py-4 bg-white text-black border border-slate-200 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all">Selecionar Arquivo</button>
                          <input type="file" ref={backupInputRef} onChange={importBackup} className="hidden" accept=".json" />
                        </div>
                      </div>

                      <div className="p-8 border-2 border-red-100 bg-red-50 rounded-[2.5rem] space-y-4">
                        <div className="flex items-center gap-3 text-red-600"><AlertTriangle className="w-6 h-6" /><h3 className="text-lg font-black uppercase">Zona de Perigo</h3></div>
                        <p className="text-xs text-red-600 font-bold uppercase">Estas ações são irreversíveis. Use com cautela extrema.</p>
                        <div className="flex flex-col sm:flex-row gap-4">
                          <button onClick={clearAllData} className="flex-1 py-4 bg-red-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 shadow-lg flex items-center justify-center gap-2"><Trash2 className="w-4 h-4" /> Apagar Todos os Laudos</button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedReport(null)} />
          <div className="w-full max-w-3xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden relative z-10 flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-cyan-100 p-2 rounded-xl text-cyan-600"><FileText className="w-5 h-5" /></div>
                <div>
                  <h3 className="text-sm font-black text-black uppercase">{selectedReport.patientName}</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{selectedReport.timestamp}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isEditingInModal && (
                  <button 
                    onClick={() => downloadLaudoPDF(selectedReport.content, selectedReport.fileName, selectedReport.doctorName)}
                    className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-xl text-[10px] font-black uppercase hover:bg-cyan-600 transition-all shadow-md mr-2"
                  >
                    <FileExport className="w-4 h-4" /> Exportar PDF
                  </button>
                )}
                {!isEditingInModal && (
                  <button onClick={() => setIsEditingInModal(true)} className="p-2.5 text-slate-400 hover:bg-slate-50 rounded-xl transition-all"><Edit3 className="w-5 h-5" /></button>
                )}
                <button onClick={() => setSelectedReport(null)} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-black"><X className="w-6 h-6" /></button>
              </div>
            </div>
            <div className="flex-grow overflow-y-auto p-8 chat-scroll bg-white">
              {isEditingInModal ? (
                <textarea 
                  id="modal-edit-area" 
                  className="w-full h-full min-h-[400px] p-6 font-arial text-[15px] bg-slate-50 border border-slate-200 rounded-3xl outline-none focus:ring-2 focus:ring-cyan-500/20" 
                  defaultValue={selectedReport.content} 
                />
              ) : (
                <div className="font-arial text-[15px] leading-relaxed whitespace-pre-wrap text-black font-medium">{selectedReport.content}</div>
              )}
            </div>
            <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
              {isEditingInModal ? (
                <button 
                  onClick={() => {
                    const area = document.getElementById('modal-edit-area') as HTMLTextAreaElement;
                    saveReportToArchive(area.value, selectedReport.fileName, selectedReport.id);
                    setSelectedReport({ ...selectedReport, content: area.value });
                    setIsEditingInModal(false);
                  }} 
                  className="px-8 py-3 bg-black text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg"
                >
                  <Save className="w-4 h-4" /> Atualizar Laudo
                </button>
              ) : (
                <button 
                  onClick={() => downloadLaudoPDF(selectedReport.content, selectedReport.fileName, selectedReport.doctorName)} 
                  className="px-6 py-3 bg-white text-black border border-slate-200 rounded-xl text-[10px] font-black uppercase flex items-center gap-2 hover:bg-slate-100 transition-all"
                >
                  <Download className="w-4 h-4" /> Baixar Cópia PDF
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
