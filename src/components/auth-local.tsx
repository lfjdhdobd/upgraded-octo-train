import React, { useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Alert, AlertDescription } from './ui/alert'
import { Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

interface User {
  id: string
  firstName?: string
  lastName?: string
  name: string
  email: string
  role: string
  created_at: string
  must_change_password?: boolean
}

interface AuthProps {
  onAuthSuccess: (user: User) => void
}

export function Auth({ onAuthSuccess }: AuthProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')


  const [loginData, setLoginData] = useState({
    email: '',
    password: ''
  })





  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    console.log("[Auth] Starting login process for:", loginData.email)

    try {
      // Create a timeout promise
      const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) => {
        setTimeout(() => reject(new Error('Timeout de connexion (15s)')), 15000)
      })

      // Race between login and timeout
      const { data, error: signInError } = await Promise.race([
        supabase.auth.signInWithPassword({
          email: loginData.email,
          password: loginData.password,
        }),
        timeoutPromise
      ]) as any

      console.log("[Auth] Login response received:", { data, error: signInError })

      if (signInError) {
        console.error("[Auth] Sign in error:", signInError)
        setError(signInError.message || 'E-mail ou mot de passe invalide')
        return
      }

      const user = data.user
      if (!user) {
        console.error("[Auth] No user in data")
        setError('Impossible de récupérer les informations utilisateur')
        return
      }

      const mappedUser: User = {
        id: user.id,
        email: user.email || '',
        name: (user.user_metadata as any)?.full_name || user.email || '',
        role: (user.user_metadata as any)?.role || 'employee',
        created_at: user.created_at || new Date().toISOString(),
        must_change_password: loginData.password === 'OCP123'
      }

      console.log("[Auth] Calling onAuthSuccess with:", mappedUser)
      // Call parent callback
      onAuthSuccess(mappedUser)

    } catch (err: any) {
      console.error('[Auth] Unexpected login error:', err)
      setError(err.message || 'Une erreur inattendue s\'est produite lors de la connexion')
    } finally {
      // Only stop loading if we are NOT successful (if successful, the component unmounts)
      // actually, we should just set it to false, React will ignore if unmounted
      console.log("[Auth] Finally block reached")
      if (mounted.current) {
        setLoading(false)
      }
    }
  }

  // Ref to track mounted state
  const mounted = React.useRef(true)
  React.useEffect(() => {
    return () => { mounted.current = false }
  }, [])



  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative overflow-hidden">
      {/* Layer 1: Background Image */}
      <div
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: 'url("/Site.avif")' }}
      >
        <div className="absolute inset-0" style={{ backgroundColor: 'rgba(0, 89, 76, 0.6)', mixBlendMode: 'multiply' }} />
      </div>

      {/* Layer 2: Diagonal Green Split Overlay */}
      <div
        className="absolute inset-0 z-0"
        style={{
          background: 'linear-gradient(105deg, #00594C 0%, #2c967d 65%, transparent 65.1%)',
        }}
      />

      {/* Layer 3: Content */}
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-white rounded-xl shadow-lg">
              <img
                src="/logoOCP.jpeg"
                alt="OCP Group"
                className="h-16 w-auto object-contain"
              />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-white drop-shadow-md">Gestion des incidents OCP</h1>
          <p className="text-white mt-2 font-medium opacity-90">Santé, Sécurité et Environnement</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Connexion</CardTitle>
            <CardDescription>
              Entrez vos identifiants pour accéder au système
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">E-mail</Label>
                <Input
                  id="login-email"
                  type="email"
                  placeholder="votre.email@xyz.com"
                  value={loginData.email}
                  onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                  required
                  className="focus:ring-green-500"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Mot de passe</Label>
                <Input
                  id="login-password"
                  type="password"
                  value={loginData.password}
                  onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                  required
                  className="focus:ring-green-500"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Se connecter
              </Button>
            </form>

            {error && (
              <Alert className="mt-4 border-red-200 bg-red-50" variant="destructive">
                <AlertDescription className="text-red-800">{error}</AlertDescription>
              </Alert>
            )}

            <div className="mt-6 p-3 bg-green-50 rounded-lg border border-green-200">
              <p className="text-xs text-green-800 text-center">
                Vous n'avez pas de compte ? Contactez votre administrateur système pour obtenir l'accès.
              </p>
            </div>


          </CardContent>
        </Card>
      </div>
    </div>
  )
}