import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRATEGIC_MAX_ZOOM } from '../src/config/StrategicView';
import { strategicZoomScale } from '../src/map/strategicSpriteScale';

assert.equal(STRATEGIC_MAX_ZOOM, 13);
// 据点与军团以 9 级为基准，连续缩放要平滑，12 级以后不再放大。
const scales = [0.75, 1, 1.35, 1.7, 2, 2];
for (const [i, expected] of scales.entries()) {
    assert.equal(strategicZoomScale(i + 8), expected);
    if (i) assert.ok(Math.abs(strategicZoomScale(i + 7.5) - (scales[i - 1] + expected) / 2) < 1e-9);
}

// 检查战略镜头各入口，禁止定位或跟拍重新指定固定层级。
for (const file of [
    'app/GameApp', 'app/GameAppLoop', 'app/GameInputManager', 'map/GameMap',
    'map/MonumentLayer', 'quickbattle/QuickBattle', 'ui/ChangpingViewer', 'ui/CameraFollowUI',
]) {
    const source = readFileSync(new URL('../src/' + file + '.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\bzoomController\b|\.setZoom\s*\(|\.fitBounds\s*\(/, file);
    assert.doesNotMatch(source, /\.(?:setView|flyTo)\([^;]*?\],\s*\d|\.flyTo\([^;]*?\bzoom\s*:/, file);
    if (file === 'app/GameAppLoop') {
        assert.match(source, /tickFollowCamera\(/);
        assert.match(source, /const zoom = map\.getZoom\(\);[^}]*map\.setView\(target, zoom,/);
    }
}
console.log('战略地图据点与军团倍率、手动缩放与跟拍入口检查通过');
