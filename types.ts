
export interface AvatarData {
  base64: string;
  mimeType: string;
}

export enum VoiceName {
  Puck = 'Puck',
  Charon = 'Charon',
  Kore = 'Kore',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr',
}

export interface Actor {
  id: string;
  name: string;
  avatarBase64: string; 
  avatarMimeType: string;
  videoUrl?: string;    
  category: string;
  createdAt: number;
}

export interface User {
  id: string;
  username: string;
  email: string;
  credits: number;
  role: 'admin' | 'user';
  createdAt: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: 'credit' | 'debit';
  amount: number;
  description: string;
  timestamp: number;
}

export interface HistoryItem {
  id: string;
  userId: string;
  timestamp: number;
  text: string;
  voice: VoiceName;
  actorName?: string;
  avatarPreview: string; 
  avatarMimeType: string;
  videoUrl: string; 
  audioUrl: string; 
}

export enum AppState {
  AUTH = 'AUTH',
  DASHBOARD = 'DASHBOARD',
  ADMIN = 'ADMIN',
  RECORDING = 'RECORDING',
  GENERATING = 'GENERATING',
  RESULT = 'RESULT',
  ERROR = 'ERROR',
  LOADING = 'LOADING'
}

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    webkitAudioContext: typeof AudioContext;
    Razorpay: any;
    aistudio?: AIStudio;
  }
}
