/**
 * Comprehensive Role-Based Access Control System for OCP HSE
 * 
 * This file defines all roles, permissions, and scopes for the hierarchical
 * organizational structure across three main departments:
 * - A. Défruitage & Transport
 * - B. Travaux de préparation (Foration, Sautage, Décapage & Aménagement)
 * - C. Installation de traitement mécanique
 */

// Permission types
export enum Permission {
  // KPI & Dashboard
  KPI_VIEW = 'KPI_VIEW',                    // View dashboards/KPIs
  KPI_CONFIG = 'KPI_CONFIG',                // Configure indicators

  // Incident Management
  INCIDENT_CREATE = 'INCIDENT_CREATE',      // Create/report incidents
  INCIDENT_VIEW = 'INCIDENT_VIEW',          // View incidents
  INCIDENT_COMMENT = 'INCIDENT_COMMENT',    // Add comments/remarks
  INCIDENT_VERIFY = 'INCIDENT_VERIFY',      // Verify/control reports
  INCIDENT_VALIDATE = 'INCIDENT_VALIDATE',  // Validate/close reports

  // Deviation & Assignment
  DEVIATION_TREAT = 'DEVIATION_TREAT',      // Treat/assign deviations
  ASSIGN_ESCALATE = 'ASSIGN_ESCALATE',      // Transfer/escalate to higher level

  // Scope
  SCOPE_LIMIT = 'SCOPE_LIMIT',              // Limit visibility to perimeter
}

// Scope levels
export enum Scope {
  OWN = 'own',                  // Only own reports
  TEAM = 'team',                // Team level (équipe)
  POSTE = 'poste',              // Poste level
  SECTION = 'section',          // Section level
  SECTOR = 'sector',            // Sector level (secteur)
  UNIT = 'unit',                // Unit level (unité)
  SERVICE = 'service',          // Service level
  INSTALLATION = 'installation', // Installation level
  GLOBAL = 'global',            // All reports
}

// Department/Service types
export enum Department {
  DEFRUITAGE_TRANSPORT = 'Défruitage & Transport',
  TRAVAUX_PREPARATION = 'Travaux de préparation',
  TRAITEMENT_MECANIQUE = 'Installation de traitement mécanique',
}

// Role structure
export interface RoleConfig {
  id: string
  label: string
  department?: Department
  permissions: Permission[]
  scope: Scope
  description?: string
  hierarchyLevel?: number        // 1=Service, 2=Chantier, 3=Poste/Section, 4=Opérateur
  reportsTo?: string[]           // IDs of parent roles in hierarchy
  supervises?: string[]          // IDs of child roles supervised
}

// ==================== ROLE DEFINITIONS ====================

export const ROLES: Record<string, RoleConfig> = {
  // ===== SUPER ADMIN =====
  'chief_moderator': {
    id: 'chief_moderator',
    label: 'Modérateur en Chef',
    permissions: [
      Permission.KPI_VIEW,
      Permission.KPI_CONFIG,
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_COMMENT,
      Permission.INCIDENT_VERIFY,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.GLOBAL,
    description: 'Administrateur système avec accès complet à tous les départements et fonctionnalités. Seul autorisé à créer et gérer les comptes utilisateurs. Supervise l\'ensemble du système HSE, configure les KPIs globaux, et peut intervenir sur tous les incidents à travers l\'organisation.'
  },

  // ===== A. DÉFRUITAGE & TRANSPORT =====
  // Niveau 1: Chef du service
  'chef_service_defruitage_transport': {
    id: 'chef_service_defruitage_transport',
    label: 'Chef du service',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.KPI_VIEW,
      Permission.KPI_CONFIG,
      Permission.INCIDENT_VIEW,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.SERVICE,
    hierarchyLevel: 1,
    reportsTo: ['chief_moderator'],
    supervises: ['conducteur_chantier_defruitage_transport'],
    description: 'Responsable de l\'ensemble du service Défruitage & Transport. Supervise toutes les opérations d\'extraction et de transport du phosphate. Consulte les tableaux de bord HSE, configure les indicateurs de performance, et peut transférer les incidents critiques aux instances supérieures. Vision globale sur tous les incidents du département.'
  },

  // Niveau 2: Conducteur de chantier
  'conducteur_chantier_defruitage_transport': {
    id: 'conducteur_chantier_defruitage_transport',
    label: 'Conducteur de chantier défruitage et transport',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.SECTOR,
    hierarchyLevel: 2,
    reportsTo: ['chef_service_defruitage_transport'],
    supervises: ['responsable_poste_defruitage_transport', 'chef_section_preparation_qualite'],
    description: 'Coordonne les activités de défruitage et transport sur son secteur. Valide les incidents remontés par les équipes, traite les écarts de sécurité, et décide des actions correctives. Peut transférer les cas complexes au chef de service. Responsable de la sécurité des opérations de son secteur.'
  },

  // Niveau 3: Responsable du poste (Branche 1)
  'responsable_poste_defruitage_transport': {
    id: 'responsable_poste_defruitage_transport',
    label: 'Responsable du poste de défruitage et transport',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_COMMENT,
      Permission.INCIDENT_VERIFY,
      Permission.INCIDENT_VALIDATE,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.POSTE,
    hierarchyLevel: 3,
    reportsTo: ['conducteur_chantier_defruitage_transport'],
    supervises: ['agent_pointage_camions', 'conducteur_bulls_gerbage_camions', 'conducteur_camions_chantier'],
    description: 'Supervise directement un poste de travail spécifique (équipe de nuit/jour). Peut remonter ses propres incidents, vérifie la qualité et la complétude des incidents signalés par les conducteurs et agents. Valide les incidents mineurs et transmet les cas nécessitant une intervention supérieure. Premier niveau de contrôle HSE sur le terrain.'
  },

  // Niveau 3: Chef de section (Branche 2)
  'chef_section_preparation_qualite': {
    id: 'chef_section_preparation_qualite',
    label: 'Chef de la section préparation et qualité',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_COMMENT,
      Permission.INCIDENT_VERIFY,
      Permission.INCIDENT_VALIDATE,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.SECTION,
    hierarchyLevel: 3,
    reportsTo: ['conducteur_chantier_defruitage_transport'],
    supervises: ['conducteur_vehicules_releve'],
    description: 'Responsable de la préparation des zones de défruitage et du contrôle qualité. Peut remonter ses propres incidents, vérifie les incidents liés aux procédures de préparation et aux standards de qualité. Valide les incidents mineurs, s\'assure de la conformité des pratiques HSE dans sa section et peut escalader les non-conformités majeures.'
  },

  // Niveau 4: Opérateurs sous Responsable du poste
  'agent_pointage_camions': {
    id: 'agent_pointage_camions',
    label: 'Agent de pointage des camions',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_COMMENT,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['responsable_poste_defruitage_transport'],
    description: 'Contrôle le flux des camions et enregistre les mouvements de matériel. Signale les incidents HSE observés lors du pointage (surcharge, défauts techniques, comportements à risque). Peut ajouter des commentaires pour compléter ses propres signalements.'
  },

  'conducteur_bulls_gerbage_camions': {
    id: 'conducteur_bulls_gerbage_camions',
    label: 'Conducteurs des bulls de gerbage des camions',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['responsable_poste_defruitage_transport'],
    description: 'Opère les bulldozers pour le gerbage et l\'organisation des stocks de phosphate. Remonte tout incident de sécurité observé durant le travail (visibilité réduite, instabilité du terrain, proximité dangereuse). Consulte ses propres signalements pour suivi.'
  },

  'conducteur_camions_chantier': {
    id: 'conducteur_camions_chantier',
    label: 'Conducteurs des camions du chantier',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['responsable_poste_defruitage_transport'],
    description: 'Transporte le phosphate extrait vers les points de stockage ou traitement. Signale immédiatement tout problème de sécurité (état des pistes, comportements dangereux, défaillances mécaniques, conditions météo dangereuses). Acteur clé de la sécurité routière sur site.'
  },

  // Niveau 4: Opérateurs sous Chef de section
  'conducteur_vehicules_releve': {
    id: 'conducteur_vehicules_releve',
    label: 'Conducteurs des véhicules de relève',
    department: Department.DEFRUITAGE_TRANSPORT,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_section_preparation_qualite'],
    description: 'Assure le transport du personnel entre les zones de travail et les points de rassemblement. Signale les incidents HSE observés durant les trajets (conditions routières, comportements à risque, obstacles dangereux). Garant de la sécurité des passagers transportés.'
  },

  // ===== B. TRAVAUX DE PRÉPARATION =====
  'chef_service_travaux_preparation': {
    id: 'chef_service_travaux_preparation',
    label: 'Chef du service',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.KPI_VIEW,
      Permission.KPI_CONFIG,
      Permission.INCIDENT_VIEW,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.GLOBAL,
    description: 'Dirige l\'ensemble des travaux de préparation incluant la foration, le sautage, et le décapage. Supervise les opérations à haut risque et configure les KPIs de sécurité. Vision globale sur tous les incidents du département pour garantir la conformité HSE des opérations explosives et mécaniques.'
  },

  'chef_travaux_preparation': {
    id: 'chef_travaux_preparation',
    label: 'Chef des travaux de préparation',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.SERVICE,
    hierarchyLevel: 1,
    reportsTo: ['chef_service_travaux_preparation'],
    supervises: ['agent_permanence_chantier', 'chef_secteur_foration', 'chef_secteur_sautage', 'chef_secteur_decapage_amenagement'],
    description: 'Coordonne quotidiennement les trois secteurs (Foration, Sautage, Décapage). Vérifie et valide les incidents remontés, traite les écarts de sécurité. Décision finale sur les actions correctives avant escalade au chef de service. Interface opérationnelle entre le terrain et la direction.'
  },

  'agent_permanence_chantier': {
    id: 'agent_permanence_chantier',
    label: 'Agent de permanence du chantier',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.DEVIATION_TREAT,
    ],
    scope: Scope.SERVICE,
    hierarchyLevel: 2,
    reportsTo: ['chef_travaux_preparation'],
    description: 'Assure la permanence 24/7 sur le chantier. Surveille les incidents en temps réel et traite les écarts nécessitant une action immédiate. Point de contact HSE durant les horaires hors bureau. Déclenche les procédures d\'urgence si nécessaire et coordonne les interventions.'
  },

  // Foration
  'chef_secteur_foration': {
    id: 'chef_secteur_foration',
    label: 'Chef du secteur foration',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.SECTOR,
    hierarchyLevel: 2,
    reportsTo: ['chef_travaux_preparation'],
    supervises: ['chef_equipe_preparation_suivi_foration'],
    description: 'Responsable des opérations de forage des trous de mine. Valide les incidents liés aux équipements de foration (sondeuses), traite les écarts de sécurité (positionnement, distances, risques géologiques). Supervise la sécurité des équipes de forage et l\'entretien préventif du matériel.'
  },

  'chef_equipe_preparation_suivi_foration': {
    id: 'chef_equipe_preparation_suivi_foration',
    label: 'Chef d\'équipe de préparation et suivi',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.TEAM,
    hierarchyLevel: 3,
    reportsTo: ['chef_secteur_foration'],
    supervises: ['conducteur_sondeuses'],
    description: 'Encadre l\'équipe de conducteurs de sondeuses au quotidien. Vérifie les incidents signalés par les conducteurs, s\'assure du respect des procédures de foration. Contrôle qualité des plans de tir et remonte les situations nécessitant l\'intervention du chef de secteur.'
  },

  'conducteur_sondeuses': {
    id: 'conducteur_sondeuses',
    label: 'Conducteurs des sondeuses',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_equipe_preparation_suivi_foration'],
    description: 'Opère les machines de forage pour créer les trous de mine. Signale immédiatement tout problème technique, condition géologique dangereuse, ou non-conformité HSE (positionnement incorrect, risque d\'éboulement, défaillance machine). Premier témoin des risques sur zone de foration.'
  },

  // Sautage
  'chef_secteur_sautage': {
    id: 'chef_secteur_sautage',
    label: 'Chef du secteur sautage',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.SECTOR,
    hierarchyLevel: 2,
    reportsTo: ['chef_travaux_preparation'],
    supervises: ['chef_equipe_preparation_suivi_sautage'],
    description: 'Supervise les opérations de minage et d\'explosifs. Valide les incidents critiques liés à la manipulation d\'explosifs, au respect des périmètres de sécurité et aux procédures de tir. Autorité finale sur la sécurité des opérations de sautage. Responsabilité réglementaire sur les matières explosives.'
  },

  'chef_equipe_preparation_suivi_sautage': {
    id: 'chef_equipe_preparation_suivi_sautage',
    label: 'Chef d\'équipe de préparation et suivi',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.TEAM,
    hierarchyLevel: 3,
    reportsTo: ['chef_secteur_sautage'],
    supervises: ['agent_execution_sautage'],
    description: 'Encadre l\'équipe d\'agents de sautage. Vérifie les signalements HSE avant les tirs, contrôle le respect strict des check-lists de sécurité explosifs. S\'assure de l\'évacuation correcte des zones et de la conformité des comptes rendus de tir. Pas d\'escalade directe (passe par chef de secteur).'
  },

  'agent_execution_sautage': {
    id: 'agent_execution_sautage',
    label: 'Agent d\'exécution de sautage',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_equipe_preparation_suivi_sautage'],
    description: 'Exécute les opérations de chargement des explosifs et de mise à feu. Signale immédiatement toute anomalie (ratés, détonations incomplètes, matériel défectueux, présence non autorisée). Acteur critique de la chaîne de sécurité explosifs avec obligation de signalement systématique.'
  },

  // Décapage & Aménagement
  'chef_secteur_decapage_amenagement': {
    id: 'chef_secteur_decapage_amenagement',
    label: 'Chef du secteur décapage et aménagement',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.SECTOR,
    hierarchyLevel: 2,
    reportsTo: ['chef_travaux_preparation'],
    supervises: ['chef_equipe_decapage_bulls', 'chef_equipe_decapage_draglines', 'chef_equipe_amenagement'],
    description: 'Dirige les opérations de décapage des stériles et d\'aménagement des gradins. Supervise les engins lourds (bulls D11, draglines, niveleuses). Valide les incidents mécaniques et d\'organisation du terrain. Garant de la sécurité des opérations à grande échelle avec équipements majeurs.'
  },

  'chef_equipe_decapage_bulls': {
    id: 'chef_equipe_decapage_bulls',
    label: 'Chef d\'équipe de Décapage bulls',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.TEAM,
    hierarchyLevel: 3,
    reportsTo: ['chef_secteur_decapage_amenagement'],
    supervises: ['conducteur_bulls_d11'],
    description: 'Coordonne l\'équipe de conducteurs de bulldozers D11. Vérifie les incidents techniques et opérationnels remontés. Contrôle l\'état des machines, la sécurité des manœuvres et le respect des zones de travail. Supervise l\'entretien préventif et les inspections quotidiennes.'
  },

  'conducteur_bulls_d11': {
    id: 'conducteur_bulls_d11',
    label: 'Conducteurs des bulls D11',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_equipe_decapage_bulls'],
    description: 'Opère les bulldozers lourds D11 pour le décapage des stériles. Signale les défaillances mécaniques, conditions de terrain dangereuses, ou situations à risque (visibilité, pentes excessives, proximité d\'autres engins). Responsable de l\'inspection pré-démarrage de sa machine.'
  },

  'chef_equipe_decapage_draglines': {
    id: 'chef_equipe_decapage_draglines',
    label: 'Chef d\'équipe de Décapage par draglines',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.TEAM,
    hierarchyLevel: 3,
    reportsTo: ['chef_secteur_decapage_amenagement'],
    supervises: ['conducteur_draglines'],
    description: 'Supervise les opérations de draglines (pelles à câbles géantes). Vérifie les incidents liés aux équipements critiques à haute capacité. Contrôle les procédures de sécurité spécifiques aux draglines (tensions câbles, stabilité, zones d\'exclusion). Équipement stratégique nécessitant supervision stricte.'
  },

  'conducteur_draglines': {
    id: 'conducteur_draglines',
    label: 'Conducteurs des draglines',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_equipe_decapage_draglines'],
    description: 'Opère les pelles à câbles de très grande capacité. Signale tout problème technique critique (usure câbles, systèmes hydrauliques, stabilité) ou incident de sécurité. Formation spécialisée requise. Responsable de l\'inspection constante de l\'intégrité de l\'équipement le plus coûteux du site.'
  },

  'chef_equipe_amenagement': {
    id: 'chef_equipe_amenagement',
    label: 'Chef d\'équipe aménagement',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.TEAM,
    hierarchyLevel: 3,
    reportsTo: ['chef_secteur_decapage_amenagement'],
    supervises: ['conducteur_bulls_d9_niveleuses'],
    description: 'Encadre l\'équipe chargée de l\'aménagement des pistes, rampes et plateformes. Vérifie les incidents liés aux travaux de finition (nivellement, compactage). Contrôle la qualité et la sécurité des voies de circulation créées pour les équipements lourds.'
  },

  'conducteur_bulls_d9_niveleuses': {
    id: 'conducteur_bulls_d9_niveleuses',
    label: 'Conduite des bulls D9 et niveleuses',
    department: Department.TRAVAUX_PREPARATION,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_equipe_amenagement'],
    description: 'Opère les bulldozers D9 et niveleuses pour l\'aménagement des pistes et plateformes. Signale les défauts de surface dangereux, problèmes mécaniques ou conditions nécessitant travaux correctifs. Garant de la qualité des voies d\'accès pour la sécurité de toute la circulation sur site.'
  },

  // ===== C. INSTALLATION DE TRAITEMENT MÉCANIQUE =====
  'chef_installation_traitement_mecanique': {
    id: 'chef_installation_traitement_mecanique',
    label: 'Chef d\'installation de traitement mécanique',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.KPI_VIEW,
      Permission.KPI_CONFIG,
      Permission.INCIDENT_VIEW,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.GLOBAL,
    description: 'Dirige l\'ensemble de l\'installation industrielle de traitement du phosphate. Supervise l\'épierage et le chargement train. Configure les KPIs de production et sécurité. Vision globale sur tous les incidents industriels pour garantir la continuité et la sécurité des opérations 24/7.',
    supervises: ['sous_chef_installation_unite_epierage', 'chef_unite_reprise_chargement']
  },

  // Unité d'épierage
  'sous_chef_installation_unite_epierage': {
    id: 'sous_chef_installation_unite_epierage',
    label: 'Sous-chef d\'installation – Unité d\'épierage',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.UNIT,
    hierarchyLevel: 2,
    reportsTo: ['chef_installation_traitement_mecanique'],
    supervises: ['chef_poste_epierage'],
    description: 'Responsable de l\'unité d\'épierage (criblage, concassage, convoyeurs). Valide les incidents mécaniques et process. Traite les écarts de production et maintenance. Supervise la sécurité machines tournantes, risques d\'ensevelissement, et interventions en hauteur.'
  },

  'chef_poste_epierage': {
    id: 'chef_poste_epierage',
    label: 'Chef de poste (Épierrage)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.INCIDENT_VALIDATE,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.POSTE,
    hierarchyLevel: 3,
    reportsTo: ['sous_chef_installation_unite_epierage'],
    description: 'Supervise une équipe de poste (8h) dans l\'unité d\'épierage. Vérifie les incidents opérationnels, valide les arrêts d\'urgence et incidents mineurs. Coordonne les opérateurs (salle de contrôle, terrain, entretien). Premier décideur sur les actions correctives immédiates durant son poste.',
    supervises: ['operateur_salle_controle_epierage', 'contremaitre_entretien_installation', 'conducteur_roue_pelle_stockeuse_epierage', 'operateur_nettoyage_epierage']
  },

  'operateur_salle_controle_epierage': {
    id: 'operateur_salle_controle_epierage',
    label: 'Opérateurs salle contrôle (Épierrage)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_epierage'],
    description: 'Pilote l\'installation d\'épierage depuis la salle de contrôle. Surveille les écrans SCADA, détecte les anomalies process. Signale les dysfonctionnements. Vue d\'ensemble temps réel de l\'épierrage.'
  },

  'operateur_salle_controle_reprise': {
    id: 'operateur_salle_controle_reprise',
    label: 'Opérateurs salle contrôle (Reprise)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Pilote l\'installation de reprise depuis la salle de contrôle. Surveille le chargement et le flux. Signale les anomalies.'
  },

  'contremaitre_entretien_installation': {
    id: 'contremaitre_entretien_installation',
    label: 'Contremaître entretien installation',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.TEAM,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_epierage'],
    supervises: ['operateur_entretien_installation_epierage'],
    description: 'Coordonne l\'équipe de maintenance de l\'installation (Épierrage).'
  },

  'operateur_entretien_installation_epierage': {
    id: 'operateur_entretien_installation_epierage',
    label: 'Opérateurs entretien (Épierrage)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['contremaitre_entretien_installation'],
    description: 'Maintenance préventive et corrective sur l\'unité d\'épierage.'
  },

  'operateur_entretien_installation_reprise': {
    id: 'operateur_entretien_installation_reprise',
    label: 'Opérateurs entretien (Reprise)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Maintenance préventive et corrective sur l\'unité de reprise et chargement.'
  },

  'conducteur_roue_pelle_stockeuse_epierage': {
    id: 'conducteur_roue_pelle_stockeuse_epierage',
    label: 'Cond. roue-pelle (Épierrage)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_epierage'],
    description: 'Opère les engins de stockage côté épierrage.'
  },

  'conducteur_roue_pelle_stockeuse_reprise': {
    id: 'conducteur_roue_pelle_stockeuse_reprise',
    label: 'Cond. roue-pelle (Reprise)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Opère les engins de reprise côté chargement.'
  },

  'operateur_nettoyage_epierage': {
    id: 'operateur_nettoyage_epierage',
    label: 'Opérateurs nettoyage (Épierrage)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_epierage'],
    description: 'Nettoyage unité épierrage.'
  },

  'operateur_nettoyage_reprise': {
    id: 'operateur_nettoyage_reprise',
    label: 'Opérateurs nettoyage (Reprise)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Nettoyage unité reprise et chargement.'
  },

  'operateur_ouverture_fermeture_trappes_wagons': {
    id: 'operateur_ouverture_fermeture_trappes_wagons',
    label: 'Opérateurs ouverture/fermeture trappes wagons',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Manœuvre les systèmes d\'ouverture/fermeture des trappes de wagons pour déchargement. Signale les défaillances mécaniques, blocages, ou risques de chute de hauteur. Coordination train/installation critique pour continuité opérationnelle.'
  },

  'operateur_surveillance_equipements': {
    id: 'operateur_surveillance_equipements',
    label: 'Opérateurs surveillance équipements',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Effectue les rondes de surveillance des équipements sur le terrain. Détecte visuellement et auditivement les anomalies (vibrations, fuites, surchauffes, bruits anormaux). Rôle de vigie permanente pour détection précoce des défaillances.'
  },

  'operateur_transfert_blinde': {
    id: 'operateur_transfert_blinde',
    label: 'Opérateurs transfert et blindé',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Supervise les convoyeurs de transfert et le système blindé de transport interne. Signale les bourrages, déviations de bandes, ou défauts de protection. Garant de la fluidité du flux matière entre les différentes étapes du process.'
  },

  // Reprise et chargement
  'chef_unite_reprise_chargement': {
    id: 'chef_unite_reprise_chargement',
    label: 'Chef unité reprise et chargement',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VALIDATE,
      Permission.DEVIATION_TREAT,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.UNIT,
    hierarchyLevel: 2,
    reportsTo: ['chef_installation_traitement_mecanique'],
    supervises: ['chef_poste_reprise_chargement'],
    description: 'Responsable de l\'unité de chargement train (produit fini). Valide les incidents de fin de chaîne, traite les écarts de qualité et cadence. Coordonne avec le service ferroviaire. Interface critique entre production OCP et expédition client.'
  },

  'chef_poste_reprise_chargement': {
    id: 'chef_poste_reprise_chargement',
    label: 'Chef de poste (Reprise & Chargement)',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_VIEW,
      Permission.INCIDENT_VERIFY,
      Permission.INCIDENT_VALIDATE,
      Permission.ASSIGN_ESCALATE,
    ],
    scope: Scope.POSTE,
    hierarchyLevel: 3,
    reportsTo: ['chef_unite_reprise_chargement'],
    supervises: ['operateur_chargement_train', 'operateur_ouverture_fermeture_trappes_wagons', 'operateur_surveillance_equipements', 'operateur_transfert_blinde', 'operateur_salle_controle_reprise', 'operateur_entretien_installation_reprise', 'conducteur_roue_pelle_stockeuse_reprise', 'operateur_nettoyage_reprise'],
    description: 'Supervise l\'équipe de poste au chargement train. Vérifie les incidents opérationnels, valide les arrêts et démarrages. Coordonne le rythme de chargement avec les horaires ferroviaires. Responsable de la qualité et sécurité du chargement durant son poste.'
  },

  'operateur_chargement_train': {
    id: 'operateur_chargement_train',
    label: 'Opérateurs chargement de train',
    department: Department.TRAITEMENT_MECANIQUE,
    permissions: [
      Permission.INCIDENT_CREATE,
      Permission.INCIDENT_VIEW,
    ],
    scope: Scope.OWN,
    hierarchyLevel: 4,
    reportsTo: ['chef_poste_reprise_chargement'],
    description: 'Exécute les opérations de chargement du phosphate dans les wagons. Signale les incidents ferroviaires, défauts de remplissage, ou risques liés à la circulation train. Dernier maillon avant expédition : contrôle qualité final et sécurité opération à haut débit.'
  },
}

// ==================== HELPER FUNCTIONS ====================

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: string, permission: Permission): boolean {
  const roleConfig = ROLES[role]
  if (!roleConfig) return false
  return roleConfig.permissions.includes(permission)
}

/**
 * Get role configuration
 */
export function getRoleConfig(role: string): RoleConfig | null {
  return ROLES[role] || null
}

/**
 * Get role scope
 */
export function getRoleScope(role: string): Scope {
  const roleConfig = ROLES[role]
  return roleConfig?.scope || Scope.OWN
}

/**
 * Check if a user can see analytics (KPI_VIEW permission)
 */
export function canSeeAnalytics(role: string): boolean {
  return hasPermission(role, Permission.KPI_VIEW)
}

/**
 * Check if user can configure KPIs
 */
export function canConfigureKPI(role: string): boolean {
  return hasPermission(role, Permission.KPI_CONFIG)
}

/**
 * Check if user can create incidents
 */
export function canCreateIncident(role: string): boolean {
  return hasPermission(role, Permission.INCIDENT_CREATE)
}

/**
 * Check if user can see all incidents (global scope)
 */
export function canSeeAllIncidents(role: string): boolean {
  const scope = getRoleScope(role)
  return scope === Scope.GLOBAL || scope === Scope.INSTALLATION ||
    scope === Scope.SERVICE || role === 'chief_moderator'
}

/**
 * Get all roles grouped by department
 */
export function getRolesByDepartment(): Record<string, RoleConfig[]> {
  const grouped: Record<string, RoleConfig[]> = {
    'CHIEF_MODERATOR': [],
    'Défruitage & Transport': [],
    'Travaux de préparation': [],
    'Installation de traitement mécanique': [],
  }

  Object.values(ROLES).forEach(role => {
    if (role.id === 'chief_moderator') {
      grouped['CHIEF_MODERATOR'].push(role)
    } else if (role.department) {
      grouped[role.department].push(role)
    }
  })

  return grouped
}

/**
 * Get user-friendly role label
 */
export function getRoleLabel(role: string): string {
  const roleConfig = ROLES[role]
  return roleConfig?.label || role
}

/**
 * Get role badge color for UI
 */
export function getRoleBadgeColor(role: string): string {
  const roleConfig = ROLES[role]

  if (role === 'chief_moderator') {
    return 'bg-purple-100 text-purple-800'
  }

  const scope = roleConfig?.scope
  switch (scope) {
    case Scope.GLOBAL:
    case Scope.INSTALLATION:
    case Scope.SERVICE:
      return 'bg-blue-100 text-blue-800'
    case Scope.UNIT:
    case Scope.SECTOR:
      return 'bg-green-100 text-green-800'
    case Scope.SECTION:
    case Scope.POSTE:
    case Scope.TEAM:
      return 'bg-yellow-100 text-yellow-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

/**
 * Check if a role is a department/service chief
 * Department chiefs have access to all reports and users in their department
 */
export function isDepartmentChief(role: string): boolean {
  const departmentChiefRoles = [
    'chef_service_defruitage_transport',
    'chef_service_travaux_preparation',
    'chef_installation_traitement_mecanique'
  ]
  return departmentChiefRoles.includes(role)
}

/**
 * Get all roles that a given role supervises (directly or indirectly)
 * This follows the hierarchy tree downwards
 */
export function getSupervisedRoles(role: string): string[] {
  const roleConfig = ROLES[role]
  if (!roleConfig || !roleConfig.supervises) return []

  const supervised: string[] = []
  const toProcess = [...roleConfig.supervises]

  while (toProcess.length > 0) {
    const currentRole = toProcess.shift()!
    if (supervised.includes(currentRole)) continue

    supervised.push(currentRole)

    const currentConfig = ROLES[currentRole]
    if (currentConfig?.supervises) {
      toProcess.push(...currentConfig.supervises)
    }
  }

  return supervised
}

/**
 * Check if roleA can view reports from roleB based on hierarchy
 */
export function canViewRole(viewerRole: string, targetRole: string): boolean {
  // Chief moderator sees everything
  if (viewerRole === 'chief_moderator') return true

  // Users can always see their own reports
  if (viewerRole === targetRole) return true

  // Check if target is in supervised hierarchy
  const supervised = getSupervisedRoles(viewerRole)
  return supervised.includes(targetRole)
}

/**
 * Get department for a role
 */
export function getRoleDepartment(role: string): Department | null {
  const roleConfig = ROLES[role]
  return roleConfig?.department || null
}
