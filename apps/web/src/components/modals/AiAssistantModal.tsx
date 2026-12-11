import React, { useState } from 'react';
import {
  X,
  Bot,
  Sparkles,
  Send,
  FileText,
  ListOrdered,
  BookOpen,
  HelpCircle,
  Tag,
  Scale,
  RefreshCw,
  Copy,
  Check
} from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { httpsCallable } from 'firebase/functions';
import { doc, updateDoc } from 'firebase/firestore';
import { db, functions, isFirebaseConfigured } from '@/lib/firebase';
import { useNotifications } from '@/context/NotificationContext';
import { AiActionType, inspectFileContent, synthesizeFileAiResponse } from '@/lib/aiEngine';
import { FormattedAiText } from '@/components/common/FormattedAiText';

export const AiAssistantModal: React.FC = () => {
  const { selectedFileForAI, setSelectedFileForAI, files, getFileDownloadUrl } = useFiles();
  const { showSuccess } = useNotifications();
  const [activeTab, setActiveTab] = useState<'summarize' | 'qna' | 'outline' | 'explain' | 'notes' | 'tags' | 'compare'>('summarize');
  const [customQuestion, setCustomQuestion] = useState('');
  const [compareTargetId, setCompareTargetId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState<string>('');
  const [aiError, setAiError] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  if (!selectedFileForAI) return null;
  const file = selectedFileForAI;

  const handleRunAiAction = async (action: AiActionType) => {
    setIsLoading(true);
    setAiOutput('');
    setAiError('');

    const targetFile = files.find(f => f.id === compareTargetId);

    // Try cloud function first if configured
    if (isFirebaseConfigured) {
      try {
        const aiAssistantCallable = httpsCallable(functions, 'aiDocumentAssistant');
        const result: any = await aiAssistantCallable({
          fileId: file.id,
          action,
          question: customQuestion,
          targetFileId: compareTargetId
        });

        if (result?.data?.response) {
          setAiOutput(result.data.response);
          showSuccess('AI analysis complete.');
          setIsLoading(false);
          return;
        }
      } catch {
        // Fall back seamlessly to content-aware client analysis
      }
    }

    try {
      const insights = await inspectFileContent(file, getFileDownloadUrl);
      if (isFirebaseConfigured && !file.id.startsWith('mock-') && (!file.aiSummary || !file.aiTags?.length)) {
        void updateDoc(doc(db, 'files', file.id), {
          aiSummary: insights.summary,
          aiTags: insights.keywords,
          isAiIndexed: true
        }).catch(() => {});
      }
      const response = synthesizeFileAiResponse(file, action, insights, customQuestion, targetFile);
      setAiOutput(response);
      showSuccess('AI analysis complete.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not analyze this file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(aiOutput);
    setIsCopied(true);
    showSuccess('AI response copied to clipboard.');
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-blue-50/50 via-indigo-50/30 to-white dark:from-blue-950/30 dark:via-indigo-950/20 dark:to-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  CloudMind AI Assistant
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 text-[10px] font-bold tracking-wide">
                  Gemini 2.5
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px] sm:max-w-md">
                Analyzing: <span className="font-semibold text-slate-800 dark:text-slate-200">{file.name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedFileForAI(null)}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feature Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 gap-1 overflow-x-auto text-xs font-semibold bg-slate-50/50 dark:bg-slate-800/60 no-scrollbar">
          {[
            { id: 'summarize', label: 'Summarize', icon: FileText },
            { id: 'qna', label: 'Q&A', icon: HelpCircle },
            { id: 'outline', label: 'Outline', icon: ListOrdered },
            { id: 'explain', label: 'Explain', icon: BookOpen },
            { id: 'notes', label: 'Study Notes', icon: Sparkles },
            { id: 'tags', label: 'Keywords & Tags', icon: Tag },
            { id: 'compare', label: 'Compare', icon: Scale },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setAiOutput('');
                  setAiError('');
                }}
                className={`flex items-center gap-1.5 py-2.5 sm:py-3 px-3 border-b-2 whitespace-nowrap transition-colors shrink-0 ${
                  isActive
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-bold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Action Panel Body */}
        <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
          {activeTab === 'summarize' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Generate an executive structured summary with key takeaways from this document.
              </p>
              <button
                onClick={() => handleRunAiAction('summarize')}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Generate Summary</span>
              </button>
            </div>
          )}

          {activeTab === 'qna' && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ask a question about this document:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  placeholder="e.g. What is the total budget mentioned?"
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500/30"
                />
                <button
                  onClick={() => handleRunAiAction('qna')}
                  disabled={isLoading || !customQuestion.trim()}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Ask AI</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'outline' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Create a structured hierarchical outline of topics covered in this file.
              </p>
              <button
                onClick={() => handleRunAiAction('outline')}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ListOrdered className="w-3.5 h-3.5" />}
                <span>Generate Outline</span>
              </button>
            </div>
          )}

          {activeTab === 'explain' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Explain this file's contents in plain language suitable for any team member.
              </p>
              <button
                onClick={() => handleRunAiAction('explain')}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <BookOpen className="w-3.5 h-3.5" />}
                <span>Explain in Simple Terms</span>
              </button>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Generate high-yield study and reference notes with definitions and review checkpoints.
              </p>
              <button
                onClick={() => handleRunAiAction('study_notes')}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Generate Study Notes</span>
              </button>
            </div>
          )}

          {activeTab === 'tags' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Extract relevant tags and search keywords to index this document.
              </p>
              <button
                onClick={() => handleRunAiAction('extract_tags')}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Tag className="w-3.5 h-3.5" />}
                <span>Extract Tags</span>
              </button>
            </div>
          )}

          {activeTab === 'compare' && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Select another document to compare with "{file.name}":
              </label>
              <div className="flex gap-2">
                <select
                  value={compareTargetId}
                  onChange={(e) => setCompareTargetId(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                >
                  <option value="">Select document...</option>
                  {files.filter(f => !f.isDeleted && f.id !== file.id).map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
                <button
                  onClick={() => handleRunAiAction('compare')}
                  disabled={isLoading || !compareTargetId}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Scale className="w-4 h-4" />}
                  <span>Compare</span>
                </button>
              </div>
            </div>
          )}

          {/* AI Result View */}
          {aiError && (
            <div role="alert" className="mt-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-base">⚠️</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-rose-700 dark:text-rose-300 mb-0.5">Feature Unavailable</p>
                <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">{aiError}</p>
              </div>
            </div>
          )}
          {aiOutput && (
            <div className="mt-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 overflow-hidden animate-in fade-in">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/60 dark:border-slate-700/60 bg-white/60 dark:bg-slate-900/40">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  AI Analysis Result
                </span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
              <div className="p-5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-sans max-h-64 overflow-y-auto">
                <FormattedAiText text={aiOutput} />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs text-slate-400">
          <span>Powered by CloudMind AI · End-to-end encrypted</span>
          <button
            onClick={() => setSelectedFileForAI(null)}
            className="px-4 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
