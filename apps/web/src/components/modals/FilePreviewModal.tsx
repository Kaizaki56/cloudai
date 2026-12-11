import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowLeft,
  Download,
  Star,
  Bot,
  FileText,
  Calendar,
  HardDrive,
  User,
  ZoomIn,
  ZoomOut,
  FileSpreadsheet,
  FileCode,
  Archive,
  Music,
  Video,
  Copy,
  Check
} from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { useNotifications } from '@/context/NotificationContext';
import { formatBytes, formatDate, isImageFile } from '@cloudmind/shared';
import { triggerBrowserDownload } from '@/lib/downloadFile';

export const FilePreviewModal: React.FC = () => {
  const {
    selectedFileForPreview,
    setSelectedFileForPreview,
    setSelectedFileForAI,
    toggleStar,
    getFileDownloadUrl
  } = useFiles();
  const { showSuccess } = useNotifications();

  const [zoomLevel, setZoomLevel] = useState(1);
  const [downloadResult, setDownloadResult] = useState<{
    fileId: string;
    url?: string;
    error?: string;
  }>();
  const [textContent, setTextContent] = useState<string | null>(null);
  const [isTextLoading, setIsTextLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!selectedFileForPreview) {
      setTextContent(null);
      return;
    }
    const selectedFile = selectedFileForPreview;
    let active = true;
    getFileDownloadUrl(selectedFile, true)
      .then(url => {
        if (!active) return;
        setDownloadResult({ fileId: selectedFile.id, url });
        const isTextLike =
          selectedFile.category === 'code' ||
          /\.(txt|md|json|js|jsx|ts|tsx|py|html|css|yaml|yml|xml|sh|sql|log|csv)$/i.test(selectedFile.name) ||
          selectedFile.mimeType?.startsWith('text/');
        if (url && isTextLike) {
          setIsTextLoading(true);
          fetch(url)
            .then(res => res.text())
            .then(text => {
              if (active) setTextContent(text.slice(0, 150000));
            })
            .catch(() => {
              if (active) setTextContent(null);
            })
            .finally(() => {
              if (active) setIsTextLoading(false);
            });
        } else {
          setTextContent(null);
        }
      })
      .catch(error => {
        const message = error instanceof Error ? error.message : 'Could not load this file.';
        if (active) {
          setDownloadResult({ fileId: selectedFile.id, error: message });
          setTextContent(null);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedFileForPreview, getFileDownloadUrl]);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'spreadsheet': return <FileSpreadsheet className="w-9 h-9 text-emerald-500" />;
      case 'code':        return <FileCode className="w-9 h-9 text-sky-500" />;
      case 'archive':     return <Archive className="w-9 h-9 text-amber-500" />;
      case 'audio':       return <Music className="w-9 h-9 text-pink-500" />;
      case 'video':       return <Video className="w-9 h-9 text-orange-500" />;
      default:            return <FileText className="w-9 h-9 text-blue-500" />;
    }
  };

  const getCategoryBg = (category: string) => {
    switch (category) {
      case 'spreadsheet': return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600';
      case 'code':        return 'bg-sky-50 dark:bg-sky-950/60 text-sky-600';
      case 'archive':     return 'bg-amber-50 dark:bg-amber-950/60 text-amber-600';
      case 'audio':       return 'bg-pink-50 dark:bg-pink-950/60 text-pink-600';
      case 'video':       return 'bg-orange-50 dark:bg-orange-950/60 text-orange-600';
      default:            return 'bg-blue-50 dark:bg-blue-950/60 text-blue-600';
    }
  };

  if (!selectedFileForPreview) return null;
  const file = selectedFileForPreview;
  const isImage = isImageFile(file);
  const isLoadingPreview = !downloadResult || downloadResult.fileId !== file.id;
  const downloadUrl = downloadResult?.fileId === file.id ? downloadResult.url : undefined;
  const downloadError = downloadResult?.fileId === file.id ? downloadResult.error : undefined;

  const handleDownload = async () => {
    try {
      const url = await getFileDownloadUrl(file, false);
      if (!url) {
        window.alert(downloadError || `No download URL is available for ${file.name}.`);
        return;
      }
      await triggerBrowserDownload(url, file.name);
      showSuccess(`Downloaded "${file.name}" to your device.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not download this file.';
      window.alert(`Download failed: ${message}`);
    }
  };

  const handleOpenAi = () => {
    setSelectedFileForAI(file);
    setSelectedFileForPreview(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/70 backdrop-blur-md animate-in fade-in">
      <div className="w-full max-w-5xl h-[92vh] sm:h-[88vh] bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        {/* Top bar */}
        <div className="px-3 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setSelectedFileForPreview(null)}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold shadow-2xs transition-colors shrink-0"
              title="Back to files"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div className="h-4 w-px bg-slate-200 dark:border-slate-700 shrink-0" />
            <h3 className="text-xs sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[130px] xs:max-w-[200px] sm:max-w-md">
              {file.name}
            </h3>
            <span className="hidden sm:inline-block px-2 py-0.5 text-xs font-medium rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 uppercase shrink-0">
              {file.category}
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              onClick={() => {
                void toggleStar(file.id, file.isStarred)
                  .then(() => showSuccess(file.isStarred ? 'Removed from starred files.' : 'Added to starred files.'))
                  .catch((err) => {
                    const message = err instanceof Error ? err.message : 'Could not update star.';
                    window.alert(`Star update failed: ${message}`);
                  });
              }}
              aria-label="Star file"
              className={`p-1.5 sm:p-2 rounded-xl transition-colors ${
                file.isStarred
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                  : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
            </button>

            <button
              onClick={handleOpenAi}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-medium hover:opacity-95 shadow-xs transition-all"
            >
              <Bot className="w-4 h-4" />
              <span className="hidden sm:inline">AI Inspect</span>
            </button>

            <button
              onClick={() => void handleDownload()}
              className="p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Download file"
            >
              <Download className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              onClick={() => setSelectedFileForPreview(null)}
              className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Content Preview Container */}
        <div className="flex-1 overflow-auto bg-slate-100/50 dark:bg-slate-950/50 flex items-center justify-center p-3 sm:p-6 relative">
          {/* 1. Image Preview */}
          {isImage && (
            downloadUrl ? (
              <div className="flex flex-col items-center justify-center w-full h-full">
                <div className="absolute top-4 right-6 flex items-center gap-2 bg-white/90 dark:bg-slate-800/90 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-md">
                  <button
                    onClick={() => setZoomLevel(prev => Math.max(0.5, prev - 0.2))}
                    className="p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold px-1 text-slate-700 dark:text-slate-300">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    onClick={() => setZoomLevel(prev => Math.min(3, prev + 0.2))}
                    className="p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
                <img
                  src={downloadUrl}
                  alt={file.name}
                  style={{ transform: `scale(${zoomLevel})` }}
                  onError={() => {
                    setDownloadResult({
                      fileId: file.id,
                      error: 'The browser could not decode or load this image URL.'
                    });
                  }}
                  className="max-h-[65vh] max-w-full object-contain rounded-xl shadow-lg transition-transform duration-200"
                />
              </div>
            ) : isLoadingPreview ? (
              <div className="flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
                <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
                <p className="text-xs font-medium">Loading image preview...</p>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-rose-200 dark:border-rose-900/50 text-center max-w-md">
                <p className="text-sm font-semibold text-rose-600 dark:text-rose-400 mb-1">
                  Could not load image preview
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {downloadError || `No preview URL available (${file.storageProvider || 'unknown storage'}).`}
                </p>
              </div>
            )
          )}

          {/* 2. PDF Preview */}
          {file.category === 'pdf' && (
            <div className="w-full h-full flex flex-col">
              {downloadUrl ? (
                <iframe
                  src={`${downloadUrl}#toolbar=1`}
                  title={file.name}
                  className="w-full h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white"
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center p-8">
                  <FileText className="w-16 h-16 text-rose-500 mb-3" />
                  <h4 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                    PDF Document Ready
                  </h4>
                  <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
                    Document text parsed. You can summarize this PDF or inspect chapters with CloudMind AI Assistant.
                  </p>
                  <button
                    onClick={handleOpenAi}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium"
                  >
                    Generate AI Summary
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3. Audio Preview */}
          {file.category === 'audio' && downloadUrl && (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl flex flex-col items-center max-w-md w-full">
              <div className="w-20 h-20 rounded-full bg-violet-100 dark:bg-violet-950 flex items-center justify-center text-violet-600 mb-4">
                <Music className="w-8 h-8" />
              </div>
              <h4 className="font-semibold text-slate-800 dark:text-slate-100 mb-4">{file.name}</h4>
              <audio controls className="w-full">
                <source src={downloadUrl} type={file.mimeType} />
                Your browser does not support audio playback.
              </audio>
            </div>
          )}

          {/* 4. Video Preview */}
          {file.category === 'video' && downloadUrl && (
            <div className="w-full h-full flex items-center justify-center">
              <video controls className="max-h-[65vh] max-w-full rounded-2xl shadow-xl">
                <source src={downloadUrl} type={file.mimeType} />
                Your browser does not support video playback.
              </video>
            </div>
          )}

          {/* 5. In-Browser Text & Code Preview */}
          {isTextLoading && (
            <div className="flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
              <p className="text-xs font-medium">Loading text preview...</p>
            </div>
          )}

          {!isTextLoading && textContent !== null && (
            <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 overflow-hidden shadow-xl animate-in fade-in">
              <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-mono text-slate-300 font-semibold truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(textContent);
                    setIsCopied(true);
                    showSuccess('File content copied to clipboard.');
                    setTimeout(() => setIsCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors shadow-2xs"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copied' : 'Copy Content'}</span>
                </button>
              </div>
              <div className="flex-1 overflow-auto p-4 font-mono text-xs sm:text-sm leading-relaxed whitespace-pre font-normal selection:bg-blue-600/40">
                {textContent}
              </div>
            </div>
          )}

          {/* 6. Document / Binary Fallback */}
          {!isImage && file.category !== 'pdf' && file.category !== 'video' && file.category !== 'audio' && !isTextLoading && textContent === null && (
            <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl max-w-lg w-full text-center flex flex-col items-center">
              <div className={`w-18 h-18 rounded-2xl flex items-center justify-center mb-4 ${getCategoryBg(file.category)} shadow-xs`}>
                {getCategoryIcon(file.category)}
              </div>
              <h4 className="font-semibold text-slate-800 dark:text-slate-100 text-base mb-1 truncate max-w-md">
                {file.name}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
                Standard {file.category.toUpperCase()} File ({formatBytes(file.size)})
              </p>

              {/* Metadata Details */}
              <div className="w-full text-left space-y-2.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 mb-6">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <HardDrive className="w-3.5 h-3.5" /> File Size
                  </span>
                  <span className="font-semibold">{formatBytes(file.size)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Calendar className="w-3.5 h-3.5" /> Uploaded
                  </span>
                  <span>{formatDate(file.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <User className="w-3.5 h-3.5" /> Owner
                  </span>
                  <span>{file.ownerEmail || 'You'}</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                <button
                  onClick={() => setSelectedFileForPreview(null)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download File
                </button>
                <button
                  onClick={handleOpenAi}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                >
                  <Bot className="w-4 h-4 text-indigo-500" />
                  Ask AI About It
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom AI Summary Bar if available */}
        {file.aiSummary && (
          <div className="px-6 py-3 bg-gradient-to-r from-blue-50/70 to-indigo-50/70 dark:from-blue-950/30 dark:to-indigo-950/30 border-t border-blue-100 dark:border-blue-900/40 flex items-start gap-3">
            <Bot className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-blue-900 dark:text-blue-300 block mb-0.5">
                CloudMind AI Insights
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                {file.aiSummary}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
