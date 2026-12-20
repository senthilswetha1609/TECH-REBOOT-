"use strict";

let soundEnabled = true;
try {
  soundEnabled = window.localStorage.getItem("techRebootSoundEnabled") !== "false";
} catch (error) {
  soundEnabled = true;
}
let audioContext = null;

function getAudioContext() {
  if (!soundEnabled) return null;
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function playTone(frequency, startOffset, duration, volume = 0.045, type = "sine") {
  const context = getAudioContext();
  if (!context) return;
  const start = context.currentTime + startOffset;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playClickSound() {
  playTone(620, 0, 0.045, 0.025, "square");
}

function playCircuitSelectSound() {
  playTone(330, 0, 0.07, 0.035, "triangle");
  playTone(660, 0.025, 0.08, 0.025, "sine");
}

function playCircuitRepairSound() {
  playTone(440, 0, 0.09, 0.04, "triangle");
  playTone(660, 0.055, 0.11, 0.035, "sine");
}

function playMissionCompleteSound() {
  [440, 554, 660].forEach((frequency, index) => playTone(frequency, index * 0.09, 0.16, 0.032, "triangle"));
}

function playFailureSound() {
  playTone(180, 0, 0.22, 0.045, "sawtooth");
  playTone(135, 0.16, 0.28, 0.04, "sawtooth");
}

function playVictorySound() {
  [440, 554, 659, 880].forEach((frequency, index) => playTone(frequency, index * 0.12, 0.22, 0.035, "triangle"));
  [659, 880].forEach((frequency, index) => playTone(frequency, 0.55 + index * 0.12, 0.28, 0.028, "sine"));
}

function updateSoundToggle() {
  const toggle = document.getElementById("sound-toggle");
  if (!toggle) return;
  toggle.setAttribute("aria-pressed", String(soundEnabled));
  toggle.textContent = soundEnabled ? "♪ SOUND ON" : "♪ SOUND OFF";
  toggle.title = soundEnabled ? "Turn sound off" : "Turn sound on";
}

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button && button.id !== "sound-toggle") playClickSound();
}, true);

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const gameAreaCanvas = document.getElementById("game-area-canvas");
const gameAreaCtx = gameAreaCanvas.getContext("2d");

const screens = {
  start: document.getElementById("start-screen"),
  instructions: document.getElementById("instructions-screen"),
  welcome: document.getElementById("welcome-screen"),
  game: document.getElementById("game-screen"),
  complete: document.getElementById("complete-screen"),
  failed: document.getElementById("failed-screen")
};

const levelTitle = document.getElementById("level-title");
const progressText = document.getElementById("progress-text");
const progressBar = document.getElementById("progress-bar");
const statusText = document.getElementById("status-text");

const colors = ["#49d7ff", "#65f5a6", "#ffad66", "#d98cff", "#ffd166"];

const levels = [
  { name: "Power Coupling", pairs: 4 },
  { name: "Sensor Network", pairs: 5 },
  { name: "Quantum Logic Core", pairs: 7 },
  { name: "Nova Fusion Grid", pairs: 9 },
  { name: "Aetherion Crown", pairs: 12 }
];

let levelIndex = 0;
let nodes = [];
let wires = [];
let activeWire = null;
let completed = false;
const technician = {
  x: gameAreaCanvas ? gameAreaCanvas.width * 0.18 : 230,
  y: gameAreaCanvas ? gameAreaCanvas.height * 0.66 : 475,
  speed: 260
};
const pressedKeys = new Set();
const technicianBounds = { left: 76, right: 1204, top: 132, bottom: 625 };
let gameAreaAnimationFrame = null;
let lastGameAreaTime = null;
const repairModules = [
  { id: "PWR", x: -172, y: 18, color: "#49d7ff", wireY: 4 },
  { id: "DATA", x: 172, y: 38, color: "#ad66ff", label: "DATA", wireY: -18 },
  { id: "CTRL", x: -154, y: 102, color: "#ffad66", wireY: 12 },
  { id: "SENS", x: 160, y: 118, color: "#65f5a6", wireY: -24 }
];
const repairPorts = [
  { id: "PWR", x: -54, y: 76 },
  { id: "DATA", x: 54, y: 76 },
  { id: "CTRL", x: -54, y: 116 },
  { id: "SENS", x: 54, y: 116 }
];
const repairedConnections = new Set();
let selectedRepair = null;
let repairStatus = "SELECT ANY CIRCUIT CONNECTION";
let repairEffect = null;
let repairWarning = "";
let repairWarningTimeout = null;
let score = 0;
let levelStartScore = 0;
let highScore = 0;
let newHighScoreAchieved = false;
try {
  highScore = Number(window.localStorage.getItem("techRebootHighScore")) || 0;
} catch (error) {
  highScore = 0;
}
let machineBonusAwarded = false;
const CIRCUIT_REPAIR_POINTS = 100;
const MACHINE_REPAIR_BONUS = 500;
const repairScoreText = document.getElementById("repair-score");
const levelScoreText = document.getElementById("level-score");
const GAME_DURATION_SECONDS = 180;
let remainingTime = GAME_DURATION_SECONDS;
let timerInterval = null;
let timeUp = false;
let paused = false;
let countdownRunning = false;

const welcomeLevelText = document.getElementById("welcome-level");
const welcomeScoreText = document.getElementById("welcome-score");
const welcomeTimeText = document.getElementById("welcome-time");
const welcomeRepairedText = document.getElementById("welcome-repaired");
const welcomeDamagedText = document.getElementById("welcome-damaged");
const welcomeTimeUpMessage = document.getElementById("welcome-time-up");
const levelCurrentText = document.getElementById("level-current");
const levelCurrentScoreText = document.getElementById("level-current-score");
const levelTimeText = document.getElementById("level-time");
const levelRepairedText = document.getElementById("level-repaired");
const levelDamagedText = document.getElementById("level-damaged");
const levelTimeUpMessage = document.getElementById("level-time-up");
const completeScoreText = document.getElementById("complete-score");
const completeTimeText = document.getElementById("complete-time");
let level1Completed = false;
let level5EffectsFrame = null;
let levelCompleteStarted = null;
let repairParticles = [];

function spawnRepairParticles(x, y, color) {
  for (let i = 0; i < 14; i++) {
    const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.18;
    const speed = 35 + Math.random() * 75;
    repairParticles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.55 + Math.random() * 0.35,
      age: 0,
      size: 1.5 + Math.random() * 2.5,
      color
    });
  }
  startRepairParticleAnimation();
}

let repairParticleFrame = null;
let repairParticleLastTime = null;

function startRepairParticleAnimation() {
  if (repairParticleFrame !== null) return;
  repairParticleLastTime = null;
  const animateParticles = time => {
    if (paused) {
      repairParticleFrame = requestAnimationFrame(animateParticles);
      return;
    }
    if (repairParticleLastTime === null) repairParticleLastTime = time;
    const delta = Math.min(0.04, (time - repairParticleLastTime) / 1000);
    repairParticleLastTime = time;
    repairParticles.forEach(particle => {
      particle.age += delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 22 * delta;
    });
    repairParticles = repairParticles.filter(particle => particle.age < particle.life);
    draw();
    if (repairParticles.length) {
      repairParticleFrame = requestAnimationFrame(animateParticles);
    } else {
      repairParticleFrame = null;
      repairParticleLastTime = null;
    }
  };
  repairParticleFrame = requestAnimationFrame(animateParticles);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getLevelDuration(index) {
  if (index === 0) return 180;
  if (index === 1) return 165;
  if (index === 2) return 135;
  if (index === 3) return 105;
  return 75;
}

function updateGameplayPanel() {
  if (welcomeLevelText) welcomeLevelText.textContent = String(levelIndex + 1);
  if (welcomeScoreText) welcomeScoreText.textContent = String(score);
  if (welcomeTimeText) welcomeTimeText.textContent = formatTime(remainingTime);
  if (welcomeRepairedText) welcomeRepairedText.textContent = String(repairedConnections.size);
  if (welcomeDamagedText) welcomeDamagedText.textContent = String(repairModules.length - repairedConnections.size);

  if (levelCurrentText) levelCurrentText.textContent = String(levelIndex + 1);
  if (levelCurrentScoreText) levelCurrentScoreText.textContent = String(score);
  if (levelTimeText) levelTimeText.textContent = formatTime(remainingTime);
  if (levelRepairedText) levelRepairedText.textContent = String(wires.length);
  if (levelDamagedText) levelDamagedText.textContent = String(Math.max(0, levels[levelIndex].pairs - wires.length));
}

function formatScore(value) {
  return `SCORE ${String(value).padStart(4, "0")}`;
}

function updateScoreDisplay() {
  const text = formatScore(score);
  if (repairScoreText) repairScoreText.textContent = text;
  if (levelScoreText) levelScoreText.textContent = text;
  updateHighScore();
  updateGameplayPanel();
}

function updateHighScore() {
  if (score > highScore) {
    highScore = score;
    newHighScoreAchieved = true;
    try {
      window.localStorage.setItem("techRebootHighScore", String(highScore));
    } catch (error) {
      // The in-memory high score remains available if storage is blocked.
    }
  }
  updateMainMenuHighScore();
}

function updateMainMenuHighScore() {
  const mainMenuHighScore = document.getElementById("main-menu-high-score");
  if (mainMenuHighScore) {
    const value = mainMenuHighScore.querySelector("strong");
    if (value) value.textContent = String(highScore).padStart(4, "0");
  }
}

function showNewHighScoreMessage() {
  ["new-high-score-message", "failed-new-high-score-message"].forEach(id => {
    const message = document.getElementById(id);
    if (message) message.classList.toggle("hidden", !newHighScoreAchieved);
  });
}

function stopCountdown() {
  if (timerInterval) {
    window.clearInterval(timerInterval);
    timerInterval = null;
  }
  countdownRunning = false;
}

function startCountdown(duration = GAME_DURATION_SECONDS) {
  stopCountdown();
  remainingTime = duration;
  timeUp = false;
  if (welcomeTimeUpMessage) welcomeTimeUpMessage.classList.add("hidden");
  if (levelTimeUpMessage) levelTimeUpMessage.classList.add("hidden");
  updateGameplayPanel();
  countdownRunning = true;
  timerInterval = window.setInterval(() => {
    if (paused) return;
    remainingTime = Math.max(0, remainingTime - 1);
    updateGameplayPanel();
    if (remainingTime === 0) {
      stopCountdown();
      timeUp = true;
      if (welcomeTimeUpMessage) welcomeTimeUpMessage.classList.remove("hidden");
      if (levelTimeUpMessage) levelTimeUpMessage.classList.remove("hidden");
      pressedKeys.clear();
      if ((levelIndex === 0 && !level1Completed) || (levelIndex > 0 && !completed)) {
        missionFailed();
      }
    }
  }, 1000);
}

function resumeCountdown() {
  if (paused || countdownRunning || remainingTime <= 0) return;
  countdownRunning = true;
  timerInterval = window.setInterval(() => {
    if (paused) return;
    remainingTime = Math.max(0, remainingTime - 1);
    updateGameplayPanel();
    if (remainingTime === 0) {
      stopCountdown();
      timeUp = true;
      if (welcomeTimeUpMessage) welcomeTimeUpMessage.classList.remove("hidden");
      if (levelTimeUpMessage) levelTimeUpMessage.classList.remove("hidden");
      pressedKeys.clear();
      if ((levelIndex === 0 && !level1Completed) || (levelIndex > 0 && !completed)) {
        missionFailed();
      }
    }
  }, 1000);
}

function missionFailed() {
  stopCountdown();
  timeUp = true;
  activeWire = null;
  playFailureSound();
  updateHighScore();
  const failedScore = document.getElementById("failed-score");
  const failedHighScore = document.getElementById("failed-high-score");
  const failedLevel = document.getElementById("failed-level");
  if (failedScore) failedScore.textContent = String(score);
  if (failedHighScore) failedHighScore.textContent = String(highScore);
  if (failedLevel) failedLevel.textContent = String(levelIndex + 1);
  showNewHighScoreMessage();
  showScreen("failed");
}

function resetRepairGame() {
  repairedConnections.clear();
  selectedRepair = null;
  repairStatus = "SELECT ANY CIRCUIT CONNECTION";
  repairEffect = null;
  repairWarning = "";
  machineBonusAwarded = false;
  level1Completed = false;
  if (repairWarningTimeout) {
    window.clearTimeout(repairWarningTimeout);
    repairWarningTimeout = null;
  }
  score = 0;
  levelStartScore = 0;
  updateScoreDisplay();
  startCountdown();
}

function showRepairWarning(message) {
  repairWarning = `WARNING: ${message}`;
  if (repairWarningTimeout) window.clearTimeout(repairWarningTimeout);
  repairWarningTimeout = window.setTimeout(() => {
    repairWarning = "";
    repairWarningTimeout = null;
    drawGameArea();
  }, 1800);
  drawGameArea();
}

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"].includes(key)) {
    pressedKeys.add(key);
    event.preventDefault();
  }
});

window.addEventListener("keyup", event => pressedKeys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => pressedKeys.clear());

document.querySelectorAll("[data-mobile-key]").forEach(button => {
  const key = button.dataset.mobileKey;
  const press = event => {
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    if (!paused) pressedKeys.add(key);
  };
  const release = event => {
    event.preventDefault();
    pressedKeys.delete(key);
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
});

function updateTechnician(deltaTime) {
  let horizontal = 0;
  let vertical = 0;
  if (pressedKeys.has("a") || pressedKeys.has("arrowleft")) horizontal -= 1;
  if (pressedKeys.has("d") || pressedKeys.has("arrowright")) horizontal += 1;
  if (pressedKeys.has("w") || pressedKeys.has("arrowup")) vertical -= 1;
  if (pressedKeys.has("s") || pressedKeys.has("arrowdown")) vertical += 1;

  if (horizontal !== 0 && vertical !== 0) {
    horizontal *= Math.sqrt(0.5);
    vertical *= Math.sqrt(0.5);
  }

  technician.x += horizontal * technician.speed * deltaTime;
  technician.y += vertical * technician.speed * deltaTime;
  technician.x = Math.max(technicianBounds.left, Math.min(technicianBounds.right, technician.x));
  technician.y = Math.max(technicianBounds.top, Math.min(technicianBounds.bottom, technician.y));
}

function animateGameArea(time) {
  if (paused) {
    gameAreaAnimationFrame = null;
    return;
  }
  if (screens.welcome.classList.contains("hidden")) {
    gameAreaAnimationFrame = null;
    lastGameAreaTime = null;
    return;
  }
  if (lastGameAreaTime === null) lastGameAreaTime = time;
  const deltaTime = Math.min((time - lastGameAreaTime) / 1000, 0.05);
  lastGameAreaTime = time;
  if (repairEffect && time - repairEffect.started >= 1800) repairEffect = null;
  updateTechnician(deltaTime);
  drawGameArea();
  gameAreaAnimationFrame = requestAnimationFrame(animateGameArea);
}

function startGameAreaAnimation() {
  if (!paused && gameAreaAnimationFrame === null) {
    lastGameAreaTime = null;
    gameAreaAnimationFrame = requestAnimationFrame(animateGameArea);
  }
}

function pauseGame() {
  if (paused) return;
  paused = true;
  stopCountdown();
  pressedKeys.clear();
  if (gameAreaAnimationFrame !== null) {
    cancelAnimationFrame(gameAreaAnimationFrame);
    gameAreaAnimationFrame = null;
  }
  stopLevel5Effects();
  const pauseScreen = document.getElementById("pause-screen");
  if (pauseScreen) pauseScreen.classList.remove("hidden");
  const pauseButton = document.getElementById("pause-button");
  if (pauseButton) pauseButton.classList.add("hidden");
  activeWire = null;
  draw();
}

function resumeGame() {
  if (!paused) return;
  paused = false;
  const pauseScreen = document.getElementById("pause-screen");
  if (pauseScreen) pauseScreen.classList.add("hidden");
  resumeCountdown();
  if (!screens.welcome.classList.contains("hidden")) startGameAreaAnimation();
  if (levelIndex === 4 && !screens.game.classList.contains("hidden")) startLevel5Effects();
  const pauseButton = document.getElementById("pause-button");
  if (pauseButton) pauseButton.classList.remove("hidden");
  draw();
}

function showScreen(name) {
  if (name === "complete" || name === "start") stopCountdown();
  if (name === "start") {
    updateMainMenuHighScore();
  }
  const pauseButton = document.getElementById("pause-button");
  if (pauseButton) pauseButton.classList.toggle("hidden", name !== "welcome" && name !== "game");
  Object.entries(screens).forEach(([key, screen]) => {
    if (key === name) {
      screen.classList.remove("hidden");
      screen.classList.remove("screen-leaving");
      requestAnimationFrame(() => screen.classList.add("screen-active"));
      if (key === "welcome") {
        drawGameArea();
        startGameAreaAnimation();
      }
    } else if (!screen.classList.contains("hidden")) {
      screen.classList.remove("screen-active");
      screen.classList.add("screen-leaving");
      window.setTimeout(() => {
        screen.classList.add("hidden");
        screen.classList.remove("screen-leaving");
        if (key === "welcome" && gameAreaAnimationFrame !== null) {
          cancelAnimationFrame(gameAreaAnimationFrame);
          gameAreaAnimationFrame = null;
          lastGameAreaTime = null;
          pressedKeys.clear();
        }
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

  drawDamagedMachine(width * 0.68, height * 0.58);
  drawTechnician(technician.x, technician.y);
}

function drawDamagedMachine(x, y) {
  gameAreaCtx.save();
  gameAreaCtx.translate(x, y);

  gameAreaCtx.fillStyle = "rgba(173, 102, 255, 0.11)";
  gameAreaCtx.shadowColor = "#ad66ff";
  gameAreaCtx.shadowBlur = 35;
  gameAreaCtx.beginPath();
  gameAreaCtx.ellipse(0, 172, 150, 24, 0, 0, Math.PI * 2);
  gameAreaCtx.fill();
  gameAreaCtx.shadowBlur = 0;

  // Main damaged computer enclosure
  const body = gameAreaCtx.createLinearGradient(-145, -180, 145, 170);
  body.addColorStop(0, "#334d70");
  body.addColorStop(0.48, "#182845");
  body.addColorStop(1, "#10172e");
  gameAreaCtx.fillStyle = body;
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.lineWidth = 4;
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(-138, -150);
  gameAreaCtx.lineTo(105, -150);
  gameAreaCtx.lineTo(145, -112);
  gameAreaCtx.lineTo(145, 146);
  gameAreaCtx.lineTo(-145, 146);
  gameAreaCtx.closePath();
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  // Upper damaged panel
  gameAreaCtx.fillStyle = "#0b1830";
  gameAreaCtx.strokeStyle = "rgba(73, 215, 255, 0.65)";
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-118, -122, 236, 93, 12);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  // Cracked screen
  gameAreaCtx.fillStyle = "#071020";
  gameAreaCtx.strokeStyle = "#ad66ff";
  gameAreaCtx.shadowColor = "#ad66ff";
  gameAreaCtx.shadowBlur = 14;
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-92, -102, 184, 58, 8);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();
  gameAreaCtx.shadowBlur = 0;

  gameAreaCtx.strokeStyle = "rgba(173, 102, 255, 0.9)";
  gameAreaCtx.lineWidth = 2;
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(12, -102);
  gameAreaCtx.lineTo(-2, -84);
  gameAreaCtx.lineTo(16, -69);
  gameAreaCtx.moveTo(-2, -84);
  gameAreaCtx.lineTo(-25, -75);
  gameAreaCtx.moveTo(16, -69);
  gameAreaCtx.lineTo(36, -55);
  gameAreaCtx.stroke();

  // Broken side casing
  gameAreaCtx.fillStyle = "#263d61";
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(105, -150);
  gameAreaCtx.lineTo(145, -112);
  gameAreaCtx.lineTo(126, -87);
  gameAreaCtx.lineTo(107, -108);
  gameAreaCtx.closePath();
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  // Exposed internal circuits
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.shadowColor = "#49d7ff";
  gameAreaCtx.shadowBlur = 8;
  gameAreaCtx.lineWidth = 3;
  [-58, -18, 22].forEach((offset, index) => {
    gameAreaCtx.beginPath();
    gameAreaCtx.moveTo(-102 + index * 8, 20 + index * 5);
    gameAreaCtx.lineTo(offset, 20 + index * 5);
    gameAreaCtx.lineTo(offset + 18, 42 + index * 5);
    gameAreaCtx.lineTo(offset + 58, 42 + index * 5);
    gameAreaCtx.stroke();
  });
  gameAreaCtx.shadowBlur = 0;

  // Loose broken circuit boards
  gameAreaCtx.fillStyle = "#263d61";
  gameAreaCtx.strokeStyle = "#ad66ff";
  gameAreaCtx.lineWidth = 2;
  gameAreaCtx.save();
  gameAreaCtx.translate(-92, 61);
  gameAreaCtx.rotate(-0.22);
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(0, 0);
  gameAreaCtx.lineTo(66, 8);
  gameAreaCtx.lineTo(58, 46);
  gameAreaCtx.lineTo(-8, 38);
  gameAreaCtx.closePath();
  gameAreaCtx.fill();
  gameAreaCtx.stroke();
  gameAreaCtx.restore();

  // Warning indicators
  const warningColors = ["#ff4d6d", "#ffad66", "#ad66ff"];
  warningColors.forEach((color, index) => {
    gameAreaCtx.fillStyle = color;
    gameAreaCtx.shadowColor = color;
    gameAreaCtx.shadowBlur = 16;
    gameAreaCtx.beginPath();
    gameAreaCtx.arc(-70 + index * 26, 112, 7, 0, Math.PI * 2);
    gameAreaCtx.fill();
  });
  gameAreaCtx.shadowBlur = 0;

  // Damaged status label
  gameAreaCtx.fillStyle = "#ff4d6d";
  gameAreaCtx.font = "700 13px Consolas, monospace";
  gameAreaCtx.textAlign = "center";
  gameAreaCtx.fillText("CORE DAMAGE DETECTED", 42, 116);

  // Base and support feet
  gameAreaCtx.fillStyle = "#17294a";
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.lineWidth = 3;
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-118, 146, 68, 24, 5);
  gameAreaCtx.roundRect(50, 146, 68, 24, 5);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  drawRepairPorts();
  drawDamagedConnectionModules();
  drawRepairStatus();
  gameAreaCtx.restore();
}

function drawRepairPorts() {
  const effectAge = repairEffect ? performance.now() - repairEffect.started : null;
  const allRepaired = repairedConnections.size === repairModules.length;
  repairPorts.forEach(port => {
    const module = repairModules.find(item => item.id === port.id);
    const repaired = repairedConnections.has(port.id);
    if (repaired) {
      gameAreaCtx.strokeStyle = "#65f5a6";
      gameAreaCtx.lineWidth = 5;
      gameAreaCtx.shadowColor = "#65f5a6";
      gameAreaCtx.shadowBlur = 18;
      gameAreaCtx.beginPath();
      gameAreaCtx.moveTo(port.x, port.y);
      gameAreaCtx.bezierCurveTo(module.x * 0.35, port.y, module.x * 0.7, module.y, module.x, module.y);
      gameAreaCtx.stroke();
      gameAreaCtx.shadowBlur = 0;
    }
    gameAreaCtx.fillStyle = repaired ? "#65f5a6" : "#071020";
    gameAreaCtx.strokeStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.lineWidth = 3;
    gameAreaCtx.shadowColor = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.shadowBlur = repaired ? 22 : 10;
    gameAreaCtx.beginPath();
    gameAreaCtx.arc(port.x, port.y, repaired ? 10 : 8, 0, Math.PI * 2);
    gameAreaCtx.fill();
    gameAreaCtx.stroke();
    gameAreaCtx.shadowBlur = 0;
    gameAreaCtx.fillStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.font = "700 9px Consolas, monospace";
    gameAreaCtx.textAlign = "center";
    gameAreaCtx.fillText(port.id, port.x, port.y + 24);

    if (repaired) {
      gameAreaCtx.strokeStyle = "#ffffff";
      gameAreaCtx.lineWidth = 2;
      gameAreaCtx.beginPath();
      gameAreaCtx.moveTo(port.x - 4, port.y);
      gameAreaCtx.lineTo(port.x - 1, port.y + 4);
      gameAreaCtx.lineTo(port.x + 6, port.y - 5);
      gameAreaCtx.stroke();
    }

    if (repairEffect && repairEffect.id === port.id && effectAge !== null && effectAge < 1400) {
      const progress = effectAge / 1400;
      const pulseRadius = 12 + progress * 34;
      gameAreaCtx.save();
      gameAreaCtx.globalAlpha = 1 - progress;
      gameAreaCtx.strokeStyle = "#65f5a6";
      gameAreaCtx.lineWidth = 4;
      gameAreaCtx.shadowColor = "#65f5a6";
      gameAreaCtx.shadowBlur = 20;
      gameAreaCtx.beginPath();
      gameAreaCtx.arc(port.x, port.y, pulseRadius, 0, Math.PI * 2);
      gameAreaCtx.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8;
        const distance = 16 + progress * 38;
        gameAreaCtx.beginPath();
        gameAreaCtx.arc(port.x + Math.cos(angle) * distance, port.y + Math.sin(angle) * distance, 2.5, 0, Math.PI * 2);
        gameAreaCtx.fillStyle = i % 2 ? module.color : "#ffffff";
        gameAreaCtx.fill();
      }
      gameAreaCtx.restore();
    }

    if (allRepaired && repairEffect && repairEffect.complete && effectAge !== null && effectAge < 1800) {
      const portIndex = repairPorts.indexOf(port);
      const staggeredAge = Math.max(0, effectAge - portIndex * 90);
      const progress = Math.min(1, staggeredAge / 700);
      if (progress > 0 && progress < 1) {
        gameAreaCtx.save();
        gameAreaCtx.globalAlpha = 1 - progress;
        gameAreaCtx.strokeStyle = "#65f5a6";
        gameAreaCtx.lineWidth = 3;
        gameAreaCtx.shadowColor = "#65f5a6";
        gameAreaCtx.shadowBlur = 18;
        gameAreaCtx.beginPath();
        gameAreaCtx.arc(port.x, port.y, 12 + progress * 26, 0, Math.PI * 2);
        gameAreaCtx.stroke();
        gameAreaCtx.restore();
      }
    }
  });
}

function drawRepairStatus() {
  const allRepaired = repairedConnections.size === repairModules.length;
  gameAreaCtx.fillStyle = "rgba(5, 11, 24, 0.82)";
  gameAreaCtx.fillRect(allRepaired ? -150 : -135, -172, allRepaired ? 300 : 270, 24);
  gameAreaCtx.strokeStyle = allRepaired ? "#65f5a6" : "rgba(73, 215, 255, 0.28)";
  gameAreaCtx.lineWidth = 1;
  gameAreaCtx.strokeRect(allRepaired ? -150 : -135, -172, allRepaired ? 300 : 270, 24);
  gameAreaCtx.fillStyle = allRepaired ? "#65f5a6" : "#49d7ff";
  gameAreaCtx.font = allRepaired ? "800 13px Consolas, monospace" : "700 10px Consolas, monospace";
  gameAreaCtx.textAlign = "center";
  gameAreaCtx.fillText(allRepaired ? "CIRCUIT REPAIRED" : repairStatus, 0, -156);

  if (repairWarning) {
    gameAreaCtx.fillStyle = "#ffad66";
    gameAreaCtx.font = "700 9px Consolas, monospace";
    gameAreaCtx.fillText(repairWarning, 0, -138);
  }
}

function drawDamagedConnectionModules() {
  const damagePulse = 10 + (Math.sin(performance.now() / 260) + 1) * 5;
  repairModules.forEach((module, index) => {
    gameAreaCtx.save();
    gameAreaCtx.translate(module.x, module.y);
    const repaired = repairedConnections.has(module.id);
    const selected = selectedRepair === module.id;
    if (!repaired) {
      gameAreaCtx.save();
      gameAreaCtx.globalAlpha = 0.3;
      gameAreaCtx.strokeStyle = module.color;
      gameAreaCtx.lineWidth = 2;
      gameAreaCtx.shadowColor = module.color;
      gameAreaCtx.shadowBlur = damagePulse;
      gameAreaCtx.beginPath();
      gameAreaCtx.roundRect(-31, -21, 62, 42, 10);
      gameAreaCtx.stroke();
      gameAreaCtx.restore();
    }

    // External connection module
    gameAreaCtx.fillStyle = repaired ? "#123d31" : "#0b1830";
    gameAreaCtx.strokeStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.lineWidth = 3;
    gameAreaCtx.shadowColor = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.shadowBlur = 14;
    gameAreaCtx.beginPath();
    gameAreaCtx.roundRect(-18, -18, 36, 36, 7);
    gameAreaCtx.fill();
    gameAreaCtx.stroke();

    if (selected) {
      gameAreaCtx.strokeStyle = "#ffffff";
      gameAreaCtx.lineWidth = 2;
      gameAreaCtx.setLineDash([5, 4]);
      gameAreaCtx.beginPath();
      gameAreaCtx.arc(0, 0, 25, 0, Math.PI * 2);
      gameAreaCtx.stroke();
      gameAreaCtx.setLineDash([]);
    }

    gameAreaCtx.fillStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.beginPath();
    gameAreaCtx.arc(0, 0, 7, 0, Math.PI * 2);
    gameAreaCtx.fill();

    gameAreaCtx.shadowBlur = 0;
    gameAreaCtx.fillStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.font = "700 9px Consolas, monospace";
    gameAreaCtx.textAlign = "center";
    gameAreaCtx.fillText(module.id, 0, 31);

    // Disconnected wire with a glowing severed tip
    gameAreaCtx.strokeStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.lineWidth = 4;
    gameAreaCtx.shadowColor = module.color;
    gameAreaCtx.shadowBlur = 9;
    gameAreaCtx.beginPath();
    if (module.x < 0) {
      gameAreaCtx.moveTo(-18, module.wireY);
      gameAreaCtx.bezierCurveTo(-42, module.wireY - 18, -64, module.wireY + 14, -83, module.wireY - 3);
    } else {
      gameAreaCtx.moveTo(18, module.wireY);
      gameAreaCtx.bezierCurveTo(43, module.wireY - 18, 65, module.wireY + 14, 84, module.wireY - 3);
    }
    gameAreaCtx.stroke();

    gameAreaCtx.fillStyle = repaired ? "#123d31" : "#071020";
    gameAreaCtx.strokeStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.beginPath();
    gameAreaCtx.arc(module.x < 0 ? -83 : 84, module.wireY - 3, 8, 0, Math.PI * 2);
    gameAreaCtx.fill();
    gameAreaCtx.stroke();

    gameAreaCtx.fillStyle = repaired ? "#65f5a6" : module.color;
    gameAreaCtx.beginPath();
    gameAreaCtx.arc(module.x < 0 ? -83 : 84, module.wireY - 3, 3, 0, Math.PI * 2);
    gameAreaCtx.fill();
    gameAreaCtx.restore();
  });
}

function drawTechnician(x, y) {
  const scale = 1.12;
  gameAreaCtx.save();
  gameAreaCtx.translate(x, y);
  gameAreaCtx.scale(scale, scale);

  const glowPulse = 18 + Math.sin(performance.now() / 280) * 5;
  gameAreaCtx.save();
  gameAreaCtx.globalAlpha = 0.16;
  gameAreaCtx.fillStyle = "#49d7ff";
  gameAreaCtx.shadowColor = "#49d7ff";
  gameAreaCtx.shadowBlur = glowPulse;
  gameAreaCtx.beginPath();
  gameAreaCtx.ellipse(0, 0, 66, 95, 0, 0, Math.PI * 2);
  gameAreaCtx.fill();
  gameAreaCtx.restore();

  gameAreaCtx.fillStyle = "rgba(73, 215, 255, 0.12)";
  gameAreaCtx.shadowColor = "#49d7ff";
  gameAreaCtx.shadowBlur = glowPulse;
  gameAreaCtx.beginPath();
  gameAreaCtx.ellipse(0, 84, 52, 13, 0, 0, Math.PI * 2);
  gameAreaCtx.fill();
  gameAreaCtx.shadowBlur = 0;

  // Boots
  gameAreaCtx.fillStyle = "#17294a";
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.lineWidth = 3;
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-34, 52, 27, 31, 8);
  gameAreaCtx.roundRect(7, 52, 27, 31, 8);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  // Legs
  gameAreaCtx.fillStyle = "#263d61";
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-29, 12, 23, 49, 8);
  gameAreaCtx.roundRect(6, 12, 23, 49, 8);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  // Torso and chest armor
  const torsoGradient = gameAreaCtx.createLinearGradient(-43, -38, 43, 35);
  torsoGradient.addColorStop(0, "#385477");
  torsoGradient.addColorStop(0.5, "#1b3154");
  torsoGradient.addColorStop(1, "#263d61");
  gameAreaCtx.fillStyle = torsoGradient;
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(-38, -27);
  gameAreaCtx.lineTo(38, -27);
  gameAreaCtx.lineTo(47, 22);
  gameAreaCtx.quadraticCurveTo(0, 38, -47, 22);
  gameAreaCtx.closePath();
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  gameAreaCtx.fillStyle = "#071426";
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.shadowColor = "#49d7ff";
  gameAreaCtx.shadowBlur = 12;
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-18, -17, 36, 26, 5);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();
  gameAreaCtx.fillStyle = "#49d7ff";
  gameAreaCtx.beginPath();
  gameAreaCtx.arc(0, -4, 5, 0, Math.PI * 2);
  gameAreaCtx.fill();
  gameAreaCtx.shadowBlur = 0;

  // Arms
  gameAreaCtx.fillStyle = "#263d61";
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.lineWidth = 3;
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-65, -20, 20, 58, 9);
  gameAreaCtx.roundRect(45, -20, 20, 58, 9);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  // Repair tool in right hand
  gameAreaCtx.strokeStyle = "#65f5a6";
  gameAreaCtx.shadowColor = "#65f5a6";
  gameAreaCtx.shadowBlur = 10;
  gameAreaCtx.lineWidth = 5;
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(55, 31);
  gameAreaCtx.lineTo(55, 63);
  gameAreaCtx.stroke();
  gameAreaCtx.fillStyle = "#65f5a6";
  gameAreaCtx.beginPath();
  gameAreaCtx.arc(55, 66, 5, 0, Math.PI * 2);
  gameAreaCtx.fill();
  gameAreaCtx.shadowBlur = 0;

  // Neck
  gameAreaCtx.fillStyle = "#17294a";
  gameAreaCtx.fillRect(-13, -50, 26, 25);

  // Helmet
  const helmetGradient = gameAreaCtx.createLinearGradient(-40, -92, 40, -49);
  helmetGradient.addColorStop(0, "#526d91");
  helmetGradient.addColorStop(0.52, "#263d61");
  helmetGradient.addColorStop(1, "#17294a");
  gameAreaCtx.fillStyle = helmetGradient;
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.lineWidth = 3;
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-40, -94, 80, 54, 18);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();

  // Face visor
  gameAreaCtx.fillStyle = "#071426";
  gameAreaCtx.shadowColor = "#49d7ff";
  gameAreaCtx.shadowBlur = 14;
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-31, -82, 62, 22, 8);
  gameAreaCtx.fill();
  gameAreaCtx.stroke();
  gameAreaCtx.shadowBlur = 0;

  gameAreaCtx.fillStyle = "#49d7ff";
  gameAreaCtx.beginPath();
  gameAreaCtx.roundRect(-20, -74, 40, 5, 3);
  gameAreaCtx.fill();
  gameAreaCtx.fillStyle = "#a855f7";
  gameAreaCtx.beginPath();
  gameAreaCtx.arc(-23, -71.5, 3, 0, Math.PI * 2);
  gameAreaCtx.arc(23, -71.5, 3, 0, Math.PI * 2);
  gameAreaCtx.fill();

  // Antenna
  gameAreaCtx.strokeStyle = "#49d7ff";
  gameAreaCtx.lineWidth = 3;
  gameAreaCtx.beginPath();
  gameAreaCtx.moveTo(0, -94);
  gameAreaCtx.lineTo(0, -112);
  gameAreaCtx.stroke();
  gameAreaCtx.fillStyle = "#49d7ff";
  gameAreaCtx.shadowColor = "#49d7ff";
  gameAreaCtx.shadowBlur = 12;
  gameAreaCtx.beginPath();
  gameAreaCtx.arc(0, -115, 5, 0, Math.PI * 2);
  gameAreaCtx.fill();
  gameAreaCtx.restore();
}

function canvasToGameArea(event) {
  const rect = gameAreaCanvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (gameAreaCanvas.width / rect.width),
    y: (event.clientY - rect.top) * (gameAreaCanvas.height / rect.height)
  };
}

gameAreaCanvas.addEventListener("pointerdown", event => {
  if (paused || screens.welcome.classList.contains("hidden") || timeUp) return;
  gameAreaCanvas.setPointerCapture?.(event.pointerId);
  const point = canvasToGameArea(event);
  const machineX = gameAreaCanvas.width * 0.68;
  const machineY = gameAreaCanvas.height * 0.58;
  const localPoint = { x: point.x - machineX, y: point.y - machineY };

  const clickedRepairedModule = repairModules.find(module =>
    repairedConnections.has(module.id) &&
    Math.hypot(localPoint.x - module.x, localPoint.y - module.y) <= 55
  );
  if (clickedRepairedModule) {
    showRepairWarning(`${clickedRepairedModule.id} is already repaired`);
    return;
  }

  const clickedModule = repairModules.find(module => {
    return !repairedConnections.has(module.id) &&
      Math.hypot(localPoint.x - module.x, localPoint.y - module.y) <= 55
  });

  if (clickedModule) {
    selectedRepair = clickedModule.id;
    repairStatus = `${clickedModule.id} SELECTED — CHOOSE MATCHING ${clickedModule.id} PORT`;
    playCircuitSelectSound();
    drawGameArea();
    return;
  }

  const nearbyPorts = repairPorts
    .map(port => ({ port, distance: Math.hypot(localPoint.x - port.x, localPoint.y - port.y) }))
    .filter(entry => entry.distance <= 48)
    .sort((a, b) => a.distance - b.distance);
  const clickedPort = nearbyPorts[0]?.port;
  if (clickedPort && repairedConnections.has(clickedPort.id)) {
    showRepairWarning(`${clickedPort.id} connection is already repaired`);
    return;
  }

  if (selectedRepair) {
    if (clickedPort) {
      if (clickedPort.id === selectedRepair) {
        const alreadyRepaired = repairedConnections.has(selectedRepair);
        repairedConnections.add(selectedRepair);
        if (!alreadyRepaired) {
          score += CIRCUIT_REPAIR_POINTS;
        }
        repairEffect = {
          id: selectedRepair,
          complete: repairedConnections.size === repairModules.length,
          started: performance.now()
        };
        if (repairedConnections.size === repairModules.length && !machineBonusAwarded) {
          machineBonusAwarded = true;
          score += MACHINE_REPAIR_BONUS;
        }
        playCircuitRepairSound();
        updateScoreDisplay();
        repairStatus = repairedConnections.size === repairModules.length
          ? "CIRCUIT REPAIRED"
          : `${selectedRepair} REPAIRED — SELECT ANY CIRCUIT`;
        selectedRepair = null;
        if (repairedConnections.size === repairModules.length) completeLevel1();
      } else {
        showRepairWarning(`${selectedRepair} does not match ${clickedPort.id}`);
      }
      drawGameArea();
    }
  }
});

function completeLevel1() {
  if (level1Completed) return;
  level1Completed = true;
  levelCompleteStarted = performance.now();
  stopCountdown();
  selectedRepair = null;
  const timeTaken = GAME_DURATION_SECONDS - remainingTime;
  if (completeScoreText) completeScoreText.textContent = String(score);
  if (completeTimeText) completeTimeText.textContent = formatTime(timeTaken);
  configureCompletionScreen(1);
  window.setTimeout(() => showScreen("complete"), 1200);
}

function configureCompletionScreen(completedLevel) {
  const eyebrow = document.querySelector("#complete-screen .eyebrow");
  const title = document.getElementById("complete-title");
  const subtitle = document.querySelector("#complete-screen .subtitle");
  const nextButton = document.getElementById("next-level-button");
  const replayButton = document.getElementById("play-again-button");
  if (eyebrow) eyebrow.textContent = completedLevel === 5 ? "ALL MISSIONS COMPLETE" : "MISSION COMPLETE";
  if (title) {
    title.textContent = completedLevel === 1
      ? "Level 1 Machine Restored!"
      : completedLevel === 2
        ? "Level 2 Machine Restored!"
        : completedLevel === 3
          ? "Level 3 Machine Restored!"
          : completedLevel === 4
            ? "Level 4 Machine Restored!"
            : "Final Victory! Aetherion Crown Awakened!";
  }
  if (subtitle) {
    subtitle.textContent = completedLevel === 1
      ? "Level 1 is complete. The TECH REBOOT machine core is online."
      : completedLevel === 2
        ? "Level 2 is complete. The sensor array is fully synchronized."
        : completedLevel === 3
          ? "Level 3 is complete. The quantum logic core is stable."
          : completedLevel === 4
            ? "Level 4 is complete. The nova fusion grid is stable."
            : "The final 12-circuit repair is complete. TECH REBOOT is fully restored.";
  }
  if (nextButton) {
    nextButton.classList.toggle("hidden", completedLevel >= 5);
    nextButton.dataset.destination = String(completedLevel + 1);
    nextButton.textContent = "Next Level";
  }
  if (replayButton) {
    replayButton.textContent = completedLevel === 1
      ? "Replay Level 1"
      : completedLevel === 2
        ? "Replay Level 2"
        : completedLevel === 3
          ? "Replay Level 3"
          : completedLevel === 4 ? "Replay Level 4" : "Replay Final Level";
  }
  showNewHighScoreMessage();
  document.getElementById("complete-screen").classList.toggle("final-victory", completedLevel === 5);
  if (completedLevel === 5) playVictorySound();
  else playMissionCompleteSound();
}

function makeLevel(index) {
  const level = levels[index];
  const pairCount = level.pairs;
  nodes = [];
  wires = [];
  activeWire = null;
  completed = false;
  stopLevel5Effects();

  const leftYs = [];
  const rightYs = [];
  const spacing = 390 / pairCount;
  for (let i = 0; i < pairCount; i++) {
    if (index === 1) {
      leftYs.push(72 + i * 93);
    } else if (index === 2) {
      leftYs.push(72 + i * 55);
      rightYs.push(72 + ((i * 3 + 1) % pairCount) * 55);
    } else if (index === 3) {
      leftYs.push(70 + i * 44);
      rightYs.push(70 + ((i * 5 + 2) % pairCount) * 44);
    } else if (index === 4) {
      leftYs.push(58 + i * 36);
      rightYs.push(58 + ((i * 7 + 3) % pairCount) * 36);
    } else {
      leftYs.push(75 + spacing * i + spacing / 2);
      rightYs.push(75 + spacing * i + spacing / 2);
    }
  }
  if (index === 1) {
    for (let i = 0; i < pairCount; i++) {
      rightYs.push(84 + i * 93);
    }
  }

  for (let i = 0; i < pairCount; i++) {
    const color = colors[i % colors.length];
    nodes.push({ id: i, side: "left", x: 175, y: leftYs[i], radius: pairCount >= 10 ? 14 : pairCount >= 7 ? 20 : 24, color, label: i + 1 });
  }
  for (let i = 0; i < pairCount; i++) {
    const targetIndex = index === 1 || index === 2 || index === 3 || index === 4 ? i : (i + index + 1) % pairCount;
    const rightPosition = index === 1 ? targetIndex : index === 2 ? i : index === 3 ? i : index === 4 ? i : i;
    nodes.push({ id: targetIndex, side: "right", x: 785, y: rightYs[rightPosition], radius: pairCount >= 10 ? 14 : pairCount >= 7 ? 18 : 24, color: colors[targetIndex % colors.length], label: targetIndex + 1 });
  }

  levelTitle.textContent = `Level ${index + 1}: ${level.name}`;
  progressText.textContent = `LEVEL ${index + 1}`;
  progressBar.style.width = index === 0 ? "100%" : "100%";
  statusText.textContent = index === 4
    ? "FINAL MISSION: awaken the Aetherion Crown. Match all 12 numbered crown circuits."
    : index === 1
      ? "Drag each left sensor connector to its matching numbered right port."
      : index === 2
        ? "Restore the quantum routes: match every numbered connector without crossing the core."
        : index === 3
          ? "Stabilize the nova grid: route all 9 connectors through the alternating fusion layout."
          : "Connect matching components to restore the machine.";
  const level2Mission = document.getElementById("level2-mission");
  if (level2Mission) level2Mission.classList.toggle("hidden", index !== 1);
  const level3Mission = document.getElementById("level3-mission");
  if (level3Mission) level3Mission.classList.toggle("hidden", index !== 2);
  const level4Mission = document.getElementById("level4-mission");
  if (level4Mission) level4Mission.classList.toggle("hidden", index !== 3);
  const level5Mission = document.getElementById("level5-mission");
  if (level5Mission) level5Mission.classList.toggle("hidden", index !== 4);
  updateGameplayPanel();
  draw();
  if (index === 4) startLevel5Effects();
}

function stopLevel5Effects() {
  if (level5EffectsFrame) {
    cancelAnimationFrame(level5EffectsFrame);
    level5EffectsFrame = null;
  }
}

function startLevel5Effects() {
  stopLevel5Effects();
  if (paused) return;
  const animate = () => {
    if (!paused && levelIndex === 4 && !completed) {
      draw();
      level5EffectsFrame = requestAnimationFrame(animate);
    }
  };
  level5EffectsFrame = requestAnimationFrame(animate);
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

  ctx.fillStyle = levelIndex === 4 ? "#17142f" : levelIndex === 3 ? "#17251f" : levelIndex === 2 ? "#24131f" : levelIndex === 1 ? "#1a1838" : "#0d2038";
  ctx.strokeStyle = levelIndex === 4 ? "rgba(217,140,255,0.72)" : levelIndex === 3 ? "rgba(101,245,166,0.58)" : levelIndex === 2 ? "rgba(255,173,102,0.48)" : levelIndex === 1 ? "rgba(173,102,255,0.35)" : "rgba(73,215,255,0.22)";
  ctx.lineWidth = 2;
  ctx.fillRect(levelIndex >= 1 ? 360 : 335, levelIndex >= 1 ? 170 : 145, levelIndex >= 1 ? 240 : 290, levelIndex >= 1 ? 200 : 250);
  ctx.strokeRect(levelIndex >= 1 ? 360 : 335, levelIndex >= 1 ? 170 : 145, levelIndex >= 1 ? 240 : 290, levelIndex >= 1 ? 200 : 250);
  if (levelIndex === 4) {
    const pulse = 1 + Math.sin(performance.now() / 180) * 0.08;
    ctx.save();
    ctx.translate(480, 270);
    ctx.rotate(performance.now() / 4200);
    ctx.strokeStyle = "rgba(217,140,255,0.72)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 12);
      ctx.beginPath();
      ctx.moveTo(58, 0);
      ctx.lineTo(94, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(480, 270);
    ctx.shadowBlur = 32;
    ctx.shadowColor = "#d98cff";
    ctx.strokeStyle = "#d98cff";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 48 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(217,140,255,0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, 31 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (levelIndex === 3) {
    ctx.save();
    ctx.translate(480, 270);
    ctx.strokeStyle = "rgba(101,245,166,0.65)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 6);
      ctx.beginPath();
      ctx.moveTo(25, 0);
      ctx.lineTo(78, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "rgba(101,245,166,0.18)";
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#65f5a6";
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (levelIndex === 2) {
    ctx.save();
    ctx.translate(480, 270);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = "rgba(255,173,102,0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(-58, -58, 116, 116);
    ctx.strokeStyle = "rgba(217,140,255,0.45)";
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (levelIndex === 1) {
    ctx.strokeStyle = "rgba(173,102,255,0.38)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(390, 195 + i * 31);
      ctx.lineTo(570, 195 + i * 31);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#49d7ff";
  ctx.globalAlpha = 0.55;
  ctx.fillRect(levelIndex >= 1 ? 420 : 395, levelIndex >= 1 ? 137 : 112, levelIndex >= 1 ? 120 : 170, 8);
  ctx.globalAlpha = 1;
  ctx.font = "700 14px Segoe UI";
  ctx.fillStyle = "#91a9bf";
  ctx.textAlign = "center";
  ctx.fillText(levelIndex === 4 ? "AETHERION CROWN // FINAL" : levelIndex === 3 ? "NOVA FUSION GRID // L4" : levelIndex === 2 ? "QUANTUM CORE // L3" : levelIndex === 1 ? "SENSOR ARRAY // L2" : "DAMAGED MACHINE CORE", 480, 290);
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
  repairParticles.forEach(particle => {
    const alpha = 1 - particle.age / particle.life;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  if (levelCompleteStarted) {
    const age = performance.now() - levelCompleteStarted;
    if (age < 1400) {
      const progress = age / 1400;
      ctx.save();
      ctx.translate(480, 270);
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = "#65f5a6";
      ctx.lineWidth = 5;
      ctx.shadowColor = "#65f5a6";
      ctx.shadowBlur = 28;
      ctx.beginPath();
      ctx.arc(0, 0, 35 + progress * 210, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      levelCompleteStarted = null;
    }
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height)
  };
}

function nodeAt(point) {
  let closest = null;
  let closestDistance = Infinity;
  nodes.forEach(node => {
    const distance = Math.hypot(point.x - node.x, point.y - node.y);
    if (distance <= node.radius + 8 && distance < closestDistance) {
      closest = node;
      closestDistance = distance;
    }
  });
  return closest;
}

function connectedNode(node) {
  return wires.some(wire => wire.from === node || wire.to === node);
}

canvas.addEventListener("pointerdown", event => {
  if (paused || completed || timeUp) return;
  const point = canvasPoint(event);
  const node = nodeAt(point);
  if (node && node.side === "left" && !connectedNode(node)) {
    canvas.setPointerCapture(event.pointerId);
    activeWire = { from: node, x: point.x, y: point.y, color: node.color };
    playCircuitSelectSound();
  }
});

canvas.addEventListener("pointermove", event => {
  if (paused || !activeWire) return;
  const point = canvasPoint(event);
  activeWire.x = point.x;
  activeWire.y = point.y;
  draw();
});

canvas.addEventListener("pointerup", event => {
  if (paused || !activeWire) return;
  const point = canvasPoint(event);
  const target = nodeAt(point);
  const start = activeWire;
  activeWire = null;

  if (target && target.side === "right") {
    if (start.from.id === target.id) {
      wires.push({ from: start.from, to: target, color: start.color });
      score += CIRCUIT_REPAIR_POINTS;
      playCircuitRepairSound();
      updateScoreDisplay();
      updateGameplayPanel();
      statusText.textContent = "Connection secured.";
      if (wires.length === levels[levelIndex].pairs) {
        completed = true;
        levelCompleteStarted = performance.now();
        spawnRepairParticles(480, 270, "#65f5a6");
        stopCountdown();
        stopLevel5Effects();
        statusText.textContent = levelIndex === 4
          ? "Final Level complete! Aetherion Crown awakened."
          : levelIndex === 3
            ? "Level 4 complete! Nova fusion grid balanced."
            : levelIndex === 2
              ? "Level 3 complete! Quantum core stabilized."
              : levelIndex === 1
                ? "Level 2 complete! Sensor array synchronized."
                : "Level complete!";
        draw();
        window.setTimeout(() => {
          const duration = getLevelDuration(levelIndex);
          const timeTaken = duration - remainingTime;
          if (completeScoreText) completeScoreText.textContent = String(score);
          if (completeTimeText) completeTimeText.textContent = formatTime(timeTaken);
          configureCompletionScreen(levelIndex + 1);
          showScreen("complete");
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
  newHighScoreAchieved = false;
  resetRepairGame();
  showScreen("welcome");
});

document.getElementById("instructions-button").addEventListener("click", () => showScreen("instructions"));

document.getElementById("instructions-back-button").addEventListener("click", () => showScreen("start"));

document.getElementById("back-menu-button").addEventListener("click", () => {
  stopCountdown();
  showScreen("start");
});

document.getElementById("restart-button").addEventListener("click", () => {
  score = levelStartScore;
  wires = [];
  activeWire = null;
  completed = false;
  updateScoreDisplay();
  if (levelIndex >= 1) {
    startCountdown(getLevelDuration(levelIndex));
  } else {
    resetRepairGame();
  }
  makeLevel(levelIndex);
});

document.getElementById("play-again-button").addEventListener("click", () => {
  newHighScoreAchieved = false;
  if (levelIndex >= 1) {
    const duration = getLevelDuration(levelIndex);
    stopCountdown();
    score = levelStartScore;
    updateScoreDisplay();
    wires = [];
    activeWire = null;
    completed = false;
    startCountdown(duration);
    makeLevel(levelIndex);
    showScreen("game");
  } else {
    levelIndex = 0;
    resetRepairGame();
    showScreen("welcome");
  }
});

document.getElementById("complete-menu-button").addEventListener("click", () => showScreen("start"));

document.getElementById("retry-level-button").addEventListener("click", () => {
  newHighScoreAchieved = false;
  if (levelIndex === 0) {
    resetRepairGame();
    showScreen("welcome");
  } else {
    score = levelStartScore;
    wires = [];
    activeWire = null;
    completed = false;
    stopCountdown();
    updateScoreDisplay();
    startCountdown(getLevelDuration(levelIndex));
    makeLevel(levelIndex);
    showScreen("game");
  }
});

document.getElementById("failed-menu-button").addEventListener("click", () => showScreen("start"));

document.getElementById("next-level-button").addEventListener("click", () => {
  const destination = Number(document.getElementById("next-level-button").dataset.destination || "2");
  newHighScoreAchieved = false;
  levelStartScore = score;
  levelIndex = destination - 1;
  wires = [];
  activeWire = null;
  completed = false;
  const duration = getLevelDuration(levelIndex);
  startCountdown(duration);
  makeLevel(levelIndex);
  showScreen("game");
});

document.getElementById("sound-toggle").addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  try {
    window.localStorage.setItem("techRebootSoundEnabled", String(soundEnabled));
  } catch (error) {
    // Sound preference still applies for the current page session.
  }
  updateSoundToggle();
  if (soundEnabled) playClickSound();
});

document.getElementById("pause-button").addEventListener("click", pauseGame);
document.getElementById("resume-button").addEventListener("click", resumeGame);
document.getElementById("pause-menu-button").addEventListener("click", () => {
  paused = false;
  stopCountdown();
  stopLevel5Effects();
  if (gameAreaAnimationFrame !== null) {
    cancelAnimationFrame(gameAreaAnimationFrame);
    gameAreaAnimationFrame = null;
  }
  document.getElementById("pause-screen").classList.add("hidden");
  showScreen("start");
});

updateSoundToggle();
updateMainMenuHighScore();
showScreen("start");
