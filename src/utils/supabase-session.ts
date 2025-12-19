import { supabase } from "../lib/supabaseClient";

const SESSION_TIMEOUT_MS = 3000; // 3 secondes max pour getSession()
const MAX_RETRIES = 2;

/**
 * Nettoie toutes les clés Supabase corrompues du localStorage
 */
export function cleanupCorruptedSupabaseSession(): void {
  try {
    const keysToRemove: string[] = [];
    
    // Trouver toutes les clés Supabase
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('sb-') || key.includes('supabase'))) {
        keysToRemove.push(key);
      }
    }
    
    // Supprimer les clés corrompues
    keysToRemove.forEach(key => {
      try {
        localStorage.removeItem(key);
        console.log(`🧹 Nettoyé: ${key}`);
      } catch (e) {
        console.warn(`⚠️ Impossible de supprimer ${key}:`, e);
      }
    });
    
    if (keysToRemove.length > 0) {
      console.log(`✅ ${keysToRemove.length} clé(s) Supabase nettoyée(s)`);
    }
  } catch (error) {
    console.error('❌ Erreur lors du nettoyage:', error);
  }
}

/**
 * Récupère la session Supabase avec timeout et récupération automatique
 * @param timeoutMs Timeout en millisecondes (défaut: 3000ms)
 * @returns Promise avec la session ou null si timeout/erreur
 */
export async function getSessionSafe(timeoutMs: number = SESSION_TIMEOUT_MS): Promise<{
  session: any;
  error: Error | null;
}> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      // Créer une promesse avec timeout
      const sessionPromise = supabase.auth.getSession();
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`TIMEOUT: getSession() a pris plus de ${timeoutMs}ms`));
        }, timeoutMs);
      });

      const result = await Promise.race([sessionPromise, timeoutPromise]);
      
      // Si on arrive ici, la session a été récupérée avec succès
      return { session: (result as any).data?.session || null, error: null };
      
    } catch (error: any) {
      lastError = error;
      
      // Si c'est un timeout ou une erreur de session corrompue
      if (error.message?.includes('TIMEOUT') || error.message?.includes('corrupted')) {
        console.warn(`⚠️ Tentative ${attempt + 1}/${MAX_RETRIES + 1} échouée:`, error.message);
        
        // Nettoyer la session corrompue avant de réessayer
        if (attempt < MAX_RETRIES) {
          cleanupCorruptedSupabaseSession();
          
          // Attendre un peu avant de réessayer
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } else {
        // Autre erreur, ne pas réessayer
        return { session: null, error };
      }
    }
  }
  
  // Toutes les tentatives ont échoué
  console.error('❌ Impossible de récupérer la session après', MAX_RETRIES + 1, 'tentatives');
  return { session: null, error: lastError };
}

/**
 * Vérifie si la session est valide et non expirée
 */
export function isSessionValid(session: any): boolean {
  if (!session || !session.access_token || !session.expires_at) {
    return false;
  }
  
  // Vérifier si la session est expirée (avec une marge de 5 minutes)
  const expiresAt = session.expires_at * 1000; // Convertir en millisecondes
  const now = Date.now();
  const margin = 5 * 60 * 1000; // 5 minutes
  
  return expiresAt > (now + margin);
}

/**
 * Force la déconnexion et nettoie complètement la session
 */
export async function forceSignOut(): Promise<void> {
  try {
    // Nettoyer localStorage
    cleanupCorruptedSupabaseSession();
    
    // Essayer de se déconnecter (avec timeout)
    const signOutPromise = supabase.auth.signOut();
    const timeoutPromise = new Promise(resolve => setTimeout(resolve, 1000));
    await Promise.race([signOutPromise, timeoutPromise]);
  } catch (error) {
    console.warn('⚠️ Erreur lors de la déconnexion forcée (ignorée):', error);
  }
}

