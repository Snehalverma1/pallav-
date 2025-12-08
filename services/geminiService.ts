
import { GoogleGenAI, Modality } from "@google/genai";
import { AvatarData, VoiceName } from "../types";
import { decodeBase64, decodeAudioData } from "./audioUtils";

// Function to get a fresh AI instance (handling potential key changes)
const getAIClient = () => {
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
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
      // CRITICAL: System instruction for emotional acting.
      // This forces the model to vary pitch, tone, and speed based on sentiment.
      systemInstruction: `You are a world-class voice actor known for your incredible emotional range and expressiveness. 
      Your task is to perform the provided text, not just read it.
      1. Analyze the emotional context of the text (e.g., sad, excited, secretive, angry, joyful).
      2. Adjust your vocal tone, pitch, and pacing to match that emotion perfectly. 
      3. If the text implies whispering, whisper. If it implies shouting, project your voice.
      4. Use natural breathing and pauses to sound completely human and alive.
      5. Never sound robotic, flat, or monotonic.`,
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

  // ENHANCED PROMPT FOR "EXPRESSIVE DUBBING"
  const prompt = `Cinematic close-up video portrait of this character speaking with deep emotion and expressiveness. 
  The character's face is very lively: eyes are blinking naturally, eyebrows are expressive, and the mouth moves continuously in a realistic speech pattern. 
  The head remains relatively steady to ensure a smooth, seamless video loop, but the facial features are highly animated and engaging. 
  Cinematic lighting, 4k resolution, shallow depth of field. 
  The video creates a convincing illusion of a real person talking.`;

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
  const videoFetchResponse = await fetch(`${videoUri}&key=${process.env.API_KEY}`);
  if (!videoFetchResponse.ok) {
     throw new Error("Failed to download generated video file");
  }
  
  const videoBlob = await videoFetchResponse.blob();
  const videoUrl = URL.createObjectURL(videoBlob);
  
  return { videoUrl, videoBlob };
};
