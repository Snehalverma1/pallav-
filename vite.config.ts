
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Casting process to any avoids TypeScript errors in some CI/CD environments
  const env = loadEnv(mode, (process as any).cwd(), '');

  // CRITICAL FIX: Vercel injects variables into process.env. 
  // We must check process.env.API_KEY explicitly if env.API_KEY (from .env file) is missing.
  const apiKey = process.env.API_KEY || env.API_KEY || '';

  return {
    plugins: [react()],
    define: {
      // This maps the code's process.env.API_KEY to the literal string value at build time
      'process.env.API_KEY': JSON.stringify(apiKey)
    },
    server: {
      port: 3000
    }
  };
});
