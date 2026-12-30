/**
 * 堡垒要塞每座的地势与形制，给 plan-jobs.mts 用。形制本身画在 fort-styles.mjs，这里只登记：
 *   site  h＝占山头、台地或人工丘，f＝平地（壕沟环绕）；
 *   water 堡边临河海的一侧：那一侧坡收得陡，把水面让出来；拿不准的不填；
 *   form  本文化通用形制以外的另一种堡；
 *   steps 形制换样的年份 [起始年, 是否早期样貌, form]，不填就按本文化换样貌的年份。
 * 新加要塞必须在这里补一行，否则 plan-jobs.mts 会报错。
 */
export type Compass = '北' | '东北' | '东' | '东南' | '南' | '西南' | '西' | '西北';
const DIRS: Compass[] = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
export const fortWater = (w?: Compass): number => w ? DIRS.indexOf(w) + 1 : 0;
export interface FortSite { site: 'h' | 'f'; water?: Compass; form?: string; steps?: [number, boolean, string?][]; why: string }

/** 鼎盛在早期、后来废弃的堡：一直用早期样貌，不换成后世形制 */
const EARLY: FortSite['steps'] = [[-9999, true]];

export const FORT_SITES: Record<string, FortSite> = {
    // 中国
    city_weirong: { site: 'f', why: '葫芦河川道里的夯土寨堡' },
    city_ningyuan: { site: 'f', water: '东南', why: '辽西走廊平地方城，东南临海' },
    city_baoanjun: { site: 'h', form: 'earth', why: '洛河上游山城军寨' },
    city_pinghaiwei: { site: 'h', water: '南', why: '平海湾北岸，石城随海岬起伏' },
    city_diaoyucheng: { site: 'h', water: '南', why: '钓鱼山，三江环绕，南临嘉陵江' },
    city_hailongtun: { site: 'h', why: '龙岩山孤峰绝顶' },
    city_baidicheng2: { site: 'h', water: '南', why: '白帝山，南临长江夔门' },
    city_fankou: { site: 'f', water: '北', why: '长江南岸' },
    city_shaxian: { site: 'f', why: '沙溪河谷戍堡' },
    city_xingxingxia: { site: 'h', form: 'beacon', why: '峡口山梁上一列烽燧' },
    city_jilusai: { site: 'f', steps: EARLY, why: '哈隆格乃峡口台地上的方形石障' },
    city_shoujiangcheng: { site: 'f', steps: EARLY, why: '阴山北麓草原上的障城' },
    city_guanglu_pass: { site: 'f', steps: EARLY, why: '塞口障城' },
    city_chijin: { site: 'f', why: '河西走廊平川里的卫堡' },
    city_juyansai: { site: 'f', steps: EARLY, why: '弱水尾闾平地障塞' },
    city_jingbianbao: { site: 'f', why: '毛乌素南缘营堡' },
    city_longtanshancheng: { site: 'h', why: '龙潭山山城' },
    city_salhu: { site: 'h', why: '萨尔浒山，浑河与苏子河汇口' },
    city_huifa: { site: 'h', why: '辉发河畔扈尔奇山，三道城垣' },
    city_guyangsai: { site: 'f', steps: EARLY, why: '城圐圙平地镇城' },
    city_wuchuanzhen: { site: 'f', steps: EARLY, why: '阴山北麓平地镇城' },
    city_xinghe: { site: 'f', why: '坝上平地所城' },
    city_duluohe: { site: 'f', why: '推河河谷戍堡' },
    city_mangkangzong: { site: 'h', why: '山顶宗堡' },
    city_wusun_beisai: { site: 'f', steps: EARLY, why: '天山北麓平地塞垒' },
    city_liugu: { site: 'h', steps: EARLY, why: '天山谷口戍垒' },
    city_dabancheng: { site: 'f', why: '白水涧道口的军台方堡' },
    city_hepancheng: { site: 'h', steps: EARLY, why: '塔什库尔干石头城，石丘之上' },
    city_gongzhubao: { site: 'h', steps: EARLY, why: '四千米高崖顶' },
    city_lianyun: { site: 'h', steps: EARLY, why: '瓦罕河南岸依山为栅' },
    // 朝鲜、日本
    city_beishacheng: { site: 'h', why: '大黑山，四面悬绝，唯西门可上' },
    city_pidao: { site: 'h', why: '椴岛山头营垒' },
    city_wugucheng: { site: 'h', why: '凤凰山环抱的包谷式石城' },
    city_ueda: { site: 'f', water: '西南', why: '平城，南面是千曲川尼渊断崖' },
    city_izumo: { site: 'h', form: 'yama', why: '月山山城，1611 年废城，没有近世天守' },
    city_yoshida: { site: 'h', form: 'yama', why: '郡山全山曲轮，1591 年移住广岛' },
    city_kasugayama: { site: 'h', form: 'yama', why: '土垒空堀山城，1607 年废城' },
    city_katsuyama: { site: 'h', water: '西', form: 'yama', why: '夷王山麓台地的馆，西临日本海' },
    city_asuka: { site: 'h', form: 'yama', why: '金刚山支脉绝壁' },
    city_akakinagusuku: { site: 'h', form: 'gusuku', why: '笠利后山的石垣城' },
    city_guizhicheng: { site: 'f', form: 'yama', why: '低湿地里的平城，四面沼泽' },
    // 南亚、西亚
    city_jinqi: { site: 'h', why: '拉贾吉里等三座石山' },
    city_atuoke: { site: 'h', water: '西', why: '印度河东岸山坡' },
    city_alamut: { site: 'h', why: '孤峰狭长山脊' },
    city_bam_citadel: { site: 'f', form: 'arg', why: '绿洲平地起高台，全用生土' },
    city_baku: { site: 'h', water: '南', why: '里海湾岸坡地' },
    city_rahba: { site: 'f', why: '沙漠边人工丘上的五边形堡，深壕环绕' },
    city_singara: { site: 'f', steps: EARLY, why: '辛贾尔山南麓平地军团营' },
    city_peiluximu: { site: 'f', water: '北', steps: EARLY, why: '尼罗河东口海岸平地' },
    city_tephrike: { site: 'h', why: '迪夫里伊峡谷石山' },
    city_waka: { site: 'h', why: '陶鲁斯山绝顶' },
    // 欧洲
    city_vetera: { site: 'f', steps: EARLY, why: '莱茵河左岸双军团大营' },
    city_malta: { site: 'h', water: '北', steps: [[-9999, true], [1072, false], [1530, false, 'malta']], why: '大港岬角；1530 年骑士团入驻后才有棱堡' },
    city_qaqun: { site: 'f', form: 'keep', why: '沙仑平原方主楼军堡' },
    city_kolossi: { site: 'f', form: 'keep', why: '海岸平原方主楼军堡' },
    city_kanafeng: { site: 'f', water: '西', steps: [[-9999, false, 'castra'], [1283, false]], why: '梅奈海峡岸边；此前是罗马边营塞贡提乌姆' },
    city_hawadeng: { site: 'h', why: '土墩圆主塔边堡' },
    city_buyiersi: { site: 'h', why: '怀伊河边大土墩' },
    city_kljuc: { site: 'h', why: '萨纳河谷石崖' },
    city_khotyn: { site: 'h', water: '北', why: '德涅斯特河南岸石崖' },
    city_bedzin: { site: 'h', why: '黑普热姆沙河边山丘' },
    city_hericourt: { site: 'h', why: '贝尔福山口西侧领主堡' },
    city_mengteluo: { site: 'f', water: '北', why: '塞纳、约讷两河汇口' },
    city_delusitaer: { site: 'f', water: '北', why: '多瑙河南岸' },
    city_baba_vida: { site: 'f', water: '东', why: '多瑙河西岸' },
    city_saerkeer: { site: 'f', why: '顿河左岸矩形砖堡' },
    city_la_mota: { site: 'f', why: '梅迪纳矮丘，深壕环绕' },
    city_chimarros: { site: 'h', steps: EARLY, why: '纳克索斯东南山坡大理石圆塔' },
    // 非洲、美洲
    city_labate: { site: 'h', water: '西北', why: '布雷格雷格河口乌达亚崖岸' },
    city_atacama: { site: 'h', form: 'red', why: '圣佩德罗河谷红石山坡' },
};
