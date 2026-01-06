
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  orderBy, 
  deleteDoc, 
  doc, 
  setDoc,
  getDocsFromCache
} from 'firebase/firestore';
import { db } from './firebase';
import { HistoryItem, Transaction, Actor } from '../types';
import { uploadFile } from './storageService';

const HISTORY_COLLECTION = 'generations';
const ACTOR_COLLECTION = 'actors';
const TRANSACTIONS_COLLECTION = 'transactions';

const safeGetDocs = async (q: any) => {
  try {
    return await getDocs(q);
  } catch (err: any) {
    if (err.code === 'unavailable' || err.message.includes('offline')) {
      return await getDocsFromCache(q);
    }
    throw err;
  }
};

export const saveGeneration = async (
  userId: string, 
  text: string, 
  voice: string, 
  avatar: { base64: string, mimeType: string }, 
  videoBlob: Blob, 
  audioRawData: Uint8Array,
  actorName?: string,
  onProgress?: (percent: number) => void
): Promise<HistoryItem> => {
  const genId = crypto.randomUUID();
  const videoPath = `users/${userId}/videos/${genId}.mp4`;
  const audioPath = `users/${userId}/audio/${genId}.pcm`;

  try {
    // We mainly track video progress as it's the larger file
    const [videoUrl, audioUrl] = await Promise.all([
      uploadFile(videoPath, videoBlob, (p) => onProgress?.(p * 0.9)), // Reserve 10% for the rest
      uploadFile(audioPath, new Blob([audioRawData], { type: 'audio/pcm' }))
    ]);

    const historyItem: HistoryItem = {
      id: genId,
      userId,
      timestamp: Date.now(),
      text,
      voice: voice as any,
      actorName,
      avatarPreview: avatar.base64,
      avatarMimeType: avatar.mimeType,
      videoUrl,
      audioUrl
    };

    onProgress?.(95);
    await setDoc(doc(db, HISTORY_COLLECTION, genId), historyItem);
    onProgress?.(100);
    
    return historyItem;
  } catch (err: any) {
    console.error("Cloud Alignment Failed:", err);
    throw new Error(`Failed to sync to cloud: ${err.message}`);
  }
};

export const getHistory = async (userId: string): Promise<HistoryItem[]> => {
  const q = query(
    collection(db, HISTORY_COLLECTION), 
    where('userId', '==', userId),
    orderBy('timestamp', 'desc')
  );
  const querySnapshot = await safeGetDocs(q);
  return querySnapshot.docs.map(doc => doc.data() as HistoryItem);
};

export const getActors = async (): Promise<Actor[]> => {
  const q = query(collection(db, ACTOR_COLLECTION), orderBy('createdAt', 'desc'));
  try {
    const querySnapshot = await safeGetDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Actor));
  } catch (e) {
    return [];
  }
};

export const saveActor = async (
  name: string, 
  category: string, 
  imageFile: File, 
  videoFile: File
): Promise<Actor> => {
  const actorId = crypto.randomUUID();
  const reader = new FileReader();
  const avatarBase64 = await new Promise<string>((resolve) => {
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(imageFile);
  });
  const cloudVideoUrl = await uploadFile(`actors/${actorId}/loop.mp4`, videoFile);
  const newActor: Actor = {
    id: actorId,
    name,
    category,
    avatarBase64,
    avatarMimeType: imageFile.type,
    videoUrl: cloudVideoUrl, 
    createdAt: Date.now()
  };
  await setDoc(doc(db, ACTOR_COLLECTION, actorId), newActor);
  return newActor;
};

export const deleteActor = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, ACTOR_COLLECTION, id));
};

export const saveTransaction = async (transaction: Transaction): Promise<void> => {
  await setDoc(doc(db, TRANSACTIONS_COLLECTION, transaction.id), transaction);
};

export const getTransactions = async (userId: string): Promise<Transaction[]> => {
  const q = query(
    collection(db, TRANSACTIONS_COLLECTION),
    where('userId', '==', userId),
    orderBy('timestamp', 'desc')
  );
  const querySnapshot = await safeGetDocs(q);
  return querySnapshot.docs.map(doc => doc.data() as Transaction);
};
