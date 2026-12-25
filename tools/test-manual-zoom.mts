import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRATEGIC_MAX_ZOOM } from '../src/config/StrategicView';

// 检查战略镜头各入口，禁止定位或跟拍重新指定固定层级。
assert.equal(STRATEGIC_MAX_ZOOM, 13);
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
console.log('战略地图手动缩放与跟拍入口检查通过');
