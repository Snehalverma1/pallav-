
import React, { useState, useEffect } from 'react';
import { Actor } from '../types';
import { getActors, saveActor, deleteActor } from '../services/db';
import { isSupabaseConfigured, testStorageConnection, BUCKET_NAME } from '../services/storageService';
import { getCurrentUser } from '../services/authService';

const AdminPanel: React.FC = () => {
  const [actors, setActors] = useState<Actor[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Professional');
  const [loading, setLoading] = useState(false);
  const [testStatus, setTestStatus] = useState<{success: boolean, message: string} | null>(null);
  const [error, setError] = useState<string | null>(null);
  const user = getCurrentUser();
  
  useEffect(() => { loadActors(); }, []);

  const loadActors = async () => {
    const data = await getActors();
    setActors(data);
  };

  const handleTestConnection = async () => {
    setTestStatus(null);
    const result = await testStorageConnection();
    setTestStatus(result);
  };

  // Guard: Only allow admins
  if (user?.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <i className="fa-solid fa-lock text-5xl text-gray-800 mb-6"></i>
        <h2 className="text-2xl font-black text-white">Access Denied</h2>
        <p className="text-gray-500">You do not have administrative privileges.</p>
      </div>
    );
  }

  const handleAddActor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name || !imageFile || !videoFile) return;

    setLoading(true);
    try {
      await saveActor(name, category, imageFile, videoFile);
      setName('');
      setImageFile(null);
      setImagePreview(null);
      setVideoFile(null);
      setVideoPreview(null);
      loadActors();
      handleTestConnection();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);

  const sqlFix = `
-- 🛠️ THE ULTIMATE SUPABASE FIX FOR: ${BUCKET_NAME}
-- 1. Create/Force Public Status (Limit increased to 100MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('${BUCKET_NAME}', '${BUCKET_NAME}', true, 104857600, '{video/mp4,video/webm,audio/pcm,image/png,image/jpeg}')
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 104857600;

-- 2. Wipe existing policy conflicts
DROP POLICY IF EXISTS "studio_all_insert" ON storage.objects;
DROP POLICY IF EXISTS "studio_all_select" ON storage.objects;
DROP POLICY IF EXISTS "studio_all_update" ON storage.objects;
DROP POLICY IF EXISTS "studio_all_delete" ON storage.objects;

-- 3. Apply totally unrestricted public access
CREATE POLICY "studio_all_insert" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = '${BUCKET_NAME}');
CREATE POLICY "studio_all_select" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = '${BUCKET_NAME}');
CREATE POLICY "studio_all_update" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id = '${BUCKET_NAME}');
CREATE POLICY "studio_all_delete" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = '${BUCKET_NAME}');
  `.trim();

  return (
    <div className="max-w-6xl mx-auto space-y-12 animate-fade-in pb-20">
      <div className="flex flex-col md:flex-row gap-6 glass-panel p-8 rounded-[2.5rem] border border-white/5 shadow-2xl">
          <div className="flex-1 flex items-center gap-6">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-lg transition-colors ${testStatus?.success ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                  <i className={`fa-solid ${testStatus?.success ? 'fa-cloud-check' : 'fa-cloud-slash'}`}></i>
              </div>
              <div>
                  <h3 className="text-lg font-black text-white">Cloud Sync Diagnostic</h3>
                  <p className="text-sm text-gray-500">Targeting bucket: <code className="text-primary-400 font-bold">"${BUCKET_NAME}"</code></p>
              </div>
          </div>
          <button onClick={handleTestConnection} className="px-8 py-4 bg-white/5 hover:bg-white/10 rounded-2xl text-xs font-black text-white transition-all border border-white/10">Run Diagnostic</button>
      </div>

      {(testStatus && !testStatus.success) && (
        <div className="bg-amber-500/10 border border-amber-500/30 p-8 rounded-[2.5rem] space-y-6">
           <h3 className="text-lg font-black text-amber-500">Setup Guide: Manual Step Required</h3>
           <div className="grid md:grid-cols-2 gap-8 text-sm">
              <div className="space-y-4">
                  <p className="text-gray-300">You must manually create the bucket in your Supabase Dashboard if the diagnostic failed.</p>
                  <ol className="list-decimal ml-5 space-y-2 text-gray-400">
                      <li>Go to <strong>Storage</strong> in Supabase Dashboard.</li>
                      <li>Click <strong>New Bucket</strong>.</li>
                      <li>Name it <strong>exactly</strong>: <code className="text-white font-bold">${BUCKET_NAME}</code></li>
                      <li>Toggle <strong>Public</strong> to ON.</li>
                  </ol>
              </div>
              <div className="space-y-4">
                  <p className="text-xs font-bold text-gray-300 uppercase">Run this fix in the SQL Editor:</p>
                  <pre className="text-[10px] bg-black/40 p-4 rounded-xl border border-white/5 text-primary-300 overflow-x-auto h-32">{sqlFix}</pre>
                  <button onClick={() => { navigator.clipboard.writeText(sqlFix); alert("SQL Copied!"); }} className="bg-primary-600 px-4 py-2 rounded text-xs font-bold text-white">Copy SQL Fix</button>
              </div>
           </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-8 items-start">
        <div className="w-full md:w-1/3 glass-panel p-8 rounded-[2rem] border border-white/5 shadow-2xl sticky top-24">
            <h2 className="text-xl font-bold mb-6 text-white">Register Actor</h2>
            <form onSubmit={handleAddActor} className="space-y-5">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Actor Name" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-3 text-sm text-white focus:border-primary-500 outline-none" />
              <div className="grid grid-cols-2 gap-3">
                <div onClick={() => document.getElementById('actor-img')?.click()} className="aspect-square border-2 border-dashed border-gray-800 rounded-xl flex items-center justify-center cursor-pointer hover:border-primary-500 overflow-hidden relative">
                  {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover" /> : <i className="fa-solid fa-image text-gray-700"></i>}
                  <input id="actor-img" type="file" hidden accept="image/*" onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) { setImageFile(f); const r = new FileReader(); r.onloadend = () => setImagePreview(r.result as string); r.readAsDataURL(f); }
                  }} />
                </div>
                <div onClick={() => document.getElementById('actor-vid')?.click()} className="aspect-square border-2 border-dashed border-gray-800 rounded-xl flex items-center justify-center cursor-pointer hover:border-primary-500 overflow-hidden relative">
                  {videoPreview ? <video src={videoPreview} className="w-full h-full object-cover" muted /> : <i className="fa-solid fa-video text-gray-700"></i>}
                  <input id="actor-vid" type="file" hidden accept="video/*" onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) { setVideoFile(f); setVideoPreview(URL.createObjectURL(f)); }
                  }} />
                </div>
              </div>
              <button type="submit" disabled={loading || !name || !imageFile || !videoFile} className="w-full py-4 bg-primary-600 hover:bg-primary-500 text-white rounded-xl font-black disabled:opacity-30">
                {loading ? 'Processing...' : 'Add to Library'}
              </button>
              {error && <p className="text-[10px] text-red-500 text-center font-bold">{error}</p>}
            </form>
        </div>

        <div className="w-full md:w-2/3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
            {actors.map(actor => (
              <div key={actor.id} className="glass-panel group relative rounded-3xl overflow-hidden border border-white/5 hover:border-primary-500 transition-all shadow-xl">
                <div className="aspect-[3/4] overflow-hidden relative">
                  <img src={`data:${actor.avatarMimeType};base64,${actor.avatarBase64}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                </div>
                <div className="p-4 bg-gray-950/80 backdrop-blur-md flex justify-between items-center">
                  <div className="truncate">
                    <div className="text-xs font-black text-white truncate">{actor.name}</div>
                    <div className="text-[10px] text-gray-500 uppercase">{actor.category}</div>
                  </div>
                  <button onClick={() => deleteActor(actor.id).then(loadActors)} className="w-8 h-8 rounded-lg text-gray-700 hover:text-red-500"><i className="fa-solid fa-trash-can text-xs"></i></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
