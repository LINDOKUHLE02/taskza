import { supabase } from '@/lib/supabase';

export async function signCustomerPhoto(path: string): Promise<{ url: string | null; error: string | null }> {
  const cleanPath = path.trim();
  if (!cleanPath) return { url: null, error: null };

  const { data, error } = await supabase
    .storage
    .from('profile-photos')
    .createSignedUrl(cleanPath, 60 * 60);

  return {
    url: data?.signedUrl ?? null,
    error: error?.message ?? null,
  };
}
