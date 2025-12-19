/**
 * KPI Automation System - Calcul automatique des indicateurs HSE
 * 
 * Ce système met à jour automatiquement les KPI lors de la clôture d'incidents
 * Conforme au workflow fourni : "Clôture et suivi (Validation finale + KPI)"
 */

export interface IncidentKPIData {
  id: string
  status: string
  created_at: string
  closed_at?: string
  resolved_at?: string
  escalated_at?: string
  validated_at?: string
  department: string
  location: string
  incident_type: string
  severity: string
  user_role?: string
  escalated_to_role?: string
}

export interface DepartmentKPI {
  department: string
  total_incidents: number
  closed_incidents: number
  total_delay_hours: number
  average_delay_hours: number
  incidents_by_type: Record<string, number>
  incidents_by_severity: Record<string, number>
  incidents_by_location: Record<string, number>
  recurrence_rate: number
  compliance_rate: number
  last_updated: string
}

export interface GlobalKPI {
  total_incidents: number
  total_closed: number
  total_open: number
  average_treatment_delay_hours: number
  departments: Record<string, DepartmentKPI>
  last_calculation: string
}

/**
 * Calcule le délai de traitement en heures
 */
function calculateDelayHours(createdAt: string, closedAt: string): number {
  const created = new Date(createdAt).getTime()
  const closed = new Date(closedAt).getTime()
  return Math.round((closed - created) / (1000 * 60 * 60)) // Convert ms to hours
}

/**
 * Calcule le taux de conformité (% d'incidents fermés dans les délais)
 * Délai cible : 48h pour mineurs, 7 jours pour graves
 */
function calculateComplianceRate(incidents: IncidentKPIData[]): number {
  if (incidents.length === 0) return 100
  
  let compliantCount = 0
  
  incidents.forEach(incident => {
    if (!incident.closed_at) return
    
    const delayHours = calculateDelayHours(incident.created_at, incident.closed_at)
    const targetHours = incident.status === 'escalated' ? 168 : 48 // 7 days or 2 days
    
    if (delayHours <= targetHours) {
      compliantCount++
    }
  })
  
  return Math.round((compliantCount / incidents.length) * 100)
}

/**
 * Calcule le taux de récurrence (incidents similaires sur même zone)
 */
function calculateRecurrenceRate(
  incidents: IncidentKPIData[],
  timeWindowDays: number = 30
): number {
  if (incidents.length === 0) return 0
  
  const now = Date.now()
  const windowMs = timeWindowDays * 24 * 60 * 60 * 1000
  
  // Groupe par location + type
  const locationTypeMap: Record<string, number> = {}
  
  incidents.forEach(incident => {
    const incidentTime = new Date(incident.created_at).getTime()
    if (now - incidentTime <= windowMs) {
      const key = `${incident.location}_${incident.incident_type}`
      locationTypeMap[key] = (locationTypeMap[key] || 0) + 1
    }
  })
  
  // Compte combien de paires ont plus d'un incident
  const recurrentPairs = Object.values(locationTypeMap).filter(count => count > 1).length
  const totalPairs = Object.keys(locationTypeMap).length
  
  return totalPairs > 0 ? Math.round((recurrentPairs / totalPairs) * 100) : 0
}

/**
 * Met à jour les KPI d'un département
 */
function updateDepartmentKPI(
  department: string,
  allIncidents: IncidentKPIData[]
): DepartmentKPI {
  // Filtrer les incidents du département
  const deptIncidents = allIncidents.filter(i => i.department === department)
  const closedIncidents = deptIncidents.filter(i => i.status === 'closed' || i.status === 'fermé')
  
  // Calculer le délai moyen
  let totalDelayHours = 0
  closedIncidents.forEach(incident => {
    if (incident.closed_at) {
      totalDelayHours += calculateDelayHours(incident.created_at, incident.closed_at)
    }
  })
  
  const averageDelayHours = closedIncidents.length > 0 
    ? Math.round(totalDelayHours / closedIncidents.length) 
    : 0
  
  // Compter par type
  const incidentsByType: Record<string, number> = {}
  deptIncidents.forEach(incident => {
    incidentsByType[incident.incident_type] = (incidentsByType[incident.incident_type] || 0) + 1
  })
  
  // Compter par gravité
  const incidentsBySeverity: Record<string, number> = {}
  deptIncidents.forEach(incident => {
    incidentsBySeverity[incident.severity] = (incidentsBySeverity[incident.severity] || 0) + 1
  })
  
  // Compter par zone
  const incidentsByLocation: Record<string, number> = {}
  deptIncidents.forEach(incident => {
    incidentsByLocation[incident.location] = (incidentsByLocation[incident.location] || 0) + 1
  })
  
  return {
    department,
    total_incidents: deptIncidents.length,
    closed_incidents: closedIncidents.length,
    total_delay_hours: totalDelayHours,
    average_delay_hours: averageDelayHours,
    incidents_by_type: incidentsByType,
    incidents_by_severity: incidentsBySeverity,
    incidents_by_location: incidentsByLocation,
    recurrence_rate: calculateRecurrenceRate(deptIncidents),
    compliance_rate: calculateComplianceRate(closedIncidents),
    last_updated: new Date().toISOString()
  }
}

/**
 * Calcule et met à jour tous les KPI
 * Appelé automatiquement lors de la clôture d'un incident
 */
export function calculateAllKPI(allIncidents: IncidentKPIData[]): GlobalKPI {
  const departments = [
    'Défruitage & Transport',
    'Travaux de préparation',
    'Installation de traitement mécanique'
  ]
  
  const departmentKPIs: Record<string, DepartmentKPI> = {}
  
  departments.forEach(dept => {
    departmentKPIs[dept] = updateDepartmentKPI(dept, allIncidents)
  })
  
  // Calculer les totaux globaux
  const closedIncidents = allIncidents.filter(i => i.status === 'closed' || i.status === 'fermé')
  
  let totalDelayHours = 0
  closedIncidents.forEach(incident => {
    if (incident.closed_at) {
      totalDelayHours += calculateDelayHours(incident.created_at, incident.closed_at)
    }
  })
  
  const averageTreatmentDelay = closedIncidents.length > 0
    ? Math.round(totalDelayHours / closedIncidents.length)
    : 0
  
  return {
    total_incidents: allIncidents.length,
    total_closed: closedIncidents.length,
    total_open: allIncidents.length - closedIncidents.length,
    average_treatment_delay_hours: averageTreatmentDelay,
    departments: departmentKPIs,
    last_calculation: new Date().toISOString()
  }
}

/**
 * Hook appelé automatiquement lors de la clôture d'un incident
 * Met à jour les KPI en temps réel
 */
export function onIncidentClosed(
  closedIncident: IncidentKPIData,
  allIncidents: IncidentKPIData[]
): GlobalKPI {
  console.log(`[KPI Auto] Incident ${closedIncident.id} fermé - Mise à jour KPI...`)
  
  const kpi = calculateAllKPI(allIncidents)
  
  // Sauvegarder dans localStorage
  localStorage.setItem('hse_kpi_data', JSON.stringify(kpi))
  
  console.log(`[KPI Auto] KPI mis à jour :`, {
    total: kpi.total_incidents,
    fermés: kpi.total_closed,
    délai_moyen: `${kpi.average_treatment_delay_hours}h`,
    département: closedIncident.department
  })
  
  return kpi
}

/**
 * Récupère les KPI depuis le localStorage
 */
export function getStoredKPI(): GlobalKPI | null {
  try {
    const stored = localStorage.getItem('hse_kpi_data')
    return stored ? JSON.parse(stored) : null
  } catch (error) {
    console.error('[KPI] Erreur lecture KPI:', error)
    return null
  }
}

/**
 * Sauvegarde un snapshot KPI (pour historique)
 */
export function saveKPISnapshot(incident: IncidentKPIData): void {
  try {
    const snapshots = JSON.parse(localStorage.getItem('hse_kpi_snapshots') || '[]')
    
    snapshots.push({
      incident_id: incident.id,
      timestamp: new Date().toISOString(),
      department: incident.department,
      delay_hours: incident.closed_at 
        ? calculateDelayHours(incident.created_at, incident.closed_at)
        : 0,
      type: incident.incident_type,
      severity: incident.severity
    })
    
    // Garder seulement les 1000 derniers snapshots
    const trimmed = snapshots.slice(-1000)
    localStorage.setItem('hse_kpi_snapshots', JSON.stringify(trimmed))
  } catch (error) {
    console.error('[KPI] Erreur sauvegarde snapshot:', error)
  }
}

/**
 * Formatte le délai en format lisible
 */
export function formatDelay(hours: number): string {
  if (hours < 24) {
    return `${hours}h`
  } else {
    const days = Math.floor(hours / 24)
    const remainingHours = hours % 24
    return remainingHours > 0 ? `${days}j ${remainingHours}h` : `${days}j`
  }
}

/**
 * Détermine si un incident est conforme (respecte les délais)
 */
export function isCompliant(incident: IncidentKPIData): boolean {
  if (!incident.closed_at) return false
  
  const delayHours = calculateDelayHours(incident.created_at, incident.closed_at)
  const targetHours = incident.status === 'escalated' ? 168 : 48 // 7 days or 2 days
  
  return delayHours <= targetHours
}

/**
 * Obtient la couleur du badge selon conformité
 */
export function getComplianceColor(complianceRate: number): string {
  if (complianceRate >= 90) return 'text-green-600 bg-green-100'
  if (complianceRate >= 70) return 'text-orange-600 bg-orange-100'
  return 'text-red-600 bg-red-100'
}
