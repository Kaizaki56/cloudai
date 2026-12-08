import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { FileCard } from '@/components/files/FileCard';
import { ShareModal } from '@/components/modals/ShareModal';
import { FileItem } from '@cloudmind/shared';

export const StarredPage: React.FC = () => {
  const { files } = useFiles();
  const [sharingFile, setSharingFile] = useState<FileItem | null>(null);

  const starredFiles = files.filter(f => !f.isDeleted && f.isStarred);

  return (
    <div className="space-y-6 animate-in fade-in pb-12">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center">
          <Star className="w-5 h-5 fill-current" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
            Starred Files
          </h2>
          <p className="text-xs text-slate-500">
            Quick access to your most important documents and shortcuts
          </p>
        </div>
      </div>

      {starredFiles.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
          No starred files yet. Click the star icon on any file to bookmark it here!
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {starredFiles.map((file) => (
            <FileCard key={file.id} file={file} onShare={(f) => setSharingFile(f)} />
          ))}
        </div>
      )}

      <ShareModal
        file={sharingFile}
        isOpen={Boolean(sharingFile)}
        onClose={() => setSharingFile(null)}
      />
    </div>
  );
};
