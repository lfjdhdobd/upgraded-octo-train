import React, { createContext, useContext, useEffect, useState } from "react";
import { User as SupabaseUser, Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabaseClient";
import { getSessionSafe, cleanupCorruptedSupabaseSession, isSessionValid } from "../utils/supabase-session";

interface AuthContextType {
  user: SupabaseUser | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active session on mount with timeout protection
    const checkSession = async () => {
      try {
        console.log("🔐 Checking Supabase session...");
        
        // Utiliser getSessionSafe avec timeout pour éviter les blocages
        const { session, error } = await getSessionSafe(3000);
        
        if (error) {
          console.error("❌ Erreur lors de la récupération de la session:", error.message);
          
          // Si c'est un timeout, nettoyer et continuer sans session
          if (error.message?.includes('TIMEOUT')) {
            console.warn("⚠️ Timeout détecté - nettoyage de la session corrompue...");
            cleanupCorruptedSupabaseSession();
          }
          
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }
        
        // Vérifier si la session est valide
        if (session && !isSessionValid(session)) {
          console.warn("⚠️ Session expirée ou invalide");
          cleanupCorruptedSupabaseSession();
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }
        
        setSession(session);
        setUser(session?.user ?? null);
        console.log("✅ Session check complete:", session ? "User logged in" : "No user");

        // Ensure a profile exists in `users` table for this auth user
        try {
          const user = session?.user;
          if (user) {
            const profile = {
              id: user.id,
              email: user.email,
              full_name: (user.user_metadata as any)?.full_name || user.email,
              role: (user.user_metadata as any)?.role || "employee",
            };
            
            // Ajouter un timeout pour l'upsert aussi
            const upsertPromise = supabase.from("users").upsert(profile);
            const timeoutPromise = new Promise((_, reject) => 
              setTimeout(() => reject(new Error('UPSERT_TIMEOUT')), 5000)
            );
            
            try {
              const { error: upsertError } = await Promise.race([upsertPromise, timeoutPromise]) as any;
              if (upsertError) console.warn("Could not upsert user profile:", upsertError.message);
              else console.log("✅ Upserted user profile in `users` table");
            } catch (e: any) {
              if (e.message === 'UPSERT_TIMEOUT') {
                console.warn("⚠️ Timeout lors de l'upsert du profil (ignoré)");
              } else {
                throw e;
              }
            }
          }
        } catch (e) {
          console.error("Error upserting profile:", e);
        }
      } catch (error) {
        console.error("❌ Error checking session:", error);
        setSession(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkSession();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("🔄 Auth state changed:", event);
      
      // Vérifier si la session est valide avant de l'utiliser
      if (session && !isSessionValid(session)) {
        console.warn("⚠️ Session invalide reçue, nettoyage...");
        cleanupCorruptedSupabaseSession();
        setSession(null);
        setUser(null);
        setLoading(false);
        return;
      }
      
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);

      // Upsert profile on auth state changes (avec timeout)
      try {
        const user = session?.user;
        if (user) {
          const profile = {
            id: user.id,
            email: user.email,
            full_name: (user.user_metadata as any)?.full_name || user.email,
            role: (user.user_metadata as any)?.role || "employee",
          };
          
          const upsertPromise = supabase.from("users").upsert(profile);
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('UPSERT_TIMEOUT')), 5000)
          );
          
          try {
            const { error: upsertError } = await Promise.race([upsertPromise, timeoutPromise]) as any;
            if (upsertError) console.warn("Could not upsert user profile:", upsertError.message);
            else console.log("✅ Upserted user profile in `users` table");
          } catch (e: any) {
            if (e.message === 'UPSERT_TIMEOUT') {
              console.warn("⚠️ Timeout lors de l'upsert du profil (ignoré)");
            } else {
              throw e;
            }
          }
        }
      } catch (e) {
        console.error("Error upserting profile:", e);
      }
    });

    return () => subscription?.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) throw error;
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signOut = async () => {
    try {
      // Nettoyer la session avant de se déconnecter
      cleanupCorruptedSupabaseSession();
      
      // Sign out avec timeout
      const signOutPromise = supabase.auth.signOut();
      const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 2000));
      await Promise.race([signOutPromise, timeoutPromise]);
    } catch (error) {
      console.warn("⚠️ Erreur lors de la déconnexion (ignorée):", error);
      // Nettoyer quand même
      cleanupCorruptedSupabaseSession();
    }
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        signUp,
        signIn,
        signOut,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
