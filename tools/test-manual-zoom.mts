import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRATEGIC_MAX_ZOOM } from '../src/config/StrategicView';
import { COLUMN_DEPLOY_KM, columnDeployKm, JOINED_ZOOM, JoinLegionZoom, MARCH_OVER_BATTLE, marchPace, SOLO_ZOOM } from '../src/app/JoinLegionZoom';
import { STRATEGIC_ARMY_SCALE, strategicZoomScale } from '../src/map/strategicSpriteScale';
import { GameConfig, MOVEMENT_MATRIX, PLAYER_SPEED_TIERS } from '../src/config/GameConfig';
import { DE_RULER_K } from '../src/ui/scene13/Scene13CombatMath';

assert.equal(STRATEGIC_MAX_ZOOM, 13);
// 据点与军团以 9 级为基准，连续缩放要平滑，12 级以后不再放大。
const scales = [0.75, 1, 1.35, 1.7, 2, 2];
for (const [i, expected] of scales.entries()) {
    assert.equal(strategicZoomScale(i + 8), expected);
    if (i) assert.ok(Math.abs(strategicZoomScale(i + 7.5) - (scales[i - 1] + expected) / 2) < 1e-9);
}

// 级别只在乱斗入伍、离开那一下自动改，其余时候全由主人手动定（2026-12-29 主人定）。
{
    let zoom = 9, calls = 0;
    const map: any = { getZoom: () => zoom, setZoom: (z: number) => { zoom = z; calls++; return map; }, _animatingZoom: false };
    const cam = new JoinLegionZoom();
    const run = (joined: boolean, ready = true, frames = 5): void => { for (let i = 0; i < frames; i++) cam.tick(map, joined, ready); };
    zoom = 8; run(false);
    assert.equal(zoom, 8, '没入过伍，不许动级别');
    run(true);
    assert.deepEqual([zoom, calls], [JOINED_ZOOM, 1], '入伍推到 10，只推一次');
    zoom = 12; run(true);
    assert.equal(zoom, 12, '随军途中滚轮调过，就停在那一级');
    run(false);
    assert.equal(zoom, SOLO_ZOOM, '离开军团回 9');
    zoom = 11; run(false);
    assert.equal(zoom, 11, '单骑途中滚轮调过，就停在那一级');
    run(true, false);
    assert.equal(zoom, 11, '战术画面盖着地图或镜头没跟着玩家，先不动');
    run(true);
    assert.equal(zoom, JOINED_ZOOM, '回到战略地图再推');
    run(false, false); run(true, false); calls = 0; run(true);
    assert.deepEqual([zoom, calls], [JOINED_ZOOM, 0], '盖着的时候离开又入了别家，回来不来回跳');
    map._animatingZoom = true; run(false);
    assert.equal(zoom, JOINED_ZOOM, '滚轮动画没走完先等着');
    map._animatingZoom = false; run(false);
    assert.equal(zoom, SOLO_ZOOM, '动画走完再改，不能漏掉');
}

// 推近后行军放慢：10 级起，步兵、骑兵在屏幕上走的都是战场步速的同一个倍数（差不过一成）；9 级和更远不变。
for (const z of [7, 8, 9]) assert.equal(marchPace(z), 1);
{
    const cosLat = Math.cos(36 * Math.PI / 180);   // 北纬 36 度；东西、南北各方向取平均
    let stretch = 0;
    for (let i = 0; i < 360; i++) stretch += Math.hypot(Math.cos(i * Math.PI / 180), Math.sin(i * Math.PI / 180) / cosLat) / 360;
    for (const z of [10, 11, 12]) for (const [name, spd, march] of [
        ['步兵', 38, MOVEMENT_MATRIX.INFANTRY.plain], ['骑兵', 56, MOVEMENT_MATRIX.CAVALRY.plain],
    ] as const) {
        const battle = spd * DE_RULER_K * GameConfig.COMBAT.SCENE13_TIME_SCALE * STRATEGIC_ARMY_SCALE * strategicZoomScale(z);
        const onMap = PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED * march * 256 * 2 ** z / 360 * stretch * marchPace(z);
        assert.ok(Math.abs(onMap / battle / MARCH_OVER_BATTLE - 1) < 0.1, `${z} 级${name}行军 ${onMap.toFixed(0)} 像素每秒，战场上是 ${battle.toFixed(0)}`);
    }
}

// 推近后变阵的距离跟着缩短：各级按人马大小看一样远，又要够后排走完归位那一段。
for (const z of [7, 8, 9]) assert.equal(columnDeployKm(z), COLUMN_DEPLOY_KM);
for (const z of [10, 11, 12]) {
    const km = columnDeployKm(z);
    assert.ok(km < columnDeployKm(z - 1), `${z} 级变阵距离没有缩短`);
    assert.ok(Math.abs(km * 2 ** (z - 9) / strategicZoomScale(z) - COLUMN_DEPLOY_KM) < 1e-9);
    const seconds = km / 111 / (PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED * MOVEMENT_MATRIX.CAVALRY.plain * marchPace(z));
    // 末位隔 9 个兵距、后排落在中心后约 1.6 个，每秒走 9 个，后排再晚动 0.26 秒
    assert.ok(seconds > (9 - 1.6) / 9 + 0.26, `${z} 级最快的骑兵只有 ${seconds.toFixed(2)} 秒，来不及列完阵`);
}

// 检查战略镜头各入口：除上面那一条，禁止定位或跟拍重新指定固定层级。
for (const file of [
    'app/GameApp', 'app/GameAppLoop', 'app/GameInputManager', 'map/GameMap',
    'map/MonumentLayer', 'quickbattle/QuickBattle', 'ui/ChangpingViewer', 'ui/CameraFollowUI',
]) {
    const source = readFileSync(new URL('../src/' + file + '.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\bzoomController\b|\.setZoom\s*\(|\.fitBounds\s*\(/, file);
    assert.doesNotMatch(source, /\.(?:setView|flyTo)\([^;]*?\],\s*\d|\.flyTo\([^;]*?\bzoom\s*:/, file);
    if (file === 'app/GameAppLoop') {
        assert.match(source, /tickFollowCamera\(/);
        assert.equal(source.match(/const gameDelta = deltaTime \* strategicSpeed\(app\);/g)?.length, 2, '前台、后台两处推进要用同一个快慢');
        assert.match(source, /joinLegionZoom\.tick\(\s*app\.map\.getLeafletMap\(\),\s*getGameMode\(\) === 'melee' && !!app\.playerHero\?\.isAttached\(\),/);
        assert.match(source, /const zoom = map\.getZoom\(\);[^}]*map\.setView\(target, zoom,/);
    }
}
// 商队、商船、走兽、云团推近后跟军团一起放慢（2026-12-29 主人「当ZOOM放大，所有速度都要降低吧？」）
for (const file of ['TradeTrafficLayer', 'AnimalAmbientLayer', 'WeatherLayer']) {
    assert.match(readFileSync(new URL('../src/map/' + file + '.ts', import.meta.url), 'utf8'), /\* marchPace\(/, file + ' 推近后没有放慢');
}
console.log('战略地图据点与军团倍率、手动缩放与跟拍入口检查通过');
