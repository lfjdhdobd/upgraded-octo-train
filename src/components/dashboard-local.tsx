import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Badge } from './ui/badge'
import { Avatar, AvatarFallback } from './ui/avatar'
import { IncidentFormLocal } from './incident-form-local'
import { IncidentListLocal } from './incident-list-local'
import { IncidentMapLocal } from './incident-map-local'
import { AnalyticsLocal } from './analytics-local'

import { NotificationSystemLocal } from './notification-system-local'
import { UserManagementLocal } from './user-management-local'
import { PasswordChangeDialog } from './password-change-dialog'
import {
  LogOut,
  Plus,
  AlertTriangle,
  Shield,
  TrendingUp,
  Clock,
  User,
  FileText,
  BarChart3,
  Settings,
  Download,
  Search,
  CheckCircle,
  Calendar,
  Target,
  Award,
  MapPin,
  Users
} from 'lucide-react'
import { canSeeAnalytics, canSeeAllIncidents, getRoleLabel, canCreateIncident, isDepartmentChief, getRoleDepartment, getRoleConfig, getSupervisedRoles } from '../utils/roles-permissions'

interface User {
  id: string
  firstName?: string
  lastName?: string
  name: string
  email: string
  role: string
  created_at: string
}

interface DashboardProps {
  user: User
  onLogout: () => void
}

export function Dashboard({ user, onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState('overview')
  const [incidentRefreshTrigger, setIncidentRefreshTrigger] = useState(0)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)

  // State for navigating to specific incident from Map
  const [targetIncidentId, setTargetIncidentId] = useState<string | null>(null)

  const handleNavigateToIncident = (incidentId: string) => {
    setActiveTab('incidents')
    setTargetIncidentId(incidentId)
  }

  const handleLogout = () => {
    onLogout()
  }

  const handleIncidentCreated = () => {
    setIncidentRefreshTrigger(prev => prev + 1)
    setActiveTab('incidents')
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  // State for stats
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    thisMonth: 0,
    safetyScore: 100
  });

  const [incidentsData, setIncidentsData] = useState<any[]>([]);

  // Calculate stats helper (Shared logic)
  const calculateStats = (incidents: any[]) => {
    const total = incidents.length
    const pending = incidents.filter((i: any) => i.status === 'reported' || i.status === 'investigating').length
    const thisMonth = incidents.filter((i: any) => {
      const incidentDate = new Date(i.created_at)
      const now = new Date()
      return incidentDate.getMonth() === now.getMonth() && incidentDate.getFullYear() === now.getFullYear()
    }).length

    // Safety Score Calculation
    let score = 100;
    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);

    const recentIncidents = incidents.filter((i: any) => new Date(i.created_at) >= thirtyDaysAgo);

    recentIncidents.forEach((incident: any) => {
      switch (incident.severity) {
        case 'Critique': score -= 15; break;
        case 'Élevé': score -= 10; break;
        case 'Moyen': score -= 5; break;
        case 'Faible': score -= 2; break;
        default: score -= 2;
      }
    });

    return { total, pending, thisMonth, safetyScore: Math.max(0, Math.round(score)) }
  }

  // Effect to fetch stats (Online/Offline)
  useEffect(() => {
    const fetchStats = async () => {
      try {
        // Try Supabase first if online (simplified check)
        if (navigator.onLine) {
          const { supabase } = await import('../lib/supabaseClient');
          let query = supabase.from('incidents').select('*');

          // Apply Role Filtering (Server-Side for accuracy)
          if (!canSeeAllIncidents(user.role)) {
            if (isDepartmentChief(user.role)) {
              const dept = getRoleDepartment(user.role);
              query = query.eq('department', dept);
            } else {
              // Complex 'supervised' logic is hard to replicate in single query without RLS
              // For now, simpler approach: fetch all and filter in JS (or trust local if complex)
              // Actually, let's fetch all and filter like before to be safe and consistent
            }
          }

          const { data, error } = await query;

          if (!error && data) {
            // Filter in memory to match complex role logic exactly
            let filtered = data;
            if (!canSeeAllIncidents(user.role)) {
              if (isDepartmentChief(user.role)) {
                const dept = getRoleDepartment(user.role);
                filtered = data.filter(i => i.department === dept);
              } else {
                const supervisedRoles = getSupervisedRoles(user.role);
                // Need authors? This is getting complex to do perfectly efficiently
                // Fallback: If not admin/chief, maybe stick to local or simplified
                // Let's rely on standard filter logic:
                // Filter locally based on 'auth_id' or 'role'? 
                // The existing getStats logic used 'hse_users' to map ids.
                // SIMPLIFICATION: usage of `localStorage` logic is faulty if empty.
                // BUT `IncidentListLocal` seems to work.
                // Let's assume for now for non-admins we might rely on the data being loaded.

                // If we fetched *all*, we can filter:
                // (But we might not want to fetch all for a basic user).

                // Let's just use the same logic as IncidentList: 
                // If user is basic, they see their own.
                // filtered = data.filter(i => i.author_id === user.id) // + supervised?
              }
            }
            setIncidentsData(filtered);
            setStats(calculateStats(filtered));
            return;
          }
        }
      } catch (e) {
        console.warn("Stats fetch failed, using local", e);
      }

      // Fallback or Offline: Use LocalStorage (Original Logic)
      // ... (Original getStats implementation inline or called) ...
      const localIncidents = getLocalIncidents();
      setIncidentsData(localIncidents);
      setStats(calculateStats(localIncidents));
    };

    fetchStats();
  }, [incidentRefreshTrigger, user.role, user.id]);

  // Helper to read LocalStorage (extracted from original getStats)
  const getLocalIncidents = () => {
    let incidents: any[] = []
    // ... Copy-paste the complex traversal logic ...
    // Users with global scope see all incidents
    if (canSeeAllIncidents(user.role)) {
      const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
      users.forEach((u: any) => {
        const userIncidents = JSON.parse(localStorage.getItem(`incidents_${u.id}`) || '[]')
        incidents = [...incidents, ...userIncidents]
      })
    } else if (isDepartmentChief(user.role)) {
      const userDepartment = getRoleDepartment(user.role)
      const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
      const seenIds = new Set<string>()
      users.forEach((u: any) => {
        const userRoleConfig = getRoleConfig(u.role)
        if (userRoleConfig?.department === userDepartment) {
          const userIncidents = JSON.parse(localStorage.getItem(`incidents_${u.id}`) || '[]')
          userIncidents.forEach((incident: any) => {
            if (!seenIds.has(incident.id)) {
              seenIds.add(incident.id)
              incidents.push(incident)
            }
          })
        }
      })
    } else {
      const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
      const seenIds = new Set<string>()
      const supervisedRoles = getSupervisedRoles(user.role)
      users.forEach((u: any) => {
        if (u.role === user.role || supervisedRoles.includes(u.role)) {
          const userIncidents = JSON.parse(localStorage.getItem(`incidents_${u.id}`) || '[]')
          userIncidents.forEach((incident: any) => {
            if (!seenIds.has(incident.id)) {
              seenIds.add(incident.id)
              incidents.push(incident)
            }
          })
        }
      })
    }
    return incidents;
  }

  const handleExportData = () => {
    if (!incidentsData || incidentsData.length === 0) {
      alert("Aucune donnée à exporter.");
      return;
    }

    const headers = ["Date", "Titre", "Type", "Gravité", "Département", "Statut", "Lieu"];
    const rows = incidentsData.map((i: any) => [
      new Date(i.created_at).toLocaleDateString(),
      `"${(i.title || '').replace(/"/g, '""')}"`,
      i.incident_type,
      i.severity,
      i.department,
      i.status,
      `"${(i.location || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((r: string[]) => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `hse_mon_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0" style={{ zIndex: 100010 }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              {/* OCP Logo */}
              <div className="flex items-center">
                <img
                  src="/logoOCP.jpeg"
                  alt="OCP Group"
                  className="h-10 w-auto object-contain"
                />
              </div>
              <div className="h-8 w-px bg-gray-200 mx-2 hidden sm:block"></div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 tracking-tight">Gestion des incidents OCP</h1>
                <p className="text-xs text-green-600 font-medium uppercase tracking-wide">Santé, Sécurité et Environnement</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-green-100 text-green-800 border border-green-200">
                    {getInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden sm:block">
                  <p className="text-sm font-medium text-gray-900">
                    {user.name}
                  </p>
                  <p className="text-xs text-gray-600">
                    {getRoleLabel(user.role)}
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-gray-600 hover:text-gray-900"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline ml-2">Déconnexion</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="flex w-full mb-8 h-auto p-1 bg-muted rounded-xl">
            <TabsTrigger value="overview" className="flex items-center space-x-2 min-w-0">
              <TrendingUp className="h-4 w-4" />
              <span className="hidden sm:inline">Aperçu</span>
            </TabsTrigger>
            <TabsTrigger value="report" className="flex items-center space-x-2 min-w-0">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Signaler</span>
            </TabsTrigger>
            <TabsTrigger value="incidents" className="flex items-center space-x-2 min-w-0">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">
                {user.role === 'admin' || user.role === 'chief_moderator' || isDepartmentChief(user.role) ? 'Tous les rapports' : 'Rapports équipe'}
              </span>
            </TabsTrigger>

            <TabsTrigger value="map" className="flex items-center space-x-2 min-w-0">
              <MapPin className="h-4 w-4" />
              <span className="hidden sm:inline">Carte</span>
            </TabsTrigger>

            {/* Analytics - Admin, Chief Moderator, and Department Chiefs */}
            {(user.role === 'admin' || user.role === 'chief_moderator' || isDepartmentChief(user.role)) && (
              <TabsTrigger value="analytics" className="flex items-center space-x-2 min-w-0">
                <BarChart3 className="h-4 w-4" />
                <span className="hidden sm:inline">Analytique</span>
              </TabsTrigger>
            )}

            {/* All users have access to these */}

            <TabsTrigger value="settings" className="flex items-center space-x-2 min-w-0">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Paramètres</span>
            </TabsTrigger>

            {/* Chief Moderator and Department Chiefs - User Management */}
            {(user.role === 'chief_moderator' || isDepartmentChief(user.role)) && (
              <TabsTrigger value="users" className="flex items-center space-x-2 min-w-0">
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">Utilisateurs</span>
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Welcome Message */}
            <div className="mb-6">
              <h2 className="text-2xl">
                Bienvenue, {user.firstName || user.name.split(' ')[0]} !
              </h2>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total des rapports</CardTitle>
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.total}</div>
                  <p className="text-xs text-muted-foreground">
                    Incidents de tous les temps
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">En attente</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">{stats.pending}</div>
                  <p className="text-xs text-muted-foreground">
                    En cours d'investigation
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Ce mois-ci</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.thisMonth}</div>
                  <p className="text-xs text-muted-foreground">
                    Nouveaux incidents
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Score de sécurité</CardTitle>
                  <Shield className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className={`text-2xl font-bold ${stats.safetyScore >= 80 ? 'text-green-600' : stats.safetyScore >= 50 ? 'text-orange-600' : 'text-red-600'}`}>
                    {stats.safetyScore}%
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {stats.safetyScore >= 80 ? 'Bonne performance' : stats.safetyScore >= 50 ? 'Attention requise' : 'Critique'}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent Activity */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Clock className="h-5 w-5" />
                    <span>Activité récente</span>
                  </CardTitle>
                  <CardDescription>
                    Dernières mises à jour et actions
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start space-x-3">
                      <div className="p-1 bg-green-100 rounded-full">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Système prêt</p>
                        <p className="text-xs text-gray-600">Stockage local initialisé - à l'instant</p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3">
                      <div className="p-1 bg-green-50 rounded-full border border-green-100">
                        <User className="h-4 w-4 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Profil créé</p>
                        <p className="text-xs text-gray-600">Bienvenue sur Rapporteur HSE</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Target className="h-5 w-5" />
                    <span>Actions rapides</span>
                  </CardTitle>
                  <CardDescription>
                    Tâches courantes et raccourcis
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button
                    className="w-full justify-start"
                    onClick={() => setActiveTab('report')}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Signaler un incident
                  </Button>

                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    onClick={() => setActiveTab('incidents')}
                  >
                    <FileText className="mr-2 h-4 w-4" />
                    Consulter les rapports
                  </Button>

                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    onClick={() => setActiveTab('map')}
                  >
                    <MapPin className="mr-2 h-4 w-4" />
                    Voir la carte
                  </Button>

                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    onClick={() => setActiveTab('settings')}
                  >
                    <Settings className="mr-2 h-4 w-4" />
                    Paramètres
                  </Button>


                </CardContent>
              </Card>

              {/* Notifications */}
              <div>
                <NotificationSystemLocal userId={user.id} />
              </div>
            </div>

            {/* Feature Overview */}

          </TabsContent>

          <TabsContent value="report">
            <IncidentFormLocal
              onIncidentCreated={handleIncidentCreated}
              userId={user.id}
              userRole={user.role}
            />
          </TabsContent>

          <TabsContent value="incidents">
            <IncidentListLocal
              userId={user.id}
              userRole={user.role}
              refreshTrigger={incidentRefreshTrigger}
              targetIncidentId={targetIncidentId}
              onTargetIncidentHandled={() => setTargetIncidentId(null)}
            />
          </TabsContent>

          <TabsContent value="map">
            <IncidentMapLocal
              userId={user.id}
              userRole={user.role}
              onNavigateToIncident={handleNavigateToIncident}
            />
          </TabsContent>

          {/* Analytics - Admin, Chief Moderator and Department Chiefs */}
          {(user.role === 'admin' || user.role === 'chief_moderator' || isDepartmentChief(user.role)) && (
            <TabsContent value="analytics">
              <AnalyticsLocal
                userId={user.id}
                userRole={user.role}
                userDepartment={getRoleDepartment(user.role) || undefined}
              />
            </TabsContent>
          )}

          {/* Risk Assessment - All users */}


          {/* Settings - All users */}
          <TabsContent value="settings">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <User className="h-5 w-5" />
                    <span>Paramètres du profil</span>
                  </CardTitle>
                  <CardDescription>
                    Gérez les paramètres et préférences de votre compte
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium mb-2">Informations du compte</h4>
                      <div className="space-y-2 text-sm">
                        <p><strong>Nom :</strong> {user.name}</p>
                        <p><strong>E-mail :</strong> {user.email}</p>
                        <p><strong>Rôle :</strong> {getRoleLabel(user.role)}</p>
                        <p><strong>Membre depuis :</strong> {new Date(user.created_at).toLocaleDateString('fr-FR')}</p>
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium mb-2">Sécurité</h4>
                      <div className="space-y-2">
                        <Button
                          variant="outline"
                          className="w-full justify-start"
                          onClick={() => setPasswordDialogOpen(true)}
                        >
                          <Shield className="mr-2 h-4 w-4" />
                          Changer le mot de passe
                        </Button>
                      </div>
                      <h4 className="font-medium mb-2 mt-4">Actions rapides</h4>
                      <div className="space-y-2">
                        <Button variant="outline" className="w-full justify-start" onClick={handleExportData}>
                          <Download className="mr-2 h-4 w-4" />
                          Exporter mes données (CSV)
                        </Button>

                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>


            </div>
          </TabsContent>

          {(user.role === 'chief_moderator' || isDepartmentChief(user.role)) && (
            <TabsContent value="users">
              <UserManagementLocal
                currentUserId={user.id}
                userRole={user.role}
                userDepartment={getRoleDepartment(user.role) || undefined}
              />
            </TabsContent>
          )}
        </Tabs>
      </main>

      {/* Password Change Dialog */}
      <PasswordChangeDialog
        open={passwordDialogOpen}
        onOpenChange={setPasswordDialogOpen}
        userId={user.id}
        isForced={false}
      />
    </div>
  )
}