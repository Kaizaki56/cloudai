import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Send,
  RefreshCw,
  Sparkles,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  FileSpreadsheet,
  FileCode,
  Archive,
  File,
  ChevronDown,
  Trash2,
  PlusCircle,
  Mic,
  MicOff,
  Scale,
  Copy,
  Check
} from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { doc, updateDoc } from 'firebase/firestore';
import { useFiles } from '@/context/FileContext';
import { useAuth } from '@/context/AuthContext';
import { FileItem, formatBytes } from '@cloudmind/shared';
import { db, functions, isFirebaseConfigured } from '@/lib/firebase';
import {
  answerWorkspaceQuestion,
  inspectFileContent,
  synthesizeFileAiResponse
} from '@/lib/aiEngine';
import { FormattedAiText } from '@/components/common/FormattedAiText';

type Message = { role: 'user' | 'ai'; text: string; ts: number };

const createInitialMessages = (): Message[] => [{
  role: 'ai',
  text: 'Hello! I\'m CloudMind AI. Select a document from the dropdown to inspect its real contents, compare two files, or ask me about your storage and files.',
  ts: Date.now()
}];

const getFileIcon = (category: string) => {
  switch (category) {
    case 'image':       return <ImageIcon className="w-4 h-4 text-violet-500" />;
    case 'video':       return <Video className="w-4 h-4 text-orange-500" />;
    case 'audio':       return <Music className="w-4 h-4 text-pink-500" />;
    case 'pdf':         return <FileText className="w-4 h-4 text-rose-500" />;
    case 'spreadsheet': return <FileSpreadsheet className="w-4 h-4 text-emerald-500" />;
    case 'code':        return <FileCode className="w-4 h-4 text-sky-500" />;
    case 'archive':     return <Archive className="w-4 h-4 text-amber-500" />;
    default:            return <File className="w-4 h-4 text-blue-500" />;
  }
};

export const AiAssistantPage: React.FC = () => {
  const { files, getFileDownloadUrl } = useFiles();
  const { userProfile } = useAuth();
  const [selectedFileId, setSelectedFileId] = useState('');
  const [compareFileId, setCompareFileId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const storageKey = `cm_ai_chat_${userProfile?.uid || 'demo'}`;

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return createInitialMessages();
  });
  const [isThinking, setIsThinking] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeFiles = files.filter(f => !f.isDeleted);
  const selectedFile = activeFiles.find(f => f.id === selectedFileId);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {}
  }, [messages, storageKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const addMessage = (role: 'user' | 'ai', text: string) =>
    setMessages(prev => [...prev, { role, text, ts: Date.now() }]);

  const handleNewChat = () => {
    setMessages(createInitialMessages());
    setSelectedFileId('');
    setCompareFileId('');
    setPrompt('');
    setShowClearConfirm(false);
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleDeleteChat = () => {
    if (messages.length <= 1) return;
    setShowClearConfirm(true);
  };

  const handleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('Voice recognition is not supported in this browser.');
      return;
    }
    if (isListening) {
      setIsListening(false);
      return;
    }
    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setPrompt(prev => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
        setTimeout(() => inputRef.current?.focus(), 0);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleCompareDocuments = async (f1: FileItem, f2: FileItem) => {
    addMessage('user', `Compare "${f1.name}" with "${f2.name}"`);
    setIsThinking(true);
    try {
      const insights = await inspectFileContent(f1, getFileDownloadUrl);
      addMessage('ai', synthesizeFileAiResponse(f1, 'compare', insights, undefined, f2));
    } finally {
      setIsThinking(false);
    }
  };

  const runPromptText = async (text: string) => {
    if (!text || isThinking) return;

    addMessage('user', text);
    setPrompt('');
    setIsThinking(true);

    try {
      if (selectedFile) {
        let answered = false;
        if (isFirebaseConfigured) {
          try {
            const fn = httpsCallable<{ fileId: string; action: string; question: string }, { response: string }>(
              functions, 'aiDocumentAssistant'
            );
            const result = await fn({ fileId: selectedFile.id, action: 'qna', question: text });
            if (result?.data?.response) {
              addMessage('ai', result.data.response);
              answered = true;
            }
          } catch {
            // Fall back seamlessly to content-aware client analysis
          }
        }
        if (!answered) {
          const insights = await inspectFileContent(selectedFile, getFileDownloadUrl);
          if (isFirebaseConfigured && !selectedFile.id.startsWith('mock-') && (!selectedFile.aiSummary || !selectedFile.aiTags?.length)) {
            void updateDoc(doc(db, 'files', selectedFile.id), {
              aiSummary: insights.summary,
              aiTags: insights.keywords,
              isAiIndexed: true
            }).catch(() => {});
          }
          addMessage('ai', synthesizeFileAiResponse(selectedFile, 'qna', insights, text));
        }
      } else {
        addMessage('ai', answerWorkspaceQuestion(text, files, userProfile?.storageQuota));
      }
    } catch {
      addMessage('ai', 'Something went wrong. Please try again.');
    } finally {
      setIsThinking(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPromptText(prompt.trim());
  };

  const quickActions = selectedFile
    ? [
        { label: '📋 Summarize', q: 'Give me a summary of this document' },
        { label: '📝 Outline', q: 'Generate an outline of this document' },
        { label: '🏷️ Keywords', q: 'Extract the key topics and tags from this document' },
        { label: '💡 Explain', q: 'Explain this document in simple terms' },
      ]
    : [
        { label: '💾 Storage Usage', q: 'How much storage am I using?' },
        { label: '📦 Largest Files', q: 'Show my largest files' },
        { label: '🕒 Recent Files', q: 'Show my recent files' },
        { label: '📊 Drive Summary', q: 'Summary of my drive' },
      ];

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto animate-in fade-in pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/25 shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                AI Assistant
                <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-[10px] font-bold tracking-wide">
                  BETA
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Summarize · Q&amp;A · Outline · Explain
              </p>
            </div>
          </div>

          {/* Action buttons on mobile top-right */}
          <div className="flex items-center gap-1.5 sm:hidden shrink-0">
            <button
              onClick={handleNewChat}
              title="New Chat"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              New
            </button>
            <button
              onClick={handleDeleteChat}
              title="Clear conversation"
              disabled={messages.length <= 1}
              className="flex items-center gap-1 p-2 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 text-xs font-semibold shadow-2xs disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Desktop Action buttons + Document selector */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              onClick={handleNewChat}
              title="New Chat"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-750 text-xs font-semibold transition-colors shadow-2xs"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              New
            </button>
            <button
              onClick={handleDeleteChat}
              title="Clear conversation"
              disabled={messages.length <= 1}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors shadow-2xs disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>

          {/* Document selector & Compare with */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                {selectedFile ? getFileIcon(selectedFile.category) : <File className="w-4 h-4 text-slate-400" />}
              </div>
              <select
                value={selectedFileId}
                onChange={e => {
                  setSelectedFileId(e.target.value);
                  const f = activeFiles.find(f => f.id === e.target.value);
                  if (f) addMessage('ai', `Loaded **${f.name}** (${formatBytes(f.size)}, ${f.category}). What would you like to know?${f.aiSummary ? `\n\n📋 Existing summary: ${f.aiSummary}` : ''}`);
                }}
                className="w-full pl-9 pr-8 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 appearance-none cursor-pointer shadow-2xs"
              >
                <option value="">— Select a document —</option>
                {activeFiles.map(f => (
                  <option key={f.id} value={f.id}>{f.name} ({formatBytes(f.size)})</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>

            {selectedFile && activeFiles.length > 1 && (
              <div className="relative sm:w-52 animate-in fade-in">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                  <Scale className="w-4 h-4 text-indigo-500" />
                </div>
                <select
                  value={compareFileId}
                  onChange={e => {
                    const id = e.target.value;
                    setCompareFileId(id);
                    if (id && selectedFile) {
                      const f2 = activeFiles.find(f => f.id === id);
                      if (f2) {
                        void handleCompareDocuments(selectedFile, f2);
                      }
                    }
                  }}
                  className="w-full pl-9 pr-8 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 appearance-none cursor-pointer shadow-2xs"
                >
                  <option value="">Compare with...</option>
                  {activeFiles.filter(f => f.id !== selectedFileId).map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chat panel */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden" style={{ minHeight: 460 }}>
        {/* Delete confirmation banner */}
        {showClearConfirm && (
          <div className="mx-3 sm:mx-4 mt-3 sm:mt-4 flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-rose-700 dark:text-rose-300 font-semibold">
              <Trash2 className="w-4 h-4 shrink-0" />
              Clear all messages?
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleNewChat}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
              >
                Yes, clear
              </button>
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-4 sm:py-5 space-y-3.5 sm:space-y-4">
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-2.5 sm:gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
              {/* Avatar */}
              <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-gradient-to-tr from-blue-100 to-indigo-100 dark:from-blue-950 dark:to-indigo-950 text-blue-600 dark:text-blue-400'
              }`}>
                {msg.role === 'user' ? 'You' : <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              </div>

              {/* Bubble */}
              <div className={`max-w-[88%] sm:max-w-[80%] px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm leading-relaxed relative group ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-tr-sm shadow-xs font-medium whitespace-pre-wrap'
                  : 'bg-slate-50 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 border border-slate-200/90 dark:border-slate-700/70 rounded-tl-sm shadow-2xs'
              }`}>
                {msg.role === 'user' ? (
                  msg.text
                ) : (
                  <>
                    <FormattedAiText text={msg.text} />
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(msg.text);
                        setCopiedIdx(i);
                        setTimeout(() => setCopiedIdx(null), 1800);
                      }}
                      title="Copy response"
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      {copiedIdx === i ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedIdx === i ? 'Copied' : 'Copy'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          {/* Thinking indicator */}
          {isThinking && (
            <div className="flex gap-2.5 sm:gap-3">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-blue-100 to-indigo-100 dark:from-blue-950 dark:to-indigo-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl rounded-tl-sm bg-slate-50 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/70 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">CloudMind AI is thinking...</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick action chips — always available */}
        <div className="px-3.5 sm:px-5 pb-3 flex gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          {quickActions.map(a => (
            <button
              key={a.label}
              type="button"
              onClick={() => void runPromptText(a.q)}
              disabled={isThinking}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              {a.label}
            </button>
          ))}
        </div>

        {/* Input bar */}
        <form
          onSubmit={handleSend}
          className="px-3 sm:px-4 py-3 sm:py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 flex gap-2 items-center"
        >
          <button
            type="button"
            onClick={handleVoiceInput}
            title={isListening ? "Listening... click to stop" : "Speak your question"}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center transition-all shrink-0 ${
              isListening
                ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/30'
                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 shadow-2xs'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            ref={inputRef}
            type="text"
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            placeholder={
              isListening
                ? 'Listening... speak now'
                : selectedFile
                  ? `Ask about "${selectedFile.name}"...`
                  : 'Ask anything about your files...'
            }
            className="flex-1 px-3.5 sm:px-4 py-2.5 rounded-2xl text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 placeholder:text-slate-400 font-medium"
          />
          <button
            type="submit"
            disabled={isThinking || !prompt.trim()}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-all disabled:opacity-40 shadow-md shadow-blue-500/20 shrink-0"
          >
            {isThinking ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>
    </div>
  );
};

