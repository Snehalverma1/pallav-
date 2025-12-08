
import React, { useState, useEffect, useMemo } from 'react';
import { AppState, AvatarData, VoiceName, HistoryItem, User } from './types';
import ApiKeySelector from './components/ApiKeySelector';
import AvatarUpload from './components/AvatarUpload';
import ResultPlayer from './components/ResultPlayer';
import AuthScreen from './components/AuthScreen';
import PaymentModal from './components/PaymentModal';
import { generateTTS, generateAvatarVideo } from './services/geminiService';
import { saveGeneration, getHistory, deleteGeneration } from './services/db';
import { decodeAudioData } from './services/audioUtils';
import { getCurrentUser, logout, deductCredits, addCredits } from './services/authService';

const VIDEO_COST = 10; // Cost per generation

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.AUTH);
  const [user, setUser] = useState<User | null>(null);
  const [avatar, setAvatar] = useState<AvatarData | null>(null);
  const [text, setText] = useState<string>('');
  const [voice, setVoice] = useState<VoiceName>(VoiceName.Fenrir);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedAudioBuffer, setGeneratedAudioBuffer] = useState<AudioBuffer | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forceKeyReset, setForceKeyReset] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showPayment, setShowPayment] = useState(false);

  useEffect(() => {
    // Check for existing session
    const currentUser = getCurrentUser();
    if (currentUser) {
      setUser(currentUser);
      setAppState(AppState.API_CHECK);
    } else {
      setAppState(AppState.AUTH);
    }
  }, []);

  useEffect(() => {
    if (user && appState === AppState.INPUT) {
      loadHistory(user.id);
    }
  }, [user, appState]);

  // Calculate storage usage
  const storageUsage = useMemo(() => {
    let bytes = 0;
    history.forEach(item => {
      bytes += item.videoBlob.size;
      bytes += item.audioRawData.byteLength;
      bytes += (item.avatarPreview?.length || 0);
    });
    const mb = bytes / (1024 * 1024);
    return mb.toFixed(1);
  }, [history]);

  const loadHistory = async (userId: string) => {
    try {
      const items = await getHistory(userId);
      setHistory(items);
    } catch (e) {
      console.error("Failed to load history", e);
    }
  };

  const handleAuthSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    setAppState(AppState.API_CHECK);
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    setHistory([]);
    reset();
    setAppState(AppState.AUTH);
  };

  const handleApiReady = () => {
    setForceKeyReset(false);
    setAppState(AppState.INPUT);
  };

  const handlePaymentSuccess = (amount: number) => {
    if (user) {
      const updatedUser = addCredits(user.id, amount);
      setUser(updatedUser);
      setShowPayment(false);
      
      // Notification
      alert(`Payment Successful! ${amount} credits have been added to your wallet.`);

      if (errorMsg?.includes('credit')) {
        setErrorMsg(null);
      }
    }
  };

  const handleGenerate = async () => {
    if (!avatar || !text || !user) {
        setErrorMsg("Please provide both an avatar image and a script.");
        return;
    }

    // Credit Check
    if (user.credits < VIDEO_COST) {
      setErrorMsg(`Insufficient credits. You need ${VIDEO_COST} credits to generate a video.`);
      setShowPayment(true);
      return;
    }
    
    setAppState(AppState.GENERATING);
    setErrorMsg(null);

    try {
      // 1. Generate Audio
      const { audioBuffer, rawData: audioRawData } = await generateTTS(text, voice);
      setGeneratedAudioBuffer(audioBuffer);

      // 2. Generate Video
      const { videoUrl, videoBlob } = await generateAvatarVideo(avatar, text);
      setGeneratedVideoUrl(videoUrl);

      // 3. Save to Database
      const newItem: HistoryItem = {
        id: crypto.randomUUID(),
        userId: user.id,
        timestamp: Date.now(),
        text,
        voice,
        avatarPreview: avatar.base64,
        avatarMimeType: avatar.mimeType, 
        videoBlob,
        audioRawData
      };

      await saveGeneration(newItem);
      await loadHistory(user.id);

      // 4. Deduct Credits
      const updatedUser = deductCredits(user.id, VIDEO_COST);
      setUser(updatedUser);

      setAppState(AppState.RESULT);

    } catch (error: any) {
      console.error("Generation Error:", error);
      const msg = error?.message || JSON.stringify(error) || "An unexpected error occurred.";
      
      // Handle "Requested entity was not found" (404) explicitly
      if (msg.includes("Requested entity was not found") || msg.includes("404")) {
        setErrorMsg("The selected API Key/Project does not have access to the 'Veo' video model. This usually means billing is not enabled or the project is restricted.");
        setAppState(AppState.ERROR);
        return;
      }

      const displayMsg = msg.includes("400") 
        ? "The request was rejected. This image or text may have triggered safety filters." 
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
    // Clear the stored key so the user is forced to enter a new one
    localStorage.removeItem('gemini_api_key');
    setAppState(AppState.API_CHECK);
    setErrorMsg(null);
  };

  // Play a video from history
  const loadFromHistory = async (item: HistoryItem) => {
    setAppState(AppState.GENERATING);
    try {
      const videoUrl = URL.createObjectURL(item.videoBlob);
      const audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      const audioBuffer = await decodeAudioData(item.audioRawData, audioContext);

      setGeneratedVideoUrl(videoUrl);
      setGeneratedAudioBuffer(audioBuffer);
      setText(item.text);
      setVoice(item.voice);
      
      setAppState(AppState.RESULT);
    } catch (e) {
      console.error("Error loading history item", e);
      setAppState(AppState.INPUT);
    }
  };

  // Reuse the settings from a history item to create a NEW video
  const reuseSetup = (e: React.MouseEvent, item: HistoryItem) => {
    e.stopPropagation();
    setText(item.text);
    setVoice(item.voice);
    if (item.avatarPreview) {
      setAvatar({
        base64: item.avatarPreview,
        mimeType: item.avatarMimeType || 'image/jpeg'
      });
    }
    setAppState(AppState.INPUT);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteHistory = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Delete this video permanently?")) {
      if (user) {
        await deleteGeneration(id);
        await loadHistory(user.id);
      }
    }
  };

  if (appState === AppState.AUTH) {
    return <AuthScreen onSuccess={handleAuthSuccess} />;
  }

  if (appState === AppState.API_CHECK) {
    return <ApiKeySelector onReady={handleApiReady} forceReset={forceKeyReset} />;
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans selection:bg-primary-500/30 selection:text-primary-200">
      
      {showPayment && (
        <PaymentModal 
          onClose={() => setShowPayment(false)} 
          onSuccess={handlePaymentSuccess} 
        />
      )}

      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-purple-600 flex items-center justify-center shadow-lg shadow-primary-500/20">
              <i className="fa-solid fa-video text-white"></i>
            </div>
            <h1 className="text-xl font-bold tracking-tight">GenAvatar <span className="text-primary-400 font-light">Studio</span></h1>
          </div>
          <div className="flex gap-3 md:gap-4 items-center">
             {/* Credit Balance Badge */}
             {user && (
               <button 
                 onClick={() => setShowPayment(true)}
                 className="group flex items-center gap-2 bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-primary-500/50 px-4 py-1.5 rounded-full transition-all cursor-pointer"
               >
                 <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
                 <span className="text-sm font-bold text-gray-200 group-hover:text-white">{user.credits} Credits</span>
                 <i className="fa-solid fa-plus text-[10px] text-gray-500 group-hover:text-primary-400"></i>
               </button>
             )}

             <div className="hidden md:flex items-center text-sm text-gray-400 bg-gray-900 px-3 py-1.5 rounded-lg border border-gray-800">
                <i className="fa-solid fa-user-circle mr-2"></i>
                {user?.username}
             </div>
             
             <div className="h-6 w-px bg-gray-800 mx-1"></div>

             <button onClick={handleChangeKey} className="text-gray-500 hover:text-white transition-colors p-2" title="Change API Key">
               <i className="fa-solid fa-key"></i>
             </button>
             <button onClick={handleLogout} className="text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 border border-red-900/50 bg-red-900/10 hover:bg-red-900/30 px-3 py-1.5 rounded-lg text-xs">
               <i className="fa-solid fa-right-from-bracket"></i>
             </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12">
        
        {/* Error View */}
        {appState === AppState.ERROR && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-8 text-center mb-8 shadow-xl shadow-red-900/10">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-triangle-exclamation text-3xl text-red-400"></i>
            </div>
            <h2 className="text-red-400 text-xl font-bold mb-2">Generation Failed</h2>
            <p className="text-red-200/90 mb-8 font-medium max-w-lg mx-auto leading-relaxed">{errorMsg}</p>
            
            <div className="flex justify-center gap-4">
                <button 
                  onClick={() => setAppState(AppState.INPUT)} 
                  className="px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl transition-colors font-medium border border-gray-700"
                >
                  Modify Input
                </button>
                <button 
                  onClick={handleChangeKey} 
                  className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl transition-colors font-bold shadow-lg shadow-red-600/20 flex items-center gap-2"
                >
                  <i className="fa-solid fa-key"></i> Switch Project Key
                </button>
            </div>
          </div>
        )}

        {/* Input View */}
        {appState === AppState.INPUT && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 animate-fade-in">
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
                     placeholder="Type what your avatar should say...
PRO TIP: Use acting cues for better emotion!
Example: '(Whispering) I have a secret.' or '(Excitedly) This is amazing!'"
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
                  className={`w-full py-5 rounded-2xl text-lg font-bold shadow-2xl transition-all flex flex-col items-center justify-center relative overflow-hidden group
                    ${(!avatar || !text) 
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                      : 'bg-gradient-to-r from-primary-600 to-indigo-600 text-white hover:scale-[1.02] shadow-primary-600/30'
                    }
                  `}
                >
                  <div className="flex items-center">
                    <span>{(!avatar || !text) ? 'Incomplete Setup' : 'Generate Avatar Video'}</span>
                    <i className="fa-solid fa-wand-magic-sparkles ml-2"></i>
                  </div>
                  {(!(!avatar || !text)) && (
                    <span className="text-xs font-normal text-primary-200 mt-1 bg-black/20 px-3 py-0.5 rounded-full">
                      Cost: {VIDEO_COST} Credits
                    </span>
                  )}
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
                  <i className="fa-solid fa-face-smile-wink text-4xl text-gray-700 animate-pulse"></i>
               </div>
             </div>
             <h2 className="text-3xl font-bold text-white mb-2">Synthesizing Expression</h2>
             <p className="text-gray-400 max-w-md text-center">
               Generating an expressive, lifelike avatar loop and synthesizing natural speech. This creates a high-quality "dubbed" video effect.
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
              <h2 className="text-2xl font-bold text-white mb-8">Your Expressive Avatar is Ready</h2>
              <ResultPlayer 
                videoUrl={generatedVideoUrl} 
                audioBuffer={generatedAudioBuffer}
                text={text}
                onReset={reset} 
              />
           </div>
        )}

        {/* Database History Section */}
        {history.length > 0 && appState === AppState.INPUT && (
          <div className="mt-20 border-t border-gray-800 pt-10">
             <div className="flex items-center justify-between mb-6">
               <div className="flex items-center gap-4">
                  <h3 className="text-xl font-bold text-gray-200">
                      <i className="fa-solid fa-clock-rotate-left mr-2 text-primary-500"></i>
                      Your Gallery
                  </h3>
                  <div className="text-xs bg-gray-900 text-gray-500 px-3 py-1 rounded-full border border-gray-800" title="Space used on your device">
                    <i className="fa-solid fa-database mr-2"></i>
                    {storageUsage} MB used
                  </div>
               </div>
               <span className="text-xs text-gray-500 italic">
                 Saved locally. Available next time you visit.
               </span>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {history.map(item => (
                  <div 
                    key={item.id} 
                    onClick={() => loadFromHistory(item)}
                    className="glass-panel rounded-xl overflow-hidden group cursor-pointer hover:border-primary-500/50 transition-all hover:translate-y-[-2px] hover:shadow-xl hover:shadow-primary-500/10"
                  >
                    <div className="flex h-36">
                        <div className="w-32 bg-gray-900 relative">
                           <img 
                              src={`data:${item.avatarMimeType || 'image/jpeg'};base64,${item.avatarPreview}`} 
                              className="w-full h-full object-cover" 
                              alt="Avatar"
                           />
                           <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <i className="fa-solid fa-play text-white text-2xl drop-shadow-lg"></i>
                           </div>
                        </div>
                        <div className="flex-1 p-4 flex flex-col justify-between">
                           <div>
                             <div className="flex justify-between items-start mb-1">
                                <div className="text-xs text-primary-400 font-semibold uppercase tracking-wider">{item.voice}</div>
                                <span className="text-[10px] text-gray-600">{new Date(item.timestamp).toLocaleDateString()}</span>
                             </div>
                             <p className="text-sm text-gray-300 line-clamp-2 leading-relaxed h-10">{item.text}</p>
                           </div>
                           
                           <div className="flex justify-end items-center gap-2 pt-2 mt-2 border-t border-gray-700/50">
                              <button 
                                onClick={(e) => reuseSetup(e, item)}
                                className="text-xs text-gray-400 hover:text-white px-2 py-1 rounded hover:bg-gray-700 transition-colors flex items-center"
                                title="Use this avatar and text for a new video"
                              >
                                <i className="fa-solid fa-rotate-left mr-1"></i> Reuse
                              </button>
                              <button 
                                onClick={(e) => handleDeleteHistory(e, item.id)}
                                className="text-xs text-gray-600 hover:text-red-400 px-2 py-1 rounded hover:bg-red-500/10 transition-colors"
                                title="Delete"
                              >
                                <i className="fa-solid fa-trash-can"></i>
                              </button>
                           </div>
                        </div>
                    </div>
                  </div>
                ))}
             </div>
          </div>
        )}

      </main>
    </div>
  );
};

export default App;
