import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAILS,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isUsingCustomFirebaseConfig,
} from '../lib/firebase';
import {
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_SERVICES,
  DEFAULT_STUDIO_SETTINGS,
  initializeStudioCatalogInFirestore,
} from '../data/defaults';
import {
  GalleryItem,
  ServiceItem,
  StaffMember,
  StaffRole,
  StudioSettings,
} from '../types/crm';

interface StudioContextValue {
  currentPath: string;
  navigate: (path: string) => void;
  authReady: boolean;
  user: User | null;
  staffProfile: StaffMember | null;
  staffRole: StaffRole | null;
  isStaff: boolean;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  settings: StudioSettings;
  services: ServiceItem[];
  gallery: GalleryItem[];
  catalogLoadedFromDb: boolean;
  refreshPublicCatalog: () => Promise<void>;
  preselectedServiceId: string | null;
  setPreselectedServiceId: (id: string | null) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname || '/';
  });
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffMember | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_STUDIO_SETTINGS);
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [gallery, setGallery] = useState<GalleryItem[]>(DEFAULT_GALLERY_ITEMS);
  const [catalogLoadedFromDb, setCatalogLoadedFromDb] = useState(false);
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshPublicCatalog = useCallback(async () => {
    try {
      const settingsSnap = await getDoc(doc(db, 'settings', 'studio'));
      if (settingsSnap.exists()) {
        const stored = settingsSnap.data() as Partial<StudioSettings>;
        const pickValue = (val: string | undefined, fallback: string, staleValues: string[] = []) => {
          const trimmed = (val || '').trim();
          if (!trimmed || trimmed.startsWith('[Configure') || staleValues.includes(trimmed)) {
            return fallback;
          }
          return trimmed;
        };
        setSettings({
          ...DEFAULT_STUDIO_SETTINGS,
          ...stored,
          phone: pickValue(stored.phone, DEFAULT_STUDIO_SETTINGS.phone),
          whatsappNumber: pickValue(stored.whatsappNumber, DEFAULT_STUDIO_SETTINGS.whatsappNumber),
          email: pickValue(stored.email, DEFAULT_STUDIO_SETTINGS.email),
          address: pickValue(stored.address, DEFAULT_STUDIO_SETTINGS.address),
          cityRegion: pickValue(stored.cityRegion, DEFAULT_STUDIO_SETTINGS.cityRegion),
          openingHours: pickValue(stored.openingHours, DEFAULT_STUDIO_SETTINGS.openingHours),
          currencySymbol: pickValue(stored.currencySymbol, DEFAULT_STUDIO_SETTINGS.currencySymbol, ['$']),
          instagramHandle: pickValue(stored.instagramHandle, DEFAULT_STUDIO_SETTINGS.instagramHandle, ['@carspaa.studio']),
          instagramUrl: pickValue(stored.instagramUrl, DEFAULT_STUDIO_SETTINGS.instagramUrl, ['https://www.instagram.com/']),
          facebookPageName: pickValue(stored.facebookPageName, DEFAULT_STUDIO_SETTINGS.facebookPageName),
          facebookUrl: pickValue(stored.facebookUrl, DEFAULT_STUDIO_SETTINGS.facebookUrl, ['https://www.facebook.com/']),
          youtubeHandle: pickValue(stored.youtubeHandle, DEFAULT_STUDIO_SETTINGS.youtubeHandle),
          youtubeUrl: pickValue(stored.youtubeUrl, DEFAULT_STUDIO_SETTINGS.youtubeUrl),
        });
      }

      const servicesSnap = await getDocs(
        query(collection(db, 'services'), orderBy('sortOrder', 'asc'), limit(30))
      );
      if (!servicesSnap.empty) {
        const list = servicesSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ServiceItem, 'id'>),
        }));
        setServices(list);
        setCatalogLoadedFromDb(true);
      }

      const gallerySnap = await getDocs(
        query(collection(db, 'gallery'), limit(50))
      );
      if (!gallerySnap.empty) {
        const items = gallerySnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GalleryItem, 'id'>),
        }));
        setGallery(items);
      }
    } catch (error) {
      console.warn('Public catalog fetch note:', error);
    }
  }, []);

  useEffect(() => {
    void refreshPublicCatalog();
  }, [refreshPublicCatalog]);

  const resolveStaffAccess = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setStaffProfile(null);
      setAuthReady(true);
      return;
    }

    setAuthError(null);
    const email = (firebaseUser.email || '').trim().toLowerCase();
    const isBootstrappedAdmin = BOOTSTRAPPED_ADMIN_EMAILS.includes(email);

    try {
      const staffRef = doc(db, 'staff', firebaseUser.uid);
      const staffSnap = await getDoc(staffRef);

      if (isBootstrappedAdmin) {
        if (!firebaseUser.emailVerified) {
          setStaffProfile(null);
          setAuthError('Your Google account email must be verified to access Super Admin CRM.');
        } else if (staffSnap.exists()) {
          const data = staffSnap.data() as Omit<StaffMember, 'id'>;
          if (data.status === 'Active' && data.role === 'Super Admin') {
            setStaffProfile({ id: staffSnap.id, ...data });
          } else {
            const promoted: Omit<StaffMember, 'id'> = {
              name:
                (data.name || firebaseUser.displayName || '').trim().length >= 2
                  ? (data.name || firebaseUser.displayName || '').trim().slice(0, 100)
                  : email === 'carspaaofficial@gmail.com'
                    ? 'CarsPaa Studio Owner'
                    : 'Studio Super Admin',
              email,
              phone: data.phone || '',
              role: 'Super Admin',
              status: 'Active',
              workingHours: data.workingHours || 'Mon–Sun 09:00 – 19:00',
              specialization: data.specialization || 'Studio Operations & Quality Control',
              completedJobs: typeof data.completedJobs === 'number' ? data.completedJobs : 0,
              createdAt: data.createdAt || serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(staffRef, promoted);
            setStaffProfile({ id: staffSnap.id, ...promoted });
          }
        } else {
          const displayName = (firebaseUser.displayName || '').trim();
          const adminDoc: Omit<StaffMember, 'id'> = {
            name:
              displayName.length >= 2
                ? displayName.slice(0, 100)
                : email === 'carspaaofficial@gmail.com'
                  ? 'CarsPaa Studio Owner'
                  : 'Studio Super Admin',
            email,
            phone: '',
            role: 'Super Admin',
            status: 'Active',
            workingHours: 'Mon–Sun 09:00 – 19:00',
            specialization: 'Studio Operations & Quality Control',
            completedJobs: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(staffRef, adminDoc);
          setStaffProfile({ id: firebaseUser.uid, ...adminDoc });

          // Initialize catalog in Firestore on first Super Admin boot without blocking login
          try {
            const checkServices = await getDocs(query(collection(db, 'services'), limit(1)));
            if (checkServices.empty) {
              await initializeStudioCatalogInFirestore();
              await refreshPublicCatalog();
            }
          } catch (catErr) {
            console.warn('Catalog initialization note:', catErr);
          }
        }
      } else if (staffSnap.exists()) {
        const data = staffSnap.data() as Omit<StaffMember, 'id'>;
        if (data.status === 'Active') {
          setStaffProfile({ id: staffSnap.id, ...data });
        } else {
          setStaffProfile(null);
          setAuthError('Your staff account is currently marked Inactive. Contact a Super Admin.');
        }
      } else if (email && firebaseUser.emailVerified) {
        // Check if this user has a pre-authorized invite
        const inviteRef = doc(db, 'staffInvites', email);
        const inviteSnap = await getDoc(inviteRef);
        if (inviteSnap.exists()) {
          const invite = inviteSnap.data() as {
            name: string;
            email: string;
            role: StaffRole;
          };
          const newStaff: Omit<StaffMember, 'id'> = {
            name:
              (invite.name || firebaseUser.displayName || '').trim().length >= 2
                ? (invite.name || firebaseUser.displayName || '').trim().slice(0, 100)
                : email,
            email,
            phone: '',
            role: invite.role,
            status: 'Active',
            workingHours: 'Mon–Sat 09:00 – 18:00',
            specialization: invite.role,
            completedJobs: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(staffRef, newStaff);
          await deleteDoc(inviteRef);
          setStaffProfile({ id: firebaseUser.uid, ...newStaff });
        } else {
          setStaffProfile(null);
        }
      } else {
        setStaffProfile(null);
      }
    } catch (error) {
      console.error('Staff resolution error:', error);
      setAuthError(
        error instanceof Error ? error.message : 'Unable to verify staff permissions.'
      );
      setStaffProfile(null);
    } finally {
      setAuthReady(true);
    }
  }, [refreshPublicCatalog]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      void resolveStaffAccess(firebaseUser);
    });
    return unsubscribe;
  }, [resolveStaffAccess]);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      if (msg.includes('popup-blocked')) {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site or open the CRM in a new full browser tab.'
        );
      } else if (msg.includes('unauthorized-domain')) {
        setAuthError(
          isUsingCustomFirebaseConfig
            ? `Domain "${window.location.hostname}" is not allowlisted in your Firebase project's Authentication -> Settings -> Authorized domains.`
            : `Domain "${window.location.hostname}" is not allowlisted on the built-in preview Firebase project. To enable Google Sign-In on Vercel, add your own Firebase project's VITE_FIREBASE_* environment variables in Vercel and allowlist this domain in Firebase Authentication.`
        );
      } else if (msg.includes('api-key-not-valid')) {
        setAuthError(
          'Firebase API key is invalid. Check your VITE_FIREBASE_API_KEY value (make sure there are no extra quotes or spaces).'
        );
      } else if (
        msg.includes('web-storage-unsupported') ||
        msg.includes('missing initial state') ||
        msg.includes('missing-or-invalid-nonce')
      ) {
        setAuthError(
          'Browser storage is restricted in this view. Close extra sign-in tabs, open the CRM in a normal (non-private) browser tab, and try again.'
        );
      } else if (
        !msg.includes('popup-closed-by-user') &&
        !msg.includes('cancelled-popup-request')
      ) {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      setStaffProfile(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'auth/signOut');
    }
  }, []);

  const staffRole = staffProfile?.role ?? null;
  const isStaff = Boolean(staffProfile && staffProfile.status === 'Active');

  return (
    <StudioContext.Provider
      value={{
        currentPath,
        navigate,
        authReady,
        user,
        staffProfile,
        staffRole,
        isStaff,
        authLoading,
        authError,
        signInWithGoogle,
        signOutUser,
        settings,
        services,
        gallery,
        catalogLoadedFromDb,
        refreshPublicCatalog,
        preselectedServiceId,
        setPreselectedServiceId,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used inside StudioProvider');
  }
  return ctx;
}
