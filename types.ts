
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

export interface GenerationConfig {
  text: string;
  voice: VoiceName;
  avatar: AvatarData | null;
}

export interface GeneratedContent {
  audioBuffer: AudioBuffer | null;
  videoUrl: string | null;
}

export interface User {
  id: string;
  username: string;
  passwordHash: string; // In a real app, this would be a secure hash. Here it's a simulation.
  credits: number; // Added credit balance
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
  userId: string; // Link history to specific user
  timestamp: number;
  text: string;
  voice: VoiceName;
  avatarPreview: string; // small base64 for thumbnail
  avatarMimeType: string; // Saved to allow reusing the avatar
  videoBlob: Blob;
  audioRawData: Uint8Array; // Raw PCM data to recreate AudioBuffer
}

export enum AppState {
  AUTH = 'AUTH',
  API_CHECK = 'API_CHECK',
  INPUT = 'INPUT',
  GENERATING = 'GENERATING',
  RESULT = 'RESULT',
  ERROR = 'ERROR',
}

// Global declaration for the AI Studio key selection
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