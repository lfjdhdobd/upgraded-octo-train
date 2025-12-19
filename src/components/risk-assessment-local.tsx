import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Alert, AlertDescription } from './ui/alert'
import { 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  X,
  Plus,
  Calendar,
  MapPin,
  Users,
  Loader2,
  Calculator
} from 'lucide-react'

interface RiskAssessment {
  id: string
  title: string
  location: string
  assessment_date: string
  assessor_name: string
  activity_description: string
  hazards: Hazard[]
  overall_risk_score: number
  status: string
  created_at: string
  photos?: string[]
}

interface Hazard {
  id: string
  description: string
  potential_consequences: string
  likelihood: number
  severity: number
  risk_score: number
  existing_controls: string
  additional_controls: string
  responsible_person: string
  target_date: string
}

interface RiskAssessmentProps {
  userId: string
}

export function RiskAssessmentLocal({ userId }: RiskAssessmentProps) {
  const [assessments, setAssessments] = useState<RiskAssessment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    title: '',
    location: '',
    assessment_date: new Date().toISOString().split('T')[0],
    assessor_name: '',
    activity_description: '',
    status: 'draft'
  })

  const [hazards, setHazards] = useState<Omit<Hazard, 'id'>[]>([{
    description: '',
    potential_consequences: '',
    likelihood: 1,
    severity: 1,
    risk_score: 1,
    existing_controls: '',
    additional_controls: '',
    responsible_person: '',
    target_date: ''
  }])

  const riskMatrix = {
    1: { label: 'Très faible', color: 'bg-green-100 text-green-800' },
    2: { label: 'Faible', color: 'bg-green-100 text-green-800' },
    3: { label: 'Faible', color: 'bg-green-100 text-green-800' },
    4: { label: 'Moyen', color: 'bg-yellow-100 text-yellow-800' },
    5: { label: 'Moyen', color: 'bg-yellow-100 text-yellow-800' },
    6: { label: 'Moyen', color: 'bg-yellow-100 text-yellow-800' },
    8: { label: 'Élevé', color: 'bg-orange-100 text-orange-800' },
    9: { label: 'Élevé', color: 'bg-orange-100 text-orange-800' },
    10: { label: 'Élevé', color: 'bg-orange-100 text-orange-800' },
    12: { label: 'Très élevé', color: 'bg-red-100 text-red-800' },
    15: { label: 'Très élevé', color: 'bg-red-100 text-red-800' },
    16: { label: 'Très élevé', color: 'bg-red-100 text-red-800' },
    20: { label: 'Critique', color: 'bg-red-100 text-red-800' },
    25: { label: 'Critique', color: 'bg-red-100 text-red-800' }
  }

  const likelihoodScale = [
    { value: 1, label: 'Très peu probable', description: 'Se produit rarement' },
    { value: 2, label: 'Peu probable', description: 'Pourrait se produire occasionnellement' },
    { value: 3, label: 'Possible', description: 'Pourrait se produire parfois' },
    { value: 4, label: 'Probable', description: 'Se produira probablement' },
    { value: 5, label: 'Très probable', description: 'Presque certain de se produire' }
  ]

  const severityScale = [
    { value: 1, label: 'Négligeable', description: 'Aucune blessure, impact minimal' },
    { value: 2, label: 'Mineur', description: 'Blessure mineure, faible impact' },
    { value: 3, label: 'Modéré', description: 'Traitement médical requis' },
    { value: 4, label: 'Majeur', description: 'Blessure grave, impact significatif' },
    { value: 5, label: 'Catastrophique', description: 'Décès, conséquences graves' }
  ]

  const fetchAssessments = () => {
    try {
      const storedAssessments = JSON.parse(localStorage.getItem(`assessments_${userId}`) || '[]')
      setAssessments(storedAssessments)
    } catch (err) {
      setError('Échec du chargement des évaluations des risques')
      console.error('Risk assessment fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  const calculateRiskScore = (likelihood: number, severity: number) => {
    return likelihood * severity
  }

  const getRiskLevel = (score: number) => {
    if (score <= 3) return riskMatrix[3] || riskMatrix[1]
    if (score <= 6) return riskMatrix[6] || riskMatrix[4]
    if (score <= 10) return riskMatrix[10] || riskMatrix[8]
    if (score <= 16) return riskMatrix[16] || riskMatrix[12]
    return riskMatrix[25] || riskMatrix[20]
  }

  const addHazard = () => {
    setHazards([...hazards, {
      description: '',
      potential_consequences: '',
      likelihood: 1,
      severity: 1,
      risk_score: 1,
      existing_controls: '',
      additional_controls: '',
      responsible_person: '',
      target_date: ''
    }])
  }

  const removeHazard = (index: number) => {
    setHazards(hazards.filter((_, i) => i !== index))
  }

  const updateHazard = (index: number, field: string, value: any) => {
    const updatedHazards = [...hazards]
    updatedHazards[index] = { ...updatedHazards[index], [field]: value }
    
    if (field === 'likelihood' || field === 'severity') {
      updatedHazards[index].risk_score = calculateRiskScore(
        updatedHazards[index].likelihood,
        updatedHazards[index].severity
      )
    }
    
    setHazards(updatedHazards)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const hazardsWithIds = hazards.map((hazard, index) => ({
        ...hazard,
        id: `hazard_${Date.now()}_${index}`
      }))

      const overallRiskScore = hazardsWithIds.length > 0 
        ? Math.max(...hazardsWithIds.map(h => h.risk_score))
        : 0

      const assessment = {
        id: `assessment_${Date.now()}`,
        ...formData,
        hazards: hazardsWithIds,
        overall_risk_score: overallRiskScore,
        created_at: new Date().toISOString()
      }

      const existingAssessments = JSON.parse(localStorage.getItem(`assessments_${userId}`) || '[]')
      const updatedAssessments = [assessment, ...existingAssessments]
      
      localStorage.setItem(`assessments_${userId}`, JSON.stringify(updatedAssessments))
      setAssessments(updatedAssessments)
      
      setDialogOpen(false)
      setFormData({
        title: '',
        location: '',
        assessment_date: new Date().toISOString().split('T')[0],
        assessor_name: '',
        activity_description: '',
        status: 'draft'
      })
      setHazards([{
        description: '',
        potential_consequences: '',
        likelihood: 1,
        severity: 1,
        risk_score: 1,
        existing_controls: '',
        additional_controls: '',
        responsible_person: '',
        target_date: ''
      }])
    } catch (err) {
      setError('Échec de la création de l\'évaluation des risques')
      console.error('Risk assessment creation error:', err)
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    fetchAssessments()
  }, [userId])

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed':
      case 'terminé': return 'bg-green-100 text-green-800'
      case 'in-progress':
      case 'en cours': return 'bg-blue-100 text-blue-800'
      case 'draft':
      case 'brouillon': return 'bg-gray-100 text-gray-800'
      case 'review':
      case 'révision': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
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
      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total des évaluations</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assessments.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Risque élevé</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {assessments.filter(a => a.overall_risk_score >= 12).length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Terminés</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {assessments.filter(a => a.status === 'completed' || a.status === 'terminé').length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Score de risque moy.</CardTitle>
            <Calculator className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assessments.length > 0 
                ? (assessments.reduce((sum, a) => sum + a.overall_risk_score, 0) / assessments.length).toFixed(1)
                : '0'
              }
            </div>
          </CardContent>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Evaluations des risques</h2>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Nouvelle évaluation
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Risk Assessment</DialogTitle>
              <DialogDescription>
                Identify and evaluate potential hazards in your workplace or activity.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="font-medium">Basic Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Assessment Title</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={formData.location}
                      onChange={(e) => setFormData({...formData, location: e.target.value})}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="assessment_date">Assessment Date</Label>
                    <Input
                      id="assessment_date"
                      type="date"
                      value={formData.assessment_date}
                      onChange={(e) => setFormData({...formData, assessment_date: e.target.value})}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="assessor_name">Assessor Name</Label>
                    <Input
                      id="assessor_name"
                      value={formData.assessor_name}
                      onChange={(e) => setFormData({...formData, assessor_name: e.target.value})}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="activity_description">Activity Description</Label>
                  <Textarea
                    id="activity_description"
                    value={formData.activity_description}
                    onChange={(e) => setFormData({...formData, activity_description: e.target.value})}
                    placeholder="Describe the activity or process being assessed..."
                    rows={3}
                    required
                  />
                </div>
              </div>

              {/* Hazards */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">Hazard Analysis</h3>
                  <Button type="button" onClick={addHazard} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Hazard
                  </Button>
                </div>

                {hazards.map((hazard, index) => (
                  <Card key={index} className="p-4">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">Hazard {index + 1}</h4>
                        {hazards.length > 1 && (
                          <Button 
                            type="button" 
                            onClick={() => removeHazard(index)}
                            variant="ghost" 
                            size="sm"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Hazard Description</Label>
                          <Textarea
                            value={hazard.description}
                            onChange={(e) => updateHazard(index, 'description', e.target.value)}
                            placeholder="Describe the hazard..."
                            rows={2}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Potential Consequences</Label>
                          <Textarea
                            value={hazard.potential_consequences}
                            onChange={(e) => updateHazard(index, 'potential_consequences', e.target.value)}
                            placeholder="What could happen if this hazard occurs..."
                            rows={2}
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label>Likelihood (1-5)</Label>
                          <Select 
                            value={hazard.likelihood.toString()} 
                            onValueChange={(value) => updateHazard(index, 'likelihood', parseInt(value))}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {likelihoodScale.map((item) => (
                                <SelectItem key={item.value} value={item.value.toString()}>
                                  {item.value} - {item.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Severity (1-5)</Label>
                          <Select 
                            value={hazard.severity.toString()} 
                            onValueChange={(value) => updateHazard(index, 'severity', parseInt(value))}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {severityScale.map((item) => (
                                <SelectItem key={item.value} value={item.value.toString()}>
                                  {item.value} - {item.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Risk Score</Label>
                          <div className="flex items-center space-x-2">
                            <div className="text-2xl font-bold">{hazard.risk_score}</div>
                            <Badge className={getRiskLevel(hazard.risk_score).color}>
                              {getRiskLevel(hazard.risk_score).label}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Existing Controls</Label>
                          <Textarea
                            value={hazard.existing_controls}
                            onChange={(e) => updateHazard(index, 'existing_controls', e.target.value)}
                            placeholder="Current safety measures in place..."
                            rows={2}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Additional Controls Needed</Label>
                          <Textarea
                            value={hazard.additional_controls}
                            onChange={(e) => updateHazard(index, 'additional_controls', e.target.value)}
                            placeholder="Additional safety measures required..."
                            rows={2}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Responsible Person</Label>
                          <Input
                            value={hazard.responsible_person}
                            onChange={(e) => updateHazard(index, 'responsible_person', e.target.value)}
                            placeholder="Person responsible for implementing controls..."
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Target Date</Label>
                          <Input
                            type="date"
                            value={hazard.target_date}
                            onChange={(e) => updateHazard(index, 'target_date', e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <DialogFooter>
                <Button type="submit" disabled={submitting}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Assessment
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Assessments List */}
      {assessments.length === 0 ? (
        <Card>
          <CardContent className="text-center py-8">
            <Shield className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun Risque Evalué</h3>
            <p className="text-gray-600 mb-4">Créer votre première évaluation pour identifier et gérer les dangers dans le lieu de travail.</p>
            <Button onClick={() => setDialogOpen(true)}>
              Créer votre première évaluation
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {assessments.map((assessment) => (
            <Card key={assessment.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{assessment.title}</CardTitle>
                    <CardDescription className="flex items-center space-x-4 text-sm mt-2">
                      <span className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        {new Date(assessment.assessment_date).toLocaleDateString()}
                      </span>
                      <span className="flex items-center">
                        <MapPin className="h-4 w-4 mr-1" />
                        {assessment.location}
                      </span>
                      <span className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        {assessment.assessor_name}
                      </span>
                    </CardDescription>
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    <Badge className={getStatusColor(assessment.status)}>
                      {assessment.status}
                    </Badge>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600">Overall Risk:</span>
                      <Badge className={getRiskLevel(assessment.overall_risk_score).color}>
                        {assessment.overall_risk_score} - {getRiskLevel(assessment.overall_risk_score).label}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div>
                    <h4 className="font-medium text-sm text-gray-700 mb-1">Activity Description</h4>
                    <p className="text-sm text-gray-600">{assessment.activity_description}</p>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-sm text-gray-700 mb-2">Hazards Identified</h4>
                    <div className="space-y-2">
                      {assessment.hazards.slice(0, 3).map((hazard) => (
                        <div key={hazard.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <span className="text-sm">{hazard.description}</span>
                          <Badge className={getRiskLevel(hazard.risk_score).color} variant="outline">
                            Risk: {hazard.risk_score}
                          </Badge>
                        </div>
                      ))}
                      {assessment.hazards.length > 3 && (
                        <div className="text-sm text-gray-600">
                          + {assessment.hazards.length - 3} more hazards
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}