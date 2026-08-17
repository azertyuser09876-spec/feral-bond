// BootScene.js
// Toutes les textures sont générées par code (formes vectorielles) : aucun
// fichier image externe n'est requis, le jeu tourne 100% hors-ligne.
window.Game = window.Game || {};

window.Game.BootScene = class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {}

  create() {
    this.makePlayerTexture();
    this.makeSkitterfangTexture();
    this.makeBogmawTexture();
    this.makeMeatTexture();
    this.makeGroundTexture();
    this.makeParticleTexture();
    this.scene.start('Game', window.Game.pendingSceneData || { mode: 'solo', playerName: 'joueur' });
  }

  makePlayerTexture() {
    const g = this.add.graphics();
    g.fillStyle(0xe4dcc0, 1);
    g.fillEllipse(16, 22, 22, 30);
    g.fillCircle(16, 8, 11);
    g.fillStyle(0x1a1a1a, 1);
    g.fillCircle(12, 6, 2);
    g.fillCircle(20, 6, 2);
    g.fillStyle(0xb8ac82, 1);
    g.fillEllipse(16, 34, 18, 8);
    g.generateTexture('player_tex', 32, 40);
    g.destroy();
  }

  makeSkitterfangTexture() {
    const g = this.add.graphics();
    const c = window.Game.SPECIES.skitterfang.color;
    g.fillStyle(c, 1);
    g.fillTriangle(4, 30, 34, 30, 30, 6);
    g.fillTriangle(4, 30, 30, 6, 8, 4);
    g.fillStyle(0x2a1208, 1);
    g.fillTriangle(26, 10, 34, 4, 30, 16);
    g.fillCircle(10, 14, 3);
    g.fillStyle(0xffe27a, 1);
    g.fillCircle(10, 14, 1.4);
    g.lineStyle(2, 0x2a1208, 1);
    g.lineBetween(6, 30, 2, 38);
    g.lineBetween(14, 30, 12, 40);
    g.lineBetween(22, 30, 24, 40);
    g.lineBetween(30, 30, 34, 38);
    g.generateTexture('skitterfang_tex', 38, 42);
    g.destroy();
  }

  makeBogmawTexture() {
    const g = this.add.graphics();
    const c = window.Game.SPECIES.bogmaw.color;
    g.fillStyle(c, 1);
    g.fillEllipse(30, 26, 56, 36);
    g.fillStyle(0x2e3a24, 1);
    g.fillEllipse(50, 26, 20, 22);
    g.fillStyle(0x0d0d0d, 1);
    g.fillTriangle(44, 22, 62, 18, 58, 28);
    g.fillTriangle(44, 30, 62, 34, 58, 24);
    g.fillStyle(0xffe27a, 1);
    g.fillCircle(38, 16, 3);
    g.fillCircle(50, 14, 2.6);
    g.generateTexture('bogmaw_tex', 64, 40);
    g.destroy();
  }

  makeMeatTexture() {
    const g = this.add.graphics();
    g.fillStyle(0xb3452f, 1);
    g.fillEllipse(9, 9, 16, 12);
    g.fillStyle(0xe0c9a0, 1);
    g.fillRect(2, 8, 4, 6);
    g.generateTexture('meat_tex', 18, 18);
    g.destroy();
  }

  makeGroundTexture() {
    const g = this.add.graphics();
    g.fillStyle(0x1e2b1c, 1);
    g.fillRect(0, 0, 64, 32);
    g.fillStyle(0x2a3d26, 1);
    g.fillRect(0, 0, 64, 6);
    g.generateTexture('ground_tex', 64, 32);
    g.destroy();
  }

  makeParticleTexture() {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(3, 3, 3);
    g.generateTexture('particle_tex', 6, 6);
    g.destroy();
  }
};
