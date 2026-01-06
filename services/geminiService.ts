
import { GoogleGenAI, Modality } from "@google/genai";
import { VoiceName } from "../types";
import { decodeBase64, decodeAudioData } from "./audioUtils";

/**
 * Utility for exponential backoff retries to handle transient errors.
 */
const fetchWithRetry = async <T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    const isRetryable = error.message?.includes('500') || error.message?.includes('Internal error') || error.message?.includes('429');
    if (retries > 0 && isRetryable) {
      console.warn(`Gemini TTS: Encountered retryable error. Retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};

/**
 * Generates neural vocal performance for the avatar.
 * Optimized for the 'gemini-2.5-flash-preview-tts' model.
 */
export const generateTTS = async (text: string, voice: VoiceName): Promise<{ audioBuffer: AudioBuffer, rawData: Uint8Array }> => {
  const apiKey = process.env.API_KEY;
  
  if (!apiKey) {
    throw new Error("API_KEY_MISSING: No Gemini API Key detected. Please ensure your project is linked in AI Studio.");
  }

  // Define the synthesis logic inside a retriable function
  const executeSynthesis = async () => {
    const ai = new GoogleGenAI({ apiKey });
    const model = "gemini-2.5-flash-preview-tts";

    // Thinking config is NOT supported for the TTS model and causes a 400 error.
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("API_ERROR: The AI failed to deliver a vocal performance. The response body was empty.");
    }
    return base64Audio;
  };

  try {
    const base64Audio = await fetchWithRetry(executeSynthesis);
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const audioBytes = decodeBase64(base64Audio);
    const audioBuffer = await decodeAudioData(audioBytes, audioContext);

    return { audioBuffer, rawData: audioBytes };
  } catch (err: any) {
    console.error("Gemini TTS Fatal Error:", err);
    
    if (err.message?.includes('403') || err.message?.includes('API_KEY')) {
      throw new Error("API_KEY_REJECTED: Your API Key is invalid or restricted. Please check your project settings.");
    }
    
    if (err.message?.includes('500')) {
      throw new Error("SERVER_OVERLOAD: Gemini is currently experiencing an internal error. Please try again in a few seconds.");
    }

    throw new Error(`Synthesis Failed: ${err.message}`);
  }
};
