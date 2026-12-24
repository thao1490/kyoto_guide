// Canvas renderer for the dynamic experience.
// back canvas: behind page content (sky, clouds, moon, decorations) · front canvas: sparse particles over content.
// Only systems for active effects exist; they cross-fade in and out, and the loop stops when idle or hidden.
// Classic script (not an ES module) so the page also works when opened from disk (file://).
(() => {
const THK = (window.THK ||= {});

/** @typedef {import('./engine.js').Effect} Effect @typedef {import('./engine.js').Experience} Experience */

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const CONTENT_WIDTH = 1152;   // max-w-6xl: decorations prefer the side margins

/** @typedef {{w:number, h:number, dpr:number, t:number, scale:number, wind:{x:number, strength:number}, daylight:number, margin:number, frontFlash:number, headerH:number}} Env */

// ─── shared drawing helpers ────────────────────────────────────────────────
const spriteCache = new Map();
/** Soft radial glow pre-rendered once per colour/size (cheaper than shadowBlur). */
function glow(color, r) {
    const key = color + r;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = r * 2;
    const g = c.getContext('2d'), grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, color); grad.addColorStop(0.35, color.replace(/[\d.]+\)$/, m => String(parseFloat(m) * 0.45) + ')')); grad.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = grad; g.fillRect(0, 0, r * 2, r * 2);
    spriteCache.set(key, c); return c;
}
/** Cloud sprite: soft overlapping puffs merged into one mass, then shaded top→bottom in a single pass. */
function cloudSprite(tone, seed) {
    const key = 'cloud' + tone + seed;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const W = 320, H = 150, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const puff = (x, y, r) => { const grad = g.createRadialGradient(x, y, 0, x, y, r); grad.addColorStop(0, 'rgba(255,255,255,0.9)'); grad.addColorStop(0.55, 'rgba(255,255,255,0.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    for (let i = 0; i < 8; i++) puff(45 + i * 32 + rnd() * 10, 92 + rnd() * 8, 34 + rnd() * 14);          // flat base
    for (let i = 0; i < 6; i++) puff(95 + rnd() * 130, 62 + rnd() * 18, 38 + rnd() * 20);                  // billowing top
    const [top, bottom] = { light: ['rgb(226,233,244)', 'rgb(176,190,210)'], grey: ['rgb(184,193,206)', 'rgb(136,146,162)'], storm: ['rgb(122,132,148)', 'rgb(74,82,98)'] }[tone];
    g.globalCompositeOperation = 'source-atop';
    const shade = g.createLinearGradient(0, 30, 0, 130); shade.addColorStop(0, top); shade.addColorStop(1, bottom);
    g.fillStyle = shade; g.fillRect(0, 0, W, H);
    spriteCache.set(key, c); return c;
}

function petalPath(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.95);
    ctx.bezierCurveTo(r * 0.9, r * 0.55, r * 0.75, -r * 0.7, r * 0.18, -r * 0.92);
    ctx.lineTo(0, -r * 0.62);   // the notch that makes it a sakura petal
    ctx.lineTo(-r * 0.18, -r * 0.92);
    ctx.bezierCurveTo(-r * 0.75, -r * 0.7, -r * 0.9, r * 0.55, 0, r * 0.95);
}
function maplePath(ctx, r) {
    const pts = [[0, -1], [0.18, -0.55], [0.42, -0.78], [0.36, -0.32], [0.95, -0.38], [0.62, -0.02], [0.82, 0.3], [0.32, 0.22], [0.12, 0.62], [0, 0.42]];
    ctx.beginPath(); ctx.moveTo(0, -r);
    for (const [x, y] of pts.slice(1)) ctx.lineTo(x * r, y * r);
    for (const [x, y] of pts.slice(0, -1).reverse()) ctx.lineTo(-x * r, y * r);
    ctx.closePath();
}
function ginkgoPath(ctx, r) {
    ctx.beginPath(); ctx.moveTo(0, r * 0.7);
    ctx.quadraticCurveTo(-r * 1.05, -r * 0.1, -r * 0.8, -r * 0.75);
    ctx.quadraticCurveTo(-r * 0.4, -r * 0.95, -r * 0.05, -r * 0.7); ctx.lineTo(0, -r * 0.5); ctx.lineTo(r * 0.05, -r * 0.7);
    ctx.quadraticCurveTo(r * 0.4, -r * 0.95, r * 0.8, -r * 0.75);
    ctx.quadraticCurveTo(r * 1.05, -r * 0.1, 0, r * 0.7);
}
function heartPath(ctx, r) {
    ctx.beginPath(); ctx.moveTo(0, r * 0.35);
    ctx.bezierCurveTo(-r * 1.1, -r * 0.35, -r * 0.45, -r * 1.05, 0, -r * 0.45);
    ctx.bezierCurveTo(r * 0.45, -r * 1.05, r * 1.1, -r * 0.35, 0, r * 0.35 + r * 0.6);
    ctx.bezierCurveTo(-r * 0.2, r * 0.75, -r * 0.1, r * 0.6, 0, r * 0.35);
}
function starPath(ctx, r, points = 5, inner = 0.45) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
        const a = (i * Math.PI) / points - Math.PI / 2, rr = i % 2 ? r * inner : r;
        i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
}

// ─── generic particle system ───────────────────────────────────────────────
/**
 * @typedef {Object} ParticleKind
 * @property {(p:any, env:Env, initial:boolean, fx:Effect)=>void} spawn
 * @property {(p:any, dt:number, env:Env, fx:Effect)=>boolean|void} step   return true when the particle left the screen
 * @property {(ctx:CanvasRenderingContext2D, p:any, env:Env, fx:Effect)=>void} [draw]
 * @property {(ctx:CanvasRenderingContext2D, list:any[], env:Env, fx:Effect)=>void} [drawAll]   batched drawing
 */
/** @param {ParticleKind} kind */
function particleSystem(kind) {
    /** @type {any[]} */ let list = [];
    let target = 0, first = true;
    return {
        sync(fx, env) {
            target = fx.particles;
            if (first) { while (list.length < target) { const p = {}; kind.spawn(p, env, true, fx); list.push(p); } first = false; }
        },
        update(dt, env, fx) {
            if (list.length < target && Math.random() < 0.25) { const p = {}; kind.spawn(p, env, false, fx); list.push(p); }
            for (let i = list.length - 1; i >= 0; i--) {
                if (kind.step(list[i], dt, env, fx)) {
                    if (list.length > target) list.splice(i, 1); else kind.spawn(list[i], env, false, fx);
                }
            }
        },
        draw(ctx, env, fx) {
            if (kind.drawAll) return kind.drawAll(ctx, list, env, fx);
            for (const p of list) { ctx.save(); kind.draw(ctx, p, env, fx); ctx.restore(); }
        },
        resize(env) { for (const p of list) if (p.x > env.w + 40 || p.y > env.h + 40) kind.spawn(p, env, true, null); },
    };
}

/** Falling, swaying, flipping flat things: petals, leaves, confetti, tanzaku. */
function flutter({ size, vy, sway, colors, shape, spin = 1.2, flip = true, wetFactor = 1.6 }) {
    return particleSystem({
        spawn(p, env, initial, fx) {
            p.x = rand(-0.05, 1.05) * env.w; p.y = initial ? rand(0, env.h) : rand(-60, -20);
            p.r = rand(size[0], size[1]) * env.scale; p.vy = rand(vy[0], vy[1]); p.sway = rand(sway * 0.5, sway);
            p.ph = rand(0, TAU); p.rot = rand(0, TAU); p.vr = rand(-spin, spin); p.flip = rand(0, TAU); p.vf = rand(1.5, 3.2);
            p.color = typeof colors === 'function' ? colors(fx) : pick(colors); p.shape = Array.isArray(shape) ? pick(shape) : shape;
        },
        step(p, dt, env, fx) {
            const wet = fx?.params.wet ? wetFactor : 1, sp = fx?.speed || 1;
            p.ph += dt * 1.3; p.flip += dt * p.vf / wet;
            p.x += (Math.sin(p.ph) * p.sway / wet + env.wind.x * 90) * dt * sp;
            p.y += p.vy * wet * dt * sp; p.rot += p.vr * dt * (1 + env.wind.strength);
            if (p.x < -60) p.x = env.w + 40; else if (p.x > env.w + 60) p.x = -40;
            return p.y > env.h + 40;
        },
        draw(ctx, p, env, fx) {
            ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            if (flip) ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.flip)));
            ctx.fillStyle = p.color; ctx.globalAlpha *= fx?.params.wet ? 0.8 : 1;
            p.shape(ctx, p.r);
        },
    });
}
const shapes = {
    petal: (ctx, r) => { petalPath(ctx, r); ctx.fill(); },
    maple: (ctx, r) => { maplePath(ctx, r); ctx.fill(); ctx.strokeStyle = 'rgba(120,50,30,0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(0, r * 0.42); ctx.lineTo(0, r * 1.05); ctx.stroke(); },
    ginkgo: (ctx, r) => { ginkgoPath(ctx, r); ctx.fill(); },
    leaf: (ctx, r) => { ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.7, 0, 0, r); ctx.quadraticCurveTo(-r * 0.7, 0, 0, -r); ctx.fill(); ctx.strokeStyle = 'rgba(40,80,40,0.3)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke(); },
    confetti: (ctx, r) => { ctx.fillRect(-r * 0.5, -r * 0.3, r, r * 0.6); if (String(ctx.fillStyle).startsWith('rgba(255, 255, 255') || ctx.fillStyle === '#ffffff') { ctx.strokeStyle = 'rgba(200,170,120,0.5)'; ctx.lineWidth = 0.6; ctx.strokeRect(-r * 0.5, -r * 0.3, r, r * 0.6); } },
    tanzaku: (ctx, r) => { ctx.fillRect(-r * 0.32, -r, r * 0.64, r * 2); ctx.strokeStyle = 'rgba(90,70,50,0.35)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, -r * 1.5); ctx.stroke(); },
    egg: (ctx, r) => { ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = r * 0.18; ctx.beginPath(); ctx.moveTo(-r * 0.68, -r * 0.1); ctx.quadraticCurveTo(0, r * 0.15, r * 0.68, -r * 0.1); ctx.stroke(); },
};
const PALETTES = {
    warm: ['rgba(232,170,60,0.9)', 'rgba(240,120,90,0.85)', 'rgba(250,210,120,0.9)'],
    cool: ['rgba(120,170,230,0.9)', 'rgba(170,150,230,0.85)', 'rgba(140,210,230,0.9)'],
    gold: ['rgba(214,168,60,0.95)', 'rgba(240,200,100,0.9)'],
    kohaku: ['rgba(206,58,52,0.75)', 'rgba(255,255,255,0.95)', 'rgba(222,176,64,0.8)'],
    tet: ['rgba(206,40,40,0.8)', 'rgba(228,180,50,0.85)', 'rgba(240,110,60,0.75)'],
};

/** Glowing points: fireflies, sparkles, lanterns, embers, motes. */
function glowSystem({ color, size, move, twinkle = 2, lighten = false, extra }) {
    return particleSystem({
        spawn(p, env, initial, fx) { move.spawn(p, env, initial, fx); p.s = rand(size[0], size[1]) * env.scale; p.tw = rand(0, TAU); p.c = typeof color === 'function' ? color(fx) : color; },
        step(p, dt, env, fx) { p.tw += dt * twinkle * rand(0.7, 1.3); return move.step(p, dt, env, fx); },
        drawAll(ctx, list, env) {
            const prev = ctx.globalCompositeOperation; if (lighten) ctx.globalCompositeOperation = 'lighter';
            const base = ctx.globalAlpha;
            for (const p of list) {
                const a = clamp(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.tw))) * (p.fade ?? 1);
                ctx.globalAlpha = base * a;
                const g = glow(p.c, Math.max(4, Math.round(p.s * 3)));
                ctx.drawImage(g, p.x - g.width / 2, p.y - g.height / 2);
                if (extra) extra(ctx, p, a);
            }
            ctx.globalAlpha = base; ctx.globalCompositeOperation = prev;
        },
    });
}
const movement = {
    wander: { spawn(p, env) { p.x = rand(0, env.w); p.y = rand(env.h * 0.25, env.h); p.ax = rand(0, TAU); p.ay = rand(0, TAU); }, step(p, dt, env) { p.ax += dt * 0.6; p.ay += dt * 0.45; p.x += Math.cos(p.ax) * 14 * dt; p.y += Math.sin(p.ay) * 10 * dt; return p.x < -30 || p.x > env.w + 30 || p.y < -30 || p.y > env.h + 30; } },
    drift: { spawn(p, env) { p.x = rand(0, env.w); p.y = rand(0, env.h); p.vx = rand(-6, 6); p.vy = rand(-5, 5); p.life = rand(5, 11); p.age = 0; }, step(p, dt, env) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.fade = Math.sin(Math.PI * clamp(p.age / p.life)); return p.age > p.life; } },
    rise: (speed, lifeH = 1) => ({ spawn(p, env, initial) { p.x = rand(0.03, 0.97) * env.w; p.y = initial ? rand(env.h * 0.2, env.h) : env.h + rand(10, 60); p.vy = rand(speed[0], speed[1]); p.ph = rand(0, TAU); }, step(p, dt, env) { p.ph += dt; p.y -= p.vy * dt; p.x += (Math.sin(p.ph) * 12 + env.wind.x * 40) * dt; p.fade = clamp((p.y - env.h * (1 - lifeH)) / (env.h * 0.25)); return p.y < -40 || p.fade <= 0; } }),
};

// ─── system registry ───────────────────────────────────────────────────────
/** @type {Record<string, (env:Env)=>{sync(fx:Effect, env:Env):void, update(dt:number, env:Env, fx:Effect):void, draw(ctx:CanvasRenderingContext2D, env:Env, fx:Effect):void, resize?(env:Env):void}>} */
const SYSTEMS = {
    // —— atmosphere ——
    sky() {
        const cur = { top: [0, 0, 0, 0], mid: [0, 0, 0, 0] };
        let tgt = cur;
        const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
        return {
            sync(fx) {
                const { time, weather } = fx.params;
                let top = { day: [150, 196, 238, 0.10], dawn: [255, 186, 150, 0.17], dusk: [250, 146, 112, 0.19], night: [24, 38, 82, 0.22] }[time] || [150, 196, 238, 0.1];
                let mid = { day: [200, 225, 245, 0.03], dawn: [255, 222, 196, 0.07], dusk: [238, 160, 190, 0.08], night: [44, 62, 112, 0.07] }[time] || [0, 0, 0, 0];
                const grey = { overcast: [120, 130, 146, 0.16], drizzle: [120, 132, 148, 0.16], rain: [104, 116, 134, 0.19], 'heavy-rain': [86, 96, 114, 0.23], thunderstorm: [52, 58, 74, 0.27], fog: [214, 218, 224, 0.22], snow: [196, 212, 232, 0.18], 'heavy-snow': [190, 204, 226, 0.22], blizzard: [196, 206, 222, 0.26], cloudy: [160, 176, 196, 0.12] }[weather];
                if (grey) { top = mix(top, grey, 0.65); mid = mix(mid, [...grey.slice(0, 3), grey[3] * 0.4], 0.6); }
                tgt = { top, mid };
            },
            update(dt) { const k = clamp(dt / 2.5); cur.top = mix(cur.top, tgt.top, k); cur.mid = mix(cur.mid, tgt.mid, k); },
            draw(ctx, env) {
                const g = ctx.createLinearGradient(0, 0, 0, env.h * 0.75), rgba = c => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${c[3].toFixed(3)})`;
                g.addColorStop(0, rgba(cur.top)); g.addColorStop(0.5, rgba(cur.mid)); g.addColorStop(1, rgba([...cur.mid.slice(0, 3), 0]));
                ctx.fillStyle = g; ctx.fillRect(0, 0, env.w, env.h);
            },
        };
    },
    tint() {
        let color = '#ffffff';
        return {
            sync(fx) { color = String(fx.params.color || '#ffffff'); },
            update() {},
            draw(ctx, env) {
                const r = Math.max(env.w, env.h) * 0.75;
                for (const [x, y] of [[0, 0], [env.w, env.h]]) {
                    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
                    g.addColorStop(0, color + '30'); g.addColorStop(1, color + '00');
                    ctx.fillStyle = g; ctx.fillRect(0, 0, env.w, env.h);
                }
            },
        };
    },
    'sun-rays'() {
        let golden = false, rot = 0;
        return {
            sync(fx) { golden = !!fx.params.golden; },
            update(dt) { rot += dt * 0.025; },
            draw(ctx, env) {
                const x = env.w * 0.86, y = -env.h * 0.04, R = Math.max(env.w, env.h) * 0.9;
                const core = golden ? '255,176,96' : '255,214,140';
                const g = ctx.createRadialGradient(x, y, 0, x, y, R * 0.45);
                g.addColorStop(0, `rgba(${core},0.42)`); g.addColorStop(0.3, `rgba(${core},0.14)`); g.addColorStop(1, `rgba(${core},0)`);
                ctx.fillStyle = g; ctx.fillRect(0, 0, env.w, env.h);
                ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
                for (let i = 0; i < 12; i++) {
                    ctx.rotate(TAU / 12);
                    const a = 0.05 + 0.03 * Math.sin(env.t * 0.4 + i * 1.7);
                    const rg = ctx.createLinearGradient(0, 0, R, 0); rg.addColorStop(0, `rgba(${core},${a})`); rg.addColorStop(1, `rgba(${core},0)`);
                    ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R, -R * 0.06); ctx.lineTo(R, R * 0.06); ctx.closePath(); ctx.fill();
                }
                ctx.restore();
                // gentle lens flare along the line to the centre
                const dx = env.w * 0.45 - x, dy = env.h * 0.55 - y;
                for (const [k, r, a] of [[0.35, 16, 0.07], [0.55, 9, 0.08], [0.8, 26, 0.05]]) {
                    const fx = x + dx * (k + 0.02 * Math.sin(env.t * 0.2)), fy = y + dy * k;
                    ctx.fillStyle = `rgba(${core},${a})`; ctx.beginPath(); ctx.arc(fx, fy, r * env.scale, 0, TAU); ctx.fill();
                }
            },
        };
    },
    'heat-shimmer'() {
        return {
            sync() {}, update() {},
            draw(ctx, env) {
                for (let i = 0; i < 5; i++) {
                    const y = env.h * (0.82 + i * 0.035) + Math.sin(env.t * 1.6 + i) * 4;
                    const g = ctx.createLinearGradient(0, y - 8, 0, y + 8);
                    g.addColorStop(0, 'rgba(255,200,140,0)'); g.addColorStop(0.5, 'rgba(255,200,140,0.07)'); g.addColorStop(1, 'rgba(255,200,140,0)');
                    ctx.fillStyle = g; ctx.fillRect(0, y - 8, env.w, 16);
                }
            },
        };
    },
    clouds() {
        /** @type {any[]} */ let list = []; let tone = 'light', target = 0, incoming = false;
        const spawn = (env, initial) => ({ x: initial && !incoming ? rand(-0.2, 1) * env.w : env.w + rand(20, 200), y: rand(-0.04, 0.32) * env.h, s: rand(0.55, 1.25) * env.scale * (tone === 'light' ? 1 : 1.3), v: rand(5, 14), seed: (Math.random() * 6) | 0, a: rand(0.55, 0.95) });
        return {
            sync(fx, env) {
                tone = fx.params.storm ? 'storm' : fx.params.overcast ? 'grey' : 'light'; incoming = !!fx.params.incoming;
                target = fx.particles; if (!list.length) list = Array.from({ length: target }, () => spawn(env, true));
            },
            update(dt, env) {
                if (list.length < target && Math.random() < 0.02) list.push(spawn(env, false));
                for (let i = list.length - 1; i >= 0; i--) {
                    const c = list[i]; c.x -= c.v * (1 + env.wind.strength * 2) * dt * (env.wind.x > 0.1 ? -1 : 1);
                    const W = 320 * c.s;
                    if (c.x < -W - 40 || c.x > env.w + W + 220) { if (list.length > target) list.splice(i, 1); else Object.assign(c, spawn(env, false), env.wind.x > 0.1 ? { x: -W - 30 } : {}); }
                }
            },
            draw(ctx, env) {
                const base = ctx.globalAlpha;
                for (const c of list) { const img = cloudSprite(tone, c.seed); ctx.globalAlpha = base * c.a; ctx.drawImage(img, c.x, c.y, img.width * c.s, img.height * c.s); }
                ctx.globalAlpha = base;
            },
        };
    },
    fog() {
        /** @type {any[]} */ let bands = []; let low = false;
        return {
            sync(fx, env) { low = !!fx.params.low; if (bands.length !== fx.particles) bands = Array.from({ length: fx.particles }, (_, i) => ({ x: rand(-0.3, 1) * env.w, y: low ? rand(0.78, 1) : rand(0.15, 1), v: rand(4, 12) * (i % 2 ? 1 : -1), r: rand(0.35, 0.6) })); },
            update(dt, env) { for (const b of bands) { b.x += (b.v + env.wind.x * 20) * dt; if (b.x > env.w * 1.3) b.x = -env.w * 0.5; if (b.x < -env.w * 0.6) b.x = env.w * 1.2; } },
            draw(ctx, env) {
                for (const b of bands) {
                    const rx = env.w * b.r, ry = env.h * 0.12, y = b.y * env.h;
                    ctx.save(); ctx.translate(b.x + rx / 2, y); ctx.scale(1, ry / rx);
                    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(206,212,220,0.38)'); g.addColorStop(1, 'rgba(206,212,220,0)');
                    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
                }
                if (low) { const g = ctx.createLinearGradient(0, env.h * 0.8, 0, env.h); g.addColorStop(0, 'rgba(190,200,212,0)'); g.addColorStop(1, 'rgba(190,200,212,0.22)'); ctx.fillStyle = g; ctx.fillRect(0, env.h * 0.8, env.w, env.h * 0.2); }
            },
        };
    },
    lightning() {
        let next = rand(3, 7), flash = 0, bolt = null, k = 0.7;
        const makeBolt = env => {
            const segs = []; let x = rand(0.15, 0.85) * env.w, y = 0; const end = rand(0.35, 0.6) * env.h;
            while (y < end) { const nx = x + rand(-28, 28), ny = y + rand(14, 34); segs.push([x, y, nx, ny]); if (Math.random() < 0.12) segs.push([nx, ny, nx + rand(-50, 50), ny + rand(20, 50)]); x = nx; y = ny; }
            return segs;
        };
        return {
            sync(fx) { k = fx.intensity; },
            update(dt, env) {
                next -= dt; flash = Math.max(0, flash - dt * 3.2);
                if (next <= 0) { flash = 1; bolt = makeBolt(env); next = rand(9, 16) / (0.6 + k * 0.6); setTimeout(() => { flash = Math.max(flash, 0.6); }, 140); }
                if (flash <= 0.05) bolt = null;
                env.frontFlash = flash * 0.08;   // a whisper on the front layer, never a strobe
            },
            draw(ctx, env) {
                if (flash <= 0) return;
                ctx.fillStyle = `rgba(226,232,255,${(flash * 0.32).toFixed(3)})`; ctx.fillRect(0, 0, env.w, env.h);
                if (bolt) { ctx.strokeStyle = `rgba(250,250,255,${flash.toFixed(2)})`; ctx.lineWidth = 2; ctx.shadowColor = 'rgba(180,200,255,0.9)'; ctx.shadowBlur = 12; ctx.beginPath(); for (const [a, b, c, d] of bolt) { ctx.moveTo(a, b); ctx.lineTo(c, d); } ctx.stroke(); ctx.shadowBlur = 0; }
            },
        };
    },
    stars() {
        /** @type {any[]} */ let list = []; let milky = false;
        return {
            sync(fx, env) { milky = !!fx.params.force; const n = fx.particles + (milky ? 30 : 0); if (list.length !== n) list = Array.from({ length: n }, (_, i) => { const onBand = milky && i >= fx.particles; const u = Math.random(); return { x: onBand ? u * env.w : rand(0, env.w), y: onBand ? env.h * (0.08 + u * 0.42) + rand(-40, 40) : rand(0, env.h * 0.6), r: rand(0.6, onBand ? 1.4 : 2.1), tw: rand(0, TAU), sp: rand(0.8, 2.4) }; }); },
            update(dt) { for (const s of list) s.tw += dt * s.sp; },
            draw(ctx, env) {
                if (milky) { ctx.save(); ctx.translate(0, env.h * 0.08); ctx.rotate(Math.atan2(env.h * 0.42, env.w)); const g = ctx.createLinearGradient(0, -60, 0, 60); g.addColorStop(0, 'rgba(120,130,200,0)'); g.addColorStop(0.5, 'rgba(120,130,200,0.13)'); g.addColorStop(1, 'rgba(120,130,200,0)'); ctx.fillStyle = g; ctx.fillRect(0, -60, Math.hypot(env.w, env.h), 120); ctx.restore(); }
                const base = ctx.globalAlpha;
                for (const s of list) {
                    ctx.globalAlpha = base * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.tw)));
                    ctx.fillStyle = 'rgba(96,108,170,0.85)'; ctx.save(); ctx.translate(s.x, s.y); starPath(ctx, s.r * 2.2, 4, 0.3); ctx.fill(); ctx.restore();
                }
                ctx.globalAlpha = base;
            },
        };
    },
    moon() {
        let phase = 0.5, veiled = false, full = false, wisp = 0;
        return {
            sync(fx) { full = !!fx.params.full; phase = full ? 0.5 : Number(fx.params.phase ?? 0.5); veiled = !!fx.params.veiled; },
            update(dt) { wisp += dt * 9; },
            draw(ctx, env) {
                const r = (full ? 46 : 32) * env.scale, x = env.margin > r * 3 ? env.w - env.margin / 2 : env.w * 0.84, y = env.headerH + r * 1.8;
                const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 4.2);
                halo.addColorStop(0, 'rgba(255,236,180,0.38)'); halo.addColorStop(1, 'rgba(255,236,180,0)');
                ctx.fillStyle = halo; ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
                ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
                const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
                body.addColorStop(0, 'rgba(255,248,222,1)'); body.addColorStop(1, 'rgba(236,214,160,1)');
                ctx.fillStyle = body; ctx.fillRect(x - r, y - r, r * 2, r * 2);
                ctx.fillStyle = 'rgba(200,178,128,0.35)';
                for (const [cx, cy, cr] of [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.12], [-0.05, 0.4, 0.1], [0.35, -0.35, 0.08]]) { ctx.beginPath(); ctx.arc(x + cx * r, y + cy * r, cr * r, 0, TAU); ctx.fill(); }
                if (Math.abs(phase - 0.5) > 0.03) {   // shadow disc slides across: waxing lit on the right, waning on the left
                    const d = (1 - Math.abs(phase - 0.5) * 2) * r * 2;
                    ctx.fillStyle = 'rgba(70,82,120,0.55)'; ctx.beginPath(); ctx.arc(x + (phase < 0.5 ? -d : d), y, r * 1.04, 0, TAU); ctx.fill();
                }
                ctx.restore();
                if (veiled || full) {   // clouds drifting across the moon
                    const base = ctx.globalAlpha, img = cloudSprite('light', 2);
                    for (const k of [0, 0.5]) { const p = ((wisp / 360 + k) % 1); ctx.globalAlpha = base * (veiled ? 0.85 : 0.55) * Math.sin(Math.PI * p); ctx.drawImage(img, x - r * 3 + p * r * 6 - img.width * 0.25 * env.scale, y - r * (0.6 - k), img.width * 0.5 * env.scale, img.height * 0.5 * env.scale); }
                    ctx.globalAlpha = base;
                }
            },
        };
    },
    fireworks() {
        /** @type {any[]} */ let bursts = []; let wait = 0.1, k = 1;
        const palettes = [['#2EC4B6', '#4EA8DE', '#90E0EF'], ['#FF8C61', '#F28482', '#F7C59F'], ['#9B89B3', '#6C9BD2', '#CDB4DB'], ['#E63946', '#F4A261', '#FFD166']];
        return {
            sync(fx) { k = fx.intensity; },
            update(dt, env) {
                wait -= dt;
                if (wait <= 0 && bursts.length < 3) {
                    const pal = pick(palettes), cx = (env.margin > 160 && Math.random() < 0.6 ? (Math.random() < 0.5 ? env.margin / 2 : env.w - env.margin / 2) : rand(0.14, 0.86) * env.w), cy = rand(env.headerH + 40, env.h * 0.42), n = 26;
                    bursts.push({ age: 0, life: 1.6, sparks: Array.from({ length: n }, (_, i) => { const a = (TAU * i) / n + rand(-0.1, 0.1), v = rand(60, 120) * env.scale; return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: pal[i % 3], trail: [] }; }) });
                    wait = rand(1.4, 2.6) / (0.4 + k);
                }
                bursts = bursts.filter(b => (b.age += dt) < b.life);
                for (const b of bursts) for (const s of b.sparks) { s.trail.push(s.x, s.y); if (s.trail.length > 12) s.trail.splice(0, 2); s.vx *= 1 - dt * 1.4; s.vy = s.vy * (1 - dt * 1.4) + 40 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
            },
            draw(ctx) {
                const base = ctx.globalAlpha;
                for (const b of bursts) {
                    const fade = Math.sin((1 - b.age / b.life) * Math.PI * 0.5);
                    for (const s of b.sparks) {
                        ctx.globalAlpha = base * fade * 0.5; ctx.strokeStyle = s.c; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(s.trail[0], s.trail[1]); for (let i = 2; i < s.trail.length; i += 2) ctx.lineTo(s.trail[i], s.trail[i + 1]); ctx.stroke();
                        ctx.globalAlpha = base * fade; const g = glow(hexA(s.c, 0.95), 6); ctx.drawImage(g, s.x - 6, s.y - 6);
                    }
                }
                ctx.globalAlpha = base;
            },
        };
    },
    // —— decorations (back layer, prefer the side margins) ——
    koinobori() {
        return {
            sync() {}, update() {},
            draw(ctx, env) {
                const s = env.scale * (env.margin > 150 ? 1 : 0.75), px = env.margin > 150 ? env.w - env.margin * 0.72 : env.w - 26 * s, top = env.headerH + 16;
                ctx.strokeStyle = 'rgba(150,120,80,0.8)'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, top + 300 * s); ctx.stroke();
                ctx.fillStyle = 'rgba(230,190,80,0.9)'; ctx.beginPath(); ctx.arc(px, top, 5 * s, 0, TAU); ctx.fill();
                const carp = [['rgba(40,44,60,0.85)', 1], ['rgba(214,64,64,0.85)', 0.82], ['rgba(64,120,210,0.85)', 0.66]];
                carp.forEach(([color, size], i) => {
                    const y0 = top + (24 + i * 62) * s, L = 120 * s * size, H = 22 * s * size, amp = (4 + env.wind.strength * 6) * s;
                    const pts = []; for (let j = 0; j <= 12; j++) { const u = j / 12; pts.push([px - u * L, y0 + Math.sin(env.t * 3.2 - u * 5 + i) * amp * u + u * 6 * s, H * (1 - u * 0.45)]); }
                    ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([x, y, hh], j) => j ? ctx.lineTo(x, y - hh / 2) : ctx.moveTo(x, y - hh / 2));
                    const [tx, ty] = pts[12]; ctx.lineTo(tx - 12 * s * size, ty - H * 0.5); ctx.lineTo(tx - 4 * s, ty); ctx.lineTo(tx - 12 * s * size, ty + H * 0.5);
                    [...pts].reverse().forEach(([x, y, hh]) => ctx.lineTo(x, y + hh / 2)); ctx.closePath(); ctx.fill();
                    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
                    for (let j = 3; j < 11; j += 2) { const [x, y, hh] = pts[j]; ctx.beginPath(); ctx.arc(x, y, hh * 0.28, -1.2, 1.2); ctx.stroke(); }
                    const [hx, hy, hh] = pts[1]; ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(hx, hy - hh * 0.05, hh * 0.24, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(20,20,30,0.9)'; ctx.beginPath(); ctx.arc(hx, hy - hh * 0.05, hh * 0.12, 0, TAU); ctx.fill();
                });
            },
        };
    },
    kadomatsu() {
        const one = (ctx, x, y, s) => {
            ctx.fillStyle = 'rgba(52,110,60,0.8)';
            for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(x + i * 32 * s, y - 60 * s, 30 * s, Math.PI, TAU); ctx.fill(); }   // pine
            const H = [118, 150, 98];
            [-12, 0, 12].forEach((dx, i) => {   // three bamboo, diagonal cut tops
                const bx = x + dx * s, h = H[i] * s, g = ctx.createLinearGradient(bx - 7 * s, 0, bx + 7 * s, 0); g.addColorStop(0, 'rgba(90,150,80,0.95)'); g.addColorStop(0.5, 'rgba(150,200,120,0.95)'); g.addColorStop(1, 'rgba(70,130,70,0.95)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - 7 * s, y); ctx.lineTo(bx - 7 * s, y - h + 10 * s); ctx.lineTo(bx + 7 * s, y - h); ctx.lineTo(bx + 7 * s, y); ctx.fill();
                ctx.fillStyle = 'rgba(225,235,200,0.95)'; ctx.beginPath(); ctx.ellipse(bx, y - h + 5 * s, 7 * s, 3 * s, -0.6, 0, TAU); ctx.fill();
            });
            ctx.fillStyle = 'rgba(196,160,96,0.95)'; ctx.fillRect(x - 34 * s, y - 40 * s, 68 * s, 40 * s);   // straw base
            ctx.strokeStyle = 'rgba(120,84,40,0.8)'; ctx.lineWidth = 3 * s; for (const yy of [-32, -10]) { ctx.beginPath(); ctx.moveTo(x - 34 * s, y + yy * s); ctx.lineTo(x + 34 * s, y + yy * s); ctx.stroke(); }
            ctx.fillStyle = 'rgba(200,40,40,0.75)'; ctx.beginPath(); ctx.arc(x + 24 * s, y - 52 * s, 4 * s, 0, TAU); ctx.arc(x - 22 * s, y - 56 * s, 3.5 * s, 0, TAU); ctx.fill();   // nanten berries
        };
        return { sync() {}, update() {}, draw(ctx, env) { const s = env.scale * (env.margin > 120 ? 0.9 : 0.6), inset = Math.max(46 * s, env.margin / 2); one(ctx, inset, env.h - 6, s); one(ctx, env.w - inset, env.h - 6, s); } };
    },
    pampas() {
        const stalks = Array.from({ length: 9 }, (_, i) => ({ dx: (i - 4) * 9, h: rand(110, 170), ph: rand(0, TAU), lean: rand(-0.25, 0.25) }));
        return {
            sync() {}, update() {},
            draw(ctx, env) {
                const s = env.scale * (env.margin > 120 ? 1 : 0.65);
                for (const baseX of [Math.max(40, env.margin * 0.5), env.w - Math.max(40, env.margin * 0.5)]) for (const st of stalks) {
                    const bend = st.lean + Math.sin(env.t * 1.1 + st.ph) * (0.12 + env.wind.strength * 0.2) + env.wind.x * 0.2;
                    const x0 = baseX + st.dx * s, y0 = env.h, tx = x0 + bend * st.h * s, ty = y0 - st.h * s;
                    ctx.strokeStyle = 'rgba(150,140,90,0.7)'; ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0, y0 - st.h * s * 0.5, tx, ty); ctx.stroke();
                    ctx.save(); ctx.translate(tx, ty); ctx.rotate(bend);
                    const g = ctx.createLinearGradient(0, 0, 0, 34 * s); g.addColorStop(0, 'rgba(232,214,170,0.9)'); g.addColorStop(1, 'rgba(232,214,170,0)');
                    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 14 * s, 6 * s, 20 * s, 0, 0, TAU); ctx.fill(); ctx.restore();
                }
            },
        };
    },
    'string-lights'() {
        const colors = ['rgba(240,80,80,0.95)', 'rgba(250,200,70,0.95)', 'rgba(90,190,120,0.95)', 'rgba(90,150,240,0.95)', 'rgba(255,240,200,0.95)'];
        return {
            sync() {}, update() {},
            draw(ctx, env) {
                const y0 = env.headerH + 6, spans = env.w > 900 ? 4 : 2, span = env.w / spans, sag = 26 * env.scale;
                ctx.strokeStyle = 'rgba(80,70,60,0.45)'; ctx.lineWidth = 1;
                const base = ctx.globalAlpha;
                for (let s = 0; s < spans; s++) {
                    const x0 = s * span; ctx.beginPath(); for (let k = 0; k <= 20; k++) { const u = k / 20, x = x0 + u * span, y = y0 + Math.sin(Math.PI * u) * sag; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
                    for (let k = 1; k < 10; k++) {
                        const u = k / 10, x = x0 + u * span, y = y0 + Math.sin(Math.PI * u) * sag + 4, i = s * 10 + k, c = colors[i % colors.length];
                        const tw = 0.55 + 0.45 * Math.sin(env.t * 1.8 + i * 1.3);
                        ctx.globalAlpha = base * tw; const g = glow(c, 12); ctx.drawImage(g, x - 12, y - 12);
                        ctx.globalAlpha = base; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, 2.4, 3.4, 0, 0, TAU); ctx.fill();
                    }
                }
            },
        };
    },
    'hanging-lanterns'() {
        return {
            sync() {}, update() {},
            draw(ctx, env) {
                const s = env.scale * (env.margin > 120 ? 1 : 0.7), xs = env.margin > 120 ? [env.margin * 0.35, env.margin * 0.7, env.w - env.margin * 0.7, env.w - env.margin * 0.35] : [22 * s, env.w - 22 * s];
                xs.forEach((x, i) => {
                    const L = (40 + (i % 2) * 30) * s, sw = Math.sin(env.t * 1.2 + i) * 0.06, top = env.headerH;
                    ctx.save(); ctx.translate(x, top); ctx.rotate(sw);
                    ctx.strokeStyle = 'rgba(120,80,40,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, L); ctx.stroke();
                    const g = glow('rgba(255,120,60,0.6)', Math.round(40 * s)); ctx.drawImage(g, -g.width / 2, L + 22 * s - g.height / 2);
                    const body = ctx.createLinearGradient(-18 * s, 0, 18 * s, 0); body.addColorStop(0, 'rgba(170,20,20,0.95)'); body.addColorStop(0.5, 'rgba(230,60,40,0.95)'); body.addColorStop(1, 'rgba(160,20,20,0.95)');
                    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, L + 22 * s, 18 * s, 20 * s, 0, 0, TAU); ctx.fill();
                    ctx.fillStyle = 'rgba(60,30,20,0.9)'; ctx.fillRect(-9 * s, L + 1 * s, 18 * s, 4 * s); ctx.fillRect(-9 * s, L + 39 * s, 18 * s, 4 * s);
                    ctx.strokeStyle = 'rgba(230,180,60,0.9)'; ctx.lineWidth = 1.4; for (let t = -2; t <= 2; t++) { ctx.beginPath(); ctx.moveTo(t * 1.5 * s, L + 43 * s); ctx.lineTo(t * 2 * s, L + 58 * s); ctx.stroke(); }
                    ctx.restore();
                });
            },
        };
    },
    oni() {
        return {
            sync() {}, update() {},
            draw(ctx, env) {
                const s = env.scale * (env.margin > 120 ? 1 : 0.65), x = env.margin > 120 ? env.w - env.margin / 2 : env.w - 44 * s, y = env.h - 90 * s + Math.sin(env.t * 1.5) * 5;
                ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(env.t * 0.9) * 0.08);
                ctx.fillStyle = 'rgba(240,226,200,0.95)'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 14 * s, -26 * s); ctx.lineTo(d * 22 * s, -50 * s); ctx.lineTo(d * 6 * s, -30 * s); ctx.fill(); }
                ctx.fillStyle = 'rgba(214,62,52,0.95)'; ctx.beginPath(); ctx.ellipse(0, 0, 32 * s, 34 * s, 0, 0, TAU); ctx.fill();
                ctx.fillStyle = 'rgba(40,30,30,0.9)'; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * 8 * s, -30 * s, 7 * s, 0, TAU); ctx.fill(); }
                ctx.fillStyle = '#fff'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(d * 11 * s, -6 * s, 6 * s, 5 * s, 0, 0, TAU); ctx.fill(); }
                ctx.fillStyle = 'rgba(30,20,20,0.95)'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(d * 11 * s, -5 * s, 2.6 * s, 0, TAU); ctx.fill(); }
                ctx.strokeStyle = 'rgba(30,20,20,0.9)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(0, 10 * s, 12 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
                ctx.fillStyle = '#fff'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 8 * s, 18 * s); ctx.lineTo(d * 5 * s, 12 * s); ctx.lineTo(d * 11 * s, 14 * s); ctx.fill(); }
                ctx.restore();
            },
        };
    },

    // —— front-layer particles ——
    rain: () => particleSystem({
        spawn(p, env, initial, fx) {
            const heavy = fx?.params.heavy, drizzle = fx?.params.drizzle;
            p.x = rand(-0.15, 1.1) * env.w; p.y = initial ? rand(0, env.h) : rand(-env.h * 0.3, -10);
            p.len = (drizzle ? rand(5, 9) : heavy ? rand(16, 28) : rand(10, 20)) * env.scale;
            p.v = drizzle ? rand(320, 420) : heavy ? rand(850, 1100) : rand(620, 860); p.z = rand(0.5, 1);
        },
        step(p, dt, env, fx) { const vx = 40 + env.wind.x * 260; p.vx = vx; p.x += vx * dt * p.z; p.y += p.v * dt * p.z * (fx?.speed || 1); return p.y > env.h + 30; },
        drawAll(ctx, list, env, fx) {
            ctx.lineCap = 'round';
            for (const layer of [0, 1]) {   // two depth layers, each one stroke call
                ctx.strokeStyle = layer ? 'rgba(84,110,150,0.62)' : 'rgba(110,136,174,0.42)'; ctx.lineWidth = layer ? (fx?.params.heavy ? 1.4 : 1.1) : 0.8;
                ctx.beginPath();
                for (const p of list) { if ((p.z > 0.75) !== !!layer) continue; const k = p.len / p.v; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (p.vx || 0) * k, p.y - p.len); }
                ctx.stroke();
            }
        },
    }),
    snow: () => particleSystem({
        spawn(p, env, initial, fx) { const bl = fx?.params.blizzard; p.x = rand(-0.1, 1.1) * env.w; p.y = initial ? rand(0, env.h) : rand(-40, -5); p.r = rand(1.4, bl ? 4.2 : 3.6) * env.scale; p.v = bl ? rand(110, 190) : rand(35, 85); p.ph = rand(0, TAU); },
        step(p, dt, env, fx) { const bl = fx?.params.blizzard; p.ph += dt * 1.6; p.x += (Math.sin(p.ph) * 18 + env.wind.x * (bl ? 320 : 110)) * dt; p.y += p.v * dt * (fx?.speed || 1); if (p.x > env.w + 20) p.x = -10; if (p.x < -20) p.x = env.w + 10; return p.y > env.h + 10; },
        drawAll(ctx, list) {
            ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.strokeStyle = 'rgba(104,136,184,0.62)'; ctx.lineWidth = 0.9;
            ctx.beginPath(); for (const p of list) { ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, TAU); } ctx.fill(); ctx.stroke();
        },
    }),
    'snow-deco': () => particleSystem({
        spawn(p, env, initial) { p.x = rand(0, env.w); p.y = initial ? rand(0, env.h) : -20; p.r = rand(5, 9.5) * env.scale; p.v = rand(18, 34); p.rot = rand(0, TAU); p.vr = rand(-0.4, 0.4); p.ph = rand(0, TAU); },
        step(p, dt, env) { p.ph += dt; p.x += (Math.sin(p.ph) * 14 + env.wind.x * 60) * dt; p.y += p.v * dt; p.rot += p.vr * dt; return p.y > env.h + 20; },
        draw(ctx, p) {
            ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.strokeStyle = 'rgba(92,132,177,0.5)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
            for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -p.r); ctx.moveTo(0, -p.r * 0.55); ctx.lineTo(-p.r * 0.28, -p.r * 0.78); ctx.moveTo(0, -p.r * 0.55); ctx.lineTo(p.r * 0.28, -p.r * 0.78); ctx.stroke(); }
        },
    }),
    'wind-gusts': () => particleSystem({
        spawn(p, env) { p.x = env.wind.x >= 0 ? rand(-0.3, 0.2) * env.w : rand(0.8, 1.3) * env.w; p.y = rand(0.1, 0.9) * env.h; p.len = rand(60, 160) * env.scale; p.age = 0; p.life = rand(1.2, 2.2); p.curl = rand(-20, 20); },
        step(p, dt, env) { p.age += dt; p.x += (env.wind.x >= 0 ? 1 : -1) * (260 + env.wind.strength * 260) * dt; return p.age > p.life; },
        draw(ctx, p) { const a = Math.sin(Math.PI * clamp(p.age / p.life)); ctx.globalAlpha *= a * 0.7; ctx.strokeStyle = 'rgba(140,160,180,0.6)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x - p.len * 0.5, p.y + p.curl, p.x - p.len, p.y); ctx.stroke(); },
    }),
    'sakura-petals': () => flutter({ size: [5, 9.5], vy: [32, 62], sway: 46, shape: shapes.petal, colors: ['rgba(240,170,186,0.78)', 'rgba(248,196,208,0.82)', 'rgba(226,140,162,0.72)', 'rgba(255,224,230,0.9)'] }),
    'spring-petals': () => flutter({ size: [3.5, 6.5], vy: [25, 45], sway: 30, shape: shapes.petal, colors: ['rgba(255,236,240,0.9)', 'rgba(246,204,214,0.8)', 'rgba(250,240,200,0.8)'] }),
    'autumn-leaves': () => flutter({ size: [7, 12], vy: [42, 78], sway: 56, spin: 1.6, shape: [shapes.maple, shapes.maple, shapes.ginkgo], colors: ['rgba(196,72,46,0.72)', 'rgba(222,112,48,0.72)', 'rgba(232,164,52,0.72)', 'rgba(170,50,40,0.7)'] }),
    'green-leaves': () => flutter({ size: [5, 8], vy: [30, 55], sway: 40, shape: shapes.leaf, colors: ['rgba(96,150,80,0.6)', 'rgba(130,176,90,0.6)'] }),
    confetti: () => flutter({ size: [5, 8], vy: [45, 80], sway: 34, spin: 3, shape: shapes.confetti, colors: fx => pick(PALETTES[String(fx?.params.palette || 'kohaku')] || PALETTES.kohaku) }),
    tanzaku: () => flutter({ size: [7, 10], vy: [22, 40], sway: 36, spin: 0.6, shape: shapes.tanzaku, colors: ['rgba(70,120,200,0.75)', 'rgba(210,60,60,0.72)', 'rgba(236,196,60,0.8)', 'rgba(250,250,250,0.95)', 'rgba(140,90,190,0.72)'] }),
    eggs: () => flutter({ size: [6, 9], vy: [24, 40], sway: 22, spin: 0.5, flip: false, shape: shapes.egg, colors: ['rgba(246,182,200,0.85)', 'rgba(170,210,240,0.85)', 'rgba(250,226,140,0.85)', 'rgba(190,226,170,0.85)'] }),
    hearts: () => { const up = movement.rise([22, 42], 0.9); return particleSystem({
        spawn(p, env, initial) { up.spawn(p, env, initial); p.r = rand(5, 10) * env.scale; p.c = pick(['rgba(232,96,130,0.75)', 'rgba(246,150,170,0.8)', 'rgba(214,70,110,0.7)']); p.rot = rand(-0.3, 0.3); },
        step: (p, dt, env) => up.step(p, dt, env),
        draw(ctx, p) { ctx.globalAlpha *= p.fade ?? 1; ctx.translate(p.x, p.y); ctx.rotate(p.rot + Math.sin(p.ph) * 0.2); ctx.fillStyle = p.c; heartPath(ctx, p.r); ctx.fill(); },
    }); },
    beans: () => particleSystem({
        spawn(p, env, initial) { p.x = rand(0.05, 0.95) * env.w; p.y = env.h + 10; p.vx = rand(-90, 90); p.vy = -rand(360, 560) * Math.sqrt(env.h / 900); p.delay = initial ? rand(0, 3) : rand(0.2, 2.5); p.r = rand(3, 4.5) * env.scale; p.rot = rand(0, TAU); },
        step(p, dt, env) { if ((p.delay -= dt) > 0) return false; p.vy += 520 * Math.sqrt(env.h / 900) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4; return p.y > env.h + 20 && p.vy > 0; },
        draw(ctx, p) { if (p.delay > 0) return; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = 'rgba(214,176,112,0.95)'; ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.15, p.r, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(160,120,60,0.6)'; ctx.beginPath(); ctx.ellipse(p.r * 0.3, 0, p.r * 0.25, p.r * 0.5, 0, 0, TAU); ctx.fill(); },
    }),
    bats: () => particleSystem({
        spawn(p, env, initial) { p.dir = Math.random() < 0.5 ? 1 : -1; p.x = initial ? rand(0, env.w) : p.dir > 0 ? -30 : env.w + 30; p.y0 = rand(0.08, 0.55) * env.h; p.y = p.y0; p.v = rand(60, 110); p.ph = rand(0, TAU); p.s = rand(0.7, 1.2) * env.scale; },
        step(p, dt, env) { p.ph += dt * 10; p.x += p.dir * p.v * dt; p.y = p.y0 + Math.sin(p.x * 0.012) * 26; return p.x < -40 || p.x > env.w + 40; },
        draw(ctx, p) {
            const f = Math.sin(p.ph) * 0.7; ctx.translate(p.x, p.y); ctx.scale(p.dir * p.s, p.s); ctx.fillStyle = 'rgba(58,40,72,0.7)';
            ctx.beginPath(); ctx.ellipse(0, 0, 3, 4.5, 0, 0, TAU); ctx.fill();
            for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -1); ctx.quadraticCurveTo(d * 9, -9 * f - 4, d * 18, -6 * f); ctx.quadraticCurveTo(d * 13, 1, d * 11, 3); ctx.quadraticCurveTo(d * 6, 0, 0, 2); ctx.fill(); }
        },
    }),
    'light-motes': () => glowSystem({ color: 'rgba(250,200,110,0.8)', size: [2, 4], move: movement.rise([8, 18], 1), twinkle: 1.5 }),
    fireflies: () => glowSystem({ color: 'rgba(190,226,70,0.95)', size: [2.2, 3.4], move: movement.wander, twinkle: 2.6 }),
    sparkles: () => glowSystem({ color: fx => pick(PALETTES[String(fx?.params.palette || 'warm')] || PALETTES.warm), size: [2, 3.6], move: movement.drift, twinkle: 3,
        extra(ctx, p, a) { ctx.save(); ctx.translate(p.x, p.y); ctx.scale(0.5 + a * 0.6, 0.5 + a * 0.6); ctx.fillStyle = p.c; starPath(ctx, p.s * 2.4, 4, 0.22); ctx.fill(); ctx.restore(); } }),
    'star-glints': () => glowSystem({ color: () => pick(['rgba(240,200,90,0.9)', 'rgba(190,200,240,0.9)']), size: [2.4, 4], move: movement.rise([6, 14], 1), twinkle: 2.2,
        extra(ctx, p) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.tw * 0.1); ctx.fillStyle = p.c; starPath(ctx, p.s * 1.9); ctx.fill(); ctx.restore(); } }),
    lanterns: () => glowSystem({ color: 'rgba(255,150,70,0.7)', size: [5, 8], move: movement.rise([10, 22], 1), twinkle: 1.2,
        extra(ctx, p) { ctx.save(); ctx.translate(p.x, p.y); const w = p.s * 1.3, h = p.s * 1.8, g = ctx.createLinearGradient(0, -h, 0, h); g.addColorStop(0, 'rgba(255,210,140,0.95)'); g.addColorStop(1, 'rgba(232,110,50,0.95)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w * 0.8, -h); ctx.lineTo(w * 0.8, -h); ctx.lineTo(w, h); ctx.lineTo(-w, h); ctx.closePath(); ctx.fill(); ctx.restore(); } }),
    'spooky-motes': () => glowSystem({ color: () => pick(['rgba(240,130,40,0.75)', 'rgba(150,90,200,0.7)']), size: [2.5, 4], move: movement.rise([8, 16], 0.9), twinkle: 1.8 }),
    embers: () => glowSystem({ color: () => pick(['rgba(255,120,40,0.95)', 'rgba(255,180,60,0.95)', 'rgba(230,70,30,0.9)']), size: [1.6, 3], move: movement.rise([40, 90], 0.7), twinkle: 7 }),
};
/** @param {string} hex #RRGGBB @param {number} a */
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

// ─── renderer ──────────────────────────────────────────────────────────────
class FxRenderer {
    /** @param {HTMLCanvasElement} back @param {HTMLCanvasElement} front @param {{maxDpr:number, reducedMotion:boolean}} opts */
    constructor(back, front, opts) {
        this.back = back; this.front = front; this.opts = opts;
        this.bctx = /** @type {CanvasRenderingContext2D} */ (back.getContext('2d'));
        this.fctx = /** @type {CanvasRenderingContext2D} */ (front.getContext('2d'));
        /** @type {Map<string, {sys:ReturnType<typeof SYSTEMS[string]>, fx:Effect, alpha:number, dying:boolean}>} */
        this.systems = new Map();
        /** @type {Env} */
        this.env = { w: 0, h: 0, dpr: 1, t: 0, scale: 1, wind: { x: 0, strength: 0 }, daylight: 1, margin: 0, frontFlash: 0, headerH: 56 };
        this.raf = 0; this.last = 0; this.running = false;
        this.onResize = () => { cancelAnimationFrame(this.resizeRaf); this.resizeRaf = requestAnimationFrame(() => this.resize()); };
        this.onVisibility = () => { if (document.hidden) this.stop(); else this.start(); };
        addEventListener('resize', this.onResize, { passive: true });
        document.addEventListener('visibilitychange', this.onVisibility);
        this.resize();
    }
    resize() {
        const dpr = Math.min(devicePixelRatio || 1, this.opts.maxDpr), w = innerWidth, h = innerHeight;
        Object.assign(this.env, { w, h, dpr, scale: clamp(Math.min(w, h) / 820, 0.72, 1.15), margin: Math.max(0, (w - CONTENT_WIDTH) / 2), headerH: document.querySelector('header')?.getBoundingClientRect().height || 56 });
        for (const c of [this.back, this.front]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
        for (const s of this.systems.values()) s.sys.resize?.(this.env);
        if (!this.running) this.frame(performance.now(), true);
    }
    /** @param {Experience} exp */
    setExperience(exp) {
        this.env.wind = exp.wind; this.env.daylight = exp.daylight;
        const ids = new Set();
        for (const fx of exp.effects) {
            const make = SYSTEMS[fx.id];
            if (!make) continue;
            ids.add(fx.id);
            let s = this.systems.get(fx.id);
            if (!s) { s = { sys: make(this.env), fx, alpha: 0, dying: false }; this.systems.set(fx.id, s); }
            s.fx = fx; s.dying = false; s.sys.sync(fx, this.env);
        }
        for (const id of this.systems.keys()) if (!ids.has(id)) this.systems.delete(id);   // never two seasons at once
        if (this.opts.reducedMotion) { for (const s of this.systems.values()) s.alpha = s.dying ? 0 : s.fx.opacity; this.frame(performance.now(), true); }
        else this.start();
    }
    start() {
        if (this.running || document.hidden || this.opts.reducedMotion) return;
        this.running = true; this.last = performance.now();
        const loop = now => { if (!this.running) return; this.frame(now, false); this.raf = requestAnimationFrame(loop); };
        this.raf = requestAnimationFrame(loop);
    }
    stop() { this.running = false; cancelAnimationFrame(this.raf); }
    destroy() { this.stop(); removeEventListener('resize', this.onResize); document.removeEventListener('visibilitychange', this.onVisibility); this.systems.clear(); }

    /** @param {number} now @param {boolean} still draw one frame without advancing motion */
    frame(now, still) {
        const env = this.env, dt = still ? 0 : Math.min(0.05, (now - this.last) / 1000); this.last = now; env.t += dt; env.frontFlash = 0;
        const reduced = this.opts.reducedMotion;
        for (const [ctx] of [[this.bctx], [this.fctx]]) { ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0); ctx.clearRect(0, 0, env.w, env.h); }
        const ordered = [...this.systems.entries()].sort((a, b) => a[1].fx.zIndex - b[1].fx.zIndex);
        for (const [id, s] of ordered) {
            const targetA = s.dying ? 0 : s.fx.opacity;
            s.alpha += (targetA - s.alpha) * (still ? 1 : clamp(dt / 0.4));   // quick fade-in
            if (s.dying && s.alpha < 0.01) { this.systems.delete(id); continue; }
            if (reduced && s.fx.layer === 'front') continue;   // reduced motion: static atmosphere only
            if (dt) s.sys.update(dt, env, s.fx);
            const ctx = s.fx.layer === 'back' ? this.bctx : this.fctx;
            ctx.save(); ctx.globalAlpha = s.alpha;
            s.sys.draw(ctx, env, s.fx); ctx.restore();
        }
        if (env.frontFlash > 0) { this.fctx.fillStyle = `rgba(230,236,255,${env.frontFlash.toFixed(3)})`; this.fctx.fillRect(0, 0, env.w, env.h); }
        if (!this.systems.size) this.stop();
    }
}

Object.assign(THK, { FxRenderer });
})();
