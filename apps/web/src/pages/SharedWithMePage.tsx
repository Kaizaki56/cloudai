import React from 'react';
import { Users, FileText, ShieldCheck } from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { formatDate } from '@cloudmind/shared';

export const SharedWithMePage: React.FC = () => {
  const { sharedFiles, openSharedFile } = useFiles();

  return (
    <div className="space-y-6 animate-in fade-in pb-12">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
            Shared With Me
          </h2>
          <p className="text-xs text-slate-500">
            Documents and folders other members have shared with your account
          </p>
        </div>
      </div>

      {sharedFiles.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-500 flex items-center justify-center mb-3">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            No shared items yet
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            When teammates share files with your email address, they will appear securely here.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[540px]">
            <thead className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="px-6 py-3.5">Name</th>
                <th className="px-6 py-3.5">Shared By</th>
                <th className="px-6 py-3.5">Permission</th>
                <th className="px-6 py-3.5">Date Shared</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sharedFiles.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-850/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-blue-500" />
                    <span>{item.fileName}</span>
                  </td>
                  <td className="px-6 py-4 text-slate-500">{item.ownerEmail}</td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300">
                      <ShieldCheck className="w-3 h-3" />
                      {item.permission}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-400">{formatDate(item.createdAt)}</td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => void openSharedFile(item.fileId)}
                      className="px-3 py-1 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 font-medium"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};
