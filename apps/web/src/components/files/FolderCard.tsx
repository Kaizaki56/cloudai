import React, { useRef, useState } from 'react';
import { Folder, MoreVertical, Edit2, Trash2 } from 'lucide-react';
import { FolderItem } from '@cloudmind/shared';
import { useFiles } from '@/context/FileContext';
import { useNotifications } from '@/context/NotificationContext';

interface FolderCardProps {
  folder: FolderItem;
  onClick: () => void;
}

export const FolderCard: React.FC<FolderCardProps> = ({ folder, onClick }) => {
  const { renameFolder, trashFolder } = useFiles();
  const { showSuccess } = useNotifications();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(folder.name);
  const renameSubmitted = useRef(false);
  const renameCancelled = useRef(false);

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (renameCancelled.current) {
      renameCancelled.current = false;
      return;
    }
    if (renameSubmitted.current) return;
    renameSubmitted.current = true;
    if (newName.trim() && newName !== folder.name) {
      try {
        await renameFolder(folder.id, newName.trim());
        showSuccess('Folder renamed successfully.');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not rename this folder.';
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
    onClick();
  };

  const handleTrashFolder = async () => {
    if (!window.confirm(`Move the empty folder "${folder.name}" to Trash?`)) return;
    try {
      await trashFolder(folder.id);
      showSuccess('Folder moved to Trash.');
      setIsMenuOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not move this folder to Trash.';
      window.alert(`Delete failed: ${message}`);
    }
  };

  return (
    <div
      onClick={onClick}
      onKeyDown={handleCardKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Open folder ${folder.name}`}
      className="p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/80 hover:shadow-xs transition-all cursor-pointer group flex items-center justify-between shadow-2xs"
    >
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <Folder className="w-4 h-4 sm:w-5 sm:h-5 fill-current opacity-85" />
        </div>
        <div className="min-w-0 flex-1">
          {isRenaming ? (
            <form
              onSubmit={handleRenameSubmit}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  renameCancelled.current = true;
                  setNewName(folder.name);
                  setIsRenaming(false);
                }
              }}
            >
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onBlur={handleRenameSubmit}
                autoFocus
                className="w-full px-2 py-1 text-xs font-semibold rounded-lg border border-indigo-500 bg-indigo-50/50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              />
            </form>
          ) : (
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
              {folder.name}
            </h4>
          )}
          <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 dark:text-slate-300">Folder</span>
        </div>
      </div>

      <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {isMenuOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsMenuOpen(false)} />
            <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl rounded-2xl py-1 z-30 text-xs animate-in fade-in">
              <button
                onClick={() => {
                  setIsMenuOpen(false);
                  setNewName(folder.name);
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
                onClick={() => void handleTrashFolder()}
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
  );
};
