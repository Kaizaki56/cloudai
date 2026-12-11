import React from 'react';
import { Trash2, RotateCcw, AlertTriangle, FileText, Folder } from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { formatBytes, formatDate } from '@cloudmind/shared';
import { useNotifications } from '@/context/NotificationContext';

export const TrashPage: React.FC = () => {
  const {
    files,
    folders,
    restoreFile,
    deleteFilePermanently,
    restoreFolder,
    deleteFolderPermanently
  } = useFiles();
  const { showSuccess } = useNotifications();
  const trashedFiles = files.filter(f => f.isDeleted);
  const trashedFolders = folders.filter(folder => folder.isDeleted);
  const hasTrashedItems = trashedFiles.length > 0 || trashedFolders.length > 0;

  const handleEmptyTrash = async () => {
    if (confirm('Are you sure you want to permanently delete all items in trash? This action cannot be reversed.')) {
      try {
        for (const file of trashedFiles) {
          await deleteFilePermanently(file.id);
        }
        for (const folder of trashedFolders) {
          await deleteFolderPermanently(folder.id);
        }
        const deletedCount = trashedFiles.length + trashedFolders.length;
        showSuccess(`${deletedCount} item${deletedCount === 1 ? '' : 's'} permanently deleted.`);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not empty the trash.';
        window.alert(`Delete failed: ${message}`);
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
              Trash
            </h2>
            <p className="text-xs text-slate-500">
              Items here are retained and can be restored or permanently removed
            </p>
          </div>
        </div>

        {hasTrashedItems && (
          <button
            onClick={handleEmptyTrash}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Empty Trash</span>
          </button>
        )}
      </div>

      {!hasTrashedItems ? (
        <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center mb-3">
            <Trash2 className="w-7 h-7" />
          </div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Trash is empty
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            Deleted files will appear here before being permanently removed from your storage quota.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
        {trashedFiles.length > 0 && <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[500px]">
            <thead className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="px-6 py-3.5">File Name</th>
                <th className="px-6 py-3.5">Size</th>
                <th className="px-6 py-3.5">Category</th>
                <th className="px-6 py-3.5">Date Trashed</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {trashedFiles.map((file) => (
                <tr key={file.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-slate-400" />
                    <span>{file.name}</span>
                  </td>
                  <td className="px-6 py-4 text-slate-500">{formatBytes(file.size)}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {file.category}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-400">{formatDate(file.deletedAt || file.updatedAt)}</td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => {
                          void restoreFile(file.id)
                            .then(() => showSuccess('File restored successfully.'))
                            .catch((error: unknown) => {
                              const message = error instanceof Error ? error.message : 'Could not restore this file.';
                              window.alert(`Restore failed: ${message}`);
                            });
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-medium"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore</span>
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Permanently delete ${file.name}?`)) {
                            void deleteFilePermanently(file.id)
                              .then(() => showSuccess('File permanently deleted.'))
                              .catch((error: unknown) => {
                                const message = error instanceof Error ? error.message : 'Could not delete this file.';
                                window.alert(`Delete failed: ${message}`);
                              });
                          }
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Forever</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>}
        {trashedFolders.length > 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[400px]">
              <thead className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="px-6 py-3.5">Folder Name</th>
                  <th className="px-6 py-3.5">Date Trashed</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {trashedFolders.map((folder) => (
                  <tr key={folder.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200">
                      <span className="inline-flex items-center gap-2.5">
                        <Folder className="w-4 h-4 text-slate-400" />
                        {folder.name}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {formatDate(folder.deletedAt || folder.updatedAt)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            void restoreFolder(folder.id)
                              .then(() => showSuccess('Folder restored successfully.'))
                              .catch((error: unknown) => {
                                const message = error instanceof Error ? error.message : 'Could not restore this folder.';
                                window.alert(`Restore failed: ${message}`);
                              });
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-medium"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Permanently delete ${folder.name}?`)) {
                              void deleteFolderPermanently(folder.id)
                                .then(() => showSuccess('Folder permanently deleted.'))
                                .catch((error: unknown) => {
                                  const message = error instanceof Error ? error.message : 'Could not delete this folder.';
                                  window.alert(`Delete failed: ${message}`);
                                });
                            }
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Forever</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    )}
  </div>
);
};
