import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Alert, AlertDescription } from './ui/alert'
import { Loader2, AlertTriangle, Save, Image as ImageIcon, X, MapPin, WifiOff } from 'lucide-react'
import { ImageWithFallback } from './figma/ImageWithFallback'

interface IncidentFormProps {
  onIncidentCreated: () => void
  userId: string
  userRole: string
}

export function IncidentFormLocal({ onIncidentCreated, userId, userRole }: IncidentFormProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [photos, setPhotos] = useState<string[]>([])
  const [customType, setCustomType] = useState('')

  const [formData, setFormData] = useState({
    title: '',
    type: '',
    severity: '',
    location: '',
    date: new Date().toISOString().split('T')[0],
    time: new Date().toTimeString().split(' ')[0].slice(0, 5),
    description: '',
    immediate_actions: '',
    people_involved: '',
    witness_names: '',
    injury_details: '',
    environmental_impact: '',
    status: 'reported'
  })

  const [incidentTypes, setIncidentTypes] = useState([
    'Blessure corporelle',
    'Quasi-accident',
    'Incident environnemental',
    'Dommages matériels',
    'Incident de sécurité',
    'Incendie/Explosion',
    'Déversement chimique',
    'Défaillance d\'équipement',
    'Accident de véhicule à moteur',
    'Maladie professionnelle',
    'Autre'
  ])

  useEffect(() => {
    const fetchTypes = async () => {
      const { data, error } = await supabase
        .from('incidents')
        .select('incident_type')

      if (data) {
        const existingTypes = new Set(data.map(i => i.incident_type))
        setIncidentTypes(prev => {
          const newTypes = Array.from(new Set([...prev, ...existingTypes]))
            .filter(t => t && t.trim() !== '')
            .sort()

          // Ensure 'Autre' is always last
          const withoutAutre = newTypes.filter(t => t !== 'Autre')
          return [...withoutAutre, 'Autre']
        })
      }
    }
    fetchTypes()
  }, [])

  const severityLevels = [
    'Faible',
    'Moyen',
    'Élevé',
    'Critique'
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      // 1. Get Department (Required by DB)
      // Try to determine from role first, otherwise fetch from user profile
      let department = 'Défruitage & Transport' // Default fallback

      // If we have a helper, use it (need to import it, but for now let's try to fetch)
      if (userId) {
        const { data: userProfile } = await supabase
          .from('users')
          .select('department')
          .eq('id', userId)
          .single()

        if (userProfile?.department) {
          department = userProfile.department
        }
      }

      // 2. Prepare payload
      const dateOccurred = new Date(`${formData.date}T${formData.time}:00`).toISOString()

      const payload = {
        user_id: userId,
        title: formData.title,
        incident_type: formData.type === 'Autre' ? customType : formData.type, // Maps to DB incident_type
        severity: formData.severity,
        location: formData.location,
        department: department,
        date_occurred: dateOccurred,
        description: formData.description,
        immediate_action: formData.immediate_actions,
        witness_name: formData.witness_names,
        // Optional fields based on form conditional logic could be added to description or separate columns
        // For now mapping main fields
        status: 'reported', // Using English status (requires SQL fix)
        files: photos, // Store base64 photos in JSONB for now
      }

      // Append extra info to description if needed to save it
      let fullDescription = formData.description
      if (formData.people_involved) fullDescription += `\n\n[Personnes impliquées]: ${formData.people_involved}`
      if (formData.injury_details) fullDescription += `\n\n[Détails blessures]: ${formData.injury_details}`
      if (formData.environmental_impact) fullDescription += `\n\n[Impact Env]: ${formData.environmental_impact}`

      payload.description = fullDescription

      // 3. Insert to Supabase (OR LocalStorage if Offline)
      if (!navigator.onLine) {
        // --- OFFLINE MODE ---
        console.warn('Offline mode detected. Saving to LocalStorage.');
        const pending = JSON.parse(localStorage.getItem('pending_incidents') || '[]');
        const offlinePayload = { ...payload, offline_id: Date.now() }; // Add temp ID
        pending.push(offlinePayload);
        localStorage.setItem('pending_incidents', JSON.stringify(pending));

        setSuccess('Mode Hors-ligne : Incident sauvegardé localement. Il sera synchronisé dès le retour de la connexion.');
      } else {
        // --- ONLINE MODE ---
        const { error: insertError } = await supabase
          .from('incidents')
          .insert([payload])

        if (insertError) throw insertError
        setSuccess('Incident report submitted successfully to Supabase!')
      }
      setPhotos([])
      setFormData({
        title: '',
        type: '',
        severity: '',
        location: '',
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().split(' ')[0].slice(0, 5),
        description: '',
        immediate_actions: '',
        people_involved: '',
        witness_names: '',
        injury_details: '',
        environmental_impact: '',
        status: 'reported'
      })

      setTimeout(() => {
        onIncidentCreated()
      }, 1500)

    } catch (err: any) {
      console.error('Submit incident error:', err)
      setError(`Error submitting report: ${err.message || 'Unknown error'}`)
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value })
  }

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    Array.from(files).forEach((file) => {
      const reader = new FileReader()
      reader.onloadend = () => {
        setPhotos(prev => [...prev, reader.result as string])
      }
      reader.readAsDataURL(file)
    })
  }

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index))
  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <div className="flex items-center space-x-2">
          <AlertTriangle className="h-6 w-6 text-amber-600" />
          <div>
            <CardTitle>Signaler un incident HSE</CardTitle>
            <CardDescription>
              Soumettre un rapport détaillé de l'incident de santé, sécurité ou environnement
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Informations de base</h3>

            <div className="space-y-2">
              <Label htmlFor="title">Titre de l'incident - عنوان الحادث *</Label>
              <Input
                id="title"
                placeholder="Brève description de l'incident"
                value={formData.title}
                onChange={(e) => handleInputChange('title', e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="type">Type d'incident - نوع الحادثة *</Label>
                <Select value={formData.type} onValueChange={(value) => handleInputChange('type', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionnez le type d'incident" />
                  </SelectTrigger>
                  <SelectContent>
                    {incidentTypes.map((type) => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formData.type === 'Autre' && (
                  <Input
                    placeholder="Précisez le type d'incident - حدد نوع الحادث"
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    className="mt-2"
                    required
                  />
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="severity">Niveau de gravité - خطورة الحادث *</Label>
                <Select value={formData.severity} onValueChange={(value) => handleInputChange('severity', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionnez la gravité" />
                  </SelectTrigger>
                  <SelectContent>
                    {severityLevels.map((level) => (
                      <SelectItem key={level} value={level}>{level}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Emplacement - موقع الحادث *</Label>
              <div className="flex gap-2">
                <Input
                  id="location"
                  placeholder="Lieu spécifique où l'incident s'est produit"
                  value={formData.location}
                  onChange={(e) => handleInputChange('location', e.target.value)}
                  required
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!navigator.geolocation) {
                      alert("La géolocalisation n'est pas supportée par votre navigateur.");
                      return;
                    }

                    const btn = document.getElementById('geo-btn');
                    if (btn) btn.classList.add('animate-pulse');

                    navigator.geolocation.getCurrentPosition(
                      (position) => {
                        const { latitude, longitude } = position.coords;
                        handleInputChange('location', `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
                        if (btn) btn.classList.remove('animate-pulse');
                      },
                      (error) => {
                        console.error("Geolocation error:", error);
                        let msg = "Erreur de géolocalisation.";
                        if (error.code === 1) msg = "Vous avez refusé la géolocalisation.";
                        if (error.code === 2) msg = "Position indisponible.";
                        if (error.code === 3) msg = "Délai d'attente dépassé.";
                        alert(msg);
                        if (btn) btn.classList.remove('animate-pulse');
                      }
                    );
                  }}
                  id="geo-btn"
                  title="Utiliser ma position actuelle"
                >
                  <MapPin className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Date - التاريخ *</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => handleInputChange('date', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="time">Heure - الوقت *</Label>
                <Input
                  id="time"
                  type="time"
                  value={formData.time}
                  onChange={(e) => handleInputChange('time', e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* Detailed Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Détails de l'incident</h3>

            <div className="space-y-2">
              <Label htmlFor="description">Description - وصف الحادث *</Label>
              <Textarea
                id="description"
                placeholder="Fournissez une description détaillée de ce qui s'est passé..."
                rows={4}
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="immediate_actions">Actions immédiates prises - الإجراءات الفورية المتخذة</Label>
              <Textarea
                id="immediate_actions"
                placeholder="Décrivez les actions immédiates prises pour traiter l'incident..."
                rows={3}
                value={formData.immediate_actions}
                onChange={(e) => handleInputChange('immediate_actions', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="people_involved">Personnes impliquées - الأشخاص المعنيين</Label>
              <Textarea
                id="people_involved"
                placeholder="Noms et rôles des personnes impliquées dans l'incident..."
                rows={2}
                value={formData.people_involved}
                onChange={(e) => handleInputChange('people_involved', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="witness_names">Noms des témoins - أسماء الشهود</Label>
              <Input
                id="witness_names"
                placeholder="Noms des témoins (le cas échéant)"
                value={formData.witness_names}
                onChange={(e) => handleInputChange('witness_names', e.target.value)}
              />
            </div>

            {(formData.type === 'Blessure corporelle' || formData.type === 'Maladie professionnelle') && (
              <div className="space-y-2">
                <Label htmlFor="injury_details">Détails de la blessure - تفاصيل الإصابة</Label>
                <Textarea
                  id="injury_details"
                  placeholder="Décrivez la nature et l'étendue des blessures..."
                  rows={3}
                  value={formData.injury_details}
                  onChange={(e) => handleInputChange('injury_details', e.target.value)}
                />
              </div>
            )}

            {formData.type === 'Incident environnemental' && (
              <div className="space-y-2">
                <Label htmlFor="environmental_impact">Impact environnemental - الأثر البيئي</Label>
                <Textarea
                  id="environmental_impact"
                  placeholder="Décrivez l'impact environnemental et les mesures de confinement..."
                  rows={3}
                  value={formData.environmental_impact}
                  onChange={(e) => handleInputChange('environmental_impact', e.target.value)}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="photos">Photos (Facultatif) - صور (اختياري)</Label>
              <div className="space-y-3">
                <Input
                  id="photos"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="cursor-pointer"
                />
                {photos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((photo, index) => (
                      <div key={index} className="relative group">
                        <ImageWithFallback
                          src={photo}
                          alt={`Upload ${index + 1}`}
                          className="w-full h-24 object-cover rounded border"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Soumettre le rapport d'incident
          </Button>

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
        </form>
      </CardContent>
    </Card>
  )
}