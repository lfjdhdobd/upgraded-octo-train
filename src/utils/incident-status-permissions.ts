/**
 * Incident Status Permissions - Contrôle strict des changements de statut
 * Gère qui peut faire quelle action selon le rôle et le statut actuel
 */

import { getRoleConfig, ROLES } from './roles-permissions'
import { getHierarchyLevel } from './escalation-helper'

export interface StatusAction {
  action: 'investigate' | 'resolve' | 'close' | 'validate' | 'escalate' | 'verify' | 'edit' | 'pre_validate' | 'technical_validate'
  label: string
  newStatus: string
  description: string
  buttonVariant: 'default' | 'secondary' | 'destructive' | 'outline'
  requiresConfirmation?: boolean
  requiresEdit?: boolean  // Si l'action permet l'édition du signalement
}

/**
 * Détermine si un incident nécessite une validation technique du Niveau 2
 * Critères: Gravité >= Medium OU types spécifiques
 */
export function requiresTechnicalValidation(incident: { severity?: string, type?: string }): boolean {
  const severity = incident.severity?.toLowerCase() || ''

  // Gravité >= Medium (Medium, High, Critical)
  const requiresBySeverity = ['medium', 'high', 'critical', 'moyen', 'élevé', 'critique'].includes(severity)

  // Types nécessitant validation technique
  const requiresByType = [
    'near_miss',
    'equipment_failure',
    'environmental_impact'
  ].includes(incident.type || '')

  return requiresBySeverity || requiresByType
}

/**
 * Détermine quelles actions sont disponibles pour un utilisateur donné sur un incident
 */
export function getAvailableActions(
  incident: {
    status: string
    user_id?: string
    user_role?: string
    escalated_to_role?: string
    severity?: string
    type?: string
  },
  currentUserId: string,
  currentUserRole: string
): StatusAction[] {
  const actions: StatusAction[] = []
  const currentLevel = getHierarchyLevel(currentUserRole)
  const creatorLevel = incident.user_role ? getHierarchyLevel(incident.user_role) : 999

  const status = incident.status.toLowerCase()
  const isCreator = incident.user_id === currentUserId
  const needsTechnicalValidation = requiresTechnicalValidation(incident)

  // NIVEAU 4 - Agent de terrain (REMONTÉE UNIQUEMENT)
  if (currentLevel === 4) {
    // ❌ NIVEAU 4 NE PEUT JAMAIS CHANGER LE STATUT
    // Conformément au workflow fourni : Niveau 4 = REMONTÉE uniquement
    // Ils créent les incidents mais ne peuvent pas les résoudre

    // Les agents niveau 4 ne peuvent rien faire d'autre
    // Ils voient le statut mais ne peuvent pas le changer
    // C'est le Niveau 3 qui décide et traite (ou escalade)
  }

  // NIVEAU 3 - Chef d'équipe / Responsable de poste (VÉRIFICATION + TRAITEMENT MINEURS)
  else if (currentLevel === 3) {
    switch (status) {
      case 'reported':
      case 'signalé':
        // UNIQUEMENT vérification au départ - investigation et escalade viennent APRÈS vérification
        actions.push({
          action: 'verify',
          label: 'Vérifier le signalement',
          newStatus: 'verified',
          description: 'Ouvrir pour vérifier et compléter les informations',
          buttonVariant: 'outline',
          requiresEdit: true  // ← Indique qu'un dialogue d'édition doit s'ouvrir
        })
        // ❌ PAS d'investigation ni d'escalade sans vérification préalable
        break

      case 'verified':
      case 'vérifié':
        // Après vérification, peut mettre en investigation ou escalader (bouton séparé)
        actions.push({
          action: 'investigate',
          label: 'Mettre en investigation',
          newStatus: 'investigating',
          description: 'Démarrer l\'investigation et le traitement de l\'incident',
          buttonVariant: 'secondary'
        })
        break

      case 'investigating':
      case 'en investigation':
        // NOUVEAU : N3 résout les incidents mineurs directement (sans validation technique)
        actions.push({
          action: 'resolve',
          label: 'Marquer comme résolu',
          newStatus: 'resolved',
          description: 'L\'incident mineur a été traité et résolu',
          buttonVariant: 'default',
          requiresConfirmation: true
        })
        break

      case 'technically_validated':
      case 'validé techniquement':
        // Après validation technique du N2, N3 reprend le traitement
        actions.push({
          action: 'investigate',
          label: 'Démarrer le traitement',
          newStatus: 'investigating',
          description: 'Commencer les travaux de résolution suite validation',
          buttonVariant: 'default'
        })
        // Optionnel : Résolution directe si déjà fait
        actions.push({
          action: 'resolve',
          label: 'Marquer comme résolu',
          newStatus: 'resolved',
          description: 'L\'incident a été traité et résolu',
          buttonVariant: 'outline',
          requiresConfirmation: true
        })
        break

      case 'resolved':
      case 'résolu':
        // MODIFICATION: Suppression du statut pré-validé
        // N3 peut demander la clôture ou laisser en résolu
        break

      case 'escalated':
      case 'escaladé':
        // Si l'incident a été résolu par le niveau 2, le niveau 3 ne fait rien
        break
    }
  }

  // Niveau 2
  else if (currentLevel === 2) {
    switch (status) {
      case 'awaiting_technical_validation':
      case 'en attente de validation technique':
        actions.push({
          action: 'technical_validate',
          label: 'Valider techniquement',
          newStatus: 'technically_validated',
          description: 'Approuver la prise en charge par le Niveau 3',
          buttonVariant: 'default',
          requiresConfirmation: true
        })
        break

      case 'escalated':
      case 'escaladé':
        // MODIFICATION: Suppression de la validation explicite.
        // Le N2 passe directement à la documentation/résolution via l'interface UI (bouton Documenter).
        // On permet aussi la clôture directe si nécessaire.
        actions.push({
          action: 'close',
          label: 'Clôturer l\'investigation',
          newStatus: 'closed',
          description: 'Clôturer l\'incident sans suite ou après traitement rapide',
          buttonVariant: 'destructive',
          requiresConfirmation: true
        })
        break

      case 'in_progress':
      case 'en cours':
        // N2 treats via "Documenter le traitement" dialog which handles resolution.
        break

      case 'resolved':
      case 'résolu':
        // Le niveau 2 peut maintenant CLÔTURER définitivement (comme le N1)
        // MODIFICATION: Suppression pré-validation
        actions.push({
          action: 'close',
          label: 'Clôturer définitivement',
          newStatus: 'closed',
          description: 'Validation finale - Génère les KPI automatiquement',
          buttonVariant: 'default',
          requiresConfirmation: true
        })
        break
    }
  }

  // NIVEAU 1 - Chef de service (NOUVEAU WORKFLOW - Validation finale + KPI)
  else if (currentLevel === 1) {
    switch (status) {
      case 'reported':
      case 'signalé':
        // Peut vérifier ou mettre en investigation
        actions.push({
          action: 'verify',
          label: 'Vérifier le signalement',
          newStatus: 'verified',
          description: 'Vérifier et compléter les informations',
          buttonVariant: 'outline',
          requiresEdit: true
        })
        actions.push({
          action: 'investigate',
          label: 'Mettre en investigation',
          newStatus: 'investigating',
          description: 'Incident mineur',
          buttonVariant: 'secondary'
        })
        break

      case 'verified':
      case 'vérifié':
        actions.push({
          action: 'investigate',
          label: 'Mettre en investigation',
          newStatus: 'investigating',
          description: 'Traiter l\'incident',
          buttonVariant: 'secondary'
        })
        break

      case 'investigating':
      case 'en investigation':
        actions.push({
          action: 'resolve',
          label: 'Marquer comme résolu',
          newStatus: 'resolved',
          description: 'Incident traité',
          buttonVariant: 'default'
        })
        break

      case 'escalated':
      case 'escaladé':
        actions.push({
          action: 'validate',
          label: 'Valider la prise en charge',
          newStatus: 'in_progress',
          description: 'Traiter cet incident escaladé',
          buttonVariant: 'secondary'
        })
        break

      case 'in_progress':
      case 'en cours':
        actions.push({
          action: 'resolve',
          label: 'Marquer comme résolu',
          newStatus: 'resolved',
          description: 'Incident résolu',
          buttonVariant: 'default'
        })
        break

      case 'resolved':
      case 'résolu':
        // VALIDATION FINALE + DÉCLENCHEMENT KPI
        actions.push({
          action: 'close',
          label: 'Clôturer définitivement',
          newStatus: 'closed',
          description: 'Validation finale - Génère les KPI automatiquement',
          buttonVariant: 'default',
          requiresConfirmation: true
        })
        break
    }
  }

  // ADMIN / CHIEF MODERATOR - Tous les pouvoirs
  else if (currentUserRole === 'admin' || currentUserRole === 'chief_moderator') {
    // Peut effectuer n'importe quelle action
    if (status !== 'closed' && status !== 'fermé') {
      actions.push({
        action: 'close',
        label: 'Fermer l\'incident',
        newStatus: 'closed',
        description: 'Pouvoir administrateur',
        buttonVariant: 'destructive',
        requiresConfirmation: true
      })
    }
  }

  return actions
}

/**
 * Vérifie si un utilisateur peut effectuer une action spécifique sur un incident
 */
export function canPerformAction(
  action: StatusAction,
  incident: any,
  userId: string,
  userRole: string
): boolean {
  const availableActions = getAvailableActions(incident, userId, userRole)
  return availableActions.some(a => a.action === action.action)
}

/**
 * Obtient le message de statut à afficher pour un utilisateur selon son rôle
 */
export function getStatusMessage(
  incident: {
    status: string
    user_id?: string
    user_role?: string
  },
  currentUserId: string,
  currentUserRole: string
): string {
  const status = incident.status.toLowerCase()
  const level = getHierarchyLevel(currentUserRole)
  const isCreator = incident.user_id === currentUserId

  // Niveau 4 (REMONTÉE UNIQUEMENT)
  if (level === 4) {
    if (status === 'reported' || status === 'signalé') {
      return isCreator
        ? 'En attente de vérification par votre chef d\'équipe'
        : 'Incident signalé par un membre de l\'équipe'
    }
    if (status === 'verified' || status === 'vérifié') {
      return 'Signalement vérifié - En attente de traitement'
    }
    if (status === 'investigating' || status === 'en investigation') {
      return 'Incident en cours de traitement par votre chef d\'équipe'
    }
    if (status === 'escalated' || status === 'escaladé') {
      return 'Incident grave - En traitement au niveau supérieur'
    }
    if (status === 'in_progress' || status === 'en cours') {
      return 'Incident en cours de traitement'
    }
    if (status === 'resolved' || status === 'résolu') {
      return 'Incident résolu - En attente de validation finale'
    }
  }

  // Niveau 3 (VÉRIFICATION + TRAITEMENT MINEURS)
  if (level === 3) {
    if (status === 'reported' || status === 'signalé') {
      return 'Vérifiez le signalement avant toute action'
    }
    if (status === 'verified' || status === 'vérifié') {
      return 'Signalement vérifié - mettez en investigation ou escaladez'
    }
    if (status === 'investigating' || status === 'en investigation') {
      return 'Incident en investigation - vous pouvez le marquer comme résolu'
    }
    if (status === 'resolved' || status === 'résolu') {
      return 'Attente de clôture par le chef de service'
    }
    if (status === 'escalated' || status === 'escaladé') {
      return 'Incident escaladé - en attente de traitement au niveau supérieur'
    }
  }

  // Niveau 2
  if (level === 2) {
    if (status === 'escalated' || status === 'escaladé') {
      return 'Documentez le traitement ou clôturez l\'incident'
    }
    if (status === 'in_progress' || status === 'en cours') {
      return 'Incident en cours - vous pouvez le marquer comme résolu'
    }
    if (status === 'resolved' || status === 'résolu') {
      return 'Vérifiez et clôturez définitivement l\'incident'
    }
  }

  // Niveau 1
  if (level === 1) {
    if (status === 'reported' || status === 'signalé') {
      return 'Vérifiez ou traitez ce signalement'
    }
    if (status === 'verified' || status === 'vérifié') {
      return 'Signalement vérifié - mettez en traitement'
    }
    if (status === 'resolved' || status === 'résolu') {
      return 'Validation finale requise - Clôture génèrera les KPI'
    }
  }

  return ''
}

/**
 * Détermine si le Select de statut doit être affiché (pour compatibilité ou cas spéciaux)
 */
export function shouldShowStatusSelect(userRole: string): boolean {
  // Seulement pour admin et chief moderator
  return userRole === 'admin' || userRole === 'chief_moderator'
}

/**
 * Vérifie si l'utilisateur peut escalader l'incident
 */
export function canEscalateIncident(
  incident: {
    status: string
  },
  userRole: string
): boolean {
  const status = incident.status.toLowerCase()
  const level = getHierarchyLevel(userRole)

  // Ne peut pas escalader si déjà fermé ou résolu
  if (status === 'closed' || status === 'fermé' || status === 'resolved' || status === 'résolu' ||
    status === 'pre_validated' || status === 'pré-validé') {
    return false
  }

  // Niveau 4 ne peut jamais escalader
  if (level === 4) {
    return false
  }

  // MODIFICATION : Niveau 2 NE PEUT PLUS ESCALADER (il est le dernier rempart technique)
  if (level === 2) {
    return false
  }

  // Seulement Niveau 3 peut escalader, et seulement sur les statuts verified ou investigating
  if (level === 3) {
    return status === 'verified' || status === 'vérifié' ||
      status === 'investigating' || status === 'en investigation'
  }

  return false
}

/**
 * Vérifie si l'utilisateur peut éditer l'incident
 */
export function canEditIncident(
  incident: {
    status: string
    user_id?: string
  },
  userRole: string,
  currentUserId?: string
): boolean {
  const status = incident.status.toLowerCase()
  const level = getHierarchyLevel(userRole)

  // Niveau 3 et supérieur peuvent éditer les incidents "Signalé" ou "Vérifié"
  if (level >= 1 && level <= 3) {
    return status === 'reported' || status === 'signalé' || status === 'verified' || status === 'vérifié'
  }

  // Niveau 4 peut éditer UNIQUEMENT ses propres incidents et UNIQUEMENT s'ils sont encore "Signalé"
  // (pas encore validés par les supérieurs)
  if (level === 4 && currentUserId && incident.user_id) {
    const isOwnIncident = incident.user_id === currentUserId
    const isNotValidatedYet = status === 'reported' || status === 'signalé'
    return isOwnIncident && isNotValidatedYet
  }

  return false
}
