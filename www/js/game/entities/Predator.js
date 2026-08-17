// Predator.js
// Créature sauvage : chasse le joueur par défaut, peut être apprivoisée
// puis devient un allié qui combat pour vous.
window.Game = window.Game || {};

window.Game.SPECIES = {
  skitterfang: {
    key: 'skitterfang',
    label: 'Skitterfang',
    color: 0xd6613a,
    scale: 0.55,
    speed: 150,
    chaseSpeed: 230,
    detectRadius: 220,
    attackRadius: 30,
    damage: 8,
    health: 30,
    fleeBelowHealth: 10,
    packHunter: true
  },
  bogmaw: {
    key: 'bogmaw',
    label: 'Bogmaw',
    color: 0x4a5e3a,
    scale: 1.05,
    speed: 70,
    chaseSpeed: 120,
    detectRadius: 170,
    attackRadius: 40,
    damage: 22,
    health: 70,
    fleeBelowHealth: 0, // ne fuit jamais, un bogmaw va jusqu'au bout
    packHunter: false
  }
};

window.Game.Predator = class Predator extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, speciesKey, id) {
    const spec = window.Game.SPECIES[speciesKey];
    super(scene, x, y, spec.key + '_tex');
    this.id = id || Phaser.Math.RND.uuid();
    this.spec = spec;
    this.speciesKey = speciesKey;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setScale(spec.scale);
    this.setCollideWorldBounds(true);
    this.setBounce(0.05);
    this.body.setSize(this.width * 0.7, this.height * 0.7);

    this.state = 'PATROL';
    this.bond = 0;
    this.tamed = false;
    this.calmTimer = 0;
    this.health = spec.health;
    this.maxHealth = spec.health;
    this.patrolDir = Math.random() < 0.5 ? -1 : 1;
    this.patrolTimer = Phaser.Math.Between(1, 3);
    this.attackCooldown = 0;
    this.isHost = true; // overridden to false on remote-simulated clients
  }

  takeDamage(amount, sourceIsPlayerOrAlly) {
    this.health -= amount;
    if (this.health <= 0) {
      this.destroyPredator();
      return true;
    }
    if (!this.tamed && this.spec.fleeBelowHealth > 0 && this.health <= this.spec.fleeBelowHealth) {
      this.state = 'FLEE';
    } else if (!this.tamed && sourceIsPlayerOrAlly) {
      this.state = 'CHASE';
    }
    return false;
  }

  destroyPredator() {
    if (this.scene && this.scene.onPredatorDied) this.scene.onPredatorDied(this);
    this.destroy();
  }

  // IA appelée uniquement sur le client "hôte" de la simulation (voir GameScene / NetworkManager)
  updateAI(dt, player, allPredators) {
    if (!this.active) return;
    window.Game.TameSystem.decay(this, dt);
    if (this.calmTimer > 0) this.calmTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    const distToPlayer = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    if (this.tamed) {
      this.updateTamedBehavior(dt, player, allPredators);
      return;
    }

    switch (this.state) {
      case 'PATROL':
        this.doPatrol(dt);
        if (distToPlayer < this.spec.detectRadius && this.calmTimer <= 0) {
          this.state = 'ALERT';
          this.alertTimer = 0.8;
        }
        break;

      case 'ALERT':
        this.setVelocityX(0);
        this.alertTimer -= dt;
        if (this.calmTimer > 0) {
          this.state = 'PATROL';
        } else if (this.alertTimer <= 0) {
          this.state = 'CHASE';
        }
        break;

      case 'CHASE': {
        const dir = Math.sign(player.x - this.x) || 1;
        this.setVelocityX(dir * this.spec.chaseSpeed);
        this.flipX = dir < 0;
        if (distToPlayer <= this.spec.attackRadius && this.attackCooldown <= 0) {
          this.state = 'ATTACK';
        }
        if (distToPlayer > this.spec.detectRadius * 1.6) {
          this.state = 'PATROL';
        }
        break;
      }

      case 'ATTACK':
        this.setVelocityX(0);
        if (this.attackCooldown <= 0) {
          if (this.scene && this.scene.onPredatorAttack) this.scene.onPredatorAttack(this, player);
          this.attackCooldown = 1.1;
        }
        this.state = 'CHASE';
        break;

      case 'FLEE': {
        const dir = -(Math.sign(player.x - this.x) || 1);
        this.setVelocityX(dir * this.spec.chaseSpeed * 1.1);
        this.flipX = dir < 0;
        if (distToPlayer > this.spec.detectRadius * 2) {
          this.health = Math.min(this.maxHealth, this.health + 5 * dt);
          this.state = 'PATROL';
        }
        break;
      }
    }
  }

  doPatrol(dt) {
    this.patrolTimer -= dt;
    if (this.patrolTimer <= 0) {
      this.patrolDir *= -1;
      this.patrolTimer = Phaser.Math.Between(1, 3);
    }
    this.setVelocityX(this.patrolDir * this.spec.speed * 0.4);
    this.flipX = this.patrolDir < 0;
    if (this.body.blocked.left) this.patrolDir = 1;
    if (this.body.blocked.right) this.patrolDir = -1;
  }

  // Compagnon apprivoisé : suit le joueur, protège-le des prédateurs hostiles proches
  updateTamedBehavior(dt, player, allPredators) {
    let target = null;
    let bestDist = this.spec.detectRadius;
    for (const p of allPredators) {
      if (p === this || p.tamed || !p.active) continue;
      const d = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);
      const dToPlayer = Phaser.Math.Distance.Between(p.x, p.y, player.x, player.y);
      if (dToPlayer < 260 && d < bestDist) {
        bestDist = d;
        target = p;
      }
    }

    if (target) {
      const dir = Math.sign(target.x - this.x) || 1;
      this.setVelocityX(dir * this.spec.chaseSpeed);
      this.flipX = dir < 0;
      const d = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
      if (d <= this.spec.attackRadius + 6 && this.attackCooldown <= 0) {
        target.takeDamage(this.spec.damage, true);
        this.attackCooldown = 0.9;
      }
      return;
    }

    // sinon, suit le joueur à distance respectueuse
    const distToPlayer = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    if (distToPlayer > 90) {
      const dir = Math.sign(player.x - this.x) || 1;
      this.setVelocityX(dir * this.spec.speed);
      this.flipX = dir < 0;
    } else {
      this.setVelocityX(0);
    }
  }
};
