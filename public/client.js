const socket = io();
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_W = 600;
const GAME_H = 400;

let playerNumber;
let players = {};
let ball = { x: 0, y: 0 };

// Local mode state
const localToggle = document.getElementById("localToggle");
const startLocalBtn = document.getElementById("startLocal");
const readyBtn = document.getElementById("readyBtn");
let isReady = false;
let localMode = false;
let localRunning = false;
let localPlayers = [
  { x: 50, y: GAME_H / 2 - 50, score: 0 },
  { x: 550, y: GAME_H / 2 - 50, score: 0 },
];
let localBall = { x: GAME_W / 2, y: GAME_H / 2, vx: 5, vy: 3 };
let localInterval = null;
// local physics constants (kept consistent with server)
const LOCAL_BASE_SPEED = 5;
const LOCAL_SPEED_INCREASE = 1.06;
const LOCAL_MAX_SPEED = 12;

const overlay = document.getElementById("overlay");
const scoreLeftEl = document.getElementById("scoreLeft");
const scoreRightEl = document.getElementById("scoreRight");

// Movement flags (multiplayer uses `movement`; local uses `movementLocal`)
const movement = { up: false, down: false };
const movementLocal = {
  leftUp: false,
  leftDown: false,
  rightUp: false,
  rightDown: false,
};

// Keyboard
document.addEventListener("keydown", (e) => {
  if (localMode) {
    if (e.key === "w") movementLocal.leftUp = true;
    if (e.key === "s") movementLocal.leftDown = true;
    if (e.key === "ArrowUp") movementLocal.rightUp = true;
    if (e.key === "ArrowDown") movementLocal.rightDown = true;
    return;
  }

  if (playerNumber === 1) {
    if (e.key === "w") movement.up = true;
    if (e.key === "s") movement.down = true;
  } else if (playerNumber === 2) {
    if (e.key === "ArrowUp") movement.up = true;
    if (e.key === "ArrowDown") movement.down = true;
  }
});
document.addEventListener("keyup", (e) => {
  if (localMode) {
    if (e.key === "w") movementLocal.leftUp = false;
    if (e.key === "s") movementLocal.leftDown = false;
    if (e.key === "ArrowUp") movementLocal.rightUp = false;
    if (e.key === "ArrowDown") movementLocal.rightDown = false;
    return;
  }

  if (playerNumber === 1) {
    if (e.key === "w") movement.up = false;
    if (e.key === "s") movement.down = false;
  } else if (playerNumber === 2) {
    if (e.key === "ArrowUp") movement.up = false;
    if (e.key === "ArrowDown") movement.down = false;
  }
});

// Send movement frequently
setInterval(() => {
  if (localMode) return; // local mode handles movement locally
  if (movement.up) socket.emit("move", "up");
  if (movement.down) socket.emit("move", "down");
}, 1000 / 60);

// Responsive canvas: keep logical game resolution but scale visually
function fitCanvas() {
  const outer = canvas.parentElement;
  const maxWidth = Math.min(window.innerWidth * 0.95, 900);
  const displayW = Math.min(maxWidth, outer.clientWidth || maxWidth);
  canvas.style.width = displayW + "px";
  canvas.style.height = (displayW * GAME_H) / GAME_W + "px";
  // ensure internal drawing uses logical resolution
  canvas.width = GAME_W;
  canvas.height = GAME_H;
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

// Socket events
socket.on("playerNumber", (num) => {
  playerNumber = num;
});

socket.on("gameState", (state) => {
  // ignore server updates when running local mode
  if (localMode && localRunning) return;

  players = state.players;
  ball = state.ball;
  // Show waiting overlay when game hasn't started
  if (state.gameStarted) {
    if (overlay) overlay.style.display = "none";
  } else {
    if (overlay) {
      overlay.textContent = "Esperando oponente...";
      overlay.style.display = "block";
    }
  }
  draw();
});

socket.on("full", (msg) => alert(msg));
socket.on("start", () => {
  if (overlay) overlay.style.display = "none";
});
socket.on("waiting", () => {
  if (overlay) {
    overlay.textContent = "Esperando oponente...";
    overlay.style.display = "block";
  }
});

// lobby updates including ready state
socket.on("lobby", (state) => {
  // ignore server updates when running local mode
  if (localMode && localRunning) return;

  players = state.players || {};
  // reflect ready state for this client if present
  if (socket.id && players[socket.id]) isReady = !!players[socket.id].ready;
  updateReadyButton();

  if (state.gameStarted) {
    if (overlay) overlay.style.display = "none";
  } else {
    if (overlay) {
      overlay.textContent =
        Object.keys(players).length < 2
          ? "Esperando oponente..."
          : "Presiona Ready para iniciar";
      overlay.style.display = "block";
    }
  }
  draw();
});
socket.on("gameOver", (data) => {
  if (overlay) {
    const you = data.winner === socket.id;
    overlay.textContent = you
      ? "¡Ganaste! Reiniciando..."
      : "Perdiste — Reiniciando...";
    overlay.style.display = "block";
  }
});

// Local game logic
function resetLocal() {
  localPlayers[0].y = GAME_H / 2 - 50;
  localPlayers[1].y = GAME_H / 2 - 50;
  localPlayers[0].score = 0;
  localPlayers[1].score = 0;
  localBall.x = GAME_W / 2;
  localBall.y = GAME_H / 2;
  localBall.vx = (Math.random() > 0.5 ? 1 : -1) * LOCAL_BASE_SPEED;
  localBall.vy = Math.random() * 4 - 2;
}

function startLocalGame() {
  if (localRunning) return;
  localMode = true;
  localRunning = true;
  resetLocal();
  if (overlay) overlay.style.display = "none";

  localInterval = setInterval(() => {
    // paddle movement
    const speed = 6;
    if (movementLocal.leftUp) localPlayers[0].y -= speed;
    if (movementLocal.leftDown) localPlayers[0].y += speed;
    if (movementLocal.rightUp) localPlayers[1].y -= speed;
    if (movementLocal.rightDown) localPlayers[1].y += speed;
    // clamp
    for (let p of localPlayers) {
      if (p.y < 0) p.y = 0;
      if (p.y > GAME_H - 100) p.y = GAME_H - 100;
    }

    // ball physics
    localBall.x += localBall.vx;
    localBall.y += localBall.vy;
    if (localBall.y < 0 || localBall.y > GAME_H) localBall.vy *= -1;

    // collisions: reverse and slightly increase speed, clamp
    for (let p of localPlayers) {
      if (
        localBall.x < p.x + 12 &&
        localBall.x > p.x - 12 &&
        localBall.y > p.y &&
        localBall.y < p.y + 100
      ) {
        localBall.vx = -localBall.vx * LOCAL_SPEED_INCREASE;
        localBall.vy += Math.random() * 1 - 0.5;
        if (Math.abs(localBall.vx) > LOCAL_MAX_SPEED) {
          localBall.vx = (localBall.vx > 0 ? 1 : -1) * LOCAL_MAX_SPEED;
        }
      }
    }

    // scoring
    if (localBall.x < 0) {
      localPlayers[1].score++;
      resetLocal();
    }
    if (localBall.x > GAME_W) {
      localPlayers[0].score++;
      resetLocal();
    }

    // winner
    for (let i = 0; i < 2; i++) {
      if (localPlayers[i].score >= 10) {
        if (overlay) {
          overlay.textContent =
            (i === 0 ? "Jugador 1 ganó! " : "Jugador 2 ganó! ") +
            "Reiniciando...";
          overlay.style.display = "block";
        }
        // stop and restart after delay
        clearInterval(localInterval);
        localRunning = false;
        setTimeout(() => {
          if (localToggle && localToggle.checked) startLocalGame();
          else localMode = false;
        }, 2500);
      }
    }

    // draw local state
    // copy localPlayers/localBall into drawing variables
    players = {};
    // create temporary ids so draw() can use same code path
    players["p1"] = {
      x: localPlayers[0].x,
      y: localPlayers[0].y,
      score: localPlayers[0].score,
    };
    players["p2"] = {
      x: localPlayers[1].x,
      y: localPlayers[1].y,
      score: localPlayers[1].score,
    };
    ball = { x: localBall.x, y: localBall.y };
    draw();
  }, 1000 / 60);
}

function stopLocalGame() {
  localMode = false;
  localRunning = false;
  if (localInterval) clearInterval(localInterval);
  if (overlay) overlay.style.display = "block";
}

if (startLocalBtn)
  startLocalBtn.addEventListener("click", () => {
    // start local regardless, check the box visually
    if (localToggle) localToggle.checked = true;
    startLocalGame();
  });

if (localToggle)
  localToggle.addEventListener("change", () => {
    if (!localToggle.checked) stopLocalGame();
  });

// Ready button (multiplayer)
if (readyBtn) {
  readyBtn.addEventListener("click", () => {
    if (localMode) return; // no ready in local mode
    isReady = !isReady;
    socket.emit("ready", isReady);
    updateReadyButton();
  });
}

function updateReadyButton() {
  if (!readyBtn) return;
  if (localMode) {
    readyBtn.classList.add("btn--muted");
    readyBtn.textContent = "Ready";
    return;
  }
  readyBtn.classList.remove("btn--muted");
  if (isReady) {
    readyBtn.classList.add("ready-on");
    readyBtn.textContent = "Ready ✓";
  } else {
    readyBtn.classList.remove("ready-on");
    readyBtn.textContent = "Ready";
  }
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function draw() {
  // background subtle gradient
  const g = ctx.createLinearGradient(0, 0, 0, GAME_H);
  g.addColorStop(0, "#02020a");
  g.addColorStop(1, "#000814");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GAME_W, GAME_H);

  // central dashed line with glow
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.shadowColor = "rgba(255,255,255,0.02)";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(GAME_W / 2, 0);
  ctx.lineTo(GAME_W / 2, GAME_H);
  ctx.stroke();
  ctx.restore();

  // ball
  ctx.save();
  ctx.fillStyle = "#ff5252";
  ctx.shadowColor = "#ff5252";
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // paddles and scores
  // determine left and right players for scoreboard
  let leftScore = 0,
    rightScore = 0;
  for (let id in players) {
    const p = players[id];
    const isMe = id === socket.id;
    const grad = ctx.createLinearGradient(p.x, p.y, p.x + 12, p.y + 100);
    grad.addColorStop(0, isMe ? "#89e07a" : "#6fb9ff");
    grad.addColorStop(1, isMe ? "#2fa33a" : "#1e88e5");

    ctx.save();
    ctx.fillStyle = grad;
    ctx.shadowColor = isMe ? "rgba(76,175,80,0.35)" : "rgba(33,150,243,0.25)";
    ctx.shadowBlur = 18;
    drawRoundedRect(p.x, p.y, 12, 100, 6);
    ctx.restore();

    if (p.x < GAME_W / 2) leftScore = p.score || 0;
    else rightScore = p.score || 0;
  }

  // update DOM scoreboard
  if (scoreLeftEl) scoreLeftEl.textContent = leftScore;
  if (scoreRightEl) scoreRightEl.textContent = rightScore;

  // small glow for scores on canvas (optional)
  ctx.font = "28px Orbitron, Arial";
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillText(leftScore, GAME_W * 0.25 - 10, 40);
  ctx.fillText(rightScore, GAME_W * 0.75 - 10, 40);
}
