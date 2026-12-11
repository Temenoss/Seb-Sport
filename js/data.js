export const TABATA_PRESETS = [
  { id: 'tabata', name: 'Tabata 20/10', prep: 10, work: 20, rest: 10, cycles: 8, sets: 1, longRest: 60 },
  { id: 'hiit', name: 'HIIT 40/20', prep: 10, work: 40, rest: 20, cycles: 6, sets: 2, longRest: 90 },
  { id: 'gainage', name: 'Gainage 45/15', prep: 10, work: 45, rest: 15, cycles: 4, sets: 1, longRest: 60 },
  { id: 'emom', name: 'EMOM 60s ×10', prep: 10, work: 60, rest: 0, cycles: 10, sets: 1, longRest: 60 }
];

export const DEFAULT_TABATA = {
  prep: 10,
  work: 40,
  rest: 20,
  cycles: 8,
  sets: 1,
  longRest: 60
};

export const MORNING_BACK_ROUTINE = {
  id: 'routine-dos-matin',
  category: 'dos',
  name: 'Routine Matin : Étirements Doux Bas du Dos',
  shortName: 'Routine Dos (Matin)',
  objective: 'Décompression et mobilité matinale sans douleur.',
  prepTime: 5,
  exercises: [
    {
      id: 'dos-1',
      name: 'Décompression passive (90°)',
      type: 'timer',
      duration: 300,
      minDuration: 60,
      maxDuration: 600,
      durationStep: 30,
      adjustableDuration: true,
      sets: 1,
      rest: 15,
      instructions: "Allongé sur le dos, mollets posés sur l'assise d'un canapé ou d'une chaise (genoux/hanches à 90°). Respirer profondément avec le ventre.",
      keyPoint: "Soulager instantanément la charge sur les lombaires et laisser la gravité détendre le dos."
    },
    {
      id: 'dos-2',
      name: 'Le genou-poitrine alterné (Jambe droite puis gauche)',
      type: 'timer',
      duration: 40,
      sets: 4,
      sideLabels: [
        'Jambe droite (Passage 1/2)',
        'Jambe gauche (Passage 1/2)',
        'Jambe droite (Passage 2/2)',
        'Jambe gauche (Passage 2/2)'
      ],
      rest: 10,
      instructions: "Couché sur le dos, garder une jambe pliée au sol et ramener doucement l'autre genou vers la poitrine en expirant.",
      keyPoint: "Étirer le bas du dos un côté à la fois sans cambrure ni torsion brusque."
    },
    {
      id: 'dos-3',
      name: 'La bascule du bassin (Pelvic Tilt)',
      type: 'reps',
      sets: 1,
      repsLabel: '10 répétitions fluides',
      rest: 15,
      instructions: "Allongé sur le dos, genoux fléchis. Écraser délibérément le bas du dos contre le sol en expirant, maintenir 3-5 secondes, puis relâcher.",
      keyPoint: "Réveiller la mobilité des lombaires et détendre les muscles contracturés sans forcer."
    },
    {
      id: 'dos-4',
      name: "Posture de l'enfant (version douce)",
      type: 'timer',
      duration: 90,
      sets: 1,
      rest: 0,
      instructions: "Placer un coussin entre les fesses et les talons pour plus de confort, s'incliner vers l'avant et relâcher complètement.",
      keyPoint: "Décompresser l'ensemble du dos en toute sécurité."
    }
  ]
};

export const CALISTHENICS_GOLDEN_RULE =
  "Aucun mouvement ne doit faire creuser le bas du dos. Engage les abdos (aspire le nombril) et serre les fesses sur chaque répétition.";

export const CALISTHENICS_WARMUP = {
  id: 'cali-warmup',
  name: 'Échauffement : Corde à sauter légère ou montées de genoux lentes',
  type: 'timer',
  duration: 150,
  sets: 1,
  rest: 30,
  instructions: "Corde à sauter légère ou montées de genoux lentes à rythme modéré pour activer la circulation et préparer les articulations.",
  keyPoint: "Appuis souples sans chocs brusques, abdos légèrement engagés et dos neutre."
};

export const CALISTHENICS_SESSIONS = [
  {
    id: 'cali-seance-1',
    category: 'calisthenie',
    tabLabel: 'Séance 1\nTirage',
    name: 'Séance 1 : Haut du Corps (Tirage) & Biceps',
    objective: 'Renforcer le dos, les biceps et la stabilité lombaire sans surcharge axiale.',
    goldenRule: CALISTHENICS_GOLDEN_RULE,
    prepTime: 5,
    exercises: [
      {
        id: 'c1-1',
        name: 'Tractions (Barre de traction)',
        type: 'reps',
        sets: 4,
        minSets: 3,
        maxSets: 4,
        adjustableSets: true,
        repsLabel: '3 à 4 séries × max propre (garder 1-2 rép de marge)',
        rest: 90,
        instructions: "Accroche-toi à la barre (pronation ou supination). Tire avec le dos pour monter le menton au-dessus de la barre. Descends en contrôlant.",
        keyPoint: "Ne balance pas le corps et ne cambre pas pour t'aider. Utilise un élastique sous les pieds/genoux si besoin."
      },
      {
        id: 'c1-2',
        name: "Rowing à l'élastique (ou Tractions Australiennes)",
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 10 à 12 rép',
        rest: 60,
        instructions: "Élastique fixé face à toi (hauteur poitrine) ou sous les pieds buste penché. Coudes près du corps, tire vers les hanches en serrant les omoplates.",
        keyPoint: "Si penché, plie légèrement les genoux et pousse les fesses en arrière sans jamais arrondir ni cambrer excessivement."
      },
      {
        id: 'c1-3',
        name: "Curl Biceps à l'élastique",
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 15 rép',
        rest: 45,
        instructions: "Debout sur le milieu de l'élastique, paumes vers le ciel. Coudes collés aux côtes, monte les mains vers les épaules et redescends lentement.",
        keyPoint: "Garde le buste immobile et les abdos engagés."
      },
      {
        id: 'c1-4',
        name: "Le Dead Bug (L'insecte mort)",
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 10 rép (5 par côté)',
        rest: 45,
        instructions: "Allongé sur le dos, bras levés, genoux à 90°. Descends lentement bras droit derrière la tête et tends jambe gauche vers le sol sans le toucher. Alterne.",
        keyPoint: "Plaque volontairement le bas du dos au sol pendant tout le mouvement (efface la cambrure)."
      }
    ]
  },
  {
    id: 'cali-seance-2',
    category: 'calisthenie',
    tabLabel: 'Séance 2\nJambes',
    name: 'Séance 2 : Cuisses, Fessiers & Mollets (Zéro Choc)',
    objective: 'Développer le bas du corps avec contrôle et zéro impact sur la colonne.',
    goldenRule: CALISTHENICS_GOLDEN_RULE,
    prepTime: 5,
    exercises: [
      {
        id: 'c2-1',
        name: 'Squats au Tempo lent',
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 12 à 15 rép',
        rest: 60,
        instructions: "Pieds largeur d'épaules. Descends les fesses en arrière en 3 secondes, bloque 1 seconde en bas, et remonte.",
        keyPoint: "Ne descends pas trop bas si le bas du dos s'arrondit ou se pince. Élastique optionnel au-dessus des genoux."
      },
      {
        id: 'c2-2',
        name: "Fentes Arrière alternées (Pas d'impact)",
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 10 rép par jambe',
        rest: 60,
        instructions: "Fais un grand pas en arrière. Descends le genou arrière vers le sol (jambe avant à 90°), puis pousse sur le talon avant pour revenir.",
        keyPoint: "Reculer la jambe permet de garder le buste droit et protège la zone lombaire."
      },
      {
        id: 'c2-3',
        name: 'Le Pont Fessier (Glute Bridge)',
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 15 rép',
        rest: 45,
        instructions: "Allongé sur le dos, genoux pliés, pieds à plat près des fesses. Pousse sur les talons pour aligner cuisses et tronc, contracte les fessiers 2s en haut.",
        keyPoint: "Redescends lentement en contrôlant vertèbre par vertèbre."
      },
      {
        id: 'c2-4',
        name: 'Extensions Mollets debout',
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 20 rép',
        rest: 45,
        instructions: "Pointe des pieds sur le bord d'une marche, talons dans le vide. Descends les talons pour étirer puis monte le plus haut possible.",
        keyPoint: "Contrôle la descente sans rebond."
      }
    ]
  },
  {
    id: 'cali-seance-3',
    category: 'calisthenie',
    tabLabel: 'Séance 3\nPoussée',
    name: 'Séance 3 : Poussée (Pectoraux/Épaules/Triceps) & Abdos',
    objective: 'Renforcer la chaîne antérieure et les stabilisateurs profonds sans cambrure.',
    goldenRule: CALISTHENICS_GOLDEN_RULE,
    prepTime: 5,
    exercises: [
      {
        id: 'c3-1',
        name: 'Pompes (Classiques ou inclinées)',
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 10 à 15 rép',
        rest: 60,
        instructions: "Position de planche, coudes orientés à 45° vers l'arrière. Descends la poitrine près du sol et repousse.",
        keyPoint: "DANGER DE CAMBRURE : si le bassin plonge ou le dos creuse, surélève les mains sur un meuble stable (canapé/table)."
      },
      {
        id: 'c3-2',
        name: "Développé Militaire à l'élastique",
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 12 rép',
        rest: 60,
        instructions: "Debout sur le milieu de l'élastique, mains aux épaules. Pousse verticalement au-dessus de la tête puis redescends avec contrôle.",
        keyPoint: "Verrouille les abdos et serre les fesses pour éviter de cambrer le dos en poussant."
      },
      {
        id: 'c3-3',
        name: "Extensions Triceps à l'élastique",
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 15 rép',
        rest: 45,
        instructions: "Élastique accroché en hauteur. Coudes à 90° collés au buste, pousse vers le bas pour tendre complètement les bras.",
        keyPoint: "Garde les coudes totalement immobiles."
      },
      {
        id: 'c3-4',
        name: 'Le Bird Dog (Chien-oiseau)',
        type: 'reps',
        sets: 3,
        repsLabel: '3 séries de 12 rép (6 par côté)',
        rest: 45,
        instructions: "À quatre pattes, tends simultanément le bras droit devant et la jambe gauche derrière. Tiens 2 secondes en haut puis change de côté.",
        keyPoint: "Cherche l'auto-grandissement horizontal plutôt que la hauteur pour garder le dos neutre."
      }
    ]
  }
];
