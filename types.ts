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

export enum AppState {
  API_CHECK = 'API_CHECK',
  INPUT = 'INPUT',
  GENERATING = 'GENERATING',
  RESULT = 'RESULT',
  ERROR = 'ERROR',
}

// Global declaration for the AI Studio key selection
declare global {
  // Augment the existing AIStudio interface. 
  // This fixes conflicts where 'aistudio' is already defined on Window with this type.
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    // 'aistudio' is already defined on Window by the environment (with type AIStudio).
    // We only need to add webkitAudioContext.
    webkitAudioContext: typeof AudioContext;
  }
}
