// Player.js
window.Game = window.Game || {};

window.Game.Player = class PlayerEntity extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, playerName, isLocal) {
    super(scene, x, y, 'player_tex');
    this.playerName = playerName || 'joueur';
    this.isLocal = isLocal;
    this.netId = null;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setCollideWorldBounds(true);
    this.setBounce(0);
    this.setDragX(900);
    this.body.setSize(this.width * 0.6, this.height * 0.85);

    this.speed = 195;
    this.jumpForce = 430;
    this.health = 100;
    this.maxHealth = 100;
    this.food = 3;
    this.invuln = 0;

    if (isLocal) {
      this.nameLabel = scene.add.text(x, y - 34, this.playerName, {
        fontSize: '12px', color: '#cdf5d8', fontFamily: 'Trebuchet MS'
      }).setOrigin(0.5);
    } else {
      this.nameLabel = scene.add.text(x, y - 34, this.playerName, {
        fontSize: '12px', color: '#8fb7ff', fontFamily: 'Trebuchet MS'
      }).setOrigin(0.5);
    }
  }

  handleInput(cursors, keys, dt) {
    if (!this.isLocal || !this.active) return;
    const onGround = this.body.blocked.down || this.body.touching.down;

    if (cursors.left.isDown || keys.q.isDown) {
      this.setVelocityX(-this.speed);
      this.flipX = true;
    } else if (cursors.right.isDown || keys.d.isDown) {
      this.setVelocityX(this.speed);
      this.flipX = false;
    }

    if ((cursors.up.isDown || keys.z.isDown || cursors.space.isDown) && onGround) {
      this.setVelocityY(-this.jumpForce);
    }

    if (this.invuln > 0) this.invuln -= dt;
  }

  takeDamage(amount) {
    if (this.invuln > 0) return;
    this.health = Math.max(0, this.health - amount);
    this.invuln = 0.8;
    this.setTint(0xff6b6b);
    this.scene.time.delayedCall(150, () => this.clearTint());
  }

  syncLabel() {
    if (this.nameLabel) {
      this.nameLabel.x = this.x;
      this.nameLabel.y = this.y - 34;
    }
  }
};
