import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  Lock,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { OAUTH_CLIENT_ID } from '../../lib/firebase';
import { CarsPaaLogo } from '../common/CarsPaaLogo';

interface GoogleCredentialResponse {
  credential?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: GoogleCredentialResponse) => void;
            itp_support?: boolean;
            ux_mode?: 'popup' | 'redirect';
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'rectangular' | 'pill';
              text?: 'signin_with' | 'continue_with' | 'signin';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

export const AdminAuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    authReady,
    user,
    isStaff,
    authLoading,
    authError,
    signInWithGoogle,
    signInWithGoogleIdToken,
    signOutUser,
    navigate,
  } = useStudio();

  const gisContainerRef = useRef<HTMLDivElement | null>(null);
  const idTokenCallbackRef = useRef(signInWithGoogleIdToken);
  idTokenCallbackRef.current = signInWithGoogleIdToken;

  const [gisReady, setGisReady] = useState(false);

  const isInIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  useEffect(() => {
    if (user || !authReady || !OAUTH_CLIENT_ID) return;

    let mounted = true;
    let attempts = 0;

    // Ensure Google Identity Services script is present even if cached HTML missed it
    if (!document.querySelector('script[src*="accounts.google.com/gsi/client"]')) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const tryInitGis = () => {
      if (!mounted) return false;
      const gsi = window.google?.accounts?.id;
      const container = gisContainerRef.current;
      if (!gsi || !container) return false;

      gsi.initialize({
        client_id: OAUTH_CLIENT_ID,
        itp_support: true,
        ux_mode: 'popup',
        callback: (resp) => {
          if (resp.credential) {
            void idTokenCallbackRef.current(resp.credential);
          }
        },
      });

      const buttonWidth = Math.min(340, Math.max(240, container.clientWidth || 320));
      container.innerHTML = '';
      gsi.renderButton(container, {
        theme: 'filled_black',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: buttonWidth,
      });
      setGisReady(true);
      return true;
    };

    if (tryInitGis()) return;

    const timer = window.setInterval(() => {
      attempts += 1;
      if (tryInitGis() || attempts > 30) {
        window.clearInterval(timer);
      }
    }, 250);

    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [authReady, user]);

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

          {(isInIframe || isIOS) && typeof window !== 'undefined' && (
            <div className="p-3.5 rounded-lg bg-[#080808] border border-[#F5BD12]/40 text-xs space-y-2.5">
              <div className="flex items-start gap-2 text-[#D4D4D4]">
                <AlertCircle className="w-4 h-4 text-[#F5BD12] shrink-0 mt-0.5" />
                <span>
                  {isInIframe
                    ? 'Mobile and Safari browsers block Google login inside embedded previews.'
                    : 'On iPhone, use the official Google button below. Avoid private browsing so session state persists.'}
                </span>
              </div>
              {isInIframe && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-xs hover:bg-[#e5ae0b] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open CRM in Full Browser Tab
                </a>
              )}
            </div>
          )}

          {authError && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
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
          ) : (
            <div className="space-y-4">
              {/* Primary Direct Google Sign-In (bypasses firebaseapp.com/__/auth/handler sessionStorage) */}
              {OAUTH_CLIENT_ID && (
                <div className="space-y-1.5">
                  <div
                    ref={gisContainerRef}
                    className="flex justify-center items-center min-h-[44px] w-full"
                  />
                  {!gisReady && (
                    <p className="text-[11px] text-center text-[#A5A5A5]">
                      Loading Google Sign-In...
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center gap-3 text-[11px] text-[#A5A5A5]">
                <span className="flex-1 h-px bg-white/10" />
                <span>{gisReady ? 'or desktop popup' : 'sign in'}</span>
                <span className="flex-1 h-px bg-white/10" />
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={signInWithGoogle}
                className={`w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60 ${
                  gisReady
                    ? 'border border-white/15 text-[#D4D4D4] hover:text-white hover:bg-white/5'
                    : 'bg-[#F5BD12] text-[#080808] hover:bg-[#e5ae0b] text-sm py-3'
                }`}
              >
                <Lock className="w-4 h-4" />
                {authLoading
                  ? 'Signing in...'
                  : gisReady
                    ? 'Continue via Firebase Popup (Desktop)'
                    : 'Sign In with Google'}
              </button>

              <p className="text-xs text-center text-[#A5A5A5]">
                Role-based permissions enforced via Firebase Authentication and Firestore Security
                Rules.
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
