// GameScene.js
window.Game = window.Game || {};

window.Game.GameScene = class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.mode = data.mode || 'solo';        // 'solo' | 'multiplayer'
    this.network = data.network || null;
    this.playerName = data.playerName || 'joueur';
    this.isHost = this.mode === 'solo' ? true : !!data.isHost;
  }

  create() {
    this.WORLD_W = 3200;
    this.WORLD_H = 720;
    this.physics.world.setBounds(0, 0, this.WORLD_W, this.WORLD_H);
    this.cameras.main.setBounds(0, 0, this.WORLD_W, this.WORLD_H);
    this.cameras.main.setBackgroundColor('#0a120c');

    this.remotePlayers = {};   // netId -> Player
    this.predators = {};       // id -> Predator
    this.foodPickups = [];
    this.lastSnapshotSent = 0;
    this.lastStateSent = 0;

    this.buildBackdrop();
    const groundGroup = this.buildLevel();

    this.localPlayer = new window.Game.Player(this, 160, 400, this.playerName, true);
    this.physics.add.collider(this.localPlayer, groundGroup);
    this.cameras.main.startFollow(this.localPlayer, true, 0.12, 0.12);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({ q: 'Q', d: 'D', z: 'Z', s: 'S', f: 'F' });
    this.input.keyboard.on('keydown-F', () => this.tryFeedNearest());

    this.groundGroup = groundGroup;

    // spawn de départ (l'hôte décide, les autres attendent les events réseau)
    if (this.isHost) {
      this.spawnInitialWorld();
    }

    this.setupNetworkHandlers();
    this.buildHUD();

    this.time.addEvent({ delay: 4000, loop: true, callback: () => this.maybeSpawnFood() });
  }

  buildBackdrop() {
    const g = this.add.graphics().setScrollFactor(0.3);
    g.fillGradientStyle(0x0d1a10, 0x0d1a10, 0x040604, 0x040604, 1);
    g.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 18; i++) {
      const gg = this.add.graphics().setScrollFactor(0.5 + Math.random() * 0.2);
      gg.fillStyle(0x162417, 1);
      const x = Phaser.Math.Between(0, this.WORLD_W);
      const h = Phaser.Math.Between(120, 380);
      gg.fillTriangle(x, 720, x + 160, 720, x + 80, 720 - h);
    }
  }

  buildLevel() {
    const group = this.physics.add.staticGroup();
    const segs = [
      [0, 690, 3200, 60],
      [260, 560, 220, 24],
      [560, 470, 180, 24],
      [820, 560, 200, 24],
      [1120, 400, 220, 24],
      [1420, 500, 180, 24],
      [1680, 380, 240, 24],
      [2000, 540, 200, 24],
      [2280, 420, 200, 24],
      [2560, 560, 220, 24],
      [2850, 460, 260, 24]
    ];
    for (const [x, y, w, h] of segs) {
      const tiles = Math.ceil(w / 64);
      for (let i = 0; i < tiles; i++) {
        const tile = group.create(x + i * 64 + 32, y + h / 2, 'ground_tex');
        tile.setDisplaySize(64, h);
        tile.refreshBody();
      }
    }
    this.platformDefs = segs;
    return group;
  }

  spawnInitialWorld() {
    const spawnDefs = [
      { x: 620, y: 400, species: 'skitterfang' },
      { x: 900, y: 400, species: 'skitterfang' },
      { x: 1450, y: 440, species: 'skitterfang' },
      { x: 1180, y: 340, species: 'bogmaw' },
      { x: 2050, y: 480, species: 'bogmaw' },
      { x: 2350, y: 360, species: 'skitterfang' },
      { x: 2900, y: 400, species: 'skitterfang' }
    ];
    for (const def of spawnDefs) {
      this.spawnPredator(def.species, def.x, def.y);
    }
    for (let i = 0; i < 6; i++) this.maybeSpawnFood();
  }

  spawnPredator(species, x, y, id) {
    const pred = new window.Game.Predator(this, x, y, species, id);
    this.physics.add.collider(pred, this.groundGroup);
    this.predators[pred.id] = pred;
    if (this.mode === 'multiplayer' && this.isHost) {
      this.network.sendPredatorEvent({ type: 'spawn', id: pred.id, species, x, y });
    }
    return pred;
  }

  maybeSpawnFood() {
    if (this.foodPickups.length >= 8) return;
    const x = Phaser.Math.Between(100, this.WORLD_W - 100);
    const y = Phaser.Math.Between(150, 380);
    const meat = this.physics.add.sprite(x, y, 'meat_tex');
    meat.setGravityY(0);
    this.foodPickups.push(meat);
    this.physics.add.overlap(this.localPlayer, meat, () => this.collectFood(meat));
  }

  collectFood(meat) {
    if (!meat.active) return;
    meat.destroy();
    this.foodPickups = this.foodPickups.filter(m => m !== meat);
    this.localPlayer.food = Math.min(window.Game.TameSystem.MAX_FOOD, this.localPlayer.food + 1);
  }

  tryFeedNearest() {
    let nearest = null, best = 9999;
    for (const id in this.predators) {
      const p = this.predators[id];
      if (!p.active) continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y, this.localPlayer.x, this.localPlayer.y);
      if (d < best) { best = d; nearest = p; }
    }
    if (!nearest) return;
    if (!window.Game.TameSystem.canFeed(nearest, this.localPlayer)) return;

    const justTamed = window.Game.TameSystem.feed(nearest, this.localPlayer);
    this.flashHint(justTamed ? `${nearest.spec.label} vous fait désormais confiance.` : 'Nourri.');

    if (this.mode === 'multiplayer') {
      this.network.sendPredatorEvent({
        type: 'feed', id: nearest.id, bond: nearest.bond, tamed: nearest.tamed, byPlayer: this.network.selfId
      });
    }
  }

  onPredatorAttack(predator, target) {
    if (target === this.localPlayer) {
      this.localPlayer.takeDamage(predator.spec.damage);
    }
  }

  onPredatorDied(predator) {
    delete this.predators[predator.id];
    if (this.mode === 'multiplayer' && this.isHost) {
      this.network.sendPredatorEvent({ type: 'death', id: predator.id });
    }
  }

  setupNetworkHandlers() {
    if (this.mode !== 'multiplayer') return;
    const net = this.network;

    net.on('player_joined', (data) => {
      if (data.id === net.selfId) return;
      const rp = new window.Game.Player(this, data.x || 160, data.y || 400, data.name, false);
      this.physics.add.collider(rp, this.groundGroup);
      this.remotePlayers[data.id] = rp;
      // si on est l'hôte, on renvoie l'état complet du monde au nouvel arrivant
      if (this.isHost) {
        for (const id in this.predators) {
          const p = this.predators[id];
          net.sendPredatorEvent({ type: 'spawn', id: p.id, species: p.speciesKey, x: p.x, y: p.y, targetOnly: data.id });
        }
      }
    });

    net.on('player_left', (data) => {
      const rp = this.remotePlayers[data.id];
      if (rp) { rp.nameLabel.destroy(); rp.destroy(); delete this.remotePlayers[data.id]; }
    });

    net.on('player_state', (data) => {
      const rp = this.remotePlayers[data.id];
      if (rp) {
        rp.x = data.x; rp.y = data.y; rp.flipX = data.flipX;
        rp.health = data.health;
      }
    });

    net.on('predator_snapshot', (data) => {
      if (this.isHost) return; // l'hôte est déjà la source de vérité
      for (const s of data.list) {
        const p = this.predators[s.id];
        if (p && p.active) {
          p.x = s.x; p.y = s.y; p.flipX = s.flipX;
          p.state = s.state; p.bond = s.bond; p.tamed = s.tamed; p.health = s.health;
        }
      }
    });

    net.on('predator_event', (data) => {
      if (data.type === 'spawn' && !this.predators[data.id]) {
        this.spawnPredator(data.species, data.x, data.y, data.id);
      } else if (data.type === 'feed' && this.predators[data.id]) {
        const p = this.predators[data.id];
        p.bond = data.bond; p.tamed = data.tamed;
        if (data.tamed) p.state = 'TAMED_FOLLOW';
      } else if (data.type === 'death' && this.predators[data.id]) {
        this.predators[data.id].destroyPredator();
      }
    });

    net.on('new_host', (data) => {
      const wasHost = this.isHost;
      this.isHost = data.hostId === net.selfId;
      if (this.isHost && !wasHost) {
        this.flashHint("Vous êtes maintenant l'hôte de la partie.");
      }
    });

    net.on('disconnected', () => this.flashHint('Connexion au serveur perdue.'));
  }

  buildHUD() {
    this.hudEl = document.getElementById('hud');
    this.hudEl.classList.remove('hidden');
    this.bondPanelEl = document.getElementById('bond-panel');
    this.hintEl = document.getElementById('hint-text');
    this.roomCodeEl = document.getElementById('room-code-display');
    if (this.mode === 'multiplayer' && this.network.roomCode) {
      this.roomCodeEl.textContent = `Salon : ${this.network.roomCode}`;
    } else {
      this.roomCodeEl.textContent = 'Solo';
    }
  }

  flashHint(text) {
    this.hintEl.textContent = text;
    this.hintEl.classList.add('show');
    if (this._hintTimer) clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => this.hintEl.classList.remove('show'), 2200);
  }

  updateHUD() {
    const companions = Object.values(this.predators).filter(p => p.tamed);
    let html = `<div class="bond-entry">❤ ${Math.round(this.localPlayer.health)} / 100 &nbsp; 🍖 ${this.localPlayer.food}</div>`;
    for (const c of companions) {
      html += `<div class="bond-entry">${c.spec.label} (allié)<div class="bar-track"><div class="bar-fill" style="width:100%"></div></div></div>`;
    }
    // proche mais pas encore apprivoisé -> montrer la jauge de bond
    for (const id in this.predators) {
      const p = this.predators[id];
      if (p.tamed || !p.active) continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y, this.localPlayer.x, this.localPlayer.y);
      if (d < 160 && p.bond > 0) {
        html += `<div class="bond-entry">${p.spec.label}<div class="bar-track"><div class="bar-fill" style="width:${p.bond}%"></div></div></div>`;
      }
    }
    this.bondPanelEl.innerHTML = html;

    // indice contextuel
    let hint = '';
    for (const id in this.predators) {
      const p = this.predators[id];
      if (window.Game.TameSystem.canFeed(p, this.localPlayer)) { hint = 'Appuie sur F pour nourrir'; break; }
    }
    if (hint) this.flashHint(hint);
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.localPlayer.handleInput(this.cursors, this.keys, dt);
    this.localPlayer.syncLabel();
    if (this.localPlayer.health <= 0) this.respawnLocalPlayer();

    const allPredators = Object.values(this.predators);
    for (const p of allPredators) {
      if (!p.active) continue;
      if (this.isHost) {
        p.updateAI(dt, this.localPlayer, allPredators);
      }
    }

    for (const id in this.remotePlayers) this.remotePlayers[id].syncLabel();

    if (this.mode === 'multiplayer') {
      if (time - this.lastStateSent > 66) { // ~15Hz
        this.lastStateSent = time;
        this.network.sendPlayerState({
          x: this.localPlayer.x, y: this.localPlayer.y,
          flipX: this.localPlayer.flipX, health: this.localPlayer.health
        });
      }
      if (this.isHost && time - this.lastSnapshotSent > 90) { // ~11Hz
        this.lastSnapshotSent = time;
        const list = allPredators.map(p => ({
          id: p.id, x: p.x, y: p.y, flipX: p.flipX, state: p.state,
          bond: p.bond, tamed: p.tamed, health: p.health
        }));
        this.network.sendPredatorSnapshot({ list });
      }
    }

    this.updateHUD();
  }

  respawnLocalPlayer() {
    this.localPlayer.health = this.localPlayer.maxHealth;
    this.localPlayer.setPosition(160, 400);
    this.flashHint('Vous vous êtes réfugié... la meute vous a laissé filer.');
  }
};
