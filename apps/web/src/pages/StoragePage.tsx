import React from 'react';
import {
  HardDrive,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  FolderArchive,
  AlertTriangle,
  Sparkles,
  Trash2
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFiles } from '@/context/FileContext';
import { formatBytes, getStorageUsage } from '@cloudmind/shared';
import { useNotifications } from '@/context/NotificationContext';

export const StoragePage: React.FC = () => {
  const { userProfile } = useAuth();
  const { files, deleteFilePermanently } = useFiles();
  const { showSuccess } = useNotifications();

  const trashedFiles = files.filter(f => f.isDeleted);
  const activeFiles = files.filter(f => !f.isDeleted);

  // Only count non-deleted files towards used storage (matches sidebar + dashboard)
  const computedUsed = activeFiles.reduce((total, file) => total + file.size, 0);
  const used = computedUsed > 0 ? computedUsed : (userProfile?.storageUsed ?? 0);
  const quota = userProfile?.storageQuota || 5 * 1024 * 1024 * 1024;
  const storage = getStorageUsage(used, quota);
  const remaining = storage.remaining;
  const percentage = storage.displayPercentage;

  const stats = [
    {
      category: 'Documents & PDFs',
      icon: FileText,
      color: 'bg-blue-500 text-blue-500',
      bytes: activeFiles.filter(f => ['pdf', 'document', 'spreadsheet', 'presentation'].includes(f.category)).reduce((acc, f) => acc + f.size, 0)
    },
    {
      category: 'Images & Photos',
      icon: ImageIcon,
      color: 'bg-violet-500 text-violet-500',
      bytes: activeFiles.filter(f => f.category === 'image').reduce((acc, f) => acc + f.size, 0)
    },
    {
      category: 'Videos & Audio',
      icon: Film,
      color: 'bg-amber-500 text-amber-500',
      bytes: activeFiles.filter(f => ['video', 'audio'].includes(f.category)).reduce((acc, f) => acc + f.size, 0)
    },
    {
      category: 'Archives & Other',
      icon: FolderArchive,
      color: 'bg-emerald-500 text-emerald-500',
      bytes: activeFiles.filter(f => !['pdf', 'document', 'spreadsheet', 'presentation', 'image', 'video', 'audio'].includes(f.category)).reduce((acc, f) => acc + f.size, 0)
    },
  ];

  const handleEmptyTrash = async () => {
    if (confirm('Permanently delete all files in Trash to recover storage space?')) {
      try {
        for (const file of trashedFiles) {
          await deleteFilePermanently(file.id);
        }
        showSuccess(`${trashedFiles.length} item${trashedFiles.length === 1 ? '' : 's'} permanently deleted.`);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not empty the trash.';
        window.alert(`Delete failed: ${message}`);
      }
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in pb-12 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
          <HardDrive className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
            Storage Management
          </h2>
          <p className="text-xs text-slate-500">
            Monitor your cloud quota and breakdown across file formats
          </p>
        </div>
      </div>

      {/* Near Quota Warning Banner */}
      {storage.numericPercentage >= 80 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              Storage quota alert ({percentage} full)
            </h4>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              You are approaching your 5GB storage limit. Clean up items from Trash or upgrade your quota to avoid upload disruptions.
            </p>
          </div>
        </div>
      )}

      {/* Main Storage Bar Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Cloud Vault Usage
              </span>
              <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-100/80 dark:border-blue-900/40">
                {storage.displayPercentage} Used
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
                {formatBytes(used)}
              </span>
              <span className="text-sm text-slate-400 font-medium">
                of {formatBytes(quota)} total
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:text-right">
            <span className="px-3.5 py-2 rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 font-bold text-xs border border-emerald-200/70 dark:border-emerald-900/40">
              {formatBytes(remaining)} Free Space
            </span>
          </div>
        </div>

        {/* Proportional Multi-segment Storage Bar */}
        <div className="w-full h-4 sm:h-5 rounded-full bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200/60 dark:border-slate-700/60 overflow-hidden flex shadow-inner">
          {used === 0 ? (
            <div className="w-full h-full rounded-full bg-transparent" />
          ) : (
            <div
              className="h-full rounded-full overflow-hidden flex transition-all duration-500 shadow-xs"
              style={{ width: `${storage.visualPercentage}%` }}
            >
              {stats.map((item, idx) => {
                if (item.bytes <= 0) return null;
                const pctOfUsed = (item.bytes / used) * 100;
                return (
                  <div
                    key={idx}
                    className={`h-full ${item.color.split(' ')[0]} transition-all duration-300`}
                    style={{ width: `${pctOfUsed}%` }}
                    title={`${item.category}: ${formatBytes(item.bytes)} (${((item.bytes / quota) * 100).toFixed(2)}% of total)`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Legend / Category Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          {stats.map((item, idx) => {
            const Icon = item.icon;
            const pctOfUsed = used > 0 ? (item.bytes / used) * 100 : 0;
            const pctOfQuota = (item.bytes / quota) * 100;
            return (
              <div
                key={idx}
                className="flex items-center justify-between p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl bg-white dark:bg-slate-700 shadow-2xs ${item.color.split(' ')[1]}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                      {item.category}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium">
                      {item.bytes > 0 ? `${pctOfUsed.toFixed(0)}% of stored files` : 'No files'}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">
                    {formatBytes(item.bytes)}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {item.bytes > 0 ? (pctOfQuota < 0.1 ? '< 0.1% quota' : `${pctOfQuota.toFixed(1)}% quota`) : '0%'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trash Cleanup Section */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Reclaim Storage from Trash
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            You have {trashedFiles.length} item(s) in trash occupying space.
          </p>
        </div>
        <button
          onClick={handleEmptyTrash}
          disabled={trashedFiles.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors shrink-0"
        >
          <Trash2 className="w-4 h-4" />
          <span>Empty Trash</span>
        </button>
      </div>
    </div>
  );
};
