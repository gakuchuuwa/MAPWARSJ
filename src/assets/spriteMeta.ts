/** 重试间隔（毫秒）。四次都读不到才算失败。 */
const RETRY_DELAYS_MS = [300, 1000, 3000];

/**
 * 读兵模素材目录的帧框表 `_meta.json`（每帧多宽、脚底在哪）。
 *
 * 🔴 [2026-12-24 主人报「帕加马军团士兵兵模显示有问题」] 原来读失败一律当成「这个目录没有帧框表」，
 *    兵种就按正方形切图存进缓存，直到刷新网页都是半个人、孤零零的矛尖。
 *    现在分两种：确实没有 → 返回 null；没读到（断网、服务器忙、内容不完整）→ 重试，仍不行就抛错，
 *    调用方不许把它当成「没有帧框表」。
 */
export async function fetchSpriteMeta(dir: string): Promise<any | null> {
    for (let attempt = 0; ; attempt++) {
        try {
            const res = await fetch(`${dir}_meta.json`);
            if (res.status === 404) return null;
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            // 开发服务器对不存在的文件回的是首页 HTML（状态 200）
            if ((res.headers.get('content-type') ?? '').includes('text/html')) return null;
            return await res.json();
        } catch (e) {
            if (attempt >= RETRY_DELAYS_MS.length) throw e;
            await new Promise<void>((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
        }
    }
}
