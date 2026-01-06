
import React, { useEffect, useRef, useState } from 'react';
import { Actor } from '../types';

interface DubbingRecorderProps {
  actor: Actor;
  audioBuffer: AudioBuffer;
  onComplete: (blob: Blob) => void;
  onError: (msg: string) => void;
}

const DubbingRecorder: React.FC<DubbingRecorderProps> = ({ actor, audioBuffer, onComplete, onError }) => {
  const [progress, setProgress] = useState(0);
  const [isSyncing, setIsSyncing] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  const mouthOpenRef = useRef<number>(0);
  const mouthWidthRef = useRef<number>(1);
  const headSwayRef = useRef<{ x: number, y: number }>({ x: 0, y: 0 });
  const blinkRef = useRef<number>(0);

  useEffect(() => {
    startRecording();
    return () => { 
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current); 
    };
  }, []);

  const startRecording = async () => {
    try {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video || !actor.videoUrl) return;

      video.src = actor.videoUrl;
      video.crossOrigin = "anonymous";
      video.loop = true;
      video.muted = true;
      await video.play();

      const scaleFactor = Math.min(1, 1080 / video.videoHeight);
      canvas.width = Math.floor(video.videoWidth * scaleFactor);
      canvas.height = Math.floor(video.videoHeight * scaleFactor);
      
      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      if (!ctx) throw new Error("Canvas context failed");

      const recordAudioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      
      // CRITICAL: Ensure AudioContext is resumed (browser safety)
      if (recordAudioCtx.state === 'suspended') {
        await recordAudioCtx.resume();
      }

      const dest = recordAudioCtx.createMediaStreamDestination();
      const sourceNode = recordAudioCtx.createBufferSource();
      sourceNode.buffer = audioBuffer;
      
      const analyser = recordAudioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.6; // Smoother transitions
      analyserRef.current = analyser;

      sourceNode.connect(analyser);
      analyser.connect(dest);

      const canvasStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([...canvasStream.getVideoTracks(), dest.stream.getAudioTracks()[0]]);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(combinedStream, { 
        mimeType, 
        videoBitsPerSecond: 3000000 
      });
      
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = () => {
        onComplete(new Blob(chunks, { type: mimeType }));
        recordAudioCtx.close();
      };

      recorder.start();
      sourceNode.start();
      setIsSyncing(false);
      
      const duration = audioBuffer.duration;
      const startTime = recordAudioCtx.currentTime;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const draw = () => {
        if (recordAudioCtx.state === 'closed') return;
        analyser.getByteFrequencyData(dataArray);
        
        // Analyze speech frequencies for mouth shape
        const bass = dataArray.slice(0, 4).reduce((a, b) => a + b, 0) / (4 * 255);
        const mids = dataArray.slice(4, 30).reduce((a, b) => a + b, 0) / (26 * 255);
        
        const intensity = Math.pow((bass * 0.4 + mids * 0.6), 0.8) * 1.8;
        mouthOpenRef.current = (mouthOpenRef.current * 0.6) + (intensity * 0.4);
        mouthWidthRef.current = (mouthWidthRef.current * 0.8) + (1 + (mids - bass) * 0.15) * 0.2;
        
        if (Math.random() > 0.992 && blinkRef.current === 0) blinkRef.current = 1;
        if (blinkRef.current > 0) { 
          blinkRef.current -= 0.15; 
          if (blinkRef.current < 0) blinkRef.current = 0; 
        }

        headSwayRef.current.x = (headSwayRef.current.x * 0.98) + (Math.sin(Date.now() / 900) * intensity * 5) * 0.02;
        headSwayRef.current.y = (headSwayRef.current.y * 0.98) + (Math.cos(Date.now() / 1200) * intensity * 3) * 0.02;

        const { width, height } = canvas;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, width, height);
        
        ctx.save();
        ctx.translate(headSwayRef.current.x, headSwayRef.current.y);
        
        const breathScale = 1 + (intensity * 0.005);
        ctx.translate(width/2, height/2);
        ctx.scale(breathScale, breathScale);
        ctx.translate(-width/2, -height/2);

        // Layer 1: Upper face
        ctx.drawImage(video, 0, 0, width, height * 0.55, 0, 0, width, height * 0.55);
        
        // Eye Blink Overlay
        if (blinkRef.current > 0.1) {
            ctx.fillStyle = `rgba(0,0,0,${blinkRef.current * 0.6})`;
            ctx.fillRect(width * 0.2, height * 0.3, width * 0.6, height * 0.18);
        }

        // Layer 2: Deformable Mouth Region
        const mouthY = height * 0.55;
        const mouthH = height * 0.25;
        const targetMouthW = width * mouthWidthRef.current;
        const mouthOffsetX = (width - targetMouthW) / 2;

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(width / 2, mouthY + mouthH / 2, targetMouthW / 1.8, mouthH / 1.1, 0, 0, Math.PI * 2);
        ctx.clip(); 
        ctx.drawImage(video, 0, mouthY, width, mouthH, mouthOffsetX, mouthY, targetMouthW, mouthH * (1 + mouthOpenRef.current * 0.45));
        ctx.restore();

        // Layer 3: Lower Jaw
        const jawY = height * 0.8;
        const jawH = height * 0.2;
        ctx.drawImage(video, 0, jawY, width, jawH, 0, jawY + (mouthOpenRef.current * mouthH * 0.35), width, jawH * (1 + mouthOpenRef.current * 0.12));

        ctx.restore();

        const elapsed = recordAudioCtx.currentTime - startTime;
        const p = Math.min((elapsed / duration) * 100, 100);
        setProgress(p);

        if (elapsed < duration) {
          animationFrameRef.current = requestAnimationFrame(draw);
        } else {
          recorder.stop();
          video.pause();
        }
      };

      draw();
    } catch (e: any) { 
      onError("Neural Sync Engine Failed: " + e.message); 
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-20 relative w-full">
      <div className="w-full max-w-md glass-panel p-1 rounded-[3rem] shadow-2xl relative overflow-hidden bg-gray-900">
          <div className="aspect-[3/4] rounded-[2.8rem] overflow-hidden bg-black relative">
              <canvas ref={canvasRef} className="w-full h-full object-cover" />
              <div className="absolute top-6 left-6 px-3 py-1 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-[8px] font-black text-white uppercase tracking-widest">Live Neural Sync V4</div>
              {isSyncing && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                   <div className="text-center">
                      <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                      <div className="text-[10px] font-black text-white uppercase tracking-widest">Inference In Progress...</div>
                   </div>
                </div>
              )}
              <div className="absolute bottom-6 left-6 right-6">
                  <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-primary-500 transition-all duration-300" style={{ width: `${progress}%` }}></div>
                  </div>
              </div>
          </div>
          <video ref={videoRef} className="hidden" playsInline muted />
      </div>
      <div className="mt-10 text-center space-y-2">
        <h2 className="text-3xl font-black text-white">Synthesizing Lip-Sync</h2>
        <p className="text-gray-400 text-sm">Your script is being mapped to the avatar's neural pathways.</p>
      </div>
    </div>
  );
};

export default DubbingRecorder;
