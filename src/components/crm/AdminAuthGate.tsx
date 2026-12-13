import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Lock,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import {
  AUTHORIZED_CRM_ORIGIN,
  activeFirebaseConfig,
  isHostedOnAuthorizedStudioDomain,
  isUsingCustomFirebaseConfig,
} from '../../lib/firebase';
import { useStudio } from '../../context/StudioContext';
import { CarsPaaLogo } from '../common/CarsPaaLogo';

export const AdminAuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    authReady,
    user,
    isStaff,
    authLoading,
    authError,
    signInWithGoogle,
    signOutUser,
    navigate,
  } = useStudio();

  const [copiedDomain, setCopiedDomain] = useState(false);

  const isInIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : '';
  const currentPath =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
      ? window.location.pathname
      : '/admin';
  const authorizedCrmUrl = `${AUTHORIZED_CRM_ORIGIN}${currentPath}`;
  const isExternalHostedDefaultBackend =
    Boolean(currentHostname) &&
    !isUsingCustomFirebaseConfig &&
    !isHostedOnAuthorizedStudioDomain(currentHostname);
  const isCustomDomainError = Boolean(
    isUsingCustomFirebaseConfig &&
      authError &&
      authError.includes('Authorized domains')
  );
  const firebaseAuthSettingsUrl = `https://console.firebase.google.com/project/${activeFirebaseConfig.projectId}/authentication/settings`;

  const handleCopyDomain = async () => {
    if (!currentHostname) return;
    try {
      await navigator.clipboard.writeText(currentHostname);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#080808] text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <CarsPaaLogo size="md" showWordmark />
          <p className="text-sm text-[#A5A5A5]">Verifying studio credentials...</p>
        </div>
      </div>
    );
  }

  if (!user || !isStaff) {
    return (
      <div className="min-h-screen bg-[#080808] text-white flex flex-col justify-center items-center p-6">
        <div className="max-w-md w-full bg-[#151515] border border-white/10 rounded-xl p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <CarsPaaLogo size="lg" showWordmark showTagline />
            <div className="pt-2">
              <h1 className="font-display text-2xl font-bold text-white">
                CarsPaa Studio CRM
              </h1>
              <p className="text-sm text-[#A5A5A5] mt-1">
                Protected staff workspace for operations, bookings, leads, and billing.
              </p>
            </div>
          </div>

          {isInIframe && typeof window !== 'undefined' && (
            <div className="p-3.5 rounded-lg bg-[#080808] border border-[#F5BD12]/40 text-xs space-y-2.5">
              <div className="flex items-start gap-2 text-[#D4D4D4]">
                <AlertCircle className="w-4 h-4 text-[#F5BD12] shrink-0 mt-0.5" />
                <span>
                  Mobile and Safari browsers can block Google login inside embedded previews.
                </span>
              </div>
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-xs hover:bg-[#e5ae0b] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open CRM in Full Browser Tab
              </a>
            </div>
          )}

          {authError && !isExternalHostedDefaultBackend && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{authError}</span>
              </div>
              {isCustomDomainError && currentHostname && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyDomain()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-white font-mono text-[11px] cursor-pointer"
                  >
                    {copiedDomain ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#119447]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy {currentHostname}
                      </>
                    )}
                  </button>
                  <a
                    href={firebaseAuthSettingsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F5BD12] text-[#080808] font-semibold text-[11px] hover:bg-[#e5ae0b]"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Open Firebase Console
                  </a>
                </div>
              )}
            </div>
          )}

          {user && !isStaff ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#080808] border border-white/10 text-xs text-[#D4D4D4] space-y-1.5">
                <p className="font-semibold text-[#F5BD12]">Access Pending Staff Authorization</p>
                <p>
                  Signed in as <span className="text-white font-mono">{user.email}</span>.
                </p>
                <p className="text-[#A5A5A5]">
                  Ask a Super Admin or Manager to add this email under CRM Staff Management to
                  enable role permissions.
                </p>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-white/15 text-sm font-medium text-white hover:bg-white/5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out & Switch Account
              </button>
            </div>
          ) : isExternalHostedDefaultBackend ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#080808] border border-[#F5BD12]/35 text-xs text-[#D4D4D4] space-y-2">
                <p className="font-semibold text-[#F5BD12]">
                  CRM Login Hosted on Authorized Studio Portal
                </p>
                <p className="text-[#A5A5A5] leading-relaxed">
                  Public bookings and inquiries from{' '}
                  <span className="text-white font-mono">{currentHostname}</span> sync directly
                  to your live database. Google Sign-In is allowlisted on the official CarsPaa
                  Studio CRM portal below (or via your own{' '}
                  <span className="text-white font-mono">VITE_FIREBASE_*</span> variables in
                  Vercel).
                </p>
              </div>
              <a
                href={authorizedCrmUrl}
                className="btn-gold-glow w-full inline-flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Open Authorized CRM Portal
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={authLoading}
                onClick={signInWithGoogle}
                className="btn-gold-glow w-full inline-flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                {authLoading ? 'Signing in...' : 'Sign In with Google'}
              </button>

              <p className="text-xs text-center text-[#A5A5A5]">
                Role-based access enforced via Firebase Authentication and Firestore Security Rules.
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-white/10 text-center">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-xs text-[#A5A5A5] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Public Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
