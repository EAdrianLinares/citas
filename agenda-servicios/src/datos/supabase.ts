/** Cliente único de Supabase para toda la app (llaves públicas de .env.local). */
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const llaveAnon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!url || !llaveAnon) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env.local (ver .env.example).');
}

export const supabase = createClient(url, llaveAnon);
