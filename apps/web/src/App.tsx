import React, { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { LayoutDashboard, FolderOpen, Bot, UploadCloud, Menu as MenuIcon, WifiOff, Smartphone, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { FileProvider } from './context/FileContext';
import { NotificationProvider } from './context/NotificationProvider';
import { NotificationViewport } from './components/layout/NotificationViewport';

import { Sidebar } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { AuthPage } from './pages/AuthPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const FilesPage = lazy(() => import('./pages/FilesPage').then(m => ({ default: m.FilesPage })));
const RecentFilesPage = lazy(() => import('./pages/RecentFilesPage').then(m => ({ default: m.RecentFilesPage })));
const StarredPage = lazy(() => import('./pages/StarredPage').then(m => ({ default: m.StarredPage })));
const SharedWithMePage = lazy(() => import('./pages/SharedWithMePage').then(m => ({ default: m.SharedWithMePage })));
const TrashPage = lazy(() => import('./pages/TrashPage').then(m => ({ default: m.TrashPage })));
const AiAssistantPage = lazy(() => import('./pages/AiAssistantPage').then(m => ({ default: m.AiAssistantPage })));
const StoragePage = lazy(() => import('./pages/StoragePage').then(m => ({ default: m.StoragePage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const SharedFileRoute = lazy(() => import('./pages/SharedFileRoute').then(m => ({ default: m.SharedFileRoute })));

import { UploadModal } from './components/modals/UploadModal';
import { CreateFolderModal } from './components/modals/CreateFolderModal';
import { FilePreviewModal } from './components/modals/FilePreviewModal';
import { AiAssistantModal } from './components/modals/AiAssistantModal';
import { AiSearchModal } from './components/modals/AiSearchModal';

const AppLayout: React.FC = () => {
  const { userProfile, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [isAiSearchOpen, setIsAiSearchOpen] = useState(false);

  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showInstallBanner, setShowInstallBanner] = useState(true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
    } catch {}
    setInstallPrompt(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  // If user is not logged in and not in demo mode
  if (!userProfile) {
    return <AuthPage />;
  }

  return (
    <div className="app-shell min-h-screen bg-slate-50/60 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:pl-64">
      {/* Sidebar Navigation */}
      <Sidebar
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      {/* Top Navbar */}
      <Navbar
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenCreateFolder={() => setIsCreateFolderOpen(true)}
        onOpenAiSearch={() => setIsAiSearchOpen(true)}
      />

      {/* Offline Status Alert */}
      {!isOnline && (
        <div className="bg-amber-500 text-slate-950 font-bold px-4 py-2 text-xs flex items-center justify-center gap-2 shadow-sm animate-in fade-in">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>You are currently offline. Cached files remain accessible, and changes will sync when reconnected.</span>
        </div>
      )}

      {/* PWA Home Screen Installation Prompt */}
      {installPrompt && showInstallBanner && (
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 shadow-md animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 shrink-0 text-blue-200" />
            <span>Install CloudMind AI on your phone for a full app experience</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => void handleInstallApp()}
              className="px-3 py-1 rounded-lg bg-white text-blue-700 hover:bg-blue-50 font-bold text-xs shadow-xs transition-colors"
            >
              Install App
            </button>
            <button
              onClick={() => setShowInstallBanner(false)}
              className="p-1 rounded-lg text-blue-200 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content View */}
      <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
        <Suspense
          fallback={
            <div className="py-20 flex items-center justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
            </div>
          }
        >
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                onOpenUpload={() => setIsUploadOpen(true)}
                onOpenAiSearch={() => setIsAiSearchOpen(true)}
              />
            }
          />
          <Route
            path="/files"
            element={
              <FilesPage
                onOpenUpload={() => setIsUploadOpen(true)}
                onOpenCreateFolder={() => setIsCreateFolderOpen(true)}
              />
            }
          />
          <Route path="/recent" element={<RecentFilesPage />} />
          <Route path="/starred" element={<StarredPage />} />
          <Route path="/shared" element={<SharedWithMePage />} />
          <Route path="/trash" element={<TrashPage />} />
          <Route path="/ai-assistant" element={<AiAssistantPage />} />
          <Route path="/storage" element={<StoragePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/preview/:fileId" element={<SharedFileRoute />} />
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-2 shadow-lg">
        <NavLink
          to="/"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-[11px] font-bold transition-colors ${
              isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
            }`
          }
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/files"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-[11px] font-bold transition-colors ${
              isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
            }`
          }
        >
          <FolderOpen className="w-5 h-5" />
          <span>Files</span>
        </NavLink>

        {/* Center Quick Upload Button */}
        <button
          onClick={() => setIsUploadOpen(true)}
          className="w-12 h-12 -mt-5 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/35 active:scale-95 transition-transform"
          aria-label="Upload file"
        >
          <UploadCloud className="w-5 h-5" />
        </button>

        <NavLink
          to="/ai-assistant"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-[11px] font-bold transition-colors ${
              isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
            }`
          }
        >
          <Bot className="w-5 h-5" />
          <span>AI Chat</span>
        </NavLink>

        <button
          onClick={() => setSidebarOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 transition-colors"
          aria-label="More menu"
        >
          <MenuIcon className="w-5 h-5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Interactive Global Modals */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
      />
      <CreateFolderModal
        isOpen={isCreateFolderOpen}
        onClose={() => setIsCreateFolderOpen(false)}
      />
      <FilePreviewModal />
      <AiAssistantModal />
      <AiSearchModal
        isOpen={isAiSearchOpen}
        onClose={() => setIsAiSearchOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <NotificationProvider>
      <ThemeProvider>
        <NotificationViewport />
        <AuthProvider>
          <FileProvider>
            <BrowserRouter>
              <AppLayout />
            </BrowserRouter>
          </FileProvider>
        </AuthProvider>
      </ThemeProvider>
    </NotificationProvider>
  );
}
