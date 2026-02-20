// Importamos Express y Socket.io
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Servimos archivos estáticos desde la carpeta public
app.use(express.static("public"));

// Variables de juego
let players = {};
let ball = { x: 300, y: 200, vx: 5, vy: 5 };
let gameStarted = false;
// ready state per player is stored in players[id].ready (bool)
const width = 600;
const height = 400;
const BASE_SPEED = 5;
const SPEED_INCREASE = 1.06; // multiply vx by this on paddle hit
const MAX_SPEED = 12;

// Función para reiniciar la bola
function resetBall() {
  ball.x = width / 2;
  ball.y = height / 2;
  ball.vx = (Math.random() > 0.5 ? 1 : -1) * BASE_SPEED;
  ball.vy = Math.random() * 4 - 2;
}

// Escucha conexiones de clientes
io.on("connection", (socket) => {
  console.log(`Jugador conectado: ${socket.id}`);

  // Asignamos el jugador
  if (Object.keys(players).length < 2) {
    const position = Object.keys(players).length === 0 ? 50 : 550;
    players[socket.id] = {
      y: height / 2 - 50,
      score: 0,
      x: position,
      ready: false,
    };
    socket.emit("playerNumber", Object.keys(players).length);
  } else {
    socket.emit("full", "Juego lleno. Intenta más tarde.");
  }

  // Broadcast lobby update (players + ready states)
  io.emit("lobby", { players, gameStarted });

  // Enviar estado inicial
  socket.emit("gameState", { players, ball, gameStarted });

  // Escuchamos el movimiento del jugador
  socket.on("move", (direction) => {
    if (!players[socket.id]) return;
    const speed = 7; // velocidad más suave
    if (direction === "up") players[socket.id].y -= speed;
    if (direction === "down") players[socket.id].y += speed;

    if (players[socket.id].y < 0) players[socket.id].y = 0;
    if (players[socket.id].y > height - 100)
      players[socket.id].y = height - 100;
  });

  // Ready toggle from client
  socket.on("ready", (val) => {
    if (!players[socket.id]) return;
    players[socket.id].ready = !!val;
    io.emit("lobby", { players, gameStarted });

    // if both connected and both ready, start the game
    const ids = Object.keys(players);
    if (ids.length === 2 && players[ids[0]].ready && players[ids[1]].ready) {
      gameStarted = true;
      // clear ready flags (optional)
      players[ids[0]].ready = false;
      players[ids[1]].ready = false;
      io.emit("start");
    }
  });
  // Desconexión
  socket.on("disconnect", () => {
    console.log(`Jugador desconectado: ${socket.id}`);
    delete players[socket.id];
    gameStarted = false;
    io.emit("lobby", { players, gameStarted });
  });
});

// Actualizar juego y enviar datos a todos los jugadores
setInterval(() => {
  if (!gameStarted) {
    io.emit("gameState", { players, ball, gameStarted });
    return;
  }

  // Movimiento de la bola
  ball.x += ball.vx;
  ball.y += ball.vy;

  // Rebote superior e inferior
  if (ball.y < 0 || ball.y > height) ball.vy *= -1;

  // Rebote con paletas — invertir dirección y aumentar velocidad ligeramente
  for (let id in players) {
    let p = players[id];
    if (
      ball.x < p.x + 10 &&
      ball.x > p.x &&
      ball.y > p.y &&
      ball.y < p.y + 100
    ) {
      // reverse and increase horizontal speed
      ball.vx = -ball.vx * SPEED_INCREASE;
      // small random vertical change for variety
      ball.vy += Math.random() * 1 - 0.5;
      // clamp max horizontal speed
      if (Math.abs(ball.vx) > MAX_SPEED) {
        ball.vx = (ball.vx > 0 ? 1 : -1) * MAX_SPEED;
      }
    }
  }

  // Puntos
  if (ball.x < 0) {
    for (let id in players) if (players[id].x > 300) players[id].score++;
    resetBall();
  }
  if (ball.x > width) {
    for (let id in players) if (players[id].x < 300) players[id].score++;
    resetBall();
  }

  // Verificar ganador
  for (let id in players) {
    if (players[id].score >= 10) {
      io.emit("gameOver", { winner: id });

      // stop game and prepare for restart: keep players so paddles remain
      gameStarted = false;

      // reset scores and positions for next match
      let idx = 0;
      for (let pid in players) {
        players[pid].score = 0;
        players[pid].y = height / 2 - 50;
        players[pid].x = idx === 0 ? 50 : 550;
        idx++;
      }

      resetBall();

      // automatically restart after short delay if two players still connected
      setTimeout(() => {
        if (Object.keys(players).length === 2) {
          gameStarted = true;
          io.emit("start");
        } else {
          io.emit("waiting");
        }
      }, 3000);
    }
  }

  // Enviar estado a todos
  io.emit("gameState", { players, ball, gameStarted });
}, 1000 / 60);

// Iniciamos el servidor
server.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
