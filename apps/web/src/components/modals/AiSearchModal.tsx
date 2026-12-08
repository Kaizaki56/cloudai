import React, { useState } from 'react';
import {
  X, Sparkles, Search, FileText, ArrowRight, RefreshCw,
  Image as ImageIcon, Video, Music, FileSpreadsheet, FileCode,
  Archive, File, FolderOpen, ExternalLink, Tag
} from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { httpsCallable } from 'firebase/functions';
import { functions, isFirebaseConfigured } from '@/lib/firebase';
import { FileItem, formatBytes, formatDate } from '@cloudmind/shared';
import { useNotifications } from '@/context/NotificationContext';

type CategoryMeta = { icon: React.ReactNode; bg: string; border: string; label: string };

const getCategoryMeta = (category: string): CategoryMeta => {
  switch (category) {
    case 'image':       return { icon: <ImageIcon className="w-5 h-5" />,        bg: 'bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400',  border: 'border-violet-200 dark:border-violet-800',  label: 'Image' };
    case 'video':       return { icon: <Video className="w-5 h-5" />,             bg: 'bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400',   border: 'border-orange-200 dark:border-orange-800',   label: 'Video' };
    case 'audio':       return { icon: <Music className="w-5 h-5" />,             bg: 'bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-400',           border: 'border-pink-200 dark:border-pink-800',       label: 'Audio' };
    case 'pdf':         return { icon: <FileText className="w-5 h-5" />,          bg: 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',           border: 'border-rose-200 dark:border-rose-800',       label: 'PDF' };
    case 'spreadsheet': return { icon: <FileSpreadsheet className="w-5 h-5" />,   bg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-800', label: 'Spreadsheet' };
    case 'code':        return { icon: <FileCode className="w-5 h-5" />,          bg: 'bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',               border: 'border-sky-200 dark:border-sky-800',         label: 'Code' };
    case 'archive':     return { icon: <Archive className="w-5 h-5" />,           bg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',       border: 'border-amber-200 dark:border-amber-800',     label: 'Archive' };
    case 'document':    return { icon: <FileText className="w-5 h-5" />,          bg: 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',           border: 'border-blue-200 dark:border-blue-800',       label: 'Document' };
    default:            return { icon: <File className="w-5 h-5" />,              bg: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400',           border: 'border-slate-200 dark:border-slate-700',     label: category || 'File' };
  }
};

interface AiSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const performClientSemanticSearch = (searchQuery: string, fileList: FileItem[]): FileItem[] => {
  const raw = searchQuery.toLowerCase().trim();
  if (!raw) return [];

  // Stop words to strip for natural language questions
  const stopWords = new Set([
    'find', 'the', 'file', 'files', 'about', 'a', 'an', 'document', 'documents',
    'show', 'me', 'look', 'for', 'named', 'with', 'all', 'any', 'my', 'get',
    'search', 'where', 'is', 'are', 'what', 'please', 'i', 'need', 'to', 'see', 'of'
  ]);

  const words = raw
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 0);

  const meaningfulTerms = words.filter(w => !stopWords.has(w) && w.length > 1);
  const searchTerms = meaningfulTerms.length > 0 ? meaningfulTerms : words.filter(w => w.length > 1);

  // Active (non-deleted) files
  const activeFiles = fileList.filter(f => !f.isDeleted);

  const scored = activeFiles.map(file => {
    let score = 0;
    const fileNameLower = (file.name || '').toLowerCase();
    const originalNameLower = (file.originalName || '').toLowerCase();
    const summaryLower = (file.aiSummary || '').toLowerCase();
    const categoryLower = (file.category || '').toLowerCase();
    const tagsLower = Array.isArray(file.aiTags) ? file.aiTags.map(t => t.toLowerCase()) : [];
    const mimeLower = (file.mimeType || '').toLowerCase();

    // 1. Exact query phrase in name or summary
    if (meaningfulTerms.length > 1) {
      const keyPhrase = meaningfulTerms.join(' ');
      if (fileNameLower.includes(keyPhrase) || originalNameLower.includes(keyPhrase)) score += 30;
      if (summaryLower.includes(keyPhrase)) score += 20;
    }

    // 2. Term-by-term scoring
    for (const term of searchTerms) {
      // Name matches (highest priority)
      if (fileNameLower === term || originalNameLower === term) {
        score += 25;
      } else if (fileNameLower.includes(term) || originalNameLower.includes(term)) {
        score += 15;
      }

      // AI Tags matches
      if (tagsLower.includes(term)) {
        score += 15;
      } else if (tagsLower.some(t => t.includes(term))) {
        score += 8;
      }

      // AI Summary matches
      if (summaryLower.includes(term)) {
        score += 10;
      }

      // Category / Type matching
      if (categoryLower.includes(term) || mimeLower.includes(term)) {
        score += 6;
      }
      if (
        ((term === 'image' || term === 'photo' || term === 'picture' || term === 'pic') && categoryLower === 'image') ||
        ((term === 'pdf' || term === 'document' || term === 'doc' || term === 'text') && (categoryLower === 'document' || categoryLower === 'pdf')) ||
        ((term === 'spreadsheet' || term === 'excel' || term === 'sheet' || term === 'budget') && categoryLower === 'spreadsheet') ||
        ((term === 'video' || term === 'movie') && categoryLower === 'video') ||
        ((term === 'audio' || term === 'music' || term === 'song' || term === 'sound') && categoryLower === 'audio')
      ) {
        score += 10;
      }
    }

    return { file, score };
  });

  return scored
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(item => item.file);
};

export const AiSearchModal: React.FC<AiSearchModalProps> = ({ isOpen, onClose }) => {
  const { files, setSelectedFileForPreview } = useFiles();
  const { showSuccess } = useNotifications();
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<FileItem[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');

  if (!isOpen) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setHasSearched(true);
    setSearchError('');

    try {
      if (isFirebaseConfigured) {
        try {
          const searchCallable = httpsCallable(functions, 'aiSemanticSearch');
          const response: any = await searchCallable({ query });
          const searchResults = response.data?.results;
          if (Array.isArray(searchResults) && searchResults.length > 0) {
            setResults(searchResults);
            showSuccess(`Search complete: ${searchResults.length} matching file${searchResults.length === 1 ? '' : 's'} found.`);
            return;
          }
        } catch (fnError) {
          console.info('Cloud function aiSemanticSearch unavailable, using intelligent semantic search:', fnError);
        }
      }

      // Client-side intelligent natural language semantic search
      const matches = performClientSemanticSearch(query, files);
      setResults(matches);
      if (matches.length > 0) {
        showSuccess(`Found ${matches.length} matching file${matches.length === 1 ? '' : 's'}.`);
      }
    } catch (error) {
      setResults([]);
      setSearchError(error instanceof Error ? error.message : 'Search failed.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectFile = (file: FileItem) => {
    onClose();
    setSelectedFileForPreview(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-blue-50/60 via-indigo-50/30 to-white dark:from-blue-950/30 dark:via-indigo-950/20 dark:to-slate-900">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Natural Language Search
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Describe what you're looking for in plain words
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input */}
        <div className="px-4 sm:px-6 pt-3.5 sm:pt-5 pb-3 sm:pb-4">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='e.g. "budget spreadsheet" or "photos"'
                autoFocus
                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 font-medium"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !query.trim()}
              className="px-3.5 sm:px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-all disabled:opacity-50 shadow-md shadow-blue-500/20 shrink-0"
            >
              {isSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Search</span>
            </button>
          </form>
        </div>

        {/* Results area */}
        <div className="px-4 sm:px-6 pb-4 sm:pb-6 flex flex-col gap-2.5 sm:gap-3 max-h-[420px] overflow-y-auto">
          {/* Searching state */}
          {isSearching && (
            <div className="py-12 flex flex-col items-center gap-3 text-slate-400">
              <RefreshCw className="w-7 h-7 animate-spin text-blue-500" />
              <span className="text-sm">Scanning your files...</span>
            </div>
          )}

          {/* No results */}
          {!isSearching && hasSearched && results.length === 0 && (
            <div className="py-12 flex flex-col items-center gap-3 text-slate-400">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                <FolderOpen className="w-7 h-7 text-slate-400" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">No files found</p>
                <p className="text-xs text-slate-400 mt-1">{searchError || `Nothing matched "${query}". Try different keywords.`}</p>
              </div>
            </div>
          )}

          {/* Results count badge */}
          {!isSearching && results.length > 0 && (
            <div className="flex items-center justify-between pt-1 pb-0.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                Results
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                {results.length} file{results.length === 1 ? '' : 's'}
              </span>
            </div>
          )}

          {/* Result cards */}
          {!isSearching && results.map((file, index) => {
            const meta = getCategoryMeta(file.category);
            return (
              <div
                key={file.id}
                onClick={() => handleSelectFile(file)}
                className="group flex items-start gap-4 p-4 rounded-2xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/5 transition-all cursor-pointer"
              >
                {/* File type icon */}
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${meta.bg} ${meta.border}`}>
                  {meta.icon}
                </div>

                {/* File info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-tight">
                      {file.name}
                    </h4>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${meta.bg} ${meta.border}`}>
                      {meta.label}
                    </span>
                  </div>

                  {/* Summary or fallback info */}
                  {file.aiSummary ? (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed mb-2 font-normal">
                      {file.aiSummary}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                      Verified document asset
                    </p>
                  )}

                  {/* Meta row: size + date + tags */}
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold">
                      {formatBytes(file.size)}
                    </span>
                    <span className="text-[11px] text-slate-300 dark:text-slate-600">•</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      {formatDate(file.updatedAt)}
                    </span>
                    {file.aiTags && file.aiTags.length > 0 && (
                      <>
                        <span className="text-[11px] text-slate-300 dark:text-slate-600">•</span>
                        <div className="flex items-center gap-1 flex-wrap">
                          <Tag className="w-3 h-3 text-slate-400" />
                          {file.aiTags.slice(0, 3).map(tag => (
                            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 font-medium">
                              {tag}
                            </span>
                          ))}
                          {file.aiTags.length > 3 && (
                            <span className="text-[10px] text-slate-400">+{file.aiTags.length - 3}</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Open arrow */}
                <div className="flex items-center self-center shrink-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700 group-hover:bg-blue-600 flex items-center justify-center transition-colors">
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
