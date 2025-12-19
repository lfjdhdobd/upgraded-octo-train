# HSE Incidents Reporting App (OCP)

Application de gestion des incidents HSE pour l'OCP, permettant la remontée, le suivi et l'analyse des incidents sur le terrain (Mode Offline & PWA).

## 🚀 Fonctionnalités Clés
- **Mode Déconnecté (Offline)** : Fonctionne même sans réseau au fond de la mine.
- **Workflow Hiérarchique** : Validation N4 (Terrain) -> N1 (Service) avec permissions strictes.
- **Cartographie** : Visualisation des zones à risque (Geofencing Benguerir).
- **Dashboard** : KPIs temps réel (Pyramide de sécurité, Taux de fréquence).

## 🛠️ Installation
1.  **Prérequis** : Node.js (v18+) installé.
2.  **Cloner le projet** ou télécharger les sources.
3.  **Installer les dépendances** :
    ```bash
    npm install
    ```
4.  **Lancer en local** :
    ```bash
    npm run dev
    ```

## 🏗️ Build & Déploiement
Pour générer les fichiers de production (dossier `build/`) :
```bash
npm run build
```
Le projet est configuré pour un déploiement sur **Vercel**.
