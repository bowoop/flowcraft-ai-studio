'use client';

import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import {
  getStoredCustomApiKey,
  getStoredPasscode,
  setStoredCustomApiKey,
  setStoredPasscode,
} from '@/lib/ai-auth';
import { cn } from '@/lib/utils';

interface PasscodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDark?: boolean;
  onSaved?: () => void;
}

export function PasscodeDialog({
  open,
  onOpenChange,
  isDark = false,
  onSaved,
}: PasscodeDialogProps) {
  const [passcode, setPasscode] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (open) {
      setPasscode(getStoredPasscode());
      setApiKey(getStoredCustomApiKey());
      setSavedBanner(false);
    }
  }, [open]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredPasscode(passcode);
    setStoredCustomApiKey(apiKey);
    setSavedBanner(true);
    onSaved?.();
    window.setTimeout(() => {
      onOpenChange(false);
    }, 500);
  };

  const handleClearAll = () => {
    setPasscode('');
    setApiKey('');
    setStoredPasscode('');
    setStoredCustomApiKey('');
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs animate-in fade-in duration-150" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border p-6 shadow-2xl focus:outline-none',
            isDark
              ? 'bg-slate-900 border-slate-700 text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          )}
        >
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600/15 text-indigo-500 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-semibold">
                  AI Access &amp; BYOK Settings
                </Dialog.Title>
                <Dialog.Description className="text-xs opacity-70 mt-0.5">
                  Manual editor &amp; export are always free. Configure access for Gemini 3.5 Flash-Lite AI.
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                  isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                )}
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {/* Shared Passcode */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium">
                <Lock className="w-3.5 h-3.5 text-indigo-500" />
                Shared Access Passcode
              </label>
              <div className="relative">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter access passcode"
                  className={cn(
                    'w-full rounded-xl border px-3 py-2 pr-9 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40',
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  {showPasscode ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] opacity-65">
                Matches <code className="font-mono">APP_PASSCODE</code> on server to use shared quota.
              </p>
            </div>

            <div className="relative flex items-center py-1">
              <div
                className={cn(
                  'flex-grow border-t',
                  isDark ? 'border-slate-800' : 'border-slate-200'
                )}
              />
              <span className="mx-3 text-[10px] font-semibold uppercase tracking-wider opacity-50">
                Or Bring Your Own Key
              </span>
              <div
                className={cn(
                  'flex-grow border-t',
                  isDark ? 'border-slate-800' : 'border-slate-200'
                )}
              />
            </div>

            {/* BYOK Gemini API Key */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium">
                <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
                Personal Gemini API Key (BYOK)
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className={cn(
                    'w-full rounded-xl border px-3 py-2 pr-9 text-sm font-mono outline-none focus:ring-2 focus:ring-emerald-500/40',
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  {showKey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] opacity-65">
                Stored only in your browser&apos;s <code className="font-mono">localStorage</code>. Bypasses passcode gate when provided.
              </p>
            </div>

            {savedBanner && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300 font-medium">
                <Check className="w-4 h-4" />
                Saved securely in your browser.
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs text-rose-500 hover:underline cursor-pointer"
              >
                Clear credentials
              </button>

              <div className="flex items-center gap-2">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className={cn(
                      'px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer',
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                    )}
                  >
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors cursor-pointer"
                >
                  Save Settings
                </button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
