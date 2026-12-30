/**
 * 女将名单（史实上是女性的武将）。武将档案里没有性别一项，这里单列。
 * 主将队用女英雄兵模时查它，见 generalHeroUnits.ts；挑将不分男女（见 CorpsLineup）。
 * 新增女将武将时同步加一行。
 */
export const FEMALE_GENERAL_IDS: ReadonlySet<string> = new Set([
    'zazzau_amina',            // 阿米娜（扎扎乌女王）
    'shang_fuhao',           // 妇好
    'bfe_boudica',           // 布狄卡
    'sijitai_tomyris',       // 托米丽司
    'paermila_zhinuobiya',   // 芝诺比娅
    'gen_artemisia',         // 阿尔特米西亚
    'tuolemi_gen_94',        // 克娄巴特拉七世
    'kushi_amanilunnasi',    // 阿玛尼伦纳斯
    'gelujiya_tamaer',       // 塔玛尔
    'gen_joanofarc',         // 贞德
    'gaolu_jeannehachette',  // 让娜阿谢
    'gen_eleanor',           // 埃莱奥诺拉
    'bogendi_jacqueline',    // 埃诺的杰奎琳
    'gen_jadwiga',           // 雅德维加
    'bolan_maria',           // 玛丽亚
    'ethiopia_eleni',        // 埃莱妮
    'feierganna_qutlugh',    // 忽都鲁妮佳尔
    'dada_ming_gen_132',     // 满都海哈屯
    'gurjara_sanyogita',     // 姗悦姬妲
    'wuzhou_d_wuzetian',     // 武则天
    'bfe_cb_liao_d_1',       // 萧绰
    'dangxiang_gen_596',     // 梁太后
    'luoyue_zhengce',        // 征侧
    'xian_d_xianfuren',      // 冼英
    'zhuang_d_washifuren',   // 瓦氏
    'luodian_shexiang',      // 奢香
    'tujia_d_qinliangyu',    // 秦良玉
    'bailian_wangconger',    // 王聪儿
    'gen_yodit',             // 尤迪特
    'gen_guacolda',          // 瓜科尔达
    'toyotomi_asai_chacha',  // 浅井茶茶
    'yili_teuta',  // 图塔
    'cuanshi_acha',  // 阿姹
]);

export function isFemaleGeneral(generalId: string): boolean {
    return FEMALE_GENERAL_IDS.has(generalId);
}
