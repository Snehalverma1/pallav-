
import React, { useState, useEffect } from 'react';

interface ApiKeySelectorProps {
  onReady: () => void;
  forceReset?: boolean;
}

const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onReady, forceReset = false }) => {
  const [checking, setChecking] = useState(true);
  const [isAiStudioEnv, setIsAiStudioEnv] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualKey, setManualKey] = useState('');

  const checkKey = async () => {
    // 1. Check if a valid API Key is already injected via Environment Variables
    if (!forceReset && process.env.API_KEY && process.env.API_KEY.length > 5 && !process.env.API_KEY.includes("PLACEHOLDER")) {
      onReady();
      return;
    }

    // 2. Check Local Storage (Fallback for manual entry)
    const storedKey = localStorage.getItem('gemini_api_key');
    if (!forceReset && storedKey && storedKey.length > 10) {
      onReady();
      return;
    }

    // 3. Check for Google AI Studio Environment
    try {
      if (window.aistudio) {
        setIsAiStudioEnv(true);
        if (!forceReset && await window.aistudio.hasSelectedApiKey()) {
          onReady();
          return;
        }
      }
    } catch (e) {
      console.error("Error checking AI Studio context:", e);
    }
    
    // If neither, we show the UI
    setChecking(false);
  };

  useEffect(() => {
    checkKey();
  }, [onReady, forceReset]);

  const handleSelectKey = async () => {
    try {
      if (window.aistudio) {
        await window.aistudio.openSelectKey();
        onReady();
      } else {
        alert("This feature is only available in Google AI Studio.");
      }
    } catch (e) {
      console.error("Selection failed", e);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualKey.length < 20) {
      alert("Please enter a valid API Key.");
      return;
    }
    localStorage.setItem('gemini_api_key', manualKey);
    onReady();
  };

  if (checking) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-gray-300">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500 mb-4"></div>
        <p>Verifying API Access...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-gray-950 text-white">
      <div className="max-w-lg w-full glass-panel p-8 rounded-2xl shadow-2xl text-center">
        <div className="mb-6 bg-primary-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto text-primary-400">
           <i className="fa-solid fa-key text-2xl"></i>
        </div>
        
        <h1 className="text-2xl font-bold mb-4">
          API Key Required
        </h1>

        {showManualInput ? (
          <form onSubmit={handleManualSubmit} className="text-left animate-fade-in">
            <label className="block text-sm font-medium text-gray-300 mb-2">Paste your Gemini API Key</label>
            <input 
              type="text" 
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 mb-4 text-white focus:ring-2 focus:ring-primary-500 focus:outline-none"
            />
            <button 
              type="submit"
              className="w-full py-3 bg-primary-600 hover:bg-primary-500 rounded-xl font-bold transition-colors"
            >
              Save & Continue
            </button>
            <button 
              type="button"
              onClick={() => setShowManualInput(false)}
              className="w-full py-2 mt-2 text-sm text-gray-400 hover:text-white"
            >
              Cancel
            </button>
          </form>
        ) : (
          <div className="text-gray-400 mb-8 text-left space-y-4">
            <p className="text-center">To use GenAvatar Studio on the web, you must provide your own Google Gemini API Key.</p>
            
            <div className="p-5 bg-gray-900 rounded-xl border border-gray-800 text-sm shadow-inner">
              <p className="font-bold text-gray-200 mb-3 border-b border-gray-800 pb-2">Setup Instructions:</p>
              <ol className="list-decimal pl-4 space-y-3 text-gray-400">
                <li>
                  <span>Get a key from Google:</span>
                  <a 
                    href="https://aistudio.google.com/app/apikey" 
                    target="_blank" 
                    className="block mt-2 text-center py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors border border-gray-700 font-semibold"
                  >
                    <i className="fa-brands fa-google mr-2"></i> Get API Key
                  </a>
                </li>
                <li>Go to Vercel Settings &gt; Environment Variables.</li>
                <li>Add <code>API_KEY</code> with your value.</li>
                <li>Redeploy.</li>
              </ol>
            </div>

            <div className="text-center pt-2">
              <p className="text-sm text-gray-500 mb-3">Deployment issue? Enter key manually to bypass.</p>
              <button 
                onClick={() => setShowManualInput(true)}
                className="text-primary-400 hover:text-primary-300 underline font-medium"
              >
                Enter Key Manually
              </button>
            </div>
          </div>
        )}

        {isAiStudioEnv && !showManualInput && (
            <button
            onClick={handleSelectKey}
            className="w-full py-3 px-6 bg-gray-800 hover:bg-gray-700 rounded-xl font-semibold transition-all border border-gray-700 mt-4"
            >
            I'm inside AI Studio (Debug)
            </button>
        )}
      </div>
    </div>
  );
};

export default ApiKeySelector;
