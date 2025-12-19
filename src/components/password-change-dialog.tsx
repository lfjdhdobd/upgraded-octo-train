import React, { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Alert, AlertDescription } from './ui/alert'
import { Loader2, Lock, Eye, EyeOff } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { getSessionSafe } from '../utils/supabase-session'

interface PasswordChangeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  isForced?: boolean
  onPasswordChanged?: () => void
}

export function PasswordChangeDialog({
  open,
  onOpenChange,
  userId,
  isForced = false,
  onPasswordChanged
}: PasswordChangeDialogProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Safety: Listen for auth changes in case the promise hangs
  React.useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'USER_UPDATED' && loading) {
        console.log('🔄 Detected USER_UPDATED event while loading - forcing success flow')
        handleSuccess()
      }
    })
    return () => subscription.unsubscribe()
  }, [loading])

  const handleSuccess = () => {
    // 1. CLEAR FLAGS IMMEDIATELY
    try {
      // Global Users List
      const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
      const userIndex = users.findIndex((u: any) => u.id === userId)
      if (userIndex !== -1) {
        users[userIndex].must_change_password = false
        // Update local password too for offline fallback
        if (newPassword) users[userIndex].password = newPassword
        localStorage.setItem('hse_users', JSON.stringify(users))
      }

      // Current Session
      const currentUser = JSON.parse(localStorage.getItem('hse_user') || '{}')
      if (currentUser && currentUser.id === userId) {
        delete currentUser.must_change_password
        localStorage.setItem('hse_user', JSON.stringify(currentUser))
      }
    } catch (e) {
      console.error('Error updating local storage flags:', e)
    }

    // 2. Update UI
    setLoading(false)
    setSuccess('Mot de passe mis à jour avec succès !')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')

    // 3. Reload
    setTimeout(() => {
      window.location.reload()
    }, 1000)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation()

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      // 1. Validation
      if (newPassword.length < 6) {
        setError('Le mot de passe doit contenir au moins 6 caractères')
        setLoading(false)
        return
      }

      if (newPassword === 'OCP123') {
        setError('Vous ne pouvez pas utiliser le mot de passe par défaut. Veuillez en choisir un autre.')
        setLoading(false)
        return
      }

      if (newPassword !== confirmPassword) {
        setError('Les mots de passe ne correspondent pas')
        setLoading(false)
        return
      }

      // 2. Try Supabase Update First (avec timeout)
      const { session } = await getSessionSafe(3000)

      if (session) {
        // Race condition: 
        // sometimes update finishes but promise hangs? 
        // We race against a 10s timeout.
        // User event listener handles the 'USER_UPDATED' case mostly.

        const updatePromise = supabase.auth.updateUser({ password: newPassword })
        const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000))

        const { error: updateError } = await Promise.race([updatePromise, timeoutPromise]) as any

        if (updateError) throw updateError

        // If promise resolves normally:
        handleSuccess()
        return
      }

      // 3. Fallback to LocalStorage (Legacy Mode)
      const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
      const userIndex = users.findIndex((u: any) => u.id === userId)

      if (userIndex === -1) {
        setError('Utilisateur non trouvé en mode local')
        setLoading(false)
        return
      }

      // Simple Check
      if (users[userIndex].password !== currentPassword && currentPassword !== 'OCP123') { // Allow default if that's what we have
        // stricter check usually, but for now:
        if (users[userIndex].password !== currentPassword) {
          setError('Le mot de passe actuel est incorrect')
          setLoading(false)
          return
        }
      }

      // Update password
      users[userIndex].password = newPassword
      users[userIndex].must_change_password = false
      localStorage.setItem('hse_users', JSON.stringify(users))

      // Update session
      const currentUser = JSON.parse(localStorage.getItem('hse_user') || '{}')
      if (currentUser.id === userId) {
        delete currentUser.must_change_password
        localStorage.setItem('hse_user', JSON.stringify(currentUser))
      }

      setLoading(false)
      setSuccess('Mot de passe changé avec succès !')

      setTimeout(() => {
        window.location.reload()
      }, 1000)

    } catch (err: any) {
      console.error('Password change error:', err)
      // Only set error if we are NOT already successful (race conditions)
      if (!success) {
        setError(err.message || 'Une erreur s\'est produite')
        setLoading(false)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={isForced ? () => { } : onOpenChange}>
      <DialogContent className={isForced ? 'max-w-md' : 'max-w-md'} onInteractOutside={isForced ? (e) => e.preventDefault() : undefined}>
        <DialogHeader>
          <div className="flex items-center space-x-2">
            <Lock className="h-5 w-5 text-blue-600" />
            <DialogTitle>
              {isForced ? 'Changez votre mot de passe' : 'Modifier le mot de passe'}
            </DialogTitle>
          </div>
          <DialogDescription>
            {isForced
              ? 'Pour des raisons de sécurité, vous devez changer votre mot de passe avant de continuer.'
              : 'Entrez votre mot de passe actuel et choisissez-en un nouveau.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current-password">Mot de passe actuel</Label>
            <div className="relative">
              <Input
                id="current-password"
                type={showCurrentPassword ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder="Entrez le mot de passe actuel"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-password">Nouveau mot de passe</Label>
            <div className="relative">
              <Input
                id="new-password"
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                placeholder="Entrez le nouveau mot de passe"
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500">Minimum 6 caractères</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirmer le nouveau mot de passe</Label>
            <div className="relative">
              <Input
                id="confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="Confirmez le nouveau mot de passe"
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert>
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            {!isForced && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Annuler
              </Button>
            )}
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Changer le mot de passe
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
