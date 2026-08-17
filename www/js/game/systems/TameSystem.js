// TameSystem.js
// Règles du lien de confiance (bond) entre le joueur et les prédateurs.
window.Game = window.Game || {};

window.Game.TameSystem = {
  BOND_PER_FEED: 22,          // gain de bond par nourrissage réussi
  BOND_DECAY_PER_SEC: 0.6,    // le bond redescend lentement si on ne revient pas nourrir
  TAME_THRESHOLD: 100,        // bond nécessaire pour apprivoiser définitivement
  CALM_ON_FEED_SEC: 6,        // durée pendant laquelle la bête reste calme après un nourrissage
  FEED_RANGE: 46,             // distance px pour pouvoir nourrir
  MAX_FOOD: 5,

  // Peut-on tenter de nourrir cette créature maintenant ?
  canFeed(predator, player) {
    if (predator.tamed) return false;
    if (player.food <= 0) return false;
    if (predator.state === 'CHASE' || predator.state === 'ATTACK') return false;
    const dist = Phaser.Math.Distance.Between(predator.x, predator.y, player.x, player.y);
    return dist <= this.FEED_RANGE;
  },

  // Applique un nourrissage
  feed(predator, player) {
    player.food -= 1;
    predator.bond = Math.min(this.TAME_THRESHOLD, predator.bond + this.BOND_PER_FEED);
    predator.calmTimer = this.CALM_ON_FEED_SEC;
    predator.state = 'ALERT';
    if (predator.bond >= this.TAME_THRESHOLD && !predator.tamed) {
      predator.tamed = true;
      predator.state = 'TAMED_FOLLOW';
      return true; // vient d'être apprivoisé
    }
    return false;
  },

  decay(predator, dt) {
    if (predator.tamed) return;
    if (predator.bond > 0) {
      predator.bond = Math.max(0, predator.bond - this.BOND_DECAY_PER_SEC * dt);
    }
  }
};
