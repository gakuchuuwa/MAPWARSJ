/**
 * 武将名 TTS 读音校正（仅语音层；UI/军情仍用 generalName 原文）。
 *
 * 浏览器中文 TTS 对多音姓、生僻字、日式汉名常读错。
 * 策略（按序）：
 *   1. generalId 显式覆盖（疑难个案）
 *   2. 复姓替换（尉迟→遇迟 等）
 *   3. 姓氏首字多音替换（乐→悦、种→崇 等）；只管三字以内的名字，四字以上多是外国名（盖乌斯、华伦斯坦）
 *   4. 名内易错字替换（勣→绩 等）
 *   5. 词语读音表 TERM_SPEECH：人名、地名、战役名、队名全文都管（单于→蝉于 等）
 */
import { FACTION_GENERALS } from "../data/FactionGenerals";
import { isGeneralOnStage } from "../data/generalOnStage";

/** generalId → TTS 专用读法（优先级最高） */
const EXPLICIT_SPEECH_NAMES: Readonly<Record<string, string>> = {
  bing_liji: "李绩",
  yan_leyi: "悦毅",
  chenla_duyebamo: "舌耶跋摩",
  kepantuo_dulimi: "舌梨密",
  suwa_d_zoufanglaizhong: "邹访赖重",
  lelang_wangqi: "王祺",
  naju_d_wangjian_wangye: "王岳",
  keliya_fuduxin: "伏舌信",
  xian_d_xianfuren: "冼英",
  luodian_shexiang: "赊香",
  she_shechongming: "赊崇明",
  tan_d_qinhou: "琴垕",
  xiang_d_xiangdakun: "琴大旺",
  cong_puhu: "浮胡", // 《三国志》裴注引孙盛：「朴音浮」
  baha_gaiwamu: "盖瓦姆", // 外国名，不是姓盖
  elunchunzu_gaishan: "盖山",
  shuizhen_qudaren: "欧大任",
  zhe_d_zheyuqing: "蛇御卿",
  yingzhou_ying_d_muronghuang: "慕容晃",
  zhuqian_shaoerzineng: "少二资能",
  ayinu_hushemoquan: "胡赊魔犬",
  beihai_shamusheyun: "沙牟赊允",
};

/** 复姓（长匹配优先） */
const COMPOUND_SURNAME_FIX: ReadonlyArray<readonly [string, string]> = [
  ["万俟", "莫奇"],
  ["尉迟", "遇迟"],
  ["尉屠", "遇屠"],
  ["尉犁", "遇犁"],
  ["长孙", "张孙"],
  ["令狐", "灵狐"],
  ["独孤", "独孤"],
  ["慕容", "慕容"],
  ["完颜", "完颜"],
  ["公孙", "公孙"],
  ["阇耶", "舌耶"],
  ["阇梨", "舌梨"],
  ["单于", "蝉于"], // 单于比、单于檀：是称号，不是姓单
];

/** 姓氏首字多音（仅首位、三字以内的名字） */
const SURNAME_FIRST_CHAR: ReadonlyArray<readonly [string, string]> = [
  ["单", "善"],
  ["乐", "悦"],
  ["种", "崇"],
  ["仇", "求"],
  ["解", "谢"],
  ["曾", "增"],
  ["区", "欧"],
  ["覃", "琴"],
  ["朴", "瓢"],
  ["折", "蛇"],
  ["盖", "葛"],
  ["祭", "债"],
  ["过", "郭"],
  ["召", "绍"],
  ["重", "虫"],
  ["乘", "圣"],
  ["隗", "魁"],
  ["阚", "瞰"],
  ["郦", "利"],
  ["宓", "密"],
  ["华", "化"], // 华佗等：华作姓读 huà
];

/** 姓名内任意位置的易错字 */
const CHAR_REPLACEMENT: Readonly<Record<string, string>> = {
  勣: "绩",
  颀: "祺",
  礏: "岳",
  阇: "舌",
  诹: "邹",
  冼: "显",
  郅: "至",
  奢: "赊",
  贲: "奔",
  褚: "储",
  隗: "魁",
  乜: "聂",
  翟: "宅",
  宓: "密",
  贰: "二",
  皝: "晃",
  阚: "瞰",
  㕎: "合", // 回鹘㕎馺可汗，字太生僻，语音引擎会跳过不念
  馺: "萨",
};

/**
 * 词语读音，全文逐条替换。2026-12-22 拿云健把会念到的名字逐个合成，和同音字比声学距离，
 * 只收确实念错、念不准的；念对的（吐蕃、冒顿、可汗、番禺、夫差……）不用收。
 */
const TERM_SPEECH: ReadonlyArray<readonly [RegExp, string]> = [
  // 部族、称号
  // 可汗的「汗」念寒：大汗、汗位、某某汗都会念成出汗的汗；「可汗」自己念得对
  [/(?<![可拔流出冷血]|阿富)汗(?![血水马流青颜珠])/g, "寒"],
  [/朱邪/g, "朱爷"],
  [/曹参/g, "曹餐"],
  [/达干/g, "达甘"],
  [/单于/g, "蝉于"],
  [/呼韩邪/g, "呼韩爷"],
  [/浑邪/g, "魂爷"],
  [/休屠/g, "休除"],
  [/谷蠡/g, "鹿离"],
  [/伊蠡王/g, "伊离王"],
  [/且鞮侯/g, "居低侯"],
  [/呴犁湖/g, "沟犁湖"], // 颜师古注：句音钩
  [/先零/g, "先怜"],
  [/瞿折罗/g, "渠哲罗"],
  [/燕(?=将|云|然|太子)|(?<=西|项|慕容)燕/g, "烟"],
  // 地名
  [/涿邪/g, "捉爷"],
  [/令居(?=之战|塞|县)/g, "灵居"],
  [/曲阿/g, "屈婀"],
  [/相州/g, "向州"],
  [/荡阴/g, "汤阴"], // 颜师古注：荡音汤
  [/[拽曳]咥/g, "叶蝶"],
  [/和通泊/g, "和通坡"],
  [/邲/g, "毕"],
  [/华不注/g, "画夫注"],
  // 这几条照古注，没拿云健实测过（2026-12-29）
  [/允吾/g, "沿牙"], // 《太平寰宇记》：允音沿，吾音牙
  [/浩亹/g, "阁门"], // 《后汉书》李贤注：浩音阁，亹音门
  [/句町/g, "渠挺"], // 颜师古注：音劬挺
  [/罕开/g, "罕牵"], // 本字罕幵，幵音牵
  [/番禾/g, "盘禾"], // 《资治通鉴》胡三省注：番音盘
  [/一着(?=不慎)/g, "一招"], // 下棋的着
  // 人名
  [/金日磾/g, "金密低"],
  [/荀林父/g, "荀林甫"],
  [/薳罢/g, "伟皮"], // 《经典释文》：罢音皮
  [/薳/g, "伟"],
  [/匄/g, "丐"], // 士匄、屈匄、阳匄：匄即丐
  [/龑/g, "眼"],
  [/唐昧/g, "唐末"],
  [/知瑶/g, "智瑶"],
  [/来歙/g, "来西"],
  [/龙且/g, "龙居"],
  [/穰苴/g, "瓤居"],
  [/小西行长/g, "小西形常"],
  [/韩说/g, "韩悦"],
  [/姑句/g, "姑勾"],
  [/(?<![一两几])句安/g, "勾安"],
  [/曲允/g, "屈允"],
  [/刘锜/g, "刘奇"],
  [/没藏讹庞/g, "末葬鹅旁"],
  [/乞藏/g, "乞葬"],
  [/孛端/g, "博端"],
  [/揆一/g, "葵一"],
  [/曾铁桶/g, "增铁桶"],
  [/傕/g, "决"],
  [/泚/g, "此"],
  [/磾/g, "低"],
  [/卬/g, "昂"],
  [/濬/g, "俊"],
  [/撝/g, "挥"],
  [/鞬/g, "坚"],
  [/懽/g, "欢"],
  [/哱/g, "波"], // 哱拜，念成了 pò
  [/㚟/g, "绰"], // 王君㚟
  [/癿/g, "蹩"], // 癿加思兰，念成了 qié
  // 「第二将」会念成「第二江」
  [/(?<=第[一二三四五]|最后一)将(?![军领士])/g, "匠"],
  [/(?<=[五十无])将(?=尽出|对五将|可换)|(?<=五将对五)将/g, "匠"],   // 「十将尽出」会连成「将尽」，念成「将要」的将
];

function fixTerms(text: string): string {
  return TERM_SPEECH.reduce((t, [from, to]) => t.replace(from, to), text);
}

function fixCompoundSurname(name: string): string {
  for (const [from, to] of COMPOUND_SURNAME_FIX) {
    if (name.startsWith(from)) return to + name.slice(from.length);
  }
  return name;
}

function fixSurnamePolyphone(name: string): string {
  if (name.length < 1 || name.length > 3) return name;
  const first = name[0]!;
  for (const [ch, rep] of SURNAME_FIRST_CHAR) {
    if (first === ch) return rep + name.slice(1);
  }
  return name;
}

function replaceRareChars(name: string): string {
  return [...name].map((c) => CHAR_REPLACEMENT[c] ?? c).join("");
}

/**
 * 将屏幕上的武将名转为 TTS 友好读法。
 */
export function getGeneralNameForSpeech(
  generalId: string | null | undefined,
  displayName: string,
): string {
  return fixTerms(fixGeneralName(generalId, displayName));
}

function fixGeneralName(generalId: string | null | undefined, displayName: string): string {
  if (!displayName) return displayName;
  if (generalId && EXPLICIT_SPEECH_NAMES[generalId] && isGeneralOnStage(generalId)) {
    return EXPLICIT_SPEECH_NAMES[generalId]!;
  }

  let name = displayName;
  name = fixCompoundSurname(name);
  name = fixSurnamePolyphone(name);
  name = replaceRareChars(name);

  return name;
}

/** 播报全文：把已收录武将 displayName 替换为 TTS 读法（长名优先），再过一遍词语读音表 */
let speechReplaceTable: ReadonlyArray<readonly [string, string]> | null = null;

function buildSpeechReplaceTable(): ReadonlyArray<readonly [string, string]> {
  if (speechReplaceTable) return speechReplaceTable;
  const pairs: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (const entry of Object.values(FACTION_GENERALS)) {
    // 🔴 [2026-09-12 主人「一势力一将，这个规则取消」] 条目可能是数组 → 逐个摊平处理
    const list = Array.isArray(entry) ? entry : [entry as (typeof entry)];
    for (const g of list) {
      // 词语读音表另外全文过一遍，不混进这张表（「句安」混进来会把「一句安慰」也替掉）
      // 表只建一次，不看此刻在不在场：不在场的念作「将军」，文中不会出现本名
      const speech = EXPLICIT_SPEECH_NAMES[g.generalId] ?? fixGeneralName(g.generalId, g.generalName);
      if (speech === g.generalName || seen.has(g.generalName)) continue;
      seen.add(g.generalName);
      pairs.push([g.generalName, speech]);
    }
  }
  pairs.sort((a, b) => b[0].length - a[0].length);
  speechReplaceTable = pairs;
  return speechReplaceTable;
}

export function prepareSpeechText(text: string): string {
  if (!text) return text;
  let out = text;
  for (const [display, speech] of buildSpeechReplaceTable()) {
    if (out.includes(display)) {
      out = out.split(display).join(speech);
    }
  }
  return fixTerms(out);
}
