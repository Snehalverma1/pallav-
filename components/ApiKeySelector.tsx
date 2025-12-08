
import React, { useState, useEffect } from 'react';

interface ApiKeySelectorProps {
  onReady: () => void;
  forceReset?: boolean;
}

const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onReady, forceReset = false }) => {
  const [checking, setChecking] = useState(true);
  const [isAiStudioEnv, setIsAiStudioEnv] = useState(false);

  const checkKey = async () => {
    // 1. First, check if a valid API Key is already injected via Environment Variables (Vercel)
    // We skip this check if "forceReset" is true (user wants to change key)
    if (!forceReset && process.env.API_KEY && process.env.API_KEY.length > 5 && !process.env.API_KEY.includes("PLACEHOLDER")) {
      // Key found in Env Vars! Access granted immediately.
      onReady();
      return;
    }

    // 2. Check for Google AI Studio Environment (only works inside Google's editor)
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
    
    // If neither, we show the UI to ask for help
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
        // Fallback for standard web deployment
        alert("This button only works inside Google AI Studio.\n\nFor Vercel/Web: Go to your Vercel Project Settings > Environment Variables and add 'API_KEY'.");
      }
    } catch (e) {
      console.error("Selection failed", e);
    }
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
        
        <div className="text-gray-400 mb-8 text-left space-y-4">
          <p className="text-center">To use GenAvatar Studio on the web, you must provide your own Google Gemini API Key.</p>
          
          <div className="p-5 bg-gray-900 rounded-xl border border-gray-800 text-sm shadow-inner">
            <p className="font-bold text-gray-200 mb-3 border-b border-gray-800 pb-2">Setup Instructions:</p>
            <ol className="list-decimal pl-4 space-y-3 text-gray-400">
              <li>
                <span>Get a free/paid key from Google:</span>
                <a 
                  href="https://aistudio.google.com/app/apikey" 
                  target="_blank" 
                  className="block mt-2 text-center py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors border border-gray-700 font-semibold"
                >
                  <i className="fa-brands fa-google mr-2"></i> Get API Key
                </a>
              </li>
              <li>Go to your <b>Vercel Project Settings</b>.</li>
              <li>Navigate to <b>Environment Variables</b>.</li>
              <li>Add a new variable:
                <div className="mt-2 font-mono bg-black/30 p-2 rounded text-xs select-all">
                  <div className="text-primary-300">Key: API_KEY</div>
                  <div className="text-gray-500">Value: [Paste your key here]</div>
                </div>
              </li>
              <li><b>Redeploy</b> your application for changes to take effect.</li>
            </ol>
          </div>
        </div>

        {isAiStudioEnv && (
            <button
            onClick={handleSelectKey}
            className="w-full py-3 px-6 bg-gray-800 hover:bg-gray-700 rounded-xl font-semibold transition-all border border-gray-700"
            >
            I'm inside AI Studio (Debug)
            </button>
        )}
      </div>
    </div>
  );
};

export default ApiKeySelector;
