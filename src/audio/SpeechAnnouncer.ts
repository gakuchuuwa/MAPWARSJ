/**
 * SpeechAnnouncer.ts - 跟随军团语音播报
 */

import { getFactionGeneral, getGeneralRecordByGeneralId } from "../data/FactionGenerals";
import {
  GENERAL_PROFILES,
  getGeneralProfile,
  getTacticalSkillDef,
  type GeneralProfile,
} from "../data/GeneralSkills";
import { SubtitleBanner } from "../ui/SubtitleBanner";
import { audioManager } from "./AudioManager";
import { getGeneralNameForSpeech, prepareSpeechText } from "./GeneralSpeechNames";
import { getTacticalSkillEntry, type TacticalSixSet } from "../data/TacticalSkillCatalog";
import { edgeTtsClient } from "./EdgeTtsClient";

import { isGeneralOnStage } from "../data/generalOnStage";
import { isBlankRebelFaction } from "../data/RebelFaction";
import type { MeleeEvent } from "../player/MeleeCommentary";

interface SpeakOptions {
  /** S 级大事：占住播报通道，期间常规播报直接丢弃（不打断、不排队小事） */
  sTier?: boolean;
  /** 同步显示的字幕条文案（不传则不显示字幕） */
  banner?: string;
  /** 字幕按**长段解说**排版（块居中、文字左对齐、可换行）；短句大事不传 */
  bannerMultiline?: boolean;
  /** 🔴 [2026-09-27] 整句只占一屏（赶路播报＝一路一句，不许切片轮播） */
  bannerSingleScreen?: boolean;
  /** 🔴 [2026-10-23 主人「起码一句话要保持在10秒以上吧」] 字幕从亮起算至少挂这么久（念完早了也等够再收） */
  bannerMinMs?: number;
  /**
   * 🔴 [2026-09-16 主人报障「没读完就下一段」] 长段解说的**兜底等待上限**（ms）。
   * 不传时沿用 15s —— 那是给「某某灭国」这类短句设的；
   * 战役背景解说一段上百字、念满 40~50s，撞上 15s 封顶就会被判成「已念完」，
   * 触发 onDone → 下一段的 synth.cancel() 把还在念的这段掐断。
   */
  maxWaitMs?: number;
  rate?: number;
  /** SSML 音高微调（Hz，如战略 -2Hz、战术 -4Hz） */
  pitchHz?: number;
  /** SSML 句中分号/句号后的呼吸停顿毫秒数 */
  breakMs?: number;
  /** 技能句已做人名校正，跳过全文 prepareSpeechText（防误替技能名/精锐名） */
  skipGlobalNameReplace?: boolean;
  /** 不占字幕条，也不亮「跳过」小叉：晋级赛解说一句接一句，句句都亮会在直播画面右下角一直闪 */
  noBanner?: boolean;
  /** TTS 真正开口时回调（技能 Cut-in 与念名同刻；引擎无 onstart 时在 speak 前兜底） */
  onStart?: () => void;
  /** 念完、被丢弃或玩家跳过后回调；主动跳过时传 true。 */
  onDone?: (skipped?: boolean) => void;
}

function getTacticalSkillName(factionId: string, generalId?: string): string {
  const general = generalId ? getGeneralRecordByGeneralId(generalId) : getFactionGeneral(factionId);
  if (!general) return "";
  const profile: GeneralProfile | null = getGeneralProfile(general.generalId);
  if (!profile) return "";
  const skill = getTacticalSkillDef(profile.tacticalSkillId);
  return skill?.displayName ?? "";
}

function getFactionNameForSpeech(factionId: string): string {
  const name = (window as any).game?.factionManager?.getFactionName?.(factionId);
  if (name && name !== "未知势力") return name;
  return factionId;
}

/** 对手的势力名；无主之地没有名字 */
function foeNameForSpeech(factionId?: string | null): string | null {
  return factionId && !isBlankRebelFaction(factionId) ? getFactionNameForSpeech(factionId) : null;
}

/** 「某势力的军队」念法：名字本身以「军」结尾（成都王军、瓦岗军、关中联军…共 51 个）就不再加「军」，免得念成「军军」（2026-12-07 主人报） */
export function factionTroopsName(factionName: string): string {
  return factionName.endsWith("军") ? factionName : `${factionName}军`;
}

function hasEliteName(name: string): boolean {
  return !!name && name !== "军团" && !name.startsWith("Army ");
}

/** 名将 = tier famous。用于攻城播报是否冠「名将」二字。 */
function isFamousGeneral(generalId?: string | null): boolean {
  if (!generalId) return false;
  // 🔴 [2026-10-20] 不在世的武将叫「将军」、不算名将（2026-10-16 主人定），不冠「名将」，免得念成「名将将军」
  if (!isGeneralOnStage(generalId)) return false;
  return getGeneralProfile(generalId)?.tier === 'famous';
}

// ───────────────────────────────────────────────────────────────
// 三势技释放 → 六套三十六计八字诀（双维矩阵；判据同 docs/02-design/武将技-三势适性系统设计.md A.5+A.6）
//   局：A.6 condition 优先归劣势，否则 A.5 effect 判优/均/劣；计套：局内按 effect 二分。
// ───────────────────────────────────────────────────────────────
type StratagemKey = "gong" | "sheng" | "di" | "hun" | "bing" | "bai";

/** A.6：这些 condition 一律归劣势（覆盖 effect 判定；背水一战/破釜沉舟/守城死战等） */
const LOSE_CONDITIONS = new Set<string>([
  "ratio_underdog", "self_troops_below_enemy_pct", "side_comeback", "lose_as_underdog",
]);
const EFF_JIANDI = new Set<string>(["enemy_sub_troops_opening", "dual_sub_troops_opening"]);                 // 减敌兵·胜战(全)
const EFF_JIAJI = new Set<string>(["ally_power_mult", "first_sortie_power_mult", "ally_add_troops_opening", "enemy_mult_0_8"]); // 加己攻/减敌攻·攻战(机)
const EFF_KEDUO = new Set<string>(["steal_enemy_skill", "negate_enemy_skill", "partial_negate_enemy_skill",
  "reflect_enemy_opening_cut", "nullify_enemy_opening_cut", "cancel_enemy_terrain_buff", "halve_enemy_terrain_buff"]); // 克夺反·混战(乱)
const EFF_SUIJI = new Set<string>(["luck_variance_self", "luck_variance_enemy", "luck_lock_self"]);           // 更随机·并战(借)
const EFF_JIANJI = new Set<string>(["win_casualty_reduction", "elite_casualty_reduction", "post_recovery_rate"]); // 减己损·敌战(衡)
const EFF_SIYAO = new Set<string>(["lose_enemy_casualty_boost"]);                                              // 输了咬·敌战(衡)
const EFF_JISUN = new Set<string>(["self_casualty_reduction"]);                                                 // 减己损·胜战(全)

/** 判局：由技的 baseEffect+condition 推 优/均/劣（A.5+A.6）。仅用于 classifyStratagem→八字诀分类，不再用于语音播报判势。播报势=兵力比。 */
function classifyJu(skillId: string): "advantage" | "balance" | "disadvantage" | null {
  const entry = getTacticalSkillEntry(skillId);
  if (!entry) return null;
  const be: string = entry.baseEffect;
  const cond: string = entry.condition;
  if (LOSE_CONDITIONS.has(cond) || EFF_SUIJI.has(be)) return "disadvantage";
  if (EFF_JIAJI.has(be) || EFF_JIANDI.has(be) || EFF_JISUN.has(be)) return "advantage";
  if (EFF_KEDUO.has(be) || EFF_JIANJI.has(be) || EFF_SIYAO.has(be)) return "balance";
  return "disadvantage"; // 其余（recompute_comeback 等败战）→劣势
}

/** 由势技 skillId 推六套（局内按 effect 二分）；未知则 null（不播报）。 */
function classifyStratagem(skillId: string): StratagemKey | null {
  const ju = classifyJu(skillId);
  if (!ju) return null;
  const be: string = getTacticalSkillEntry(skillId)!.baseEffect;
  if (ju === "advantage") return EFF_JIANDI.has(be) || EFF_JISUN.has(be) ? "sheng" : "gong";
  if (ju === "balance") {
    if (EFF_KEDUO.has(be)) return "hun";
    return "di"; // 敌战：EFF_SIYAO + EFF_JIANJI
  }
  return EFF_SUIJI.has(be) ? "bing" : "bai"; // 并战或败战
}

/** 六套八字诀（攻/守两套，与战术六计真实技能效果严格对齐：攻=振己威加攻，胜=固己防回血护盾，敌=伏兵斜后突袭，混=乱敌阵脚恐慌，并=策反夺兵倒戈，败=雷霆重创）。🔴 [2026-12-01 主人定] 不许投降、战死；仗没打完不许说赢；不许和三十六计计名撞词（念法：武将，计名，精锐，八字） */
const STRATAGEM_BAJUE: Record<"attacker" | "defender", Record<StratagemKey, string>> = {
  attacker: {
    gong: "士气大振，先发制人",
    sheng: "抚恤士卒，稳如磐石",
    di: "攻其不备，出其不意",
    hun: "乱其阵脚，人心惶惶",
    bing: "攻心为上，敌军离心",
    bai: "雷霆一击，重创敌军",
  },
  defender: {
    gong: "严阵以待，乘势掩杀",
    sheng: "众志成城，岿然不动",
    di: "伺机而动，后发制人",
    hun: "虚张声势，挫其锐气",
    bing: "分化瓦解，此消彼长",
    bai: "请君入瓮，迎头痛击",
  },
};

const SIX_SET_TO_STRATAGEM_KEY: Record<TacticalSixSet, StratagemKey> = {
  gongzhan: "gong",
  shengzhan: "sheng",
  dizhan: "di",
  hunzhan: "hun",
  bingzhan: "bing",
  baizhan: "bai",
};

/** 攻占播报·三势词（主人 2026-07 定稿；2026-12-01 主人令改掉守方八字里的投降战死词） */
export type CaptureJu = "advantage" | "balance" | "disadvantage";
const CAPTURE_WIN: Record<CaptureJu, string> = {          // 攻方胜法
  advantage: "四面合围", balance: "奋力攻坚", disadvantage: "孤注一掷",
};
/** 守方八字（两组四字；键是攻方的势，守方正相反）。🔴 [2026-12-01 主人令] 不许有明显的投降、战死，各词不重复；也不写败走、撤退：守将下场史实各不相同 */
const CAPTURE_DEFEAT: Record<CaptureJu, string> = {
  advantage: "独木难支，甘拜下风",     // 守方劣势
  balance: "计穷力竭，难以再战",       // 均势
  disadvantage: "猝不及防，一朝城破",  // 守方优势
};

/** 攻城播报·三势词（主人 2026-07 定稿，2026-12-01 改守方八字去重；城池 city / 关隘 pass 各一套） */
const SIEGE_ATK_PREFIX: Record<CaptureJu, { city: string; pass: string }> = { // 攻方势前缀
  advantage: { city: "大军压境", pass: "旌旗蔽谷" },
  balance: { city: "阵列而进", pass: "步步为营" },
  disadvantage: { city: "势单力薄", pass: "以弱击强" },
};
const SIEGE_DEF_PHRASE: Record<CaptureJu, { city: string; pass: string }> = { // 守方八字；键是攻方的势，守方正相反
  advantage: { city: "深沟高垒，披甲督战", pass: "扼守要冲，寸土不让" },     // 守方劣势
  balance: { city: "凭城据守，与敌相持", pass: "据险而守，不动如山" },       // 均势
  disadvantage: { city: "城坚兵众，稳守待敌", pass: "一夫当关，万夫莫开" },  // 守方优势
};

/** 野战开战·三势词（主人 2026-07 定稿，2026-12-01 改劣势一档；跟随军团的势） */
const FIELD_SHISHU: Record<CaptureJu, string> = {
  advantage: "势不可挡", balance: "势均力敌", disadvantage: "以少敌众",
};

/** 野战结束·三势词（主人 2026-07 定稿，2026-12-01 改败方八字；势=跟随军团的势） */
/** 🔴 [2026-12-01 主人定] 优势赢＝平淡、劣势赢＝夸张 */
const FIELD_WIN_METHOD: Record<CaptureJu, string> = { advantage: "稳扎稳打", balance: "奇兵制胜", disadvantage: "殊死一战" };
const FIELD_WIN_BREAK: Record<CaptureJu, string> = { advantage: "击败", balance: "击破", disadvantage: "大破" };
/** 敌方败象：🔴 不许写败走、逃跑、归降、战死——敌将下场史实各不相同，只说败了（2026-12-02 主人点名用「节节败退」） */
const FIELD_WIN_ROUT: Record<CaptureJu, string> = { advantage: "节节败退", balance: "溃不成军", disadvantage: "一败涂地" };
/** 野战败·八字。🔴 [2026-12-01 主人定] 优势输＝夸张、劣势输＝平淡；前四字说怎么输、后四字说输到什么程度；不许投降、战死、逃跑，各词不重复 */
const FIELD_LOSE: Record<CaptureJu, string> = {
  advantage: "一着不慎，满盘皆输", balance: "难分难解，终落下风", disadvantage: "众寡悬殊，力不从心",
};

/** 攻城失败·三势词（主人 2026-07 定稿，2026-12-01 改优劣两档；势=跟随军团的势） */
const SIEGE_FAIL_PHRASE: Record<CaptureJu, string> = { advantage: "强攻不克", balance: "久攻不下", disadvantage: "兵力不济" };
const SIEGE_FAIL_VERB: Record<CaptureJu, string> = { advantage: "惨败", balance: "兵败", disadvantage: "受挫" };

export class SpeechAnnouncer {
  /** 语音清单诊断本会话是否已打印过（清单只在加载完变一次，逐句重打纯刷屏） */
  private static voiceDiagLogged = false;
  private enabled = true;
  /**
   * 🔴 [2026-11-14 主人定「开局播报／衔接播报／战略播报／战术播报 一律同声同速同调，全是默认」]
   *    这四类播报全走 `announceBriefing`，参数只在这里写一次，任何一类都不许再单独改：
   *    音色＝云健、语速＝0.92（SSML -8%）、音高＝0（SSML +0Hz）、句间气口＝0ms。
   *    「战略 -2Hz／战术 -4Hz」「战略 450ms／战术 280ms」等旧变奏自 2026-11-14 起全部作废。
   * 🔴 [2026-11-17 主人定「0.92」] 默认 1.0 偏快，云健旁白统一放慢到 0.92；
   *    不只这四类，云健别的播报（各处直接 speak、直连失败后的网页语音兜底）也用这个语速，见 narratorRate()。
   * 🔴 [2026-12-26 主人「播报统一用一个声音」] 直播间的感谢、押注结果也是云健，同一语速；不再有第二副嗓子。
   * 🔴 [2026-12-22 主人试听后定「做」] 晋级赛解说例外：语速、音高随战况变（见 TournamentCommentary 的 TONE），只走 speakCommentary。
   */
  private static readonly NARRATION_RATE = 0.92;
  private static readonly NARRATION_PITCH_HZ = 0;
  private static readonly NARRATION_BREAK_MS = 0;
  /** S 级播报占用截止时间戳：期间常规播报直接丢弃（S 级大事不被小事打断） */
  private sTierBusyUntilMs = 0;

  /** 技能释放播报串行队列（入队顺序=亮相顺序：劣先/均势随机；不互相打断）；onStart 在 TTS 开口时触发 */
  private skillSpeakQueue: {
    text: string;
    skipGlobalNameReplace?: boolean;
    /** 直播间观众的话：排太久或队列太长时可以丢 */
    viewer?: boolean;
    gapMs?: number;
    onStart?: () => void;
    /** 战术模式六计：大字与技效同刻已亮，这句不再等 Cut-in 闸门，当场开口 */
    syncNow?: boolean;
    /** 入队时刻：直播间观众提示排队超过 VIEWER_NOTICE_STALE_MS 还没轮到就丢弃 */
    enqueuedAt?: number;
  }[] = [];
  /**
   * 🔴 [2026-11-09 主人定「不掐半句，按优先级排队，过时的丢掉」]
   *    正在念的那一句。有它在：大事（sTier）排队等它念完，普通播报直接丢弃，谁也不打断它。
   *    until 是兜底：语音引擎出错没回调时，过了这个时刻就当它念完了，防止整条播报永久卡死。
   */
  private currentSpeech: { seq: number; until: number } | null = null;
  /** 等着开口的大事播报（一级）：排队超过 PENDING_STIER_STALE_MS 还没轮到就丢弃 */
  private pendingSTier: { text: string; opts?: SpeakOptions; at: number }[] = [];
  private static readonly PENDING_STIER_STALE_MS = 30_000;
  /** 晋级赛解说最长一句约 12 秒，观众的回执要等得过这一句 */
  private static readonly VIEWER_NOTICE_STALE_MS = 15_000;
  private skillSpeaking = false;
  /** 播报会话：技能连播期间保持 ducking，避免句间音效/音乐脉冲 */
  private speechDuckSession = false;
  /** 战事播报念完后延迟恢复背景音乐的计时器 */
  private briefingBgmReleaseTimer = 0;

  /** 缓存系统语音列表（getVoices 首帧常为空，须等 voiceschanged） */
  private static readonly wordMatchRegexCache = new Map<string, RegExp>();
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private cachedRankedMale: SpeechSynthesisVoice[] | null = null;
  private cachedBestVoice: { voice: SpeechSynthesisVoice; pitchDown: boolean } | null | undefined = undefined;
  private voicesHooked = false;

  /** 云健直连通道正在播放的 Audio（synth.cancel 管不到它，换句时须手动停） */
  private activeEdgeAudio: HTMLAudioElement | null = null;
  /** 播报序号：每次 speak 自增；异步云健 resolve 后凭此判断是否已被新播报取代（防两句声音重叠） */
  private speechSeq = 0;
  /** 当前正在进行的语音 settle 回调：静音开关关闭时立刻释放阻塞的播报链 */
  private activeSettleCallback: (() => void) | null = null;

  constructor() {
    this.hookVoices();
  }

  private hookVoices(): void {
    if (this.voicesHooked) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    this.voicesHooked = true;
    const refresh = () => {
      this.cachedVoices = window.speechSynthesis.getVoices();
      this.cachedRankedMale = null;
      this.cachedBestVoice = undefined;
    };
    refresh();
    window.speechSynthesis.addEventListener("voiceschanged", refresh);
  }

  private getVoices(): SpeechSynthesisVoice[] {
    this.hookVoices();
    if (this.cachedVoices.length > 0) return this.cachedVoices;
    const live = typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis.getVoices()
      : [];
    if (live.length > 0) {
      this.cachedVoices = live;
      this.cachedRankedMale = null;
      this.cachedBestVoice = undefined;
    }
    return this.cachedVoices;
  }

  private beginSpeechDuckSession(): void {
    if (this.speechDuckSession) return;
    this.speechDuckSession = true;
    audioManager.setSpeechDucking(true);
  }

  private endSpeechDuckSessionIfIdle(): void {
    // onDone 可能已同步接上下一段。合成期间也要让位，不能把新一段的音量调回去。
    if (this.currentSpeech || this.skillSpeaking || this.skillSpeakQueue.length > 0) return;
    if (!this.speechDuckSession) return;
    this.speechDuckSession = false;
    audioManager.setSpeechDucking(false);
  }

  /**
   * 获取语音的有效名称。
   * Edge 在线语音的 name 字段偶发为 "undefined"（如 "Microsoft undefined Online (Natural) - undefined"），
   * 此时降级使用 voiceURI（通常含完整标识如 "Microsoft Yunxi Online (Natural) - Chinese (PRC)"）。
   */
  private getVoiceEffectiveName(v: SpeechSynthesisVoice): string {
    const name = typeof v.name === "string" ? v.name : "";
    const uri = typeof v.voiceURI === "string" ? v.voiceURI : "";
    if (this.isVoiceNameCorrupt(v)) {
      if (uri && !/\bundefined\b/i.test(uri)) return uri;
      return uri || name || "";
    }
    return name;
  }

  /** name 损坏的 Online Natural 音色：选中后 Edge/Chrome 常 onerror 无声 */
  private isVoiceNameCorrupt(v: SpeechSynthesisVoice): boolean {
    const name = typeof v.name === "string" ? v.name : "";
    return !name || name === "undefined" || /\bundefined\b/i.test(name);
  }

  /** 本机 Desktop/OneCore 通常比坏掉的 Online Natural 更稳（能开口） */
  private isReliableLocalVoice(v: SpeechSynthesisVoice): boolean {
    if (v.localService) return true;
    const n = this.getVoiceEffectiveName(v);
    return /Desktop|OneCore/i.test(n);
  }

  /**
   * 关键词是否命中语音名。
   * 拉丁名须整词匹配：Yunxi 不得误中女声 Yunxia（"Yunxia".includes("Yunxi")===true）。
   */
  private voiceNameMatches(name: string, keyword: string): boolean {
    if (!name || !keyword) return false;
    if (/^[A-Za-z]+$/.test(keyword)) {
      let re = SpeechAnnouncer.wordMatchRegexCache.get(keyword);
      if (!re) {
        re = new RegExp(`(?:^|[^A-Za-z])${keyword}(?![A-Za-z])`, "i");
        SpeechAnnouncer.wordMatchRegexCache.set(keyword, re);
      }
      return re.test(name);
    }
    return name.includes(keyword);
  }

  private isKnownFemaleVoice(name: string): boolean {
    // 只用完整专名，禁止「晓」「Xiao」单截（会误伤含 Xiao 的其它名）
    // 注意：微软「康康 / Kangkang」是本地男声，不得列入女声
    const femaleKeywords = [
      "Yunxia", "云夏", "云霞", // 易被 Yunxi 误匹配，显式排除
      "晓晓", "Xiaoxiao", "雲曉",
      "慧慧", "Huihui",
      "瑶瑶", "Yaoyao",
      "彤彤", "Tongtong",
      "涵涵", "Hanhan",
      "嵐嵐", "Lanlan",
      "詩詩", "Shishi",
      "芊芊", "Qianqian",
      "雅婷", "Yating",
      "晓伊", "Xiaoyi",
      "晓梦", "Xiaomeng",
      "晓甄", "Xiaozhen",
      "晓萱", "Xiaoxuan",
      "晓颜", "Xiaoyan",
      "晓茹", "Xiaoru",
      "晓秋", "Xiaoqiu",
      "晓辰", "Xiaochen",
      "晓双", "Xiaoshuang",
      "晓佳", "Xiaojia",
      "晓涵", "Xiaohan",
      "晓墨", "Xiaomo",
      "晓睿", "Xiaorui",
      "晓悠", "Xiaoyou",
      "晓北", "Xiaobei",
      "晓妮", "Xiaoni",
      "曉臻", "HsiaoChen",
      "曉雨", "HsiaoYu",
      "曉曼", "HiuMaan",
      "曉佳", "HiuGaai",
      "Tracy",
      "善怡", "Sinji",
      "小雨", "Xiaoyu",
      "婷婷", "Tingting", "Ting-Ting",
      "莉莉", "Lili",
      "美佳", "Meijia", "Mei-Jia",
      "Google 普通话", "Google 國語", "Google 粤語", "Google 廣東話",
    ];
    return femaleKeywords.some((k) => this.voiceNameMatches(name, k) || name.includes(k));
  }

  /**
   * 按优先级列出可用中文男声（可多候选，speak 时 onerror 顺延下一位）。
   * 用户偏好（云健/云希）优先；本机可靠音色优先于 name 损坏的 Online Natural。
   */
  private rankMaleVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
    if (voices === this.cachedVoices && this.cachedVoices.length > 0 && this.cachedRankedMale) {
      return this.cachedRankedMale;
    }
    const zhVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("zh"));
    const fallbackMales = [
      "康康", "Kangkang", // 本机男声（勿当女声）
      "Zhiwei", "Zhiyu", "Jianqiang",
      "Danny", "WanLung", "雲龍",
    ];
    // 用户偏好优先，再备选其它男声（勿用「史官风」列表盖住云健）
    // 🔴 [2026-11-14 单一音色] Web Speech 兜底排序仍以云健为第一，云希只作兜底候选
    const preferredFirst = ["云健", "Yunjian", "云希", "Yunxi"];
    const maleKeywords = [
      ...preferredFirst,
      "云扬", "Yunyang",
      "云泽", "Yunze",
      "云皓", "Yunhao",
      "云杰", "Yunjie",
      "云野", "Yunye",
      "云枫", "Yunfeng",
      "云龍", "Yunlong",
      "雲哲", "Yunzhe",
      "Yunyi", "Yunfan",
      ...fallbackMales,
    ];

    const ranked: SpeechSynthesisVoice[] = [];
    const seen = new Set<string>();
    const push = (v: SpeechSynthesisVoice) => {
      const key = v.voiceURI || v.name;
      if (seen.has(key)) return;
      seen.add(key);
      ranked.push(v);
    };

    for (const keyword of maleKeywords) {
      // 同关键词：先可靠本机，再 name 正常的在线，最后才是 name 损坏但 URI 可识别的在线
      const matches = zhVoices.filter((v) => {
        const eff = this.getVoiceEffectiveName(v);
        return this.voiceNameMatches(eff, keyword) && !this.isKnownFemaleVoice(eff);
      });
      const local = matches.filter((v) => this.isReliableLocalVoice(v));
      const onlineOk = matches.filter((v) => !this.isReliableLocalVoice(v) && !this.isVoiceNameCorrupt(v));
      const onlineCorrupt = matches.filter((v) => !this.isReliableLocalVoice(v) && this.isVoiceNameCorrupt(v));
      for (const v of [...local, ...onlineOk, ...onlineCorrupt]) push(v);
    }

    // 兜底：其它非女声中文
    for (const v of zhVoices) {
      if (!this.isKnownFemaleVoice(this.getVoiceEffectiveName(v))) push(v);
    }
    if (voices === this.cachedVoices && this.cachedVoices.length > 0) {
      this.cachedRankedMale = ranked;
    }
    return ranked;
  }

  /**
   * 挑选最佳中文男声（取 rank 首位）。
   * pitchDown：仅当一名男声都没有、被迫用女声时。
   */
  private pickBestVoice(voices: SpeechSynthesisVoice[]): { voice: SpeechSynthesisVoice; pitchDown: boolean } | null {
    if (voices === this.cachedVoices && this.cachedVoices.length > 0 && this.cachedBestVoice !== undefined) {
      return this.cachedBestVoice;
    }
    const ranked = this.rankMaleVoices(voices);
    let result: { voice: SpeechSynthesisVoice; pitchDown: boolean } | null = null;
    if (ranked.length > 0) {
      result = { voice: ranked[0], pitchDown: false };
    } else {
      const zhVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("zh"));
      const anyZh = zhVoices[0];
      if (anyZh) {
        console.warn(
          `[Speech] 无可用男声，降调兜底: ${this.getVoiceEffectiveName(anyZh)}`,
          zhVoices.map((v) => this.getVoiceEffectiveName(v)),
        );
        result = { voice: anyZh, pitchDown: true };
      } else {
        console.warn("[Speech] 系统无任何中文语音");
      }
    }
    if (voices === this.cachedVoices && this.cachedVoices.length > 0) {
      this.cachedBestVoice = result;
    }
    return result;
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      // 立即静音：停掉正在播的 Web Speech 与云健直连 Audio，清空技能队列（GAKU 2026-08-04 全局总开关）
      this.clearSkillQueue();
      const pending = this.pendingSTier.splice(0);
      this.stopBriefing();
      for (const item of pending) {
        try { item.opts?.onDone?.(); } catch { /* ignore */ }
      }
    }
  }
  public isEnabled(): boolean { return this.enabled; }

  /** 技能语音队列是否空闲（下一句入队时是否会附带技能音效） */
  public isSkillVoiceIdle(): boolean {
    return this.skillSpeakQueue.length === 0 && !this.skillSpeaking;
  }

  /**
   * 🔴 [2026-11-04 主人令「六计释放的时间点和播报不同时，请同步」]
   * 此刻入队的技能语音能不能当场开口：技能队列空闲、没有 S 级旁白、没有别的语音在念。
   * 战术模式据此决定放计时机——语音放得出来才放计，技效、大字、语音三者同刻。语音关闭时一律放行。
   */
  public canStartSkillVoiceNow(): boolean {
    if (!this.enabled) return true;
    return this.isSkillVoiceIdle() && !this.isSTierBusy() && this.activeEdgeAudio === null;
  }

  /**
   * 乱斗解说（MeleeNarrator）。它在讲的时候，下面这些固定句都改成事件交给它，由它按民国小说笔法说；
   * 返回 true ＝ 已接手，这里不再念。别的模式它不接手，固定句照旧。
   */
  private narrator: ((e: MeleeEvent) => boolean) | null = null;
  public setNarrator(fn: ((e: MeleeEvent) => boolean) | null): void { this.narrator = fn; }
  private told(e: MeleeEvent): boolean { return this.narrator?.(e) === true; }

  /** 晋级赛、乱斗的解说此刻能不能开口：嗓子空着，也没有别的话在排队（观众回执、大事先说） */
  public canCommentate(): boolean {
    return this.enabled && this.isSkillVoiceIdle() && this.pendingSTier.length === 0 && !this.isSpeechBusy() && !this.isSTierBusy();
  }

  /** 解说念一句（云健）。先问 canCommentate()，忙的时候 speak 会把这句直接丢掉。 */
  public speakCommentary(text: string, tone: { rate: number; pitchHz: number }, onDone: () => void): void {
    this.speak(text, { ...tone, noBanner: true, maxWaitMs: 30_000, onDone: () => onDone() });
  }

  private commentaryPrefetchQueue: Array<{ key: string; text: string; tone: { rate: number; pitchHz: number } }> = [];
  private commentaryPrefetchRunning = false;
  /** 开局一口气备九句（先锋、换将、六处破墙），要装得下 */
  private static readonly COMMENTARY_PREFETCH_MAX = 16;

  /** 换场或退出晋级赛时丢弃尚未开始的旧场预合成任务，避免堵塞新句 */
  public clearCommentaryPrefetch(): void {
    this.commentaryPrefetchQueue.length = 0;
  }

  /** 当前段开口后只预合成下一段。复用解说的串行队列和语音缓存，不触发字幕或推进事件。 */
  public prefetchBriefing(text?: string): void {
    // 跳过或降级到系统语音时也会触发 onStart，此时不发起云端预合成。
    if (!this.activeEdgeAudio) return;
    const line = text?.trim();
    if (line) this.prefetchCommentary(line, {
      rate: SpeechAnnouncer.NARRATION_RATE,
      pitchHz: SpeechAnnouncer.NARRATION_PITCH_HZ,
    });
  }

  /** 提前合成解说，开口零等待。一句一句合成，免得同时开多条连接被拒；后来的先合成（马上要念），开局备的空了再补。 */
  public prefetchCommentary(text: string, tone: { rate: number; pitchHz: number }): void {
    if (!this.enabled || edgeTtsClient.isTemporarilyDisabled()) return;
    const key = `${tone.rate}|${tone.pitchHz}|${text}`;
    if (this.commentaryPrefetchQueue.some((q) => q.key === key)) return;
    if (this.commentaryPrefetchQueue.length >= SpeechAnnouncer.COMMENTARY_PREFETCH_MAX) {
      this.commentaryPrefetchQueue.shift();
    }
    this.commentaryPrefetchQueue.push({ key, text, tone });
    if (this.commentaryPrefetchRunning) return;
    this.commentaryPrefetchRunning = true;
    const drain = () => {
      if (!this.enabled || edgeTtsClient.isTemporarilyDisabled()) this.commentaryPrefetchQueue.length = 0;
      const next = this.commentaryPrefetchQueue.pop();
      if (!next) {
        this.commentaryPrefetchRunning = false;
        return;
      }
      edgeTtsClient
        .synthesize(prepareSpeechText(next.text), next.tone)
        .catch(() => { /* 合成不了就等开口时再走兜底 */ })
        .finally(drain);
    };
    drain();
  }

  /** 🔴 [2026-11-14 主人定「一个声音」] 只剩云健一个音色，切换接口保留为空转，不再换声、不再试播 */
  public toggleVoicePreference(): void {
    // 单一音色，无备选可切
  }

  public getPreferredVoice(): string {
    return "云健";
  }

  /**
   * 攻城/攻关开始（仅跟随军团触发）。城池「兵临」、关隘「攻打」；势=攻方这一仗的势（与攻占/技能同源）。
   *   无将 → 「白起率领秦国军，兵临邯郸」（一句带过）
   *   有将 → 「白起率领秦国军，{势前缀}，兵临邯郸。赵国[名将]廉颇，{守方八字}」
   *          普将/名将同结构，仅名将多「名将」二字。
   */
  /**
   * 🔴 [2026-09-16 主人定] 战役背景解说 —— 玩家赶赴历史战场途中逐段念的旁白。
   *    主人第八次重申的定位：这是**历史教材、历史直播**，用最真实的地理与历史做生动的直播。
   *    所以走 sTier（占住播报通道、期间不被常规播报打断），字幕用 multiline 长段排版。
   *    `onDone` 在**念完**时回调 —— 调用方据此推下一段，别用定时器瞎猜时长。
   * 🔴 [2026-11-14 主人定「四类播报统一」] 开局播报（单骑入世开篇词）、衔接播报、战略播报、
   *    战术播报**全从这一个函数开口**，语音参数一律取 NARRATION_* 常量（云健／默认语速／默认音高／无气口），
   *    `mode` 仅为旧调用点保留，不再产生任何音色或语速分支。
   */
  public announceBriefing(
    text: string,
    onDone?: (skipped?: boolean) => void,
    onStart?: () => void,
    minBannerMs?: number,
    mode: "strategic" | "tactical" = "strategic",
  ): void {
    void mode;   // 四类播报同声同速同调，不再按战略／战术分支
    const line = text.trim();
    if (!line) { onDone?.(); return; }
    this.speak(line, {
      onStart,
      onDone,
      sTier: true,
      banner: line,
      bannerMultiline: true,
      bannerSingleScreen: true,   // 一路一句＝一路一屏：不切片、不轮播
      bannerMinMs: minBannerMs,
      // 🔴 [2026-11-14 主人定「一个声音、一套默认模式，四类播报统一」]
      //    音色**不在这里传**：全库只有 NARRATOR_VOICE／EdgeTtsClient 默认那一处定义，传了就是重复。
      //    语速／音高／气口取上面那组 NARRATION_* 常量，四类播报共用一份；
      //    战略 0.90/-2Hz/450ms、战术 0.97/-4Hz/280ms 两套变奏已废。
      rate: SpeechAnnouncer.NARRATION_RATE,
      pitchHz: SpeechAnnouncer.NARRATION_PITCH_HZ,
      breakMs: SpeechAnnouncer.NARRATION_BREAK_MS,
      // 按字数估读完时间再留五成余量，封顶 3 分钟防某段异常长时卡住整条链
      maxWaitMs: Math.min(180000, 4000 + line.length * 600),
    });
  }

  /**
   * 🔴 [2026-11-27] 强制掐断当前战略／战术播报（含 Web Speech 与云健 Audio），防 forceComplete 后与战术叠音。
   * 不清全局开关；只停正在播的旁白通道并 settle 回调。
   */
  public stopBriefing(): void {
    if (this.briefingBgmReleaseTimer) {
      window.clearTimeout(this.briefingBgmReleaseTimer);
      this.briefingBgmReleaseTimer = 0;
    }
    audioManager.setBriefingBgmDuck(false);
    this.sTierBusyUntilMs = 0;
    this.currentSpeech = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    this.stopActiveEdgeAudio();
    const curSettle = this.activeSettleCallback;
    this.activeSettleCallback = null;
    try { curSettle?.(); } catch { /* ignore */ }
  }

  /** 🔴 [2026-10-02 主人定] 判断当前是否有 S 级播报（行军解说/重要背景）正在进行 */
  public isSTierBusy(): boolean {
    return Date.now() < this.sTierBusyUntilMs;
  }

  /**
   * 🔴 [2026-10-02 主人定] 判断当前是否有任何播报正在进行（用于与战斗音效互斥）
   */
  public isSpeaking(): boolean {
    return this.speechDuckSession || this.isSTierBusy() || (typeof window !== "undefined" && ("speechSynthesis" in window) && (window.speechSynthesis.speaking || window.speechSynthesis.pending));
  }

  public announceSiegeStart(opts: {
    attackerFactionId: string;
    cityName: string;
    isPass: boolean;
    ju: CaptureJu;                      // 攻方这一仗的势（兵力比判定，与攻占/技能同源）
    attackerGeneralId?: string | null;
    attackerSkillId?: string | null;   // 保留：将来可选用于技名等
    defenderFactionId?: string | null;
    defenderGeneralId?: string | null;
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'siege', own: getFactionNameForSpeech(opts.attackerFactionId), city: opts.cityName, pass: opts.isPass, ju: opts.ju, lead: opts.attackerGeneralId ?? null, foe: foeNameForSpeech(opts.defenderFactionId), guard: opts.defenderGeneralId ?? null })) return;
    this.clearSkillQueue();
    const attGeneral = opts.attackerGeneralId
      ? getGeneralRecordByGeneralId(opts.attackerGeneralId)
      : null; // 攻方无将则不加将名，只用势力军（锚定将≠出征将）
    const attFaction = getFactionNameForSpeech(opts.attackerFactionId);
    const attackerLead = attGeneral
      ? `${getGeneralNameForSpeech(attGeneral.generalId, attGeneral.generalName)}率领${factionTroopsName(attFaction)}`
      : `${factionTroopsName(attFaction)}`;
    const verb = opts.isPass ? "攻打" : "兵临"; // 关隘攻打、城池兵临

    const defGeneral = opts.defenderGeneralId
      ? getGeneralRecordByGeneralId(opts.defenderGeneralId)
      : null;

    let text: string;
    if (!defGeneral) {
      // 无将：一句带过
      text = `${attackerLead}，${verb}${opts.cityName}`;
    } else {
      const terrain: "city" | "pass" = opts.isPass ? "pass" : "city";
      const j: CaptureJu = opts.ju;
      const atkPrefix = SIEGE_ATK_PREFIX[j][terrain];
      const defPhrase = SIEGE_DEF_PHRASE[j][terrain];
      const defFaction = opts.defenderFactionId ? getFactionNameForSpeech(opts.defenderFactionId) : "";
      const mingjiang = isFamousGeneral(defGeneral.generalId) ? "名将" : "";
      const defGenSpeech = getGeneralNameForSpeech(defGeneral.generalId, defGeneral.generalName);
      const defPrefix = defFaction && !defGenSpeech.startsWith(defFaction) ? defFaction : "";
      text = `${attackerLead}，${atkPrefix}，${verb}${opts.cityName}。${defPrefix}${mingjiang}${defGenSpeech}，${defPhrase}`;
    }
    console.log("[Speech] 攻城:", text);
    this.speak(text);
  }

  /**
   * 攻占城池（仅跟随军团）。攻方只报势力军（武将+精锐刚放过技，不重复），势=跟随军团这一仗的势：
   *   无将 → 「秦国军，攻占邯郸」（守方无武将，不续守方句）
   *   有将 → 「秦国军，{胜法}，攻占邯郸。{守方势力}{守将}，{八字}」（优/均/劣三套；八字＝两组四字）
   * 🔴 [2026-10-20 主人令] 守方句必须冠守方势力名；守将在世念真名，不在世将名本身即「将军」。
   * 文化中心（regionLabel 有值）额外走 S 级：慢语速（🔴 2026-09-11 主人定：不加「XX中心」前缀，没有什么文化中心）。
   */
  public announceCityCapture(opts: {
    attackerFactionId: string;
    cityName: string;
    ju: CaptureJu;                        // 攻方这一仗的势（兵力比判定）
    attackerSkillId?: string | null;     // 保留
    defenderFactionId?: string | null;   // 守方势力（败方也要报势力名）
    defenderGeneralId?: string | null;   // 守方武将（无=无将，不续守方句）
    regionLabel?: string | null;         // 文化中心时传（S 级 + 前缀）
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'taken', own: getFactionNameForSpeech(opts.attackerFactionId), foe: foeNameForSpeech(opts.defenderFactionId), foeId: opts.defenderFactionId ?? null, city: opts.cityName, ju: opts.ju, guard: opts.defenderGeneralId ?? null })) return;
    this.clearSkillQueue(); // 攻占是战斗收尾，清掉未念完的技能脉冲
    this.sTierBusyUntilMs = 0;
    const att = getFactionNameForSpeech(opts.attackerFactionId);
    const isCenter = !!opts.regionLabel;
    // 🔴 2026-09-11 主人定：攻占播报不加「XX中心」前缀，没有什么文化中心
    const cityPhrase = opts.cityName;
    const defGeneral = opts.defenderGeneralId ? getGeneralRecordByGeneralId(opts.defenderGeneralId) : null;
    const ju = opts.ju;

    let text: string;
    if (!defGeneral) {
      // 守方无武将 → 简报
      text = `${factionTroopsName(att)}，攻占${cityPhrase}`;
    } else {
      const defFaction = opts.defenderFactionId ? getFactionNameForSpeech(opts.defenderFactionId) : "";
      const defGenSpeech = getGeneralNameForSpeech(defGeneral.generalId, defGeneral.generalName);
      const defPrefix = defFaction && !defGenSpeech.startsWith(defFaction) ? defFaction : "";
      text = `${factionTroopsName(att)}，${CAPTURE_WIN[ju]}，攻占${cityPhrase}。${defPrefix}${defGenSpeech}，${CAPTURE_DEFEAT[ju]}`;
    }
    console.log("[Speech] 攻占:", text);
    if (isCenter) {
      this.speak(text, { sTier: true });
    } else {
      this.speak(text);
    }
  }

  /**
   * 不战而下／开城归附（仅跟随军团）。乱斗模式：野战刚打掉该据点武将、守方这一仗无将出场、
   * 攻方兵力 ≥ 守军 5 倍 → 不开战术战，直接受降。
   * 🔴 [2026-10-24 主人令] 新增一档，不沿用「攻占」；守方无将，故不续守方武将句，
   * 但守方势力照样冠名（四.6「播报战败方必须冠势力名」）。
   */
  public announceCityYield(opts: {
    attackerFactionId: string;
    cityName: string;
    defenderFactionId?: string | null;
    regionLabel?: string | null;
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'yield', own: getFactionNameForSpeech(opts.attackerFactionId), foe: foeNameForSpeech(opts.defenderFactionId), foeId: opts.defenderFactionId ?? null, city: opts.cityName })) return;
    this.clearSkillQueue();
    this.sTierBusyUntilMs = 0;
    // 🔴 [2026-11-09 主人「XX据点开城归附的时候，前面用的是势力……应该用据点」] 开城归附的主语是据点名，不是守方势力名
    const att = getFactionNameForSpeech(opts.attackerFactionId);
    const city = (opts.cityName ?? "").trim();
    const text = city
      ? `${factionTroopsName(att)}，兵临城下，${city}开城归附`
      : `${factionTroopsName(att)}，兵临城下，开城归附`;
    console.log("[Speech] 不战而下:", text);
    if (opts.regionLabel) {
      this.speak(text, { sTier: true });
    } else {
      this.speak(text);
    }
  }

  /**
   * 野战开战（仅跟随军团那场）。跟随军团念在前 + 它这一仗的势词；
   * 任一方无将则降级用「势力名+军」顶替将名（与攻城开战、野战结束一致），
   * 不再因无将静默——否则正常野战（普通军团多无将）开战几乎从不播报。
   * 「张国，[名将，]张三，{势词}，大战，李国，[名将，]李四」；无将侧作「李国军」。
   */
  public announceFieldBattle(opts: {
    followerFactionId: string;
    ju: CaptureJu;                        // 跟随军团这一仗的势（兵力比判定）
    followerGeneralId?: string | null;
    followerSkillId?: string | null;     // 保留
    enemyFactionId: string;
    enemyGeneralId?: string | null;
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'field', own: getFactionNameForSpeech(opts.followerFactionId), foe: foeNameForSpeech(opts.enemyFactionId) ?? '敌军', ju: opts.ju, lead: opts.followerGeneralId ?? null, foeLead: opts.enemyGeneralId ?? null })) return;
    this.clearSkillQueue();
    const ju: CaptureJu = opts.ju;
    // 有将→「势力，[名将，]将名」；无将→「势力军」
    const namePart = (factionId: string, generalId?: string | null): string => {
      const faction = getFactionNameForSpeech(factionId);
      const rec = generalId ? getGeneralRecordByGeneralId(generalId) : null;
      if (!rec) return `${factionTroopsName(faction)}`;
      return isFamousGeneral(rec.generalId)
        ? `${faction}，名将，${getGeneralNameForSpeech(rec.generalId, rec.generalName)}`
        : `${faction}，${getGeneralNameForSpeech(rec.generalId, rec.generalName)}`;
    };
    const fPart = namePart(opts.followerFactionId, opts.followerGeneralId);
    const ePart = namePart(opts.enemyFactionId, opts.enemyGeneralId);
    const text = `${fPart}，${FIELD_SHISHU[ju]}，大战，${ePart}`;
    console.log("[Speech] 野战:", text);
    this.speak(text);
  }

  /**
   * 野战结束（仅跟随军团那场）。势=跟随军团这一仗的势（与攻打/技能/攻占同源）。
   *   胜 → 「秦国军，{胜法}，{破}，赵国军，廉颇，{败象}」（敌无将不播；败将不冠名将）
   *   败 → 「秦国军，{八字}」（不提敌方；取代野战里的通用覆没语音）
   */
  public announceFieldBattleEnd(opts: {
    win: boolean;
    followerFactionId: string;
    ju: CaptureJu;                        // 跟随军团这一仗的势（兵力比判定）
    followerSkillId?: string | null;     // 保留
    enemyFactionId?: string | null;
    enemyGeneralId?: string | null;
  }): void {
    if (!this.enabled) return;
    this.clearSkillQueue();
    this.sTierBusyUntilMs = 0;
    if (this.told({ k: 'fieldEnd', win: opts.win, own: getFactionNameForSpeech(opts.followerFactionId), foe: foeNameForSpeech(opts.enemyFactionId), ju: opts.ju, foeLead: opts.enemyGeneralId ?? null })) return;
    const ju: CaptureJu = opts.ju;
    const fFaction = getFactionNameForSpeech(opts.followerFactionId);
    let text: string;
    if (opts.win) {
      // 跟随胜：主角结果永远播。敌方有将则续「敌国军，某将，败局四字」，无将则省将名。
      const enemy = opts.enemyGeneralId ? getGeneralRecordByGeneralId(opts.enemyGeneralId) : null;
      const eFaction = opts.enemyFactionId ? getFactionNameForSpeech(opts.enemyFactionId) : "";
      const eLead = eFaction ? `${factionTroopsName(eFaction)}` : "敌军";
      const enemyClause = enemy
        ? `${eLead}，${getGeneralNameForSpeech(enemy.generalId, enemy.generalName)}`
        : eLead;
      text = `${factionTroopsName(fFaction)}，${FIELD_WIN_METHOD[ju]}，${FIELD_WIN_BREAK[ju]}，${enemyClause}，${FIELD_WIN_ROUT[ju]}`;
    } else {
      // 跟随败：只报跟随军团崩溃，不提敌方（always 播，野战里取代通用覆没语音）
      text = `${factionTroopsName(fFaction)}，${FIELD_LOSE[ju]}`;
    }
    console.log("[Speech] 野战结束:", text);
    this.speak(text);
  }

  /** 野战、水战打平（史载相持未决）：「赵宋军与大金军，相持未决」 */
  public announceFieldBattleDraw(followerFactionId: string, enemyFactionId: string): void {
    if (!this.enabled) return;
    this.clearSkillQueue();
    this.sTierBusyUntilMs = 0;
    if (this.told({ k: 'draw', own: getFactionNameForSpeech(followerFactionId), foe: foeNameForSpeech(enemyFactionId) ?? '敌军' })) return;
    this.speak(`${factionTroopsName(getFactionNameForSpeech(followerFactionId))}与${factionTroopsName(getFactionNameForSpeech(enemyFactionId))}，相持未决`);
  }

  /**
   * 攻城失败（仅跟随军团那场，跟随军团攻城被打退）。势=跟随军团这一仗的势。
   *   「秦国军，{四字}，{败动词}{据点}」；守方无将 → 不播报。取代攻城场景的通用覆没语音。
   */
  public announceSiegeFailure(opts: {
    attackerFactionId: string;
    ju: CaptureJu;                        // 攻方这一仗的势（兵力比判定）
    attackerSkillId?: string | null;     // 保留
    cityName: string;
    defenderGeneralId?: string | null;
  }): void {
    if (!this.enabled) return;
    this.clearSkillQueue();
    this.sTierBusyUntilMs = 0;
    if (this.told({ k: 'siegeFail', own: getFactionNameForSpeech(opts.attackerFactionId), city: opts.cityName, ju: opts.ju, guard: opts.defenderGeneralId ?? null })) return;
    const ju: CaptureJu = opts.ju;
    const fFaction = getFactionNameForSpeech(opts.attackerFactionId);
    const text = `${factionTroopsName(fFaction)}，${SIEGE_FAIL_PHRASE[ju]}，${SIEGE_FAIL_VERB[ju]}${opts.cityName}`;
    console.log("[Speech] 攻城失败:", text);
    this.speak(text);
  }

  /** 排队旁观（第三方攻城等待）：跟随军团固定有武将和精锐。 */
  public announceQueueWait(opts: {
    generalId?: string | null;
    generalName: string;
    eliteName: string;
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'wait', lead: opts.generalId ?? null, name: opts.generalName })) return;
    const text = `${opts.generalName}传令三军，原地待命。亲率${opts.eliteName}，择高地险要之处，居高以观敌阵。眼下两敌相持，正宜坐山观虎斗，待其疲态尽显、破绽毕露之时，再伺机而动，雷霆出击，一举坐收渔利！`;
    console.log("[Speech] 排队等待:", text);
    this.speak(text);
  }

  /**
   * 🔴 [2026-11-04 主人令「跟随军团在战略地图出现15秒减员的时候，可以添加一段播报吗」]
   * 跟拍军团断粮后第一次吃到 15 秒整跳减员时播一句；刷屏节流由 LegionManager 负责。
   */
  public announceMarchAttrition(opts: {
    factionId: string;
    generalId?: string | null;
    generalName?: string | null;
    eliteName?: string | null;
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'hunger', own: getFactionNameForSpeech(opts.factionId), lead: opts.generalId ?? null })) return;
    const lead = this.marchAttritionLead(opts);
    const text = `${lead}久离城邑，粮道不继，士卒饥疲，沿途逃散，日渐减员。`;
    console.log("[Speech] 远输减员:", text);
    this.speak(text);
  }

  /**
   * 🔴 [2026-11-04 主人令「跟随军团在战略地图出现15秒连续减员，覆灭的时候，可以添加一段播报吗」]
   * 跟拍军团被行军减员啃到归零、就此覆灭时播一句。
   */
  public announceMarchAttritionWipeout(opts: {
    factionId: string;
    generalId?: string | null;
    generalName?: string | null;
    eliteName?: string | null;
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'starved', own: getFactionNameForSpeech(opts.factionId), lead: opts.generalId ?? null })) return;
    const lead = this.marchAttritionLead(opts);
    const text = `${lead}粮尽援绝，饥疲交加，士卒溃散殆尽，未见敌而全军覆没于道。`;
    console.log("[Speech] 远输覆灭:", text);
    this.speak(text);
  }

  /** 远输播报的主语：有将有精锐＝「某某所部某某军，」；否则＝「某国孤军，」 */
  private marchAttritionLead(opts: { factionId: string; generalId?: string | null; generalName?: string | null; eliteName?: string | null }): string {
    if (opts.generalName && opts.eliteName) {
      return `${getGeneralNameForSpeech(opts.generalId ?? undefined, opts.generalName)}所部${opts.eliteName}，`;
    }
    return `${getFactionNameForSpeech(opts.factionId)}孤军，`;
  }

  /** 跟随的军团路过自家据点添了兵：只交给乱斗解说，别的模式不念 */
  public announceResupply(opts: { factionId: string; generalId?: string | null; cityName: string; men: number }): void {
    if (this.enabled) this.told({ k: 'resupply', own: getFactionNameForSpeech(opts.factionId), lead: opts.generalId ?? null, city: opts.cityName, men: opts.men });
  }

  /** 援军参战：只有「武将+精锐」或「无将无精锐」两种；势取本场开局锁定值。 */
  public announceReinforcementJoin(opts: {
    factionId: string;
    ju: CaptureJu;                        // 援军加入时该侧的势（兵力比判定）
    generalId?: string | null;
    generalName?: string | null;
    eliteName?: string | null;
    side: 'attacker' | 'defender';
    cityName: string;
    battleSkillId?: string | null;       // 保留
  }): void {
    if (!this.enabled) return;
    if (this.told({ k: 'join', own: getFactionNameForSpeech(opts.factionId), lead: opts.generalId ?? null, attack: opts.side === 'attacker', city: opts.cityName })) return;
    const ju: CaptureJu = opts.ju;
    const action = opts.side === 'attacker' ? '攻打' : '救援';
    const fFaction = getFactionNameForSpeech(opts.factionId);
    const genLead = opts.generalName && opts.eliteName
      ? `${opts.generalName}亲率${opts.eliteName}`
      : `${fFaction}援军`;

    const RUSH_PHRASE: Record<CaptureJu, string> = { advantage: '星夜驰骋', balance: '马不停蹄', disadvantage: '倍道兼程' };
    const text = `${genLead}，${RUSH_PHRASE[ju]}，${action}${opts.cityName}。`;
    console.log("[Speech] 援军参战:", text);
    this.speak(text);
  }

  /**
   * 三势技释放（仅跟随军团那场战斗，攻/守各一次，由 CombatUI 调用）。
   * 句式：武将，本人势技名，精锐番号，八字诀（八字诀由 skillId 推六套，攻守分表）。
   * 入队成功返回 true，onStart 在该句出队、TTS 开口**之前**触发（CombatUI 用它驱动脉冲 Cut-in；2026-10-20 主人定「宁可字早」）；
   * 返回 false = 本句不播，调用方自行安排脉冲时机。
   */
  public announceSkillRelease(opts: {
    side: "attacker" | "defender";
    ju: CaptureJu;                    // 兵力比决定的势 → 选八字诀
    sixSet?: TacticalSixSet;          // 战术模式明确六计（直接按六计取对应八字诀，保证与技能效果一致）
    generalId?: string | null;
    generalName: string;
    skillDisplayName: string;
    skillId: string;
    eliteName?: string | null;
    opponentHasGeneral: boolean;
    /** 跟拍军团单位 id（用于技能音效；非跟拍不播） */
    audioUnitId?: string | null;
    onStart?: () => void;
    /** 战术模式六计：与技效、大字同刻开口，不等 Cut-in 闸门 */
    syncNow?: boolean;
  }): boolean {
    if (!this.enabled) return false;
    if (!opts.generalName || !opts.skillDisplayName) return false;
    // 返回 false：大字和音效由 CombatUI 照常出，这句话归解说
    if (this.told({ k: 'skill', lead: opts.generalId ?? null, skill: opts.skillDisplayName })) return false;
    // 优先按明确传入的 sixSet 或 skillId 对应的六计取八字诀，保证语音词与技能真实效果严格一致；兜底才按势二选一
    const pick = (a: StratagemKey, b: StratagemKey): StratagemKey => Math.random() < 0.5 ? a : b;
    const juMap: Record<CaptureJu, StratagemKey> = {
      advantage: pick('gong', 'sheng'),
      balance: pick('di', 'hun'),
      disadvantage: pick('bing', 'bai'),
    };
    const stratKey: StratagemKey = (opts.sixSet ? SIX_SET_TO_STRATAGEM_KEY[opts.sixSet] : undefined)
      ?? classifyStratagem(opts.skillId)
      ?? juMap[opts.ju];
    const bajue = STRATAGEM_BAJUE[opts.side][stratKey];
    if (!bajue) return false;
    const eliteClause = opts.eliteName ? `，${opts.eliteName}` : "";
    const speechName = getGeneralNameForSpeech(opts.generalId, opts.generalName);
    const text = `${speechName}，${opts.skillDisplayName}${eliteClause}，${bajue}`;
    console.log("[Speech] 技能:", text, `(id=${opts.generalId ?? "?"}, side=${opts.side})`);
    // 双方技能紧挨入队（短战/相持窗不足）→ 仅第一句开口时插技能音效，避免句间硬切
    const playSkillSfxOnStart = this.skillSpeakQueue.length === 0 && !this.skillSpeaking;
    const userOnStart = opts.onStart;
    const audioUnitId = opts.audioUnitId;
    this.skillSpeakQueue.push({
      text,
      skipGlobalNameReplace: true,
      syncNow: opts.syncNow,
      onStart: () => {
        if (playSkillSfxOnStart && audioUnitId) {
          audioManager.playGeneralSkillSfx(audioUnitId);
        }
        userOnStart?.();
      },
    });
    this.drainSkillQueue();
    return true;
  }

  /**
   * 🔴 [2026-10-25 直播免费模式] 直播间的感谢（订阅涨了等）。
   */
  public announceViewerThanks(text: string): void {
    if (!this.enabled) return;
    this.skillSpeakQueue.push({
      text,
      skipGlobalNameReplace: true,
      viewer: true,
      gapMs: 350,
      enqueuedAt: Date.now(),
    });
    this.drainSkillQueue();
  }

  /**
   * 直播间播报：押注截止、战局揭晓，不遮挡屏幕。
   */
  public announceViewerNotice(text: string): void {
    if (!this.enabled) return;
    const line = text.trim();
    if (!line) return;
    // 队列过长时丢弃最旧的普通观众提示，防刷屏堆积
    if (this.skillSpeakQueue.length >= 6) {
      const dropIdx = this.skillSpeakQueue.findIndex((item) => item.viewer);
      if (dropIdx >= 0) this.skillSpeakQueue.splice(dropIdx, 1);
    }
    this.skillSpeakQueue.push({
      text: line,
      skipGlobalNameReplace: true,
      viewer: true,
      gapMs: 350,
      enqueuedAt: Date.now(),
    });
    this.drainSkillQueue();
  }

  /** 清空技能播报队列（新战斗开打时，旧残留不再念） */
  private clearSkillQueue(): void {
    this.skillQueueGen++;
    this.skillSpeakQueue.length = 0;
    this.skillSpeaking = false;
    if (this.skillGateTimer) { window.clearTimeout(this.skillGateTimer); this.skillGateTimer = 0; }
    this.endSpeechDuckSessionIfIdle();
  }

  /** 串行出队：按入队顺序依次念（BattleField 已排劣先/均势随机）；onStart（大字 Cut-in）在开口**之前**触发 */
  private drainSkillQueue(): void {
    if (this.skillSpeaking) return;
    if (this.skillSpeakQueue.length === 0) return this.endSpeechDuckSessionIfIdle();
    // 🔴 [2026-10-20 主人令「不要语音比大字早一点念出来，宁可字早」]
    //    出队前先问 Cut-in 闸门：另一方大字还没收尾 → 这句语音连同它的大字一起等，绝不先开口。
    //    同时若当前正在播 S 级旁白或另一句语音，直播间播报也稍候再出队，既不打断旁白、也不会被 sTier 静默吞掉。
    // 🔴 [2026-11-04] 战术模式六计（syncNow）的大字是和这句同刻弹出的，闸门正是它自己刚占的，不能再等自己。
    const gateWait = (this.skillCutInGate && !this.skillSpeakQueue[0]?.syncNow) ? this.skillCutInGate() : 0;
    const busyWait = gateWait > 0 ? gateWait : (this.isSTierBusy() || this.activeEdgeAudio !== null || this.isSpeechBusy() ? 450 : 0);
    if (busyWait > 0) {
      if (!this.skillGateTimer) {
        const gateGen = this.skillQueueGen;
        this.skillGateTimer = window.setTimeout(() => {
          this.skillGateTimer = 0;
          if (gateGen !== this.skillQueueGen) return;
          this.drainSkillQueue();
        }, busyWait);
      }
      return;
    }
    // 观众提示排太久（仗都打完了）就别念了；技能句带大字 Cut-in，不丢
    while (
      this.skillSpeakQueue.length > 0
      && this.skillSpeakQueue[0].viewer
      && Date.now() - (this.skillSpeakQueue[0].enqueuedAt ?? Date.now()) > SpeechAnnouncer.VIEWER_NOTICE_STALE_MS
    ) {
      this.skillSpeakQueue.shift();
    }
    const next = this.skillSpeakQueue.shift();
    if (next === undefined) return this.endSpeechDuckSessionIfIdle();
    this.skillSpeaking = true;
    // 🔴 [2026-09-24 主人报「剧本模式下的战斗面板中，武将双方不要同时释放技能」]
    //    根因：剧本开战时正念战役旁白（sTier），speak() 对常规播报**当场**回调 onStart+onDone 不开口 →
    //    队列里攻守两句同一瞬间先后出队 → 两个 Cut-in 同刻弹出。语音关闭 / TTS 不可用也是同一条路。
    //    现在：一句亮相后至少过 SKILL_CUTIN_GAP_MS（= Cut-in 动画 3 秒）才放下一句，不管这句念没念出声。
    // 🔴 [2026-10-20] 大字先亮再开口：onStart 在调用 speak 之前触发，TTS 起声延迟只会让字比声早，不会让声比字早。
    const gen = this.skillQueueGen;
    const startedAt = Date.now();
    const minGapMs = next.gapMs ?? SpeechAnnouncer.SKILL_CUTIN_GAP_MS;
    next.onStart?.();
    this.speak(next.text, {
      skipGlobalNameReplace: next.skipGlobalNameReplace,
      onDone: () => {
        const wait = Math.max(0, startedAt + minGapMs - Date.now());
        const release = () => {
          if (gen !== this.skillQueueGen) return;   // 期间队列已被新一场清掉：旧计时器不再动状态
          this.skillSpeaking = false;
          this.drainSkillQueue();
        };
        if (wait > 0) window.setTimeout(release, wait); else release();
      },
    });
  }

  /** Cut-in 闸门：返回还需等待的毫秒（由 CombatUI 注册；>0 时技能语音暂不出队） */
  private skillCutInGate: (() => number) | null = null;
  private skillGateTimer = 0;
  public setSkillCutInGate(gate: (() => number) | null): void {
    this.skillCutInGate = gate;
  }

  /** 技能队列代号：每次清队列 +1，作废上一场残留的放行计时器 */
  private skillQueueGen = 0;

  /** 两句技能亮相的最短间隔（毫秒）= CombatUI 里 skill-cut-in 动画时长，保证双方大字不同刻、不叠 */
  private static readonly SKILL_CUTIN_GAP_MS = 3000;

  /** 实际语速：调用方显式给了就用（晋级赛解说），否则一律 NARRATION_RATE */
  private narratorRate(opts: SpeakOptions | undefined): number {
    return opts?.rate ?? SpeechAnnouncer.NARRATION_RATE;
  }

  private stopActiveEdgeAudio(): void {
    if (!this.activeEdgeAudio) return;
    URL.revokeObjectURL(this.activeEdgeAudio.src);
    try { this.activeEdgeAudio.pause(); this.activeEdgeAudio.src = ""; } catch { /* ignore */ }
    this.activeEdgeAudio = null;
  }

  /**
   * 云健优先通道：直连微软合成 Neural 男声并用 Audio 播放（Edge 已从网页语音接口撤除云健，故自建直连）。
   * 成功走 onPlay/onEnd（与 Web Speech 的 onstart/onend 同语义，驱动 cut-in/推进队列）；
   * 任何失败（合成/播放/超时/端点变动）调用 fallback 回落到 Web Speech（女声兜底），直播不哑。
   */
  private speakViaEdge(
    text: string,
    opts: SpeakOptions | undefined,
    cb: { onPlay: (durationMs?: number) => void; onEnd: () => void; isSettled: () => boolean; fallback: () => void },
  ): void {
    if (edgeTtsClient.isTemporarilyDisabled()) { cb.fallback(); return; }
    edgeTtsClient
      .synthesize(text, {
        rate: this.narratorRate(opts),
        pitchHz: opts?.pitchHz,
        breakMs: opts?.breakMs,
      })
      .then((blob) => {
        if (cb.isSettled()) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        const releaseAudio = audioManager.prepareSpeechAudio(audio);
        this.activeEdgeAudio = audio;
        const cleanup = () => {
          releaseAudio?.();
          URL.revokeObjectURL(url);
          if (this.activeEdgeAudio === audio) this.activeEdgeAudio = null;
        };
        // play 事件在音频头还没读完时就发，那时 duration 是 NaN；playing 才是真正出声，时长也有了
        let opened = false;
        audio.onplaying = () => {
          if (opened || cb.isSettled()) return;
          opened = true;
          console.log("[Speech] 使用: 云健 Neural (直连微软)");
          const durMs = isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : undefined;
          // 字幕超过两行要切屏：把这句真实时长交给字幕条配节奏（onPlay 里才 show 字幕）
          if (durMs !== undefined) SubtitleBanner.setNextSpeechDuration(durMs);
          cb.onPlay(durMs);
        };
        audio.onended = () => { cleanup(); cb.onEnd(); };
        audio.onerror = () => { cleanup(); if (!cb.isSettled()) cb.fallback(); };
        audio.play().catch(() => { cleanup(); if (!cb.isSettled()) cb.fallback(); });
      })
      .catch((e) => {
        console.warn("[Speech] 云健直连失败，回落 Web Speech:", (e as Error)?.message ?? e);
        if (!cb.isSettled()) cb.fallback();
      });
  }

  /** 是否有话正在念（兜底时刻过了就当念完，防卡死） */
  private isSpeechBusy(): boolean {
    if (!this.currentSpeech) return false;
    if (Date.now() > this.currentSpeech.until) {
      this.currentSpeech = null;
      return false;
    }
    return true;
  }

  /** 上一句念完：按到达顺序放排队的大事，排太久的丢掉 */
  private drainPendingSTier(): void {
    while (this.pendingSTier.length > 0 && !this.isSpeechBusy()) {
      const item = this.pendingSTier.shift()!;
      if (Date.now() - item.at > SpeechAnnouncer.PENDING_STIER_STALE_MS) {
        item.opts?.onStart?.();
        item.opts?.onDone?.();
        continue;
      }
      this.speak(item.text, item.opts);
      return;
    }
  }

  private speak(text: string, opts?: SpeakOptions): void {
    const now = Date.now();
    // 播报总开关关闭：直接丢弃（不排队不开口；回调仍释放，避免技能队列卡死）
    if (!this.enabled) {
      opts?.onStart?.();
      opts?.onDone?.();
      return;
    }
    // 🔴 [2026-11-09 主人定「不掐半句，按优先级排队，过时的丢掉」]
    //    有话正在念：大事排队等它念完；普通播报直接丢弃。谁也不从半句掐断谁。
    if (this.isSpeechBusy()) {
      if (opts?.sTier && this.pendingSTier.length < 8) {
        this.pendingSTier.push({ text, opts, at: now });
        return;
      }
      opts?.onStart?.();
      opts?.onDone?.();
      return;
    }
    // S 级播报期间，常规播报直接丢弃（不 cancel，不排队——慢直播宁缺毋滥）
    if (!opts?.sTier && now < this.sTierBusyUntilMs) {
      opts?.onStart?.();
      opts?.onDone?.();
      return;
    }

    // 字幕条不依赖语音引擎是否可用（无声环境下画面仍完整）
    // 🔴 [2026-09-16 主人报障「字幕和语音对不上」] 字幕**跟着开口时刻**出，别在 speak 一开头就亮：
    //    语音要等语音表就绪（50~450ms）+ 云端合成（~600ms），字幕早亮近一秒，观众看着就是不同步。
    //    仍保底：1.5s 内没能开口（语音引擎不可用/静音环境）也把字幕亮出来，画面不缺信息。
    let bannerShown = false;
    let bannerShownAt = 0;
    let bannerFallbackTimer = 0;
    let skipSpeech: (() => void) | undefined;
    const showBanner = (): void => {
      if (bannerShown || opts?.noBanner) return;
      bannerShown = true;
      bannerShownAt = Date.now();
      window.clearTimeout(bannerFallbackTimer);
      // 停留要盖住整段语音：短句仍是 9s，长段按估算时长走（settle 时会提前收）
      const banner = opts?.banner ?? "";
      const hold = banner
        ? Math.max(opts?.bannerMinMs ?? 0, Math.min(opts?.maxWaitMs ?? 9000, Math.max(9000, 1500 + banner.length * 400)))
        : Math.min(opts?.maxWaitMs ?? 15000, 1500 + text.length * 400);
      SubtitleBanner.show(banner, hold, opts?.bannerMultiline === true, opts?.bannerSingleScreen === true, () => skipSpeech?.());
    };

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      if (typeof window !== "undefined" && opts?.banner) showBanner();
      opts?.onStart?.();
      opts?.onDone?.();
      return;
    }
    bannerFallbackTimer = window.setTimeout(showBanner, 1500);
    const synth = window.speechSynthesis;

    if (opts?.sTier) {
      // 兜底占用窗口：按文本长度估读完时间，onend 会提前释放。
      // 🔴 长段解说要用 maxWaitMs 放宽，否则念到一半窗口就过期、普通播报插队打断。
      this.sTierBusyUntilMs = now + Math.min(opts?.maxWaitMs ?? 12000, 2500 + text.length * 350);
    }

    // 🔴 [2026-09-16 主人报障「第三段不读『然而』二字」]
    //    原来每段开口前无条件 cancel()。Chrome 的老毛病：cancel() 后紧接着 speak()，
    //    开头几个字会被吞掉。而串行播报里上一段**已自然念完**，synth 本就空闲，
    //    这个 cancel 纯属多余，白踩那个坑。只在确实有语音在播/排队时才打断。
    //    （云健那条路是播完整音频文件，不会吞字；吞字只会出在 Web Speech 回落上。）
    if (synth.speaking || synth.pending) synth.cancel();
    // Chrome 常见：cancel 后 speaking 卡住 paused，后续 speak 无声
    try { if (synth.paused) synth.resume(); } catch { /* ignore */ }
    // 停掉上一句云健 Audio（synth.cancel 只停 Web Speech，管不到 Audio 元素）
    this.stopActiveEdgeAudio();
    // 播报序号：本句开始即占号；云健是异步合成（~600ms），若这期间来了新一句，
    // 旧句 synthesize 迟到 resolve 时凭此判定「已被取代」而放弃播放，杜绝新旧两句声音重叠。
    const mySeq = ++this.speechSeq;
    const isCurrent = () => this.speechSeq === mySeq;
    // 占住「正在念」：兜底时长 = 本句最长等待 + 合成与语音表就绪的余量
    this.currentSpeech = {
      seq: mySeq,
      until: now + Math.min(opts?.maxWaitMs ?? 15000, 1500 + text.length * 400) + 4000,
    };

    // 战事长段实际出队后才压音乐。排队、被丢弃或关闭语音时均不改变音乐。
    if (opts?.banner) {
      if (this.briefingBgmReleaseTimer) window.clearTimeout(this.briefingBgmReleaseTimer);
      this.briefingBgmReleaseTimer = 0;
      audioManager.setBriefingBgmDuck(true);
    }

    // 🔴 [2026-10-02 主人定] 确定播报立即开启 duckSession（通知 AudioManager 避让），杜绝 Edge TTS 合成期间的重叠
    this.beginSpeechDuckSession();

    const speechText = opts?.skipGlobalNameReplace ? text : prepareSpeechText(text);
    const duckSafetyMs = Math.min(opts?.maxWaitMs ?? 15000, 1500 + text.length * 400);
    let settled = false;
    let started = false;
    let safety = 0;
    const fireStart = () => {
      if (started) return;
      started = true;
      showBanner();          // 字幕与真正开口同刻
      opts?.onStart?.();
    };
    const settle = (skipped = false, timedOut = false) => {
      if (settled) return;
      settled = true;
      if (this.activeSettleCallback === settle) this.activeSettleCallback = null;
      if (skipped || timedOut) {
        try { synth.cancel(); } catch { /* ignore */ }
        this.stopActiveEdgeAudio();
      }
      fireStart();
      window.clearTimeout(safety);
      window.clearTimeout(bannerFallbackTimer);

      const finish = () => {
        if (opts?.sTier) this.sTierBusyUntilMs = 0;
        if (skipped || !opts?.banner) {
          if (isCurrent()) SubtitleBanner.hide();
        } else {
        // 🔴 [2026-09-16 主人报障「字幕显示一下就没了」]
        //    SubtitleBanner 是全局单例。settle 里安排完这个延迟 hide 就立刻 onDone，
        //    调用方随即念下一段并 show 出新字幕 —— 1.2s 后这个定时器照样触发，
        //    收掉的是**下一段**刚显示的字幕，于是每段只闪一下。
        //    用播报序号挡掉：已被新一句取代就不许再收字幕。
          const minLeft = opts.bannerMinMs ? opts.bannerMinMs - (Date.now() - bannerShownAt) : 0;
          window.setTimeout(() => { if (isCurrent()) SubtitleBanner.hide(); }, Math.max(1200, minLeft));
        }
        if (this.currentSpeech?.seq === mySeq) {
          this.currentSpeech = null;
          // 在回调接下一段之前安排恢复，后续长段接手时会撤销它。
          if (opts?.banner) {
            this.briefingBgmReleaseTimer = window.setTimeout(() => {
              this.briefingBgmReleaseTimer = 0;
              audioManager.setBriefingBgmDuck(false);
            }, 1500);
          }
        }
        opts?.onDone?.(skipped);
        this.drainPendingSTier();
        this.endSpeechDuckSessionIfIdle();
      };

      // 🔴 [2026-09-16 主人定]「主要是播报，字幕是辅助」
      //    推进**只由语音说了算**：念完就立刻接下一段，绝不为了让字幕多停一会儿而拖住语音。
      //    曾按字幕估算时长延后 onDone，结果语音念完还干等好几秒，段间大段静默。
      //    字幕该停多久由它自己的 hold 管（见 showBanner），管不着语音的节奏。
      finish();
    };
    const armSafety = (ms: number) => {
      window.clearTimeout(safety);
      safety = window.setTimeout(() => settle(false, true), ms);
      if (this.currentSpeech?.seq === mySeq) {
        this.currentSpeech.until = Math.max(this.currentSpeech.until, Date.now() + ms + 1500);
      }
    };
    skipSpeech = () => { if (isCurrent()) settle(true); };
    this.activeSettleCallback = settle;
    // 开口前先留出连接与合成的时间，真正出声后再按实际时长重算
    armSafety(duckSafetyMs + 4000);

    // Web Speech 兜底通道：仅在 Edge TTS 不可用或合成/播放失败时才查系统语音表并排序
    const startWebSpeechFallback = (retried: boolean): void => {
      setTimeout(() => {
        if (settled || !isCurrent()) return;
        const voicesNow = this.getVoices();
        const hasZhVoice = voicesNow.some((v) => v.lang.toLowerCase().startsWith("zh"));
        if ((voicesNow.length === 0 || !hasZhVoice) && !retried) {
          startWebSpeechFallback(true);
          return;
        }

        const maleCandidates = this.rankMaleVoices(voicesNow);
        const fallback = this.pickBestVoice(voicesNow);
        // 候选：男声排序 + 降调兜底
        const candidates: { voice: SpeechSynthesisVoice; pitchDown: boolean }[] = maleCandidates.map((v) => ({
          voice: v,
          pitchDown: false,
        }));
        if (fallback?.pitchDown && !candidates.some((c) => c.voice === fallback.voice)) {
          candidates.push(fallback);
        }
        if (candidates.length === 0 && fallback) candidates.push({ voice: fallback.voice, pitchDown: fallback.pitchDown });

        // [2026-07-27] 语音清单诊断改为每会话只打一次。
        if (!SpeechAnnouncer.voiceDiagLogged) {
          SpeechAnnouncer.voiceDiagLogged = true;
          const allZh = voicesNow.filter((v) => v.lang.toLowerCase().startsWith("zh"));
          const zhNames = allZh.map((v) => {
            const eff = this.getVoiceEffectiveName(v);
            const bad = this.isVoiceNameCorrupt(v) ? "⚠坏名" : "";
            return `${bad}${eff}[${v.lang}]`;
          }).join(" | ");
          console.log(
            `[Speech] 诊断（本会话仅此一次）| 总${voicesNow.length} 中文${allZh.length} 男声候选${maleCandidates.length}`,
            `\n  中文: ${zhNames || "（空）"}`,
            `\n  候选: ${candidates.map((c) => this.getVoiceEffectiveName(c.voice)).join(" → ") || "（无）"}`,
          );
        }

        const speakWithCandidate = (idx: number): void => {
          if (settled || !isCurrent()) return;
          const utterance = new SpeechSynthesisUtterance(speechText);
          utterance.lang = "zh-CN";
          const rate = this.narratorRate(opts);
          utterance.rate = rate;
          // 系统合成器可能只在入队时读取音量。归零时结束这一句并释放队列，避免继续出声。
          audioManager.prepareSpeechAudio(utterance, () => {
            if (!settled && isCurrent()) settle(false, true);
          });

          const picked = candidates[idx];
          if (picked) {
            utterance.voice = picked.voice;
            if (picked.pitchDown) utterance.pitch = 0.65;
            console.log(
              `[Speech] 使用[${idx + 1}/${Math.max(1, candidates.length)}]:`,
              this.getVoiceEffectiveName(picked.voice),
              picked.pitchDown ? "(降调兜底)" : "",
              this.isVoiceNameCorrupt(picked.voice) ? "(name损坏·靠URI)" : "",
            );
          } else {
            console.warn("[Speech] 无候选音色，用系统默认");
          }

          utterance.onstart = () => {
            if (settled || !isCurrent()) return;
            this.beginSpeechDuckSession();
            armSafety(duckSafetyMs);
            fireStart();
          };
          utterance.onend = () => settle();
          utterance.onerror = (ev) => {
            if (settled || !isCurrent()) return;
            const err = (ev as SpeechSynthesisErrorEvent).error;
            // cancel / 换句打断：忽略，勿顺延或 settle（否则会误杀新一句）
            if (err === "interrupted" || err === "canceled") return;
            console.warn(`[Speech] onerror(${err}) @候选${idx}:`, picked ? this.getVoiceEffectiveName(picked.voice) : "default");
            // 损坏 Online Natural 常在此处失败 → 顺延下一男声（如康康 Desktop）
            if (idx + 1 < candidates.length) {
              armSafety(duckSafetyMs);
              speakWithCandidate(idx + 1);
              return;
            }
            settle();
          };

          try {
            synth.speak(utterance);
            if (synth.paused) synth.resume();
          } catch (e) {
            console.warn("[Speech] speak 抛错:", e);
            if (idx + 1 < candidates.length) speakWithCandidate(idx + 1);
            else settle();
          }
        };

        speakWithCandidate(0);
      }, retried ? 450 : 50);
    };

    // 云健优先：直连微软取回 Neural 男声；任何失败回落到 Web Speech 候选链（女声兜底）
    this.speakViaEdge(speechText, opts, {
      onPlay: (durationMs) => {
        this.beginSpeechDuckSession();
        // 时长已知就等它念完，不受 maxWaitMs 限制，绝不掐半句
        armSafety(durationMs !== undefined ? durationMs + 2500 : duckSafetyMs);
        fireStart();
      },
      onEnd: () => settle(false, false),
      isSettled: () => settled || !isCurrent(),
      fallback: () => { armSafety(duckSafetyMs + 1000); startWebSpeechFallback(false); },
    });
  }
}

/** 全局单例 */
export const speechAnnouncer = new SpeechAnnouncer();
