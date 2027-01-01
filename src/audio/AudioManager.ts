export type AudioCategory = 'ui' | 'battle' | 'feed' | 'bgm';















import { getRegion, type RegionType } from '../systems/RegionSystem';







import { extractPortraitFolder } from '../config/PortraitAdjust';







import { toBase16, type Base16Culture } from '../systems/CultureBase16';







import { ALL_BRANCHES_MAP, toCulture66 } from '../systems/CultureHierarchy';







import { REGION_TO_BRANCH } from '../config/deCastleAssets';







import { BGM_TITLES } from './bgmTitles';







import { BGM_DURATIONS } from './bgmDurations';
import bgmManifest from 'virtual:bgm-manifest';
import { SHOT_LEVELS, TournamentAudio, tournamentBattleGain, type TournamentShot } from './TournamentAudio';














import type { TacticalSixSet } from '../data/TacticalSkillCatalog';















export type SoundKey =







    | 'march_loop'







    | 'cavalry_march_loop'







    | 'player_march_loop'







    | 'naval_march_loop'







    | 'naval_battle_loop'







    | 'battle_loop'







    | 'battle_victory'







    | 'battle_defeat'







    | 'general_skill'







    // 战术六计释放：玩家／观众正常响度，武将自己释放降低响度







    | 'skill_gongzhan'







    | 'skill_shengzhan'







    | 'skill_dizhan'







    | 'skill_hunzhan'







    | 'skill_bingzhan'







    | 'skill_baizhan'







    // 海战音效（2026-08-19 加：帝国时代2 DE 战斗音效）







    | 'naval_arrow_fire'







    | 'naval_cannon_fire'







    | 'naval_sink'







    | 'naval_explode'







    | 'naval_cannon_splash'







    // 陆战音效（2026-08-19：帝国时代2 DE 陆战战斗音效）







    | 'gun_fire'







    | 'explosion'







    // 🔴 [2026-09-16 主人「近战兵没有了也就没有音效了，应该加 DE 的射箭音效」]







    | 'arrow_fire'

    | 'arrow_storm'







    // 陆战接触音景（2026-08-19 主人提供：两军接触起循环垫底、13 退场停，66.9s）







    | 'land_contact'







    // 🔴 [2026-09-11 主人定]「战术模式 30 秒的时候用城墙倒塌.WAV 音效」







    | 'wall_collapse'







    | 'building_collapse'







    | 'siege_impact'







    | 'siege_launch'







    | 'siege_destroyed'







    | 'elephant_attack'







    | 'elephant_die'







    | 'flamethrower_fire'







    | 'battle_horn'







    // 🔴 [2026-10-22] DE 原声：刀剑命中、刀剑金属碰撞、步兵阵亡、马匹倒毙、箭塔火箭齐射、僧侣施法







    | 'melee_hit'







    | 'sword_clank'







    | 'death_infantry'







    | 'death_horse'
    | 'horse_march'







    | 'tower_arrow_flame'







    | 'monk_cast'







    // 战略地图动态天气环境音效（DE 原版环境音 + 风雨雷电合成）







    | 'weather_storm_loop'







    | 'weather_rain_loop'







    | 'weather_blizzard_loop'







    | 'weather_sandstorm_loop'







    | 'weather_fog_loop'







    | 'weather_wind_loop'
    | 'tradewind_sail_loop'







    | 'weather_thunder'
    // 战术陆战 / 战术海战 / 晋级赛专属仪式与战斗音效（2026-12-25 补齐）
    | 'tournament_wave_drum'
    | 'tournament_sortie_horn'
    | 'tournament_viewer_rally'
    | 'tournament_champion_fanfare'
    | 'naval_horn'
    | 'naval_ram'
    | 'ui_countdown_tick'







    | 'bgm_main';















interface SoundDefinition {







    category: AudioCategory;







    sources: string[];







    volume?: number;







    cooldownMs?: number;







}















export interface AudioSettings {







    enabled: boolean;







    masterVolume: number;







    categoryVolume: Record<AudioCategory, number>;







}















/**







 * 🔴 [2026-09-16 主人定]「游戏中主要就三种：1 背景音乐、2 音效、3 播报。







 *                        不压可以吗，例如 1 小、2 中、3 大。」







 * 改为**静态分层**：三层各占一个固定音量，互不动态压低。







 * 之所以能这么做 —— 优先级靠**音量差**保证，不必靠闪避去实时抢：







 *      BGM 0.60  →  音效 0.70  →  播报 1.00







 *      音效比音乐高 +1.3dB，播报又比音效高 +3.1dB，比音乐高 +4.4dB。







 * 🔴 [2026-10-02 主人定] BGM 基准从 0.45 提至 0.60：让打底音乐更充盈，在战术播报时也能清晰听到旋律衬托。







 *







 * ⚠️ STORAGE_KEY 必须跟着升版号：旧版 v2 的设置存在 localStorage 里，







 *    不升版的话浏览器会拿旧值覆盖这里的新默认值，改了等于没改。







 */







const STORAGE_KEY = 'mapwar_audio_settings_v3';







const DEFAULT_SETTINGS: AudioSettings = {







    enabled: true,







    masterVolume: 0.5,







    categoryVolume: {







        // 2 音效（中）：界面/战斗/情报同一层







        ui: 0.70,







        battle: 0.70,







        feed: 0.70,







        // 1 背景音乐（小）：打底，充盈衬托







        bgm: 0.60,







    },







};















// ---- 混音闪避（ducking）：语音优先，音效与音乐打底衬托 ----







// 播报响时音效/音乐压到低量衬托，不抢语音；无播报时各层正常。







const DUCK = {














    // 🔴 [2026-11-12 主人定] 仅「战事两段播报」（战略段/战术段）时压背景音乐到 0.45（约 -7dB，人声高出音乐约 11dB）；
    //    晋级赛走下方解说档，其余模式的武将技、战报不压音乐。
    bgmUnderSpeech: 0.45,







    bgmUnderSfx: 1,







    bgmUnderMarch: 1,







    bgmUnderBattleAmbience: 1,







    sfxUnderSpeech: 1,



    // 播报期间，战略和战术战场声、六计音效一起让位，持续播放。
    battleAmbienceUnderSpeech: 0.35,
    // 晋级赛音乐只小幅起伏，较长的解说空档才把旋律带回来。
    bgmInCommentary: 0.62,
    bgmUnderCommentary: 0.46,
    // 🔴 [2026-11-25 主人令「天气的音效的音量有点大，会影响播报」] 天气循环音与雷声：播报重叠时同步压到 0.40（不停轨）
    weatherUnderSpeech: 0.40,







} as const;







/** 播报跟随主音量，音乐和战场声各按 DUCK 调整。 */







const SPEECH_GAIN = 1.0;















// ---- 音量渐变时长（ms）：消除各路声音硬切的不适感 ----







const FADE = {







    /** 播报/音效闪避（duck）的音量渐变——更缓，消除硬切感 */







    duck: 600,
    commentaryRelease: 2000,







    /** 行军循环音的淡入淡出 */







    loop: 600,







    /** 自制战斗音景（land_contact / battle_loop / naval_battle_loop）平滑渐显 */







    battleLoopIn: 1200,







    /** 自制战斗音景（land_contact / battle_loop / naval_battle_loop）平滑渐隐 */







    battleLoopOut: 1800,







    /** 一次性音效淡入（武将技等） */







    oneShot: 200,







    /** BGM 换曲（切文化区/随机轮播）交叉淡入淡出 */







    bgmCrossfade: 900,







} as const;















const SOUND_DEFINITIONS: Record<SoundKey, SoundDefinition> = {







    march_loop: sound('battle', 'march_loop', 0.15, 0),







    // 纯骑部队（草原/青藏/中亚）专用行军音效，与步骑 march_loop 分开







    cavalry_march_loop: sound('battle', 'cavalry_march_loop', 0.18, 0),







    // 🔴 [2026-09-11 主人定]「把这个改为玩家行军音效」——玩家（乱入者）**独骑**行军专用循环音。







    //    素材：主人提供的 `玩家骑马.WAV`（44.1k 立体声 22.04s），转 vorbis → public/sfx/player_march_loop.aud。







    //    音量 0.7 是**响度对齐**的结果，不是随手写的：EBU R128 实测







    //      march_loop -12.8 LUFS @0.15 → 折算 -29.3；cavalry_march_loop -12.0 LUFS @0.18 → -26.9；







    //      本文件 -24.3 LUFS（峰值 -0.0 dBFS，马蹄瞬态多、整体偏轻，比那两条低约 12dB）。







    //    取 0.7 → 折算 -27.4，正好落在两条行军循环之间；照抄 0.18 会低 12dB，等于听不见。







    player_march_loop: sound('battle', 'player_march_loop', 0.7, 0),







    // 主人提供的“航海.WAV”：海军实际航行期间循环，停航/交战/取消跟拍时淡出。







    // 原文件 EBU R128 -23.0 LUFS；0.55 后约 -28.2 LUFS，与现有三条行军循环响度相当。







    naval_march_loop: sound('battle', 'naval_march_loop', 0.55, 0),







    // 主人提供的“海战音效.WAV”：跟拍舰队交战期间循环，与航海行军音、陆战循环音互斥。







    // 原文件 -14.1 LUFS，与 battle_loop 的 -13.9 LUFS 接近，沿用 0.7 保持战斗响度一致。







    naval_battle_loop: sound('battle', 'naval_battle_loop', 0.7, 0),







    // 🔴 [2026-11-30 主人提供「战斗音效.WAV」替换] 战略地图跟拍军团交战循环；66.2s、-13.9 LUFS；与 land_contact 同一文件（旧版已按主人令删除）
    battle_loop: sound('battle', 'battle_loop', 0.7, 0),







    battle_victory: sound('battle', 'battle_victory', 0.5, 1800),







    battle_defeat: sound('battle', 'battle_defeat', 0.4, 1800),







    general_skill: sound('battle', 'general_skill', 0.45, 1800),







    // 战术六计释放音效（帝国时代2 DE 原版音效提取并按 -15 LUFS 校准）







    // 🔴 [2026-11-08 主人令「请分别套用给战术模式中的六计音效」] 攻战／胜战／混战／并战／败战 五计改用主人自制的成套音效：
    //    skill_<six>_v2.aud，五条统一归一到 -13 LUFS ±0.4、真峰 ≤ -2.1 dBFS（48k 立体声 ogg）。
    //    敌战计本次没给素材，仍用原 skill_dizhan_1/2；原六条旧素材全部保留在 public/sfx 不删，回退改一行即可。
    //    冷却 600ms：防止攻守双方同一瞬间各放一次、两条长音叠成糊。
    skill_gongzhan: sounds('battle', ['skill_gongzhan_v2'], 1.0, 600),







    skill_shengzhan: sounds('battle', ['skill_shengzhan_v2'], 1.0, 600),







    skill_dizhan: sounds('battle', ['skill_dizhan_1', 'skill_dizhan_2'], 1.0, 600),







    skill_hunzhan: sounds('battle', ['skill_hunzhan_v2'], 1.0, 600),







    skill_bingzhan: sounds('battle', ['skill_bingzhan_v2'], 1.0, 600),







    // 🔴 [2026-11-08 主人令「请分别套用给战术模式中的六计音效」] 败战计用主人给的《败战计.WAV》
    //    （= 之前那条「乱箭」的原文件，10.01s）：skill_baizhan_v2.aud，-13.0 LUFS / 真峰 -6.5 dBFS。
    //    上一版 3.5s 截段 skill_baizhan_storm.aud 保留不删，想换回短版改这一行即可。
    // 🔴 [2026-11-09 主人选 A] 声画对齐：素材截 **0–4.5s + 0.5s 淡出**，与六计特效 SKILL_CAM_SEC = 4.5s 同长。
    //    现文件 skill_baizhan_v2.aud = 4.50s / -13.8 LUFS / 真峰 -6.7dBFS；10 秒原件备份在
    //    scratch/sfx_baizhan_orig_20261109/skill_baizhan_v2_10s.aud（要回退直接拷回）。
    // 🔴 [2026-11-09 主人令「渐隐时长请加长」] 淡出 0.5s → **1.5s**（3.0s 起收、4.5s 归零），总长仍 4.50s 对齐 SKILL_CAM_SEC；
    //    -13.4 LUFS / 真峰 -6.4 dBFS。0.5s 淡出那版备份在同目录 skill_baizhan_v2_4.5s_fade0.5.aud。
    skill_baizhan: sounds('battle', ['skill_baizhan_v2'], 1.0, 600),







    // 海战音效（2026-08-19：帝国时代2 DE 战斗音效，多源随机变奏）







    naval_arrow_fire: sounds('battle', ['naval_arrow_fire_1', 'naval_arrow_fire_2', 'naval_arrow_fire_3', 'naval_arrow_fire_4'], 0.65, 250),







    naval_cannon_fire: sounds('battle', ['naval_cannon_fire_1', 'naval_cannon_fire_2', 'naval_cannon_fire_3', 'naval_cannon_fire_4', 'naval_cannon_fire_5', 'naval_cannon_fire_6'], 0.85, 400),







    naval_sink: sounds('battle', ['naval_sink_1', 'naval_sink_2', 'naval_sink_3', 'naval_sink_4', 'naval_sink_5', 'naval_sink_6'], 0.55, 0),







    naval_explode: sounds('battle', ['naval_explode_1', 'naval_explode_2', 'naval_explode_3', 'naval_explode_4'], 0.7, 0),







    naval_cannon_splash: sounds('battle', ['naval_cannon_splash_1', 'naval_cannon_splash_2', 'naval_cannon_splash_3', 'naval_cannon_splash_4'], 0.45, 250),







    // 陆战音效（2026-08-19：帝国时代2 DE 陆战战斗音效，多源随机变奏）







    gun_fire: sounds('battle', ['gun_fire_1', 'gun_fire_2', 'gun_fire_3', 'gun_fire_4', 'gun_fire_5', 'gun_fire_6'], 0.55, 150),   // 0.75→0.55：全表最高，且火器成排齐射时多发叠加







    explosion: sounds('battle', ['explosion_1', 'explosion_2', 'explosion_3', 'explosion_4', 'explosion_5', 'explosion_6'], 0.65, 200),







    // 陆战接触音景（2026-11-30 起与 battle_loop 同一文件「战斗音效.WAV」，66.2s）：**循环播放**，







    // 两军接触起循环垫底、13 退场停。13 期间不播旧的 battle_loop（见 syncFollowedLegionAudio），







    // 这条就是那块空缺的底噪；具体的刀剑/枪炮事件音效叠在它上面。







    /**







     * 🔴 [2026-09-16 主人定]「战术模式中，如果近战兵没有了，也就没有音效了，应该添加 DE 中的射箭音效」







     *







     * 起因：`land_contact`（近战接触音景）在近战兵死绝后会淡出（2026-09-15 主人自己定的），







     * 而弓弩对射这一段**一个音效都没有** —— 攻城器械有 siege_launch、火器有 gun_fire，







     * 唯独常规远程兵（弓/弩/标枪/飞斧…）射出去是全静音的。







     *







     * 素材直接复用海战那批 DE 箭矢发射声（`naval_arrow_fire_*`，同一批提取，本来就是弓弦+箭雨声），







     * 不新提取；只是陆战的密度与海战完全不同，所以**单独开一条键**来配音量与冷却。







     *







     * 音量/冷却的实测标定（ffmpeg ebur128，与 siege_impact 那条注释同一套方法）：







     *   · 素材本身 4 条平均 **-33.5 LUFS**，单条时长 **约 1.97s**（是一轮箭雨，不是单发）







     *   · 冷却 700ms + 1.97s 时长 ⇒ 稳态约 **2.8 层重叠**（≈ +4.5dB）







     *   · 0.48 折算单发 -39.9 LUFS，叠 2.8 层后约 **-35.4 LUFS**







     *   · 对照：gun_fire -36.5、海战箭矢 -37.2、land_contact -21.4、siege_impact -23.0







     *     → 比火器单发略高 1dB（这一段它是唯一的声音，得撑得住场），远低于近战底噪，不抢戏。







     *   ⚠️ 冷却别往 250ms 调（海战那条的值）：陆战几十个弓手几乎每帧都在放箭，







     *      250ms 会叠到 8 层，糊成一片白噪。要调手感就改这一行的两个数。







     */







    arrow_fire: sounds('battle', ['naval_arrow_fire_1', 'naval_arrow_fire_2', 'naval_arrow_fire_3', 'naval_arrow_fire_4'], 0.48, 700),

    // 🔴 [2026-11-08 主人令「建筑射箭套用音效，arrow_storm.aud，不要其他的。但是是一个10秒的，不要连播」]
    //    箭塔/城堡塔楼放箭只播这一条（10.01s 的万箭齐发，-21.2 LUFS）；原 tower_arrow_flame 不再触发。
    // 🔴 [2026-11-09 主人令「12秒有点长，改为3秒试试」] 冷却 12s → **3s**。
    //    ⚠️ 素材 10s：3s 冷却意味着最多约 3~4 层首尾相叠，会明显更密、更响；嫌糊就回调 6000。
    // 🔴 [2026-11-09 主人令「建筑射箭这个音效音量小了，请大一点」] 0.50 → **0.80**（+4dB）。
    // 🔴 [2026-11-09 主人令「每次播报完成，然后2秒后再次播放」] 冷却 = 素材 10s + 空档 2s = **12000ms**。
    //    从「开始播放」计时：10 秒放完 → 再静 2 秒 → 下一次塔放箭才重新起一段，永不叠层。
    arrow_storm: sound('battle', 'arrow_storm', 0.80, 12000),







    // 🔴 [2026-10-02 主人定]「战术模式下，有一个我自己做的战斗音效。请提高他的音量和播报一致」；[2026-11-20] 改：可与播报重叠，重叠压到 battleAmbienceUnderSpeech。







    // 陆战接触音景（🔴 2026-11-30 主人「battle_loop 和 land_contact 这两个一样，都替换掉」：换成「战斗音效.WAV」，与 battle_loop 同一文件，66.2s、-13.9 LUFS；旧版已按主人令删除）：两军接触起循环垫底、13 退场停。







    // 音量与播报对齐 (getSpeechVolume()*0.70)；播报重叠时压到 battleAmbienceUnderSpeech（0.35），平滑渐变。







    land_contact: sound('battle', 'land_contact', 0.70, 0),







    // DE 城墙/石门崩塌碎石音效（Building_Rumble_01..03 + Building_Debris_01..03，-15 LUFS）







    wall_collapse: sounds('battle', ['wall_collapse_1', 'wall_collapse_2', 'wall_collapse_3'], 0.65, 300),







    // 攻城武器（2026-08-24 主人：「战斗开始前 30 秒是攻城武器攻击，但是没有音效」）。







    // ⚠️ 素材是**借用**同一批 DE 战斗音效，不是攻城武器的原声——







    //    DE 的攻城音效封在 Wwise `.pck` 里（resources/wwise/Base.pck），







    //    要 wwiser + vgmstream 解包才能拿到，见 scratch/wwiser。素材到位后只改这两行。







    //   siege_impact = 冲车撞门 / 投石命中：低频重击闷响，借 explosion（DE 原声，音色同源）







    //   siege_launch = 投石车配重砸下 / 弩炮弹射：借 naval_cannon_fire 的发射闷响







    // 音量比火器低：攻城武器 4~6 个同时凿墙，冷却也拉长防止糊成一片。







    // 🔴 siege_impact = **DE 原声**（主人 2026-08-24 从 52 个候选里听出来的：wem 453205371，







    //    Custom Vorbis / 48kHz / 单声道 / 1.10s）。提取链路：







    //      wwise/Base.pck (AKPK) → bnk 内嵌 wem (BKHD+DIDX) → vgmstream 解 Wwise Vorbis → ogg







    //    DE **没有公开音效名字表**（dat 的 sound_id 全 -1、sounds.json 只有 49 条 UI 音、







    //    社区 wwnames 没收录 AoE2 DE、按命名规律猜的 4428 个候选零匹配），







    //    所以只能提取全部 6732 个再靠人耳指认。原始素材留在 scratch/de_audio/。







    // 🔴 [2026-10-07 主人令「按这套官方对应关系为您直接换上」] DE 攻城原声（wwiser 从 bank00.txt 精确对应）







    //    siege_impact = 冲车撞门 (wem 109308349, 229010215) + 石弹砸墙 (wem 241430262, 270594082, 453205371)







    siege_impact: sounds('battle', ['siege_impact_1', 'siege_impact_2', 'siege_impact_3', 'siege_impact_4', 'siege_impact_de'], 0.62, 260),







    //    siege_launch = 投石车/中投发射 (wem 37765250, 630102252) + 巨投配重抛石 (wem 425532147, 479664391)







    siege_launch: sounds('battle', ['siege_launch_1', 'siege_launch_2', 'siege_launch_3', 'siege_launch_4'], 0.55, 350),







    // DE 建筑坍塌轰鸣 Building_Large_Rumble (wem 997585020, 162929423, 357570649, 158448836，均值 -33.9 LUFS)







    building_collapse: sounds('battle', ['building_collapse_1', 'building_collapse_2', 'building_collapse_3', 'building_collapse_4'], 0.78, 500),







    // DE 攻城武器/战车被毁散架 Siege_Weapon_Destroyed (wem 576386269, 585964358, 127361390, 120049907, 451599220，均值 -23.8 LUFS)







    siege_destroyed: sounds('battle', ['siege_destroyed_1', 'siege_destroyed_2', 'siege_destroyed_3', 'siege_destroyed_4', 'siege_destroyed_5'], 0.52, 600),







    // DE 战象挥牙嘶鸣 War_Elephant_Attack (wem 1056783078, 577420749, 470969236, 738262577, 342379629，均值 -27.7 LUFS)







    // 🔴 [2026-11-08 主人令「大象的声音…音量有点小」] 素材本身只有 -24.7～-30.3 LUFS，太轻；
    //    已把 5 条攻击音归一到 **-20 LUFS**（真峰 ≤ -13dBFS，原件备份 scratch/sfx_elephant_orig_20261108），
    //    音量 0.65 → **0.80**。折算约 -22.4 LUFS，高过 land_contact 底噪（-24.5）约 2dB，象吼能压住战场。
    elephant_attack: sounds('battle', ['elephant_attack_1', 'elephant_attack_2', 'elephant_attack_3', 'elephant_attack_4', 'elephant_attack_5'], 0.80, 1200),







    // DE 战象倒毙哀鸣 War_Elephant_Death (wem 72901919, 826665418, 489483560, 847663669, 531215225，均值 -31.8 LUFS)







    // 🔴 [2026-11-08 同上] 死亡音 5 条归一到 **-21 LUFS**，音量 0.75 → **0.85**（折算约 -22.4 LUFS）。
    elephant_die: sounds('battle', ['elephant_die_1', 'elephant_die_2', 'elephant_die_3', 'elephant_die_4', 'elephant_die_5'], 0.85, 800),







    // DE 希腊火喷射 Flamethrower_Short (wem 10353045, 936975001, 62497673, 1069459394, 274178430，均值 -30.5 LUFS)







    flamethrower_fire: sounds('battle', ['flamethrower_fire_1', 'flamethrower_fire_2', 'flamethrower_fire_3', 'flamethrower_fire_4', 'flamethrower_fire_5'], 0.65, 500),







    // DE 战术开战冲锋号角 Charge Horn (wem 450474346，-26.8 LUFS)







    // 原声真峰只有 -13 dBFS，折算后 -34 LUFS，压在底噪下听不见；battle_horn_loud 是它整体提 10 dB（tools/synth-battle-sfx.mjs）
    battle_horn: sound('battle', 'battle_horn_loud', 0.60, 3000),







    // 🔴 [2026-10-22 主人「小战役…套DE的音效」「用逆向看看…不可能没有对应的标号」] DE 原声，按 dat 里的 Wwise 事件对上：







    //    刀剑命中＝长剑兵/骑士攻击动画的帧音事件 542552093（dat 声音 619 mhit_longsword1）→ 12 个源 wem；







    //    步兵阵亡＝死亡动画事件 2793609136（dat 声音 294 death1~6）→ 取前 6 个源；







    //    马匹倒毙＝骑士死亡动画事件 190614743（dat 声音 410 hdeath）→ 比步兵多出的 5 个马声源。







    //    对应关系与转换脚本：scratch/de_sfx_named/resolve_events.py。实测响度：刀剑 -26~-31 LUFS、阵亡 -28~-35、马 -25~-33。







    //    音量按「单发比放箭略低」压：几十人对砍，冷却 150ms 防糊成一片。







    melee_hit: sounds('battle', ['melee_hit_1', 'melee_hit_2', 'melee_hit_3', 'melee_hit_4', 'melee_hit_5', 'melee_hit_6', 'melee_hit_7', 'melee_hit_8', 'melee_hit_9', 'melee_hit_10', 'melee_hit_11', 'melee_hit_12'], 0.35, 150),







    // DE 刀剑金属招架碰撞声 Sword_Clank / Sword_Broad_Clank（wem 1031194429 等 5 源，-15 LUFS）







    // 🔴 [2026-11-08 主人令「这几个的声音更重，可以用来近战士兵打击城墙城门，建筑等音效」]
    //    近战兵（步兵/骑兵，不含攻城器械）砍城墙、城门、建筑时播这一条：每轮出手一声，重击质感。
    // 🔴 [2026-11-08 主人令「士兵打建筑的音效太频繁了。降低」] 冷却 120ms → 450ms（约 2.2 声/秒），音量 0.45 → 0.40。
    // 🔴 [2026-11-30 主人「把声量低一点」] 砍城门剑击 0.40 → 0.25（约 -4dB）
    sword_clank: sounds('battle', ['sword_clank_1', 'sword_clank_2', 'sword_clank_3', 'sword_clank_4', 'sword_clank_5'], 0.25, 450),







    death_infantry: sounds('battle', ['death_infantry_1', 'death_infantry_2', 'death_infantry_3', 'death_infantry_4', 'death_infantry_5', 'death_infantry_6'], 0.32, 2400),







    death_horse: sounds('battle', ['death_horse_1', 'death_horse_2', 'death_horse_3', 'death_horse_4', 'death_horse_5'], 0.30, 2800),

    // 🔴 [2026-11-08 主人令「这些是马叫，可以用在骑兵行军中」] 骑兵行军时偶发一声马叫（借用 death_horse 1..5 素材）：
    //    只跟拍军团、只在行军状态、9s 冷却（一次行军大约几声），音量 0.22 压在 cavalry_march_loop 底下。
    horse_march: sounds('battle', ['death_horse_1', 'death_horse_2', 'death_horse_3', 'death_horse_4', 'death_horse_5'], 0.22, 9000),







    // DE 守城箭塔/城堡/建筑火箭齐射声（PLAY_MISSILE_ARROW_TOWER_FLAME + WHOOSH_FLAME，-15 LUFS）







    tower_arrow_flame: sounds('battle', ['tower_arrow_flame_1', 'tower_arrow_flame_2', 'tower_arrow_flame_3'], 0.50, 450),







    // DE 僧侣/法术单位吟唱攻击声（PLAY_MONK_ATTACKING + PLAY_ATTACK_MONK_CONVERTING，-15 LUFS）







    monk_cast: sounds('battle', ['monk_cast_1', 'monk_cast_2', 'monk_cast_3'], 0.55, 2600),







    // 动态天气环境音（战略地图与战术模式共用；DE 原版风浪雪漠环境音 + 雨声/雷鸣）







    // 🔴 [2026-11-04 主人令「天气音整体调大，战术也响」→ 2026-11-25 保留平时音量，接入播报闪避 DUCK.weatherUnderSpeech = 0.40]
    weather_storm_loop: sound('battle', 'weather_storm_loop', 0.90, 0),
    weather_rain_loop: sound('battle', 'weather_rain_loop', 0.80, 0),
    weather_blizzard_loop: sound('battle', 'weather_blizzard_loop', 0.90, 0),
    weather_sandstorm_loop: sound('battle', 'weather_sandstorm_loop', 0.95, 0),
    weather_fog_loop: sound('battle', 'weather_fog_loop', 0.70, 0),
    weather_wind_loop: sound('battle', 'weather_wind_loop', 0.75, 0),
    // [2026-11-09 主人令] 信风航段（阿卡普尔科→关岛）持续风声：复用风声素材，独立于天气声道，不与天气互抢
    tradewind_sail_loop: sound('battle', 'weather_wind_loop', 0.6, 0),
    weather_thunder: sounds('battle', ['weather_thunder_1', 'weather_thunder_2', 'weather_thunder_3'], 0.85, 2200),

    // 战术陆战 / 战术海战 / 晋级赛专属仪式与战斗音效（48kHz Ogg Vorbis，tools/synth-battle-sfx.mjs 标定）
    tournament_wave_drum: sounds('battle', ['tournament_wave_drum_1', 'tournament_wave_drum_2'], 0.62, 1600),
    tournament_sortie_horn: sound('battle', 'tournament_sortie_horn', 0.68, 2200),
    tournament_viewer_rally: sound('battle', 'tournament_viewer_rally', 0.48, 5000),
    tournament_champion_fanfare: sound('battle', 'tournament_champion_fanfare', 0.72, 4000),
    naval_horn: sound('battle', 'naval_horn', 0.48, 3000),
    naval_ram: sounds('battle', ['naval_ram_1', 'naval_ram_2'], 0.80, 700),
    ui_countdown_tick: sound('ui', 'ui_countdown_tick', 0.60, 750),







    bgm_main: { category: 'bgm', sources: ['/bgm/china/CENTRAL_bgm.aud'], volume: 0.9, cooldownMs: 0 },







};















function sound(







    category: AudioCategory,







    fileName: string,







    volume: number,







    cooldownMs: number







): SoundDefinition {







    return {







        category,







        // 用 .aud 扩展名（非媒体扩展）规避 IDM/迅雷 等下载器按 .ogg 抓取







        sources: [`/sfx/${fileName}.aud`],







        volume,







        cooldownMs,







    };







}















/** 多源变奏音效：播放时从 sources 随机挑一个（海战开炮/沉没等） */







function sounds(







    category: AudioCategory,







    fileNames: string[],







    volume: number,







    cooldownMs: number







): SoundDefinition {







    return {







        category,







        sources: fileNames.map((n) => `/sfx/${n}.aud`),







        volume,







        cooldownMs,







    };







}















function clamp01(value: number): number {







    if (!Number.isFinite(value)) return 0;







    return Math.max(0, Math.min(1, value));







}















const BGM_FALLBACK_MAP: Record<string, string> = {







    avg: 'CENTRAL',







    inbox: 'CENTRAL',







    portraits: 'CENTRAL',







};















/**







 * 🔴 [2026-10-18 主人令]「这几个音乐，是被我的项目中套用呢。在项目中暂停。」







 *    —— 下面这些曲子收到 YouTube 版权主张（Content ID），**在项目里暂停使用**：







 *      · BERBER            征服天堂 Conquest of Paradise（Vangelis）







 *      · hes_a_pirate      加勒比海盗 He's a Pirate（Klaus Badelt）







 *      · WEST_ASIA         出埃及记 Exodus（Las Lau）







 *      · victory           Victory - No Vocals No Choir（Two Steps From Hell）







 *      · GERMANIC          The Mass（ERA）







 *      · rock_house_jail   勇闯夺命岛 Rock House Jail（Nick Glennie-Smith / Harry Gregson-Williams / Hans Zimmer）







 *      · helmet_to_helmet  Brand X Music - Helmet To Helmet







 *      · manqing           满清·江山风雨情 / The Warlord（Wai Lap wu 胡伟立）







 *







 *    🔴 **暂停 ≠ 删除**：.aud 音频文件、`BGM_REGION_GAIN` 响度标定、`BASE16_BGM_MAP` 母体映射







 *    全部原样保留（主人「不要删除，只是不用了」），恢复时把本集合里对应那一行删掉即可。







 *    效果：选曲/轮播池会跳过它们（见 `AVAILABLE_BGM_FOLDERS` 与 `shuffledBgmFolders`），







 *    落到 `GENERIC_BGM_FALLBACK`（age_of_kings，帝国时代2主题，未收到主张）。







 *    ⚠️ 版权主张截图里第 1 条 `Intro` 不是本项目曲目（项目里没有这个 BGM 夹），故不在本表。







 */







const PAUSED_BGM_FOLDERS = new Set<string>([
    // 2026-11-20 清空：停曲方式改为「把 .aud 挪进 public/bgm/_paused/」，扫描天然跳过 _ 开头目录，无需名单
]);















/**







 * BGM 响度补偿：把每首曲子拉平到 **-21.0 LUFS**（ITU-R BS.1770 综合响度，非 RMS）。







 * gain = 10^((-21.0 - 实测LUFS) / 20)，注释里的数字就是该文件的实测值。







 *







 * 🔴 **换过 BGM 文件就必须重跑 `npm run bgm:audit`**（tools/bgm_audit.mjs）。







 *    2026-08-19 实测发现：8-04 那轮校准之后，37 首里有 22 首被统一重压到 -18.0 LUFS，







 *    而本表还留着重压前的老增益 —— 那 22 首补偿后落在 -19.5~-16.8，最响的 STEPPE







 *    比基准响 4.2dB（约 1.6 倍振幅），就是主人听到的「有的大有的小」。







 *    表本身没错，是**文件换了表没跟着换**。审计脚本就是防这个的。







 */







const BGM_REGION_GAIN: Record<string, number> = {







    // [2026-09-12 主人「所有曲子音量肯定不一致吧，请统一一个音量大小」]







    //    以下三首**原先压根不在表里** → 按 1.0 播放、无任何补偿（比其它曲响 3dB），现按实测 LUFS 补进表。







    // 🔴 [2026-09-15 主人授权「只动最差的那 4 首」] DIANQIAN/pugan/zhaosong/TIBET 已**裁掉安静前奏**。







    //    起因：整首平均响度本来就统一（37 首实测全落在 -21.0±0.45dB），但 BGM 是从头播的，







    //    观众听到的是**前十几秒** —— 实测前15s 极差达 20.7dB，这 4 首是离群值：







    //      DIANQIAN/pugan -39.5dB（几乎全无声）、zhaosong -29.5dB、TIBET -27.0dB。







    //    裁切点由 ebur128 逐秒短时响度定（scratch/probe_bgm_intro_cut.cjs + try_bgm_cuts.cjs）：







    //      DIANQIAN/pugan 裁 26s（前15s -39.1 → -21.4）、zhaosong 裁 37s（-29.4 → -22.8）、







    //      TIBET 裁 20s（-27.0 → -22.4），全部进入其余 33 首的同一档（优于 -25dB）。







    //    原文件备份在 `音乐素材/bgm_原始备份_20260915/*.orig`（这 4 首无母带，删备份即不可逆）。







    BASHU: 0.708,      // 实测 -18.0 LUFS · 巴蜀







    // 🔴 [2026-09-17 主人定「如果有重复的，就把东亚的那个删除」] DIANQIAN 已删：







    //    它与 pugan 是**字节完全相同**的同一首（md5 c90cbcd…，9-15 的注释就写着「同曲 cp」）。







    //    留着会让东南亚母体 MALAY 名存实亡 —— 那个池里只有 pugan 一首，等于东南亚放的是东亚的曲子。







    //    删东亚这份、把曲子留给 MALAY；滇黔军团经 toBase16 归 CENTRAL，从东亚池另外 16 首里取，不受影响。







    LINGNAN: 0.708,    // 实测 -18.0 LUFS · 岭南














    CENTRAL_ASIA: 0.708,  // -18.0 LUFS







    BERBER: 0.55,  // -15.8 LUFS · 征服天堂（2026-08-21 改派柏柏尔·原通用随机曲）







    // 🔴 [2026-09-12 主人「有个曲子叫帝国时代2（把它音量大一点）」] 0.427 → **0.60**（≈ +3.0 dB）。







    //    这首原文件是 -13.6 LUFS，比基准（-18.0）响 7.3dB，2026-08-04 被"大幅压低"到 0.427







    //    拉平到基准 —— 主人听感就是它偏小。现在单独抬 3dB，落到约 **-16.6 LUFS**







    //    （比多数曲子响约 1.4dB，仍低于最响的一档，不会盖过音效与播报）。







    age_of_kings: 0.427,







    // 🔴 [2026-11-22 主人令「怎么还有5个有问题，请移除」] fallen_army（Lachrimae (No Choir)、Audiomachine）已连同 .aud 删除（YouTube 版权主张）







    shadow_assassin: 0.624,  // -16.9 LUFS · （2026-08-04 通用随机曲·暗影刺客）







    GERMANIC: 0.596,  // -16.5 LUFS · （2026-08-04 新增 The Mass）







    daming: 0.767,  // -18.7 LUFS · （2026-08-04 换为 8月4日伴奏，原 Nijamena 移给 india）







    // 🔴 [2026-12-30 主人令「剔除这些曲子」] HEXI（天地孤影任我行，群星）已连同 .aud 删除（YouTube 版权主张）







    helmet_to_helmet: 0.676,  // -17.6 LUFS · （2026-08-04 通用随机曲）







    hes_a_pirate: 0.7,  // -17.9 LUFS · （2026-08-04 通用随机曲）







    // 🔴 [2026-11-22 主人令「怎么还有5个有问题，请移除」] INDIA（Nijamena、ANURAG KULKARNI）已连同 .aud 删除（YouTube 版权主张）







    JAPAN: 0.543,  // -15.7 LUFS · 幕府将军2 Ona Hei（2026-10-18 替换原信长之野望 OVERTURE，原文件备份 音乐素材/bgm_原始备份_20261018/）







    JIANGNAN: 0.708,  // -18.0 LUFS







    KOREA: 0.708,  // -18.0 LUFS







    // 🔴 [2026-11-22 主人令「怎么还有5个有问题，请移除」] LATIN（Star Sky、Two Steps From Hell）已连同 .aud 删除（YouTube 版权主张）







    ezios_family: 0.380,  // -12.6 LUFS · 艾吉奥家族全版本合集（2009-2020）







    // 🔴 [2026-09-16] 主人报「这首音量很小」，一度提到 0.85；随后查明真因是**闪避**







    //    （军团常年行军 → BGM 长期挂在 50%），已在 DUCK 表取消音效三路的压低。







    //    标定本身实测是准的（整首 I=-18.2 LUFS，0.716 正好拉到 -21.05），故回到标定值，







    //    维持「37 首同一响度」。别再因为听感单独抬某一首，那会重新打破统一。







    litang: 0.716,  // -18.1 LUFS















    liuhan: 0.708,  // -18.0 LUFS







    // 🔴 [2026-09-12 主人「江山风雨情的音量调大一点」] 0.708 → **1.00**（≈ +3.0 dB）。







    //    《江山风雨情》是电视剧《康熙王朝》主题曲 → 对应本作「满清」这首（`manqing_bgm.aud`）。







    //    ⚠️ 曲名在仓库里**没有显示名映射**，是主人按出处认的；若指的不是这首（例如「大明」daming），







    //       说一声即可改回来/改那首。







    manqing: 0.708,







    NORTH: 0.716,  // -18.1 LUFS














    pugan: 0.718,  // -18.12 LUFS · 蒲甘（2026-09-15 裁前奏 26s 后重测）。原 DIANQIAN 与它同曲，2026-09-17 已删东亚那份







    rock_house_jail: 0.724,  // -18.2 LUFS · （2026-08-04 通用随机曲）







    SLAVIC: 0.684,  // -17.7 LUFS · （2026-08-04 新增 Hall om mig）







    STEPPE: 0.708,  // -18.0 LUFS · 大幅提升







    // 🔴 [2026-12-27 主人令「帮我清除项目中的这两个曲子」] TIBET（千年の祈り，姬神 Himekami）已连同 .aud 删除（YouTube 版权主张）







    // 🔴 [2026-11-22 主人令「怎么还有5个有问题，请移除」] WESTERN（伽罗 Kyara、S.E.N.S.；旧表误标姬神）已连同 .aud 删除（YouTube 版权主张）







    WEST_ASIA: 0.582,  // -16.3 LUFS · （2026-08-04 新增 出埃及记）







    victory: 0.589,  // -16.4 LUFS · （2026-08-04 通用随机曲）














    xianqin: 0.708,  // -18.0 LUFS







    zhaosong: 0.697,  // -17.87 LUFS · 兰陵王入阵曲（2026-09-15 裁前奏 37s 后重测）







    // 🔴 [2026-09-17 主人定] 新增 3 首 BGM，补齐 16 母体：







    // 🔴 [2026-12-27 主人令「帮我清除项目中的这两个曲子」] ANDE（Lux Aeterna，Clint Mansell）已连同 .aud 删除（YouTube 版权主张）







    // 🔴 [2026-12-29 主人令「删除这个曲子」] mohicans（最后的莫西干人 Promentory，Trevor Jones）已连同 .aud 删除（YouTube 版权主张）







    // 🔴 [2026-10-02 主人令「BGM 不许是歌、要纯音乐」] 非洲这首**换了文件**：







    //    原曲是 **Baba Yetu（Christopher Tin，索韦托福音合唱团，带人声的歌曲、商业版权作品）** → **已删除**；







    //    换成**自己合成的非洲纯器乐**（djembe/dundun 鼓组 + kora 拨弦 + balafon 木琴 + 沙锤，**无任何人声**，







    //    无版权问题、可复现可调）：生成器 `tools/africa_bgm_synth.mjs`，D 小调五声 · 104 BPM · 64 小节 ≈ 2:29。







    //    前 5 秒实测 -17.7 LUFS、前 15 秒 -16.7 LUFS（**无安静前奏**，不会像 DIANQIAN/TIBET 那样开头听不见）。







    AFRICA: 0.668,    // 实测 -17.5 LUFS · 非洲（自制纯器乐）







    // 🔴 [2026-10-18 主人「幕府将军的曲子很好听，下载几个知名的作为日本背景音乐」]







    //    幕府将军2（Total War: Shogun 2，Jeff van Dyck）4 首纯器乐战斗曲：







    //    JAPAN 用最出名的 Ona Hei，另 3 首只进轮播池（无文化首选，与 victory 等通用随机曲同性质）。







    //    ⚠️ SEGA 商业版权，与同日被版权主张暂停的 PAUSED_BGM_FOLDERS 7 首同风险，收到主张时照旧加进暂停集。







    shogun_tsunami: 0.668,    // -17.5 LUFS · Tsunami







    shogun_shinobue: 0.610,   // -16.7 LUFS · Battle of Shinobue







    shogun_daimyo: 0.624,     // -16.9 LUFS · For The Daimyo!







    // 🔴 [2026-10-18 主人「给每个文化设计曲子池」先补战斗风格纯器乐，4 空池各 3 首]







    //    GERMANIC（西欧·维京）：







    drakkar_drums: 0.638,     // -17.1 LUFS · Drums of Drakkar（维京战鼓）







    viking_war_drums: 0.653,  // -17.3 LUFS · Viking War Drums（北欧战鼓）







    furious_march: 0.569,     // -16.1 LUFS · Furious March to War（北欧行军战曲）







    //    ORIE（中东·阿拉伯/奥斯曼）：







    holy_land_battle: 0.603,  // -16.6 LUFS · Epic Middle-Eastern Battle Music - Holy Land

    // ── 2026-11-28 新增：华夏自制三曲（china/）──
    huaxia_theme: 0.394,   // -12.9 LUFS · 华夏主旋律
    huaxia_charge: 0.525,  // -15.4 LUFS · 华夏冲锋
    huaxia_battle: 0.457,  // -14.2 LUFS · 华夏战斗
    hellenic_epic: 0.646,  // -17.2 LUFS · 希腊史诗
    hellenic_theme: 0.638, // -17.1 LUFS · 希腊主旋律







    desert_war: 0.550,        // -15.8 LUFS · Desert War（阿拉伯战曲）







    ottoman_drums: 0.582,     // -16.3 LUFS · Royal Drum Procession（奥斯曼战鼓）







    //    THRACIAN（色雷斯·巴尔干）：







    gaida_echoes: 0.676,      // -17.6 LUFS · Echoes Of The Gaida（保加利亚风笛）





















    //    AMERICA（中美·阿兹特克/玛雅）：







    aztec_war_drums: 0.582,   // -16.3 LUFS · Aztec Drums of War（阿兹特克战鼓）







    mexica_ritual: 0.661,     // -17.4 LUFS · Aztec Warrior Ritual（墨西加战祭）







    eagle_warrior: 0.684,     // -17.7 LUFS · Aztec Eagle Warrior War Drums（鹰武士战鼓）







    // 🔴 [2026-10-18 主人定「按 62+4 文化设计曲子池」] 62 DE 文明主题曲（帝国时代2 DE，纯器乐短曲）+ 2 定制







    //    DE 主题曲统一 `de_{分支}`；4 定制分支 TIBET/WESTERN 复用已有曲、GREECE/XIANBEI 新下载。






    de_AMERICA: 1.135,  // -22.1 LUFS · DE 主题曲







    de_ARMENIANS: 0.977,  // -20.8 LUFS · DE 主题曲







    de_ATHENIANS: 0.676,  // -17.6 LUFS · DE 主题曲







    de_BASHU: 1.012,  // -21.1 LUFS · DE 主题曲






    de_BULGARIANS: 1.122,  // -22.0 LUFS · DE 主题曲






    de_BYZANTINE: 1.135,  // -22.1 LUFS · DE 主题曲






    de_CENTRAL_ASIA: 1.122,  // -22.0 LUFS · DE 主题曲







    de_CUMAN: 1.122,  // -22.0 LUFS · DE 主题曲






    de_GOTHS: 1.175,  // -22.4 LUFS · DE 主题曲






    de_INCA: 1.135,  // -22.1 LUFS · DE 主题曲






    de_KHITAN: 0.422,  // -13.5 LUFS · DE 主题曲







    de_KHMER: 1.148,  // -22.2 LUFS · DE 主题曲






    de_LITHUANIANS: 1.122,  // -22.0 LUFS · DE 主题曲







    de_MACEDONIAN: 0.442,  // -13.9 LUFS · DE 主题曲






    de_MALAY: 1.135,  // -22.1 LUFS · DE 主题曲






    de_MUGHAL: 1.122,  // -22.0 LUFS · DE 主题曲






    de_PERSIAN: 0.668,  // -17.5 LUFS · DE 主题曲

    // ── 2026-11-19 新增：阿契美尼德自制五曲（persian/）──
    achaemenid_01: 0.556,  // -15.9 LUFS · 主旋律
    achaemenid_02: 0.468,  // -14.4 LUFS · 战略行军
    achaemenid_03: 0.490,  // -14.8 LUFS · 常规野战
    achaemenid_04: 0.422,  // -13.5 LUFS · 史诗决战
    achaemenid_05: 0.462,  // -14.3 LUFS · 御道变奏






    de_PORTUGUESE: 1.148,  // -22.2 LUFS · DE 主题曲







    de_PURU: 0.447,  // -14.0 LUFS · DE 主题曲







    de_ROMA: 0.363,  // -12.2 LUFS · DE 主题曲







    de_SASANIAN: 1.135,  // -22.1 LUFS · DE 主题曲







    de_SAXONS: 0.363,  // -12.2 LUFS · DE 主题曲






    de_SPANISH: 1.122,  // -22.0 LUFS · DE 主题曲







    de_SPARTANS: 0.589,  // -16.4 LUFS · DE 主题曲







    de_THRACIAN: 0.543,  // -15.7 LUFS · DE 主题曲






    de_VARANGIANS: 0.407,  // -13.2 LUFS · DE 主题曲






    de_VIKINGS: 1.122,  // -22.0 LUFS · DE 主题曲







    de_WEI: 0.479,  // -14.6 LUFS · DE 主题曲







    GREECE: 0.596,  // -16.5 LUFS · GREECE 定制曲







    XIANBEI: 0.575,  // -16.2 LUFS · XIANBEI 定制曲







    // 🔴 [2026-12-30 主人令「剔除这些曲子」] nobunaga（信长之野望 OVERTURE；YouTube 版权主张「06. Haou Kumikyoku -Warsaw Edition-」）已连同 .aud 删除














    // 🔴 [2026-11-15 主人令] persian_b（波斯桑图尔琴 Chaharmezrab）触发 YouTube 版权主张「Nuzdeh - Roja Heneka」，已连同 .aud 文件删除。





















    // 🔴 [2026-10-18 主人定「按66文化分曲子，每文化≥3首、符合文化、各自独立」] 98 首新曲







    korea_a: 0.646,  // -17.2 LUFS







    bashu_a: 0.569,  // -16.1 LUFS







    khitan_a: 0.631,  // -17.0 LUFS







    // 🔴 [2026-11-10 主人令「蒙古马头琴 葫芦丝 [mongol_a]，删除这个曲子，不像战斗曲」]
    //    mongol_a 已连同 public/bgm/mongol_a_bgm.aud 删除，并从「曲名表 / 时长表 / 响度表 / MONGOL 文化池」四处一并摘除。







    // 🔴 [2026-12-30 主人令「剔除这些曲子」] xianbei_a（蒙古战舞(纯音乐)，原调音乐）已连同 .aud 删除（YouTube 版权主张）







    xianbei_b: 0.676,  // -17.6 LUFS







    central_asia_a: 0.668,  // -17.5 LUFS














    cuman_a: 0.589,  // -16.4 LUFS







    huns_a: 0.610,  // -16.7 LUFS







    huns_b: 0.603,  // -16.6 LUFS







    // 🔴 [2026-11-22 主人令「怎么还有5个有问题，请移除」] turks_a（Ceddin Deden、Mehmet Affan Tarlan）已连同 .aud 删除（YouTube 版权主张）







    // 🔴 [2026-11-22 主人令「怎么还有5个有问题，请移除」] turks_b（Ceddin Deden、Mehmet Affan Tarlan）已连同 .aud 删除（YouTube 版权主张）














    // 🔴 [2026-10-26 主人令「藏族长号(喇嘛) [tibet_a]，删除。」] tibet_a 已删除：







    //    文件 public/bgm/tibet_a_bgm.aud 一并删除，曲池 BGM_POOL_MAP.TIBET 同步移除（3 首 → 2 首）。














    mughal_b: 0.700,  // -17.9 LUFS




























    // 🔴 [2026-11-06 主人令「拉贾斯坦口弦 Morchang [gurjaras_b]，把这个背景音乐删除，里面人说话，不能用。」]







    //    gurjaras_b 已连同文件 public/bgm/gurjaras_b_bgm.aud 一并删除（曲中有真人说话，不能用作背景乐）；







    //    GURJARAS 池由 3 首降为 2 首（de_GURJARAS 主题曲 + gurjaras_a）。







    germanic_a: 0.661,  // -17.4 LUFS







    vikings_a: 0.638,  // -17.1 LUFS







    franks_a: 0.610,  // -16.7 LUFS





















    burgundians_b: 0.692,  // -17.8 LUFS





















    celts_b: 0.603,  // -16.6 LUFS







    goths_a: 0.684,  // -17.7 LUFS







    goths_b: 0.603,  // -16.6 LUFS







    saxons_a: 0.638,  // -17.1 LUFS














    danes_a: 0.624,  // -16.9 LUFS







    danes_b: 0.610,  // -16.7 LUFS







    varangians_a: 0.617,  // -16.8 LUFS







    varangians_b: 0.661,  // -17.4 LUFS







    slavic_a: 0.589,  // -16.4 LUFS














    poles_b: 0.638,  // -17.1 LUFS














    // 🔴 [2026-11-05 主人令「删除背景音乐，扬琴 捷克 [bohemians_b]」] bohemians_b 已删除：







    //    文件 public/bgm/bohemians_b_bgm.aud 一并删除，曲池 BGM_POOL_MAP.BOHEMIANS 同步移除（3 首 → 2 首）。




























    // 🔴 [2026-10-18 主人令「把这个曲子删除」] lithuanians_b（立陶宛排箫 Skudučiai）已删除：







    //    文件 public/bgm/lithuanians_b_bgm.aud 一并删除，曲池 BGM_POOL_MAP.LITHUANIANS 同步移除。





















    byzantine_a: 0.750,  // -18.5 LUFS





















    // 🔴 [2026-10-20 主人令「把亚美尼亚卡农琴 Kanun [armenians_b]删除。把这个曲子删除。」] armenians_b（亚美尼亚卡农琴 Kanun）已删除：







    //    文件 public/bgm/armenians_b_bgm.aud 一并删除，曲池 BGM_POOL_MAP.ARMENIANS 同步移除。




























    // 🔴 [2026-11-15 主人令] roma_a（古罗马里拉琴）触发 YouTube 版权主张「Ode to Ancient Rome - Michael Levy」，已连同 .aud 文件删除。







    roma_b: 0.646,  // -17.2 LUFS
























































    sasanian_b: 0.692,  // -17.8 LUFS



































    // 🔴 [2026-10-18 主人令「删除，越南独弦琴 Dan Bau [vietnamese_a]」] vietnamese_a 已删除：







    //    文件 public/bgm/vietnamese_a_bgm.aud 一并删除，曲池 BGM_POOL_MAP.VIETNAMESE 同步移除。














    // 🔴 [2026-11-02 主人令「马来加美兰 Joget [malay_a]删除这个背景音乐」] malay_a 已删除：







    //    文件 public/bgm/malay_a_bgm.aud 一并删除，曲池 BGM_POOL_MAP.MALAY 同步移除。














    berber_a: 0.603,  // -16.6 LUFS

















































    spartans_a: 0.631,  // -17.0 LUFS







    spartans_b: 0.668,  // -17.5 LUFS







    macedonian_a: 0.631,  // -17.0 LUFS







    macedonian_b: 0.668,  // -17.5 LUFS














    muisca_a: 0.700,  // -17.9 LUFS




























    // 🔴 [2026-10-31 主人令「图皮竹笛 Takuapí [tupi_a] 删除这个曲子，有人说话，不能作为背景音乐」]







    //    tupi_a 已连同 .aud 文件删除（曲子里有人声，不能当 BGM），TUPI 池剩 de_TUPI + tupi_b 两首。








    // 2026-11-15 新增 OpenGameArt CC0 无版权战斗曲（YouTube 直播安全）
    CC_FINAL_BATTLE: 0.437,       // -13.8 LUFS
    CC_FIRE_DRAGON: 0.380,        // -12.6 LUFS
    CC_QAZI_BATTLE: 0.394,        // -12.9 LUFS
    CC_DESERT_PLAINS: 4.786,      // -34.6 LUFS
    CC_EPIC_JUNGLE: 0.537,        // -15.6 LUFS
    CC_TRIBAL_DRUMS: 0.380,       // -12.6 LUFS
    CC_THOR_VICTORY: 0.269,       // -9.6 LUFS

    // ── 2026-12-09 新增：Suno 文化战曲（按风格标签归夹，补偿到 -21 LUFS）──
    iron_drum_rhythm: 0.427,       // -13.6 LUFS · 日韩铁鼓
    iron_shield_west: 0.427,       // -13.6 LUFS · 西欧铁盾
    iron_shield_slavic: 0.427,     // -13.6 LUFS · 斯拉夫铁盾
    berserkers_roll: 0.427,        // -13.6 LUFS · 维京狂战士
    thunder_caucasus: 0.427,       // -13.6 LUFS · 高加索雷鸣
    thunder_frontier: 0.457,       // -14.2 LUFS · 西域吐蕃边雷
    killing_fields: 0.462,         // -14.3 LUFS · 印度战鼓
    desionary_charge: 0.462,       // -14.3 LUFS · 西亚沙漠骑战
    steppe_thunder_charge: 0.422,  // -13.5 LUFS · 草原雷霆冲锋
    iron_clashing: 0.437,          // -13.8 LUFS · 罗马铁鸣

};















/**







 * 16 母体文化专属曲库池（2026-09-17 主人定）：







 * 将全游戏全部 40 首曲目完整划分入 16 套母体体系，







 * 使每个军团/武将无论出身何地，都能根据其所属母体播放自己文化的专属战歌。







 */







export const BASE16_BGM_MAP: Record<Base16Culture, readonly string[]> = {







    CENTRAL: [







        // DIANQIAN 已于 2026-09-17 删除（与 pugan 同曲，曲子留给 MALAY），见 BGM_REGION_GAIN 处注释







        'JIANGNAN', 'BASHU', 'LINGNAN', 'NORTH',







        'JAPAN', 'KOREA', 'xianqin', 'liuhan',







        'zhaosong', 'daming'







    ],







    STEPPE: ['STEPPE', 'CENTRAL_ASIA'],







    INDIA: ['de_MUGHAL', 'de_PURU', 'mughal_b'],  // 🔴 [2026-11-22 主人令「怎么还有5个有问题，请移除」] 原 INDIA 曲删除，改用同池其余三首







    GERMANIC: ['drakkar_drums', 'viking_war_drums', 'furious_march'],







    PURU: ['litang'],







    ORIE: ['holy_land_battle', 'desert_war', 'ottoman_drums'],







    LATIN: ['ezios_family'],







    SLAVIC: ['SLAVIC'],







    EAST: ['age_of_kings'],







    PERSIAN: ['shadow_assassin'],







    MALAY: ['pugan'],







    GREEK: ['hellenic_theme', 'hellenic_epic'],







    THRACIAN: ['gaida_echoes'],







    ANDE: ['muisca_a'],







    AMERICA: ['aztec_war_drums', 'mexica_ritual', 'eagle_warrior'],







    AFRICA: ['AFRICA'],







};















/**







 * 随机轮播池：全部 BGM（文化区 + 势力专属 + 通用随机曲；folder 名 = 文化区/势力/曲名片）。







 * 主人 2026-08-04 定：首选 = 跟随军团立绘文件夹对应曲（文化区或势力夹，区域优先）；







 * 放完后不循环单曲，在全部曲目里洗牌随机轮播（不立刻重复同一首）；







 * 镜头进入新文化区/势力范围则区域优先立刻切歌。







 */







/** 实际存在、完成响度标定、且**未被暂停**的曲目；随机池只允许从这里取，







 *  既避免抽到不存在的区域文件，也避免抽到 `PAUSED_BGM_FOLDERS`（2026-10-18 版权主张暂停）。 */







const AVAILABLE_BGM_FOLDERS = new Set<string>(
    Object.keys(bgmManifest.srcMap).filter((folder) => !PAUSED_BGM_FOLDERS.has(folder)),
);

const BGM_ROTATION_FOLDERS: readonly string[] = Object.freeze([...AVAILABLE_BGM_FOLDERS]);

const GENERIC_BGM_FALLBACK = AVAILABLE_BGM_FOLDERS.has('fallen_army')
    ? 'fallen_army'
    : (BGM_ROTATION_FOLDERS[0] ?? 'fallen_army');

/** 开局优先播放的主题曲（public/bgm/age_of_kings_bgm.aud） */
const OPENING_BGM_FOLDER = 'age_of_kings';






























function resolveAvailableBgmFolder(folder: string): string {







    // 没有对应文化曲时用无文化归属的游戏主题曲，不能拿中原音乐冒充其他文明。







    return AVAILABLE_BGM_FOLDERS.has(folder) ? folder : GENERIC_BGM_FALLBACK;







}















/**







 * 🔴 [2026-10-18 主人定「按文化分曲子、各自独立、符合文化」]；现为 69 文化。







 * 🔴 [2026-11-15 主人定「每个文化最低 3 首」+ 大文化圈融合] 每池最低 **3 首**；保留各文化专属代表曲，同时按大文化圈/音乐风格融合共享战斗曲与 CC0 无版权曲，全库各池扩充至 4–6 首。







 * 每分支一个独立曲池（不再共享母体）：[专属主题曲] + [本文化自有曲]。







 */







/**
 * 🔴 [2026-11-19 主人令「直接按文件夹自动读取」]
 * 17 套通用文化曲池不再手写歌名：由 vite.config.ts 的 bgm-manifest 插件自动扫描
 * public/bgm/<文化子目录>/*.aud 生成（跳过 _ 开头目录如 _paused / _short），增删文件自动生效。
 *
 * 🔴 [2026-11-22 主人令「删除规则 ≥2 首」] 取消「每文化曲池至少 2 首」这条约束：
 * 删曲只看版权主张 / 质量，不再为了把池子凑到 2 首而保留曲子。
 */
const poolOf = (subdir: string): string[] =>
    (bgmManifest.pools[subdir] ?? []).filter((f) => !PAUSED_BGM_FOLDERS.has(f));

const POOL_CHINA: string[] = poolOf('china');
const POOL_HEXI_TIBET_WESTERN: string[] = poolOf('hexi_tibet_western');
const POOL_JAPAN_KOREA: string[] = poolOf('japan_korea');
const POOL_STEPPE: string[] = poolOf('steppe');
const POOL_PERSIAN: string[] = poolOf('persian');
const POOL_WEST_ASIA: string[] = poolOf('west_asia');
const POOL_GREECE: string[] = poolOf('greece');
const POOL_ROMA_LATIN: string[] = poolOf('roma_latin');
const POOL_BYZANTINE_CAUCASUS: string[] = poolOf('byzantine_caucasus');
const POOL_IBERIA: string[] = poolOf('iberia');
const POOL_WEST_EUROPE: string[] = poolOf('west_europe');
const POOL_NORDIC: string[] = poolOf('nordic');
const POOL_EAST_EUROPE: string[] = poolOf('east_europe');
const POOL_INDIA: string[] = poolOf('india');
const POOL_SEAS: string[] = poolOf('seas');
const POOL_AFRICA: string[] = poolOf('africa');
const POOL_AMERICA: string[] = poolOf('america');

const BGM_POOL_MAP: Record<string, string[]> = {
    // 1. 中华池（中原 + 江南 + 湖广）
    CENTRAL: POOL_CHINA,
    WEI: POOL_CHINA,
    BASHU: POOL_CHINA,
    NORTHEAST: POOL_CHINA,
    JIANGNAN: POOL_CHINA,
    HUGUANG: POOL_CHINA,
    // 2. 河西吐蕃西域池（河西 + 青藏 + 西域）
    HEXI: POOL_HEXI_TIBET_WESTERN,
    TIBET: POOL_HEXI_TIBET_WESTERN,
    WESTERN: POOL_HEXI_TIBET_WESTERN,
    // 4. 日韩池
    JAPAN: POOL_JAPAN_KOREA,
    KOREA: POOL_JAPAN_KOREA,
    // 5. 草原游牧池
    MONGOL: POOL_STEPPE,
    XIANBEI: POOL_STEPPE,
    HUNS: POOL_STEPPE,
    CUMAN: POOL_STEPPE,
    CENTRAL_ASIA: POOL_STEPPE,
    // 6. 波斯萨珊池
    PERSIAN: POOL_PERSIAN,
    SASANIAN: POOL_PERSIAN,
    // 7. 西亚北非池
    ORIE: POOL_WEST_ASIA,
    EGYPT: POOL_WEST_ASIA,
    BABYLON: POOL_WEST_ASIA,
    TURKS: POOL_WEST_ASIA,
    BERBER: POOL_WEST_ASIA,
    // 8. 古希腊池
    GREECE: POOL_GREECE,
    ATHENIANS: POOL_GREECE,
    SPARTANS: POOL_GREECE,
    MACEDONIAN: POOL_GREECE,
    // 9. 罗马拉丁池
    ROMA: POOL_ROMA_LATIN,
    LATIN: POOL_ROMA_LATIN,
    SICILIANS: POOL_ROMA_LATIN,
    // 10. 拜占庭高加索池
    BYZANTINE: POOL_BYZANTINE_CAUCASUS,
    ARMENIANS: POOL_BYZANTINE_CAUCASUS,
    GEORGIANS: POOL_BYZANTINE_CAUCASUS,
    // 11. 伊比利亚池
    SPANISH: POOL_IBERIA,
    PORTUGUESE: POOL_IBERIA,
    // 12. 西欧骑士池
    FRANKS: POOL_WEST_EUROPE,
    BRITONS: POOL_WEST_EUROPE,
    BURGUNDIANS: POOL_WEST_EUROPE,
    GERMANIC: POOL_WEST_EUROPE,
    GOTHS: POOL_WEST_EUROPE,
    SAXONS: POOL_WEST_EUROPE,
    CELTS: POOL_WEST_EUROPE,
    // 13. 北欧维京池
    VIKINGS: POOL_NORDIC,
    DANES: POOL_NORDIC,
    VARANGIANS: POOL_NORDIC,
    // 14. 东欧巴尔干池
    SLAVIC: POOL_EAST_EUROPE,
    POLES: POOL_EAST_EUROPE,
    BOHEMIANS: POOL_EAST_EUROPE,
    LITHUANIANS: POOL_EAST_EUROPE,
    MAGYAR: POOL_EAST_EUROPE,
    BULGARIANS: POOL_EAST_EUROPE,
    THRACIAN: POOL_EAST_EUROPE,
    // 15. 南亚印度池
    INDIA: POOL_INDIA,
    PURU: POOL_INDIA,
    BENGALIS: POOL_INDIA,
    GURJARAS: POOL_INDIA,
    MUGHAL: POOL_INDIA,
    // 16. 东南亚池
    BURMESE: POOL_SEAS,
    KHMER: POOL_SEAS,
    MALAY: POOL_SEAS,
    VIETNAMESE: POOL_SEAS,
    // 17. 非洲池
    AFRICA: POOL_AFRICA,
    ETHIOPIANS: POOL_AFRICA,
    // 18. 美洲池
    AMERICA: POOL_AMERICA,
    MAYANS: POOL_AMERICA,
    INCA: POOL_AMERICA,
    MAPUCHE: POOL_AMERICA,
    MUISCA: POOL_AMERICA,
    TUPI: POOL_AMERICA,
};















/** 任意文化码（66 分支 / 172 区 / 16 母体）→ 66 分支 key；未加入势力（null/空）返回 null */







function resolveBranch(region: string | null | undefined): string | null {







    if (!region || !region.trim()) return null;







    const u = region.trim().toUpperCase();







    const b = ALL_BRANCHES_MAP[u];







    if (b) return b.key;







    return toCulture66(u) || REGION_TO_BRANCH[u] || 'CENTRAL';







}















/** 分支 → 独立曲池（滤掉暂停曲）；无分支（未加入势力）返回空数组，交由 shuffledBgmFolders 走全库随机 */







function isEligibleBgmFolder(folder: string): boolean {
    return AVAILABLE_BGM_FOLDERS.has(folder) && !PAUSED_BGM_FOLDERS.has(folder);
}

function branchPool(branch: string | null): string[] {
    if (!branch) return [];
    const raw = (BGM_POOL_MAP[branch] ?? []).filter((f) => AVAILABLE_BGM_FOLDERS.has(f) && !PAUSED_BGM_FOLDERS.has(f));
    const longOnly = raw.filter(isEligibleBgmFolder);
    return longOnly.length > 0 ? longOnly : raw;
}































function mergeSettings(raw: unknown): AudioSettings {







    const settings: AudioSettings = {







        enabled: DEFAULT_SETTINGS.enabled,







        masterVolume: DEFAULT_SETTINGS.masterVolume,







        categoryVolume: { ...DEFAULT_SETTINGS.categoryVolume },







    };















    if (!raw || typeof raw !== 'object') return settings;







    const data = raw as Partial<AudioSettings>;















    if (typeof data.enabled === 'boolean') settings.enabled = data.enabled;







    if (typeof data.masterVolume === 'number') settings.masterVolume = clamp01(data.masterVolume);















    // categoryVolume（音效/音乐分层基准）无用户 UI，属代码固定配置，不从存档读取——







    // 恒用 DEFAULT_SETTINGS.categoryVolume，避免旧存档里的 1.0 覆盖新基准（主人调音必生效）。







    // 用户可调的只有 enabled 与 masterVolume，上面已从存档恢复。















    return settings;







}















export class AudioManager {







    private static instance: AudioManager | null = null;















    private initialized = false;







    private unlocked = false;







    private gamePaused = false;







    private settings: AudioSettings = mergeSettings(null);







    private audioCache = new Map<SoundKey, HTMLAudioElement[]>();







    private loopCache = new Map<SoundKey, HTMLAudioElement>();







    private lastPlayedAt = new Map<SoundKey, number>();







    private missingWarned = new Set<SoundKey>();







    private followedAudioState: {







        armyId: string | null;







        marching: boolean;







        inCombat: boolean;







        isCavalry: boolean;







        isNaval: boolean;







        /** [2026-09-11] 跟拍对象是否玩家本人（独骑）——决定行军音走 player_march_loop */







        isPlayer: boolean;







        /** [2026-10-30] 此刻是否在战术模式（13）——交战中途进/出 13 也要重算战斗循环音 */







        inScene13: boolean;







    } = { armyId: null, marching: false, inCombat: false, isCavalry: false, isNaval: false, isPlayer: false, inScene13: false };







    /** 播报进行中：音效 + 音乐压低（优先级闪避） */







    private speechDucking = false;
    /** 没经过晋级赛语音总线的声音也要即时跟随主音量。 */
    private adjustDirectSpeech?: (volume: number) => void;
    /** 进入晋级赛签表时启用，离开时释放。 */
    private commentaryMix: TournamentAudio | null = null;
    private commentaryMixOwners = new Set<'tournament' | 'melee'>();
    /** 战事两段播报进行中（含念完后 1.5 秒延迟），背景音乐压到 DUCK.bgmUnderSpeech */
    private briefingBgmDuck = false;







    private bgmAudio: HTMLAudioElement | null = null;







    /** 当前 BGM 专用 blob URL；换曲/停歌后立即释放，不进入长期对象 URL 缓存。 */







    private bgmObjectUrl: string | null = null;







    private currentBgmFolder: string = '';







    private currentBgmSrc: string = '';

    /** 开局尚未播过主题曲标记：首次解锁/开播时优先播 OPENING_BGM_FOLDER */
    private openingBgmPending: boolean = true;







    private failedBgmFolders = new Set<string>();







    /** 镜头当前所在文化区对应的 BGM folder（区域优先：此值变化 = 立刻切歌）*/







    private cameraRegionFolder: string = '';







    /** 全部 BGM 随机轮播队列（洗牌袋，空了重洗）*/







    private bgmShuffleQueue: string[] = [];







    /** 当前跟随军团文化分支的曲池（69 分支 → 专属曲目列表；池内轮播）*/
    private currentBgmPool: string[] = [];

    /** 最近播放过的曲目历史（最多 5 首），洗牌轮播时避免短期连播重复 */
    private recentBgmFolders: string[] = [];







    /** BGM 异步加载令牌：切歌 / 停歌时自增，作废旧的 fetch 回调 */







    private bgmLoadToken = 0;







    /** 源路径 → blob 对象 URL（用 fetch 取 blob 绕开 IDM 等下载器按扩展名抓取）*/







    private objectUrlCache = new Map<string, string>();







    /**







     * 最后一次 BGM 请求（无论当时成没成功）。解锁 / 重新启用音频后据此补播。







     * 只留最后一次：BGM 本来就是「当前该放哪首」的单值状态，不是队列。







     */







    private lastBgmRequest: { portraitPath?: string; lat: number; lng: number; cultureRegion?: string | null } | null = null;







    /**







     * 🔴 [2026-11-04 主人要「F3 背景音乐做成下拉选项，可以自由选择音乐播放」]







     * F3 手动选定的曲目夹；null = 自动（走原来的选曲逻辑）。







     * 非 null 时：跟拍军团切换、进战术换曲都不换歌，这首放完重放同一首，直到选回自动。







     */







    private manualBgmFolder: string | null = null;







    /** 战术模式（Scene13）期间锁定为参战军队所属 69 文化的专属曲池（防止串播其他文化曲目） */







    private tacticalBgmPool: string[] = [];







    /** 当前期望开启的循环音（startLoop 异步加载完成后据此决定是否真播）*/







    private wantedLoops = new Set<SoundKey>();







    /** 正在播放的一次性音效及其定义（暂停、主音量和语音闪避时同步处理）*/







    private activeOneShots = new Map<HTMLAudioElement, { def: SoundDefinition; key: SoundKey; volumeScale: number }>();







    /** 渐变原定的结束时间和收尾动作，静音时也要释放正在淡出的旧曲。 */







    private volumeRamps = new Map<HTMLAudioElement, {
        timer: ReturnType<typeof setInterval>; end: number; onDone?: () => void;
    }>();















    public static getInstance(): AudioManager {







        if (!AudioManager.instance) AudioManager.instance = new AudioManager();







        return AudioManager.instance;







    }















    public initialize(): void {







        if (this.initialized || typeof window === 'undefined') return;







        this.initialized = true;







        this.loadSettings();















        const unlock = () => {







            this.unlock();







            window.removeEventListener('pointerdown', unlock);







            window.removeEventListener('keydown', unlock);







        };















        window.addEventListener('pointerdown', unlock, { once: true, passive: true });







        window.addEventListener('keydown', unlock, { once: true });















        // 🔴 [2026-08-12 修「每次刷新都要点一下才有声」] 开局先乐观试一次，别干等手势。







        //   浏览器自动播放策略：一次真实播放需要用户手势 **或** 本站媒体互动分够高







        //   （Chrome MEI —— 常玩的站点会攒够）。攒够的情况下这一试就直接出声，用户什么都不用点。







        //   这在开发期尤其要紧：改一次文件 → dev server 刷新页面 → 音频锁重新锁上 → 又要点一次。







        void this.tryAutoUnlock();







    }















    /**







     * 不靠用户手势地试探能否播放；成功才算解锁。







     *







     * 🔴 **必须真播一次来验证，不能直接把 unlocked 置 true**：置了但实际被拦，







     *    手势监听器会被撤掉，声音就永远回不来了（比现在更糟）。







     * 🔴 探针用 `volume = 0` 而不是 `muted = true`：Chrome 的策略只看 muted 属性，







     *    静音元素**永远允许**自动播放 —— 拿它当探针会得到假通过。volume=0 仍算可发声媒体，







     *    该拦的照样拦，所以它测的才是真结果。







     */







    private async tryAutoUnlock(): Promise<void> {







        if (this.unlocked || !this.settings.enabled) return;







        const key = (Object.keys(SOUND_DEFINITIONS) as SoundKey[])







            .find((k) => SOUND_DEFINITIONS[k].category !== 'bgm');







        if (!key) return;







        const audio = await this.ensureAudioElement(key, SOUND_DEFINITIONS[key]);







        if (!audio || this.unlocked) return;







        const prevVolume = audio.volume;







        try {







            audio.volume = 0;







            await audio.play();







            audio.pause();







            audio.currentTime = 0;







            audio.volume = prevVolume;







            this.unlock();          // 真的能播 → 走正常解锁（预取 SFX + 补播音效 + 补播 BGM）







        } catch {







            audio.volume = prevVolume;







            // 被策略拦下 —— 什么都不做，等用户手势那条路兜底







        }







    }















    /** 场景层的循环音效开关（13 演出用）。内部就是 startLoop/stopLoop，







     * 只是把它们暴露给场景 —— 那两个原本只由 syncFollowedLegionAudio 驱动（行军/交战底噪），







     * 而 13 有自己的节奏：接触才起、退场就停，跟大地图的跟拍状态无关。







     * 幂等：重复 start 不会叠播（startLoop 内部判 audio.paused）。







     */







    private sceneLoopScales = new Map<SoundKey, number>();
    /** 各循环音上次改缩放的时刻。交战人数每帧都在变，渐变若每帧重起就永远走不完 */
    private sceneLoopScaleAt = new Map<SoundKey, number>();
    /** 由战术层（Scene13 / 海战层）主动接管的循环音集合，防止战略层 syncFollowedLegionAudio 越权误停 */
    private activeSceneLoops = new Set<SoundKey>();

    public startSceneLoop(key: SoundKey): void {
        this.activeSceneLoops.add(key);
        this.startLoop(key);
    }

    public stopSceneLoop(key: SoundKey): void {
        this.activeSceneLoops.delete(key);
        this.sceneLoopScales.delete(key);
        this.sceneLoopScaleAt.delete(key);
        this.stopLoop(key);
    }

    /** 战术战斗收场：立刻停掉正在播的全部一次性音效和战术循环音（BGM、播报不动）。 */
    public stopSceneAudio(): void {
        this.stopOneShots();
        for (const key of [...this.activeSceneLoops]) this.stopSceneLoop(key);
    }

    /** 仅当该循环音未被战术层接管时才由战略层停止 */
    private stopStrategyLoop(key: SoundKey): void {
        if (this.activeSceneLoops.has(key)) return;
        this.stopLoop(key);
    }

    /** 按实时交战人数/舰船规模动态缩放战术循环音景（平滑渐变，避免残局少兵仍满噪） */
    public setSceneLoopScale(key: SoundKey, scale: number, durationMs = 350): void {
        const clamped = Math.max(0.05, Math.min(1.2, scale));
        const prev = this.sceneLoopScales.get(key) ?? 1;
        if (Math.abs(clamped - prev) < 0.025) return;
        const now = performance.now();
        if (now - (this.sceneLoopScaleAt.get(key) ?? -Infinity) < durationMs) return;
        this.sceneLoopScaleAt.set(key, now);
        this.sceneLoopScales.set(key, clamped);
        if (!this.wantedLoops.has(key)) return;
        const audio = this.loopCache.get(key);
        const def = SOUND_DEFINITIONS[key];
        if (audio && def && !audio.paused) {
            // 正在淡入或解说后缓升的，按原来剩下的时间走完，不被这次缩放催快
            const left = (this.volumeRamps.get(audio)?.end ?? 0) - now;
            this.setVolume(audio, this.resolveVolume(def, key), Math.max(durationMs, left));
        }
    }















    /**







     * 战略地图天气环境循环音同步：随当前视口主导天气气团的强度平滑起停与缩放音量，







     * 战术模式（13）里同样照响（2026-11-04 主人令）。







     */







    private weatherLoopKey: SoundKey | null = null;







    private weatherStrengthScale = 1;















    /** 信风航段风声开关（TradeWindEffect 调）：开=淡入循环，关=淡出后停；不经天气声道 */
    public setTradeWindLoop(on: boolean): void {
        if (on) this.startLoop('tradewind_sail_loop');
        else this.stopLoop('tradewind_sail_loop');
    }
    public syncWeatherAudio(loopKey: SoundKey | null, strength: number): void {







        const allWeatherLoops: SoundKey[] = [







            'weather_storm_loop',







            'weather_rain_loop',







            'weather_blizzard_loop',







            'weather_sandstorm_loop',







            'weather_fog_loop',







            'weather_wind_loop'];







        // 🔴 [2026-11-04 主人令「战术也响」] 原进战术模式（13）一律静音；现战术里照响







        //    （战略天气层在 13 前景时暂停，由 Scene13Render 每帧驱动同一套气团调用本函数，两边不抢）。







        if (!this.settings.enabled || !loopKey || strength < 0.08) {







            if (this.weatherLoopKey !== null) {







                for (const k of allWeatherLoops) this.stopLoop(k);







                this.weatherLoopKey = null;







                this.weatherStrengthScale = 1;







            }







            return;







        }







        // 天气淡时下限提到 0.55，确保沙尘暴、暴风雪等在气团边缘也能清晰听见







        const nextScale = Math.max(0.55, Math.min(1, strength * 1.5));







        const cachedAudio = this.loopCache.get(loopKey);







        const needsStart =







            this.weatherLoopKey !== loopKey ||







            !this.wantedLoops.has(loopKey) ||







            (this.unlocked && !this.gamePaused && cachedAudio !== undefined && cachedAudio.paused);







        if (needsStart) {







            for (const k of allWeatherLoops) {







                if (k !== loopKey) this.stopLoop(k);







            }







            this.weatherLoopKey = loopKey;







            this.weatherStrengthScale = nextScale;







            if (this.unlocked) {







                this.startLoop(loopKey);







            }







            return;







        }







        if (Math.abs(this.weatherStrengthScale - nextScale) >= 0.05) {







            this.weatherStrengthScale = nextScale;







            const audio = this.loopCache.get(loopKey);







            const def = SOUND_DEFINITIONS[loopKey];







            if (audio && def && this.wantedLoops.has(loopKey) && !this.gamePaused) {







                this.setVolume(audio, this.resolveVolume(def, loopKey), 250);







            }







        }







    }















    public unlock(): void {
        if (this.settings.enabled) this.commentaryMix?.unlock(this.settings.masterVolume);







        if (this.unlocked) return;







        this.unlocked = true;







        // 预取所有 SFX 为 blob（非 bgm），让首次 play 同步命中缓存







        for (const key of Object.keys(SOUND_DEFINITIONS) as SoundKey[]) {







            const def = SOUND_DEFINITIONS[key];







            if (def.category === 'bgm') continue;







            void this.ensureAudioElement(key, def);







        }







        this.reapplyFollowedLegionAudio();







        if (this.weatherLoopKey) {







            this.startLoop(this.weatherLoopKey);







        }







        // [2026-08-12] BGM 补播：解锁前记下的那次请求在这里兑现。







        // 老注释写「BGM 不在解锁时自动启动，由 syncRegionBgm 在跟随军团后触发」——







        // 但跟拍军团在解锁前就定了，syncPortraitBgm 只在**切换军团**时才调，







        // 于是那一次空转之后再没有下一次，整局无音乐。







        this.flushPendingBgm();







    }















    /**







     * 解锁 / 音频重新启用后，按最后一次请求补播 BGM。







     * 🔴 不能依赖调用方再来一次：GameAppLoop 只在**切换跟拍军团**时才请求 BGM，







     *    不换军团就永远没有下一次。







     */







    private flushPendingBgm(): void {







        if (this.manualBgmFolder && this.settings.enabled && this.unlocked) {







            this.playBgmFolder(this.manualBgmFolder);







            return;







        }







        const req = this.lastBgmRequest;







        if (!req) {
            if (!this.isBgmPlaying() && this.tryPlayOpeningBgm()) return;
            if (this.tacticalBgmPool.length > 0 && !this.isBgmPlaying()) {
                this.playBgmFolder(this.nextRotationFolder(this.currentBgmFolder));
            }
            return;
        }







        // 🔴 [2026-09-17] cultureRegion 必须一起补回：漏了它，补播这一次就退回按坐标 getRegion 取曲，







        //    「每个武将用自己文化的曲子」在**最关键的那一次**（解锁后的首播）失效。







        this.syncPortraitBgm(req.portraitPath, req.lat, req.lng, req.cultureRegion);







    }















    /**







     * fetch 源文件（.aud，实为 ogg 字节）→ 重标为 audio/ogg 的 blob → blob: 对象 URL。







     * .aud 不在下载器监控扩展名内，fetch 不被 IDM/迅雷 抓取；







     * blob: URL 无扩展名，<audio> 也不被抓取；重标 type 确保浏览器按 ogg 解码。







     */







    private async fetchObjectUrl(src: string, cache: boolean = true): Promise<string | null> {







        const cached = cache ? this.objectUrlCache.get(src) : undefined;







        if (cached) return cached;







        try {







            // 破缓存：加 ?ts 防止旧文件被浏览器磁盘缓存死咬







            const cacheKey = `${src}?ts=${Date.now()}`;







            const res = await fetch(cacheKey);







            if (!res.ok) return null;







            const buf = await res.arrayBuffer();







            // Vite 对不存在的静态资源可能返回 200 + index.html。只看 res.ok 会把网页误标成







            // audio/ogg，最终既播不出，也进不了 BGM 的 CENTRAL 回退分支。







            if (buf.byteLength < 4) return null;







            const magic = new Uint8Array(buf, 0, 4);







            if (magic[0] !== 0x4f || magic[1] !== 0x67 || magic[2] !== 0x67 || magic[3] !== 0x53) {







                return null; // OggS







            }







            const blob = new Blob([buf], { type: 'audio/ogg' });







            const url = URL.createObjectURL(blob);







            if (cache) this.objectUrlCache.set(src, url);







            return url;







        } catch {







            return null;







        }







    }















    public play(key: SoundKey, opts?: { fadeInMs?: number; volumeScale?: number; pan?: number }): boolean {







        if (!this.settings.enabled || !this.unlocked) return false;















        const definition = SOUND_DEFINITIONS[key];







        if (!definition || this.isCoolingDown(key, definition.cooldownMs ?? 0)) return false;















        // 游戏暂停时屏蔽所有非 bgm 音效（13 战术模式/海战场面自身跑独立时钟，战略层暂停不屏蔽其音效）
        const inScene13 = this.isTacticalSceneActive();
        if (this.gamePaused && !inScene13 && definition.category !== 'bgm') return false;















        const playFromBase = (base: HTMLAudioElement) => {







            const audio = base.cloneNode(true) as HTMLAudioElement;







            const volumeScale = Math.max(0, Math.min(1, opts?.volumeScale ?? 1));







            const targetVol = this.resolveVolume(definition, key) * volumeScale;







            const fadeInMs = opts?.fadeInMs ?? 0;







            audio.volume = fadeInMs > 0 ? 0 : targetVol;
            // 新计开声时收掉上一计的长尾，保留新计的起音。刷新混音时也不能把旧声拉回来。
            if (key.startsWith('skill_')) {
                for (const [previous, entry] of this.activeOneShots) {
                    if (!entry.key.startsWith('skill_') || !entry.volumeScale) continue;
                    entry.volumeScale = 0;
                    this.setVolume(previous, 0, FADE.duck);
                }
            }
            // 两句之间的新一发也从当前渐变进度接入，防止齐射中间突然冒出一声满音量。
            const releaseAt = this.commentaryMix?.releaseAt;
            if (!fadeInMs && definition.category === 'battle' && releaseAt !== undefined
                && performance.now() - releaseAt < FADE.commentaryRelease) {
                audio.volume = targetVol * tournamentBattleGain(key, true) / tournamentBattleGain(key, false);
                this.setVolume(audio, targetVol, FADE.commentaryRelease, undefined, releaseAt);
            }







            audio.currentTime = 0;















            this.lastPlayedAt.set(key, Date.now());















            // 追踪在播克隆，暂停时一并停掉；播完自动移除







            this.activeOneShots.set(audio, { def: definition, key, volumeScale });
            const release = this.commentaryMix?.connect(audio, opts?.pan);
            const finish = () => {
                release?.();
                this.cancelVolumeRamp(audio);
                this.activeOneShots.delete(audio);
            };
            audio.addEventListener('ended', finish, { once: true });
            audio.addEventListener('error', finish, { once: true });
            void audio.play().catch((error) => {
                finish();
                this.warnMissingOnce(key, error);
            });

            if (fadeInMs > 0) {







                this.setVolume(audio, targetVol, fadeInMs);







            }







        };















        const baseAudio = this.getAudioElement(key, definition);







        if (!baseAudio) {







            if (key.startsWith('skill_')) {
                const mix = this.commentaryMix;







                void this.ensureAudioElement(key, definition).then((loaded) => {







                    if (loaded && mix === this.commentaryMix && this.settings.enabled && (!this.gamePaused || inScene13)) playFromBase(loaded);







                });







                return true;







            }







            return false;







        }















        playFromBase(baseAudio);







        return true;







    }















    /** 战术六计释放音效：按六计一一对应播放 DE 专属释放音。 */







    public playScene13SkillSfx(six: TacticalSixSet): boolean {







        const keys: Record<TacticalSixSet, SoundKey> = {







            gongzhan: 'skill_gongzhan',







            shengzhan: 'skill_shengzhan',







            dizhan: 'skill_dizhan',







            hunzhan: 'skill_hunzhan',







            bingzhan: 'skill_bingzhan',







            baizhan: 'skill_baizhan',







        };







        // 释放音立刻起声：短音效若再淡入 200ms，最有辨识度的开头会被吃掉。







        return this.play(keys[six], { fadeInMs: 0, volumeScale: 1 });







    }















    /** 跟拍军团释放武将技时的短音效（非跟拍军团不播） */







    public playGeneralSkillSfx(unitId?: string | null): void {







        if (!unitId || typeof window === 'undefined') return;







        const followedId =







            (window as { game?: { cameraFollowUI?: { getFollowedArmyId(): string | null } } }).game







                ?.cameraFollowUI?.getFollowedArmyId?.() ?? null;







        if (!followedId || followedId !== unitId) return;







        this.play('general_skill', { fadeInMs: FADE.oneShot });







    }















    /** 海战事件音效（沉没/开火等，非跟拍军团不播；返回是否实际播放） */







    public playNavalSfx(unitId: string | null, key: SoundKey): boolean {







        if (!unitId || typeof window === 'undefined') return false;







        const followedId =







            (window as { game?: { cameraFollowUI?: { getFollowedArmyId(): string | null } } }).game







                ?.cameraFollowUI?.getFollowedArmyId?.() ?? null;







        if (!followedId || followedId !== unitId) return false;







        return this.play(key);







    }















    /** 陆战 13 或海战场面激活中：两者均跑独立时钟，进场后停战略循环战斗音 */
    private isTacticalSceneActive(): boolean {
        const g = (window as { game?: { scene13War?: { isActive?: () => boolean }; navalWar?: { isActive?: () => boolean } } }).game;
        return g?.scene13War?.isActive?.() === true || g?.navalWar?.isActive?.() === true;
    }

    public syncFollowedLegionAudio(state: {







        armyId: string | null;







        marching: boolean;







        inCombat: boolean;







        isCavalry?: boolean;







        isNaval?: boolean;







        /** 🔴 [2026-09-11 主人定] 跟拍对象就是玩家本人（乱入者独骑）→ 走玩家骑马音 */







        isPlayer?: boolean;







    }): void {







        const isCavalry = state.isCavalry ?? false;







        const isNaval = state.isNaval ?? false;







        const isPlayer = state.isPlayer ?? false;







        // 🔴 [2026-10-30 主人报「援军赶到后进了战术模式，但战斗音效不重计」]







        //    原先缓存只比「在不在交战」：援军中途把这场仗拖进 13 时，跟随军团早已在交战，







        //    状态判成没变就直接返回，战略层的 battle_loop 一路带进 13。13 开关也要进缓存比较。







        //    ⚠️ 进 13 后 battle_loop 停掉，13 自己的交战音景 land_contact **只在两军近战接触时才响**







        //    （Scene13WarLayer 接触判定驱动）；进场到接触前这段安静是设计如此，不是漏音效。







        const inScene13 = this.isTacticalSceneActive();

        // 🔴 [2026-11-08 主人令「这些是马叫，可以用在骑兵行军中」] 跟拍骑兵军团行军时，偶发一声马叫。
        //    必须放在下面「状态没变就 return」之前：否则只在开始行军那一帧跑一次，行军途中不会再叫。
        //    9s 冷却由 horse_march 自己管；13 战术模式、海战不播。
        if (!inScene13 && isCavalry && !isNaval && state.marching) this.play('horse_march');







        if (







            this.followedAudioState.armyId === state.armyId &&







            this.followedAudioState.marching === state.marching &&







            this.followedAudioState.inCombat === state.inCombat &&







            this.followedAudioState.isCavalry === isCavalry &&







            this.followedAudioState.isNaval === isNaval &&







            this.followedAudioState.isPlayer === isPlayer &&







            this.followedAudioState.inScene13 === inScene13







        ) {







            return;







        }















        // 跟着的这支军团刚接战才吹号。镜头切到早已开打的军团、音频重开后补播都不算；晋级赛的号角由战术层吹
        // 乱斗解说走 commentaryMix，号角已按解说开口降到 0.60，照常吹响而不盖人声。
        const justEngaged = !this.followedAudioState.inCombat && this.followedAudioState.armyId === state.armyId
            && !this.commentaryMixOwners.has('tournament') && !this.briefingBgmDuck
            && (this.commentaryMixOwners.has('melee') || !this.speechDucking);
        this.followedAudioState = { ...state, isCavalry, isNaval, isPlayer, inScene13 };















        // 四条行军循环音互斥：航海优先；陆上再按玩家独骑、纯骑军团、其他军团区分。







        const marchKey: SoundKey = isNaval ? 'naval_march_loop'







            : isPlayer ? 'player_march_loop'







            : isCavalry ? 'cavalry_march_loop' : 'march_loop';







        const otherMarchKeys = (['march_loop', 'cavalry_march_loop', 'player_march_loop', 'naval_march_loop'] as SoundKey[])







            .filter((k) => k !== marchKey);















        if (!state.armyId || !this.settings.enabled) {







            for (const k of otherMarchKeys) this.stopStrategyLoop(k);







            this.stopStrategyLoop(marchKey);







            this.stopStrategyLoop('battle_loop');







            this.stopStrategyLoop('naval_battle_loop');







            return;







        }















        if (state.inCombat) {







            for (const k of otherMarchKeys) this.stopStrategyLoop(k);







            this.stopStrategyLoop(marchKey);







            // 13 微观看由具体 DE 战斗音效驱动；战略层海战改播专用海战循环音。







            if (inScene13) {







                this.stopStrategyLoop('battle_loop');







                this.stopStrategyLoop('naval_battle_loop');







            } else if (isNaval) {







                this.stopStrategyLoop('battle_loop');







                this.startLoop('naval_battle_loop');
                if (justEngaged) {
                    this.play('naval_horn', { fadeInMs: 120, volumeScale: 0.78 });
                }







            } else {







                this.stopStrategyLoop('naval_battle_loop');







                this.startLoop('battle_loop');
                if (justEngaged) {
                    this.play('battle_horn', { fadeInMs: 120, volumeScale: 0.78 });
                }







            }







            return;







        }















        this.stopStrategyLoop('battle_loop');







        this.stopStrategyLoop('naval_battle_loop');







        // 切换军团、上下船、上马下马或玩家独骑与随军互切时，先停掉其他行军音。







        for (const k of otherMarchKeys) this.stopStrategyLoop(k);







        if (inScene13) {
            this.stopStrategyLoop(marchKey);
        } else if (state.marching) {







            this.startLoop(marchKey);







        } else {







            this.stopStrategyLoop(marchKey);







        }







    }















    public setEnabled(enabled: boolean): void {







        this.settings.enabled = enabled;
        if (enabled && this.unlocked) this.commentaryMix?.unlock(this.settings.masterVolume);







        if (!enabled) {
            this.stopOneShots();







            this.stopAllLoops();







            this.stopBgm();
            this.silenceVolumeRamps();







        } else {







            this.reapplyFollowedLegionAudio();







            // [2026-08-12] BGM 同样要补播。老注释说「由 syncRegionBgm 在跟随军团时恢复」，







            // 但不换军团就没有下一次请求 —— 关了音频再开，音乐就再也不响（与解锁那条同病）。







            this.flushPendingBgm();







        }







        this.saveSettings();







    }















    public isEnabled(): boolean {







        return this.settings.enabled;







    }















    public isUnlocked(): boolean {







        return this.unlocked;







    }















    public setMasterVolume(volume: number): void {







        this.settings.masterVolume = clamp01(volume);
        this.commentaryMix?.setMasterVolume(this.settings.masterVolume);
        this.adjustDirectSpeech?.(this.getSpeechVolume());
        if (this.settings.masterVolume === 0) this.silenceVolumeRamps();







        this.refreshLoopVolumes();







        this.saveSettings();







    }















    public getMasterVolume(): number {







        return this.settings.masterVolume;







    }















    public setCategoryVolume(category: AudioCategory, volume: number): void {







        this.settings.categoryVolume[category] = clamp01(volume);







        this.refreshLoopVolumes();







        this.saveSettings();







    }















    /** 晋级赛与乱斗解说共用同一套混音总线（按 owner 独立开关，切模式互不误关）。 */
    public setCommentaryMix(active: boolean, owner: 'tournament' | 'melee' = 'tournament'): void {
        if (active) this.commentaryMixOwners.add(owner);
        else this.commentaryMixOwners.delete(owner);
        const want = this.commentaryMixOwners.size > 0;
        if (!!this.commentaryMix === want) return;
        if (this.commentaryMix) {
            this.stopOneShots();
            this.commentaryMix.dispose();
        }
        this.commentaryMix = want ? new TournamentAudio() : null;
        if (this.unlocked && this.settings.enabled) this.commentaryMix?.unlock(this.settings.masterVolume);
        this.refreshLoopVolumes(1000);
    }

    /** 晋级赛镜头远近变了：音乐和战场声跟着缓变。解说正在念就只记下，念完恢复时一并生效。 */
    public setCommentaryShot(shot: TournamentShot): void {
        if (!this.commentaryMix || this.commentaryMix.shot === shot) return;
        this.commentaryMix.shot = shot;
        if (!this.speechDucking) this.refreshLoopVolumes(FADE.commentaryRelease);
    }

    public prepareSpeechAudio(audio: HTMLAudioElement | SpeechSynthesisUtterance, muteNative?: () => void): (() => void) | undefined {
        audio.volume = this.getSpeechVolume();
        const release = audio instanceof HTMLAudioElement ? this.commentaryMix?.connect(audio, 'voice') : undefined;
        // 已连总线时由 GainNode 调节，避免再给音频元素乘一次主音量。
        this.adjustDirectSpeech = release ? undefined : volume => {
            const wasAudible = audio.volume > 0;
            audio.volume = volume;
            if (wasAudible && volume === 0) muteNative?.();
        };
        return release;
    }

    /** 播报开始/结束：开始时压低音效 + 音乐，结束恢复（优先级闪避） */







    public setSpeechDucking(active: boolean): void {







        if (this.speechDucking === active) return;







        this.speechDucking = active;
        if (!active) this.adjustDirectSpeech = undefined;







        // 🔴 [2026-10-02 → 2026-10-18 → 2026-11-20] 播报时平滑压低战斗音景（非静音）：开启 600ms 渐到 0.35，结束 1000ms 渐回







        // 直播首字前尽快让位，句间短停顿只走到缓升曲线的开头。
        if (this.commentaryMix) this.commentaryMix.releaseAt = active ? undefined : performance.now();
        const fadeDuration = this.commentaryMix ? (active ? 125 : FADE.commentaryRelease) : (active ? 600 : 1000);







        this.refreshLoopVolumes(fadeDuration);







    }















    /** 🔴 [2026-11-12 主人定] 战事两段播报压背景音乐：压下 600ms 渐弱，恢复 1000ms 渐强（释放延迟由 SpeechAnnouncer 控制） */
    public setBriefingBgmDuck(active: boolean): void {
        if (this.briefingBgmDuck === active) return;
        this.briefingBgmDuck = active;
        this.updateBgmDuckVolume(active ? 600 : 1000);
    }

    public isSpeechDucking(): boolean {







        return this.speechDucking;







    }















    /** 🔴 [2026-10-02 主人定] 当前是否有 BGM 正在正常播放（用于场景切换时不打断在播音乐） */







    public isBgmPlaying(): boolean {







        return !!(this.bgmAudio && !this.bgmAudio.paused && this.currentBgmSrc !== '');







    }















    /** 播报有效音量（跟随主音量；TTS 感知偏轻，SPEECH_GAIN 补偿至与音效/音乐感知齐平） */







    public getSpeechVolume(): number {







        return clamp01(this.settings.masterVolume * SPEECH_GAIN);







    }















    /**







     * 🔴 [2026-09-16 主人定]「有的背景音乐音量特别小，但我又不知道歌曲的名字」







     * 当前 BGM 的实况 —— 调试面板（F3）拿它显示曲名与响度补偿，听到偏轻的曲子能当场认出是哪首。







     *  · `gain` 就是 `BGM_REGION_GAIN` 里这首的补偿系数；**1.00 表示压根不在表里**（无补偿），







     *    这类曲子通常就是听起来偏响或偏轻的那些，值得优先怀疑。







     *  · `volume` 是 audio 元素此刻的真实音量（已含闪避：播报/音效/行军都会临时压低）。







     */







    public getBgmStatus(): {







        track: string; folder: string; title: string; gain: number; inGainTable: boolean;







        volume: number; paused: boolean; currentSec: number; durationSec: number;







    } | null {







        if (!this.currentBgmSrc) return null;







        const folder = this.currentBgmFolder;







        const file = this.currentBgmSrc.split('/').pop() ?? this.currentBgmSrc;
        const gain = BGM_REGION_GAIN[folder];







        return {







            track: decodeURIComponent(file),







            folder,







            title: BGM_TITLES[folder] ?? folder,







            gain: gain ?? 1.0,







            inGainTable: gain !== undefined,







            volume: this.bgmAudio ? +this.bgmAudio.volume.toFixed(3) : 0,







            paused: this.bgmAudio ? this.bgmAudio.paused : true,







            currentSec: this.bgmAudio ? Math.floor(this.bgmAudio.currentTime) : 0,







            durationSec: this.bgmAudio && Number.isFinite(this.bgmAudio.duration)







                ? Math.floor(this.bgmAudio.duration) : 0,







        };







    }















    public getSettings(): AudioSettings {







        return {







            enabled: this.settings.enabled,







            masterVolume: this.settings.masterVolume,







            categoryVolume: { ...this.settings.categoryVolume },







        };







    }















    private loadSettings(): void {







        try {







            const saved = window.localStorage.getItem(STORAGE_KEY);







            this.settings = saved ? mergeSettings(JSON.parse(saved)) : mergeSettings(null);







        } catch {







            this.settings = mergeSettings(null);







        }







    }















    private saveSettings(): void {







        if (typeof window === 'undefined') return;







        try {







            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));







        } catch {







            // 音效设置丢失不应影响游戏运行。







        }







    }















    private isCoolingDown(key: SoundKey, cooldownMs: number): boolean {







        const lastPlayedAt = this.lastPlayedAt.get(key) ?? 0;







        return cooldownMs > 0 && Date.now() - lastPlayedAt < cooldownMs;







    }















    /** 同步取缓存（多源随机挑一个）；未就绪则异步加载并返回 null（首播跳过，预取后即命中）*/







    private getAudioElement(key: SoundKey, definition: SoundDefinition): HTMLAudioElement | null {







        const cached = this.audioCache.get(key);







        if (cached && cached.length > 0) {







            return cached[Math.floor(Math.random() * cached.length)];







        }







        void this.ensureAudioElement(key, definition);







        return null;







    }















    /** 异步：fetch 所有源 → 对象 URL → 缓存 Audio 元素数组（多源随机变奏） */







    private async ensureAudioElement(







        key: SoundKey,







        definition: SoundDefinition,







    ): Promise<HTMLAudioElement | null> {







        const cached = this.audioCache.get(key);







        if (cached && cached.length > 0) return cached[0];















        const audios: HTMLAudioElement[] = [];







        for (const source of definition.sources) {







            const url = await this.fetchObjectUrl(source);







            if (!url) {







                this.warnMissingOnce(key, `fetch 失败: ${source}`);







                continue;







            }







            const audio = new Audio();







            audio.src = url;







            audio.preload = 'auto';







            audios.push(audio);







        }







        if (audios.length === 0) return null;







        this.audioCache.set(key, audios);







        return audios[0];







    }















    private startLoop(key: SoundKey): void {







        if (!this.settings.enabled || !this.unlocked) return;















        const definition = SOUND_DEFINITIONS[key];







        if (!definition) return;















        // 先记录「期望开启」意图（恢复时据此重启），即使暂停期间切换跟随军团也不丢失







        this.wantedLoops.add(key);







        // 音效循环启动 → 音乐随之平滑压低（打底）







        if (definition.category !== 'bgm') this.updateBgmDuckVolume(FADE.duck);







        // 暂停时只记意图、不实际播放（bgm 不受暂停影响）







        if (this.gamePaused && !this.isTacticalSceneActive() && definition.category !== 'bgm') return;















        const isBattleAmbience = key === 'land_contact' || key === 'battle_loop' || key === 'naval_battle_loop';







        const fadeInMs = isBattleAmbience ? FADE.battleLoopIn : FADE.loop;















        void this.ensureLoopElement(key, definition).then((audio) => {







            // 异步加载期间状态可能已变（停止跟拍/转入战斗/暂停），仅当仍被期望且未暂停时才播







            if (!audio || !this.settings.enabled || !this.wantedLoops.has(key)) return;







            if (this.gamePaused && !this.isTacticalSceneActive() && definition.category !== 'bgm') return;







            if (audio.paused) {







                audio.volume = 0;







                void audio.play().catch((error) => {







                    this.warnMissingOnce(key, error);







                });







            }







            this.setVolume(audio, this.resolveVolume(definition, key), fadeInMs);







        });







    }















    private stopLoop(key: SoundKey): void {







        this.wantedLoops.delete(key);







        // 音效循环停止 → 音乐平滑恢复（若已无其他音效循环）







        if (SOUND_DEFINITIONS[key]?.category !== 'bgm') this.updateBgmDuckVolume(FADE.duck);







        const audio = this.loopCache.get(key);







        if (!audio) return;







        const isBattleAmbience = key === 'land_contact' || key === 'battle_loop' || key === 'naval_battle_loop';







        const fadeOutMs = !this.settings.enabled ? 0 : isBattleAmbience ? FADE.battleLoopOut : FADE.loop;







        // 平滑淡出后再暂停；淡出途中若被 startLoop 重新期望，其 setVolume 会撤销本渐变、onDone 不触发







        this.setVolume(audio, 0, fadeOutMs, () => {







            if (this.wantedLoops.has(key)) return; // 淡出未完又被重新启动 → 不停







            audio.pause();







        });







    }















    private stopAllLoops(): void {







        const keys = new Set<SoundKey>([...this.wantedLoops, ...this.loopCache.keys()]);







        for (const key of keys) {







            this.stopLoop(key);







        }







    }















    private stopOneShots(): void {
        for (const audio of this.activeOneShots.keys()) {
            audio.pause();
            this.cancelVolumeRamp(audio);
        }
        this.activeOneShots.clear();
    }

    /** 游戏暂停/恢复：暂停时停掉所有非 bgm 音效和循环音，恢复时重启循环音 */







    public setGamePaused(paused: boolean): void {







        this.gamePaused = paused;







        if (paused) {







            // 停掉所有非 bgm 循环音（保留 wantedLoops，恢复时据此重启）







            for (const [key, audio] of this.loopCache.entries()) {







                if (SOUND_DEFINITIONS[key]?.category !== 'bgm' && !audio.paused) {







                    audio.pause();







                }







            }







            this.stopOneShots();
        } else {







            // 恢复所有本应在播的非 bgm 循环音（可能暂停在半途音量，恢复时淡回正确音量）







            for (const key of this.wantedLoops) {







                const def = SOUND_DEFINITIONS[key];







                if (!def || def.category === 'bgm') continue;







                const audio = this.loopCache.get(key);







                if (audio && audio.paused) {







                    audio.volume = 0;







                    void audio.play().catch(() => {});







                    this.setVolume(audio, this.resolveVolume(def, key), FADE.loop);







                }







            }







        }







        // 暂停/恢复后音效循环有效性变化 → 平滑同步音乐闪避







        this.updateBgmDuckVolume(FADE.duck);







    }















    public stopBgm(): void {







        this.currentBgmFolder = '';







        this.currentBgmSrc = '';







        this.cameraRegionFolder = '';







        this.bgmLoadToken++; // 作废任何在途加载







        if (this.bgmAudio) {







            this.cancelVolumeRamp(this.bgmAudio); // 撤销可能在进行的交叉淡化







            this.bgmAudio.pause();







            this.bgmAudio.removeAttribute('src');







            this.bgmAudio.load();







        }







        if (this.bgmObjectUrl) URL.revokeObjectURL(this.bgmObjectUrl);







        this.bgmAudio = null;







        this.bgmObjectUrl = null;







    }















    /**







     * 跟拍军团变了 / 解锁后补播时调一次。







     * 🔴 [2026-09-25 主人令「『每个武将都用自己文化的曲子』这条作废，你认为怎么好就怎么弄」]







     *    **BGM 一律走洗牌袋随机轮播**（覆盖全部 39 个曲目夹，每首都轮得到、不重播刚放完那首）：







     *    · 开场那一首也从全库随机 —— 原来分两条「按人物定曲子」的路，实测都会把开场锁死：







     *      ① 立绘夹专属 BGM（`portraitDir`，如 CENTRAL/LATIN/manqing…）→ 实测开局连开三局**全是 CENTRAL**







     *         （`node scratch/_probe_bgm_branch.mjs` 打出：lastBgmRequest.portraitPath = /assets/CENTRAL/__闲置__CENTRAL_43.webp







     *         → cameraRegionFolder=CENTRAL → /bgm/CENTRAL_bgm.aud），主人听着就是「BGM 是固定的」；







     *      ② 16 母体文化池（马其顿所在 LATIN 池只有两首）→ 每局也都是那两首之一。







     *    · 保留不动的两条老规矩：**有歌在放就绝不打断**（applyCameraFolder，2026-09-16「都听到」）、







     *      文件缺失回落 `GENERIC_BGM_FALLBACK`。







     * 名字仍叫 syncPortraitBgm（调用方按跟拍军团的立绘/坐标发起请求），只是**不再用它们挑曲子**。







     */







    public syncPortraitBgm(portraitPath?: string, lat?: number, lng?: number, cultureRegion?: string | null, forceSwitch = false): void {







        if (lat === undefined || lng === undefined) return;







        // 🔴 [2026-08-12 修「有时候整局没音乐」] 无论这次成不成功都把请求**记下来**，供解锁 /







        //   重新启用音频后补播（flushPendingBgm）。







        //   病根：BGM 只在跟拍军团切换的那一帧请求一次（GameAppLoop「followedId !== lastBgmFollowedId」），







        //   而浏览器自动播放策略下，用户第一次点击/按键之前 unlocked=false —— 老代码在这里直接 return，







        //   调用方却已经把 lastBgmFollowedId 写死了，于是**这个军团被换掉之前永远没有音乐**，







        //   期间打的所有 13 战斗全程无 BGM。音效没这个病，因为 unlock() 里有 reapplyFollowedLegionAudio 补播。







        //   ⚠️ [2026-09-17 恢复] 这段病根记录在 16 母体改造时被删掉了，它是 8-12 的血训，别再删。







        this.lastBgmRequest = { portraitPath, lat, lng, cultureRegion };







        if (!this.settings.enabled || !this.unlocked) return;















        // 🔴 [2026-11-25 主人定] 同文化换军团不切歌，继续把当前这首播完再自然轮播下一首；只有跨文化（曲池变化或当前曲不在新文化曲池内）才立即换歌：
        //   · 有势力文化（branch 非空）→ 更新 currentBgmPool 为该文化曲池；仅跨文化（或显式 forceSwitch）时立即交叉淡入换曲；
        //   · 无势力（branch 为空，如离开军团）→ 保留当前曲子与当前文化曲池不打断、不跳全库随机（仅尚未起播时照常开播）。
        const prevPool = this.currentBgmPool;
        const branch = resolveBranch(cultureRegion);
        if (branch) {
            this.currentBgmPool = branchPool(branch);
        }
        if (this.tacticalBgmPool.length > 0) return;
        const poolChanged = !this.sameBgmPool(prevPool, this.currentBgmPool);
        // 仅曲池真变才清洗牌袋；同池换将保留未抽完的洗牌顺序
        if (poolChanged) {
            this.bgmShuffleQueue = [];
        }

        // F3 手动选了曲 → 曲池照记（选回自动时生效），歌不换
        if (this.manualBgmFolder) {
            this.playBgmFolder(this.manualBgmFolder);
            return;
        }

        // 开局优先播放主题曲（age_of_kings_bgm.aud），播完后由 ended 自动切入当前势力曲池
        if (this.tryPlayOpeningBgm() || this.isOpeningBgmActive()) return;

        // 仅跨文化（曲池变化 / 当前曲目不在新文化曲池内）或显式 forceSwitch 时，才立即切到新文化曲池的下一首
        if (
            branch &&
            this.currentBgmPool.length > 0 &&
            (forceSwitch || (this.currentBgmFolder !== '' && (poolChanged || !this.currentBgmPool.includes(this.currentBgmFolder))))
        ) {
            this.playBgmFolder(this.nextRotationFolder(this.currentBgmFolder));
            return;
        }

        // 已有歌在播 → 不预取下一首（避免白占 recent 历史）；停播时才按洗牌袋补播
        if (this.isBgmPlaying()) return;
        this.applyCameraFolder(this.nextRotationFolder(this.currentBgmFolder));







    }















    /**







     * ⚠️ [2026-09-25 核查] **全仓无调用方（死代码）**，且它按镜头文化区挑曲的做法已被上一条令作废 ——







     * 保留原地但**别再接线**：要换曲走 `rerollBgm()` 或 `syncPortraitBgm()` 的洗牌袋。







     */







    public syncRegionBgm(lat: number, lng: number): void {







        if (!this.settings.enabled || !this.unlocked) return;







        const region = getRegion(lat, lng);







        const mother = toBase16(region);







        const pool = BASE16_BGM_MAP[mother];







        const chosen = (pool && pool.length > 0) ? pool[Math.floor(Math.random() * pool.length)] : region;







        this.applyCameraFolder(resolveAvailableBgmFolder(chosen));







    }















    /**







     * 进入战术模式时换一首曲子；退出时继续播放当前曲目。







     * 镜头跨文化区不打断音乐。







     * 走洗牌袋取下一首（排除正在放的那首），与自然接力同一套轮播，保证每首都轮得到。







     */







    public rerollBgm(): void {







        if (!this.settings.enabled || !this.unlocked) return;







        if (this.manualBgmFolder) return;







        this.playBgmFolder(this.nextRotationFolder(this.currentBgmFolder));







    }















    /**







     * 进入战术模式（Scene13）：按参战方所属 69 文化的专属曲池（`BGM_POOL_MAP[branch]`）随机轮播该文化的全部曲目。







     * 若当前正在播放的曲目已属于该文化池则不打断；若不属于该文化池（或尚未播放），从该文化池内洗牌随机播放一首。







     */







    public enterScene13Bgm(cultureRegion?: string | null): void {
        this.gamePaused = false;
        const skillKeys: SoundKey[] = [
            'skill_gongzhan',
            'skill_shengzhan',
            'skill_dizhan',
            'skill_hunzhan',
            'skill_bingzhan',
            'skill_baizhan'];
        for (const sk of skillKeys) {
            const def = SOUND_DEFINITIONS[sk];
            if (def && !this.getAudioElement(sk, def)) {
                void this.ensureAudioElement(sk, def);
            }
        }







        const prevActive = this.tacticalBgmPool.length > 0 ? this.tacticalBgmPool : this.currentBgmPool;
        const branch = resolveBranch(cultureRegion);
        const pool = branchPool(branch);
        this.tacticalBgmPool = pool;
        // 仅曲池真变才清洗牌袋（同文化进出战术不打断洗牌顺序）
        if (!this.sameBgmPool(prevActive, pool)) {
            this.bgmShuffleQueue = [];
        }







        if (!this.settings.enabled || !this.unlocked || this.manualBgmFolder) return;

        if (this.tryPlayOpeningBgm() || this.isOpeningBgmActive()) return;







        if (this.isBgmPlaying() && pool.length > 0 && pool.includes(this.currentBgmFolder)) return;







        this.playBgmFolder(this.nextRotationFolder(this.currentBgmFolder));







    }















    /** 退出战术模式（Scene13）：解除战术文化曲池锁定，不打断当前正在播放的音乐。 */







    public exitScene13Bgm(): void {







        if (this.tacticalBgmPool.length === 0) return;







        const prevTactical = this.tacticalBgmPool;
        this.tacticalBgmPool = [];
        // 退出后战略曲池与战术池相同 → 保留洗牌袋；否则重洗
        if (this.currentBgmPool.length === 0 || !this.sameBgmPool(prevTactical, this.currentBgmPool)) {
            this.bgmShuffleQueue = [];
        }







    }















    /** F3 下拉框的曲目表：全部可播曲目（已滤掉版权暂停曲），曲名取 BGM_TITLES，时长取 BGM_DURATIONS（0 = 未知） */







    public getBgmTrackList(): { folder: string; title: string; durationSec: number }[] {







        return BGM_ROTATION_FOLDERS.map((folder) => ({







            folder,







            title: BGM_TITLES[folder] ?? folder,







            durationSec: BGM_DURATIONS[folder] ?? 0,







        }));







    }















    /** F3 手动选定的曲目夹；null = 自动 */







    public getManualBgmFolder(): string | null {







        return this.manualBgmFolder;







    }















    /**







     * F3 下拉框选曲。传曲目夹 = 立即切到这首并锁定；传 null = 选回自动。







     * 选回自动时不打断正在放的这首（原逻辑「有歌在放就绝不打断」），







     * 放完按当前曲池洗牌接力；若当前势力曲池不含这首，按原逻辑立即切回势力曲。







     */







    public setManualBgm(folder: string | null): void {







        if (folder && !AVAILABLE_BGM_FOLDERS.has(folder)) return;







        this.manualBgmFolder = folder;







        this.bgmShuffleQueue = [];







        if (!this.settings.enabled || !this.unlocked) return;







        if (folder) {







            this.playBgmFolder(folder);







        } else {







            this.flushPendingBgm();







        }







    }















    /**







     * 🔴 [2026-09-16 主人定]「所有背景音乐都要循环播放，这样才能都听到。不要被任何打断。」







     *







     * 原来是**区域优先**：镜头一跨文化区就立刻切歌。战场事件里玩家奔赴战场、镜头一路跨区，







     * 曲子就被一路掐断，每首只放个开头 —— 主人报的「战场事件打断背景音乐」就是这条。







     *







     * 改为**只记录、不打断**：镜头换区只更新 cameraRegionFolder，当前这首照常放完；







     * 放完由 `ended` 走洗牌袋接力下一首（覆盖全部曲目，每首都轮得到）。







     * 只有在压根没歌在放时（开局、或被 stopBgm 清空）才立刻起一首。







     *







     * 代价说明白：音乐**不再与镜头所在文化区强对应**（在中原可能正放着拉丁曲）。







     * 这是「都听到 + 不被打断」换来的，是主人明确要的取舍。







     */







    private applyCameraFolder(folderName: string): void {







        this.cameraRegionFolder = folderName;







        if (this.failedBgmFolders.has(folderName)) return;







        // 有歌在放就绝不插手 —— 包括镜头刚换了文化区







        if (this.bgmAudio && !this.bgmAudio.paused && this.currentBgmSrc !== '') return;







        // 镜头文化区未变：仅当 BGM 被彻底停掉（currentBgmSrc 为空）才补播该区曲







        if (this.currentBgmSrc === '' && !this.failedBgmFolders.has(folderName)) {







            this.playBgmFolder(folderName);







        }







    }















    /** 开局首播优先播放 age_of_kings_bgm.aud；已播过或文件缺失时返回 false */
    private tryPlayOpeningBgm(): boolean {
        if (!this.openingBgmPending) return false;
        this.openingBgmPending = false;
        if (!AVAILABLE_BGM_FOLDERS.has(OPENING_BGM_FOLDER) || this.failedBgmFolders.has(OPENING_BGM_FOLDER)) {
            return false;
        }
        this.recordRecentBgm(OPENING_BGM_FOLDER);
        this.playBgmFolder(OPENING_BGM_FOLDER);
        return true;
    }

    /** 开局主题曲正在加载或播放中时返回 true，避免开局紧随其后的势力同步立刻将其掐断 */
    private isOpeningBgmActive(): boolean {
        return (
            this.currentBgmFolder === OPENING_BGM_FOLDER &&
            this.currentBgmSrc !== '' &&
            (!this.bgmAudio || !this.bgmAudio.paused)
        );
    }

    /** 播放某文化区/势力夹 BGM；单曲不循环，放完在全部有效曲目中洗牌轮播。







     *  集中目录：public/bgm/{folder}_bgm.aud（2026-08-04 集中管理，原分散各立绘夹） */







    private playBgmFolder(folder: string): void {







        folder = resolveAvailableBgmFolder(folder);







        const src = bgmManifest.srcMap[folder] ?? `/bgm/_paused/${folder}_bgm.aud`;







        // 同一首已在播 → 跳过（dedup 用逻辑路径，blob URL 无法比对）







        if (this.currentBgmSrc === src && this.bgmAudio && !this.bgmAudio.paused) return;







        this.currentBgmFolder = folder;







        this.currentBgmSrc = src;







        const token = ++this.bgmLoadToken;















        // BGM 单曲体积远大于音效，不进入永久 objectUrlCache；旧曲交叉淡出后立即 revoke。







        void this.fetchObjectUrl(src, false).then((url) => {







            // 异步期间又切了歌 / 停了 BGM → 作废本次回调







            if (token !== this.bgmLoadToken || !this.settings.enabled || !this.unlocked) {







                if (url) URL.revokeObjectURL(url);







                return;







            }







            if (!url) {







                this.warnMissingOnce('bgm_main', `fetch 失败: ${src}`);







                // 记录失败文件夹，避免每帧重试







                this.failedBgmFolders.add(folder);







                // 文件意外缺失/损坏 → 回落无文化归属的通用主题曲。







                if (folder !== GENERIC_BGM_FALLBACK) this.playBgmFolder(GENERIC_BGM_FALLBACK);







                return;







            }







            const oldAudio = this.bgmAudio;







            const oldObjectUrl = this.bgmObjectUrl;







            const audio = new Audio();







            audio.src = url;







            audio.loop = false; // 单曲不循环：放完随机轮播下一文化







            audio.preload = 'auto';







            const def = SOUND_DEFINITIONS['bgm_main'];







            const regionGain = BGM_REGION_GAIN[folder] ?? 1.0;







            const targetVol = (def ? this.resolveVolume(def) : 0.125) * regionGain;







            audio.volume = 0; // 从 0 交叉淡入







            audio.addEventListener(







                'ended',







                () => {







                    // 已被区域切歌 / 停歌替换 → 不接力







                    if (this.bgmAudio !== audio || !this.settings.enabled || !this.unlocked) return;







                    this.playBgmFolder(this.manualBgmFolder ?? this.nextRotationFolder(folder));







                },







                { once: true },







            );







            this.bgmAudio = audio;







            this.bgmObjectUrl = url;







            void audio.play().catch((error) => {







                this.warnMissingOnce('bgm_main', error);







            });







            // targetVol 已由 resolveVolume 按播报/行军/战斗状态完成闪避，不能再次强制归零。







            this.setVolume(audio, targetVol, FADE.bgmCrossfade);







            if (oldAudio) {







                this.setVolume(oldAudio, 0, FADE.bgmCrossfade, () => {







                    oldAudio.pause();







                    oldAudio.removeAttribute('src');







                    oldAudio.load();







                    if (oldObjectUrl) URL.revokeObjectURL(oldObjectUrl);







                });







            } else if (oldObjectUrl) {







                URL.revokeObjectURL(oldObjectUrl);







            }







        });







    }















    /** 洗牌袋取下一首 BGM folder；避免与刚放完的紧挨重复 */







    /** 两曲池是否同成员（顺序无关）；用于判断要不要清洗牌袋 */
    private sameBgmPool(a: readonly string[], b: readonly string[]): boolean {
        if (a === b) return true;
        if (a.length !== b.length) return false;
        if (a.length === 0) return true;
        const set = new Set(a);
        for (const x of b) {
            if (!set.has(x)) return false;
        }
        return true;
    }

    /** 当前轮播所用曲池的完整大小（非洗牌袋剩余数） */
    private rotationPoolSize(): number {
        if (this.tacticalBgmPool.length > 0) return this.tacticalBgmPool.length;
        if (this.currentBgmPool.length > 0) return this.currentBgmPool.length;
        return BGM_ROTATION_FOLDERS.length;
    }

    /**
     * 洗牌袋取下一首 BGM folder：
     * - 按当前文化专属曲池洗牌轮播；
     * - 防重窗口按池大小自适应：最多避开 min(5, 池大小-1) 首最近历史；
     * - 池 ≥2 时保底绝不连播刚播完的那首。
     */
    private nextRotationFolder(exclude: string): string {
        if (this.bgmShuffleQueue.length === 0) {
            this.bgmShuffleQueue = this.shuffledBgmFolders();
        }
        const poolSize = this.rotationPoolSize();
        const avoidN = Math.max(0, Math.min(5, poolSize - 1));
        const avoidRecent = new Set(this.recentBgmFolders.slice(-avoidN));

        let next = this.bgmShuffleQueue.shift()!;
        let guard = this.bgmShuffleQueue.length;
        while ((next === exclude || avoidRecent.has(next)) && guard > 0) {
            this.bgmShuffleQueue.push(next);
            next = this.bgmShuffleQueue.shift()!;
            guard--;
        }
        // 保底：池里至少还有别的歌时，绝不连播刚播完的那首
        if (next === exclude && poolSize > 1) {
            for (let i = 0; i < this.bgmShuffleQueue.length; i++) {
                const cand = this.bgmShuffleQueue.shift()!;
                if (cand !== exclude) {
                    this.bgmShuffleQueue.push(next);
                    next = cand;
                    break;
                }
                this.bgmShuffleQueue.push(cand);
            }
        }
        this.recordRecentBgm(next);
        return next;
    }

    private recordRecentBgm(folder: string): void {
        if (!folder) return;
        this.recentBgmFolders = this.recentBgmFolders.filter((f) => f !== folder);
        this.recentBgmFolders.push(folder);
        if (this.recentBgmFolders.length > 5) {
            this.recentBgmFolders.shift();
        }
    }















    /** Fisher–Yates 洗牌全部实际存在且完成响度标定的 BGM folder。







     *  🔴 [2026-10-02 主人定] 剧本期（亚历山大东征）只洗西方歌曲池；乱斗才洗全部曲目。







     *  🔴 [2026-10-18 主人令] 两个池都要再滤掉 `PAUSED_BGM_FOLDERS`（版权主张暂停，文件保留）。 */







    private shuffledBgmFolders(): string[] {







        // 🔴 [2026-10-18] 池内轮播：战术模式锁定参战文化专属池；有当前分支曲池就用它；剧本期走西方池；否则回落全局池。







        let pool: readonly string[];







        if (this.tacticalBgmPool.length > 0) {







            pool = this.tacticalBgmPool;







        } else if (this.currentBgmPool.length > 0) {







            pool = this.currentBgmPool;







        } else {







            pool = BGM_ROTATION_FOLDERS;







        }







        const longArr = pool.filter((folder) => isEligibleBgmFolder(folder));
        const arr = longArr.length > 0 ? longArr : pool.filter((folder) => !PAUSED_BGM_FOLDERS.has(folder));







        for (let i = arr.length - 1; i > 0; i--) {







            const j = Math.floor(Math.random() * (i + 1));







            [arr[i], arr[j]] = [arr[j], arr[i]];







        }







        return arr;







    }















    private reapplyFollowedLegionAudio(): void {







        const state = { ...this.followedAudioState };







        this.followedAudioState = { armyId: null, marching: false, inCombat: false, isCavalry: false, isNaval: false, isPlayer: false, inScene13: false };







        this.syncFollowedLegionAudio(state);
        // 战术层的循环音景只在开关变化时调一次，解锁或重开音频后要在这里补起
        for (const key of this.activeSceneLoops) this.startLoop(key);







    }















    /** 刷新所有循环音 + BGM 到各自解析音量；durationMs>0 时平滑渐变（默认瞬时，供滑杆用） */







    private refreshLoopVolumes(durationMs = 0): void {







        for (const [key, audio] of this.loopCache.entries()) {







            const definition = SOUND_DEFINITIONS[key];







            // 已停(未在期望中)的循环音不要被 duck 渐变重新拉响；停音自己的淡出各管各的







            if (!definition || !this.wantedLoops.has(key)) continue;







            this.setVolume(audio, this.resolveVolume(definition, key), durationMs);







        }







        for (const [audio, entry] of this.activeOneShots.entries()) {







            if (audio.paused || audio.ended) continue;







            this.setVolume(audio, this.resolveVolume(entry.def, entry.key) * entry.volumeScale, durationMs);







        }







        if (this.bgmAudio) {







            const def = SOUND_DEFINITIONS['bgm_main'];







            if (def) {







                // 带 regionGain 响度补偿（与 playBgmFolder 一致），防主音量/分类音量调整时补偿丢失







                const regionGain = BGM_REGION_GAIN[this.currentBgmFolder] ?? 1.0;







                this.setVolume(this.bgmAudio, this.resolveVolume(def) * regionGain, durationMs);







            }







        }







    }















    private async ensureLoopElement(







        key: SoundKey,







        definition: SoundDefinition,







    ): Promise<HTMLAudioElement | null> {







        const cached = this.loopCache.get(key);







        if (cached) return cached;















        const source = definition.sources[0];







        if (!source) return null;















        const url = await this.fetchObjectUrl(source);







        if (!url) {







            this.warnMissingOnce(key, `fetch 失败: ${source}`);







            return null;







        }







        const audio = new Audio();







        audio.src = url;







        audio.loop = true;







        audio.preload = 'auto';







        this.loopCache.set(key, audio);







        return audio;







    }















    /**







     * 把某音频元素的音量平滑过渡到 target（durationMs 内，smoothstep 缓动）。







     * durationMs<=0 或差异极小 → 立即赋值。会先撤销该元素正在进行的渐变（新意图覆盖旧）。







     * 用 setInterval 而非 requestAnimationFrame：后台标签页 rAF 被冻结会让音量卡在半路，







     * setInterval 即便被节流也能按真实经过时间收敛到目标。







     */







    private setVolume(







        audio: HTMLAudioElement,







        target: number,







        durationMs: number,







        onDone?: () => void,
        startedAt?: number,







    ): void {







        this.cancelVolumeRamp(audio);







        const clamped = clamp01(target);







        const start = clamp01(audio.volume);







        if (durationMs <= 0 || Math.abs(clamped - start) < 0.005) {







            audio.volume = clamped;







            onDone?.();







            return;







        }







        const t0 = startedAt ?? performance.now();
        const update = () => {
            const p = Math.min(1, (performance.now() - t0) / durationMs);
            const eased = p * p * (3 - 2 * p); // smoothstep
            audio.volume = clamp01(start + (clamped - start) * eased);
            if (p >= 1) {
                this.cancelVolumeRamp(audio);
                audio.volume = clamped;
                onDone?.();
            }
        };
        const id = setInterval(update, 25);
        this.volumeRamps.set(audio, { timer: id, end: t0 + durationMs, onDone });
        if (startedAt !== undefined) update();







    }















    /** 撤销某元素正在进行的音量渐变（不改当前音量），供硬停时清理 */







    private cancelVolumeRamp(audio: HTMLAudioElement): void {







        const existing = this.volumeRamps.get(audio);







        if (existing !== undefined) {







            clearInterval(existing.timer);







            this.volumeRamps.delete(audio);







        }







    }















    /** 旧曲和退场循环已离开当前播放列表，主音量归零时须一并静音并执行其暂停、释放操作。 */
    private silenceVolumeRamps(): void {
        for (const [audio, ramp] of this.volumeRamps) {
            this.cancelVolumeRamp(audio);
            audio.volume = 0;
            ramp.onDone?.();
        }
    }

    private resolveVolume(definition: SoundDefinition, key?: SoundKey): number {







        const loopScale = key ? (this.sceneLoopScales.get(key) ?? 1) : 1;

        if (!this.commentaryMix && key === 'land_contact') {







            // 🔴 [2026-10-02 主人定] 战术模式陆战接触音效音量提高到与播报一致 (getSpeechVolume()*0.70)
            // 🔴 [2026-11-20 主人定] 可与播报重叠；重叠时压到 battleAmbienceUnderSpeech（0.35），播报结束平滑恢复







            const base = clamp01(this.getSpeechVolume() * 0.70 * loopScale);
            return base * this.duckFactor(definition.category, key);







        }







        if (!this.commentaryMix && key && key.startsWith('skill_')) {

            // 保持六计原来的基准音量，播报期间再让位。
            return clamp01(this.getSpeechVolume() * 0.85 * this.duckFactor(definition.category, key));

        }







        const categoryVolume = this.settings.categoryVolume[definition.category] ?? 1;







        const weatherScale = (key && key.startsWith('weather_') && key.endsWith('_loop'))







            ? this.weatherStrengthScale







            : 1;







        const base = this.settings.masterVolume * categoryVolume * (definition.volume ?? 1) * weatherScale * loopScale;







        return clamp01(base * this.duckFactor(definition.category, key));







    }















    /**







     * 🔴 [2026-09-16 主人报障「这个背景音乐的音量很小」]







     * 当前 BGM 被压到多少、被谁压的 —— F3 面板显示它，好分清







     * 「这首曲子本身轻」和「它正被行军/战斗/播报压着」。







     * 分不清这两者就会去错地方：前者该调响度补偿，后者该调闪避档位。







     */







    public getBgmDuckInfo(): { factor: number; reason: string } {







        if (this.commentaryMix) {
            const reason = this.commentaryMixOwners.has('tournament') ? '晋级赛解说' : '乱斗解说';
            return { factor: this.speechDucking ? DUCK.bgmUnderCommentary : DUCK.bgmInCommentary * SHOT_LEVELS[this.commentaryMix.shot][0], reason };
        }
        if (this.briefingBgmDuck) return { factor: DUCK.bgmUnderSpeech, reason: '战事播报' };
        if (this.speechDucking) return { factor: 1, reason: '播报' };







        if (this.wantedLoops.has('battle_loop') || this.wantedLoops.has('naval_battle_loop')) {







            return { factor: DUCK.bgmUnderSfx, reason: '战斗' };







        }







        if (this.wantedLoops.has('land_contact')) {







            return { factor: DUCK.bgmUnderBattleAmbience, reason: '13音景' };







        }







        if (this.wantedLoops.has('march_loop') || this.wantedLoops.has('cavalry_march_loop')







            || this.wantedLoops.has('player_march_loop') || this.wantedLoops.has('naval_march_loop')) {







            return { factor: DUCK.bgmUnderMarch, reason: '行军' };







        }







        return { factor: 1, reason: '无' };







    }















    private duckFactor(category: AudioCategory, key?: SoundKey): number {
        if (category === 'bgm') return this.getBgmDuckInfo().factor;
        if (this.commentaryMix && category === 'battle' && key) return tournamentBattleGain(key, this.speechDucking) * (this.speechDucking ? 1 : SHOT_LEVELS[this.commentaryMix.shot][1]);

        // 🔴 [2026-11-20 主人定] 陆战/海战接触音景播报重叠时压到 0.35（不停轨）







        if (this.speechDucking && (key === 'land_contact' || key === 'battle_loop'
            || key === 'naval_battle_loop' || key?.startsWith('skill_'))) return DUCK.battleAmbienceUnderSpeech;
        if (key && key.startsWith('weather_') && this.speechDucking) return DUCK.weatherUnderSpeech;







        // 其他模式维持原有静态音量。







        return this.speechDucking ? DUCK.sfxUnderSpeech : 1;







    }















    /** 仅刷新 BGM 音量（音效循环起停时用，无需全量刷新）；durationMs>0 平滑渐变 */







    private updateBgmDuckVolume(durationMs = 0): void {







        // 晋级赛的音乐只跟解说和设置走。战况轮询每 400ms 同步暂停状态，不能重启正在进行的渐变。
        if (!this.bgmAudio || this.commentaryMix) return;







        const def = SOUND_DEFINITIONS['bgm_main'];







        if (def) {







            // 必须带 regionGain 响度补偿（与 playBgmFolder 一致），否则音效起停会丢失补偿、BGM 响度跳变







            const regionGain = BGM_REGION_GAIN[this.currentBgmFolder] ?? 1.0;







            this.setVolume(this.bgmAudio, this.resolveVolume(def) * regionGain, durationMs);







        }







    }















    private warnMissingOnce(key: SoundKey, error: unknown): void {







        if (this.missingWarned.has(key)) return;







        this.missingWarned.add(key);







        if (import.meta.env.DEV) {







            console.warn(`[AudioManager] 音效暂不可用: ${key}`, error);







        }







    }







}















export const audioManager = AudioManager.getInstance();





