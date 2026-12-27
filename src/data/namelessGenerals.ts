/**
 * 没有名字的武将，一律叫「势力＋武将」，例如韩国武将、匈奴武将；同一家有几员就都叫这个名。
 * 🔴 [2026-12-27 主人令「为了统一这些没有名字的武将，请统一命名格式，势力+武将」]
 *   · 原来的泛称（雷焦守将、楼兰王）留在武将表行尾注释里；播报正文里的「楼兰王」是史实叙述，不改；
 *   · 史书就用王号、封号称呼的具体人物算有名字：浑邪王、休屠王、呼衍王、北单于、将军摎、黑太子、萨福克伯爵。
 * 🔴 [2026-12-27 主人令「乱斗中，没有名字的武将，不要登场」]
 *   只管乱斗：不进乱斗名册（meleeSeating.buildMeleeRoster），读档时也不恢复；历史模式的事件武将照旧。
 *   城里没有武将时，乱斗不出立绘和名牌；其余模式立绘照出，名牌写「势力＋武将」（CombatUI.markVacant）。
 */
export function isNamelessGeneralName(name: string | null | undefined): boolean {
    return !name || name.trim().endsWith('武将');
}

/** 没有名字的武将该叫什么 */
export function namelessGeneralName(factionName: string): string {
    return factionName + '武将';
}
