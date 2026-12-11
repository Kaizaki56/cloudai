import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  FileSpreadsheet,
  FileCode,
  Archive,
  File,
  Star,
  MoreVertical,
  Download,
  Share2,
  Trash2,
  Edit2,
  Bot,
  Check,
  FolderInput
} from 'lucide-react';
import { FileItem, formatBytes, formatDate, isImageFile } from '@cloudmind/shared';
import { useFiles } from '@/context/FileContext';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase';
import { useNotifications } from '@/context/NotificationContext';
import { triggerBrowserDownload } from '@/lib/downloadFile';

interface FileCardProps {
  file: FileItem;
  onShare: (file: FileItem) => void;
  onMove?: (file: FileItem) => void;
  viewMode?: 'grid' | 'list';
  isSelected?: boolean;
  onToggleSelect?: (file: FileItem) => void;
  selectionMode?: boolean;
}

export const FileCard: React.FC<FileCardProps> = ({
  file,
  onShare,
  onMove,
  viewMode = 'grid',
  isSelected = false,
  onToggleSelect,
  selectionMode = false
}) => {
  const {
    setSelectedFileForPreview,
    setSelectedFileForAI,
    toggleStar,
    trashFile,
    renameFile,
    getFileDownloadUrl
  } = useFiles();
  const { currentUser } = useAuth();
  const { showSuccess } = useNotifications();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(file.name);
  const [previewUrl, setPreviewUrl] = useState(file.downloadUrl);
  const renameSubmitted = useRef(false);
  const renameCancelled = useRef(false);
  const isImage = isImageFile(file);

  useEffect(() => {
    if (!isImage) return;
    let active = true;
    getFileDownloadUrl(file, true)
      .then(url => {
        if (active) setPreviewUrl(url);
      })
      .catch(error => {
        console.error(`Could not load preview for ${file.name}:`, error);
        if (active) setPreviewUrl(undefined);
      });
    return () => {
      active = false;
    };
  }, [file, isImage, getFileDownloadUrl]);

  const getFileExtension = (filename: string): string => {
    const parts = filename.split('.');
    if (parts.length > 1) {
      const ext = parts[parts.length - 1].toUpperCase();
      return ext.length <= 5 ? ext : ext.slice(0, 4);
    }
    return '';
  };

  const getFileThumbnailStyle = () => {
    const ext = getFileExtension(file.name);
    switch (file.category) {
      case 'pdf':
        return {
          bg: 'bg-gradient-to-br from-rose-50 via-rose-100/60 to-red-100/40 dark:from-rose-950/40 dark:via-rose-900/30 dark:to-slate-900 border border-rose-200/60 dark:border-rose-800/40',
          iconBg: 'bg-rose-500 text-white',
          icon: <FileText className="w-7 h-7" />,
          badge: 'bg-rose-500/10 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300',
          label: ext || 'PDF'
        };
      case 'spreadsheet':
        return {
          bg: 'bg-gradient-to-br from-emerald-50 via-teal-100/60 to-emerald-100/40 dark:from-emerald-950/40 dark:via-emerald-900/30 dark:to-slate-900 border border-emerald-200/60 dark:border-emerald-800/40',
          iconBg: 'bg-emerald-500 text-white',
          icon: <FileSpreadsheet className="w-7 h-7" />,
          badge: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300',
          label: ext || 'XLSX'
        };
      case 'code':
        return {
          bg: 'bg-gradient-to-br from-sky-50 via-indigo-100/60 to-cyan-100/40 dark:from-sky-950/40 dark:via-sky-900/30 dark:to-slate-900 border border-sky-200/60 dark:border-sky-800/40',
          iconBg: 'bg-sky-500 text-white',
          icon: <FileCode className="w-7 h-7" />,
          badge: 'bg-sky-500/10 text-sky-600 dark:bg-sky-400/20 dark:text-sky-300',
          label: ext || 'CODE'
        };
      case 'archive':
        return {
          bg: 'bg-gradient-to-br from-amber-50 via-orange-100/60 to-yellow-100/40 dark:from-amber-950/40 dark:via-amber-900/30 dark:to-slate-900 border border-amber-200/60 dark:border-amber-800/40',
          iconBg: 'bg-amber-500 text-white',
          icon: <Archive className="w-7 h-7" />,
          badge: 'bg-amber-500/10 text-amber-600 dark:bg-amber-400/20 dark:text-amber-300',
          label: ext || 'ZIP'
        };
      case 'video':
        return {
          bg: 'bg-gradient-to-br from-orange-50 via-amber-100/60 to-red-100/40 dark:from-orange-950/40 dark:via-orange-900/30 dark:to-slate-900 border border-orange-200/60 dark:border-orange-800/40',
          iconBg: 'bg-orange-500 text-white',
          icon: <Video className="w-7 h-7" />,
          badge: 'bg-orange-500/10 text-orange-600 dark:bg-orange-400/20 dark:text-orange-300',
          label: ext || 'VIDEO'
        };
      case 'audio':
        return {
          bg: 'bg-gradient-to-br from-pink-50 via-purple-100/60 to-rose-100/40 dark:from-pink-950/40 dark:via-purple-900/30 dark:to-slate-900 border border-pink-200/60 dark:border-pink-800/40',
          iconBg: 'bg-pink-500 text-white',
          icon: <Music className="w-7 h-7" />,
          badge: 'bg-pink-500/10 text-pink-600 dark:bg-pink-400/20 dark:text-pink-300',
          label: ext || 'AUDIO'
        };
      case 'image':
        return {
          bg: 'bg-gradient-to-br from-violet-50 via-purple-100/60 to-indigo-100/40 dark:from-violet-950/40 dark:via-purple-900/30 dark:to-slate-900 border border-violet-200/60 dark:border-violet-800/40',
          iconBg: 'bg-violet-500 text-white',
          icon: <ImageIcon className="w-7 h-7" />,
          badge: 'bg-violet-500/10 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300',
          label: ext || 'IMG'
        };
      default: // Document, word, docx, etc.
        return {
          bg: 'bg-gradient-to-br from-blue-50 via-indigo-100/60 to-sky-100/40 dark:from-blue-950/40 dark:via-indigo-900/30 dark:to-slate-900 border border-blue-200/60 dark:border-blue-800/40',
          iconBg: 'bg-blue-600 text-white',
          icon: <FileText className="w-7 h-7" />,
          badge: 'bg-blue-600/10 text-blue-600 dark:bg-blue-400/20 dark:text-blue-300',
          label: ext || 'DOC'
        };
    }
  };

  const getFileIcon = () => {
    switch (file.category) {
      case 'image':
        return <ImageIcon className="w-5 h-5 text-violet-500" />;
      case 'video':
        return <Video className="w-5 h-5 text-orange-500" />;
      case 'audio':
        return <Music className="w-5 h-5 text-pink-500" />;
      case 'pdf':
        return <FileText className="w-5 h-5 text-rose-500" />;
      case 'spreadsheet':
        return <FileSpreadsheet className="w-5 h-5 text-emerald-500" />;
      case 'code':
        return <FileCode className="w-5 h-5 text-sky-500" />;
      case 'archive':
        return <Archive className="w-5 h-5 text-amber-500" />;
      default:
        return <File className="w-5 h-5 text-blue-500" />;
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (renameCancelled.current) {
      renameCancelled.current = false;
      return;
    }
    if (renameSubmitted.current) return;
    renameSubmitted.current = true;
    if (newName.trim() && newName !== file.name) {
      try {
        await renameFile(file.id, newName.trim());
        showSuccess('File renamed successfully.');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not rename this file.';
        window.alert(`Rename failed: ${message}`);
        renameSubmitted.current = false;
        return;
      }
    }
    setIsRenaming(false);
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    setSelectedFileForPreview(file);
  };

  const runFileAction = async (action: () => Promise<void>, label: string, successMessage: string) => {
    try {
      await action();
      showSuccess(successMessage);
    } catch (error) {
      const message = error instanceof Error ? error.message : `Could not ${label}.`;
      const errorCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String(error.code)
          : '';
      if (errorCode === 'permission-denied' || message.includes('Missing or insufficient permissions')) {
        const signedInUid = currentUser?.uid || '';
        const ownerMatches = signedInUid === file.ownerId;
        console.error('Firestore file update denied', {
          projectId: db.app.options.projectId,
          fileId: file.id,
          signedInUid,
          fileOwnerId: file.ownerId,
          ownerMatches,
          error
        });
        window.alert(
          `${label} failed: Firestore denied the update.\n` +
          `Project: ${db.app.options.projectId || 'unknown'}\n` +
          `Signed-in user matches file owner: ${ownerMatches ? 'yes' : 'no'}\n` +
          `Check that the file is in this project and the published Firestore rules allow its owner to update it.`
        );
        return;
      }
      window.alert(`${label} failed: ${message}`);
    }
  };

  const handleDownload = async () => {
    try {
      const url = await getFileDownloadUrl(file, false);
      if (!url) throw new Error('No download URL is available.');
      await triggerBrowserDownload(url, file.name);
      showSuccess(`Downloaded "${file.name}" to your device.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not download this file.';
      window.alert(`Download failed: ${message}`);
    }
  };

  if (viewMode === 'list') {
    return (
      <div
        onClick={() => {
          if (selectionMode && onToggleSelect) {
            onToggleSelect(file);
          } else {
            setSelectedFileForPreview(file);
          }
        }}
        onKeyDown={handleCardKeyDown}
        role="button"
        tabIndex={0}
        aria-label={`Open ${file.name}`}
        className={`flex items-center justify-between p-3.5 bg-white dark:bg-slate-900 border rounded-2xl transition-all cursor-pointer group ${
          isSelected
            ? 'border-blue-600 dark:border-blue-500 bg-blue-50/30 dark:bg-blue-950/20 shadow-xs ring-1 ring-blue-500/30'
            : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-xs'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {onToggleSelect && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(file);
              }}
              aria-label={isSelected ? `Deselect ${file.name}` : `Select ${file.name}`}
              className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                isSelected
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'border-slate-300 dark:border-slate-600 hover:border-blue-500 bg-white dark:bg-slate-800'
              }`}
            >
              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </button>
          )}
          {isImage && previewUrl ? (
            <img
              src={previewUrl}
              alt={file.name}
              loading="lazy"
              onError={() => setPreviewUrl(undefined)}
              className="w-10 h-10 rounded-xl object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
            />
          ) : (
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 shrink-0">
              {getFileIcon()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
              {file.name}
            </h4>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>{formatBytes(file.size)}</span>
              <span>•</span>
              <span>{formatDate(file.updatedAt)}</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 shrink-0 ml-4" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => void runFileAction(
              () => toggleStar(file.id, file.isStarred),
              'update star',
              file.isStarred ? 'Removed from starred files.' : 'Added to starred files.'
            )}
            className={`p-1.5 rounded-lg transition-colors ${
              file.isStarred ? 'text-amber-500' : 'text-slate-300 hover:text-amber-500'
            }`}
          >
            <Star className="w-4 h-4 fill-current" />
          </button>
          <button
            onClick={() => setSelectedFileForAI(file)}
            title="Ask AI"
            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Bot className="w-4 h-4" />
          </button>
          <button
            onClick={() => onShare(file)}
            title="Share"
            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => void runFileAction(
              () => trashFile(file.id),
              'move file to trash',
              'File moved to Trash.'
            )}
            title="Move to trash"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Grid view card
  return (
    <div
      onClick={() => {
        if (selectionMode && onToggleSelect) {
          onToggleSelect(file);
        } else {
          setSelectedFileForPreview(file);
        }
      }}
      onKeyDown={handleCardKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Open ${file.name}`}
      className={`bg-white dark:bg-slate-900 border rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 transition-all duration-200 hover:shadow-md cursor-pointer group flex flex-col justify-between relative shadow-2xs ${
        isSelected
          ? 'border-blue-600 dark:border-blue-500 bg-blue-50/25 dark:bg-blue-950/20 ring-2 ring-blue-500/30'
          : 'border-slate-200/90 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500/80'
      }`}
    >
      {/* Top icons bar */}
      <div className="flex items-center justify-between gap-1 mb-2 sm:mb-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {onToggleSelect && (
            <button
              type="button"
              onClick={() => onToggleSelect(file)}
              aria-label={isSelected ? `Deselect ${file.name}` : `Select ${file.name}`}
              className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                isSelected
                  ? 'bg-blue-600 border-blue-600 text-white shadow-2xs'
                  : 'border-slate-300 dark:border-slate-600 hover:border-blue-500 bg-white dark:bg-slate-800'
              }`}
            >
              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </button>
          )}
          <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-800/80">
            {getFileIcon()}
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            onClick={() => void runFileAction(
              () => toggleStar(file.id, file.isStarred),
              'update star',
              file.isStarred ? 'Removed from starred files.' : 'Added to starred files.'
            )}
            aria-label="Star file"
            className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl transition-colors ${
              file.isStarred ? 'text-amber-500' : 'text-slate-300 hover:text-amber-500'
            }`}
          >
            <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
          </button>

          <button
            onClick={() => setSelectedFileForAI(file)}
            title="AI Insights"
            className="p-1 sm:p-1.5 rounded-lg sm:rounded-xl text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
          >
            <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="relative">
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-1 sm:p-1.5 rounded-lg sm:rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <MoreVertical className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            {isMenuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setIsMenuOpen(false)} />
                <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl rounded-2xl py-1.5 z-30 text-xs animate-in fade-in">
                  <button
                    onClick={() => {
                      setIsMenuOpen(false);
                      setNewName(file.name);
                      renameSubmitted.current = false;
                      renameCancelled.current = false;
                      setIsRenaming(true);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Rename</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsMenuOpen(false);
                      onShare(file);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                  {onMove && (
                    <button
                      onClick={() => {
                        setIsMenuOpen(false);
                        onMove(file);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                      <span>Move to folder</span>
                    </button>
                  )}
                  {(file.downloadUrl || file.storagePath || file.storageProvider === 'supabase') && (
                    <button
                      onClick={() => void handleDownload()}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setIsMenuOpen(false);
                      void runFileAction(() => trashFile(file.id), 'move file to trash', 'File moved to Trash.');
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Move to Trash</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Middle preview thumbnail: Image preview OR rich file visual badge */}
      {isImage && previewUrl ? (
        <div className="w-full h-24 sm:h-28 rounded-xl sm:rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 mb-2.5 sm:mb-3 relative group-hover:opacity-95 transition-opacity">
          <img
            src={previewUrl}
            alt={file.name}
            loading="lazy"
            onError={() => setPreviewUrl(undefined)}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        (() => {
          const style = getFileThumbnailStyle();
          return (
            <div className={`w-full h-24 sm:h-28 rounded-xl sm:rounded-2xl mb-2.5 sm:mb-3 flex flex-col items-center justify-center relative overflow-hidden transition-all group-hover:scale-[1.02] duration-200 ${style.bg}`}>
              {/* Large Icon */}
              <div className={`p-2 sm:p-2.5 rounded-xl sm:rounded-2xl shadow-sm mb-1 sm:mb-1.5 ${style.iconBg} flex items-center justify-center`}>
                {style.icon}
              </div>

              {/* Format Badge */}
              <span className={`text-[9px] sm:text-[10px] font-extrabold tracking-wider px-1.5 sm:px-2 py-0.5 rounded-md uppercase font-mono ${style.badge}`}>
                {style.label}
              </span>
            </div>
          );
        })()
      )}

      {/* File name & renaming */}
      <div className="mt-0.5 sm:mt-1">
        {isRenaming ? (
          <form onSubmit={handleRenameSubmit} onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onBlur={handleRenameSubmit}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  renameCancelled.current = true;
                  setNewName(file.name);
                  setIsRenaming(false);
                }
              }}
              autoFocus
              className="w-full px-2 py-1 text-xs font-semibold rounded-lg border border-blue-500 bg-blue-50/50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            />
          </form>
        ) : (
          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
            {file.name}
          </h4>
        )}
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-700 dark:text-slate-300 font-bold mt-1">
          <span>{formatBytes(file.size)}</span>
          <span>{formatDate(file.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
};
