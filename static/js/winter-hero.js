// Winter hero (core/hero-winter.html): snow that drifts on the wind and swirls away from the
// pointer, settles on the letters of the greeting and can be shaken off; warm lights behind it.
// In January: fireworks of several kinds with fading trails, the new year written in sparks,
// a sparkler that follows the pointer and gold confetti. On New Year's Eve a countdown that
// switches to «Godt nytt fotballår» at midnight with a finale.
document.addEventListener('DOMContentLoaded', function () {
    const hero = document.getElementById('winterHero');
    if (!hero) return;
    const sky = hero.querySelector('.wh-sky');
    const fireworks = hero.querySelector('.wh-fireworks');
    const front = hero.querySelector('.wh-snow');
    const title = hero.querySelector('.wh-title');
    if (!sky || !fireworks || !front || !title || !sky.getContext) return;
    const skyCtx = sky.getContext('2d');
    const fwCtx = fireworks.getContext('2d');
    const frontCtx = front.getContext('2d');
    const countdown = document.getElementById('whCountdown');

    // ------------------------------------------------------------
    // Settings
    // ------------------------------------------------------------
    const FLAKES_PER_PIXEL = 1.2 / 4000;  // about 390 flakes on a 1440x900 screen
    const MIN_FLAKES = 132;
    const MAX_FLAKES = 504;
    const NEW_YEAR_SNOW = 0.45;         // share of the snow left in January, so the fireworks stand out
    const LIGHTS = 16;                  // warm out-of-focus lights in the background
    const MAX_PIXEL_RATIO = 2;          // sharper than that costs battery without looking better
    const MAX_FRAME_GAP = 50;           // ms; after a pause, everything continues instead of jumping

    const SANTA_FIRST = 4000;           // ms after the page opens that Santa first flies past (December)
    const SANTA_EVERY_MIN = 10000;      // ms of empty sky between one flight and the next
    const SANTA_EVERY_MAX = 20000;
    const SANTA_CROSSING = 11000;       // ms to cross the screen
    const SANTA_WIDTH = 270;            // px; size of the drawing at full size (desktop)
    const SANTA_HEIGHT = 80;
    const MAX_DUST = 140;               // gold dust behind the sleigh
    const MAX_PRESENTS = 12;            // presents falling at once

    const POINTER_RADIUS = 130;         // px; flakes this close to the pointer swirl away from it
    const SWEEP_RADIUS = 26;            // px; moving the pointer through settled snow knocks it off

    const COLUMN = 2;                   // px; settled snow is kept per column this wide
    const SNOW_DEPTH = 0.085;           // deepest snow on a letter, as a share of the font size
    const LANDING = 1.7;                // how much one flake adds where it lands
    const STICKY_SHARE = 0.75;          // share of mid-depth flakes that stay where they land
    const SNOW_REDRAW = 90;             // ms; settled snow is redrawn at most this often while it builds up

    const AUTO_FIREWORK_MIN = 450;      // ms between fireworks in January
    const AUTO_FIREWORK_MAX = 1300;
    const SALVO_SHARE = 0.3;            // share of launches that are a salvo of 3–5 rockets
    const BARRAGE_EVERY = 14000;        // ms between the big moments: a rainbow barrage with the year written in the middle
    const FIRST_BARRAGE = 2000;         // ms after the page opens
    const GRAVITY = 0.05;
    const ROCKET_GRAVITY = GRAVITY * 2.2;  // rockets slow down faster than sparks fall, so they burst high
    const DRAG = 0.982;
    const MAX_SPARKS = 3400;            // more than this at once costs too much on phones
    const TRAIL_FADE = 0.2;             // share of the fireworks wiped each frame: lower = longer trails
    const SPARKLER_PER_MOVE = 3;        // sparks the sparkler throws per pointer move
    const MAX_SPARKLER = 450;
    const BARE_LETTERS_BELOW = 1140;   // px; on screens narrower than this, «Godt nytt fotballår» gets no snow (same breakpoint as the SCSS)
    const COUNTDOWN_FROM = 10;          // seconds before midnight the countdown appears

    const HOP_STAGGER = 65;             // ms between one letter's hop and the next, rippling out from the click
    const HOP_TAKEOFF = 120;            // ms into the hop when the letter leaves the ground – keep in step with whHop
    const HOP_DURATION = 760;           // ms; the whHop animation in winter-hero.scss

    // Each palette: main colour, second colour, highlight. Gold first: the year is written in it.
    const FIREWORK_COLORS = [
        ['#e9c96b', '#fff1c2', '#fff6d6'],   // club gold
        ['#ff3b4e', '#ff8a8a', '#ffe1e1'],   // red
        ['#2fe07a', '#9dffc2', '#eafff1'],   // green
        ['#3d7bff', '#8fb4ff', '#e3ecff'],   // blue
        ['#b45cff', '#dcaaff', '#f5e8ff'],   // purple
        ['#ff4fc3', '#ff9fe0', '#ffe6f7'],   // pink
        ['#22e3ff', '#9ff3ff', '#e6fdff'],   // turquoise
        ['#ff9a2e', '#ffcf7a', '#fff1d6'],   // orange
        ['#ffffff', '#dbe6ff', '#9fb6ff']    // ice
    ];
    const RAINBOW = ['#ff3b4e', '#ff9a2e', '#ffe04a', '#2fe07a', '#22e3ff', '#3d7bff', '#b45cff', '#ff4fc3'];
    const WILLOW_COLORS = ['#b6a265', '#e6d8a8', '#ffd28a'];
    const SPARKLER_COLORS = ['#fff6d6', '#ffd28a', '#e6d8a8', '#ffffff'];
    const CONFETTI_COLORS = ['#b6a265', '#e6d8a8', '#ffffff', '#ff3b4e', '#2fe07a', '#3d7bff', '#b45cff', '#ff4fc3', '#22e3ff', '#ffe04a'];
    // The kinds of firework that go up by themselves; peony twice, as it is the classic
    const SHELLS = ['peony', 'peony', 'double', 'ring', 'willow', 'palm', 'crackle', 'crossette', 'strobe', 'heart'];

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let ratio = 1;
    let flakes = [];
    let loose = [];
    let lights = [];
    let rockets = [];
    let sparks = [];
    let flashes = [];
    let yearSparks = [];    // the sparks that write the year in the sky
    let yearPoints = null;  // where they go, worked out once per screen size
    let sparkler = [];
    let confetti = [];
    let agenda = [];        // things to happen later, on the animation's own clock (so they wait while it is paused)
    let nextBarrage = 0;
    let santa = null;           // the sleigh while it crosses the sky: { x, y, baseY, scale, speed }
    let santaFrames = null;     // the drawing, legs stretched and tucked; made on his first flight
    let nextSanta = SANTA_FIRST;
    let dust = [];
    let presents = [];
    let litTimer = null;
    let runs = [];          // settled snow: lists of ledges that join up into one snow line
    let columns = [];       // per column: the ledges in it, for quick landing checks
    let snowDirty = true;
    let lastSnowDraw = -Infinity;
    let fontSize = 100;
    let running = false;
    const still = reduceMotion;  // nothing moves for visitors who have asked for less motion
    let onScreen = true;
    let lastTime = 0;
    let clock = 0;
    let nextFirework = 0;
    let letters = [];       // the greeting's letters: { el, left, right, top, bottom } in hero coordinates

    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false, time: 0 };

    function random(min, max) {
        return min + Math.random() * (max - min);
    }

    function greeting() {
        return hero.dataset.greeting;
    }

    function pick(list) {
        return list[Math.floor(Math.random() * list.length)];
    }

    // The year being welcomed: next year in December (the test page), this year in January
    function comingYear() {
        const now = new Date();
        return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    }

    function schedule(delay, callback) {
        agenda.push({ at: clock + delay, callback: callback });
    }

    function runAgenda() {
        const due = agenda.filter(function (item) { return item.at <= clock; });
        if (!due.length) return;
        agenda = agenda.filter(function (item) { return item.at > clock; });
        due.forEach(function (item) { item.callback(); });
    }

    // ------------------------------------------------------------
    // Sprites – each kind of flake and light is drawn once and then
    // stamped, which is far cheaper than drawing gradients per flake
    // ------------------------------------------------------------
    function makeSprite(size, draw) {
        const sprite = document.createElement('canvas');
        sprite.width = size;
        sprite.height = size;
        draw(sprite.getContext('2d'), size);
        return sprite;
    }

    const softDot = makeSprite(64, function (c, s) {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.35, 'rgba(255,255,255,.85)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
    });

    const crystal = makeSprite(64, function (c, s) {
        c.translate(s / 2, s / 2);
        c.strokeStyle = '#ffffff';
        c.lineCap = 'round';
        c.shadowColor = 'rgba(255,255,255,.9)';
        c.shadowBlur = 4;
        for (let arm = 0; arm < 6; arm++) {
            c.rotate(Math.PI / 3);
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(0, -26);
            c.stroke();
            c.lineWidth = 2;
            [-11, -18].forEach(function (y) {
                c.beginPath();
                c.moveTo(-7, y - 6);
                c.lineTo(0, y);
                c.lineTo(7, y - 6);
                c.stroke();
            });
        }
    });

    function glowSprite(rgb) {
        return makeSprite(128, function (c, s) {
            const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(' + rgb + ',.9)');
            g.addColorStop(0.55, 'rgba(' + rgb + ',.35)');
            g.addColorStop(0.8, 'rgba(' + rgb + ',.12)');
            g.addColorStop(1, 'rgba(' + rgb + ',0)');
            c.fillStyle = g;
            c.fillRect(0, 0, s, s);
        });
    }
    const LIGHT_SPRITES = [glowSprite('255,196,120'), glowSprite('255,214,150'), glowSprite('255,170,90'), glowSprite('190,210,255')];

    // A hot white point with a gold glow, for the sparks that write the year
    const goldSpark = makeSprite(32, function (c, s) {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.25, 'rgba(255,236,190,.95)');
        g.addColorStop(0.55, 'rgba(230,200,120,.35)');
        g.addColorStop(1, 'rgba(182,162,101,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
    });

    // A present for Santa to drop: gold box, red ribbon and bow
    const presentSprite = makeSprite(32, function (c) {
        c.fillStyle = '#c9a74e';
        c.fillRect(5, 12, 22, 17);
        c.fillStyle = '#e8cc85';
        c.fillRect(3, 8, 26, 6);
        c.fillStyle = '#d0213a';
        c.fillRect(14, 8, 4, 21);
        [[11, -0.5], [21, 0.5]].forEach(function (bow) {
            c.beginPath();
            c.ellipse(bow[0], 5.5, 4.6, 2.7, bow[1], 0, Math.PI * 2);
            c.fill();
        });
    });

    // ------------------------------------------------------------
    // Santa – in December a sleigh with four reindeer flies across the
    // sky now and then, behind the greeting, leaving gold dust; a click
    // or tap on him drops a present. Drawn once into two images (legs
    // stretched and tucked) and stamped, so he costs about as much as
    // a few snowflakes. Pale gold with a soft glow, so he shows up
    // against the dark sky.
    // ------------------------------------------------------------
    function drawReindeer(c, x, y, tucked) {
        c.beginPath();
        c.ellipse(x, y, 15, 6.5, -0.08, 0, Math.PI * 2);
        c.fill();
        // Neck, head and snout
        c.beginPath();
        c.moveTo(x + 9, y - 4);
        c.lineTo(x + 18, y - 14);
        c.lineTo(x + 23, y - 11);
        c.lineTo(x + 14, y + 1);
        c.closePath();
        c.fill();
        c.beginPath();
        c.ellipse(x + 22, y - 14, 5.5, 3.6, 0.15, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.ellipse(x + 27, y - 12.5, 3.6, 2.5, 0.2, 0, Math.PI * 2);
        c.fill();
        // Ear and tail
        c.beginPath();
        c.moveTo(x + 18, y - 16);
        c.lineTo(x + 14, y - 19);
        c.lineTo(x + 19, y - 18.5);
        c.closePath();
        c.moveTo(x - 14, y - 3);
        c.lineTo(x - 20, y - 6);
        c.lineTo(x - 15, y + 1);
        c.closePath();
        c.fill();
        // Antlers, two branches each
        c.lineWidth = 1.5;
        c.beginPath();
        [[19.5, 0], [22.5, 2.5]].forEach(function (antler) {
            const ax = x + antler[0];
            const ay = y - 17;
            const lean = antler[1];
            c.moveTo(ax, ay);
            c.lineTo(ax - 3 + lean, ay - 10);
            c.moveTo(ax - 1 + lean * 0.4, ay - 4.5);
            c.lineTo(ax + 3 + lean, ay - 8);
            c.moveTo(ax - 2 + lean * 0.7, ay - 7.5);
            c.lineTo(ax - 6 + lean, ay - 11);
        });
        c.stroke();
        // Legs: stretched out in a leap, or tucked under (front pair, then back pair)
        const legs = tucked
            ? [[9, 3, 13, 9, 9, 14], [6, 4, 10, 10, 6, 15], [-10, 3, -15, 9, -11, 14], [-7, 4, -12, 10, -8, 15]]
            : [[9, 3, 15, 7, 21, 9], [6, 4, 13, 9, 19, 12], [-10, 3, -16, 6, -23, 7], [-7, 4, -14, 8, -21, 10]];
        c.lineWidth = 2.4;
        c.beginPath();
        legs.forEach(function (leg) {
            c.moveTo(x + leg[0], y + leg[1]);
            c.lineTo(x + leg[2], y + leg[3]);
            c.lineTo(x + leg[4], y + leg[5]);
        });
        c.stroke();
    }

    function drawSleigh(c, x, y) {
        // The sack of presents behind Santa
        c.beginPath();
        c.arc(x - 25, y - 15, 8.5, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(x - 27, y - 23);
        c.lineTo(x - 31, y - 29);
        c.lineTo(x - 22, y - 27);
        c.closePath();
        c.fill();
        // Santa: body, head, hat with its bobble, and the arm holding the reins
        c.beginPath();
        c.arc(x - 11, y - 12, 9.5, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.arc(x - 8, y - 24, 5.2, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(x - 13.5, y - 26.5);
        c.lineTo(x - 2.5, y - 27.5);
        c.quadraticCurveTo(x - 6, y - 36, x - 15, y - 35);
        c.closePath();
        c.fill();
        c.beginPath();
        c.arc(x - 16, y - 34.5, 2.2, 0, Math.PI * 2);
        c.fill();
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(x - 5, y - 15);
        c.lineTo(x + 7, y - 17);
        c.stroke();
        // The sleigh with its curled front, and the runner underneath
        c.beginPath();
        c.moveTo(x - 36, y - 20);
        c.lineTo(x - 29, y - 21);
        c.lineTo(x - 25, y - 6);
        c.lineTo(x + 12, y - 6);
        c.quadraticCurveTo(x + 19, y - 6, x + 20, y - 13);
        c.quadraticCurveTo(x + 22, y - 19, x + 27, y - 14);
        c.quadraticCurveTo(x + 28, y + 3, x + 10, y + 4);
        c.lineTo(x - 27, y + 4);
        c.quadraticCurveTo(x - 36, y + 4, x - 36, y - 6);
        c.closePath();
        c.fill();
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x - 38, y + 12);
        c.lineTo(x + 14, y + 12);
        c.quadraticCurveTo(x + 27, y + 12, x + 30, y + 3);
        c.moveTo(x - 24, y + 4);
        c.lineTo(x - 24, y + 12);
        c.moveTo(x + 4, y + 4);
        c.lineTo(x + 4, y + 12);
        c.stroke();
    }

    function makeSanta(tucked) {
        const scale = 2;  // drawn at twice the size, so he stays sharp on retina screens
        const canvas = document.createElement('canvas');
        canvas.width = SANTA_WIDTH * scale;
        canvas.height = SANTA_HEIGHT * scale;
        const c = canvas.getContext('2d');
        c.scale(scale, scale);
        c.fillStyle = '#f6ecd2';
        c.strokeStyle = '#f6ecd2';
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.shadowColor = 'rgba(255,214,140,.75)';
        c.shadowBlur = 6;
        const y = 50;
        // The reins, from Santa's hand along the team to the lead reindeer
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(51, y - 17);
        c.quadraticCurveTo(140, y - 4, 237, y - 16);
        c.stroke();
        for (let i = 0; i < 4; i++) {
            // Every other reindeer is on the other step, so they don't move in lockstep
            drawReindeer(c, 105 + i * 40, y - 4 - i * 3, (i % 2 === 0) === tucked);
        }
        drawSleigh(c, 44, y);
        // And the lead reindeer's red nose
        c.fillStyle = '#ff4d4d';
        c.shadowColor = 'rgba(255,60,60,.9)';
        c.shadowBlur = 8;
        c.beginPath();
        c.arc(255, y - 25.5, 2.3, 0, Math.PI * 2);
        c.fill();
        return canvas;
    }

    function launchSanta() {
        santaFrames = santaFrames || [makeSanta(false), makeSanta(true)];
        const scale = Math.min(1.1, Math.max(0.62, width / 1300));  // not too small to see on a phone
        santa = {
            scale: scale,
            x: -SANTA_WIDTH * scale,
            y: 0,
            baseY: height * random(0.13, 0.2),
            speed: (width + SANTA_WIDTH * scale * 2) / SANTA_CROSSING  // px per ms
        };
    }

    function drawSanta(speed, moving) {
        if (santa) {
            const w = SANTA_WIDTH * santa.scale;
            const h = SANTA_HEIGHT * santa.scale;
            if (moving) santa.x += santa.speed * speed * 16.7;
            // A gentle swoop, climbing a little on the way across
            santa.y = santa.baseY + Math.sin(santa.x * 0.006) * 14 * santa.scale - (santa.x / width) * height * 0.04;
            skyCtx.globalAlpha = 0.92;
            skyCtx.drawImage(santaFrames[Math.floor(clock / 160) % 2], santa.x, santa.y, w, h);
            if (moving && dust.length < MAX_DUST && Math.random() < 0.8 * speed) {
                dust.push({
                    x: santa.x + 8 * santa.scale,
                    y: santa.y + 60 * santa.scale,
                    vx: random(-0.4, 0.1),
                    vy: random(0.1, 0.5),
                    size: random(3, 7) * santa.scale + 2,
                    life: 1
                });
            }
            if (santa.x > width + 10) {
                santa = null;
                // The pause is counted from when he has gone, so the sky is empty for that long
                nextSanta = clock + random(SANTA_EVERY_MIN, SANTA_EVERY_MAX);
            }
        }
        dust = dust.filter(function (d) {
            if (moving) {
                d.x += d.vx * speed;
                d.y += d.vy * speed;
                d.life -= 0.012 * speed;
            }
            skyCtx.globalAlpha = Math.max(0, d.life) * random(0.5, 0.9);  // twinkles as it fades
            skyCtx.drawImage(goldSpark, d.x - d.size / 2, d.y - d.size / 2, d.size, d.size);
            return d.life > 0;
        });
    }

    function santaAt(point) {
        if (!santa) return false;
        const pad = 12;  // a little extra, so he is easy to hit with a finger
        return point.x >= santa.x - pad && point.x <= santa.x + SANTA_WIDTH * santa.scale + pad &&
            point.y >= santa.y - pad && point.y <= santa.y + SANTA_HEIGHT * santa.scale + pad;
    }

    function dropPresent() {
        if (presents.length >= MAX_PRESENTS) return;
        const x = santa.x + 20 * santa.scale;
        const y = santa.y + 40 * santa.scale;
        presents.push({
            x: x,
            y: y,
            vx: santa.speed * 16.7 * 0.6,  // thrown forward with the sleigh
            vy: -1,
            size: random(18, 24) * Math.max(0.7, santa.scale),
            angle: random(-0.3, 0.3),
            spin: random(-0.04, 0.04)
        });
        for (let i = 0; i < 14; i++) {
            dust.push({ x: x, y: y, vx: random(-1.5, 1.5), vy: random(-1.5, 1), size: random(4, 8), life: 1 });
        }
    }

    function drawPresents(speed, moving) {
        presents = presents.filter(function (p) {
            if (moving) {
                p.vx *= Math.pow(0.985, speed);
                p.vy = Math.min(p.vy + 0.12 * speed, 4.5);
                p.x += p.vx * speed;
                p.y += p.vy * speed;
                p.angle += p.spin * speed;
            }
            frontCtx.save();
            frontCtx.translate(p.x, p.y);
            frontCtx.rotate(p.angle);
            frontCtx.globalAlpha = 1;
            frontCtx.drawImage(presentSprite, -p.size / 2, -p.size / 2, p.size, p.size);
            frontCtx.restore();
            return p.y < height + p.size;
        });
    }

    // ------------------------------------------------------------
    // Falling snow – depth decides size, speed, blur and which canvas:
    // far flakes behind the greeting, the rest in front of it
    // ------------------------------------------------------------
    function makeFlake(spreadOverScreen) {
        const depth = Math.pow(Math.random(), 1.6) * 1.15 + 0.3;  // mostly small and far, a few big and near
        const near = depth > 1.15;
        const far = depth < 0.6;
        return {
            x: random(0, width),
            y: spreadOverScreen ? random(-20, height) : random(-60, -10),
            depth: depth,
            far: far,
            near: near,
            size: near ? random(9, 16) : depth * random(3.2, 6),
            fall: random(0.55, 1.05) * (0.45 + depth * 0.9),
            vx: 0,
            vy: 0,
            sway: random(0, Math.PI * 2),
            swaySpeed: random(0.008, 0.025),
            swayWidth: random(0.2, 0.7) * depth,
            alpha: near ? random(0.35, 0.6) : random(0.55, 0.95) * Math.min(1, depth + 0.2),
            crystal: !near && !far && Math.random() < 0.16,
            rotation: random(0, Math.PI * 2),
            spin: random(-0.02, 0.02),
            sticky: !near && !far && Math.random() < STICKY_SHARE
        };
    }

    function targetFlakes() {
        const count = Math.round(Math.min(MAX_FLAKES, Math.max(MIN_FLAKES, width * height * FLAKES_PER_PIXEL)));
        return greeting() === 'nyttar' ? Math.round(count * NEW_YEAR_SNOW) : count;
    }

    function fillFlakes(spreadOverScreen) {
        const target = targetFlakes();
        if (flakes.length > target) flakes.length = target;
        while (flakes.length < target) flakes.push(makeFlake(spreadOverScreen));
    }

    function makeLights() {
        lights = [];
        for (let i = 0; i < LIGHTS; i++) {
            lights.push({
                x: random(0, width),
                y: random(height * 0.05, height * 0.75),
                size: random(30, 120) * Math.min(1, Math.max(0.6, width / 1400)),
                sprite: LIGHT_SPRITES[Math.floor(Math.random() * LIGHT_SPRITES.length)],
                phase: random(0, Math.PI * 2),
                speed: random(0.0004, 0.0012),
                rise: random(0.02, 0.08)
            });
        }
    }

    // A slow, gusty wind made of three waves that never quite line up
    function wind() {
        return 0.55 * Math.sin(clock * 0.00021) + 0.35 * Math.sin(clock * 0.00067 + 1.3) + 0.2 * Math.sin(clock * 0.0019 + 4);
    }

    function stepFlake(f, speed, gust) {
        f.sway += f.swaySpeed * speed;
        f.rotation += f.spin * speed;

        // Ease towards the wind and the flake's own falling speed
        f.vx += (gust * (0.4 + f.depth * 0.8) - f.vx) * 0.03 * speed;
        f.vy += (f.fall - f.vy) * 0.04 * speed;

        // Swirl away from the pointer, and get carried a little in the direction it moves
        if (pointer.active) {
            const dx = f.x - pointer.x;
            const dy = f.y - pointer.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < POINTER_RADIUS && distance > 0.1) {
                const strength = Math.pow(1 - distance / POINTER_RADIUS, 2);
                f.vx += (dx / distance * 2.6 + pointer.vx * 0.06) * strength * speed;
                f.vy += (dy / distance * 1.8 + pointer.vy * 0.04) * strength * speed;
            }
        }

        const previousY = f.y;
        f.x += (f.vx + Math.sin(f.sway) * f.swayWidth) * speed;
        f.y += f.vy * speed;

        if (f.sticky && land(f, previousY)) {
            restartFlake(f);
            return;
        }
        if (f.y > height + 20) restartFlake(f);
        if (f.x < -30) f.x = width + 20;
        if (f.x > width + 30) f.x = -20;
    }

    function restartFlake(f) {
        f.y = random(-50, -10);
        f.x = random(0, width);
        f.vx = 0;
        f.vy = 0;
    }

    function drawFlake(ctx, f) {
        ctx.globalAlpha = f.alpha;
        if (f.crystal) {
            ctx.save();
            ctx.translate(f.x + Math.sin(f.sway) * 2, f.y);
            ctx.rotate(f.rotation);
            ctx.drawImage(crystal, -f.size, -f.size, f.size * 2, f.size * 2);
            ctx.restore();
            return;
        }
        ctx.drawImage(softDot, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }

    // ------------------------------------------------------------
    // Settled snow. The greeting is drawn once on a hidden canvas,
    // exactly where each letter sits on screen; every spot where a
    // letter's top edge has open air above it becomes a "ledge" that
    // can hold snow. Ledges in neighbouring columns join into runs,
    // which are drawn as one smooth line of snow.
    // ------------------------------------------------------------
    function buildLedges(prefill) {
        const heroBox = hero.getBoundingClientRect();
        const titleBox = title.getBoundingClientRect();
        const style = getComputedStyle(title);
        fontSize = parseFloat(style.fontSize) || 100;
        const upper = style.textTransform === 'uppercase';

        const pad = 4;
        const left = Math.floor(titleBox.left - heroBox.left) - pad;
        const top = Math.floor(titleBox.top - heroBox.top) - pad;
        const maskWidth = Math.ceil(titleBox.width) + pad * 2;
        const maskHeight = Math.ceil(titleBox.height) + pad * 2;
        columns = [];
        runs = [];
        if (maskWidth < 10 || maskHeight < 10) return;

        const mask = document.createElement('canvas');
        mask.width = maskWidth;
        mask.height = maskHeight;
        const mctx = mask.getContext('2d', { willReadFrequently: true });
        mctx.font = style.fontStyle + ' ' + style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        mctx.textBaseline = 'alphabetic';
        mctx.fillStyle = '#000';
        const metrics = mctx.measureText('H');
        const ascent = metrics.fontBoundingBoxAscent || fontSize * 0.95;

        // Each letter where the browser actually put it (handles line breaks and letter-spacing)
        const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        letters = [];
        let node;
        while ((node = walker.nextNode())) {
            const text = node.textContent;
            for (let i = 0; i < text.length; i++) {
                if (!text[i].trim()) continue;
                range.setStart(node, i);
                range.setEnd(node, i + 1);
                const box = range.getClientRects()[0];
                if (!box) continue;
                const letter = upper ? text[i].toLocaleUpperCase('nb') : text[i];
                mctx.fillText(letter, box.left - heroBox.left - left, box.top - heroBox.top - top + ascent);
                const span = node.parentElement.closest('.wh-letter');
                if (span) {
                    letters.push({
                        el: span,
                        left: box.left - heroBox.left,
                        right: box.right - heroBox.left,
                        top: box.top - heroBox.top,
                        bottom: box.bottom - heroBox.top
                    });
                }
            }
        }

        const pixels = mctx.getImageData(0, 0, maskWidth, maskHeight).data;
        function solid(x, y) {
            if (y < 0 || y >= maskHeight) return false;
            return pixels[(y * maskWidth + x) * 4 + 3] > 128;
        }

        const depth = fontSize * SNOW_DEPTH;
        for (let x = 0; x < maskWidth; x += COLUMN) {
            const column = Math.floor((left + x) / COLUMN);
            const ledges = [];
            for (let y = 1; y < maskHeight - 3; y++) {
                // A top edge: letter here, open air above, and solid enough below to hold something
                if (solid(x, y) && !solid(x, y - 1) && solid(x, y + 2)) {
                    let air = 0;
                    while (air < 6 && !solid(x, y - 1 - air) && y - 1 - air >= 0) air++;
                    if (air >= 4 || y - 1 - air < 0) {
                        ledges.push({ x: left + x + COLUMN / 2, y: top + y, snow: 0, max: depth, prev: null, next: null });
                    }
                }
            }
            columns[column] = ledges;
        }

        // Which letter each ledge sits on, so a hopping letter throws off only its own snow
        columns.forEach(function (ledges) {
            if (!ledges) return;
            ledges.forEach(function (ledge) {
                ledge.letter = letters.findIndex(function (l) {
                    return ledge.x >= l.left - 1 && ledge.x <= l.right + 1 && ledge.y >= l.top - 2 && ledge.y <= l.bottom + 2;
                });
            });
        });

        // Join each ledge to the nearest one in the next column, if the edge carries on there
        for (let c = 0; c < columns.length; c++) {
            const here = columns[c];
            const there = columns[c + 1];
            if (!here || !there) continue;
            here.forEach(function (ledge) {
                let best = null;
                there.forEach(function (other) {
                    if (other.prev) return;
                    const gap = Math.abs(other.y - ledge.y);
                    if (gap <= COLUMN * 3 && (!best || gap < Math.abs(best.y - ledge.y))) best = other;
                });
                if (best) {
                    ledge.next = best;
                    best.prev = ledge;
                }
            });
        }

        // Snow doesn't stay on steep slopes: the steeper the edge, the less it holds
        columns.forEach(function (ledges) {
            if (!ledges) return;
            ledges.forEach(function (ledge) {
                const a = ledge.prev || ledge;
                const b = ledge.next || ledge;
                const slope = Math.abs(b.y - a.y) / (Math.abs(b.x - a.x) || 1);
                ledge.max = depth * Math.max(0, Math.min(1, 1.3 - slope));
                // Snow sits rounded at the ends of a letter instead of stopping in a hard corner
                if (!ledge.prev || !ledge.next) ledge.max *= 0.35;
            });
        });

        columns.forEach(function (ledges) {
            if (!ledges) return;
            ledges.forEach(function (ledge) {
                if (ledge.prev) return;
                const run = [];
                for (let l = ledge; l; l = l.next) run.push(l);
                if (run.length > 2) runs.push(run);
            });
        });
        runs.forEach(softenLimits);

        // On phones the New Year letters stay bare: the snow made the stacked words look busy
        // next to the fireworks. letters is kept, so a hop still throws sparks.
        if (greeting() === 'nyttar' && width < BARE_LETTERS_BELOW) {
            columns = [];
            runs = [];
        }


        if (prefill) {
            // The page opens with snow already lying, so the first look is a snowy one
            runs.forEach(function (run) {
                run.forEach(function (ledge) {
                    const wave = 0.62 + 0.18 * Math.sin(ledge.x * 0.045) + 0.12 * Math.sin(ledge.x * 0.013 + 2);
                    ledge.snow = ledge.max * wave;
                });
                smoothEnds(run);
            });
        }
        snowDirty = true;
    }

    // Blur how much each column may hold, so a slope that turns steep doesn't cut the snow off in a step
    function softenLimits(run) {
        for (let pass = 0; pass < 3; pass++) {
            for (let i = 1; i < run.length - 1; i++) {
                run[i].max = (run[i - 1].max + run[i].max * 2 + run[i + 1].max) / 4;
            }
        }
    }

    // Snow slumps a little into the hollows beside it, so its top stays soft instead of jagged
    function settle(run) {
        for (let i = 1; i < run.length - 1; i++) {
            const ledge = run[i];
            const average = (run[i - 1].snow + ledge.snow + run[i + 1].snow) / 3;
            ledge.snow = Math.min(ledge.max, ledge.snow + (average - ledge.snow) * 0.5);
        }
    }

    // Taper the first and last few columns of a run so the snow ends in a soft curve
    function smoothEnds(run) {
        const taper = Math.min(8, Math.floor(run.length / 3));
        for (let i = 0; i < taper; i++) {
            const factor = Math.sin((i + 1) / (taper + 1) * Math.PI / 2);
            run[i].snow *= factor;
            run[run.length - 1 - i].snow *= factor;
        }
    }

    // Does this flake reach a ledge? Then it stays there and builds up the snow around that spot.
    function land(f, previousY) {
        const ledges = columns[Math.floor(f.x / COLUMN)];
        if (!ledges) return false;
        for (let i = 0; i < ledges.length; i++) {
            const ledge = ledges[i];
            const surface = ledge.y - ledge.snow;
            if (previousY <= surface && f.y >= surface && ledge.max > 0.5) {
                addSnow(ledge, f.size * LANDING);
                return true;
            }
        }
        return false;
    }

    function addSnow(ledge, amount) {
        const reach = Math.max(2, Math.round(amount * 1.4 / COLUMN));
        ledge.snow = Math.min(ledge.max, ledge.snow + amount * 0.5);
        let back = ledge.prev;
        let forward = ledge.next;
        for (let i = 1; i <= reach; i++) {
            const share = amount * 0.5 * (1 - i / (reach + 1));
            if (back) { back.snow = Math.min(back.max, back.snow + share); back = back.prev; }
            if (forward) { forward.snow = Math.min(forward.max, forward.snow + share); forward = forward.next; }
        }
        snowDirty = true;
    }

    // Settled snow lives on its own canvas and is only redrawn when it changes
    const snowLayer = document.createElement('canvas');
    const snowCtx = snowLayer.getContext('2d');

    function drawSnowLayer() {
        snowCtx.setTransform(1, 0, 0, 1, 0, 0);
        snowCtx.clearRect(0, 0, snowLayer.width, snowLayer.height);
        snowCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        snowCtx.shadowColor = 'rgba(8,14,44,.45)';
        snowCtx.shadowBlur = 6;
        snowCtx.shadowOffsetY = 2;

        runs.forEach(function (run) {
            settle(run);
            let any = false;
            for (let i = 0; i < run.length; i++) {
                if (run[i].snow > 0.4) { any = true; break; }
            }
            if (!any) return;

            // Shaded from bright white on top to a cool blue where it meets the letter
            const top = run[0].y - run[0].max;
            const bottom = run[0].y + 2;
            const shade = snowCtx.createLinearGradient(0, top, 0, bottom);
            shade.addColorStop(0, '#ffffff');
            shade.addColorStop(0.6, '#f1f5ff');
            shade.addColorStop(1, '#c8d6f5');
            snowCtx.fillStyle = shade;

            snowCtx.beginPath();
            snowCtx.moveTo(run[0].x - COLUMN / 2, run[0].y + 1.5);
            for (let i = 0; i < run.length; i++) {
                const ledge = run[i];
                const next = run[i + 1];
                const y = ledge.y - ledge.snow;
                if (next) {
                    // Curve through the midpoints, so the top of the snow is smooth, not stepped
                    snowCtx.quadraticCurveTo(ledge.x, y, (ledge.x + next.x) / 2, (y + next.y - next.snow) / 2);
                } else {
                    snowCtx.lineTo(ledge.x + COLUMN / 2, y);
                }
            }
            for (let i = run.length - 1; i >= 0; i--) {
                snowCtx.lineTo(run[i].x, run[i].y + 1.5);
            }
            snowCtx.closePath();
            snowCtx.fill();
        });
        snowDirty = false;
        lastSnowDraw = clock;
    }

    // ------------------------------------------------------------
    // Snow coming off: shaken from the greeting, or swept by the pointer
    // ------------------------------------------------------------
    function release(ledge, share, pushX, pushY) {
        const amount = ledge.snow * share;
        if (amount < 0.5) return;
        ledge.snow -= amount;
        const pieces = Math.min(3, Math.ceil(amount / 5));
        for (let i = 0; i < pieces; i++) {
            if (Math.random() > 0.55) continue;
            loose.push({
                x: ledge.x + random(-1, 1),
                y: ledge.y - random(0, amount),
                vx: random(-1.2, 1.2) + pushX,
                vy: random(-2.6, -0.4) + pushY,
                size: random(2.5, 5.5),
                alpha: random(0.7, 1)
            });
        }
        snowDirty = true;
    }

    // ------------------------------------------------------------
    // The greeting's letters hop one after another, rippling out from
    // the one that was clicked. As each letter takes off it throws its
    // snow up in clumps and a puff of powder, which then drift down.
    // ------------------------------------------------------------
    function splitLetters() {
        // Screen readers get the greeting as words, not as single letters
        title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
        let index = 0;
        title.querySelectorAll('.wh-line').forEach(function (line) {
            const text = line.textContent;
            line.textContent = '';
            line.setAttribute('aria-hidden', 'true');
            Array.prototype.forEach.call(text, function (character) {
                // A space stays plain text: alone in an inline-block it would collapse to nothing
                if (!character.trim()) {
                    line.appendChild(document.createTextNode(character));
                    return;
                }
                const span = document.createElement('span');
                span.className = 'wh-letter';
                span.textContent = character;
                span.style.setProperty('--n', index++);
                line.appendChild(span);
            });
        });
        title.classList.add('is-split');
    }

    function throwSnow(index) {
        const letter = letters[index];
        if (!letter) return;
        const middle = (letter.left + letter.right) / 2;
        let powder = 0;
        runs.forEach(function (run) {
            run.forEach(function (ledge) {
                if (ledge.letter !== index || ledge.snow < 0.4) return;
                const clumps = Math.ceil(ledge.snow / 5);
                for (let i = 0; i < clumps; i++) {
                    loose.push({
                        x: ledge.x + random(-1, 1),
                        y: ledge.y - random(0, ledge.snow),
                        vx: random(-1.4, 1.4) + (ledge.x - middle) * 0.025,  // flung outwards from the middle
                        vy: random(-7, -3.2),
                        size: random(2.5, 6.5),
                        alpha: random(0.75, 1)
                    });
                }
                // Every so often a soft cloud of powder, like snow knocked off a branch
                if (powder < 7 && Math.random() < 0.08) {
                    powder++;
                    loose.push({
                        x: ledge.x,
                        y: ledge.y - ledge.snow,
                        vx: random(-0.6, 0.6),
                        vy: random(-1.6, -0.6),
                        size: random(16, 30),
                        alpha: random(0.25, 0.4),
                        powder: true
                    });
                }
                ledge.snow = 0;
            });
        });
        snowDirty = true;
    }

    function hopLetters(from) {
        if (still) {
            // No hops or flying snow, but the click still clears the letters
            letters.forEach(function (letter, index) { throwSnow(index); });
            loose = [];
            return;
        }
        letters.forEach(function (letter, index) {
            setTimeout(function () {
                const el = letter.el;
                el.style.setProperty('--tilt', random(-7, 7) + 'deg');
                el.classList.remove('is-hopping');
                void el.offsetWidth;  // restarts the hop when clicked again
                el.classList.add('is-hopping');
                setTimeout(function () {
                    throwSnow(index);
                    if (greeting() === 'nyttar') letterSparks(index);
                }, HOP_TAKEOFF);
            }, Math.abs(index - from) * HOP_STAGGER);
        });
    }

    // The letter that was clicked, or the nearest one when the click landed between letters
    function clickedLetter(event) {
        const span = event.target.closest('.wh-letter');
        const exact = letters.findIndex(function (l) { return l.el === span; });
        if (exact >= 0) return exact;
        const x = heroPoint(event).x;
        let nearest = 0;
        letters.forEach(function (l, index) {
            const best = letters[nearest];
            if (Math.abs((l.left + l.right) / 2 - x) < Math.abs((best.left + best.right) / 2 - x)) nearest = index;
        });
        return nearest;
    }

    function sweep() {
        const fromColumn = Math.floor((pointer.x - SWEEP_RADIUS) / COLUMN);
        const toColumn = Math.floor((pointer.x + SWEEP_RADIUS) / COLUMN);
        for (let c = fromColumn; c <= toColumn; c++) {
            const ledges = columns[c];
            if (!ledges) continue;
            ledges.forEach(function (ledge) {
                if (ledge.snow < 0.5) return;
                if (Math.abs(ledge.y - ledge.snow / 2 - pointer.y) > SWEEP_RADIUS) return;
                release(ledge, 0.85, pointer.vx * 0.15, Math.min(0, pointer.vy * 0.15));
            });
        }
    }

    function stepLoose(speed) {
        loose = loose.filter(function (p) {
            if (p.powder) {
                // Powder hangs in the air, spreads out and fades
                p.vx *= Math.pow(0.95, speed);
                p.vy *= Math.pow(0.95, speed);
                p.size += 0.7 * speed;
                p.alpha -= 0.006 * speed;
            } else {
                p.vx *= Math.pow(0.985, speed);
                p.vy += 0.16 * speed;
                // Small bits flutter down like snow; bigger clumps fall faster
                p.vy = Math.min(p.vy, p.size < 4 ? 1.8 : 3.6);
            }
            p.x += p.vx * speed;
            p.y += p.vy * speed;
            return p.y < height + 20 && p.alpha > 0;
        });
    }

    // A puff of snow where someone clicks, in December
    function puff(x, y) {
        for (let i = 0; i < 36; i++) {
            const angle = random(0, Math.PI * 2);
            const force = random(1, 4.5);
            loose.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * force,
                vy: Math.sin(angle) * force - 1.5,
                size: random(2, 6),
                alpha: random(0.6, 1)
            });
        }
    }

    // ------------------------------------------------------------
    // Fireworks – a rocket climbs until it stops rising, then bursts.
    // They are drawn on their own canvas that is only partly wiped
    // each frame, so every spark leaves a fading trail.
    // ------------------------------------------------------------
    function launch(targetX, targetY, shell, palette) {
        const x = targetX === undefined ? random(width * 0.1, width * 0.9) : targetX;
        const y = targetY === undefined ? random(height * 0.1, height * 0.42) : Math.max(targetY, 20);
        const startX = x + random(-width * 0.06, width * 0.06);
        const vy = -Math.sqrt(2 * ROCKET_GRAVITY * Math.max(40, height - y));  // just enough speed to reach y
        const frames = -vy / ROCKET_GRAVITY;  // how long the climb takes, so it drifts to exactly x by then
        rockets.push({
            x: startX,
            y: height + 10,
            vx: (x - startX) / frames,
            vy: vy,
            shell: shell || pick(SHELLS),
            palette: palette || pick(FIREWORK_COLORS)
        });
    }

    function launchYear() {
        launch(width / 2, height * (width < 700 ? 0.21 : 0.17), 'year', FIREWORK_COLORS[0]);
    }

    function addSpark(x, y, vx, vy, options) {
        if (sparks.length >= MAX_SPARKS) return;
        sparks.push({
            x: x, y: y, px: x, py: y, vx: vx, vy: vy,
            life: 1,
            decay: options.decay || 0.012,
            color: options.color,
            width: options.width || 2.6,  // thick enough for the colours to read against the photo
            glitter: !!options.glitter,
            drag: options.drag || DRAG,
            gravity: options.gravity === undefined ? GRAVITY : options.gravity,
            trail: !!options.trail,      // throws off small embers as it flies (palm)
            crackle: !!options.crackle,  // pops into white glitter near the end (crackle)
            split: !!options.split,      // breaks into four smaller stars halfway (crossette)
            strobe: !!options.strobe,    // blinks on and off (strobe)
            phase: Math.random() * Math.PI * 2
        });
    }

    function explode(x, y, shell, palette) {
        const scale = Math.min(1, Math.max(0.6, width / 1200));  // smaller bursts on phones
        const power = random(3.6, 6.2) * scale;
        flash(x, y, palette[1], shell === 'year' ? 1.8 : 1);
        lightUp(palette[1]);

        if (shell === 'year') {
            writeYear(width / 2, y);
            return;
        }
        if (shell === 'ring') {
            // A circle seen at an angle: squashed one way, then turned
            const tilt = random(0.3, 1);
            const turn = random(0, Math.PI);
            const count = 72;
            for (let i = 0; i < count; i++) {
                const angle = (i / count) * Math.PI * 2;
                const ux = Math.cos(angle) * power;
                const uy = Math.sin(angle) * power * tilt;
                addSpark(x, y, ux * Math.cos(turn) - uy * Math.sin(turn), ux * Math.sin(turn) + uy * Math.cos(turn),
                    { decay: random(0.011, 0.014), color: palette[i % 2], width: 2.2 });
            }
            for (let i = 0; i < 26; i++) {
                const angle = random(0, Math.PI * 2);
                addSpark(x, y, Math.cos(angle) * power * 0.3, Math.sin(angle) * power * 0.3, { decay: 0.02, color: palette[2], glitter: true });
            }
            return;
        }
        if (shell === 'double') {
            // Two spheres in two colours, one inside the other
            const inner = pick(FIREWORK_COLORS.filter(function (other) { return other !== palette; }));
            for (let i = 0; i < 90; i++) {
                const angle = (i / 90) * Math.PI * 2 + random(-0.05, 0.05);
                addSpark(x, y, Math.cos(angle) * power, Math.sin(angle) * power, { decay: random(0.01, 0.014), color: palette[i % 2] });
            }
            for (let i = 0; i < 55; i++) {
                const angle = (i / 55) * Math.PI * 2;
                addSpark(x, y, Math.cos(angle) * power * 0.55, Math.sin(angle) * power * 0.55, { decay: 0.015, color: inner[i % 2], glitter: true });
            }
            return;
        }
        if (shell === 'crossette') {
            // A handful of stars that each break into a cross
            const stars = Math.round(random(10, 14));
            for (let i = 0; i < stars; i++) {
                const angle = (i / stars) * Math.PI * 2 + random(-0.1, 0.1);
                addSpark(x, y, Math.cos(angle) * power * 0.8, Math.sin(angle) * power * 0.8,
                    { decay: 0.017, color: palette[i % 2], width: 3, split: true });
            }
            return;
        }
        if (shell === 'strobe') {
            // White stars that hang and blink, around a coloured core
            for (let i = 0; i < 70; i++) {
                const angle = random(0, Math.PI * 2);
                const speed = power * random(0.3, 0.9);
                addSpark(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
                    { decay: random(0.006, 0.009), color: '#ffffff', width: 2.6, drag: 0.965, gravity: 0.02, strobe: true });
            }
            for (let i = 0; i < 36; i++) {
                const angle = (i / 36) * Math.PI * 2;
                addSpark(x, y, Math.cos(angle) * power * 0.45, Math.sin(angle) * power * 0.45, { decay: 0.018, color: palette[0] });
            }
            return;
        }
        if (shell === 'heart') {
            // A heart for the club, in red or pink
            const colours = Math.random() < 0.5 ? FIREWORK_COLORS[1] : FIREWORK_COLORS[5];
            const size = power * 0.075;
            for (let i = 0; i < 80; i++) {
                const t = (i / 80) * Math.PI * 2;
                const hx = 16 * Math.pow(Math.sin(t), 3);
                const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
                addSpark(x, y, hx * size, hy * size, { decay: 0.012, color: colours[i % 2], width: 2.4, drag: 0.96, gravity: 0.015 });
            }
            return;
        }
        if (shell === 'willow') {
            // Gold that hangs in the air and slowly drips down
            for (let i = 0; i < 110; i++) {
                const angle = random(0, Math.PI * 2);
                const speed = power * random(0.35, 0.75);
                addSpark(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
                    { decay: random(0.0035, 0.006), color: pick(WILLOW_COLORS), width: 1.6, drag: 0.972, gravity: 0.03, glitter: Math.random() < 0.5 });
            }
            return;
        }
        if (shell === 'palm') {
            // A few thick arms that leave sparkling trails, like a palm tree
            const arms = Math.round(random(7, 10));
            const offset = random(0, Math.PI * 2);
            for (let i = 0; i < arms; i++) {
                const angle = offset + (i / arms) * Math.PI * 2 + random(-0.1, 0.1);
                const speed = power * random(0.85, 1.05);
                addSpark(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
                    { decay: 0.009, color: palette[0], width: 3.6, trail: true, gravity: 0.045 });
            }
            for (let i = 0; i < 30; i++) {
                const angle = random(0, Math.PI * 2);
                addSpark(x, y, Math.cos(angle) * power * 0.4, Math.sin(angle) * power * 0.4, { decay: 0.02, color: palette[2], glitter: true });
            }
            return;
        }
        // Peony (and crackle): a round burst, sometimes with a second colour in the middle
        const count = Math.round(random(85, 120));
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + random(-0.08, 0.08);
            const speed = power * random(0.55, 1);
            addSpark(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, {
                decay: random(0.009, 0.016),
                color: shell === 'crackle' ? pick(WILLOW_COLORS) : pick(palette),
                glitter: Math.random() < 0.3,
                crackle: shell === 'crackle'
            });
        }
        if (shell === 'peony' && Math.random() < 0.45) {
            const centre = pick(FIREWORK_COLORS);
            for (let i = 0; i < 40; i++) {
                const angle = (i / 40) * Math.PI * 2;
                addSpark(x, y, Math.cos(angle) * power * 0.36, Math.sin(angle) * power * 0.36, { decay: 0.016, color: pick(centre) });
            }
        }
    }

    // Each burst lights up the sky around it for a moment...
    function flash(x, y, color, strength) {
        flashes.push({ x: x, y: y, color: color, life: 1, radius: 240 * strength * Math.min(1, Math.max(0.6, width / 1200)) });
    }

    // ...and the greeting catches its light (see .is-lit in winter-hero.scss)
    function lightUp(color) {
        title.style.setProperty('--burst', color);
        title.classList.add('is-lit');
        clearTimeout(litTimer);
        litTimer = setTimeout(function () { title.classList.remove('is-lit'); }, 90);
    }

    // ------------------------------------------------------------
    // The year written in sparks: the burst throws every spark to its
    // own spot in the shape of the digits, where they hang and twinkle,
    // then drift down like the end of a willow
    // ------------------------------------------------------------
    function yearShape() {
        if (yearPoints) return yearPoints;
        const text = String(comingYear());
        const size = Math.round(Math.min(width * (width < 700 ? 0.42 : 0.27) / 2.4, 170));
        const shape = document.createElement('canvas');
        const sctx = shape.getContext('2d', { willReadFrequently: true });
        const font = '400 ' + size + 'px ' + getComputedStyle(title).fontFamily;
        sctx.font = font;
        shape.width = Math.ceil(sctx.measureText(text).width) + 4;
        shape.height = Math.ceil(size * 1.1);
        sctx.font = font;  // resizing a canvas resets its font
        sctx.textBaseline = 'middle';
        sctx.fillText(text, 2, shape.height / 2);

        const pixels = sctx.getImageData(0, 0, shape.width, shape.height).data;
        const step = Math.max(4, Math.round(size / 24));
        const found = [];
        for (let y = 0; y < shape.height; y += step) {
            for (let x = 0; x < shape.width; x += step) {
                if (pixels[(y * shape.width + x) * 4 + 3] > 128) found.push({ x: x, y: y });
            }
        }
        // Centre on the digits themselves; the font's box has uneven space at the sides
        const xs = found.map(function (p) { return p.x; });
        const ys = found.map(function (p) { return p.y; });
        const midX = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
        const midY = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
        yearPoints = found.map(function (p) {
            return { x: p.x - midX + random(-1, 1), y: p.y - midY + random(-1, 1) };
        });
        return yearPoints;
    }

    function writeYear(x, y) {
        const size = Math.max(5, Math.min(9, width / 160));
        yearShape().forEach(function (point) {
            yearSparks.push({
                x: x, y: y, fromX: x, fromY: y,
                toX: x + point.x, toY: y + point.y,
                progress: 0,
                wait: random(0, 8),
                hold: random(80, 110),
                size: size * random(0.8, 1.2),
                vx: 0, vy: 0,
                life: 1,
                stage: 'fly'
            });
        });
    }

    function stepYear(speed) {
        yearSparks = yearSparks.filter(function (p) {
            if (p.wait > 0) {
                p.wait -= speed;
                return true;
            }
            if (p.stage === 'fly') {
                p.progress = Math.min(1, p.progress + speed / 34);
                const eased = 1 - Math.pow(1 - p.progress, 3);  // fast out of the burst, gently into place
                p.x = p.fromX + (p.toX - p.fromX) * eased;
                p.y = p.fromY + (p.toY - p.fromY) * eased;
                if (p.progress >= 1) p.stage = 'hold';
            } else if (p.stage === 'hold') {
                p.hold -= speed;
                p.x = p.toX + Math.sin(clock * 0.004 + p.toY) * 0.6;
                if (p.hold <= 0) {
                    p.stage = 'fall';
                    p.vx = random(-0.35, 0.35);
                    p.vy = random(-0.3, 0.2);
                }
            } else {
                p.vy = Math.min(p.vy + 0.03 * speed, 1.6);
                p.x += p.vx * speed;
                p.y += p.vy * speed;
                p.life -= 0.008 * speed;
            }
            if (p.life <= 0) return false;
            fwCtx.globalAlpha = p.stage === 'hold' ? random(0.6, 1) : p.life;
            fwCtx.drawImage(goldSpark, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
            return true;
        });
    }

    // A letter that hops in January throws gold sparks off its top
    function letterSparks(index) {
        const letter = letters[index];
        if (!letter || still) return;
        const top = letter.top + fontSize * 0.12;
        for (let i = 0; i < 16; i++) {
            addSpark(random(letter.left, letter.right), top, random(-1.5, 1.5), random(-4.8, -1.6),
                { decay: random(0.018, 0.03), color: pick(WILLOW_COLORS), width: 1.8, gravity: 0.07, glitter: true });
        }
    }

    function drawFireworks(speed) {
        // Wipe only part of the last frame, so what was drawn before fades into a trail
        fwCtx.globalCompositeOperation = 'destination-out';
        fwCtx.globalAlpha = 1 - Math.pow(1 - TRAIL_FADE, speed);
        fwCtx.fillStyle = '#000';
        fwCtx.fillRect(0, 0, width, height);
        if (!rockets.length && !sparks.length && !yearSparks.length && !flashes.length) {
            fwCtx.clearRect(0, 0, width, height);  // nothing left: clear the faintest traces too
        }

        fwCtx.globalCompositeOperation = 'lighter';  // overlapping sparks glow brighter, like real fireworks
        fwCtx.lineCap = 'round';

        flashes = flashes.filter(function (f) {
            const glow = fwCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
            glow.addColorStop(0, f.color);
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            fwCtx.globalAlpha = 0.22 * f.life;
            fwCtx.fillStyle = glow;
            fwCtx.fillRect(f.x - f.radius, f.y - f.radius, f.radius * 2, f.radius * 2);
            f.life -= 0.09 * speed;
            return f.life > 0;
        });

        rockets = rockets.filter(function (r) {
            const fromX = r.x;
            const fromY = r.y;
            r.vy += ROCKET_GRAVITY * speed;
            r.x += r.vx * speed;
            r.y += r.vy * speed;
            fwCtx.globalAlpha = 1;
            fwCtx.strokeStyle = '#fff1cf';
            fwCtx.lineWidth = 2.4;
            fwCtx.beginPath();
            fwCtx.moveTo(fromX, fromY);
            fwCtx.lineTo(r.x, r.y);
            fwCtx.stroke();
            // A few embers fall from the rising rocket
            if (Math.random() < 0.7) {
                addSpark(r.x, r.y, random(-0.3, 0.3), random(0.2, 0.9), { decay: 0.05, color: '#ffd9a0', width: 1.2, gravity: 0.02 });
            }
            if (r.vy >= 0) {
                explode(r.x, r.y, r.shell, r.palette);
                return false;
            }
            return true;
        });

        sparks = sparks.filter(function (s) {
            s.px = s.x;
            s.py = s.y;
            s.vx *= Math.pow(s.drag, speed);
            s.vy = s.vy * Math.pow(s.drag, speed) + s.gravity * speed;
            s.x += s.vx * speed;
            s.y += s.vy * speed;
            s.life -= s.decay * speed;
            if (s.trail && Math.random() < 0.6 * speed) {
                addSpark(s.x, s.y, random(-0.3, 0.3), random(-0.1, 0.4), { decay: 0.05, color: '#ffe2a8', width: 1.2, gravity: 0.02 });
            }
            if (s.crackle && s.life < 0.45) {
                for (let i = 0; i < 3; i++) {
                    addSpark(s.x, s.y, random(-1.6, 1.6), random(-1.6, 1.6), { decay: 0.06, color: '#ffffff', width: 1.2, glitter: true });
                }
                return false;
            }
            if (s.split && s.life < 0.55) {
                const turn = random(0, Math.PI / 2);
                for (let i = 0; i < 4; i++) {
                    const angle = turn + i * Math.PI / 2;
                    addSpark(s.x, s.y, Math.cos(angle) * 2.2, Math.sin(angle) * 2.2, { decay: 0.022, color: s.color, width: 1.6, glitter: true });
                }
                return false;
            }
            if (s.life <= 0) return false;
            // Glitter sparks twinkle as they fade out; strobes blink all the way
            let alpha = s.glitter && s.life < 0.55 ? s.life * random(0.2, 1.6) : s.life;
            if (s.strobe && Math.sin(clock * 0.045 + s.phase) < 0.2) alpha = 0;
            fwCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
            fwCtx.strokeStyle = s.color;
            fwCtx.lineWidth = s.width * s.life + 0.5;
            fwCtx.beginPath();
            fwCtx.moveTo(s.px, s.py);
            fwCtx.lineTo(s.x, s.y);
            fwCtx.stroke();
            return true;
        });

        stepYear(speed);
        fwCtx.globalAlpha = 1;
        fwCtx.globalCompositeOperation = 'source-over';
    }

    // ------------------------------------------------------------
    // In front of the greeting: the sparkler trail behind the pointer
    // and gold confetti
    // ------------------------------------------------------------
    function sparkle(x, y) {
        for (let i = 0; i < SPARKLER_PER_MOVE && sparkler.length < MAX_SPARKLER; i++) {
            sparkler.push({
                x: x, y: y, px: x, py: y,
                vx: random(-2.2, 2.2),
                vy: random(-2.4, 1.2),
                life: 1,
                decay: random(0.035, 0.07),
                color: pick(SPARKLER_COLORS)
            });
        }
    }

    function drawSparkler(speed, moving) {
        if (!sparkler.length) return;
        frontCtx.globalCompositeOperation = 'lighter';
        frontCtx.lineCap = 'round';
        sparkler = sparkler.filter(function (s) {
            if (moving) {
                s.px = s.x;
                s.py = s.y;
                s.vx *= Math.pow(0.94, speed);
                s.vy = s.vy * Math.pow(0.94, speed) + 0.08 * speed;
                s.x += s.vx * speed;
                s.y += s.vy * speed;
                s.life -= s.decay * speed;
            }
            if (s.life <= 0) return false;
            frontCtx.globalAlpha = s.life;
            frontCtx.strokeStyle = s.color;
            frontCtx.lineWidth = 1.6 * s.life + 0.4;
            frontCtx.beginPath();
            frontCtx.moveTo(s.px, s.py);
            frontCtx.lineTo(s.x + 0.1, s.y + 0.1);  // never zero length, or nothing is drawn
            frontCtx.stroke();
            return true;
        });
        frontCtx.globalCompositeOperation = 'source-over';
    }

    function confettiRain(count) {
        if (still) return;
        for (let i = 0; i < count; i++) {
            const depth = random(0.6, 1.2);  // smaller and slower pieces read as further away
            confetti.push({
                x: random(0, width),
                y: random(-height * 0.6, -10),
                w: random(6, 10) * depth,
                h: random(10, 16) * depth,
                color: pick(CONFETTI_COLORS),
                vy: random(1.1, 2.2) * depth,
                sway: random(0, Math.PI * 2),
                swaySpeed: random(0.02, 0.045),
                swayWidth: random(0.5, 1.4),
                rotation: random(0, Math.PI * 2),
                spin: random(-0.05, 0.05),
                flip: random(0, Math.PI * 2),
                flipSpeed: random(0.06, 0.12)
            });
        }
    }

    function drawConfetti(speed, moving) {
        confetti = confetti.filter(function (c) {
            if (moving) {
                c.sway += c.swaySpeed * speed;
                c.rotation += c.spin * speed;
                c.flip += c.flipSpeed * speed;
                c.x += Math.sin(c.sway) * c.swayWidth * speed;
                c.y += c.vy * speed;
            }
            if (c.y > height + 20) return false;
            // cos(flip) squashes the piece as if it turns in the air; facing us, it catches the light
            const facing = Math.cos(c.flip);
            frontCtx.save();
            frontCtx.translate(c.x, c.y);
            frontCtx.rotate(c.rotation);
            frontCtx.scale(1, facing);
            frontCtx.globalAlpha = 0.95;
            frontCtx.fillStyle = facing > 0.85 ? '#fff6d6' : c.color;
            frontCtx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
            frontCtx.restore();
            return true;
        });
    }

    // ------------------------------------------------------------
    // The New Year show: what goes up when the page opens in January,
    // what goes up by itself after that, and the midnight finale
    // ------------------------------------------------------------
    function autoLaunch() {
        const shell = pick(SHELLS);
        if (Math.random() < SALVO_SHARE) {
            const palette = pick(FIREWORK_COLORS);
            const count = Math.round(random(3, 5));
            const gap = width * 0.6 / count;
            const x = width / 2 - gap * (count - 1) / 2;
            for (let i = 0; i < count; i++) {
                schedule(i * 150, function () { launch(x + i * gap, undefined, shell, palette); });
            }
        } else {
            launch(undefined, undefined, shell);
        }
        nextFirework = clock + random(AUTO_FIREWORK_MIN, AUTO_FIREWORK_MAX);
    }

    // The big moment: rockets fanning up from both bottom corners through every colour of
    // the rainbow, with the year going up in the middle at the same time
    function barrage() {
        launchYear();
        RAINBOW.forEach(function (colour, i) {
            const palette = [colour, colour, '#ffffff'];
            schedule(i * 120, function () { launch(width * (0.12 + i * 0.05), height * random(0.12, 0.3), 'peony', palette); });
            schedule(i * 120 + 60, function () { launch(width * (0.88 - i * 0.05), height * random(0.12, 0.3), 'peony', palette); });
        });
        nextFirework = clock + 2400;
        nextBarrage = clock + BARRAGE_EVERY;
    }

    function openingShow() {
        schedule(250, function () { launch(width * 0.25, undefined, 'peony'); });
        schedule(650, function () { launch(width * 0.75, undefined, 'ring'); });
        schedule(450, function () { launch(width * 0.5, undefined, 'heart'); });
        schedule(1100, function () { launch(width * 0.5, height * 0.18, 'willow'); });
        schedule(1300, function () { launch(width * 0.12, undefined, 'crossette'); });
        schedule(1500, function () { launch(width * 0.88, undefined, 'double'); });
        schedule(FIRST_BARRAGE, barrage);
        schedule(2600, function () { confettiRain(110); });
        schedule(3200, function () { launch(width * 0.3, undefined, 'strobe'); });
        nextFirework = clock + 3800;
        nextBarrage = clock + FIRST_BARRAGE + BARRAGE_EVERY;
    }

    function finale() {
        flash(width / 2, height * 0.35, '#fff6d6', Math.max(width, height) / 300);
        for (let i = 0; i < 11; i++) {
            schedule(i * 140, function () { launch(random(width * 0.08, width * 0.92), undefined, pick(SHELLS)); });
        }
        schedule(1400, barrage);
        schedule(2000, function () { confettiRain(180); });
        nextFirework = clock + 4500;
        nextBarrage = clock + 1400 + BARRAGE_EVERY;
    }

    // ------------------------------------------------------------
    // Drawing
    // ------------------------------------------------------------
    function resizeCanvases() {
        ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
        width = hero.clientWidth;
        height = hero.clientHeight;
        [sky, fireworks, front, snowLayer].forEach(function (canvas) {
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
        });
        skyCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        fwCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        frontCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        yearPoints = null;  // the year's size follows the screen
    }

    function draw(speed, moving) {
        const gust = wind();

        skyCtx.clearRect(0, 0, width, height);
        lights.forEach(function (light) {
            if (moving) light.y -= light.rise * speed;
            if (light.y < -light.size) light.y = height * 0.8;
            skyCtx.globalAlpha = 0.14 + 0.12 * Math.sin(clock * light.speed + light.phase);
            skyCtx.drawImage(light.sprite, light.x - light.size / 2, light.y - light.size / 2, light.size, light.size);
        });
        flakes.forEach(function (f) {
            if (!f.far) return;
            if (moving) stepFlake(f, speed, gust);
            drawFlake(skyCtx, f);
        });
        drawSanta(speed, moving);
        skyCtx.globalAlpha = 1;
        if (moving) drawFireworks(speed);  // left as it is while still

        frontCtx.clearRect(0, 0, width, height);
        if (snowDirty && (!moving || clock - lastSnowDraw > SNOW_REDRAW)) drawSnowLayer();
        frontCtx.globalAlpha = 1;
        frontCtx.drawImage(snowLayer, 0, 0, width, height);
        flakes.forEach(function (f) {
            if (f.far) return;
            if (moving) stepFlake(f, speed, gust);
            drawFlake(frontCtx, f);
        });
        if (moving) stepLoose(speed);
        loose.forEach(function (p) {
            frontCtx.globalAlpha = p.alpha;
            frontCtx.drawImage(softDot, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        });
        drawPresents(speed, moving);
        drawSparkler(speed, moving);
        drawConfetti(speed, moving);
        frontCtx.globalAlpha = 1;
    }

    function frame(now) {
        if (!running) return;
        const gap = lastTime ? Math.min(now - lastTime, MAX_FRAME_GAP) : 16.7;
        const speed = gap / 16.7;  // the same pace on 60 Hz and 120 Hz screens
        lastTime = now;
        clock += gap;

        // The pointer's push fades when it stops moving
        if (clock - pointer.time > 80) {
            pointer.vx *= 0.85;
            pointer.vy *= 0.85;
        }
        runAgenda();
        if (greeting() === 'nyttar') {
            if (clock > nextFirework) autoLaunch();
            if (clock > nextBarrage) barrage();
        } else if (clock > nextSanta && !santa) {
            launchSanta();
        }

        draw(speed, true);
        window.requestAnimationFrame(frame);
    }

    // Only animate while someone can see it – saves battery on phones
    function updateRunning() {
        const shouldRun = onScreen && !document.hidden && !still;
        if (shouldRun === running) return;
        running = shouldRun;
        if (running) {
            lastTime = 0;
            window.requestAnimationFrame(frame);
        }
    }

    function drawStill() {
        if (!running) draw(1, false);
    }

    // ------------------------------------------------------------
    // Pointer: snow swirls round it, settled snow is swept off,
    // a click on the greeting makes the letters hop, a click elsewhere
    // puffs snow (December) or sends up a firework (January), and a click on Santa drops a present
    // ------------------------------------------------------------
    function heroPoint(event) {
        const box = hero.getBoundingClientRect();
        return { x: event.clientX - box.left, y: event.clientY - box.top };
    }

    hero.addEventListener('pointermove', function (event) {
        const point = heroPoint(event);
        const elapsed = Math.max(8, clock - pointer.time);
        if (pointer.active) {
            pointer.vx = (point.x - pointer.x) / elapsed * 16;
            pointer.vy = (point.y - pointer.y) / elapsed * 16;
        }
        pointer.x = point.x;
        pointer.y = point.y;
        pointer.time = clock;
        pointer.active = true;
        if (running && event.pointerType === 'mouse') sweep();
        // In January the pointer is a sparkler (a finger too, while it is dragged)
        if (running && greeting() === 'nyttar') sparkle(point.x, point.y);
    });
    hero.addEventListener('pointerleave', function () {
        pointer.active = false;
    });
    hero.addEventListener('pointerup', function (event) {
        if (event.pointerType !== 'mouse') pointer.active = false;
    });

    hero.addEventListener('click', function (event) {
        if (event.target.closest('a, button')) return;
        if (title.contains(event.target)) {
            hopLetters(clickedLetter(event));
            drawStill();
            return;
        }
        if (still) return;
        const point = heroPoint(event);
        if (santaAt(point)) {
            dropPresent();
            return;
        }
        if (greeting() === 'nyttar') {
            launch(point.x, point.y);
        } else {
            puff(point.x, point.y);
        }
    });

    title.addEventListener('animationend', function (event) {
        if (event.animationName === 'whHop') event.target.classList.remove('is-hopping');
    });

    // ------------------------------------------------------------
    // New Year's Eve: the last ten seconds count down, then the
    // snow tumbles off «God jul» and «Godt nytt fotballår» goes up in fireworks
    // ------------------------------------------------------------
    // The test page gives the time to midnight from when the page opens instead (data-new-year-in)
    const newYearIn = parseInt(hero.dataset.newYearIn, 10);
    const newYearAt = newYearIn ? Date.now() + newYearIn : parseInt(hero.dataset.newYearAt, 10);
    const newYearTitle = document.getElementById('whNewYearTitle');

    function switchToNewYear() {
        letters.forEach(function (letter, index) { throwSnow(index); });
        hero.dataset.greeting = 'nyttar';
        hero.classList.remove('is-counting');
        if (countdown) countdown.hidden = true;
        if (newYearTitle) {
            title.replaceChildren(newYearTitle.content.cloneNode(true));
            splitLetters();
        }
        fillFlakes(false);
        if (!still) finale();
        // Measure the new letters, then let them hop in from the left
        window.requestAnimationFrame(function () {
            buildLedges(false);
            hopLetters(0);
            drawStill();
        });
    }

    if (greeting() === 'jul' && newYearAt && Date.now() < newYearAt) {
        let shown = null;
        const watch = setInterval(function () {
            const left = newYearAt - Date.now();
            if (left <= 0) {
                clearInterval(watch);
                switchToNewYear();
                return;
            }
            const seconds = Math.ceil(left / 1000);
            if (seconds > COUNTDOWN_FROM || !countdown || seconds === shown) return;
            shown = seconds;
            hero.classList.add('is-counting');
            countdown.hidden = false;
            countdown.textContent = seconds;
            countdown.classList.remove('is-ticking');
            void countdown.offsetWidth;  // restarts the tick for each number
            countdown.classList.add('is-ticking');
        }, 200);
    }

    // ------------------------------------------------------------
    // Start
    // ------------------------------------------------------------
    resizeCanvases();
    makeLights();
    fillFlakes(true);
    splitLetters();
    hero.classList.add('is-ready');
    if (greeting() === 'nyttar' && !still) openingShow();

    // The snow line is measured from the letters, so wait for the font and for the
    // greeting to finish rising into place
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    const risen = new Promise(function (resolve) {
        const fallback = setTimeout(resolve, 1600);
        title.addEventListener('animationend', function done(event) {
            if (event.animationName !== 'whRise') return;
            clearTimeout(fallback);
            title.removeEventListener('animationend', done);
            resolve();
        });
    });
    Promise.all([fontsReady, risen]).then(function () {
        buildLedges(true);
        drawStill();
    });

    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            onScreen = entries[0].isIntersecting;
            updateRunning();
        }).observe(hero);
    }
    document.addEventListener('visibilitychange', updateRunning);
    updateRunning();
    drawStill();

    // Phones change the height when the address bar slides; only rebuild when the size really changes
    let resizeTimer;
    window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            if (hero.clientWidth === width && Math.abs(hero.clientHeight - height) < 120) return;
            resizeCanvases();
            makeLights();
            fillFlakes(true);
            buildLedges(true);
            drawStill();
        }, 200);
    });
});
