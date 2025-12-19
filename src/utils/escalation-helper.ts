/**
 * Escalation Helper - Gestion de l'escalade hiérarchique des incidents
 * Permet de trouver le rôle parent dans la hiérarchie pour l'escalade
 */

import { ROLES, RoleConfig } from './roles-permissions'

/**
 * Trouve le rôle parent direct dans la hiérarchie
 */
export function getParentRole(currentRoleId: string): string | null {
  const currentRole = ROLES[currentRoleId]
  
  if (!currentRole || !currentRole.reportsTo || currentRole.reportsTo.length === 0) {
    return null
  }
  
  // Retourne le premier parent dans la liste reportsTo
  return currentRole.reportsTo[0]
}

/**
 * Trouve tous les rôles parents jusqu'au sommet de la hiérarchie
 */
export function getAllParentRoles(currentRoleId: string): string[] {
  const parents: string[] = []
  let currentParent = getParentRole(currentRoleId)
  
  while (currentParent) {
    parents.push(currentParent)
    currentParent = getParentRole(currentParent)
  }
  
  return parents
}

/**
 * Vérifie si un rôle peut escalader (a la permission et un parent existe)
 */
export function canEscalate(roleId: string): boolean {
  const role = ROLES[roleId]
  if (!role) return false
  
  const hasPermission = role.permissions.includes('ASSIGN_ESCALATE' as any)
  const hasParent = getParentRole(roleId) !== null
  
  return hasPermission && hasParent
}

/**
 * Obtient le niveau hiérarchique d'un rôle
 */
export function getHierarchyLevel(roleId: string): number {
  const role = ROLES[roleId]
  return role?.hierarchyLevel || 999
}

/**
 * Vérifie si roleA est hiérarchiquement supérieur à roleB
 */
export function isHigherInHierarchy(roleA: string, roleB: string): boolean {
  const levelA = getHierarchyLevel(roleA)
  const levelB = getHierarchyLevel(roleB)
  return levelA < levelB // Plus le niveau est bas, plus c'est élevé dans la hiérarchie
}

/**
 * Obtient la description du workflow d'escalade pour un rôle
 */
export function getEscalationPath(roleId: string): string[] {
  const parents = getAllParentRoles(roleId)
  return [roleId, ...parents]
}

/**
 * Traduit un statut d'incident en français
 */
export function translateIncidentStatus(status: string): string {
  const statusMap: Record<string, string> = {
    'reported': 'Signalé',
    'verified': 'Vérifié',
    'escalated': 'Escaladé',
    'assigned': 'Assigné',
    'in_progress': 'En cours',
    'validated': 'Validé',
    'resolved': 'Résolu',
    'pre_validated': 'Pré-validé',
    'closed': 'Fermé',
    'investigating': 'En investigation',
    'awaiting_technical_validation': 'En attente validation technique',
    'technically_validated': 'Validé techniquement'
  }
  return statusMap[status.toLowerCase()] || status
}

/**
 * Obtient la couleur du badge selon le statut
 */
export function getStatusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  const statusLower = status.toLowerCase()
  
  if (statusLower === 'closed' || statusLower === 'resolved' || statusLower === 'validated' || statusLower === 'technically_validated') {
    return 'default' // Vert
  }
  if (statusLower === 'escalated' || statusLower === 'in_progress') {
    return 'destructive' // Rouge/Orange
  }
  if (statusLower === 'verified' || statusLower === 'assigned' || statusLower === 'pre_validated' || statusLower === 'awaiting_technical_validation') {
    return 'secondary' // Bleu
  }
  return 'outline' // Gris
}
