/**
 * 🔴 [2026-11-27 第30轮] leadFactionId 强制登记表
 *
 * 规则（AA／四家共识）：
 * - 凡导演表写 `leadFactionId`，必须在本表有登记；缺表硬拦。
 * - 仅 `coalitionKind === '易帜直属'` 允许跨档案势覆盖旗号／编制／沿途改旗。
 * - 非易帜直属（联军／藩邦／待纠冒挂）→ 已封章硬拦，未封章 WARN 记账（见 hardGatesConfig.SEALED_CHAPTER_NOS）。
 *
 * 禁止再用 `// 易帜` 注释当通行证。
 */

export type LeadFactionCoalitionKind =
    | '易帜直属'
    /** 已知违史或待 BB 核：盟邦／联军／藩邦冒挂等；封章范围硬拦 */
    | '待纠非易帜';

export interface LeadFactionRegistryEntry {
    eventId: string;
    archiveFactionId: string;
    leadFactionId: string;
    coalitionKind: LeadFactionCoalitionKind;
    /** 当年直属政权（史源一句） */
    yearAffiliation: string;
    /** 所领本国军队（史源一句） */
    armyCommanded: string;
    /** BB 签核标记；缺签＝未复核 */
    bbSign: string;
}

/**
 * 现库 12 处档案势 ≠ leadFactionId。
 * 三处第30轮联席点名违史（0142／0876／2278）标「待纠非易帜」；
 * 其余暂挂「易帜直属」并注明「待 BB 逐条复核」，BB 驳回即改 kind 或删 leadFactionId。
 */
export const LEAD_FACTION_REGISTRY: readonly LeadFactionRegistryEntry[] = [
    {
        eventId: 'evt_0142',
        archiveFactionId: 'syracuse',
        leadFactionId: 'lagoniya',
        coalitionKind: '待纠非易帜',
        yearAffiliation: '待纠：前413 叙拉古为本国城邦战，非斯巴达直属军',
        armyCommanded: '待纠：吉利普斯所督主要为叙拉古军（斯巴达仅少数援将）',
        bbSign: '第30轮联席P0待改回syracuse',
    },
    {
        eventId: 'evt_0378',
        archiveFactionId: 'xiongnu',
        leadFactionId: 'han_d',
        coalitionKind: '易帜直属',
        yearAffiliation: '前201 马邑时尚属汉·韩王信守城抗冒顿（战后始降匈奴）',
        armyCommanded: '汉军／韩王信部',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_0552',
        archiveFactionId: 'luoma_diguo',
        leadFactionId: 'luoma_gongheguo',
        coalitionKind: '易帜直属',
        yearAffiliation: '前42 后三头／共和旗帜过渡（屋大维）',
        armyCommanded: '罗马军团（屋大维一方）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_0553',
        archiveFactionId: 'luoma_diguo',
        leadFactionId: 'luoma_gongheguo',
        coalitionKind: '易帜直属',
        yearAffiliation: '前41 佩鲁西亚与腓立比同阵营旗号',
        armyCommanded: '罗马军团（屋大维一方）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_0558',
        archiveFactionId: 'antonians',
        leadFactionId: 'luoma_gongheguo',
        coalitionKind: '易帜直属',
        yearAffiliation: '前36 安东尼以罗马旗征阿特罗帕特尼',
        armyCommanded: '罗马军（安东尼部）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_0791',
        archiveFactionId: 'xiliangjun',
        leadFactionId: 'han_d',
        coalitionKind: '易帜直属',
        yearAffiliation: '189 董卓西凉系仍挂汉廷旗号作战',
        armyCommanded: '西凉军（汉廷名义）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_0793',
        archiveFactionId: 'sunwu_d',
        leadFactionId: 'han_d',
        coalitionKind: '易帜直属',
        yearAffiliation: '191 孙坚讨董时尚以汉臣／联军汉旗',
        armyCommanded: '讨董联军中孙坚部（汉旗）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_0795',
        archiveFactionId: 'lvbu',
        leadFactionId: 'han_d',
        coalitionKind: '易帜直属',
        yearAffiliation: '192 长安之战吕布一方汉廷旗号',
        armyCommanded: '吕布部（汉廷名义）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_0876',
        archiveFactionId: 'paermila',
        leadFactionId: 'luoma_diguo',
        coalitionKind: '待纠非易帜',
        yearAffiliation: '待纠：261 奥登纳图斯领帕尔米拉军，非罗马帝国直属编制',
        armyCommanded: '待纠：帕尔米拉本国军',
        bbSign: '第30轮联席P0待改回paermila',
    },
    {
        eventId: 'evt_1919',
        archiveFactionId: 'yuan_d',
        leadFactionId: 'menggu_d',
        coalitionKind: '易帜直属',
        yearAffiliation: '1259 忽必烈尚以大蒙古国号／旗号征宋',
        armyCommanded: '蒙古军（忽必烈部）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
    {
        eventId: 'evt_2278',
        archiveFactionId: 'joseon',
        leadFactionId: 'ming_d',
        coalitionKind: '待纠非易帜',
        yearAffiliation: '待纠：1598 露梁为明鲜联军，李舜臣领朝鲜水师非大明直属',
        armyCommanded: '待纠：朝鲜水师为主（明水师另有提督）',
        bbSign: '第30轮联席P0待去ming_d冒挂',
    },
    {
        eventId: 'evt_2431',
        archiveFactionId: 'huite',
        leadFactionId: 'manzhou_d',
        coalitionKind: '易帜直属',
        yearAffiliation: '1755 阿睦尔撒纳以清军编制征准噶尔',
        armyCommanded: '清军（阿睦尔撒纳所部）',
        bbSign: '第29轮BB定案·待第30轮复核',
    },
];

export const LEAD_FACTION_BY_EVENT = new Map(
    LEAD_FACTION_REGISTRY.map((e) => [e.eventId, e] as const),
);
