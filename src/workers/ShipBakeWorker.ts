/** 后台画战略地图的船：一次一条，画完把大图整张交回主线程 */
import { ShipBaker, type ShipBakeJob } from '../naval/fleet/ShipBaker';

let baker: ShipBaker | null = null;
self.onmessage = (e: MessageEvent<{ key: string; job: ShipBakeJob }>) => {
    const { key, job } = e.data;
    try {
        baker ??= new ShipBaker();
        const bake = baker.bake(job);
        (self as unknown as Worker).postMessage({ key, bake }, [bake.image, bake.cells.buffer as ArrayBuffer]);
    } catch (err) {
        // fatal＝连画布都开不了，主线程就别再派活了
        const fatal = !baker;
        baker = null;
        (self as unknown as Worker).postMessage({ key, error: String(err), fatal });
    }
};
