# Seb Sport — PWA Coach & Timer (100% Hors-Ligne)

Application web progressive (PWA) personnelle de sport, 100% gratuite, autonome (Service Worker + LocalStorage, zéro dépendance externe), installable sur smartphone **Android** et **iOS**, avec un design **Dark Mode sportif** à contraste élevé pour une lisibilité maximale à distance pendant l'effort.

## Fonctionnalités

- **Timer Libre & Tabata** : réglage rapide de la préparation, effort, repos, cycles, séries et repos long entre séries + préréglages rapides (Tabata 20/10, HIIT 40/20, Gainage 45/15, EMOM).
- **Séances Guidées intelligentes** :
  - Exercices **chronométrés** avec compte à rebours circulaire géant et transition automatique vers le repos.
  - Exercices **en répétitions** avec compteur de séries restantes, réglage rapide du repos et bouton **« Série terminée »** qui déclenche le minuteur de repos.
- **Signaux pendant l'effort** : bips générés en **Web Audio API** (3 dernières secondes, début d'effort, repos, fin), **synthèse vocale française** optionnelle (`Web Speech API`), **vibrations** (`navigator.vibrate`) et maintien de l'écran allumé (`Screen Wake Lock API`).
- **Contrôles rapides** : Pause / Reprendre, Précédent, Suivant, **+15s** instantané.
- **Routines pré-intégrées** :
  - **Routine Dos (Matin)** : Étirements doux bas du dos (Décompression passive 90° réglable de 1 à 10 min, Genou-poitrine alterné 4×40s, Bascule du bassin, Posture de l'enfant).
  - **Programme Calisthénie Complet (Spécial Protection Dos)** : Règle d'or lombaire, échauffement optionnel (2 min 30), Séance 1 (Tirage & Biceps), Séance 2 (Jambes Zéro Choc), Séance 3 (Poussée & Abdos).
- **Mes Séances & Sauvegarde** : création/édition/duplication de séances personnalisées, export/import **JSON** et historique local avec calendrier mensuel et compteur hebdomadaire.

## Installer sur smartphone (via GitHub Pages)

1. Dans ce dépôt GitHub, activez **Settings → Pages → Deploy from a branch (`main` / root)**.
2. Ouvrez l'URL GitHub Pages sur votre smartphone :
   - **Android (Chrome)** : cliquez sur le bouton **Installer** dans l'application (ou menu `⋮` → *Ajouter à l'écran d'accueil*).
   - **iOS (Safari)** : bouton **Partager** → *Sur l'écran d'accueil*.
3. Une fois ouverte une première fois, l'application fonctionne **100% hors-ligne** (sous-sol, mode avion, etc.).
