
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager 
} from 'firebase/firestore';
import { getStorage } from '@firebase/storage';

// Credentials provided for the GenAvatar Studio project
const firebaseConfig = {
  apiKey: "AIzaSyAXYnTiCU8CbMxM0-eh_vIBRjirztGDMF0",
  authDomain: "gen-avatar-d32ee.firebaseapp.com",
  projectId: "gen-avatar-d32ee",
  storageBucket: "gen-avatar-d32ee.firebasestorage.app",
  messagingSenderId: "203775103040",
  appId: "1:203775103040:web:b1279f6a115fc77cf08fa5",
  measurementId: "G-K40CEHQRR7"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

/**
 * Enhanced Firestore initialization with Persistent Local Cache.
 * This resolves "Failed to get document because the client is offline" errors
 * by allowing the SDK to serve data from IndexedDB when the network is unstable.
 */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});

export const storage = getStorage(app);
export default app;
