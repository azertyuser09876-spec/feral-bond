// main.js
// Relie le menu (DOM) au moteur Phaser et à la connexion multijoueur.
(function () {
  let phaserGame = null;

  function boot(mode, opts) {
    window.Game.pendingSceneData = Object.assign({ mode }, opts);
    document.getElementById('menu-screen').style.display = 'none';

    const config = {
      type: Phaser.AUTO,
      parent: 'game-container',
      width: Math.min(window.innerWidth, 1280),
      height: Math.min(window.innerHeight, 720),
      backgroundColor: '#0a120c',
      physics: { default: 'arcade', arcade: { gravity: { y: 900 }, debug: false } },
      scene: [window.Game.BootScene, window.Game.GameScene]
    };

    phaserGame = new Phaser.Game(config);

    window.addEventListener('resize', () => {
      if (!phaserGame) return;
      phaserGame.scale.resize(Math.min(window.innerWidth, 1280), Math.min(window.innerHeight, 720));
    });
  }

  const statusEl = document.getElementById('menu-status');
  const setStatus = (msg, isError) => {
    statusEl.textContent = msg;
    statusEl.style.color = isError ? '#e0685a' : '#e0b355';
  };

  document.getElementById('btn-solo').addEventListener('click', () => {
    const name = document.getElementById('player-name').value.trim() || 'joueur';
    boot('solo', { playerName: name });
  });

  async function connectAndGo(joinFn) {
    const name = document.getElementById('player-name').value.trim() || 'joueur';
    const url = document.getElementById('server-url').value.trim();
    if (!url) { setStatus("Indique une URL de serveur multijoueur (voir README).", true); return; }

    setStatus('Connexion au serveur...');
    const net = new window.Game.NetworkManager();
    try {
      await net.connect(url, name);
    } catch (e) {
      setStatus("Impossible de joindre ce serveur. Vérifie l'URL et qu'il tourne bien.", true);
      return;
    }

    net.on('room_error', (data) => setStatus(data.message || 'Erreur de salon.', true));
    net.on('room_joined', (data) => {
      setStatus('');
      boot('multiplayer', { network: net, playerName: name, isHost: data.isHost });
    });

    joinFn(net);
  }

  document.getElementById('btn-create-private').addEventListener('click', () => {
    connectAndGo((net) => net.createPrivateRoom());
  });
  document.getElementById('btn-join-public').addEventListener('click', () => {
    connectAndGo((net) => net.joinPublic());
  });
  document.getElementById('btn-join-code').addEventListener('click', () => {
    const code = document.getElementById('join-code').value.trim();
    if (!code) { setStatus('Entre un code de partie.', true); return; }
    connectAndGo((net) => net.joinWithCode(code));
  });
})();
