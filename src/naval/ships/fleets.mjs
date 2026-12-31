/**
 * 每支军团的舰队：旗舰、主力、前锋、后队各用哪种船（船型见 types.mjs），再写一句依据。
 *   挑船只看军团的 时代＋文化：那个地方那个年代真有的船；不靠海的给当地史书里的渡具和河船。
 *   涂装按文化：舷彩、帆色、帆纹；船上人的穿着按文化＋时代。
 */
import { men as D } from './types.mjs';
const AGE = { a: '古典时代', f: '封建时代', c: '城堡时代', i: '帝国时代' };
const cap = c => ({ k: 'cap', c }), cone = c => ({ k: 'cone', c }), crest = (c, p) => ({ k: 'crest', c, p }), STEEL = [160, 162, 166];
/** 各地各时代的穿着 */
export const MEN = {
    ...D, byz: { c: [[150, 60, 60], [96, 78, 120]], hat: cap([190, 170, 120]), sh: { c: [150, 44, 50] } }, celt: { c: [[90, 116, 84], [150, 96, 60], [176, 150, 96]], hat: cap([150, 110, 60]), sh: { c: [70, 104, 120] } }, turk: { c: [[176, 52, 42], [64, 104, 84], [206, 196, 170]], hat: cap([236, 232, 220]), sh: { c: [190, 160, 80] } }, viet: { c: [[70, 60, 60], [130, 60, 48]], hat: cone([206, 180, 120]), skin: [192, 142, 102] },
    boom: { c: [[60, 86, 60], [150, 96, 50], [110, 60, 50]], hat: cap([70, 60, 50]) }, khmer: { c: [[178, 120, 82], [150, 60, 44]], sh: { k: 'rect', c: [150, 104, 60] }, leg: [120, 60, 50], skin: [164, 112, 78] }, poly: { c: [[170, 112, 76], [196, 80, 50]], hat: crest([70, 44, 34], [220, 180, 70]), leg: [190, 160, 110], skin: [168, 112, 78] }, ming: { c: [[170, 48, 40], [60, 70, 100]], hat: cap([120, 60, 50]), sh: { c: [190, 150, 90] } }, andes: { c: [[190, 64, 46], [212, 176, 100], [70, 90, 120]], hat: cap([190, 150, 70]), sh: { k: 'rect', c: [206, 170, 90] }, skin: [172, 114, 80] }, indig: { c: [[226, 214, 186], [70, 110, 80]], hat: cap([226, 214, 186]), sh: { c: [90, 60, 44] }, skin: [158, 110, 78] }, cossack: { c: [[170, 60, 46], [70, 90, 130]], hat: cap([60, 50, 48]) }, persian: { c: [[106, 72, 120], [190, 146, 70], [60, 110, 120]], hat: cap([206, 170, 100]), sh: { c: [178, 138, 84] } },
};
const RED = [166, 46, 38], CRIM = [150, 34, 36], GOLD = [210, 166, 74], BLUE = [48, 84, 136], NAVY = [40, 58, 98], GREEN = [58, 104, 72], WHITE = [230, 222, 200], CREAM = [226, 212, 176], TAN = [204, 174, 118], PURP = [112, 52, 104], ORNG = [196, 104, 44], TEAL = [48, 116, 118], BLK = [58, 50, 50], OCH = [184, 134, 62], BRN = [140, 90, 54];
/** 文化 → 舷彩、帆色、帆纹色、帆纹、[古典, 封建, 城堡, 帝国] 穿着；后面可按时代另改 */
const LIV = {
    CENTRAL: [RED, CREAM, RED, 0, ['han', 'han', 'han', 'ming']], WEI: [[70, 96, 112], CREAM, RED, 0, ['han', 'han', 'han', 'ming']], JIANGNAN: [[48, 104, 96], CREAM, RED, 0, ['han', 'han', 'han', 'ming']], BASHU: [[64, 104, 60], CREAM, RED, 0, ['han', 'han', 'han', 'ming']], HUGUANG: [[176, 62, 34], CREAM, RED, 0, ['han', 'han', 'han', 'ming']], HEXI: [OCH, CREAM, RED, 0, ['han', 'han', 'steppe', 'steppe']], NORTHEAST: [[74, 98, 134], CREAM, GOLD, 0, ['steppe', 'steppe', 'steppe', 'qing']], KOREA: [[56, 108, 104], CREAM, RED, 0, ['kr', 'kr', 'kr', 'kr']], JAPAN: [[92, 60, 52], CREAM, BLK, 0, ['jp', 'jp', 'jp', 'jp']], VIETNAMESE: [[178, 52, 38], TAN, RED, 'band', ['sea', 'viet', 'viet', 'viet']],
    MONGOL: [[86, 104, 128], CREAM, BLUE, 0, ['steppe', 'steppe', 'steppe', 'steppe']], XIANBEI: [[126, 88, 60], CREAM, RED, 0, ['steppe', 'steppe', 'steppe', 'steppe']], TIBET: [CRIM, CREAM, GOLD, 0, ['steppe', 'steppe', 'steppe', 'steppe']], WESTERN: [TEAL, CREAM, RED, 0, ['orient', 'orient', 'orient', 'turk']], CENTRAL_ASIA: [[60, 100, 130], WHITE, TEAL, 'band', ['orient', 'orient', 'turk', 'turk']], HUNS: [BRN, CREAM, RED, 0, ['steppe', 'steppe', 'steppe', 'steppe']], CUMAN: [[70, 90, 120], CREAM, RED, 'band', ['steppe', 'steppe', 'steppe', 'cossack']],
    ROMA: [CRIM, CREAM, CRIM, 'bandV', ['rome', 'byz', 'west', 'gun'], { i: [CRIM, WHITE, GOLD, 'cross'] }], ATHENIANS: [BLUE, WHITE, BLUE, 'disc', ['greek', 'byz', 'west', 'gun'], { i: [BLUE, WHITE, BLUE, 'cross'] }], SPARTANS: [CRIM, CREAM, CRIM, 'disc', ['greek', 'byz', 'byz', 'gun'], { i: [BLK, WHITE, BLUE, 0] }], GREECE: [TEAL, WHITE, TEAL, 'stripeH', ['greek', 'byz', 'byz', 'gun'], { i: [BLUE, WHITE, BLUE, 'top'] }], MACEDONIAN: [PURP, CREAM, PURP, 'disc', ['greek', 'byz', 'west', 'gun']], THRACIAN: [ORNG, CREAM, ORNG, 'band', ['celt', 'byz', 'byz', 'gun']], BYZANTINE: [[128, 40, 74], WHITE, [150, 40, 60], 'cross', ['greek', 'byz', 'byz', 'gun']], LATIN: [RED, WHITE, RED, 'stripeV', ['greek', 'west', 'west', 'gun'], { i: [RED, WHITE, GOLD, 'band'] }], SICILIANS: [GOLD, WHITE, RED, 'band', ['greek', 'arab', 'west', 'gun']],
    BERBER: [PURP, CREAM, PURP, 'stripeH', ['orient', 'arab', 'arab', 'turk'], { f: [GREEN, WHITE, GREEN, 'band'], c: [GREEN, WHITE, RED, 'stripeH'], i: [RED, WHITE, GREEN, 'band'] }], EGYPT: [GOLD, CREAM, BLUE, 'stripeH', ['orient', 'arab', 'arab', 'arab']], BABYLON: [BLUE, CREAM, GOLD, 'stripeH', ['orient', 'arab', 'arab', 'arab']], ORIE: [TEAL, CREAM, RED, 'stripeH', ['orient', 'arab', 'arab', 'arab'], { f: [BLK, WHITE, BLK, 'band'], c: [GOLD, WHITE, GOLD, 'band'], i: [RED, WHITE, RED, 0] }], TURKS: [RED, CREAM, RED, 'band', ['orient', 'steppe', 'turk', 'turk'], { i: [RED, WHITE, RED, 'stripeV'] }], PERSIAN: [PURP, [214, 150, 70], PURP, 'disc', ['persian', 'persian', 'persian', 'turk'], { f: [BLK, CREAM, GOLD, 'band'], c: [TEAL, WHITE, TEAL, 'band'], i: [GREEN, WHITE, RED, 'band'] }], SASANIAN: [[60, 74, 130], CREAM, RED, 'disc', ['persian', 'persian', 'persian', 'turk'], { i: [GREEN, WHITE, GOLD, 'band'] }], ARMENIANS: [ORNG, CREAM, ORNG, 'band', ['orient', 'orient', 'west', 'turk'], { c: [ORNG, WHITE, RED, 'cross'] }], GEORGIANS: [CRIM, WHITE, RED, 'cross', ['orient', 'byz', 'west', 'cossack'], { a: [BRN, CREAM, RED, 'band'] }],
    FRANKS: [BLUE, WHITE, BLUE, 'stripeV', ['celt', 'norse', 'west', 'gun'], { a: [GREEN, CREAM, GREEN, 'band'], i: [BLUE, WHITE, GOLD, 0] }], BRITONS: [RED, WHITE, RED, 'cross', ['celt', 'norse', 'west', 'gun'], { a: [BLUE, CREAM, BLUE, 'band'], f: [GOLD, CREAM, RED, 'stripeV'], i: [RED, WHITE, RED, 0] }], CELTS: [NAVY, WHITE, NAVY, 'cross', ['celt', 'celt', 'norse', 'boom'], { a: [BLUE, CREAM, BLUE, 0], f: [GREEN, CREAM, GREEN, 'band'] }], GERMANIC: [BLK, WHITE, BLK, 'cross', ['norse', 'norse', 'west', 'gun'], { a: [BRN, CREAM, RED, 'band'], f: [GOLD, CREAM, BLK, 'band'], i: [BLK, WHITE, BLK, 0] }], SAXONS: [GREEN, WHITE, GREEN, 'stripeH', ['norse', 'norse', 'west', 'gun']], BURGUNDIANS: [GOLD, WHITE, RED, 'cross', ['norse', 'norse', 'west', 'gun'], { i: [GOLD, WHITE, BLK, 'band'] }], BOHEMIANS: [RED, WHITE, RED, 'disc', ['norse', 'norse', 'west', 'gun']], SPANISH: [GOLD, WHITE, RED, 'cross', ['celt', 'arab', 'west', 'west']], PORTUGUESE: [GREEN, WHITE, RED, 'cross', ['celt', 'norse', 'west', 'west']],
    VIKINGS: [RED, WHITE, RED, 'stripeV', ['norse', 'norse', 'west', 'gun'], { i: [BLUE, WHITE, GOLD, 0] }], DANES: [CRIM, WHITE, CRIM, 'cross', ['norse', 'norse', 'west', 'gun'], { f: [CRIM, CREAM, CRIM, 'stripeV'], a: [BRN, CREAM, RED, 0] }], VARANGIANS: [BLUE, CREAM, BLUE, 'stripeV', ['norse', 'norse', 'norse', 'gun']], GOTHS: [OCH, CREAM, OCH, 'band', ['norse', 'west', 'west', 'gun']], SLAVIC: [[150, 60, 46], CREAM, RED, 'disc', ['norse', 'norse', 'norse', 'gun'], { i: [GREEN, WHITE, BLUE, 0] }], POLES: [CRIM, WHITE, CRIM, 'bandV', ['norse', 'norse', 'west', 'gun']], LITHUANIANS: [[120, 60, 80], CREAM, RED, 'band', ['norse', 'norse', 'west', 'cossack']], MAGYAR: [GREEN, WHITE, RED, 'stripeH', ['steppe', 'steppe', 'west', 'cossack']], BULGARIANS: [[90, 110, 70], CREAM, GREEN, 'band', ['norse', 'steppe', 'byz', 'cossack']],
    INDIA: [ORNG, CREAM, RED, 'stripeH', ['ind', 'ind', 'ind', 'ind'], { i: [ORNG, WHITE, ORNG, 0] }], MUGHAL: [GREEN, WHITE, GREEN, 'band', ['ind', 'ind', 'turk', 'turk'], { a: [RED, CREAM, RED, 'band'] }], BENGALIS: [TEAL, CREAM, TEAL, 'stripeH', ['ind', 'ind', 'indig', 'indig']], GURJARAS: [RED, CREAM, GOLD, 'disc', ['ind', 'ind', 'indig', 'ind']], PURU: [BLUE, CREAM, BLUE, 'band', ['ind', 'ind', 'indig', 'turk']],
    KHMER: [GOLD, TAN, RED, 'band', ['khmer', 'khmer', 'khmer', 'khmer']], BURMESE: [[190, 60, 44], TAN, RED, 'band', ['sea', 'sea', 'sea', 'sea']], MALAY: [[150, 56, 42], TAN, RED, 'band', ['sea', 'sea', 'sea', 'sea']],
    AFRICA: [GOLD, CREAM, GREEN, 'stripeH', ['afr', 'afr', 'afr', 'afr']], ETHIOPIANS: [GREEN, CREAM, GREEN, 'cross', ['afr', 'afr', 'afr', 'afr'], { a: [BRN, CREAM, RED, 'disc'] }], AMERICA: [TEAL, CREAM, RED, 0, ['native', 'native', 'native', 'native']], MAYANS: [[60, 130, 110], CREAM, RED, 0, ['native', 'native', 'native', 'native']], INCA: [RED, CREAM, RED, 'band', ['andes', 'andes', 'andes', 'andes']], MUISCA: [GOLD, CREAM, GOLD, 0, ['andes', 'andes', 'andes', 'andes']], MAPUCHE: [BLUE, CREAM, BLUE, 0, ['native', 'native', 'native', 'native']], TUPI: [RED, CREAM, GOLD, 0, ['native', 'native', 'native', 'native']],
};
const ROWS = `
#CENTRAL
a华夏|louchuan doujian mengchong zouge|汉武帝平南越、朝鲜都出楼船；楼船居中，艨艟斗舰冲锋，走舸往来
=秦锐士|louchuan doujian mengchong zouge|《华阳国志》：司马错率巴蜀众浮江伐楚，大舶船万艘
f中原|wuya huanglong mengchong haihu|隋造五牙平陈；663 年刘仁轨率水军在白江口焚倭船四百艘
=玄甲军|wuya huanglong mengchong haihu|隋造五牙平陈；663 年刘仁轨率水军在白江口焚倭船四百艘
c中华|songhai haihu duojiang songhai|《宋史·兵志》沿江沿海设水军，海鹘、多桨船都是当时番号
i中国|paochuan paochuan fangchuan paochuan|明末流动作战，渡黄河、汉江靠征集民船架炮
=先秦军团|yuhuang dayi tumao qiaochuan|《越绝书》伍子胥水战法：大翼、小翼、突冒、楼船、桥船各当陆军一种车骑
=轻勇骑|fangchuan fangchuan yangpi fangchuan|元狩二年出陇西入河西，途中必渡黄河；舫船载马，皮筏载人
=岳家军|chechuan haihu duojiang chechuan|1135 年岳飞平洞庭，破杨幺车船，所得大小舟船编入水军
=海贼倭寇军团|wokou wokou kobaya niaochuan|王直等买闽广船改造，双桅大船居中，小早与鸟船抢滩
#WEI
a太行|louchuan doujian zouge fangchuan|曹操在邺作玄武池练水军，南征带舫船运兵；北魏南伐亦大造船
=虎豹骑|louchuan doujian zouge fangchuan|曹操在邺作玄武池练水军，南征带舫船运兵；北魏南伐亦大造船
f河朔|paijian fangchuan mengchong zouge|北齐、后唐沿黄河相争，朱梁曾以艨艟巨舰断德胜渡口
c燕云|duojiang fangchuan fangchuan duojiang|金元之际据守河北、山西，黄河渡兵以舫船
i燕晋|fuchuan fuchuan wugong niaochuan|明军抗倭以大福船为主，蜈蚣船、鸟船轻快在前（《筹海图编》《南船纪》）
=戚家军|fuchuan fuchuan niaochuan duojiang|《明史·戚继光传》精求战舰火器；《纪效新书》水兵用福船、海沧、苍船，大福船居中，小船追剿
#JIANGNAN
a吴越|louchuan doujian mengchong zouge|赤壁用艨艟斗舰数十艘载薪纵火，走舸系后；董袭督五楼船
=北府兵|louchuan doujian mengchong zouge|东晋沿用孙吴江淮水军船式：楼船居中，斗舰、艨艟、走舸往来
f江淮|paijian doujian mengchong zouge|侯瑱芜湖之战“施拍纵火”；吴越水师狼山江以火油焚吴船
c江南|chechuan tiebi duojiang songhai|虞允文采石矶用海鳅船踏车冲阵；池州造铁壁铧嘴船
i两江|shuiju paochuan niaochuan shuiju|郑成功水师以水艍、大熕船为主力；太平军长江水营用炮船
#BASHU
a巴蜀|louchuan doujian mengchong fangchuan|刘备顺江伐吴、王濬在蜀造大船，都从三峡而下
f剑南|paijian erhai mengchong zouge|前后蜀在夔州设战舰扼峡口；南诏以舟师守洱海
c川峡|erhai erhai muzhou niupi|大理据洱海；大渡河、金沙江用独木舟与皮船渡
i四川|paochuan paochuan niupi muzhou|1646 年张献忠江口沉船，出水兵器银锭无数；山地用皮船
#HUGUANG
a荆楚|louchuan doujian mengchong fangchuan|周瑜传：刘表治水军，艨艟斗舰乃以千数；楚、南越都有楼船舟师
f荆湘|paijian doujian haihu zouge|南汉设巨舰指挥使练水军；马楚、闽国各有舟师
c湘楚|chenhan chechuan duojiang fangchuan|陈友谅治楼船数百艘，饰丹漆、裹铁皮；杨幺车船称雄洞庭
i湖广|guangchuan paochuan niaochuan muzhou|李定国攻新会水陆并进；湖湘民船架炮；苗疆溪河用独木舟
#HEXI
a凉州|yangpi yangpi niupi fangchuan|《后汉书·邓训传》缝革为船置箄上渡河击羌
f河西|yangpi yangpi niupi yangpi|黄河上游历来以皮筏渡兵，不靠木船
c大夏|yangpi yangpi niupi fangchuan|《宋史·夏国传》西夏正军人人备浑脱，渡河即用
=铁鹞子|yangpi yangpi niupi fangchuan|《宋史·夏国传》西夏正军人人备浑脱，渡河即用
i陕甘|yangpi yangpi niupi yangpi|黄河上游羊皮筏、牛皮筏用到近代
#NORTHEAST
a肃慎|muzhou muzhou huapi logboat|《三国志》挹娄：其国便乘船寇盗，邻国患之
f渤海|sillaship muzhou huapi toi|732 年渤海遣张文休渡海攻登州；黑水靺鞨行桦皮船
c女真|songhai jinhai toi jinhai|1019 年刀伊五十余船寇对马、博多；1161 年金于通州造海船南征
=铁浮屠|songhai jinhai toi jinhai|1019 年刀伊五十余船寇对马、博多；1161 年金于通州造海船南征
i八旗|ganzeng ganzeng amurship huapi|康熙平台湾用赶缯船；雅克萨之战用黑龙江水师船
#KOREA
a高句丽|sillaship haniwa logboat haniwa|好太王碑记 396 年亲率水军攻百济；伽倻船形陶器出土
f新罗|sillaship sillaship haniwa sillaship|新罗设船府署；676 年伎伐浦大小二十二战破唐军
c高丽|gwaseon gwaseon toi yuanhai|戈船船面植铁角冲撞；1380 年镇浦用火炮焚倭船；元时代造征日船
i朝鲜|panokseon panokseon geobukseon panokseon|壬辰海战主力是板屋船，龟船突入敌阵当前锋
#JAPAN
a大和|haniwa haniwa logboat haniwa|船形埴轮与大阪高廻出土船材
f平安|kentoshi haniwa haniwa genpei|658 年阿倍比罗夫率船师百八十艘北征；坛之浦前后用兵船
c幕府|sekibune genpei kobaya wokou|南北朝、战国之初濑户内水军以关船、小早为主
i武家|atake sekibune kobaya sekibune|石山合战木津川口：安宅船居中，关船接战，小早投焙烙
#VIETNAMESE
a交趾|dongson dongson logboat dongson|铜鼓船纹：羽人划长舟，船中立台射箭
f瞿越|daiviet daiviet logboat daiviet|938 年吴权在白藤江以小舟诱敌、木桩破南汉水军
c红河|gulou daiviet daiviet gulou|1288 年陈军在白藤江破元；胡朝造铁钉古楼船备北寇
i安南|frigate daiviet daiviet guangchuan|阮福映 1790 年起仿造西式三桅战船；西山军以大炮船称雄
#MONGOL
a匈奴|niupi kelek kelek niupi|《后汉书·南匈奴传》：遣二千骑作马革船，欲度迎南部叛者
f突厥|kelek kelek niupi logboat|草原诸部渡大河，充气皮囊缚木为筏，马泅水随行
c蒙古|yuanhai kelek kelek yuanhai|刘整建议造船五千艘练水军七万；草原本部渡河用皮囊筏
=怯薛军|kelek kelek niupi kelek|成吉思汗时蒙古没有水师，草原诸河渡兵用皮囊筏与牛皮船
i蒙古|kelek kelek niupi kelek|额尔齐斯、伊犁诸河渡兵仍用皮囊与牛皮船
#XIANBEI
a漠南游牧|fangchuan kelek niupi fangchuan|慕容燕、拓跋诸部南下渡河征舫船，本部用皮筏
f漠南|liaolou liaolou kelek fangchuan|《辽史》重熙十七年成楼船百三十艘，上置兵、下立马，渡黄河征西夏
=皮室军|liaolou liaolou kelek fangchuan|《辽史》重熙十七年成楼船百三十艘，上置兵、下立马，渡黄河征西夏
c漠南蒙古|yuanhai yuanhai duojiang songhai|元军征日、征占城、征爪哇都是海船；乌马儿统水军入安南
i察哈尔|kelek kelek niupi fangchuan|黄河套内冬走冰、夏用皮筏渡
#TIBET
a发羌|niupi niupi yangpi niupi|河湟羌人以皮船渡黄河上游
f吐蕃|matou niupi niupi yangpi|吐蕃据金沙江、黄河源，牛皮船与木船并用
c萨迦|matou niupi niupi matou|雅鲁藏布江官渡：方形木船立马头，散渡用牛皮船
i卫藏|matou niupi niupi matou|清代两征金川军报屡见番人皮船；江边官渡用马头木船
#WESTERN
a西域|logboat logboat kelek niupi|塔里木河、罗布泊以胡杨凿独木舟，墓地出土船棺
f安西|logboat kelek kelek niupi|绿洲守军渡塔里木河用独木舟、皮囊
c蒙兀儿|pram logboat kelek niupi|叶尔羌河、伊犁河渡口用平底渡船
i叶尔羌|pram logboat kelek niupi|罗布人的“卡盆”胡杨独木舟沿用到近代
#CENTRAL_ASIA
a粟特|pram kelek kelek logboat|《史记·大宛列传》安息临妫水，商贾用车及船；亚历山大在此以皮囊渡兵
f图兰|pram kelek kelek logboat|阿姆河渡口平底船载人马，散兵抱皮囊泅渡
c河中|khujand khujand kelek pram|1220 年帖木儿灭里以十二艘毡篷战船沿锡尔河突围
i突厥斯坦|galiot pram kelek pram|克里米亚汗国随奥斯曼舰队行动；阿姆河仍用平底渡船
#HUNS
a匈人|logboat logboat kelek pram|普里斯库斯记渡多瑙河乘独木舟，并有车载筏具
f潘诺尼亚|logboat logboat kelek pram|626 年阿瓦尔围君士坦丁堡，斯拉夫人独木舟入金角湾
#CUMAN
a黑海|camara logboat kelek logboat|黑海沿岸蛮族乘拱篷窄舷船出掠（斯特拉波、塔西佗）
f可萨|logboat logboat kelek pram|马苏第明言可萨王没有舰队；伏尔加河用独木舟和渡船
c库曼|strug logboat kelek logboat|草原骑兵渡第聂伯、顿河征河船；伏尔加保加尔有斯特鲁格
i哥萨克|chaika chaika chaika strug|扎波罗热人乘海鸥船下黑海，袭锡诺普、君士坦丁堡近郊
#ROMA
a罗马|quinquereme corvus liburna liburna|米莱、埃克诺穆斯用乌鸦吊桥；亚克兴以后转用利布尔尼快船
f拉丁姆|dromon chelandion chelandion pram|849 年奥斯提亚海战，教皇联合那不勒斯诸城船队
c罗马教廷|galea galea balinger nef|教廷 1457 年遣斯卡兰波舰队入爱琴海
i意大利|lantern wargalley galiot galleass|科隆纳 1571 年率教廷桨帆船参加勒班陀
#ATHENIANS
a雅典|trireme trireme penteconter trireme|萨拉米斯约两百艘三列桨战船；五十桨船哨探传令
c雅典公国|galea galea balinger nef|法兰克人占希腊后沿海用西地中海桨帆船
i希腊轻骑|brig brig mistiko mistiko|独立战争靠伊兹拉、斯佩察、普萨拉三岛武装双桅船
#SPARTANS
a斯巴达|trireme trireme penteconter trireme|来山得在羊河夺雅典舰一百七十艘
c摩里亚|galea galea galiot nef|米斯特拉君主国沿海用拜占庭晚期桨帆船
i曼尼|mistiko mistiko galiot brig|马尼人小船出没海岬，以劫掠闻名
#GREECE
a赫拉斯|quinquereme trireme penteconter lembos|帕加马、罗得一系以五桨座舰为旗舰；伊巴密浓达为底比斯造百舰
c伊庇鲁斯|galea galea galea nef|伊庇鲁斯君主国据科孚、阿尔塔沿岸
i希腊国民|brig mistiko brig mistiko|1821 年起义的海上主力：武装双桅船与火船
#MACEDONIAN
a马其顿|polyreme quinquereme trireme lembos|德米特里 306 年塞浦路斯萨拉米斯之战；尼阿库斯沿印度河出海
c瓦尔达尔|nef galea galea nef|第四次十字军分得塞萨洛尼基，用十字军圆船与桨帆船
#THRACIAN
a色雷斯|penteconter lembos lembos logboat|女王图塔的伊利里亚人以伦博斯船横行亚得里亚海
#BYZANTINE
a博斯普鲁斯|trireme penteconter camara lembos|尼姆费翁壁画画有“伊西斯”号战船；沿岸部族用卡玛拉
f罗曼尼亚|dromon dromon chelandion chelandion|希腊火破阿拉伯围城（678、718），941 年焚罗斯船队
c拜占庭|dromon galea chelandion nef|科穆宁复兴舰队，晚期改用西式桨帆船
#LATIN
a意大利亚|trireme penteconter penteconter bireme|伊特鲁里亚人在阿拉利亚、库迈海战用撞角桨船
f伦巴第|dromon chelandion chelandion pram|早期威尼斯船队依拜占庭样式；波河用平底船
c意大利雇兵|galea galea nef carrack|梅洛里亚、基奥贾之战都是桨帆船；热那亚以卡拉克大船闻名
i意大利皇家|lantern wargalley galleass galiot|勒班陀：六艘加莱赛列在阵前，桨帆船随后
#SICILIANS
a叙拉古|quinquereme trireme penteconter trireme|狄奥尼修斯首造五桨座舰；前 413 年大港困歼雅典舰队
f埃米尔|shini harraqa harraqa shini|卡尔比德舰队 965 年海峡之战烧拜占庭船
c诺曼|galea galea chelandion nef|诺曼人渡海峡取巴勒莫；劳里亚的加泰罗尼亚西西里舰队
i西西里|frigate brig xebec galiot|两西西里王国海军的巡航舰，沿岸用泽贝克
#BERBER
a迦太基|quinquereme quinquereme phoenician bireme|马尔萨拉沉船证实迦太基按编号批量造船
f柏柏尔|shini shini harraqa harraqa|突尼斯造船厂为北非舰队之本
c摩尔|shini shini harraqa nef|穆瓦希德在塞维利亚、休达设船厂，被誉为地中海最强舰队
i巴巴里|wargalley galiot galiot xebec|萨累、阿尔及尔海盗用加里奥特，后改泽贝克
#ORIE
a近东|phoenician bireme nileship kelek|辛那赫里布渡海攻埃兰用腓尼基船；尼科二世命腓尼基人绕非洲
f哈里发|shini shini harraqa sewn|桅杆之战（655）胜拜占庭；波斯湾用缝合船
c撒拉森|shini shini harraqa nef|萨拉丁重建埃及舰队，攻泰尔、援阿克
i阿拉伯|omani omani mtepe sewn|雅鲁比王朝大帆船逐葡人；斯瓦希里海岸用缝合船
#EGYPT
a埃及|nileship nileship nileship logboat|拉美西斯三世在尼罗河口以帆桨战船大破海上民族（麦地那哈布浮雕）；河上另有纸草船、独木舟
#BABYLON
a巴比伦|bireme bireme kelek quffa|辛那赫里布募腓尼基船匠在两河造战船，渡海攻埃兰；河上用皮筏与圆皮船
#TURKS
a安纳托利亚|bireme penteconter penteconter logboat|《伊利亚特》船表多为五十桨船；赫梯末王在塞浦路斯外海作战
f卡帕多细亚铁甲|kelek kelek logboat kelek|内陆部族渡克泽尔河、幼发拉底河用皮囊筏
c鲁姆塞尔柱|shini galea harraqa shini|塞尔柱在阿拉尼亚建船厂；奥斯曼 1453 年拖船入金角湾
i斯帕希|lantern wargalley galiot xebec|普雷韦扎（1538）巴巴罗萨以少胜多，全是桨帆船
=帝国时代苏丹亲兵军团|lantern wargalley wargalley galiot|苏莱曼征罗得、马耳他，亲兵乘桨帆船登陆
#PERSIAN
a法尔斯|phoenician phoenician bireme trireme|薛西斯舰队由腓尼基、埃及、爱奥尼亚各城提供（希罗多德卷七）
f德莱木|sewn harraqa sewn kelek|白益王朝在底格里斯河与波斯湾都有船队
c法尔斯|sewn sewn kelek sewn|忽鲁谟斯以缝合船往来印度，马可波罗亲见
i法尔斯|omani gallivat sewn omani|赞德王朝在布什尔设船队，用加利瓦特与沿海大帆船
#SASANIAN
a波斯|sewn sewn kelek quffa|萨珊约 570 年以八船渡海取也门；两河用皮筏圆船
f霍拉桑|pram kelek kelek pram|阿姆河上平底船与皮囊筏
c阿塞拜疆|galea sewn kelek quffa|1290 年阿鲁浑召热那亚人在巴格达造桨帆船，欲断红海商路
i伊斯法罕|omani sewn sewn kelek|1622 年萨法维借英船之力夺霍尔木兹，自备沿海帆船运兵
#ARMENIANS
a大亚美尼亚|lembos quffa kelek quffa|希罗多德 1.194 亚美尼亚圆皮船；提格兰据奇里乞亚海岸
f巴格拉图尼|logboat logboat kelek quffa|921 年阿硕特二世自塞凡岛率十余舟射退阿拉伯军
c奇里乞亚|galea galea galea nef|阿亚斯港通威尼斯、热那亚，船即西式
i亚美尼亚|quffa kelek kelek quffa|阿拉斯河、沃罗坦河山地渡具
#GEORGIANS
a高加索伊比利亚|camara camara logboat kelek|科尔基斯海岸以卡玛拉船出掠（斯特拉波 11.2）
f巴格拉特铁骑|chelandion logboat logboat kelek|阿布哈兹王国沿海受拜占庭船制
c格鲁吉亚|galea logboat logboat kelek|1204 年塔玛尔出兵助建特拉布宗，黑海东岸行船
i高加索|galiot logboat kelek logboat|明格列利亚、古里亚人驾小船出没黑海东岸
#FRANKS
a高卢|veneti veneti currach logboat|前 56 年维涅蒂以二百二十艘橡木帆船战恺撒舰队
f法兰克|nydam nydam pram logboat|查理曼在莱茵、塞纳各河口造船防维京
c法兰西骑士|nef galea balinger cog|圣路易东征订造大船；鲁昂桨帆船厂；斯吕斯海战用柯克
i法兰西|liner frigate wargalley frigate|图维尔比奇角之战；马赛桨帆船队保留到 1748 年
#BRITONS
a布立吞|veneti currach logboat currach|恺撒记维涅蒂向不列颠求援；沿岸用蒙皮舟
f盎格鲁撒克逊|longship longship nydam nydam|阿尔弗雷德 896 年造六十桨长船抗丹麦人；萨顿胡船葬
c英格兰|cog cog balinger cinque|斯吕斯（1340）爱德华三世旗舰即柯克船“托马斯”号
i大不列颠|liner frigate racebuilt pinnace|德雷克的低舷盖伦开头，到基伯龙湾战列舰定型
#CELTS
a皮克特|veneti currach currach logboat|凯尔特沿海的橡木帆船与蒙皮舟；阿基坦、坎塔布里同俗
f爱尔兰|longship currach currach logboat|达尔里阿达按户出船（《阿尔巴人史》）；布赖恩博鲁以船队溯香农河
c盖尔|birlinn birlinn currach cog|群岛领主的比尔林船；1156 年索默莱德夜战夺群岛
i苏格兰高地|carrack birlinn birlinn pinnace|1511 年詹姆斯四世造“大迈克尔”号；西海岸仍用比尔林
#GERMANIC
a日耳曼尼亚|liburna logboat logboat hjortspring|70 年西维利斯在默兹河口列缴获的罗马双列桨船与小舟（塔西佗《历史》5.23）
f东法兰克|pram pram logboat logboat|多瑙河上游平底船运粮渡兵
c条顿骑士|hulk cog cog pram|1398 年条顿骑士团以八十余船取哥得兰岛
i普鲁士帝国|liner frigate pinnace sajka|大选帝侯 1675 年起租造舰队；荷兰战列舰；多瑙河用沙伊卡
#SAXONS
a撒克逊|nydam nydam logboat nydam|撒克逊人乘桨船袭高卢、不列颠海岸（西多尼乌斯书信）
f奥斯特法伦|nydam pram logboat pram|易北、威悉河船；沿海仍用旧式桨船
c易北河|hulk cog balinger cog|1401 年汉萨船队在黑尔戈兰擒粮食兄弟会首领施特贝克
i萨克森|pram pram pram logboat|1547 年米尔贝格之战，两军争的就是易北河舟桥
#BURGUNDIANS
a萨波迪亚|pram pram logboat logboat|日内瓦湖、罗讷河沿罗马旧制用平底船
f勃艮第|pram pram logboat logboat|罗讷、索恩河船
c尼德兰|carrack hulk balinger cog|好人腓力在斯鲁伊斯造舰，1444 年遣桨帆船援罗得
i弗兰德斯|frigate brig pinnace pram|敦刻尔克、奥斯坦德私掠船传统；斯海尔德河平底船
#BOHEMIANS
a马科曼尼|pram logboat logboat pram|马科曼尼战争中蛮族以独木舟渡多瑙河
f波希米亚|pram logboat logboat pram|伏尔塔瓦、摩拉瓦河船；米库尔奇采出土独木舟
c胡斯|pram pram logboat pram|伏尔塔瓦、易北河平底船运兵运炮
i波希米亚雇佣|pram pram logboat sajka|曼斯菲尔德 1626 年争德绍易北河桥头
#SPANISH
a凯尔特伊比利亚|currach logboat currach pram|斯特拉波记伊比利亚北岸人乘皮船，后来用独木舟
f摩尔游骑|chelandion chelandion logboat pram|加泰罗尼亚伯国沿海船队初起；杜罗河用渡船
c卡斯蒂利亚|nef galea galea cog|1248 年博尼法斯以大船撞断塞维利亚铁索；1372 年拉罗谢尔胜英
i西班牙方阵|galleon galleon wargalley pinnace|勒班陀、无敌舰队的主力：盖伦与桨帆船
=帝国时代西班牙征服军团|carrack caravel galiot caravel|皮萨罗沿太平洋岸行船；科尔特斯在特斯科科湖造十三艘桨帆船
#PORTUGUESE
a卢西塔尼亚|currach currach logboat logboat|斯特拉波 3.3：卢西塔尼亚人先用皮船，后有独木舟
f苏维汇铁骑|currach logboat currach logboat|加利西亚沿岸旧俗
c葡萄牙王国|nef galea caravel cog|1180 年富阿斯海战；15 世纪卡拉维尔探航非洲
i葡萄牙|galleon carrack caravel galiot|印度航线靠卡拉克大船，“圣若昂”号大盖伦为旗舰
=帝国时代葡萄牙风琴军团|carrack carrack caravel wargalley|1509 年第乌、1511 年马六甲，卡拉克侧舷炮破敌
#VIKINGS
a北欧日耳曼|nydam hjortspring logboat nydam|塔西佗《日耳曼尼亚》44：斯维阿人船两头都有船首，不用帆
f维京|drakkar longship longship longship|斯沃尔德（1000）长蛇号；斯坦福桥前哈拉尔率三百船入英
c北欧|cog cog longship cog|比尔格雅尔征芬兰；波罗的海改用柯克，义务兵役仍出长船
i达拉纳长矛|vasa vasa pinnace galleon|古斯塔夫二世造瓦萨号等王家大舰
#DANES
a日德兰|hjortspring hjortspring logboat hjortspring|约特斯普林战舟即出自日德兰旁的阿尔斯岛
f丹人|drakkar longship longship nydam|罗斯基勒峡湾出土战船；古思伦随大军船队入英
c卡尔马|drakkar cog longship cog|阿布萨隆 1184 年在吕根外海大破波美拉尼亚船队
i丹麦皇家|vasa galleon pinnace galleon|克里斯蒂安四世“三王冠”号、“三位一体”号
#VARANGIANS
f瓦良格|longship rusboat rusboat logboat|斯维亚托斯拉夫顺第聂伯下多瑙，971 年被希腊火船困于锡利斯特拉
c诺夫哥罗德|ushkuy ushkuy ushkuy strug|河盗乌什库伊尼基下伏尔加劫城
#GOTHS
a哥特|camara camara logboat nydam|255 到 269 年哥特人借博斯普鲁斯船入黑海、爱琴海
f阿斯图里亚斯|dromon liburna chelandion logboat|汪达尔 468 年以火船焚罗马舰队；狄奥多里克 526 年下令造德罗蒙千艘
#SLAVIC
a安特|logboat logboat camara logboat|斯拉夫独木舟队 6 世纪起入黑海
f基辅罗斯|rusboat rusboat logboat logboat|907、941、944 年罗斯船队三向君士坦丁堡
c博亚尔|strug strug ushkuy strug|诸公沿伏尔加、奥卡行军
i俄罗斯|liner frigate ladya strug|1714 年甘古特桨帆船胜瑞典；1790 年伊兹梅尔由河上攻城
#POLES
a卢吉|logboat logboat pram logboat|维斯瓦河独木舟
f波兰尼|logboat logboat pram longship|沃林、科沃布热格沿海用北欧式长船
c波兰王国|longship longship logboat cog|1135 年文德人以数百船袭孔海拉，每船四十四人二马
i波兰立陶宛|galleon pinnace pinnace pram|1627 年奥利瓦海战，旗舰“圣乔治”号盖伦
#LITHUANIANS
f立陶宛部族|longship logboat logboat pram|库尔兰人出海劫丹麦、瑞典；涅曼河用独木舟
c立陶宛大公国|strug strug logboat pram|第聂伯、涅曼水路运兵
i立陶宛|strug chaika chaika pram|达什克维奇 1523 年袭奥恰科夫；第聂伯哥萨克驾小船出海由此而起
#MAGYAR
f马扎尔|logboat logboat kelek pram|渡多瑙、蒂萨河；草原旧俗以皮囊渡河
c匈牙利王国|sajka sajka sajka pram|1456 年匈雅提以二百船冲断贝尔格莱德江上锁链
i骠骑先锋|sajka sajka logboat pram|多瑙河沙伊卡船队与奥斯曼相持
#BULGARIANS
f保加利亚|chelandion logboat logboat pram|812 年克鲁姆取墨森布里亚，得希腊火虹吸管三十六具
c默西亚|galea sajka logboat pram|多布罗蒂察 14 世纪拥有桨帆船队，与热那亚争黑海
i里拉|mistiko sajka sajka pram|多瑙河两岸往来的小船；黑海沿岸用双桅快船
#INDIA
a泰米尔|kalam sangara sangara kalam|《厄立特里亚航海记》记泰米尔海岸并舟大船
f卡韦里|kalam kalam sangara gangaboat|僧伽罗与朱罗、帕拉瓦跨海往来
c德干|kalam kalam sewn kalam|1025 年罗贞陀罗渡海攻三佛齐
i科罗曼德尔|ghurab ghurab gallivat gallivat|马拉塔水师：古拉布打头炮，加利瓦特靠帮
#MUGHAL
a摩揭陀|gangaboat gangaboat logboat indusboat|孔雀王朝有舟师之院（麦加斯梯尼、《政事论》）
f多阿布|gangaboat gangaboat logboat gangaboat|戒日王沿恒河行幸，船队相随（《大唐西域记》）
c德里|gangaboat indusboat kelek indusboat|德里军渡印度河、恒河征集河船
i印度斯坦|nawara nawara gallivat ghurab|阿克巴设船务衙门；西迪家族为莫卧儿水师提督
#BENGALIS
a高陀|gangaboat gangaboat logboat gangaboat|迦梨陀娑记孟加拉人以舟师迎战
f文迦|gangaboat gangaboat logboat kalam|波罗王朝达磨波罗铜板诏书记恒河战船云集
c孟加拉|nawara nawara logboat gangaboat|孟加拉水网，苏丹以水军拒德里
i恒河|nawara nawara logboat nawara|1671 年萨莱加特水战，拉其特以小船队败莫卧儿大船
#GURJARAS
a萨卡|kalam gangaboat sewn gangaboat|婆卢羯车港引水船队（《航海记》44 节）；萨塔瓦哈那币铸双桅船
f古贾拉铁骑|kalam sewn sewn indusboat|古吉拉特、信德沿海的缝合船
c古吉拉特|kalam galiot sewn sewn|1508 年朱尔之战，马利克阿亚兹以桨船助埃及舰队
i古吉拉特|ghurab ghurab gallivat gallivat|康坎、坎贝湾水师通用古拉布与加利瓦特
#PURU
a旁遮普|indusboat indusboat logboat kelek|亚历山大在杰赫勒姆河造船、以皮囊夜渡
f犍陀罗|indusboat kelek kelek indusboat|喀布尔河、印度河用皮囊筏
c五河|indusboat indusboat kelek indusboat|1027 年前后马哈茂德以带铁刺的船队在印度河战贾特人
i旁遮普|indusboat indusboat kelek logboat|锡克王国在阿托克设舟桥
#KHMER
a扶南|phunan phunan logboat cham|范蔓治大船，攻屈都昆等十余国（《梁书》）
f高棉|khmer khmer phunan khmer|洞里萨湖与湄公河长舟
c吴哥|khmer khmer cham khmer|1177 年占婆溯河破吴哥，1181 年阇耶跋摩七世水战复国
i湄公|siam siam siam siam|纳黎萱、郑信都以战舟溯湄南河作战
#BURMESE
a骠人|phunan logboat logboat muzhou|伊洛瓦底江独木大舟
f伊洛瓦底|burma phunan logboat burma|孟人、骠人沿江行舟
c伊洛瓦底|burma burma logboat jong|汉达瓦底通海，勃固船厂造大船
i缅甸|burma burma burma burma|1824 年英军所见缅甸战舟，金首、桨手五六十
#MALAY
a巽他|borobudur borobudur logboat borobudur|塔鲁玛、萨拉卡那加拉临海，船式据婆罗浮屠浮雕上推
f三佛齐|borobudur borobudur waa karakoa|683 年克杜坎布吉铭文记率舟兵二万；拉帕努伊用双体舟
c爪哇|jong lancaran karakoa waa|满者伯夷以大船载兵；汤加、苏禄各用双体舟、舷外架战船
i海峡|lancaran karakoa waa karakoa|米沙鄢卡拉科阿；卡美哈梅哈以双体舟统一夏威夷
#AFRICA
a瓦加杜|niger logboat logboat niger|杜富纳独木舟距今约八千年，西非用整木舟极早
f加纳|niger niger logboat niger|尼日尔、塞内加尔河渡兵运盐
c马里|niger niger logboat niger|曼萨之前王遣船出大西洋（欧麦里）
i桑海|niger niger niger niger|桑尼阿里以四百舟围杰内；设水军统领希科伊
#ETHIOPIANS
a提格雷|sewn nileship tankwa sewn|阿杜利斯港通罗马、印度；库施沿尼罗河行船
f阿比西尼亚|sewn sewn tankwa sewn|525 年加勒布以约七十船渡红海征希木叶尔
c埃塞俄比亚|sewn tankwa tankwa sewn|塔纳湖岛修道院靠纸莎草船往来
i阿姆哈拉|tankwa tankwa tankwa sewn|皇帝渡塔纳湖征岛民用纸莎草船
#AMERICA
a特奥蒂瓦坎|mayasea logboat logboat logboat|特斯科科湖独木舟；远征玛雅走墨西哥湾沿岸
f托尔特克|mayasea chimal chimal logboat|奇琴伊察武士庙壁画：武士乘舟攻海边村落
c阿兹特克|chimal chimal chimal logboat|1521 年围城，盾护独木舟在堤道边与西班牙桨帆船死战
i特诺奇|elmbark elmbark elmbark pram|1777 年前后布兰特随英军走安大略湖，树皮舟与平底船同行
=城堡时代易洛魁军团|elmbark elmbark elmbark elmbark|易洛魁人用榆皮大舟，一舟可载十八到三十人
#MAYANS
a佩滕|mayasea mayasea logboat logboat|蒂卡尔骨刻画神乘独木舟；乌苏马辛塔河航运
f尤卡坦|mayasea mayasea logboat mayasea|塞里托斯岛是奇琴伊察的海港
c玛雅潘|mayasea mayasea chimal logboat|1502 年哥伦布遇玛雅大舟；1517 年尚波通舟兵围西班牙人
i玛雅|mayasea logboat logboat mayasea|1697 年伊察人以舟队迎战西班牙人于佩滕伊察湖
#INCA
f奇穆|balsaraft totora totora balsaraft|昌昌浮雕满是芦苇船与海鸟
c印加|balsaraft balsaraft totora totora|瓦伊纳卡帕克乘巴尔萨筏攻普纳岛
i塔万廷|totora totora totora balsaraft|1781 年卡塔里起义围拉巴斯，的的喀喀湖用图托拉船
#MUISCA
c穆伊斯卡|totora logboat logboat totora|瓜塔维塔湖灯芯草筏，即“黄金国”金筏所铸
i格查武士|totora logboat logboat logboat|马格达莱纳河独木舟队截击西班牙人
#MAPUCHE
i阿劳卡尼亚|dalca logboat logboat dalca|比奥比奥河用独木舟“万波”，南方海湾用缝板舟
=帝国时代安第斯游击军团|dalca logboat dalca logboat|劳塔罗渡比奥比奥河袭康塞普西翁
#TUPI
i塔莫约|igara igara igara logboat|塔莫约同盟以独木舟队与葡人战于瓜纳巴拉湾（1567）
=帝国时代图皮军团|igara igara igara igara|施塔登亲见图皮人三十八舟出征，每舟十八人上下
`;
export const FLEETS = {}, CULTURE_OF = {};
{ let cu = ''; for (const l of ROWS.trim().split('\n')) { if (l[0] === '#') { cu = l.slice(1); continue; } const [k, s, why] = l.split('|'), star = k[0] === '=', name = star ? k.slice(1) : AGE[k[0]] + k.slice(1) + '军团', age = star ? (/^城堡/.test(name) ? 'c' : /^帝国/.test(name) ? 'i' : { 先秦军团: 'a', 岳家军: 'c', 轻勇骑: 'a', 虎豹骑: 'a', 北府兵: 'a', 玄甲军: 'f', 怯薛军: 'c', 铁浮屠: 'c', 铁鹞子: 'c', 皮室军: 'f', 秦锐士: 'a', 戚家军: 'i', 海贼倭寇军团: 'i' }[name]) : k[0], [flag, main, front, back] = s.split(' '); if (FLEETS[name]) throw new Error('重名 ' + name); FLEETS[name] = { culture: cu, age, flag, main, front, back, why }; } }
/** 某支军团的涂装与穿着 */
export function liveryOf(name) { const f = FLEETS[name], [t, s, s2, p, m, by] = LIV[name === '海贼倭寇军团' ? 'JAPAN' : f.culture], [T, S, S2, P] = by?.[f.age] ?? [t, s, s2, p], men = MEN[m['afci'.indexOf(f.age)]]; return { liv: { TRIM: T, SAIL: S, SAIL2: S2, PAT: P }, men: { sh: null, hat: null, leg: undefined, skin: undefined, ...men, rc: men.rc ?? (men.skin ? men.skin.map(v => v * .95) : [176, 134, 100]) } }; }
