"use strict";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const gameAreaCanvas = document.getElementById("game-area-canvas");
const gameAreaCtx = gameAreaCanvas.getContext("2d");

const screens = {
  start: document.getElementById("start-screen"),
  welcome: document.getElementById("welcome-screen"),
  game: document.getElementById("game-screen"),
  complete: document.getElementById("complete-screen")
};

const levelTitle = document.getElementById("level-title");
const progressText = document.getElementById("progress-text");
const progressBar = document.getElementById("progress-bar");
const statusText = document.getElementById("status-text");

const colors = ["#49d7ff", "#65f5a6", "#ffad66", "#d98cff", "#ffd166"];

const levels = [
  { name: "Power Coupling", pairs: 2 },
  { name: "Sensor Network", pairs: 3 },
  { name: "Logic Bus", pairs: 3 },
  { name: "Cooling Grid", pairs: 4 },
  { name: "Core Synchronization", pairs: 4 }
];

let levelIndex = 0;
let nodes = [];
let wires = [];
let activeWire = null;
let completed = false;

function showScreen(name) {
  Object.entries(screens).forEach(([key, screen]) => {
    if (key === name) {
      screen.classList.remove("hidden");
      screen.classList.remove("screen-leaving");
      requestAnimationFrame(() => screen.classList.add("screen-active"));
      if (key === "welcome") drawGameArea();
    } else if (!screen.classList.contains("hidden")) {
      screen.classList.remove("screen-active");
      screen.classList.add("screen-leaving");
      window.setTimeout(() => {
        screen.classList.add("hidden");
        screen.classList.remove("screen-leaving");
      }, 360);
    }
  });
}

function drawGameArea() {
  const width = gameAreaCanvas.width;
  const height = gameAreaCanvas.height;

  gameAreaCtx.clearRect(0, 0, width, height);
  gameAreaCtx.fillStyle = "#050b18";
  gameAreaCtx.fillRect(0, 0, width, height);

  const glow = gameAreaCtx.createRadialGradient(width * 0.5, height * 0.48, 20, width * 0.5, height * 0.48, width * 0.48);
  glow.addColorStop(0, "rgba(73, 215, 255, 0.10)");
  glow.addColorStop(0.52, "rgba(126, 73, 255, 0.045)");
  glow.addColorStop(1, "rgba(5, 11, 24, 0)");
  gameAreaCtx.fillStyle = glow;
  gameAreaCtx.fillRect(0, 0, width, height);

  gameAreaCtx.strokeStyle = "rgba(73, 215, 255, 0.09)";
  gameAreaCtx.lineWidth = 1;
  for (let x = 0; x < width; x += 48) {
    gameAreaCtx.beginPath();
    gameAreaCtx.moveTo(x, 0);
    gameAreaCtx.lineTo(x, height);
    gameAreaCtx.stroke();
  }
  for (let y = 0; y < height; y += 48) {
    gameAreaCtx.beginPath();
    gameAreaCtx.moveTo(0, y);
    gameAreaCtx.lineTo(width, y);
    gameAreaCtx.stroke();
  }

  gameAreaCtx.strokeStyle = "rgba(73, 215, 255, 0.22)";
  gameAreaCtx.shadowColor = "#49d7ff";
  gameAreaCtx.shadowBlur = 8;
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(0, height * 0.22);
  gameAreaCtx.lineTo(width * 0.18, height * 0.22);
  gameAreaCtx.lineTo(width * 0.24, height * 0.32);
  gameAreaCtx.lineTo(width * 0.38, height * 0.32);
  gameAreaCtx.stroke();

  gameAreaCtx.strokeStyle = "rgba(173, 102, 255, 0.24)";
  gameAreaCtx.shadowColor = "#ad66ff";
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(width, height * 0.72);
  gameAreaCtx.lineTo(width * 0.82, height * 0.72);
  gameAreaCtx.lineTo(width * 0.76, height * 0.62);
  gameAreaCtx.lineTo(width * 0.62, height * 0.62);
  gameAreaCtx.stroke();
  gameAreaCtx.shadowBlur = 0;
}

function makeLevel(index) {
  const level = levels[index];
  const pairCount = level.pairs;
  nodes = [];
  wires = [];
  activeWire = null;
  completed = false;

  const leftYs = [];
  const rightYs = [];
  const spacing = 390 / pairCount;
  for (let i = 0; i < pairCount; i++) {
    leftYs.push(75 + spacing * i + spacing / 2);
    rightYs.push(75 + spacing * i + spacing / 2);
  }

  for (let i = 0; i < pairCount; i++) {
    const color = colors[i % colors.length];
    nodes.push({ id: i, side: "left", x: 175, y: leftYs[i], radius: 24, color, label: i + 1 });
  }
  for (let i = 0; i < pairCount; i++) {
    const targetIndex = (i + index + 1) % pairCount;
    nodes.push({ id: targetIndex, side: "right", x: 785, y: rightYs[i], radius: 24, color: colors[targetIndex % colors.length], label: targetIndex + 1 });
  }

  levelTitle.textContent = `Level ${index + 1}: ${level.name}`;
  progressText.textContent = `${index + 1} / 5`;
  progressBar.style.width = `${((index + 1) / 5) * 100}%`;
  statusText.textContent = "Connect matching components to restore the machine.";
  draw();
}

function drawMachineBackground() {
  ctx.fillStyle = "#091426";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(73,215,255,0.065)";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
  }

  ctx.fillStyle = "#0d2038";
  ctx.strokeStyle = "rgba(73,215,255,0.22)";
  ctx.lineWidth = 2;
  ctx.fillRect(335, 145, 290, 250);
  ctx.strokeRect(335, 145, 290, 250);
  ctx.fillStyle = "#49d7ff";
  ctx.globalAlpha = 0.55;
  ctx.fillRect(395, 112, 170, 8);
  ctx.globalAlpha = 1;
  ctx.font = "700 14px Segoe UI";
  ctx.fillStyle = "#91a9bf";
  ctx.textAlign = "center";
  ctx.fillText("DAMAGED MACHINE CORE", 480, 290);
  ctx.fillStyle = "#1a3552";
  ctx.fillRect(420, 310, 120, 48);
  ctx.strokeStyle = "#49d7ff";
  ctx.strokeRect(420, 310, 120, 48);
  ctx.fillStyle = completed ? "#65f5a6" : "#ffad66";
  ctx.font = "800 12px Segoe UI";
  ctx.fillText(completed ? "CORE ONLINE" : "CORE OFFLINE", 480, 339);
}

function drawNode(node) {
  ctx.save();
  ctx.shadowBlur = 18;
  ctx.shadowColor = node.color;
  ctx.fillStyle = "#10243d";
  ctx.strokeStyle = node.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = node.color;
  ctx.beginPath();
  ctx.arc(node.x, node.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#edf7ff";
  ctx.font = "800 13px Segoe UI";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(node.label), node.side === "left" ? node.x - 42 : node.x + 42, node.y);
}

function draw() {
  drawMachineBackground();

  wires.forEach(wire => {
    ctx.strokeStyle = wire.color;
    ctx.lineWidth = 5;
    ctx.shadowBlur = 10;
    ctx.shadowColor = wire.color;
    ctx.beginPath();
    ctx.moveTo(wire.from.x, wire.from.y);
    ctx.bezierCurveTo(wire.from.x + 140, wire.from.y, wire.to.x - 140, wire.to.y, wire.to.x, wire.to.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
  });

  if (activeWire) {
    ctx.strokeStyle = activeWire.color;
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(activeWire.from.x, activeWire.from.y);
    ctx.lineTo(activeWire.x, activeWire.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  nodes.forEach(drawNode);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height)
  };
}

function nodeAt(point) {
  return nodes.find(node => {
    const distance = Math.hypot(point.x - node.x, point.y - node.y);
    return distance <= node.radius + 10;
  });
}

function connectedNode(node) {
  return wires.some(wire => wire.from === node || wire.to === node);
}

canvas.addEventListener("pointerdown", event => {
  if (completed) return;
  const point = canvasPoint(event);
  const node = nodeAt(point);
  if (node && node.side === "left" && !connectedNode(node)) {
    canvas.setPointerCapture(event.pointerId);
    activeWire = { from: node, x: point.x, y: point.y, color: node.color };
  }
});

canvas.addEventListener("pointermove", event => {
  if (!activeWire) return;
  const point = canvasPoint(event);
  activeWire.x = point.x;
  activeWire.y = point.y;
  draw();
});

canvas.addEventListener("pointerup", event => {
  if (!activeWire) return;
  const point = canvasPoint(event);
  const target = nodeAt(point);
  const start = activeWire;
  activeWire = null;

  if (target && target.side === "right") {
    if (start.from.id === target.id) {
      wires.push({ from: start.from, to: target, color: start.color });
      statusText.textContent = "Connection secured.";
      if (wires.length === levels[levelIndex].pairs) {
        completed = true;
        statusText.textContent = levelIndex === levels.length - 1
          ? "Core synchronized! Final repair complete."
          : "Level complete! Preparing next repair...";
        draw();
        window.setTimeout(() => {
          if (levelIndex === levels.length - 1) {
            showScreen("complete");
          } else {
            levelIndex++;
            makeLevel(levelIndex);
          }
        }, 900);
      }
    } else {
      statusText.textContent = "That port does not match. Try another connection.";
    }
  } else {
    statusText.textContent = "Drop the wire onto a matching right-side port.";
  }
  draw();
});

document.getElementById("start-button").addEventListener("click", () => {
  levelIndex = 0;
  showScreen("welcome");
});

document.getElementById("back-menu-button").addEventListener("click", () => showScreen("start"));

document.getElementById("restart-button").addEventListener("click", () => makeLevel(levelIndex));

document.getElementById("play-again-button").addEventListener("click", () => {
  levelIndex = 0;
  showScreen("start");
});

showScreen("start");
