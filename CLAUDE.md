# CLAUDE.md — Last Pulse

Mémo pour Claude (et tout contributeur) : comment le projet est organisé, les règles à
respecter et les pièges déjà rencontrés. À lire avant toute modification, à tenir à jour
quand une règle change.

## Le projet

**Last Pulse** : jeu de survie 2D en vagues (style _Vampire Survivors_), style néon / cyber,
en JavaScript pur (modules ES), rendu sur `<canvas>`. Aucune dépendance côté jeu ; npm ne
sert qu'aux outils (Prettier, Playwright).

- En ligne (GitHub Pages) : https://darkexxfr.github.io/2D-Game/Survivor/
- Déménagement en cours vers **https://last-pulse.com**, hébergé chez **IONOS** (envoi SFTP par
  `.github/workflows/deploy.yml` après des tests verts sur `main`, cache réglé dans `Survivor/.htaccess`) : voir
  `HEBERGEMENT.md`. L'ancienne adresse devient une passerelle (`src/transfer.js`, activée par
  `REDIRECT_ENABLED`) qui emporte la progression du navigateur. **Ne jamais** mettre le domaine
  personnalisé dans les réglages GitHub Pages : GitHub redirigerait avant le transfert.
- Le dossier du jeu s'appelle encore `Survivor/` (ancien nom) : **ne pas le renommer**,
  l'URL GitHub Pages en dépend.
- Langue : interface, commentaires, messages de commit, titres et descriptions de PR en
  **français**. Le propriétaire (DarKexxFR) échange en français.

## Commandes

```bash
npm start            # sert le jeu sur http://localhost:8000 (python3 http.server)
npm run lint         # Prettier (largeur 110) + vérification de syntaxe (scripts/check-syntax.mjs)
npm run format       # corrige le formatage
npm run typecheck    # vérifie les types (TypeScript sur le JavaScript, via JSDoc + checkJs ; sw.js à part)
npm run pages        # régénère les pages de contenu (guides, nouveautés, installation, en/) depuis les données
npx playwright test  # tests de bout en bout (projets « desktop » et « mobile » Pixel 7)
npx playwright test tests/home.spec.js --project=mobile --repeat-each=5   # traquer un test instable
```

La CI GitHub (`.github/workflows/tests.yml`) lance `npm run lint`, `npm run typecheck` puis tous les tests
Playwright sur chaque PR (suite coupée en trois jobs parallèles avec `--shard` ; limite de 15 min pour
l'installation de Chromium et de 15 min pour les tests). Toujours lancer les trois en local avant de pousser.

## Architecture (`Survivor/src/`)

| Dossier      | Rôle                                                                                                                                                                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `config.js`  | Constantes et équilibrage (`STORAGE_KEYS`, `TICK_MS`, `MAP_BOUNDS`, `PLAYER_DEFAULTS`, config Supabase…)                                                                                                                                                                                                     |
| `core/`      | `state.js` (état global : `game`, `player`, `world`, `camera`, `pet`), `canvas.js` (`ctx`, `view`, qualité), `input.js` (actions clavier/souris/tactile), `events.js` (bus `emit` / `on`)                                                                                                                    |
| `data/`      | Données pures : `items.js` (armes, armures, HEROES, PETS, CHESTS), `upgrades.js` (+ EVOLUTIONS), `enemies.js`, `biomes.js`, `talents.js`, `achievements.js`, `icons.js` (tracés SVG)                                                                                                                         |
| `systems/`   | Logique de jeu par tick : `player`, `enemies`, `combat`, `spawner`, `pickups`, `skills`, `pet`, `equipment`, `effects`, `mysteryBox`, `hazards` (attaques de zone des boss)                                                                                                                                  |
| `render/`    | Dessin : `renderer.js` (ordre des couches), `entities.js`, `world.js`, `effects.js`, `sprites.js` (sprites néon en cache), `menuScene.js` (scène animée de l'accueil)                                                                                                                                        |
| `services/`  | Persistance et réseau : `storage.js` (compte), `settings.js`, `inventory.js`, `supabase.js`, `onlineLeaderboard.js`, `cloudSave.js` (code secret), `auth.js` (connexion Google / Discord / e-mail), `accountSync.js` (sauvegarde du compte), `daily.js`, `ads.js` (pubs récompensées), `audio.js` / `sfx.js` |
| `ui/`        | Menus DOM : `screens.js` (un seul écran visible), `mainMenu.js`, `hud.js`, `dom.js` (écritures DOM en cache), `icons.js`…                                                                                                                                                                                    |
| `main.js`    | Point d'entrée : initialisation et boucle principale                                                                                                                                                                                                                                                         |
| `../assets/` | Logo (`logo-mark.svg` = symbole en favicon ; `logo-wordmark.svg` = logo texte, non utilisé : le titre de l'accueil reste en texte, au choix du propriétaire), favicons, icône d'app, musiques                                                                                                                |

Principes :

- **Pas fixe à 60 Hz** (`TICK_MS`) : la logique avance en ticks, le rendu suit le
  `requestAnimationFrame`. Les durées de jeu sont en ticks, pas en millisecondes.
- **Grille spatiale** `enemyGrid` reconstruite à chaque tick (et dans `activateSkill`) pour
  les collisions : toute recherche d'ennemis proches passe par elle. Cases de `ENEMY_GRID_CELL` (64 px) ; chaque
  ennemi est rangé dans toutes les cases de son cercle, donc pour un test de contact il suffit de chercher sur son
  propre rayon (puis `distance < rayon + e.size`). Dans les boucles chaudes : distances au carré, `dist` (racine)
  seulement si besoin, jamais `Math.hypot` (lent).
- **Qualité AUTO** (réglage par défaut, `core/quality.js`, réglages `AUTO_QUALITY`) : `qualityLevel()` = niveau
  réellement appliqué (lu par `core/canvas.js` et la musique ; **ne plus lire `settings.quality` directement**).
  `sampleFrame` (chaque image de partie, ni pause ni menu) mesure les images par paquets : deux paquets sous
  45 images/s = un cran plus bas, huit paquets fluides = un cran plus haut, retenu dans `settings.autoLevel` ;
  cadence bridée à 30 images/s (régulière) ignorée, remontée suivie d'une baisse en moins de 20 s = plus de
  remontée de la session. Les tests gardent une qualité fixe (`fixtures.js`) ; `tests/auto-quality.spec.js`.
- **Rien qui force la mise en page à chaque image** : pas de lecture de `clientWidth`, `offsetTop`,
  `getClientRects`... dans la boucle (HUD, manettes) après des écritures DOM ; largeur via `ResizeObserver`
  (`hudWidth` de `ui/hud.js`), manettes ignorées tant qu'aucune n'est branchée.
- **Opacité des tirs alliés** (`render/allyAlpha.js`, réglage `shotOpacity`, `SHOT_OPACITY` dans `config.js`) : tout dessin
  d'un tir du joueur (projectiles, orbes, aura, armes d'appoint, éclairs, météores) multiplie son alpha par `allyAlpha()` ;
  jamais les tirs ennemis ni les attaques de boss.
- **Effets néon** (`VISUAL_FX` dans `config.js`, réglages `fxGrid` / `fxBloom` / `fxCrt` / `fxChroma` des Options,
  `fxEnabled` de `render/fxFlags.js` ; qualité basse = tout coupé sauf le calque CSS) : grille du sol dans
  `render/grid.js` (ondes `world.gridPulses` de `systems/gridWarp.js`, lancées par `createShockwave` et `addRing` ;
  trou noir ; `game.gridDim` baisse pendant l'annonce d'une attaque ; battement du Cœur), effets d'écran sur l'image
  finie dans `render/postFx.js` (halo = image réduite rajoutée en `screen`, coupé pour la session s'il dépasse
  `bloom.budgetMs` ; aberration `game.chroma` lancée par `kickChroma` : furie, coup lourd, renaissance), calque
  `#crtOverlay` (`css/fx.css`, classe `body.fx-crt`). Tirs alliés, étincelles et ondes en `lighter` : **jamais** de
  `shadowBlur` dans ce mode. Tirs ennemis = sprite `enemyBullet` (anneau sombre). Tests : `tests/visual-fx.spec.js`.
- **Visuels : code en jeu, images en menus** (choix du propriétaire) : en partie tout est dessiné en code
  (recoloration, flash d'impact, skins, 0 octet). Vaisseaux des héros = plans en couches de `render/ships.js`
  (`DESIGNS` par coque : `body` en cache borné, `engines`, `live` animé sans shadowBlur ;
  aussi les coques de skin : `SKIN_DESIGNS` de `render/skinShips.js`, outils communs `render/shipKit.js`). Boss =
  sprite + pièces animées de `render/bossLayers.js` (`LAYERS`, propres à chaque boss dans `render/bossParts.js` ;
  repères allumés quand `attackTimer` / `skillTimer` < 40 ticks). Ennemis ordinaires : `MOB_PARTS` de
  `render/mobLayers.js` (traits fins sans halo, au plus `VISUAL_FX.mobLayers.max` par image, rien en qualité basse).
  Familiers : `PET_PARTS` de `render/petParts.js`. Outils de tracé communs : `render/layerKit.js`. **Nouveau boss,
  ennemi, familier ou forme de skin = ses pièces animées** (`tests/visuals.spec.js` le vérifie). Illustrations WebP
  transparentes et sans texte dans `assets/art/`, déclarées dans `data/art.js` (`ITEM_ART`, `ENEMY_ART`) : fiche
  d'équipement (en ombre si non obtenu) et fiche du bestiaire (débloquée seulement). Tests : `tests/visuals.spec.js`.
- **Écritures DOM en cache** : utiliser `setText`, `setVisible`, `setClass`, `setWidth` de
  `ui/dom.js` (évite de réécrire le DOM chaque frame). `setVisible` met `display: block`.
- **Panneau en jeu** (`#ui`, `ui/hud.js`, `css/hud.css`) : vague + éliminations + or (compteurs abrégés au-delà de 9999 par `shortNumber` : 10,5k, 312k ; en Endless, la pulsation `#uiPulse` a sa propre ligne ; si une police plus large ne tient pas, `fitHeader` serre l'en-tête (classe `tight`) pour garder les compteurs à droite de la vague ; `tests/hud-layout.spec.js` vérifie que rien ne sort, polices larges comprises), minuteur, vie, jauges
  dash / compétence, stats ; sur téléphone seulement les trois premières lignes. **Aucune aide des touches
  à l'écran** (choix du propriétaire) : les touches se voient dans les Options et le tutoriel.
- **Sprites** : dessinés une fois dans des canvas hors écran (`getSprite` / `drawSprite`).
  Lueur via `shadowBlur` ; la qualité basse la coupe.
- **Icônes** (faites main dans Figma, choix du propriétaire, à la place de Papicons / game-icons.net) : fichier Figma
  « Last Pulse — Icônes » (un composant 24 × 24 par icône, trait 2 arrondi, parties pleines en remplissage), exports SVG
  dans `design/icons/<nom>.svg`, convertis par `npm run icons` (`scripts/build-icons.mjs`) en
  `data/iconPaths.js` (**généré**, ignoré par Prettier ; `npm run lint` vérifie qu'il est à jour). `s` = tracé au trait,
  `f` = tracé plein. `<i data-icon="nom">` dans le HTML (remplacé par `hydrateIcons`), `icon(nom, couleur)` en JS
  (taille = `font-size`, couleur = `color`), `drawIcon(ctx, …)` de `render/icons.js` sur un canvas ; nom inconnu =
  `unknown`. Nouvelle icône = un SVG de plus (pas de `transform` : aplatir dans Figma). Tests : `tests/icons.spec.js`.
- **Équilibrage** : les valeurs vivent dans `config.js` ou `data/`, jamais en dur dans la logique.
- **Pubs récompensées** : `services/ads.js` → `showRewardedAd(placement)` renvoie `true` si la pub
  est vue en entier. Régie choisie par `ADS.provider` dans `config.js` (`"demo"` = fausse pub
  interne, `"adsense"` = AdSense H5 Games Ads, `"none"` = désactivé) ; une vraie régie = un adaptateur
  de plus dans `PROVIDERS`. AdSense : étapes et conditions dans `PUBS.md` (bêta fermée, domaine
  last-pulse.com, `Survivor/ads.txt`).
  Utilisées pour revivre (1 fois par partie, jamais en défi du jour) et le coffre bonus (limité par jour).
  Dans les tests, `killPlayer` / `declineRevive` refusent l'offre « revivre ».
- **Référencement** (moteurs de recherche et IA) : `index.html` porte la meta description, Open Graph, un JSON-LD
  schema.org `VideoGame` et la phrase de présentation `.loading-desc` dans l'écran de chargement (vrai texte dans le
  HTML initial, lisible sans JavaScript). `Survivor/llms.txt` résume le jeu pour les IA, `robots.txt` exclut
  `stats.html`, `sitemap.xml` liste les pages. Nouveau mode ou grosse fonctionnalité = mettre à jour `llms.txt`
  et le JSON-LD (faits exacts seulement). Tests : `tests/seo.spec.js`.
  **Pages de contenu** (`src/site/` : `layout.js` gabarit, `pages.js` contenu tiré des données ; écrites par
  `npm run pages` = `scripts/build-pages.mjs`, qui fait tourner les modules dans Chromium) : `guide.html`,
  `guide-armes.html`, `guide-boss.html`, `nouveautes.html`, `installer.html`, `en/index.html` (présentation
  anglaise, `hreflang` réciproques avec `index.html` ; l'interface du jeu reste en français). HTML **généré** :
  ignoré par Prettier, jamais modifié à la main ; `tests/site-pages.spec.js` échoue s'il n'est pas à jour, donc
  **relancer `npm run pages` après tout changement d'armes, de boss, de biomes ou du changelog**. Nouvelle page =
  entrée dans `buildPages` + `sitemap.xml`. Le JSON-LD de chaque page renvoie au jeu par `@id` `…/#game`.
- **Pages légales** : `Survivor/legal.html` (CGU + confidentialité). À mettre à jour à chaque nouvelle
  donnée collectée ou nouvelle régie pub. Éditeur : pseudo DarKexxFR (site non commercial) ;
  contact choisi par le propriétaire. À repasser en version professionnelle (identité, statut)
  si le jeu génère des revenus (vraie régie pub).
- **Boss** : chaque boss enchaîne un cycle d'attaques **annoncées** (`systems/hazards.js` : zone ronde,
  laser, onde de choc ; le dash et le bouclier protègent) et passe en « furie » sous 50 % de vie.
  `e.rooted` immobilise un boss pendant une attaque. Le Roi Slime est volontairement laissé tel quel.
  Le **Titan de l'orage** étourdit le joueur (option `stun` des attaques, `stunPlayer` dans
  `systems/player.js`, réglages `STUN` dans `config.js` : ni déplacement, ni dash, ni compétence, puis
  courte insensibilité). La **Sentinelle prismatique** utilise des lasers tournants (option `spin`).
  Le **Kraken** reste sous l'eau (`e.submerged` : ni touché, ni visé, ni dans la grille) tant que ses
  tentacules (`kraken_tentacle`) tiennent, aspire le joueur (tourbillon), puis expose sa tête (`KRAKEN`).
  Les **Jumeaux** (`twin_fire` fait apparaître `twin_ice`) sont reliés par un lien qui blesse, se croisent
  (« ciseaux »), lancent ensemble « Éclipse » (lasers tournants en sens contraires), le lien soigne le plus
  abîmé (« Lien vital »), furie commune sous 50 % de vie à eux deux ; feu : mur de feu, nova ; glace : prison de glace
  (une sortie), vague de givre. Le survivant se venge ; un seul coffre, bonus « SYNCHRO » si tués presque ensemble (`TWINS`).
  Un boss vaincu lâche un **coffre d'augmentation** (`chest` dans `data/enemies.js`) : choix d'une
  amélioration rare+ et or (`BOSS_CHEST` dans `config.js`). Le **Voleur doré** fuit et lâche de l'or.
  Combat de boss : à l'arrivée d'un boss les petits ennemis disparaissent et plus aucun n'apparaît tant
  qu'il vit (`BOSS_ARENA` dans `data/enemies.js`, sauf le Crabe blindé ; choix du propriétaire). Comme ils
  combattent seuls, les boss sont renforcés (`BOSS_POWER` : PV, dégâts, taille ; PV en plus à chaque vague).
  **Roi Slime** : saut annoncé (enchaîné en furie), pluie de slime collante, absorbe ses petits pour se soigner,
  « mitose » en furie, se divise à sa mort (`SLIME_KING`).
  Vitesse de déplacement du joueur plafonnée à `STAT_CAPS.speed` (tous bonus compris).
  **Boss tardifs** (`systems/bosses/`, un fichier par boss, réglages dans `data/bosses.js`, sprites dans
  `render/bossShapes.js`, rendu propre dans `render/bosses.js`) : **Ver des sables** (17, anneaux
  `sandworm_segment` qui suivent la tête, chacun détruit retire 7 % à la tête, plongée = `submerged`),
  **Mère-Ruche** (19, fleurs `hive_flower` à poison qui grandit, carapace `e.armor` lue par `damageEnemy`),
  **Chronophage** (23, bulles `addBubble` qui ralentissent les tirs du joueur, retour arrière, rembobinage, écho
  en furie), **Hacker** (29, `buffs.glitch` = commandes inversées, flaques `jam` = tir coupé, clones
  `hacker_clone` avec `mimic` pour la barre de vie), **Cœur du Pulse** (30, boss final : battements, 3 phases,
  `e.arenaScale` resserre l'arène ; ce n'est plus le boss final). **Boss de la fin** (vagues 31 à 40, déroulé fixe
  `FINALE_WAVES` de `data/enemies.js`, lu par `bossForWave` ; sprites dans `render/finaleShapes.js`) : **Forgeronne
  stellaire** (32, enclumes, drones `forge_drone` soudés en colosse `forge_golem`), **Le Reflet** (35, symétrique du
  joueur autour du centre de l'arène, dashe quand il dashe, copie ses armes d'appoint), **Tisseuse du vide** (37,
  ancres `weaver_anchor` reliées par des lasers, cage toujours ouverte d'un côté, ancre détruite = étourdie),
  **L'Architecte** (40, boss final : 4 phases qui reprennent les attaques des autres boss, `ARCHITECT.phases`).
  Leurs parties meurent avec eux (`spawnPart` / `orphaned` de `kit.js`) ;
  `e.barTag` ajoute un état à la barre du boss. Outils communs (visée, cycle, furie, tirs) dans `bosses/kit.js`.
  **Les boss ne se poussent pas** : tout recul ou attraction d'ennemi passe par `systems/knockback.js`
  (`knockEnemy`, `pullEnemy`, `pushEnemy`), qui ignore les boss (choix du propriétaire) ; seuls leurs
  propres mouvements (sauts, charges, téléportations) les déplacent.
- **Difficulté** : linéaire jusqu'à la vague 10, puis PV / dégâts ennemis exponentiels
  (`WAVE_SCALING.rampFrom`), élites dès la vague 8 (`ELITE`), défense en % et soins corrompus après
  la vague 12 (`SURVIVAL` dans `config.js`) ; cœur fissuré violet `#healCorruption` près de la barre de vie
  (% au survol) et rappel dans la Pause. Objectif : même le meilleur build finit par mourir
  (vers la vague 40 ; montée `WAVE_SCALING` adoucie quand la fin est passée de 30 à 40). Mesuré avec un banc d'essai (build fixe, morts par minute selon la vague).
- **Élites à affixes** (`data/eliteAffixes.js` réglages, `systems/eliteAffixes.js` effets, `render/eliteAffixes.js`
  dessin) : chaque élite tire à l'apparition (`spawnEnemy`) `affixCount(vague, game.modifier.eliteAffixes)` affixes
  (`e.affixes`, ids en données simples) ; `updateAffixes` dans `stepEnemies`, bouclier Blindé absorbé par
  `damageEnemy` (`e.shield` / `e.maxShield`), `affixDeath` dans `killEnemy` (via `eliteKilled` : stats `eliteKills`,
  `bestEliteAffixes`). Renforts de l'Invocateur : `summonedBy`, sans or, jamais pendant un boss. Noms dessinés près
  du joueur, au plus `maxLabels` par image. Nouvel affixe = entrée dans `ELITE_AFFIXES` + `case` dans
  `updateAffixes` (ou effet à la mort). Tests : `tests/elite-affixes.spec.js`.
- **Ascension** (`data/ascension.js`, `services/ascension.js`, sélecteur `#ascensionPicker` sous JOUER, classe
  `asc-on` de `#homePlay`) : 10 paliers cumulés par-dessus Cauchemar, survie normale seulement (`game.ascension`,
  `account.ascension`). `applyAscension` ajoute au modificateur de Cauchemar les `mod` des paliers (clés
  `ASCENSION.additive` ajoutées, les autres multipliées ; `healMult` lu par `applyModifierToPlayer`, `bossHealth` par
  `spawnEnemy`). Palier 1 ouvert à `nightmareWave` ≥ `clearWave` (20), palier N+1 quand la statistique
  `ascensionCleared` atteint N (`recordNightmareWave` de `systems/spawner.js`). Scores dans le classement Cauchemar
  (aucun changement Supabase). Tests : `tests/ascension.spec.js`.
- **Succès** : `data/achievements.js` (catégorie, statistique suivie, seuil, or gagné) ; les statistiques
  se mettent à jour via `addStat` / `recordBest` / `recordKill` de `services/achievements.js`.
- **Menus** : en-tête commun `.menu-head` (titre, sous-titre `.menu-sub`, `.gold-pill`) et
  `.menu-wide` pour les écrans larges (boutique, équipement, talents, succès), sur le modèle du défi du jour.
- **Adresse de la page** (`ui/router.js`) : `showScreen` met l'adresse à jour (`#modal=option`,
  `#modal=boutique`… ; `#jeu` en partie ; rien sur l'accueil). Le retour du navigateur ferme l'écran
  ouvert (`navigate` dans `main.js` ; en partie il met en pause, jamais ne quitte). Un lien vers un
  menu de l'accueil l'ouvre ; un rechargement revient à l'accueil. Nouvel écran = une entrée dans
  `ROUTES` (et dans `MENUS` de `main.js` s'il doit s'ouvrir par lien).
- **Compte (facultatif)** : connexion Google, Discord ou code à 6 chiffres par e-mail, via l'API REST
  d'authentification de Supabase (pas de bibliothèque). Fenêtre `loginMenu` (`ui/accountMenu.js`,
  `openLogin`), ouverte par le bouton « Se connecter » de l'accueil ou depuis les Options. `accountSync.js` ne doit **jamais** écraser
  une progression en silence : il retient la dernière version échangée par appareil
  (`survivor_account_sync`) et demande au joueur de choisir quand l'appareil et le compte ont tous
  deux avancé. Réglages côté Google / Discord / Supabase : `supabase/CONNEXION.md`. Les tests simulent
  l'authentification dans `fixtures.js` (`EMAIL_CODE`, `GOOGLE_EMAIL`, `DISCORD_EMAIL`).
- **Duel** (`systems/versus.js`, bouton « DUEL 1V1 ») : chaque joueur joue sa propre partie de survie
  (règles normales, équipement et talents du compte) ; le premier mort perd et le gagnant empoche l'XP et
  l'or des **deux** parties (choix du propriétaire). Pas d'offre « revivre » en duel. Réglages : `VERSUS`
  dans `config.js`.
  - **Attaques** (`systems/duelAttacks.js`, réglages `VERSUS.attack` / `VERSUS.spell`, choix du propriétaire :
    les deux) : chaque élimination remplit une jauge d'attaque (pleine = ennemis envoyés chez l'adversaire,
    marqués `sent` ; un boss tué envoie des élites) et une jauge de sort. Pleine, celle-ci tire au hasard
    un sort (ralenti, brouillard, tir coupé) que le joueur lance à la main (J1 F, J2 Ctrl / 2, en ligne
    l'action `spell` = F ou le bouton SORT). Sort subi = `game.hex`, qui s'estompe tout seul.
  - **Récap de fin** (`ui/duelRecap.js`, canvas `#versusChart`) : courbe de vie des deux joueurs (un point par
    seconde dans `game.duelLog`, celle de l'adversaire en ligne dans `rival.log` à partir de ses statistiques)
    avec les attaques (▲, ◆ élites) et sorts (●) envoyés, plus « Attaques envoyées » / « Sorts lancés » au tableau.
  - **Sur un écran** : écran scindé (côte à côte, ou J1 en bas en portrait). Le moteur n'a qu'un état
    global : la partie de l'autre joueur est rangée de côté et échangée le temps de la faire avancer ou de
    la dessiner (`withRun(i, fn)` : échange `game`, `player`, `world`, `pet`, `camera`, `mysteryBox`,
    `trailState`, réduit `view` à la moitié d'écran et branche les touches du joueur via
    `useInputProfile`). Tout nouvel état de partie au niveau d'un module doit vivre dans ces objets
    (sinon il fuit d'une partie à l'autre). J1 ZQSD + Espace (dash) + E / R (compétence), J2 flèches +
    Entrée / 0 + Maj / 1 ; en tactile une moitié d'écran chacun (toucher = dash, bouton de compétence).
    Montée de niveau : choix dans la moitié du joueur (`ui/duelPicks.js`), seule sa partie s'arrête, choix
    automatique au bout de `VERSUS.pickSeconds`. Bandeaux dessinés sur le canvas (`render/versus.js`).
    Pas de boîte mystère (pas de touche libre).
  - **En ligne** (écran « Duel » → créer / rejoindre avec un code) : `services/realtime.js` (client
    Supabase Realtime minimal, sans bibliothèque) sert de salon et de signalisation, `services/netplay.js`
    ouvre une connexion directe WebRTC, ou relaie les messages par Supabase si elle échoue (`NET` dans
    `config.js`). Chaque appareil fait tourner sa partie et envoie ses statistiques (`systems/versusOnline.js`) ;
    panneau de l'adversaire `#duelRival`. **Partie de l'adversaire en direct** en haut à droite
    (`render/rivalView.js`) : chaque appareil envoie sa scène (`t: "vw"`, vaisseau + ennemis proches avec un
    `id` stable, `NET.viewPerSecond`) et l'autre la redessine avec les vrais sprites, mouvements lissés. Deux morts qui se croisent : meilleur score, puis XP, puis l'hôte.
    Quitter = abandon. Pas de pause ; choix d'amélioration automatique au bout de `VERSUS.pickSeconds`.
    **Classement ELO** (`services/duelRanking.js`, onglet « DUEL ELO » du classement) : joueurs connectés
    seulement, départ 1000, K = 32. L'hôte tire un identifiant de duel (`match`) ; chaque joueur le
    déclare avec `report_duel` et le serveur ne compte le duel que si les deux déclarations concordent
    (jamais sur la parole d'un seul client). Quitter un duel classé = défaite déclarée. Anti-farm : plus de
    points après 5 duels comptés entre les deux mêmes joueurs en 24 h. Tests : faux RPC dans `fixtures.js`.
    **Rangs** (`data/duelRanks.js` : Bronze, Argent 1100, Or 1250, Diamant 1450, Prédateur 1700 ; `duelRankOf` de
    `services/duelRanking.js`, affichage `ui/duelRank.js`) : purement visuels, calculés sur l'ELO (rien de plus côté
    serveur). Son ELO est relu à la connexion et à l'ouverture de l'écran Duel (`refreshMyDuelRating`, événement
    `duelRating`) ; badge `#homeRank` de l'accueil (ouvre l'onglet DUEL ELO), carte `#duelRankCard`, emblème de
    l'adversaire (`rating` annoncé dans les messages `start` / `ranked`, affichage seulement), « PROMU … ! » en fin
    de duel, emblèmes du classement et de la liste d'amis. Rien tant qu'aucun duel n'est compté. Tests :
    `tests/duel-ranks.spec.js`.
    Les tests simulent Realtime avec `routeWebSocket` (`tests/versus-online.spec.js`). Duel et coop en ligne
    coexistent (la coop a été demandée le 2026-11-01, voir ci-dessous).
  - **Amis** (`services/friends.js`, écran `ui/friendsMenu.js` ouvert par le bouton « AMIS » de l'accueil, avec amis en ligne et demandes reçues, ou par « MES AMIS » de l'écran Duel ; RETOUR ramène à l'écran d'origine) : joueurs
    connectés seulement. Ajout par pseudo (s'il est unique) ou code ami, demande à accepter (tables
    `player_profiles` / `friendships`, RPC `friends_sync` / `friend_request` / `friend_respond` / `friend_remove`).
    Présence : `friends_sync` toutes les `FRIENDS.syncMs` (en ligne = vu depuis moins de 75 s, statut menu / jeu /
    duel). Chaque joueur écoute son canal Realtime `amis-<clé>` (clé secrète donnée à ses seuls amis par `friends_sync`) : « DÉFIER » crée une partie de duel et y envoie
    le code, l'ami accepte (fenêtre `#friendInvite`) et rejoint ; duel en ligne habituel, donc classé ELO avec
    les mêmes règles anti-abus. En partie, un défi reçu est refusé « occupé ». Tests : faux RPC dans `fixtures.js`.
- **Coop en ligne** (bouton « COOP », écran `ui/coopMenu.js`, `#modal=coop`, réglages `COOP` dans `config.js`) :
  **2 à 4 joueurs** dans la **même** partie de survie (choix du propriétaire). Hôte qui fait autorité : il fait
  tourner toute la partie, les invités envoient leurs commandes et dessinent l'état reçu.
  - **Réseau** (`services/coopNet.js`) : salon `coop-<code>` sur Supabase Realtime, en étoile (WebRTC hôte ↔ chaque
    invité, relais Supabase par invité si la connexion directe échoue, envoi groupé `broadcast`). Lancement :
    `prep` (chaque invité prépare son vaisseau chez lui avec son compte : `buildCoopShip` de `main.js`) → `ready`
    (vaisseau en `encodeSnapshot`) → `go`. Salon fermé une fois la partie lancée ; REJOUER ramène au salon.
  - **Plusieurs vaisseaux** (`systems/party.js`) : le moteur garde un seul `player` global ; chaque membre a ses
    objets (`player`, `pet`, `camera`, traînée) dans `members[k].store` et `withMember(k, fn)` le charge (comme
    `withRun` du duel, mais `game` / `world` restent communs). Hors `withMember`, le membre chargé est celui de
    l'appareil (`party.local`). Tirs et objets d'un joueur (`OWNED_LISTS`) portent `owner` et avancent pendant son
    passage (`withOwned`). Chaque ennemi poursuit le membre debout le plus proche (`e.aggro`, `assignAggro` ; un boss
    garde sa cible `COOP.bossRetargetTicks`) et agit pendant le passage de ce membre ; **tout ce qui blesse le
    joueur sans être l'IA d'un ennemi passe par `partyHit(test, apply)`** (zones, tirs ennemis, contacts, trou noir…),
    jamais par `player` seul. Apparitions et événements de carte autour d'un membre à tour de rôle (`updateFocus`).
    Sons, vibrations et secousses seulement pour le membre de l'appareil (`isLocalMember`).
    Tick de l'hôte : `simulateCoop` de `main.js`.
  - **À terre** : 0 PV (après les résurrections des talents) = `player.downed` (`downMember`, appelé par
    `takeDamage`) ; un coéquipier qui reste à `COOP.reviveRadius` pendant `reviveTicks` le relève (`updateRevives`).
    Tous à terre = `playerDied` puis fin de partie chez tout le monde (`endCoop` / `settleCoop`) : chacun empoche
    l'XP et l'or de la partie, hors classements.
  - **Selon le nombre de joueurs** (`applyPartyScaling`, `COOP.scaling`) : carte (`game.map`, lue par `mapBounds()` de
    `systems/arena.js` ; ne plus lire `MAP_BOUNDS` pour les bords), arène des boss (`game.arenaSize`, centrée sur
    l'équipe), PV, nombre et fréquence des ennemis (`game.modifier.spawnRate`).
  - **Synchronisation** (`systems/coopSync.js`) : l'hôte envoie `game` (sauf `LOCAL_GAME`), les listes `LISTS`
    de `world` et chaque vaisseau / familier en différences champ par champ (numéros `$r`, données du jeu par leur
    chemin `$c`, champs `_…` ignorés) ; effets visuels (`VISUALS`) seulement à leur naissance ; événements
    `RELAY_EVENTS` et sons rejoués chez l'invité. **Rien à déclarer pour un nouveau champ** ; une nouvelle liste de
    `world` = l'ajouter à `LISTS` (ou `VISUALS`, ou `OWNED_LISTS` si elle appartient à un joueur). L'invité :
    positions qui glissent, son vaisseau prédit (`predictOwnShip`), état complet redemandé (`kf`) s'il manque un envoi.
  - **Cartes** : XP des gemmes partagée (`forOtherMembers` + `gainXp(montant, true)`) ; montée de niveau d'un invité =
    cartes tirées par l'hôte (`requestRemotePick`), choisies chez lui (`showRemoteChoice` de `ui/upgradeMenu.js`), la
    partie attend (`remotePicksPending`, bandeau `#coopWait`, carte prise d'office au bout de `COOP.pickSeconds`).
    Coffre de boss : un choix par joueur.
  - **Pas en coop** : pause, boîte mystère, sanctuaires maudits, Marchand Noir, pub « revivre », ralenti de la mort,
    sauvegarde de la partie, tutoriel. Skin de chaque joueur : `player.skin` (`resolved`, `currentSkin(player.skin)`).
  - Interface : panneau `#coopParty` (`ui/coopHud.js`), vaisseaux de l'équipe, pseudo et cercle de réanimation
    (`render/coop.js`), flèches vers les coéquipiers hors champ. Icônes `coop` (maillons) et `join` (entrer).
    Tests : `tests/coop.spec.js` (3 pages, connexion directe et relais).
- **Fenêtres de partie** (pause, choix d'amélioration, revivre, fin ; classe `game-panel`, styles dans `css/panels.css`,
  une couleur d'accent `--accent` par fenêtre) : le **build** (`ui/buildView.js`, `buildView(player)`) montre les armes
  (équipée + appoint avec niveau en pastilles, emplacements libres), les évolutions et les améliorations (icône à la
  couleur de la rareté, ×nombre, effet), triées de la plus rare à la plus commune. Pause : build complet (un par joueur
  en duel sur un écran) ; écran de fin : version `compact` (icônes seules) dans `#runBuild`. Tests : `tests/build-view.spec.js`.
- **Pouvoirs limités** (`POWER_RULES` dans `data/upgrades.js`) : chaque carte de `UPGRADES` et chaque corrompue est
  un pouvoir, déclaré par `power()` ; au plus `slots` (10) emplacements, chacun monte de niveau jusqu'à `max`
  (défaut `maxLevel` 5 ; corrompues 1). Niveau = nombre dans `p.inventory` ; `ownedPowers(p)`. Emplacements pleins =
  seuls les pouvoirs possédés (et armes d'appoint, évolutions) sont proposés. Pool trop court = cartes de secours
  `FILLER_CARDS` (`ui/upgradeMenu.js` : Réparation, Butin ; `filler`, jamais notées dans l'inventaire). Évolution
  d'un pouvoir = son `max` + partenaire (`baseMax` déduit). Choix du propriétaire : moins de pouvoirs, plus forts,
  à faire monter. **Fusions de pouvoirs** (`POWER_FUSIONS` de `data/powerFusions.js`, cartes `POWER_FUSION_CARDS`,
  rareté `fusion`, champ `powers`) : deux pouvoirs au niveau `POWER_FUSION_RULES.minLevel` (3) → bonus, et les deux
  n'occupent plus qu'un emplacement (`p.mergedPowers` nom → id ; les évolutions de pouvoirs fondent aussi les leurs).
  Toujours compter les emplacements avec `usedPowerSlots(p)`, jamais `ownedPowers(p).length`. Un pouvoir fondu monte
  encore, ne se fond qu'une fois et ne se rend pas au Marchand Noir. Pause : « Fusions à portée »
  (`powerRecipesInReach`). Statistique `powerFusions` (succès Alchimiste). Tests : `tests/powers.spec.js`.
- **Choix d'amélioration** (`ui/upgradeMenu.js`) : aussi au clavier (1 / 2 / 3, flèches ou ZQSD +
  Entrée / Espace, carte surlignée) ; Entrée / Espace sont ignorés juste après
  l'ouverture pour qu'un dash ne valide pas une carte. Le tir auto est actif par défaut (T le coupe).
- **Boss Rush** : `game.rush` (sinon `null`), ordre et réglages dans `BOSS_RUSH` (`data/enemies.js`).
  Pas de petits ennemis ni de minuteur ; `game.wave` prend la vague habituelle du boss (PV, biome).
  Record = statistique de succès `bestBossRush` ; hors classements.
- **Skins** (`data/skins.js`, `services/skins.js`, écran `ui/skinMenu.js`) : forme de coque, couleur du
  vaisseau, des tirs et de la traînée (`systems/trail.js` + `render/trail.js`), couleur libre ou
  arc-en-ciel. Formes et traînées payantes en or (`account.skinsOwned`), à l'essai dans l'aperçu avant
  l'achat. Purement cosmétique, ignoré en duel (chaque joueur garde sa couleur).
- **Armes d'appoint** (`data/sideWeapons.js` : niveaux et évolutions, `systems/sideWeapons.js` : une fonction par
  arme dans `BEHAVIORS`, `render/sideWeapons.js`) : jusqu'à `SIDE_WEAPON_RULES.slots` (3) armes en plus de l'arme
  équipée, gagnées par les cartes de rareté `weapon` (« Arme », `SIDE_WEAPON_CARDS` dans `data/upgrades.js` : nouvelle
  arme si un emplacement est libre, sinon niveau suivant, 5 niveaux). Évolution = niveau 5 + carte partenaire
  (`SIDE_EVOLUTIONS`, mêmes règles que `EVOLUTIONS`). Dégâts = multiples de `player.attack`, zones × `projScale`,
  durées en ticks ; coups directs via `strikeEnemy` (critique, bonus boss), missiles = projectiles `homing`.
  **Fusion** (`SIDE_FUSIONS`, cartes de rareté `fusion` dans `SIDE_FUSION_CARDS`) : deux armes au niveau 5 deviennent
  une arme `{ id, level, parts }` (chaque partie garde son état, tourne via `runWeapon`, stats ×`FUSION_RULES`) avec un
  effet combiné ; libère un emplacement. Toujours chercher une arme par `sideWeaponOf` / `sideWeaponIds` (qui voient
  les parties), affichage par `sideLook`.
  État dans `player.sideWeapons`, `world.mines`, `world.slashes` (donc propre à chaque partie d'un duel). Source des
  dégâts = id de l'arme (stats de fin). Rangée `#uiWeapons` du panneau (PC seulement). Carte choisie : `takeCard`.
- **Évolutions d'armes** (`WEAPON_EVOLUTIONS` dans `data/upgrades.js`) : arme équipée + carte partenaire
  (ex. Blaster + Force Brute ×3 → Blaster solaire) ; l'arme garde sa couleur.
  Une carte qui rapproche une évolution dont l'autre ingrédient est déjà possédé affiche l'évolution visée
  en bas (`evolutionsFor` / `evolutionHint`).
- **Quêtes hebdomadaires** (`data/quests.js`, `services/quests.js`, écran `ui/questMenu.js`) : 3 quêtes
  par semaine, les mêmes pour tous (tirage à graine sur la semaine), renouvelées le lundi à 0 h (heure
  locale). Elles suivent les statistiques des succès (`trackQuest` / `trackQuestBest` appelés par
  `services/achievements.js`) ; « atteindre » = record de la semaine. Or à récupérer à la main, bonus quand
  les 3 sont récupérées (`WEEKLY` dans `config.js`). État dans `account.weekly`, donc synchronisé avec le compte.
- **Tutoriel** (`ui/tutorial.js`, réglages `TUTORIAL` dans `config.js`) : bulles pendant la première partie
  normale (se déplacer, tir auto, dash, XP, compétence quand la jauge est pleine, boîte mystère si on passe
  à côté), qui avancent quand le joueur fait l'action ; textes PC ou tactile, touches lues dans les réglages.
  Bouton « PASSER » ; fait ou passé = `account.tutorialDone` (synchronisé avec le compte ; vrai d'office
  pour une ancienne sauvegarde qui a déjà des parties). « REVOIR » dans les Options le repropose.
- **Équipement** (`data/items.js`, `services/inventory.js`, écran `ui/inventoryMenu.js`) : 5 emplacements
  (héros, familier, arme, armure, **module** = puce de bonus). Raretés commun → légendaire, puis **mythique**
  (rouge `#ff3b30`) : uniquement dans le **coffre mythique** (5 %, choix du propriétaire : très rare mais très
  fort), toutes catégories. **Effet ★3** par objet et **panoplies** arme + armure (`data/perks.js`, comportements
  dans `systems/perks.js`, état sur `player` pour le duel). Fiche d'objet : comparaison avec l'objet équipé,
  3 équipements enregistrés (`account.loadouts`). **Forge** (`FORGE` dans `data/items.js`, `forge` de
  `services/inventory.js`, panneau `#forgePanel`) : 3 doubles d'une rareté + or = un objet de la rareté au-dessus
  (jusqu'au légendaire, jamais mythique). Boutique : **offre du jour** (`dailyOffer`, jamais mythique,
  une fois par jour, `account.dailyOffer`).
- **Niveaux de difficulté** (`DIFFICULTIES` dans `config.js`, `services/difficulty.js`, choix sous JOUER) :
  Facile / Normal / Cauchemar, partie normale seulement (défi du jour, Boss Rush et duel restent en Normal).
  Appliqués via `game.modifier` (`enemyHealth`, `enemyDamage`, `enemySpeed`, `eliteShift`, `enemyXp`,
  `goldMult`) ; choix dans `account.difficulty`. Cauchemar débloqué au record de vague 10, classement mondial
  à part (table `nightmare_scores`, onglet « CAUCHEMAR »), succès dédiés ; Facile hors classements.
- **Biomes** (`data/biomes.js`) : 7 biomes sur 40 vagues, chacun avec ses vagues `from` / `to` (Cité néon, Désert
  rouge, Toundra, Jungle toxique, Station orbitale : 6 vagues ; Faille quantique 31-35, Noyau stellaire 36-40 ; au-delà
  boucle de `BIOME_LOOP` vagues), chacun ajoute ses ennemis (`enemies`). Faille : Déphaseur (`e.submerged` par
  moments), Réplicateur (copies plafonnées) ; Noyau : Fusionneur (deux qui se touchent = un plus fort), Nova (charge
  puis explose, sans récompense) ; comportements dans `systems/riftFoes.js`, branchés par `MOB_BEHAVIORS` de
  `systems/enemies.js`. Cité néon : porte-bouclier (bloque les tirs de
  face, pivote lentement), essaim (nuée de 6, `group`) ; jungle : spore (se divise en sporelets), poseur de
  mines ; station : téléporteur, drone laser. Partout : soigneur dès la vague 10, aimant (attire le joueur, le
  dash libère) dès la vague 12 (`SPAWN_TABLES`). Réglages `BIOME_FOES` dans `data/enemies.js`. Nouveau type
  d'ennemi = toujours en fin de `ENEMY_TYPES` (le duel en ligne repère les types par leur rang).
- **Série de connexion** (`services/loginStreak.js`, `ui/streakMenu.js`, `LOGIN_STREAK` dans `config.js`) :
  or chaque jour d'affilée (jour local), cycle de 7 jours, un jour manqué = retour au jour 1. Fenêtre proposée
  au chargement de l'accueil, sauf à un joueur sans partie terminée. État dans `account.loginStreak`.
- **Cartes « Corrompues »** (`CORRUPTED_UPGRADES` dans `data/upgrades.js`, rareté `corrupted`) : gros bonus
  contre un malus (`malus`, affiché en rouge), une fois par partie chacune ; jamais dans un coffre de boss ni
  un sanctuaire maudit. Surcharge moteur, Singularité, Pacte de sang, Cœur de verre, Fièvre de l'or.
- **Sanctuaires maudits** (`systems/cursedShrines.js`, `CURSED_SHRINE` dans `config.js`) : totem rouge dès la
  vague 3 ; entrer dans le cercle lance le défi (élites en deux salves), tenir 5 s = carte rare / épique
  (`showShrineReward`, choix « shrine ») ou or. Jamais pendant un boss ni en Boss Rush.
- **Anomalies de biome** (`systems/anomalies/` : `index.js` chef d'orchestre, un module par anomalie avec
  `layout` / `place` / `update` / `steer` ; réglages `data/anomalies.js`, dessin `render/anomalies.js`) : une par biome
  qui en a une, active toutes ses vagues (`game.anomaly`, données simples). Toundra : verglas (`steerOnTerrain` appelé
  par `move` de `systems/player.js` : vitesse ×1,3, inertie). Station : tourelles piratables (3 s à côté, tirs source
  `station`). Faille : 4 portails aux coins de `combatZone()`, chacun vers le coin opposé (joueur seulement, jamais les
  ennemis ni les boss). Objets en coordonnées relatives à la zone de combat, reposés quand l'arène d'un boss se ferme
  ou se rouvre, jamais sous le vaisseau (`scatter`). Nouvelle anomalie = entrée dans `ANOMALIES` + module déclaré dans
  `MODULES` + dessin. Tests : `tests/anomalies.spec.js`.
- **Marchand Noir** (`systems/blackMarket.js`, fenêtre `ui/blackMarket.js`, `#modal=marchand`, réglages `BLACK_MARKET`) :
  remplace parfois un sanctuaire maudit (`merchantReplacesShrine`), jamais en Boss Rush, en duel ni pendant un boss.
  Le rejoindre ouvre l'échange par la file des choix de `ui/upgradeMenu.js` (kind `market` : une légendaire + une
  corrompue, sauvegardé avec la partie). Prix : une carte rendable ou `hpCost` des PV max. Cartes rendables :
  `applyUpgrade` note dans `player.cardLog` ce que chaque carte a changé ; seules celles qui n'ont touché que des
  nombres se rendent (`tradeableCards` / `removeCard` de `data/upgrades.js`), jamais évolution, fusion, arme ou corrompue. Rendre une carte = un niveau de pouvoir en moins (le dernier libère l'emplacement) ; emplacements pleins = un
  nouveau pouvoir (`marketCards`, `needsSlot`) ne se paie qu'en rendant un pouvoir de niveau 1.
- **Synergies familier + arme** (`SYNERGIES` dans `data/perks.js` : un familier, une ou plusieurs armes `weapons` ;
  comportements dans `BEHAVIORS` de `systems/synergies.js`, appelés par `synergyHook(événement)` : start, shot, hit,
  kill, gem, petAct ; état `player.synergyState`). Une par familier (8) et au moins une par arme : Givre brisé,
  Souffle ardent, Moissonneuse d'âmes (Faucheuse + Couronne de lames), Tir de barrage (Drone + Mitrailleur),
  Attraction fatale (Collecteur + Lance-étoiles / Lance-roquettes), Courant vital (Médic + Tesla / Plasma), Rempart
  offensif (Gardien + Fusil à pompe), Cendres ardentes (Phénix + Disque / Blaster ; explosions plafonnées par tick).
  Affichées dans l'équipement (bandeau et fiche) et annoncées en début de partie. Tests : `tests/synergies.spec.js`.
- **Recyclage mythique** (`data/pulseShards.js`, `dismantle` / `rerollAffix` / `targetAffix` de `services/inventory.js`,
  `ui/forgePulse.js`) : dans la Forge, un doublon légendaire = `DISMANTLE.shards` Éclats de Pulse (`account.pulseShards`) ;
  un objet mythique a `AFFIX_RULES.slots` attributs (`account.items[id].affixes`, jamais deux fois le même) relancés au
  hasard ou ciblés au choix (plus cher), appliqués par `applyAffixes` de `systems/equipment.js`. Le mythique reste
  introuvable par la Forge (choix du propriétaire). Tests : `tests/forge.spec.js`.
- **Cœur Cybernétique** (`data/cyberCore.js`, compte `services/cyberCore.js`, effets `systems/cyberCore.js`, écran
  `ui/cyberCoreMenu.js`, `#modal=coeur`, bouton dans les Talents) : débloqué au niveau de compte 20 ou record de vague 31.
  4 branches de 3 nœuds achetés une fois en or (`requires` = palier d'avant), au plus `activeSlots` (3) actifs
  (`account.cyberCore`). Effets déclaratifs (`effects`) appliqués après les talents (`applyCyberCore`, jamais en défi
  du jour), effets lus en partie dans `player.core` (`coreShotMult` tir manuel, `coreHitMult` sous peu de PV,
  `shrineHold`). Tests : `tests/cyber-core.spec.js`.
- **Renaissance** (`rebirth` dans `systems/player.js`, réglages `REVIVE` dans `config.js`) : chaque retour à la vie
  (Seconde chance, Phénix consommé en premier avec ses ailes de feu, Renaissance céleste, pub) joue une animation
  (effet `rebirth` dans `render/effects.js`) et une onde de choc : ennemis tués au corps à corps, boss et tentacules
  seulement blessés (ni tués ni repoussés), les autres proches repoussés, tirs ennemis effacés (marqués `dead`, jamais
  retirés du tableau : la renaissance survient en pleine boucle des tirs, vider le tableau plantait le tick).
- **Mort du joueur** (`tests/death.spec.js`) : `takeDamage` émet `playerDied` en plein tick ; hors duel, l'écran
  « revivre » ou la fin de partie n'arrive qu'à la fin du tick (`deathPending` dans `main.js`). Un choix d'amélioration
  demandé pendant la mort attend dans la file (`holdUpgrades` / `resumeUpgrades` de `ui/upgradeMenu.js`, repris après
  la pub). `endGame` affiche l'écran de fin même si le bilan échoue, et `frame` redemande l'image suivante **avant**
  de travailler : une erreur ne fige plus jamais le jeu (elle reste signalée dans la console et fait échouer les tests ;
  `allowedErrors` dans `fixtures.js` pour une erreur provoquée exprès).
- **Ralenti de la mort** (`systems/killCam.js` enregistre, `render/killCam.js` rejoue, réglages `KILL_CAM`) :
  les 4 dernières secondes (vaisseau, ennemis, tirs, attaques de zone autour du vaisseau) sont gardées dans
  `game.killCam` ; « REVOIR MA MORT » sur l'écran de fin les rejoue façon cinéma (ralenti et zoom sur la fin,
  explosion, « TUÉ PAR » + viseur sur le coupable). Bouton `#btnKillCamReplay` (visible seulement pendant le ralenti) = REJOUER. `takeDamage(montant, source)` : source = l'ennemi, son type
  ou un événement de carte ; sans source, c'est le boss en vie. Pas en duel.
- **Carte de score** (`render/shareCard.js` dessine, `ui/shareMenu.js` écran `shareMenu`, `#modal=partage`) :
  bouton « PARTAGER » de l'écran de fin ; image 1080×1350 (vague, stats, build, « tué par ») tirée d'un
  résumé figé par `showGameOver` (`runSummary`). Partage natif si le navigateur sait partager un fichier,
  COPIER (presse-papiers, pour Discord) et TÉLÉCHARGER (PNG). Pas en duel.
- **Application installable (PWA)** : `Survivor/manifest.webmanifest`, `Survivor/sw.js` (service worker),
  `services/pwa.js` (enregistrement, installation, cadeau `PWA.installReward` à la première ouverture depuis
  l'icône = `account.appInstalled`), écran `ui/appMenu.js` (`installMenu`, `#modal=installer`, bouton
  `#btnInstall` de l'accueil après une partie terminée, marche à suivre sur iPhone). Pas de boutique
  d'applications (choix du propriétaire : gratuit). Cache du service worker : **réseau d'abord** pour le
  code (jamais de mélange d'anciens et de nouveaux modules), cache d'abord pour images / sons / polices ;
  aucune liste de fichiers à tenir à jour. Ne changer `VERSION` dans `sw.js` que si son comportement change.
- **Notifications (Web Push)** : `services/notifications.js` calcule les rappels à l'heure locale
  (`buildReminders` : série le lendemain à 19 h, quêtes le lundi, retours après 3 et 10 jours, réglages `PUSH`)
  et les envoie avec l'abonnement (RPC `push_subscribe`, seulement si quelque chose a changé). Le serveur ne fait
  qu'expédier : fonction Edge `supabase/functions/send-push` (textes des notifications, lots `push_claim` /
  `push_report`, `for update skip locked`), planifiée par pg_cron ; demandes d'ami par déclencheur SQL.
  État propre à l'appareil dans `survivor_app` (`services/appState.js`), jamais dans la sauvegarde du compte.
  Clé publique VAPID dans `PUSH.vapidPublicKey` (vide = notifications masquées) ; la clé privée ne va que
  dans les secrets Supabase. Mise en place : `supabase/NOTIFICATIONS.md`. Proposition « Être prévenu ? »
  (`maybeAskPush`) après la série du jour ou au retour d'une partie, jamais redemandée avant 14 jours.
- **Écran de chargement** (`src/boot.js` script classique dans `<head>`, `ui/loadingScreen.js`,
  `services/preload.js`, réglages `LOADING`) : `<body class="booting">` cache tout sauf `#loadingScreen`
  tant que le jeu n'est pas prêt (avant, l'accueil s'affichait vide et un clic sur JOUER était perdu
  pendant le téléchargement des modules). Barre : fichiers reçus (sans liste à tenir), puis étapes de
  `boot()` dans `main.js` (polices, images, compte connecté, chacune plafonnée), puis `enterHome()`
  (accueil, adresse, série du jour) et `finishLoading()`. Erreur de module ou démarrage trop long =
  RÉESSAYER. Une étape à attendre de plus = une entrée dans `runLoadingSteps`. Compte : une progression à
  récupérer qui arrive en pleine partie n'est ni appliquée ni rechargée (`canRestore`, résultat `busy`) ;
  `resumeAccountCheck` relance la vérification au retour à l'accueil.
- **Endless Pulse** (`systems/endless.js`, mutations `PULSE_MUTATORS` dans `data/endless.js`, réglages
  `ENDLESS`) : en survie normale seulement (`game.endlessAllowed`), la mort de l'Architecte (`ENDLESS.finalBoss`,
  même après le minuteur de sa vague) lance l'Endless Pulse sans arrêter la partie : simple annonce (événement
  `endlessStart`), **pas d'écran de victoire** (choix du propriétaire). Chaque vague
  suivante = une pulsation (`game.endless.depth`), une mutation cumulée dans `game.modifier` (copié avant) et
  XP / or ×`rewardPerDepth`. Score envoyé avec `pulse` (colonne de `scores` / `nightmare_scores`, vue
  `endless_leaderboard`, onglet ENDLESS). Succès du groupe « Endless Pulse » (`pulseVictories`, `bestPulse`).
- **Saison mensuelle** (`services/season.js`, paliers et thèmes `data/season.js`, écran `ui/seasonMenu.js`,
  `#modal=saison`, bouton sous le titre de l'accueil, réglages `SEASON`) : une saison = un mois **UTC** (même pour
  tous, comme la vue `season_leaderboard` et l'onglet SAISON). État `account.season` (synchronisé). XP de saison :
  `addRunSeasonXp` à chaque fin de partie (pas en duel), bonus 1re partie du jour, quêtes (événement
  `questClaimed`). 30 paliers récupérés à la main ; au changement de mois, ceux atteints et oubliés sont donnés
  d'office (`takeRolledOver`). Skins exclusifs `season: true` (`data/skins.js`) : jamais en vente, `grantSkin`.
- **Statistiques anonymes** (`services/analytics.js`, réglages `ANALYTICS`, RPC `track_session` / `track_run`,
  tableau de bord `stats.html` + `src/stats/`, **réservé au propriétaire** : RPC `admin_stats` refusée à tout compte
  absent de `analytics_admins` (lui seul), page qui n'affiche alors que « Page privée », guide
  `supabase/STATISTIQUES.md`) : identifiant aléatoire par appareil (`survivor_app`, jamais lié au compte), désactivable
  dans les Options. Une fin de partie ou un abandon = un `trackRun` (`reportRun` dans `main.js`).
  Toute nouvelle donnée collectée = mise à jour de `legal.html`. Tests : `supabase.analytics` / `supabase.adminStats`
  dans `fixtures.js`.
- **Journal de diagnostic** (`services/diagnostics.js`, premier import de `main.js`, réglages `DIAGNOSTICS`) :
  lignes horodatées (`logEvent`, `logThrottled`), valeurs suivies (`watch` : écran, mode, vague, boss, pause),
  tous les événements du bus (`onAny` de `core/events.js`, sauf `DIAGNOSTICS.quietEvents`), console.error /
  warn, images lentes et blocages (`markFrame` en fin d'image). Exception, promesse rejetée, fichier non chargé
  ou boucle arrêtée (`freeze`, onglet visible sans image) = rapport avec l'état du jeu (`setDiagnosticContext`
  dans `main.js`), une fois par empreinte et par session. Journal gardé sur l'appareil (`survivor_diag`,
  session précédente comprise), copiable dans les Options (`journalText`). Envoi : `services/errorReports.js`
  (RPC `report_error`, même consentement et identifiant que les statistiques anonymes), lecture dans la partie
  « Erreurs du jeu » de `stats.html` (`src/stats/errorsPanel.js`). Version = `src/build.js`, réécrit par
  `deploy.yml`. Nouveau moment clé à tracer = un `logEvent` (ou un événement du bus) ; une erreur rattrapée qu'on
  veut voir remonter = `captureError`. Tests : `tests/diagnostics.spec.js`, faux RPC `supabase.errors`.
- **Bestiaire** (page wiki `bestiaire.html` + `src/bestiary/page.js` + `css/bestiary.css`, comme `legal.html` ;
  textes dans `data/bestiary.js`, chiffres lus dans `data/enemies.js`, lieux calculés par `whereText`) : une fiche par
  type d'ennemi, **obligatoire** pour tout nouvel ennemi (`tests/bestiary.spec.js`). Débloquée à la première
  élimination (`recordBestiaryKill` de `services/bestiary.js`, appelé par `recordKill`) : `account.bestiary`
  (éliminations par type, synchronisé ; une ancienne sauvegarde reprend ses `kill_<type>`), notification, statistique
  de succès `bestiary` (groupe « Bestiaire »). Fiche verrouillée = silhouette + où le trouver, jamais ses capacités.
  La page dessine les vrais sprites : `render/sprites.js`, `render/neon.js`, `render/bossShapes.js` et
  `render/enemyLooks.js` ne doivent pas dépendre du canvas du jeu (qualité dans `core/gfx.js`). Liens : bas de
  l'accueil et écran Succès. Adresse `#fiche-<type>` = lien direct.
- **Nouvelles augmentations** (`data/cardEffects.js` réglages, `systems/cardEffects.js` effets branchés dans
  `combat.js` / `player.js`) : Givre, Œil critique, Ricochet, Bouclier d'énergie, Dash explosif, Arc électrique, Pulsar,
  Surtension ; évolutions Zéro absolu et Tempête stellaire ; corrompues Dette de temps et Furie aveugle (`player.blind`).
- **Nouveautés** (`data/changelog.js`, `ui/newsMenu.js`, `#modal=nouveautes`) : à chaque mise à jour, une entrée
  **en tête** de `CHANGELOG` avec un `id` neuf ; vue une fois par compte (`account.newsSeen`) à l'arrivée sur
  l'accueil, avant la série du jour ; un tout nouveau joueur ne la voit pas ; « VOIR » dans les Options. Dans les
  tests, `withSave` la marque vue par défaut.
- **Musique** (`services/audio.js` choisit, `services/musicSequencer.js` joue, instruments dans `services/synth.js`,
  partitions dans `data/music.js`, réglages `MUSIC`) : accueil = fichiers mp3 de `MUSIC.tracks` ; en partie, musiques
  synthétisées en direct (Web Audio, aucun fichier) : une par biome (clé = id du biome), `boss` (dès l'alerte, et tout
  le Boss Rush), `final` (Cœur du Pulse), `architect` (boss final ; boss à musique propre : `BOSS_MUSIC`), `endless`. `musicThemeFor` décide, `updateMusic` (chaque image, vérifié toutes
  les `checkMs`) enchaîne en fondu sur le temps suivant. Notes programmées `lookahead` s à l'avance par une minuterie
  (un blocage plus court ne coupe pas la musique) ; volume 0 = rien n'est programmé ; qualité basse = un oscillateur
  par note, sans écho. Contexte audio partagé avec les effets (`services/audioContext.js`, débloqué à la première
  interaction, suspendu onglet caché). Tests : `tests/music.spec.js` (partitions valides, rendu hors temps réel sans
  saturation, choix de la musique).
- **Partie interrompue** (`services/runSave.js`, copie de graphe `utils/snapshot.js`, accueil `ui/resumeRun.js`,
  réglages `RUN_SAVE`) : QUITTER (pause), onglet masqué ou fermé (`visibilitychange`, `pagehide`) et toutes les
  `RUN_SAVE.everySeconds` de jeu = copie complète de `game`, `player`, `world`, `pet`, `mysteryBox`, `camera` dans
  `survivor_run` (propre à l'appareil, jamais dans le compte), avec les choix d'amélioration en attente (mêmes cartes,
  or du coffre compté une fois : `pendingChoices` / `restoreChoices`). REPRENDRE la recharge **en place** (mêmes
  objets, mêmes tableaux), en pause ; un champ ajouté depuis prend sa valeur de départ. Effacée à la mort et en fin
  de partie ; ABANDONNER (pause ou accueil) = abandon compté ; JOUER avec une partie en cours demande confirmation.
  Jamais en duel. **Tout état de partie doit rester dans ces objets, en données simples** (pas de fonction ni
  d'objet de classe : `SnapshotError`) ; listes purement visuelles sauvegardées vides (`VISUAL_LISTS`).
  Tests : `tests/resume-run.spec.js` (dont chaque boss sauvegardé et repris en plein combat).
- **Manette** (Gamepad API ; `core/gamepad.js` lit les manettes à chaque image, `ui/gamepadControls.js` aiguille,
  `ui/padNav.js` menus, `ui/gamepadOptions.js` carte des Options, réglages `GAMEPAD` dans `config.js`, `settings.gamepad`
  / `settings.padVibration`) : boutons liés aux mêmes actions que le clavier (`GAMEPAD.bindings`, lus par `isDown`),
  stick gauche via `stickDirection`, stick droit = visée du tir manuel (`aimAngle`). Une **place** par joueur (`pads[0..3]`,
  la première branchée = J1, débranchement = place libérée) ; un profil d'entrée `{ pad: i }` lit la manette i (duel sur
  un écran ; à reprendre pour la coop), sans profil n'importe quelle manette commande. `releaseAction` consomme les
  boutons (un appui = une action). Menus : navigation spatiale sur tout élément cliquable de l'écran affiché (bouton,
  champ ou curseur « main »), `data-pad-focus` = sélection d'office, `data-pad-back` = bouton de B (sinon `navigate`) ;
  A ignoré `GAMEPAD.confirmDelay` après l'ouverture. Manette utilisée = `body.pad-mode` (cercle `.pad-focus`, commandes
  tactiles masquées), la souris ou le clavier l'enlèvent. Débranchée en partie = pause (sauf en ligne). Vibrations :
  `vibrate` de `services/sfx.js` fait aussi vibrer la manette du joueur en cours. Limite : les `confirm()` natifs ne se
  répondent pas à la manette. Tests : `tests/gamepad.spec.js` (fausses manettes via `navigator.getGamepads`).
- **Défi du jour** : `Math.random` est remplacé par un RNG à graine pendant la partie
  (`useSeed` / `restoreRandom` dans `services/daily.js`). Règles tirées d'une graine par `rulesFromSeed`.
- **Défi entre amis** (`services/friendChallenge.js`, écran `ui/challengeMenu.js`, `#modal=defi-ami`, bouton
  « DÉFIER UN AMI » du défi du jour, réglages `FRIEND_CHALLENGE`) : code de 6 caractères (alphabet sans O/0/I/1/L) →
  graine `hash("survivor-defi-" + code)` → mêmes règles que le défi du jour (`rulesFromSeed`, niveau 1, sans talents
  ni Cœur), mode `challenge`, `game.challenge = { code, seed }`. Lien `#defi=CODE` ou `#defi=CODE.vague.xp.pseudo`
  (`takeChallengeLink`, lu dans `enterHome` avant le routeur, puis effacé). Défis récents dans `account.challenges`
  (synchronisés, `sanitizeChallenges` au chargement) ; fin de partie : `recordChallengeRun`, `#challengeResult`,
  `#btnChallengeSend`, statistique `challengeWins` (succès Rival, Inarrêtable). Hors classements, pas de pub
  « revivre », aucun serveur. Ajouter un héros, une arme ou un modificateur change les règles des anciens codes
  (comme pour le défi du jour). Tests : `tests/friend-challenge.spec.js`.
- **Maîtrise** (`data/mastery.js` réglages et contenu, `services/mastery.js` progression, `systems/mastery.js` bonus en
  partie, écran `ui/masteryMenu.js`, `#modal=maitrise`, bouton MAÎTRISE du dock de l'accueil) : `account.mastery`
  (`{ heroes: { id: { xp, trials, awaken } }, weapons: { id: { xp } } }`, `sanitizeMastery` au chargement, synchronisé).
  `addRunMastery` en fin de partie (`settleMastery` de `main.js`, survie / défis / Boss Rush / coop, jamais en duel) :
  XP au héros (10 niveaux) et à l'arme (5 rangs), or des niveaux, épreuves (`MASTERY_TRIALS`, `TRIAL_KINDS`, jamais en
  Facile). `applyMastery` après les talents (jamais en défi du jour ni défi entre amis) : dégâts par niveau / rang,
  Signature (niveau 3, effets déclaratifs appliqués par `applyStatEffects` de `systems/statEffects.js`, partagé avec le
  Cœur Cybernétique), résumé dans `player.mastery`. Éveil (niveau 6, `MASTERY_AWAKENINGS`) lu dans `systems/skills.js`
  par `awakening(heroId)`. Niveau 10 = traînée exclusive `laurels` (`mastery: true` dans `data/skins.js`, jamais en
  vente). **Nouveau héros = sa Signature, son Éveil et 3 épreuves** (`tests/mastery.spec.js`). Succès du groupe
  « Maîtrise » (`bestMastery`, `heroesSigned`, `masteryTrials`, `bestWeaponRank`).
- **Myriade** (héros `swarm`, passif `passive: "swarm"` lu par `applyHero`) : essaim de drones dans `player.swarm`
  (`systems/swarm.js`, réglages `data/swarm.js`, dessin `render/swarm.js` en tirs alliés). `updateSwarm` appelé par
  `updateSkills` (donc par membre en coop), `onSwarmKill` par `killEnemy`, dégâts source `swarm` (« Essaim » en fin de
  partie). Compétence `swarmSurge` (Déferlante) ; ★3 Couvée (`hatchSwarm` après `applyPerks`). Coque `hive`.
- **Profil du joueur** (`ui/profileMenu.js`, `css/profile.css`, `#modal=profil`, bouton `#btnProfile` = niveau du
  compte de l'accueil) : `profileData()` lit les statistiques des succès (dont `playSeconds`, ajoutée par
  `recordCompletedRun`), le bestiaire, la maîtrise et l'ELO connu. Tests : `tests/profile.spec.js`.
- **Accessibilité** (`services/accessibility.js`, carte « Accessibilité » des Options, réglages `reduceFlashes`,
  `screenShake`, `colorblind`, `enemyShotOutline`) : `shakeScale()` / `flashScale()` lus par `render/renderer.js`,
  aberration coupée par `reduceFlashes()` dans `render/postFx.js`, filtres SVG `#cb-…` de `index.html` posés sur
  `#gameCanvas` par la classe `cb-<mode>` du `<body>` (`css/fx.css`), contour des tirs ennemis dans
  `render/entities.js`. Toute nouvelle secousse passe par `game.screenShake`, tout flash par `flashScreen`.
  Tests : `tests/accessibility.spec.js`.
- **Événements du week-end** (`data/weekendEvents.js`, `services/weekendEvent.js`) : samedi et dimanche (heure
  locale), un événement par semaine à tour de rôle (`eventOfWeek`, numéro de semaine). Multiplicateurs `gold`,
  `accountXp`, `seasonXp` sur les récompenses du compte seulement (`payRunRewards` de `main.js`, `bonus` de
  `addRunSeasonXp`), **jamais le score** ; pas en duel. Bannière `#homeEvent` à la place du slogan de l'accueil
  (classe `weekend` de `#mainMenu`), ligne `#runWeekendGain` en fin de partie. Coupés dans les tests par défaut
  (`weekendEvents` de `fixtures.js`, sinon un test lancé un samedi changerait) ; `tests/weekend-events.spec.js`.

## Règles importantes

- **Sauvegardes** : ne jamais renommer les clés `survivor_*` de `STORAGE_KEYS` (les joueurs
  perdraient leur progression). Un changement de format = migration dans `storage.js`.
- **Données venues d'ailleurs** (duel, coop, lien, classement) : jamais utilisées telles quelles. Nombres par
  `safeNumber`, pseudos par `safeName`, noms de champ par `safeKey` (`utils/safe.js`), gains de duel par `safeRunStats` ;
  affichage par `textContent`, jamais `innerHTML`. Aucune session acceptée depuis l'URL (connexion Google / Discord en
  PKCE, `services/auth.js`) ; `#transfer` demande toujours et n'emporte que `MOVED_KEYS`. Politique de contenu (CSP) dans
  `Survivor/.htaccess` : tout nouveau service externe s'y ajoute. Tests : `tests/security.spec.js`.
- **Droits Supabase** : `revoke ... from public` ne suffit pas (anon et authenticated ont leurs propres droits par
  défaut). Toute nouvelle fonction SQL s'ajoute à la liste des droits en fin de `schema.sql`. Une colonne écrite par le jeu
  dans un classement = l'ajouter au `grant insert (...)`. Le dépôt est public : ne pas y décrire une faille non corrigée.
- **Supabase** : seule la clé publique `sb_publishable_…` (dans `config.js`) a sa place dans
  le code. **Jamais** de clé secrète (`sb_secret_…`, JWT service_role) dans le dépôt, les
  commits ou les messages. Le schéma (tables, vues, RPC, triggers anti-spam) est dans
  `supabase/schema.sql` ; le propriétaire l'exécute lui-même dans Supabase. Supabase
  n'est pas joignable depuis l'environnement de Claude : les tests le simulent.
- **Types (JSDoc + checkJs)** : le jeu reste en JavaScript, sans compilation (le dossier `Survivor/` est
  envoyé tel quel). TypeScript ne sert qu'à vérifier le code (`jsconfig.json`, mode non strict). Préciser
  les types en commentaires JSDoc (`@param`, `@type`, `@typedef`, conversion `/** @type {HTMLElement} */ (x)`) ;
  les globales (`window.…`) se déclarent dans `types/globals.d.ts`. Ne pas passer en `.ts`.
- **Formatage** : Prettier, largeur 110 (`.prettierrc`). Lancer `npm run format` après édition.
- **Styles** : couleurs néon (cyan `#00ffff`, rose `#ff2a6d`, violet `#aa66ff`, vert
  `#00ff88`, or `#ffd700`), polices Orbitron et « Press Start 2P ». `base.css` contient
  `* { overflow: hidden }` : penser à `overflow: visible` pour les lueurs et badges qui débordent.
- **Performances** : pas de `shadowBlur` pour ce qui se dessine par dizaines à chaque image (explosions,
  textes de dégâts, éclairs, étincelles) : il gelait le jeu sur téléphone à forte cadence de tir. Lueur =
  forme plus large et transparente dessous ; le flou reste réservé aux sprites en cache. Effets plafonnés
  (`LIMITS` dans `config.js`), au plus `LIMITS.ticksPerFrame` ticks rattrapés par image (`tests/performance.spec.js`).
- **Effets de survol** : uniquement sous `@media (hover: hover)`. Sur écran tactile le
  survol reste « collé » ; un bouton qui bouge au survol tremble en boucle (cassait la CI). Les boutons ne se
  déplacent plus au survol (un pointeur posé sur leur bord les faisait trembler).

## Tests (`tests/`)

- `fixtures.js` simule Supabase (classement, RPC `save_progress` / `load_progress`) et
  fournit : `game(page, fn, arg)` (exécute du code avec les modules du jeu), `withSave(page,
save)` (injecte une sauvegarde avant le chargement), `startGame(page, { invincible,
levelUps })`, `killPlayer(page)`.
- Chaque fonctionnalité a son fichier `*.spec.js`. Ajouter ou mettre à jour un test avec
  chaque changement de comportement.
- Le service worker est bloqué dans les tests (`serviceWorkers: "block"` dans `playwright.config.js`) sauf
  dans `tests/pwa.spec.js` et `tests/pwa-push.spec.js` (Chromium complet : le « headless shell » refuse
  les notifications) : `page.route` ne voit pas les requêtes qu'il sert. Les notifications y sont
  simulées (`fakePushService`, clé VAPID injectée dans `config.js` par `context.route`) ; les RPC de
  notifications du faux Supabase sont dans `supabase.push`.
- Un test instable n'est **jamais** « juste un flake » : reproduire (`--repeat-each`),
  trouver la cause, corriger. Ne jamais désactiver ni sauter un test pour passer au vert.
- Pour vérifier un rendu : capture Playwright (Chromium est préinstallé, ne pas lancer
  `playwright install`), en PC 1366×768, Pixel 7 portrait et paysage, iPhone SE.

## Flux Git

- Branche de travail : `claude/funny-wozniak-g668cx`. Quand la PR précédente est fusionnée,
  repartir de `origin/main` (`git checkout -B claude/funny-wozniak-g668cx origin/main`).
- Ne jamais pousser sur une autre branche (dont celles du propriétaire) sans son accord explicite.
- Ouvrir une PR **seulement** quand le propriétaire le demande (« envoie la PR »), puis
  surveiller la CI et la corriger jusqu'au vert.
- Ne jamais mettre d'identifiant de modèle dans les commits, PR ou fichiers.

## Feuille de route

Fait : classement mondial, mobile + tir auto, coffres / équipement / prestige, coffre
gratuit, options, succès, refonte néon, héros / familiers / Nécro-Hydre, sauvegarde en
ligne, évolutions, biomes, compétences de héros, défi du jour, talents, stats de fin,
touches configurables, nouvel accueil, logo officiel, pubs récompensées (démo), CGU, refonte des menus
(boutique, équipement), nouveaux équipements, boss revus + Colosse de givre et Faucheur du vide,
coffres de boss, 34 succès avec récompenses, Voleur doré, difficulté croissante (élites,
montée exponentielle), connexion facultative Google / Discord / e-mail, duel (deux parties de survie, écran scindé ou en ligne, le gagnant empoche tout),
Titan de l'orage (étourdit) et Sentinelle prismatique, mode Boss Rush, skins personnalisables,
évolutions d'armes (une par arme), quêtes hebdomadaires, tutoriel de première partie,
Kraken et Jumeaux, arène vidée pendant les boss, rareté Mythique (coffre mythique seulement), effets ★3, panoplies, modules, Archange et Phénix,
équipements enregistrés, offre du jour, événements de carte et arène de boss réduite, niveaux de difficulté (Facile / Normal / Cauchemar),
biomes Jungle toxique et Station orbitale, série de connexion quotidienne, amis et défis en duel classé,
nouveaux mobs (porte-bouclier, essaim, soigneur, aimant), cartes corrompues, sanctuaires maudits,
synergies familier + arme, boss tardifs (Ver des sables, Mère-Ruche, Chronophage, Hacker, Cœur du Pulse), ralenti de la mort (replay « TUÉ PAR »), carte de score à partager,
application installable (PWA, hors connexion) et notifications (série, quêtes, amis, retour), écran de chargement,
mode Endless Pulse, saison mensuelle avec passe gratuit, statistiques anonymes des joueurs (stats.html),
journal de diagnostic et rapports d'erreurs (stats.html), armes d'appoint (6 armes, 5 niveaux, évolutions),
bestiaire (page wiki, fiches débloquées en jeu), musiques synthétisées (une par biome, boss, boss final, Endless),
fin repoussée à la vague 40 (biomes Faille quantique et Noyau stellaire, 4 mobs, 4 boss dont l'Architecte final),
fusion d'armes d'appoint, forge d'équipement, 10 nouvelles augmentations, fenêtre des nouveautés, coop en ligne de 2 à 4 joueurs,
reprise d'une partie interrompue, anomalies de biome (verglas, tourelles piratables, portails), Marchand Noir, synergies pour les 8 familiers, démantèlement et attributs mythiques, Cœur Cybernétique, support manette (jeu, menus, une manette par joueur), rendu néon (grille vivante, halo, aberration, écran rétro), vaisseaux de héros et boss animés en code, illustrations des menus,
tous les modèles redessinés (coques de skin, 20 boss, ennemis, familiers), 10 emplacements de pouvoir et 14 fusions de pouvoirs,
110 icônes faites main dans Figma, qualité AUTO et moteur allégé (grille fine, plus de mise en page forcée), défi entre amis
(code + lien avec le score à battre), événements du week-end, maîtrise des héros et des armes (Signature, Éveil des
compétences, 24 épreuves, rangs d'armes), élites à affixes (8 affixes), 10 paliers d'Ascension après Cauchemar,
héroïne Myriade (essaim de drones), profil du joueur, options d'accessibilité (flashs, secousses, daltonisme, tirs
ennemis cerclés).

Pubs : régie choisie = AdSense H5 Games Ads (adaptateur prêt, en attente de l'accord de Google, voir `PUBS.md`).

Autres idées en attente : fenêtres de confirmation pilotables à la manette (remplacer les `confirm()` natifs).
