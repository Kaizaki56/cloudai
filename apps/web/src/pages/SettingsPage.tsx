import React, { useState } from 'react';
import {
  Settings,
  User,
  Shield,
  Key,
  Database,
  Moon,
  Sun,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { isFirebaseConfigured } from '@/lib/firebase';

export const SettingsPage: React.FC = () => {
  const { userProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="space-y-6 animate-in fade-in pb-12 max-w-3xl mx-auto">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
            Account Settings
          </h2>
          <p className="text-xs text-slate-500">
            Manage your profile, preferences, and CloudMind connection status
          </p>
        </div>
      </div>

      {/* Profile Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <User className="w-4 h-4 text-blue-600" /> User Profile
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Display Name</label>
            <input
              type="text"
              readOnly
              value={userProfile?.displayName || 'Cloud User'}
              className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Email Address</label>
            <input
              type="email"
              readOnly
              value={userProfile?.email || 'user@cloudmind.ai'}
              className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            />
          </div>
        </div>
      </div>

      {/* Backend & Security Status Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-600" /> Backend Status
        </h3>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-3">
          {isFirebaseConfigured ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          )}
          <div className="text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-100 block mb-1">
              {isFirebaseConfigured
                ? 'Connected to Live Firebase Project'
                : 'Development Demo Environment Active'}
            </span>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              {isFirebaseConfigured
                ? 'Cloud Firestore is connected. New file storage uses Supabase when configured; existing Firebase Storage files remain supported. Optional AI and backend actions use Firebase Functions when deployed.'
                : 'Running in zero-friction development mode with interactive client storage simulation. To link your production Firebase project, copy `.env.example` to `.env` and fill in your real Firebase credentials.'}
            </p>
          </div>
        </div>
      </div>

      {/* Appearance Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-300" /> : <Sun className="w-4 h-4 text-amber-500" />}
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">Appearance</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {theme === 'dark' ? 'Dark theme is active' : 'Light theme is active'} · saved on this device
            </p>
          </div>
        </div>
        <button
          onClick={toggleTheme}
          aria-pressed={theme === 'dark'}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20 transition-all focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:outline-offset-2"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
        </button>
      </div>
    </div>
  );
};
