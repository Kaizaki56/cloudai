import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  Clock,
  Star,
  Users,
  Trash2,
  Bot,
  HardDrive,
  Settings,
  Sparkles,
  Cloud,
  X
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFiles } from '@/context/FileContext';
import { formatBytes, getStorageUsage } from '@cloudmind/shared';

interface SidebarProps {
  isOpen: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onCloseMobile }) => {
  const { userProfile } = useAuth();
  const { files } = useFiles();

  const activeFiles = files.filter(f => !f.isDeleted);
  // Always compute from live files first; fall back to userProfile.storageUsed only when empty
  const computedUsed = activeFiles.reduce((total, file) => total + file.size, 0);
  const used = computedUsed > 0 ? computedUsed : (userProfile?.storageUsed ?? 0);
  const quota = userProfile?.storageQuota || 5 * 1024 * 1024 * 1024;
  const storage = getStorageUsage(used, quota);
  const percentage = storage.displayPercentage;

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'My Files', path: '/files', icon: FolderOpen },
    { name: 'Recent', path: '/recent', icon: Clock },
    { name: 'Starred', path: '/starred', icon: Star },
    { name: 'Shared With Me', path: '/shared', icon: Users },
    { name: 'Trash', path: '/trash', icon: Trash2 },
    { name: 'AI Assistant', path: '/ai-assistant', icon: Bot, badge: 'AI' },
    { name: 'Storage', path: '/storage', icon: HardDrive },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden transition-opacity"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-72 sm:w-64 border-r border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl md:shadow-none flex flex-col transition-transform duration-300 ease-in-out md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo and Brand */}
        <div className="h-16 flex items-center justify-between px-5 sm:px-6 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 bg-clip-text text-transparent">
                CloudMind AI
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold tracking-wider uppercase">
                Intelligent Cloud
              </span>
            </div>
          </div>

          {/* Mobile drawer close button */}
          <button
            onClick={onCloseMobile}
            aria-label="Close menu"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 md:hidden transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-3 sm:py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400 group-hover:text-blue-600" />
                  <span>{item.name}</span>
                </div>
                {item.badge && (
                  <span className="px-2 py-0.5 text-[10px] font-bold tracking-wide rounded-md bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-xs">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Storage Widget */}
        <div className="p-4 m-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Storage
            </span>
            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100/70 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300">
              {percentage}
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2.5 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden mb-2 p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                storage.numericPercentage > 85 ? 'bg-amber-500' : 'bg-gradient-to-r from-blue-600 to-indigo-500'
              }`}
              style={{ width: `${storage.visualPercentage}%` }}
            />
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 font-medium mb-3 flex items-center justify-between">
            <span>
              <span className="font-bold text-slate-800 dark:text-slate-100">{formatBytes(used)}</span> used
            </span>
            <span className="text-[11px] text-slate-400">
              of {formatBytes(quota)}
            </span>
          </div>

          <NavLink
            to="/storage"
            onClick={onCloseMobile}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            Manage Quota
          </NavLink>
        </div>
      </aside>
    </>
  );
};
