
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
      await videoRef.current.play();
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.start();
      audioSourceRef.current = source;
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

  const handleDownloadFullVideo = async () => {
    if (!videoUrl || !audioBuffer) return;
    setIsRendering(true);
    setRenderProgress(0);

    try {
      const canvas = document.createElement('canvas');
      const videoEl = document.createElement('video');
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
      const recordAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = recordAudioCtx.createMediaStreamDestination();
      const sourceNode = recordAudioCtx.createBufferSource();
      sourceNode.buffer = audioBuffer;
      sourceNode.connect(dest);

      const canvasStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([...canvasStream.getVideoTracks(), dest.stream.getAudioTracks()[0]]);
      let mimeType = 'video/webm;codecs=vp9';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';

      const mediaRecorder = new MediaRecorder(combinedStream, { mimeType });
      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `genavatar-${Date.now()}.webm`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setIsRendering(false);
          setRenderProgress(0);
          videoEl.pause();
          recordAudioCtx.close();
      };

      mediaRecorder.start();
      sourceNode.start();
      videoEl.play();
      const duration = audioBuffer.duration;
      const startTime = recordAudioCtx.currentTime;
      const drawFrame = () => {
         if (recordAudioCtx.state === 'closed') return;
         ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
         const elapsed = recordAudioCtx.currentTime - startTime;
         const progress = Math.min((elapsed / duration) * 100, 100);
         setRenderProgress(progress);
         if (elapsed < duration) requestAnimationFrame(drawFrame);
         else mediaRecorder.stop();
      };
      drawFrame();
    } catch (e) {
      alert("Rendering failed");
      setIsRendering(false);
    }
  };

  if (!videoUrl) return null;

  return (
    <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in">
       <div className="relative w-full aspect-video rounded-[2rem] overflow-hidden shadow-2xl border border-white/5 bg-black group">
          <video 
            ref={videoRef}
            src={videoUrl}
            className={`w-full h-full object-cover transition-opacity ${isRendering ? 'opacity-50 blur-sm' : 'opacity-100'}`}
            playsInline
            loop={true} 
            muted={true}
          />

          {/* Cloud Hosting Badge */}
          <div className="absolute top-4 left-4 z-30 px-3 py-1 bg-green-500/20 backdrop-blur-md border border-green-500/30 rounded-full flex items-center gap-2">
             <i className="fa-solid fa-cloud text-green-400 text-[10px]"></i>
             <span className="text-[10px] font-black text-green-400 uppercase tracking-widest">Public Cloud URL</span>
          </div>
          
          {!isRendering && (
            <>
                <div className={`absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center ${isPlaying ? 'opacity-0 hover:opacity-100' : 'opacity-100'}`}>
                    <button 
                    onClick={togglePlay}
                    className="w-20 h-20 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center text-white hover:scale-110 transition-transform"
                    >
                        <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'} text-3xl ml-1`}></i>
                    </button>
                </div>

                {showCaptions && text && (
                    <div className="absolute bottom-10 left-0 right-0 text-center px-4 pointer-events-none">
                    <span className="inline-block bg-black/60 backdrop-blur-md text-white px-5 py-2.5 rounded-2xl text-lg font-bold leading-relaxed max-w-[90%] shadow-2xl border border-white/5">
                        {text}
                    </span>
                    </div>
                )}
            </>
          )}

          {isRendering && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gray-950/80 backdrop-blur-xl">
                <div className="text-xl font-black text-white mb-6 animate-pulse uppercase tracking-widest">Stitching Performance</div>
                <div className="w-64 h-1.5 bg-white/10 rounded-full overflow-hidden mb-3">
                    <div 
                      className="h-full bg-primary-500 shadow-[0_0_15px_rgba(99,102,241,0.5)] transition-all duration-100 ease-linear"
                      style={{ width: `${renderProgress}%` }}
                    ></div>
                </div>
                <div className="text-xs font-black text-primary-400">{Math.round(renderProgress)}% Complete</div>
            </div>
          )}
       </div>

       <div className="flex flex-col md:flex-row gap-4 mt-10 w-full">
         <button 
           onClick={handleDownloadFullVideo}
           disabled={isRendering}
           className="flex-1 py-5 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-white rounded-2xl font-black transition-all flex items-center justify-center gap-4 border border-white/5 group"
         >
           {isRendering ? (
               <i className="fa-solid fa-spinner fa-spin"></i>
           ) : (
               <i className="fa-solid fa-cloud-arrow-down group-hover:translate-y-1 transition-transform"></i>
           )}
           <div className="text-left">
             <div className="text-xs font-black uppercase">Download Master</div>
             <div className="text-[10px] text-gray-500 font-bold uppercase opacity-60">High-Res Cloud Export</div>
           </div>
         </button>
         
         <button 
           onClick={onReset}
           disabled={isRendering}
           className="flex-1 py-5 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-2xl font-black transition-all flex items-center justify-center gap-2 shadow-2xl shadow-primary-900/40"
         >
           <i className="fa-solid fa-rotate-left"></i> Create Another
         </button>
       </div>
    </div>
  );
};

export default ResultPlayer;
