// server.js
// Serveur multijoueur minimal pour FERAL BOND.
// Rôle du serveur : matchmaking (code privé / liste publique) + relais des
// messages entre joueurs d'une même room. Il ne simule PAS les prédateurs :
// c'est le premier joueur de la room (l'hôte) qui fait autorité sur leur IA,
// le serveur se contente de relayer ses snapshots aux autres joueurs.
//
// Déploiement : Railway, Render, Fly.io, un VPS... N'importe quel hébergeur
// Node.js qui expose un port TCP fonctionne. Voir le README à la racine.

const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS_PER_ROOM = 6;

const app = express();
app.get('/', (req, res) => res.send('FERAL BOND server OK'));
app.get('/health', (req, res) => res.json({ ok: true, rooms: rooms.size }));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// code -> { code, players: Map(socketId -> {name}), hostId, isPublic }
const rooms = new Map();

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function roomInfo(room) {
  return { code: room.code, count: room.players.size };
}

function joinRoom(socket, room, name, isHost) {
  socket.join(room.code);
  room.players.set(socket.id, { name });
  socket.data.roomCode = room.code;
  socket.emit('room_joined', { code: room.code, isHost });
  if (!isHost) {
    socket.to(room.code).emit('player_joined', { id: socket.id, name });
  }
}

io.on('connection', (socket) => {
  socket.on('create_room', ({ name }) => {
    const code = genCode();
    const room = { code, players: new Map(), hostId: socket.id, isPublic: false };
    rooms.set(code, room);
    joinRoom(socket, room, name, true);
  });

  socket.on('join_room', ({ code, name }) => {
    const room = rooms.get((code || '').toUpperCase());
    if (!room) return socket.emit('room_error', { message: 'Ce code de partie est introuvable.' });
    if (room.players.size >= MAX_PLAYERS_PER_ROOM) return socket.emit('room_error', { message: 'Cette partie est complète.' });
    joinRoom(socket, room, name, false);
  });

  socket.on('join_public', ({ name }) => {
    let target = null;
    for (const room of rooms.values()) {
      if (room.isPublic && room.players.size < MAX_PLAYERS_PER_ROOM) { target = room; break; }
    }
    if (!target) {
      const code = genCode();
      target = { code, players: new Map(), hostId: socket.id, isPublic: true };
      rooms.set(code, target);
      joinRoom(socket, target, name, true);
    } else {
      joinRoom(socket, target, name, false);
    }
  });

  socket.on('player_state', (data) => {
    const code = socket.data.roomCode;
    if (!code) return;
    socket.to(code).emit('player_state', Object.assign({ id: socket.id }, data));
  });

  socket.on('predator_snapshot', (data) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room || room.hostId !== socket.id) return; // seul l'hôte peut envoyer des snapshots
    socket.to(code).emit('predator_snapshot', data);
  });

  socket.on('predator_event', (data) => {
    const code = socket.data.roomCode;
    if (!code) return;
    socket.to(code).emit('predator_event', data);
  });

  socket.on('disconnect', () => {
    const code = socket.data.roomCode;
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    room.players.delete(socket.id);
    socket.to(code).emit('player_left', { id: socket.id });

    if (room.players.size === 0) {
      rooms.delete(code);
      return;
    }
    if (room.hostId === socket.id) {
      const nextHostId = room.players.keys().next().value;
      room.hostId = nextHostId;
      io.to(code).emit('new_host', { hostId: nextHostId });
    }
  });
});

server.listen(PORT, () => {
  console.log(`FERAL BOND server listening on port ${PORT}`);
});
