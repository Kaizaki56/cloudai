import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Sparkles,
  Upload,
  Plus,
  Bell,
  Sun,
  Moon,
  FolderPlus,
  LogOut,
  Menu,
  ChevronDown,
  Check,
  X,
  CheckCheck,
  Share2,
  FileText,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useFiles } from '@/context/FileContext';
import { useNotifications } from '@/context/NotificationContext';

const formatRelativeTime = (timestamp: number): string => {
  if (!timestamp) return 'Just now';
  const diffMs = Date.now() - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

interface NavbarProps {
  onToggleSidebar: () => void;
  onOpenUpload: () => void;
  onOpenCreateFolder: () => void;
  onOpenAiSearch: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  onOpenUpload,
  onOpenCreateFolder,
  onOpenAiSearch
}) => {
  const { userProfile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    searchQuery,
    setSearchQuery,
    files,
    folders,
    inAppNotifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearNotification,
    openSharedFile
  } = useFiles();
  const { showSuccess } = useNotifications();
  const navigate = useNavigate();

  const [isUploadMenuOpen, setIsUploadMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-16 w-full border-b border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-4">
      {/* Left: Mobile hamburger & Search input */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-2xl">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle menu"
          className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 md:hidden shrink-0 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Search Bar */}
        <div className="relative w-full">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-600 dark:text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (window.location.pathname !== '/files') {
                navigate('/files');
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                navigate('/files');
                const q = searchQuery.trim().toLowerCase();
                if (q) {
                  const matchingFiles = files.filter(f => !f.isDeleted && (
                    f.name.toLowerCase().includes(q) ||
                    (f.aiTags && f.aiTags.some(t => t.toLowerCase().includes(q))) ||
                    (f.aiSummary && f.aiSummary.toLowerCase().includes(q))
                  )).length;
                  const matchingFolders = folders.filter(f => !f.isDeleted && f.name.toLowerCase().includes(q)).length;
                  const total = matchingFiles + matchingFolders;
                  showSuccess(`Search complete: ${total} result${total === 1 ? '' : 's'} found for "${searchQuery.trim()}".`);
                }
              }
            }}
            placeholder="Search files..."
            className="w-full pl-9 pr-14 sm:pr-24 py-2 rounded-xl text-xs sm:text-sm bg-slate-100 dark:bg-slate-800/80 text-slate-950 dark:text-slate-100 placeholder-slate-600 dark:placeholder-slate-400 font-semibold focus:outline-hidden focus:ring-2 focus:ring-blue-500/30 focus:bg-white dark:focus:bg-slate-800 border border-transparent focus:border-blue-500/50 transition-all"
          />
          {/* Quick AI search trigger button */}
          <button
            onClick={onOpenAiSearch}
            title="Ask AI to find documents"
            className="absolute inset-y-1.5 right-1.5 px-2 sm:px-2.5 rounded-lg bg-gradient-to-r from-blue-500/10 to-indigo-500/10 hover:from-blue-500/20 hover:to-indigo-500/20 text-blue-600 dark:text-blue-400 text-xs font-semibold flex items-center gap-1 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Search</span>
            <span className="sm:hidden text-[10px] font-bold">AI</span>
          </button>
        </div>
      </div>

      {/* Right Action Controls */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* New / Upload Action Button */}
        <div className="relative">
          <button
            onClick={() => setIsUploadMenuOpen(!isUploadMenuOpen)}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-500/20 active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-80" />
          </button>

          {/* Upload Dropdown */}
          {isUploadMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setIsUploadMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-40 text-sm animate-in fade-in zoom-in-95">
                <button
                  onClick={() => {
                    setIsUploadMenuOpen(false);
                    onOpenUpload();
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
                >
                  <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Upload Files</span>
                </button>
                <button
                  onClick={() => {
                    setIsUploadMenuOpen(false);
                    onOpenCreateFolder();
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
                >
                  <FolderPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>New Folder</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Theme Switcher */}
        <button
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          aria-pressed={theme === 'dark'}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          className="flex items-center justify-center w-9 h-9 sm:w-auto sm:px-3 sm:py-2 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-all shrink-0"
        >
          {theme === 'light' ? (
            <Moon className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
          ) : (
            <Sun className="w-4 h-4 text-amber-400" />
          )}
          <span className="hidden lg:inline text-xs font-semibold sm:ml-1.5">
            {theme === 'light' ? 'Dark' : 'Light'}
          </span>
        </button>

        {/* Notifications Icon with Unread Badge */}
        <div className="relative">
          <button
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            aria-label="View notifications"
            aria-haspopup="dialog"
            aria-expanded={isNotificationsOpen}
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors relative shrink-0"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <>
                <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-extrabold text-white ring-2 ring-white dark:ring-slate-900 shadow-xs">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
                <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-blue-500 animate-ping opacity-75 pointer-events-none" />
              </>
            )}
          </button>

          {isNotificationsOpen && (
            <>
              {/* Backdrop: dim background on phone screens for focus */}
              <div
                className="fixed inset-0 z-40 bg-black/40 backdrop-blur-2xs sm:bg-transparent sm:backdrop-blur-none cursor-default transition-opacity"
                onClick={() => setIsNotificationsOpen(false)}
              />
              <div
                role="dialog"
                aria-label="Notifications"
                className="fixed inset-x-3 top-18 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-3 sm:w-[26rem] max-h-[82vh] sm:max-h-none rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl z-50 text-sm animate-in fade-in zoom-in-95 overflow-hidden flex flex-col"
              >
                {/* Header */}
                <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/50">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-100/80 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-2xs">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">Notifications</h4>
                        {unreadNotificationsCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-bold text-[10px] tracking-wide shadow-xs">
                            {unreadNotificationsCount} new
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[10px]">
                            All read
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Workspace updates & shared files</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsAsRead()}
                        title="Mark all as read"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 active:scale-95 transition-all"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Mark all read</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsNotificationsOpen(false)}
                      aria-label="Close notifications"
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Notification Items List with comfortable mobile card spacing */}
                <div className="max-h-[60vh] sm:max-h-[26rem] overflow-y-auto p-2.5 sm:p-3 space-y-2.5">
                  {inAppNotifications.length === 0 ? (
                    <div className="p-8 text-center flex flex-col items-center justify-center">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-2.5">
                        <Bell className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">No notifications yet</p>
                      <p className="text-xs text-slate-500 max-w-xs mt-1">
                        When teammates share files with you or workspace activity occurs, you'll be notified here.
                      </p>
                    </div>
                  ) : (
                    inAppNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        className={`p-3.5 sm:p-4 rounded-2xl transition-all flex items-start gap-3.5 relative group border ${
                          notif.read
                            ? 'bg-white dark:bg-slate-850/50 border-slate-200/70 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            : 'bg-blue-50/60 dark:bg-blue-950/25 border-blue-200/80 dark:border-blue-900/60 shadow-xs hover:bg-blue-50 dark:hover:bg-blue-950/40'
                        }`}
                      >
                        {/* Icon */}
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 shadow-2xs ${
                            notif.type === 'share'
                              ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400'
                              : 'bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {notif.type === 'share' ? (
                            <Share2 className="w-4 h-4" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-2 mb-1.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {notif.title}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                              {formatRelativeTime(notif.createdAt)}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium break-words">
                            {notif.message}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-2.5">
                            {notif.permission && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                <ShieldCheck className="w-3 h-3 text-indigo-500" />
                                {notif.permission}
                              </span>
                            )}

                            {notif.fileId && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (notif.fileId) void openSharedFile(notif.fileId);
                                  void markNotificationAsRead(notif.id);
                                  setIsNotificationsOpen(false);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs transition-all shadow-xs"
                              >
                                <span>Preview File</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            )}

                            {!notif.read && (
                              <button
                                type="button"
                                onClick={() => void markNotificationAsRead(notif.id)}
                                title="Mark read"
                                className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all"
                              >
                                Mark read
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void clearNotification(notif.id)}
                              title="Dismiss"
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors ml-auto opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Unread indicator dot */}
                        {!notif.read && (
                          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-blue-100 dark:ring-blue-900 shrink-0 mt-1" />
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Footer link to Shared With Me */}
                <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-850/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-500 font-medium">Shared workspace activity</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationsOpen(false);
                      navigate('/shared');
                    }}
                    className="font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 py-1 px-2 -mr-2 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>Shared With Me</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* User Profile Avatar & Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-blue-500/30 transition-all"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-semibold text-xs flex items-center justify-center shadow-xs">
              {userProfile?.displayName ? userProfile.displayName.charAt(0).toUpperCase() : 'U'}
            </div>
          </button>

          {isProfileMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setIsProfileMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-40 text-sm animate-in fade-in zoom-in-95">
                <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-700">
                  <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {userProfile?.displayName || 'Cloud User'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {userProfile?.email || 'user@cloudmind.ai'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsProfileMenuOpen(false);
                    void logout().catch((error: unknown) => {
                      const message = error instanceof Error ? error.message : 'Could not sign out.';
                      window.alert(`Sign out failed: ${message}`);
                    });
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
