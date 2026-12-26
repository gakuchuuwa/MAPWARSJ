/**
 * 战略地图上的战场标记：一个小村子（2026-12-26 主人「据点中，小村子那种也行，或者放个小房子就行。比城寨还小」）。
 *   - 几间当地民居、一条土路，没有墙没有旗；和据点同一套画法（tools/topdown-cities/plan.mjs 的 village），跟着据点一起出图。
 *   - 房子样式取最近据点的文化、打仗那一年的样貌；每种 3 个变体，按战场固定，不镜像（光影画死在图里）。
 *   - 是哪一仗由下面的名字标牌说。
 */
import type { BattlefieldData } from '../data/Battlefields';
import { PAINTED_CITY_DIM, PAINTED_CITY_ERA } from '../data/paintedCitiesManifest.generated';
import { nearestCityCulture, PAINTED_CITY_DIR } from './paintedCities';

/** 标记占的屏幕尺寸（像素）：村子本身的大小，不含图四周的空白 */
export const BATTLEFIELD_MARK_SIZE: [number, number] = [44, 34];

const srcCache = new Map<string, string>();
/** 小村子图，村子中心对准容器中心 */
export function battlefieldMarkHtml(b: Pick<BattlefieldData, 'id' | 'lat' | 'lng' | 'scriptYear'>): string {
    let src = srcCache.get(b.id);
    if (!src) {
        const culture = nearestCityCulture(b.lat, b.lng) ?? 'CENTRAL', turn = PAINTED_CITY_ERA[culture];
        const variant = [...b.id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % 3;
        src = `${PAINTED_CITY_DIR}/${culture}_v${turn !== undefined && b.scriptYear < turn ? 'e' : 'l'}${variant}_b.webp`;
        srcCache.set(b.id, src);
    }
    const { w, h, cy } = PAINTED_CITY_DIM.v;
    return `<img src="${src}" alt="" draggable="false" style="position:absolute;left:50%;top:50%;width:${w}px;height:${h}px;margin:${-cy}px 0 0 ${-w / 2}px;max-width:none;pointer-events:none;">`;
}
