import { GoogleGenAI, Modality } from "@google/genai";
import { AvatarData, VoiceName } from "../types";
import { decodeBase64, decodeAudioData } from "./audioUtils";

// Function to get a fresh AI instance (handling potential key changes)
const getAIClient = () => {
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const generateTTS = async (text: string, voice: VoiceName): Promise<AudioBuffer> => {
  const ai = getAIClient();
  
  // Use the TTS model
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

  const audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
  const audioBytes = decodeBase64(base64Audio);
  
  return await decodeAudioData(audioBytes, audioContext);
};

export const generateAvatarVideo = async (avatar: AvatarData, scriptPreview: string): Promise<string> => {
  const ai = getAIClient();
  
  // Use VEO fast model for image-to-video animation
  // This is more reliable for single-image animation tasks than the referenceImages workflow
  const model = "veo-3.1-fast-generate-preview";

  // Prompt heavily emphasizes mouth movement to simulate lip-sync
  const prompt = `Cinematic close-up video of this character speaking directly to the viewer. 
  The character is animated with natural facial expressions, continuous mouth movements, and lip articulation consistent with speaking a sentence.
  Keep the head position relatively stable but expressive. High resolution, photorealistic.
  Topic: ${scriptPreview.substring(0, 150)}`;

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
  return URL.createObjectURL(videoBlob);
};