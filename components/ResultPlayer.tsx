
import React, { useRef, useState, useEffect } from 'react';

interface ResultPlayerProps {
  videoUrl: string | null;
  audioBuffer: AudioBuffer | null;
  text?: string;
  onReset: () => void;
}

const ResultPlayer: React.FC<ResultPlayerProps> = ({ videoUrl, audioBuffer, text, onReset }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [showCaptions, setShowCaptions] = useState(true);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Initialize Audio Context on mount
  useEffect(() => {
    audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    return () => {
        if (audioContextRef.current?.state !== 'closed') {
            audioContextRef.current?.close();
        }
    };
  }, []);

  const togglePlay = async () => {
    if (!videoRef.current || !audioBuffer || !audioContextRef.current) return;

    if (isPlaying) {
      videoRef.current.pause();
      if (audioSourceRef.current) {
        try {
          audioSourceRef.current.stop();
        } catch(e) { /* ignore */ }
      }
      setIsPlaying(false);
    } else {
      // Start Video
      await videoRef.current.play();
      
      // Start Audio
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.start();
      audioSourceRef.current = source;
      
      // Sync stop when audio ends
      source.onended = () => {
          if (videoRef.current) {
              videoRef.current.pause();
              videoRef.current.currentTime = 0;
          }
          setIsPlaying(false);
      };

      setIsPlaying(true);
    }
  };

  /**
   * THE "STITCHING" ENGINE
   * This combines the short looped video with the long audio into a single downloadable file.
   */
  const handleDownloadFullVideo = async () => {
    if (!videoUrl || !audioBuffer) return;

    setIsRendering(true);
    setRenderProgress(0);

    try {
      // 1. Setup Canvas to draw video frames
      const canvas = document.createElement('canvas');
      const videoEl = document.createElement('video');
      
      // Wait for metadata to size canvas correctly
      await new Promise<void>((resolve, reject) => {
          videoEl.src = videoUrl;
          videoEl.crossOrigin = "anonymous";
          videoEl.loop = true;
          videoEl.muted = true;
          videoEl.onloadedmetadata = () => {
              canvas.width = videoEl.videoWidth;
              canvas.height = videoEl.videoHeight;
              resolve();
          };
          videoEl.onerror = () => reject(new Error("Video failed to load for rendering"));
      });

      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Could not get canvas context");

      // 2. Setup Audio for Recording
      // We create a separate audio context for recording to ensure clean mixing
      const recordAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = recordAudioCtx.createMediaStreamDestination();
      const sourceNode = recordAudioCtx.createBufferSource();
      sourceNode.buffer = audioBuffer; // Reuse existing buffer
      sourceNode.connect(dest);

      // 3. Setup MediaRecorder
      const canvasStream = canvas.captureStream(30); // Capture at 30 FPS
      const audioTrack = dest.stream.getAudioTracks()[0];
      
      // Combine visuals (Canvas) and audio (AudioContext) into one stream
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(), 
        audioTrack
      ]);

      // Check supported MIME types
      let mimeType = 'video/webm;codecs=vp9';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm'; // Fallback
      }

      const mediaRecorder = new MediaRecorder(combinedStream, { mimeType });
      const chunks: Blob[] = [];

      mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          
          // Trigger file download
          const a = document.createElement('a');
          a.href = url;
          a.download = `genavatar-${Date.now()}.webm`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          
          // Cleanup
          setIsRendering(false);
          setRenderProgress(0);
          videoEl.pause();
          videoEl.src = "";
          recordAudioCtx.close();
      };

      // 4. Start the Rendering Loop
      mediaRecorder.start();
      sourceNode.start();
      videoEl.play();

      const duration = audioBuffer.duration;
      const startTime = recordAudioCtx.currentTime;

      const drawFrame = () => {
         // Safety check
         if (recordAudioCtx.state === 'closed') return;
         
         // Draw current video frame to canvas
         ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
         
         // Calculate Progress
         const elapsed = recordAudioCtx.currentTime - startTime;
         const progress = Math.min((elapsed / duration) * 100, 100);
         setRenderProgress(progress);

         if (elapsed < duration) {
             // Continue loop
             requestAnimationFrame(drawFrame);
         } else {
             // Finished!
             mediaRecorder.stop();
             sourceNode.stop();
             videoEl.pause();
         }
      };

      // Kick off the loop
      drawFrame();

    } catch (e) {
      console.error("Rendering failed", e);
      alert("Failed to render video. Please try again.");
      setIsRendering(false);
    }
  };

  if (!videoUrl) return null;

  return (
    <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in">
       <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl border border-gray-700 bg-black group">
          <video 
            ref={videoRef}
            src={videoUrl}
            className={`w-full h-full object-cover transition-opacity ${isRendering ? 'opacity-50 blur-sm' : 'opacity-100'}`}
            playsInline
            loop={true} 
            muted={true}
          />
          
          {/* Playback Controls Overlay */}
          {!isRendering && (
            <>
                <div className={`absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center ${isPlaying ? 'opacity-0 hover:opacity-100' : 'opacity-100'}`}>
                    <button 
                    onClick={togglePlay}
                    className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white hover:scale-110 transition-transform"
                    >
                        <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'} text-3xl ml-1`}></i>
                    </button>
                </div>

                {/* Captions Overlay */}
                {showCaptions && text && (
                    <div className="absolute bottom-10 left-0 right-0 text-center px-4 pointer-events-none">
                    <span className="inline-block bg-black/60 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-lg font-medium leading-relaxed max-w-[90%] shadow-lg">
                        {text}
                    </span>
                    </div>
                )}

                <div className="absolute bottom-4 right-4 flex gap-2">
                    <button 
                        onClick={() => setShowCaptions(!showCaptions)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs backdrop-blur-md border transition-colors ${showCaptions ? 'bg-primary-600/80 border-primary-500 text-white' : 'bg-black/40 border-white/20 text-gray-300'}`}
                        title="Toggle Captions"
                    >
                        <i className="fa-solid fa-closed-captioning"></i>
                    </button>
                </div>
            </>
          )}

          {/* Rendering Progress Overlay */}
          {isRendering && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center">
                <div className="text-xl font-bold text-white mb-4 animate-pulse">Rendering Full Video...</div>
                <div className="w-64 h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary-500 transition-all duration-100 ease-linear"
                      style={{ width: `${renderProgress}%` }}
                    ></div>
                </div>
                <div className="mt-2 text-sm text-gray-400">{Math.round(renderProgress)}%</div>
                <div className="text-xs text-gray-500 mt-1">Don't close this tab</div>
            </div>
          )}
       </div>

       <div className="flex flex-col md:flex-row gap-4 mt-8 w-full">
         <button 
           onClick={handleDownloadFullVideo}
           disabled={isRendering}
           className="flex-1 py-4 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-3 border border-gray-700 group"
         >
           {isRendering ? (
               <i className="fa-solid fa-spinner fa-spin"></i>
           ) : (
               <i className="fa-solid fa-file-export group-hover:scale-110 transition-transform"></i>
           )}
           <div className="text-left">
             <div className="text-sm font-bold">Download Full Video</div>
             <div className="text-[10px] text-gray-400 font-normal">Merges Audio + Looped Video</div>
           </div>
         </button>
         
         <button 
           onClick={onReset}
           disabled={isRendering}
           className="flex-1 py-4 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-lg shadow-primary-900/20"
         >
           <i className="fa-solid fa-wand-magic-sparkles"></i> Create New Avatar
         </button>
       </div>
    </div>
  );
};

export default ResultPlayer;
