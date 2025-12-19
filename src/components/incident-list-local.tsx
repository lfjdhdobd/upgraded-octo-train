import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Textarea } from './ui/textarea'
import { Calendar, MapPin, AlertTriangle, CheckCircle, Clock, XCircle, Eye, Edit, Image as ImageIcon, User, ArrowUpDown, ArrowUp, ArrowDown, Search, Filter, X, Download, ChevronLeft, ChevronRight, ArrowUpCircle, Send } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from './ui/alert'
import { ImageWithFallback } from './figma/ImageWithFallback'
import { isDepartmentChief, getRoleDepartment, getRoleConfig, Department, getRolesByDepartment, getRoleLabel, getSupervisedRoles, canViewRole, ROLES } from '../utils/roles-permissions'
import { getParentRole, canEscalate, translateIncidentStatus, getStatusBadgeVariant } from '../utils/escalation-helper'
import { getAvailableActions, getStatusMessage, shouldShowStatusSelect, canEscalateIncident, canEditIncident, type StatusAction } from '../utils/incident-status-permissions'
import { onIncidentClosed, type IncidentKPIData } from '../utils/kpi-automation'
import { toast } from 'sonner'

// VisuallyHidden component for accessibility
const VisuallyHidden: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0" style={{ clip: 'rect(0, 0, 0, 0)' }}>
    {children}
  </span>
)

interface EscalationHistoryEntry {
  from_role: string
  to_role: string
  from_user_id: string
  to_user_id?: string
  date: string
  reason: string
}

interface Incident {
  id: string
  title: string
  type: string
  severity: string
  location: string
  date: string
  time: string
  description: string
  status: string
  created_at: string
  updated_at: string
  photos?: string[]
  immediate_actions?: string
  people_involved?: string
  witness_names?: string
  injury_details?: string
  environmental_impact?: string
  user_id?: string
  user_role?: string
  assigned_to_role?: string
  assigned_to_user_id?: string
  escalated_to_role?: string
  escalation_reason?: string
  escalation_history?: EscalationHistoryEntry[]
  validation_level?: number
  department?: string // [NEW] For filtering
  reporter_name?: string       // [NEW] For search
  // Traitement des écarts (Niveau 2)
  treatment_root_cause?: string
  treatment_corrective_actions?: string
  treatment_preventive_actions?: string
  treatment_completed_by?: string
  treatment_completed_at?: string
  // Supabase join fields and DB columns
  users?: any
  date_occurred?: string
  assigned_to?: string // UUID
  escalation_level?: number
  comments?: any // JSONB or text
  treatment_steps?: any // JSONB or text
  verification_date?: string
  verified_by?: string // UUID
  closure_date?: string
  closed_by?: string // UUID
}

interface IncidentListProps {
  userId: string
  userRole: string
  refreshTrigger: number
  targetIncidentId?: string | null
  onTargetIncidentHandled?: () => void
}

type SortOption =
  | 'newest'
  | 'oldest'
  | 'severity-high'
  | 'severity-low'
  | 'status'
  | 'type'
  | 'title-az'
  | 'title-za'
  | 'location-az'
  | 'location-za'
  | 'updated'

export function IncidentListLocal({ userId, userRole, refreshTrigger, targetIncidentId, onTargetIncidentHandled }: IncidentListProps) {
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [loading, setLoading] = useState(true)
  const [editingIncident, setEditingIncident] = useState<Incident | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [viewingIncident, setViewingIncident] = useState<Incident | null>(null)
  const [isVerifyMode, setIsVerifyMode] = useState(false) // Mode vérification vs édition normale
  const [sortBy, setSortBy] = useState<SortOption>('newest')

  // Filter and search states
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterSeverity, setFilterSeverity] = useState<string>('all')
  const [filterType, setFilterType] = useState<string>('all')
  const [filterDepartment, setFilterDepartment] = useState<string>('all')
  const [filterRole, setFilterRole] = useState<string>('all')
  const [showFilters, setShowFilters] = useState(false)
  const [showClosedIncidents, setShowClosedIncidents] = useState(false)

  // Lightbox states
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null)

  // Dynamic Types State
  const [incidentTypes, setIncidentTypes] = useState<string[]>([])
  const [customEditType, setCustomEditType] = useState('')

  // Fetch dynamic types on mount
  useEffect(() => {
    const fetchTypes = async () => {
      const { data } = await supabase.from('incidents').select('incident_type')
      if (data) {
        const existingTypes = new Set(data.map(i => i.incident_type))
        setIncidentTypes(prev => {
          const defaults = [
            'Blessure corporelle', 'Quasi-accident', 'Incident environnemental',
            'Dommages matériels', 'Incident de sécurité', 'Incendie/Explosion',
            'Déversement chimique', 'Défaillance d\'équipement',
            'Accident de véhicule à moteur', 'Maladie professionnelle'
          ]
          const newTypes = Array.from(new Set([...defaults, ...existingTypes]))
            .filter(t => t && t.trim() !== '')
            .sort()
          const withoutAutre = newTypes.filter(t => t !== 'Autre')
          return [...withoutAutre, 'Autre']
        })
      }
    }
    fetchTypes()
  }, [])


  const [lightboxPhotos, setLightboxPhotos] = useState<string[]>([])

  // Escalation dialog states
  const [isEscalationDialogOpen, setIsEscalationDialogOpen] = useState(false)
  const [escalatingIncident, setEscalatingIncident] = useState<Incident | null>(null)
  const [escalationReason, setEscalationReason] = useState('')

  // Action confirmation states
  const [isActionDialogOpen, setIsActionDialogOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<{ incident: Incident; action: StatusAction } | null>(null)

  // Treatment form states (Niveau 2)
  const [isTreatmentDialogOpen, setIsTreatmentDialogOpen] = useState(false)
  const [treatmentIncident, setTreatmentIncident] = useState<Incident | null>(null)
  const [treatmentRootCause, setTreatmentRootCause] = useState('')
  const [treatmentCorrectiveActions, setTreatmentCorrectiveActions] = useState('')
  const [treatmentPreventiveActions, setTreatmentPreventiveActions] = useState('')

  // React to targetIncidentId prop
  useEffect(() => {
    if (targetIncidentId && incidents.length > 0) {
      const target = incidents.find(i => i.id === targetIncidentId)
      if (target) {
        // We need to define handleViewIncident before using it or ensure it's hoisted.
        // Since functional components don't hoist const functions, we need to defer this or move the definition up.
        // However, referencing it here if it's defined later is safe in an effect?
        // No, variables defined with const are not hoisted.
        // I will use `setViewingIncident(target)` and `setIsViewDialogOpen(true)` directly here to be safe.
        setViewingIncident(target)
        setIsViewDialogOpen(true)
        onTargetIncidentHandled?.()
      }
    }
  }, [targetIncidentId, incidents, onTargetIncidentHandled])

  const fetchIncidents = async () => {
    try {
      setLoading(true)
      console.log('🔄 Fetching incidents from Supabase...')

      // Supabase RLS handles the filtering permissions automatically!
      // We just need to join with users to get reporter details.

      // Timeout Logic
      const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) => {
        setTimeout(() => reject(new Error('Timeout de chargement (20s)')), 20000)
      })

      const { data, error } = await Promise.race([
        supabase
          .from('incidents')
          .select(`
          *,
          users (
            full_name,
            role,
            department
          )
        `)
          .order('created_at', { ascending: false }),
        timeoutPromise
      ]) as any

      if (error) throw error

      if (data) {
        // Map Database fields to App Incident Interface
        // Schema: id, user_id, title, description, incident_type, severity, location, reported_at, 
        // status, assigned_to, created_at, updated_at, department, date_occurred, escalated_to, 
        // escalation_level, escalation_history, witness_name, immediate_action, files, comments, 
        // treatment_steps, root_cause_analysis, corrective_actions, preventive_actions, 
        // verification_date, verified_by, closure_date, closed_by
        const mappedIncidents: Incident[] = data.map((item: any) => ({
          id: item.id,
          title: item.title,
          type: item.incident_type, // DB: incident_type -> App: type
          severity: item.severity,
          location: item.location,
          date: item.date_occurred ? item.date_occurred.split('T')[0] : '',
          time: item.date_occurred ? new Date(item.date_occurred).toLocaleTimeString().slice(0, 5) : '',
          description: item.description,
          status: item.status,
          created_at: item.created_at,
          updated_at: item.updated_at,
          department: item.department, // Use DB department column

          // JSONB/Array fields
          photos: item.files || [], // DB: files -> App: photos
          escalation_history: item.escalation_history || [],
          comments: item.comments,
          treatment_steps: item.treatment_steps,

          // Optional mapped fields
          immediate_actions: item.immediate_action, // DB: immediate_action -> App: immediate_actions
          witness_names: item.witness_name, // DB: witness_name -> App: witness_names

          // User info
          user_id: item.user_id,
          reporter_name: item.users?.full_name || 'Utilisateur inconnu',
          user_role: item.users?.role || 'unknown',
          // Note: item.users?.department is available via join but we prefer item.department if it exists

          // Assignment & Escalation
          assigned_to_user_id: item.assigned_to, // DB: assigned_to -> App: assigned_to_user_id
          escalated_to_role: item.escalation_history?.length > 0
            ? item.escalation_history[item.escalation_history.length - 1].to_role
            : item.escalated_to, // Fallback to DB column if exists (for migration safety)
          validation_level: item.escalation_level,

          // Treatment (Niveau 2) fields from DB 
          treatment_root_cause: item.root_cause_analysis,
          treatment_corrective_actions: item.corrective_actions,
          treatment_preventive_actions: item.preventive_actions,

          // Closure / Verification
          treatment_completed_by: item.verified_by || item.closed_by,
          treatment_completed_at: item.verification_date || item.closure_date,

          // Store raw for reference if needed
          users: item.users,
          date_occurred: item.date_occurred,
          verified_by: item.verified_by,
          verification_date: item.verification_date,
          closed_by: item.closed_by,
          closure_date: item.closure_date,
        }))

        // Filter incidents based on Role Hierarchy (Client-side enforcement)
        const visibleIncidents = mappedIncidents.filter(incident =>
          canViewRole(userRole, incident.user_role || 'unknown')
        )

        setIncidents(visibleIncidents)
        console.log(`✅ Loaded ${visibleIncidents.length} visible incidents (filtered from ${mappedIncidents.length})`)
      }
    } catch (err) {
      console.error('Error fetching incidents:', err)
      toast.error('Erreur lors du chargement des incidents')
    } finally {
      setLoading(false)
    }
  }

  // Helper to prepare incident object for Supabase update
  // Removes local-only fields and maps to DB column names
  // CRITICAL: Must match the schema used in incident-form-local.tsx (N4)
  const prepareIncidentForUpdate = (incident: Incident) => {
    const {
      id,
      users, // remove joined data
      date, // remove local formatted date
      time, // remove local formatted time
      type, // map to incident_type
      people_involved, // append to description if not in DB
      witness_names, // map to witness_name
      injury_details, // append to description if not in DB
      environmental_impact, // append to description if not in DB
      immediate_actions, // map to immediate_action
      treatment_root_cause, // map to root_cause_analysis
      treatment_corrective_actions, // map to corrective_actions
      treatment_preventive_actions, // map to preventive_actions
      photos, // map to files
      ...rest
    } = incident

    // 1. Reconstruct date_occurred
    let date_occurred = rest.date_occurred
    if (date && time) {
      try {
        const dateTimeStr = `${date}T${time}:00`
        date_occurred = new Date(dateTimeStr).toISOString()
      } catch (e) {
        console.error('Error parsing date/time:', e)
      }
    }

    // 2. Handle Description & Extra Fields (Like N4 does)
    let fullDescription = rest.description || ''
    // Only append if they are NOT already in the description to avoid duplication on multiple edits
    // This is a basic check; robust handling might require parsing the description.
    // For now, we trust the user won't duplicate manual edits.
    // actually, let's just append if provided and distinct.
    // NOTE: If we edit these fields, they might be appended again.
    // A better approach for UPDATES: Since we can't easily parse them back out from a string blob,
    // we might just have to rely on the description field being the source of truth if these columns don't exist.
    // However, the USER stated N4 works. N4 appends them.
    // If we want to UPDATE them, we should probably update the description directly in the UI?
    // But specific fields exist in the UI model.
    // Let's assume for now we just map them if the DB has columns, OR we append them.
    // Checking schema again: I only saw standard fields.
    // Let's replicate N4's append logic BUT with a check to see if it's already there to avoid spamming.

    // Actually, simply mapping them to the expected DB columns (if they exist) or ignoring them is safer for Updates.
    // But the user said "columns ... are different".
    // If I look at N4:
    // payload.description = fullDescription (which includes people_involved etc appended)

    // So for N3 to "Edit", if the user changes "People Involved" in the UI, we need to update "description" in DB?
    // That implies we should reconstruct the description field.
    // But we might overwrite other manual edits in description?
    // Let's just map the fields I KNOW match the DB schema for now.

    // Append extra fields to description if they are provided and not already clearly present
    const appendToDescription = (field: string | undefined, label: string) => {
      if (field && field.trim() !== '' && !fullDescription.includes(label) && !fullDescription.includes(field)) {
        fullDescription += `\n\n--- ${label} ---\n${field}`
      }
    }

    appendToDescription(people_involved, 'Personnes Impliquées')
    appendToDescription(injury_details, 'Détails des Blessures')
    appendToDescription(environmental_impact, 'Impact Environnemental')

    return {
      // 3. STRICTLY Return only columns present in the Supabase Schema
      // Schema: id, user_id, title, description, incident_type, severity, location, reported_at, 
      // status, assigned_to, created_at, updated_at, department, date_occurred, escalated_to, 
      // escalation_level, escalation_history, witness_name, immediate_action, files, comments, 
      // treatment_steps, root_cause_analysis, corrective_actions, preventive_actions, 
      // verification_date, verified_by, closure_date, closed_by

      // We rely on 'rest' having most common fields (title, severity, location, etc) 
      // But we must construct the final object explicitly to avoid sending 'users', 'date', 'time' etc.

      id: id,
      title: rest.title,
      description: fullDescription, // Use processed description
      incident_type: type,
      severity: rest.severity,
      location: rest.location,
      status: rest.status,
      created_at: rest.created_at,
      updated_at: rest.updated_at, // usually updated automatically by trigger, but we can send it

      // Mapped fields
      immediate_action: immediate_actions,
      witness_name: witness_names,
      files: photos,
      root_cause_analysis: treatment_root_cause,
      corrective_actions: treatment_corrective_actions,
      preventive_actions: treatment_preventive_actions,
      date_occurred: date_occurred,

      // Fields that might come from rest or be mapped
      department: rest.department, // User renamed this earlier from reporter_department
      user_id: rest.user_id,

      // Escalation
      // escalated_to: rest.escalated_to_role, // REMOVED: DB column expects UUID, we have a role string. 
      // We rely on escalation_history for tracking role targets. 
      // Previous context suggested UUID issue. If user provided schema "escalated_to", and code was sending role string...
      // Let's send what we have stored in 'escalated_to_role' to 'escalated_to' column for now 
      // BUT if it expects UUID this will fail. 
      // However, N4 form doesn't touch this. 
      // Safe bet: if defined, send it.
      escalation_level: rest.validation_level, // approximate mapping? or new field?
      escalation_history: rest.escalation_history,

      // Close/Verify fields
      verification_date: rest.verification_date || rest.treatment_completed_at,
      verified_by: rest.verified_by,       // STRICTLY map to verified_by UUID, do not use treatment_completed_by (name)
      // actually, let's map strictly if they exist on the object

      // Explicitly passing optional schema fields if they exist on 'incident'
      assigned_to: rest.assigned_to_user_id, // Map assigned_to_user_id to assigned_to column
      closure_date: rest.closure_date,
      closed_by: rest.closed_by,
      comments: rest.comments,
      treatment_steps: rest.treatment_steps,
    }
  }

  const updateIncidentStatus = async (incidentId: string, newStatus: string) => {
    try {
      // Find the incident to get its owner
      const incident = incidents.find(i => i.id === incidentId)
      if (!incident) return

      const oldStatus = incident.status
      const now = new Date().toISOString()
      console.log('Updating incident status:', incidentId, newStatus)

      const { error } = await supabase
        .from('incidents')
        .update({
          status: newStatus,
          updated_at: now
        })
        .eq('id', incidentId)

      if (error) throw error

      // Update in the state
      const updatedIncidents = incidents.map(incident =>
        incident.id === incidentId
          ? { ...incident, status: newStatus, updated_at: now }
          : incident
      )
      setIncidents(updatedIncidents)

      // Notify original reporter if different from current user
      const reporterUserId = (incident as any).user_id
      if (reporterUserId && reporterUserId !== userId) {
        try {
          await supabase.from('notifications').insert({
            user_id: reporterUserId,
            type: 'status_change',
            title: 'Statut de l\'incident mis à jour',
            message: `Le statut de votre incident "${incident.title}" a changé de "${translateStatus(oldStatus)}" à "${translateStatus(newStatus)}"`,
            read: false,
            // created_at is auto-generated
          })
        } catch (e) {
          console.error("Failed to send notification via Supabase", e)
        }
      }

      toast.success(`Statut mis à jour: ${translateStatus(newStatus)}`)
    } catch (err) {
      console.error('Error updating incident status:', err)
      toast.error('Erreur lors de la mise à jour du statut')
    }
  }

  const handleEditIncident = (incident: Incident) => {
    // Vérifier si l'édition est autorisée
    if (!canEditIncident(incident, userRole, userId)) {
      alert('❌ Édition bloquée : Ce signalement a été traité par un superviseur et ne peut plus être modifié.')
      return
    }

    setEditingIncident({ ...incident })
    setIsVerifyMode(false) // Mode édition normale (pas vérification)
    setIsEditDialogOpen(true)
  }

  const handleViewIncident = (incident: Incident) => {
    setViewingIncident(incident)
    setIsViewDialogOpen(true)
  }

  const openLightbox = (photos: string[], index: number) => {
    setLightboxPhotos(photos)
    setSelectedPhotoIndex(index)
  }

  const closeLightbox = () => {
    setSelectedPhotoIndex(null)
    setLightboxPhotos([])
  }

  const nextPhoto = () => {
    if (selectedPhotoIndex !== null && selectedPhotoIndex < lightboxPhotos.length - 1) {
      setSelectedPhotoIndex(selectedPhotoIndex + 1)
    }
  }

  const previousPhoto = () => {
    if (selectedPhotoIndex !== null && selectedPhotoIndex > 0) {
      setSelectedPhotoIndex(selectedPhotoIndex - 1)
    }
  }

  const downloadPhoto = () => {
    if (selectedPhotoIndex !== null && lightboxPhotos[selectedPhotoIndex]) {
      const link = document.createElement('a')
      link.href = lightboxPhotos[selectedPhotoIndex]
      link.download = `incident-photo-${selectedPhotoIndex + 1}.jpg`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedPhotoIndex === null) return

      if (e.key === 'ArrowRight') {
        nextPhoto()
      } else if (e.key === 'ArrowLeft') {
        previousPhoto()
      } else if (e.key === 'Escape') {
        closeLightbox()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedPhotoIndex, lightboxPhotos])

  /* PDF REPORT GENERATION */
  /* PDF REPORT GENERATION */
  const exportIncidentReport = async (incident: Incident) => {
    // 1. Resolve Role Label
    const roleLabel = getRoleLabel(incident.user_role || '');

    // 2. Resolve Treatment User Name
    let treatmentByName = incident.treatment_completed_by;

    if (incident.treatment_completed_by) {
      // Try Local Storage first (Demo users)
      try {
        const users = JSON.parse(localStorage.getItem('hse_users') || '[]');
        const localUser = users.find((u: any) => u.id === incident.treatment_completed_by);
        if (localUser) {
          treatmentByName = localUser.name || `${localUser.firstName} ${localUser.lastName}`;
        } else {
          // Try Supabase (Real users)
          const { data, error } = await supabase
            .from('users')
            .select('full_name')
            .eq('id', incident.treatment_completed_by)
            .single();

          if (data && data.full_name) {
            treatmentByName = data.full_name;
          }
        }
      } catch (e) {
        console.error("Error resolving user name", e);
      }
    }

    // New PDF Generation using jspdf
    import('../utils/pdf-generator').then(async ({ generateIncidentReport }) => {
      try {
        await generateIncidentReport(incident, {
          resolvedRoleLabel: roleLabel,
          resolvedTreatmentByName: treatmentByName
        });
        toast.success("Rapport PDF généré avec succès");
      } catch (err) {
        throw err; // Re-throw to be caught below
      }
    }).catch(err => {
      console.error("Error generating PDF:", err);
      toast.error("Erreur lors de la génération du PDF");
    });
  }

  const saveEditedIncident = async () => {
    if (!editingIncident) return

    try {
      const now = new Date().toISOString()
      const updatedIncident = {
        ...editingIncident,
        type: editingIncident.type === 'Autre' ? customEditType : editingIncident.type,
        updated_at: now
      }

      const updatePayload = prepareIncidentForUpdate(updatedIncident)

      // Timeout Logic
      const timeoutPromise = new Promise<{ error: any }>((_, reject) => {
        setTimeout(() => reject(new Error('Timeout de sauvegarde (20s)')), 20000)
      })

      const { error } = await Promise.race([
        supabase
          .from('incidents')
          .update(updatePayload)
          .eq('id', editingIncident.id),
        timeoutPromise
      ]) as any

      if (error) throw error

      // Update in state
      const updatedIncidents = incidents.map(incident =>
        incident.id === editingIncident.id ? updatedIncident : incident
      )
      setIncidents(updatedIncidents)

      setIsEditDialogOpen(false)
      setEditingIncident(null)
      setIsVerifyMode(false) // Réinitialiser le mode
      toast.success('Incident modifié avec succès')
    } catch (err) {
      console.error('Error saving incident:', err)
      toast.error('Erreur lors de la modification')
    }
  }

  // NOUVEAU : Sauvegarder ET vérifier (Niveau 3)
  const saveAndVerifyIncident = async () => {
    if (!editingIncident) return

    try {
      const now = new Date().toISOString()
      // Mettre à jour l'incident : sauvegarder les modifications + changer le statut
      const updatedIncident = {
        ...editingIncident,
        type: editingIncident.type === 'Autre' ? customEditType : editingIncident.type,
        status: 'verified',
        updated_at: now
      }

      const updatePayload = prepareIncidentForUpdate(updatedIncident)

      // Timeout Logic
      const timeoutPromise = new Promise<{ error: any }>((_, reject) => {
        setTimeout(() => reject(new Error('Timeout de sauvegarde (20s)')), 20000)
      })

      const { error } = await Promise.race([
        supabase
          .from('incidents')
          .update(updatePayload)
          .eq('id', editingIncident.id),
        timeoutPromise
      ]) as any

      if (error) throw error

      // Mise à jour dans l'état local
      const updatedIncidents = incidents.map(incident =>
        incident.id === editingIncident.id ? updatedIncident : incident
      )
      setIncidents(updatedIncidents)

      // Get user name
      const supervisors = JSON.parse(localStorage.getItem('hse_users') || '[]').filter((u: any) =>
        u.role === 'chef_equipe' || u.role === 'chef_service'
      )

      const reporterUserId = editingIncident.user_id

      // Notifier l'auteur
      // Notifier l'auteur (Supabase)
      if (reporterUserId && reporterUserId !== userId) {
        try {
          await supabase.from('notifications').insert({
            user_id: reporterUserId,
            type: 'status_change',
            title: 'Signalement vérifié',
            message: `Votre signalement "${editingIncident.title}" a été vérifié et validé par votre chef d'équipe.`,
            read: false,
            // created_at is auto-generated
          })
        } catch (e) {
          console.error("Failed to send notification via Supabase", e)
        }
      }

      setIsEditDialogOpen(false)
      setEditingIncident(null)
      setIsVerifyMode(false)

      toast.success('✅ Signalement vérifié et validé avec succès !')
    } catch (err) {
      console.error('Error verifying incident:', err)
      toast.error('Erreur lors de la vérification de l\'incident')
    }
  }

  const handleEscalateClick = (incident: Incident) => {
    setEscalatingIncident(incident)
    setEscalationReason('')
    setIsEscalationDialogOpen(true)
  }

  const handleEscalateIncident = async () => {
    if (!escalatingIncident) return

    // Règle 4 : Raison d'escalade obligatoire (minimum 20 caractères)
    if (!escalationReason.trim() || escalationReason.length < 20) {
      alert('⚠️ La raison d\'escalade est obligatoire et doit contenir au moins 20 caractères pour expliquer le contexte.')
      return
    }

    try {
      const parentRole = getParentRole(userRole)
      if (!parentRole) {
        alert('Erreur : Aucun rôle parent trouvé pour l\'escalade')
        return
      }

      const now = new Date().toISOString()
      const reporterUserId = escalatingIncident.user_id

      // Create escalation history entry
      const newHistoryEntry: EscalationHistoryEntry = {
        from_role: userRole,
        to_role: parentRole,
        from_user_id: userId,
        date: now,
        reason: escalationReason
      }

      const updatePayload = {
        status: 'escalated',
        // escalated_to_role REMOVED: DB column does not exist. We rely on escalation_history.

        updated_at: now,
        escalation_history: [
          ...(escalatingIncident.escalation_history || []),
          newHistoryEntry
        ] as any
      }

      // NOTE: Using a simpler update here as we are only changing specific fields
      const { error } = await supabase
        .from('incidents')
        .update(updatePayload)
        .eq('id', escalatingIncident.id)

      if (error) throw error

      const updatedIncident = {
        ...escalatingIncident,
        ...updatePayload
      }

      // Update in state
      const updatedIncidents = incidents.map(inc =>
        inc.id === escalatingIncident.id ? updatedIncident : inc
      )
      setIncidents(updatedIncidents)

      // Notify reporter
      // Notify reporter (Supabase)
      if (reporterUserId && reporterUserId !== userId) {
        try {
          await supabase.from('notifications').insert({
            user_id: reporterUserId,
            type: 'escalation',
            title: 'Incident Escaladé',
            message: `Votre incident "${escalatingIncident.title}" a été escaladé au niveau supérieur pour traitement.`,
            read: false,
            // created_at is auto-generated
          })
        } catch (e) {
          console.error("Failed to send notification via Supabase", e)
        }
      }

      setIsEscalationDialogOpen(false)
      setEscalatingIncident(null)
      setEscalationReason('')
      toast.success('Incident escaladé avec succès')
    } catch (err) {
      console.error('Error escalating incident:', err)
      toast.error('Erreur lors de l\'escalade de l\'incident')
    }
  }

  const handleStatusAction = (incident: Incident, action: StatusAction) => {
    // NOUVEAU : Si action "verify", ouvrir le dialogue d'édition avec vérification finale
    if (action.action === 'verify') {
      setEditingIncident({ ...incident })
      setIsVerifyMode(true) // Activer le mode vérification
      setIsEditDialogOpen(true)
      // Le dialogue d'édition aura un bouton "Vérifier" au lieu de "Sauvegarder"
      return
    }

    // Si c'est un niveau 2 qui veut marquer comme résolu, vérifier le traitement
    const userLevel = getRoleConfig(userRole)?.hierarchyLevel
    if (userLevel === 2 && action.action === 'resolve' && incident.status.toLowerCase() === 'in_progress') {
      // Vérifier si le traitement a déjà été rempli
      if (!incident.treatment_root_cause || !incident.treatment_corrective_actions || !incident.treatment_preventive_actions) {
        // Ouvrir le dialogue de traitement
        setTreatmentIncident(incident)
        setTreatmentRootCause(incident.treatment_root_cause || '')
        setTreatmentCorrectiveActions(incident.treatment_corrective_actions || '')
        setTreatmentPreventiveActions(incident.treatment_preventive_actions || '')
        setIsTreatmentDialogOpen(true)
        return
      }
    }

    if (action.requiresConfirmation) {
      setPendingAction({ incident, action })
      setIsActionDialogOpen(true)
    } else {
      executeStatusAction(incident, action)
    }
  }

  const openTreatmentDialog = (incident: Incident) => {
    setTreatmentIncident(incident)
    setTreatmentRootCause(incident.treatment_root_cause || '')
    setTreatmentCorrectiveActions(incident.treatment_corrective_actions || '')
    setTreatmentPreventiveActions(incident.treatment_preventive_actions || '')
    setIsTreatmentDialogOpen(true)
  }

  const saveTreatmentAndResolve = async () => {
    if (!treatmentIncident) return

    // Validation
    if (!treatmentRootCause.trim()) {
      alert('Veuillez identifier la cause racine de l\'incident')
      return
    }
    if (!treatmentCorrectiveActions.trim()) {
      alert('Veuillez documenter les actions correctives prises')
      return
    }
    if (!treatmentPreventiveActions.trim()) {
      alert('Veuillez définir les actions préventives pour éviter la répétition')
      return
    }

    try {
      const now = new Date().toISOString()

      // Create a temporary updated incident object with the new treatment data
      // We map the local state variables to the Incident interface fields
      const updatedIncidentTemp: Incident = {
        ...treatmentIncident,
        status: 'resolved',
        updated_at: now,
        // The interface expects these fields to hold the treatment data
        treatment_root_cause: treatmentRootCause,
        treatment_corrective_actions: treatmentCorrectiveActions,
        treatment_preventive_actions: treatmentPreventiveActions,
        treatment_completed_by: getReporterName(userId),
        treatment_completed_at: now,
        // Also set verified_date and closed_by for DB mapping via prepareIncidentForUpdate
        // verified_date: now, // Removed as it is not part of Incident interface locally
        verified_by: userId, // Set UUID for DB column
        closed_by: userId,
      }

      // Use the helper to prepare the payload for Supabase
      // This ensures all fields are correctly mapped to DB columns (e.g. root_cause_analysis)
      const updatePayload = prepareIncidentForUpdate(updatedIncidentTemp)

      const { error } = await supabase
        .from('incidents')
        .update(updatePayload)
        .eq('id', treatmentIncident.id)

      if (error) throw error

      // Update in local state
      const updatedIncidents = incidents.map(incident =>
        incident.id === treatmentIncident.id
          ? { ...updatedIncidentTemp } // Update with the temp object
          : incident
      )
      setIncidents(updatedIncidents)

      // Notifications logic (kept from original)
      const reporterUserId = treatmentIncident.user_id
      if (reporterUserId) {
        const notifications = JSON.parse(localStorage.getItem(`notifications_${reporterUserId}`) || '[]')
        const notification = {
          id: Date.now().toString(),
          title: 'Incident Résolu',
          message: `Votre incident "${treatmentIncident.title}" a été traité et marqué comme résolu par le département HSE.`,
          incident_id: treatmentIncident.id,
          created_at: now,
          read: false
        }
        notifications.unshift(notification)
        localStorage.setItem(`notifications_${reporterUserId}`, JSON.stringify(notifications))
      }

      // Close dialog and reset
      setIsTreatmentDialogOpen(false)
      setTreatmentIncident(null)
      setTreatmentRootCause('')
      setTreatmentCorrectiveActions('')
      setTreatmentPreventiveActions('')

      toast.success('Traitement enregistré et incident résolu')

    } catch (err) {
      console.error('Error saving treatment:', err)
      toast.error('Erreur lors de la sauvegarde du traitement')
    }
  }

  const executeStatusAction = async (incident: Incident, action: StatusAction) => {
    try {
      const now = new Date().toISOString()

      const updateData: any = {
        status: action.newStatus,
        updated_at: now
      }

      // Ajouter closed_at si l'action est 'close'
      if (action.newStatus === 'closed') {
        updateData.closure_date = now
        updateData.closed_by = userId // Track who closed it
      }

      const { error } = await supabase
        .from('incidents')
        .update(updateData)
        .eq('id', incident.id)

      if (error) throw error

      // Update in state
      const updatedIncident = { ...incident, ...updateData }
      const updatedIncidents = incidents.map(inc =>
        inc.id === incident.id ? updatedIncident : inc
      )
      setIncidents(updatedIncidents)

      // Handle KPI automation when closed
      if (action.newStatus === 'closed') {
        // Pass incident to KPI automation
        onIncidentClosed(updatedIncident as any, incidents as any)
      }

      const reporterUserId = incident.user_id
      const oldStatus = incident.status

      // Notify reporter
      // Notify reporter (Supabase)
      if (reporterUserId && reporterUserId !== userId) {
        try {
          await supabase.from('notifications').insert({
            user_id: reporterUserId,
            type: 'status_change',
            title: action.newStatus === 'closed'
              ? '✅ Incident clôturé définitivement'
              : 'Statut de l\'incident mis à jour',
            message: action.newStatus === 'closed'
              ? `Votre incident "${incident.title}" a été clôturé définitivement par le chef de service.`
              : `Le statut de votre incident "${incident.title}" a changé : ${translateStatus(oldStatus)} → ${translateStatus(action.newStatus)}`,
            read: false,
            // created_at is auto-generated
          })
        } catch (e) {
          console.error("Failed to send notification via Supabase", e)
        }
      }

      toast.success(`Action effectuée: ${action.label}`)
      setIsActionDialogOpen(false)
      setPendingAction(null)
    } catch (err) {
      console.error('Error executing status action:', err)
      toast.error('Erreur lors de la mise à jour du statut')
    }
  }

  useEffect(() => {
    console.log('🔄 IncidentListLocal Effect Triggered', { userId, refreshTrigger })
    fetchIncidents()
  }, [userId, refreshTrigger])

  const translateStatus = (status: string): string => {
    return translateIncidentStatus(status)
  }

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'low':
      case 'faible': return 'bg-green-100 text-green-800 border-green-200'
      case 'medium':
      case 'moyen': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'moyenne': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'high':
      case 'élevé': return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'critical':
      case 'critique': return 'bg-red-100 text-red-800 border-red-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'reported':
      case 'signalé': return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'verified':
      case 'vérifié': return 'bg-indigo-100 text-indigo-800 border-indigo-200'
      case 'escalated':
      case 'escaladé': return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'assigned':
      case 'assigné': return 'bg-purple-100 text-purple-800 border-purple-200'
      case 'in_progress':
      case 'en cours': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'validated':
      case 'validé': return 'bg-green-100 text-green-800 border-green-200'
      case 'investigating':
      case 'En investigation': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'resolved':
      case 'résolu': return 'bg-green-100 text-green-800 border-green-200'
      case 'closed':
      case 'fermé': return 'bg-gray-100 text-gray-800 border-gray-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'reported':
      case 'signalé': return <AlertTriangle className="h-4 w-4" />
      case 'verified':
      case 'vérifié': return <Eye className="h-4 w-4" />
      case 'escalated':
      case 'escaladé': return <ArrowUpCircle className="h-4 w-4" />
      case 'assigned':
      case 'assigné': return <User className="h-4 w-4" />
      case 'in_progress':
      case 'en cours': return <Clock className="h-4 w-4" />
      case 'validated':
      case 'validé': return <CheckCircle className="h-4 w-4" />
      case 'investigating':
      case 'En investigation': return <Clock className="h-4 w-4" />
      case 'resolved':
      case 'résolu': return <CheckCircle className="h-4 w-4" />
      case 'closed':
      case 'fermé': return <XCircle className="h-4 w-4" />
      default: return <AlertTriangle className="h-4 w-4" />
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const formatTime = (timeString: string) => {
    return timeString || 'Non spécifié'
  }

  const getReporterName = (userId: string) => {
    const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
    const user = users.find((u: any) => u.id === userId)
    return user ? user.name : 'Utilisateur inconnu'
  }

  const getReporterInfo = (userId: string, fallbackName?: string, fallbackRole?: string) => {
    const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
    const user = users.find((u: any) => u.id === userId)

    if (!user) {
      const roleLabel = fallbackRole ? getRoleLabel(fallbackRole) : null
      const roleConfig = fallbackRole ? getRoleConfig(fallbackRole) : null
      const department = roleConfig?.department || null

      let displayRole = roleLabel
      // For chief moderator, show role with department
      if (userRole === 'chief_moderator' && department && displayRole) {
        displayRole = `${roleLabel} - ${department}`
      }

      return {
        name: fallbackName || 'Utilisateur inconnu',
        role: displayRole,
        department: null
      }
    }

    const roleLabel = getRoleLabel(user.role)
    const roleConfig = getRoleConfig(user.role)
    const department = roleConfig?.department || null

    // For chief moderator, show role with department
    let displayRole = roleLabel
    if (userRole === 'chief_moderator' && department) {
      displayRole = `${roleLabel} - ${department}`
    }

    return {
      name: user.name,
      role: displayRole,
      department: department
    }
  }

  const getReporterDepartment = (userId: string) => {
    const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
    const user = users.find((u: any) => u.id === userId)
    if (!user) return null
    const roleConfig = getRoleConfig(user.role)
    return roleConfig?.department || null
  }

  const getReporterRole = (userId: string) => {
    const users = JSON.parse(localStorage.getItem('hse_users') || '[]')
    const user = users.find((u: any) => u.id === userId)
    return user?.role || null
  }

  const getSeverityValue = (severity: string): number => {
    switch (severity.toLowerCase()) {
      case 'critical':
      case 'critique': return 4
      case 'high':
      case 'élevé': return 3
      case 'medium':
      case 'moyen': return 2
      case 'low':
      case 'faible': return 1
      default: return 0
    }
  }

  const getStatusValue = (status: string): number => {
    switch (status.toLowerCase()) {
      case 'reported':
      case 'signalé': return 1
      case 'verified':
      case 'vérifié': return 2
      case 'escalated':
      case 'escaladé': return 3
      case 'assigned':
      case 'assigné': return 4
      case 'in_progress':
      case 'en cours': return 5
      case 'investigating':
      case 'En investigation': return 5
      case 'validated':
      case 'validé': return 6
      case 'resolved':
      case 'résolu': return 7
      case 'closed':
      case 'fermé': return 8
      default: return 0
    }
  }

  const sortIncidents = (incidents: Incident[]): Incident[] => {
    const sorted = [...incidents]

    switch (sortBy) {
      case 'newest':
        return sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

      case 'oldest':
        return sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

      case 'severity-high':
        return sorted.sort((a, b) => getSeverityValue(b.severity) - getSeverityValue(a.severity))

      case 'severity-low':
        return sorted.sort((a, b) => getSeverityValue(a.severity) - getSeverityValue(b.severity))

      case 'status':
        return sorted.sort((a, b) => getStatusValue(a.status) - getStatusValue(b.status))

      case 'type':
        return sorted.sort((a, b) => a.type.localeCompare(b.type))

      case 'title-az':
        return sorted.sort((a, b) => a.title.localeCompare(b.title))

      case 'title-za':
        return sorted.sort((a, b) => b.title.localeCompare(a.title))

      case 'location-az':
        return sorted.sort((a, b) => a.location.localeCompare(b.location))

      case 'location-za':
        return sorted.sort((a, b) => b.location.localeCompare(a.location))

      case 'updated':
        return sorted.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())

      default:
        return sorted
    }
  }

  const filterIncidents = (incidents: Incident[]): Incident[] => {
    return incidents.filter((incident) => {
      // Hide closed incidents by default (unless showClosedIncidents is true OR user is explicitly filtering by 'closed' status)
      if (!showClosedIncidents && filterStatus !== 'closed' && incident.status.toLowerCase() === 'closed') {
        return false
      }

      // Search by title or reporter name
      const matchesSearch = searchQuery === '' ||
        incident.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (incident.reporter_name && incident.reporter_name.toLowerCase().includes(searchQuery.toLowerCase()))

      const matchesStatus = filterStatus === 'all' || incident.status === filterStatus
      const matchesSeverity = filterSeverity === 'all' || incident.severity === filterSeverity
      const matchesType = filterType === 'all' || incident.type === filterType

      // Filter by department (for chief moderator)
      const matchesDepartment = filterDepartment === 'all' ||
        (userRole === 'chief_moderator' && incident.department === filterDepartment)

      // Filter by role (for department chiefs)
      const matchesRole = filterRole === 'all' ||
        (isDepartmentChief(userRole) && incident.user_role === filterRole)

      return matchesSearch && matchesStatus && matchesSeverity && matchesType && matchesDepartment && matchesRole
    })
  }

  const clearFilters = () => {
    setSearchQuery('')
    setFilterStatus('all')
    setFilterSeverity('all')
    setFilterType('all')
    setFilterDepartment('all')
    setFilterRole('all')
  }

  const hasActiveFilters = searchQuery !== '' || filterStatus !== 'all' || filterSeverity !== 'all' || filterType !== 'all' || filterDepartment !== 'all' || filterRole !== 'all'

  // Get unique types from incidents
  const uniqueTypes = Array.from(new Set(incidents.map(i => i.type))).sort()

  const filteredIncidents = filterIncidents(incidents)
  const sortedIncidents = sortIncidents(filteredIncidents)

  // Count closed incidents
  const closedIncidentsCount = incidents.filter(i => i.status.toLowerCase() === 'closed').length

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Chargement des incidents...</h3>
        </div>
      </div>
    )
  }

  if (incidents.length === 0) {
    const isChiefModeratorOrAdmin = userRole === 'admin' || userRole === 'chief_moderator'
    const isChief = isDepartmentChief(userRole)

    return (
      <div className="text-center p-8">
        <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun incident signalé</h3>
        <p className="text-gray-600">
          {isChiefModeratorOrAdmin
            ? "Aucun incident n'a encore été signalé dans le système."
            : isChief
              ? "Aucun incident n'a encore été signalé dans votre département."
              : "Aucun incident n'a encore été signalé par votre équipe."}
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-4">


        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-semibold">
              {userRole === 'admin' || userRole === 'chief_moderator' || isDepartmentChief(userRole) ? 'Tous les rapports d\'incidents' : 'Rapports d\'incidents de mon équipe'}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {sortedIncidents.length} {sortedIncidents.length === 1 ? 'rapport' : 'rapports'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-4 w-4 text-gray-500" />
              <Label className="text-sm font-medium">Trier par :</Label>
            </div>
            <Select value={sortBy} onValueChange={(value) => setSortBy(value as SortOption)}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Plus récent d'abord
                  </div>
                </SelectItem>
                <SelectItem value="oldest">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Plus ancien d'abord
                  </div>
                </SelectItem>
                <SelectItem value="updated">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Récemment mis à jour
                  </div>
                </SelectItem>
                <SelectItem value="severity-high">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Gravité : Élevé à Faible
                  </div>
                </SelectItem>
                <SelectItem value="severity-low">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Gravité : Faible à Élevé
                  </div>
                </SelectItem>
                <SelectItem value="status">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Statut
                  </div>
                </SelectItem>
                <SelectItem value="type">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Type (A-Z)
                  </div>
                </SelectItem>
                <SelectItem value="title-az">
                  <div className="flex items-center gap-2">
                    <ArrowUp className="h-4 w-4" />
                    Titre (A-Z)
                  </div>
                </SelectItem>
                <SelectItem value="title-za">
                  <div className="flex items-center gap-2">
                    <ArrowDown className="h-4 w-4" />
                    Titre (Z-A)
                  </div>
                </SelectItem>
                <SelectItem value="location-az">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Emplacement (A-Z)
                  </div>
                </SelectItem>
                <SelectItem value="location-za">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Emplacement (Z-A)
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="space-y-3 bg-gray-50 border border-gray-200 rounded-lg p-4">
          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Rechercher par titre ou nom du rapporteur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-10"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filter Toggle and Filters */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowFilters(!showFilters)}
                  className="gap-2"
                >
                  <Filter className="h-4 w-4" />
                  {showFilters ? 'Masquer les filtres' : 'Afficher les filtres'}
                  {hasActiveFilters && !showFilters && (
                    <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center rounded-full">
                      {[filterStatus, filterSeverity, filterType, filterDepartment, filterRole].filter(f => f !== 'all').length}
                    </Badge>
                  )}
                </Button>

                <Button
                  variant={showClosedIncidents ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowClosedIncidents(!showClosedIncidents)}
                  className="gap-2"
                >
                  <XCircle className="h-4 w-4" />
                  {showClosedIncidents ? 'Masquer les fermés' : 'Afficher les fermés'}
                  {!showClosedIncidents && closedIncidentsCount > 0 && (
                    <Badge variant="secondary" className="ml-1">
                      {closedIncidentsCount}
                    </Badge>
                  )}
                </Button>
              </div>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="gap-2 text-gray-600"
                >
                  <X className="h-4 w-4" />
                  Tout effacer
                </Button>
              )}
            </div>

            {/* Filter Controls */}
            {showFilters && (
              <div className="space-y-3 pt-2 border-t">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label className="text-xs">Statut</Label>
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous les statuts</SelectItem>
                        <SelectItem value="reported">Signalé</SelectItem>
                        <SelectItem value="verified">Vérifié</SelectItem>
                        <SelectItem value="escalated">Escaladé</SelectItem>
                        <SelectItem value="assigned">Assigné</SelectItem>
                        <SelectItem value="in_progress">En cours</SelectItem>
                        <SelectItem value="validated">Validé</SelectItem>
                        <SelectItem value="investigating">En investigation</SelectItem>
                        <SelectItem value="resolved">Résolu</SelectItem>
                        <SelectItem value="closed">Fermé</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs">Gravité</Label>
                    <Select value={filterSeverity} onValueChange={setFilterSeverity}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Toutes les gravités</SelectItem>
                        <SelectItem value="Critique">Critique</SelectItem>
                        <SelectItem value="Élevé">Élevé</SelectItem>
                        <SelectItem value="Moyen">Moyen</SelectItem>
                        <SelectItem value="Faible">Faible</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs">Type</Label>
                    <Select value={filterType} onValueChange={setFilterType}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous les types</SelectItem>
                        {uniqueTypes.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Department filter for Chief Moderator */}
                {userRole === 'chief_moderator' && (
                  <div className="space-y-2">
                    <Label className="text-xs">Département</Label>
                    <Select value={filterDepartment} onValueChange={setFilterDepartment}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous les départements</SelectItem>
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
                  </div>
                )}

                {/* Role filter for Department Chiefs */}
                {isDepartmentChief(userRole) && (() => {
                  const userDepartment = getRoleDepartment(userRole)
                  const rolesByDepartment = getRolesByDepartment()
                  const departmentRoles = userDepartment ? rolesByDepartment[userDepartment] || [] : []

                  return departmentRoles.length > 0 ? (
                    <div className="space-y-2">
                      <Label className="text-xs">Rôle</Label>
                      <Select value={filterRole} onValueChange={setFilterRole}>
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Tous les rôles</SelectItem>
                          {departmentRoles.map((role) => (
                            <SelectItem key={role.id} value={role.id}>
                              {role.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null
                })()}
              </div>
            )}
          </div>
        </div>

        {/* No Results Message */}
        {sortedIncidents.length === 0 && (
          <div className="text-center p-8 bg-gray-50 rounded-lg border border-gray-200">
            <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun incident trouvé</h3>
            <p className="text-gray-600 mb-4">Essayez d'ajuster votre recherche ou vos filtres</p>
            {hasActiveFilters && (
              <Button onClick={clearFilters} variant="outline" size="sm">
                Effacer tous les filtres
              </Button>
            )}
          </div>
        )}

        {/* Incident Cards */}
        {sortedIncidents.map((incident) => (
          <Card key={incident.id} className="w-full">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-lg mb-2">{incident.title}</CardTitle>
                  <div className="flex flex-col space-y-1 text-sm text-muted-foreground">
                    <div className="flex items-center space-x-4">
                      <span className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        {formatDate(incident.date)} à {formatTime(incident.time)}
                      </span>
                      <span className="flex items-center">
                        <MapPin className="h-4 w-4 mr-1" />
                        {incident.location}
                      </span>
                    </div>
                    {(() => {
                      const reporterInfo = getReporterInfo(incident.user_id || '', incident.reporter_name, incident.user_role)
                      return (
                        <div className="flex flex-col space-y-1">
                          <span className="flex items-center text-blue-600">
                            <User className="h-4 w-4 mr-1" />
                            {incident.user_id === userId ? 'Signalé par vous' : `Signalé par : ${reporterInfo.name}`}
                          </span>
                          {reporterInfo.role && (
                            <span className="text-xs text-gray-500 ml-5">
                              {reporterInfo.role}
                            </span>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                </div>
                <div className="flex flex-col items-end space-y-2">
                  <Badge className={getSeverityColor(incident.severity)}>
                    {incident.severity}
                  </Badge>
                  <div className="flex flex-col items-end gap-1">
                    <Badge className={getStatusColor(incident.status)}>
                      {getStatusIcon(incident.status)}
                      <span className="ml-1">{translateStatus(incident.status)}</span>
                    </Badge>
                    {(() => {
                      const message = getStatusMessage(incident, userId, userRole)
                      return message ? (
                        <p className="text-xs text-muted-foreground text-right max-w-[200px] italic">{message}</p>
                      ) : null
                    })()}
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <div className="space-y-3">
                <div>
                  <h4 className="font-medium text-sm text-gray-700 mb-1">Type</h4>
                  <p className="text-sm">{incident.type}</p>
                </div>

                <div>
                  <h4 className="font-medium text-sm text-gray-700 mb-1">Description</h4>
                  <p className="text-sm text-gray-600 line-clamp-3">{incident.description}</p>
                </div>

                {incident.photos && incident.photos.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm text-gray-700 mb-1">Photos</h4>
                    <div className="flex gap-2">
                      {incident.photos.slice(0, 3).map((photo, index) => (
                        <ImageWithFallback
                          key={index}
                          src={photo}
                          alt={`Incident photo ${index + 1}`}
                          className="w-16 h-16 object-cover rounded border"
                        />
                      ))}
                      {incident.photos.length > 3 && (
                        <div className="w-16 h-16 bg-gray-100 rounded border flex items-center justify-center text-xs text-gray-600">
                          +{incident.photos.length - 3}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t">
                  <div className="text-xs text-gray-500">
                    Signalé : {formatDate(incident.created_at)}
                    {incident.updated_at !== incident.created_at && (
                      <span className="ml-2">
                        • Mis à jour : {formatDate(incident.updated_at)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-2 flex-wrap gap-y-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewIncident(incident)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      Voir
                    </Button>
                    {(() => {
                      // Bouton "Modifier" uniquement pour le créateur niveau 4
                      // Niveau 3+ utilise "Vérifier le signalement" qui inclut l'édition
                      const userLevel = getRoleConfig(userRole)?.hierarchyLevel
                      return userLevel === 4 && canEditIncident(incident, userRole, userId) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditIncident(incident)}
                          title="Modifier votre signalement"
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          Modifier
                        </Button>
                      )
                    })()}

                    {/* Status Action Buttons - Based on strict permissions */}
                    {(() => {
                      const actions = getAvailableActions(incident, userId, userRole)
                      return actions.map((action) => (
                        <Button
                          key={action.action}
                          variant={action.buttonVariant}
                          size="sm"
                          onClick={() => handleStatusAction(incident, action)}
                          title={action.description}
                        >
                          {action.action === 'investigate' && <Clock className="h-4 w-4 mr-1" />}
                          {action.action === 'resolve' && <CheckCircle className="h-4 w-4 mr-1" />}
                          {action.action === 'close' && <XCircle className="h-4 w-4 mr-1" />}
                          {action.action === 'validate' && <Eye className="h-4 w-4 mr-1" />}
                          {action.label}
                        </Button>
                      ))
                    })()}

                    {/* Escalate Button - Separate logic */}
                    {canEscalateIncident(incident, userRole) && canEscalate(userRole) &&
                      incident.status !== 'investigating' && incident.status !== 'en investigation' &&
                      /* Hide escalate for N2 if already in progress (they should treat/resolve it) */
                      !(getRoleConfig(userRole)?.hierarchyLevel === 2 && (incident.status === 'in_progress' || incident.status === 'en cours')) && (
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => handleEscalateClick(incident)}
                          className="bg-orange-500 hover:bg-orange-600"
                        >
                          <ArrowUpCircle className="h-4 w-4 mr-1" />
                          Escalader
                        </Button>
                      )}

                    {/* Edit Treatment Button - Only for Niveau 2 on in_progress OR escalated incidents */}
                    {(() => {
                      const userLevel = getRoleConfig(userRole)?.hierarchyLevel
                      const status = incident.status.toLowerCase()
                      // N2 can document treatment if in_progress OR escalated (since we removed validate button)
                      return userLevel === 2 && (status === 'in_progress' || status === 'escalated' || status === 'escaladé') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openTreatmentDialog(incident)}
                          className="border-green-500 text-green-700 hover:bg-green-50"
                          title="Documenter ou modifier le traitement de l'écart"
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          {incident.treatment_root_cause ? 'Modifier le traitement' : 'Documenter le traitement'}
                        </Button>
                      )
                    })()}

                    {/* Status Select - Only for admin/chief moderator */}
                    {shouldShowStatusSelect(userRole) && (
                      <Select
                        value={incident.status}
                        onValueChange={(value) => updateIncidentStatus(incident.id, value)}
                      >
                        <SelectTrigger className="w-32 h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="reported">Signalé</SelectItem>
                          <SelectItem value="verified">Vérifié</SelectItem>
                          <SelectItem value="investigating">En investigation</SelectItem>
                          <SelectItem value="awaiting_technical_validation">En attente validation technique</SelectItem>
                          <SelectItem value="technically_validated">Validé techniquement</SelectItem>
                          <SelectItem value="escalated">Escaladé</SelectItem>
                          <SelectItem value="in_progress">En cours</SelectItem>
                          <SelectItem value="validated">Validé</SelectItem>
                          <SelectItem value="resolved">Résolu</SelectItem>
                          <SelectItem value="pre_validated">Pré-validé</SelectItem>
                          <SelectItem value="closed">Fermé</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* View Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>Détails de l'incident</DialogTitle>
            <DialogDescription>Informations complètes sur cet incident</DialogDescription>
          </DialogHeader>

          {viewingIncident && (
            <div className="space-y-4">
              {(() => {
                const reporterInfo = getReporterInfo(viewingIncident.user_id || '', viewingIncident.reporter_name, viewingIncident.user_role)
                return (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <Label className="text-blue-900">Signalé par</Label>
                    <p className="text-sm mt-1 text-blue-800 font-medium break-words">
                      {reporterInfo.name}
                    </p>
                    {reporterInfo.role && (
                      <p className="text-xs mt-1 text-blue-700 break-words">
                        {reporterInfo.role}
                      </p>
                    )}
                    {reporterInfo.department && (
                      <p className="text-xs mt-0.5 text-blue-600 break-words">
                        Département : {reporterInfo.department}
                      </p>
                    )}
                  </div>
                )
              })()}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-700">Titre</Label>
                  <p className="text-sm mt-1 font-medium break-words">{viewingIncident.title}</p>
                </div>
                <div>
                  <Label className="text-gray-700">Type d'incident</Label>
                  <p className="text-sm mt-1 break-words">{viewingIncident.type}</p>
                </div>
                <div>
                  <Label className="text-gray-700">Gravité</Label>
                  <div className="mt-1">
                    <Badge className={getSeverityColor(viewingIncident.severity)}>
                      {viewingIncident.severity}
                    </Badge>
                  </div>
                </div>
                <div>
                  <Label className="text-gray-700">Statut</Label>
                  <div className="mt-1">
                    <Badge className={getStatusColor(viewingIncident.status)}>
                      {translateStatus(viewingIncident.status)}
                    </Badge>
                  </div>
                </div>
                <div>
                  <Label className="text-gray-700">Date de l'incident</Label>
                  <p className="text-sm mt-1">{formatDate(viewingIncident.date)}</p>
                </div>
                <div>
                  <Label className="text-gray-700">Heure de l'incident</Label>
                  <p className="text-sm mt-1">{formatTime(viewingIncident.time)}</p>
                </div>
                <div className="col-span-2">
                  <Label className="text-gray-700">Lieu de l'incident</Label>
                  <p className="text-sm mt-1 break-words">{viewingIncident.location}</p>
                </div>
              </div>

              <div className="border-t pt-4">
                <Label className="text-gray-700">Description de l'incident</Label>
                <p className="text-sm mt-2 whitespace-pre-wrap break-words bg-gray-50 p-3 rounded border">{viewingIncident.description}</p>
              </div>

              {viewingIncident.immediate_actions && (
                <div>
                  <Label className="text-gray-700">Actions immédiates prises</Label>
                  <p className="text-sm mt-2 whitespace-pre-wrap break-words bg-green-50 p-3 rounded border border-green-200">{viewingIncident.immediate_actions}</p>
                </div>
              )}

              {viewingIncident.people_involved && (
                <div>
                  <Label className="text-gray-700">Personnes impliquées</Label>
                  <p className="text-sm mt-2 whitespace-pre-wrap break-words bg-gray-50 p-3 rounded border">{viewingIncident.people_involved}</p>
                </div>
              )}

              {viewingIncident.witness_names && (
                <div>
                  <Label className="text-gray-700">Témoins</Label>
                  <p className="text-sm mt-2 whitespace-pre-wrap break-words bg-gray-50 p-3 rounded border">{viewingIncident.witness_names}</p>
                </div>
              )}

              {viewingIncident.injury_details && (
                <div>
                  <Label className="text-gray-700">Détails des blessures</Label>
                  <p className="text-sm mt-2 whitespace-pre-wrap break-words bg-red-50 p-3 rounded border border-red-200">{viewingIncident.injury_details}</p>
                </div>
              )}

              {viewingIncident.environmental_impact && (
                <div>
                  <Label className="text-gray-700">Impact environnemental</Label>
                  <p className="text-sm mt-2 whitespace-pre-wrap break-words bg-amber-50 p-3 rounded border border-amber-200">{viewingIncident.environmental_impact}</p>
                </div>
              )}

              {viewingIncident.escalation_history && viewingIncident.escalation_history.length > 0 && (
                <div className="border-t pt-4">
                  <Label className="text-gray-700 flex items-center gap-2">
                    <ArrowUpCircle className="h-4 w-4 text-orange-500" />
                    Historique d'escalade
                  </Label>
                  <div className="space-y-3 mt-3">
                    {viewingIncident.escalation_history.map((entry, index) => (
                      <div key={index} className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                        <div className="flex items-center gap-2 text-sm mb-2 flex-wrap">
                          <Badge variant="outline" className="text-orange-700 border-orange-300 whitespace-nowrap">
                            {getRoleLabel(entry.from_role)}
                          </Badge>
                          <ArrowUpCircle className="h-4 w-4 text-orange-600 flex-shrink-0" />
                          <Badge variant="outline" className="text-orange-700 border-orange-300 whitespace-nowrap">
                            {getRoleLabel(entry.to_role)}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-700 bg-white p-2 rounded border border-orange-100 mb-2 break-words">
                          <span className="font-medium text-orange-800">Raison : </span>
                          {entry.reason}
                        </p>
                        <p className="text-xs text-gray-500">
                          Escaladé le {formatDate(entry.date)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Traitement de l'écart (Niveau 2) */}
              {viewingIncident.treatment_root_cause && (
                <div className="border-t pt-4">
                  <div className="bg-green-50 border-2 border-green-300 rounded-lg p-4 space-y-4">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <Label className="text-green-900 text-base font-semibold">Traitement de l'écart</Label>
                    </div>

                    {/* Cause Racine */}
                    <div className="bg-white border border-green-200 rounded-lg p-3">
                      <Label className="text-green-800 font-semibold flex items-center gap-1 mb-2">
                        <span className="bg-green-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">1</span>
                        Cause racine identifiée
                      </Label>
                      <p className="text-sm text-gray-800 whitespace-pre-wrap break-words pl-6">
                        {viewingIncident.treatment_root_cause}
                      </p>
                    </div>

                    {/* Actions Correctives */}
                    <div className="bg-white border border-green-200 rounded-lg p-3">
                      <Label className="text-green-800 font-semibold flex items-center gap-1 mb-2">
                        <span className="bg-green-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">2</span>
                        Actions correctives prises
                      </Label>
                      <p className="text-sm text-gray-800 whitespace-pre-wrap break-words pl-6">
                        {viewingIncident.treatment_corrective_actions}
                      </p>
                    </div>

                    {/* Actions Préventives */}
                    <div className="bg-white border border-green-200 rounded-lg p-3">
                      <Label className="text-green-800 font-semibold flex items-center gap-1 mb-2">
                        <span className="bg-green-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">3</span>
                        Actions préventives
                      </Label>
                      <p className="text-sm text-gray-800 whitespace-pre-wrap break-words pl-6">
                        {viewingIncident.treatment_preventive_actions}
                      </p>
                    </div>

                    {/* Info traitement */}
                    {viewingIncident.treatment_completed_by && (
                      <div className="border-t border-green-200 pt-3 mt-3">
                        <p className="text-xs text-green-700">
                          <span className="font-medium">Traité par :</span> {viewingIncident.treatment_completed_by}
                        </p>
                        {viewingIncident.treatment_completed_at && (
                          <p className="text-xs text-green-700 mt-1">
                            <span className="font-medium">Date :</span> {formatDate(viewingIncident.treatment_completed_at)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {viewingIncident.photos && viewingIncident.photos.length > 0 && (
                <div className="border-t pt-4">
                  <Label className="text-gray-700">Photos ({viewingIncident.photos.length})</Label>
                  <div className="grid grid-cols-5 gap-3 mt-2">
                    {viewingIncident.photos.map((photo, index) => (
                      <ImageWithFallback
                        key={index}
                        src={photo}
                        alt={`Photo d'incident ${index + 1}`}
                        className="w-full h-32 object-cover rounded border cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => openLightbox(viewingIncident.photos || [], index)}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t">
                <div className="flex items-center justify-between">
                  <div className="text-xs text-gray-500 space-y-1">
                    <p><span className="font-medium">ID du rapport :</span> {viewingIncident.id}</p>
                    <p><span className="font-medium">Créé le :</span> {formatDate(viewingIncident.created_at)}</p>
                    {viewingIncident.updated_at !== viewingIncident.created_at && (
                      <p><span className="font-medium">Dernière mise à jour :</span> {formatDate(viewingIncident.updated_at)}</p>
                    )}
                  </div>
                  <Button
                    onClick={() => exportIncidentReport(viewingIncident)}
                    variant="outline"
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Rapport PDF
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
        setIsEditDialogOpen(open)
        if (!open) setIsVerifyMode(false) // Réinitialiser le mode à la fermeture
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isVerifyMode ? '✅ Vérifier le signalement' : 'Modifier l\'incident'}
            </DialogTitle>
            <DialogDescription>
              {isVerifyMode
                ? 'Vérifiez et complétez les informations du signalement avant de le valider'
                : 'Apportez des modifications à votre rapport d\'incident'}
            </DialogDescription>
          </DialogHeader>

          {editingIncident && (
            <div className="space-y-4">
              {/* Info banner en mode vérification */}
              {isVerifyMode && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-semibold mb-1">Rôle du chef d'équipe (Niveau 3)</p>
                    <p>Vérifiez que toutes les informations sont complètes et précises. Vous pouvez compléter les champs manquants avant de valider le signalement.</p>
                  </div>
                </div>
              )}

              {/* Informations de base */}
              <div className="space-y-4">
                <h3 className="font-semibold text-sm text-gray-700">Informations de base</h3>

                <div>
                  <Label htmlFor="edit-title">Titre</Label>
                  <Input
                    id="edit-title"
                    value={editingIncident.title}
                    onChange={(e) => setEditingIncident({ ...editingIncident, title: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="edit-type">Type d'incident</Label>
                    <Select
                      value={incidentTypes.includes(editingIncident.type) ? editingIncident.type : 'Autre'}
                      onValueChange={(value) => {
                        if (value === 'Autre') {
                          setCustomEditType(incidentTypes.includes(editingIncident.type) ? '' : editingIncident.type)
                        }
                        setEditingIncident({ ...editingIncident, type: value })
                      }}
                    >
                      <SelectTrigger id="edit-type">
                        <SelectValue placeholder="Sélectionnez le type" />
                      </SelectTrigger>
                      <SelectContent>
                        {incidentTypes.map((type) => (
                          <SelectItem key={type} value={type}>{type}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {editingIncident.type === 'Autre' && (
                      <Input
                        placeholder="Précisez le type (ceci créera une nouvelle catégorie)"
                        value={customEditType}
                        onChange={(e) => setCustomEditType(e.target.value)}
                        className="mt-2"
                      />
                    )}
                  </div>

                  <div>
                    <Label htmlFor="edit-severity">Niveau de gravité</Label>
                    <Select
                      value={editingIncident.severity}
                      onValueChange={(value) => setEditingIncident({ ...editingIncident, severity: value })}
                    >
                      <SelectTrigger id="edit-severity">
                        <SelectValue placeholder="Sélectionnez la gravité" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Faible">Faible</SelectItem>
                        <SelectItem value="Moyen">Moyen</SelectItem>
                        <SelectItem value="Élevé">Élevé</SelectItem>
                        <SelectItem value="Critique">Critique</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="edit-location">Emplacement</Label>
                  <Input
                    id="edit-location"
                    placeholder="Lieu spécifique où l'incident s'est produit"
                    value={editingIncident.location}
                    onChange={(e) => setEditingIncident({ ...editingIncident, location: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="edit-date">Date</Label>
                    <Input
                      id="edit-date"
                      type="date"
                      value={editingIncident.date}
                      onChange={(e) => setEditingIncident({ ...editingIncident, date: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label htmlFor="edit-time">Heure</Label>
                    <Input
                      id="edit-time"
                      type="time"
                      value={editingIncident.time}
                      onChange={(e) => setEditingIncident({ ...editingIncident, time: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Détails de l'incident */}
              <div className="space-y-4 pt-4 border-t">
                <h3 className="font-semibold text-sm text-gray-700">Détails de l'incident</h3>

                <div>
                  <Label htmlFor="edit-description">Description</Label>
                  <Textarea
                    id="edit-description"
                    placeholder="Fournissez une description détaillée de ce qui s'est passé..."
                    value={editingIncident.description}
                    onChange={(e) => setEditingIncident({ ...editingIncident, description: e.target.value })}
                    rows={4}
                  />
                </div>

                <div>
                  <Label htmlFor="edit-immediate-actions">Actions immédiates prises</Label>
                  <Textarea
                    id="edit-immediate-actions"
                    placeholder="Décrivez les actions immédiates prises pour traiter l'incident..."
                    value={editingIncident.immediate_actions || ''}
                    onChange={(e) => setEditingIncident({ ...editingIncident, immediate_actions: e.target.value })}
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="edit-people-involved">Personnes impliquées</Label>
                  <Textarea
                    id="edit-people-involved"
                    placeholder="Noms et rôles des personnes impliquées dans l'incident..."
                    value={editingIncident.people_involved || ''}
                    onChange={(e) => setEditingIncident({ ...editingIncident, people_involved: e.target.value })}
                    rows={2}
                  />
                </div>

                <div>
                  <Label htmlFor="edit-witness-names">Témoins</Label>
                  <Textarea
                    id="edit-witness-names"
                    placeholder="Noms des témoins de l'incident..."
                    value={editingIncident.witness_names || ''}
                    onChange={(e) => setEditingIncident({ ...editingIncident, witness_names: e.target.value })}
                    rows={2}
                  />
                </div>
              </div>

              {/* Détails spécifiques (conditionnels) */}
              <div className="space-y-4 pt-4 border-t">
                <h3 className="font-semibold text-sm text-gray-700">Détails spécifiques</h3>

                <div>
                  <Label htmlFor="edit-injury-details">Détails des blessures (si applicable)</Label>
                  <Textarea
                    id="edit-injury-details"
                    placeholder="Nature et étendue des blessures..."
                    value={editingIncident.injury_details || ''}
                    onChange={(e) => setEditingIncident({ ...editingIncident, injury_details: e.target.value })}
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="edit-environmental-impact">Impact environnemental (si applicable)</Label>
                  <Textarea
                    id="edit-environmental-impact"
                    placeholder="Description de l'impact sur l'environnement..."
                    value={editingIncident.environmental_impact || ''}
                    onChange={(e) => setEditingIncident({ ...editingIncident, environmental_impact: e.target.value })}
                    rows={3}
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsEditDialogOpen(false)
              setIsVerifyMode(false) // Réinitialiser le mode
            }}>
              Annuler
            </Button>
            {isVerifyMode ? (
              <Button onClick={saveAndVerifyIncident} className="bg-green-600 hover:bg-green-700">
                <CheckCircle className="h-4 w-4 mr-2" />
                Vérifier et valider
              </Button>
            ) : (
              <Button onClick={saveEditedIncident}>
                Sauvegarder les modifications
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lightbox for viewing photos */}
      <Dialog open={selectedPhotoIndex !== null} onOpenChange={(open) => !open && closeLightbox()}>
        <DialogContent className="max-w-7xl p-0 overflow-hidden bg-black/95 border-none">
          <VisuallyHidden>
            <DialogHeader>
              <DialogTitle>Visualisation de photo</DialogTitle>
              <DialogDescription>
                Photo {selectedPhotoIndex !== null ? selectedPhotoIndex + 1 : 0} sur {lightboxPhotos.length}
              </DialogDescription>
            </DialogHeader>
          </VisuallyHidden>
          <div className="relative">
            {/* Top buttons */}
            <div className="absolute top-4 right-4 z-50 flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={downloadPhoto}
                title="Télécharger la photo"
              >
                <Download className="h-6 w-6" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={closeLightbox}
                title="Fermer"
              >
                <X className="h-6 w-6" />
              </Button>
            </div>

            {/* Image */}
            {selectedPhotoIndex !== null && lightboxPhotos[selectedPhotoIndex] && (
              <div className="flex items-center justify-center min-h-[75vh] max-h-[92vh] p-4">
                <ImageWithFallback
                  src={lightboxPhotos[selectedPhotoIndex]}
                  alt={`Photo ${selectedPhotoIndex + 1} sur ${lightboxPhotos.length}`}
                  className="max-w-full max-h-[90vh] object-contain rounded"
                />
              </div>
            )}

            {/* Navigation buttons */}
            {lightboxPhotos.length > 1 && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 disabled:opacity-30"
                  onClick={previousPhoto}
                  disabled={selectedPhotoIndex === 0}
                >
                  <ChevronLeft className="h-8 w-8" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 disabled:opacity-30"
                  onClick={nextPhoto}
                  disabled={selectedPhotoIndex === lightboxPhotos.length - 1}
                >
                  <ChevronRight className="h-8 w-8" />
                </Button>
              </>
            )}

            {/* Counter */}
            {selectedPhotoIndex !== null && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 text-white px-4 py-2 rounded-full text-sm">
                {selectedPhotoIndex + 1} / {lightboxPhotos.length}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Action Confirmation Dialog */}
      <Dialog open={isActionDialogOpen} onOpenChange={setIsActionDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmer l'action</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir effectuer cette action ?
            </DialogDescription>
          </DialogHeader>

          {pendingAction && (
            <div className="space-y-4">
              {/* Incident Info */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-1">{pendingAction.incident.title}</h4>
                <div className="flex gap-2 text-xs text-gray-600">
                  <Badge className={getStatusColor(pendingAction.incident.status)}>
                    {translateStatus(pendingAction.incident.status)}
                  </Badge>
                  <span>→</span>
                  <Badge className={getStatusColor(pendingAction.action.newStatus)}>
                    {translateStatus(pendingAction.action.newStatus)}
                  </Badge>
                </div>
              </div>

              {/* Action Description */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <Label className="text-sm font-medium text-blue-900">Action</Label>
                <p className="text-sm text-blue-800 mt-1">
                  {pendingAction.action.label}
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  {pendingAction.action.description}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsActionDialogOpen(false)
                setPendingAction(null)
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={() => {
                if (pendingAction) {
                  executeStatusAction(pendingAction.incident, pendingAction.action)
                }
              }}
              variant={pendingAction?.action.buttonVariant || 'default'}
            >
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Escalation Dialog */}
      <Dialog open={isEscalationDialogOpen} onOpenChange={setIsEscalationDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowUpCircle className="h-5 w-5 text-orange-500" />
              Escalader l'incident
            </DialogTitle>
            <DialogDescription>
              Transférer cet incident au niveau hiérarchique supérieur
            </DialogDescription>
          </DialogHeader>

          {escalatingIncident && (
            <div className="space-y-4">
              {/* Incident Info */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                <h4 className="font-medium text-sm mb-1">{escalatingIncident.title}</h4>
                <div className="flex gap-2 text-xs text-gray-600">
                  <span className="flex items-center">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    {escalatingIncident.severity}
                  </span>
                  <span>•</span>
                  <span className="flex items-center">
                    <MapPin className="h-3 w-3 mr-1" />
                    {escalatingIncident.location}
                  </span>
                </div>
              </div>

              {/* Escalation Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <Label className="text-sm font-medium text-blue-900">Escalade vers</Label>
                <p className="text-sm text-blue-800 mt-1">
                  {getParentRole(userRole) ? getRoleLabel(getParentRole(userRole)!) : 'Niveau supérieur'}
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  Votre rôle : {getRoleLabel(userRole)}
                </p>
              </div>

              {/* Reason */}
              <div className="space-y-2">
                <Label htmlFor="escalation-reason">
                  Raison de l'escalade <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="escalation-reason"
                  value={escalationReason}
                  onChange={(e) => setEscalationReason(e.target.value)}
                  placeholder="Ex: Gravité élevée nécessitant une intervention supérieure, ressources insuffisantes au niveau actuel, expertise technique requise..."
                  rows={4}
                  className="resize-none"
                />
                <p className="text-xs text-gray-500">
                  Expliquez pourquoi cet incident doit être traité au niveau supérieur
                </p>
              </div>

              {/* Escalation History */}
              {escalatingIncident.escalation_history && escalatingIncident.escalation_history.length > 0 && (
                <div className="border-t pt-3">
                  <Label className="text-sm font-medium mb-2 block">Historique d'escalade</Label>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {escalatingIncident.escalation_history.map((entry, index) => (
                      <div key={index} className="text-xs bg-gray-50 p-2 rounded">
                        <div className="flex items-center gap-1 text-gray-700">
                          <ArrowUpCircle className="h-3 w-3" />
                          <span className="font-medium">{getRoleLabel(entry.from_role)}</span>
                          →
                          <span className="font-medium">{getRoleLabel(entry.to_role)}</span>
                        </div>
                        <p className="text-gray-600 mt-1">{entry.reason}</p>
                        <p className="text-gray-500 text-[10px] mt-1">
                          {formatDate(entry.date)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsEscalationDialogOpen(false)
                setEscalatingIncident(null)
                setEscalationReason('')
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={handleEscalateIncident}
              disabled={!escalationReason.trim()}
              className="bg-orange-500 hover:bg-orange-600"
            >
              <Send className="h-4 w-4 mr-2" />
              Escalader
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Treatment Dialog (Niveau 2) */}
      <Dialog open={isTreatmentDialogOpen} onOpenChange={setIsTreatmentDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Traitement de l'écart
            </DialogTitle>
            <DialogDescription>
              Documentez le traitement complet avant de marquer l'incident comme résolu
            </DialogDescription>
          </DialogHeader>

          {treatmentIncident && (
            <div className="space-y-4">
              {/* Incident Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-medium text-sm mb-1 text-blue-900">{treatmentIncident.title}</h4>
                <div className="flex gap-2 text-xs text-blue-700">
                  <Badge variant="outline" className="border-blue-300">
                    {treatmentIncident.severity}
                  </Badge>
                  <Badge variant="outline" className="border-blue-300">
                    {treatmentIncident.type}
                  </Badge>
                </div>
              </div>

              {/* Instructions */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-sm text-amber-900">
                  <span className="font-medium">Important :</span> Ces informations sont obligatoires
                  pour documenter le traitement de l'écart et permettre la traçabilité complète.
                </p>
              </div>

              {/* Cause Racine */}
              <div className="space-y-2">
                <Label htmlFor="root-cause" className="text-base font-semibold flex items-center gap-2">
                  <span className="text-red-500">*</span>
                  1. Cause racine identifiée
                </Label>
                <p className="text-xs text-gray-600 mb-2">
                  Identifiez la cause réelle de l'incident (pas seulement les symptômes).
                  Utilisez les méthodes d'analyse : 5 Pourquoi, Ishikawa, etc.
                </p>
                <Textarea
                  id="root-cause"
                  placeholder="Exemple : Joint torique défectueux + maintenance préventive non effectuée selon planning&#10;&#10;Analyse 5 Pourquoi :&#10;1. Pourquoi la fuite ? → Joint défectueux&#10;2. Pourquoi joint défectueux ? → Usure normale non détectée&#10;3. Pourquoi non détecté ? → Inspection mensuelle pas faite&#10;4. Pourquoi pas faite ? → Planning surchargé&#10;5. Pourquoi surchargé ? → Manque de personnel"
                  value={treatmentRootCause}
                  onChange={(e) => setTreatmentRootCause(e.target.value)}
                  rows={6}
                  className="resize-none"
                />
              </div>

              {/* Actions Correctives */}
              <div className="space-y-2">
                <Label htmlFor="corrective-actions" className="text-base font-semibold flex items-center gap-2">
                  <span className="text-red-500">*</span>
                  2. Actions correctives prises
                </Label>
                <p className="text-xs text-gray-600 mb-2">
                  Listez toutes les actions effectuées pour corriger l'incident :
                  actions immédiates (containment) + actions permanentes (fix définitif)
                </p>
                <Textarea
                  id="corrective-actions"
                  placeholder="Exemple :&#10;&#10;Actions immédiates :&#10;- Nettoyage complet de la zone (08h00)&#10;- Signalisation danger installée (08h15)&#10;- Arrêt machine pour sécurité (08h20)&#10;&#10;Actions permanentes :&#10;- Remplacement joint torique 150mm (14h00)&#10;- Test fonctionnement 30 min sans fuite (15h30)&#10;- Vérification niveau huile (15h45)&#10;- Remise en service validée (16h00)"
                  value={treatmentCorrectiveActions}
                  onChange={(e) => setTreatmentCorrectiveActions(e.target.value)}
                  rows={8}
                  className="resize-none"
                />
              </div>

              {/* Actions Préventives */}
              <div className="space-y-2">
                <Label htmlFor="preventive-actions" className="text-base font-semibold flex items-center gap-2">
                  <span className="text-red-500">*</span>
                  3. Actions préventives pour éviter répétition
                </Label>
                <p className="text-xs text-gray-600 mb-2">
                  Définissez les mesures mises en place pour éviter qu'un incident similaire se reproduise
                </p>
                <Textarea
                  id="preventive-actions"
                  placeholder="Exemple :&#10;&#10;Mesures préventives :&#10;- Ajout vérification joints dans checklist maintenance mensuelle&#10;- Commande stock joints de rechange (5 unités)&#10;- Formation équipe terrain sur détection précoce fuites hydrauliques (prévu 10/11/2025)&#10;- Révision planning maintenance pour réduire surcharge&#10;- Installation capteur détection fuite automatique (en cours commande)"
                  value={treatmentPreventiveActions}
                  onChange={(e) => setTreatmentPreventiveActions(e.target.value)}
                  rows={7}
                  className="resize-none"
                />
              </div>

              {/* Summary */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <p className="text-sm text-green-900">
                  <span className="font-medium">Résultat :</span> Une fois ces informations enregistrées,
                  l'incident sera marqué comme <Badge className="bg-green-600">Résolu</Badge> et pourra être
                  fermé par votre superviseur.
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsTreatmentDialogOpen(false)
                setTreatmentIncident(null)
                setTreatmentRootCause('')
                setTreatmentCorrectiveActions('')
                setTreatmentPreventiveActions('')
              }}
            >
              Annuler
            </Button>
            <Button
              onClick={saveTreatmentAndResolve}
              disabled={!treatmentRootCause.trim() || !treatmentCorrectiveActions.trim() || !treatmentPreventiveActions.trim()}
              className="bg-green-600 hover:bg-green-700"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Enregistrer et marquer résolu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}