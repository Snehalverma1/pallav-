import React, { useState } from 'react';
import { AppState, AvatarData, VoiceName } from './types';
import ApiKeySelector from './components/ApiKeySelector';
import AvatarUpload from './components/AvatarUpload';
import ResultPlayer from './components/ResultPlayer';
import { generateTTS, generateAvatarVideo } from './services/geminiService';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.API_CHECK);
  const [avatar, setAvatar] = useState<AvatarData | null>(null);
  const [text, setText] = useState<string>('');
  const [voice, setVoice] = useState<VoiceName>(VoiceName.Fenrir);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedAudioBuffer, setGeneratedAudioBuffer] = useState<AudioBuffer | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forceKeyReset, setForceKeyReset] = useState(false);

  const handleApiReady = () => {
    setForceKeyReset(false);
    setAppState(AppState.INPUT);
  };

  const handleGenerate = async () => {
    if (!avatar || !text) {
        setErrorMsg("Please provide both an avatar image and a script.");
        return;
    }
    
    setAppState(AppState.GENERATING);
    setErrorMsg(null);

    try {
      // 1. Generate Audio first (faster/cheaper check)
      const audioBuffer = await generateTTS(text, voice);
      setGeneratedAudioBuffer(audioBuffer);

      // 2. Generate Video
      const videoUrl = await generateAvatarVideo(avatar, text);
      setGeneratedVideoUrl(videoUrl);

      setAppState(AppState.RESULT);

    } catch (error: any) {
      console.error(error);
      const msg = error?.message || JSON.stringify(error) || "An unexpected error occurred.";
      
      // Handle "Requested entity was not found" (404) explicitly
      if (msg.includes("Requested entity was not found") || msg.includes("404")) {
        setErrorMsg("The selected project does not have access to the 'Veo' video generation model. Please ensure you are using a Paid Project with Billing enabled.");
        setAppState(AppState.ERROR);
        return;
      }

      // Handle Safety Filters (400)
      const displayMsg = msg.includes("400") 
        ? "The request was rejected. This image may trigger safety filters." 
        : msg;
        
      setErrorMsg(displayMsg);
      setAppState(AppState.ERROR);
    }
  };

  const reset = () => {
    setAppState(AppState.INPUT);
    setGeneratedVideoUrl(null);
    setGeneratedAudioBuffer(null);
    setErrorMsg(null);
  };

  const handleChangeKey = () => {
    setForceKeyReset(true);
    setAppState(AppState.API_CHECK);
    setErrorMsg(null);
  };

  if (appState === AppState.API_CHECK) {
    return <ApiKeySelector onReady={handleApiReady} forceReset={forceKeyReset} />;
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans selection:bg-primary-500/30 selection:text-primary-200">
      
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-purple-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
              <i className="fa-solid fa-video text-white"></i>
            </div>
            <h1 className="text-xl font-bold tracking-tight">GenAvatar <span className="text-primary-400 font-light">Studio</span></h1>
          </div>
          <div className="text-xs font-mono text-gray-500 border border-gray-800 px-3 py-1 rounded-full">
            <i className="fa-brands fa-google mr-1"></i> Gemini Veo
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12">
        
        {/* Error View */}
        {appState === AppState.ERROR && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-center mb-8">
            <div className="text-red-400 text-xl mb-2 flex items-center justify-center gap-2">
              <i className="fa-solid fa-circle-exclamation"></i> 
              <span>Generation Failed</span>
            </div>
            <p className="text-red-200/90 mb-6 font-medium max-w-lg mx-auto">{errorMsg}</p>
            
            <div className="flex justify-center gap-4">
                <button 
                  onClick={() => setAppState(AppState.INPUT)} 
                  className="px-6 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-xl transition-colors font-medium border border-gray-700"
                >
                  Edit Input
                </button>
                <button 
                  onClick={handleChangeKey} 
                  className="px-6 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-xl transition-colors font-medium border border-red-500/30 flex items-center gap-2"
                >
                  <i className="fa-solid fa-key"></i> Switch Project
                </button>
            </div>
          </div>
        )}

        {/* Input View */}
        {appState === AppState.INPUT && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            {/* Left Column: Visuals */}
            <div className="space-y-8">
               <div className="glass-panel p-6 rounded-3xl">
                  <h2 className="text-xl font-semibold mb-4 text-white">1. Avatar Source</h2>
                  <AvatarUpload onAvatarSelect={setAvatar} selectedAvatar={avatar} />
               </div>
               
               <div className="glass-panel p-6 rounded-3xl">
                  <h2 className="text-xl font-semibold mb-4 text-white">2. Voice Selection</h2>
                  <div className="grid grid-cols-3 gap-3">
                     {Object.values(VoiceName).map((v) => (
                       <button
                         key={v}
                         onClick={() => setVoice(v)}
                         className={`py-3 px-2 rounded-xl text-sm font-medium transition-all ${
                           voice === v 
                             ? 'bg-primary-600 text-white shadow-lg shadow-primary-600/25 ring-2 ring-primary-400/50' 
                             : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                         }`}
                       >
                         {v}
                       </button>
                     ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-3 text-center">
                    Select a voice profile for the generated speech.
                  </p>
               </div>
            </div>

            {/* Right Column: Script */}
            <div className="space-y-8 flex flex-col h-full">
              <div className="glass-panel p-6 rounded-3xl flex-1 flex flex-col">
                 <h2 className="text-xl font-semibold mb-4 text-white">3. Script</h2>
                 <div className="relative flex-1">
                   <textarea
                     value={text}
                     onChange={(e) => setText(e.target.value)}
                     placeholder="Type what your avatar should say... (e.g., 'Hello world, I am a digital human created with Gemini Veo.')"
                     className="w-full h-full min-h-[200px] bg-gray-900/50 border border-gray-700 rounded-xl p-4 text-gray-200 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 resize-none leading-relaxed"
                     maxLength={500}
                   />
                   <div className="absolute bottom-4 right-4 text-xs text-gray-500">
                     {text.length} / 500
                   </div>
                 </div>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={handleGenerate}
                  disabled={!avatar || !text}
                  className={`w-full py-5 rounded-2xl text-lg font-bold shadow-2xl transition-all
                    ${(!avatar || !text) 
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                      : 'bg-gradient-to-r from-primary-600 to-indigo-600 text-white hover:scale-[1.02] shadow-primary-600/30'
                    }
                  `}
                >
                  {(!avatar || !text) ? 'Incomplete Setup' : 'Generate Avatar Video'}
                  <i className="fa-solid fa-wand-magic-sparkles ml-2"></i>
                </button>
                <button 
                   onClick={handleChangeKey}
                   className="text-xs text-gray-500 hover:text-gray-300 transition-colors self-center"
                >
                   Switch API Key / Project
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loading View */}
        {appState === AppState.GENERATING && (
          <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
             <div className="relative w-32 h-32 mb-8">
               <div className="absolute inset-0 rounded-full border-4 border-gray-800"></div>
               <div className="absolute inset-0 rounded-full border-4 border-t-primary-500 border-r-transparent border-b-transparent border-l-transparent animate-spin"></div>
               <div className="absolute inset-4 rounded-full bg-gray-900 flex items-center justify-center">
                  <i className="fa-solid fa-brain text-4xl text-gray-700 animate-pulse"></i>
               </div>
             </div>
             <h2 className="text-3xl font-bold text-white mb-2">Creating Magic</h2>
             <p className="text-gray-400 max-w-md text-center">
               Gemini Veo is analyzing your avatar and synthesizing the video while the TTS engine processes your script. This usually takes about 30-60 seconds.
             </p>
             <div className="mt-8 flex gap-2">
                <span className="w-2 h-2 rounded-full bg-primary-500 animate-bounce delay-0"></span>
                <span className="w-2 h-2 rounded-full bg-primary-500 animate-bounce delay-150"></span>
                <span className="w-2 h-2 rounded-full bg-primary-500 animate-bounce delay-300"></span>
             </div>
          </div>
        )}

        {/* Result View */}
        {appState === AppState.RESULT && (
           <div className="flex flex-col items-center">
              <h2 className="text-2xl font-bold text-white mb-8">Your Avatar is Ready</h2>
              <ResultPlayer 
                videoUrl={generatedVideoUrl} 
                audioBuffer={generatedAudioBuffer} 
                onReset={reset} 
              />
           </div>
        )}

      </main>
    </div>
  );
};

export default App;