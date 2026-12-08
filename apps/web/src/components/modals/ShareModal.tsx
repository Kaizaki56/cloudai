import React, { useState } from 'react';
import { X, Share2, Copy, Check, Lock } from 'lucide-react';
import { useFiles } from '@/context/FileContext';
import { FileItem } from '@cloudmind/shared';
import { useNotifications } from '@/context/NotificationContext';

interface ShareModalProps {
  file: FileItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ file, isOpen, onClose }) => {
  const { shareFile } = useFiles();
  const { showSuccess, showShare, showError } = useNotifications();
  const [targetEmail, setTargetEmail] = useState('');
  const [permission, setPermission] = useState<'viewer' | 'editor'>('viewer');
  const [isCopied, setIsCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !file) return null;

  const shareableUrl = `${window.location.origin}/preview/${file.id}`;

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = targetEmail.trim();
    if (!email) return;

    setIsSubmitting(true);
    try {
      await shareFile(file.id, email, permission);
      setTargetEmail('');
      showShare(
        `"${file.name}" was shared with ${email} (${permission === 'editor' ? 'Editor' : 'Viewer'} access).`,
        {
          title: 'File Shared Successfully',
          action: {
            label: 'Copy Link',
            onClick: () => {
              void navigator.clipboard.writeText(shareableUrl);
            }
          }
        }
      );
      onClose();
    } catch (err: any) {
      showError(err?.message || 'Sharing failed. Please check the email and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setIsCopied(true);
      showSuccess(`Direct link for "${file.name}" copied to clipboard!`, {
        title: 'Share Link Copied'
      });
      setTimeout(() => setIsCopied(false), 2500);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Clipboard access was denied.';
      showError(`Could not copy the link: ${message}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              Share "{file.name}"
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Email input form */}
          <form onSubmit={handleShare} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Invite by Email
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={targetEmail}
                onChange={(e) => setTargetEmail(e.target.value)}
                placeholder="colleague@cloudmind.ai"
                className="flex-1 px-4 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500/30"
              />
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as 'viewer' | 'editor')}
                className="px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
              <button
                type="submit"
                disabled={isSubmitting || !targetEmail.trim()}
                className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-xs shrink-0"
              >
                {isSubmitting ? 'Sharing...' : 'Share'}
              </button>
            </div>
          </form>

          {/* Shareable Link Box */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Shareable Link
            </label>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 gap-3">
              <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {shareableUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors shrink-0 shadow-2xs"
              >
                {isCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Access permissions summary */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>Only authorized users with registered accounts or granted permissions can access.</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
