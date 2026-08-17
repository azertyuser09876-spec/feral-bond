// NetworkManager.js
// Encapsule toute la communication avec le serveur multijoueur (server/server.js).
// Modèle simple : le premier joueur d'une room est "hôte" et fait autorité
// sur la simulation des prédateurs. Les autres clients reçoivent l'état
// des prédateurs par snapshots et ne font qu'interpoler/afficher.
window.Game = window.Game || {};

window.Game.NetworkManager = class NetworkManager {
  constructor() {
    this.socket = null;
    this.connected = false;
    this.roomCode = null;
    this.isHost = false;
    this.selfId = null;
    this.handlers = {};
  }

  on(event, cb) {
    this.handlers[event] = this.handlers[event] || [];
    this.handlers[event].push(cb);
  }

  emitLocal(event, payload) {
    (this.handlers[event] || []).forEach(cb => cb(payload));
  }

  connect(serverUrl, playerName) {
    return new Promise((resolve, reject) => {
      try {
        this.socket = io(serverUrl, { transports: ['websocket'], timeout: 6000, reconnectionAttempts: 3 });
      } catch (e) {
        reject(e);
        return;
      }

      const failTimer = setTimeout(() => reject(new Error('Connexion au serveur : délai dépassé.')), 7000);

      this.socket.on('connect', () => {
        clearTimeout(failTimer);
        this.connected = true;
        this.selfId = this.socket.id;
        this.playerName = playerName;
        resolve();
      });

      this.socket.on('connect_error', (err) => {
        clearTimeout(failTimer);
        reject(err);
      });

      this.socket.on('room_joined', (data) => {
        this.roomCode = data.code;
        this.isHost = data.isHost;
        this.emitLocal('room_joined', data);
      });

      this.socket.on('player_joined', (data) => this.emitLocal('player_joined', data));
      this.socket.on('player_left', (data) => this.emitLocal('player_left', data));
      this.socket.on('player_state', (data) => this.emitLocal('player_state', data));
      this.socket.on('predator_snapshot', (data) => this.emitLocal('predator_snapshot', data));
      this.socket.on('predator_event', (data) => this.emitLocal('predator_event', data));
      this.socket.on('new_host', (data) => {
        this.isHost = data.hostId === this.selfId;
        this.emitLocal('new_host', data);
      });
      this.socket.on('room_error', (data) => this.emitLocal('room_error', data));
      this.socket.on('disconnect', () => {
        this.connected = false;
        this.emitLocal('disconnected');
      });
    });
  }

  createPrivateRoom() {
    this.socket.emit('create_room', { name: this.playerName });
  }

  joinPublic() {
    this.socket.emit('join_public', { name: this.playerName });
  }

  joinWithCode(code) {
    this.socket.emit('join_room', { code: code.toUpperCase(), name: this.playerName });
  }

  sendPlayerState(state) {
    if (!this.connected) return;
    this.socket.volatile.emit('player_state', state);
  }

  // envoyé uniquement par l'hôte, ~10x/s : positions + états de tous les prédateurs
  sendPredatorSnapshot(snapshot) {
    if (!this.connected || !this.isHost) return;
    this.socket.volatile.emit('predator_snapshot', snapshot);
  }

  // évènements ponctuels et fiables : spawn, mort, nourrissage, apprivoisement
  sendPredatorEvent(evt) {
    if (!this.connected) return;
    this.socket.emit('predator_event', evt);
  }
};
