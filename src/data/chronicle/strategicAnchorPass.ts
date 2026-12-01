/** 每次进入、离开据点范围算一次经过，取这次最接近据点的折线顶点。 */
export function findStrategicAnchorPass(
    distancesKm: readonly number[],
    passage: number,
): number {
    const enterKm = 18;
    const exitKm = 24;
    let visits = 0;
    let closestIndex = -1;
    for (let i = 0; i < distancesKm.length; i++) {
        const distance = distancesKm[i]!;
        if (closestIndex < 0 && distance <= enterKm) {
            visits++;
            closestIndex = i;
        } else if (closestIndex >= 0 && distance >= exitKm) {
            if (visits === passage) return closestIndex;
            closestIndex = -1;
        } else if (closestIndex >= 0 && distance < distancesKm[closestIndex]!) {
            closestIndex = i;
        }
    }
    return visits === passage ? closestIndex : -1;
}
