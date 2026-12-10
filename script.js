/**
 * COIN COLLECTOR — TANGA TO‘PLASH
 * Professional 2D Arcade Game Engine (HTML5 Canvas + Web Audio API)
 */

// ==================== DOM ELEMENTLARI ====================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const hud = document.getElementById('hud');
const hudCoins = document.getElementById('hud-coins');
const hudScore = document.getElementById('hud-score');
const hudLevel = document.getElementById('hud-level');
const hudTime = document.getElementById('hud-time');
const hudLives = document.getElementById('hud-lives');
const hudBest = document.getElementById('hud-best');

const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const victoryScreen = document.getElementById('victory-screen');
const levelBanner = document.getElementById('level-banner');
const levelBannerText = document.getElementById('level-banner-text');
const mobileControls = document.getElementById('mobile-controls');

// ==================== OVOZ SINTEZATORI (WEB AUDIO API) ====================
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.bgmInterval = null;
        this.step = 0;
    }

    // AudioContext ni foydalanuvchi harakatidan so'ng ishga tushirish
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Tanga yig'ish ovozi
    playCoin(type = 'gold') {
        if (!this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type === 'diamond' || type === 'bonus' ? 'triangle' : 'sine';
        const baseFreq = type === 'gold' ? 587.33 : type === 'silver' ? 783.99 : 987.77;

        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.12);

        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
    }

    // To'siqqa urilish va portlash ovozi
    playHit() {
        if (!this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(35, now + 0.35);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
    }

    // Yangi level yoki g'alaba fanfarasi
    playLevelUp() {
        if (!this.enabled) return;
        this.init();
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, idx) => {
            const now = this.ctx.currentTime + idx * 0.08;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        });
    }

    // Fon musiqasi (yengil synthwave ritm)
    startBGM() {
        this.stopBGM();
        if (!this.enabled) return;
        this.init();
        const bassNotes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
        this.bgmInterval = setInterval(() => {
            if (!this.enabled || gameState.status !== 'PLAYING') return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(bassNotes[this.step % bassNotes.length], now);
            gain.gain.setValueAtTime(0.04, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.22);
            this.step++;
        }, 260);
    }

    stopBGM() {
        if (this.bgmInterval) {
            clearInterval(this.bgmInterval);
            this.bgmInterval = null;
        }
    }

    toggle() {
        this.enabled = !this.enabled;
        if (this.enabled && gameState.status === 'PLAYING') {
            this.startBGM();
        } else {
            this.stopBGM();
        }
        return this.enabled;
    }
}

const sound = new SoundEngine();

// ==================== O'YIN HOLATI VA KONFIGURATSIYASI ====================
const STORAGE_KEY = 'coin_collector_best_score_v1';

const CHARACTERS = {
    cyber: { color: '#00f3ff', glow: 'rgba(0, 243, 255, 0.6)', core: '#ffffff' },
    gold:  { color: '#ffd700', glow: 'rgba(255, 215, 0, 0.6)', core: '#fff5cc' },
    neon:  { color: '#ff2a85', glow: 'rgba(255, 42, 133, 0.6)', core: '#ffd6e7' }
};

const MAPS = {
    grid:   { bg: '#070b19', gridColor: 'rgba(0, 243, 255, 0.07)', accent: '#00f3ff' },
    abyss:  { bg: '#0b0618', gridColor: 'rgba(181, 55, 242, 0.08)', accent: '#b537f2' },
    matrix: { bg: '#120e06', gridColor: 'rgba(255, 215, 0, 0.07)', accent: '#ffd700' }
};

const gameState = {
    status: 'MENU', // MENU, PLAYING, PAUSED, GAMEOVER, VICTORY
    coinsCount: 0,
    score: 0,
    bestScore: parseInt(localStorage.getItem(STORAGE_KEY)) || 0,
    level: 1,
    maxLevel: 5,
    coinsToNextLevel: 100, // Har 100 ballda level oshadi
    timeLeft: 60,
    lives: 3,
    selectedChar: 'cyber',
    selectedMap: 'grid',
    shakeTime: 0
};

// O'yinchi obyekti
const player = {
    x: 0,
    y: 0,
    radius: 18,
    baseSpeed: 290,
    vx: 0,
    vy: 0,
    invulnerable: 0,
    trail: []
};

// Kiritish tugmalari holati
const keys = {
    up: false,
    down: false,
    left: false,
    right: false
};

// O'yin obyektlari massivlari
let coins = [];
let obstacles = [];
let particles = [];
let floatingTexts = [];

let lastTimestamp = 0;
let timerAccumulator = 0;

// ==================== CANVAS O'LCHAMINI MOSLASHTIRISH ====================
function resizeCanvas() {
    const container = document.getElementById('canvas-container');
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;

    // O'yinchi ekran tashqarisiga chiqib ketmasligi uchun
    if (player.x > canvas.width - player.radius) player.x = canvas.width - player.radius;
    if (player.y > canvas.height - player.radius) player.y = canvas.height - player.radius;
}

window.addEventListener('resize', resizeCanvas);

// ==================== YORDAMCHI FUNKSIYALAR ====================
function randomRange(min, max) {
    return Math.random() * (max - min) + min;
}

function checkCircleCollision(c1, c2) {
    const dx = c1.x - c2.x;
    const dy = c1.y - c2.y;
    const dist = Math.hypot(dx, dy);
    return dist < c1.radius + c2.radius;
}

// Zarrachalar (Particle) portlash effekti yaratish
function createParticles(x, y, color, count = 18) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = randomRange(60, 260);
        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: randomRange(2, 5),
            color,
            alpha: 1,
            life: randomRange(0.35, 0.7)
        });
    }
}

// Ekranda suzuvchi ball matni (+10, +50, -1 JON)
function createFloatingText(x, y, text, color) {
    floatingTexts.push({
        x,
        y,
        text,
        color,
        alpha: 1,
        vy: -55
    });
}

// ==================== OBYEKTLARNI GENERATSIYA QILISH ====================
function spawnCoin() {
    const rand = Math.random();
    let type = 'gold';
    let value = 10;
    let color = '#ffd700';
    let radius = 14;

    if (rand > 0.92) {
        type = 'bonus';
        value = 100;
        color = '#00ff88';
        radius = 17;
    } else if (rand > 0.78) {
        type = 'diamond';
        value = 50;
        color = '#00f3ff';
        radius = 15;
    } else if (rand > 0.55) {
        type = 'silver';
        value = 20;
        color = '#e2e8f0';
        radius = 14;
    }

    const padding = 40;
    coins.push({
        x: randomRange(padding, Math.max(padding + 10, canvas.width - padding)),
        y: randomRange(padding, Math.max(padding + 10, canvas.height - padding)),
        radius,
        type,
        value,
        color,
        spinPhase: Math.random() * Math.PI * 2,
        pulsePhase: Math.random() * Math.PI * 2
    });
}

function spawnObstacle() {
    const padding = 50;
    let x, y;
    // O'yinchi ustiga to'g'ridan-to'g'ri tushib qolmasligini ta'minlash
    do {
        x = randomRange(padding, Math.max(padding + 10, canvas.width - padding));
        y = randomRange(padding, Math.max(padding + 10, canvas.height - padding));
    } while (Math.hypot(x - player.x, y - player.y) < 140);

    const speedMultiplier = 1 + (gameState.level - 1) * 0.25;
    const angle = Math.random() * Math.PI * 2;
    const speed = randomRange(95, 165) * speedMultiplier;

    obstacles.push({
        x,
        y,
        radius: randomRange(16, 23),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: 0,
        rotSpeed: randomRange(-4, 4)
    });
}

function setupLevelEntities() {
    coins = [];
    obstacles = [];
    const coinCount = 8 + gameState.level * 2;
    const obstacleCount = 3 + gameState.level * 2;

    for (let i = 0; i < coinCount; i++) spawnCoin();
    for (let i = 0; i < obstacleCount; i++) spawnObstacle();
}

// ==================== HUD VA INTERFEYSNI YANGILASH ====================
function updateHUD() {
    hudCoins.textContent = gameState.coinsCount;
    hudScore.textContent = gameState.score;
    hudLevel.textContent = `${gameState.level} / ${gameState.maxLevel}`;
    hudTime.textContent = `${Math.ceil(gameState.timeLeft)}s`;
    hudLives.textContent = '❤️'.repeat(Math.max(0, gameState.lives));
    hudBest.textContent = gameState.bestScore;
    document.getElementById('menu-best-score').textContent = gameState.bestScore;
}

function saveBestScore() {
    if (gameState.score > gameState.bestScore) {
        gameState.bestScore = gameState.score;
        localStorage.setItem(STORAGE_KEY, gameState.bestScore);
    }
}

function showLevelBanner(lvl) {
    levelBannerText.textContent = `LEVEL ${lvl}`;
    levelBanner.classList.remove('hidden');
    setTimeout(() => {
        levelBanner.classList.add('hidden');
    }, 1800);
}

// ==================== O'YINNI BOSHQARISH FUNKSIYALARI ====================
function startGame() {
    resizeCanvas();
    sound.init();

    gameState.status = 'PLAYING';
    gameState.coinsCount = 0;
    gameState.score = 0;
    gameState.level = 1;
    gameState.timeLeft = 60;
    gameState.lives = 3;
    gameState.shakeTime = 0;

    player.x = canvas.width / 2;
    player.y = canvas.height / 2;
    player.trail = [];
    player.invulnerable = 1.5;

    particles = [];
    floatingTexts = [];
    setupLevelEntities();
    updateHUD();

    // Oynalarni almashtirish
    startScreen.classList.remove('active');
    pauseScreen.classList.remove('active');
    gameoverScreen.classList.remove('active');
    victoryScreen.classList.remove('active');
    hud.classList.remove('hidden');

    if (window.innerWidth <= 768 || 'ontouchstart' in window) {
        mobileControls.classList.remove('hidden');
    }

    sound.startBGM();
    lastTimestamp = performance.now();
    requestAnimationFrame(gameLoop);
}

function pauseGame() {
    if (gameState.status !== 'PLAYING') return;
    gameState.status = 'PAUSED';
    pauseScreen.classList.add('active');
}

function resumeGame() {
    if (gameState.status !== 'PAUSED') return;
    gameState.status = 'PLAYING';
    pauseScreen.classList.remove('active');
    lastTimestamp = performance.now();
    requestAnimationFrame(gameLoop);
}

function triggerGameOver(reasonText) {
    gameState.status = 'GAMEOVER';
    sound.stopBGM();
    saveBestScore();
    updateHUD();

    document.getElementById('gameover-reason').textContent = reasonText;
    document.getElementById('go-coins').textContent = gameState.coinsCount;
    document.getElementById('go-score').textContent = gameState.score;
    document.getElementById('go-best').textContent = gameState.bestScore;

    gameoverScreen.classList.add('active');
    mobileControls.classList.add('hidden');
}

function triggerVictory() {
    gameState.status = 'VICTORY';
    sound.stopBGM();
    sound.playLevelUp();
    saveBestScore();
    updateHUD();

    document.getElementById('vic-coins').textContent = gameState.coinsCount;
    document.getElementById('vic-score').textContent = gameState.score;
    document.getElementById('vic-best').textContent = gameState.bestScore;

    victoryScreen.classList.add('active');
    mobileControls.classList.add('hidden');
}

function returnToMenu() {
    gameState.status = 'MENU';
    sound.stopBGM();
    pauseScreen.classList.remove('active');
    gameoverScreen.classList.remove('active');
    victoryScreen.classList.remove('active');
    hud.classList.add('hidden');
    mobileControls.classList.add('hidden');
    startScreen.classList.add('active');
    updateHUD();
}

// ==================== ASOSIY UPDATE LOGIKASI ====================
function update(dt) {
    if (gameState.status !== 'PLAYING') return;

    // Vaqt hisoblagichi
    timerAccumulator += dt;
    if (timerAccumulator >= 1) {
        gameState.timeLeft -= 1;
        timerAccumulator -= 1;
        if (gameState.timeLeft <= 0) {
            gameState.timeLeft = 0;
            updateHUD();
            triggerGameOver('Vaqt tugadi!');
            return;
        }
        updateHUD();
    }

    // Ekran silkinishi va daxlsizlik taymeri
    if (gameState.shakeTime > 0) gameState.shakeTime -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // O'yinchi harakati (har bir levelda tezlik biroz oshadi)
    const currentSpeed = player.baseSpeed * (1 + (gameState.level - 1) * 0.12);
    let moveX = 0;
    let moveY = 0;

    if (keys.left) moveX -= 1;
    if (keys.right) moveX += 1;
    if (keys.up) moveY -= 1;
    if (keys.down) moveY += 1;

    // Diagonal harakatni normallashtirish
    if (moveX !== 0 && moveY !== 0) {
        const inv = 1 / Math.SQRT2;
        moveX *= inv;
        moveY *= inv;
    }

    player.x += moveX * currentSpeed * dt;
    player.y += moveY * currentSpeed * dt;

    // Devorlardan chiqib ketmaslik
    player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));

    // O'yinchi izi (Trail effekti)
    player.trail.push({ x: player.x, y: player.y, alpha: 0.6 });
    if (player.trail.length > 12) player.trail.shift();
    player.trail.forEach(t => t.alpha -= dt * 1.8);

    // Tangalarni yangilash va to'qnashuvni tekshirish
    for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.spinPhase += dt * 4.5;
        c.pulsePhase += dt * 3;

        if (checkCircleCollision(player, c)) {
            gameState.coinsCount += 1;
            gameState.score += c.value;

            if (c.type === 'bonus') {
                gameState.timeLeft = Math.min(99, gameState.timeLeft + 10);
                createFloatingText(c.x, c.y - 10, `+${c.value} & +10s!`, '#00ff88');
            } else {
                createFloatingText(c.x, c.y - 10, `+${c.value}`, c.color);
            }

            sound.playCoin(c.type);
            createParticles(c.x, c.y, c.color, 20);
            coins.splice(i, 1);
            spawnCoin();

            saveBestScore();

            // Level oshishini tekshirish
            const targetScore = gameState.level * gameState.coinsToNextLevel;
            if (gameState.score >= targetScore) {
                if (gameState.level >= gameState.maxLevel) {
                    triggerVictory();
                    return;
                } else {
                    gameState.level += 1;
                    gameState.timeLeft += 15; // Yangi level uchun qo'shimcha vaqt
                    sound.playLevelUp();
                    showLevelBanner(gameState.level);
                    setupLevelEntities();
                    break;
                }
            }
            updateHUD();
        }
    }

    // To'siqlar harakati va to'qnashuv
    for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        obs.x += obs.vx * dt;
        obs.y += obs.vy * dt;
        obs.rotation += obs.rotSpeed * dt;

        // Devordan qaytish
        if (obs.x - obs.radius < 0) {
            obs.x = obs.radius;
            obs.vx *= -1;
        } else if (obs.x + obs.radius > canvas.width) {
            obs.x = canvas.width - obs.radius;
            obs.vx *= -1;
        }

        if (obs.y - obs.radius < 0) {
            obs.y = obs.radius;
            obs.vy *= -1;
        } else if (obs.y + obs.radius > canvas.height) {
            obs.y = canvas.height - obs.radius;
            obs.vy *= -1;
        }

        // O'yinchi bilan to'qnashuv
        if (player.invulnerable <= 0 && checkCircleCollision(player, obs)) {
            gameState.lives -= 1;
            gameState.shakeTime = 0.35;
            player.invulnerable = 1.6;
            sound.playHit();
            createParticles(player.x, player.y, '#ff2a5f', 30);
            createFloatingText(player.x, player.y - 15, '-1 JON!', '#ff2a5f');
            updateHUD();

            if (gameState.lives <= 0) {
                triggerGameOver('Xavfli to‘siqqa urildingiz!');
                return;
            }
        }
    }

    // Zarrachalarni yangilash
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        p.alpha = Math.max(0, p.life * 1.5);
        if (p.life <= 0) particles.splice(i, 1);
    }

    // Suzuvchi matnlarni yangilash
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.alpha -= dt * 1.1;
        if (ft.alpha <= 0) floatingTexts.splice(i, 1);
    }
}

// ==================== CHIZISH (RENDERING) ====================
function drawBackground() {
    const mapTheme = MAPS[gameState.selectedMap];
    ctx.fillStyle = mapTheme.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Neon panjara (Grid)
    const gridSize = 48;
    ctx.strokeStyle = mapTheme.gridColor;
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
    }
    for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();
}

// 3D ko'rinishdagi aylanuvchi tanga chizish
function drawCoins() {
    coins.forEach(c => {
        ctx.save();
        ctx.translate(c.x, c.y);

        // 3D aylanish effekti (gorizontal siqilish)
        const scaleX = Math.max(0.22, Math.abs(Math.cos(c.spinPhase)));
        const hoverY = Math.sin(c.pulsePhase) * 3;
        ctx.translate(0, hoverY);

        // Neon nur (Glow)
        ctx.shadowColor = c.color;
        ctx.shadowBlur = 16;

        // Tanga qalinligi (3D cheti)
        ctx.fillStyle = '#b8860b';
        if (c.type === 'diamond') ctx.fillStyle = '#0088aa';
        if (c.type === 'silver') ctx.fillStyle = '#64748b';
        if (c.type === 'bonus') ctx.fillStyle = '#008844';

        ctx.beginPath();
        ctx.ellipse(3, 0, c.radius * scaleX, c.radius, 0, 0, Math.PI * 2);
        ctx.fill();

        // Tanga old yuzi
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, c.radius * scaleX, c.radius, 0, 0, Math.PI * 2);
        ctx.fill();

        // Ichki halqa va belgi
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, c.radius * 0.68 * scaleX, c.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    });
}

// Xavfli to'siqlarni chizish (Spiked Cyber Mine)
function drawObstacles() {
    obstacles.forEach(obs => {
        ctx.save();
        ctx.translate(obs.x, obs.y);
        ctx.rotate(obs.rotation);

        ctx.shadowColor = '#ff2a5f';
        ctx.shadowBlur = 18;

        // Tikanli yulduz shakli
        const spikes = 8;
        ctx.fillStyle = '#ff2a5f';
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
            const r = i % 2 === 0 ? obs.radius + 5 : obs.radius * 0.65;
            const angle = (i * Math.PI) / spikes;
            const sx = Math.cos(angle) * r;
            const sy = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();

        // Markaziy yadro
        ctx.fillStyle = '#1a050d';
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    });
}

// O'yinchi qahramonini chizish
function drawPlayer() {
    const charStyle = CHARACTERS[gameState.selectedChar];

    // Harakat izi (Trail)
    player.trail.forEach((t, index) => {
        if (t.alpha <= 0) return;
        ctx.save();
        ctx.globalAlpha = t.alpha * 0.35;
        ctx.fillStyle = charStyle.color;
        ctx.beginPath();
        ctx.arc(t.x, t.y, player.radius * (index / player.trail.length), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    // Urilgandan keyingi miltillash
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 12) % 2 === 0) {
        return;
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    ctx.shadowColor = charStyle.color;
    ctx.shadowBlur = 22;

    // Tashqi energiya qalqoni
    ctx.strokeStyle = charStyle.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Asosiy korpus
    ctx.fillStyle = charStyle.color;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Markaziy yorug' yadro
    ctx.fillStyle = charStyle.core;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius * 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawEffects() {
    // Zarrachalar
    particles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    // Suzuvchi ball matnlari
    floatingTexts.forEach(ft => {
        ctx.save();
        ctx.globalAlpha = ft.alpha;
        ctx.font = '700 18px Orbitron, sans-serif';
        ctx.fillStyle = ft.color;
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    });
}

function render() {
    ctx.save();

    // Zarba paytida ekran silkinishi (Screen Shake)
    if (gameState.shakeTime > 0) {
        const mag = 7;
        ctx.translate(randomRange(-mag, mag), randomRange(-mag, mag));
    }

    drawBackground();
    drawCoins();
    drawObstacles();
    drawPlayer();
    drawEffects();

    ctx.restore();
}

// ==================== ASOSIY O'YIN TSIKLI (GAME LOOP) ====================
function gameLoop(timestamp) {
    if (gameState.status !== 'PLAYING') return;

    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
}

// ==================== HODISALAR (EVENTS & CONTROLS) ====================
// Klaviatura boshqaruvi (WASD + Arrow tugmalari)
window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') keys.up = true;
    if (k === 's' || e.key === 'ArrowDown') keys.down = true;
    if (k === 'a' || e.key === 'ArrowLeft') keys.left = true;
    if (k === 'd' || e.key === 'ArrowRight') keys.right = true;

    // Escape yoki P tugmasi bilan pauza
    if (k === 'p' || e.key === 'Escape') {
        if (gameState.status === 'PLAYING') pauseGame();
        else if (gameState.status === 'PAUSED') resumeGame();
    }
});

window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') keys.up = false;
    if (k === 's' || e.key === 'ArrowDown') keys.down = false;
    if (k === 'a' || e.key === 'ArrowLeft') keys.left = false;
    if (k === 'd' || e.key === 'ArrowRight') keys.right = false;
});

// Mobil ekrandagi D-Pad tugmalari
document.querySelectorAll('.dpad-btn').forEach(btn => {
    const dir = btn.dataset.dir;
    const press = (e) => {
        e.preventDefault();
        keys[dir] = true;
    };
    const release = (e) => {
        e.preventDefault();
        keys[dir] = false;
    };

    btn.addEventListener('touchstart', press, { passive: false });
    btn.addEventListener('touchend', release);
    btn.addEventListener('mousedown', press);
    btn.addEventListener('mouseup', release);
    btn.addEventListener('mouseleave', release);
});

// Qahramon va xarita tanlash tugmalari
document.querySelectorAll('#char-selector .select-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#char-selector .select-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.selectedChar = btn.dataset.char;
    });
});

document.querySelectorAll('#map-selector .select-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#map-selector .select-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.selectedMap = btn.dataset.map;
        drawBackground();
    });
});

// Menyu va HUD tugmalari
document.getElementById('btn-play').addEventListener('click', startGame);
document.getElementById('btn-pause').addEventListener('click', pauseGame);
document.getElementById('btn-resume').addEventListener('click', resumeGame);

document.getElementById('btn-restart-hud').addEventListener('click', startGame);
document.getElementById('btn-restart-pause').addEventListener('click', startGame);
document.getElementById('btn-restart-go').addEventListener('click', startGame);
document.getElementById('btn-restart-vic').addEventListener('click', startGame);

document.getElementById('btn-menu-pause').addEventListener('click', returnToMenu);
document.getElementById('btn-menu-go').addEventListener('click', returnToMenu);
document.getElementById('btn-menu-vic').addEventListener('click', returnToMenu);

document.getElementById('btn-sound').addEventListener('click', (e) => {
    const isOn = sound.toggle();
    e.currentTarget.textContent = isOn ? '🔊' : '🔇';
});

// Dastlabki ishga tushirish
resizeCanvas();
updateHUD();
drawBackground();