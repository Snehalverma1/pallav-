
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
      <div className="max-w-md w-full glass-panel p-8 rounded-2xl shadow-2xl text-center">
        <div className="mb-6 bg-primary-500/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto text-primary-400">
           <i className="fa-solid fa-key text-2xl"></i>
        </div>
        
        <h1 className="text-2xl font-bold mb-4">
          Setup Required
        </h1>
        
        <div className="text-gray-400 mb-8 text-left space-y-4">
          <p className="text-center">To use GenAvatar Studio on the web, you need to configure your API Key.</p>
          
          <div className="p-4 bg-gray-900 rounded-lg border border-gray-800 text-sm">
            <p className="font-bold text-gray-200 mb-2">How to fix:</p>
            <ol className="list-decimal pl-4 space-y-2 text-gray-400">
              <li>Go to <a href="https://aistudio.google.com/app/apikey" target="_blank" className="text-primary-400 underline">Google AI Studio</a> and get a Key.</li>
              <li>Go to your Vercel Dashboard for this project.</li>
              <li>Navigate to <b>Settings &gt; Environment Variables</b>.</li>
              <li>Add a new variable:
                <br/><code className="text-primary-300">Key: API_KEY</code>
                <br/><code className="text-primary-300">Value: [Your_Key_Here]</code>
              </li>
              <li>Redeploy your application.</li>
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
