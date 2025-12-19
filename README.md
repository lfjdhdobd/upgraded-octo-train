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

## 📦 Initialisation Git (Premier upload)
Si vous voulez mettre ce projet sur GitHub :

```bash
# 1. Initialiser le dépôt
git init

# 2. Ajouter tous les fichiers du dossier courant
# Le "." signifie "Tout ce qu'il y a ici"
git add .

# 3. Sauvegarder (Commit)
git commit -m "Initial commit"

# 4. Relier à GitHub (Remplacer URL)
git remote add origin https://github.com/VOTRE_USER/VOTRE_REPO.git

# 5. Envoyer
git branch -M main
git push -u origin main
```

## 🏗️ Build & Déploiement
Pour générer les fichiers de production (dossier `build/`) :
```bash
npm run build
```
Le projet est configuré pour un déploiement sur **Vercel**.