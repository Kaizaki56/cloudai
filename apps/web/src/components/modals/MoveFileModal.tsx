import React, { useEffect, useState } from 'react';
import { Folder, FolderOpen, X, ArrowRight } from 'lucide-react';
import { FileItem } from '@cloudmind/shared';
import { useFiles } from '@/context/FileContext';
import { useNotifications } from '@/context/NotificationContext';

interface MoveFileModalProps {
  file: FileItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export const MoveFileModal: React.FC<MoveFileModalProps> = ({ file, isOpen, onClose }) => {
  const { folders, moveFile } = useFiles();
  const { showSuccess, showError } = useNotifications();
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(file?.folderId ?? null);
  const [isMoving, setIsMoving] = useState(false);

  useEffect(() => {
    if (isOpen && file) {
      setSelectedFolderId(file.folderId ?? null);
    }
  }, [isOpen, file]);

  if (!isOpen || !file) return null;

  const activeFolders = folders.filter(f => !f.isDeleted);

  const handleMove = async () => {
    if (selectedFolderId === file.folderId) {
      onClose();
      return;
    }
    setIsMoving(true);
    try {
      await moveFile(file.id, selectedFolderId);
      const destName = selectedFolderId
        ? activeFolders.find(f => f.id === selectedFolderId)?.name || 'folder'
        : 'My Files (Root)';
      showSuccess(`Moved "${file.name}" to ${destName}.`);
      onClose();
    } catch (error) {
      showError(error instanceof Error ? error.message : 'Could not move file.');
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <FolderOpen className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              Move "{file.name}"
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 max-h-72 overflow-y-auto space-y-2">
          <button
            type="button"
            onClick={() => setSelectedFolderId(null)}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all ${
              selectedFolderId === null
                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FolderOpen className="w-4 h-4 text-blue-500" />
              My Files (Root)
            </span>
            {file.folderId === null && (
              <span className="text-[10px] font-bold uppercase text-slate-400">Current</span>
            )}
          </button>

          {activeFolders.map(folder => (
            <button
              key={folder.id}
              type="button"
              onClick={() => setSelectedFolderId(folder.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all ${
                selectedFolderId === folder.id
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Folder className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="truncate">{folder.name}</span>
              </span>
              {file.folderId === folder.id && (
                <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">Current</span>
              )}
            </button>
          ))}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleMove()}
            disabled={isMoving || selectedFolderId === file.folderId}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
          >
            <span>{isMoving ? 'Moving...' : 'Move Here'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
