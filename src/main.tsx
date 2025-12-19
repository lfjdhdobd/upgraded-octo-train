import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./ocp-theme.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { cleanupCorruptedSupabaseSession } from "./utils/supabase-session";

// Nettoyage automatique des sessions corrompues au démarrage
// Cela évite les blocages causés par des sessions corrompues dans localStorage
try {
  // Vérifier si on est dans le navigateur
  if (typeof window !== 'undefined' && window.localStorage) {
    // Nettoyer les sessions Supabase potentiellement corrompues
    cleanupCorruptedSupabaseSession();
    console.log("✅ Nettoyage automatique des sessions au démarrage terminé");
  }
} catch (error) {
  console.warn("⚠️ Erreur lors du nettoyage automatique (ignorée):", error);
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);