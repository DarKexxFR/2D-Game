# Last Pulse

Jeu de survie 2D en vagues (style _Vampire Survivors_), style néon / cyber, en JavaScript pur (modules ES),
rendu sur `<canvas>`. Le jeu n'a aucune dépendance : npm ne sert qu'aux outils (Prettier, TypeScript pour
vérifier les types, Playwright pour les tests).

## Jouer

- **En ligne** : https://last-pulse.com (hébergé chez IONOS, voir [`HEBERGEMENT.md`](HEBERGEMENT.md)).
  L'ancienne adresse https://darkexxfr.github.io/2D-Game/Survivor/ reste en place et transfère la progression.
- **En local** : les modules ES demandent un petit serveur (ouvrir `index.html` en double-cliquant ne marche pas).

```bash
npm start   # sert Survivor/ sur http://localhost:8000
```

## Contrôles

| Touche      | Action                             |
| ----------- | ---------------------------------- |
| Souris      | Viser                              |
| ZQSD / WASD | Se déplacer                        |
| Espace      | Dash                               |
| R           | Compétence du héros                |
| E           | Ouvrir la boîte mystère            |
| T           | Tir automatique (actif par défaut) |
| F           | Lancer un sort (duel)              |
| P / Échap   | Pause                              |
| 1 / 2 / 3   | Choisir une amélioration           |

Toutes les touches se changent dans les **Options**. **Sur mobile** : joystick sur la moitié gauche de l'écran,
boutons DASH et compétence à droite, tir automatique ; portrait et paysage sont jouables.

**À la manette** (Xbox, PlayStation, Switch Pro… sur PC comme sur mobile, branchée ou en Bluetooth) :

| Bouton (Xbox)        | Action                                        |
| -------------------- | --------------------------------------------- |
| Stick gauche / croix | Se déplacer                                   |
| Stick droit          | Viser (tir automatique coupé)                 |
| A (ou RB / RT)       | Dash                                          |
| X (ou LB / LT)       | Compétence du héros                           |
| Y                    | Ouvrir la boîte mystère                       |
| B                    | Lancer un sort (duel) ; retour dans les menus |
| View                 | Tir automatique                               |
| Menu (Start)         | Pause                                         |

Tous les menus se parcourent à la croix ou au stick (A valide, B revient). Une manette par joueur : la première
branchée est le joueur 1, la suivante le joueur 2 en duel sur un écran. Branchement annoncé, pause automatique si
la manette se débranche en pleine partie, vibrations et activation dans les **Options** (carte « Manette »).

## Contenu du jeu

**Partie**

- **40 vagues, 7 biomes** : Cité néon, Désert rouge, Toundra, Jungle toxique, Station orbitale (6 vagues
  chacun), puis **Faille quantique** (31 à 35) et **Noyau stellaire** (36 à 40) ; au-delà, les biomes reviennent
  en boucle. Chacun a ses ennemis : 20 types (porte-bouclier, essaim, soigneur, aimant, spores, téléporteurs,
  **Déphaseur** qui devient intouchable par moments, **Réplicateur** qui se copie, **Fusionneurs** qui s'unissent
  en un plus fort, **Nova** qui charge puis explose...). Élites dès la vague 8, difficulté qui devient
  exponentielle après la vague 10 (réglée pour qu'un très bon build tienne jusqu'à la vague 40).
- **Élites à affixes** (`src/data/eliteAffixes.js`) : chaque élite tire 1 affixe (2 dès la vague 20, 3 dès la
  vague 32) parmi 8 : **Rapide**, **Régénérant** (se soigne s'il n'est plus touché), **Blindé** (bouclier qui se
  recharge), **Explosif** (zone annoncée à sa mort), **Givrant** (aura qui ralentit), **Invocateur** (renforts
  sans or), **Mortier** (couronne de tirs) et **Instable** (se téléporte près du joueur). Couleurs des affixes
  autour de l'élite, noms au-dessus quand il est proche ; +25 % de butin par affixe.
- **Boss** à attaques annoncées (zones, lasers, ondes de choc) et phase de furie : Roi Slime, Titan de l'orage,
  Sentinelle prismatique, Kraken, Jumeaux de feu et de glace, Colosse de givre, Faucheur du vide... Pendant un
  boss l'arène se resserre et les petits ennemis disparaissent ; les boss ne peuvent pas être repoussés.
  Un boss vaincu lâche un coffre d'augmentation.
- **Boss des vagues tardives** : **Ver des sables** (vague 17 : anneaux à briser un par un, plongée sous terre,
  éruption sous le joueur, sables mouvants), **Mère-Ruche** (vague 19 : fleurs toxiques dont le poison s'étend
  et qui lui donnent une carapace, pollen à tête chercheuse), **Chronophage** (vague 23 : bulles où les tirs
  ralentissent, cadran, pendule, retour 3 s en arrière, il rembobine sa vie si on ne frappe pas assez fort),
  **Hacker** (vague 29 : commandes inversées, pare-feu à traverser au dash, zones qui coupent le tir, clones
  holographiques en furie) et le **Cœur du Pulse** (vague 30 : attaques en rythme sur ses battements, trois
  phases, l'arène se resserre à chaque phase).
- **Boss de la fin** : **Forgeronne stellaire** (vague 32 : enclumes, drones soudés en colosse, étincelles),
  **Le Reflet** (vague 35 : copie les dashs et les armes d'appoint du joueur, en miroir), **Tisseuse du vide**
  (vague 37 : ancres reliées par des fils laser, une cage qui laisse toujours une sortie, une ancre détruite
  l'étourdit) et le boss final **L'Architecte** (vague 40 : quatre phases qui reprennent les attaques des boss
  précédents, l'arène se resserre à chaque phase).
- **Endless Pulse** : vaincre l'Architecte lance l'**Endless Pulse** sans arrêter la partie (une simple
  annonce) : chaque nouvelle vague (« pulsation ») ajoute une mutation aux
  ennemis (blindage, rage, hâte, nuée, élites, qui se cumulent) et augmente l'XP et l'or gagnés. Classement
  Endless à part et succès dédiés.
- **Armes d'appoint** : jusqu'à 3 armes en plus de l'arme équipée, trouvées dans les cartes « Arme » (missiles
  chercheurs, mines à plasma, foudre céleste, onde pulsée, faisceau rotatif, fouet laser). Chacune a 5 niveaux et
  une évolution (niveau 5 + carte partenaire : Essaim de missiles, Champ nucléaire, Jugement, Écho sismique,
  Prisme, Fouet vampire). **Fusion** : deux armes au niveau 5 se combinent avec une carte « Fusion » en une seule
  arme plus forte qui garde les deux effets et libère un emplacement (Frappe orbitale, Tapis sismique,
  Lame-prisme, Bombes à fragmentation, Arc Tesla, Cyclone). Le panneau en jeu les montre avec leur niveau.
- **Bestiaire** : la page [`bestiaire.html`](Survivor/bestiaire.html), façon wiki, a une fiche par ennemi et boss
  (53 fiches : capacités, statistiques, où le trouver, astuce, nombre éliminés). Une fiche se débloque en
  éliminant l'ennemi en jeu ; des succès récompensent 10, 25 et toutes les fiches.
- **Pouvoirs** à chaque niveau : **10 emplacements** au plus, chaque pouvoir monte jusqu'au niveau 5 (3 pour
  Berserker et Exécution, 4 pour Multi-Tir) et chaque niveau compte. Emplacements pleins = seules les cartes des
  pouvoirs possédés reviennent ; tout au maximum = cartes de secours (Réparation, Butin).
- **Fusions de pouvoirs** (14, `src/data/powerFusions.js`) : deux pouvoirs montés au niveau 3 se fondent en un
  seul emplacement avec un bonus (Prédateur, Colosse, Comète, Pluie d'or, Onde de choc, Éclats de givre, Œil du
  faucon, Rafale, Forteresse, Avatar solaire, Orage vivant, Soif de guerre, Couperet, Constellation). Ils gardent
  leur niveau et montent encore ; les évolutions de pouvoirs fondent aussi leurs deux pouvoirs. La pause rappelle
  les « fusions à portée » avec leur avancement ; succès Alchimiste et Grand alchimiste. Pouvoirs dont Givre,
  Ricochet, Bouclier d'énergie, Dash explosif, Arc électrique, Pulsar, Surtension ; **évolutions** (armes et compétences, dont Zéro absolu et Tempête stellaire), **cartes corrompues** (gros bonus
  contre un malus), **sanctuaires maudits** (défi à tenir 5 s pour une carte rare), **événements de carte**
  (astéroïdes, pluie acide, trou noir, pluie d'étoiles), boîte mystère, Voleur doré.
- **Anomalies de biome** : le terrain change avec le biome, pendant toutes ses vagues. Toundra de glace :
  plaques de verglas (vitesse +30 % mais le vaisseau glisse). Station orbitale : tourelles neutres à pirater
  en restant 3 s à côté (elles tirent ensuite 15 s sur les ennemis). Faille quantique : un portail dans chaque
  coin, qui envoie au coin opposé. Pendant un boss, les anomalies se replacent dans l'arène.
- **Marchand Noir** : apparaît parfois à la place d'un sanctuaire maudit (dès la vague 5). Pas d'or : il
  échange une carte déjà prise (ses effets sont retirés) ou 20 % des PV max contre une carte légendaire ou
  corrompue garantie. Une seule affaire, puis il disparaît.
- **Pause** : le build complet de la partie (armes et leur niveau, évolutions, chaque pouvoir avec son
  icône à la couleur de sa rareté, son niveau en pastilles et son effet, emplacements libres). Les fenêtres de partie (pause, choix, revivre,
  fin) ont un style néon commun.
- **Tirs alliés lisibles** : un curseur dans les Options (20 à 100 %) rend les tirs du joueur plus transparents ;
  tirs ennemis et attaques de boss restent à 100 %.
- **Accessibilité** (Options) : moins de flashs (flashs atténués, sans aberration), secousses de l'écran de 0 à
  100 %, filtres pour les daltoniens (protanopie, deutéranopie, tritanopie) et contour blanc des tirs ennemis.
- **Renaissance** : Seconde chance, Phénix ou pub déclenchent une onde de choc autour du vaisseau.
- **Fin de partie** : statistiques détaillées, build en icônes, **ralenti de la mort** (« REVOIR MA MORT », avec « TUÉ PAR » et REJOUER sans attendre la fin)
  et **carte de score à partager** (image 1080×1350 avec vague, build et coupable, à partager depuis le
  téléphone, copier pour Discord ou télécharger).

**Modes**

- Survie en **Facile / Normal / Cauchemar** (Cauchemar débloqué à la vague 10, classement à part).
- **Ascension** (`src/data/ascension.js`) : atteindre la vague 20 en Cauchemar ouvre le palier I, la vague 20 au
  palier N ouvre le palier N+1, jusqu'à X. Les paliers se cumulent (plus d'ennemis, élites avec un affixe de plus,
  soins réduits, boss plus résistants...) et chacun donne +12 % d'XP et d'or. Sélecteur sous JOUER quand
  Cauchemar est choisi ; scores dans le classement Cauchemar ; 3 succès.
- **Défi du jour** (même partie pour tout le monde), **Boss Rush**.
- **Défi entre amis** (depuis l'écran du Défi du jour) : un code de 6 caractères donne la même partie à tous
  (héros, arme, modificateur et hasard imposés) ; le lien partagé (`#defi=CODE`) emporte le score à battre et
  l'écran de fin dit si on l'a battu. Hors classements, sans serveur ; succès Rival et Inarrêtable.
- **Duel 1 contre 1** : sur un écran (écran scindé) ou en ligne (code de salon, connexion directe WebRTC).
  Les éliminations envoient des ennemis et des sorts à l'adversaire ; le gagnant empoche l'XP et l'or des deux
  parties. **Classement ELO** pour les joueurs connectés, avec des **rangs** visibles (Bronze, Argent, Or, Diamant,
  Prédateur) sur l'accueil, l'écran Duel, face à l'adversaire et dans le classement.
- **Coop en ligne, de 2 à 4 joueurs** : un salon avec code, la même partie de survie pour toute l'équipe
  (mêmes vagues, ennemis et boss). La carte, l'arène des boss et les ennemis grandissent avec le nombre de
  joueurs ; l'XP des gemmes est partagée ; un joueur à terre est relevé par un coéquipier qui reste à côté de
  lui ; la partie s'arrête quand toute l'équipe est à terre, et chacun empoche l'XP et l'or de la partie
  (hors classements). Voir [Coop en ligne](#coop-en-ligne) plus bas.
- **Amis** : ajout par pseudo ou code ami, présence en ligne et défi direct en duel classé.

**Progression**

- **Équipement** en 5 emplacements (héros, familier, arme, armure, module), raretés commun → légendaire puis
  **mythique** (coffre mythique), niveaux, prestige ★1 à ★5, effets ★3, panoplies, synergies familier + arme,
  3 équipements enregistrés, offre du jour en boutique. **Forge** : 3 objets en double d'une rareté + de l'or
  donnent un objet de la rareté au-dessus (jusqu'au légendaire). **Démantèlement** : un doublon légendaire = des
  Éclats de Pulse, qui relancent (au hasard) ou ciblent (au choix) les 2 **attributs de Pulse** d'un objet mythique.
- **Synergies familier + arme** : une par familier (8), et chaque arme a au moins un familier partenaire (Givre
  brisé, Souffle ardent, Moissonneuse d'âmes, Tir de barrage, Attraction fatale, Courant vital, Rempart offensif,
  Cendres ardentes).
- **Cœur Cybernétique** (écran Talents, débloqué au niveau de compte 20 ou après la vague 30) : 4 branches de 3
  passifs achetés une fois avec de l'or, au plus 3 actifs à la fois (ex. tir manuel +25 % de dégâts, arme
  d'appoint au départ contre -20 % d'or, sanctuaires maudits tenus en 3 s).
- **Myriade**, héroïne invocatrice (`src/systems/swarm.js`) : un essaim de drones l'escorte (2 au départ, un de
  plus toutes les 60 éliminations, 6 au plus) et fonce sur les ennemis proches. Compétence **Déferlante** : 10
  missiles à tête chercheuse et l'essaim en frénésie. Effet ★3 Couvée, Signature Esprit de ruche, Éveil Reine de
  la ruche et 3 épreuves.
- **Profil du joueur** (toucher le niveau du compte sur l'accueil, `#modal=profil`) : records (vague, niveau,
  combo, Cauchemar, Ascension, Endless, Boss Rush), carrière (parties, temps de jeu, éliminations, boss, élites,
  coffres), collection (succès, bestiaire, héros, armes) et favoris (héros et arme les plus maîtrisés, ennemi le
  plus éliminé).
- **Maîtrise des héros et des armes** (bouton MAÎTRISE de l'accueil) : chaque partie terminée (sauf duel) donne
  de l'XP de maîtrise au héros joué et à l'arme équipée. 10 niveaux par héros (+1 % de dégâts par niveau et de
  l'or) avec trois paliers : **Signature** (niveau 3, passif propre au héros), **Éveil** (niveau 6, variante de sa
  compétence, activable ou non : Onde jumelle, Clones explosifs, Faille sismique, Comète, Bordée, Tourelles lourdes,
  Faim du vide, Jugement final, Reine de la ruche) et **Maître** (niveau 10, titre et traînée exclusive Lauriers). 3 **épreuves** par
  héros (27 en tout : vague, boss, éliminations, compétences, niveau, Cauchemar) rapportent de l'XP en plus. 5 rangs
  par arme (+2 % de dégâts par rang). Bonus jamais appliqués en défi du jour ni en défi entre amis ; 7 succès dédiés.
- **Événements du week-end** : chaque samedi et dimanche (heure locale), un bonus de récompenses qui change
  chaque semaine (Ruée vers l'or, Week-end d'entraînement, Week-end de saison, Grand week-end), annoncé sur
  l'accueil. Il ne touche que l'or et l'XP du compte et de saison, jamais le score.
- Talents, succès avec récompenses, **quêtes hebdomadaires**, **série de connexion** sur 7 jours, **skins** du
  vaisseau (forme, couleurs, traînée), tutoriel de première partie.
- **Saison mensuelle** et son **passe gratuit** : 30 paliers (or, coffres jusqu'au mythique, une traînée et une
  coque exclusives par saison) gagnés avec l'XP de saison (parties terminées, première partie du jour, quêtes).
  Une saison = un mois, avec un thème et son classement remis à zéro le 1er ; les récompenses oubliées sont
  données d'office au changement de mois.
- **Nouveautés** : après une mise à jour, une fenêtre présente les nouvelles fonctionnalités au retour du
  joueur (à revoir dans les Options).
- **Compte facultatif** (Google, Discord ou code par e-mail) pour retrouver sa progression sur tous ses appareils.

**Application**

- **Référencement** (moteurs de recherche et IA) : phrase de présentation dans le HTML de l'accueil (lisible
  sans JavaScript, affichée pendant le chargement), données structurées schema.org `VideoGame`, résumé
  [`llms.txt`](Survivor/llms.txt), `robots.txt` et `sitemap.xml`. Pages de contenu en HTML statique, générées
  depuis les données du jeu par `npm run pages` : [guide du jeu](Survivor/guide.html),
  [guide des armes](Survivor/guide-armes.html), [guide des boss](Survivor/guide-boss.html),
  [nouveautés](Survivor/nouveautes.html), [installation](Survivor/installer.html) et une présentation en anglais
  ([`en/`](Survivor/en/index.html), balises `hreflang`). Liens « Guide » et « Nouveautés » en bas de l'accueil.
- **Musique** : une piste par biome (synthwave pour la Cité néon, gamme orientale pour le Désert rouge, cloches
  aériennes pour la Toundra, percussions tribales pour la Jungle, arpèges spatiaux pour la Station, rythme déphasé
  pour la Faille quantique, nappes immenses pour le Noyau stellaire), une pour les boss (dès l'alerte), une pour le
  Cœur du Pulse (battements de cœur), une pour l'Architecte et une pour l'Endless Pulse. Composées en
  données et synthétisées en direct (Web Audio) : aucun fichier à télécharger, enchaînements en fondu calés sur
  le temps, volume baissé en pause. Les pistes de l'accueil restent des fichiers. Volume et coupure dans les Options.
- **Reprendre une partie** : quitter depuis la pause, fermer l'onglet ou mettre le téléphone en veille sauvegarde
  la partie en cours sur l'appareil (et toutes les 15 secondes de jeu) ; le bouton **REPRENDRE** de l'accueil la
  recharge telle quelle, en pause (ennemis, boss, build, choix d'amélioration en attente compris). Une mort
  efface la sauvegarde ; « Abandonner » (pause ou accueil) la jette. Pas en duel.
- **Rendu néon** façon arcade : grille du sol qui ondule sous les explosions et s'enroule vers le trou noir,
  s'assombrit pendant l'annonce d'une attaque de boss et bat au rythme du Cœur du Pulse ; halo lumineux sur tout
  ce qui brille, tirs alliés en fusion additive (les croisements tirent vers le blanc), étincelles qui filent puis
  ralentissent, ennemis qui blanchissent et grossissent sous l'impact, vaisseau étiré pendant le dash, tirs ennemis
  cerclés de sombre pour rester lisibles, aberration chromatique aux gros chocs, vignette et lignes d'écran. Chaque
  effet se coupe dans les Options (« Effets visuels ») ; la qualité basse les coupe tous, et le halo se coupe tout
  seul sur un appareil trop lent. La qualité **AUTO** (par défaut) mesure la fluidité pendant la partie : elle
  baisse d'un cran quand l'appareil passe sous 45 images/s et remonte quand tout redevient fluide (sans se
  tromper sur un navigateur bridé à 30 images/s). Tous les modèles sont dessinés en code et animés : les 8 vaisseaux de héros et
  les 17 coques de skin en plans détaillés, chacun des 20 boss avec ses propres pièces (glace en orbite, arcs
  électriques, cadran d'horloge, toile, plan de l'Architecte...) qui s'allument avant une attaque, chaque ennemi
  avec un détail animé (ailes, rotor, mèche, dard...) plafonné à 80 par image, et chaque familier. Illustrations
  dans les fiches d'équipement et du bestiaire.
- **Écran de chargement** au lancement : barre de progression (fichiers du jeu, polices, images, compte en
  ligne), l'accueil n'apparaît qu'une fois tout prêt ; en cas de coupure, un bouton « RÉESSAYER ».
- **Installable** sans boutique d'applications (PWA) : icône sur l'écran d'accueil, plein écran, jouable hors
  connexion, 500 or offerts à la première ouverture depuis l'icône (bouton « Installer » de l'accueil, marche à
  suivre sur iPhone).
- **Statistiques anonymes** (désactivables dans les Options) : nombre de joueurs, temps passé, parties, sur
  la page [`stats.html`](Survivor/stats.html) réservée aux administrateurs. Mise en place :
  [`supabase/STATISTIQUES.md`](supabase/STATISTIQUES.md).
- **Journal de diagnostic** : le jeu note ce qui se passe (écrans, vague, boss, erreurs, images lentes) ; une
  erreur ou un gel part en rapport anonyme vers la partie « Erreurs du jeu » de `stats.html` (pile d'appels, état
  de la partie, dernières actions, appareil, version). Le joueur peut aussi copier son journal dans les Options.
- **Notifications** facultatives : série de connexion en danger, nouvelles quêtes du lundi, demandes d'ami,
  rappels après une absence. Thèmes réglables dans les Options. Mise en place :
  [`supabase/NOTIFICATIONS.md`](supabase/NOTIFICATIONS.md).

## Coop en ligne

Accueil → **COOP** → **CRÉER UN SALON** : un code de 4 caractères s'affiche, les amis le tapent dans
**REJOINDRE** (3 invités au plus). L'hôte lance la partie dès qu'un coéquipier est connecté.

- **Qui fait quoi** : l'hôte fait tourner toute la partie (`systems/party.js`) ; chaque invité envoie ses
  commandes (direction, visée, dash, compétence) et dessine l'état reçu (`systems/coopSync.js`). Son propre
  vaisseau est prédit pour rester réactif malgré la latence. Connexion directe WebRTC entre l'hôte et chaque
  invité, relais par Supabase Realtime si elle échoue (`services/coopNet.js`).
- **Chacun son vaisseau** : héros, arme, familier, équipement, talents, Cœur Cybernétique et skin du compte de
  chaque joueur. Les cartes d'amélioration se choisissent chez soi ; la partie attend (15 s au plus).
- **Équipe** : chaque ennemi poursuit le joueur le plus proche ; zones et tirs ennemis touchent tout le monde.
  Panneau de l'équipe en haut à droite, flèches vers les coéquipiers hors de l'écran.
- **Selon le nombre de joueurs** (`COOP.scaling` dans `config.js`) : carte +25 % et arène des boss +20 % par
  joueur en plus ; ennemis plus résistants, plus nombreux et plus fréquents.
- **Pas de** pause, boîte mystère, sanctuaire maudit, Marchand Noir, pub « revivre » ni sauvegarde de la partie
  en coop. Rien à changer côté Supabase (même Realtime que le duel).

## Développement

```bash
npm install
npm run lint         # Prettier (largeur 110) + vérification de syntaxe
npm run format       # corrige le formatage
npm run typecheck    # types vérifiés par TypeScript sur le JavaScript (JSDoc + checkJs)
npm run pages        # régénère les guides, nouveautés, installation et page anglaise (après un changement de données)
npx playwright test  # tests de bout en bout, PC et mobile (Pixel 7)
```

Le jeu reste en JavaScript sans compilation : TypeScript ne fait que vérifier les types écrits en commentaires
JSDoc (`jsconfig.json`). Chromium doit être disponible pour Playwright (`npx playwright install chromium`).

**GitHub Actions** : [`tests.yml`](.github/workflows/tests.yml) lance lint, typecheck et tous les tests sur
chaque PR ; [`deploy.yml`](.github/workflows/deploy.yml) envoie `Survivor/` chez IONOS (SFTP) à chaque push
sur `main`. En cas d'échec, le rapport Playwright (captures, traces) est dans l'onglet **Actions** → le run →
**Artifacts**.

Les règles du projet et les pièges connus sont dans [`CLAUDE.md`](CLAUDE.md).

## Services en ligne (Supabase)

Classements mondiaux (Normal, saison, Cauchemar, Endless, défi du jour, duel ELO), comptes, sauvegarde, amis,
salons de duel et statistiques passent par [Supabase](https://supabase.com). Sans Supabase, le jeu fonctionne avec le classement local.

- Schéma complet (tables, vues, RPC, règles anti-spam) : [`supabase/schema.sql`](supabase/schema.sql), à
  exécuter dans **SQL Editor** après chaque changement.
- Connexion Google / Discord / e-mail : [`supabase/CONNEXION.md`](supabase/CONNEXION.md).
- Notifications (clés VAPID, fonction Edge `send-push`, envoi planifié) :
  [`supabase/NOTIFICATIONS.md`](supabase/NOTIFICATIONS.md).
- Statistiques des joueurs (compte administrateur, page `stats.html`) :
  [`supabase/STATISTIQUES.md`](supabase/STATISTIQUES.md).
- Seule la clé publique `sb_publishable_…` va dans `Survivor/src/config.js`, jamais une clé secrète.

Publicités récompensées (revivre, coffre bonus) : démo interne pour l'instant, AdSense en préparation
(voir [`PUBS.md`](PUBS.md)).

## Structure

```
Survivor/
├── index.html            # Structure HTML
├── manifest.webmanifest  # Application installable : nom, icônes, raccourcis
├── sw.js                 # Service worker : jeu hors connexion et notifications
├── legal.html            # CGU et confidentialité
├── bestiaire.html        # Bestiaire (wiki des ennemis, script src/bestiary/page.js)
├── llms.txt              # Résumé du jeu pour les IA (référencement)
├── guide*.html, nouveautes.html, installer.html, en/ # Pages de contenu générées par `npm run pages` (src/site/)
├── robots.txt, sitemap.xml # Référencement : pages à explorer (stats.html exclue)
├── stats.html            # Statistiques des joueurs (administrateurs, voir supabase/STATISTIQUES.md)
├── assets/               # Logo, icônes, musiques
├── css/                  # Un fichier par écran (base, hud, menus, home, inventory, versus...)
└── src/
    ├── boot.js           # Écran de chargement (avant les modules), puis main.js prend le relais
    ├── main.js           # Point d'entrée : cycle de vie d'une partie et boucle à 60 ticks/s
    ├── config.js         # Constantes et équilibrage
    ├── core/             # État global, canvas, entrées, bus d'événements
    ├── data/             # Données pures : ennemis, objets, améliorations, biomes, succès, quêtes, icônes
    ├── systems/          # Logique par tick : joueur, ennemis, combat, boss, duel, coop, événements...
    │   └── bosses/       # Un fichier par boss récent (+ kit.js : outils communs à tous les boss)
    ├── render/           # Dessin sur le canvas (sprites néon en cache, grille, effets d'écran, ralenti de la mort, carte de score)
    ├── ui/               # Menus DOM (un écran visible à la fois, adresse #modal=... par écran)
    ├── services/         # Sauvegarde, compte, Supabase, duel et coop en ligne, amis, saison, statistiques, diagnostic, sons et musique, pubs
    ├── stats/            # Page des statistiques (tableau de bord, graphiques)
    └── utils/            # Maths, grille spatiale
design/icons/             # Icônes du jeu exportées de Figma (SVG, grille 24), converties par `npm run icons`
tests/                    # Tests Playwright (un fichier *.spec.js par fonctionnalité)
supabase/                 # Schéma, guides (connexion, notifications, statistiques), fonction d'envoi des notifications
```

### Ajouter du contenu

- **Un ennemi** : une entrée **en fin** de `ENEMY_TYPES` (le duel en ligne repère les types par leur rang),
  puis dans une table d'apparition ou un biome (`src/data/enemies.js`, `src/data/biomes.js`), son comportement
  dans `MOB_BEHAVIORS` (`src/systems/enemies.js`, par exemple `src/systems/riftFoes.js`), son apparence dans
  `src/render/enemyLooks.js` et sa fiche dans `src/data/bestiary.js`.
- **Un biome** : une entrée dans `BIOMES` (`src/data/biomes.js`, vagues `from` / `to`).
- **Un boss** : son fichier dans `src/systems/bosses/` (outils dans `kit.js`), une entrée dans `index.js`,
  dans `ENEMY_TYPES` (en fin), `ENEMY_NAMES`, `BOSS_WAVES` (ou `FINALE_WAVES` pour les vagues 31 à 40) et
  `BOSS_RUSH` (`src/data/enemies.js`), ses réglages dans `src/data/bosses.js`, son sprite dans
  `src/render/bossShapes.js` ou `src/render/finaleShapes.js`, son succès
  (`kill_<type>`) et ses tests.
- **Une arme d'appoint** : une entrée dans `SIDE_WEAPONS` (`src/data/sideWeapons.js` : 5 niveaux, évolution)
  et son comportement dans `BEHAVIORS` (`src/systems/sideWeapons.js`) ; la carte et l'évolution se créent seules.
- **Une fusion d'armes** : une entrée dans `SIDE_FUSIONS` (`src/data/sideWeapons.js`, deux armes `parts`) et son
  effet combiné dans `src/systems/sideWeapons.js` ; la carte « Fusion » se crée seule.
- **Une fiche du bestiaire** : obligatoire pour chaque nouvel ennemi (`src/data/bestiary.js`, vérifié par
  `tests/bestiary.spec.js`).
- **Après un changement d'armes, de boss ou du changelog** : `npm run pages` (sinon `tests/site-pages.spec.js`
  échoue) ; une nouvelle page = une entrée dans `buildPages` de `src/site/pages.js` et dans `sitemap.xml`.
- **Un pouvoir** : un objet `{ name, rarity, icon, desc, max?, canApply?, apply }` dans `UPGRADES`
  (`src/data/upgrades.js`) ; `apply` donne **un niveau**, `max` vaut `POWER_RULES.maxLevel` par défaut, les
  emplacements sont gérés seuls (effets en combat dans `src/systems/cardEffects.js`, réglages dans `src/data/cardEffects.js`).
- **Une icône** : la dessiner dans le fichier Figma « Last Pulse — Icônes » (composant 24 × 24, trait 2), l'exporter
  en SVG sous `design/icons/<nom>.svg`, lancer `npm run icons`, puis l'utiliser par son nom (`<i data-icon="nom">`
  ou `icon("nom")`). Marche à suivre : [`design/icons/README.md`](design/icons/README.md).
- **Une mise à jour** : une entrée en tête de `CHANGELOG` (`src/data/changelog.js`, `id` nouveau) pour la
  fenêtre « Nouveautés ».
- **Un objet** : `src/data/items.js` (effets ★3 et panoplies dans `src/data/perks.js`).
- **Une mutation Endless Pulse** : une entrée dans `PULSE_MUTATORS` (`src/data/endless.js`).
- **Une saison** : les thèmes tournent tout seuls (`SEASON_THEMES` dans `src/data/season.js`, avec leur coque
  et leur traînée exclusives `season: true` dans `src/data/skins.js`) ; paliers dans `tierReward`.
- **Une musique** : une entrée dans `SONGS` (`src/data/music.js` : tempo, gamme, accords, motifs de 16 pas,
  sons), et une règle dans `musicThemeFor` (`src/services/audio.js`) si elle accompagne un nouveau moment.
- **Équilibrage** : `src/config.js` et `src/data/`, jamais en dur dans la logique.
