import React, { useState } from 'react';
import {
  HardDrive,
  FileText,
  Image as ImageIcon,
  Film,
  FolderArchive,
  ArrowUpRight,
  Sparkles,
  Star,
  Clock,
  UploadCloud
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFiles } from '@/context/FileContext';
import { FileCard } from '@/components/files/FileCard';
import { FolderCard } from '@/components/files/FolderCard';
import { ShareModal } from '@/components/modals/ShareModal';
import { formatBytes, getStorageUsage, FileItem } from '@cloudmind/shared';
import { useNavigate } from 'react-router-dom';

interface DashboardPageProps {
  onOpenUpload: () => void;
  onOpenAiSearch: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onOpenUpload, onOpenAiSearch }) => {
  const { userProfile } = useAuth();
  const { files, folders, setCurrentFolderId } = useFiles();
  const navigate = useNavigate();
  const [sharingFile, setSharingFile] = useState<FileItem | null>(null);

  const activeFiles = files.filter(f => !f.isDeleted);
  const activeFolders = folders.filter(f => !f.isDeleted && f.parentFolderId === null);
  const recentFiles = [...activeFiles].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  const starredFiles = activeFiles.filter(f => f.isStarred).slice(0, 4);

  // Storage calculation — only count non-deleted files (matches sidebar)
  const computedUsed = activeFiles.reduce((total, file) => total + file.size, 0);
  const used = computedUsed > 0 ? computedUsed : (userProfile?.storageUsed ?? 0);
  const quota = userProfile?.storageQuota || 5 * 1024 * 1024 * 1024;
  const storage = getStorageUsage(used, quota);
  const remaining = storage.remaining;

  // Category breakdown — only active files
  const stats = {
    documents: activeFiles.filter(f => ['pdf', 'document', 'spreadsheet', 'presentation'].includes(f.category)).reduce((acc, f) => acc + f.size, 0),
    images: activeFiles.filter(f => f.category === 'image').reduce((acc, f) => acc + f.size, 0),
    media: activeFiles.filter(f => ['video', 'audio'].includes(f.category)).reduce((acc, f) => acc + f.size, 0),
    other: activeFiles.filter(f => !['pdf', 'document', 'spreadsheet', 'presentation', 'image', 'video', 'audio'].includes(f.category)).reduce((acc, f) => acc + f.size, 0),
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in pb-12">
      {/* Welcome Banner */}
      <div className="relative rounded-2xl sm:rounded-3xl p-5 sm:p-8 bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600 text-white shadow-xl shadow-blue-500/10 overflow-hidden">
        <div className="relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-[11px] sm:text-xs font-semibold mb-2.5 sm:mb-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>AI-Powered Cloud Storage Platform</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {userProfile?.displayName || 'Explorer'}
          </h1>
          <p className="text-xs sm:text-sm text-blue-50/90 mt-1.5 sm:mt-2 leading-relaxed">
            Your personal digital safehouse with Gemini-powered document intelligence. Summarize documents, extract insights, and organize files effortlessly.
          </p>

          <div className="flex flex-wrap gap-2.5 sm:gap-3 mt-5 sm:mt-6">
            <button
              onClick={onOpenUpload}
              className="flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl sm:rounded-2xl bg-white text-blue-700 font-bold text-xs shadow-md hover:bg-blue-50 active:scale-95 transition-all"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Quick Upload</span>
            </button>
            <button
              onClick={onOpenAiSearch}
              className="flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl sm:rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs backdrop-blur-md transition-all"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Ask AI Search</span>
            </button>
          </div>
        </div>

        {/* Decorative backdrop shapes */}
        <div className="absolute -right-10 -bottom-10 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute right-24 top-4 w-40 h-40 rounded-full bg-indigo-400/20 blur-xl pointer-events-none" />
      </div>

      {/* Storage & Category Overview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Storage Card */}
        <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Storage Capacity
              </span>
              <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-100/80 dark:border-blue-900/40">
                {storage.displayPercentage} Used
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-3">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
                {formatBytes(used)}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                of {formatBytes(quota)}
              </span>
            </div>

            {/* Storage bar */}
            <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 p-0.5 overflow-hidden mb-3 border border-slate-200/50 dark:border-slate-700/50">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 transition-all duration-500 shadow-xs"
                style={{ width: `${storage.visualPercentage}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              <span className="font-semibold text-slate-700 dark:text-slate-300">{formatBytes(remaining)}</span> free space remaining.
            </p>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">
              5 GB Cloud Vault
            </span>
            <button
              onClick={() => navigate('/storage')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
            >
              <span>Manage Details</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Category breakdown stats */}
        <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-3 sm:mb-4">
            Storage by Category
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50">
              <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 flex items-center justify-center mb-2">
                <FileText className="w-4 h-4" />
              </div>
              <span className="text-xs text-slate-600 dark:text-slate-400 font-medium block">Documents</span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {formatBytes(stats.documents)}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-violet-50/70 dark:bg-violet-950/40 border border-violet-100 dark:border-violet-900/50">
              <div className="w-8 h-8 rounded-xl bg-violet-100 dark:bg-violet-900 text-violet-600 dark:text-violet-300 flex items-center justify-center mb-2">
                <ImageIcon className="w-4 h-4" />
              </div>
              <span className="text-xs text-slate-600 dark:text-slate-400 font-medium block">Images</span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {formatBytes(stats.images)}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50">
              <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900 text-amber-600 dark:text-amber-300 flex items-center justify-center mb-2">
                <Film className="w-4 h-4" />
              </div>
              <span className="text-xs text-slate-600 dark:text-slate-400 font-medium block">Media</span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {formatBytes(stats.media)}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-slate-100/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center mb-2">
                <FolderArchive className="w-4 h-4" />
              </div>
              <span className="text-xs text-slate-600 dark:text-slate-400 font-medium block">Other Files</span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {formatBytes(stats.other)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Folders Section */}
      {activeFolders.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              Folders
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {activeFolders.map((folder) => (
              <FolderCard
                key={folder.id}
                folder={folder}
                onClick={() => {
                  setCurrentFolderId(folder.id);
                  navigate('/files');
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recent Files Section */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              Recent Files
            </h3>
          </div>
        </div>
        {recentFiles.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
            No files uploaded yet. Click "Quick Upload" to get started!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
            {recentFiles.map((file) => (
              <FileCard key={file.id} file={file} onShare={(f) => setSharingFile(f)} />
            ))}
          </div>
        )}
      </section>

      {/* Starred Files Section */}
      {starredFiles.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500 fill-current" />
              <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                Starred
              </h3>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {starredFiles.map((file) => (
              <FileCard key={file.id} file={file} onShare={(f) => setSharingFile(f)} />
            ))}
          </div>
        </section>
      )}

      {/* Share Modal */}
      <ShareModal
        file={sharingFile}
        isOpen={Boolean(sharingFile)}
        onClose={() => setSharingFile(null)}
      />
    </div>
  );
};
