# FERAL BOND

Platformer inspiré de *Rain World*, centré sur l'apprivoisement de prédateurs
normalement dangereux. Jouable en solo, en salon privé (code à 5 caractères),
ou en partie publique (matchmaking automatique).

Tout le visuel est généré par code (formes vectorielles), aucun fichier
image externe n'est nécessaire — le jeu tourne 100% hors-ligne une fois
construit.

## 1. Créer le dépôt et pousser le code (à faire une seule fois)

Sur **github.com**, crée un nouveau dépôt vide nommé par exemple :
**`feral-bond`** (sous ton compte **azertyuser09876-spec**), sans README ni
.gitignore (on les a déjà).

Puis, dans le dossier de ce projet, dans ton terminal :

```bash
git init
git add .
git commit -m "Initial commit - Feral Bond"
git branch -M main
git remote add origin https://github.com/azertyuser09876-spec/feral-bond.git
git push -u origin main
```

C'est tout. Le `push` déclenche automatiquement les deux workflows
GitHub Actions (`.github/workflows/build-windows.yml` et
`build-android.yml`). Ensuite, à chaque nouveau `git push`, les builds se
relancent tout seuls — tu n'as jamais besoin de retoucher à Actions.

## 2. Récupérer le .exe et le .apk

Sur la page GitHub du dépôt → onglet **Actions** → clique sur le run le
plus récent → section **Artifacts**, en bas de page :
- `FeralBond-windows-exe` → le `.exe` portable (aucune installation requise)
- `FeralBond-android-apk` → le `.apk` (à activer "sources inconnues" pour
  l'installer sur un téléphone Android)

Un run prend ~4-6 minutes. Tu peux aussi le relancer manuellement via
**Actions → (nom du workflow) → Run workflow**.

## 3. Le serveur multijoueur (important)

GitHub Actions **compile** le jeu mais ne fait **pas tourner** de serveur en
continu (ce n'est pas son rôle). Pour que le mode "salon privé" / "partie
publique" fonctionne entre plusieurs joueurs, il faut héberger
`server/server.js` quelque part qui reste allumé 24/7. Le plus simple et
gratuit pour commencer :

**Railway** (recommandé, gratuit pour un petit projet) :
1. Va sur railway.app, connecte ton compte GitHub.
2. "New Project" → "Deploy from GitHub repo" → sélectionne `feral-bond`.
3. Dans les paramètres du service, mets **Root Directory** = `server`.
4. Railway détecte le `package.json` et lance `npm start` automatiquement.
5. Une fois déployé, Railway te donne une URL du style
   `https://feral-bond-production.up.railway.app`.
6. Dans le jeu (menu), colle cette URL dans le champ "URL du serveur" —
   utilise `wss://` au lieu de `https://` si besoin (les deux fonctionnent
   selon la config, `wss://` est le protocole websocket sécurisé).

Alternatives équivalentes : **Render.com** (service "Web Service" gratuit,
root directory `server`) ou un petit VPS avec `cd server && npm install &&
npm start` derrière un reverse proxy (nginx + certificat SSL).

Je ne peux pas créer ce compte d'hébergement à ta place (ça demande de
créer un compte et d'entrer des identifiants), mais l'étape ci-dessus prend
2 minutes.

## 4. Développement local (optionnel)

```bash
# Lancer le serveur multijoueur en local
cd server
npm install
npm start
# -> tourne sur http://localhost:3000
# dans le jeu, mets "ws://localhost:3000" comme URL de serveur

# Tester le jeu directement dans un navigateur
# (ouvre simplement www/index.html, ou sers le dossier avec un serveur
# statique quelconque, ex: npx serve www)
```

## Architecture

```
www/                    -> le jeu web (HTML/CSS/JS, moteur Phaser 3)
  js/game/entities/      Player.js, Predator.js
  js/game/systems/       TameSystem.js (règles d'apprivoisement)
  js/game/net/           NetworkManager.js (client Socket.io)
  js/game/scenes/        BootScene (génère les textures), GameScene (jeu)
server/                 -> serveur Node.js + Socket.io (rooms privées/publiques)
electron/               -> emballage desktop (.exe) via electron-builder
capacitor.config.json   -> emballage Android (.apk) via Capacitor
.github/workflows/      -> pipelines CI qui produisent .exe et .apk
```

**Modèle réseau** : le premier joueur d'un salon devient "hôte" et simule
l'IA des prédateurs ; les autres joueurs reçoivent des instantanés (~11
fois/seconde) et se contentent de les afficher. Si l'hôte quitte, un autre
joueur reprend automatiquement la main. C'est un choix volontairement
simple pour un premier jet fonctionnel plutôt qu'une simulation
serveur-autoritaire complète.

## Comment fonctionne l'apprivoisement

1. Ramasse de la viande (🍖, apparaît aléatoirement sur les plateformes).
2. Approche-toi d'un prédateur qui n'est **pas** en train de charger
   (évite les Skitterfang/Bogmaw en état "CHASE"/"ATTACK").
3. Appuie sur **F** pour le nourrir : sa jauge de confiance augmente et il
   se calme temporairement.
4. Répète jusqu'à ce que la jauge atteigne 100% : il devient ton allié,
   te suit, et attaque les prédateurs hostiles à ta place.

## Prochaines étapes suggérées

Ceci est une base solide et jouable, pas un jeu "fini" — pour la suite,
les ajouts les plus impactants seraient : plus d'espèces de prédateurs,
un vrai cycle pluie/danger façon Rain World, une carte plus grande avec
plusieurs biomes, et des vraies animations (sprites dessinés) à la place
des formes vectorielles actuelles. Dis-moi ce que tu veux prioriser et on
continue dessus.
