import { KeyRound, Lock, LogOut, ShieldCheck, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface AdminAuthModalProps {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  isAdminGoogle: boolean;
  hasGoogleUser: boolean;
  onAuthenticated: (token: string) => void;
  onSignInGoogle: () => Promise<boolean | void>;
  onLogoutAdmin: () => void;
}

export function AdminAuthModal({
  open,
  onClose,
  isAdmin,
  isAdminGoogle,
  onAuthenticated,
  onSignInGoogle,
  onLogoutAdmin,
}: AdminAuthModalProps) {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setPasscode('');
    setConfirmPasscode('');
    setErrorMsg('');
    setLoadingStatus(true);
    fetch('/api/admin/auth')
      .then((res) => res.json())
      .then((data: { needsSetup?: boolean }) => {
        setNeedsSetup(Boolean(data?.needsSetup));
      })
      .catch(() => {
        setNeedsSetup(false);
      })
      .finally(() => {
        setLoadingStatus(false);
      });
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (needsSetup) {
      if (passcode.trim().length < 6) {
        setErrorMsg('Parol kamida 6 ta belgidan iborat bo‘lishi kerak.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setErrorMsg('Parollar mos kelmadi.');
        return;
      }
    } else if (!passcode.trim()) {
      setErrorMsg('Admin parolini kiriting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: needsSetup ? 'claim' : 'login',
          passcode,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        token?: string;
        needsSetup?: boolean;
        error?: string;
      } | null;

      if (data?.needsSetup) {
        setNeedsSetup(true);
      }

      if (!res.ok || !data?.ok || !data.token) {
        throw new Error(data?.error || 'Kirish amalga oshmadi.');
      }

      onAuthenticated(data.token);
      setPasscode('');
      setConfirmPasscode('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md surface-card border rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-app-soft">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl accent-soft-bg accent-text border accent-soft-border flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-main">Admin kirish</h2>
              <p className="text-[11px] text-muted-app">
                Faqat do‘kon egasi uchun yopiq boshqaruv bo‘limi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full surface-muted border text-sub flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isAdmin ? (
          <div className="space-y-3">
            <div className="p-3 rounded-2xl surface-card-alt border flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
              <div className="text-xs text-sub leading-snug">
                Admin rejimi faol. Endi <strong>TG Import</strong>, <strong>Sheets</strong> va{' '}
                <strong>Buyurtmalar boshqaruvi</strong> sizga ko‘rinadi.
              </div>
            </div>

            {!isAdminGoogle && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await onSignInGoogle();
                  if (ok) onClose();
                }}
                className="glow-btn w-full py-2.5 px-4 rounded-xl surface-muted border text-xs font-bold text-main"
              >
                Google Admin (Sheets & Katalog) ni ham ulash
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onLogoutAdmin();
                onClose();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Admin rejimidan chiqish</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {loadingStatus ? (
              <p className="text-xs text-muted-app">Tekshirilmoqda...</p>
            ) : needsSetup ? (
              <div className="p-3 rounded-2xl surface-card-alt border text-[11px] text-sub leading-relaxed">
                Serverda hali admin paroli o‘rnatilmagan. Birinchi marta o‘zingiz uchun maxfiy admin
                parolini o‘rnating (yoki Secrets bo‘limiga <code>ADMIN_PASSCODE</code> qo‘shing).
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-sub mb-1">
                {needsSetup ? 'Yangi admin paroli (kamida 6 belgi)' : 'Admin paroli'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-muted-app absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  autoFocus
                  className="app-input w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs sm:text-sm"
                />
              </div>
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-sub mb-1">
                  Parolni tasdiqlang
                </label>
                <input
                  type="password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="app-input w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm"
                />
              </div>
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-medium">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || loadingStatus}
              className="glow-btn w-full py-2.5 px-4 rounded-xl accent-fill text-xs sm:text-sm font-bold disabled:opacity-50"
            >
              {submitting
                ? 'Tekshirilmoqda...'
                : needsSetup
                  ? 'Parolni saqlash va kirish'
                  : 'Admin kirish'}
            </button>

            <div className="pt-2 border-t border-app-soft">
              <button
                type="button"
                onClick={async () => {
                  const ok = await onSignInGoogle();
                  if (ok) onClose();
                }}
                className="w-full py-2 px-3 rounded-xl surface-muted border text-xs font-semibold text-sub"
              >
                Yoki admin Gmail hisobi orqali kirish
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
