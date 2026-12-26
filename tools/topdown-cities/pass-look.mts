/**
 * 险要（关隘）朝哪边、哪一侧临水，给 plan-jobs.mts 用；只读道路数据。
 *   - 名关按史书和真实地形逐座点名（NAMED）；没点名的按穿过它的陆路推。
 *   - 朝向分 8 档，每档 22.5 度，从东西向起、在屏幕上顺时针转：0 东西、2 西北—东南、4 南北、6 东北—西南，单数是两档之间。
 *   - 图号＝朝向 + 8×临水侧：0 两侧都是山，1、2 是一侧临水（顺着朝向站，1＝左手边，2＝右手边；朝向 0 时 1＝北、2＝南）。
 */
import { VECTOR_ROAD_DATA } from '../../src/data/VectorRoadData';

export const AXES = 8;
const NAMES = ['东西', '西北西—东南东', '西北—东南', '西北北—东南南', '南北', '东北北—西南南', '东北—西南', '东北东—西南西'];
export const axisName = (n: number): string => NAMES[n % AXES];
type Compass = '北' | '东北' | '东' | '东南' | '南' | '西南' | '西' | '西北';
const DIR: Record<Compass, [number, number]> = { 北: [0, -1], 东北: [1, -1], 东: [1, 0], 东南: [1, 1], 南: [0, 1], 西南: [-1, 1], 西: [-1, 0], 西北: [-1, -1] };

/** 据点 id → 朝向档、临水那一侧（没有就是两侧都是山）、依据 */
export const NAMED: Record<string, { axis: number; water?: Compass; why: string }> = {
    city_hanguguan: { axis: 0, water: '北', why: '关门朝东，函谷道东西走；东临绝涧、南接秦岭、北塞黄河' },
    city_tongguan: { axis: 0, water: '北', why: '北临黄河、南踞山腰，东西两门当大道' },
    city_hulaoguan: { axis: 0, water: '北', why: '黄河南岸、嵩山北麓，东西孔道' },
    city_juyongguan: { axis: 3, why: '关沟自南口向西北上八达岭，南北两座关门' },
    city_yanmenguan: { axis: 3, why: '勾注山陉道，南下代州、北出广武' },
    city_jianmenguan: { axis: 4, why: '大剑山东西横亘，峭壁中断成一道南北缺口，关楼朝北' },
    city_shanhaiguan: { axis: 7, water: '南', why: '燕山与渤海之间的走廊，东门朝辽西，南面是海' },
    city_ningyuan: { axis: 6, water: '东南', why: '辽西走廊，东南临海对觉华岛' },
    city_jiuquan: { axis: 0, why: '祁连山与黑山之间的走廊，关城开东西两门' },
    city_yangguan: { axis: 7, why: '东北通敦煌，西南出南道' },
    city_dasanguan: { axis: 6, why: '清姜河谷，东北下宝鸡、西南上凤州' },
    city_xiaoguan: { axis: 4, why: '陇山缺口，南来泾水、北下清水河' },
    city_jingxingguan: { axis: 7, why: '井陉东口，西入太行、东出真定' },
    city_pingxingguan: { axis: 7, why: '灵丘与繁峙之间的谷道' },
    city_ningwuguan: { axis: 5, why: '恢河谷，东北通朔州、西南通静乐' },
    city_tianjinguan: { axis: 4, why: '太行陉，北泽州、南怀州' },
    city_mulingguan: { axis: 4, why: '沂山缺口，北临朐、南沂水' },
    city_qingshiguan: { axis: 5, why: '北博山、南莱芜的山谷' },
    city_dusong: { axis: 3, why: '北安吉、南临安的岭道' },
    city_mianzhuguan: { axis: 6, why: '金牛道沿龙门山脚东北—西南走' },
    city_guangchengguan: { axis: 2, why: '西北洛阳、东南汝州' },
    city_lingshiguan: { axis: 5, water: '西', why: '雀鼠谷，西侧就是汾河' },
    city_gaoque: { axis: 3, why: '阴山中断成缺口，横穿山脉' },
    city_jilusai: { axis: 2, why: '哈隆格乃峡口，自西北山中出到东南平地' },
    city_lulong_pass: { axis: 5, why: '滦河谷，南迁西、北宽城' },
    city_guyanguan: { axis: 6, why: '湘桂走廊，东北兴安、西南灵川' },
    city_hengpuguan: { axis: 4, why: '大庾岭道，北南安、南南雄' },
    city_zhennanguan: { axis: 4, why: '两山夹峙，关门朝南，北凭祥、南谅山' },
    city_qingxiguan: { axis: 4, why: '清溪道南北走' },
    city_shengjingguan: { axis: 0, why: '山岭南北走，滇黔驿道东西翻过' },
    city_fuwa: { axis: 0, why: '关原东西走廊，东山道' },
    city_cheollyeong: { axis: 4, why: '太白山脉岭道，北安边、南淮阳' },
    city_keyimen: { axis: 4, water: '东', why: '西靠贺兰山、东临黄河' },
    city_huangxiguan: { axis: 5, water: '东', why: '连江入北江口，东侧是北江' },
    city_baidicheng2: { axis: 0, water: '南', why: '南临长江夔门' },
    city_fankou: { axis: 1, water: '北', why: '长江南岸' },
    city_chijianguan: { axis: 6, water: '东南', why: '关门海峡北岸' },
    city_katsuyama: { axis: 5, water: '西', why: '西临日本海' },
    city_pinghaiwei: { axis: 1, water: '南', why: '平海湾北岸' },
    city_daerban: { axis: 3, water: '东', why: '高加索山与里海之间的窄道，东面是海' },
    city_baku: { axis: 1, water: '南', why: '里海湾岸' },
    city_kanafeng: { axis: 5, water: '西', why: '梅奈海峡东岸' },
    city_labate: { axis: 6, water: '西北', why: '大西洋岸' },
    city_peiluximu: { axis: 1, water: '北', why: '尼罗河东口海岸' },
    city_khotyn: { axis: 0, water: '北', why: '德涅斯特河南岸' },
    city_delusitaer: { axis: 0, water: '北', why: '多瑙河南岸' },
    city_baba_vida: { axis: 5, water: '东', why: '多瑙河西岸' },
    city_vetera: { axis: 2, water: '东北', why: '莱茵河左岸' },
    city_rahba: { axis: 2, water: '东北', why: '幼发拉底河西岸' },
    city_saerkeer: { axis: 7, water: '南', why: '顿河岸边渡口' },
};

const toPx = (lat: number, lng: number): [number, number] => { const s = Math.sin(lat * Math.PI / 180); return [(lng + 180) / 360 * 131072, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 131072]; };
/** 离开关口多远（zoom 9 像素）时取路的方向 */
const REACH = 60;

/** 附近陆路离开关口的方向（屏幕弧度，y 向下） */
export function roadAngles(lat: number, lng: number): number[] {
    const [cx, cy] = toPx(lat, lng), out: number[] = [];
    for (const f of VECTOR_ROAD_DATA.features) {
        const px = f.geometry.coordinates.map(p => { const q = toPx(p[1], p[0]); return [q[0] - cx, q[1] - cy] as [number, number]; });
        let near = 0; for (let i = 1; i < px.length; i++) if (Math.hypot(...px[i]) < Math.hypot(...px[near])) near = i;
        if (Math.hypot(...px[near]) > 22) continue;
        for (const step of [-1, 1]) { // 从最近点往两头走，走出约一座关的范围，取那时的方向
            let i = near; while (i + step >= 0 && i + step < px.length && Math.hypot(px[i][0] - px[near][0], px[i][1] - px[near][1]) < REACH) i += step;
            const dx = px[i][0] - px[near][0], dy = px[i][1] - px[near][1]; if (Math.hypot(dx, dy) > 12) out.push(Math.atan2(dy, dx));
        }
    }
    return out;
}

/** 按陆路推的朝向（弧度）；没有路返回 null */
export function roadAxis(lat: number, lng: number): number | null {
    const a = roadAngles(lat, lng); if (!a.length) return null; if (a.length === 1) return a[0];
    let best = -1, i0 = 0, j0 = 1;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { let d = Math.abs(a[i] - a[j]) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; if (d > best) { best = d; i0 = i; j0 = j; } }
    // 两条路一来一去：取穿过去的那条线；两条路都朝同一侧走：关就朝着那一侧，不能横过来
    const s = best < Math.PI / 2 ? 1 : -1;
    return Math.atan2(Math.sin(a[i0]) + s * Math.sin(a[j0]), Math.cos(a[i0]) + s * Math.cos(a[j0]));
}

/** 这座险要用几号图 */
export function passLook(c: { id: string; lat: number; lng: number }): number {
    const named = NAMED[c.id], road = named ? null : roadAxis(c.lat, c.lng);
    const n = named ? named.axis : road === null ? 4 : ((Math.round(road / (Math.PI / AXES)) % AXES) + AXES) % AXES;
    if (!named?.water) return n;
    const a = n * Math.PI / AXES, [x, y] = DIR[named.water];
    return n + AXES * (-x * Math.sin(a) + y * Math.cos(a) < 0 ? 1 : 2);
}
