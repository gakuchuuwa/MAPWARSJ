/**
 * 🔴 [2026-10-13 主人令] 海洋生物（海豚/抹香鲸/海龟）只在大洋与边缘海生成：
 *    排除里海（Caspian Basin）、死海（Dead Sea）等海拔在 0 以下但与大洋不相通的内陆封闭咸水盆地。
 */
export function isOpenOcean(lat: number, lng: number): boolean {
    // 里海盆地（36.5°N~47.5°N, 46.5°E~55.0°E）：内陆咸水湖，无鲸鱼/海豚/海龟
    if (lat >= 36.5 && lat <= 47.5 && lng >= 46.5 && lng <= 55.0) return false;
    // 死海（31.0°N~31.9°N, 35.2°E~35.7°E）：极咸内陆湖
    if (lat >= 31.0 && lat <= 31.9 && lng >= 35.2 && lng <= 35.7) return false;
    // 其余海拔在 0 以下、水体掩膜又是水、但不通大洋的内陆湖（同样会被 isSeaAt 误判成海）：
    if (lat >= 32.6 && lat <= 33.0 && lng >= 35.4 && lng <= 35.7) return false;       // 加利利海（−210m）
    if (lat >= 33.0 && lat <= 33.6 && lng >= -116.2 && lng <= -115.6) return false;   // 索尔顿湖（−70m，美国加州）
    if (lat >= 11.4 && lat <= 11.9 && lng >= 42.2 && lng <= 42.6) return false;       // 阿萨勒湖（−155m，吉布提）
    if (lat >= 18.3 && lat <= 18.7 && lng >= -71.9 && lng <= -71.4) return false;     // 恩里基略湖（−40m，多米尼加）
    if (lat >= 29.0 && lat <= 29.7 && lng >= 30.2 && lng <= 31.1) return false;       // 加龙湖、古莫伊利斯湖与拉扬洼地（埃及法尤姆）
    return true;
}
