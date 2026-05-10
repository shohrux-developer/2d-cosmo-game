// Canvas sozlash
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
document.body.appendChild(canvas);
canvas.style.position = 'absolute';
canvas.style.top = '0';
canvas.style.left = '0';
canvas.style.zIndex = '-1';

let W = canvas.width = window.innerWidth;
let H = canvas.height = window.innerHeight;

// UI elementlari
const speedEl = document.getElementById('speedometer');
const gearEl = document.getElementById('gear');

// ========== O‘YIN HOLATI ==========
let gameOver = false;
let score = 0;
let coinsCollected = 0;
let scrollSpeed = 5;
const baseSpeed = 5;
const maxSpeed = 18;
let nitro = false;

// Quvvatlar
let magnetActive = false;
let magnetTimer = 0;
let invincible = false;
let invincibleTimer = 0;

// ---------- Avtomobil ----------
const car = {
    x: 150,                 // chap yuqori burchak X
    y: H / 2 - 17,          // chap yuqori burchak Y
    w: 70,
    h: 35,
    vy: 0
};
let groundMode = false;      // true = yerda, false = havoda
let landingRequest = false;  // silliq qo‘nish
let takeoffRequest = false;  // silliq ko‘tarilish
const LANDING_SPEED = 3;
const TAKEOFF_SPEED = -3;

// ---------- Rejim ----------
let gameMode = 'car';        // 'car' yoki 'person'

// ---------- Personaj ----------
let player = {
    x: 150,
    y: H - 60 - 25,         // oyoq joylashishi
    w: 30,
    h: 50,
    vy: 0,
    health: 100,
    maxHealth: 100,
    weapon: 'ak47',
    fireTimer: 0,
    facing: 1,               // 1=o‘ng, -1=chap
    legPhase: 0,
    onGround: true
};

// ---------- Obyektlar massivlari ----------
let obstacles = [];          // mashina uchun havoda yoki yerda
let groundObstacles = [];   // personaj uchun yerdagi to‘siqlar
let coins = [];
let powerUps = [];
let airEnemies = [];        // mashina uchun havoda
let bullets = [];           // mashina o‘qlari
let explosions = [];
let flameParticles = [];
let groundEnemies = [];     // personaj uchun dushmanlar
let enemyBullets = [];      // hamma o‘qlar (odam va dushman)
let bloodStains = [];

let frame = 0;

// ========== BOSHQARUV ==========
const keys = {};
window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'r' && gameOver) resetGame();
    // U tugmasi: yerdan havoga yoki havodan yerga o‘tish
    if (k === 'u' && gameMode === 'car' && !gameOver) {
        if (groundMode) {
            // yerda bo‘lsa, osmonga ko‘tarilishni boshlash
            groundMode = false;
            takeoffRequest = true;
            landingRequest = false;
            car.vy = TAKEOFF_SPEED;
        } else {
            // havoda bo‘lsa, silliq qo‘nishni boshlash
            landingRequest = true;
            takeoffRequest = false;
        }
    }
    // F tugmasi: rejim o‘zgartirish
    if (k === 'f' && !gameOver) {
        if (gameMode === 'car' && groundMode) {
            switchToPerson();
        } else if (gameMode === 'person') {
            switchToCar();
        }
    }
    // Qurol almashtirish (faqat personaj rejimida)
    if (gameMode === 'person' && !gameOver) {
        if (k === '1') player.weapon = 'ak47';
        if (k === '2') player.weapon = 'sniper';
    }
});
window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    keys[k] = false;
});

// ========== REJIM ALMASHTIRISH ==========
function switchToPerson() {
    gameMode = 'person';
    player.x = car.x + 100;   // mashinaning o‘ng tomonida
    player.y = H - 60 - player.h / 2; // oyoq yerga tegadi
    player.vy = 0;
    player.facing = 1;
    player.health = player.maxHealth;
    player.fireTimer = 0;
    // Mashina rejimiga oid narsalarni tozalash
    obstacles = [];
    airEnemies = [];
    bullets = [];
    groundEnemies = [];
    enemyBullets = [];
    bloodStains = [];
    groundObstacles = [];
    coins = [];     // tangalar ham tozalansin, keyin personaj uchun yangilari tushadi
    powerUps = [];
    scrollSpeed = 0;   // personaj boshida harakatlanmaydi
    frame = 0;
}

function switchToCar() {
    gameMode = 'car';
    groundMode = true;
    car.x = 150;
    car.y = H - 60 - car.h / 2;
    car.vy = 0;
    landingRequest = false;
    takeoffRequest = false;
    // Personaj rejimi obyektlarini tozalash
    groundEnemies = [];
    enemyBullets = [];
    bloodStains = [];
    groundObstacles = [];
    obstacles = [];
    airEnemies = [];
    bullets = [];
    scrollSpeed = baseSpeed;
    frame = 0;
}

function resetGame() {
    gameOver = false;
    score = 0;
    coinsCollected = 0;
    scrollSpeed = baseSpeed;
    car.y = H / 2 - car.h / 2;
    car.vy = 0;
    groundMode = false;
    landingRequest = false;
    takeoffRequest = false;
    gameMode = 'car';
    obstacles = [];
    coins = [];
    powerUps = [];
    airEnemies = [];
    bullets = [];
    explosions = [];
    flameParticles = [];
    groundEnemies = [];
    enemyBullets = [];
    bloodStains = [];
    groundObstacles = [];
    frame = 0;
    magnetActive = false;
    magnetTimer = 0;
    invincible = false;
    invincibleTimer = 0;
}

// ========== OBYEKTLARNI YARATISH ==========
function spawnObjects() {
    if (gameMode === 'car') {
        // Havoda yoki yerda to‘siqlar (obstacles)
        if (frame % 60 === 0) {
            obstacles.push({
                x: W + 50,
                y: 100 + Math.random() * (H - 200),
                w: 30 + Math.random() * 50,
                h: 30 + Math.random() * 60
            });
        }
        if (frame % 45 === 0) {
            coins.push({
                x: W + 50,
                y: 80 + Math.random() * (H - 160),
                r: 12,
                collected: false
            });
        }
        if (frame % 500 === 0) {
            const type = Math.random() < 0.5 ? 'magnet' : 'rocket';
            powerUps.push({
                x: W + 50,
                y: 100 + Math.random() * (H - 200),
                type: type,
                r: 14
            });
        }
        if (frame % 120 === 0) {
            airEnemies.push({
                x: W + 50,    // markaz
                y: 80 + Math.random() * (H - 160),
                w: 40,
                h: 30,
                speed: 2 + Math.random() * 3
            });
        }
    } else if (gameMode === 'person') {
        // Yerdagi sakrab o‘tiladigan to‘siqlar (kichik)
        if (frame % 80 === 0) {
            groundObstacles.push({
                x: W + 30,
                y: H - 60 - 20,     // yer sathidan 20px baland
                w: 20 + Math.random() * 30,
                h: 20 + Math.random() * 20,
                type: 'box'
            });
        }
        if (frame % 50 === 0) {
            coins.push({
                x: W + 50,
                y: H - 60 - 40 - Math.random() * 100,
                r: 12,
                collected: false
            });
        }
        if (frame % 600 === 0) {
            const type = Math.random() < 0.5 ? 'magnet' : 'rocket';
            powerUps.push({
                x: W + 50,
                y: H - 60 - 40 - Math.random() * 150,
                type: type,
                r: 14
            });
        }
        // Dushmanlar (yerdagi)
        if (frame % 90 === 0) {
            groundEnemies.push({
                x: W + 30,    // markaz
                y: H - 60 - 25,
                w: 30,
                h: 50,
                speed: 1 + Math.random() * 2,
                health: 20,
                maxHealth: 20,
                shootTimer: Math.floor(Math.random() * 40)
            });
        }
    }
}

// ========== UPDATE (ASOSIY MANTIQ) ==========
function update() {
    if (gameOver) return;

    nitro = keys['shift'];
    // Quvvatlar vaqti
    if (magnetActive) {
        magnetTimer--;
        if (magnetTimer <= 0) magnetActive = false;
    }
    if (invincible) {
        invincibleTimer--;
        if (invincibleTimer <= 0) invincible = false;
    }

    // ---------- AVTOMOBIL REJIMI ----------
    if (gameMode === 'car') {
        let targetSpeed = nitro ? maxSpeed : Math.min(baseSpeed + frame / 600, maxSpeed);
        scrollSpeed += (targetSpeed - scrollSpeed) * 0.05;

        if (!groundMode) {
            // Uchish
            if (keys['w'] || keys['arrowup']) car.vy -= 0.8;
            if (keys['s'] || keys['arrowdown']) car.vy += 0.8;
            // Qo‘nish yoki ko‘tarilish rejimi
            if (landingRequest) car.vy = LANDING_SPEED;
            if (takeoffRequest) car.vy = TAKEOFF_SPEED;

            car.y += car.vy;
            car.vy *= 0.95;

            // Yuqori chegara
            if (car.y < 50) car.y = 50;
            // Yerga tegsa avtomatik yer rejimiga o‘tish
            const roadY = H - 60 - car.h;
            if (car.y >= roadY) {
                car.y = roadY;
                car.vy = 0;
                groundMode = true;
                landingRequest = false;
                takeoffRequest = false;
            }
        } else {
            // Yerda
            car.y = H - 60 - car.h;
            if (keys['w'] || keys['arrowup']) scrollSpeed = Math.min(scrollSpeed + 0.3, maxSpeed);
            if (keys['s'] || keys['arrowdown']) scrollSpeed = Math.max(scrollSpeed - 0.3, 1);
            car.vy = 0;
        }

        // Mashina o‘qi
        if (keys[' '] && frame % 8 === 0) {
            bullets.push({
                x: car.x + car.w,
                y: car.y + car.h / 2,   // o‘q markazi
                vx: 10,
                r: 5
            });
        }

        // Olov zarralari
        if (keys['w'] || keys['arrowup']) {
            addFlame(car.x - 5, car.y + car.h / 2, '#ff6600', '#ffcc00');
        }
        if (keys['s'] || keys['arrowdown']) {
            addFlame(car.x - 5, car.y + car.h / 2, '#0066ff', '#00ccff');
        }

        // Obyektlarni surish
        for (let obs of obstacles) obs.x -= scrollSpeed;
        for (let coin of coins) coin.x -= scrollSpeed;
        for (let pu of powerUps) pu.x -= scrollSpeed;
        for (let enemy of airEnemies) enemy.x -= enemy.speed + scrollSpeed * 0.5;
        for (let bullet of bullets) bullet.x += bullet.vx;

        // Tozalash
        obstacles = obstacles.filter(o => o.x > -100);
        coins = coins.filter(c => c.x > -100);
        powerUps = powerUps.filter(p => p.x > -100);
        airEnemies = airEnemies.filter(e => e.x > -100);
        bullets = bullets.filter(b => b.x < W + 20);

        // Magnit
        if (magnetActive) {
            for (let coin of coins) {
                if (coin.collected) continue;
                const dx = car.x + car.w / 2 - coin.x;
                const dy = car.y + car.h / 2 - coin.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 250) {
                    coin.x += dx / dist * 8;
                    coin.y += dy / dist * 8;
                }
            }
        }

        // To‘qnashuv (to‘siq, dushman)
        if (!invincible) {
            for (let obs of obstacles) {
                if (rectCollide(car, obs)) { gameOver = true; return; }
            }
            for (let enemy of airEnemies) {
                // enemy markaz asosida to‘rtburchak
                const enemyRect = {
                    x: enemy.x - enemy.w / 2,
                    y: enemy.y - enemy.h / 2,
                    w: enemy.w,
                    h: enemy.h
                };
                if (rectCollide(car, enemyRect)) { gameOver = true; return; }
            }
        }

        // Tanga yig‘ish
        for (let coin of coins) {
            if (!coin.collected && circleRectCollide(coin, car)) {
                coin.collected = true;
                score += 10;
                coinsCollected++;
            }
        }
        coins = coins.filter(c => !c.collected);

        // Quvvat yig‘ish
        for (let pu of powerUps) {
            if (circleRectCollide(pu, car)) {
                if (pu.type === 'magnet') { magnetActive = true; magnetTimer = 300; }
                else if (pu.type === 'rocket') { invincible = true; invincibleTimer = 1200; }
                pu.collected = true;
            }
        }
        powerUps = powerUps.filter(p => !p.collected);

        // O‘q va dushman to‘qnashuvi
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            for (let j = airEnemies.length - 1; j >= 0; j--) {
                const e = airEnemies[j];
                const dx = b.x - e.x;
                const dy = b.y - e.y;
                if (Math.sqrt(dx * dx + dy * dy) < e.w / 2 + b.r) {
                    explosions.push({ x: e.x, y: e.y, radius: 5, alpha: 1, color: '#ff6600' });
                    airEnemies.splice(j, 1);
                    bullets.splice(i, 1);
                    score += 25;
                    break;
                }
            }
        }
    }

    // ---------- PERSONAJ REJIMI ----------
    else if (gameMode === 'person') {
        // Harakatlanish (A/D yoki o‘q tugmalari)
        if (keys['a'] || keys['arrowleft']) {
            scrollSpeed = -4;
            player.facing = -1;
        } else if (keys['d'] || keys['arrowright']) {
            scrollSpeed = 4;
            player.facing = 1;
        } else {
            scrollSpeed = 0;   // hech qanday harakat bo‘lmasa, fon to‘xtaydi
        }
        // Shift bosilsa tezroq
        if (keys['shift'] && scrollSpeed !== 0) scrollSpeed *= 1.6;

        // Sakrash (W yoki yuqori o‘q)
        const groundY = H - 60;
        const footY = groundY - player.h / 2;
        if ((keys['w'] || keys['arrowup']) && player.y >= footY - 1) {
            player.vy = -8;
        }
        player.vy += 0.6;
        player.y += player.vy;
        if (player.y >= footY) {
            player.y = footY;
            player.vy = 0;
            player.onGround = true;
        } else {
            player.onGround = false;
        }

        // Oyoq animatsiyasi
        if (Math.abs(scrollSpeed) > 0) player.legPhase += Math.abs(scrollSpeed) * 0.25;

        // Otish (Space)
        const fireRate = player.weapon === 'ak47' ? 8 : 25;
        const damage = player.weapon === 'ak47' ? 8 : 20;
        if (keys[' '] && player.fireTimer <= 0) {
            enemyBullets.push({
                x: player.x + player.facing * (player.w / 2 + 5),
                y: player.y - 10,
                vx: player.facing * 12,
                vy: 0,
                r: 4,
                damage: damage,
                friendly: true
            });
            player.fireTimer = fireRate;
        }
        if (player.fireTimer > 0) player.fireTimer--;

        // Dushmanlar harakati
        for (let en of groundEnemies) {
            en.x -= en.speed + scrollSpeed * 0.3;  // ular ham nisbiy harakatlansin
            en.shootTimer--;
            if (en.shootTimer <= 0 && en.x > 0 && en.x < W + 200) {
                enemyBullets.push({
                    x: en.x - 15,
                    y: en.y - 10,
                    vx: -5,
                    vy: 0,
                    r: 5,
                    damage: 10,
                    friendly: false
                });
                en.shootTimer = 30 + Math.floor(Math.random() * 60);
            }
        }
        // Ekrandan chiqqanlarni o‘chirish
        groundEnemies = groundEnemies.filter(en => en.x > -100);

        // Yerdagi to‘siqlar harakati
        for (let obs of groundObstacles) obs.x -= scrollSpeed;
        groundObstacles = groundObstacles.filter(o => o.x > -50);

        // O‘qlar harakati
        for (let b of enemyBullets) b.x += b.vx;
        enemyBullets = enemyBullets.filter(b => b.x > -50 && b.x < W + 50);

        // Tangalar va quvvatlovchilar harakati
        for (let coin of coins) coin.x -= scrollSpeed;
        for (let pu of powerUps) pu.x -= scrollSpeed;
        coins = coins.filter(c => c.x > -100);
        powerUps = powerUps.filter(p => p.x > -100);

        // Magnit effekti
        if (magnetActive) {
            for (let coin of coins) {
                if (coin.collected) continue;
                const dx = player.x - coin.x;
                const dy = player.y - coin.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 200) {
                    coin.x += dx / dist * 6;
                    coin.y += dy / dist * 6;
                }
            }
        }

        // ----- To‘qnashuvlar -----
        // 1. Odamga dushman o‘qlari
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            const b = enemyBullets[i];
            if (!b.friendly && circleRectCollide(b, player)) {
                if (!invincible) player.health -= b.damage;
                enemyBullets.splice(i, 1);
                if (player.health <= 0) { gameOver = true; return; }
            }
        }

        // 2. Odamning o‘qlari dushmanga
        for (let i = groundEnemies.length - 1; i >= 0; i--) {
            const en = groundEnemies[i];
            for (let j = enemyBullets.length - 1; j >= 0; j--) {
                const b = enemyBullets[j];
                if (b.friendly) {
                    // dushman markazi bilan aylanali to‘qnashuv
                    const dx = b.x - en.x;
                    const dy = b.y - en.y;
                    if (Math.sqrt(dx * dx + dy * dy) < en.w / 2 + b.r) {
                        en.health -= b.damage;
                        // qon zarralari
                        const bloodCount = player.weapon === 'sniper' ? 15 : 6;
                        for (let k = 0; k < bloodCount; k++) {
                            flameParticles.push({
                                x: en.x + (Math.random() - 0.5) * en.w,
                                y: en.y - en.h / 2 + Math.random() * en.h,
                                vx: (Math.random() - 0.5) * 4,
                                vy: (Math.random() - 0.5) * 4 - 2,
                                life: 0.8,
                                decay: 0.03,
                                size: 2 + Math.random() * 4,
                                color: '#cc0000'
                            });
                        }
                        // qon izi
                        if (en.y + en.h / 2 >= H - 60) {
                            bloodStains.push({
                                x: en.x,
                                y: H - 60,
                                radius: 10 + Math.random() * 15,
                                alpha: 1
                            });
                        }
                        enemyBullets.splice(j, 1);
                        if (en.health <= 0) {
                            // kuchli portlash va qon
                            for (let k = 0; k < 20; k++) {
                                flameParticles.push({
                                    x: en.x + (Math.random() - 0.5) * en.w,
                                    y: en.y - en.h / 2 + Math.random() * en.h,
                                    vx: (Math.random() - 0.5) * 5,
                                    vy: (Math.random() - 0.5) * 5 - 2,
                                    life: 1,
                                    decay: 0.02,
                                    size: 3 + Math.random() * 6,
                                    color: '#aa0000'
                                });
                            }
                            bloodStains.push({
                                x: en.x,
                                y: H - 60,
                                radius: 20 + Math.random() * 20,
                                alpha: 0.9
                            });
                            groundEnemies.splice(i, 1);
                            score += 50;
                        }
                        break; // bitta o‘q bitta dushmanga
                    }
                }
            }
        }

        // 3. Yerdagi to‘siqlar bilan to‘qnashuv (agar sakramasa, zarar yoki o‘lim)
        for (let obs of groundObstacles) {
            if (rectCollide(player, obs)) {
                if (!invincible) {
                    player.health -= 20;   // katta zarar
                    // to‘siqni yo‘qotamiz yoki itarib yuboramiz
                    obs.x += 50; // to‘siqni uzoqlashtiramiz
                    if (player.health <= 0) { gameOver = true; return; }
                }
            }
        }

        // Tanga yig‘ish
        for (let coin of coins) {
            if (!coin.collected && circleRectCollide(coin, player)) {
                coin.collected = true;
                score += 10;
                coinsCollected++;
            }
        }
        coins = coins.filter(c => !c.collected);

        // Quvvat yig‘ish
        for (let pu of powerUps) {
            if (circleRectCollide(pu, player)) {
                if (pu.type === 'magnet') { magnetActive = true; magnetTimer = 300; }
                else if (pu.type === 'rocket') { invincible = true; invincibleTimer = 1200; }
                pu.collected = true;
            }
        }
        powerUps = powerUps.filter(p => !p.collected);
    }

    // Animatsiyalar yangilanishi
    for (let exp of explosions) { exp.radius += 2; exp.alpha -= 0.02; }
    for (let fp of flameParticles) { fp.x += fp.vx; fp.y += fp.vy; fp.life -= fp.decay; }
    for (let bs of bloodStains) { bs.alpha -= 0.002; }

    explosions = explosions.filter(e => e.alpha > 0);
    flameParticles = flameParticles.filter(p => p.life > 0);
    bloodStains = bloodStains.filter(bs => bs.alpha > 0);

    frame++;
}

// To‘qnashuv yordamchilari
function rectCollide(r1, r2) {
    return r1.x < r2.x + r2.w &&
           r1.x + r1.w > r2.x &&
           r1.y < r2.y + r2.h &&
           r1.y + r1.h > r2.y;
}

function circleRectCollide(circ, rect) {
    let testX = circ.x;
    let testY = circ.y;
    if (circ.x < rect.x) testX = rect.x;
    else if (circ.x > rect.x + rect.w) testX = rect.x + rect.w;
    if (circ.y < rect.y) testY = rect.y;
    else if (circ.y > rect.y + rect.h) testY = rect.y + rect.h;
    const distX = circ.x - testX;
    const distY = circ.y - testY;
    return (distX * distX + distY * distY) <= (circ.r * circ.r);
}

// Olov zarralarini qo‘shish
function addFlame(x, y, color1, color2) {
    for (let i = 0; i < 2; i++) {
        flameParticles.push({
            x: x + Math.random() * 10,
            y: y + (Math.random() - 0.5) * 10,
            vx: -Math.random() * 3 - 1,
            vy: (Math.random() - 0.5) * 2,
            life: 1,
            decay: 0.02 + Math.random() * 0.02,
            size: 3 + Math.random() * 4,
            color: Math.random() > 0.5 ? color1 : color2
        });
    }
}

// ========== CHIZISH FUNKSIYALARI ==========
function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0a0a1a');
    grad.addColorStop(0.6, '#1a1a3e');
    grad.addColorStop(1, '#2a1a4e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Yulduzlar
    ctx.fillStyle = 'white';
    for (let i = 0; i < 60; i++) {
        const sx = (i * 137 + frame * scrollSpeed * 0.02) % W;
        const sy = (i * 97) % H;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.random() * 1.5 + 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawBuildings() {
    const shift = (frame * scrollSpeed * 0.15) % W;
    ctx.save();
    ctx.translate(-shift, 0);
    for (let pass = -1; pass <= 1; pass++) {
        const offsetX = pass * W;
        for (let i = 0; i < 25; i++) {
            const bx = i * 90 + offsetX + 20;
            const bh = 80 + Math.sin(i * 1.3) * 50 + Math.cos(i * 0.7) * 40 + 80;
            const bw = 40 + Math.sin(i) * 20;
            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(bx, H - bh, bw, bh);
            // derazalar
            ctx.fillStyle = '#ffd700';
            for (let c = 0; c < bw / 15; c++)
                for (let r = 0; r < bh / 20; r++)
                    if (Math.random() > 0.4) ctx.fillRect(bx + 5 + c * 15, H - bh + 10 + r * 20, 8, 12);
            ctx.fillStyle = '#0f3460';
            ctx.fillRect(bx - 5, H - bh - 10, bw + 10, 10);
            ctx.fillStyle = '#aaa';
            ctx.fillRect(bx + bw / 2 - 2, H - bh - 25, 4, 15);
            ctx.fillStyle = 'red';
            ctx.beginPath();
            ctx.arc(bx + bw / 2, H - bh - 25, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

function drawRoad() {
    const roadY = H - 60;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, roadY, W, 60);
    ctx.fillStyle = '#555';
    ctx.fillRect(0, roadY - 2, W, 4);
    ctx.fillRect(0, roadY + 58, W, 4);
    const lineShift = (frame * scrollSpeed * 6) % 80;
    ctx.fillStyle = '#ffcc00';
    for (let i = -lineShift; i < W; i += 80) ctx.fillRect(i, roadY + 28, 40, 4);
    ctx.fillStyle = '#fff';
    for (let i = -lineShift; i < W; i += 40) {
        ctx.fillRect(i + 15, roadY + 10, 6, 2);
        ctx.fillRect(i + 15, roadY + 50, 6, 2);
    }
    // Qon izlari
    for (let bs of bloodStains) {
        ctx.globalAlpha = bs.alpha * 0.7;
        ctx.fillStyle = '#8b0000';
        ctx.beginPath();
        ctx.arc(bs.x, bs.y, bs.radius, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function drawCar() {
    if (gameMode !== 'car') return;
    ctx.save();
    ctx.translate(car.x + car.w / 2, car.y + car.h / 2);
    const tilt = groundMode ? 0 : car.vy * 0.05;
    ctx.rotate(tilt);
    // Kuzov
    ctx.fillStyle = '#00d4ff';
    ctx.shadowColor = '#00ffff';
    ctx.shadowBlur = 15;
    ctx.fillRect(-35, -17, 70, 30);
    // Kabina
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(-15, -15, 25, 24);
    // G‘ildiraklar
    ctx.fillStyle = '#111';
    ctx.shadowBlur = 0;
    ctx.fillRect(-30, -20, 10, 10);
    ctx.fillRect(20, -20, 10, 10);
    ctx.fillRect(-30, 10, 10, 10);
    ctx.fillRect(20, 10, 10, 10);
    // Faralar
    ctx.fillStyle = '#ffff00';
    ctx.fillRect(28, -10, 8, 6);
    ctx.fillRect(28, 0, 8, 6);
    // Orqa chiroqlar
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(-38, -10, 6, 6);
    ctx.fillRect(-38, 0, 6, 6);
    if (invincible) {
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#FFD700';
        ctx.beginPath();
        ctx.arc(0, 0, 45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
    ctx.restore();
}

function drawPerson() {
    if (gameMode !== 'person') return;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.scale(player.facing, 1);

    // Soya
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, player.h / 2, player.w / 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const legSwing = Math.sin(player.legPhase) * 6;
    // Oyoqlar
    ctx.fillStyle = '#2c3e50';
    if (player.onGround) {
        ctx.fillRect(-10 + legSwing, 8, 8, 25);
        ctx.fillRect(2 - legSwing, 8, 8, 25);
    } else {
        ctx.fillRect(-10, 8, 8, 25);
        ctx.fillRect(2, 8, 8, 25);
    }
    // Tana
    ctx.fillStyle = '#34495e';
    ctx.fillRect(-12, -15, 24, 28);
    // Bosh
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(0, -22, 10, 0, Math.PI * 2);
    ctx.fill();
    // Soch
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(0, -26, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    // Ko‘z
    ctx.fillStyle = 'white';
    ctx.fillRect(-5, -25, 3, 3);
    ctx.fillRect(2, -25, 3, 3);
    ctx.fillStyle = 'black';
    ctx.fillRect(-4, -24, 1, 2);
    ctx.fillRect(3, -24, 1, 2);
    // Qosh
    ctx.fillStyle = '#333';
    ctx.fillRect(-6, -27, 5, 2);
    ctx.fillRect(1, -27, 5, 2);
    // Og‘iz
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, -19);
    ctx.lineTo(3, -19);
    ctx.stroke();

    // Qurol
    ctx.save();
    if (player.weapon === 'sniper') {
        // snayper miltig‘i
        ctx.fillStyle = '#3a3a3a';
        ctx.fillRect(10, -12, 30, 5);     // magistral
        ctx.fillRect(30, -14, 15, 9);     // qurol qo‘ltiq
        ctx.fillStyle = '#111';
        ctx.fillRect(15, -11, 20, 3);     // barrel
        ctx.fillStyle = '#555';
        ctx.fillRect(12, -13, 5, 7);      // optik nishon
        ctx.fillStyle = 'black';
        ctx.fillRect(13, -13, 3, 2);
    } else {
        // AK-47
        ctx.fillStyle = '#555';
        ctx.fillRect(12, -12, 24, 5);
        ctx.fillRect(30, -14, 5, 9);
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(33, -14, 3, 9);
    }
    ctx.restore();

    ctx.restore();
}

function drawGroundEnemies() {
    if (gameMode !== 'person') return;
    for (let en of groundEnemies) {
        ctx.save();
        ctx.translate(en.x, en.y);
        // Oyoqlar
        ctx.fillStyle = '#556b2f';
        ctx.fillRect(-10, 5, 8, 20);
        ctx.fillRect(2, 5, 8, 20);
        // Tana
        ctx.fillStyle = '#6b8e23';
        ctx.fillRect(-12, -15, 24, 25);
        // Bosh
        ctx.fillStyle = '#556b2f';
        ctx.beginPath();
        ctx.arc(0, -22, 10, 0, Math.PI * 2);
        ctx.fill();
        // Ko‘z
        ctx.fillStyle = 'red';
        ctx.beginPath();
        ctx.arc(-4, -24, 2, 0, Math.PI * 2);
        ctx.arc(4, -24, 2, 0, Math.PI * 2);
        ctx.fill();
        // Qurol
        ctx.fillStyle = '#333';
        ctx.fillRect(-25, -12, 15, 4);
        // Sog‘lik paneli
        const hpPercent = en.health / en.maxHealth;
        ctx.fillStyle = 'red';
        ctx.fillRect(-15, -30, 30, 4);
        ctx.fillStyle = '#0f0';
        ctx.fillRect(-15, -30, 30 * hpPercent, 4);
        ctx.restore();
    }
}

function drawObstacles() {
    for (let obs of obstacles) {
        ctx.fillStyle = '#ff3366';
        ctx.shadowColor = '#ff3366';
        ctx.shadowBlur = 12;
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    }
    ctx.shadowBlur = 0;
}

function drawGroundObstacles() {
    for (let obs of groundObstacles) {
        ctx.fillStyle = '#8B0000';
        ctx.fillRect(obs.x, obs.y - obs.h, obs.w, obs.h);
        ctx.fillStyle = '#FF4500';
        ctx.fillRect(obs.x + 2, obs.y - obs.h + 2, obs.w - 4, obs.h - 4);
    }
}

function drawCoins() {
    for (let coin of coins) {
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, coin.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('$', coin.x - 5, coin.y + 5);
    }
}

function drawPowerUps() {
    for (let pu of powerUps) {
        if (pu.type === 'magnet') {
            ctx.fillStyle = '#ff00ff';
            ctx.beginPath();
            ctx.arc(pu.x, pu.y, pu.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText('M', pu.x - 4, pu.y + 6);
        } else {
            ctx.fillStyle = '#00ff00';
            ctx.beginPath();
            ctx.arc(pu.x, pu.y, pu.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText('R', pu.x - 4, pu.y + 6);
        }
    }
}

function drawAirEnemies() {
    if (gameMode !== 'car') return;
    for (let enemy of airEnemies) {
        ctx.fillStyle = '#ff3333';
        ctx.beginPath();
        ctx.moveTo(enemy.x + enemy.w / 2, enemy.y - enemy.h / 2);
        ctx.lineTo(enemy.x + enemy.w, enemy.y + enemy.h / 2);
        ctx.lineTo(enemy.x, enemy.y + enemy.h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(enemy.x + enemy.w / 2, enemy.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(enemy.x + enemy.w / 2, enemy.y, 2, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawBullets() {
    for (let bullet of bullets) {
        ctx.fillStyle = '#ffff00';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2);
        ctx.fill();
    }
    for (let b of enemyBullets) {
        ctx.fillStyle = b.friendly ? '#00ffff' : '#ff0000';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawExplosions() {
    for (let exp of explosions) {
        ctx.globalAlpha = exp.alpha;
        const grad = ctx.createRadialGradient(exp.x, exp.y, 0, exp.x, exp.y, exp.radius);
        grad.addColorStop(0, 'white');
        grad.addColorStop(0.3, exp.color);
        grad.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function drawFlame() {
    for (let fp of flameParticles) {
        ctx.globalAlpha = fp.life;
        ctx.fillStyle = fp.color;
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, fp.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function drawUI() {
    speedEl.innerHTML = `${Math.floor(Math.abs(scrollSpeed) * 5)} <span>km/h</span>`;
    const modeText = gameMode === 'car' ? (groundMode ? 'YER' : 'HAVO') : 'ODAM';
    gearEl.innerText = nitro ? 'NITRO' : modeText;

    ctx.fillStyle = 'white';
    ctx.font = 'bold 20px Arial';
    ctx.fillText(`Ochko: ${score}`, 20, 40);
    ctx.fillText(`Tanga: ${coinsCollected}`, 20, 70);
    if (magnetActive) ctx.fillText(`Magnit: ${Math.ceil(magnetTimer / 60)}s`, 20, 100);
    if (invincible) ctx.fillText(`Himoya: ${Math.ceil(invincibleTimer / 60)}s`, 20, 130);

    if (gameMode === 'person') {
        const barW = 200, barH = 20;
        const barX = W - 220, barY = 30;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(barX, barY, barW, barH);
        const hpPercent = player.health / player.maxHealth;
        ctx.fillStyle = hpPercent > 0.3 ? '#2ecc71' : '#e74c3c';
        ctx.fillRect(barX, barY, barW * hpPercent, barH);
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px Arial';
        ctx.fillText('Salomatlik', barX, barY - 5);
        ctx.fillText(`${Math.ceil(player.health)}%`, barX + 8, barY + 15);
    }

    if (gameOver) {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ff3366';
        ctx.font = 'bold 48px Arial';
        ctx.fillText('GAME OVER', W / 2 - 150, H / 2 - 20);
        ctx.font = '20px Arial';
        ctx.fillText("Yana boshlash uchun 'R'", W / 2 - 80, H / 2 + 30);
    }
}

// ========== ASOSIY SIKL ==========
function gameLoop() {
    update();
    spawnObjects();
    drawSky();
    drawBuildings();
    drawRoad();
    drawObstacles();
    drawGroundObstacles();
    drawCoins();
    drawPowerUps();
    drawAirEnemies();
    drawGroundEnemies();
    drawBullets();
    drawExplosions();
    drawFlame();
    drawCar();
    drawPerson();
    drawUI();
    requestAnimationFrame(gameLoop);
}

window.addEventListener('resize', () => {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
    if (gameMode === 'car' && groundMode) car.y = H - 60 - car.h;
    if (gameMode === 'person') player.y = H - 60 - player.h / 2;
});

resetGame();
gameLoop();