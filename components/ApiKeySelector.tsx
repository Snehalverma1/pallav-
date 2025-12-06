import React, { useState, useEffect } from 'react';

interface ApiKeySelectorProps {
  onReady: () => void;
  forceReset?: boolean;
}

const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onReady, forceReset = false }) => {
  const [checking, setChecking] = useState(!forceReset);

  const checkKey = async () => {
    // If we are forced to reset, skip the auto-check and show the UI immediately
    if (forceReset) {
      setChecking(false);
      return;
    }

    try {
      if (window.aistudio && await window.aistudio.hasSelectedApiKey()) {
        onReady();
      } else {
        setChecking(false);
      }
    } catch (e) {
      console.error("Error checking API key:", e);
      setChecking(false);
    }
  };

  useEffect(() => {
    checkKey();
  }, [onReady, forceReset]);

  const handleSelectKey = async () => {
    try {
      if (window.aistudio) {
        await window.aistudio.openSelectKey();
        // Assume success after dialog interaction. 
        // The user has selected a key, so we proceed to the app.
        onReady();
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
          {forceReset ? "Access Denied" : "Access Required"}
        </h1>
        
        <p className="text-gray-400 mb-8">
          {forceReset 
            ? "The previously selected project does not have access to the Gemini Veo model. You must select a PAID Google Cloud Project."
            : "To generate video avatars, you must select a Google Cloud Project with billing enabled (Gemini Veo is a paid model)."
          }
        </p>
        
        <button
          onClick={handleSelectKey}
          className="w-full py-3 px-6 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-500 hover:to-indigo-500 rounded-xl font-semibold transition-all shadow-lg shadow-primary-500/20 flex items-center justify-center gap-2"
        >
          <span>{forceReset ? "Select Different Project" : "Select Paid Project Key"}</span>
          <i className="fa-solid fa-arrow-right"></i>
        </button>

        <div className="mt-6 text-xs text-gray-500">
          <p className="mb-2">Ensure 'Generative AI API' is enabled in your project.</p>
          <a 
            href="https://ai.google.dev/gemini-api/docs/billing" 
            target="_blank" 
            rel="noopener noreferrer"
            className="hover:text-primary-400 underline decoration-dotted"
          >
            Billing documentation
          </a>
        </div>
      </div>
    </div>
  );
};

export default ApiKeySelector;