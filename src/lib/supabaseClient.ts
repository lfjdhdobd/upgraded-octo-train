import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

console.log("dY\"? Supabase Config:", {
  url: supabaseUrl ? "ƒo. URL Found" : "ƒ?O URL Missing",
  key: supabaseKey ? "ƒo. Key Found" : "ƒ?O Key Missing",
});

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Missing Supabase credentials. Please check your .env.local file."
  );
}

// Default client keeps the current user session.
// Configuration optimisée pour éviter les sessions corrompues
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    // Utiliser localStorage par défaut (géré automatiquement par Supabase)
    // Le nettoyage automatique dans main.tsx et getSessionSafe() gère les sessions corrompues
  },
  // Configuration globale pour éviter les timeouts
  global: {
    headers: {
      'x-client-info': 'hse-incidents-app',
    },
  },
});

// Secondary client avoids persisting session so that sign-up operations
// do not override the currently connected user.
export const supabaseNoSession = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

console.log("ƒo. Supabase clients initialized successfully!");
