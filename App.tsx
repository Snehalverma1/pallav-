
import React, { useState, useEffect } from 'react';
import { AppState, AvatarData, VoiceName, HistoryItem, User, Actor } from './types';
import ResultPlayer from './components/ResultPlayer';
import AuthScreen from './components/AuthScreen';
import PaymentModal from './components/PaymentModal';
import AdminPanel from './components/AdminPanel';
import DubbingRecorder from './components/DubbingRecorder';
import { generateTTS } from './services/geminiService';
import { saveGeneration, getHistory, getActors } from './services/db';
import { decodeAudioData } from './services/audioUtils';
import { observeAuthState, logout, deductCredits, addCredits } from './services/authService';
import { testStorageConnection } from './services/storageService';

const VIDEO_COST = 5;

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.LOADING);
  const [user, setUser] = useState<User | null>(null);
  const [actors, setActors] = useState<Actor[]>([]);
  const [selectedActor, setSelectedActor] = useState<Actor | null>(null);
  const [text, setText] = useState<string>('');
  const [voice, setVoice] = useState<VoiceName>(VoiceName.Zephyr);
  const [tone, setTone] = useState<'Normal' | 'Whisper' | 'Cheerful' | 'Formal'>('Normal');
  const [storageReady, setStorageReady] = useState<boolean | null>(null);
  const [apiKeyReady, setApiKeyReady] = useState<boolean | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  const [tempAudioBuffer, setTempAudioBuffer] = useState<AudioBuffer | null>(null);
  const [tempAudioRaw, setTempAudioRaw] = useState<Uint8Array | null>(null);
  
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedAudioBuffer, setGeneratedAudioBuffer] = useState<AudioBuffer | null>(null);
  const [syncProgress, setSyncProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showPayment, setShowPayment] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    const unsubscribe = observeAuthState((currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        checkConnections();
        if (appState === AppState.LOADING || appState === AppState.AUTH) {
          setAppState(AppState.DASHBOARD);
        }
      } else {
        setUser(null);
        setAppState(AppState.AUTH);
      }
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
    };
  }, [appState]);

  const checkConnections = async () => {
    const storageRes = await testStorageConnection();
    setStorageReady(storageRes.success);
    
    if (window.aistudio) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      setApiKeyReady(hasKey);
    } else {
      setApiKeyReady(!!process.env.API_KEY);
    }
  };

  const handleOpenKeyPicker = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setApiKeyReady(true);
      if (appState === AppState.ERROR) {
        setAppState(AppState.DASHBOARD);
        setErrorMsg(null);
      }
    }
  };

  useEffect(() => {
    if (user && (appState === AppState.DASHBOARD || appState === AppState.ADMIN)) {
      loadHistory(user.id);
      loadActors();
    }
  }, [user, appState]);

  const loadHistory = async (userId: string) => {
    try {
      const items = await getHistory(userId);
      setHistory(items);
    } catch (e: any) { 
        if (e.message.includes('offline')) {
            setErrorMsg("Cloud history is currently unavailable. Working from local cache.");
        }
    }
  };

  const loadActors = async () => {
    try {
      const data = await getActors();
      setActors(data);
    } catch (e) { console.error("Actors load error:", e); }
  };

  const handleAuthSuccess = (u: User) => { setUser(u); setAppState(AppState.DASHBOARD); };
  const handleLogout = async () => { await logout(); setHistory([]); reset(); setAppState(AppState.AUTH); };

  const handleGenerate = async () => {
    if (!selectedActor || !text || !user) {
        setErrorMsg("Choose an actor and enter your script.");
        return;
    }
    if (!isOnline) {
        setErrorMsg("Voice synthesis requires an active internet connection.");
        return;
    }
    if (user.role !== 'admin' && user.credits < VIDEO_COST) {
      setShowPayment(true);
      return;
    }
    setAppState(AppState.GENERATING);
    setErrorMsg(null);

    try {
      const finalScript = tone !== 'Normal' ? `Say ${tone.toLowerCase()}ly: ${text}` : text;
      const { audioBuffer, rawData } = await generateTTS(finalScript, voice);
      setTempAudioBuffer(audioBuffer);
      setTempAudioRaw(rawData);
    } catch (error: any) {
      const msg = error?.message || "Vocal synthesis failed.";
      setErrorMsg(msg);
      setAppState(AppState.ERROR);
    }
  };

  const handleRecordingComplete = async (videoBlob: Blob) => {
    if (!user || !selectedActor || !tempAudioRaw || !tempAudioBuffer) return;

    try {
      setAppState(AppState.RECORDING);
      setSyncProgress(0);
      
      const avatarData: AvatarData = {
        base64: selectedActor.avatarBase64,
        mimeType: selectedActor.avatarMimeType
      };

      const newItem = await saveGeneration(
        user.id, 
        text, 
        voice, 
        avatarData, 
        videoBlob, 
        tempAudioRaw,
        selectedActor.name,
        (p) => setSyncProgress(p)
      );

      await deductCredits(user.id, VIDEO_COST);
      if (user.role !== 'admin') {
        setUser(prev => prev ? { ...prev, credits: prev.credits - VIDEO_COST } : null);
      }

      setGeneratedAudioBuffer(tempAudioBuffer);
      setGeneratedVideoUrl(newItem.videoUrl);
      setHistory(prev => [newItem, ...prev]);
      setAppState(AppState.RESULT);
    } catch (e: any) {
      setErrorMsg(e.message);
      setAppState(AppState.ERROR);
    }
  };

  const reset = () => {
    setAppState(AppState.DASHBOARD);
    setGeneratedVideoUrl(null);
    setGeneratedAudioBuffer(null);
    setTempAudioBuffer(null);
    setTempAudioRaw(null);
    setSyncProgress(0);
    setErrorMsg(null);
    checkConnections();
  };

  const loadFromHistory = async (item: HistoryItem) => {
    setAppState(AppState.GENERATING);
    try {
      const audioResponse = await fetch(item.audioUrl);
      const audioArrayBuffer = await audioResponse.arrayBuffer();
      const audioBytes = new Uint8Array(audioArrayBuffer);
      const audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      const audioBuffer = await decodeAudioData(audioBytes, audioContext);
      setGeneratedVideoUrl(item.videoUrl);
      setGeneratedAudioBuffer(audioBuffer);
      setText(item.text);
      setVoice(item.voice);
      setAppState(AppState.RESULT);
    } catch (e: any) { 
      setErrorMsg(e.message);
      setAppState(AppState.ERROR);
    }
  };

  if (appState === AppState.LOADING) return <div className="flex items-center justify-center min-h-screen bg-gray-950"><div className="w-10 h-10 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div></div>;
  if (appState === AppState.AUTH) return <AuthScreen onSuccess={handleAuthSuccess} />;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans selection:bg-primary-500/30">
      {showPayment && <PaymentModal onClose={() => setShowPayment(false)} onSuccess={(amt) => {
        addCredits(user!.id, amt);
        setUser(p => p ? {...p, credits: p.credits + amt} : null);
        setShowPayment(false);
      }} />}

      <header className="border-b border-white/5 bg-gray-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2.5 cursor-pointer group" onClick={reset}>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary-600 to-indigo-600 flex items-center justify-center shadow-xl group-hover:scale-105 transition-transform">
                <i className="fa-solid fa-clapperboard text-white"></i>
              </div>
              <h1 className="text-xl font-black tracking-tight text-white">GenAvatar</h1>
            </div>
            
            <nav className="hidden md:flex items-center gap-2">
              <button onClick={reset} className={`text-sm font-bold px-5 py-2 rounded-xl transition-all ${appState !== AppState.ADMIN ? 'bg-white/5 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}>Studio</button>
              {user?.role === 'admin' && (
                <button onClick={() => setAppState(AppState.ADMIN)} className={`text-sm font-bold px-5 py-2 rounded-xl transition-all ${appState === AppState.ADMIN ? 'bg-primary-600 text-white shadow-xl' : 'text-gray-500 hover:text-white'}`}>Actors</button>
              )}
            </nav>
          </div>
          
          <div className="flex gap-4 items-center">
             <div className="hidden sm:flex items-center gap-4 mr-4">
                <div className="flex flex-col items-end">
                   <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${isOnline ? (storageReady ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-gray-600') : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]'}`}></div>
                      <span className={`text-[9px] font-black uppercase tracking-widest ${isOnline ? (storageReady ? 'text-green-500' : 'text-gray-500') : 'text-red-500'}`}>{isOnline ? 'Cloud' : 'Offline'}</span>
                   </div>
                   <div onClick={handleOpenKeyPicker} className="flex items-center gap-2 cursor-pointer group/key">
                      <div className={`w-2 h-2 rounded-full ${apiKeyReady ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.6)]' : 'bg-amber-500 animate-pulse'}`}></div>
                      <span className={`text-[9px] font-black uppercase tracking-widest group-hover/key:underline ${apiKeyReady ? 'text-indigo-400' : 'text-amber-500'}`}>Gemini Key</span>
                   </div>
                </div>
                <div className="h-8 w-px bg-white/5"></div>
                <span className="text-xs font-bold text-gray-400 truncate max-w-[80px]">{user?.username}</span>
             </div>

             <div onClick={() => setShowPayment(true)} className="bg-gray-900 border border-white/5 px-4 py-1.5 rounded-full text-xs font-bold shadow-inner cursor-pointer hover:bg-gray-800 transition-colors text-right">
               <span className="text-primary-500 block leading-none">{user?.credits > 100000 ? '∞' : user?.credits}</span> 
               <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">Credits</span>
             </div>
             <button onClick={handleLogout} className="text-gray-500 hover:text-white transition-colors p-2 rounded-xl hover:bg-white/5">
               <i className="fa-solid fa-power-off text-lg"></i>
             </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {appState === AppState.ADMIN ? (
          <AdminPanel />
        ) : appState === AppState.RECORDING ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-8">
             <div className="relative w-32 h-32">
                <div className="absolute inset-0 border-4 border-indigo-500/10 rounded-full"></div>
                <div 
                  className="absolute inset-0 border-4 border-indigo-500 rounded-full transition-all duration-300"
                  style={{ 
                    clipPath: `polygon(50% 50%, 50% 0%, ${syncProgress > 25 ? '100% 0%,' : ''} ${syncProgress > 50 ? '100% 100%,' : ''} ${syncProgress > 75 ? '0% 100%,' : ''} 0% 0%, 50% 0%)`,
                    transform: `rotate(${syncProgress * 3.6}deg)`
                  }}
                ></div>
                <div className="absolute inset-0 flex items-center justify-center">
                   <span className="text-xl font-black text-white">{Math.round(syncProgress)}%</span>
                </div>
             </div>
             <div className="text-center">
                <h2 className="text-3xl font-black text-white">Cloud Syncing...</h2>
                <p className="text-gray-500 mt-2 max-w-xs mx-auto">
                  {syncProgress < 90 ? 'Uploading neural performance to Supabase Storage.' : 'Finalizing metadata in Cloud Firestore.'}
                </p>
             </div>
          </div>
        ) : appState === AppState.GENERATING && tempAudioBuffer && selectedActor ? (
          <DubbingRecorder 
            actor={selectedActor} 
            audioBuffer={tempAudioBuffer} 
            onComplete={handleRecordingComplete} 
            onError={(m) => { setErrorMsg(m); setAppState(AppState.ERROR); }} 
          />
        ) : appState === AppState.GENERATING ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-8">
             <div className="w-20 h-20 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
             <div className="text-center">
                <h2 className="text-3xl font-black text-white">Synthesizing Voice</h2>
                <p className="text-gray-500 mt-2">Gemini is performing your script...</p>
             </div>
          </div>
        ) : appState === AppState.RESULT ? (
          <ResultPlayer videoUrl={generatedVideoUrl} audioBuffer={generatedAudioBuffer} text={text} onReset={reset} />
        ) : appState === AppState.ERROR ? (
          <div className="text-center py-20 max-w-md mx-auto">
            <div className="w-20 h-20 bg-red-500/10 text-red-500 rounded-3xl flex items-center justify-center mx-auto mb-8 text-3xl shadow-2xl shadow-red-500/10">
              <i className="fa-solid fa-triangle-exclamation"></i>
            </div>
            <p className="text-white text-xl font-bold mb-3">Dubbing Failed</p>
            <p className="text-gray-500 mb-8 text-sm leading-relaxed">{errorMsg}</p>
            <button onClick={reset} className="w-full bg-gray-800 py-4 rounded-2xl font-bold hover:bg-gray-700 transition-colors">Return to Studio</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 animate-fade-in">
            <div className="lg:col-span-8 space-y-12">
               <section>
                 <div className="flex items-center justify-between mb-8">
                    <h2 className="text-2xl font-black text-white">Studio Actors</h2>
                 </div>
                 <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-6">
                   {actors.length === 0 ? (
                     <div className="col-span-full py-24 text-center glass-panel rounded-[2.5rem] border-2 border-dashed border-white/5">
                        <i className="fa-solid fa-ghost text-4xl text-gray-800 mb-6"></i>
                        <p className="text-gray-500 font-medium">Cloud Library is empty.</p>
                     </div>
                   ) : (
                     actors.map(actor => (
                       <div key={actor.id} onClick={() => setSelectedActor(actor)} className={`group relative aspect-[3/4] rounded-[2rem] overflow-hidden cursor-pointer border-4 transition-all duration-500 ${selectedActor?.id === actor.id ? 'border-primary-500 scale-[1.03] shadow-[0_20px_60px_-15px_rgba(99,102,241,0.5)]' : 'border-transparent hover:border-white/10'}`}>
                          <img src={`data:${actor.avatarMimeType};base64,${actor.avatarBase64}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                          <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-transparent p-5 flex flex-col justify-end">
                            <p className="text-sm font-black text-white">{actor.name}</p>
                          </div>
                       </div>
                     ))
                   )}
                 </div>
               </section>
            </div>

            <div className="lg:col-span-4">
               <div className="glass-panel p-8 rounded-[2.5rem] sticky top-28 space-y-8 border border-white/5 shadow-2xl">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-widest mb-5">Voice</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.values(VoiceName).map(v => (
                        <button key={v} onClick={() => setVoice(v)} className={`py-2.5 rounded-xl text-[10px] font-black transition-all border ${voice === v ? 'bg-primary-600 border-primary-400 text-white' : 'bg-gray-950 border-gray-800 text-gray-500'}`}>{v}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-widest mb-5">Script</h3>
                    <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type what you want the actor to say..." className="w-full bg-gray-950 border border-gray-800 rounded-2xl p-5 text-sm h-48 focus:border-primary-500 outline-none transition-all resize-none shadow-inner" />
                  </div>
                  <button onClick={handleGenerate} disabled={!selectedActor || !text || !isOnline} className="w-full py-5 bg-gradient-to-r from-primary-600 to-indigo-600 rounded-2xl font-black hover:scale-[1.02] transition-all disabled:opacity-20">
                    Dub Performance
                  </button>
               </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
