/**
 * 海战场面飞鸟：复用陆战 Scene13 飞鸟表 / 成群 / fly⇄hover 巡航口径。
 * 坐标落在海战世界（0..NAVAL_WORLD_W × 0..NAVAL_WORLD_H）；画在船之上。
 */
import { animalHerdSize, wildPoolAt } from '../world/environment/animalCatalog';
import { ANIMAL_BASE_URL } from '../ui/scene13/Scene13CombatMath';
import { ensureCleanImage } from '../ui/scene13/Scene13SpriteCache';
import { animalDeOf, animalNativeAt, birdDir } from '../ui/scene13/Scene13Animals';
import type { AnimalAction, DecorSprite, TacticalAnimal } from '../ui/scene13/Scene13Types';
import { NAVAL_WORLD_W, NAVAL_WORLD_H } from './NavalBattleSim';

const BIRD_FLOCK_SPACING_PX = 14;
const BIRD_FORMATION_TOLERANCE_PX = 26;
const BIRD_CATCHUP_SPEED_MULT = 1.6;
const BIRD_LIFT_PX = 180;
/** 一场海战飞鸟群数（头鸟数） */
const FLOCK_COUNT_MIN = 3;
const FLOCK_COUNT_MAX = 5;

interface AnimalSheetMeta {
    frames: number;
    src_frames?: number;
    box_w: number;
    box_h: number;
    anchor_x: number;
    anchor_y: number;
}

interface AnimalBankEntry {
    img: HTMLImageElement | null;
    meta: AnimalSheetMeta | null;
    loading: boolean;
}

const animalBank = new Map<string, AnimalBankEntry>();
const animalMetaJson = new Map<string, any>();

function hash01(seed: string, n: number): number {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (n + 1) * 374761393, 1274126177);
    return ((h >>> 0) % 10000) / 10000;
}

function makeSprite(asset: string, x: number, y: number, frame: number): DecorSprite {
    return {
        asset,
        frame,
        x,
        y,
        flip: false,
        layer: 'world',
        z: 0,
        lift: BIRD_LIFT_PX,
        densityHash: frame,
        obstructionContactSec: 0,
        obstructionTouched: false,
        obstructionDisabled: true,
    };
}

function makeBird(
    species: string,
    x: number,
    y: number,
    hash: number,
    flockId: number,
    flockDX: number,
    flockDY: number,
): TacticalAnimal {
    const de = animalDeOf(species);
    const sprite = makeSprite(`ANIMAL:${species}/fly_0`, x, y, hash);
    return {
        sprite,
        species,
        kind: 'bird',
        action: 'fly',
        dir: 0,
        homeX: x,
        homeY: y,
        x,
        y,
        vx: 0,
        vy: 0,
        fleeTimer: 0,
        fleeDX: 0,
        fleeDY: 0,
        idleTimer: 2 + hash01(species, hash) * 3,
        wanderX: x,
        wanderY: y,
        animPhase: hash,
        hp: de.hp,
        atkNext: 0,
        flyX: x + Math.cos(hash * 0.1) * 400,
        flyY: y + Math.sin(hash * 0.1) * 400,
        hovering: false,
        flockId,
        flockDX,
        flockDY,
    };
}

/** 按战场经纬度生成本地飞鸟群（DE 表 + animalCatalog 区系） */
export function spawnNavalBirds(lat: number, lng: number, seed: string, winter = false): TacticalAnimal[] {
    const pool = wildPoolAt(lat, lng, winter).birds.filter((sp) => {
        const de = animalDeOf(sp);
        return de.kind === 'bird' && de.acts.includes('fly') && animalNativeAt(sp, lat, lng, undefined, winter);
    });
    if (!pool.length) return [];

    const flockN = FLOCK_COUNT_MIN + Math.floor(hash01(seed, 1) * (FLOCK_COUNT_MAX - FLOCK_COUNT_MIN + 1));
    const out: TacticalAnimal[] = [];
    let flockSeq = 0;
    const marginX = 280;
    const marginY = 220;

    let remaining = pool;
    for (let f = 0; f < flockN && remaining.length > 0; f++) {
        const species = remaining[Math.floor(hash01(seed, 10 + f) * remaining.length) % remaining.length];
        remaining = remaining.filter((sp) => sp !== species);
        const de = animalDeOf(species);
        if (!de.acts.includes('fly')) continue;
        const herdMax = animalHerdSize(species, 1);
        const herdMin = animalHerdSize(species, 0);
        const count = Math.max(
            herdMin,
            Math.min(herdMax, herdMin + Math.floor(hash01(seed, 20 + f) * (herdMax - herdMin + 1))),
        );
        const hx = marginX + hash01(seed, 30 + f) * (NAVAL_WORLD_W - marginX * 2);
        const hy = marginY + hash01(seed, 40 + f) * (NAVAL_WORLD_H - marginY * 2);
        const headAng = hash01(seed, 50 + f) * Math.PI * 2;
        const cos = Math.cos(headAng), sin = Math.sin(headAng);
        const flockId = ++flockSeq;
        const headHash = Math.floor(hash01(seed, 60 + f) * 1000);

        for (let k = 0; k < count; k++) {
            const row = Math.ceil(k / 2);
            const side = k % 2 === 1 ? 1 : -1;
            const back = row * BIRD_FLOCK_SPACING_PX;
            const across = k === 0 ? 0 : side * row * BIRD_FLOCK_SPACING_PX * 0.8;
            const offX = -back * cos - across * sin;
            const offY = -back * sin + across * cos;
            const bird = makeBird(species, hx + offX, hy + offY, headHash + k, flockId, offX, offY);
            bird.flyX = Math.min(NAVAL_WORLD_W - marginX, Math.max(marginX, hx + Math.cos(headAng) * 700));
            bird.flyY = Math.min(NAVAL_WORLD_H - marginY, Math.max(marginY, hy + Math.sin(headAng) * 700));
            out.push(bird);
            ensureNavalAnimalAsset(bird.sprite.asset);
        }
    }
    return out;
}

export function setNavalBirdAction(an: TacticalAnimal, want: AnimalAction): void {
    const de = animalDeOf(an.species);
    let act = want;
    if (!de.acts.includes(act)) act = de.acts[0];
    an.action = act;
    const asset = `ANIMAL:${an.species}/${act}_${an.dir}`;
    if (an.sprite.asset !== asset) {
        an.sprite.asset = asset;
        ensureNavalAnimalAsset(asset);
    }
}

/** 飞鸟巡航（与陆战 stepTacticalAnimals 鸟分支同口径，边界用海战世界） */
export function stepNavalBirds(list: TacticalAnimal[], dt: number): void {
    if (!list.length) return;
    const MARGIN = 120;
    const X0 = MARGIN, X1 = NAVAL_WORLD_W - MARGIN;
    const Y0 = MARGIN, Y1 = NAVAL_WORLD_H - MARGIN;

    const flockLeaders = new Map<number, TacticalAnimal>();
    for (const a of list) {
        if (a.sprite.destroyed || a.flockId === undefined) continue;
        if (!flockLeaders.has(a.flockId)) flockLeaders.set(a.flockId, a);
    }

    for (const an of list) {
        if (an.sprite.destroyed) continue;
        const de = animalDeOf(an.species);
        if (de.kind !== 'bird') continue;

        const leader = an.flockId !== undefined ? flockLeaders.get(an.flockId) : undefined;
        if (leader && leader !== an && !leader.sprite.destroyed) {
            const offX = an.flockDX ?? 0, offY = an.flockDY ?? 0;
            an.hovering = leader.hovering;
            an.flyX = leader.flyX + offX;
            an.flyY = leader.flyY + offY;
            let tx = an.flyX, ty = an.flyY;
            const slotX = leader.x + offX, slotY = leader.y + offY;
            const slotErr = Math.hypot(an.x - slotX, an.y - slotY);
            let spd = de.walk;
            if (slotErr > BIRD_FORMATION_TOLERANCE_PX) {
                tx = slotX;
                ty = slotY;
                spd = de.walk * BIRD_CATCHUP_SPEED_MULT;
            }
            const dx = tx - an.x, dy = ty - an.y, d = Math.hypot(dx, dy) || 1;
            an.x += (dx / d) * spd * dt;
            an.y += (dy / d) * spd * dt;
            an.dir = birdDir(dx, dy);
            an.sprite.x = an.x;
            an.sprite.y = an.y;
            setNavalBirdAction(an, an.hovering ? 'hover' : 'fly');
            continue;
        }

        an.idleTimer -= dt;
        const dx = an.flyX - an.x, dy = an.flyY - an.y, d = Math.hypot(dx, dy) || 1;
        if (d < 20 || an.idleTimer <= 0) {
            an.hovering = !an.hovering;
            an.idleTimer = 3 + Math.random() * 4;
            const ang = Math.random() * Math.PI * 2, r = 600 + Math.random() * 1000;
            an.flyX = Math.min(X1, Math.max(X0, an.x + Math.cos(ang) * r));
            an.flyY = Math.min(Y1, Math.max(Y0, an.y + Math.sin(ang) * r));
        }
        const curDx = an.flyX - an.x, curDy = an.flyY - an.y, curD = Math.hypot(curDx, curDy) || 1;
        an.x += (curDx / curD) * de.walk * dt;
        an.y += (curDy / curD) * de.walk * dt;
        an.dir = birdDir(curDx, curDy);
        an.sprite.x = an.x;
        an.sprite.y = an.y;
        setNavalBirdAction(an, an.hovering ? 'hover' : 'fly');
    }
}

export function ensureNavalAnimalAsset(asset: string): void {
    if (!asset.startsWith('ANIMAL:')) return;
    if (animalBank.has(asset)) return;
    const entry: AnimalBankEntry = { img: null, meta: null, loading: true };
    animalBank.set(asset, entry);

    const name = asset.slice('ANIMAL:'.length);
    const slash = name.indexOf('/');
    const species = slash >= 0 ? name.slice(0, slash) : name;
    const actDir = slash >= 0 ? name.slice(slash + 1) : 'fly_0';
    let actName = 'fly';
    let dirNum = 0;
    const under = actDir.lastIndexOf('_');
    if (under >= 0) {
        actName = actDir.slice(0, under);
        dirNum = parseInt(actDir.slice(under + 1), 10) || 0;
    }

    const loadMeta = async () => {
        if (animalMetaJson.has(species)) return animalMetaJson.get(species);
        try {
            const r = await fetch(`${ANIMAL_BASE_URL}${species}/_meta.json`);
            if (r.ok) {
                const j = await r.json();
                animalMetaJson.set(species, j);
                return j;
            }
        } catch { /* ignore */ }
        return null;
    };

    void loadMeta().then((m) => {
        if (!m) {
            entry.loading = false;
            return;
        }
        const actMeta = m[actName] ?? m.fly ?? m.hover;
        const d = actMeta?.dirs?.[String(dirNum)] ?? actMeta?.dirs?.[dirNum] ?? actMeta?.dirs?.['0'] ?? actMeta?.dirs?.[0];
        entry.meta = {
            frames: actMeta?.frames ?? 1,
            src_frames: actMeta?.src_frames ?? actMeta?.frames,
            box_w: d?.fw ?? 40,
            box_h: d?.fh ?? 40,
            anchor_x: d?.hx ?? 20,
            anchor_y: d?.hy ?? 35,
        };
        // 与陆战 Scene13 一致：SUCAI_ANIMAL/<种>/<动作>_<向>.png 横条多帧
        const url = `${ANIMAL_BASE_URL}${species}/${actName}_${dirNum}.png`;
        void ensureCleanImage(url, null).then((img) => {
            entry.img = img;
            entry.loading = false;
        });
    });
}

/** 画一只飞鸟（屏幕坐标；lift 抬高） */
export function drawNavalBird(
    ctx: CanvasRenderingContext2D,
    an: TacticalAnimal,
    sx: number,
    sy: number,
    scale: number,
    timeSec: number,
): void {
    ensureNavalAnimalAsset(an.sprite.asset);
    const entry = animalBank.get(an.sprite.asset);
    if (!entry?.img || !entry.meta || !entry.img.complete || !entry.img.naturalWidth) return;
    const m = entry.meta;
    const act = an.sprite.asset.split('/')[1]?.split('_')[0];
    const srcFrames = m.src_frames ?? m.frames;
    const downsampled = srcFrames > m.frames;
    const baseFps = downsampled ? 15 : ((act === 'fly' || act === 'hover') ? 15 : 15);
    const speedFactor = downsampled ? m.frames / srcFrames : 1;
    const fps = baseFps * speedFactor;
    const fr = Math.floor(timeSec * fps + an.sprite.frame) % Math.max(1, m.frames);
    const drawY = sy - BIRD_LIFT_PX * scale;
    ctx.drawImage(
        entry.img,
        fr * m.box_w, 0, m.box_w, m.box_h,
        sx - m.anchor_x * scale, drawY - m.anchor_y * scale,
        m.box_w * scale, m.box_h * scale,
    );
}
