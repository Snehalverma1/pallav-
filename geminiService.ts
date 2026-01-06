
import { GoogleGenAI, Modality } from "@google/genai";
import { VoiceName } from "./types";
import { decodeBase64, decodeAudioData } from "./services/audioUtils";

/**
 * Creates a fresh GoogleGenAI instance using the API_KEY from environment variables.
 */
const getAIClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing. Please ensure you have selected a valid key.");
  }
  return new GoogleGenAI({ apiKey });
};

/**
 * Generates high-quality AI speech. 
 */
export const generateTTS = async (text: string, voice: VoiceName): Promise<{ audioBuffer: AudioBuffer, rawData: Uint8Array }> => {
  const ai = getAIClient();
  const model = "gemini-2.5-flash-preview-tts";
  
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
    throw new Error("No audio data returned from API");
  }

  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  const audioBytes = decodeBase64(base64Audio);
  const audioBuffer = await decodeAudioData(audioBytes, audioContext);

  return { audioBuffer, rawData: audioBytes };
};
