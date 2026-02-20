# Pong Multijugador

Un Pong moderno y compacto con modo multijugador por Socket.IO y modo local para dos jugadores en la misma ventana.

**Características**

- Estética neon / glass con HUD y marcador DOM.
- Modo multiplayer con lobby y botón `Ready` para iniciar cuando ambos jugadores estén listos.
- Modo local 2-player (control en una sola ventana): W/S = izquierda, ↑/↓ = derecha.
- La bola incrementa ligeramente su velocidad en cada rebote; la velocidad se reinicia cuando se marca un punto.
- Reinicio automático tras victoria (configurable).

**Controles**

- Jugador izquierdo: `W` (arriba), `S` (abajo)
- Jugador derecho: `ArrowUp` (arriba), `ArrowDown` (abajo)
- UI: activar `Local 2-player` y pulsar `Start Local` para jugar sin servidor.
- Multiplayer: abrir dos ventanas en `http://localhost:3000`, pulsar `Ready` en ambas para empezar.

**Archivos clave**

- `server.js` — servidor Express + Socket.IO y lógica de juego para multiplayer.
- `public/index.html` — interfaz y controles.
- `public/client.js` — cliente: dibujado, lógica local y comunicación con servidor.
- `public/style.css` — estilos y tema visual.

**Requisitos**

- Node.js 14+ y npm

**Ejecutar localmente (multiplayer)**

```bash
cd "d:/Visual Projects/Pong"
npm install
node server.js
```

Luego abrir dos pestañas/ventanas en:

http://localhost:3000

Pulsa `Ready` en ambas ventanas para iniciar la partida.

**Probar modo local (sin servidor)**

- Abre `index.html` con el servidor (o la misma URL con servidor en marcha), marca `Local 2-player` y pulsa `Start Local`.
- Controla ambos jugadores desde la misma ventana.

**Notas y soluciones rápidas**

- Navegadores solo reciben eventos de teclado en la pestaña/ventana con foco. Para multiplayer asegúrate que cada jugador mantiene su ventana enfocada.
- Si el servidor no arranca: revisa que `node server.js` se ejecute sin errores y que el puerto `3000` esté libre.
- Ajustes de velocidad y comportamiento: editar las constantes `BASE_SPEED` / `SPEED_INCREASE` / `MAX_SPEED` en `server.js` y los equivalentes en `public/client.js` para el modo local.
