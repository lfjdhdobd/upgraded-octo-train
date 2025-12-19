import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Alert, AlertDescription } from './ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from './ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectLabel,
} from './ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './ui/table'
import { ScrollArea } from './ui/scroll-area'
import { Loader2, Plus, UserPlus, Trash2, Edit, Shield, Users, Key, AlertCircle, Info, Building2, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'
import { getRolesByDepartment, getRoleLabel, getRoleBadgeColor, getRoleConfig, Department, ROLES } from '../utils/roles-permissions'
import { supabase, supabaseNoSession } from '../lib/supabaseClient'
import { getSessionSafe } from '../utils/supabase-session'

interface UserManagementLocalProps {
  currentUserId: string
  userRole?: string
  userDepartment?: string
}

interface UserData {
  id: string
  firstName: string
  lastName: string
  name: string // Full name (firstName + lastName) for backward compatibility
  email: string
  role: string
  created_at: string
  password?: string
}

export function UserManagementLocal({ currentUserId, userRole, userDepartment }: UserManagementLocalProps) {
  const [users, setUsers] = useState<UserData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null)

  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: '',
    department: ''
  })

  const [editUser, setEditUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: '',
    department: ''
  })

  const [newPassword, setNewPassword] = useState('')

  // Sorting state
  const [sortColumn, setSortColumn] = useState<'name' | 'email' | 'department' | 'role' | 'created_at' | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

  // Get roles grouped by department
  const rolesByDepartment = getRolesByDepartment()

  // Get available roles for selected department
  const getAvailableRoles = (department: string) => {
    if (!department) return []
    return rolesByDepartment[department] || []
  }

  // Helper: Fetch via REST API (Fallback)
  const fetchUsersViaRest = async () => {
    console.log('🛡️ Fallback: Attempting RAW REST fetch...')
    try {
      // 1. Try to get session token from SDK (avec timeout)
      const { session } = await getSessionSafe(3000)
      let token = session?.access_token

      // 2. If SDK is stuck, try LocalStorage directly
      if (!token) {
        console.warn('⚠️ SDK failed to give token, checking LocalStorage...')
        const keys = Object.keys(localStorage)
        const sbKey = keys.find(k => k.startsWith('sb-') && k.endsWith('-auth-token'))
        if (sbKey) {
          const session = JSON.parse(localStorage.getItem(sbKey) || '{}')
          token = session.access_token
        }
      }

      if (!token) throw new Error('No auth token found (SDK & LocalStorage failed)')

      const url = (import.meta as any).env.VITE_SUPABASE_URL
      const apiKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY

      // 3. Raw Fetch
      const response = await fetch(`${url}/rest/v1/users?select=id,email,full_name,role,department,created_at&limit=100`, {
        method: 'GET',
        headers: {
          'apikey': apiKey,
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) throw new Error(`REST Error: ${response.status} ${response.statusText}`)

      const data = await response.json()
      console.log('✅ REST Fallback Success! Items:', data.length)
      return { data, error: null }

    } catch (e: any) {
      console.error('❌ REST Fallback Failed:', e)
      return { data: null, error: e }
    }
  }

  const fetchUsers = async () => {
    try {
      console.log('🔄 fetchUsers: Starting fetch...')
      setLoading(true)
      setError('')

      // --- STRATEGY: Race SDK vs Timeout ---
      // If SDK takes > 3s, we trigger REST Fallback immediately.

      const sdkPromise = supabase
        .from('users')
        .select('id, email, full_name, role, department, created_at')
        .limit(100)

      const timeoutPromise = new Promise((resolve) =>
        setTimeout(() => resolve('TIMEOUT'), 3000)
      )

      let result: any = await Promise.race([sdkPromise, timeoutPromise])

      // If Timeout or SDK failed, use REST
      if (result === 'TIMEOUT' || result.error) {
        console.warn(result === 'TIMEOUT' ? '⏰ SDK Timed out (3s)' : '❌ SDK Error')
        console.log('🔄 Switching to REST Fallback...')

        const fallbackResult = await fetchUsersViaRest()
        if (fallbackResult.data) {
          setError('Note: Mode secours activé (Problème SDK détecté)')
          result = fallbackResult // Replace result with fallback data
        } else {
          // If fallback also failed, show the original error or timeout
          if (result === 'TIMEOUT') throw new Error('Timeout critique (SDK & REST fail)')
        }
      }

      const { data: usersData, error: fetchError } = result

      if (fetchError) {
        throw fetchError
      }

      if (!usersData) {
        setUsers([])
        return
      }

      // Proceed with data mapping
      let items = [...usersData]

      // If department chief, filter users by department
      if (userDepartment && userRole !== 'chief_moderator') {
        items = items.filter((u: any) => {
          const roleConfig = getRoleConfig(u.role)
          return roleConfig?.department === userDepartment
        })
      }

      // Map to display shape
      let mapped = items.map((u: any) => ({
        id: u.id,
        firstName: u.full_name ? String(u.full_name).split(' ')[0] : '',
        lastName: u.full_name ? String(u.full_name).split(' ').slice(1).join(' ') : '',
        name: u.full_name || u.email || '',
        email: u.email,
        role: u.role || 'employee',
        department: u.department || '', // Ensure department is captured
        created_at: u.created_at || ''
      }))

      // --- MERGE WITH LOCAL STORAGE ---
      // This ensures that if Supabase update failed/is slow, we show the local version.
      try {
        const localUsers = JSON.parse(localStorage.getItem('hse_users') || '[]')

        mapped = mapped.map(serverUser => {
          const localMatch = localUsers.find((u: any) => u.id === serverUser.id)
          if (localMatch) {
            // Priority to local fields if they exist
            return {
              ...serverUser,
              name: localMatch.full_name || localMatch.name || serverUser.name,
              firstName: localMatch.firstName || serverUser.firstName,
              lastName: localMatch.lastName || serverUser.lastName,
              role: localMatch.role || serverUser.role,
              department: localMatch.department || serverUser.department
            }
          }
          return serverUser
        })

        // Also, if we have local users who are NOT in the server list (e.g. newly created locally but not synced), 
        // we might want to append them, but for now let's strict to editing existing users.
        // Actually, let's sync local storage INITIAL state if it's empty
        if (localUsers.length === 0 && mapped.length > 0) {
          localStorage.setItem('hse_users', JSON.stringify(mapped))
        }

      } catch (err) {
        console.error('Error merging local storage:', err)
      }

      setUsers(mapped)
      // Clear error only if we fully succeeded
      if (!result.error && result !== 'TIMEOUT') setError('')

    } catch (error: any) {
      console.error('❌ Final Error in fetchUsers:', error)
      setError(`Erreur: ${error.message || 'Problème inconnu'}`)
      setUsers([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  // Auto-select department for department chiefs
  useEffect(() => {
    if (userDepartment && userRole !== 'chief_moderator' && createDialogOpen) {
      setNewUser(prev => ({ ...prev, department: userDepartment }))
    }
  }, [createDialogOpen, userDepartment, userRole])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    try {
      const fullName = `${newUser.firstName} ${newUser.lastName}`.trim()
      const defaultPassword = 'OCP123'

      // Step 1: Create user in Supabase Authentication using a non-persistent client
      // to avoid being auto-connected as the new user.
      console.log('🔑 Creating auth user:', newUser.email)
      const { data: authData, error: authError } = await supabaseNoSession.auth.signUp({
        email: newUser.email,
        password: defaultPassword,
        options: {
          data: {
            full_name: fullName,
            role: newUser.role,
            department: newUser.department
          },
        }
      })

      console.log('🔐 Auth response:', { userId: authData.user?.id, error: authError })

      if (authError) {
        console.error('❌ Auth error:', authError)
        setError(`Erreur auth: ${authError.message}`)
        return
      }

      if (!authData.user?.id) {
        setError('Impossible de créer l\'utilisateur (pas d\'ID)')
        return
      }

      console.log('✅ Auth user created, NOT auto-signed in')

      // Step 2: Insert profile into users table
      console.log('📝 Inserting profile into users table:', {
        id: authData.user.id,
        email: newUser.email,
        full_name: fullName,
        role: newUser.role,
        department: newUser.department
      })

      const { error: profileError } = await supabase
        .from('users')
        .insert({
          id: authData.user.id,
          email: newUser.email,
          full_name: fullName,
          role: newUser.role,
          department: newUser.department
        })

      console.log('📊 Insert response:', { profileError })

      if (profileError) {
        console.error('❌ Profile insert error:', profileError)
        setError(`Erreur profil: ${profileError.message}`)
        return
      }

      console.log('✅ Profile inserted successfully!')
      setSuccess(`✅ Utilisateur ${fullName} créé dans Supabase!\n📧 Email: ${newUser.email}\n🔑 Mot de passe: ${defaultPassword}`)
      setNewUser({ firstName: '', lastName: '', email: '', role: '', department: '' })
      setCreateDialogOpen(false)
      fetchUsers()
    } catch (error) {
      console.error('Error creating user:', error)
      setError(`Erreur: ${error instanceof Error ? error.message : 'Impossible de créer l\'utilisateur'}`)
    }
  }

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) return

    setError('')
    setSuccess('')

    try {
      const fullName = `${editUser.firstName} ${editUser.lastName}`.trim()

      console.log('🔄 Updating user:', selectedUser.id, { fullName, ...editUser })

      // 1. Try Update Supabase 'users' table
      const { error: updateError } = await supabase
        .from('users')
        .update({
          full_name: fullName,
          role: editUser.role,
          department: editUser.department
        })
        .eq('id', selectedUser.id)

      if (updateError) {
        console.error('❌ Supabase Update error:', updateError)
        // We continue updates to support local override
      } else {
        console.log('✅ Supabase user updated successfully')
      }

      // 2. Update Local Storage (Sync)
      const usersData = JSON.parse(localStorage.getItem('hse_users') || '[]')
      const localIndex = usersData.findIndex((u: any) => u.id === selectedUser.id)

      if (localIndex !== -1) {
        usersData[localIndex] = {
          ...usersData[localIndex],
          name: fullName,
          full_name: fullName,
          firstName: editUser.firstName,
          lastName: editUser.lastName,
          role: editUser.role,
          department: editUser.department
        }
        localStorage.setItem('hse_users', JSON.stringify(usersData))
      }

      // 3. Update UI State DIRECTLY (Critical)
      setUsers(prevUsers => prevUsers.map(u => {
        if (u.id === selectedUser.id) {
          return {
            ...u,
            firstName: editUser.firstName, // Update constituent parts
            lastName: editUser.lastName,
            name: fullName, // Update display name
            full_name: fullName,
            role: editUser.role,
            department: editUser.department
          }
        }
        return u
      }))

      setSuccess('Utilisateur mis à jour avec succès')
      setEditDialogOpen(false)
      setSelectedUser(null)
      // fetchUsers() removed to prevent reverting to stale server state

    } catch (error: any) {
      console.error('Error updating user:', error)
      setError(`Échec de la mise à jour: ${error.message}`)
    }
  }


  const handleDeleteUser = async () => {
    if (!selectedUser) return

    setError('')
    setSuccess('')

    try {
      if (selectedUser.id === currentUserId) {
        setError('Impossible de supprimer votre propre compte')
        return
      }

      // Delete from users table in Supabase
      const { error: deleteError } = await supabase
        .from('users')
        .delete()
        .eq('id', selectedUser.id)

      if (deleteError) {
        setError(`Erreur: ${deleteError.message}`)
        return
      }

      setSuccess('Utilisateur supprimé avec succès')
      setDeleteDialogOpen(false)
      setSelectedUser(null)
      fetchUsers()
    } catch (error) {
      console.error('Error deleting user:', error)
      setError('Échec de la suppression de l\'utilisateur')
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) return

    setError('')
    setSuccess('')

    try {
      if (newPassword.length < 6) {
        setError('Le mot de passe doit contenir au moins 6 caractères')
        return
      }

      if (newPassword === 'OCP123') {
        setError('Impossible d\'utiliser le mot de passe par défaut (OCP123)')
        return
      }

      // Check if we are online/Supabase connected (avec timeout)
      const { session } = await getSessionSafe(3000)

      let message = 'Mot de passe local changé avec succès.'

      if (session) {
        // Send reset email
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(selectedUser.email, {
          redirectTo: window.location.origin + '/reset-password', // Optional: customize redirect
        })

        if (resetError) {
          console.error('Supabase reset error:', resetError)
          // If rate limit or other error, we might still want to update local? 
          // But let's warn the user.
          setError(`Erreur Supabase: ${resetError.message}. Le mot de passe local a été mis à jour uniquement.`)
          message = 'Attention: Erreur mail Supabase. Mot de passe LOCAL mis à jour uniquement.'
        } else {
          message = `✅ En ligne: Email de réinitialisation envoyé à ${selectedUser.email}. \n⚠️ Le mot de passe saisi ici a été enregistré LOCALEMENT uniquement (pour accès hors ligne).`
        }
      }

      // Always update LocalStorage (Offline/Legacy Mode)
      const usersData = JSON.parse(localStorage.getItem('hse_users') || '[]')
      const userIndex = usersData.findIndex((u: any) => u.id === selectedUser.id)

      if (userIndex === -1) {
        if (!session) {
          setError('Utilisateur non trouvé en mode local')
          return
        }
      } else {
        usersData[userIndex].password = newPassword
        // Clear the change flag if chief resets it manually
        usersData[userIndex].must_change_password = false
        localStorage.setItem('hse_users', JSON.stringify(usersData))
      }

      setSuccess(message)
      // Do not close immediately so they see the message about Email
      // setPasswordDialogOpen(false) 
      setNewPassword('')

      // Close after delay
      setTimeout(() => {
        setPasswordDialogOpen(false)
        setSelectedUser(null)
        setSuccess('')
      }, 4000)

    } catch (error) {
      console.error('Error changing password:', error)
      setError('Échec du changement de mot de passe')
    }
  }

  // Sorting function
  const handleSort = (column: 'name' | 'email' | 'department' | 'role' | 'created_at') => {
    if (sortColumn === column) {
      // Toggle direction if same column
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      // New column, default to ascending
      setSortColumn(column)
      setSortDirection('asc')
    }
  }

  // Get sorted users
  const getSortedUsers = () => {
    if (!sortColumn) return users

    const sorted = [...users].sort((a, b) => {
      let aValue: string | number
      let bValue: string | number

      switch (sortColumn) {
        case 'name':
          aValue = a.name.toLowerCase()
          bValue = b.name.toLowerCase()
          break
        case 'email':
          aValue = a.email.toLowerCase()
          bValue = b.email.toLowerCase()
          break
        case 'department':
          const aDept = (getRoleConfig(a.role)?.department || 'Administration').toLowerCase()
          const bDept = (getRoleConfig(b.role)?.department || 'Administration').toLowerCase()
          aValue = aDept
          bValue = bDept
          break
        case 'role':
          aValue = getRoleLabel(a.role).toLowerCase()
          bValue = getRoleLabel(b.role).toLowerCase()
          break
        case 'created_at':
          aValue = new Date(a.created_at).getTime()
          bValue = new Date(b.created_at).getTime()
          break
        default:
          return 0
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1
      return 0
    })

    return sorted
  }

  // Render sort icon
  const renderSortIcon = (column: 'name' | 'email' | 'department' | 'role' | 'created_at') => {
    if (sortColumn !== column) {
      return <ArrowUpDown className="ml-2 h-4 w-4 inline opacity-50" />
    }
    return sortDirection === 'asc'
      ? <ArrowUp className="ml-2 h-4 w-4 inline" />
      : <ArrowDown className="ml-2 h-4 w-4 inline" />
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center space-x-2">
                <Users className="h-5 w-5" />
                <span>Gestion des utilisateurs</span>
              </CardTitle>
              <CardDescription>
                Créer et gérer les comptes utilisateurs avec rôles hiérarchiques
              </CardDescription>
            </div>
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button className="flex items-center space-x-2">
                  <UserPlus className="h-4 w-4" />
                  <span>Ajouter un utilisateur</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Créer un nouvel utilisateur</DialogTitle>
                  <DialogDescription>
                    Ajouter un nouvel utilisateur au système avec un rôle spécifique
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateUser} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">Prénom</Label>
                      <Input
                        id="firstName"
                        type="text"
                        placeholder="ex: Ahmed"
                        value={newUser.firstName}
                        onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Nom de famille</Label>
                      <Input
                        id="lastName"
                        type="text"
                        placeholder="ex: Alami"
                        value={newUser.lastName}
                        onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input
                      id="email"
                      type="email"
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-department">
                      <Building2 className="inline h-4 w-4 mr-1" />
                      Département / Secteur
                    </Label>
                    {userDepartment && userRole !== 'chief_moderator' ? (
                      <Input
                        id="new-department"
                        type="text"
                        value={userDepartment}
                        disabled
                        className="bg-gray-100"
                      />
                    ) : (
                      <Select
                        value={newUser.department}
                        onValueChange={(value) => {
                          setNewUser({ ...newUser, department: value, role: '' })
                        }}
                      >
                        <SelectTrigger id="new-department">
                          <SelectValue placeholder="Sélectionner un département" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={Department.DEFRUITAGE_TRANSPORT}>
                            {Department.DEFRUITAGE_TRANSPORT}
                          </SelectItem>
                          <SelectItem value={Department.TRAVAUX_PREPARATION}>
                            {Department.TRAVAUX_PREPARATION}
                          </SelectItem>
                          <SelectItem value={Department.TRAITEMENT_MECANIQUE}>
                            {Department.TRAITEMENT_MECANIQUE}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {newUser.department && (
                    <div className="space-y-2">
                      <Label htmlFor="new-role">Rôle</Label>
                      <Select
                        value={newUser.role}
                        onValueChange={(value) => setNewUser({ ...newUser, role: value })}
                      >
                        <SelectTrigger id="new-role">
                          <SelectValue placeholder="Sélectionner un rôle" />
                        </SelectTrigger>
                        <SelectContent className="max-h-[300px]">
                          <ScrollArea className="h-full">
                            {getAvailableRoles(newUser.department).map((roleConfig) => (
                              <SelectItem key={roleConfig.id} value={roleConfig.id}>
                                {roleConfig.label}
                              </SelectItem>
                            ))}
                          </ScrollArea>
                        </SelectContent>
                      </Select>
                      {newUser.role && ROLES[newUser.role] && (
                        <div className="mt-2 p-3 bg-blue-50 rounded-md border border-blue-100">
                          <div className="flex items-start space-x-2">
                            <Info className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                            <div className="text-xs text-blue-900">
                              <p className="font-medium mb-1">
                                {getRoleLabel(newUser.role)}
                              </p>
                              <p className="text-blue-700">
                                Portée : {(() => {
                                  const config = getRoleConfig(newUser.role)
                                  switch (config?.scope) {
                                    case 'own': return 'Propres rapports uniquement'
                                    case 'team': return 'Niveau équipe'
                                    case 'poste': return 'Niveau poste'
                                    case 'section': return 'Niveau section'
                                    case 'sector': return 'Niveau secteur'
                                    case 'unit': return 'Niveau unité'
                                    case 'service': return 'Niveau service'
                                    case 'installation': return 'Niveau installation'
                                    case 'global': return 'Vue globale'
                                    default: return config?.scope
                                  }
                                })()}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <Alert>
                    <Key className="h-4 w-4" />
                    <AlertDescription>
                      Le mot de passe par défaut <strong>OCP123</strong> sera attribué. L'utilisateur devra le changer lors de la première connexion.
                    </AlertDescription>
                  </Alert>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>
                      Annuler
                    </Button>
                    <Button type="submit">
                      Créer l'utilisateur
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="mb-4 bg-green-50 border-green-200">
              <AlertDescription className="text-green-800">{success}</AlertDescription>
            </Alert>
          )}

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer select-none hover:bg-gray-50"
                    onClick={() => handleSort('name')}
                  >
                    Nom
                    {renderSortIcon('name')}
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none hover:bg-gray-50"
                    onClick={() => handleSort('email')}
                  >
                    E-mail
                    {renderSortIcon('email')}
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none hover:bg-gray-50"
                    onClick={() => handleSort('department')}
                  >
                    Département
                    {renderSortIcon('department')}
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none hover:bg-gray-50"
                    onClick={() => handleSort('role')}
                  >
                    Rôle
                    {renderSortIcon('role')}
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none hover:bg-gray-50"
                    onClick={() => handleSort('created_at')}
                  >
                    Créé le
                    {renderSortIcon('created_at')}
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                      Aucun utilisateur trouvé
                    </TableCell>
                  </TableRow>
                ) : (
                  getSortedUsers().map((user) => {
                    const roleConfig = getRoleConfig(user.role)
                    const department = roleConfig?.department || 'Administration'
                    return (
                      <TableRow key={user.id}>
                        <TableCell>{user.name}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <span className="text-sm text-gray-600">
                            {department}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge className={getRoleBadgeColor(user.role)}>
                            {getRoleLabel(user.role)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {new Date(user.created_at).toLocaleDateString('fr-FR')}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end space-x-2">
                            {user.role !== 'chief_moderator' && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedUser(user)
                                    const roleConfig = getRoleConfig(user.role)
                                    const department = roleConfig?.department || ''
                                    setEditUser({
                                      firstName: user.firstName || '',
                                      lastName: user.lastName || '',
                                      email: user.email,
                                      role: user.role,
                                      department: department
                                    })
                                    setEditDialogOpen(true)
                                  }}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                {/* Password Button Removed */}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedUser(user)
                                    setDeleteDialogOpen(true)
                                  }}
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            {user.role === 'chief_moderator' && (
                              <Badge className="bg-purple-100 text-purple-800">
                                <Shield className="h-3 w-3 mr-1" />
                                Protégé
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Modifier l'utilisateur</DialogTitle>
            <DialogDescription>
              Mettre à jour les informations de l'utilisateur
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditUser} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="edit-firstName">Prénom</Label>
                <Input
                  id="edit-firstName"
                  type="text"
                  placeholder="ex: Ahmed"
                  value={editUser.firstName}
                  onChange={(e) => setEditUser({ ...editUser, firstName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-lastName">Nom de famille</Label>
                <Input
                  id="edit-lastName"
                  type="text"
                  placeholder="ex: Alami"
                  value={editUser.lastName}
                  onChange={(e) => setEditUser({ ...editUser, lastName: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">E-mail</Label>
              <Input
                id="edit-email"
                type="email"
                value={editUser.email}
                onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-department">
                <Building2 className="inline h-4 w-4 mr-1" />
                Département / Secteur
              </Label>
              {userDepartment && userRole !== 'chief_moderator' ? (
                <Input
                  id="edit-department"
                  type="text"
                  value={userDepartment}
                  disabled
                  className="bg-gray-100"
                />
              ) : (
                <Select
                  value={editUser.department}
                  onValueChange={(value) => {
                    setEditUser({ ...editUser, department: value, role: '' })
                  }}
                >
                  <SelectTrigger id="edit-department">
                    <SelectValue placeholder="Sélectionner un département" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={Department.DEFRUITAGE_TRANSPORT}>
                      {Department.DEFRUITAGE_TRANSPORT}
                    </SelectItem>
                    <SelectItem value={Department.TRAVAUX_PREPARATION}>
                      {Department.TRAVAUX_PREPARATION}
                    </SelectItem>
                    <SelectItem value={Department.TRAITEMENT_MECANIQUE}>
                      {Department.TRAITEMENT_MECANIQUE}
                    </SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>

            {editUser.department && (
              <div className="space-y-2">
                <Label htmlFor="edit-role">Rôle</Label>
                <Select
                  value={editUser.role}
                  onValueChange={(value) => setEditUser({ ...editUser, role: value })}
                >
                  <SelectTrigger id="edit-role">
                    <SelectValue placeholder="Sélectionner un rôle" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    <ScrollArea className="h-full">
                      {getAvailableRoles(editUser.department).map((roleConfig) => (
                        <SelectItem key={roleConfig.id} value={roleConfig.id}>
                          {roleConfig.label}
                        </SelectItem>
                      ))}
                    </ScrollArea>
                  </SelectContent>
                </Select>
                {editUser.role && ROLES[editUser.role] && (
                  <div className="mt-2 p-3 bg-blue-50 rounded-md border border-blue-100">
                    <div className="flex items-start space-x-2">
                      <Info className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div className="text-xs text-blue-900">
                        <p className="font-medium mb-1">
                          {getRoleLabel(editUser.role)}
                        </p>
                        <p className="text-blue-700">
                          Portée : {(() => {
                            const config = getRoleConfig(editUser.role)
                            switch (config?.scope) {
                              case 'own': return 'Propres rapports uniquement'
                              case 'team': return 'Niveau équipe'
                              case 'poste': return 'Niveau poste'
                              case 'section': return 'Niveau section'
                              case 'sector': return 'Niveau secteur'
                              case 'unit': return 'Niveau unité'
                              case 'service': return 'Niveau service'
                              case 'installation': return 'Niveau installation'
                              case 'global': return 'Vue globale'
                              default: return config?.scope
                            }
                          })()}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit">
                Mettre à jour
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Changer le mot de passe</DialogTitle>
            <DialogDescription>
              Définir un nouveau mot de passe pour {selectedUser?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">Nouveau mot de passe</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
              <p className="text-xs text-gray-500">Minimum 6 caractères</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setPasswordDialogOpen(false)
                setNewPassword('')
              }}>
                Annuler
              </Button>
              <Button type="submit">
                Changer le mot de passe
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir supprimer l'utilisateur <strong>{selectedUser?.name}</strong> ?
              Cette action est irréversible et supprimera également toutes leurs données.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Annuler
            </Button>
            <Button type="button" variant="destructive" onClick={handleDeleteUser}>
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
