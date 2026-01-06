
import { createClient } from 'https://esm.sh/@supabase/supabase-js@^2.45.0';

export const BUCKET_NAME = 'genavatar_studio'; 

const SUPABASE_URL = 'https://cdrbdnkexqmhkcsmnovq.supabase.co'; 
const SUPABASE_ANON_KEY: string = 'sb_publishable_n_TCYkLhdaALCDG5vpE9xQ_xBqXHfkb'; 

export const isSupabaseConfigured = () => {
  return SUPABASE_ANON_KEY !== 'YOUR_ANON_PUBLIC_KEY' && SUPABASE_ANON_KEY.length > 20;
};

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const testStorageConnection = async () => {
  try {
    const { data, error } = await supabase.storage.from(BUCKET_NAME).list('', { limit: 1 });
    
    if (error) {
        if (error.message.includes('not found')) {
            return { 
                success: false, 
                message: `The bucket "${BUCKET_NAME}" does not exist in Supabase. You must manually create it as a PUBLIC bucket.` 
            };
        }
        throw error;
    }
    return { success: true, message: `Successfully connected to "${BUCKET_NAME}". Storage is active.` };
  } catch (err: any) {
    console.error("Storage Test Failed:", err);
    return { success: false, message: `Error: ${err.message}` };
  }
};

export const uploadFile = async (
  path: string, 
  blob: Blob, 
  onProgress?: (percent: number) => void
): Promise<string> => {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase Key Missing");
  }

  // Supabase v2 supports onUploadProgress in the options object
  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(path, blob, {
      cacheControl: '3600',
      upsert: true,
      contentType: blob.type,
      // @ts-ignore - Some type definitions might miss this but it works in v2
      onUploadProgress: (progress) => {
        if (onProgress && progress.totalBytes) {
          const percent = (progress.bytesTransferred / progress.totalBytes) * 100;
          onProgress(percent);
        }
      }
    });

  if (error) {
    console.error('[Supabase Upload Failed]', error);
    if (error.message.toLowerCase().includes('row-level security') || error.message.toLowerCase().includes('policy')) {
      throw new Error(`PERMISSION_DENIED: Access blocked to "${BUCKET_NAME}". Check RLS policies.`);
    }
    throw new Error(`Upload Failed: ${error.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(path);

  return urlData.publicUrl;
};

export const deleteFile = async (path: string): Promise<void> => {
  await supabase.storage.from(BUCKET_NAME).remove([path]);
};
