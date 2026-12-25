/** 随机底图：256×256，同一格永远同一个数 */
export function hashByte(x: number, y: number): number {
    let v = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) & 255;
}
