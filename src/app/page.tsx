"use client";

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Terminal as TerminalIcon,
  Activity,
  BookOpen,
  Bike,
  Sparkles,
  Cpu,
  Layers,
  Wifi,
  Send,
  Database,
  Plus,
  Dumbbell,
  Calendar,
  ChevronRight,
  TrendingUp,
  Award,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  GraduationCap,
  HelpCircle,
  Check,
  X,
  Target,
  BrainCircuit,
  BookMarked,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquare
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from 'recharts';

interface LogRecord {
  _id: string;
  rawInput: string;
  category: 'study' | 'training' | 'development' | 'general';
  date: string;
  metrics?: any;
}

interface SyllabusTopic {
  id?: string;
  title: string;
  exam: 'UPPSC PCS' | 'DSSSB TGT CS';
  subject: string;
  status: 'uncovered' | 'in_progress' | 'mastered';
  hoursSpent: number;
  lastReviewed?: string;
  reviewCount: number;
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  subject: string;
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [logs, setLogs] = useState<LogRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'beast' | 'study' | 'ingest' | 'chat'>('dashboard');
  const [inputText, setInputText] = useState('');
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestedResult, setIngestedResult] = useState<any>(null);
  const [apiMode, setApiMode] = useState<'production' | 'mock'>('mock');
  const [dbPing, setDbPing] = useState<number>(12);
  const [systemLogs, setSystemLogs] = useState<string[]>([]);

  // Beast Zone / Toji Fushiguro states
  const [beastStats, setBeastStats] = useState<any>(null);
  const [tojiReview, setTojiReview] = useState<string>('');
  const [isFetchingBeastReview, setIsFetchingBeastReview] = useState(false);

  // Custom Workout Target States
  const [workoutTargets, setWorkoutTargets] = useState<any[]>([]);
  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
  const [newTargetName, setNewTargetName] = useState('');
  const [newTargetUnit, setNewTargetUnit] = useState('reps');
  const [newTargetCurrent, setNewTargetCurrent] = useState('0');
  const [newTargetGoal, setNewTargetGoal] = useState('100');
  const [newTargetCategory, setNewTargetCategory] = useState<'strength' | 'endurance' | 'calisthenics' | 'cardio'>('strength');

  const fetchWorkoutTargets = async () => {
    try {
      const res = await fetch('/api/beast/targets');
      const data = await res.json();
      if (data.success && data.targets) {
        setWorkoutTargets(data.targets);
      }
    } catch (e) {
      console.error("Failed to fetch workout targets:", e);
    }
  };

  const handleCreateWorkoutTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTargetName.trim() || !newTargetGoal) return;

    try {
      const res = await fetch('/api/beast/targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTargetName,
          category: newTargetCategory,
          currentValue: parseFloat(newTargetCurrent) || 0,
          targetValue: parseFloat(newTargetGoal) || 100,
          unit: newTargetUnit
        })
      });
      const data = await res.json();
      if (data.success && data.target) {
        setWorkoutTargets(prev => [data.target, ...prev]);
        setIsTargetModalOpen(false);
        setNewTargetName('');
        setNewTargetCurrent('0');
        setNewTargetGoal('100');
        addSystemLog(`Added new workout target: ${data.target.name}`);
      }
    } catch (e) {
      console.error("Failed to create workout target:", e);
    }
  };

  const handleDeleteWorkoutTarget = async (targetId: string) => {
    try {
      await fetch('/api/beast/targets', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId })
      });
      setWorkoutTargets(prev => prev.filter(t => t._id !== targetId));
      addSystemLog("Workout target deleted.");
    } catch (e) {
      console.error("Failed to delete workout target:", e);
    }
  };

  const [toBeastMessages, setTojiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content: "### 🗡️ TOJI FUSHIGURO ONLINE\n\nI'm inspecting your custom workout targets. Running, walking, crunches, gym lifts. Talk is cheap, Yadav. Show me your numbers or hit the gym."
    }
  ]);
  const [tojiInput, setTojiInput] = useState('');
  const [isTojiChatting, setIsTojiChatting] = useState(false);

  // Study Hub States
  const [studyStats, setStudyStats] = useState<any>(null);
  const [studyTopics, setStudyTopics] = useState<SyllabusTopic[]>([]);
  const [selectedExamTab, setSelectedExamTab] = useState<'UPSC CAPF' | 'DSSSB TGT CS'>('UPSC CAPF');
  const [dailyTarget, setDailyTarget] = useState<any>(null);

  // Quiz States
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuizIdx, setCurrentQuizIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [showQuizResults, setShowQuizResults] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  
  // Chat state
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content: 'Digital Twin initialized. Autonomous study engine online. UPSC CAPF & DSSSB TGT CS syllabus indices loaded.'
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);

  // Multi-session chat states
  const [chatSessions, setChatSessions] = useState<any[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isSessionSidebarOpen, setIsSessionSidebarOpen] = useState(true);
  const [sessionSearchQuery, setSessionSearchQuery] = useState('');

  const fetchChatSessions = async () => {
    try {
      const res = await fetch('/api/chat/sessions');
      const data = await res.json();
      if (data.success && data.sessions) {
        setChatSessions(data.sessions);
        if (data.sessions.length > 0) {
          if (!activeSessionId) {
            setActiveSessionId(data.sessions[0]._id);
            setChatMessages(data.sessions[0].messages || []);
          }
        }
      }
    } catch (e) {
      console.error("Failed to fetch chat sessions:", e);
    }
  };

  const handleCreateNewSession = async () => {
    try {
      const res = await fetch('/api/chat/sessions', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.session) {
        setChatSessions(prev => [data.session, ...prev]);
        setActiveSessionId(data.session._id);
        setChatMessages(data.session.messages || []);
        addSystemLog("Created new chat session.");
      }
    } catch (e) {
      console.error("Failed to create chat session:", e);
    }
  };

  const handleSelectSession = (session: any) => {
    setActiveSessionId(session._id);
    setChatMessages(session.messages || []);
  };

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch('/api/chat/sessions', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId })
      });
      const updated = chatSessions.filter(s => s._id !== sessionId);
      setChatSessions(updated);
      if (activeSessionId === sessionId) {
        if (updated.length > 0) {
          setActiveSessionId(updated[0]._id);
          setChatMessages(updated[0].messages || []);
        } else {
          handleCreateNewSession();
        }
      }
      addSystemLog("Deleted chat session.");
    } catch (e) {
      console.error("Failed to delete chat session:", e);
    }
  };
  
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Fetch activity logs
  const fetchLogs = async () => {
    try {
      addSystemLog("Fetching activity log ledger...");
      const res = await fetch('/api/ingest');
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs);
        const mode = data.logs.some((l: any) => l._id && !l._id.startsWith('mock-')) ? 'production' : 'mock';
        setApiMode(mode);
        addSystemLog(`Ledger sync completed. Mode: [${mode.toUpperCase()}]`);
      }
    } catch (e) {
      addSystemLog("Network interruption while syncing ledger.");
    }
  };

  // Fetch Study Planner
  const fetchStudyPlanner = async () => {
    try {
      addSystemLog("Synchronizing syllabus indices & readiness scores...");
      const res = await fetch('/api/study/planner');
      const data = await res.json();
      if (data.success) {
        setStudyStats(data.stats);
        setStudyTopics(data.topics);
        setDailyTarget(data.dailyTarget);
      }
    } catch (e) {
      console.error("Study planner fetch error:", e);
    }
  };

  const fetchBeastReview = async () => {
    setIsFetchingBeastReview(true);
    addSystemLog("Toji Fushiguro inspecting workout logs & physical metrics...");
    try {
      const res = await fetch('/api/beast/review');
      const data = await res.json();
      if (data.success) {
        setBeastStats(data.stats);
        setTojiReview(data.tojiReview);
        addSystemLog("Toji's workout evaluation synthesized.");
      }
    } catch (e) {
      console.error("Failed to fetch Beast review:", e);
    } finally {
      setIsFetchingBeastReview(false);
    }
  };

  const handleSendTojiMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tojiInput.trim() || isTojiChatting) return;

    const userMsg = tojiInput;
    setTojiInput('');
    setTojiMessages(prev => [
      ...prev,
      { role: 'user', content: userMsg },
      { role: 'assistant', content: '' }
    ]);
    setIsTojiChatting(true);

    try {
      const chatHistory = [...toBeastMessages, { role: 'user', content: userMsg }];
      const res = await fetch('/api/beast/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatHistory })
      });

      if (!res.ok || !res.body) throw new Error("Toji response stream failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });

        setTojiMessages(prev => {
          const newArr = [...prev];
          const lastIdx = newArr.length - 1;
          if (lastIdx >= 0 && newArr[lastIdx].role === 'assistant') {
            newArr[lastIdx] = {
              ...newArr[lastIdx],
              content: newArr[lastIdx].content + chunk
            };
          }
          return newArr;
        });
      }
    } catch (err: any) {
      setTojiMessages(prev => {
        const newArr = [...prev];
        const lastIdx = newArr.length - 1;
        if (lastIdx >= 0 && newArr[lastIdx].role === 'assistant') {
          newArr[lastIdx] = { ...newArr[lastIdx], content: `Error: ${err.message}` };
        }
        return newArr;
      });
    } finally {
      setIsTojiChatting(false);
    }
  };

  const addSystemLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setSystemLogs(prev => [`[${time}] ${msg}`, ...prev.slice(0, 19)]);
  };

  useEffect(() => {
    setMounted(true);
    fetchLogs();
    fetchStudyPlanner();
    fetchChatSessions();
    fetchWorkoutTargets();
    addSystemLog("System Diagnostic: JARVIS Autonomous Study Command Center Online.");

    const pingInterval = setInterval(() => {
      setDbPing(Math.floor(Math.random() * 25) + 8);
    }, 4000);

    return () => clearInterval(pingInterval);
  }, []);

  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isChatting]);

  // Handle Log Ingestion
  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setIsIngesting(true);
    setIngestedResult(null);
    addSystemLog("Initializing neural semantic extraction parser...");

    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText })
      });
      const data = await res.json();
      
      if (data.success) {
        addSystemLog(`Ingestion successful. Category: [${data.parsedData.category.toUpperCase()}]`);
        setIngestedResult(data.parsedData);
        setInputText('');
        fetchLogs();
        fetchStudyPlanner(); // update syllabus matrix if study topic
      } else {
        addSystemLog(`Ingestion failed: ${data.error}`);
      }
    } catch (err: any) {
      addSystemLog(`Ingestion error: ${err.message}`);
    } finally {
      setIsIngesting(false);
    }
  };

  // Toggle Topic Status
  const handleToggleTopicStatus = async (topicTitle: string) => {
    // Optimistic UI update
    setStudyTopics(prev => prev.map(t => {
      if (t.title === topicTitle) {
        const nextStatus = t.status === 'uncovered' ? 'in_progress' : t.status === 'in_progress' ? 'mastered' : 'uncovered';
        return { ...t, status: nextStatus };
      }
      return t;
    }));

    try {
      await fetch('/api/study/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicTitle, action: 'toggle_status' })
      });
      addSystemLog(`Updated topic status: "${topicTitle}"`);
      fetchStudyPlanner();
    } catch (e) {
      console.error("Failed to update topic status:", e);
    }
  };

  // Quiz Generator
  const handleGenerateQuiz = async (exam: 'UPSC CAPF' | 'DSSSB TGT CS') => {
    setIsGeneratingQuiz(true);
    setShowQuizResults(false);
    setSelectedAnswers({});
    setCurrentQuizIdx(0);
    addSystemLog(`Synthesizing Active Recall Quiz for [${exam}]...`);

    try {
      const res = await fetch('/api/study/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam })
      });
      const data = await res.json();
      if (data.success && data.questions) {
        setQuizQuestions(data.questions);
        addSystemLog(`Quiz generated. 3 Active Recall questions ready.`);
      }
    } catch (e) {
      addSystemLog("Quiz generation failed.");
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  // Chat message with real-time SSE token streaming
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatting) return;

    const userMsg = chatInput;
    setChatInput('');
    
    // Add user message and empty assistant placeholder for typewriter streaming
    setChatMessages(prev => [
      ...prev,
      { role: 'user', content: userMsg },
      { role: 'assistant', content: '' }
    ]);
    setIsChatting(true);
    addSystemLog("Connecting stream & querying cognitive memory index...");

    try {
      const chatHistory = [...chatMessages, { role: 'user', content: userMsg }];
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatHistory, sessionId: activeSessionId })
      });

      if (!res.ok || !res.body) {
        throw new Error("Failed to initialize cognitive stream");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });

        setChatMessages(prev => {
          const newArr = [...prev];
          const lastIdx = newArr.length - 1;
          if (lastIdx >= 0 && newArr[lastIdx].role === 'assistant') {
            newArr[lastIdx] = {
              ...newArr[lastIdx],
              content: newArr[lastIdx].content + chunk
            };
          }
          return newArr;
        });
      }

      addSystemLog(`Token stream complete. Response rendered.`);
      fetchChatSessions();
    } catch (err: any) {
      setChatMessages(prev => {
        const newArr = [...prev];
        const lastIdx = newArr.length - 1;
        if (lastIdx >= 0 && newArr[lastIdx].role === 'assistant') {
          newArr[lastIdx] = { ...newArr[lastIdx], content: `Error: ${err.message}` };
        }
        return newArr;
      });
    } finally {
      setIsChatting(false);
    }
  };

  // Calculations
  const totalLogs = logs.length;
  const categoryCounts = logs.reduce((acc: any, curr) => {
    acc[curr.category] = (acc[curr.category] || 0) + 1;
    return acc;
  }, { study: 0, training: 0, development: 0, general: 0 });

  const pieData = [
    { name: 'Study', value: categoryCounts.study || 0, color: '#FFB300' },
    { name: 'Training', value: categoryCounts.training || 0, color: '#00E5FF' },
    { name: 'Development', value: categoryCounts.development || 0, color: '#7000FF' },
    { name: 'General', value: categoryCounts.general || 0, color: '#a1a1aa' }
  ].filter(item => item.value > 0);

  const studyChartData = logs
    .filter(log => log.category === 'study')
    .map(log => {
      const dateStr = new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const hrs = parseFloat(log.metrics?.duration_hours || log.metrics?.study_hours) || 2;
      return { date: dateStr, hours: hrs };
    })
    .reverse();

  // Filtered topics for current exam tab
  const filteredTopics = studyTopics.filter(t => t.exam === selectedExamTab);
  
  // Group topics by subject
  const topicsBySubject = filteredTopics.reduce((acc: Record<string, SyllabusTopic[]>, curr) => {
    if (!acc[curr.subject]) acc[curr.subject] = [];
    acc[curr.subject].push(curr);
    return acc;
  }, {});

  const deadliftLogs = logs.filter(l => l.category === 'training' && (l.rawInput.toLowerCase().includes('deadlift') || l.metrics?.exercise === 'deadlift' || l.metrics?.deadlift_weight_kg));
  const maxDeadlift = deadliftLogs.reduce((max, curr) => {
    const w = parseFloat(curr.metrics?.weight || curr.metrics?.deadlift_weight_kg) || 0;
    return w > max ? w : max;
  }, 0);

  const trainingChartData = logs
    .filter(log => log.category === 'training')
    .map(log => {
      const dateStr = new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const weight = parseFloat(log.metrics?.weight || log.metrics?.weight_kg || log.metrics?.deadlift_weight_kg) || (log.rawInput.toLowerCase().includes('deadlift') ? 190 : 0);
      return { date: dateStr, weight };
    })
    .filter(d => d.weight > 0)
    .reverse();

  const defaultTrainingChart = trainingChartData.length > 0 ? trainingChartData : [
    { date: 'Session 1', weight: 140 },
    { date: 'Session 2', weight: 160 },
    { date: 'Session 3', weight: 180 },
    { date: 'Session 4', weight: 190 },
  ];

  const trainingPieData = [
    { name: 'Powerlifting', value: logs.filter(l => l.category === 'training' && (l.rawInput.toLowerCase().includes('deadlift') || l.metrics?.exercise === 'deadlift')).length || 4, color: '#EF4444' },
    { name: 'Endurance Run', value: logs.filter(l => l.category === 'training' && (l.rawInput.toLowerCase().includes('run') || l.metrics?.exercise === 'running')).length || 2, color: '#00E5FF' },
    { name: 'Calisthenics', value: logs.filter(l => l.category === 'training' && (l.rawInput.toLowerCase().includes('pushup') || l.metrics?.exercise === 'pushups')).length || 3, color: '#FFB300' },
    { name: 'Combat Bag', value: logs.filter(l => l.category === 'training' && (l.rawInput.toLowerCase().includes('heavy bag') || l.metrics?.exercise === 'heavy bag')).length || 2, color: '#A855F7' }
  ];

  const capfReadiness = studyStats?.capf?.readiness ?? studyStats?.uppsc?.readiness ?? 0;
  const dsssbReadiness = studyStats?.dsssb?.readiness ?? 0;

  return (
    <main className="min-h-screen p-4 md:p-6 lg:p-8 crt-effect flex flex-col font-sans select-none text-zinc-100">
      
      {/* HUD Header */}
      <header className="w-full mb-6 glass-panel p-4 flex flex-col sm:flex-row items-center justify-between border-cyan-800/30 shadow-cyan-glow/5 rounded-xl">
        <div className="flex items-center gap-3 mb-2 sm:mb-0">
          <div className="w-8 h-8 rounded border border-amber-400/40 flex items-center justify-center bg-amber-950/20 text-amber-400 relative overflow-hidden">
            <span className="absolute inset-0 bg-amber-400/10 animate-pulse"></span>
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold tracking-wider text-amber-400 font-mono">
              PROJECT JARVIS <span className="text-zinc-500">//</span> STUDY COMMAND CENTER
            </h1>
            <p className="text-xs text-zinc-500 font-mono">AUTONOMOUS EXAM ENGINE // UPSC CAPF & DSSSB TGT CS</p>
          </div>
        </div>

        {/* Live Diagnostics & Refresh */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5 bg-zinc-900/60 px-2.5 py-1 rounded border border-zinc-800">
            <Database className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-zinc-400">DB MODE:</span>
            <span className={apiMode === 'production' ? "text-green-400 font-semibold" : "text-amber-400 font-semibold"}>
              {apiMode === 'production' ? "ATLAS CLOUD" : "LOCAL MOCK"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-zinc-900/60 px-2.5 py-1 rounded border border-zinc-800">
            <Wifi className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-cyan-400 font-bold">{dbPing}ms</span>
          </div>

          <button 
            onClick={() => { fetchLogs(); fetchStudyPlanner(); }} 
            className="flex items-center gap-1 bg-amber-950/40 hover:bg-amber-900/60 text-amber-400 px-2.5 py-1 rounded border border-amber-500/20 transition-all active:scale-95 cursor-pointer"
            title="Force refresh logs & syllabus stats"
          >
            <RefreshCw className="w-3 h-3" />
            SYNC
          </button>
        </div>
      </header>

      {/* Navigation Bar (Desktop & Mobile) */}
      <div className="grid grid-cols-5 gap-2 mb-6">
        {(['dashboard', 'beast', 'study', 'ingest', 'chat'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`py-2.5 px-3 text-center text-xs font-mono font-bold rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === tab 
                ? tab === 'beast' 
                  ? 'bg-red-950/40 text-red-400 border-red-500/60 shadow-red-950/50' 
                  : 'bg-amber-950/30 text-amber-400 border-amber-500/50 shadow-amber-glow/10' 
                : 'bg-zinc-900/40 text-zinc-400 border-zinc-800 hover:border-zinc-700'
            }`}
          >
            {tab === 'dashboard' && <Activity className="w-3.5 h-3.5" />}
            {tab === 'beast' && <Dumbbell className="w-3.5 h-3.5 text-red-400" />}
            {tab === 'study' && <GraduationCap className="w-3.5 h-3.5" />}
            {tab === 'ingest' && <Sliders className="w-3.5 h-3.5" />}
            {tab === 'chat' && <TerminalIcon className="w-3.5 h-3.5" />}
            <span>{tab === 'beast' ? 'BEAST ZONE' : tab.toUpperCase()}</span>
          </button>
        ))}
      </div>

      {/* MAIN CONTENT PANES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-grow">
        
        {/* ================= SECTION 0: BEAST ZONE (Toji Fushiguro Persona & Training) ================= */}
        {activeTab === 'beast' && (
          <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* LEFT COLUMN (5 Cols): CENTERPIECE TOJI SHOWCASE & TERMINAL */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              
              {/* Centerpiece Toji Fushiguro Hero Showcase Card */}
              <div className="glass-panel p-5 rounded-2xl border-2 border-red-500/80 bg-gradient-to-b from-zinc-950 via-red-950/30 to-black shadow-[0_0_50px_rgba(239,68,68,0.25)] relative overflow-hidden flex flex-col items-center text-center">
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                  <span className="text-[9px] font-mono font-bold text-red-400 bg-red-950/80 border border-red-800/60 px-2 py-0.5 rounded">
                    HEAVENLY RESTRICTION
                  </span>
                </div>
                <div className="absolute top-3 right-3 text-[9px] font-mono text-zinc-500">
                  ZERO CURSED ENERGY
                </div>

                {/* Toji.webp Hero Image Frame (Center of Attraction) */}
                <div className="w-full h-[280px] rounded-xl border-2 border-red-500/60 overflow-hidden relative mt-6 shadow-red-600/30 shadow-2xl bg-black">
                  <img src="/toji.webp" alt="Toji Fushiguro Centerpiece" className="w-full h-full object-cover object-top" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80" />
                  
                  <div className="absolute bottom-3 left-3 right-3 text-left">
                    <span className="text-[10px] font-mono text-red-400 font-bold tracking-widest uppercase">SORCERER KILLER</span>
                    <h2 className="text-xl font-black font-mono text-white tracking-wider">TOJI FUSHIGURO</h2>
                  </div>
                </div>

                {/* Motivational Anime Quote Box */}
                <div className="w-full bg-red-950/20 border border-red-800/40 rounded-xl p-3 mt-4 text-left">
                  <p className="text-[11px] font-mono text-red-200 italic leading-relaxed">
                    "Cursed energy is trash. Pure physical flesh and power are absolute. Load 200kg on the bar or get out of my sight."
                  </p>
                </div>

                {/* Workout Review Trigger Button */}
                <button
                  onClick={fetchBeastReview}
                  disabled={isFetchingBeastReview}
                  className="w-full mt-4 py-3 bg-gradient-to-r from-red-700 via-red-600 to-red-700 hover:from-red-600 hover:to-red-500 text-white font-mono font-bold text-xs rounded-xl shadow-red-600/40 shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  <Dumbbell className="w-4 h-4" />
                  {isFetchingBeastReview ? "INSPECTING LOGS..." : "GET TOJI'S WORKOUT REVIEW"}
                </button>
              </div>

              {/* Toji Fushiguro Persona Chat Terminal (Compact 5-Col) */}
              <div className="glass-panel p-4 rounded-2xl border-red-600/40 flex flex-col h-[420px]">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5 mb-3">
                  <div className="flex items-center gap-2">
                    <Dumbbell className="w-4 h-4 text-red-500" />
                    <h3 className="text-xs font-bold font-mono tracking-wider text-red-400">TOJI EVALUATION TERMINAL</h3>
                  </div>
                  <span className="text-[9px] font-mono text-green-400 font-bold bg-green-950/40 px-2 py-0.5 rounded border border-green-800/40">ONLINE</span>
                </div>

                <div className="flex-grow overflow-y-auto pr-1 flex flex-col gap-3 mb-3 text-xs font-mono">
                  {toBeastMessages.map((msg, idx) => (
                    <div key={idx} className={`flex flex-col max-w-[92%] ${msg.role === 'user' ? 'self-end items-end' : 'self-start items-start'}`}>
                      <div className="text-[9px] text-zinc-500 font-bold mb-0.5">{msg.role === 'user' ? 'YADAV' : 'TOJI'}</div>
                      <div className={`p-3 rounded-xl leading-relaxed ${msg.role === 'user' ? 'bg-zinc-900 border border-zinc-800 text-zinc-200' : 'bg-red-950/20 border border-red-800/40 text-red-200'}`}>
                        {msg.role === 'user' ? (
                          msg.content
                        ) : (
                          <div className="prose prose-invert max-w-none text-xs font-mono space-y-1.5">
                            <ReactMarkdown 
                              remarkPlugins={[remarkGfm]}
                              components={{
                                h3: ({node, ...props}) => <h3 className="text-xs font-bold text-red-400 border-b border-red-800/30 pb-0.5 mt-1 mb-0.5" {...props} />,
                                strong: ({node, ...props}) => <strong className="font-bold text-red-300" {...props} />,
                                ul: ({node, ...props}) => <ul className="list-disc pl-3 space-y-0.5 my-1 text-zinc-300" {...props} />,
                                li: ({node, ...props}) => <li className="text-zinc-300 text-[11px]" {...props} />,
                              }}
                            >
                              {msg.content}
                            </ReactMarkdown>
                            {isTojiChatting && idx === toBeastMessages.length - 1 && (
                              <span className="inline-block w-2 h-3.5 bg-red-500 ml-1 animate-pulse align-middle" />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendTojiMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={tojiInput}
                    onChange={(e) => setTojiInput(e.target.value)}
                    placeholder="Ask Toji for workout critique..."
                    className="flex-grow bg-black/60 border border-zinc-800 focus:border-red-500 rounded-lg px-3 py-2 text-xs font-mono text-zinc-200 outline-none"
                    disabled={isTojiChatting}
                  />
                  <button
                    type="submit"
                    disabled={isTojiChatting || !tojiInput.trim()}
                    className="bg-red-950 hover:bg-red-900 border border-red-500/40 text-red-300 px-3.5 rounded-lg cursor-pointer flex items-center justify-center"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>

            </div>

            {/* RIGHT COLUMN (7 Cols): PHYSICAL TELEMETRY BENTO & WORKOUT GRAPHS */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              
              {/* Toji's Ruthless Workout Review Banner (If active) */}
              {tojiReview && (
                <div className="glass-panel p-4 rounded-xl border-red-600/50 bg-red-950/15">
                  <div className="flex items-center gap-2 text-red-400 font-bold font-mono text-xs border-b border-red-900/40 pb-2 mb-2">
                    <Dumbbell className="w-4 h-4 text-red-500" />
                    TOJI'S RUTHLESS WORKOUT EVALUATION
                  </div>
                  <div className="prose prose-invert max-w-none text-xs font-mono text-zinc-200">
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h3: ({node, ...props}) => <h3 className="text-xs font-bold text-red-400 border-b border-red-800/40 pb-0.5 mt-1 mb-0.5" {...props} />,
                        strong: ({node, ...props}) => <strong className="font-bold text-red-300" {...props} />,
                        ul: ({node, ...props}) => <ul className="list-disc pl-3 space-y-0.5 my-1 text-zinc-300" {...props} />,
                        li: ({node, ...props}) => <li className="text-zinc-300 text-[11px]" {...props} />,
                      }}
                    >
                      {tojiReview}
                    </ReactMarkdown>
                  </div>
                </div>
              )}

              {/* Header with "+ ADD WORKOUT TARGET" Button */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-1">
                <span className="text-xs font-mono font-bold text-red-400">YOUR WORKOUT TARGETS & GOALS</span>
                <button
                  onClick={() => setIsTargetModalOpen(true)}
                  className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900 border border-red-500/40 text-red-300 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> ADD WORKOUT TARGET
                </button>
              </div>

              {/* Dynamic Workout Target Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {workoutTargets.length === 0 ? (
                  <div className="col-span-4 glass-panel p-6 rounded-xl border-zinc-800 text-center text-xs font-mono text-zinc-500">
                    No workout targets defined yet. Click "+ ADD WORKOUT TARGET" to add your running, walking, crunches, or gym lifts!
                  </div>
                ) : (
                  workoutTargets.map((target, idx) => {
                    const percent = Math.min(100, Math.round(((target.currentValue || 0) / (target.targetValue || 1)) * 100));
                    const colorClass = idx % 4 === 0 ? 'text-red-400 border-red-500/40' : idx % 4 === 1 ? 'text-cyan-400 border-cyan-500/40' : idx % 4 === 2 ? 'text-amber-400 border-amber-500/40' : 'text-violet-400 border-violet-500/40';
                    const bgBar = idx % 4 === 0 ? 'from-red-600 to-amber-500' : idx % 4 === 1 ? 'from-cyan-500 to-blue-600' : idx % 4 === 2 ? 'from-amber-500 to-yellow-600' : 'from-violet-500 to-purple-600';
                    return (
                      <div key={target._id || idx} className={`glass-panel p-3.5 rounded-xl border flex flex-col justify-between relative group ${colorClass}`}>
                        <button
                          onClick={() => handleDeleteWorkoutTarget(target._id)}
                          className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 text-zinc-500 hover:text-red-400 transition-all p-1"
                          title="Delete Target"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div>
                          <span className="text-[9px] font-mono text-zinc-500 uppercase">{target.category || 'WORKOUT'}</span>
                          <div className="text-xs font-bold font-mono mt-0.5 uppercase tracking-wider">{target.name}</div>
                          <div className="text-sm font-bold font-mono text-white mt-1">
                            {target.currentValue || 0} / {target.targetValue} {target.unit}
                          </div>
                        </div>
                        <div className="mt-3">
                          <div className="w-full bg-zinc-900 h-1.5 rounded-full overflow-hidden border border-zinc-800">
                            <div 
                              className={`bg-gradient-to-r ${bgBar} h-full rounded-full transition-all duration-500`} 
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <div className="text-[9px] text-right font-mono text-amber-400 mt-1 font-bold">
                            {percent}% TO TARGET
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Training Recharts Visualizations Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                
                {/* Graph 1: Deadlift Weight Progression Area Chart (7 Cols) */}
                <div className="md:col-span-7 glass-panel p-4 rounded-xl border-red-600/30 flex flex-col justify-between">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-3">
                    <span className="text-xs font-mono font-bold text-red-400 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5" /> DEADLIFT PROGRESSION (KG)
                    </span>
                    <span className="text-[10px] font-mono text-amber-400 font-bold">200KG GOAL</span>
                  </div>

                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={defaultTrainingChart}>
                        <defs>
                          <linearGradient id="redGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#EF4444" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#EF4444" stopOpacity={0.0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="date" stroke="#71717a" fontSize={10} tickLine={false} />
                        <YAxis stroke="#71717a" fontSize={10} tickLine={false} domain={[100, 220]} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#09090b', borderColor: '#ef4444', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                          labelStyle={{ color: '#ef4444' }}
                        />
                        <Area type="monotone" dataKey="weight" stroke="#EF4444" strokeWidth={2} fillOpacity={1} fill="url(#redGradient)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Graph 2: Physical Discipline Breakdown Donut Chart (5 Cols) */}
                <div className="md:col-span-5 glass-panel p-4 rounded-xl border-red-600/30 flex flex-col justify-between">
                  <div className="border-b border-zinc-800 pb-2 mb-2">
                    <span className="text-xs font-mono font-bold text-red-400">PHYSICAL DISCIPLINE RATIO</span>
                  </div>

                  <div className="h-36 w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={trainingPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={30}
                          outerRadius={50}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {trainingPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#09090b', borderColor: '#ef4444', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-[9px] font-mono text-zinc-400 pt-1 border-t border-zinc-900">
                    {trainingPieData.map((d, i) => (
                      <div key={i} className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                        <span className="truncate">{d.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* Toji's Daily Physical Challenge & Streak Card */}
              <div className="glass-panel p-4 rounded-xl border-amber-500/40 bg-gradient-to-r from-amber-950/20 via-black to-red-950/20 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-950/50 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-lg">
                    🔥
                  </div>
                  <div>
                    <span className="text-[9px] font-mono text-amber-400 font-bold tracking-wider uppercase">DAILY CHALLENGE OF THE DAY</span>
                    <h4 className="text-xs font-bold font-mono text-zinc-100 mt-0.5">
                      200KG DEADLIFT SINGLES + 5KM SPEED RUN + 50 PUSHUPS
                    </h4>
                  </div>
                </div>

                <div className="text-right flex-shrink-0">
                  <span className="text-[10px] font-mono text-zinc-500">WORKOUT STREAK</span>
                  <div className="text-sm font-black font-mono text-amber-400">5 DAYS IN A ROW</div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ================= SECTION 1: STUDY HUB (Primary View) ================= */}
        {activeTab === 'study' && (
          <div className="lg:col-span-12 flex flex-col gap-6">
            
            {/* Top Exam Readiness Gauges */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* UPSC CAPF Readiness Gauge Card */}
              <div className="glass-panel p-5 rounded-xl border-amber-500/30 relative overflow-hidden">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <span className="text-[10px] font-mono text-zinc-500">EXAM INDEX 01</span>
                    <h3 className="text-base font-bold font-mono text-amber-400 flex items-center gap-2">
                      <Target className="w-4 h-4" /> UPSC CAPF PREPARATION
                    </h3>
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-400">{capfReadiness}%</div>
                </div>
                
                <div className="w-full bg-zinc-900 h-2.5 rounded-full overflow-hidden mb-3 border border-zinc-800">
                  <div 
                    className="bg-gradient-to-r from-amber-600 to-amber-400 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${capfReadiness}%` }}
                  ></div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                  <div className="bg-zinc-900/50 p-2 rounded border border-zinc-800 text-center">
                    <span className="text-zinc-500 block">MASTERED</span>
                    <span className="text-green-400 font-bold">{studyStats?.capf?.mastered || 0}</span>
                  </div>
                  <div className="bg-zinc-900/50 p-2 rounded border border-zinc-800 text-center">
                    <span className="text-zinc-500 block">IN PROGRESS</span>
                    <span className="text-amber-400 font-bold">{studyStats?.capf?.inProgress || 0}</span>
                  </div>
                  <div className="bg-zinc-900/50 p-2 rounded border border-zinc-800 text-center">
                    <span className="text-zinc-500 block">UNCOVERED</span>
                    <span className="text-zinc-400 font-bold">{studyStats?.capf?.uncovered || 0}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleGenerateQuiz('UPSC CAPF')}
                  disabled={isGeneratingQuiz}
                  className="mt-4 w-full py-2 bg-amber-950/40 hover:bg-amber-900/60 border border-amber-500/30 text-amber-400 rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer"
                >
                  <BrainCircuit className="w-4 h-4" />
                  {isGeneratingQuiz ? 'SYNTHESIZING QUIZ...' : 'START CAPF ACTIVE RECALL QUIZ'}
                </button>
              </div>

              {/* DSSSB TGT CS Readiness Gauge Card */}
              <div className="glass-panel p-5 rounded-xl border-cyan-500/30 relative overflow-hidden">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <span className="text-[10px] font-mono text-zinc-500">EXAM INDEX 02</span>
                    <h3 className="text-base font-bold font-mono text-cyan-400 flex items-center gap-2">
                      <Cpu className="w-4 h-4" /> DSSSB TGT COMPUTER SCIENCE
                    </h3>
                  </div>
                  <div className="text-2xl font-bold font-mono text-cyan-400">{dsssbReadiness}%</div>
                </div>
                
                <div className="w-full bg-zinc-900 h-2.5 rounded-full overflow-hidden mb-3 border border-zinc-800">
                  <div 
                    className="bg-gradient-to-r from-cyan-600 to-cyan-400 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${dsssbReadiness}%` }}
                  ></div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                  <div className="bg-zinc-900/50 p-2 rounded border border-zinc-800 text-center">
                    <span className="text-zinc-500 block">MASTERED</span>
                    <span className="text-green-400 font-bold">{studyStats?.dsssb?.mastered || 3}</span>
                  </div>
                  <div className="bg-zinc-900/50 p-2 rounded border border-zinc-800 text-center">
                    <span className="text-zinc-500 block">IN PROGRESS</span>
                    <span className="text-cyan-400 font-bold">{studyStats?.dsssb?.inProgress || 3}</span>
                  </div>
                  <div className="bg-zinc-900/50 p-2 rounded border border-zinc-800 text-center">
                    <span className="text-zinc-500 block">UNCOVERED</span>
                    <span className="text-zinc-400 font-bold">{studyStats?.dsssb?.uncovered || 4}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleGenerateQuiz('DSSSB TGT CS')}
                  disabled={isGeneratingQuiz}
                  className="mt-4 w-full py-2 bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-400 rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer"
                >
                  <BrainCircuit className="w-4 h-4" />
                  {isGeneratingQuiz ? 'SYNTHESIZING QUIZ...' : 'START DSSSB TGT ACTIVE RECALL QUIZ'}
                </button>
              </div>

            </div>

            {/* AI Active Recall Quiz Interactive Section */}
            {quizQuestions.length > 0 && (
              <div className="glass-panel p-5 rounded-xl border-violet-500/40 shadow-violet-glow/10">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="w-4 h-4 text-violet-400 animate-pulse" />
                    <h3 className="text-sm font-mono font-bold text-violet-400">ACTIVE RECALL QUIZ TERMINAL</h3>
                  </div>
                  <span className="text-xs font-mono text-zinc-500">QUESTION {currentQuizIdx + 1} OF {quizQuestions.length}</span>
                </div>

                {!showQuizResults ? (
                  <div className="space-y-4">
                    <div className="text-xs font-mono text-amber-400 bg-amber-950/20 border border-amber-900/40 p-2 rounded w-max">
                      SUBJECT: {quizQuestions[currentQuizIdx].subject}
                    </div>

                    <p className="text-sm font-mono text-zinc-100 leading-relaxed">
                      {quizQuestions[currentQuizIdx].question}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                      {quizQuestions[currentQuizIdx].options.map((opt, idx) => {
                        const isSelected = selectedAnswers[quizQuestions[currentQuizIdx].id] === idx;
                        return (
                          <button
                            key={idx}
                            onClick={() => setSelectedAnswers(prev => ({ ...prev, [quizQuestions[currentQuizIdx].id]: idx }))}
                            className={`p-3 text-left font-mono text-xs rounded-lg border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-violet-950/60 border-violet-500 text-violet-200'
                                : 'bg-zinc-900/40 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                            }`}
                          >
                            <span className="text-zinc-500 mr-2">[{String.fromCharCode(65 + idx)}]</span>
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex justify-between items-center pt-4 border-t border-zinc-800">
                      <button
                        onClick={() => setCurrentQuizIdx(prev => Math.max(0, prev - 1))}
                        disabled={currentQuizIdx === 0}
                        className="px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded text-xs font-mono text-zinc-400 disabled:opacity-40"
                      >
                        PREVIOUS
                      </button>

                      {currentQuizIdx < quizQuestions.length - 1 ? (
                        <button
                          onClick={() => setCurrentQuizIdx(prev => Math.min(quizQuestions.length - 1, prev + 1))}
                          className="px-4 py-1.5 bg-violet-950/40 border border-violet-500/40 rounded text-xs font-mono text-violet-300 hover:bg-violet-900/60"
                        >
                          NEXT QUESTION
                        </button>
                      ) : (
                        <button
                          onClick={() => setShowQuizResults(true)}
                          className="px-4 py-1.5 bg-green-950/50 border border-green-500/40 rounded text-xs font-mono text-green-400 hover:bg-green-900/60"
                        >
                          SUBMIT QUIZ
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Quiz Score Results & Explanations */
                  <div className="space-y-4 font-mono text-xs">
                    <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-lg flex items-center justify-between">
                      <span className="text-zinc-400">SCORE:</span>
                      <span className="text-base font-bold text-green-400">
                        {quizQuestions.reduce((acc, q) => selectedAnswers[q.id] === q.correctAnswer ? acc + 1 : acc, 0)} / {quizQuestions.length} CORRECT
                      </span>
                    </div>

                    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                      {quizQuestions.map((q, idx) => {
                        const userAns = selectedAnswers[q.id];
                        const isCorrect = userAns === q.correctAnswer;
                        return (
                          <div key={idx} className={`p-3 rounded-lg border ${isCorrect ? 'bg-green-950/10 border-green-800/40' : 'bg-red-950/10 border-red-800/40'}`}>
                            <div className="flex items-center justify-between font-bold mb-1">
                              <span>Q{idx+1}: {q.question}</span>
                              <span className={isCorrect ? "text-green-400" : "text-red-400"}>
                                {isCorrect ? '✓ CORRECT' : '✗ INCORRECT'}
                              </span>
                            </div>
                            <div className="text-zinc-400 text-[11px] mt-1">
                              Your answer: {userAns !== undefined ? q.options[userAns] : 'Not answered'}
                            </div>
                            <div className="text-green-400 text-[11px]">
                              Correct answer: {q.options[q.correctAnswer]}
                            </div>
                            <div className="text-zinc-500 text-[10px] mt-2 border-t border-zinc-800/60 pt-1">
                              Explanation: {q.explanation}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setQuizQuestions([])}
                      className="w-full py-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-300 rounded text-xs font-mono"
                    >
                      CLOSE QUIZ TERMINAL
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Syllabus Matrix Panel */}
            <div className="glass-panel p-5 rounded-xl border-zinc-800/80">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-zinc-800 pb-3 mb-4 gap-3">
                <div className="flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-mono font-bold text-zinc-200">INTERACTIVE SYLLABUS MATRIX</h3>
                </div>

                {/* Exam selector tabs */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedExamTab('UPSC CAPF')}
                    className={`px-3 py-1 text-xs font-mono rounded border transition-all cursor-pointer ${
                      selectedExamTab === 'UPSC CAPF'
                        ? 'bg-amber-950/40 border-amber-500 text-amber-400'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    UPSC CAPF
                  </button>
                  <button
                    onClick={() => setSelectedExamTab('DSSSB TGT CS')}
                    className={`px-3 py-1 text-xs font-mono rounded border transition-all cursor-pointer ${
                      selectedExamTab === 'DSSSB TGT CS'
                        ? 'bg-cyan-950/40 border-cyan-500 text-cyan-400'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    DSSSB TGT CS
                  </button>
                </div>
              </div>

              {/* Topics Grouped by Subject */}
              <div className="space-y-4">
                {Object.keys(topicsBySubject).length === 0 ? (
                  <div className="text-xs font-mono text-zinc-500 text-center py-6">
                    Loading syllabus topic entries...
                  </div>
                ) : (
                  Object.entries(topicsBySubject).map(([subject, topics]) => (
                    <div key={subject} className="bg-zinc-900/30 border border-zinc-800/80 rounded-lg p-3">
                      <div className="text-xs font-mono font-bold text-amber-400 mb-2.5 flex items-center justify-between">
                        <span>{subject.toUpperCase()}</span>
                        <span className="text-[10px] text-zinc-500">
                          {topics.filter(t => t.status === 'mastered').length} / {topics.length} MASTERED
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {topics.map((t) => {
                          let badgeBg = 'bg-zinc-900 text-zinc-500 border-zinc-800';
                          if (t.status === 'in_progress') badgeBg = 'bg-amber-950/30 text-amber-400 border-amber-800/50';
                          if (t.status === 'mastered') badgeBg = 'bg-green-950/30 text-green-400 border-green-800/50';

                          return (
                            <div 
                              key={t.title}
                              className="flex items-center justify-between p-2.5 bg-black/40 border border-zinc-800/60 rounded text-xs font-mono hover:border-zinc-700 transition-all"
                            >
                              <div className="flex flex-col max-w-[220px]">
                                <span className="text-zinc-300 truncate font-semibold" title={t.title}>
                                  {t.title}
                                </span>
                                <span className="text-[10px] text-zinc-500 font-mono">
                                  {t.hoursSpent > 0 ? `${t.hoursSpent} hrs logged` : '0 hrs logged'}
                                </span>
                              </div>

                              <button
                                onClick={() => handleToggleTopicStatus(t.title)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer active:scale-95 ${badgeBg}`}
                                title="Click to toggle topic status (Uncovered -> In Progress -> Mastered)"
                              >
                                {t.status.replace('_', ' ').toUpperCase()}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        )}

        {/* ================= SECTION 2: DASHBOARD VIEW ================= */}
        {activeTab === 'dashboard' && (
          <>
            {/* LEFT COLUMN: Cockpit Stats & Category Breakdown */}
            <section className="lg:col-span-4 flex flex-col gap-6">
              
              <div className="glass-panel p-4 rounded-xl border-zinc-800/80 flex flex-col gap-3">
                <div className="text-xs font-mono font-bold tracking-widest text-zinc-500 border-b border-zinc-800 pb-2">
                  COCKPIT OVERVIEW
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-lg p-3">
                    <div className="text-[10px] text-zinc-500 font-mono">TOTAL LOGS</div>
                    <div className="text-xl font-bold font-mono text-amber-400 mt-1">{totalLogs}</div>
                  </div>

                  <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-lg p-3">
                    <div className="text-[10px] text-zinc-500 font-mono">DEADLIFT PR</div>
                    <div className="text-xl font-bold font-mono text-cyan-400 mt-1">
                      {maxDeadlift > 0 ? `${maxDeadlift} kg` : "N/A"}
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-lg p-3">
                  <div className="text-xs text-zinc-500 font-mono mb-1.5 flex justify-between">
                    <span>UPSC CAPF READINESS</span>
                    <span className="text-amber-400 font-bold">{capfReadiness}%</span>
                  </div>
                  <div className="w-full bg-zinc-850 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-amber-400 h-full rounded-full" style={{ width: `${capfReadiness}%` }}></div>
                  </div>
                </div>

                <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-lg p-3">
                  <div className="text-xs text-zinc-500 font-mono mb-1.5 flex justify-between">
                    <span>DSSSB TGT CS READINESS</span>
                    <span className="text-cyan-400 font-bold">{dsssbReadiness}%</span>
                  </div>
                  <div className="w-full bg-zinc-850 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-cyan-400 h-full rounded-full" style={{ width: `${dsssbReadiness}%` }}></div>
                  </div>
                </div>
              </div>

              {/* Memory Classification Pie Chart */}
              <div className="glass-panel p-4 rounded-xl border-zinc-800/80 flex flex-col">
                <div className="text-xs font-mono font-bold tracking-widest text-zinc-500 border-b border-zinc-800 pb-2 mb-3">
                  MEMORY CLASSIFICATION
                </div>
                
                {mounted && pieData.length > 0 ? (
                  <div className="h-44 w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={40}
                          outerRadius={60}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', color: '#f4f4f5' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-44 flex items-center justify-center text-xs font-mono text-zinc-500">
                    Awaiting memory logs...
                  </div>
                )}
              </div>

            </section>

            {/* RIGHT COLUMN: Study Hours & Activity Feed */}
            <section className="lg:col-span-8 flex flex-col gap-6">
              
              <div className="glass-panel p-4 rounded-xl border-zinc-800/80 h-64 flex flex-col">
                <div className="flex items-center gap-1.5 border-b border-zinc-800 pb-2 mb-3">
                  <BookOpen className="w-4 h-4 text-amber-500" />
                  <div className="text-xs font-mono font-bold tracking-widest text-zinc-500">
                    STUDY PROGRESSION // DAILY HOURS
                  </div>
                </div>

                {mounted && studyChartData.length > 0 ? (
                  <div className="flex-grow w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={studyChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <XAxis dataKey="date" stroke="#52525b" fontSize={9} className="font-mono" tickLine={false} />
                        <YAxis stroke="#52525b" fontSize={9} className="font-mono" tickLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', color: '#f4f4f5', fontSize: 11 }} />
                        <Bar dataKey="hours" fill="#FFB300" radius={[2, 2, 0, 0]} name="Study Hours" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex-grow flex items-center justify-center text-xs font-mono text-zinc-600">
                    No study log data logged yet.
                  </div>
                )}
              </div>

              {/* Diagnostic Telemetry Stream */}
              <div className="glass-panel p-4 rounded-xl border-zinc-800/80 h-44 flex flex-col">
                <div className="text-xs font-mono font-bold tracking-widest text-zinc-500 border-b border-zinc-800 pb-2 mb-2">
                  DIAGNOSTIC TELEMETRY
                </div>
                <div className="flex-grow overflow-y-auto font-mono text-[10px] text-zinc-400 flex flex-col-reverse gap-1 pr-1">
                  {systemLogs.map((log, idx) => (
                    <div key={idx} className="border-l border-amber-800/30 pl-1.5 py-0.5 leading-relaxed text-zinc-300">
                      {log}
                    </div>
                  ))}
                </div>
              </div>

            </section>
          </>
        )}

        {/* ================= SECTION 3: INGESTION MATRIX ================= */}
        {activeTab === 'ingest' && (
          <div className="lg:col-span-12">
            <div className="glass-panel p-5 rounded-xl border-cyan-950/40 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-cyan-400 animate-pulse" />
                  <h2 className="text-sm font-bold font-mono tracking-wider text-cyan-400">INGESTION MATRIX TERMINAL</h2>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">READY FOR PIPELINE</span>
              </div>

              <form onSubmit={handleIngest} className="flex flex-col gap-4">
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type or paste study session logs (e.g., 'Studied Operating Systems Deadlocks for 2 hours for DSSSB TGT...')"
                  className="w-full h-32 bg-black/60 border border-zinc-800 hover:border-zinc-700 focus:border-cyan-500/80 focus:ring-1 focus:ring-cyan-500/30 rounded-lg p-3 text-xs font-mono text-zinc-200 outline-none resize-none"
                  disabled={isIngesting}
                />

                <div className="flex justify-between items-center gap-4">
                  <div className="text-[10px] text-zinc-500 font-mono">
                    AI automatically parses study subjects, weights, and metrics to auto-sync syllabus progress.
                  </div>
                  <button
                    type="submit"
                    disabled={isIngesting || !inputText.trim()}
                    className="bg-gradient-to-r from-amber-600 to-amber-500 text-black px-4 py-2 text-xs font-bold rounded-lg transition-all active:scale-95 disabled:opacity-40 cursor-pointer flex items-center gap-2"
                  >
                    {isIngesting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    INGEST LOG
                  </button>
                </div>
              </form>

              {ingestedResult && (
                <div className="mt-4 p-3.5 bg-cyan-950/20 border border-cyan-800/40 rounded-lg font-mono text-xs">
                  <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2 mb-2">
                    <div className="flex items-center gap-1.5 text-cyan-400 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-green-400" />
                      EXTRACTION RESOLVED
                    </div>
                    {ingestedResult.metrics?.time_inferred && (
                      <span className="text-[10px] bg-amber-950/60 border border-amber-500/40 text-amber-400 px-2 py-0.5 rounded font-bold">
                        TIME INFERRED (DEFAULT)
                      </span>
                    )}
                  </div>
                  
                  <div className="flex flex-wrap gap-2 text-[11px] mb-2">
                    <div>
                      <span className="text-zinc-500">CATEGORY:</span>{' '}
                      <span className="text-amber-400 font-bold px-1.5 py-0.5 bg-amber-950/40 border border-amber-800/40 rounded">
                        {ingestedResult.category?.toUpperCase()}
                      </span>
                    </div>

                    {ingestedResult.metrics?.subject && (
                      <div>
                        <span className="text-zinc-500">SUBJECT:</span>{' '}
                        <span className="text-cyan-300 font-bold px-1.5 py-0.5 bg-cyan-950/40 border border-cyan-800/40 rounded">
                          {ingestedResult.metrics.subject}
                        </span>
                      </div>
                    )}

                    {ingestedResult.metrics?.topic && (
                      <div>
                        <span className="text-zinc-500">MICRO-TOPIC:</span>{' '}
                        <span className="text-green-300 font-bold px-1.5 py-0.5 bg-green-950/40 border border-green-800/40 rounded">
                          {ingestedResult.metrics.topic}
                        </span>
                      </div>
                    )}
                  </div>

                  <pre className="mt-2 p-2 bg-black/40 border border-zinc-800 rounded text-[10px] text-cyan-300 overflow-x-auto">
                    {JSON.stringify(ingestedResult.metrics, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= SECTION 4: DIGITAL TWIN CHAT ================= */}
        {activeTab === 'chat' && (
          <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-4">
            
            {/* SESSIONS SIDEBAR */}
            {isSessionSidebarOpen && (
              <div className="lg:col-span-3 glass-panel p-4 rounded-xl border-violet-950/40 flex flex-col h-[520px] transition-all">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-3">
                  <div className="flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-violet-400" />
                    <span className="text-xs font-mono font-bold text-violet-400">CHATS</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleCreateNewSession}
                      className="px-2 py-1 bg-violet-950/60 hover:bg-violet-900 border border-violet-500/40 text-violet-300 rounded text-[10px] font-mono font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                      title="Create a new conversation session"
                    >
                      <Plus className="w-3 h-3" /> NEW
                    </button>
                    <button
                      onClick={() => setIsSessionSidebarOpen(false)}
                      className="p-1 text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer"
                      title="Collapse sidebar"
                    >
                      <PanelLeftClose className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Session Search Input */}
                <div className="relative mb-3">
                  <Search className="w-3 h-3 text-zinc-500 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={sessionSearchQuery}
                    onChange={(e) => setSessionSearchQuery(e.target.value)}
                    placeholder="Search chats..."
                    className="w-full bg-black/50 border border-zinc-800 focus:border-violet-500/80 rounded-lg pl-7 pr-2 py-1.5 text-[11px] font-mono text-zinc-200 outline-none"
                  />
                  {sessionSearchQuery && (
                    <button 
                      onClick={() => setSessionSearchQuery('')} 
                      className="absolute right-2 top-2 text-zinc-500 hover:text-zinc-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Session List */}
                <div className="flex-grow overflow-y-auto space-y-2 pr-1">
                  {chatSessions.filter(s => (s.title || '').toLowerCase().includes(sessionSearchQuery.toLowerCase())).length === 0 ? (
                    <div className="text-[11px] font-mono text-zinc-500 text-center py-8">
                      {sessionSearchQuery ? 'No matching chats found.' : 'No active chat sessions.'}
                    </div>
                  ) : (
                    chatSessions
                      .filter(s => (s.title || '').toLowerCase().includes(sessionSearchQuery.toLowerCase()))
                      .map((session) => {
                        const isActive = session._id === activeSessionId;
                        const dStr = new Date(session.updatedAt || session.createdAt || Date.now()).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                        return (
                          <div
                            key={session._id}
                            onClick={() => handleSelectSession(session)}
                            className={`p-2.5 rounded-lg border font-mono text-xs cursor-pointer transition-all flex items-center justify-between group ${
                              isActive
                                ? 'bg-violet-950/40 border-violet-500 text-violet-200'
                                : 'bg-zinc-900/30 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                            }`}
                          >
                            <div className="flex flex-col truncate pr-2">
                              <span className="font-bold truncate text-[11px]">{session.title || 'New Chat'}</span>
                              <span className="text-[9px] text-zinc-500">{dStr}</span>
                            </div>
                            <button
                              onClick={(e) => handleDeleteSession(session._id, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-red-400 transition-all cursor-pointer"
                              title="Delete Session"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            )}

            {/* CHAT MESSAGES WINDOW */}
            <div className={`${isSessionSidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12'} glass-panel p-5 rounded-xl border-violet-950/40 flex flex-col h-[520px] transition-all`}>
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  {!isSessionSidebarOpen && (
                    <button
                      onClick={() => setIsSessionSidebarOpen(true)}
                      className="p-1 text-violet-400 hover:text-violet-200 transition-all cursor-pointer mr-1"
                      title="Expand Chat History Sidebar"
                    >
                      <PanelLeftOpen className="w-4 h-4" />
                    </button>
                  )}
                  <TerminalIcon className="w-4 h-4 text-violet-400" />
                  <h2 className="text-sm font-bold font-mono tracking-wider text-violet-400">DIGITAL TWIN TERMINAL // RAG</h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-mono text-zinc-400 truncate max-w-[200px]">
                    {chatSessions.find(s => s._id === activeSessionId)?.title || 'ACTIVE SESSION'}
                  </span>
                  <span className="text-[10px] font-mono text-green-400 font-bold bg-green-950/40 px-2 py-0.5 rounded border border-green-800/40">ONLINE</span>
                </div>
              </div>

              <div className="flex-grow overflow-y-auto pr-2 flex flex-col gap-3.5 mb-4 text-xs font-mono">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col max-w-[90%] ${msg.role === 'user' ? 'self-end items-end' : 'self-start items-start'}`}>
                    <div className="text-[10px] text-zinc-500 font-bold mb-1">{msg.role === 'user' ? 'OPERATOR' : 'TWIN_YADAV'}</div>
                    <div className={`p-3.5 rounded-xl leading-relaxed ${msg.role === 'user' ? 'bg-zinc-900 border border-zinc-800 text-zinc-200 font-mono' : 'bg-violet-950/20 border border-violet-800/40 text-violet-200'}`}>
                      {msg.role === 'user' ? (
                        msg.content
                      ) : (
                        <div className="prose prose-invert max-w-none text-xs font-mono space-y-2">
                          <ReactMarkdown 
                            remarkPlugins={[remarkGfm]}
                            components={{
                              h1: ({node, ...props}) => <h1 className="text-sm font-bold text-amber-400 border-b border-amber-500/30 pb-1 mt-2 mb-1" {...props} />,
                              h2: ({node, ...props}) => <h2 className="text-xs font-bold text-cyan-400 mt-2 mb-1" {...props} />,
                              h3: ({node, ...props}) => <h3 className="text-xs font-bold text-violet-300 mt-2 mb-1" {...props} />,
                              p: ({node, ...props}) => <p className="mb-2 leading-relaxed" {...props} />,
                              ul: ({node, ...props}) => <ul className="list-disc pl-4 space-y-1 my-1 text-zinc-300" {...props} />,
                              ol: ({node, ...props}) => <ol className="list-decimal pl-4 space-y-1 my-1 text-zinc-300" {...props} />,
                              li: ({node, ...props}) => <li className="text-zinc-300" {...props} />,
                              strong: ({node, ...props}) => <strong className="font-bold text-amber-300" {...props} />,
                              code: ({node, ...props}) => <code className="bg-black/60 px-1.5 py-0.5 rounded text-cyan-300 border border-zinc-800" {...props} />,
                            }}
                          >
                            {msg.content}
                          </ReactMarkdown>
                          {/* Typewriter cursor effect when streaming this message */}
                          {isChatting && idx === chatMessages.length - 1 && (
                            <span className="inline-block w-2 h-3.5 bg-cyan-400 ml-1 animate-pulse align-middle" />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask your digital twin about study plans or syllabus topics..."
                  className="flex-grow bg-black/60 border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-xs font-mono text-zinc-200 outline-none"
                  disabled={isChatting}
                />
                <button
                  type="submit"
                  disabled={isChatting || !chatInput.trim()}
                  className="bg-violet-950 hover:bg-violet-900 border border-violet-500/40 text-violet-300 px-4 rounded-lg cursor-pointer flex items-center justify-center"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

      </div>

      {/* Footer Directory Ledger */}
      <footer className="mt-6 w-full glass-panel p-4 rounded-xl border-zinc-800/80">
        <div className="text-xs font-mono font-bold tracking-widest text-zinc-500 border-b border-zinc-800 pb-2 mb-3 flex justify-between">
          <span>HISTORICAL ACTIVITY DIRECTORY ({logs.length})</span>
          <span className="text-[10px]">ORDERED BY REVERSE CHRONOLOGY</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-[11px] text-zinc-400">
            <thead>
              <tr className="border-b border-zinc-900 text-zinc-500">
                <th className="py-2 px-1">DATE</th>
                <th className="py-2 px-1">CATEGORY</th>
                <th className="py-2 px-1">RAW LOG INPUT</th>
                <th className="py-2 px-1 text-right">METRICS EXTRACTED</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                let badgeColor = 'border-zinc-800 text-zinc-400 bg-zinc-950/20';
                if (log.category === 'training') badgeColor = 'border-cyan-900/60 text-cyan-400 bg-cyan-950/20';
                if (log.category === 'study') badgeColor = 'border-amber-900/60 text-amber-500 bg-amber-950/20';
                if (log.category === 'development') badgeColor = 'border-violet-900/60 text-violet-400 bg-violet-950/20';

                return (
                  <tr key={log._id} className="border-b border-zinc-900/40 hover:bg-zinc-950/30">
                    <td className="py-2 px-1 whitespace-nowrap text-zinc-500">
                      {new Date(log.date).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2 px-1 whitespace-nowrap">
                      <span className={`border px-1.5 py-0.5 rounded text-[10px] font-bold ${badgeColor}`}>
                        {log.category?.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2 px-1 max-w-sm truncate text-zinc-300">{log.rawInput}</td>
                    <td className="py-2 px-1 text-right text-amber-400 font-bold max-w-xs truncate">
                      {JSON.stringify(log.metrics)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </footer>

      {/* ADD WORKOUT TARGET MODAL */}
      {isTargetModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-panel p-6 rounded-2xl border border-red-500/50 max-w-md w-full shadow-[0_0_40px_rgba(239,68,68,0.3)] relative">
            <button
              onClick={() => setIsTargetModalOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 mb-4">
              <Dumbbell className="w-5 h-5 text-red-500" />
              <h3 className="text-sm font-bold font-mono text-red-400">ADD WORKOUT TARGET / GOAL</h3>
            </div>

            <form onSubmit={handleCreateWorkoutTarget} className="space-y-4 font-mono text-xs">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">EXERCISE / WORKOUT NAME</label>
                <input
                  type="text"
                  value={newTargetName}
                  onChange={(e) => setNewTargetName(e.target.value)}
                  placeholder="e.g. Running, Walking, Crunches, Bench Press..."
                  className="w-full bg-black/60 border border-zinc-800 focus:border-red-500 rounded-lg p-2.5 text-zinc-100 outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">CATEGORY</label>
                  <select
                    value={newTargetCategory}
                    onChange={(e: any) => setNewTargetCategory(e.target.value)}
                    className="w-full bg-black/60 border border-zinc-800 focus:border-red-500 rounded-lg p-2.5 text-zinc-100 outline-none"
                  >
                    <option value="strength">Strength / Gym</option>
                    <option value="endurance">Endurance</option>
                    <option value="calisthenics">Calisthenics</option>
                    <option value="cardio">Cardio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">UNIT</label>
                  <input
                    type="text"
                    value={newTargetUnit}
                    onChange={(e) => setNewTargetUnit(e.target.value)}
                    placeholder="e.g. reps, km, kg, steps, mins"
                    className="w-full bg-black/60 border border-zinc-800 focus:border-red-500 rounded-lg p-2.5 text-zinc-100 outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">CURRENT ACHIEVED</label>
                  <input
                    type="number"
                    value={newTargetCurrent}
                    onChange={(e) => setNewTargetCurrent(e.target.value)}
                    className="w-full bg-black/60 border border-zinc-800 focus:border-red-500 rounded-lg p-2.5 text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">TARGET GOAL</label>
                  <input
                    type="number"
                    value={newTargetGoal}
                    onChange={(e) => setNewTargetGoal(e.target.value)}
                    className="w-full bg-black/60 border border-zinc-800 focus:border-red-500 rounded-lg p-2.5 text-zinc-100 outline-none"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTargetModalOpen(false)}
                  className="flex-1 bg-zinc-900 border border-zinc-800 text-zinc-400 py-2.5 rounded-lg hover:text-white cursor-pointer font-bold"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-red-700 hover:bg-red-600 text-white py-2.5 rounded-lg font-bold shadow-red-600/30 shadow cursor-pointer"
                >
                  + SAVE TARGET
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </main>
  );
}
