import React, { useState, useEffect } from "react";
import { supabase } from "./lib/supabaseClient";
import { Dashboard } from "./components/dashboard-local";
import { SupabaseDebug } from "./components/SupabaseDebug";
import { Auth } from "./components/auth-local";
import { PasswordChangeDialog } from "./components/password-change-dialog";
import { Loader2, Shield, Info, Wifi, RefreshCw } from "lucide-react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { AuthProvider, useAuth } from "./contexts/AuthContext";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at: string;
  must_change_password?: boolean;
}

function AppContent() {
  const { user: authUser, loading: authLoading } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNotice, setShowNotice] = useState(false);
  const [mustChangePassword, setMustChangePassword] =
    useState(false);

  useEffect(() => {
    // Sync Supabase auth user with public.users table (Live Data)
    if (authUser) {
      // 1. Initial Fetch with Graceful Degradation
      const fetchUserProfile = async () => {
        try {
          // Timeout promise (3s)
          const timeoutPromise = new Promise<{ data: null }>((resolve) =>
            setTimeout(() => resolve({ data: null }), 3000)
          );

          // Race DB fetch vs Timeout
          const { data } = await Promise.race([
            supabase
              .from('users')
              .select('*')
              .eq('id', authUser.id)
              .single(),
            timeoutPromise
          ]) as any;

          if (data) {
            setUser({
              id: data.id,
              name: data.full_name || authUser.email || "",
              email: data.email || authUser.email || "",
              role: data.role || "employee",
              created_at: data.created_at || authUser.created_at
            })
          } else {
            console.warn("⚠️ Profile fetch slow or failed, using Auth Metadata fallback");
            throw new Error("Fallback needed");
          }
        } catch (e) {
          // Fallback to auth metadata immediately
          const userData: User = {
            id: authUser.id,
            email: authUser.email || "",
            name: authUser.user_metadata?.full_name || authUser.email || "",
            role: authUser.user_metadata?.role || "employee",
            created_at: authUser.created_at,
          };
          setUser(userData);
        }
      }

      fetchUserProfile()

      // 2. Realtime Subscription (Listen for Profile Updates)
      const channel = supabase
        .channel('public:users:profile')
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'users',
            filter: `id=eq.${authUser.id}`
          },
          (payload: any) => {
            console.log('🔄 User Profile Updated via Realtime:', payload.new)
            const newData = payload.new
            setUser(prev => prev ? ({
              ...prev,
              name: newData.full_name || prev.name,
              role: newData.role || prev.role,
              // Add other fields if needed
            }) : null)
          }
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }

    } else {
      setUser(null);
    }
    setLoading(authLoading);
  }, [authUser, authLoading]);

  // Check for existing session in localStorage (for backward compatibility)
  // Legacy localStorage session restoration REMOVED to prevent unwanted auto-login
  // App now relies strictly on Supabase session (useAuth)
  // Check for existing session in localStorage (for backward compatibility)
  useEffect(() => {
    // We only initialize the DEMO DATA here if needed, but we DO NOT restore the user session.
    // This ensures that "npm run dev" starts on the login screen if Supabase session is expired.

    // Initialize with Chief Moderator and demo users if no users exist
    const users = JSON.parse(
      localStorage.getItem("hse_users") || "[]",
    );
    if (users.length === 0) {
      const demoUsers = [
        // Chief Moderator
        {
          id: "chief-001",
          firstName: "Younes",
          lastName: "Hedrach",
          name: "Younes Hedrach",
          email: "Younes.Hedrach@gmail.com",
          password: "Lamine11!!",
          role: "chief_moderator",
          created_at: new Date().toISOString(),
        },
        // Défruitage & Transport - All roles
        {
          id: "user-dt-001",
          firstName: "Mohammed",
          lastName: "Alami",
          name: "Mohammed Alami",
          email: "mohammed.alami@ocp.ma",
          password: "OCP123",
          role: "chef_service_defruitage_transport",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 8 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        {
          id: "user-dt-002",
          firstName: "Karim",
          lastName: "Benjelloun",
          name: "Karim Benjelloun",
          email: "karim.benjelloun@ocp.ma",
          password: "OCP123",
          role: "conducteur_chantier_defruitage_transport",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 7 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        {
          id: "user-dt-003",
          firstName: "Hassan",
          lastName: "El Amrani",
          name: "Hassan El Amrani",
          email: "hassan.elamrani@ocp.ma",
          password: "OCP123",
          role: "responsable_poste_defruitage_transport",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 6 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        {
          id: "user-dt-004",
          firstName: "Rachid",
          lastName: "Tazi",
          name: "Rachid Tazi",
          email: "rachid.tazi@ocp.ma",
          password: "OCP123",
          role: "chef_section_preparation_qualite",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 5 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        {
          id: "user-dt-005",
          firstName: "Youssef",
          lastName: "Idrissi",
          name: "Youssef Idrissi",
          email: "youssef.idrissi@ocp.ma",
          password: "OCP123",
          role: "agent_pointage_camions",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 4 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        {
          id: "user-dt-006",
          firstName: "Omar",
          lastName: "Benkirane",
          name: "Omar Benkirane",
          email: "omar.benkirane@ocp.ma",
          password: "OCP123",
          role: "conducteur_bulls_gerbage_camions",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 3 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        {
          id: "user-dt-007",
          firstName: "Abdelaziz",
          lastName: "Stati",
          name: "Abdelaziz Stati",
          email: "abdelaziz.stati@ocp.ma",
          password: "OCP123",
          role: "conducteur_camions_chantier",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 2 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        {
          id: "user-dt-008",
          firstName: "Mehdi",
          lastName: "Fassi",
          name: "Mehdi Fassi",
          email: "mehdi.fassi@ocp.ma",
          password: "OCP123",
          role: "conducteur_vehicules_releve",
          must_change_password: true,
          created_at: new Date(
            Date.now() - 1 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
      ];
      localStorage.setItem(
        "hse_users",
        JSON.stringify(demoUsers),
      );
      localStorage.setItem("hse_chief_initialized", "true");
    }

    setLoading(false);
  }, []);

  const handleAuthSuccess = (userData: User) => {
    setUser(userData);
    localStorage.setItem("hse_user", JSON.stringify(userData));

    // Check if user must change password (from Auth component or localStorage)
    if (userData.must_change_password) {
      setMustChangePassword(true);
    } else {
      const users = JSON.parse(
        localStorage.getItem("hse_users") || "[]",
      );
      const fullUser = users.find(
        (u: any) => u.id === userData.id,
      );
      if (fullUser && fullUser.must_change_password) {
        setMustChangePassword(true);
      } else {
        setMustChangePassword(false);
      }
    }
  };

  const handlePasswordChanged = () => {
    setMustChangePassword(false);
  };

  const handleLogout = async () => {
    // 1. Attempt Supabase SignOut (with short timeout)
    try {
      // Don't let a hanging server request block the user from logging out locally
      const signOutPromise = supabase.auth.signOut();
      const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 1000));
      await Promise.race([signOutPromise, timeoutPromise]);
    } catch (error) {
      console.warn("Supabase SignOut failed or timed out (ignoring):", error);
    }

    // 2. Force Clean Local State (CRITICAL)
    localStorage.removeItem("hse_user");
    localStorage.removeItem("hse_users");
    localStorage.removeItem("hse_incidents");
    localStorage.removeItem("hse_chief_initialized");
    localStorage.removeItem("sb-kwianuefxjiurtdfmhtu-auth-token"); // Clear Supabase token specifically if known

    // Clear everything else to be safe
    localStorage.clear();

    setUser(null);
    window.location.reload();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-blue-600 rounded-full">
              <Shield className="h-8 w-8 text-white" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            Rapporteur d'Incidents HSE
          </h1>
          <Loader2 className="h-6 w-6 animate-spin text-blue-600 mx-auto" />
          <p className="text-gray-600 mt-2">
            Chargement de l'application...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {showNotice && !user && (
        <div className="fixed top-0 left-0 right-0 z-50 p-4 bg-gradient-to-r from-blue-500 to-indigo-500 shadow-lg">
          <div className="max-w-6xl mx-auto">
            <Alert className="border-0 bg-white/95 backdrop-blur">
              <Info className="h-5 w-5 text-blue-600" />
              <AlertDescription className="ml-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900 mb-1">
                      🔐 Mode Supabase Actif
                    </p>
                    <p className="text-sm text-gray-700 mb-2">
                      Votre application est maintenant connectée à
                      Supabase. Vos données sont synchronisées en temps réel.
                    </p>
                    <p className="text-sm font-semibold text-gray-900">
                      👤 Démédérateur en Chef :
                      Younes.Hedrach@gmail.com / Lamine11!!
                    </p>
                  </div>
                  <button
                    onClick={() => setShowNotice(false)}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    ✕
                  </button>
                </div>
              </AlertDescription>
            </Alert>
          </div>
        </div>
      )}

      <div className={showNotice && !user ? "pt-24" : ""}>
        {loading ? (
          <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
            <div className="text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-blue-600 rounded-full">
                  <Shield className="h-8 w-8 text-white" />
                </div>
              </div>
              <h1 className="text-2xl font-bold text-gray-900 mb-4">
                Rapporteur d'Incidents HSE
              </h1>
              <Loader2 className="h-6 w-6 animate-spin text-blue-600 mx-auto" />
              <p className="text-gray-600 mt-2">
                Chargement de l'application...
              </p>
            </div>
          </div>
        ) : !user ? (
          <Auth onAuthSuccess={handleAuthSuccess} />
        ) : mustChangePassword ? (
          <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
            <PasswordChangeDialog
              open={mustChangePassword}
              onOpenChange={() => { }}
              userId={user.id}
              isForced={true}
              onPasswordChanged={handlePasswordChanged}
            />
          </div>
        ) : (
          <Dashboard user={user} onLogout={handleLogout} />
        )}
      </div>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}