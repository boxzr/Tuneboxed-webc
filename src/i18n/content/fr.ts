import type { Copy } from './en';

const fr: Copy = {
  nav: {
    play: 'Jouer',
    howToPlay: 'Comment jouer',
    songBattle: 'Battle de chansons',
    rules: 'Règles du jeu',
    faq: 'FAQ',
    streamers: 'Pour les streamers',
    winners: 'Gagnants',
    about: 'À propos',
    startBattle: 'Lancer une battle',
    appStore: 'Télécharger dans l’App Store',
    iosApp: 'App iOS',
    language: 'Langue',
    backToSite: 'Retour au site',
  },

  home: {
    title: 'TuneBoxed | Des battles de sons en combats de boxe',
    headline: 'On a transformé les battles de sons en',
    headlineEm: 'combats de boxe',
    lede: 'Deux sons montent sur le ring. C’est toi qui décides lequel en ressort.',
    sub: 'Chacun choisit un morceau. Deux d’entre eux s’affrontent en face à face, et chaque vote porte un coup jusqu’à ce qu’un son finisse au tapis. Autour d’une table, en appel ou en live sur ton stream. Sans app, sans compte.',
    ringTag: 'En direct sur l’écran de stream',
    howTitle: 'Les votes sont des coups de poing',
    howSub:
      'Les autres sites de battles de sons te donnent deux barres et un total. Un sondage te dit qui gagne. Un combat le fait ressentir à tout le monde.',
    points: [
      {
        title: 'Le chat distribue les coups',
        body: 'Tes viewers tapent 1 ou 2 dans ton chat Twitch. Chaque vote ébranle l’autre son et lui fait perdre de la vie\u00a0: le public voit le combat basculer en temps réel.',
      },
      {
        title: 'Trois d’affilée, c’est un combo',
        body: 'Soutiens un même son trois fois de suite et il enchaîne une série de coups. Six, c’est un énorme combo, neuf un méga combo, et les petits chats frappent plus fort pour que chaque stream ait droit à un vrai combat.',
      },
      {
        title: 'Zéro vote, et c’est le K.-O.',
        body: 'Un duel serré se joue à la décision. Un son pour lequel personne ne vote finit au tapis, et l’écran annonce le K.-O.',
      },
      {
        title: 'Rien à installer',
        body: 'Partage un code, partage ton écran. Pas de bot dans ta chaîne, pas d’OAuth sur ton compte, rien à télécharger pour tes viewers.',
      },
    ],
    steps: [
      'Crée une room et partage le code',
      'Chacun choisit un son et habille son boxeur',
      'Les sons font leur entrée, la cloche sonne, et les votes distribuent les coups',
    ],
    streamersLink: 'L’installer sur ton stream',
  },

  builder: {
    title: "Crée ton boxeur",
    sub: "Choisis la couleur, la tenue et le gabarit. Ton boxeur est enregistré et entre sur le ring avec ton morceau.",
    colour: "Couleur",
    head: "Tête",
    flag: "Drapeau",
    trunks: "Short",
    gloves: "Gants",
    boots: "Bottes",
    build: "Gabarit",
    builds: ["Léger", "Moyen", "Lourd"],
    random: "Au hasard",
    preview: "Ton boxeur",
  },

  tutorial: {
    kicker: "Comment jouer",
    title: "Compris en 30 secondes",
    prev: "Étape précédente",
    next: "Étape suivante",
    step: "Étape",
    slides: [
      { title: "Crée une salle", body: "Appuie sur Lancer une battle et lis le code à voix haute, ou colle le lien dans le chat." },
      { title: "Choisis ta chanson", body: "Chacun choisit un morceau qui colle au thème et habille son boxeur." },
      { title: "Les entrées", body: "Chaque chanson joue son entrée. La cloche sonne quand les deux sont sur le ring." },
      { title: "Un vote, un coup", body: "Tape 1 ou 2 dans le chat, ou appuie dans la salle. Chaque vote est un coup, trois d’affilée font un combo." },
      { title: "KO ou décision", body: "Vide la vie d’une chanson et elle va au tapis. Un combat serré se joue à la décision." },
    ],
    demoTitle: "À toi",
    demoHint: "Appuie sur 1 ou 2, ou utilise le clavier. Trois d’affilée pour un combo.",
    again: "Rejouer",
    cta: "Lancer une vraie battle",
    pageTitle: "Comment jouer | TuneBoxed",
    pageDescription: "Apprends TuneBoxed en six étapes : crée une salle, choisis une chanson, regarde les entrées, vote pour frapper, puis teste un round avec les boxeurs 3D.",
    roomCode: "Code de la salle",
    look: "Changer de look",
    endKo: "KO",
    endDecision: "Décision",
    demoGoal: "Donne les cinq premiers votes à la même chanson et c’est le KO. Sinon, le combat va à la décision après neuf votes.",
    votesLeft: "Votes restants : {n}",
  },
  entry: {
    joinTitle: 'Rejoins la battle',
    hostTitle: 'Le Kahoot des battles de sons',
    joinSub: 'Choisis un pseudo que la room reconnaîtra et lance-toi. Sans app, sans compte.',
    hostSub: 'Crée une room pour ta bande, ou rejoins-en une avec un code.',
    nameLabel: 'Ton pseudo',
    namePlaceholder: 'ex.\u00a0: ninja',
    modeLabel: 'Mode de jeu',
    partyDesc: '3 joueurs ou plus, un juge qui tourne, en deux manches gagnantes. Comme dans l’app iOS.',
    bracketDesc: 'Jusqu’à 16, en face à face. S’ouvre en Classic\u00a0: une seule vibe, les sons choisis avant de commencer.',
    codeLabel: 'Code de la room',
    host: 'Organiser une battle',
    creating: 'Création…',
    join: 'Rejoindre la battle',
    joining: 'Connexion…',
    toJoin: 'Tu as un code\u00a0? Rejoins une room',
    toHost: 'Organiser une battle plutôt',
    signOut: 'Se déconnecter',
    twitch: 'Se connecter avec Twitch',
    twitchHint: 'Facultatif. Permet à ton chat de voter en écrivant sur Twitch.',
    finding: 'On cherche ta place…',
    playTitle: 'Jouer | TuneBoxed',
    joinPageTitle: 'Rejoindre une battle | TuneBoxed',
  },

  stats: {
    heading: 'En chiffres',
    battles: 'Battles jouées',
    songs: 'Sons en compétition',
    players: 'Joueurs',
    champions: 'Champions',
  },

  rules: {
    title: 'Règles du jeu | TuneBoxed',
    description:
      'Le principe de TuneBoxed\u00a0: les sons entrent sur le ring en boxeurs, chaque vote est un coup, trois d’affilée font un combo. Party ou Bracket jusqu’à 16.',
    heading: 'Règles du jeu',
    intro: 'Deux façons de jouer dans le navigateur. Les mêmes sons, le même code de room et le même ring, mais un chemin différent vers la victoire.',
    party: {
      heading: 'Party',
      sub: 'Le même Battle Mode que dans l’app iOS. Pensé pour une bande autour d’une table ou en appel.',
      steps: [
        {
          title: 'Crée une room Party',
          body: 'Tu obtiens un code à cinq lettres. Partage-le dans un groupe ou dis-le à voix haute. Tout le monde rejoint depuis son navigateur. Sans app, sans compte.',
        },
        {
          title: 'Chacun choisit un son',
          body: 'Trois joueurs ou plus. À chaque manche, tout le monde sauf le juge valide un morceau, avec 90 secondes au chrono par défaut. L’hôte peut donner plus de temps ou couper le chrono. Si tu le rates, tu es hors jeu pour la manche. En attendant, habille ton boxeur au vestiaire.',
        },
        {
          title: 'Les sons sont joués ensemble',
          body: 'Chaque choix est joué pendant 30 secondes par défaut, synchronisé pour tout le monde dans la room au même moment. L’hôte peut raccourcir la durée. Quand il y a exactement deux sons, la manche passe sur le ring\u00a0: chaque son devient la musique d’entrée de son boxeur.',
        },
        {
          title: 'Un juge tournant couronne le gagnant',
          body: 'Un joueur ne choisit pas de son et désigne celui qu’il a préféré. Sur le ring, le juge couronne un coin. Le rôle de juge change à chaque manche.',
        },
        {
          title: 'Deux manches gagnantes',
          body: 'Trois manches, puis le joueur qui a le plus de couronnes l’emporte.',
        },
      ],
    },
    bracket: {
      heading: 'Bracket',
      sub: 'Des face-à-face jusqu’à ce qu’il ne reste qu’un son. Le format qu’un stream peut afficher à l’écran. Classic est le réglage par défaut\u00a0: une seule vibe, les sons choisis d’abord. Passe en mode TuneBoxed dans les réglages de la partie si tu veux une nouvelle vibe aléatoire à chaque duel et un chrono de sélection en direct.',
      steps: [
        {
          title: 'Crée une room Bracket',
          body: 'Jusqu’à 16 joueurs. Partage le code comme tu veux, y compris en stream. Bracket s’ouvre en Classic.',
        },
        {
          title: 'Choisis une vibe, puis valide les sons',
          body: 'L’hôte donne la vibe pour toute la partie — coucher de soleil, rap de 2016, ce qu’il veut. Les joueurs envoient leur son avant que quoi que ce soit commence. Pas de chrono, rien n’est encore en direct\u00a0: personne n’est pressé.',
        },
        {
          title: 'Deux sons font leur entrée',
          body: 'Chaque duel est un combat de boxe. Chaque boxeur entre sur sa musique, un coin puis l’autre, pendant 30 secondes par défaut, synchronisé pour tout le monde dans la room. L’hôte peut changer la durée de l’extrait. Ce sont les sons validés au départ, pas un nouveau choix à chaque manche.',
        },
        {
          title: 'La room distribue les coups',
          body: 'Une fois les deux sons joués, la cloche sonne et le vote s’ouvre. Tout le monde dans la room choisit le morceau qu’il a préféré, sauf les deux joueurs du duel. Si l’hôte est sur Twitch, le chat vote aussi en tapant 1 ou 2. Chaque vote est un coup de poing.',
        },
        {
          title: 'Le gagnant passe au tour suivant',
          body: 'Le son qui a le plus de votes avance dans le tableau, par K.-O. ou sur décision des juges. En cas d’égalité, ou sans aucun vote, c’est pile ou face. On recommence jusqu’à ce qu’il ne reste qu’un seul morceau debout.',
        },
      ],
    },
    sections: [
      {
        heading: 'Le combat',
        paragraphs: [
          'Chaque face-à-face se dispute dans un ring en 3D entre deux boxeurs en forme de note de musique, l’un dans le coin bleu, l’autre dans le coin orange. Chacun entre sur son propre son avec une entrée tirée au hasard parmi cinq, donc aucun combat ne commence de la même façon. Le reste de la room forme le public, et l’arbitre tranche.',
        ],
        parts: [
          {
            title: 'Les votes sont des coups de poing',
            paragraphs: [
              'Une fois les deux sons joués, la cloche retentit et chaque vote porte un coup à l’autre son. Les barres de vie en haut suivent le vote\u00a0: plus un son prend l’avantage, plus la barre de l’autre se vide.',
            ],
          },
          {
            title: 'Combos',
            paragraphs: [
              'Trois votes d’affilée pour le même son, sans aucun pour l’autre, c’est un combo\u00a0: une série de coups au lieu d’un seul. Prolonge la série et il grossit. Six d’affilée, c’est un énorme combo, et neuf un méga combo. Un seul vote pour l’autre coin casse la série.',
            ],
          },
          {
            title: 'Les petites rooms frappent plus fort',
            paragraphs: [
              'Un chat calme ne doit pas donner un combat mou. Quand peu de votes arrivent, chacun compte davantage à l’écran\u00a0: avec cinq votes ou moins sur les 15 dernières secondes, un vote vaut un combo complet, et jusqu’à douze, il compte double. Ça ne change que la force des coups. Le gagnant est toujours désigné par le vrai nombre de votes.',
            ],
          },
          {
            title: 'K.-O. ou décision',
            paragraphs: [
              'Un son pour lequel personne ne vote, une fois au moins cinq votes enregistrés, voit sa barre se vider et tombe\u00a0: c’est le K.-O. Si c’est plus serré, ça se joue à la décision, et le son qui a le plus de votes l’emporte.',
            ],
          },
          {
            title: 'Ton boxeur',
            paragraphs: [
              'Habille ton boxeur au vestiaire pendant que la room valide les sons\u00a0: couleur du corps, style de note, drapeau, short, gants, baskets et carrure. Il reste le tien pour le reste de la partie. Si tu zappes cette étape, tu as quand même un boxeur, stylé à partir de ton pseudo.',
            ],
          },
        ],
      },
      {
        heading: 'Ce qui compte comme un vote dans le chat Twitch',
        paragraphs: [
          'Seul un message contenant exactement le chiffre compte. Taper **1** vote pour le premier son\u00a0; taper «\u00a01 est mieux\u00a0» ne compte pas. Pendant une battle, le chat est plein de chiffres, et une détection approximative fausserait discrètement le résultat.',
          'Les votes sont comptés tant que ton onglet d’hôte est ouvert. Si tu le fermes en plein vote, les votes du chat ne sont plus comptés jusqu’à ce que tu le rouvres.',
        ],
      },
      {
        heading: 'Nombre impair de joueurs',
        paragraphs: [
          'Un tableau a besoin de paires. Quand le nombre est impair, les exemptions sont réparties sur le premier tour au lieu de s’accumuler à la fin, donc au maximum un joueur par duel est mis de côté. Une exemption t’envoie au tour suivant sans jouer. En mode TuneBoxed, tu choisis à nouveau un son à ce moment-là\u00a0; en Classic, tu gardes celui que tu avais validé.',
          'Si tu tombes sur un duel sans personne en face, tu le remportes sans jouer plutôt que d’attendre un adversaire qui ne viendra jamais.',
        ],
      },
      {
        heading: 'Si le chrono tombe à zéro',
        paragraphs: [
          'Quand le chrono de sélection arrive à zéro, la manche se ferme avec ce qui a été envoyé. Si une seule personne a validé un son, elle remporte la manche\u00a0: être là, ça paie. Si personne ne l’a fait, l’hôte peut remettre du temps au chrono.',
        ],
      },
      {
        heading: 'D’où viennent les sons',
        paragraphs: [
          'La recherche couvre le catalogue musical public d’Apple, et chaque résultat est joué sous forme d’extrait de 30 secondes. Personne n’a besoin d’un abonnement Spotify ou Apple Music, car tout le monde dans la room écoute le même extrait, et pas un stream auquel seuls certains ont accès.',
          'Passe la recherche en clips vidéo pour t’affronter avec le clip plutôt qu’avec le morceau. Même chrono, même durée d’extrait\u00a0: la room le regarde ensemble au lieu de seulement l’écouter.',
          'Tu peux aussi coller un lien SoundCloud ou YouTube au lieu de chercher, ce qui permet de faire s’affronter un son absent du catalogue Apple. Ces morceaux passent dans les lecteurs de SoundCloud et de YouTube, donc ils restent à l’écran pendant le duel. Ils démarrent aussi un peu moins précisément qu’un extrait, car le lecteur doit d’abord charger et YouTube peut diffuser une pub\u00a0: compte une ou deux secondes de décalage plutôt que la synchro parfaite de la recherche.',
        ],
      },
    ],
    footer: '[Lance une battle](/battle) ou lis la [FAQ](/faq).',
  },

  faq: {
    title: 'FAQ | TuneBoxed',
    description:
      'Tout sur TuneBoxed\u00a0: le combat de boxe et les combos, rejoindre depuis un navigateur, le vote du chat, le combat en stream et la durée d’un tableau.',
    heading: 'FAQ',
    intro: 'Les questions qui reviennent quand on organise une battle.',
    items: [
      {
        q: 'Comment marche le combat de boxe\u00a0?',
        a: 'Chaque face-à-face est un combat entre deux boxeurs en forme de note de musique dans un ring en 3D. Chacun entre sur son son, un coin puis l’autre, avec une entrée tirée au hasard parmi cinq. Une fois les deux sons joués, la cloche sonne, et chaque vote porte un coup à l’autre son et vide sa barre de vie. Le son qui a le plus de votes gagne\u00a0: par K.-O. si l’autre n’en a eu aucun, sur décision si c’était plus serré.',
      },
      {
        q: 'C’est quoi, un combo\u00a0?',
        a: 'Trois votes d’affilée pour le même son, sans aucun pour l’autre entre-temps, c’est un combo\u00a0: une série de coups au lieu d’un seul. Six d’affilée, c’est un énorme combo, et neuf un méga combo. Un vote pour l’autre coin casse la série.',
      },
      {
        q: 'Mon chat est petit. Les combats auront-ils quand même de la gueule\u00a0?',
        a: 'Oui. Quand peu de votes arrivent, chacun frappe plus fort à l’écran. Avec cinq votes ou moins sur les 15 dernières secondes, un seul vote vaut un combo complet, et jusqu’à douze, chaque vote compte double. Ça ne change que les coups. Le gagnant est toujours le son qui a le plus de vrais votes.',
      },
      {
        q: 'Je peux personnaliser mon boxeur\u00a0?',
        a: 'Oui. Pendant que la room valide les sons, le vestiaire te permet de choisir la couleur du corps, le style de note, le drapeau, le short, les gants, les baskets et la carrure, et de lancer quelques jabs pour voir le rendu. Ton boxeur garde ce look pour le reste de la partie. Si tu zappes, tu en as un stylé à partir de ton pseudo.',
      },
      {
        q: 'Dans quels navigateurs ça marche\u00a0?',
        a: 'Dans n’importe quel navigateur récent sur ordinateur ou mobile\u00a0: Chrome, Edge, Firefox, Safari, et les navigateurs Chromium comme Brave et Opera, sous Windows, Mac, Linux, iOS et Android. Le ring a besoin de WebGL, que tous prennent en charge sauf s’il a été désactivé. Dans OBS, laisse l’accélération matérielle de la source navigateur activée, ce qui est le réglage par défaut.',
      },
      {
        q: 'Mes viewers doivent-ils télécharger quelque chose\u00a0?',
        a: 'Non. Ils ouvrent le lien dans le navigateur qu’ils ont déjà, tapent un pseudo, et c’est parti. Aucune app à installer, aucun compte à créer.',
      },
      {
        q: 'J’ai besoin d’un compte Twitch\u00a0?',
        a: 'Seulement si tu veux que ton chat vote. Tu peux lancer une battle sans te connecter\u00a0: dans ce cas, ce sont les joueurs de la room qui votent. Se connecter avec Twitch nous indique sur quelle chaîne lire les votes.',
      },
      {
        q: 'Comment marche le vote du chat Twitch\u00a0?',
        a: 'Pendant le vote, tes viewers tapent 1 ou 2 pour le son qu’ils préfèrent. Chaque compte Twitch a droit à un vote par duel, et revoter déplace ce vote au lieu d’en ajouter un second.',
      },
      {
        q: 'Faut-il un bot dans mon chat\u00a0?',
        a: 'Non. Le chat est lu de façon anonyme\u00a0: pas de compte bot à ajouter, pas de droits de modération à accorder, et aucun moyen pour TuneBoxed de poster des messages à ta place. Il se contente de lire.',
      },
      {
        q: 'Je dois garder l’onglet ouvert\u00a0?',
        a: 'Oui. Les votes du chat sont comptés dans ton onglet d’hôte, donc ils ne s’accumulent que tant qu’il est ouvert. Le fermer en plein vote arrête le comptage jusqu’à ce que tu le rouvres.',
      },
      {
        q: 'Combien de personnes peuvent jouer\u00a0?',
        a: 'Un tableau accueille jusqu’à 16 joueurs qui choisissent des sons. Il n’y a aucune limite au nombre de personnes qui votent dans le chat.',
      },
      {
        q: 'Je peux mettre la battle sur mon stream\u00a0?',
        a: 'Oui. Chaque room a un écran à sa propre adresse qui montre tout\u00a0: les entrées, le combat, les barres de vie, les combos et le décompte des votes en direct. Ouvre-le dans un autre onglet et partage-le comme stream — tu peux révéler les sons et faire avancer les manches depuis cet écran, et les boutons s’effacent quand tu ne bouges plus. Ou colle la même URL dans OBS, Streamlabs ou tout autre outil avec une Browser Source. Aucun logiciel de diffusion n’est nécessaire.',
      },
      {
        q: 'Combien de temps dure une battle\u00a0?',
        a: 'En mode TuneBoxed, les joueurs ont 90 secondes pour choisir par défaut, et chaque son est joué pendant 30 secondes. L’hôte peut modifier les deux dans les réglages de la partie. Classic n’a pas de chrono de sélection — les sons sont choisis avant que l’hôte lance la partie. Un tableau complet à 16 joueurs compte quatre tours, donc prévois entre 15 et 25 minutes environ selon le temps que tu laisses pour voter.',
      },
      {
        q: 'Quelle différence entre Classic et le mode TuneBoxed\u00a0?',
        a: 'Classic est le préréglage pour un tableau. L’hôte choisit une seule vibe pour toute la partie, les joueurs valident un son dans le lobby sans chrono, et ce sont ces sons qui s’affrontent dans le tableau. Le mode TuneBoxed, c’est le jeu en direct\u00a0: une nouvelle vibe aléatoire à chaque manche et un chrono de sélection réglé par l’hôte (90 secondes par défaut). Ça se change dans les réglages de la partie.',
      },
      {
        q: 'D’où viennent les sons\u00a0?',
        a: 'Les joueurs cherchent dans le catalogue musical public d’Apple, et chaque morceau est joué sous forme d’extrait de 30 secondes. Personne n’a besoin d’un abonnement Spotify ou Apple Music.',
      },
      {
        q: 'Je peux utiliser SoundCloud ou YouTube\u00a0?',
        a: 'Oui. Au lieu de chercher, colle un lien SoundCloud ou YouTube\u00a0: c’est comme ça qu’on fait s’affronter un son absent du catalogue Apple. Ces morceaux passent dans les lecteurs de SoundCloud et de YouTube plutôt que sous forme d’extrait, donc le lecteur reste visible pendant le duel et le départ est un peu moins précis, d’une ou deux secondes, surtout si YouTube diffuse d’abord une pub.',
      },
      {
        q: 'C’est gratuit\u00a0?',
        a: 'Oui. Organiser et rejoindre une battle sur le web, c’est gratuit.',
      },
      {
        q: 'Que se passe-t-il si quelqu’un se déconnecte\u00a0?',
        a: 'Sa place est gardée et il peut revenir avec le même lien. S’il ne revient pas, la battle continue sans lui.',
      },
      {
        q: 'C’est la même chose que l’app iOS\u00a0?',
        a: 'Elle utilise les mêmes serveurs. Party sur le web est le même Battle Mode que dans l’app iOS\u00a0: deux manches gagnantes, juge tournant. Bracket est le format pour les streamers. L’app iOS propose aussi un fil musical quotidien que le site n’a pas.',
      },
    ],
    footer:
      'Toujours bloqué\u00a0? Les [règles du jeu](/rules) détaillent une battle étape par étape, et le [guide d’installation pour streamers](/streamers) explique comment la mettre sur ton stream.',
  },

  streamers: {
    title: 'Pour les streamers | TuneBoxed',
    description:
      'Lance une battle TuneBoxed sur Twitch ou TikTok\u00a0: les sons entrent en boxeurs, le chat tape 1 ou 2 pour frapper. Partage l’écran en onglet ou Browser Source.',
    heading: 'Pour les streamers',
    intro: 'Tout ce qu’il te faut pour mettre une battle de sons sur ton stream, et ce à quoi elle a besoin d’accéder… ou pas.',
    setupHeading: 'Installation',
    steps: [
      {
        title: 'Connecte-toi avec Twitch',
        paragraphs: [
          'C’est ce qui nous indique sur quelle chaîne lire les votes, et ça affiche le nom et l’avatar de ta chaîne sur l’écran.',
        ],
      },
      {
        title: 'Crée une room',
        paragraphs: ['Tu obtiens un code à cinq lettres et un lien pour rejoindre. Lis le code à voix haute ou balance le lien dans le chat.'],
      },
      {
        title: 'Mets l’écran sur ton stream',
        paragraphs: [
          'Chaque room a un écran à sa propre adresse, conçu pour être ce que ton public regarde. Chaque duel se joue comme un vrai combat de boxe\u00a0: les entrées, la cloche, le combat, les barres de vie, les combos et le décompte des votes en direct. Ouvre-le dans un autre onglet et gère la battle depuis là — révèle les sons et fais avancer les manches sans revenir à la room.',
          'Pas d’OBS\u00a0? Partage cet onglet comme stream. Tes boutons s’effacent quand tu ne bouges plus, donc ils restent hors champ. Ça marche sur toutes les plateformes, sans rien installer.',
          'Tu as OBS, Streamlabs ou n’importe quel outil avec une Browser Source (source navigateur)\u00a0? Colle la même URL et règle-la en 1920 par 1080. Une Browser Source n’a pas de connexion, donc elle ne peut pas afficher tes boutons. C’est une scène complète, pas une bande transparente, elle n’a donc besoin de rien derrière.',
          'Les sons ne sont pas joués sur l’écran tant que tu n’y envoies pas l’audio. Dans «\u00a0Game settings\u00a0», règle «\u00a0Sound comes from\u00a0» sur «\u00a0Stream board\u00a0», puis touche l’écran une fois pour que le navigateur accepte de jouer le son. C’est aussi là que se trouvent le curseur de volume et la normalisation des sons.',
        ],
      },
      {
        title: 'Dis au chat de taper 1 ou 2',
        paragraphs: [
          'L’écran affiche les deux sons numérotés, avec un décompte en direct. Le chat vote en tapant le chiffre tout seul, et chaque vote est un coup de poing. Le vote s’ouvre quand la cloche sonne, après les deux entrées.',
        ],
      },
    ],
    sections: [
      {
        heading: 'Faire combattre ton chat',
        paragraphs: [
          'Le combat récompense un chat qui se serre les coudes. Trois votes d’affilée pour un son, c’est un combo, six un énorme combo et neuf un méga combo, et l’écran annonce chacun avec la série. Un vote pour l’autre son la casse, donc un chat qui fait des allers-retours offre un vrai pugilat.',
          'Les petites chaînes n’ont pas droit à un combat au ralenti. Quand seule une poignée de votes arrive, chacun frappe plus fort à l’écran\u00a0: avec cinq votes ou moins sur les 15 dernières secondes, un vote vaut un combo complet. L’écran affiche le multiplicateur tant qu’il est actif. Il ne change jamais le résultat, qui revient toujours au son qui a le plus de vrais votes.',
          'Un son qui n’obtient aucun vote, une fois cinq votes enregistrés, est mis K.-O. Si c’est plus serré, ça se joue à la décision.',
        ],
      },
      {
        heading: 'Vérifier l’écran avant de passer en live',
        paragraphs: [
          '[tuneboxed.com/tv/DEMO1?demo=1](/tv/DEMO1?demo=1) lance un combat de démo avec des sons et un chat fictifs, pour que tu puisses le dimensionner et le placer sans avoir de battle en cours. N’importe quel code de room marche avec `?demo=1` à la fin.',
          'Le ring est en 3D et tourne dans n’importe quel navigateur récent, y compris les sources navigateur d’OBS et de Streamlabs sous Windows et Mac. Si le ring reste vide dans OBS, vérifie que l’accélération matérielle de la source navigateur est activée dans Paramètres, Avancé.',
        ],
      },
      {
        heading: 'Ce que ça peut faire (ou pas) sur ta chaîne',
        paragraphs: [
          'Le chat est lu de façon anonyme, comme le lit le navigateur de n’importe quel viewer. Aucun compte bot ne rejoint ton chat, tu n’accordes aucun droit de modération ou de chat, et TuneBoxed n’a aucun moyen de poster un message à ta place. Lire, c’est la seule chose qu’il fait.',
          'La contrepartie de l’absence de serveur, c’est que le comptage se fait dans ton onglet d’hôte. Les votes ne s’accumulent que tant que cet onglet est ouvert, alors garde-le ouvert pendant toute la battle.',
        ],
      },
      {
        heading: 'Pseudos et titres des sons',
        paragraphs: [
          'Les pseudos, ainsi que les titres venant de SoundCloud ou YouTube, sont bloqués s’ils contiennent des insultes discriminatoires. Les gros mots ordinaires sont autorisés. Les morceaux du catalogue Apple Music ne sont pas refiltrés, car ces titres sont déjà en vente sur une plateforme.',
          'Les gagnants ne sont publiés sur le [tableau public des gagnants](/winners) que si tu choisis de les publier, et tu peux publier le son gagnant sans le nom du gagnant.',
        ],
      },
      {
        heading: 'TikTok et autres plateformes',
        paragraphs: [
          'La battle elle-même marche partout où tu peux partager un lien et un onglet en partage d’écran, donc TikTok, Kick, YouTube et Discord, aucun souci. Le vote du chat est réservé à Twitch pour l’instant, car il repose sur la lecture du chat Twitch. Partout ailleurs, ce sont les joueurs de la room qui votent, comme quand personne ne streame.',
        ],
      },
    ],
    footer: '[Lance une battle](/battle) ou lis les [règles du jeu](/rules).',
  },

  about: {
    title: 'À propos | TuneBoxed',
    description:
      'TuneBoxed est un jeu musical\u00a0: des battles de sons en combats de boxe 3D dans le navigateur, où chaque vote est un coup, et un fil musical quotidien sur iOS.',
    heading: 'À propos de TuneBoxed',
    intro: 'Un jeu musical sur le seul sujet qui divise toutes les bandes de potes\u00a0: qui a les meilleurs goûts.',
    battlesHeading: 'Des battles de sons, en combats de boxe',
    battles: [
      'Quelqu’un crée une room, les autres la rejoignent depuis un navigateur avec un code, et chaque joueur choisit un son. Puis deux sons montent sur le ring. Chacun est un boxeur cartoon en forme de note de musique qui entre sur son propre morceau, et dès que la cloche sonne, chaque vote porte un coup. Trois d’affilée, c’est un combo. Zéro vote pour un son, et il finit au tapis. Le tableau continue jusqu’à ce qu’il ne reste qu’un seul son debout.',
      'Un sondage te dit qui gagne. Un combat le fait ressentir à tout le monde. Chacun habille son boxeur au vestiaire, le reste de la room forme le public, et même un petit chat a droit à un vrai combat, car chaque vote frappe plus fort à l’écran quand il y en a moins.',
      'C’est fait pour être regardé ensemble. Les sons sont synchronisés pour que tout le monde entende la même chose au même moment, et chaque room a un écran que tu peux afficher sur une télé, un vidéoprojecteur ou un stream. Si tu es sur Twitch, le vote peut se faire dans le chat déjà ouvert plutôt que sur un second écran.',
    ],
    iosHeading: 'L’app iOS',
    ios: 'TuneBoxed est né sur iPhone et y vit toujours. Chaque jour apporte un nouveau genre, tu postes le son qui lui correspond le mieux, et la communauté vote. Il y a aussi des battles, dont Bar for Bar, ainsi que des classements et des mises en relation avec les gens qui postent les mêmes choses que toi.',
    whoHeading: 'Qui est derrière',
    who: 'TuneBoxed est développé par Aura Brand LLC.',
    footer: '[Lance une battle](/battle), lis les [règles du jeu](/rules) ou découvre le [tableau des gagnants](/winners).',
  },

  winners: {
    title: 'Gagnants | TuneBoxed',
    description: 'Les sons qui ont remporté un tableau TuneBoxed, publiés par les hôtes qui ont organisé les battles. Découvre les champions de la communauté.',
    heading: 'Gagnants',
    intro: 'Les sons qui sont allés au bout d’un tableau entier. Les hôtes choisissent si une battle apparaît ici.',
    failed: 'Impossible de charger le tableau des gagnants pour le moment. Réessaie dans un instant.',
    loading: 'Chargement du tableau…',
    empty: 'Aucun gagnant publié pour l’instant. Remporte un tableau et tu pourras afficher ton son ici. [Lance une battle](/battle).',
    pickedBy: 'choisi par {name}',
    room: 'Room de {name}',
    players: '{count} joueurs',
    footer: 'Lis les [règles du jeu](/rules) ou [lance une battle](/battle).',
  },
};

export default fr;
