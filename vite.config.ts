
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, (process as any).cwd(), '');

  const apiKey = process.env.API_KEY || env.API_KEY || '';
  const supabaseKey = process.env.SUPABASE_KEY || env.SUPABASE_KEY || '';

  return {
    plugins: [react()],
    define: {
      'process.env.API_KEY': JSON.stringify(apiKey),
      'process.env.SUPABASE_KEY': JSON.stringify(supabaseKey)
    },
    server: {
      port: 3000
    }
  };
});
