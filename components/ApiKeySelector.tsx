
import React, { useState, useEffect } from 'react';

interface ApiKeySelectorProps {
  onReady: () => void;
  forceReset?: boolean;
}

const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onReady, forceReset = false }) => {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkKeyStatus = async () => {
      try {
        if (window.aistudio) {
          const hasKey = await window.aistudio.hasSelectedApiKey();
          if (hasKey && !forceReset) {
            onReady();
            return;
          }
        }
      } catch (e) {
        console.error("Error checking API key status:", e);
      }
      setChecking(false);
    };

    checkKeyStatus();
  }, [onReady, forceReset]);

  const handleOpenSelectKey = async () => {
    try {
      if (window.aistudio) {
        await window.aistudio.openSelectKey();
        onReady();
      } else {
        alert("API Key selection is only available within the AI Studio environment.");
      }
    } catch (e) {
      console.error("Failed to open key selector:", e);
    }
  };

  if (checking) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-300">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500 mb-4"></div>
        <p className="font-medium">Verifying Secure Access...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-10 animate-fade-in">
      <div className="w-full glass-panel p-10 rounded-[2.5rem] shadow-2xl text-center border border-white/5 bg-gray-900/40">
        <div className="mb-8 bg-primary-500/10 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto text-primary-400 rotate-3 border border-primary-500/20 shadow-lg shadow-primary-500/10">
           <i className="fa-solid fa-shield-halved text-4xl"></i>
        </div>
        
        <h1 className="text-3xl font-bold mb-4 tracking-tight">Security & API Access</h1>
        
        <div className="text-gray-400 mb-10 text-center space-y-4 max-w-sm mx-auto">
          <p className="text-lg leading-relaxed">
            To unlock AI generation and dubbing, please select your authorized API project.
          </p>
          
          <div className="py-4 px-6 bg-gray-950/50 rounded-2xl border border-gray-800 text-xs shadow-inner text-left space-y-2">
            <div className="flex items-center gap-2 text-primary-400">
                <i className="fa-solid fa-circle-info"></i>
                <span className="font-bold uppercase tracking-widest">Requirements</span>
            </div>
            <ul className="space-y-1 text-gray-500">
              <li>• Active Google Cloud Project</li>
              <li>• Billing enabled for Vertex AI / Gemini</li>
              <li>• Key stored securely in your browser session</li>
            </ul>
          </div>
        </div>

        <button
          onClick={handleOpenSelectKey}
          className="w-full py-5 px-8 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-500 hover:to-indigo-500 rounded-2xl font-bold transition-all shadow-xl shadow-primary-600/20 transform hover:scale-[1.02] active:scale-95 text-white"
        >
          Select Project Key
        </button>
        
        <p className="mt-8 text-[10px] text-gray-600 uppercase font-bold tracking-[0.2em]">
          Cloud Auth Managed by AI Studio
        </p>
      </div>
    </div>
  );
};

export default ApiKeySelector;
