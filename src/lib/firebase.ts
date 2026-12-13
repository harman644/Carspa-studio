import { initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  Firestore,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const cleanEnv = (val: unknown): string =>
  typeof val === 'string'
    ? val.trim().replace(/^["']+|["']+$/g, '').trim()
    : '';

const envApiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY);
const envProjectId = cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID);
const envAuthDomain = cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);
const envAppId = cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID);
const envStorageBucket = cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);
const envMessagingSenderId = cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
const envDatabaseId = cleanEnv(import.meta.env.VITE_FIREBASE_DATABASE_ID);

const isValidFirebaseApiKey = /^AIza[0-9A-Za-z_-]{20,}$/.test(envApiKey);
const isValidProjectId = /^[a-z][a-z0-9-]{3,}$/.test(envProjectId);

export const isUsingCustomFirebaseConfig =
  isValidFirebaseApiKey && isValidProjectId;

export const activeFirebaseConfig = isUsingCustomFirebaseConfig
  ? {
      apiKey: envApiKey,
      authDomain: envAuthDomain || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      ...(envAppId ? { appId: envAppId } : {}),
      storageBucket: envStorageBucket || `${envProjectId}.firebasestorage.app`,
      ...(envMessagingSenderId ? { messagingSenderId: envMessagingSenderId } : {}),
      firestoreDatabaseId: envDatabaseId || '(default)',
    }
  : firebaseConfig;

const app = initializeApp(activeFirebaseConfig);
let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    app,
    { experimentalAutoDetectLongPolling: true },
    activeFirebaseConfig.firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(app, activeFirebaseConfig.firestoreDatabaseId);
}
export const db = dbInstance;

let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    persistence: [
      indexedDBLocalPersistence,
      browserLocalPersistence,
      browserSessionPersistence,
    ],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
} catch {
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'shonkijatt270808@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'shonkijatt270808@gmail.com',
  'carspaaofficial@gmail.com',
];

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  const attempt = () => getDocFromServer(doc(db, 'test', 'connection'));
  try {
    await attempt();
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await attempt();
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

void testFirestoreConnection();
