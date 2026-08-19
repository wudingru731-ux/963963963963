import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App instance safely
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

// Provider with required Google Workspace Scopes
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
googleProvider.addScope('https://www.googleapis.com/auth/drive.file');
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Auto sign-in anonymously if not signed in so all devices get verified Firestore connectivity
import('firebase/auth').then(({ signInAnonymously }) => {
  if (!auth.currentUser) {
    signInAnonymously(auth).catch((e) => {
      console.warn('Anonymous auth note:', e);
    });
  }
});

// In-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (onAuthSuccess) {
        onAuthSuccess(user, cachedAccessToken);
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) {
        onAuthFailure();
      }
    }
  });
};

// Sign in with Google Popup with detailed error translation
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('無法從 Google 驗證取得存取權限 Token');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Google 登入失敗:', error);
    let friendlyMessage = error.message || '登入失敗，請稍後重試';

    if (error.code === 'auth/popup-blocked') {
      friendlyMessage = '手機或瀏覽器阻擋了 Google 登入快顯視窗。請在瀏覽器網址列設定中「允許開啟彈出式視窗」後再試一次。';
    } else if (error.code === 'auth/popup-closed-by-user') {
      friendlyMessage = '您已關閉登入視窗。';
    } else if (error.code === 'auth/cancelled-popup-request') {
      friendlyMessage = '已有正在進行的登入程序。';
    } else if (error.code === 'auth/unauthorized-domain') {
      friendlyMessage = `此網址網域 (${window.location.hostname}) 尚未列入 Firebase 授權網域清單。`;
    } else if (error.code === 'auth/network-request-failed') {
      friendlyMessage = '網路連線異常，請檢查網路連線後重試。';
    }

    const enhancedError = new Error(friendlyMessage);
    (enhancedError as any).code = error.code;
    throw enhancedError;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};
