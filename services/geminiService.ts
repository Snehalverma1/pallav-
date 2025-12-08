
import { GoogleGenAI, Modality } from "@google/genai";
import { AvatarData, VoiceName } from "../types";
import { decodeBase64, decodeAudioData } from "./audioUtils";

// Function to get a fresh AI instance (handling potential key changes)
const getAIClient = () => {
  // Priority: 
  // 1. Environment Variable (Build time)
  // 2. Local Storage (Manual entry by user)
  const apiKey = process.env.API_KEY || localStorage.getItem('gemini_api_key') || '';
  
  if (!apiKey) {
    // This will be caught by the UI error handler
    throw new Error("API Key is missing. Please configure it in settings or enter it manually.");
  }

  return new GoogleGenAI({ apiKey });
};

export const generateTTS = async (text: string, voice: VoiceName): Promise<{ audioBuffer: AudioBuffer, rawData: Uint8Array }> => {
  const ai = getAIClient();
  
  // Use the TTS model
  const model = "gemini-2.5-flash-preview-tts";
  
  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      // CRITICAL: System instruction for emotional acting and WHISPERING
      systemInstruction: `You are a world-class voice actor performing a script for a video avatar.
      
      RULES:
      1. If the user writes "(Whispering)" or context implies a secret, you MUST WHISPER. This is mandatory.
      2. If the user writes "(Shouting)", you must project your voice.
      3. Focus on natural breathiness and pacing.
      4. Do not act like a robot. Act like a human speaking to a camera.`,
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

  const audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
  const audioBytes = decodeBase64(base64Audio);
  const audioBuffer = await decodeAudioData(audioBytes, audioContext);

  return { audioBuffer, rawData: audioBytes };
};

export const generateAvatarVideo = async (avatar: AvatarData, scriptPreview: string): Promise<{ videoUrl: string, videoBlob: Blob }> => {
  const ai = getAIClient();
  
  // Use VEO fast model for image-to-video animation
  const model = "veo-3.1-fast-generate-preview";

  // ENHANCED PROMPT FOR "DID-STYLE LIP SYNC"
  const prompt = `A professional video portrait of this person speaking.
  Focus strictly on the face.
  The mouth is moving continuously and articulately, as if saying: "${scriptPreview.slice(0, 50)}...".
  The eyes blink naturally. 
  Head remains relatively steady to ensure a good loop.
  High fidelity, realistic skin texture, 4k resolution.`;

  let operation = await ai.models.generateVideos({
    model,
    prompt,
    image: {
        imageBytes: avatar.base64,
        mimeType: avatar.mimeType,
    },
    config: {
      numberOfVideos: 1,
      resolution: '720p',
      aspectRatio: '16:9',
    }
  });

  // Polling loop
  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5 seconds
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;

  if (!videoUri) {
    throw new Error("Failed to generate video URI. The model may have refused the request due to safety filters or load.");
  }

  // Fetch the actual video blob using the URI + API Key
  // Note: We need to append the key manually for the fetch, ensuring we use the one we have available
  const currentKey = process.env.API_KEY || localStorage.getItem('gemini_api_key') || '';
  const videoFetchResponse = await fetch(`${videoUri}&key=${currentKey}`);
  
  if (!videoFetchResponse.ok) {
     throw new Error("Failed to download generated video file");
  }
  
  const videoBlob = await videoFetchResponse.blob();
  const videoUrl = URL.createObjectURL(videoBlob);
  
  return { videoUrl, videoBlob };
};
