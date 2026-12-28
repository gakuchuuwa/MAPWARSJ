/** 当前跟拍军团 id（无跟拍时返回 null） */
export function getFollowedArmyId(): string | null {
    return (window as any).game?.cameraFollowUI?.getFollowedArmyId?.()
        ?? (window as any).game?.playerHero?.getHostLegionId?.()
        ?? null;
}

/** 大地图飘小字：补给、减员等后勤事件的克制提示（小号宋体、短动画）。 */
export function spawnMapFloatingSmallText(lat: number, lng: number, text: string, color: string): void {
    const map = (window as any).game?.map?.getLeafletMap?.();
    if (!map) return;

    // 只有在镜头范围内才飘，零干扰
    const bounds = map.getBounds();
    if (!bounds || !bounds.contains([lat, lng])) return;

    const container = map.getPanes().popupPane;
    if (!container) return;

    const point = map.latLngToLayerPoint([lat, lng]);

    const el = document.createElement('div');
    el.innerText = text;
    el.style.position = 'absolute';
    el.style.left = `${point.x}px`;
    el.style.top = `${point.y - 24}px`; // 军团头顶略低处起飘
    el.style.fontFamily = "'SimSun', 'Songti SC', serif";
    el.style.fontSize = '12px';
    el.style.fontWeight = '600';
    el.style.color = color;
    el.style.textShadow = '0 1px 2px rgba(0,0,0,0.8)'; // 仅留可读性底影
    el.style.pointerEvents = 'none';
    el.style.whiteSpace = 'nowrap';
    el.style.zIndex = '999';

    container.appendChild(el);

    // 克制的“缓升 + 渐隐”，无弹出、无放大脉冲
    el.animate([
        { opacity: 0, transform: 'translate(-50%, 0)' },
        { opacity: 0.9, transform: 'translate(-50%, -10px)', offset: 0.2 },
        { opacity: 0.9, transform: 'translate(-50%, -22px)', offset: 0.75 },
        { opacity: 0, transform: 'translate(-50%, -30px)' }
    ], {
        duration: 1600,
        easing: 'ease-out',
        fill: 'forwards'
    });

    setTimeout(() => {
        if (el.parentNode) {
            el.parentNode.removeChild(el);
        }
    }, 1700);
}
