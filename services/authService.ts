
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  increment 
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { User } from '../types';
import { saveTransaction } from './db';

const USER_COLLECTION = 'users';

let cachedUser: User | null = null;

export const register = async (email: string, password: string, username: string): Promise<User> => {
  // Step 1: Create the auth account
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const firebaseUser = userCredential.user;

  // Role logic: email containing "admin" or matching specific address
  const role = (email.toLowerCase().includes('admin') || email.toLowerCase() === 'admin@genavatar.com') ? 'admin' : 'user';

  const newUser: User = {
    id: firebaseUser.uid,
    username,
    email: firebaseUser.email || email,
    credits: role === 'admin' ? 999999 : 20,
    role,
    createdAt: Date.now()
  };

  // Step 2: Parallelize DB writes to speed up signup significantly
  await Promise.all([
    setDoc(doc(db, USER_COLLECTION, newUser.id), newUser),
    saveTransaction({
      id: crypto.randomUUID(),
      userId: newUser.id,
      type: 'credit',
      amount: newUser.credits,
      description: 'Initial Balance',
      timestamp: Date.now()
    })
  ]);

  cachedUser = newUser;
  return newUser;
};

export const login = async (email: string, password: string): Promise<User> => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  const firebaseUser = userCredential.user;
  
  const userDoc = await getDoc(doc(db, USER_COLLECTION, firebaseUser.uid));
  if (!userDoc.exists()) {
    throw new Error("User profile not found in database.");
  }

  const userData = userDoc.data() as User;
  cachedUser = userData;
  return userData;
};

export const logout = async () => {
  cachedUser = null;
  await signOut(auth);
};

export const getCurrentUser = (): User | null => {
  return cachedUser;
};

export const observeAuthState = (callback: (user: User | null) => void) => {
  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (firebaseUser) {
      const userDoc = await getDoc(doc(db, USER_COLLECTION, firebaseUser.uid));
      if (userDoc.exists()) {
        cachedUser = userDoc.data() as User;
        callback(cachedUser);
      } else {
        cachedUser = null;
        callback(null);
      }
    } else {
      cachedUser = null;
      callback(null);
    }
  });
};

export const deductCredits = async (userId: string, amount: number): Promise<void> => {
  if (cachedUser?.role === 'admin') return; // Admins don't pay
  
  const userRef = doc(db, USER_COLLECTION, userId);
  await updateDoc(userRef, {
    credits: increment(-amount)
  });
  
  await saveTransaction({
    id: crypto.randomUUID(),
    userId: userId,
    type: 'debit',
    amount: amount,
    description: 'Generated Video Dubbing',
    timestamp: Date.now()
  });
};

export const addCredits = async (userId: string, amount: number): Promise<void> => {
  const userRef = doc(db, USER_COLLECTION, userId);
  await updateDoc(userRef, {
    credits: increment(amount)
  });

  await saveTransaction({
    id: crypto.randomUUID(),
    userId: userId,
    type: 'credit',
    amount: amount,
    description: 'Purchased Credits',
    timestamp: Date.now()
  });
};
