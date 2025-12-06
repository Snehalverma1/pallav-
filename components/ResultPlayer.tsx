import React, { useRef, useState, useEffect } from 'react';

interface ResultPlayerProps {
  videoUrl: string | null;
  audioBuffer: AudioBuffer | null;
  onReset: () => void;
}

const ResultPlayer: React.FC<ResultPlayerProps> = ({ videoUrl, audioBuffer, onReset }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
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
        } catch(e) { /* ignore if already stopped */ }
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

  const downloadVideo = () => {
    if (videoUrl) {
      const a = document.createElement('a');
      a.href = videoUrl;
      a.download = 'gen-avatar-video.mp4';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  if (!videoUrl) return null;

  return (
    <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in">
       <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl border border-gray-700 bg-black group">
          <video 
            ref={videoRef}
            src={videoUrl}
            className="w-full h-full object-cover"
            playsInline
            loop={true} // Video loops while audio plays, or we can cut it
            muted={true} // Mute video track, we use generated audio
          />
          
          <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center">
             <button 
               onClick={togglePlay}
               className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white hover:scale-110 transition-transform"
             >
                <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'} text-3xl ml-1`}></i>
             </button>
          </div>

          <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
              <span className="text-xs text-white/70 bg-black/50 px-2 py-1 rounded">Generated with Gemini Veo & TTS</span>
          </div>
       </div>

       <div className="flex gap-4 mt-8 w-full">
         <button 
           onClick={downloadVideo}
           className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
         >
           <i className="fa-solid fa-download"></i> Download Video
         </button>
         <button 
           onClick={onReset}
           className="flex-1 py-3 bg-primary-600 hover:bg-primary-500 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
         >
           <i className="fa-solid fa-wand-magic-sparkles"></i> Create New
         </button>
       </div>
    </div>
  );
};

export default ResultPlayer;