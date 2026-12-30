import { eventGeneralById } from './chronicle/EventGenerals';
/**
 * 武将生卒年表（generalId → { 生年 birth, 卒年 death[, 登场年 debut] }）。
 * 登场年默认 = 生年 + 20（20 岁登场），由 `getGeneralDebutYear` 推算，不重复存。
 *
 * 🔴 [2026-10-15 主人定] 每位武将记录三项年份：生年、卒年、登场年（= 生年 + 20）。
 *
 * 🔴 [2026-10-16 修两个口径坑，改这张表/登场闸门前必读]
 *  · **无 0 年**：生年 + 20 若跨到公元 0 年（生年恰为 -20），登场年顺延到**公元 1 年**
 *    （前 20 年 + 20 = 0 年不存在）。统一由 `debutYearOf()` 算，别处不许再写 `birth + 20`。
 *  · **20 岁前卒的**（生年 + 20 晚于卒年，如贞德卒时 19 岁）：登场年以**卒年兜底**，
 *    保证任何收录武将至少有一年可登场；但真要让他/她演成名那几年，就在条目里写 `debut`。
 *  · 例外登场年**只写在 `debut` 字段**（20 岁前就已成名的个例，如贞德 1429 解奥尔良之围），
 *    写了以它为准——不重复存生年+20 能算出来的值。
 *
 * ── 标注口径（改这张表前必读，口径不一致数据就废了）──
 *  · 公元后用**正数**：公元 155 年 = 155；公元前用**负数**：前 356 年 = -356。没有 0 年。
 *  · 本表要覆盖**全部在册武将**（剧本期登场闸门靠它），所以考据查不到确切生卒年的也补了估算值：
 *    这类行一律打 `kaoju: '推定'`；考据有值但与本表取值不同（另一种说法）打 `kaoju: '异说'`。
 *    ⚠ 带标记的行＝**数值不可当真**；要拍板请对照 `docs/武将生卒年-全表考据完成版.csv`
 *    与 `docs/武将生卒年-游戏表与考据差异清单.csv` 逐条定。未打标的行 = 与考据完成版一致。
 *  · 生卒年有争议的，取**正史通行值**，直接写数、**不写「约」字**（主人定）。
 *  · 与 GENERAL_CENTURIES（成名世纪）口径区分：本表是**生年/卒年**，不是成名年。
 *
 * 校验：登场年统一走 debutYearOf()（跳过不存在的 0 年、不晚于卒年）；
 *      kaoju 标记 **709** 条（推定 558 ／ 异说 151，2026-10-16 比对考据完成版所得）。
 */

export interface GeneralLifeYears {
    /** 生年（公元年正数、公元前负数） */
    birth: number;
    /** 卒年（公元年正数、公元前负数） */
    death: number;
    /**
     * 登场年（**只给例外**，默认不写＝按「生年 + 20」推算）。
     * 用于 20 岁前就已成名的武将（如贞德 1429 年解奥尔良之围时 17 岁、19 岁卒）；
     * 写了则以它为准，不再看生年 + 20。
     */
    debut?: number;
    /**
     * 与考据完成版（`docs/武将生卒年-全表考据完成版.csv`）的对齐标记，**只写对不上的条目**：
     *  · `'推定'` = 考据判生年/卒年无载（无载／仅活跃年代／传说／缺项），本行数值是**补的估算值**
     *               —— 剧本出场窗口不可当真（逐条见 `docs/武将生卒年-游戏表与考据差异清单.csv`）；
     *  · `'异说'` = 考据两项都有值，但与本行取值不同（另一种说法），需要时按考据或另说裁定。
     * 不写 = 与考据完成版一致。
     */
    kaoju?: '推定' | '异说';
}

/** generalId → 生卒年。键顺序：按生年从古到今。 */
export const GENERAL_LIFE_YEARS: Record<string, GeneralLifeYears> = {
    buni_hanno: { birth: -275, death: -201, kaoju: '推定' },  // 汉诺 https://www.livius.org/articles/person/hanno-4-the-great/
    manzheboyi_gitarja: { birth: 1308, death: 1372, kaoju: '推定' },  // 吉塔尔贾，生于1309年前，卒年据印尼历史教材 https://api.pintar.pdk.jatengprov.go.id/storage/uploads/users/kontributor_bptikp/materi/SMA_BSE/kelas11bhs_sej_sh.pdf#page=54
    manzheboyi_mpu_nala: { birth: 1310, death: 1365, kaoju: '推定' },  // 纳拉 https://www.tnial.mil.id/assets/majalah/PDF-20200129-162724.pdf#page=14
    seleisi_rhoemetalces_ii: { birth: -10, death: 38, kaoju: '推定' },  // 罗伊梅塔尔克斯二世 https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Tacitus/Annals/3B%2A.html
    yuchi_xiumoba: { birth: 32, death: 60, kaoju: '推定' },  // 休莫霸 https://ctext.org/text.pl?if=gb&node=77759&show=parallel
    sengjialuo_valagamba: { birth: -135, death: -77, kaoju: '推定' },  // 瓦拉甘巴 https://www.dhammajata.org/pdf/Sharing_History_Story-Of-SriLanka.pdf#page=127
    sengjialuo_sena_i: { birth: 805, death: 853, kaoju: '推定' },  // 犀那一世 https://e-thaksalawa.moe.gov.lk/lcms/pluginfile.php/44231/mod_resource/content/2/2.pdf#page=2
    xiongren_ruga: { birth: 380, death: 434, kaoju: '推定' },  // 鲁加 https://pahar.in/pahar/Books%20and%20Articles/Central%20Asia/1990%20The%20Cambridge%20History%20of%20Early%20Inner%20Asia%20ed%20by%20Sinor%20s.pdf#page=196
    xiongren_octar: { birth: 385, death: 430, kaoju: '推定' },  // 奥克塔尔 https://pahar.in/pahar/Books%20and%20Articles/Central%20Asia/1990%20The%20Cambridge%20History%20of%20Early%20Inner%20Asia%20ed%20by%20Sinor%20s.pdf#page=196
    hussites_hynek_krusina: { birth: 1392, death: 1454, debut: 1419, kaoju: '推定' },  // 希内克·克鲁希纳 https://www.staletapraha.cz/pdfs/pha/1984/01/08.pdf#page=5
    hussites_zelivsky: { birth: 1380, death: 1422, debut: 1419, kaoju: '推定' },  // 扬·热利夫斯基 https://www.staletapraha.cz/pdfs/pha/1984/01/08.pdf#page=5
    hussites_capek: { birth: 1390, death: 1452, debut: 1419, kaoju: '推定' },  // 扬·恰佩克 https://www.tandfonline.com/doi/full/10.1080/13518046.2012.705643
    aztec_ahuitzotl: { birth: 1450, death: 1502, kaoju: '推定' },  // 阿维特索特 https://www.latinamericanstudies.org/aztecs/aztec-warfare.pdf#page=6
    aztec_cuitlahuac: { birth: 1476, death: 1520, kaoju: '推定' },  // 奎特拉瓦克 https://www.gob.mx/defensa/documentos/30-de-junio-de-1520-victoria-mexica-en-contra-de-las-tropas-espanolas
    maya_kan_bahlam_ii: { birth: 635, death: 702 },  // 坎巴兰二世 https://www.precolumbia.org/pari/palenque/resources/rulers/PalenqueRulers-05.pdf#page=75
    manding_sakura: { birth: 1240, death: 1300, kaoju: '推定' },  // 萨库拉 https://professorrenato.com/wp-content/uploads/2025/10/General-History-of-Africa-IV-UNESCO.pdf#page=171
    manding_mahmud_iv: { birth: 1555, death: 1610, kaoju: '推定' },  // 马哈茂德四世 https://sahistory.org.za/sites/default/files/archive-files3/nehemia_levtzion_ancient_ghana_and_malibook4you.pdf#page=105
    xike_lal_singh: { birth: 1798, death: 1866, kaoju: '推定' },  // 拉尔·辛格 https://www.nam.ac.uk/explore/first-sikh-war
    xike_tej_singh: { birth: 1799, death: 1866 },  // 特吉·辛格 https://www.wallacecollection.org/explore/explore-in-depth/the-sikh-empire/the-lahore-durbar-the-court-of-lahore/anglo-sikh-wars/
    gurjara_mahendrapala_i: { birth: 855, death: 910, kaoju: '推定' },  // 摩醯因陀罗波罗一世 https://ignca.gov.in/Asi_data/83463.pdf#page=128
    gurjara_rajyapala: { birth: 960, death: 1018, kaoju: '推定' },  // 罗阇耶波罗 https://ddceutkal.ac.in/Syllabus/MA_history/Paper_07_N.pdf#page=47
    gelujiya_giorgi_iv: { birth: 1191, death: 1223 },  // 吉奥尔吉四世 https://iverieli.nplg.gov.ge/bitstream/1234/305849/1/Europe-GeorgiaMilitaryPoliticalAndCivilRelationsAspects.pdf#page=55
    boluo_gopala: { birth: 720, death: 770, debut: 750, kaoju: '推定' },  // 瞿波罗，在位年取750–770年说 https://eprints.soas.ac.uk/33700/1/11010463.pdf#page=168
    boluo_mahipala_ii: { birth: 1045, death: 1080, kaoju: '推定' },  // 摩醯波罗二世 https://en.banglapedia.org/index.php/Varendra_Rebellion
    boluo_ramapala: { birth: 1050, death: 1124, kaoju: '推定' },  // 罗摩波罗 https://en.banglapedia.org/index.php?title=Ramacharitam%2C_The
    dongxu_mingyi_nyo: { birth: 1459, death: 1530, debut: 1510 },  // 明吉瑜 https://thesiamsociety.org/wp-content/uploads/2005/03/JSS_093_0c_PamareeSurakiat_ThaiBurmeseWarfareDuring16thCentu.pdf#page=9
    ethiopia_iyasu_i: { birth: 1658, death: 1706, kaoju: '推定' },  // 伊亚苏一世 https://dacb.org/stories/ethiopia/iyasu/
    cilicia_armenia_kostandin_i: { birth: 1040, death: 1100, debut: 1080, kaoju: '推定' },  // 科斯坦丁一世 https://en.wikipedia.org/wiki/Constantine_I%2C_Prince_of_Armenia
    cilicia_armenia_thoros_i: { birth: 1070, death: 1129, kaoju: '推定' },  // 托罗斯一世 https://attalus.org/armenian/KCA1.htm
    tamoyue_guaixara: { birth: 1525, death: 1567, kaoju: '推定' },  // 瓜伊沙拉 https://dialnet.unirioja.es/descarga/articulo/5608493.pdf#page=9
    tamoyue_pindobucu: { birth: 1510, death: 1565, kaoju: '推定' },  // 平多布苏 https://riomemorias.com.br/pt/memoria/pindobucu
    tamoyue_paranapucu: { birth: 1535, death: 1567, kaoju: '推定' },  // 帕拉纳普苏 https://www.historia.uff.br/impressoesrebeldes/revolta/rebeldia-tamoia-contra-portugueses-batalha-de-urucumirim/
    mapuche_caupolican: { birth: 1515, death: 1558, kaoju: '推定' },  // 考波利坎 https://www.biografiasyvidas.com/biografia/c/caupolican.htm
    mapuche_pelantaro: { birth: 1550, death: 1618, kaoju: '推定' },  // 佩兰塔罗，卒年不详，取仍有和谈记载的1618年 https://archivohistoricoconcepcion.cl/wp-content/uploads/2022/01/mercado.pdf#page=65
    muisca_nemequene: { birth: 1460, death: 1514, kaoju: '推定' },  // 内梅克内 https://enciclopedia.banrepcultural.org/index.php?title=Zipa_Nemequeme
    muisca_tisquesusa: { birth: 1480, death: 1538, kaoju: '推定' },  // 蒂斯克苏萨 https://enciclopedia.banrepcultural.org/Tisquesusa
    muisca_sagipa: { birth: 1490, death: 1539, kaoju: '推定' },  // 萨吉帕 https://enciclopedia.banrepcultural.org/Sagipa
    gen_rajah_hijau: { birth: 1560, death: 1616, kaoju: '推定' }, // 北大年绿女王，1584–1616在位
    gen_atoc: { birth: 1495, death: 1532, kaoju: '推定' }, // 印加帝国瓦斯卡尔皇室北征统帅，1532年托梅班巴战后死
    gen_uaxaclajuun: { birth: 675, death: 738 }, // 科潘第十三代王“十八兔”，碑铭精确记载675年生、738年殉国
    gen_harkhuf: { birth: -2290, death: -2230, kaoju: '推定' }, // 古埃及第六王朝象岛省督，麦伦拉至佩皮二世朝，约前23世纪
    luanda_novais: { birth: 1510, death: 1589, debut: 1560, kaoju: '推定' },  // 诺瓦伊斯（约1510–1589）  // CC 12-13 登场：首航恩东戈
    capetown_riebeeck: { birth: 1619, death: 1677 },           // 里贝克（1619–1677）

    mombasa_yusuf: { birth: 1607, death: 1638, kaoju: '推定' },  // 优素福（约1607–1638）

    // ── 上古/神话：主人定的主流学术断代定值（2026-10-15）──
    sumeier_zhajixi: { birth: -2359, death: -2335, kaoju: '推定' },      // 扎吉西（卢加尔扎克西）
    wuer_wuernamu: { birth: -2142, death: -2095, kaoju: '推定' },         // 乌尔纳姆
    guyashu_shamushi: { birth: -1845, death: -1776, kaoju: '推定' },      // 沙姆希阿达（沙姆希阿达德一世）
    xikesuosi_salidi: { birth: -1670, death: -1630, kaoju: '推定' },      // 萨利蒂（萨利蒂斯）
    dibisi_tutemosi: { birth: -1486, death: -1425, kaoju: '异说' },       // 图特摩斯三世
    heti_muwatali: { birth: -1320, death: -1272, kaoju: '推定' },         // 穆瓦塔利二世
    aiji_lameisisi: { birth: -1303, death: -1213 },        // 拉美西斯二世
    shang_fuhao: { birth: -1245, death: -1192, kaoju: '推定' },           // 妇好
    teluoyi_heketuoer: { birth: -1215, death: -1184, kaoju: '推定' },     // 赫克托耳
    ailan_shuteluke: { birth: -1205, death: -1155, kaoju: '推定' },       // 舒特鲁克·纳克杭特
    zhou_jifa: { birth: -1087, death: -1043, kaoju: '异说' },             // 姬发（周武王）
    yin_dixin: { birth: -1085, death: -1046, kaoju: '推定' },             // 子受（商纣）
    xibolai_dawei: { birth: -1040, death: -970, kaoju: '异说' },          // 大卫王
    wulaertu_guo_saerdu: { birth: -865, death: -828, kaoju: '推定' },     // 萨尔杜里一世
    shen_shenbo: { birth: -860, death: -790, debut: -822, kaoju: '推定' },             // 申伯  // CC 12-13 登场：诗经·崧高
    // ── 名将：生卒年有正史/权威出处 ──
    aqimeinide_daliushi: { birth: -550, death: -486 },     // 大流士一世
    tuolemi_tuolemi: { birth: -367, death: -282 },         // 托勒密一世
    muxikani_muxikanuosi: { birth: -360, death: -325, kaoju: '推定' },    // 穆西卡诺斯
    gen_alexander_great: { birth: -356, death: -323 },   // 亚历山大
    beileinisi_tuolemiershi: { birth: -309, death: -246, kaoju: '异说' }, // 托勒密二世
    guide_d_xiaohe: { birth: -257, death: -193, kaoju: '推定' },          // 萧何
    han_d_liubang: { birth: -256, death: -195, kaoju: '异说' },           // 刘邦
    gen_hannibal: { birth: -247, death: -183 },           // 汉尼拔
    yangshao_zhoubo: { birth: -240, death: -169, kaoju: '推定' },         // 周勃
    xiongnu_maodun: { birth: -234, death: -174, kaoju: '推定' },          // 冒顿单于
    xichu_xiangyu: { birth: -232, death: -202 },           // 项羽
    xianyu_hanxin: { birth: -231, death: -196 },           // 韩信
    huaiyang_zhouyafu: { birth: -199, death: -143, kaoju: '推定' },       // 周亚夫
    li_lx_d_liguang: { birth: -184, death: -119, kaoju: '异说' },         // 李广
    shuofang_weiqing: { birth: -154, death: -106, kaoju: '推定' },        // 卫青
    suzhou_huoqubing: { birth: -140, death: -117, debut: -123 },        // 霍去病（17岁随大将军卫青击匈奴封冠军侯）
    lanzhou_zhaochongguo: { birth: -137, death: -52 },     // 赵充国
    qiliqiya_pangpei: { birth: -106, death: -48 },         // 庞培
    gen_julius_caesar: { birth: -100, death: -44 },        // 恺撒
    quli_chentang: { birth: -75, death: -6, kaoju: '推定' },              // 陈汤
    dixiang_wangmang: { birth: -45, death: 23 },           // 王莽
    li_s_mayuan: { birth: -14, death: 49 },                // 马援
    lulin_liuxiu: { birth: -5, death: 57 },                // 刘秀
    xiayang_d_dengyu: { birth: 2, death: 58 },             // 邓禹
    you_gengyan: { birth: 3, death: 58 },                  // 耿弇
    xiyuduhu_banchao: { birth: 32, death: 102, debut: 73 },           // 班超  // CC 12-13 登场：随窦固击北匈奴，出使西域
    chagatai_genggong: { birth: 35, death: 90, kaoju: '推定' },           // 耿恭
    chagatai_gouju: { birth: -45, death: 10, kaoju: '推定' },             // 姑句（车师后王；元始中亡降匈奴，生卒无考，按在位年代推定）
    chagatai_chexie: { birth: 420, death: 480 },  // 车歇
    chagatai_cheyiluo: { birth: 390, death: 453 },  // 车伊洛
    jiluo_d_douxian: { birth: 50, death: 92, kaoju: '推定' },             // 窦宪
    woye_huangfugui: { birth: 104, death: 174 },           // 皇甫规
    jingzhou_gs_huangfusong: { birth: 135, death: 195, kaoju: '推定' },   // 皇甫嵩
    cao_d_caocao: { birth: 155, death: 220 },              // 曹操
    ruzhou_sunjian: { birth: 155, death: 191 },            // 孙坚
    chu_guanyu: { birth: 160, death: 220, kaoju: '推定' },                // 关羽
    shu_liubei: { birth: 161, death: 223 },                // 刘备
    langzhou_zhangfei: { birth: 165, death: 221, kaoju: '推定' },         // 张飞
    tongma_taishici: { birth: 166, death: 206 },           // 太史慈
    caoren: { birth: 168, death: 223 },                    // 曹仁
    jingmen_zhaoyun: { birth: 168, death: 229, kaoju: '推定' },           // 赵云
    lu_zhangliao: { birth: 169, death: 222 },              // 张辽
    yue_d_lusu: { birth: 172, death: 217 },                // 鲁肃
    yunzhong_tuobaliwei: { birth: 174, death: 277 },       // 拓跋力微
    shanyue_sunce: { birth: 175, death: 200 },             // 孙策
    jiujiang_zhouyu: { birth: 175, death: 210 },           // 周瑜
    cangsong_machao: { birth: 176, death: 222 },           // 马超
    wuwu_d_lvmeng: { birth: 178, death: 220 },             // 吕蒙
    sima_d_simayi: { birth: 179, death: 251 },             // 司马懿
    huizhou_zhugeliang: { birth: 181, death: 234 },        // 诸葛亮
    sunwu_d_sunquan: { birth: 182, death: 252 },           // 孙权
    yidou_luxun: { birth: 183, death: 245 },               // 陆逊
    wudu_dengai: { birth: 197, death: 264 },               // 邓艾
    qingqiang_jiangwei: { birth: 202, death: 264 },        // 姜维
    yuzhou_zuti: { birth: 266, death: 321 },               // 祖逖
    gen_constantine_great: { birth: 272, death: 337 },     // 君士坦丁大帝
    cai_lishuo: { birth: 274, death: 333 },                // 石勒
    shizhao_d_shihu: { birth: 295, death: 349 },           // 石虎
    yingzhou_ying_d_muronghuang: { birth: 297, death: 348 }, // 慕容皝
    danyang_huanwen: { birth: 312, death: 373 },           // 桓温
    ranwei_d_ranmin: { birth: 322, death: 352, kaoju: '推定' },           // 冉闵
    murong_murongke: { birth: 323, death: 367, kaoju: '异说' },           // 慕容恪
    fushi_wangmeng: { birth: 325, death: 375 },            // 王猛
    dingzhou_d_murongchui: { birth: 326, death: 396 },     // 慕容垂
    beidi_yaochang: { birth: 330, death: 393, kaoju: '异说' },            // 姚苌
    gen_julian_apostate: { birth: 331, death: 363 },       // 尤里安
    zhong_xiexuan: { birth: 343, death: 388 },             // 谢玄
    wang_d_liuyu: { birth: 363, death: 422 },              // 刘裕
    tuoba_tuobagui: { birth: 371, death: 409, debut: 390 },            // 拓跋珪
    helian_helianbobo: { birth: 381, death: 425 },         // 赫连勃勃
    xiongren_atila: { birth: 406, death: 453, kaoju: '异说' },            // 阿提拉
    hao_d_weirui: { birth: 442, death: 520 },              // 韦睿
    gen_theodoric_great: { birth: 454, death: 526 },       // 狄奥多里克大帝
    donggete_berig: { birth: 40, death: 120, kaoju: '推定' },  // 贝里格（Jordanes 记 哥特迁徙王；约 1–2 世纪，传说成分）
    gen_clovis_i: { birth: 466, death: 511 },              // 克洛维
    gen_zhang_rou: { birth: 1190, death: 1268, kaoju: '推定' },
    gen_feng_sheng: { birth: 1330, death: 1395, kaoju: '推定' },
    zhongxiang_zhongxiang: { birth: 1077, death: 1130, kaoju: '推定' },
    shuofang_sujian: { birth: -150, death: -110, kaoju: '推定' },
    mixiya_arsames: { birth: -380, death: -334, kaoju: '推定' },
    bfe2_pollis: { birth: -410, death: -375, kaoju: '推定' },
    bfe3_86: { birth: 320, death: 366, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 克诺多马尔：357 被俘，流放中卒（原 250–300 误）
    bfe_su_ding: { birth: -30, death: 40, kaoju: '推定' },
    bfe_sonom: { birth: 1740, death: 1776, kaoju: '推定' },
    bfe3_43: { birth: -80, death: -40, debut: -61, kaoju: '推定' },
    bfe3_44: { birth: -80, death: -40, kaoju: '推定' },
    bfe_ajibaldo: { birth: 1365, death: 1380, kaoju: '推定' },  // 🔴 [2026-11-09 按史] 《高丽史》《高丽史节要》：「贼将年才十五六」（1380 荒山之战战殁）→ 约 1365 生；原 1330 推定无据，再前 1500–1555 误
    bfe2_dhanananda: { birth: -350, death: -321, kaoju: '推定' },
    bfe3_27: { birth: -230, death: -149, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 婆苏密多罗：约前185–149 在位（原 -180 误）
    bfe_rasul_khan: { birth: 1480, death: 1510, kaoju: '推定' },
    bfe3_25: { birth: -250, death: -161, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 埃拉拉：前205–161 在位，前161 战死（原 -200 误）
    bfe_cleombrotus: { birth: -520, death: -470, kaoju: '推定' },
    bfe2_pharnabazus: { birth: -440, death: -370, kaoju: '推定' },
    bfe2_theagenes: { birth: -380, death: -338, kaoju: '推定' },
    bfe3_19: { birth: -280, death: -196, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 斯科帕斯：前196 卒（原 -220 误）
    bfe3_23: { birth: -230, death: -160, kaoju: '推定' },
    bfe3_4: { birth: -280, death: -220, kaoju: '推定' },
    bfe_smolensk_voivode: { birth: 1450, death: 1520, kaoju: '推定' },
    bfe_albert_lombard: { birth: 1050, death: 1101, kaoju: '推定' },
    bfe_li_song: { birth: -20, death: 26, kaoju: '推定' },
    bfe3_57: { birth: -30, death: 26, kaoju: '推定' },
    bfe3_67: { birth: 150, death: 189, kaoju: '推定' },
    bfe_yin_ziqi: { birth: 700, death: 757, kaoju: '推定' },
    bfe_chen_dong: { birth: 1500, death: 1556, kaoju: '推定' },
    bfe3_16: { birth: -250, death: -210, debut: -218, kaoju: '推定' },  // CC 12-13 登场：淮南子
    bfe3_22: { birth: -220, death: -135, kaoju: '推定' },
    bfe3_68: { birth: 150, death: 191, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 严纲：191 年界桥战死（原误作公元前 -191）
    bfe3_75: { birth: 200, death: 233, kaoju: '推定' },
    bfe3_80: { birth: 260, death: 303, kaoju: '推定' },
    bfe3_83: { birth: 300, death: 361, kaoju: '推定' },
    bfe3_85: { birth: 300, death: 350, kaoju: '推定' },
    bfe3_87: { birth: 300, death: 380, kaoju: '推定' },
    bfe3_90: { birth: 385, death: 410, kaoju: '推定' },
    bfe2_zi_chang: { birth: -560, death: -500, kaoju: '推定' },
    bfe2_gongzi_ang: { birth: -390, death: -330, kaoju: '推定' },
    bfe_dou_jiande: { birth: 573, death: 621, kaoju: '推定' },
    bfe_prince_chao: { birth: -560, death: -505, kaoju: '推定' },
    bfe_ma_heluo: { birth: -120, death: -88, kaoju: '推定' },
    bfe_ren_guang: { birth: -10, death: 29, kaoju: '推定' },
    bfe3_56: { birth: -40, death: 23, kaoju: '推定' },
    bfe3_35: { birth: -160, death: -100, kaoju: '推定' },
    bfe3_76: { birth: 185, death: 249, kaoju: '推定' },
    bfe_xu_hai: { birth: 1500, death: 1556, kaoju: '推定' },
    bfe_zhu_chenhao: { birth: 1476, death: 1521, kaoju: '推定' },
    bfe_guangde: { birth: -20, death: 60, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 广德：于阗王，1世纪中期（原 -60~-20 误）
    bfe3_45: { birth: -100, death: -49, kaoju: '推定' },
    bfe3_50: { birth: -150, death: -111, kaoju: '推定' },
    bfe3_2: { birth: -360, death: -316, kaoju: '推定' },
    bfe2_xerxes_i: { birth: -519, death: -465, kaoju: '推定' },
    bfe2_mardonius: { birth: -550, death: -479, kaoju: '推定' },
    bfe2_cleon: { birth: -470, death: -422, kaoju: '推定' },
    bfe2_conon: { birth: -440, death: -389, kaoju: '推定' },
    bfe2_cleombrotus_i: { birth: -410, death: -371, kaoju: '推定' },
    bfe_callias: { birth: -400, death: -330, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 卡利斯（卡尔基斯）：前4世纪中期人（原 -520~-480 误）
    bfe_bomilcar: { birth: -330, death: -308, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 波米尔卡：迦太基将领，前308 死（原 -270~-210 误）
    bfe_gaius_livius: { birth: -260, death: -170, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 李维乌斯：前190 欧里梅敦罗马统帅（原 -280~-220 误）
    bfe3_51: { birth: -75, death: -20, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 盖乌斯·佩特罗尼乌斯：前25–前21 任埃及总督（原 20–60 误）
    bfe3_63: { birth: -5, death: 69, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 霍尔多尼乌斯：69 年罗马日耳曼总督，同年死（原 200–250 误）
    bfe_isaac_komnenos: { birth: 1155, death: 1196, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 伊萨克（塞浦路斯）：1184–1191 在位，1196 卒（原 1007–1060 误）
    bfe2_esarhaddon: { birth: -700, death: -669, kaoju: '推定' },
    bfe2_shalmaneser_iii: { birth: -880, death: -824, kaoju: '推定' },
    bfe2_sin_shar_ishkun: { birth: -660, death: -612, kaoju: '推定' },
    bfe2_nabonidus: { birth: -600, death: -539, kaoju: '推定' },
    bfe2_enlil_nadin_ahi: { birth: -1190, death: -1155, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 恩利尔纳丁：加喜特末王，约前1157–1155 在位（原 -1130~-1100 误）
    bfe2_nidintu_bel: { birth: -560, death: -521, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 尼丁图-贝尔：前522–521 巴比伦反叛之王，前521 被大流士处死
    bfe2_yahdun_lim: { birth: -1850, death: -1794, debut: -1810, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 亚赫敦林：马里王，约前1794 卒（原 -1798 误）  // CC 12-13 登场：约前1810即位为马里王（中年表）
    bfe2_rezin: { birth: -790, death: -732, kaoju: '推定' },
    bfe_meherdates: { birth: 20, death: 49, kaoju: '推定' },
    bfe_achish: { birth: -1080, death: -1000, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 亚吉：迦特王，大卫同时代人（原卒 -1030 误）
    bfe2_pang_juan: { birth: -380, death: -341, kaoju: '推定' },
    bfe3_18: { birth: -280, death: -204, kaoju: '推定' },
    bfe2_qi_qinggong: { birth: -620, death: -582, kaoju: '推定' },
    bfe2_bao_shuya: { birth: -720, death: -644, kaoju: '推定' },
    bfe2_ziyu: { birth: -680, death: -632, kaoju: '推定' },
    bfe2_xun_linfu: { birth: -650, death: -593, kaoju: '推定' },
    bfe3_58: { birth: -10, death: 29, kaoju: '推定' },
    bfe_wu_yuanji: { birth: 783, death: 817, kaoju: '推定' },
    bfe_sun_ru: { birth: 850, death: 892, kaoju: '推定' },
    bfe_gao_zhihui: { birth: 540, death: 590, kaoju: '推定' },
    gen_jogaila: { birth: 1348, death: 1434 },           // 雅盖沃（立陶宛大公/波兰国王）
    xisi_yakubusafaer: { birth: 840, death: 879, kaoju: '推定' }, // 雅库布（萨法尔王朝开国）
    gen_li_xin: { birth: -280, death: -220, kaoju: '推定' },  // 🔴 [2026-11-22 按史] 李信：前225 城父之战时为少壮派将领（推定生前280）
    gen_seleucus_i: { birth: -358, death: -281 },          // 塞琉古一世
    gen_lajos_ii: { birth: 1506, death: 1526 },           // 拉约什二世（匈牙利国王）
    gen_li_xiucheng: { birth: 1823, death: 1864 },         // 李秀成（太平天国忠王）
    gen_shashanka: { birth: 590, death: 637, kaoju: '推定' },  // 设赏迦（高达王）
    gen_sadashivrao: { birth: 1730, death: 1761 },         // 萨达希夫·拉奥·巴乌
    gen_mingrui: { birth: 1727, death: 1768 },             // 明瑞（清云贵总督）
    gen_zengguofan: { birth: 1811, death: 1872 },          // 曾国藩（湘军主帅）
    gen_lobsang_danjin: { birth: 1692, death: 1745, kaoju: '推定' }, // 罗卜藏丹津
    gen_furdan: { birth: 1680, death: 1755, debut: 1731, kaoju: '推定' },    // 傅尔丹（清靖边将军）  // CC 12-13 登场：和通泊之战，自科布多出师
    gen_vernon: { birth: 1684, death: 1757 },              // 弗农（英国海军上将）
    gen_binnya_dala: { birth: 1700, death: 1757, kaoju: '推定' }, // 彬尼亚达拉（汉达瓦底末王）
    gen_chogtu_khan: { birth: 1580, death: 1637, kaoju: '推定' }, // 却图汗（喀尔喀）
    gen_liu_guoxuan: { birth: 1629, death: 1693 },        // 刘国轩（明郑澎湖守将）
    gen_kara_mustafa: { birth: 1634, death: 1683 },       // 卡拉穆斯塔法帕夏
    gen_kangxi: { birth: 1654, death: 1722 },             // 康熙帝
    gen_charles_xii: { birth: 1682, death: 1718 },        // 查理十二（瑞典国王）
    gen_akechi_mitsuhide: { birth: 1528, death: 1582 },   // 明智光秀
    gen_nanda_bayin: { birth: 1535, death: 1600, kaoju: '推定' }, // 莽应里（东吁王）
    gen_ishida_mitsunari: { birth: 1560, death: 1600 },    // 石田三成
    gen_hemu: { birth: 1501, death: 1556, kaoju: '推定' }, // 赫穆（苏尔帝国将军）
    gen_mustafa_pasha: { birth: 1500, death: 1580, kaoju: '推定' }, // 拉拉·穆斯塔法帕夏
    gen_laudonniere: { birth: 1529, death: 1574 },         // 劳多尼耶（法国胡格诺首领）
    gen_suleiman: { birth: 1494, death: 1566 },            // 苏莱曼大帝
    gen_qiu_luan: { birth: 1505, death: 1552, kaoju: '推定' }, // 仇鸾（明大同总兵）
    gen_yang_hao: { birth: 1540, death: 1629, kaoju: '推定' }, // 杨镐（明辽东经略）
    gen_hong_chengchou: { birth: 1593, death: 1665 },      // 洪承畴（明蓟辽总督）
    gen_wang_qiaonian: { birth: 1580, death: 1642, kaoju: '推定' }, // 汪乔年（明陕西总督）
    gen_nikan: { birth: 1610, death: 1652, kaoju: '推定' }, // 尼堪（清敬谨亲王）
    gen_wang_ji: { birth: 1378, death: 1460, kaoju: '推定' },  // 王骥（明兵部尚书）
    gen_vasili_iii: { birth: 1479, death: 1533 },          // 瓦西里三世（莫斯科大公）
    gen_atahualpa: { birth: 1502, death: 1533 },           // 阿塔瓦尔帕（印加末帝）
    gen_valdivia: { birth: 1497, death: 1553, debut: 1540 },  // CC 12-13 登场：自库斯科出征智利
    putaoya_azanbuya: { birth: 1432, death: 1518, debut: 1482 },            // 阿赞布雅（埃尔米纳要塞建立者）  // CC 12-13 登场：建埃尔米纳要塞
    yinggelan_yuehansimisi: { birth: 1580, death: 1631 },
    yinggelan_henlimogen: { birth: 1635, death: 1688 },            // 亨利·摩根（牙买加副总督兼私掠司令）            // 约翰·史密斯（詹姆斯敦总督）
    xibanya_jialai: { birth: 1528, death: 1583 },            // 比斯卡伊诺（蒙特雷湾命名者与航海家）            // 加赖（布宜诺斯艾利斯奠基者）            // 瓦尔迪维亚（智利征服者）
    gen_medinaceli: { birth: 1500, death: 1574, kaoju: '推定' }, // 梅迪纳科利公爵
    gen_chen_youliang: { birth: 1320, death: 1363, kaoju: '推定' }, // 陈友谅（陈汉皇帝）
    gen_razadarit: { birth: 1368, death: 1421 },           // 罗娑陀利（勃固孟王）
    gen_wang_tong: { birth: 1370, death: 1450, kaoju: '推定' }, // 王通（明征夷将军）
    gen_louis_xi: { birth: 1423, death: 1483 },           // 路易十一（法国国王）
    gen_beg_arslan: { birth: 1420, death: 1479, kaoju: '推定' }, // 癿加思兰（鞑靼太师）
    gen_muhammad_xii: { birth: 1460, death: 1533 },        // 穆罕默德十二世（格拉纳达末代苏丹）
    gen_maximilian_sforza: { birth: 1493, death: 1530 },   // 斯福尔扎（米兰公爵）
    gen_ibrahim_lodi: { birth: 1480, death: 1526, kaoju: '推定' }, // 洛迪（德里苏丹）
    gen_boucicaut: { birth: 1366, death: 1421 },          // 布锡考特（法国元帅）
    gen_suffolk: { birth: 1396, death: 1450 },            // 萨福克伯爵（英军统帅）
    gen_wangzhen: { birth: 1370, death: 1449, kaoju: '推定' }, // 王振（明司礼监太监）
    gen_constantine_xi: { birth: 1405, death: 1453 },      // 君士坦丁十一世（拜占庭末帝）
    gen_toghus_temur: { birth: 1342, death: 1388, kaoju: '推定' }, // 脱古思帖木儿（北元后主）
    gen_si_lunfa: { birth: 1340, death: 1399, kaoju: '推定' },     // 思伦发（麓川土司）
    gen_li_jinglong: { birth: 1360, death: 1424, kaoju: '推定' },  // 李景隆（曹国公）
    gen_bayezid_i: { birth: 1360, death: 1403 },                   // 巴耶济德一世（奥斯曼苏丹）
    gen_vukasin: { birth: 1320, death: 1371 },            // 武卡辛（塞尔维亚领主）
    gen_mamai: { birth: 1335, death: 1381, kaoju: '推定' }, // 马麦（金帐权臣）
    gen_juan_i_castile: { birth: 1358, death: 1390 },     // 胡安一世（卡斯蒂利亚国王）
    gen_abu_yahya: { birth: 1190, death: 1229, kaoju: '推定' },           // 阿布叶海亚（马略卡总督）
    gen_pietro_tiepolo: { birth: 1200, death: 1250, kaoju: '推定' },      // 提埃波洛（米兰执政官）
    gen_kutlug_buga: { birth: 1300, death: 1363, kaoju: '推定' },         // 库特卢格（金帐王公）
    gen_ali_ibn_yusuf: { birth: 1084, death: 1143 },              // 阿里优素福（穆拉比特埃米尔）
    gen_kusaila: { birth: 620, death: 690, kaoju: '推定' },              // 库萨伊拉（柏柏尔王）
    malin_abulhasan: { birth: 1297, death: 1351 },              // 阿布哈桑（马林苏丹）
    zhao_gerong: { birth: 495, death: 528, kaoju: '推定' },       // 葛荣（六镇起义首领）
    gen_ramiro_ii: { birth: 900, death: 951 },             // 拉米罗二世（莱昂国王）
    mazhaer_charles_i: { birth: 1288, death: 1342 },       // 查理一世（匈牙利）
    baojialiya_mikhail: { birth: 1280, death: 1330, kaoju: '推定' },  // 希什曼（保加利亚沙皇）
    yuan_d_tuotuo: { birth: 1314, death: 1356 },           // 脱脱（元末丞相）
    yuan_d_manzihaiya: { birth: 1300, death: 1360, kaoju: '推定' },   // 蛮子海牙（元将）
    yuan_d_daulashah: { birth: 1280, death: 1328, kaoju: '推定' },  // 倒剌沙（元上都派权臣）
    yinggelan_warenne: { birth: 1231, death: 1304 },       // 瓦伦
    gaolu_john_ii: { birth: 1319, death: 1364 },           // 约翰二世（法兰西国王）
    xiliao_uthman: { birth: 1175, death: 1212 },            // 奥斯曼（西喀喇汗末王）
    hre_manfred: { birth: 1232, death: 1266 },              // 曼弗雷德（西西里王）
    hre_siegfried: { birth: 1230, death: 1297, kaoju: '推定' },  // 西格弗里德（科隆大主教）
    jinzhang_nogai: { birth: 1240, death: 1300, kaoju: '推定' },  // 那海（金帐权臣）
    champa_jaya_indravarman_iv: { birth: 1130, death: 1190, kaoju: '推定' },  // 阇耶因陀罗跋摩四世（占婆王）
    mazhaer_bela_iv: { birth: 1206, death: 1270 },                            // 贝拉四世（匈牙利王）
    yilihanguo_kitbuqa: { birth: 1230, death: 1260, kaoju: '推定' },          // 怯的不花（伊儿汗国先锋）
    menggu_d_mongke: { birth: 1209, death: 1259 },                            // 蒙哥（蒙古大汗）
    falanji_baodewen: { birth: 1172, death: 1205 },                           // 鲍德温一世（拉丁帝国皇帝）
    huarazim_jalal: { birth: 1199, death: 1231 },           // 扎兰丁（花剌子模末代沙阿）
    dajin_wanyanheda: { birth: 1180, death: 1232, kaoju: '推定' },  // 完颜合达（金军三峰山主帅）
    abasi_mustasim: { birth: 1213, death: 1258 },           // 穆斯塔西姆（末代哈里发）
    taira_pingzongsheng: { birth: 1147, death: 1185 },             // 平宗盛（平家总帅）
    kasidiliya_afangsuoba: { birth: 1155, death: 1214 },           // 阿方索八世（卡斯蒂利亚）
    dajin_wanyanchengyu: { birth: 1160, death: 1213, kaoju: '推定' },  // 完颜承裕（金军野狐岭主帅）
    yelusalengwg_amalric: { birth: 1136, death: 1174 },            // 阿马尔里克（耶路撒冷王）
    baizanting_isaac_ii: { birth: 1156, death: 1204 },             // 伊萨克二世·安格洛斯
    baizanting_alexios_v: { birth: 1140, death: 1205, kaoju: '推定' },  // 阿莱克修斯五世
    liao_d_tianzuodi: { birth: 1075, death: 1128 },                // 天祚帝耶律延禧
    song_zhangjun: { birth: 1097, death: 1164 },                   // 张浚（南宋川陕主帅）
    jiazini_khusrau_malik: { birth: 1130, death: 1191, kaoju: '推定' },  // 呼斯劳（伽色尼末王）
    gaer_sigtrygg: { birth: 960, death: 1042, kaoju: '推定' },   // 西格特里格
    suomunate_bhima_i: { birth: 990, death: 1064, kaoju: '推定' }, // 毗摩一世
    song_renfu: { birth: 980, death: 1041, kaoju: '推定' },        // 任福（好水川战死）
    luoma_diguo_leo_ix: { birth: 1002, death: 1054 },              // 教皇利奥九世
    tubo_muzheng: { birth: 1030, death: 1090, kaoju: '推定' },     // 木征（吐蕃熙河首领）
    womaya_yahya: { birth: 1030, death: 1092, kaoju: '推定' },     // 叶海亚（托莱多泰法王）
    sailiugu_yaghi: { birth: 1030, death: 1098, kaoju: '推定' },   // 雅吉西扬（安条克守将）
    sengjialuo_mahinda_v: { birth: 960, death: 1017, kaoju: '推定' },  // 摩哂陀五世（僧伽罗王）
    liao_d_handewei: { birth: 940, death: 1000, kaoju: '推定' },       // 韩德威（辽将）
    song_peiji: { birth: 950, death: 1002, kaoju: '推定' },            // 裴济（灵州殉国）
    duonaobaojia_samuel: { birth: 958, death: 1014 },                  // 萨穆伊尔（保加利亚沙皇）
    jiazini_masud: { birth: 998, death: 1041 },                        // 马斯乌德（伽色尼苏丹）
    liao_d_xiaoduli: { birth: 950, death: 980, kaoju: '推定' },     // 萧咄李（980 雁门阵斩）
    bohai_dayinzhuan: { birth: 880, death: 926, kaoju: '推定' },    // 大諲撰（渤海末王）
    liao_d_xiaopaiya: { birth: 970, death: 1020, kaoju: '推定' },   // 萧排押（辽将）
    xin_liuchong: { birth: 895, death: 954 },                      // 刘崇（北汉世祖）
    song_zhaoguangyi: { birth: 939, death: 997 },                  // 赵光义（宋太宗）
    song_wangbing: { birth: 1080, death: 1126, kaoju: '推定' },     // 王禀（太原殉国）
    dang_d_pangshigu: { birth: 850, death: 897, kaoju: '推定' },     // 庞师古（清口战死）
    liang_d_wangjingren: { birth: 860, death: 920, kaoju: '推定' },  // 王景仁（后梁将）
liang_d_zhuyouning: { birth: 865, death: 903, kaoju: '推定' },  // 朱友宁（后梁宗室将；903 石楼阵亡）
    xisi_amr: { birth: 830, death: 902, kaoju: '推定' },            // 阿姆尔（萨法尔埃米尔）
    baizanting_romanosi: { birth: 870, death: 948 },                // 罗曼努斯一世（拜占庭皇帝）
    danmai_guthrum: { birth: 840, death: 890, kaoju: '推定' },        // 古思伦（丹麦维京首领）
    bfe_cb_tahirid_3: { birth: 830, death: 890, kaoju: '推定' },  // 穆罕默德·本·塔希尔（873 被执，后获释；生卒不详推定）
    huihu_wusa: { birth: 790, death: 840, kaoju: '推定' },      // 㕎馺可汗（回鹘末代可汗）
    abasi_muwafake: { birth: 844, death: 891 },                // 穆瓦法克（阿拔斯摄政）
    falanji_kalman: { birth: 830, death: 880 },                // 卡洛曼（巴伐利亚王）
    nanzhao_duanqiuxian: { birth: 830, death: 866, kaoju: '推定' },  // 段酋迁（南诏将）
    gurjara_vatsaraja: { birth: 730, death: 800, kaoju: '推定' },      // 瓦萨拉贾（瞿折罗王）
    gurjara_nagabhata_ii: { birth: 760, death: 833, kaoju: '推定' },   // 那加巴塔二世（瞿折罗王）
    tubo_lunmangre: { birth: 750, death: 810, kaoju: '推定' },         // 论莽热（吐蕃大相/将）
    baizanting_nikephoros_i: { birth: 750, death: 811 },               // 尼基弗鲁斯一世（811 战死）
    lunbadi_desiderius: { birth: 720, death: 786, kaoju: '推定' },   // 德西德里乌斯（伦巴第末王）
    tang_zhuci: { birth: 742, death: 784 },                          // 朱泚（784 被杀）
    zhuozhou_anshouzhong: { birth: 700, death: 760, kaoju: '推定' },   // 安守忠（大燕将）
    zhuozhou_shisiming: { birth: 703, death: 761 },                   // 史思明（大燕帝）
    xijue_ashina_funian: { birth: 640, death: 681, kaoju: '推定' },   // 阿史那匐念（西突厥十姓可汗）
    xigete_roderic: { birth: 688, death: 711, kaoju: '推定' },        // 罗德里克（西哥特末王）
    womaya_muslim: { birth: 670, death: 730, kaoju: '推定' },         // 穆斯林
    womaya_abdrahman: { birth: 680, death: 732, kaoju: '推定' },      // 拉赫曼（普瓦捷战死）
    rierman_odoacer: { birth: 433, death: 493 },                   // 奥多亚克
    yidou_qixin: { birth: 550, death: 589, kaoju: '推定' },        // 戚昕
    maidina_ali: { birth: 600, death: 661 },                       // 阿里（第四任正统哈里发）
    sashan_bahram_vi: { birth: 540, death: 591, kaoju: '推定' },   // 巴赫拉姆六世（591 布拉拉通战败被杀）
    tujue_wusumishi: { birth: 700, death: 744, kaoju: '推定' },    // 乌苏米施可汗（后突厥末代）
    tubo_xinuoluo: { birth: 690, death: 728, kaoju: '推定' },      // 悉诺逻恭禄（吐蕃名将）
    tang_limi: { birth: 700, death: 754, kaoju: '推定' },          // 李宓（754 西洱河战死）
    aiji_psamtik_iii: { birth: -560, death: -525, kaoju: '推定' },  // 普萨美提克三世（前526–525 在位）
    yiduhu_quwentai: { birth: 580, death: 640, kaoju: '推定' },    // 麴文泰（高昌王）
    kongque_aluonashun: { birth: 600, death: 648, kaoju: '推定' }, // 阿罗那顺（中天竺篡位王）
    dayu_liqianshi: { birth: 500, death: 551, kaoju: '推定' },     // 李迁仕
    nanqi_xiaobaojuan: { birth: 483, death: 501, debut: 498 },                 // 萧宝卷（南齐东昏侯）
    erzhu_erzhuzhao: { birth: 500, death: 533, kaoju: '推定' },   // 尔朱兆
    gaoqi_d_xiaogui: { birth: 500, death: 556, kaoju: '推定' },   // 萧轨
    yuwen_yuwenxian: { birth: 544, death: 578 },                  // 宇文宪
    // 🔴 2026-10-20 经典战补敌将
    sashan_khosrow_ii: { birth: 570, death: 628, kaoju: '推定' },   // 霍斯劳二世（萨珊末代雄主）
    sui_yuwenshu: { birth: 546, death: 616 },                      // 宇文述（隋，萨水主帅）
    tujue_xielikehan: { birth: 580, death: 634, kaoju: '推定' },    // 颉利可汗（东突厥末代大可汗）
    // 🔴 2026-10-20 经典战补敌将（生卒史料不全者按「推定」）
    sashan_beilusi: { birth: 440, death: 484, kaoju: '推定' },        // 卑路斯一世（484 赫拉特之战战死）
    luoma_xiageliwusi: { birth: 430, death: 487, kaoju: '推定' },     // 西阿格里乌斯（486 苏瓦松战败，487 被杀）
    aijidiusi: { birth: 410, death: 464, kaoju: '推定' },             // 埃吉迪乌斯（高卢军事统帅；生年不详，卒 464/5，英文维基 Aegidius）
    mayuelian: { birth: 420, death: 461, kaoju: '推定' },             // 马约里安（457–461 在位，被里西梅尔处死）
    xigete_diaoduolike_ii: { birth: 426, death: 466, kaoju: '推定' }, // 狄奥多里克二世（西哥特王 453–466，被尤里克所杀）
    xigete_fuleidelike: { birth: 428, death: 463, kaoju: '推定' },    // 弗雷德里克（西哥特王子，463 奥尔良阵亡）
    tuoba_yuanying: { birth: 460, death: 510, kaoju: '推定' },        // 元英（北魏中山王）
    rouran_anagui: { birth: 480, death: 552, kaoju: '推定' },         // 阿那瓌（柔然末代可汗）
    zhengzhou_chenqingzhi: { birth: 484, death: 539 },     // 陈庆之
    erzhu_erzhurong: { birth: 493, death: 530 },           // 尔朱荣
    gaoqi_d_gaohuan: { birth: 496, death: 547 },           // 高欢
    chen_chenbaxian: { birth: 503, death: 559 },           // 陈霸先
    yuwen_yuwentai: { birth: 505, death: 556 },            // 宇文泰
    jiyuan_huluguang: { birth: 515, death: 572 },          // 斛律光
    sui_yangjian: { birth: 541, death: 604 },              // 杨坚
    hongnong_jun_yangsu: { birth: 544, death: 606 },       // 杨素
    dingxiang_d_lijing: { birth: 571, death: 649 },        // 李靖
    song2_houjunji: { birth: 590, death: 643, kaoju: '推定' },            // 侯君集
    weihaiwei_sudingfang: { birth: 592, death: 667 },      // 苏定方
    bing_liji: { birth: 594, death: 669 },                 // 李勣
    xinluo_jinyuxin: { birth: 595, death: 673 },           // 金庾信
    xinluo_yisifu: { birth: 500, death: 570 },  // 异斯夫
    tang_lishimin: { birth: 598, death: 649 },             // 李世民
    xuantu_yuangaisuwen: { birth: 603, death: 666, kaoju: '异说' },       // 渊盖苏文
    loufan_xuerengui: { birth: 614, death: 683 },          // 薛仁贵
    tubo_songzanganbu: { birth: 617, death: 650 },         // 松赞干布
    juandu_peixingjian: { birth: 619, death: 682 },        // 裴行俭
    heyuan_d_heichichangzhi: { birth: 630, death: 689 },   // 黑齿常之
    gar_lunqinling: { birth: 635, death: 699, kaoju: '推定' },            // 论钦陵
    bohai_dazuorong: { birth: 645, death: 719, debut: 698, kaoju: '推定' },           // 大祚荣  // CC 12-13 登场：新唐书·渤海传：保东牟山
    gen_charles_martel: { birth: 688, death: 741 },        // 查理马特
    lingwu_guoziyi: { birth: 697, death: 781 },            // 郭子仪
    hepan_gaoxianzhi: { birth: 702, death: 755, kaoju: '推定' },          // 高仙芝
    zhuozhou_anlushan: { birth: 703, death: 757 },         // 安禄山
    gaoliang_geshuhan: { birth: 704, death: 757, kaoju: '推定' },         // 哥舒翰
    shanzhou_wangzhongsi: { birth: 705, death: 749, kaoju: '异说' },      // 王忠嗣
    liwang_liguangbi: { birth: 708, death: 764 },          // 李光弼
    liang_d_zhangxun: { birth: 709, death: 757 },          // 张巡
    pingyuan_yanzhenqing: { birth: 709, death: 784, kaoju: '异说' },      // 颜真卿
    qianzhou_lisheng: { birth: 727, death: 793 },          // 李晟
    yangtong_chisongdezan: { birth: 742, death: 797 },     // 赤松德赞
    gen_charlemagne: { birth: 748, death: 814, kaoju: '异说' },           // 查理曼
    zizhou_wangjian: { birth: 847, death: 918 },           // 王建
    gen_alfred_great: { birth: 849, death: 899, kaoju: '异说' },          // 阿尔弗雷德大帝
    dang_d_zhuwen: { birth: 852, death: 912 },             // 朱温
    wuyue_qianliu: { birth: 852, death: 932 },             // 钱镠
    shatuo_likeyong: { birth: 856, death: 908 },           // 李克用
    liao_d_yelvabaoji: { birth: 872, death: 926 },         // 耶律阿保机
    yingzhou_d2_licunxu: { birth: 885, death: 926 },       // 李存勖
    li_bian: { birth: 889, death: 943 },                   // 李昪
    dai_d_shijingtang: { birth: 892, death: 942 },         // 石敬瑭
    tongzhou_liuzhiyuan: { birth: 895, death: 948 },       // 刘知远
    gen_otto_great: { birth: 912, death: 973 },            // 奥托一世
    chanzhou_chairong: { birth: 921, death: 959 },         // 柴荣
    song_zhaokuangyin: { birth: 927, death: 976 },         // 赵匡胤
    heng1_yangye: { birth: 932, death: 986, kaoju: '异说' },              // 杨业
    shule_aersilan: { birth: 940, death: 998, kaoju: '推定' },            // 阿尔斯兰（阿里·阿尔斯兰汗）
    goryeo_jianghanzan: { birth: 948, death: 1031 },       // 姜邯赞
    gen_basil_ii: { birth: 958, death: 1025 },             // 巴西尔二世
    dangxiang_liyuanhao: { birth: 1003, death: 1048 },     // 李元昊
    zhai_han_diqing: { birth: 1008, death: 1057 },         // 狄青
    gen_alfonso_vi: { birth: 1040, death: 1109 },          // 阿方索六世
    gen_el_cid: { birth: 1043, death: 1099 },              // 熙德
    dajin_wanyanaguda: { birth: 1068, death: 1123 },       // 完颜阿骨打
    mohe_wanyanzonghan: { birth: 1080, death: 1137 },      // 完颜宗翰
    xiliao_yelvdashi: { birth: 1087, death: 1143, kaoju: '异说' },        // 耶律大石
    sizhou_hanshizhong: { birth: 1089, death: 1151 },      // 韩世忠
    fengzhou_wujie: { birth: 1093, death: 1139 },          // 吴玠
    yingzhou_d_liuqi: { birth: 1098, death: 1162 },        // 刘锜
    jurchen_wanyanzongbi: { birth: 1098, death: 1148, kaoju: '推定' },    // 完颜宗弼（金兀术）
    yanchuan_d_yuefei: { birth: 1103, death: 1142 },       // 岳飞
    gen_afonso_henriques: { birth: 1109, death: 1185, kaoju: '异说' },    // 阿方索一世
    ayoubu_salaheding: { birth: 1138, death: 1193, kaoju: '异说' },       // 萨拉丁
    changshaguo_xinqiji: { birth: 1140, death: 1207 },     // 辛弃疾
    gen_minamoto_yoritomo: { birth: 1147, death: 1199 },   // 源赖朝
    fujiwara_yuanyijing: { birth: 1159, death: 1189 },     // 源义经
    zhadalan_zhamuhe: { birth: 1161, death: 1205 },        // 札木合
    menggu_d_chengjisihan: { birth: 1162, death: 1227 },   // 成吉思汗（生年取通行 1162）
    houliao_yelvliuge: { birth: 1165, death: 1220 },       // 耶律留哥
    jalair_muhuali: { birth: 1170, death: 1223 },          // 木华黎
    dongxia_puxianwannu: { birth: 1170, death: 1233, kaoju: '推定' },     // 蒲鲜万奴
    gen_alfonso_ix: { birth: 1171, death: 1230 },          // 阿方索九世
    muertan_naxierding: { birth: 1175, death: 1228, kaoju: '推定' },      // 纳西尔丁·卡巴恰
    wuliangha_subutai: { birth: 1176, death: 1248 },       // 速不台
    gen_kuchlug: { birth: 1180, death: 1218, kaoju: '推定' },             // 屈出律
    borjigin_tuolei: { birth: 1191, death: 1232, kaoju: '异说' },         // 拖雷
    gen_frederic_ii: { birth: 1194, death: 1250 },         // 腓特烈二世（神圣罗马）
    zaoyang_d_menggong: { birth: 1195, death: 1246 },      // 孟珙
    gen_fernando_iii: { birth: 1201, death: 1252, kaoju: '异说' },        // 费尔南多三世
    gen_batu: { birth: 1207, death: 1256, kaoju: '异说' },                // 拔都
    // ── 2026-11-26 UU 九幕 v3 补将生卒 ──
    menggu_d_salita: { birth: 1190, death: 1232, kaoju: '异说' }, // 撒礼塔：1231 征高丽，1232 卒于军（生年估）
    jinzhang_baidaer: { birth: 1200, death: 1250, kaoju: '异说' }, // 拜答儿：察合台子，1241 莱格尼察（生卒估）
    menggu_d_baiju: { birth: 1200, death: 1260, kaoju: '异说' }, // 拜住：驻波斯万户，1243 克塞山（生卒估）
    menggu_d_wulianghetai: { birth: 1201, death: 1272 }, // 兀良合台：速不台子
    yuan_d_hudu: { birth: 1230, death: 1290, kaoju: '异说' }, // 忽都：1277 牙嵩延（生卒估）
    yuan_d_xindu: { birth: 1220, death: 1285, kaoju: '异说' }, // 忻都：1281 弘安东路军（《元史》；生卒估）
    yuan_d_hubilie: { birth: 1215, death: 1294 },          // 忽必烈
    asaibaijiang_xuliewu: { birth: 1218, death: 1265, kaoju: '异说' },    // 旭烈兀
    yilihanguo_d_chupan: { birth: 1262, death: 1327 },  // 出班
    gen_alexander_nef: { birth: 1221, death: 1263 },       // 涅夫斯基
    luosi_dmitry_aleksandrovich: { birth: 1250, death: 1294 },  // 德米特里·亚历山德罗维奇（诺夫哥罗德王公）
    xinbuli_boiorix: { birth: -160, death: -101, debut: -105, kaoju: '推定' },  // 波伊奥里克斯（辛布里王）  // CC 12-13 登场：阿劳西奥之战
    awaer_bayan: { birth: 562, death: 602, kaoju: '推定' },  // 巴彦（阿瓦尔可汗）
    baizanting_belisarius: { birth: 505, death: 565, kaoju: '推定' },  // 贝利撒留
    chenla_bhavavarman: { birth: 550, death: 600, kaoju: '推定' },  // 拔婆跋摩一世
    boximiya_wallenstein: { birth: 1583, death: 1634 },  // 华伦斯坦
    luxitaniya_viriathus: { birth: -180, death: -139, kaoju: '推定' },  // 维里亚图斯
    tuoerkete_topiltzin: { birth: 900, death: 947, kaoju: '推定' },  // 托皮尔岑
    yadian_gongguo_otto: { birth: 1170, death: 1234, kaoju: '推定' },  // 拉罗什
    mayapan_hunac_ceel: { birth: 1220, death: 1300, kaoju: '推定' },  // 胡纳克
    songhai_askia_muhammad: { birth: 1443, death: 1538 },  // 阿斯基亚
    shahi_jayapala: { birth: 940, death: 1002, kaoju: '推定' },  // 贾亚帕拉
    xisa_chastana: { birth: 60, death: 130, kaoju: '推定' },  // 查斯塔纳
    ante_boz: { birth: 350, death: 376, kaoju: '推定' },  // 博兹
    suweihui_requiarius: { birth: 430, death: 500, kaoju: '推定' },  // 雷基亚尔
    baizanting_nikephoros_phokas: { birth: 912, death: 969 },  // 尼基弗鲁斯
    yibiluliya_pharnavaz: { birth: -329, death: -237, kaoju: '推定' },  // 法尔纳瓦兹一世
    gelujiya_erekle_ii: { birth: 1720, death: 1798 },  // 埃雷克莱二世
    litaowan_ostrogski: { birth: 1460, death: 1530 },  // 奥斯特罗格斯基
    wulaertu_davit_bek: { birth: 1650, death: 1730, kaoju: '推定' },  // 达维德
    yicha_canek: { birth: 1540, death: 1600, kaoju: '推定' },  // 卡内克
    mengjiala_shamsuddin: { birth: 1300, death: 1358, kaoju: '推定' },  // 沙姆斯丁
    habusibao_eugene: { birth: 1663, death: 1736 },  // 欧根亲王
    gesake_khmelnytsky: { birth: 1595, death: 1657 },  // 赫梅利尼茨基
    bfe_vetilius: { birth: -200, death: -147, kaoju: '推定' },  // 维特里乌斯
    bfe_garcilaso: { birth: 1501, death: 1536 },  // 加西拉索
    bfe_michael_epirus: { birth: 1170, death: 1215, kaoju: '推定' },  // 米海尔一世
    bfe_siyaj_kak: { birth: 340, death: 402, kaoju: '推定' },  // 西亚赫卡克
    bfe_spearthrower_owl: { birth: 350, death: 439, debut: 374, kaoju: '推定' },  // 掷矛鸮  // CC 12-13 登场：蒂卡尔石碑：374年即位
    bfe_netimeras: { birth: 960, death: 1020, debut: 1009, kaoju: '推定' },  // 内蒂梅尔  // CC 12-13 登场：奎德林堡年鉴1009
    laqiweiwu_yanushi: { birth: 1612, death: 1655 },  // 雅努什拉齐维乌
    sibolaituo_guido: { birth: 855, death: 894, kaoju: '推定' },  // 圭多三世
    bfe_agallianos: { birth: 680, death: 727, kaoju: '推定' },  // 阿加利诺斯
    bfe_krakus: { birth: 350, death: 420, kaoju: '推定' },  // 克拉库斯（传说）
    bfe_dinga_cisse: { birth: 300, death: 380, kaoju: '推定' },  // 丁加西塞（传说）
    bfe_dewawarman: { birth: 100, death: 168, debut: 131, kaoju: '推定' },  // 德瓦瓦尔曼  // CC 12-13 登场：后汉书：永建六年叶调王便遣使
    bfe_joseph_brant: { birth: 1743, death: 1807 },  // 约瑟夫布兰特
    bfe_divico: { birth: -160, death: -58, debut: -58, kaoju: '推定' },  // 迪维科  // CC 12-13 登场：高卢战记1.13
    bfe_arminius: { birth: -18, death: 21 },  // 阿米尼乌斯
    bfe_kinizsi: { birth: 1432, death: 1494 },  // 基尼日
    bfe_jezzar: { birth: 1720, death: 1804, kaoju: '推定' },  // 贾扎尔
    bfe_narses: { birth: 478, death: 573, kaoju: '推定' },  // 纳尔塞斯
    bfe_stilicho: { birth: 359, death: 408 },  // 斯提利科
    bfe_gleb_beloozero: { birth: 1237, death: 1278 },  // 格列布
    bfe_boudica: { birth: 25, death: 61, debut: 60, kaoju: '推定' },  // 布狄卡  // CC 12-13 登场：塔西佗《编年史》14.31
    bfe_triarius: { birth: -110, death: -55, kaoju: '推定' },  // 特里阿里乌斯：前 78–67 年任职有载，生卒无载
    bfe_chelyadnin: { birth: 1450, death: 1514, kaoju: '推定' },  // 切利亚德宁
    bfe_mustafa_ii: { birth: 1664, death: 1703 },  // 穆斯塔法二世
    bfe_perozes: { birth: 500, death: 530, kaoju: '推定' },  // 佩罗泽斯
    bfe_mansfeld: { birth: 1580, death: 1626 },  // 曼斯菲尔德
    bfe_sonni_baru: { birth: 1450, death: 1500, kaoju: '推定' },  // 桑尼巴鲁
    bfe_agha_mohammad: { birth: 1742, death: 1797 },  // 阿迦穆罕默德
    bfe_kehaya_mustafa: { birth: 1770, death: 1830, kaoju: '推定' },  // 穆斯塔法（凯哈亚）
    bfe_abdulaziz_crete: { birth: 900, death: 961, kaoju: '推定' },  // 阿齐兹（克里特埃米尔）
    eluosi_diguo_apraksin: { birth: 1659, death: 1728 },  // 阿普拉克辛
    bfe_peter_delyan: { birth: 1000, death: 1041, kaoju: '推定' },  // 彼得德良
    bfe_vitalian: { birth: 460, death: 520, kaoju: '推定' },  // 维塔利安
    bfe_alexios_branas: { birth: 1130, death: 1187, kaoju: '推定' },  // 布拉纳斯
    bfe_taycanamo: { birth: 850, death: 950, kaoju: '推定' },  // 塔卡伊纳莫（传说）
    bfe_maniakes: { birth: 998, death: 1043, kaoju: '推定' },  // 马尼亚克
    bfe_rhetogenes: { birth: -190, death: -133, kaoju: '推定' },  // 雷图格诺斯
    bfe_purnavarman: { birth: 375, death: 434, debut: 400, kaoju: '推定' },  // 普尔纳跋摩  // CC 12-13 登场：图古碑
    bfe_apokaukos: { birth: 940, death: 1000, kaoju: '推定' },  // 阿波卡夫
    baizanting_thomas: { birth: 1409, death: 1465 },  // 巴列奥略
    bfe_maroboduus: { birth: -30, death: 37, debut: -9, kaoju: '推定' },  // 马罗博杜斯  // CC 12-13 登场：维莱乌斯2.108
    yili_bato: { birth: -30, death: 9, kaoju: '推定' },  // 巴托
    daqiya_burebista: { birth: -100, death: -44, kaoju: '推定' },  // 布雷比斯塔
    danmai_christian_iv: { birth: 1577, death: 1648 },  // 克里斯蒂安四世
    gen_rurik: { birth: 830, death: 879, kaoju: '推定' },   // 留里克（生卒为传统推定；862 据拉多加/诺夫哥罗德）
    gen_sineus: { birth: 840, death: 864, debut: 862, kaoju: '推定' },  // 西涅乌斯（留里克之弟，862 据白湖；卒年 864 见《往年纪事》，生年为推定）  // CC 12-13 登场：往年纪事
    mamuluke_baibaisi: { birth: 1223, death: 1277, kaoju: '异说' },       // 拜巴尔斯
    khon_basiba: { birth: 1235, death: 1280 },             // 八思巴
    merkit_boyan: { birth: 1236, death: 1295, kaoju: '推定' },            // 伯颜
    shenshi_wentianxiang: { birth: 1236, death: 1283 },    // 文天祥
    yamato_nanmuzhengcheng: { birth: 1294, death: 1336 },  // 楠木正成
    yamato_sakanouenotamuramaro: { birth: 758, death: 811 },  // 坂上田村麻吕（征夷大将军）
    ashikaga_zulizunshi: { birth: 1305, death: 1358 },     // 足利尊氏
    zhangshicheng_zhangshicheng: { birth: 1321, death: 1367 }, // 张士诚
    huai_zhuyuanzhang: { birth: 1328, death: 1398 },       // 朱元璋
    da_yuan_kuokuotiemuer: { birth: 1330, death: 1375, kaoju: '推定' },   // 扩廓帖木儿（王保保）
    chizhou_changyuchun: { birth: 1330, death: 1369 },     // 常遇春
    gen_black_prince: { birth: 1330, death: 1376, debut: 1346 },        // 黑太子
    xuan_xuda: { birth: 1332, death: 1385 },               // 徐达
    joseon_lichenggui: { birth: 1335, death: 1408 },       // 李成桂
    zhaowu_timuermieli: { birth: 1175, death: 1231, kaoju: '推定' },      // 帖木儿灭里
    gen_qutlugh: { birth: 1335, death: 1385, kaoju: '推定' },             // 忽都鲁（费尔干纳割据统治者）
    tiemuer_tiemuer: { birth: 1336, death: 1405 },         // 帖木儿
    pingnan_muying: { birth: 1345, death: 1392 },          // 沐英
    ganden_zongkaba: { birth: 1357, death: 1419 },         // 宗喀巴
    ming_d_zhudi: { birth: 1360, death: 1424 },            // 朱棣
    jinan_tiexuan: { birth: 1366, death: 1402 },           // 铁铉
    jianwen_xuhuizu: { birth: 1368, death: 1407 },  // 徐辉祖
    gen_frederick_i_nuremberg: { birth: 1371, death: 1440 }, // 腓特烈一世（勃兰登堡选侯）
    gen_henry_v: { birth: 1386, death: 1422 },             // 亨利五世
    yi_yuqian: { birth: 1398, death: 1457 },               // 于谦
    ming_yanghong: { birth: 1381, death: 1451 },           // 杨洪（宣府总兵）
    hou_zhou_guowei: { birth: 904, death: 954 },           // 郭威（后周太祖）
    song_lijilong: { birth: 950, death: 1005 },            // 李继隆（北宋）
    gen_charles_vii: { birth: 1403, death: 1461 },         // 查理七世
    // 卒时仅 19 岁：按「生年 + 20」会被整段掐掉（1432 > 1431）→ 显式登场年＝1429 解奥尔良之围（17 岁）
    gen_joanofarc: { birth: 1412, death: 1431 },  // 圣女贞德（生年取传统 1412）
    osman_mehmed_ii: { birth: 1432, death: 1481 },         // 穆罕默德二世
    an_xibanni: { birth: 1451, death: 1510 },              // 昔班尼
    dayu_wangshouren: { birth: 1472, death: 1529 },        // 王守仁
    xibanya_pisaluo: { birth: 1478, death: 1541, debut: 1528, kaoju: '异说' },         // 皮萨罗  // CC 12-13 登场：第二次航行抵通贝斯
    xibanya_aerwa: { birth: 1507, death: 1582 },  // 阿尔瓦公爵（费尔南多·阿尔瓦雷斯·德·托莱多）
    wende_johnfriedrich: { birth: 1503, death: 1554 },  // 萨克森选侯 约翰腓特烈
    wende_hengist: { birth: 400, death: 488, kaoju: '推定' },  // 亨吉斯特（半史，生卒无考）
    old_saxons_hessi: { birth: 735, death: 804 },  // 赫西
    wende_heinrich_loewe: { birth: 1129, death: 1195 },  // 狮子亨利
    babuer_babuer: { birth: 1483, death: 1530 },           // 巴布尔
    aki_maoliyuanjiu: { birth: 1497, death: 1571 },        // 毛利元就
    xindu_bahelamuhan: { birth: 1501, death: 1561, kaoju: '推定' },       // 巴赫拉姆汗（拜拉姆·汗）
    qian_d_yudayou: { birth: 1503, death: 1579 },          // 俞大猷
    tumed_andahan: { birth: 1507, death: 1582, kaoju: '异说' },           // 俺答汗
    otomo_d_lihuadaoxue: { birth: 1513, death: 1585 },     // 立花道雪
    sagami_beitiaoshikang: { birth: 1515, death: 1571 },   // 北条氏康
    hantawadi_mangyinglong: { birth: 1516, death: 1581 },  // 莽应龙
    jinchuan_jinchuanyiyuan: { birth: 1519, death: 1560 }, // 今川义元
    kai_wutianxinxuan: { birth: 1521, death: 1573 },       // 武田信玄
    jinzhou_lichengliang: { birth: 1526, death: 1615 },    // 李成梁
    qi_d_qijiguang: { birth: 1528, death: 1588 },          // 戚继光
    echigo_shangshanqianxin: { birth: 1530, death: 1578 }, // 上杉谦信
    owari_zhitianxinchang: { birth: 1534, death: 1582 },   // 织田信长
    oda_takigawa: { birth: 1525, death: 1586 },  // 泷川一益
    hashiba_fengchenxiuji: { birth: 1537, death: 1598 },   // 丰臣秀吉
    mowoer_akeba: { birth: 1542, death: 1605 },            // 阿克巴
    edo_dechuanjiakang: { birth: 1543, death: 1616 },      // 德川家康
    sambyeol_lishunchen: { birth: 1545, death: 1598 },     // 李舜臣
    satsuma_daojinjiajiu: { birth: 1547, death: 1587 },    // 岛津家久
    siam_nalixuan: { birth: 1555, death: 1605, kaoju: '异说' },           // 纳黎萱
    manzhou_nuerhachi: { birth: 1559, death: 1626 },       // 努尔哈赤
    houjin_eyidu: { birth: 1562, death: 1621 },  // 额亦都
    date_d_yidazhengzong: { birth: 1567, death: 1636 },    // 伊达政宗
    sanada_d_zhentianxingcun: { birth: 1567, death: 1615 },// 真田幸村
    toyotomi_asai_chacha: { birth: 1567, death: 1615 },     // 浅井茶茶（淀殿）：1567 生，1615 大坂城落自尽
    tujia_d_qinliangyu: { birth: 1574, death: 1648 },      // 秦良玉
    mao_wenlong_maowenlong: { birth: 1576, death: 1629 },  // 毛文龙
    zu_d_yuanchonghuan: { birth: 1584, death: 1630 },      // 袁崇焕
    longwu_huangdaozhou: { birth: 1585, death: 1646 },     // 黄道周
    jingjiang_qushisi: { birth: 1590, death: 1650, kaoju: '异说' },       // 瞿式耜
    aisin_d_huangtaiji: { birth: 1592, death: 1643 },      // 皇太极
    heng_hetengjiao: { birth: 1592, death: 1649 },         // 何腾蛟
    sunqin_sunchuanting: { birth: 1593, death: 1643 },     // 孙传庭
    luming_luxiangsheng: { birth: 1600, death: 1639 },     // 卢象升
    suzhou_d_shikefa: { birth: 1602, death: 1645 },        // 史可法
    dashun_lizicheng: { birth: 1606, death: 1645 },        // 李自成
    daxi_ming_zhangxianzhong: { birth: 1606, death: 1647 },// 张献忠
    manzhou_d_duoergun: { birth: 1612, death: 1650 },      // 多尔衮
    linyu_wusangui: { birth: 1612, death: 1678 },          // 吴三桂
    lujian_zhanghuangyan: { birth: 1620, death: 1664 },    // 张煌言
    wenling_shilang: { birth: 1621, death: 1696 },         // 施琅
    guizhou_lidingguo: { birth: 1621, death: 1662 },       // 李定国
    ming_zheng_zhengchenggong: { birth: 1624, death: 1662 },// 郑成功
    bolan_suobiesiji: { birth: 1629, death: 1696 },        // 索别斯基
    oirat_ming_gaerdan: { birth: 1645, death: 1697, kaoju: '异说' },      // 噶尔丹
    geng_gengjingzhong: { birth: 1644, death: 1682 },      // 耿精忠
    eluosi_diguo_peter: { birth: 1672, death: 1725 },      // 彼得大帝
    weiyuan_d_niangengyao: { birth: 1679, death: 1726, kaoju: '异说' },   // 年羹尧
    qinghai_yuezhongqi: { birth: 1686, death: 1754 },      // 岳钟琪
    agui: { birth: 1717, death: 1797 },                    // 阿桂
    tuerhute_wobaxi: { birth: 1744, death: 1774, kaoju: '异说' },         // 渥巴锡
    bailian_wangconger: { birth: 1777, death: 1798 },      // 王聪儿
    taiping_shidakai: { birth: 1831, death: 1863 },        // 石达开
    // ── 失载武将：按主人定的「事件逆推黄金年龄法」批量估算（2026-10-15）──
    gen_hiawatha: { birth: 1400, death: 1455, kaoju: '推定' },  // 海华沙
    gen_minchancaman: { birth: 1430, death: 1480, kaoju: '推定' },  // 明查凯曼
    gen_tzitzipandaquare: { birth: 1430, death: 1479, kaoju: '推定' },  // 齐齐潘达夸雷
    gen_cuchacique: { birth: 1540, death: 1595, kaoju: '推定' },  // 库查西克
    gen_casimiro_bigua: { birth: 1819, death: 1874, kaoju: '推定' },  // 比格
    gen_stuyvesant: { birth: 1612, death: 1672, kaoju: '异说' },  // 斯泰弗森特
    gen_champlain: { birth: 1567, death: 1635, kaoju: '异说' },  // 尚普兰
    gen_urdaneta: { birth: 1498, death: 1568, debut: 1525, kaoju: '异说' },  // 乌尔达内塔  // CC 12-13 登场：随洛艾萨远征
    gen_gajah_mada: { birth: 1290, death: 1364 },  // 加查马达
    gen_sumanguru: { birth: 1170, death: 1235, kaoju: '推定' },  // 苏曼古鲁
    ghana_tongka_manin: { birth: 1030, death: 1100, kaoju: '推定' },  // 马宁（加纳帝国末代有载君主；al-Bakri 1067/68 在位，生卒史无载、推定）
    gen_bohemond: { birth: 1054, death: 1111 },  // 博希蒙德
    gen_shi_chaoyi: { birth: 725, death: 763, kaoju: '推定' },  // 史朝义（卒年763自缢于广阳，生年史无载，推定）
    gen_sayf_al_dawla: { birth: 916, death: 967 },  // 赛弗道莱（哈姆丹王朝阿勒颇埃米尔）
    gen_toghtekin: { birth: 1062, death: 1128, kaoju: '异说' },  // 图格特金（大马士革突厥总督）
    gen_sangrama_vijayottungavarman: { birth: 985, death: 1035, kaoju: '推定' },  // 桑格拉玛·维阇耶东伽跋摩（1025年被朱罗俘虏，生卒史无载，推定）
    gen_edward_longshanks: { birth: 1239, death: 1307 },  // 长腿爱德华
    gen_robert_guiscard: { birth: 1015, death: 1085 },  // 吉斯卡尔
    gen_yodit: { birth: 940, death: 1000, kaoju: '推定' },  // 尤迪特
    gen_osman_i: { birth: 1258, death: 1326, kaoju: '异说' },  // 奥斯曼一世
    gen_brasidas: { birth: -465, death: -422, kaoju: '推定' },  // 巴西达斯
    gen_lysander: { birth: -445, death: -395, kaoju: '推定' },  // 吕山德
    gen_parmenion: { birth: -400, death: -330, kaoju: '推定' },  // 帕曼纽
    gen_perdiccas: { birth: -355, death: -320, kaoju: '异说' },  // 佩尔狄卡斯（尼罗河渡河失败后被部将所杀；按低年代学前320，与编年史同口径）
    bfe_cb_maqidun_1: { birth: -361, death: -316, kaoju: '推定' },  // 欧墨涅斯（卡迪亚人；伽比埃奈战后被银盾兵执送安提柯处死，卒年四十五，普鲁塔克《欧迈尼斯传》20）
    qin_mengao: { birth: -300, death: -240, kaoju: '推定' },  // 蒙骜（生年不详推定；始皇七年卒，《史记·秦始皇本纪》）
    // ── 2026-11-13 编年史第一、二段补将 ──
    // ── 2026-11-13 0 据点势力补将（泛指武将生卒取势力存续期，供在场判定）──
    bfe_cb_barakzai_afghan_1: { birth: 1816, death: 1847, kaoju: '推定' },  // 阿克巴尔汗
    bfe_cb_zand_dynasty_1: { birth: 1769, death: 1794, kaoju: '推定' },  // 卢特夫阿里汗
    bfe_cb_aq_qoyunlu_1: { birth: 1423, death: 1478, kaoju: '推定' },  // 乌尊哈桑
    bfe_cb_crete_emirate_1: { birth: 790, death: 855, kaoju: '推定' },  // 阿布·哈夫斯
    bfe_cb_tahirid_1: { birth: 776, death: 822, kaoju: '推定' },  // 塔希尔·本·侯赛因
    bfe_cb_huanchu_1: { birth: 369, death: 404, kaoju: '推定' },  // 桓玄
    bfe_cb_gallic_empire_1: { birth: 230, death: 290, kaoju: '推定' },  // 泰特里库斯一世
    zhongshan_simazhou: { birth: -360, death: -300, kaoju: '推定' },  // 司马赒
    corcyra_meiciades: { birth: -480, death: -420, kaoju: '推定' },  // 梅基阿德斯
    argos_thrasyllus: { birth: -460, death: -400, kaoju: '推定' },  // 斯拉叙卢斯
    arcadia_lycomedes: { birth: -410, death: -366, kaoju: '推定' },  // 吕科墨德斯
    plataea_eupompides: { birth: -470, death: -420, kaoju: '推定' },  // 欧蓬皮德斯
    paeonia_shouling: { birth: -552, death: -507, kaoju: '推定' },  // 佩奥尼亚武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    messenia_shouling: { birth: -504, death: -459, kaoju: '推定' },  // 美塞尼亚武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    rhodes_shouling: { birth: -345, death: -300, kaoju: '推定' },  // 罗得武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    linhu_shouling: { birth: -340, death: -295, debut: -306, kaoju: '推定' },  // 林胡武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）  // CC 12-13 登场：史记·赵世家
    chalcis_shouling: { birth: -486, death: -441, kaoju: '推定' },  // 卡尔基斯武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    methone_shouling: { birth: -394, death: -349, kaoju: '推定' },  // 梅托涅武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    epidaurus_shouling: { birth: -459, death: -414, kaoju: '推定' },  // 埃皮道鲁斯武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    lycia_shouling: { birth: -584, death: -539, kaoju: '推定' },  // 吕基亚武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    dolopes_shouling: { birth: -515, death: -470, kaoju: '推定' },  // 多洛佩斯武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    thasos_shouling: { birth: -503, death: -458, kaoju: '推定' },  // 萨索斯武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    melos_shouling: { birth: -456, death: -411, kaoju: '推定' },  // 米洛斯武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    mytilene_shouling: { birth: -468, death: -423, kaoju: '推定' },  // 米蒂利尼武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    mantinea_shouling: { birth: -425, death: -380, kaoju: '推定' },  // 曼丁尼亚武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    kesaiya_shouling: { birth: -364, death: -319, kaoju: '推定' },  // 科塞亚武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    malli_shouling: { birth: -365, death: -320, kaoju: '推定' },  // 马利武将（泛指，按编年史战年推定：战年前40岁生、战后5年卒）
    lagoniya_leotychidas: { birth: -545, death: -469, kaoju: '推定' },  // 列奥提基达斯（前491–前476 在位，流亡卒于泰盖亚）
    lagoniya_archidamus_ii: { birth: -510, death: -427, kaoju: '推定' },  // 阿基达穆斯二世（前469–前427 在位）
    lagoniya_agis_ii: { birth: -470, death: -400, kaoju: '推定' },  // 阿基斯二世（前427–前400 在位）
    lagoniya_callicratidas: { birth: -440, death: -406, kaoju: '推定' },  // 卡利克拉提达斯（阿吉努萨伊阵亡）
    lagoniya_phoebidas: { birth: -420, death: -377, kaoju: '推定' },  // 福比达斯（前377 战死于泰斯皮埃，色诺芬《希腊史》V.4.45）
    lagoniya_archidamus_iii: { birth: -400, death: -338, kaoju: '推定' },  // 阿基达穆斯三世（前338 战死于意大利曼杜里亚）
    lagoniya_teleutias: { birth: -430, death: -381, kaoju: '推定' },  // 特琉提亚斯（奥林索斯城下战死）
    xila_paches: { birth: -470, death: -427, kaoju: '推定' },  // 帕凯斯（受审时于庭上自刃，普鲁塔克《尼西亚斯传》6）
    xila_cleomedes: { birth: -460, death: -400, kaoju: '推定' },  // 克莱奥梅德斯（前416 米洛斯）
    corinth_timanor: { birth: -480, death: -420, kaoju: '推定' },  // 提马诺尔（前435 琉喀墨）
    corinth_xenocleides: { birth: -480, death: -420, kaoju: '推定' },  // 克塞诺克利德斯（前433 叙博塔）
    lagoniya_agesipolis_i: { birth: -410, death: -380, kaoju: '推定' },  // 阿格西波利斯一世（前395 幼年即位，前380 卒）
    xila_callias: { birth: -480, death: -432, kaoju: '推定' },  // 卡利亚斯（波提狄亚阵亡）
    xila_myronides: { birth: -510, death: -440, kaoju: '推定' },  // 米隆尼德斯（前479 普拉提亚使节，前457 奥诺菲塔）
    xila_tolmides: { birth: -500, death: -447, kaoju: '推定' },  // 托尔米德斯（科罗尼亚战死）
    xila_thrasybulus: { birth: -440, death: -388, kaoju: '推定' },  // 斯拉叙布卢斯（前388 死于阿斯彭杜斯）
    xila_iphicrates: { birth: -418, death: -353, kaoju: '推定' },  // 伊菲克拉特斯
    xila_timotheus: { birth: -415, death: -354, kaoju: '推定' },  // 提莫修斯
    boootiya_pagondas: { birth: -480, death: -410, kaoju: '推定' },  // 帕贡达斯（前424 德利乌姆）
    yili_bardylis: { birth: -448, death: -358, kaoju: '推定' },  // 巴尔迪利斯（琉善载年九十犹战）
    yili_teuta: { birth: -260, death: -227 },  // 图塔
    maqidun_coenus: { birth: -370, death: -326, kaoju: '推定' },  // 科伊诺斯（希发西斯河畔劝还后病卒，阿里安 VI.2）
    qin_jiu: { birth: -300, death: -240, kaoju: '推定' },  // 摎（生卒不详推定；前256 攻西周）
    qin_teng: { birth: -290, death: -210, kaoju: '推定' },  // 腾（生卒不详推定；前230 灭韩）
    qin_wangben: { birth: -260, death: -210, kaoju: '推定' },  // 王贲（生卒不详推定；前225 灌大梁，前222 定辽东，前221 灭齐）
    gen_artemisia: { birth: -520, death: -460, kaoju: '推定' },  // 阿尔特米西亚
    halikanasu_memnon: { birth: -380, death: -333 },  // 门农
    gen_artaphernes: { birth: -530, death: -485, kaoju: '推定' },  // 阿尔塔弗涅斯
    gen_aristides: { birth: -530, death: -468 },  // 阿里斯提德
    gen_cleitus: { birth: -375, death: -328, kaoju: '推定' },  // 克雷图斯
    gen_datis: { birth: -535, death: -490, kaoju: '推定' },  // 达提斯
    gen_carpini: { birth: 1182, death: 1252, kaoju: '异说' },  // 柏朗嘉宾
    jiaohuangguo_cesare: { birth: 1475, death: 1507 },  // 切萨雷
    gen_philip_ii: { birth: -382, death: -336 },  // 腓力二世（马其顿）
    gen_kestutis: { birth: 1297, death: 1382 },  // 科斯图提斯
    gen_ivaylo: { birth: 1240, death: 1281, kaoju: '推定' },  // 伊瓦伊洛
    gen_kotyan: { birth: 1180, death: 1241, kaoju: '推定' },  // 忽炭汗
    gen_girgen: { birth: 1185, death: 1242, debut: 1227, kaoju: '推定' },  // 吉尔根汗  // CC 12-13 登场：米尔科夫库曼主教区
    gen_pacanchiq: { birth: 1500, death: 1555, kaoju: '推定' },  // 帕坎奇克
    gen_cunhambebe: { birth: 1510, death: 1555, kaoju: '推定' },  // 昆汉贝贝
    gen_galvarino: { birth: 1525, death: 1557, kaoju: '推定' },  // 加尔瓦里诺
    gen_guacolda: { birth: 1530, death: 1557, kaoju: '推定' },  // 瓜科尔达
    gen_john_fearless: { birth: 1371, death: 1419 },  // 无畏的约翰
    gen_bernard_armagnac: { birth: 1360, death: 1418 },  // 贝尔纳七世
    gen_gilbert: { birth: 1243, death: 1295 },  // 吉尔伯特
    gen_alaric: { birth: 370, death: 410 },  // 亚拉里克
    gen_ataulf: { birth: 374, death: 415, kaoju: '异说' },  // 阿陶尔夫
    gen_philip_good: { birth: 1396, death: 1467 },  // 好人菲利普
    gen_dafydd: { birth: 1238, death: 1283 },  // 戴菲德
    gen_llywelyn: { birth: 1223, death: 1282 },  // 卢埃林
    gen_dinhle: { birth: 1385, death: 1427, kaoju: '推定' },  // 丁礼
    gen_gidajan: { birth: 1130, death: 1185, kaoju: '推定' },  // 吉达扬
    gen_thoros: { birth: 1120, death: 1169, kaoju: '推定' },  // 托罗斯二世
    gen_dagnajan: { birth: 870, death: 925, kaoju: '推定' },  // 达格纳詹
    gen_maha_thiha_thura: { birth: 1720, death: 1800, kaoju: '异说' },  // 摩诃悉都
    gen_sang_nila_utama: { birth: 1270, death: 1347, debut: 1299, kaoju: '推定' },  // 桑尼拉乌他马  // CC 12-13 登场：马来纪年
    gen_rajaram: { birth: 1670, death: 1700 },  // 拉贾拉姆
    gen_epaminondas: { birth: -418, death: -362, kaoju: '异说' },  // 伊巴密浓达
    dibisi_phoinix: { birth: -360, death: -310, kaoju: '推定' },  // 菲尼克斯
    gen_villaret: { birth: 1270, death: 1327, kaoju: '推定' },  // 维拉雷
    gen_cangrande: { birth: 1291, death: 1329 },  // 坎格兰德
    gen_ansgar: { birth: 801, death: 865 },  // 安斯加尔
    yipilusi_piluoshi: { birth: -319, death: -272, kaoju: '异说' },  // 皮洛士
    gen_leonidas: { birth: -540, death: -480 },  // 列奥尼达
    maqidun_antipater: { birth: -397, death: -319, kaoju: '异说' },  // 安提帕特
    maqidun_craterus: { birth: -370, death: -321 },  // 克拉特罗斯
    gen_dragan: { birth: 1330, death: 1385, kaoju: '推定' },  // 德拉甘
    gen_charles_ix: { birth: 1550, death: 1611 },  // 卡尔九世
    gen_henry_borwin: { birth: 1150, death: 1227, kaoju: '推定' },  // 博尔温
    gen_willem_juliette: { birth: 1299, death: 1361, kaoju: '异说' },  // 威廉一世
    gen_ugolino: { birth: 1220, death: 1289 },  // 乌戈里诺
    gen_roger_i: { birth: 1031, death: 1101 },  // 罗杰
    gen_eleanor: { birth: 1347, death: 1404 },  // 埃莱奥诺拉
    gen_idris_i: { birth: 745, death: 791, debut: 788, kaoju: '推定' },  // 伊德里斯  // CC 12-13 登场：抵瓦卢比利斯
    gen_vyshnevetsky: { birth: 1516, death: 1563, debut: 1556, kaoju: '推定' },  // 拜达  // CC 12-13 登场：筑霍尔蒂察要塞
    baojialiya_aseni: { birth: 1155, death: 1196, debut: 1185, kaoju: '推定' },  // 阿森一世  // CC 12-13 登场：起事于特尔诺沃
    gen_krum: { birth: 755, death: 814, kaoju: '推定' },  // 克鲁姆
    gen_tvrtko: { birth: 1338, death: 1391 },  // 特夫尔特科
    gen_tashfin: { birth: 1009, death: 1106, debut: 1058, kaoju: '推定' },  // 塔什芬  // CC 12-13 登场：取阿格马特
    gen_henry_navigator: { birth: 1394, death: 1460 },  // 恩里克
    gen_yaghmurasen: { birth: 1206, death: 1283 },  // 亚格姆拉森
    gen_barbarossa: { birth: 1478, death: 1546 },  // 巴巴罗萨
    gen_hammad: { birth: 970, death: 1028, kaoju: '推定' },  // 哈马德
    gen_uqba: { birth: 622, death: 683, debut: 670 },  // 乌克巴  // CC 12-13 登场：建凯鲁万
    gen_dragut: { birth: 1485, death: 1565 },  // 德拉古特
    gen_magas: { birth: -317, death: -250, kaoju: '异说' },  // 马加斯
    talike_talike: { birth: 670, death: 720, kaoju: '推定' },  // 塔里克
    gen_offa_mercia: { birth: 730, death: 796, kaoju: '推定' },  // 奥法
    gen_william_silent: { birth: 1533, death: 1584 },  // 威廉奥兰治
    gen_casimir_iv: { birth: 1351, death: 1377, kaoju: '异说' },  // 卡西米尔
    pomeilaniya_bogislaw: { birth: 1454, death: 1523, kaoju: '推定' },  // 博吉斯拉夫
    gen_raymond_v: { birth: 1134, death: 1194 },  // 雷蒙五世
    gen_gilles_de_rais: { birth: 1405, death: 1440 },  // 吉尔德雷斯
    gen_lorenzo_medici: { birth: 1449, death: 1492 },  // 洛伦佐
    gen_dandolo: { birth: 1107, death: 1205 },  // 丹多洛
    talanduo_aqita: { birth: -428, death: -347, kaoju: '异说' },  // 阿契塔
    safuyi_ameidi: { birth: 1334, death: 1383 },  // 阿梅迪奥
    gen_charles_i_naples: { birth: 1226, death: 1285 },  // 卡洛
    gen_wifred_hairy: { birth: 840, death: 897, kaoju: '推定' },  // 威弗雷德
    gen_muhammad_i: { birth: 1195, death: 1273, kaoju: '异说' },  // 穆罕默德
    gen_andrea_doria: { birth: 1466, death: 1560 },  // 安德烈亚
    gen_simeon_great: { birth: 864, death: 927 },  // 西美昂
    jite_shouling: { birth: -375, death: -330, kaoju: '推定' },  // 科托罗
    gen_gastold: { birth: 1400, death: 1458, kaoju: '推定' },  // 加斯托尔德
    gen_zhytomyr: { birth: 840, death: 890, debut: 884, kaoju: '推定' },  // 日托米尔  // CC 12-13 登场：往年纪事：884年奥列格征德列夫利安人
    gen_ludwig_iv: { birth: 1282, death: 1347, kaoju: '推定' },  // 路德维希
    gen_stortebeker: { birth: 1360, death: 1401, kaoju: '异说' },  // 克劳斯
    gen_civilis: { birth: 25, death: 80, debut: 69, kaoju: '推定' },  // 西维利斯  // CC 12-13 登场：塔西佗《历史》4.13：巴塔维人起兵
    gen_eric_bloodaxe: { birth: 885, death: 954, kaoju: '推定' },  // 埃里克
    gen_william_wallace: { birth: 1270, death: 1305 },  // 华莱士
    scotland_douglas: { birth: 1286, death: 1330 },  // 道格拉斯
    scotland_johngraham: { birth: 1648, death: 1689 },  // 格雷厄姆（邓迪子爵）
    scotland_hughmackay: { birth: 1640, death: 1692 },  // 麦凯
    gen_raymond_iv: { birth: 1042, death: 1105, kaoju: '异说' },  // 雷蒙四世
    gen_raymond_berenguer_iv: { birth: 1198, death: 1245 },  // 贝朗热（普罗旺斯伯爵）
    lunbadi_alboin: { birth: 530, death: 572, kaoju: '异说' },  // 阿尔博因
    gen_abd_al_rahman_iii: { birth: 891, death: 961, kaoju: '异说' },  // 阿卜杜拉
    gen_james_i_aragon: { birth: 1208, death: 1276 },  // 海梅
    shaiyue_aerpade: { birth: 845, death: 907, debut: 895 },  // 阿尔帕德  // CC 12-13 登场：马扎尔人入喀尔巴阡盆地
    gen_olaf_skotkonung: { birth: 980, death: 1022 },  // 奥拉夫
    gen_hamilcar: { birth: -275, death: -228 },  // 哈米尔卡
    gen_themistocles: { birth: -524, death: -459 },  // 地米斯托
    gen_miltiades: { birth: -550, death: -489, kaoju: '推定' },  // 米太亚德（马拉松雅典主将；生年约前550）
    gen_cambyses: { birth: -560, death: -522, kaoju: '推定' },  // 冈比西斯二世（前530–522 在位）
    // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 编年史主角补录（生卒多无确载，标推定）
    // 🔴 [2026-11-13 主人授权补开篇武将] 编年史第一段第 1—3 棒（卒年有史载者照录，生年史失推定）
    aqimeinide_mazares: { birth: -590, death: -545, kaoju: '推定' },  // 马扎雷斯（前546 平帕克提亚斯，旋病卒）
    ldiya_pactyes: { birth: -580, death: -540, kaoju: '推定' },  // 帕克提亚斯（前546 叛乱，后被希俄斯人交出）
    midi_astyages: { birth: -620, death: -545, kaoju: '推定' },  // 阿斯提阿格斯（前585—前550 在位；前550 兵败被擒，卒年不详）
    midi_cyaxares: { birth: -665, death: -585 },  // 基亚克萨雷斯
    midi_gaumata: { birth: -560, death: -522, kaoju: '推定' },  // 高墨达（前522 被诛，贝希斯敦铭文）
    midi_phraortes: { birth: -560, death: -521, kaoju: '推定' },  // 弗拉奥尔特斯（前521 受刑，贝希斯敦铭文）
    aqimeinide_gobryas: { birth: -590, death: -539, kaoju: '推定' },  // 戈布里亚斯（前539 卒，那波尼德编年史）
    aqimeinide_megabazus: { birth: -560, death: -490, kaoju: '推定' },  // 梅加巴佐斯（前512 征色雷斯）
    aqimeinide_megabates: { birth: -550, death: -490, kaoju: '推定' },  // 梅加巴特斯（前499 纳克索斯之役）
    aqimeinide_artaphernes_younger: { birth: -530, death: -470, kaoju: '推定' },  // 小阿尔塔弗涅斯（前490 马拉松；前480 随薛西斯统吕底亚军）
    sijitai_idanthyrsus: { birth: -560, death: -500, debut: -513, kaoju: '推定' },  // 伊达尔苏斯（前513 拒大流士）  // CC 12-13 登场：希罗多德4.126
    sijitai_scopasis: { birth: -560, death: -490 },  // 斯科帕西斯
    aiaoniya_charopinus: { birth: -540, death: -490, kaoju: '推定' },  // 卡罗皮努斯（前498 奇袭撒狄）
    aiaoniya_hermophantus: { birth: -540, death: -494 },  // 赫尔蒙凡图斯
    aiaoniya_dionysius: { birth: -530, death: -470, kaoju: '推定' },  // 狄奥尼修斯（前494 拉德海战，后赴西西里）
    xila_callimachus: { birth: -540, death: -490, kaoju: '推定' },  // 卡利马科斯（前490 战殁马拉松）
    aqimeinide_harpagus: { birth: -600, death: -530, kaoju: '推定' },  // 哈尔帕古斯（前550 帕萨尔加德倒戈，前546–前540 平定伊奥尼亚）
    sijitai_tomyris: { birth: -570, death: -520, debut: -530, kaoju: '推定' },  // 托米丽司（马萨革泰女王，前530 杀居鲁士二世）  // CC 12-13 登场：希罗多德1.205–214：前530杀居鲁士
    xila_cimon: { birth: -510, death: -450, kaoju: '推定' },  // 客蒙（前466 欧里梅敦河口，前450 卒于塞浦路斯）
    xila_xanthippus: { birth: -525, death: -475, kaoju: '推定' },  // 克桑提普斯（约前525生，约前475卒；前473/2已卒，伯里克利已自主）
    xila_pericles: { birth: -495, death: -429, kaoju: '推定' },  // 伯里克利（前429 染疫卒）
    xila_demosthenes: { birth: -460, death: -413, kaoju: '推定' },  // 德摩斯梯尼（雅典将军，前413 西西里败亡；非演说家）
    xila_alcibiades: { birth: -450, death: -404, debut: -432, kaoju: '推定' },  // 亚西比德（前432 波提狄亚从军，前404 遇刺）
    lagoniya_agesilaus: { birth: -445, death: -359, kaoju: '推定' },  // 阿格西劳斯二世（前399–前359 在位）
    xila_xenophon: { birth: -430, death: -354, kaoju: '推定' },  // 色诺芬（前401 库纳克萨后率万人北撤）
    boootiya_pelopidas: { birth: -410, death: -364, kaoju: '推定' },  // 佩洛皮达斯（前364 犬头山战死）
    wu_fuchai: { birth: -528, death: -473, kaoju: '推定' },  // 夫差（吴王，前495–473 在位）
    chuguo_qujian: { birth: -600, death: -545, kaoju: '推定' },  // 屈建
    chuguo_qushen: { birth: -590, death: -537, kaoju: '推定' },  // 屈申
    chuguo_yuanqijiang: { birth: -590, death: -530, kaoju: '推定' },  // 薳启疆
    chuguo_yuanba: { birth: -590, death: -530, kaoju: '推定' },  // 薳罢
    chuguo_yanggai: { birth: -570, death: -519, kaoju: '推定' },  // 阳匄
    chuguo_yuanyue: { birth: -570, death: -519, kaoju: '推定' },  // 薳越
    chuguo_yuanyan: { birth: -560, death: -500, kaoju: '推定' },  // 薳延
    wu_wuwangliao: { birth: -565, death: -515, kaoju: '推定' },  // 吴王僚
    bfe_cb_wu_1: { birth: -545, death: -496, kaoju: '推定' },  // 阖闾
    jin_zhiyao: { birth: -492, death: -453, kaoju: '推定' },   // 知瑶，游戏在场范围推定
    zhao_shi_zhaoxiangzi: { birth: -475, death: -425, kaoju: '推定' },   // 赵襄子，游戏在场范围推定
    qin_wujiang: { birth: -429, death: -209, kaoju: '推定' },   // 秦国武将，游戏在场范围推定
    wei_leyang: { birth: -428, death: -406, kaoju: '推定' },   // 乐羊，游戏在场范围推定
    zhongshan_wujiang: { birth: -428, death: -406, kaoju: '推定' },   // 中山国武将，游戏在场范围推定
    jiangqi_tianbu: { birth: -425, death: -405, kaoju: '推定' },   // 田布，游戏在场范围推定
    chuguo_chuhuaiwangxionghuai: { birth: -349, death: -296, kaoju: '推定' },   // 熊槐，游戏在场范围推定
    qi_wujiang: { birth: -398, death: -296, kaoju: '推定' },   // 田齐武将，游戏在场范围推定
    bfe_cb_wei_1: { birth: -313, death: -293, kaoju: '推定' },   // 公孙喜，游戏在场范围推定
    han_hanju: { birth: -380, death: -325 },  // 韩举
    qi_hannie: { birth: -306, death: -286, kaoju: '推定' },   // 韩聂，游戏在场范围推定
    song_guo_songwangyan: { birth: -333, death: -286, kaoju: '推定' },   // 宋王偃，游戏在场范围推定
    zhao_zhaosheng: { birth: -300, death: -251, kaoju: '推定' },   // 赵胜（平原君），赵孝成王十五年卒（《史记·平原君虞卿列传》），生年推定
    zhangchu_zhanghe: { birth: -240, death: -209, kaoju: '推定' },   // 张贺，二世二年十二月陈西战死，生年推定
    wei_jiu_weijiu: { birth: -260, death: -208, kaoju: '推定' },   // 魏咎，前208年临济城降自焚，生年推定
    xiongnu_wujiang: { birth: -235, death: 151, kaoju: '推定' },   // 匈奴武将：通用无名主将，按事件在场年（前215—公元151）推
    chuguo_qugai: { birth: -333, death: -312, kaoju: '推定' },   // 屈匄，按事件推定游戏在场范围
    qin_weizhang: { birth: -333, death: -312, kaoju: '推定' },   // 魏章，按事件推定游戏在场范围
    chuguo_wujiang: { birth: -333, death: -279, kaoju: '推定' },   // 楚国武将，按事件推定游戏在场范围
    qin_ganmao: { birth: -328, death: -307, kaoju: '推定' },   // 甘茂，按事件推定游戏在场范围
    han_wujiang: { birth: -328, death: -263, kaoju: '推定' },   // 韩国武将，按事件推定游戏在场范围
    yue_wuqiang: { birth: -326, death: -306, kaoju: '推定' },   // 无强，按事件推定游戏在场范围
    chuguo_tangmei: { birth: -322, death: -301, kaoju: '推定' },   // 唐昧，按事件推定游戏在场范围
    chuguo_chuweiwang: { birth: -359, death: -329, kaoju: '推定' },   // 楚威王，游戏在场范围推定
    qi_shenfu: { birth: -353, death: -333, kaoju: '推定' },   // 申缚，游戏在场范围推定
    qin_gongsunyan: { birth: -350, death: -318, kaoju: '推定' },   // 公孙衍，游戏在场范围推定
    qi_kuangzhang: { birth: -334, death: -296, kaoju: '推定' },   // 匡章，游戏在场范围推定
    yan_wujiang: { birth: -334, death: -250, kaoju: '推定' },   // 燕国武将，游戏在场范围推定
    zhao_shi_kongqing: { birth: -425, death: -405, kaoju: '推定' },   // 孔青，游戏在场范围推定
    wu_fugai: { birth: -526, death: -505, kaoju: '推定' },  // 夫概：按参战年推定游戏出场范围，末年取本批末次出场，非史载卒年
    wu_xucheng: { birth: -505, death: -485, kaoju: '推定' },  // 徐承：按参战年推定游戏出场范围，末年取本批末次出场，非史载卒年
    qin_zipu: { birth: -525, death: -505, kaoju: '推定' },  // 子蒲：按参战年推定游戏出场范围，末年取本批末次出场，非史载卒年
    jiangqi_wujiang: { birth: -505, death: -485, kaoju: '推定' },  // 姜齐武将：按参战年推定游戏出场范围，末年取本批末次出场，非史载卒年
    wu_taiziyou: { birth: -502, death: -482, kaoju: '推定' },  // 前482年被俘，以参战时20岁估生年，末年取被俘年，卒年未详
    wu_wujiang: { birth: -568, death: -505, kaoju: '推定' },  // 吴国武将：通用无名主将，按事件在场年（前548舒鸠—前505）推，登场＝生年+20
    qing_shi_qingfeng: { birth: -600, death: -538, kaoju: '推定' },  // 庆封
    xu_guo_zhangyu: { birth: -560, death: -500, kaoju: '推定' },  // 章禹
    bfe_cb_qi_1: { birth: -535, death: -484, kaoju: '推定' },  // 国书
    xila_leosthenes: { birth: -365, death: -323, kaoju: '推定' },  // 莱奥斯塞尼斯
    xila_antiphilus: { birth: -360, death: -315, kaoju: '推定' },  // 安提菲洛斯
    gen_city_syracuse: { birth: -361, death: -289 },  // 阿加索克利
    gen_robert_ii: { birth: 1065, death: 1111, kaoju: '异说' },  // 罗贝尔二世
    bogendi_chali: { birth: 1433, death: 1477 },  // 大胆查理
    bogendi_gundioc: { birth: 415, death: 473, kaoju: '推定' },  // 贡迪奥克（勃艮第王国早期国王；436 继父位，生年推定）
    bogendi_rudolf_i: { birth: 859, death: 912, kaoju: '推定' },  // 鲁道夫一世（上勃艮第王国开国者）
    bulabante_yuehanyishi: { birth: 1252, death: 1294 },  // 约翰一世
    gen_kaernute_kotuatousi: { birth: -85, death: -52, debut: -52, kaoju: '推定' },  // 科图阿图斯  // CC 12-13 登场：高卢战记7.3：塞纳布姆起事
    gen_onuist_i: { birth: 690, death: 761, kaoju: '推定' },  // 奥恩格斯
    piketai_calgacus: { birth: 40, death: 100, debut: 83, kaoju: '推定' },  // 卡尔加库斯（生卒无考，按蒙斯格劳庇乌斯战役 83/84 年推定）  // CC 12-13 登场：格劳庇乌斯山之战
    gen_domhnall: { birth: 812, death: 862, kaoju: '推定' },  // 多姆纳尔
    mangsite_bulaienbolu: { birth: 941, death: 1014 },  // 布赖恩博鲁
    tuomengde_aobulaien: { birth: 1050, death: 1119, kaoju: '推定' },  // 奥布赖恩
    gen_alain_i: { birth: 850, death: 907, kaoju: '推定' },  // 阿兰
    gen_stefan_dusan: { birth: 1308, death: 1355 },  // 斯蒂芬杜尚
    kejila_shulunbao: { birth: 1661, death: 1747 },  // 舒伦堡
    gen_maximilian: { birth: 1459, death: 1519 },  // 马克西米
    gen_jan_zizka: { birth: 1360, death: 1424 },  // 扬杰斯卡
    mazhaer_majiashi: { birth: 1443, death: 1490 },  // 马加什一世
    xiongyati_yannuoshi: { birth: 1406, death: 1456 },  // 匈雅提亚诺什
    pelianci_hengli2: { birth: 1050, death: 1095, debut: 1085, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 亨利二世（神圣罗马皇帝）：973–1024（原 1166–1197 误）  // CC 12-13 登场：拉赫的海因里希二世，1085年任莱茵行宫伯爵，1093年建拉赫修院
    gen_ulrich_augsburg: { birth: 890, death: 973 },  // 乌尔里希
    gen_albrecht_bear: { birth: 1100, death: 1170 },  // 阿尔布雷
    gen_gero_margrave: { birth: 900, death: 965 },  // 杰罗
    gen_tassilo_iii: { birth: 741, death: 796 },  // 塔西洛三世
    gen_winkelried: { birth: 1350, death: 1386, kaoju: '推定' },  // 温克尔里德
    gen_swatopluk: { birth: 830, death: 894, kaoju: '异说' },  // 斯瓦托
    gen_mojmir_i: { birth: 795, death: 846, kaoju: '异说' },  // 莫伊米尔
    gen_yaroslav: { birth: 978, death: 1054 },  // 雅罗斯拉夫
    gen_dmitry_donskoy: { birth: 1350, death: 1389 },  // 顿斯科伊
    gen_vladimir_andreyevich: { birth: 1353, death: 1410 },  // 勇者弗拉基
    gen_andrey_bogolyub: { birth: 1111, death: 1174 },  // 安德烈
    gen_romshlav: { birth: 1150, death: 1223, kaoju: '异说' },  // 罗姆什拉夫
    gen_mstislav: { birth: 983, death: 1036, kaoju: '推定' },  // 姆斯蒂
    gen_daniel_galitsky: { birth: 1201, death: 1264, kaoju: '异说' },  // 丹尼尔
    gen_daumantas: { birth: 1240, death: 1299, kaoju: '推定' },  // 道曼塔斯
    gen_yuri_ryazan: { birth: 1195, death: 1237, kaoju: '推定' },  // 尤里
    gen_breslav: { birth: 997, death: 1044 },  // 布列斯拉夫
    gen_ulugh_muhammad: { birth: 1405, death: 1445 },  // 兀鲁黑
    gen_aspurgus: { birth: -15, death: 38, kaoju: '推定' },  // 阿斯普尔
    bosi_puluosi_liukong: { birth: -410, death: -355, kaoju: '异说' },  // 琉孔一世
    gen_haci_giray: { birth: 1397, death: 1466 },  // 哈吉格来
    kelimiya_han_devlet: { birth: 1512, death: 1577 },  // 德夫莱特
    gen_nikola_zrinski: { birth: 1508, death: 1566 },  // 兹林斯基
    mengtainiya_radu_iii: { birth: 1437, death: 1475, kaoju: '异说' },  // 拉杜三世
    gen_gediminas: { birth: 1275, death: 1341 },  // 格迪米纳斯
    gen_przemysl_ii: { birth: 1257, death: 1296 },  // 普热梅斯
    gen_mikhail_tatarinov: { birth: 1610, death: 1665, kaoju: '推定' },  // 塔塔里诺夫
    gen_boleslaw_brave: { birth: 967, death: 1025 },  // 勇者波列
    gen_jadwiga: { birth: 1373, death: 1399, kaoju: '异说' },  // 雅德维加
    gen_albert_riga: { birth: 1165, death: 1229 },  // 阿尔伯特
    gen_mikhail_tver: { birth: 1271, death: 1318, kaoju: '异说' },  // 米哈伊尔
    gen_dmitry_suzdal: { birth: 1322, death: 1383, kaoju: '异说' },  // 康斯坦丁诺
    gen_stephen_great: { birth: 1433, death: 1504 },  // 斯蒂芬
    moerdaweiya_ioan: { birth: 1521, death: 1574 },  // 约安三世
    gen_vlad_impaler: { birth: 1431, death: 1476 },  // 弗拉德三世
    gen_ulrich_jungingen: { birth: 1360, death: 1410 },  // 容金根
    gen_prettenberg: { birth: 1450, death: 1535 },  // 普雷特贝格
    gen_vyacheslav_tartu: { birth: 1180, death: 1224, kaoju: '推定' },  // 维切斯拉夫
    kaleiliya_kelimu: { birth: 1680, death: 1735, kaoju: '推定' },  // 克利姆索博列夫
    gen_mehmed_giray: { birth: 1465, death: 1523, kaoju: '异说' },  // 迈赫迈德
    gen_vytautas_great: { birth: 1350, death: 1430 },  // 维托夫特
    gen_astrakhan_khan: { birth: 1420, death: 1476, kaoju: '推定' },  // 阿斯特拉
    gen_onas_khan: { birth: 1520, death: 1575, kaoju: '推定' },  // 欧拿斯
    gen_karasakal: { birth: 1700, death: 1749, kaoju: '推定' },  // 卡拉萨卡尔
    xierhe_saerjue: { birth: 960, death: 1038, kaoju: '推定' },  // 塞尔柱
    gen_sergey_belgorod: { birth: 1555, death: 1610, debut: 1596, kaoju: '推定' },  // 谢尔盖  // CC 12-13 登场：建别尔哥罗德
    gen_grigory_donets: { birth: 1630, death: 1691, debut: 1654, kaoju: '推定' },  // 多涅茨  // CC 12-13 登场：建哈尔科夫
    gen_semyon_saburov: { birth: 1545, death: 1601, debut: 1585, kaoju: '推定' },  // 萨布罗夫  // CC 12-13 登场：建沃罗涅日
    don_vorontsov: { birth: 1550, death: 1605, kaoju: '推定' },       // 沃隆佐夫
    nogai_votkhovsky: { birth: 1555, death: 1610, kaoju: '推定' },    // 沃特霍夫斯基
    bashkir_nagoy: { birth: 1540, death: 1600, debut: 1574, kaoju: '推定' },       // 纳吉  // CC 12-13 登场：建乌法
    eguo_zasekin: { birth: 1540, death: 1600, debut: 1590, kaoju: '推定' },       // 扎谢金（萨拉托夫建城者）  // CC 12-13 登场：建萨拉托夫
    gen_vladimir_monomakh: { birth: 1053, death: 1125 },  // 莫诺马赫
    gen_algirdas: { birth: 1296, death: 1377 },  // 奥尔格尔德
    qin_simacuo: { birth: -350, death: -280, kaoju: '推定' },  // 司马错
    wuzhou_d_wuzetian: { birth: 624, death: 705 },  // 武则天
    jinling_tandaoji: { birth: 380, death: 436, kaoju: '推定' },  // 檀道济
    guangzhou_liuyin: { birth: 874, death: 911 },  // 刘隐
    yangzhou_wangping: { birth: 185, death: 248, kaoju: '推定' },  // 王平
    yang_zhou_yangxingmi: { birth: 852, death: 905 },  // 杨行密
    pagan_anulvtuo: { birth: 1014, death: 1077 },  // 阿奴律陀
    qiuci_baiba: { birth: 60, death: 115, kaoju: '推定' },  // 白霸
    min_wangshenzhi: { birth: 862, death: 925 },  // 王审知
    quanzhou_liucongxiao: { birth: 906, death: 962 },  // 留从效
    wei_wuqi: { birth: -440, death: -381 },  // 吴起
    seljuq_sangjiaer: { birth: 1085, death: 1157, kaoju: '异说' },  // 桑贾尔
    chenla_duyebamo: { birth: 1125, death: 1218, kaoju: '异说' },  // 阇耶跋摩
    totomi_jiujingzhongci: { birth: 1527, death: 1596 },  // 酒井忠次
    chosokabe_changzongwobuyuanqin: { birth: 1539, death: 1599 },  // 长宗我部
    izumo_shanzhonglujie: { birth: 1545, death: 1578 },  // 山中鹿介
    kaga_d_xiajianlailian: { birth: 1537, death: 1626, kaoju: '推定' },  // 下间赖廉
    iga_d_baididanbo: { birth: 1512, death: 1581, kaoju: '异说' },  // 百地丹波
    jibei2_qingshuizongzhi: { birth: 1537, death: 1582 },  // 清水宗治
    aizu_pushengshixiang: { birth: 1556, death: 1595 },  // 蒲生氏乡
    suwa_d_zoufanglaizhong: { birth: 1516, death: 1542 },  // 诹访赖重
    shimotsuke_yudougongguanggang: { birth: 1545, death: 1576 },  // 宇都宫广纲
    higo_d_juchiwuguang: { birth: 1319, death: 1373 },  // 菊池武光
    iyo_d_cunshangwuji: { birth: 1533, death: 1604, kaoju: '异说' },  // 村上武吉
    nanbu_nanbuqingzheng: { birth: 1517, death: 1582 },  // 南部晴政
    osumi_ganfujianxu: { birth: 1511, death: 1566 },  // 肝付兼续
    fujiwara_xiuheng: { birth: 1122, death: 1187, kaoju: '推定' },  // 藤原秀衡
    kakizaki_liqiqingguang: { birth: 1548, death: 1616 },  // 蛎崎庆广
    ayinu_hushemoquan: { birth: 1410, death: 1457, debut: 1456, kaoju: '推定' },  // 胡奢魔犬  // CC 12-13 登场：新罗之记录
    so_zongyizhi: { birth: 1568, death: 1615 },  // 宗义智
    goto_xuanya: { birth: 1548, death: 1612 },  // 五岛玄雅（宇久玄雅→大濱玄雅→五岛玄雅；福江藩初代藩主）
    omura_sumitada: { birth: 1533, death: 1585 },  // 大村纯忠（肥前大村氏当主，吉利支丹大名，1571 长崎开港）
    zhamolin_trimumpala: { birth: 1450, death: 1520, kaoju: '推定' },  // 柯枝王 Trimumpara Raja（1498–1504 在位）
    putaoya_suosa: { birth: 1500, death: 1570, kaoju: '推定' },  // 索萨（Leonel de Sousa，1554 澳门协议）
    putaoya_almeida: { birth: 1480, death: 1508 },  // 洛伦索·德·阿尔梅达（1505 锡兰）
    voc_coen: { birth: 1587, death: 1629 },  // 扬·彼得松·科恩（1621 班达）
    mowoer_mukelabuhan: { birth: 1560, death: 1620, kaoju: '推定' },  // 穆卡拉布汗（苏拉特总督）
    yinggelan_dai: { birth: 1605, death: 1673 },  // 弗朗西斯·戴（1639 马德拉斯）
    yinggelan_angjier: { birth: 1635, death: 1677 },  // 杰拉德·昂吉尔（1668 孟买）
    yinggelan_chanuoke: { birth: 1630, death: 1693 },  // 乔布·查诺克（1690 加尔各答）
    gaolu_dipaerkai: { birth: 1606, death: 1658 },  // 迪帕尔凯（1635 马提尼克）
    wandan_ageng: { birth: 1631, death: 1692 },  // 苏丹阿贡·蒂尔塔亚萨（万丹苏丹 1651–1683，抗荷）
    voc_speult: { birth: 1580, death: 1636, kaoju: '推定' },  // 赫尔曼·范·斯佩尔特（安汶总督 1618–1625）
    yinggelan_delake: { birth: 1540, death: 1596 },  // 德雷克（Francis Drake，1577–1580 环球，普利茅斯市长）
    // 🔴 [2026-11-04] xinxibanya_laijiasipi 已删除（同人并入 xishudongyin_lijiasipi，见 FactionGenerals 注释）
    taira_pingzhisheng: { birth: 1152, death: 1185 },  // 平知盛
    lelang_wangqi: { birth: 205, death: 265, kaoju: '推定' },  // 王颀
    anmei_yuwandaqin: { birth: 1470, death: 1537, kaoju: '推定' },  // 与湾大亲
    chen3_jizhun: { birth: -240, death: -180, kaoju: '推定' },  // 箕准
    hafsids_abuzakariya: { birth: 1203, death: 1249, debut: 1228 },  // 阿布·扎卡里亚
    rhodes_theophiliscus: { birth: -250, death: -201, kaoju: '推定' },  // 提奥菲利斯库斯
    bactria_euthydemus: { birth: -260, death: -195, debut: -224, kaoju: '推定' },  // 欧西德莫斯
    achaea_aratus: { birth: -271, death: -213, debut: -251 },  // 阿拉托斯
    achaea_philopoemen: { birth: -253, death: -183, debut: -222 },  // 菲洛波门
    aitolia_dorimachus: { birth: -250, death: -195, debut: -221, kaoju: '推定' },  // 多里马科斯
    zheng_guo_handa: { birth: -530, death: -480, debut: -495, kaoju: '推定' },  // 罕达
    zhangfeng_jun_zhangfeng: { birth: -15, death: 28, kaoju: '推定' },  // 张丰
    gaekwad_damaji: { birth: 1705, death: 1768, debut: 1732, kaoju: '推定' },  // 达马吉（二世）：1732年继位、1768年卒有据，生年推定
    hou_liang_lv_lvguang: { birth: 337, death: 399 },  // 吕光
    wang_zheng_wangshichong: { birth: 570, death: 621, kaoju: '推定' },  // 王世充
    nanqi_xiaodaocheng: { birth: 427, death: 482 },  // 萧道成

    wei_guo_wangsunjia: { birth: -540, death: -485, kaoju: '推定' },  // 王孙贾

    wei_guo_sunliangfu: { birth: -630, death: -584, kaoju: '推定' },  // 孙良夫

    gija_joseon_jifou: { birth: -265, death: -215, kaoju: '推定' },  // 箕否

    hansa_warendorp: { birth: 1330, death: 1369, kaoju: '推定' },  // 瓦伦多普
    beiliao_yelvchun: { birth: 1063, death: 1122, debut: 1115 },  // 耶律淳
    didi_ryhove: { birth: 1531, death: 1585, debut: 1577 },  // 里霍夫

    hansa_simon_utrecht: { birth: 1370, death: 1437, kaoju: '推定' },  // 西蒙乌得勒支
    gaogouli_yizhiwende: { birth: 560, death: 620, kaoju: '推定' },  // 乙支文德
    baiji_jiebo: { birth: 615, death: 660, kaoju: '推定' },  // 阶伯
    zhen_zhenxuan: { birth: 867, death: 936 },  // 甄萱
    danluo_jintongjing: { birth: 1235, death: 1273, kaoju: '推定' },  // 金通精
    ssangseong_cuiying: { birth: 1316, death: 1388 },  // 崔莹
    gaya_jinshoulu: { birth: 40, death: 100, kaoju: '推定' },  // 金首露
    naju_d_wangjian_wangye: { birth: 885, death: 945, kaoju: '推定' },  // 王礏
    chungju_d_quanli: { birth: 1537, death: 1599 },  // 权栗
    sabeol_jinshimin: { birth: 1554, death: 1592 },  // 金时敏
    huimo_gaoyanshou: { birth: 600, death: 645, kaoju: '推定' },  // 高延寿
    aola_menglielun: { birth: 1610, death: 1665, debut: 1639, kaoju: '推定' },  // 孟烈伦  // CC 12-13 登场：清太宗实录：崇德四年
    ewenki_gentemuer: { birth: 1615, death: 1685, debut: 1654, kaoju: '推定' },  // 根特木尔  // CC 12-13 登场：涅尔琴斯克
    haixi_nvzhen_baiyindali: { birth: 1570, death: 1607, kaoju: '推定' },  // 拜音达里
    dazhen_wanyantiege: { birth: 1140, death: 1198, kaoju: '推定' },  // 完颜铁哥
    yehe_jintaiji: { birth: 1560, death: 1619, kaoju: '推定' },  // 金台吉
    guishuang_qiujiuque: { birth: -20, death: 80, kaoju: '推定' },  // 丘就却（生年 -20 为估；登场年跳过公元 0 年 → 公元 1 年）
    qidan_shulvping: { birth: 879, death: 953 },  // 述律平
    hui_bunaihou: { birth: 200, death: 260, kaoju: '推定' },  // 不耐
    jilizhou_chengmingzhen: { birth: 585, death: 662, kaoju: '推定' },  // 程名振
    nuergan_kangwang: { birth: 1375, death: 1430, kaoju: '推定' },  // 康旺
    fuyu_weichoutai: { birth: 150, death: 210, kaoju: '推定' },  // 尉仇台
    yizhou_wanyanloushi: { birth: 1076, death: 1130, kaoju: '异说' },  // 完颜娄室
    xianbei_tuobamao: { birth: -20, death: 40, kaoju: '推定' },  // 拓跋毛（传说时代首领，生年 -20 为估；登场年跳过公元 0 年 → 公元 1 年）
    suolun_bomuboguoer: { birth: 1600, death: 1640, debut: 1639, kaoju: '推定' },  // 博穆博果尔  // CC 12-13 登场：清太宗实录：崇德四年
    wula_buzhantai: { birth: 1575, death: 1618 },  // 布占泰
    dada_ming_dayanhan: { birth: 1474, death: 1517, debut: 1487 },  // 巴图蒙克
    keerqin_aoba: { birth: 1580, death: 1632, debut: 1624, kaoju: '推定' },  // 奥巴  // CC 12-13 登场：清太祖实录：天命九年
    wure_wuzhaodu: { birth: 900, death: 960, kaoju: '推定' },  // 乌昭度
    heishui_nishuli: { birth: 670, death: 730, kaoju: '推定' },  // 倪属利稽
    heisha_d_houlihu: { birth: -140, death: -102, kaoju: '推定' },  // 呴犁湖
    hezhe_shaerhuda: { birth: 1599, death: 1659 },  // 沙尔虎达
    dawoer_baerdaqi: { birth: 1605, death: 1660, debut: 1634, kaoju: '推定' },  // 巴尔达齐  // CC 12-13 登场：清太宗实录：天聪八年来朝
    yeren_nvzhen_boke: { birth: 1580, death: 1635, debut: 1634, kaoju: '推定' },  // 博克  // CC 12-13 登场：推算：与巴尔达齐同期
    wuji_yilizhi: { birth: 430, death: 490, debut: 475, kaoju: '推定' },  // 乙力支  // CC 12-13 登场：魏书·勿吉传
    jilin_fujun: { birth: 1749, death: 1834, kaoju: '异说' },  // 富俊
    dongdan_yelvbei: { birth: 899, death: 937, kaoju: '异说' },  // 耶律倍
    kuye_kuye_qichayi: { birth: 1720, death: 1775, kaoju: '推定' },  // 齐查伊
    sushen_tudiji: { birth: 565, death: 625, kaoju: '推定' },  // 突地稽
    yilou_naoya: { birth: 220, death: 275, kaoju: '推定' },  // 恼犽
    maomingan_suoetu: { birth: 1636, death: 1703 },  // 索额图
    jilimi_takuna: { birth: 1240, death: 1295, debut: 1264, kaoju: '推定' },  // 塔库纳  // CC 12-13 登场：元史·世祖纪：至元元年
    jilimi_yaerqi: { birth: 1700, death: 1770 },  // 雅尔齐
    eluoke_amuhaer: { birth: 1715, death: 1770, kaoju: '推定' },  // 阿穆哈尔
    nifuhe_baerhudai: { birth: 1600, death: 1655, kaoju: '推定' },  // 巴尔虎代
    feiyaka_cemutehe: { birth: 1620, death: 1678, kaoju: '推定' },  // 策穆特赫
    nanai_zhahaluo: { birth: 1625, death: 1685, kaoju: '推定' },  // 扎哈罗
    woju_yinguan: { birth: 1040, death: 1111 },  // 尹瓘
    luzhou_zhangwenxiu: { birth: 685, death: 740, kaoju: '推定' },  // 张文休
    wuzhou_limu: { birth: -290, death: -229, kaoju: '推定' },  // 李牧
    ashina_ashinayandou: { birth: 525, death: 572, kaoju: '推定' },  // 阿史那燕都
    wala_mahamu: { birth: 1355, death: 1416, kaoju: '推定' },  // 马哈木：卒年明确（1416 为阿鲁台所败后死），生年无载，按子脱欢、孙也先（1407 生）倒推约 1355
    wala_yexian: { birth: 1407, death: 1454 },  // 也先
    oirat_ming_boyan: { birth: 1410, death: 1455 },  // 伯颜帖木儿
    chenli_d_zuoxianwang: { birth: 1320, death: 1364, kaoju: '推定' },  // 张必先
    nuoyan_d_sanyinnuoyan: { birth: 1567, death: 1627, kaoju: '推定' },  // 三音诺颜
    wuli_d_celeng: { birth: 1675, death: 1750, kaoju: '推定' },  // 策棱
    yel_yelvxiuge: { birth: 930, death: 998, kaoju: '推定' },  // 耶律休哥
    kumoxi_ahuihui: { birth: 680, death: 735, kaoju: '推定' },  // 阿会毁
    kumo_xiwanghuilibao: { birth: 1075, death: 1123, kaoju: '推定' },  // 回离保
    geluolu_chisipijia: { birth: 690, death: 745, kaoju: '推定' },  // 炽俟毗伽
    ogodei_chuoermahan: { birth: 1190, death: 1241, kaoju: '推定' },  // 绰儿马罕
    kiyad_yesugai: { birth: 1134, death: 1171, kaoju: '推定' },  // 也速该
    xiajiasi_are: { birth: 800, death: 850, kaoju: '推定' },  // 阿热
    wuhuan_tadun: { birth: 168, death: 207, kaoju: '推定' },  // 蹋顿
    wuhuan_qiuliju: { birth: 150, death: 192, kaoju: '推定' },  // 丘力居《后汉书·乌桓鲜卑列传》初平中卒，取中段，生年推定
    wuhuan_louban: { birth: 182, death: 207, kaoju: '推定' },  // 楼班《三国志·乌丸传》父卒尚幼，生年推定，建安十二年死于辽东
    mengwu_hebulehan: { birth: 1085, death: 1148, kaoju: '推定' },  // 合不勒
    shaodang_mitang: { birth: 50, death: 105, kaoju: '推定' },  // 迷唐
    xueyantuo_yinan: { birth: 590, death: 645, kaoju: '推定' },  // 夷男
    huige_gulipeiluo: { birth: 705, death: 747, kaoju: '推定' },  // 骨力裴罗
    porbazhyn_mouyu: { birth: 730, death: 779, kaoju: '推定' },    // 牟羽可汗
    kereyid_wanghan: { birth: 1130, death: 1203, kaoju: '推定' },  // 脱斡霖
    naiman_taiyanghan: { birth: 1160, death: 1204, kaoju: '推定' },  // 塔阳
    tatar_mieguzhen: { birth: 1145, death: 1196, kaoju: '推定' },  // 蔑古真
    tushetu_tuxietuhan: { birth: 1594, death: 1655, kaoju: '推定' },  // 衮布
    zhasaketu_zhasakesubadi: { birth: 1575, death: 1637, kaoju: '推定' },  // 素巴第
    gaoche_afuzhiluo: { birth: 450, death: 505, kaoju: '推定' },  // 阿伏至罗
    tujue_ashinatumen: { birth: 490, death: 552, kaoju: '推定' },  // 阿史那土门
    yujiulu_yujiulv: { birth: 385, death: 429, kaoju: '推定' },  // 郁久闾大檀
    yaoluoge_yaoluogepusa: { birth: 605, death: 649, kaoju: '推定' },  // 药罗葛菩萨
    hongirad_dexuechan: { birth: 1135, death: 1200, debut: 1171, kaoju: '推定' },  // 德薛禅  // CC 12-13 登场：蒙古秘史§61–66
    choros_tuohuan: { birth: 1395, death: 1440, kaoju: '推定' },  // 脱欢
    tiele_qibiheli: { birth: 608, death: 677, kaoju: '推定' },  // 契苾何力
    ashide_ashidejieli: { birth: 640, death: 681, kaoju: '推定' },  // 阿史德颉利
    duolu_ashinahelu: { birth: 605, death: 659, debut: 651, kaoju: '推定' },  // 阿史那贺鲁  // CC 12-13 登场：自立沙钵罗可汗，建牙双河
    cheshihou_angui: { birth: -110, death: -77, kaoju: '推定' },  // 安归
    kaerka_abadaihan: { birth: 1554, death: 1588 },  // 阿巴岱
    huyan_peicen: { birth: 20, death: 75, kaoju: '推定' },  // 呼衍蒲奴
    chahar_yantiemuer: { birth: 1285, death: 1333 },  // 燕帖木儿
    ongut_alawusi: { birth: 1152, death: 1211, kaoju: '推定' },  // 阿剌兀思
    rouran_shelun: { birth: 360, death: 410, kaoju: '推定' },  // 社仑
    huihu_dunmohedagan: { birth: 735, death: 789, kaoju: '推定' },  // 顿莫贺达干
    kelie_zhaheganbu: { birth: 1155, death: 1215, kaoju: '推定' },  // 札合敢不
    pugu_ashinaguduolu: { birth: 650, death: 692, kaoju: '推定' },  // 骨咄禄
    pulei_dougu: { birth: 25, death: 88, kaoju: '推定' },  // 窦固
    xibo_d_tubote: { birth: 1725, death: 1795, kaoju: '异说' },  // 图伯特
    zhuerqi_sachabieqi: { birth: 1155, death: 1197, kaoju: '异说' },  // 撒察别乞
    chechen_chechenhanshuolei: { birth: 1577, death: 1655 },  // 硕垒
    tumengken_tumengken: { birth: 1558, death: 1601, kaoju: '推定' },  // 图蒙肯
    bayegu_qulishi: { birth: 650, death: 705, kaoju: '推定' },  // 屈利失
    zubu_mogusi: { birth: 1055, death: 1100, kaoju: '推定' },  // 磨古斯
    wuzhumuqin_duoerji: { birth: 1610, death: 1668, kaoju: '推定' },  // 多尔济
    baidi_baidizi: { birth: -580, death: -525, debut: -530, kaoju: '推定' },  // 白狄子  // CC 12-13 登场：左传昭公十二年
    shiwei_saihou: { birth: 660, death: 720, kaoju: '推定' },  // 塞呴
    sunite_sousai: { birth: 1605, death: 1663, kaoju: '推定' },  // 叟塞
    bulat_beiduanchaer: { birth: 900, death: 960, kaoju: '推定' },  // 孛端察儿
    tuva_qinggunzabu: { birth: 1716, death: 1757, kaoju: '异说' },  // 青滚杂卜
    yiwu_hanshen: { birth: 1435, death: 1488, kaoju: '推定' },  // 罕慎
    kepantuo_dulimi: { birth: 500, death: 560, kaoju: '推定' },  // 阇梨密
    huite_amuersana: { birth: 1723, death: 1757 },  // 阿睦尔撒纳
    tuoming_tuomin: { birth: 1820, death: 1873, kaoju: '推定' },  // 妥明
    chuyue_shatuonasu: { birth: 630, death: 685, kaoju: '推定' },  // 沙陀那速
    keerkezi_manasi: { birth: 820, death: 880, kaoju: '推定' },  // 玛纳斯
    pisha_weichisheng: { birth: 731, death: 794, kaoju: '异说' },  // 尉迟胜
    xingxingxia_guoxiaoke: { birth: 590, death: 649, kaoju: '推定' },  // 郭孝恪
    yangguan_lihao: { birth: 351, death: 417 },  // 李暠
    wulianghai_chelingwubashen: { birth: 1720, death: 1778, kaoju: '异说' },  // 车凌乌巴什
    shache_xian_suoche_shachexian: { birth: 5, death: 62, kaoju: '推定' },  // 莎车贤
    dzungar_galedanceling: { birth: 1695, death: 1745 },  // 噶勒丹策凌
    anxi_guoxin: { birth: 735, death: 808, kaoju: '推定' },  // 郭昕
    yanqi_longtuqizhi: { birth: 600, death: 648, kaoju: '推定' },  // 龙突骑支
    yarkand_abudulatifu: { birth: 1610, death: 1670, kaoju: '推定' },  // 拉提夫
    yiduhu_baershu: { birth: 1175, death: 1242, kaoju: '推定' },  // 巴尔术
    yuchi_weichiyao: { birth: 740, death: 790, kaoju: '推定' },  // 尉迟曜
    zhuxie_zhuxiechixin: { birth: 820, death: 887, kaoju: '推定' },  // 朱邪赤心
    kala_satuke: { birth: 900, death: 955, kaoju: '推定' },  // 萨图克
    saman_yisimayi: { birth: 849, death: 907 },  // 伊斯玛仪
    wusun_liejiaomi: { birth: -190, death: -115, debut: -161, kaoju: '异说' },  // 猎骄靡  // CC 12-13 登场：乌孙西迁伊犁
    tujishi_sulukehan: { birth: 685, death: 738, kaoju: '推定' },  // 苏禄
    jiazini_mahamaode: { birth: 971, death: 1030 },  // 马哈茂德
    jibin_jianisejia: { birth: 78, death: 144, kaoju: '推定' },  // 迦腻色迦
    danmai_abusalong: { birth: 1128, death: 1201 },  // 阿布萨隆
    danmai_harald: { birth: 935, death: 986, kaoju: '推定' },  // 蓝牙哈拉尔（生年推定；958 继位，986 死于与子斯韦恩之战）
    danmai_godfred: { birth: 760, death: 810, kaoju: '推定' },  // 戈德弗雷德（生年推定；804 见于法兰克史料，810 被杀）
    ruidian_si_biergeyaer: { birth: 1210, death: 1266 },  // 比尔格雅尔
    kasidiliya_afangsuoshiyi: { birth: 1311, death: 1350 },  // 阿方索十一
    duluo_sangqiao: { birth: 1154, death: 1211 },  // 桑乔一世
    alabo_qiyade: { birth: 622, death: 673 },  // 齐亚德
    xijue_ganyanshou: { birth: -95, death: -36, kaoju: '推定' },  // 郅支
    huarazim_mohemo: { birth: 1169, death: 1220 },  // 摩诃末
    kazakh_hasimu: { birth: 1455, death: 1521, kaoju: '推定' },  // 哈斯木
    suogediyana_arimazes: { birth: -365, death: -327, kaoju: '推定' },  // 阿里马泽斯
    sogdian_dewasitiqi: { birth: 670, death: 722, kaoju: '推定' },  // 德瓦什提奇
    sogdian_aokexiate: { birth: -375, death: -320, kaoju: '推定' },  // 奥克夏特斯
    yanda_touluoman: { birth: 455, death: 515, kaoju: '推定' },  // 头罗曼
    yada_ahexiong: { birth: 430, death: 485, kaoju: '推定' },  // 阿赫雄
    anushidgin_yile: { birth: 1125, death: 1172, kaoju: '推定' },  // 伊勒
    qincha_baqiman: { birth: 1200, death: 1237, kaoju: '推定' },  // 巴奇曼
    dayuan_wugua: { birth: -140, death: -101, kaoju: '推定' },  // 毋寡
    kokand_alimukuli: { birth: 1833, death: 1865, kaoju: '异说' },  // 阿里木库力
    dayuzi_yinalechihei: { birth: 1170, death: 1220, kaoju: '推定' },  // 亦纳勒赤黑
    maer_d_bahelamuchubin: { birth: 545, death: 592, kaoju: '推定' },  // 楚宾
    wugu_d_tugelile: { birth: 990, death: 1063, kaoju: '推定' },  // 图格里勒
    adao_d_mafushou: { birth: 1860, death: 1925, kaoju: '推定' },  // 马福寿
    wuyuan_d_chengui: { birth: 100, death: 165, kaoju: '推定' },  // 陈龟
    shi_clan_moheduotutun: { birth: 680, death: 740, kaoju: '推定' },  // 莫贺咄吐屯
    mamon_mameng: { birth: 950, death: 997, kaoju: '推定' },  // 马蒙
    khoja_apakehezhuo: { birth: 1626, death: 1694 },  // 阿帕克和卓
    fanyanna_xieer: { birth: 620, death: 690, kaoju: '推定' },  // 谢尔｜梵衍那 4–8 世纪佛教小国、8 世纪亡于阿拉伯，生卒按 7 世纪重定
    kangju_chebishi: { birth: 690, death: 752, kaoju: '推定' },  // 车鼻施
    qiepantuo_luozhentan: { birth: 700, death: 755, kaoju: '推定' },  // 罗真檀
    jie_sijinti: { birth: 610, death: 660, kaoju: '推定' },  // 斯谨提
    loulan_suojie: { birth: 310, death: 365, kaoju: '推定' },  // 索劼
    dulan_dashibatuer: { birth: 1660, death: 1714, kaoju: '推定' },  // 达什巴图尔
    gurkha_baduersaye: { birth: 1757, death: 1797, kaoju: '异说' },  // 巴都尔萨野
    gongbu_gongbumangbuzhi: { birth: 710, death: 765, debut: 727, kaoju: '推定' },  // 工布莽布支  // CC 12-13 登场：新唐书·吐蕃传：开元十五年
    xiadun_xiazhongawanglangjie: { birth: 1594, death: 1651 },  // 阿旺朗杰
    tufa_d_tufanutan: { birth: 365, death: 415 },  // 秃发傉檀
    qifu_d_qifuchipan: { birth: 386, death: 428, kaoju: '推定' },  // 乞伏炽磐
    tuyu_d_kualv: { birth: 515, death: 591, debut: 535, kaoju: '异说' },  // 夸吕  // CC 12-13 登场：北史·吐谷浑传
    duomi_lunkongre: { birth: 805, death: 866, kaoju: '推定' },  // 论恐热
    dafeichuan_nuohebo: { birth: 615, death: 688, kaoju: '异说' },  // 诺曷钵
    gaxa_zhashi: { birth: 1710, death: 1765, kaoju: '推定' },  // 扎什端珠布
    jinchuan_g_shaluoben: { birth: 1695, death: 1760, kaoju: '推定' },  // 莎罗奔
    xiangxiong_limixia_x: { birth: 590, death: 644, kaoju: '推定' },  // 李迷夏
    ladakh_senggelangjie: { birth: 1570, death: 1642, kaoju: '推定' },  // 僧格朗杰
    khoshut_gushihan: { birth: 1582, death: 1655 },  // 图鲁拜琥
    khoshut_ochirtu: { birth: 1620, death: 1676 },  // 鄂齐尔图
    nvguo_mojie: { birth: 700, death: 755, kaoju: '推定' },  // 末羯
    karmapa_queyingduoji: { birth: 1604, death: 1674 },  // 却英多吉
    xianlingqiang_dianling: { birth: 70, death: 112, kaoju: '推定' },  // 滇零
    lang_clan_jiangqujianzan: { birth: 1302, death: 1364 },  // 绛曲坚赞
    xiutu_jinridi: { birth: -134, death: -86 },  // 金日磾
    gandenpozhang_dibasangjiejiacuo: { birth: 1653, death: 1705 },  // 桑结嘉措
    khyungpo_qiongbobangse: { birth: 570, death: 635, debut: 600, kaoju: '推定' },  // 琼波邦色  // CC 12-13 登场：敦煌古藏文《赞普传记》
    gar_kham_dengbazeren: { birth: 1678, death: 1738, kaoju: '异说' },  // 登巴泽仁
    guangwu_xinwuxian: { birth: -110, death: -50, kaoju: '推定' },  // 辛武贤
    tsangpa_pengcuonanjie: { birth: 1586, death: 1621 },  // 彭措南杰
    spurgyal_dariniansai: { birth: 510, death: 565, kaoju: '推定' },  // 达日年塞
    galangdiba_wangqindundui: { birth: 1725, death: 1785, kaoju: '推定' },  // 旺钦顿堆
    fuguo_yizeng: { birth: 570, death: 630, debut: 608, kaoju: '推定' },  // 宜缯  // CC 12-13 登场：隋书·附国传：大业四年
    bailang_tangzeng: { birth: 30, death: 100, debut: 74, kaoju: '推定' },  // 唐缯  // CC 12-13 登场：后汉书·西南夷传：白狼王唐菆
    humi_zhentan: { birth: 685, death: 745, kaoju: '推定' },  // 真檀
    xiaobolu_meijinmang: { birth: 695, death: 750, kaoju: '推定' },  // 没谨忙
    guge_chizhaxichabade: { birth: 1025, death: 1085, kaoju: '推定' },  // 扎西查巴
    pazhu_redangunsangpa: { birth: 1395, death: 1455, kaoju: '推定' },  // 热丹衮桑帕
    ali_gandancaiwang: { birth: 1640, death: 1695, kaoju: '推定' },  // 甘丹才旺
    nandou_sushili: { birth: 680, death: 750, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 苏失利：747 被俘入长安，卒于唐（原 738 误）
    bailan_pabala: { birth: 1439, death: 1487 },  // 帕巴拉
    jiantang_sangjiejia: { birth: 1620, death: 1682, kaoju: '异说' },  // 桑杰嘉措
    kongsa_kongsayiduo: { birth: 1730, death: 1790, kaoju: '异说' },  // 孔萨益多
    gling_lingesar: { birth: 1038, death: 1115, kaoju: '推定' },  // 格萨尔
    daca_dacajilong: { birth: 1759, death: 1810, kaoju: '推定' },  // 达擦济咙
    gongtang_gongtangcang: { birth: 1762, death: 1823, kaoju: '推定' },  // 贡唐仓
    nanjie_nanjiewangqiu: { birth: 1610, death: 1670, kaoju: '推定' },  // 南杰旺秋
    nanzhong_mazhong: { birth: 188, death: 249, kaoju: '推定' },  // 马忠
    yueyi_zhangyi: { birth: 195, death: 254, kaoju: '推定' },  // 张嶷
    jingdong_taohong: { birth: 1320, death: 1382, kaoju: '推定' },  // 陶洪
    luohu_ganmuding: { birth: 1280, death: 1340, kaoju: '异说' },  // 敢木丁
    ailao_leilao: { birth: 35, death: 85, kaoju: '推定' },  // 类牢
    mingzheng_jianzandechang: { birth: 1725, death: 1785, kaoju: '推定' },  // 坚参德昌（清 明正土司，乾隆十年袭职；《清史稿·卷五一二·土司传》）
    hani_d_zhebi: { birth: 1610, death: 1665, kaoju: '推定' },  // 遮比
    dali_duansiping: { birth: 893, death: 944 },  // 段思平
    dongxu_mangruiti: { birth: 1516, death: 1550 },  // 莽瑞体
    meitai_hagenba: { birth: 1569, death: 1627, kaoju: '推定' },  // 哈根巴
    mu_lijiang_muzeng: { birth: 1587, death: 1646 },  // 木增
    dianguo_zhuangqiao: { birth: -330, death: -275, kaoju: '推定' },  // 庄蹻
    konbaung_yongjiya: { birth: 1714, death: 1760, debut: 1752 },  // 雍笈牙  // CC 12-13 登场：起兵建贡榜
    nanzhao_geluofeng: { birth: 712, death: 779 },  // 阁罗凤
    wuman_gaipin: { birth: 710, death: 770, kaoju: '推定' },  // 盖聘
    dai_daoyingmeng: { birth: 1450, death: 1505, kaoju: '推定' },  // 刀应勐
    taiyuan_menglai: { birth: 1238, death: 1317, debut: 1259 },  // 孟莱  // CC 12-13 登场：继位为恩央王
    suke_langanheng: { birth: 1237, death: 1298, kaoju: '异说' },  // 兰甘亨
    luchuan_sirenfa: { birth: 1395, death: 1446, kaoju: '推定' },  // 思任发
    kunming_yi_lucheng: { birth: 20, death: 80, kaoju: '推定' },  // 卤承；CC 2026-12-13：后汉书西南夷传，建初二年（77）卤承斩哀牢王类牢于博南，原卒年 75 早于此战
    cuanshi_cuanlongyan: { birth: 400, death: 448, kaoju: '异说' },  // 爨龙颜
    cuanshi_acha: { birth: 710, death: 760 },  // 阿姹
    baiman_gaoshengtai: { birth: 1045, death: 1096, kaoju: '推定' },  // 高升泰
    champa_zhipenge: { birth: 1330, death: 1390, kaoju: '推定' },  // 制蓬峨
    champa_fanwen: { birth: 290, death: 349 },  // 范文
    qiong_rengui: { birth: -10, death: 55, kaoju: '推定' },  // 任贵
    daozhou_yangzaixing: { birth: 1104, death: 1140, kaoju: '推定' },  // 杨再兴
    guangping_ruanwenzhang: { birth: 1753, death: 1811, kaoju: '异说' },  // 阮文张
    duanzhou_d_caojin: { birth: 1015, death: 1052, kaoju: '推定' },   // 曹觐：宋端州知州，皇祐四年（1052）侬智高之乱殉难（《宋史》/肇庆方志）；生年无载，按殉难时约四十岁推定。原 1492–1522 系误推  // 曹觐
    monong_anong: { birth: 1000, death: 1055, kaoju: '推定' },  // 阿侬
    basha_d_daogengmeng: { birth: 1745, death: 1798, kaoju: '推定' },  // 刀更孟
    leizhou_limao: { birth: 610, death: 675, kaoju: '推定' },  // 李茂
    ketagalan_huangqingyun: { birth: 1620, death: 1680, kaoju: '推定' },  // 黄青云
    shuizhen_qudaren: { birth: 1516, death: 1596, kaoju: '推定' },  // 区大任
    ryukyu_shangbazhi: { birth: 1372, death: 1439 },  // 尚巴志
    luoping_zhangshijie: { birth: 1234, death: 1279, kaoju: '推定' },  // 张世杰
    chaozhou_d_mafa: { birth: 1225, death: 1279, kaoju: '推定' },  // 马发
    chendiaoyan_chendiaoyan: { birth: 1245, death: 1282, kaoju: '推定' },  // 陈吊眼
    dengmaoqi_dengmaoqi: { birth: 1405, death: 1449, kaoju: '推定' },  // 邓茂七
    xinjiang_maji: { birth: 1220, death: 1276, kaoju: '推定' },  // 马塈
    jing_dingbuling: { birth: 924, death: 979, debut: 951 },  // 丁部领  // CC 12-13 登场：十二使君之乱
    paiwan_alugu: { birth: 1820, death: 1875, kaoju: '推定' },  // 阿禄古
    nguyen_guangnan_ruanfuying: { birth: 1762, death: 1820 },  // 阮福映
    zhuang_d_washifuren: { birth: 1496, death: 1555 },  // 瓦氏
    nanyue_zhaotuo: { birth: -240, death: -137, debut: -214, kaoju: '推定' },  // 赵佗  // CC 12-13 登场：龙川令
    zhancheng_zhimin: { birth: 1230, death: 1288, kaoju: '推定' },  // 制旻
    xiou_yixusong: { birth: -255, death: -218, debut: -218, kaoju: '推定' },  // 译吁宋  // CC 12-13 登场：淮南子
    gouding_wubo: { birth: -60, death: 10, kaoju: '推定' },  // 毋波
    paiyao_huangguasi: { birth: 1730, death: 1785, kaoju: '推定' },  // 黄瓜四
    yingzhou_liuyan: { birth: 889, death: 942 },  // 刘龑
    linyi_fanyangmai: { birth: 400, death: 446, kaoju: '推定' },  // 范阳迈
    xian_d_xianfuren: { birth: 512, death: 602, kaoju: '异说' },  // 冼英
    luodian_shexiang: { birth: 1358, death: 1396 },  // 奢香
    nong2_nongzhigao: { birth: 1025, death: 1055 },  // 侬智高
    dongzu_wumian: { birth: 1350, death: 1385, debut: 1378, kaoju: '推定' },  // 吴勉  // CC 12-13 登场：明太祖实录：洪武十一年
    tian_sizhou_tianyougong: { birth: 1080, death: 1144, debut: 1118, kaoju: '异说' },  // 田祐恭  // CC 12-13 登场：宋史·地理志：政和八年内附
    luoyue_zhengce: { birth: 14, death: 43, kaoju: '推定' },  // 征侧
    leloi: { birth: 1385, death: 1433 },  // 黎利
    dacheng_chenkai: { birth: 1822, death: 1861 },  // 陈开
    dayue_chenguojun: { birth: 1228, death: 1300 },  // 陈国峻
    shengmiao_baoli: { birth: 1695, death: 1736, kaoju: '推定' },  // 包利
    miao_qing_yangwanzhe: { birth: 1315, death: 1358, kaoju: '推定' },  // 杨完者
    liren_funanshe: { birth: 1460, death: 1512, kaoju: '异说' },  // 符南蛇
    yelang_duotong: { birth: -160, death: -110, debut: -135, kaoju: '推定' },  // 多同  // CC 12-13 登场：唐蒙通夜郎
    zangke_xielongyu: { birth: 580, death: 642, kaoju: '推定' },  // 谢龙羽
    xinggu_cuanxi: { birth: 170, death: 235, kaoju: '推定' },  // 爨习
    guangxin_shixie: { birth: 137, death: 226 },  // 士燮
    shaozhou_zhangzhensun: { birth: 1235, death: 1277, kaoju: '异说' },  // 张镇孙
    shixing_houandou: { birth: 516, death: 563, kaoju: '异说' },  // 侯安都
    buyi_d_weichaoyuan: { birth: 1768, death: 1797, kaoju: '推定' },  // 韦朝元
    lizhou_d_liaohua: { birth: 185, death: 264, kaoju: '推定' },  // 廖化
    kui_gongsunshu: { birth: -15, death: 36, kaoju: '推定' },  // 公孙述
    yang_bozhou_yangyinglong: { birth: 1551, death: 1600 },  // 杨应龙
    chenghan_lite: { birth: 250, death: 303, kaoju: '推定' },  // 李特
    chenghan_lixiong: { birth: 274, death: 334 },  // 李雄
    zuo_d_wufu: { birth: 1325, death: 1383, kaoju: '异说' },  // 吴复
    miaomin_shiliudeng: { birth: 1762, death: 1796, kaoju: '异说' },  // 石柳邓
    wumeng_azi: { birth: 1345, death: 1400, kaoju: '推定' },  // 阿资
    shuixi_anbangyan: { birth: 1575, death: 1629, kaoju: '推定' },  // 安邦彦
    xiangzhou_lvwenhuan: { birth: 1225, death: 1298, kaoju: '推定' },  // 吕文焕
    guo_jixin: { birth: -245, death: -204, kaoju: '推定' },  // 纪信
    zi_changhong: { birth: -565, death: -492, kaoju: '推定' },  // 苌弘
    zhongxiang_ganning: { birth: 170, death: 220, kaoju: '推定' },  // 甘宁
    wanzhou_shangguankui: { birth: 1225, death: 1277, kaoju: '推定' },  // 上官夔
    ba_bamanzi: { birth: -350, death: -300, kaoju: '推定' },  // 巴蔓子
    hezhou_wangjian: { birth: 1198, death: 1264 },  // 王坚
    qiuchi_yangnandang: { birth: 385, death: 442, kaoju: '推定' },  // 杨难当
    cong_puhu: { birth: 160, death: 220, kaoju: '推定' },  // 朴胡
    tan_d_qinhou: { birth: 1330, death: 1372, kaoju: '异说' },  // 覃垕
    xiang_d_xiangdakun: { birth: 1520, death: 1575, kaoju: '推定' },  // 覃大旺
    ran_d_ranshouzhong: { birth: 1325, death: 1385, kaoju: '推定' },  // 冉守忠
    wuxi_shamoke: { birth: 175, death: 222, kaoju: '推定' },  // 沙摩柯
    kuai_kuaiyue: { birth: 150, death: 214, kaoju: '推定' },  // 蒯越
    bandun_fanmu: { birth: -240, death: -185, kaoju: '推定' },  // 范目
    she_shechongming: { birth: 1570, death: 1629, kaoju: '推定' },  // 奢崇明
    boren_ada: { birth: 1525, death: 1573, kaoju: '推定' },  // 阿大
    chenzhou_d_zhanghao: { birth: 710, death: 764, kaoju: '推定' },  // 张镐
    xiqin_wanyanchenheshang: { birth: 1192, death: 1232 },  // 完颜陈和尚
    baiyang_mengtian: { birth: -250, death: -210 },  // 蒙恬
    qianzhong_wubayue: { birth: 1729, death: 1796 },  // 吴八月
    dangchang_liangmiding: { birth: 500, death: 555, kaoju: '推定' },  // 梁弥定
    liao_houhongyuan: { birth: 310, death: 365, kaoju: '推定' },  // 侯弘远
    sou_gaodingyuan: { birth: 175, death: 225, kaoju: '推定' },  // 高定元
    sou_weiqu: { birth: 200, death: 250 },  // 隗渠
    qingyi_fanchangsheng: { birth: 218, death: 318 },  // 范长生
    liangzhou_zhanggui: { birth: 255, death: 314 },  // 张轨
    baishui_yanghuai: { birth: 170, death: 212, kaoju: '推定' },  // 杨怀
    dangzhou_qiangduan: { birth: 175, death: 235, kaoju: '推定' },  // 强端
    didao_wangshao: { birth: 1030, death: 1081 },  // 王韶
    ganzhou_dourong: { birth: -16, death: 62 },  // 窦融
    ganzhou_huihu_yeluohu: { birth: 960, death: 1020, kaoju: '推定' },  // 夜落纥（甘州回鹘可汗：11 世纪初屡拒西夏、控丝路；生卒无载，为估）
    shazhou_zhangyichao: { birth: 799, death: 872 },  // 张议潮
    dongshengwei_wangyue: { birth: 1423, death: 1498, kaoju: '异说' },  // 王越
    guiyi_caoyijin: { birth: 880, death: 935, kaoju: '推定' },  // 曹议金
    weiming_weiminglinggong: { birth: 1175, death: 1227, kaoju: '推定' },  // 嵬名山
    chile_hulvjin: { birth: 488, death: 567 },  // 斛律金
    chijin_qiewangshijia: { birth: 1395, death: 1446, kaoju: '推定' },  // 且旺失加
    yeli_yeliwangrong: { birth: 995, death: 1043, kaoju: '推定' },  // 野利旺荣
    guazhou_zhangshougui: { birth: 684, death: 740 },  // 张守珪
    kang_liangshidou: { birth: 570, death: 628 },  // 梁师都
    yingli_jilasiyi: { birth: 1020, death: 1075, kaoju: '推定' },  // 籍辣思义
    huizhou_yaosi: { birth: 1028, death: 1094, kaoju: '异说' },  // 姚兕
    huan_zhongshidao: { birth: 1051, death: 1126 },  // 种师道
    wei2_hunjian: { birth: 736, death: 799 },  // 浑瑊
    pugu_puguhuaien: { birth: 715, death: 765, kaoju: '推定' },  // 仆固怀恩
    ningkou_liling: { birth: -134, death: -74 },  // 李陵
    juqu_d_juqumengxun: { birth: 368, death: 433 },  // 沮渠蒙逊
    tianxiong_tianchengsi: { birth: 705, death: 779 },  // 田承嗣
    jin_xianzhen: { birth: -660, death: -627, kaoju: '推定' },  // 先轸
    jin_xike: { birth: -640, death: -587 },  // 郤克
    zhongshan_yangaoqing: { birth: 692, death: 756 },  // 颜杲卿
    chimei_fanchong: { birth: -15, death: 27, kaoju: '推定' },  // 樊崇
    xiao_d_xiaoyan: { birth: 464, death: 549 },  // 萧衍
    wazhai_zhanghan: { birth: -245, death: -205, kaoju: '推定' },  // 章邯
    jiaodong_tiandan: { birth: -315, death: -250, kaoju: '推定' },  // 田单
    jibei_wangkuang: { birth: 145, death: 192, kaoju: '推定' },  // 王匡
    qi_simarangju: { birth: -540, death: -490, kaoju: '推定' },  // 司马穰苴
    long2_weixiaokuan: { birth: 509, death: 580 },  // 韦孝宽
    dongxian_sunbin: { birth: -382, death: -316, kaoju: '推定' },  // 孙膑
    mi_mizhu: { birth: 165, death: 221, kaoju: '推定' },  // 麋竺
    baibo_guotai: { birth: 150, death: 191, kaoju: '推定' },  // 郭太
    ruo_wangjian: { birth: -303, death: -214, kaoju: '推定' },  // 王翦
    yaozhou_limaozhen: { birth: 856, death: 924 },  // 李茂贞
    quanrong_yiquhai: { birth: -345, death: -272, kaoju: '推定' },  // 义渠骇
    yun_wuli: { birth: -610, death: -550, kaoju: '推定' },  // 吾离
    pizhou_lvbu: { birth: 161, death: 199, kaoju: '推定' },  // 吕布
    qing_quduan: { birth: 1091, death: 1131, kaoju: '异说' },  // 曲端
    han_baoyuan: { birth: -320, death: -270, kaoju: '推定' },  // 暴鸢
    liguo_zhaoshe: { birth: -290, death: -267, kaoju: '推定' },  // 赵奢
    shangzhou_shangyang: { birth: -390, death: -338 },  // 商鞅
    yuan_cj_d_lishuo: { birth: 773, death: 821 },  // 李愬
    mengcheng_d_gaoqiong: { birth: 935, death: 1006 },  // 高琼
    bozhou_d_yujin: { birth: 160, death: 221, kaoju: '推定' },  // 于禁
    lai_wangshifan: { birth: 874, death: 908 },  // 王师范
    mushi_muchong: { birth: 355, death: 410, kaoju: '推定' },  // 公孙五楼
    xiongding_murongyong: { birth: 336, death: 394, kaoju: '推定' },  // 慕容永
    pinghai_laihuer: { birth: 545, death: 618, kaoju: '推定' },  // 来护儿
    linhu_mafang: { birth: 1518, death: 1581 },  // 马芳
    shanrong_lanyu: { birth: 1338, death: 1393, kaoju: '推定' },  // 蓝玉
    lingqiu_zhaowuling: { birth: -340, death: -295, kaoju: '异说' },  // 赵雍
    huo_songlaosheng: { birth: 560, death: 617, kaoju: '推定' },  // 宋老生
    gongsun_d_gongsundu: { birth: 150, death: 204 },  // 公孙度
    gongsun_d_gongsunkang: { birth: 170, death: 221 },  // 公孙康
    jianzhou_nvzhen_limanzhu: { birth: 1405, death: 1467, kaoju: '推定' },  // 李满住
    qingyuan_bd_zhoudewei: { birth: 858, death: 918, kaoju: '推定' },  // 周德威
    changshan_yangyanzhao: { birth: 958, death: 1014 },  // 杨延昭
    hejian_gongsunzan: { birth: 155, death: 199, kaoju: '推定' },  // 公孙瓒
    liangshidu_longjia: { birth: -365, death: -312, kaoju: '推定' },  // 龙贾
    yangshe_yangshezhi: { birth: -625, death: -570, debut: -593, kaoju: '推定' },  // 羊舌职  // CC 12-13 登场：左传宣公十五年
    guzhu_tianyu: { birth: 171, death: 252, kaoju: '推定' },  // 田豫
    dizhou_wangyanzhang: { birth: 863, death: 923 },  // 王彦章
    qu_d_quyi: { birth: 150, death: 195, kaoju: '推定' },  // 麴义
    wangyan_wangyan: { birth: 1090, death: 1139 },  // 王彦
    zhe_d_zheyuqing: { birth: 958, death: 995, kaoju: '异说' },  // 折御卿
    ying_caojingzong: { birth: 457, death: 508 },  // 曹景宗
    kejia_wentianxiang: { birth: 1235, death: 1280, kaoju: '推定' },  // 黄凤
    tingzhou_d_chenmin: { birth: 1110, death: 1170, kaoju: '推定' },   // 陈敏：南宋殿前司「破敌军」统制、汀漳州巡检（《宋史·卷四〇二》），活跃绍兴—乾道；生卒无载，推定。原 260–307 是西晋陈敏的生卒  // 陈敏
    fu2_zhoudi: { birth: 515, death: 565, kaoju: '推定' },  // 周迪
    ouyang_ouyangwei: { birth: 498, death: 563 },  // 欧阳頠
    chu_d_lukang: { birth: 126, death: 195 },  // 陆康
    yan_leyi: { birth: -315, death: -245, kaoju: '推定' },  // 乐毅
    zhao_lianpo: { birth: -305, death: -222, kaoju: '异说' },  // 廉颇
    yang_aner_yangan: { birth: 1180, death: 1214, kaoju: '推定' },  // 杨安儿（红袄军，1214 卒）
    xie_xiefangde: { birth: 1226, death: 1289 },  // 谢枋得
    wan_liuyuan: { birth: 1085, death: 1140, kaoju: '推定' },  // 刘源
    huang_d_sunshuao: { birth: 174, death: 228 },  // 贾逵
    wenzhou_zhangcong: { birth: 1319, death: 1374 },  // 方国珍
    wuling_xiangdancheng: { birth: 15, death: 65, kaoju: '推定' },  // 相单程
    fangla_fangla: { birth: 1075, death: 1121, kaoju: '推定' },  // 方腊
    fang_guozhen_fangguozhen: { birth: 1505, death: 1565, kaoju: '异说' },  // 卢镗
    ouyue_zouyao: { birth: -240, death: -175, debut: -202, kaoju: '异说' },  // 驺摇  // CC 12-13 登场：史记·东越列传：佐汉击项籍
    ruochu_doulian: { birth: -750, death: -690, debut: -701, kaoju: '推定' },  // 鬬廉  // CC 12-13 登场：左传桓公十一年：蒲骚之战
    yue_goujian: { birth: -520, death: -465, kaoju: '推定' },  // 勾践
    xushouhui_zhaopusheng: { birth: 1315, death: 1359, kaoju: '推定' },  // 赵普胜
    wu_sunwu: { birth: -545, death: -470 },  // 孙武
    qiufu_qiufu: { birth: 815, death: 860, kaoju: '推定' },  // 裘甫
    yiyang_d_mengzongzheng: { birth: 1163, death: 1223, kaoju: '异说' },  // 孟宗政
    yezongliu_yezongliu: { birth: 1404, death: 1448, kaoju: '推定' },  // 叶宗留
    huangwang_huangchao: { birth: 820, death: 884, kaoju: '推定' },  // 黄巢
    linshihong_linshihong: { birth: 570, death: 622, kaoju: '推定' },  // 林士弘
    liu_yingbu: { birth: -245, death: -196, kaoju: '推定' },  // 英布
    shuntian_linshuangwen: { birth: 1756, death: 1788 },  // 林爽文
    chunshen_huangxie: { birth: -314, death: -238, kaoju: '推定' },  // 黄歇
    mi_chu_xionglv: { birth: -626, death: -591, kaoju: '推定' },  // 熊旅
    she_ethnic_leiwanxing: { birth: 655, death: 715, kaoju: '推定' },  // 雷万兴
    wang_s_wanghua: { birth: 586, death: 649, kaoju: '异说' },  // 汪华
    hongzhou_zhuwenzheng: { birth: 1336, death: 1365, kaoju: '推定' },  // 朱文正
    gumie_liuyu: { birth: 1622, death: 1694 },  // 李之芳
    hu_d_husansheng: { birth: 1357, death: 1417 },  // 吴允诚
    mino_dagujiji: { birth: 1559, death: 1600, kaoju: '异说' },  // 大谷吉继
    zhuqian_shaoerzineng: { birth: 1198, death: 1281 },  // 少贰资能
    ssangseong_lizichun: { birth: 1315, death: 1361 },  // 李子春
    yao_liuyuan: { birth: 251, death: 310 },  // 刘渊
    kong_d_caogui: { birth: -715, death: -655, kaoju: '推定' },  // 曹刿
    fu_zhou_yanyan: { birth: 152, death: 222, kaoju: '推定' },  // 严颜
    lushui_dongzhuo: { birth: 132, death: 192, kaoju: '异说' },  // 董卓
    cen_d_cenmeng: { birth: 1489, death: 1526, kaoju: '推定' },  // 岑猛
    miao_amishi: { birth: 1405, death: 1460, kaoju: '推定' },  // 阿迷氏
    jiang_s_huanggai: { birth: 154, death: 215, kaoju: '推定' },  // 黄盖
    panyao_pandaxiao: { birth: 1315, death: 1375, kaoju: '推定' },  // 盘大孝
    chen2_zhaofan: { birth: 165, death: 225, kaoju: '推定' },  // 赵范
    qian_songjingyang: { birth: 905, death: 965, kaoju: '推定' },  // 宋景阳
    jiashi_wangxuance: { birth: 612, death: 672, kaoju: '异说' },  // 王玄策
    monpa_meire: { birth: 1618, death: 1680, kaoju: '推定' },  // 洛珠嘉措
    xining_yangyingju: { birth: 1696, death: 1766 },  // 杨应琚
    kalun_dexinga: { birth: 1805, death: 1867, kaoju: '推定' },  // 德兴阿
    golog_wandezhaxi: { birth: 1715, death: 1775, kaoju: '推定' },  // 完德扎西
    lopi_abo: { birth: 1720, death: 1780, kaoju: '推定' },  // 阿波
    donghu_tuiyin: { birth: -25, death: 35, kaoju: '推定' },  // 推寅
    dingling_weilu: { birth: -145, death: -80, debut: -100, kaoju: '推定' },  // 卫律  // CC 12-13 登场：汉书·苏武传
    buriat_tumenjiergale: { birth: 1715, death: 1775, kaoju: '推定' },  // 吉尔嘎勒
    donghui_nanlv: { birth: -170, death: -110, debut: -128, kaoju: '推定' },  // 南闾  // CC 12-13 登场：汉书·武帝纪：元朔元年薉君南闾降
    gonggu_gonggudaozhu: { birth: 1450, death: 1500, kaoju: '推定' },  // 麻利芝
    yizhi_beigou: { birth: 195, death: 255, debut: 238, kaoju: '推定' },  // 难升米  // CC 12-13 登场：倭人传：景初二年遣使
    beihai_shamusheyun: { birth: 1606, death: 1669 },  // 沙牟奢允
    sheng_d_liyiqi: { birth: 1495, death: 1555, kaoju: '异说' },  // 李亿祺
    haikou_wangzhi: { birth: 1501, death: 1559, kaoju: '推定' },  // 汪直
    shanshan_weituqi: { birth: -115, death: -55, kaoju: '推定' },  // 尉屠耆
    qianhui_baiyanhu: { birth: 1830, death: 1882 },  // 白彦虎
    ava_minye_kyawswa: { birth: 1391, death: 1415 },  // 明耶觉苏瓦
    dian_cuanchongdao: { birth: 695, death: 748, kaoju: '推定' },  // 爨崇道
    mon_monuhe: { birth: 1005, death: 1065, kaoju: '推定' },  // 摩奴诃
    niang_suonanjiabo: { birth: 1405, death: 1465, kaoju: '推定' },  // 索南加波
    dalung_sangjiwen: { birth: 1251, death: 1296, kaoju: '异说' },  // 桑吉温
    // dong_nangqianjiabo（囊谦）🔴 [2026-11-09 主人令「没名字的武将删除」] 无本名，已删
    hor_chisang: { birth: 1615, death: 1675, kaoju: '推定' },  // 赤桑
    pyu_duttabaung: { birth: 340, death: 420, kaoju: '推定' },  // 杜达巴翁（《琉璃宫史》传说的室利差罗建城王；纪年不可信，取考古对应的 4 世纪伐毗湿奴城之战，生卒为估）
    pyu_moluo: { birth: 750, death: 810, kaoju: '推定' },  // 摩罗惹
    nongzhigao_huangshimi: { birth: 1005, death: 1053, kaoju: '推定' },  // 黄师宓
    weitou_douti: { birth: 30, death: 74, kaoju: '推定' },  // 兜题
    yumi_anguo: { birth: 90, death: 145, kaoju: '推定' },  // 成国（拘弥王，阳嘉元年132立）
    qiemo_anmoshenpan: { birth: 15, death: 75, kaoju: '推定' },  // 安末深盘
    pishan_daihu: { birth: 20, death: 80, kaoju: '推定' },  // 代胡
    ruoqiang_quhulai: { birth: -35, death: 25, kaoju: '推定' },  // 去胡来
    weili_weilifan: { birth: -90, death: -30, kaoju: '推定' },  // 尉犁泛
    wensu_guyi: { birth: -85, death: -25, kaoju: '推定' },  // 姑翼
    duerbote_duerbote_taiji: { birth: 1540, death: 1600, kaoju: '推定' },  // 博贝
    xiye_zihe: { birth: -75, death: -15, kaoju: '推定' },  // 子合
    faqiang_niechizanpu: { birth: -147, death: -95, kaoju: '推定' },  // 聂赤
    zhuoshi_gaopian: { birth: 821, death: 887 },  // 高骈
    xingliao_dayanlin: { birth: 975, death: 1030, kaoju: '推定' },  // 大延琳
    xihai_d_fulianchou: { birth: 455, death: 529, kaoju: '异说' },  // 伏连筹
    xihai_d_shuluogan: { birth: 390, death: 417 },  // 树洛干
xihai_d_fuyun: { birth: 550, death: 635, kaoju: '推定' },  // 伏允（吐谷浑可汗；635 年兵败身死）
    guzgan_abuhalisi: { birth: 930, death: 995, kaoju: '推定' },  // 阿布哈里斯
    kawusi_haidaer: { birth: 1778, death: 1826 }, // 布哈拉埃米尔海达尔（Haydar bin Shahmurad，1800–1826 在位）  // 海达尔
    xianhai_shamalike: { birth: 995, death: 1044, kaoju: '推定' },  // 沙马利克
    wuhu_dukake: { birth: 930, death: 990, kaoju: '推定' },  // 都卡克
    xingan_hailancha: { birth: 1740, death: 1793, kaoju: '异说' },  // 海兰察
    dongping_langtan: { birth: 1634, death: 1695, kaoju: '异说' },  // 郎坦
    badakhshan_yaerbeige: { birth: 1625, death: 1707, kaoju: '推定' },  // 雅尔贝格
    keliya_fuduxin: { birth: 615, death: 675, kaoju: '推定' },  // 伏阇信
    bailong_suomai: { birth: 270, death: 325, kaoju: '推定' },  // 索劢
    sai_gaijiayun: { birth: 685, death: 745, kaoju: '推定' },  // 盖嘉运
    weiwuer_yusubu: { birth: 1440, death: 1505, kaoju: '推定' },  // 玉素布
    kangba_suonuomugunbu: { birth: 1715, death: 1775, kaoju: '推定' },  // 索诺木衮布
    yong_lujili: { birth: -655, death: -611, kaoju: '推定' },  // 庐戢黎
    jingcheng_d_yuyouzhao: { birth: 1434, death: 1489 },  // 鱼有沼
    xin_baiqi: { birth: -332, death: -257 },  // 白起
    zhao_pangnuan: { birth: -330, death: -235 },  // 庞煖
    xila_anaxicrates: { birth: -500, death: -440, kaoju: '推定', },  // 阿纳克西克拉特斯
    qin_renxiao: { birth: -240, death: -200, debut: -214, kaoju: '推定', },  // 任嚣  // CC 12-13 登场：南海尉
    lagoniya_pausanias: { birth: -510, death: -470, kaoju: '推定', },  // 帕萨尼亚斯
    luoma_gongheguo_marcius: { birth: -230, death: -160, kaoju: '推定', },  // 马尔基乌斯
    pagan_narathihapate: { birth: 1238, death: 1287 },  // 那罗梯诃波帝
    dayue_chenjiong: { birth: 1218, death: 1277, },  // 陈煚
    luomu_kaykhusraw: { birth: 1205, death: 1246, },  // 凯霍斯鲁二世
    bolan_henryk_ii: { birth: 1196, death: 1241, },  // 亨里克二世
    luosi_dmytro: { birth: 1200, death: 1260, kaoju: '推定', },  // 德米特罗
    suzidaer_yuri_ii: { birth: 1188, death: 1238, },  // 尤里二世
    goryeo_piaoxi: { birth: 1180, death: 1250, kaoju: '推定', },  // 朴犀
    qin_weisili: { birth: -340, death: -270, kaoju: '推定' },  // 尉斯离（史无生卒，按前284年在世推定）
    pangzha_halixinge: { birth: 1791, death: 1837 },  // 哈里辛格
    najie_minande: { birth: -185, death: -130, kaoju: '异说' },  // 米南德
    dulan_d_aihamaide: { birth: 1722, death: 1772, kaoju: '异说' },  // 艾哈迈德
    muer_mujier: { birth: 1120, death: 1175, kaoju: '推定' },  // 穆吉尔
    baha_gaiwamu: { birth: 1416, death: 1481, kaoju: '推定' },  // 盖瓦姆
    hali_gedaerzi: { birth: 10, death: 51, debut: 47, kaoju: '推定' },  // 戈达尔兹  // CC 12-13 登场：塔西佗《编年史》11.10
    kalan_suhela: { birth: 435, death: 493, kaoju: '推定' },  // 苏赫拉
    delan_sulun: { birth: -84, death: -52 },  // 苏伦
    huluo_jiyasiding: { birth: 1140, death: 1203, kaoju: '推定' },  // 吉亚斯丁
    aba_shapuer: { birth: 215, death: 270 },  // 沙普尔
    shaozhou_d_mayin: { birth: 852, death: 930 },  // 马殷
    chuzhou_d_huangfuhui: { birth: 900, death: 956, kaoju: '推定' },  // 皇甫晖
    cangzhou_liurengong: { birth: 848, death: 914, kaoju: '推定' },  // 刘仁恭
    yuezhi_xihou: { birth: 915, death: 975, kaoju: '推定' },  // 黄头
    minyue_wuzhu: { birth: -255, death: -190, debut: -222, kaoju: '推定' },  // 无诸  // CC 12-13 登场：史记·东越列传：秦以其地为闽中郡
    funan_fanman: { birth: 180, death: 230, debut: 225, kaoju: '推定' },  // 范蔓  // CC 12-13 登场：梁书·扶南传（推算）
    lancang_faang: { birth: 1316, death: 1393 },  // 法昂
    ahaomu_laqite: { birth: 1622, death: 1672 },  // 拉其特
    elunchunzu_gaishan: { birth: 1630, death: 1690, kaoju: '推定' },  // 盖山
    wazu_banhongwang: { birth: 1880, death: 1946, kaoju: '推定' },  // 胡玉山
    tajikezu_kuerban: { birth: 1730, death: 1790, kaoju: '推定' },  // 库尔班
    jingpozu_zaodan: { birth: 1835, death: 1895, kaoju: '推定' },  // 早丹
    shuizu_panxinjian: { birth: 1820, death: 1869 },  // 潘新简
    liuzhou_shenxiyi: { birth: 1491, death: 1554 },  // 沈希仪
    weizhou_weigao: { birth: 745, death: 805 },  // 韦皋
    dongsheng_weishang: { birth: -215, death: -155, kaoju: '推定' },  // 魏尚
    yansui_wangwei: { birth: 1570, death: 1630, kaoju: '推定' },  // 王威
    xiazhou_lijiqian: { birth: 963, death: 1004 },  // 李继迁
    shizhou_liucong: { birth: 275, death: 318, kaoju: '推定' },  // 刘聪
    han_zhao_huyanyan: { birth: 270, death: 318 },  // 呼延晏
    yanzhou_zhongshiheng: { birth: 985, death: 1045 },  // 种世衡
    manghuti_weidaer: { birth: 1158, death: 1203, kaoju: '推定' },  // 畏答儿
    xingwei_hanba: { birth: 1315, death: 1375, kaoju: '推定' },  // 罕拔
    saerbadaer_lazhake: { birth: 1305, death: 1338, kaoju: '推定' },  // 拉扎克
    kumisi_aerpu: { birth: 1029, death: 1072, kaoju: '推定' },  // 阿尔普
    shahelude_weisitamu: { birth: 550, death: 596, kaoju: '推定' },  // 维斯塔姆
    ribale_faheerdaolai: { birth: 952, death: 997 },  // 法赫尔道莱
    yilihanguo_yisimeier: { birth: 1487, death: 1524, debut: 1501 },  // 伊斯梅尔一世（萨法维沙阿，1501 建萨法维王朝，1510 梅尔夫破昔班尼）
    yilihanguo_d_hezan: { birth: 1271, death: 1304 },  // 合赞
    wulaertu_ajishenti: { birth: 400, death: 451, kaoju: '异说' },  // 瓦尔丹
    armenia_arsacid_mushegh: { birth: 330, death: 377 },  // 穆舍格
    armenia_arsacid_vasak: { birth: 310, death: 368 },  // 瓦萨克
    wulaertu_ashot3: { birth: 920, death: 977, kaoju: '推定' },  // 阿硕特三世（生年推定；953–977 在位，961 迁都阿尼）
    gelujiya_tamaer: { birth: 1160, death: 1213 },  // 塔玛尔
    bendou_alikesai: { birth: 1182, death: 1222 },  // 阿历克塞
    keerjisi_bagelate: { birth: 960, death: 1014, kaoju: '异说' },  // 巴格拉特
    saipulusi_juyi: { birth: 1150, death: 1194 },  // 居伊
    bendou_d_mitelidati: { birth: -135, death: -63 },  // 密特里达梯
    fulijiya_maidasi: { birth: -760, death: -696, kaoju: '推定' },  // 迈达斯
    ldiya_keluoyisi: { birth: -595, death: -546, kaoju: '异说' },  // 克罗伊斯
    pajiama_oumainisi: { birth: -310, death: -241, kaoju: '异说' },  // 欧迈尼斯一世（帕加马）
    bitiniya_diaoduoer: { birth: 1174, death: 1221, kaoju: '异说' },  // 狄奥多尔
    luomu_jilijie: { birth: 1079, death: 1107 },  // 基利杰
    luomu_suleiman: { birth: 1045, death: 1086 },  // 苏莱曼沙
    luomu_kayqubad: { birth: 1192, death: 1237 },  // 凯库巴德
    sailiugu_antiaoke: { birth: -241, death: -187 },  // 安条克
    womaya_muaweiye: { birth: 602, death: 680 },  // 穆阿维叶
    gen_baodewen_iv: { birth: 1161, death: 1185, debut: 1177 },  // 鲍德温四世
    shengdian_qishi_demolai: { birth: 1244, death: 1314, kaoju: '异说' },  // 莫莱
    maerta_qishi_walaite: { birth: 1494, death: 1568, kaoju: '异说' },  // 瓦莱特
    jialedi_nibujianisa: { birth: -634, death: -562, kaoju: '异说' },  // 尼布甲尼撒
    paermila_zhinuobiya: { birth: 240, death: 274 },  // 芝诺比娅
    abasi_mansuer: { birth: 714, death: 775 },  // 曼苏尔
    samaila_muataisuimu: { birth: 796, death: 842, kaoju: '异说' },  // 穆阿台绥姆
    yashu_saergong: { birth: -762, death: -705, kaoju: '异说' },  // 萨尔贡
    youfaladi_yehaiya: { birth: 738, death: 805, kaoju: '推定' },  // 叶海亚
    midi_daiaokaisi: { birth: -728, death: -675, kaoju: '推定' },  // 戴奥凯斯
    daliushi_iii: { birth: -380, death: -330, kaoju: '推定' },  // 大流士三世
    aqimeinide_aertabazanuosi: { birth: -368, death: -330, kaoju: '推定' },  // 阿里奥巴赞斯
    sashan_aerdaxier: { birth: 180, death: 242, debut: 212 },  // 阿尔达希尔  // CC 12-13 登场：塔巴里
    safawei_d_abasi: { birth: 1571, death: 1629 },  // 阿拔斯
    safawei_d_imamquli: { birth: 1576, death: 1632 },  // 伊玛目库里
    aosiruowen_baodewen: { birth: 1058, death: 1118, kaoju: '异说' },  // 鲍德温
    kesa_bulan: { birth: 700, death: 760, kaoju: '推定' },  // 布兰
    aiaoniya_alisita: { birth: -535, death: -496, kaoju: '推定' },  // 阿里斯塔
    yiaoniya_hegesistratus: { birth: -375, death: -325, kaoju: '推定' },  // 赫格西斯特
    jialatai_deaota: { birth: -105, death: -40 },  // 德奥塔鲁斯
    ansxi_aershake: { birth: -280, death: -217, kaoju: '推定' },  // 阿尔沙克
    nabatai_aleitasi: { birth: -115, death: -60, kaoju: '推定' },  // 阿雷塔斯
    xike_lanjite: { birth: 1780, death: 1839 },  // 兰季特辛格
    deli_alawuding: { birth: 1266, death: 1316 },  // 阿拉乌丁
    jieri_jieriwang: { birth: 590, death: 647 },  // 哈尔沙
    kongque_zhantuoluo: { birth: -340, death: -297, kaoju: '异说' },  // 旃陀罗笈多
    mojietuo_pinbisuoluo: { birth: -558, death: -491, kaoju: '异说' },  // 频毗娑罗
    boluo_damoboluo: { birth: 745, death: 810, kaoju: '推定' },  // 达磨波罗
    boluo_vijaya: { birth: -563, death: -505, kaoju: '推定' },  // 毗阇耶
    sumo_sumowang: { birth: -560, death: -500, kaoju: '推定' },  // 苏摩
    jiashi_jiashiwang_d: { birth: -580, death: -520, kaoju: '推定' },  // 梵摩达
    zhuluo_lajialajia: { birth: 947, death: 1014 },  // 拉贾拉贾一世
    zhuluo_lajindela: { birth: 971, death: 1044 },  // 拉金德拉一世（🔴 2026-10-20 主人给定生卒 971–1044）
    pandiya_jiatawaerman: { birth: 1220, death: 1268, kaoju: '推定' },  // 贾塔瓦尔曼
    dedan_dedanwang: { birth: -580, death: -525, kaoju: '推定' },  // 卡比里尔
    maidina_halide: { birth: 592, death: 642, kaoju: '推定' },  // 哈立德
    gulaishi_aibu: { birth: 565, death: 653, kaoju: '异说' },  // 艾布苏富扬
    xierwan_farukusha: { birth: 1685, death: 1719, kaoju: '推定' },  // 法鲁克沙
    xiemian_xiemianwang: { birth: 580, death: 630, debut: 627, kaoju: '推定' },  // 齐贝尔  // CC 12-13 登场：提奥法内斯：627年会希拉克略
    yidier_yidiewang: { birth: 920, death: 975, kaoju: '推定' },  // 约瑟夫
    salai_salaiwang: { birth: 1352, death: 1419 },  // 埃迪古
    mangshi_mangshiwang: { birth: 990, death: 1048, kaoju: '异说' },  // 恰格里
    gen_cuauhtemoc: { birth: 1496, death: 1525, kaoju: '异说' },  // 库奥特莫克
    maya_balaj_chan_kawiil: { birth: 625, death: 692, kaoju: '推定' },  // 巴拉吉坎卡维尔
    xibanya_don_juan: { birth: 1547, death: 1578, kaoju: '推定' },  // 唐胡安
    genji_yoshinaka: { birth: 1154, death: 1184, kaoju: '推定' },  // 木曾义仲
    luosi_mstislav_bold: { birth: 1176, death: 1228, kaoju: '推定' },  // 勇者姆斯季斯拉夫
    putaoya_vasco_da_gama: { birth: 1469, death: 1524, kaoju: '推定' },  // 达伽马
    nuowei_leif: { birth: 970, death: 1020, kaoju: '推定' },  // 莱夫埃里克松
    nuowei_karlsefni: { birth: 980, death: 1030, kaoju: '推定' },  // 卡尔塞夫尼
    falanji_robert_i: { birth: 866, death: 923, kaoju: '推定' },  // 纽斯特里亚的罗贝尔
    yinggelan_stephen: { birth: 1096, death: 1154, kaoju: '推定' },  // 布洛瓦的斯蒂芬
    ruidian_bjorn: { birth: 830, death: 862, kaoju: '推定' },  // 比约恩
    danmai_ragnar: { birth: 800, death: 865, kaoju: '推定' },  // 拉格纳
    weiershi_vortigern: { birth: 390, death: 455, kaoju: '推定' },  // 沃蒂根
    baizanting_alexios_i: { birth: 1057, death: 1118, kaoju: '推定' },  // 阿莱克修斯一世
    aztec_moctezuma_ii: { birth: 1466, death: 1520, kaoju: '推定' },  // 蒙特祖玛二世
    kong_d_ranqiu: { birth: -522, death: -489, kaoju: '推定' },  // 冉求
    gengshi_liuyan: { birth: -15, death: 23, kaoju: '推定' },  // 刘縯
    dangxiang_yebeima: { birth: 1038, death: 1084, kaoju: '推定' },  // 叶悖麻（1082永乐城之战都统军，1084年四月攻安远砦战死，生年推定）
    gen_topa_inca: { birth: 1440, death: 1493, kaoju: '推定' },  // 图帕克
    gen_jasawchan: { birth: 682, death: 734, kaoju: '推定' },  // 亚斯纳昌
    gen_pakal: { birth: 603, death: 683 },  // 帕卡尔大帝（帕伦克，615–683 在位）
    gen_lautaro: { birth: 1534, death: 1557, debut: 1553 },  // 劳塔罗（1553年底图卡佩尔之战年十九统军破杀瓦尔迪维亚）
    gen_saguamanchica: { birth: 1450, death: 1490, kaoju: '推定' },  // 萨瓜曼奇卡
    gen_arariboia: { birth: 1520, death: 1589, kaoju: '推定' },  // 阿拉里博亚
    gen_sundjata: { birth: 1190, death: 1255, debut: 1235, kaoju: '异说' },  // 松迪亚塔  // CC 12-13 登场：基里纳之战
    xibanya_beilaerde: { birth: 1779, death: 1808 },  // 贝拉尔德（1779-10-19～1808-05-02 蒙莱昂战死）
    manding_musa: { birth: 1300, death: 1370, kaoju: '推定' },  // 廷巴克图太守穆萨（1353 在任，生卒无考，推定）
    arakan_mingbin: { birth: 1493, death: 1554 },  // 明彬（1493～1554-01-11）
    dusong_zhangru: { birth: 1240, death: 1300, kaoju: '推定' },  // 张濡（南宋独松关守将，生卒无考，推定）
    xianxia_zhengcai: { birth: 1600, death: 1660, kaoju: '推定' },  // 郑彩（生卒无考，推定）
    tianjing_wangliang: { birth: -10, death: 38, kaoju: '推定' },  // 王梁（东汉初，生年无考，卒 38 年）
    zijing_hanqing: { birth: 1400, death: 1450, kaoju: '推定' },  // 韩青（1449 紫荆关殉国，生年无考，推定）
    ningwu_zhouyuji: { birth: 1590, death: 1644, kaoju: '推定' },  // 周遇吉（1644 宁武关殉国，生年无考，推定）
    tang_guoyuanzhen: { birth: 656, death: 713 },  // 郭元振（656～713）
    putaoya_afonso: { birth: 1370, death: 1461 },  // 布拉干萨公爵阿方索（1370～1461）
    montereau_pressy: { birth: 1350, death: 1420, kaoju: '推定' },  // 普雷西（生卒无考，推定）
    guyan_jiaolian: { birth: 1600, death: 1660, kaoju: '推定' },  // 焦琏（南明桂林守将，生卒无考，推定）
    yumen_suoban: { birth: 80, death: 120, kaoju: '推定' },  // 索班（东汉西域长史，生卒无考，推定）
    yangguan_lixi: { birth: -160, death: -100, kaoju: '推定' },  // 李息（汉武帝将，生卒无考，推定）
    wusheng_dongxian: { birth: 1090, death: 1156, kaoju: '推定' },  // 董先（岳飞部将，生卒无考，推定）
    jiangqi_jiangziya: { birth: -1120, death: -1015, kaoju: '推定' },  // 姜子牙
    jiangqi_guanzhong: { birth: -723, death: -645, kaoju: '推定' },  // 管仲
    yue_fanli: { birth: -536, death: -448, kaoju: '推定' },  // 范蠡
    han_d_zhangliang: { birth: -250, death: -186, kaoju: '推定' },  // 张良
    han_d_caocan: { birth: -245, death: -190, kaoju: '推定' },  // 曹参
    han_d_kouxun: { birth: -15, death: 36, kaoju: '推定' },  // 寇恂
    han_d_jiafu: { birth: 9, death: 55, kaoju: '推定' },  // 贾复
    sunwu_d_lukang: { birth: 226, death: 274 },  // 陆抗
    xijin_yanghu: { birth: 221, death: 278 },  // 羊祜
    dongjin_taokan: { birth: 259, death: 334 },  // 陶侃
    liusong_wangzhene: { birth: 373, death: 418 },  // 王镇恶
    nan_liang_wangsengbian: { birth: 495, death: 555, kaoju: '推定' },  // 王僧辩
    tang_lixiaogong: { birth: 591, death: 640 },  // 李孝恭
    tang_yuchijingde: { birth: 585, death: 658 },  // 尉迟敬德
    tang_zhangrenyuan: { birth: 645, death: 714, kaoju: '推定' },  // 张仁愿
    qifu_d_guoren: { birth: 345, death: 388, kaoju: '推定' },  // 乞伏国仁
    qifu_d_qiangui: { birth: 350, death: 412, kaoju: '推定' },  // 乞伏乾归
    qifu_d_tanda: { birth: 385, death: 428, kaoju: '推定' },  // 乞伏昙达
    nanqi_yuanchongzu: { birth: 440, death: 483 },  // 垣崇祖
    nanqi_zhoupanlong: { birth: 415, death: 493 },  // 周盘龙
    nanqi_chenxianda: { birth: 429, death: 500 },  // 陈显达
    yangwu_lishenfu: { birth: 850, death: 904, kaoju: '推定' },  // 李神福
    yangwu_zhouben: { birth: 862, death: 938, kaoju: '推定' },  // 周本
    yangwu_xuwen: { birth: 862, death: 927 },  // 徐温
    tokugawa_honda_tadakatsu: { birth: 1548, death: 1610 },  // 本多忠胜
    tokugawa_ii_naomasa: { birth: 1561, death: 1602 },  // 井伊直政
    tokugawa_sakakibara: { birth: 1548, death: 1606 },  // 榊原康政
    nidelan_maurits: { birth: 1567, death: 1625 },  // 毛里茨
    nidelan_tromp: { birth: 1598, death: 1653 },  // 特龙普
    nidelan_ruyter: { birth: 1607, death: 1676 },  // 鲁伊特
    boximiya_otakar_ii: { birth: 1233, death: 1278 },  // 奥托卡二世
    boximiya_jiri: { birth: 1420, death: 1471 },  // 伊日
    boximiya_jan_luxembourg: { birth: 1296, death: 1346 },  // 卢森堡的约翰
    danmai_valdemar_i: { birth: 1131, death: 1182 },  // 瓦尔德马一世
    danmai_valdemar_ii: { birth: 1170, death: 1241 },  // 瓦尔德马二世
    danmai_margrete_i: { birth: 1353, death: 1412 },  // 玛格丽特一世
    kongque_bindusara: { birth: -320, death: -273, kaoju: '推定' },  // 宾头娑罗
    kongque_ashoka: { birth: -304, death: -232, kaoju: '推定' },  // 阿育王
    guishuang_yangaozhen: { birth: 30, death: 95, kaoju: '推定' },  // 阎膏珍
    kanata_krishnadevaraya: { birth: 1471, death: 1529 },  // 克里希纳德瓦拉亚
    kanata_bukka_i: { birth: 1310, death: 1377, kaoju: '推定' },  // 布卡一世
    kanata_devaraya_ii: { birth: 1400, death: 1446, kaoju: '推定' },  // 提婆罗耶二世
    gujarat_mahmud_begada: { birth: 1445, death: 1511 },  // 马茂德贝格达
    gujarat_bahadur_shah: { birth: 1505, death: 1537, kaoju: '推定' },  // 巴哈杜尔沙
    gujarat_malik_ayaz: { birth: 1450, death: 1522, kaoju: '推定' },  // 马利克阿亚兹
    gu_aiji_ahmose_i: { birth: -1560, death: -1525, kaoju: '推定' },  // 雅赫摩斯一世
    gu_aiji_seti_i: { birth: -1323, death: -1279, kaoju: '推定' },  // 塞提一世
    gu_aiji_horemheb: { birth: -1365, death: -1292, kaoju: '推定' },  // 霍伦海布
    florence_hawkwood: { birth: 1320, death: 1394, kaoju: '推定' },  // 霍克伍德
    florence_ferrucci: { birth: 1489, death: 1530 },  // 费鲁奇
    jiatailuoniya_ramon_iii: { birth: 1082, death: 1131 },  // 拉蒙·贝伦格尔三世
    jiatailuoniya_ramon_iv: { birth: 1114, death: 1162, kaoju: '推定' },  // 拉蒙·贝伦格尔四世
    jiatailuoniya_lauria: { birth: 1245, death: 1305, kaoju: '推定' },  // 罗杰·德·劳里亚
    corinth_timoleon: { birth: -411, death: -337, kaoju: '推定' },  // 提莫莱昂
    corinth_periander: { birth: -635, death: -585, kaoju: '推定' },  // 佩里安德
    corinth_aristeus: { birth: -475, death: -430, kaoju: '推定' },  // 阿里斯特乌斯
    taimier_shivaji: { birth: 1630, death: 1680 },  // 希瓦吉
    taimier_bajirao: { birth: 1700, death: 1740 },  // 巴吉拉奥一世
    taimier_mahadaji: { birth: 1730, death: 1794 },  // 马哈达吉·辛迪亚
    siam_uthong: { birth: 1314, death: 1369 },  // 乌通王
    siam_samphraya: { birth: 1386, death: 1448 },  // 波隆摩罗阇二世
    siam_kosalek: { birth: 1632, death: 1683 },  // 科沙勒
    machu_xudexun: { birth: 860, death: 940, kaoju: '推定' },  // 许德勋
    machu_qinyanhui: { birth: 860, death: 925, kaoju: '推定' },  // 秦彦晖
    machu_liqiong: { birth: 860, death: 915, kaoju: '推定' },  // 李琼
    gen_ezana: { birth: 320, death: 360, kaoju: '推定' },  // 埃扎纳
    zhagewei_gebulei: { birth: 1162, death: 1205, kaoju: '推定' },  // 拉利贝拉
    adal_ghazi: { birth: 1506, death: 1542, kaoju: '异说' },  // 格拉尼
    gen_parameswara: { birth: 1344, death: 1414 },  // 拜里米苏拉
    sanfoqi_dapunta: { birth: 630, death: 689, debut: 682, kaoju: '推定' },  // 达本陀  // CC 12-13 登场：格杜干武吉碑
    gen_panangkaran: { birth: 746, death: 803, kaoju: '推定' },  // 帕南卡兰
    ternate_babula: { birth: 1528, death: 1583, kaoju: '推定' },  // 巴布拉
    sulu_paduka: { birth: 1350, death: 1417, kaoju: '推定' },  // 巴杜卡
    xishudongyin_lijiasipi: { birth: 1502, death: 1572, kaoju: '异说' },  // 🔴 [2026-10-25 按史] 莱加斯皮：卒 1572（原 1565 误）
    gen_mihirabhoja: { birth: 836, death: 885, kaoju: '异说' },  // 迷企罗波阇
    suomunate_kumalapala: { birth: 1143, death: 1173, kaoju: '异说' },  // 库马拉帕拉
    sengjialuo_dutugamo: { birth: -161, death: -137, kaoju: '推定' },  // 杜图伽摩尼
    puxiangyindu_albukeerke: { birth: 1453, death: 1515 },  // 阿尔布克尔克
    gen_tibirica: { birth: 1500, death: 1558, kaoju: '异说' },  // 蒂巴里萨
    gen_chicomacatl: { birth: 1485, death: 1545, debut: 1519, kaoju: '推定' },  // 奇科马卡特
    gen_hatuey: { birth: 1478, death: 1512, debut: 1511, kaoju: '推定' },  // 哈土依  // CC 12-13 登场：逃至古巴
    gen_bentejui: { birth: 1440, death: 1484, kaoju: '异说' },  // 本特胡伊
    gen_hurao: { birth: 1610, death: 1684, kaoju: '推定' },  // 胡劳
    gen_noli: { birth: 1410, death: 1475, debut: 1460, kaoju: '推定' },  // 诺利  // CC 12-13 登场：发现佛得角
    gen_tome_sousa: { birth: 1503, death: 1549, kaoju: '异说' },  // 托梅
    gen_cortes: { birth: 1485, death: 1547, debut: 1511, kaoju: '异说' },  // 科尔特斯  // CC 12-13 登场：随贝拉斯克斯征古巴
    gen_velazquez: { birth: 1465, death: 1524, debut: 1511, kaoju: '异说' },  // 贝拉斯克斯  // CC 12-13 登场：征古巴
    gen_martim_afonso: { birth: 1500, death: 1564, debut: 1531, kaoju: '异说' },  // 马丁阿方索  // CC 12-13 登场：抵巴西
    gen_morosini: { birth: 1619, death: 1694, kaoju: '异说' },  // 莫罗西尼
    gen_nur_ad_din: { birth: 1118, death: 1174, kaoju: '异说' },  // 努尔丁
    gen_abgar: { birth: -25, death: 50, kaoju: '推定' },  // 阿布加尔五世
    gen_bonifatius: { birth: 360, death: 432, kaoju: '异说' },  // 博尼法提乌斯
    gen_cipriano_figueiredo: { birth: 1540, death: 1605, kaoju: '推定' },  // 西普里亚诺
    liaozu_saitatila: { birth: 1534, death: 1571 },  // 赛塔提腊
    kushi_amanilunnasi: { birth: -60, death: -20, kaoju: '异说' },  // 阿玛尼伦纳斯
    aimala_katali: { birth: 1750, death: 1781, kaoju: '异说' },  // 卡塔里
    aolisha_anatabamo: { birth: 1078, death: 1150, kaoju: '推定' },  // 阿纳塔跋摩
    kanata_lamalaya: { birth: 1510, death: 1575, kaoju: '异说' },  // 拉玛拉亚
    adile_adilesha: { birth: 1490, death: 1534, kaoju: '异说' },  // 阿迪勒沙
    foluolida_meinendeshi: { birth: 1519, death: 1574, debut: 1565 },  // 梅嫩德斯  // CC 12-13 登场：建圣奥古斯丁
    fujisi_fujiweng: { birth: -402, death: -318, kaoju: '异说' },  // 福基翁（雅典名将 Phocion，约前402—前318）
    yilisi_yifeituosi: { birth: -800, death: -750, debut: -776, kaoju: '推定' },  // 伊菲托斯  // CC 12-13 登场：传统首届奥运会
    nuowei_halaer: { birth: 850, death: 933, debut: 872, kaoju: '推定' },  // 哈拉尔  // CC 12-13 登场：哈夫斯峡湾之战
    keernuwaye_geladelong: { birth: 450, death: 510, kaoju: '推定' },  // 格拉德隆
    disidelusi_disidelusi: { birth: 150, death: 215, kaoju: '推定' },  // 罗马帝国武将
    yisatisi_falukezhade: { birth: 625, death: 685, kaoju: '推定' },  // 法鲁克扎德
    jiaye_punafamo: { birth: 570, death: 630, kaoju: '推定' }, // 普那伐摩（《大唐西域记》卷八：7世纪初摩揭陀王，重兴菩提树）  // 普那伐摩
    gen_basarab_i: { birth: 1270, death: 1352 },  // 巴萨拉布
    muwaxide_yakubu: { birth: 1160, death: 1199, kaoju: '推定' },  // 雅库布
    varendra_devapala: { birth: 788, death: 850, kaoju: '推定' },  // 提婆波罗
    chatigangren_wumeide: { birth: 1600, death: 1660, kaoju: '推定' },  // 乌梅德汗
    duonaobaojia_tzimiskes: { birth: 925, death: 976 },  // 齐米斯基
    lumiliya_lalashahin: { birth: 1330, death: 1388 },  // 拉拉沙欣
    yilaka_tundama: { birth: 1520, death: 1585, kaoju: '推定' },  // 通达马
    xingelana_dawila: { birth: 1500, death: 1560, kaoju: '异说' },  // 达维拉
    xiyindu_batuoluome: { birth: 1461, death: 1514, debut: 1496, kaoju: '异说' },  // 巴托洛梅  // CC 12-13 登场：建圣多明各
    jialebi_brasilesuo: { birth: 1700, death: 1765, kaoju: '异说' },  // 布拉斯莱索
    gualani_nicolas: { birth: 1600, death: 1660, kaoju: '推定' },  // 尼古拉斯
    xiadunhe_sviatoslav: { birth: 942, death: 972, kaoju: '异说' },  // 斯维亚托斯拉夫
    gen_bolusi: { birth: -360, death: -325, kaoju: '推定' },  // 波鲁斯
    xiaofulijiya_aerxitis: { birth: -465, death: -422, kaoju: '推定' },  // 阿尔西提斯
    kanan_azemier: { birth: -370, death: -332, kaoju: '推定' },  // 阿泽米尔
    feilisidin_batisi: { birth: -375, death: -332, kaoju: '推定' },  // 巴提斯：卒前332（库尔提乌斯第四卷第六章，加沙城破被处死）
    gen_bir_hambir: { birth: 1550, death: 1620, kaoju: '推定' },  // 比尔汉比尔
    gen_ivan_sratsimir: { birth: 1324, death: 1397 },  // 伊凡斯拉齐
    gen_fasilides: { birth: 1603, death: 1667 },  // 法西里德
    gen_francis_i: { birth: 1494, death: 1547 },  // 弗朗索瓦
    gen_sargis_jaqeli: { birth: 1215, death: 1276, kaoju: '推定' },  // 萨尔吉斯
    gen_man_singh_tomar: { birth: 1460, death: 1516, kaoju: '推定' },  // 曼辛格
    gen_pachacuti: { birth: 1391, death: 1471, kaoju: '异说' },  // 帕查库提
    gen_ibrahim_qutb: { birth: 1512, death: 1580, kaoju: '异说' },  // 易卜拉欣
    gen_adityawarman: { birth: 1310, death: 1375, kaoju: '异说' },  // 阿迪蒂亚
    gen_chan_chak: { birth: 900, death: 960, kaoju: '推定' },  // 查克王
    gen_casimir_great: { birth: 1310, death: 1370 },  // 卡齐米日
    gen_joao_i: { birth: 1357, death: 1433 },  // 若昂一世
    gen_ferdinand_ii: { birth: 1452, death: 1516 },  // 斐迪南二世
    gen_seuthes_iii: { birth: -365, death: -300, kaoju: '推定' },  // 塞乌特斯
    // 原 1192 系误值：他 1189 年已从君士坦丁堡逃回、1196 年已即位，且文献通作「约 1170—1207」
    jialiboli_kaluoyang: { birth: 1170, death: 1207 },  // 卡洛扬（保加利亚沙皇，中文维基/《大英》「约 1170」）
    gen_chabrias: { birth: -420, death: -357, kaoju: '推定' },  // 卡布里亚斯
    sijitai_ateas: { birth: -429, death: -339 },  // 阿泰阿斯
    sijitai_satraces: { birth: -370, death: -320, kaoju: '推定' },  // 萨特拉克斯
    wangdaer_gaisalike: { birth: 389, death: 477, kaoju: '异说' },  // 盖萨里克
    aswaka_cleophis: { birth: -350, death: -295, kaoju: '推定' },  // 克莱奥菲斯
    aornos_aphrikes: { birth: -370, death: -326, kaoju: '推定' },  // 阿夫里凯斯
    julushi_catanes: { birth: -375, death: -323, kaoju: '推定' },  // 卡塔涅斯
    wukexiya_madates: { birth: -370, death: -324, kaoju: '推定' },  // 马达泰斯
    dasaleiti_kleitos: { birth: -365, death: -325, kaoju: '推定' },  // 克莱图斯
    hesitiya_yiasong: { birth: -400, death: -370, kaoju: '推定' },  // 伊阿宋（斐赖僭主、色萨利 tagus；前 370 遇刺，Xen. Hell. 6.4.30）
    hekaniya_artabazos: { birth: -389, death: -325, kaoju: '推定' },  // 阿尔塔巴佐斯
    kapaduoxiya_sabiktas: { birth: -375, death: -322, debut: -332, kaoju: '推定' },  // 萨比克塔斯（阿里安 II.4.2 前333 夏受任南卡帕总督；登场前332 年粒度）
    maermajika_paraetos: { birth: -370, death: -325, kaoju: '推定' },  // 帕拉伊托斯
    ameng_jisi: { birth: -380, death: -325, kaoju: '推定' },  // 阿曼阿托
    eerbulushi_beisusi: { birth: -370, death: -329, kaoju: '推定' },  // 贝苏斯
    aliya_satibazanishi: { birth: -375, death: -328, kaoju: '推定' },  // 萨提巴扎尼斯
    xuliya_shoujiang: { birth: -380, death: -328, kaoju: '推定' },  // 马泽乌斯：卒前328（阿里安第四卷第十八章，巴比伦总督任上去世）
    emesene_xierkuhe: { birth: 1105, death: 1169, kaoju: '推定' },  // 🔴 [2026-10-25 按史] 希尔库赫：卒 1169（原 1146 误）
    sute_spitamenes: { birth: -370, death: -328, kaoju: '推定' },  // 斯皮塔米尼斯
    jiduoluoxiya_xibiertiwusi: { birth: -370, death: -319, kaoju: '推定' },  // 西比尔提乌斯
    aolitai_shouling: { birth: -375, death: -315, kaoju: '推定' },  // 拉托尼斯
    shiyuzu_aolaqiuzhang: { birth: -180, death: -120, kaoju: '推定' },  // 阿波罗多洛斯
    kamanniya_zongdu: { birth: -370, death: -320, kaoju: '推定' },  // 阿斯普兰斯
    keerman_xierzhan_shoujiang: { birth: -370, death: -320, kaoju: '推定' },  // 霍斯劳
    zhageluosi_guanjiang: { birth: -370, death: -320, kaoju: '推定' },  // 巴赫拉姆
    lulisitan_shoujiang: { birth: -370, death: -320, kaoju: '推定' },  // 舒特鲁克
    golpayegan_yicheng: { birth: -370, death: -320, kaoju: '推定' },  // 尼扎姆
    meisuobudamiya_shoujiang: { birth: -380, death: -320, kaoju: '推定' },  // 萨宾
    panfeiliya_apollonios: { birth: -240, death: -175, kaoju: '推定' },  // 阿波罗尼奥斯
    baihaliye_djedkhonsu: { birth: -630, death: -570, kaoju: '推定' },  // 杰德孔苏
    kuida_chakar: { birth: 1480, death: 1533, kaoju: '推定' },  // 恰卡尔
    zhalange_barsaentes: { birth: -370, death: -330, kaoju: '推定' },  // 巴尔塞恩特斯
    maikelan_punong: { birth: 950, death: 1015, kaoju: '推定' },  // 普农
    sumeier_nabopalasa: { birth: -658, death: -605, kaoju: '异说' },  // 那波帕拉萨（乌鲁克·新巴比伦开国君主）
    wuer_boshasha: { birth: -580, death: -539, kaoju: '推定' },  // 伯沙撒（乌尔城·新巴比伦摄政王）
    guyashu_tigelate: { birth: -795, death: -727, kaoju: '推定' },  // 提格拉特（亚述城·提格拉特帕拉沙尔三世）
    xikesuosi_samutike: { birth: -685, death: -610, kaoju: '推定' },  // 萨姆提克（阿瓦里斯·萨姆提克一世）
    dibisi_tahaerka: { birth: -710, death: -664, kaoju: '推定' },  // 塔哈尔卡（瓦塞特·埃及第二十五王朝法老）
    heti_alialate: { birth: -405, death: -322, debut: -350, kaoju: '异说' },  // 阿里阿拉特一世（北卡帕多细亚；治马扎卡一带，非提亚纳）  // CC 12-13 登场：狄奥多罗斯31.19
    aiji_neiketaneibu: { birth: -420, death: -360, kaoju: '推定' },  // 内克塔内布（孟菲斯·埃及第三十王朝开国法老内克塔内布一世）
    shang_weiwuji: { birth: -300, death: -243, kaoju: '推定' },  // 魏无忌（安阳·战国信陵君，安阳夺晋鄙军救赵破秦）
    yamaxun_faernake: { birth: -215, death: -155, kaoju: '推定' },  // 法尔纳克（忒弥斯基拉·本都国王法尔纳克一世）
    teluoyi_maniya: { birth: -440, death: -399, kaoju: '推定' },  // 马尼亚（特洛伊·达达诺斯女副总督，镇守伊利昂）
    ailan_julushi: { birth: -600, death: -530, debut: -559, kaoju: '异说' },  // 居鲁士二世（苏萨·波斯帝国创立者，定都苏萨）  // CC 12-13 登场：即位安善王
    zhou_jifu: { birth: -852, death: -775, kaoju: '推定' },  // 吉甫（岐山·西周太师尹吉甫，前823年自岐周统六师北伐猃狁）
    yin_yuejin: { birth: 159, death: 218, kaoju: '推定' },  // 乐进（朝歌·建安十年攻克朝歌斩严敬）
    xibolai_majiabi: { birth: -190, death: -160, kaoju: '推定' },  // 犹大马加比（耶路撒冷·马加比起义领袖收复耶路撒冷）
    gen_caffa_consul: { birth: 1425, death: 1475, kaoju: '推定' },  // 斯夸尔（卡法·热那亚末任卡法执政官，1475年卡法围城战殉城）
    baolusi: { birth: -254, death: -216, kaoju: '推定' },  // 保卢斯（坎尼战役罗马执政官卢基乌斯·埃米利乌斯·保卢斯，前216年阵亡）
    waluo: { birth: -256, death: -195, kaoju: '推定' },  // 瓦罗（坎尼战役罗马执政官盖乌斯·特伦提乌斯·瓦罗）
    aitiliusi: { birth: 391, death: 454, kaoju: '异说' },  // 埃提乌斯（沙隆战役西罗马名将弗拉维乌斯·埃提乌斯）
    gen_aristobulus_ii: { birth: -100, death: -49, kaoju: '推定' },  // 阿里斯托布鲁斯二世（哈斯蒙尼王，约前100–前49）
    bfe3_1: { birth: -630, death: -586, kaoju: '推定' },  // 西底家
    bfe3_13: { birth: -300, death: -224, kaoju: '推定' },  // 项燕（前225城父、前224蕲南战死；《楚世家》《六国年表》）
    chuguo_fuchu: { birth: -265, death: -223, kaoju: '推定' },  // 楚王负刍（前223寿春被俘）
    bfe3_28: { birth: -215, death: -154, kaoju: '推定' },  // 刘濞
    bfe3_77: { birth: 200, death: 260, kaoju: '异说' },  // 瓦勒良
    bfe3_79: { birth: 214, death: 275, kaoju: '推定' },  // 奥勒良
    bfe3_81: { birth: 278, death: 312, kaoju: '推定' },  // 马克森提乌斯
    bfe3_78: { birth: 227, death: 263, kaoju: '推定' },  // 诸葛瞻
    bfe3_91: { birth: 384, death: 423, kaoju: '推定' },  // 霍诺留
    bfe3_71: { birth: 154, death: 202, kaoju: '推定' },  // 袁绍
    bfe3_92: { birth: 400, death: 447, kaoju: '推定' },  // 阿内吉斯克鲁斯
    bfe3_14: { birth: -260, death: -214, kaoju: '推定' },  // 屠睢
    bfe3_17: { birth: -240, death: -205, kaoju: '推定' },  // 王离
    bfe3_9: { birth: -300, death: -244, kaoju: '推定' },  // 王龁
    bfe3_7: { birth: -300, death: -269, kaoju: '推定' },  // 胡阳
    bfe3_6: { birth: -324, death: -261, kaoju: '推定' },  // 安条克一世
    bfe3_73: { birth: 160, death: 224, kaoju: '推定' },  // 阿尔达班四世
    bfe3_46: { birth: -82, death: -46, debut: -52, kaoju: '推定' },  // 维钦托利  // CC 12-13 登场：高卢战记7.4
    bfe3_88: { birth: 340, death: 383, kaoju: '推定' },  // 苻融
    bfe3_36: { birth: -160, death: -88, kaoju: '推定' },  // 李广利
    bfe3_24: { birth: -220, death: -161, kaoju: '推定' },  // 老上单于
    bfe3_34: { birth: -120, death: -96, kaoju: '推定' },  // 儿单于
    bfe3_38: { birth: -130, death: -96, kaoju: '推定' },  // 且鞮侯单于
    bfe3_64: { birth: 40, death: 91, kaoju: '推定' },  // 北单于
    bfe3_48: { birth: -100, death: -31, kaoju: '推定' },  // 呼韩邪单于
    bfe3_69: { birth: 155, death: 191, kaoju: '推定' },  // 华雄
    bfe3_70: { birth: 157, death: 198, kaoju: '推定' },  // 刘繇
    bfe3_20: { birth: -230, death: -170, kaoju: '推定' },  // 卫满
    bfe3_31: { birth: -160, death: -108, kaoju: '推定' },  // 卫右渠
    bfe3_74: { birth: 175, death: 235, kaoju: '推定' },  // 轲比能
    bfe_dalriada_king: { birth: 700, death: 761, kaoju: '推定' },  // 费尔古斯
    gen_john_comyn: { birth: 1260, death: 1306, kaoju: '推定' },  // 科明
    bfe_sigismund: { birth: 1368, death: 1437, kaoju: '推定' },  // 西吉斯蒙德
    bfe_chanca_chief: { birth: 1400, death: 1450, debut: 1438, kaoju: '推定' },  // 阿斯塔瓦兰卡  // CC 12-13 登场：贝坦索斯《印加概述》
    bfe_sue_harutaka: { birth: 1521, death: 1555, kaoju: '推定' },  // 陶晴贤
    bfe_rajah_sulayman: { birth: 1520, death: 1575, kaoju: '推定' },  // 拉者苏莱曼三世
    bfe_muzaffar_shah: { birth: 1548, death: 1593, kaoju: '推定' },  // 穆扎法尔三世
    bfe_coyett: { birth: 1615, death: 1687, kaoju: '推定' },  // 揆一
    bfe_jaya_prakash: { birth: 1711, death: 1768, kaoju: '推定' },  // 普拉卡什
    bfe_pisa_king: { birth: -680, death: -620, debut: -644, kaoju: '推定' },  // 潘塔琉斯  // CC 12-13 登场：保萨尼亚斯：第34届奥运会
    bfe_cimmerian_king: { birth: -720, death: -640, kaoju: '推定' },  // 图格达梅
    bfe_prasenajit: { birth: -600, death: -520, kaoju: '推定' },  // 波斯匿
    bfe_kalinga_king: { birth: -560, death: -500, kaoju: '推定' },  // 婆摩
    bfe_anga_king: { birth: -580, death: -530, kaoju: '推定' },  // 达摩婆罗
    bfe_pushyamitra: { birth: -240, death: -149, kaoju: '推定' },  // 普沙密多罗
    bfe_antigonus: { birth: -382, death: -301, debut: -332, kaoju: '推定' },  // 安提柯一世（阿里安 I.29 前333 留镇凯莱奈；登场前332 年粒度）
    antigonid_demetrius: { birth: -337, death: -283, kaoju: '推定' },  // 德米特里一世（攻城者；卒于塞琉古软禁中，普鲁塔克《德米特里传》52）
    bfe_dian_chief: { birth: -330, death: -270, kaoju: '推定' },  // 苴兰
    bfe_niu_han: { birth: -5, death: 45, kaoju: '推定' },  // 牛邯
    bfe_ngo_nhat_khanh: { birth: 925, death: 971, kaoju: '推定' },  // 吴日庆
    bfe_rusa_i: { birth: -760, death: -714, kaoju: '推定' },  // 鲁萨一世：前714 乌拉尔图王（前735–714 在位），萨尔贡二世第八次远征
    bfe_qijie: { birth: -330, death: -279, kaoju: '推定' },  // 骑劫：前279 即墨之战燕军主将，代乐毅；田单火牛阵所破
    bfe_chuzi: { birth: -340, death: -284, kaoju: '推定' },  // 触子：前284 济西之战齐军主将
    bfe_lifu: { birth: -300, death: -251, kaoju: '推定' },  // 栗腹：前251 鄗之战燕军主将，为廉颇所擒
    bfe_touman: { birth: -260, death: -209, kaoju: '推定' },  // 头曼：前215 蒙恬所逐匈奴单于；前209 为冒顿所杀
    bfe_xiangliang: { birth: -260, death: -208, kaoju: '推定' },  // 项梁：秦末楚军主帅，前208 定陶为章邯所袭杀
    bfe_crassus: { birth: -115, death: -53, kaoju: '推定' },  // 克拉苏：罗马前三头，前53 卡莱之战统帅，兵败被杀
    bfe_zhanghe: { birth: 167, death: 231, kaoju: '推定' },  // 张郃：曹魏名将，215 巴西宕渠之战为张飞所破
    bfe_andragoras: { birth: -300, death: -238, kaoju: '推定' },  // 安德拉戈拉斯：塞琉古所署帕提亚总督，前238 为阿尔沙克一世所败
    bfe_mendenus: { birth: -380, death: -329, kaoju: '推定' },  // 门德努斯：前329 波利提美图斯河之战马其顿偏师主将
    bfe_erigius: { birth: -380, death: -325, kaoju: '推定' },  // 埃里吉乌斯：前330 讨萨提巴扎尼斯、阵前斩之
    bfe_shulezhong: { birth: 30, death: 90, kaoju: '推定' },  // 榆勒（疏勒王忠）：东汉疏勒叛王，为班超所平
    bfe_zhangping: { birth: -260, death: -205, debut: -205, kaoju: '推定' },  // 章平：雍王章邯之弟，前205 好畤、景陵为周勃曹参所破
    bfe_wangjing: { birth: 200, death: 260, kaoju: '推定' },  // 王经：曹魏雍州刺史，255 洮西为姜维所破
    bfe_wangyan: { birth: 256, death: 311, kaoju: '推定' },  // 王衍：西晋太尉，311 宁平城行台元帅，为石勒所执
    bfe_zhanghedu: { birth: 300, death: 351, kaoju: '推定' },  // 张贺度：后赵将领，350 苍亭之战为冉闵所破
    bfe_murongbao: { birth: 355, death: 398, kaoju: '推定' },  // 慕容宝：后燕太子，395 参合陂之战主帅，为拓跋珪所破
    bfe_yangyu: { birth: 470, death: 529, kaoju: '推定' },  // 杨昱：北魏东南道大都督，529 守荥阳，城破被陈庆之执获
    bfe_vahan: { birth: 600, death: 636, kaoju: '推定' },  // 瓦汉：拜占庭亚美尼亚籍统帅，636 雅穆克战役主帅
    bfe_likaigu: { birth: 630, death: 700, kaoju: '推定' },  // 李楷固：武周玉钤卫大将军，698 天门岭追击大祚荣而大败
    bfe_abdullah_ali: { birth: 712, death: 764, kaoju: '推定' },  // 阿卜杜拉：阿拔斯宗室，754 尼西比斯争位兵败被擒
    bfe_leo_phokas: { birth: 870, death: 920, kaoju: '推定' },  // 利奥福卡斯：拜占庭野战军统帅，917 阿海洛斯之战败于西美昂
    bfe_bulcsu: { birth: 900, death: 955, kaoju: '推定' },  // 布尔丘：马扎尔 harka，955 莱希河之战马扎尔军主将，被处死
    bfe_liurenshan: { birth: 900, death: 957, kaoju: '推定' },  // 刘仁赡：南唐寿州守将，957 后周攻寿春，坚守不下
    bfe_chengong: { birth: 1000, death: 1052, kaoju: '推定' },  // 陈珙：北宋知邕州，1052 侬智高破邕州时被执
    bfe_muhammad_ghur: { birth: 1149, death: 1206, kaoju: '推定' },  // 穆罕默德古尔：古尔苏丹，1191 第一次塔兰战役主帅（第二次塔兰胜）
    bfe_youxian: { birth: 1200, death: 1263, kaoju: '推定' },  // 游显：蒙古所署襄阳副达鲁花赤，1239 京襄之战为宋军所擒
    bfe_umar: { birth: 1230, death: 1288, kaoju: '推定' },  // 乌马儿：元朝水军统帅，1288 白藤江之战被俘
    bfe_chagatai: { birth: 1183, death: 1242, kaoju: '推定' },  // 察合台：蒙古宗王，1221 与窝阔台共攻乌奇
    bfe_kniprode: { birth: 1310, death: 1382, kaoju: '推定' },  // 克尼普罗德：条顿大团长（1352–1382 在任），1370 鲁道战役主帅
    bfe_suleiman_pasha: { birth: 1400, death: 1479, kaoju: '推定' },  // 苏莱曼帕夏：鲁米利亚贝伊莱尔贝伊，1475 瓦斯卢伊战役奥斯曼军统帅
    bfe_frederick_iii: { birth: 1415, death: 1493, kaoju: '推定' },  // 腓特烈三世：神圣罗马皇帝（1452–1493 在位），1485 维也纳围城守方
    bfe_yibula: { birth: 1450, death: 1533, kaoju: '推定' },  // 亦不剌：蒙古右翼太师，1510 达兰特哩衮之战为达延汗所败、逃青海
    bfe_takayutpi: { birth: 1500, death: 1540, kaoju: '推定' },  // 多迦逾毕：汉达瓦底（白古）末王，1538–39 东吁攻勃固时守方
    bfe_mingyiswa: { birth: 1550, death: 1593, kaoju: '推定' },  // 明耶苏瓦：东吁王储（莽应里之子），1593 廊沙拉之战主帅，阵亡
    bfe_potocki: { birth: 1620, death: 1648, kaoju: '推定' },  // 波托茨基：波兰盖特曼，1648 黄水战役波军统帅，兵败被俘
    bfe_fuquan: { birth: 1653, death: 1703, kaoju: '推定' },  // 福全：清抚远大将军（裕亲王），1690 乌兰布通之战清军主帅
    bfe_tsering_dondub: { birth: 1660, death: 1730, kaoju: '推定' },  // 策凌敦多布：准噶尔名将，1720 清军入藏时准噶尔守军统帅
    bfe_zengguoquan: { birth: 1824, death: 1890, kaoju: '推定' },  // 曾国荃：湘军统帅，1862 雨花台之战被李秀成围攻的守方主帅
    bfe_xiaoceling: { birth: 1700, death: 1750, kaoju: '推定' },  // 策零敦多布：准噶尔将领，1731 和通泊之战前线指挥
    bfe_mahathammaracha: { birth: 1500, death: 1590, kaoju: '推定' },  // 玛欣他拉：阿瑜陀耶王（1569–1590 在位），1569 城破时守方
    bfe_quzhisheng: { birth: 620, death: 660, kaoju: '推定' },  // 麴智盛：高昌末王，640 唐军围高昌城时守方（麴文泰已病死）
    bfe_arslan_shah: { birth: 1090, death: 1118, kaoju: '推定' },  // 阿尔斯兰沙：伽色尼苏丹（1116–1117 在位），1117 沙赫拉巴德之战败于桑贾尔
    bfe_bogislaw_i: { birth: 1125, death: 1187, kaoju: '推定' },  // 博吉斯拉夫：波美拉尼亚公爵（1156–1187 在位），1184 亚斯蒙德海战守方
    bfe_wanggeon: { birth: 877, death: 943, kaoju: '推定' },  // 王建：高丽太祖（877–943），927 公山之战为甄萱所败，后统一后三国
    bfe_oda_nobuhide: { birth: 1511, death: 1551, kaoju: '推定' },  // 织田信秀：织田信长之父，1548 小豆坂之战织田方主将
    bfe_liuping: { birth: 980, death: 1041, kaoju: '推定' },  // 刘平：鄜延路副都部署，1040 三川口宋军主将
    bfe_taobao: { birth: 280, death: 340, kaoju: '推定' },  // 桃豹：后赵将领，320 与祖逖争蓬陂坞（东西二台）
    bfe_ashina_duzhi: { birth: 620, death: 680, kaoju: '推定' },  // 阿史那都支：西突厥十姓可汗，679–680 裴行俭以计擒于碎叶
    bfe_achaemenes: { birth: -520, death: -460, kaoju: '推定' },  // 阿凯门尼斯：薛西斯之弟、波斯舰队统帅，前480 阿特米西乌姆海战
    bfe_huyan_wang: { birth: 1, death: 90, kaoju: '推定' },  // 呼衍王：东汉北匈奴呼衍王，73 年窦固破之于蒲类海
    bfe_ukita_hideie: { birth: 1573, death: 1655, kaoju: '推定' },  // 宇喜多秀家：丰臣五大老之一，1592 晋州、1593 幸州朝鲜侵攻军总大将
    bfe_todo_takakage: { birth: 1556, death: 1630, kaoju: '推定' },  // 藤堂高虎：丰臣水军将领，1597 鸣梁海战日本水军统率
    bfe_sogo_kazumasa: { birth: 1554, death: 1587, kaoju: '推定' },  // 十河存保：三好氏一族，1582 中富川之战阿波方主将
    bfe_ashina_yoshihiro: { birth: 1565, death: 1614, kaoju: '推定' },  // 芦名义广：芦名氏当主，1589 摺上原之战主将
    bfe_wanggao: { birth: 1520, death: 1575, kaoju: '推定' },  // 王杲：建州右卫首领，1574 古勒寨之战为李成梁所破
    bfe_aulax: { birth: 930, death: 970, kaoju: '推定' },  // 奥拉克斯：969 年安条克守将（哈姆丹王朝），城破降拜占庭
    feilisidin_geliya: { birth: -1050, death: -1000, kaoju: '推定' },  // 歌利亚：非利士迦特猛将（撒上17）
    haikou_maohaifeng: { birth: 1520, death: 1558, kaoju: '推定' },  // 毛海峰（王滶）：王直养子，1558 岑港败死
    handong_liuheita: { birth: 580, death: 623, kaoju: '推定' },  // 刘黑闼：隋末河北群雄，623 被俘杀
    bfe_sinan_pasha: { birth: 1545, death: 1605, kaoju: '推定' },
    bfe_qutlugh_khwaja: { birth: 1260, death: 1303, kaoju: '推定' },
    khoshut_lhasang: { birth: 1650, death: 1717, kaoju: '推定' },
    yuan_nahachu: { birth: 1320, death: 1388, kaoju: '推定' },
    baiji_shenjian: { birth: 910, death: 936, kaoju: '推定' },
    dayan_cuiqianyou: { birth: 700, death: 760, kaoju: '推定' },
    ethiopia_lebnadengel: { birth: 1496, death: 1540, kaoju: '推定' },
    houhan_lishouzhen: { birth: 890, death: 949, kaoju: '推定' },
    dulan_azimuhan: { birth: 1770, death: 1823, kaoju: '推定' },
    buni_mathos: { birth: -290, death: -237, kaoju: '推定' },
    tang_qikerang: { birth: 840, death: 885, kaoju: '推定' },
    xiongnu_hunxiewang: { birth: -160, death: -115, kaoju: '推定' },
    khon_wangzun: { birth: 1300, death: 1354, kaoju: '推定' },
    dulan_muzaffarkhan: { birth: 1760, death: 1818, kaoju: '推定' },
    qin_hengyi: { birth: -310, death: -227, kaoju: '推定' },
    dajin_wanyaneke: { birth: 1180, death: 1232, kaoju: '推定' },
    kuman_tugorkan: { birth: 1030, death: 1096, kaoju: '推定' },
    kuman_oleshky_boniak: { birth: 1050, death: 1110 },  // 博尼亚克
    baizanting_diaofeilusi: { birth: 813, death: 842 },
    zhelouqi_puliteweilajie: { birth: 1166, death: 1192 },
    baojian_herman: { birth: 1170, death: 1248, kaoju: '推定' },
    qi_tianji: { birth: -385, death: -315, kaoju: '推定' },
    yuenan_ruanguangzuan: { birth: 1783, death: 1802, debut: 1801 },
    osman_kapadan: { birth: 1660, death: 1730, kaoju: '推定' },
    bfe_andronikos_komnenos: { birth: 1118, death: 1185, kaoju: '推定' },
    tujue_abo_dagan: { birth: 690, death: 745, kaoju: '推定' },
    xiongnu_yizhixie: { birth: -170, death: -114, kaoju: '推定' },
    luosi_svyatopolk: { birth: 980, death: 1019, kaoju: '推定' },
    shu_masu: { birth: 190, death: 228, kaoju: '推定' },
    dajin_wanyan_zhongde: { birth: 1190, death: 1234, kaoju: '推定' },
    halapeng_yiba: { birth: 1240, death: 1298, kaoju: '推定' },
    yuan_shidielibisi: { birth: 1330, death: 1374, kaoju: '推定' },
    muwaxide_axatafu: { birth: 1190, death: 1248, kaoju: '推定' },
    gepids_cunimund: { birth: 490, death: 567, kaoju: '推定' },
    uesugi_chaoding: { birth: 1525, death: 1546 },  // 上杉朝定
    tujishi_tuhuoxian: { birth: 710, death: 750, kaoju: '推定' },  // 吐火仙（骨啜，740 献俘长安获唐玄宗赦免授左金吾大将军，生卒史失载）
    dongjin_simachi: { birth: 284, death: 313 },  // 司马炽（《晋书·孝怀帝纪》，生卒正史明载）
    zhao_zhaokuo: { birth: -284, death: -260, kaoju: '推定' },  // 赵括（生年史失载，避父赵奢 -290 同生年推定）
    kalbids_ibnhawwas: { birth: 1010, death: 1068, kaoju: '推定' },
    zhanger: { birth: -270, death: -202, kaoju: '推定' },   // 张耳（约前 270–前 202）
    gaogouli_liuli: { birth: -50, death: 18, debut: -19, kaoju: '推定' },   // 类利/琉璃明王（约前 50–18），前 19 即位，3 年迁都国内城  // CC 12-13 登场：即位于卒本
    otomo_sorin: { birth: 1530, death: 1587 },   // 大友宗麟
    ming_shenyourong: { birth: 1550, death: 1627 },   // 沈有容
    yinggelan_lionheart: { birth: 1157, death: 1199, kaoju: '推定' },
    yinggelan_henryii: { birth: 1133, death: 1189, kaoju: '推定' },
    yinggelan_clare: { birth: 1130, death: 1176, kaoju: '推定' },
    yinggelan_fastolf: { birth: 1380, death: 1459, kaoju: '推定' },
    weiershi_arthur: { birth: 500, death: 537, kaoju: '推定' },
    yinggelan_lancelot: { birth: 490, death: 550, kaoju: '推定' },
    yinggelan_gawain: { birth: 510, death: 560, kaoju: '推定' },
    weiershi_mordred: { birth: 510, death: 540, kaoju: '推定' },
    yinggelan_tristan: { birth: 520, death: 560, kaoju: '推定' },
    yinggelan_robinhood: { birth: 1160, death: 1240, kaoju: '推定' },
    yinggelan_littlejohn: { birth: 1165, death: 1240, kaoju: '推定' },
    yinggelan_nottingham: { birth: 1150, death: 1210, kaoju: '推定' },
    yinggelan_friartuck: { birth: 1160, death: 1240, kaoju: '推定' },
    yinggelan_aethelfrith: { birth: 570, death: 617, kaoju: '推定' },
    yinggelan_tostig: { birth: 1026, death: 1066, kaoju: '推定' },
    gaolu_conqueror: { birth: 1028, death: 1087, debut: 1047, kaoju: '推定' },
    gaolu_roland: { birth: 736, death: 778, kaoju: '推定' },
    gaolu_reynald: { birth: 1125, death: 1187, kaoju: '推定' },
    gaolu_lahire: { birth: 1390, death: 1443, kaoju: '推定' },
    gaolu_alencon: { birth: 1409, death: 1476, kaoju: '推定' },
    gaolu_bertrand: { birth: 1350, death: 1400, kaoju: '推定' },
    gaolu_demetz: { birth: 1350, death: 1420, kaoju: '推定' },
    gaolu_josselyne: { birth: 1380, death: 1440, kaoju: '推定' },
    gaolu_graville: { birth: 1380, death: 1440, kaoju: '推定' },
    gaolu_richemont: { birth: 1366, death: 1457, kaoju: '推定' },
    nuowei_hardrada: { birth: 1015, death: 1066, kaoju: '推定' },
    nuowei_erikred: { birth: 950, death: 1003, kaoju: '推定' },
    nuowei_hrolf: { birth: 860, death: 932, kaoju: '推定' },
    nuowei_ulf: { birth: 1010, death: 1066, kaoju: '推定' },
    nuowei_halldor: { birth: 1010, death: 1066, kaoju: '推定' },
    nuowei_kalf: { birth: 990, death: 1051, kaoju: '推定' },
    nuowei_finn: { birth: 990, death: 1065, kaoju: '推定' },
    nuowei_einar: { birth: 980, death: 1050, kaoju: '推定' },
    kasidiliya_sancho: { birth: 1036, death: 1072, kaoju: '推定' },
    xibanya_orellana: { birth: 1511, death: 1546, kaoju: '推定' },
    xibanya_gonzalo: { birth: 1502, death: 1548, kaoju: '推定' },
    yuenan_lelai: { birth: 1390, death: 1418, kaoju: '推定' },
    yuenan_letrien: { birth: 1390, death: 1427, kaoju: '推定' },
    yuenan_luunhanchu: { birth: 1390, death: 1441, kaoju: '推定' },
    yuenan_buibi: { birth: 1000, death: 1050, kaoju: '推定' },
    chenla_suryavarman: { birth: 970, death: 1050, kaoju: '推定' },
    chenla_jayaviravarman: { birth: 1050, death: 1100, kaoju: '推定' },
    chenla_udayaditya: { birth: 1000, death: 1050, kaoju: '推定' },
    feierganna_qutlugh: { birth: 1450, death: 1505, kaoju: '推定' },
    jinzhang_tokhtamysh: { birth: 1342, death: 1406, kaoju: '推定' },
    jinzhang_urus: { birth: 1330, death: 1377, kaoju: '推定' },
    inca_huayna: { birth: 1468, death: 1527, kaoju: '推定' },
    han_liubiao: { birth: 142, death: 208, kaoju: '推定' },
    han_yanbaihu: { birth: 170, death: 210, kaoju: '推定' },
    han_yuji: { birth: 150, death: 200, kaoju: '推定' },
    baibo_zhangjue: { birth: 140, death: 184, kaoju: '推定' },
    ethiopia_abraha: { birth: 520, death: 570, kaoju: '推定' },
    ethiopia_yekuno: { birth: 1240, death: 1285, kaoju: '推定' },
    shiwaben_barbarossa: { birth: 1122, death: 1190, kaoju: '推定' },
    wende_siegfried: { birth: 700, death: 760, kaoju: '推定' },
    kelimiya_embriaco: { birth: 1100, death: 1180, kaoju: '推定' },
    lunbadi_sforza: { birth: 1401, death: 1466, kaoju: '推定' },
    maqidun_hephaistion: { birth: -356, death: -324, kaoju: '推定' },
    maqidun_nearchos: { birth: -360, death: -300, kaoju: '推定' },
    manzheboyi_radenwijaya: { birth: 1267, death: 1309, debut: 1292, kaoju: '推定' },  // CC 12-13 登场：巴拉拉东
    manzheboyi_jayanegara: { birth: 1294, death: 1328, kaoju: '推定' },
    luosi_yury: { birth: 1160, death: 1196, kaoju: '推定' },
    wulaertu_mleh: { birth: 1150, death: 1180, kaoju: '推定' },
    wulaertu_stephan: { birth: 1150, death: 1180, kaoju: '推定' },
    gelujiya_ivane: { birth: 1180, death: 1230, kaoju: '推定' },
    gelujiya_zakare: { birth: 1180, death: 1220, kaoju: '推定' },
    gurjara_chand: { birth: 1120, death: 1200, kaoju: '推定' },
    gurjara_sanyogita: { birth: 1160, death: 1192, kaoju: '推定' },
    kanata_amoghavarsha: { birth: 800, death: 878, kaoju: '推定' },
    xiongren_bleda: { birth: 390, death: 445, kaoju: '推定' },
    bolan_zawisza: { birth: 1379, death: 1428, kaoju: '推定' },
    sashan_khosrow: { birth: 512, death: 579, kaoju: '推定' },
    baojialiya_konstantin: { birth: 1240, death: 1277, kaoju: '推定' },
    osman_selim: { birth: 1470, death: 1520, kaoju: '推定' },
    mazhaer_toldi: { birth: 1320, death: 1390, kaoju: '推定' },
    womaya_musa: { birth: 640, death: 716, kaoju: '推定' },
    aztec_itzcoatl: { birth: 1380, death: 1440, kaoju: '推定' },
    bogendi_jacqueline: { birth: 1401, death: 1436, kaoju: '推定' },
    jiaohuangguo_leoi: { birth: 400, death: 461, kaoju: '推定' },
    nanchou_kitabatake: { birth: 1318, death: 1338, kaoju: '推定' },
    sashan_shah: { birth: 600, death: 650, kaoju: '推定' },
    abasi_imam: { birth: 800, death: 850, kaoju: '推定' },
    gaolu_bureau: { birth: 1390, death: 1463, kaoju: '推定' },
    gaolu_lorrain: { birth: 1380, death: 1450, kaoju: '推定' },
    gaolu_jeannehachette: { birth: 1454, death: 1500, debut: 1472, kaoju: '推定' },   // 生年 1454 有载（Armarium 肖像档案 1454–15..）；1472 守博韦、1474 受封免税，卒年无载，1500 为推定
    'ethiopia_eleni': { birth: 1445, death: 1522, kaoju: '推定' },
    'bolan_maria': { birth: 1371, death: 1395, kaoju: '推定' },
    'han_fengting': { birth: -320, death: -260, kaoju: '推定' },
    'qi_luzhonglian': { birth: -305, death: -245, kaoju: '推定' },
    'song_bizaiyu': { birth: 1149, death: 1211, kaoju: '推定' },
    'shu_mengda': { birth: 170, death: 228, kaoju: '推定' },
    'ming_d_wuweizhong': { birth: 1533, death: 1611, kaoju: '推定' },   // 生卒据《义乌史志》：1533—1611，字汝诚，义乌兵把总
    'longwu_zhengzhilong': { birth: 1604, death: 1661, kaoju: '推定' },
    'ming_d_tanlun': { birth: 1520, death: 1577, kaoju: '推定' },
    'han_zhao_liuyao': { birth: 275, death: 329, kaoju: '推定' },
    'song_lixianzhong': { birth: 1109, death: 1177, kaoju: '推定' },
    'taiping_yangxiuqing': { birth: 1823, death: 1856, kaoju: '推定' },
    'han_lubode': { birth: -160, death: -100, debut: -119, kaoju: '推定' },  // CC 12-13 登场：漠北之战
    'wei_xuchu': { birth: 170, death: 230, kaoju: '推定' },
    'chuguo_yangyouji': { birth: -610, death: -550, kaoju: '推定' },
    'chuguo_doubobi': { birth: -730, death: -680, debut: -701, kaoju: '推定' },  // CC 12-13 登场：左传桓公十一年
    'chuguo_pandang': { birth: -600, death: -550, kaoju: '推定' },
    'shu_zhangyi': { birth: 175, death: 264, kaoju: '推定' },
    'shu_hezhi': { birth: 190, death: 250, kaoju: '推定' },
    'shu_wulan': { birth: 170, death: 218, kaoju: '推定' },
    'cen_d_cenyunhan': { birth: 1578, death: 1644, kaoju: '推定' },   // 生卒据岑氏族谱：1578—1644，万历四十年袭泗城州第十三任知州
    'safawei_d_tahmasp': { birth: 1514, death: 1576, kaoju: '推定' },
    chu_sunfu: { birth: 175, death: 219, kaoju: '推定' },
    han_d_pengyue: { birth: -250, death: -196, kaoju: '推定' },  // 彭越，生年不详
    shu_haopu: { birth: 175, death: 230, kaoju: '推定' },  // 郝普
    wu_taohuang: { birth: 230, death: 300, kaoju: '推定' },  // 陶璜
    han_d_wuyang: { birth: -230, death: -180, kaoju: '推定' },  // 吴阳
    tuoba_weijingxin: { birth: 470, death: 540, kaoju: '推定' },  // 韦敬欣
    zhangchu_chensheng: { birth: -240, death: -208, kaoju: '推定' },  // 陈胜，前208 被车夫庄贾杀害
    desheng_liutong: { birth: 1400, death: 1466, kaoju: '推定' },  // 刘通
    wuzhou_wangwenjin: { birth: 570, death: 590, kaoju: '推定' },  // 汪文进，开皇十年（590）江南之乱被史万岁平定后败亡（《资治通鉴》卷一七七）
    liusong_tanshao: { birth: 370, death: 430, kaoju: '推定' },  // 檀韶
    ming_d_wanghuazhen: { birth: 1565, death: 1632, kaoju: '推定' },  // 王化贞
    gaogouli_yangwanchun: { birth: 600, death: 650, kaoju: '推定' },  // 杨万春
    gen_fernan_gonzalez: { birth: 910, death: 970 },  // 费尔南·冈萨雷斯
    safuyi_daen: { birth: 1705, death: 1766 },  // 道恩（Leopold Joseph von Daun，1705-09-24 至 1766-02-05；旧值 1669/1741 误）
    gen_geraldo_sem_pavor: { birth: 1130, death: 1173, kaoju: '推定' },  // 无畏者吉拉尔多
    osman_muhtar_pasha: { birth: 1839, death: 1919 },  // 穆赫塔尔帕夏
    gaolu_tuweinuo: { birth: 1757, death: 1817 },  // 图韦诺
    xibanya_menacho: { birth: 1766, death: 1811, kaoju: '推定' },  // 梅纳乔
    gen_ignacio_loyola: { birth: 1491, death: 1556 },  // 罗耀拉
    xiwasi_burhandin: { birth: 1345, death: 1398 },  // 布尔汉丁
    mengguqieke_bahramshah: { birth: 1150, death: 1225, kaoju: '推定' },  // 巴赫拉姆沙
    malwan_ibn_marwan: { birth: 828, death: 889, kaoju: '推定' },  // 伊本·马尔万
    oda_kukiyoshitaka: { birth: 1542, death: 1600 },  // 九鬼嘉隆
    putaoya_duarte_coelho: { birth: 1485, death: 1554, debut: 1535 },  // 杜阿尔特·科埃略  // CC 12-13 登场：受封伯南布哥，抵任
    xibanya_sarmiento: { birth: 1532, death: 1592 },  // 萨米恩托
    xibanya_alvarado: { birth: 1485, death: 1541, debut: 1519 },  // 阿尔瓦拉多  // CC 12-13 登场：随科尔特斯
    xibanya_hurtado_mendoza: { birth: 1535, death: 1609 },  // 赫塔多·门多萨
    hojo_shimizuyasuhide: { birth: 1520, death: 1595, kaoju: '推定' },  // 清水康英
    sumuroyi_sumuroy: { birth: 1620, death: 1650, kaoju: '推定' },  // 苏穆罗伊
    toyotomi_horiuchiujiyoshi: { birth: 1549, death: 1615, kaoju: '推定' },  // 堀内氏善
    han_d_sunang: { birth: -230, death: -166, kaoju: '推定' },  // 孙卬
    tang_malin: { birth: 721, death: 777, kaoju: '推定' },  // 马璘
    tang_duanxiushi: { birth: 719, death: 783, kaoju: '推定' },  // 段秀实
    hou_liang_liuzhijun: { birth: 860, death: 917, kaoju: '推定' },  // 刘知俊
    song_weisheng: { birth: 1120, death: 1164, kaoju: '推定' },  // 魏胜
    tang_litongjie: { birth: 800, death: 829, kaoju: '推定' },  // 李同捷
    han_d_gengkui: { birth: 40, death: 110, kaoju: '推定' },  // 耿夔
    han_d_cuishi: { birth: 103, death: 170, kaoju: '推定' },  // 崔寔
    liao_d_yelniehu: { birth: 1070, death: 1117, kaoju: '推定' },  // 耶律聂呼
    tang_zhanggongjin: { birth: 594, death: 632, kaoju: '推定' },  // 张公谨
    han_d_lianfan: { birth: 30, death: 92, kaoju: '推定' },  // 廉范
    han_d_jiazong: { birth: 20, death: 90, kaoju: '推定' },  // 贾宗
    han_d_wangbiao: { birth: 40, death: 110, kaoju: '推定' },  // 王彪
    tang_luoyi: { birth: 770, death: 830, kaoju: '推定' },  // 骆怡
    tang_zhaorongguo: { birth: 780, death: 840, kaoju: '推定' },  // 赵荣国
    han_d_yiquanguo: { birth: -110, death: -50, debut: -61, kaoju: '推定' },  // 义渠安国  // CC 12-13 登场：汉书·赵充国传
    adiyabeina_yizhatesi: { birth: 1, death: 54, kaoju: '推定' },  // 伊扎特斯
    mazhaer_xiongyatilasiluo: { birth: 1431, death: 1457, kaoju: '推定' },  // 匈雅提拉斯洛
    xila_hagenong: { birth: -470, death: -410, kaoju: '推定' },  // 哈格农
    xila_nixiyasi: { birth: -470, death: -413, kaoju: '推定' },  // 尼西亚斯
    xila_feiluokelisi: { birth: -460, death: -405, kaoju: '推定' },  // 菲洛克利斯
    baizanting_peiteluonasi: { birth: 790, death: 865, kaoju: '推定' },  // 佩特罗纳斯
    bolan_aoboerqike: { birth: 1326, death: 1401, kaoju: '推定' },  // 奥波尔奇克
    bolan_laishenqinsiji: { birth: 1677, death: 1766, kaoju: '推定' },  // 莱什琴斯基
    ruidian_si_mona: { birth: 1658, death: 1720, kaoju: '推定' },  // 默纳
    ruidian_si_lili: { birth: 1680, death: 1740, kaoju: '推定' },  // 利利
    luosi_siweinieerde: { birth: 920, death: 980, kaoju: '推定' },  // 斯维涅尔德
    eluosi_diguo_pashenkefu: { birth: 1610, death: 1670, debut: 1656, kaoju: '推定' },  // 帕什科夫  // CC 12-13 登场：帕什科夫远征
    eluosi_diguo_bieketuofu: { birth: 1600, death: 1661, debut: 1653, kaoju: '推定' },  // 别克托夫  // CC 12-13 登场：筑石勒喀河口堡
    gesake_bulawen: { birth: 1660, death: 1708, kaoju: '推定' },  // 布拉温
    litaowan_dashenkeweiqi: { birth: 1490, death: 1536, kaoju: '推定' },  // 达什克维奇
    moerdaweiya_lepushenneiyanu: { birth: 1500, death: 1568, kaoju: '推定' },  // 勒普什内亚努
    moerdaweiya_lupu: { birth: 1595, death: 1661, kaoju: '推定' },  // 卢普
    putaoya_meineisaisi: { birth: 1380, death: 1437, kaoju: '推定' },  // 梅内塞斯
    suolun_mabudai: { birth: 1640, death: 1700, debut: 1683, kaoju: '推定' },  // 玛布岱  // CC 12-13 登场：随萨布素
    suolun_guiguda: { birth: 1600, death: 1651 },  // 桂古达尔
    manzhou_d_sabusu: { birth: 1634, death: 1701, debut: 1683, kaoju: '推定' },  // 萨布素  // CC 12-13 登场：首任黑龙江将军
    joseon_shenla: { birth: 1546, death: 1592, kaoju: '推定' },  // 申砬
    joseon_liyi: { birth: 1541, death: 1592, kaoju: '推定' },  // 李镒
    joseon_jinxie: { birth: 1540, death: 1592, kaoju: '推定' },  // 金澥
    shunga_danatipo: { birth: -115, death: -60, kaoju: '推定' },  // 达那提婆
    mowoer_sadatehan: { birth: 1680, death: 1739, kaoju: '推定' },  // 萨达特汗
    cueva_panjiyake: { birth: 1490, death: 1530, kaoju: '推定' },  // 潘基亚科
    han_d_wangji: { birth: -175, death: -120, kaoju: '推定' },  // 王吉
    tang_baizhizhen: { birth: 730, death: 795, kaoju: '推定' },  // 白志贞
    qianshu_wangzongshou: { birth: 860, death: 920, kaoju: '推定' },  // 王宗寿
    tang_changhe: { birth: 588, death: 653, kaoju: '推定' },  // 常何
    tang_ligaoqian: { birth: 585, death: 655, kaoju: '推定' },  // 李高迁
    dali_gaoliangcheng: { birth: 1100, death: 1170, kaoju: '推定' },  // 高量成
    dali_gaozhisheng: { birth: 1020, death: 1095 },  // 高智升
    tang_chendaci: { birth: 650, death: 720, kaoju: '推定' },  // 陈大慈
    shu_wangsi: { birth: 190, death: 250, kaoju: '推定' },  // 王嗣
    tang_xianyushuming: { birth: 715, death: 787, kaoju: '推定' },  // 鲜于叔明
    tang_guyanhui: { birth: 850, death: 897, kaoju: '推定' },  // 顾彦晖
    manzhou_d_dongtianbi: { birth: 1720, death: 1773, kaoju: '推定' },  // 董天弼
    tang_zhangchengjian: { birth: 700, death: 760, kaoju: '推定' },  // 张丞简
    tang_xiechongben: { birth: 850, death: 900, kaoju: '推定' },  // 谢崇本
    song_xielin: { birth: 1020, death: 1090, kaoju: '推定' },  // 谢麟
    song_zhangjianhou: { birth: 1060, death: 1120, kaoju: '推定' },  // 张建侯
    wuyue_caogui: { birth: 850, death: 910, kaoju: '推定' },  // 曹圭
    wuyue_caoxin: { birth: 830, death: 900, kaoju: '推定' },  // 曹信
    tang_tianjun: { birth: 850, death: 903, kaoju: '推定' },  // 田頵
    tang_qinyan: { birth: 840, death: 890, kaoju: '推定' },  // 秦彦
    chalkidike_lasiteniesi: { birth: -400, death: -346, kaoju: '推定' },  // 拉斯特涅斯
    chalkidike_outikelatesi: { birth: -400, death: -340, kaoju: '推定' },  // 欧提克拉特斯
    naxos_lgedamisi: { birth: -580, death: -520, debut: -545, kaoju: '推定' },  // 吕格达米斯  // CC 12-13 登场：纳克索斯僭主
    phokis_feiluomoluosi: { birth: -400, death: -354, kaoju: '推定' },  // 菲洛墨洛斯
    phokis_aonuomakusi: { birth: -390, death: -352, kaoju: '推定' },  // 奥诺马库斯
    etruria_porsena: { birth: -550, death: -495, kaoju: '推定' },  // 拉尔斯波塞纳
    etruria_tolumnius: { birth: -480, death: -437, kaoju: '推定' },  // 托鲁姆尼乌斯
    wuguobu_hunchang: { birth: 980, death: 1050, kaoju: '推定' },  // 浑敞
    jienei_keyikongboluo: { birth: 1180, death: 1250, kaoju: '推定' },  // 科伊孔博罗
    kaabu_dilamakan: { birth: 1200, death: 1260, debut: 1235, kaoju: '推定' },  // 蒂拉马坎
    songhai_sonni_ali: { birth: 1430, death: 1492, debut: 1464, kaoju: '推定' },  // 索尼·阿里
    kano_kanajeji: { birth: 1365, death: 1410, debut: 1390, kaoju: '推定' },  // 卡纳杰吉
    zazzau_amina: { birth: 1533, death: 1610, debut: 1576, kaoju: '异说' },  // 阿米娜
    bornu_aluma: { birth: 1545, death: 1603, debut: 1571, kaoju: '推定' },  // 伊德里斯·阿卢马
    ayier_agaba: { birth: 1650, death: 1721, debut: 1674, kaoju: '推定' },  // 阿加巴
    banbala_bidun: { birth: 1689, death: 1755, debut: 1712, kaoju: '推定' },  // 比顿·库利巴利
    balti_alixieerhan: { birth: 1550, death: 1625, kaoju: '推定' },  // 阿里谢尔汗
    qingyuan_yijun_ounanxi: { birth: 1245, death: 1284, kaoju: '推定' },  // 欧南喜
    zhenghe_yijun_huanghua: { birth: 1230, death: 1284, kaoju: '推定' },  // 黄华
    latin_empire_diaili: { birth: 1170, death: 1206, kaoju: '推定' },  // 蒂埃里
    anjou_luyisanshi: { birth: 1403, death: 1434, kaoju: '推定' },  // 路易三世
    pisa_manfuleidi: { birth: 1260, death: 1325, kaoju: '推定' },  // 曼弗雷迪
    aqimeinide_aerxitesi: { birth: -380, death: -334, kaoju: '推定' },  // 阿尔西特斯
    baizanting_likaliao: { birth: 1240, death: 1300, kaoju: '推定' },  // 利卡里奥
    lagoniya_kelierlidasi: { birth: -460, death: -400, kaoju: '推定' },  // 克利尔里达斯
    gaolu_wulixi: { birth: 1810, death: 1880, kaoju: '推定' },  // 乌里希
    yinggelan_yuehanjifade: { birth: 1230, death: 1299, kaoju: '推定' },  // 约翰吉法德
    yaqi_yisikanda: { birth: 1583, death: 1636 },  // 伊斯坎达尔（亚齐苏丹国）
    sengjialuo_boluojialuoliu: { birth: 1391, death: 1467 },  // 波罗迦罗摩六世（僧伽罗/科提）
    dayue_chenqingyu: { birth: 1240, death: 1339, kaoju: '推定' },  // 陈庆余（大越云屯水战主将）
    siam_zhengxin: { birth: 1734, death: 1782 },  // 郑信（吞武里大帝达信）
    maidina_kuerdi: { birth: 1470, death: 1517, kaoju: '推定' },  // 库尔迪（吉达守将侯赛因·库尔迪）
    gaolu_labuerdonei: { birth: 1699, death: 1753 },  // 拉布尔多内（毛里求斯路易港奠基人）
    bolinixiya_huotumatua: { birth: 950, death: 1020, kaoju: '推定' },  // 霍图玛图阿（拉帕努伊始祖国王·传说成分）
    bolinixiya_momo: { birth: 1100, death: 1170, kaoju: '推定' },  // 莫莫（图伊汤加帝国第10代国王）
    bolinixiya_kameihameiha: { birth: 1758, death: 1819 },  // 卡美哈梅哈（夏威夷王国开国国王卡美哈梅哈一世）
    ayoubu_lulu: { birth: 1140, death: 1200, kaoju: '推定' },  // 鲁鲁（阿尤布红海水师都督·苏伊士保卫战）

    // ── 2026-11-03 补生卒／登场年（此 10 人原无任何年份，时代只能取势力首段）──
    // 有史事锚点的按锚点年定 debut；生卒史无明载的一律 kaoju:'推定'
    hulumusi_ata: { birth: 1470, death: 1530, debut: 1507, kaoju: '推定' },          // 阿塔（霍尔木兹守将；1507 阿尔布克尔克来攻，见 docs/AGENTS/精锐五级制-2026-11-01.md）
    bolinixiya_baomalei: { birth: 1742, death: 1803, debut: 1788, kaoju: '推定' },  // 波马雷一世（大溪地；生年有 1742/1753 异说，卒 1803；1788 前后崛起）
    kilwa_suleiman: { birth: 1270, death: 1340, debut: 1320, kaoju: '推定' },       // 苏莱曼·本·哈桑（基尔瓦苏丹，亲征索法拉；1331 伊本·白图泰至其子哈桑朝）
    mogadishu_abubakr: { birth: 1290, death: 1355, debut: 1331, kaoju: '推定' },    // 阿布·伯克尔（摩加迪沙苏丹；1331 伊本·白图泰谒见）
    zuraid_yasir: { birth: 1125, death: 1185, debut: 1173, kaoju: '推定' },         // 亚西尔·本·比拉勒（祖拉伊德维齐尔·亚丁执政；1173 亚丁解围）
    putaoya_danuowa: { birth: 1460, death: 1509, debut: 1501 },                      // 若昂·达诺瓦（约1460–1509；1501 率第三支印度舰队，1502 发现圣赫勒拿）
    mozambique_ataide: { birth: 1560, death: 1620, debut: 1607, kaoju: '推定' },    // 阿泰德（葡属莫桑比克守将；1607/08 两退荷兰舰队）
    yisatisi_yisatisi: { birth: 1240, death: 1300, debut: 1270, kaoju: '推定' },    // 伊萨提斯（亚兹德，伊利汗国时期）
    xingelana_beierweierde: { birth: 1610, death: 1680, debut: 1668, kaoju: '推定' }, // 贝尔韦尔德（波托贝洛守将；1668 亨利·摩根袭港）
    gen_xiao_xian: { birth: 583, death: 621, debut: 617 },                           // 萧铣（583–621；617 起兵称梁帝，621 被李孝恭平）

    mulabite_abubakr: { birth: 1020, death: 1087, debut: 1054, kaoju: '推定' },   // 阿布贝克尔（穆拉比特埃米尔，卒1087，1054统兵经略撒哈拉盐道）
    inca_apocamac: { birth: 1435, death: 1495, debut: 1470, kaoju: '推定' },      // 阿波卡马克（图帕克·印加·尤潘基南征阿塔卡马与智利先锋）
    xibanya_cordoba: { birth: 1475, death: 1526, debut: 1524, kaoju: '推定' },    // 弗朗西斯科·埃尔南德斯·德·科尔多瓦（尼加拉瓜开拓者，卒1526）  // CC 12-13 登场：自巴拿马出征尼加拉瓜，建格拉纳达、莱昂
    xibanya_jufre: { birth: 1516, death: 1578, debut: 1541 },                     // 胡安·胡弗雷（1516–1578，库约总督、门多萨重建者）
    putaoya_raposo: { birth: 1598, death: 1658, debut: 1628 },                    // 安东尼奥·拉波索·塔瓦雷斯（1598–1658，圣保罗旗队统帅）
    ayoubu_turanshah: { birth: 1130, death: 1180, debut: 1164, kaoju: '推定' },   // 图兰沙（萨拉丁长兄，卒1180，1173–1174远征也门萨那）
    bolinixiya_isokelekel: { birth: 1580, death: 1640, debut: 1610, kaoju: '推定' }, // 伊索克勒克尔（波纳佩征服者，推翻南马都尔绍德雷尔王朝）
    yinggelan_somers: { birth: 1554, death: 1610, debut: 1595 },                     // 乔治·萨默斯（1554–1610，百慕大开拓者）
    // ── 2026-11-08 知名战敌将 ──
    ruidian_gustav: { birth: 1594, death: 1632, kaoju: '推定' },
    luoma_catulus: { birth: -280, death: -220, kaoju: '推定' },
    bfe_harold_godwinson: { birth: 1022, death: 1066, kaoju: '推定' },
    bfe_mstislav_kiev: { birth: 1156, death: 1223, kaoju: '推定' },
    bfe_xiaotalin: { birth: 950, death: 1004, kaoju: '推定' },
    bfe_fu_rui: { birth: 350, death: 384, kaoju: '推定' },
    bfe_alutai: { birth: 1370, death: 1434, kaoju: '推定' },
    bfe_yao_shao: { birth: 355, death: 417, kaoju: '推定' },
    bfe_chen_jingxuan: { birth: 835, death: 893, kaoju: '推定' },
    bfe_tran_duc_tong: { birth: 1337, death: 1377, kaoju: '推定' },
    bfe_wang_lin: { birth: 526, death: 573, kaoju: '推定' },
    bfe_liu_shang: { birth: -5, death: 47, kaoju: '推定' },
    bfe_shoni_yorihisa: { birth: 1294, death: 1372, kaoju: '推定' },
    qin_huigong: { birth: -430, death: -387, kaoju: '推定' },
    rouran_doulun: { birth: 460, death: 492, kaoju: '推定' },
    xianbei_ruoluobaneng: { birth: 250, death: 305, kaoju: '推定' },
    mowoer_ramsingh: { birth: 1635, death: 1688, kaoju: '推定' },
    manding_mahmud_iii: { birth: 1470, death: 1535, kaoju: '推定' },
    womaya_hubayra: { birth: 695, death: 750, kaoju: '推定' },
    ladakh_dedannanjie: { birth: 1630, death: 1694, kaoju: '推定' },
    malindi_bashiri: { birth: 1450, death: 1515, debut: 1498, kaoju: '推定' },  // 巴希里（马林迪苏丹国）
    aquidan_odo: { birth: 650, death: 735, debut: 721, kaoju: '推定' },  // 奥多（阿奎丹）
    aguelabu_ibrahim_i: { birth: 756, death: 812 }, // 易卜拉欣一世 · 阿格拉布 · 凯鲁万
    baojiaer_chelbir: { birth: 1165, death: 1225, kaoju: '推定' }, // 切尔比尔 · 保加尔 · 喀山
    fulandesi_robert_i: { birth: 1216, death: 1250 }, // 罗贝尔一世 · 阿图瓦 · 加莱
    mac_macdengyong: { birth: 1483, death: 1541 }, // 莫登庸 · 莫朝 · 昇龙
    baizanting_ouranos: { birth: 950, death: 1010, kaoju: '推定' }, // 乌拉诺斯 · 拜占庭 · 底比斯
    ghana_bassi: { birth: 985, death: 1062, kaoju: '推定' }, // 巴欣 · 加纳帝国 · 库姆比萨利赫
    jiaohuangguo_albornoz: { birth: 1310, death: 1367 }, // 阿尔沃诺斯 · 教皇国 · 罗马
    osman_piyale_pasha: { birth: 1515, death: 1578 }, // 皮亚莱帕夏 · 奥斯曼帝国 · 君士坦丁堡
    mazhaer_ulazlo_i: { birth: 1424, death: 1444 }, // 乌拉斯洛一世 · 匈牙利 · 塞格德
    mazhaer_balint_torok: { birth: 1502, death: 1551 }, // 特勒克 · 匈牙利 · 塞格德
    abasi_gen_491: { birth: 708, death: 753, kaoju: '推定' },
    abasi_gen_583: { birth: 1006, death: 1059 },
    achaea_shouling: { birth: -248, death: -203, kaoju: '推定' },
    aitolia_shouling: { birth: -315, death: -270, kaoju: '推定' },
    alamanni_shouling: { birth: 233, death: 278, kaoju: '推定' },
    alans_gen_401: { birth: 419, death: 464, kaoju: '推定' },
    ansxi_gen_106: { birth: -83, death: -38, kaoju: '推定' },
    ansxi_gen_107: { birth: -84, death: -39, kaoju: '推定' },
    ansxi_gen_109: { birth: -84, death: -39, kaoju: '推定' },
    ansxi_gen_113: { birth: -66, death: -2, kaoju: '推定' },
    ansxi_gen_167: { birth: 32, death: 78, kaoju: '推定' },
    ansxi_gen_188: { birth: 84, death: 129, kaoju: '推定' },
    ansxi_gen_4: { birth: -178, death: -132, kaoju: '推定' },
    antiaokegongguo_gen_616: { birth: 1135, death: 1180, kaoju: '推定' },
    antioch_principality_gen_632: { birth: 1238, death: 1283, kaoju: '推定' },
    antioch_principality_shouling: { birth: 1153, death: 1198, kaoju: '推定' },
    antonians_gen_105: { birth: -78, death: -26, kaoju: '推定' },
    antonians_gen_5: { birth: -83, death: -30 },
    aq_qoyunlu_gen_687: { birth: 1459, death: 1504, kaoju: '推定' },
    aquitani_shouling: { birth: -63, death: -18, kaoju: '推定' },
    arevaci_gen_66: { birth: -198, death: -153, kaoju: '推定' },
    // UU22／BB：阿庇安未载守将名；原 −216～−171 系错人，清空后按泛指公式（战年−152 前40/后5）重填
    arevaci_shouling: { birth: -192, death: -147, kaoju: '推定' },
    belli_shouling: { birth: -182, death: -151, kaoju: '推定' }, // 阿庇安只载守方部族及遣使，生卒用于在役排期。
    armenia_arsacid_gen_166: { birth: 28, death: 73, kaoju: '推定' },
    armenia_artaxiad_tigranes2: { birth: -140, death: -55, kaoju: '推定' },
    armenia_artaxiad_artaxias: { birth: -230, death: -160, kaoju: '推定' },
    armenia_arsacid_gen_186: { birth: 69, death: 114, kaoju: '推定' },
    armenia_arsacid_shouling: { birth: 24, death: 69, kaoju: '推定' },
    asai_gen_699: { birth: 1545, death: 1573 },
    asikanani_gen_715: { birth: 1620, death: 1688 },
    atropatene_gen_114: { birth: -59, death: -20 },
    awaer_shouling: { birth: 756, death: 801, kaoju: '推定' },
    ayoubu_gen_619: { birth: 1171, death: 1221, debut: 1178, kaoju: '推定' },
    ayoubu_gen_629: { birth: 1228, death: 1260 },
    bactria_shouling: { birth: -226, death: -181, kaoju: '推定' },
    bafaliya_gen_719: { birth: 1662, death: 1726 },
    baibo_gen_209: { birth: 139, death: 184, kaoju: '推定' },
    baibo_gen_211: { birth: 139, death: 184, kaoju: '推定' },
    baibo_gen_213: { birth: 139, death: 184, kaoju: '推定' },
    baibo_shouling: { birth: 157, death: 202, kaoju: '推定' },
    baima_di_shouling: { birth: 135, death: 180, kaoju: '推定' },
    baizanting_gen_36: { birth: 1118, death: 1180 },
    baizanting_gen_392: { birth: 400, death: 471 },
    baizanting_gen_514: { birth: 775, death: 820 },
    baizanting_gen_591: { birth: 1034, death: 1086, kaoju: '推定' },
    baizanting_gen_593: { birth: 1045, death: 1071 },
    baizanting_gen_594: { birth: 1030, death: 1072 },
    baizanting_shouling: { birth: 1025, death: 1070, kaoju: '推定' },
    baojialiya_gen_515: { birth: 784, death: 831, kaoju: '推定' },
    basasiri_jun_gen_582: { birth: 1015, death: 1060, kaoju: '推定' },
    bastarnae_gen_117: { birth: -74, death: -29, debut: -29, kaoju: '推定' },  // CC 12-13 登场：狄奥51.24
    beiyan_gen_384: { birth: 393, death: 438, kaoju: '推定' },
    bfe_cb_baibo_1: { birth: 139, death: 184, kaoju: '推定' },
    bfe_cb_bendou_d_1: { birth: -97, death: -47 },
    bfe_cb_caowei_1: { birth: 172, death: 220, kaoju: '推定' },
    bfe_cb_caowei_3: { birth: 183, death: 228, kaoju: '推定' },
    bfe_cb_dianguo_1: { birth: 195, death: 240, kaoju: '推定' },
    bfe_cb_dongjin_2: { birth: 266, death: 311, kaoju: '推定' },
    bfe_cb_dongjin_4: { birth: 300, death: 318, debut: 316, kaoju: '推定' },
    bfe_cb_dongjin_5: { birth: 278, death: 323, kaoju: '推定' },
    bfe_cb_fushi_2: { birth: 341, death: 386, kaoju: '推定' },
    bfe_cb_fushi_4: { birth: 343, death: 394 },
    bfe_cb_gaogouli_1: { birth: 312, death: 371, kaoju: '推定' },
    bfe_cb_gongsun_d_1: { birth: 193, death: 238, kaoju: '推定' },
    bfe_cb_hou_qin_1: { birth: 371, death: 416, kaoju: '推定' },
    bfe_cb_jingzhou_1: { birth: 163, death: 208, kaoju: '推定' },
    bfe_cb_liao_d_1: { birth: 953, death: 1009 },
    bfe_cb_luoma_diguo_8: { birth: 225, death: 244 },
    bfe_cb_sashan_2: { birth: 309, death: 379 },
    bfe_cb_sunwu_d_1: { birth: 177, death: 238 },
    bfe_cb_tuoba_1: { birth: 365, death: 437 },
    bfe_cb_xianbei_2: { birth: 312, death: 357, kaoju: '推定' },
    bfe_cb_yanqi_1: { birth: 97, death: 142, kaoju: '推定' },
    bfe_cb_yuan_shao_1: { birth: 155, death: 200, kaoju: '推定' },
    bfe_cb_zhao_3: { birth: -21, death: 24, kaoju: '推定' },
    bingzhou_jun_gen_434: { birth: 575, death: 605 },
    bobai_jun_gen_705: { birth: 1547, death: 1592, kaoju: '推定' },
    bogendigongguo_gen_683: { birth: 1450, death: 1486 },
    bohemia_duchy_gen_511: { birth: 760, death: 805, kaoju: '推定' },
    bolan_gen_135: { birth: 1595, death: 1651 },
    bolan_gen_136: { birth: 1605, death: 1652 },
    bolan_gen_138: { birth: 1609, death: 1672 },
    bolan_gen_696: { birth: 1488, death: 1561 },
    bolan_gen_724: { birth: 1630, death: 1702 },
    bosiniya_gen_675: { birth: 1438, death: 1463 },
    boximiya_gen_670: { birth: 1369, death: 1438 },
    brionne_gen_586: { birth: 1025, death: 1069 },
    bukhara_sogd_gen_475: { birth: 664, death: 709, kaoju: '推定' },
    buliedian_gen_731: { birth: 1779, death: 1869 },
    bulietani_gen_643: { birth: 1319, death: 1364 },
    buni_gen_70: { birth: -176, death: -131, kaoju: '推定' },
    camunni_shouling: { birth: -55, death: -10, kaoju: '推定' },
    canlang_qiang_shouling: { birth: 2, death: 47, kaoju: '推定' },
    cantabri_shouling: { birth: -54, death: -9, kaoju: '推定' },
    caowei_gen_18: { birth: 210, death: 255, kaoju: '推定' },
    caowei_gen_227: { birth: 152, death: 197, kaoju: '推定' },
    caowei_gen_234: { birth: 182, death: 227, kaoju: '推定' },
    caowei_gen_235: { birth: 141, death: 220 },
    caowei_gen_237: { birth: 185, death: 230, kaoju: '推定' },
    caowei_gen_240: { birth: 170, death: 210 },
    caowei_gen_249: { birth: 174, death: 219, kaoju: '推定' },
    caowei_gen_253: { birth: 174, death: 219, kaoju: '推定' },
    caowei_gen_254: { birth: 181, death: 226, kaoju: '推定' },
    caowei_gen_261: { birth: 186, death: 231, kaoju: '推定' },
    caowei_gen_269: { birth: 196, death: 241, kaoju: '推定' },
    caowei_gen_272: { birth: 210, death: 255, debut: 229, kaoju: '推定' },
    caowei_gen_275: { birth: 200, death: 245, kaoju: '推定' },
    caowei_gen_278: { birth: 208, death: 253, kaoju: '推定' },
    caowei_gen_279: { birth: 208, death: 256, kaoju: '推定' },
    caowei_gen_282: { birth: 172, death: 251 },
    caowei_gen_283: { birth: 205, death: 250, kaoju: '推定' },
    caowei_gen_285: { birth: 209, death: 254 },
    caowei_gen_289: { birth: 217, death: 262, kaoju: '推定' },
    caowei_gen_290: { birth: 215, death: 260, kaoju: '推定' },
    caowei_shouling: { birth: 207, death: 252, kaoju: '推定' },
    chagatai_gen_190: { birth: 80, death: 125, kaoju: '推定' },
    chagatai_gen_87: { birth: -97, death: -52, kaoju: '推定' },
    chagatai_shouling: { birth: 41, death: 86, kaoju: '推定' },
    chen_gen_422: { birth: 512, death: 578 },
    chen_gen_423: { birth: 544, death: 589, kaoju: '推定' },
    chen_gen_427: { birth: 511, death: 582 },
    chen_gen_431: { birth: 532, death: 604 },
    chengde_gen_519: { birth: 789, death: 834, kaoju: '推定' },
    chengde_gen_550: { birth: 897, death: 942, kaoju: '推定' },
    chengdu_ying_gen_327: { birth: 261, death: 303 },
    chengdu_ying_gen_330: { birth: 260, death: 305, kaoju: '推定' },
    chengjia_gen_154: { birth: -10, death: 35, kaoju: '推定' },
    chengjia_gen_155: { birth: -9, death: 36, kaoju: '推定' },
    cherusci_shouling: { birth: -47, death: 1, kaoju: '推定' },
    dada_ming_gen_132: { birth: 1449, death: 1510 },
    dada_ming_gen_666: { birth: 1367, death: 1412, kaoju: '推定' },
    dai_chenxi_gen_44: { birth: -242, death: -197, kaoju: '推定' },
    dai_chenxi_gen_46: { birth: -241, death: -196, kaoju: '推定' },
    dai_chenxi_gen_47: { birth: -242, death: -197, kaoju: '推定' },
    dajin_gen_602: { birth: 1061, death: 1113 },
    dajin_gen_607: { birth: 1091, death: 1136, kaoju: '推定' },
    dajin_gen_612: { birth: 1116, death: 1161, kaoju: '推定' },
    dajin_gen_613: { birth: 1122, death: 1161 },
    dajin_gen_614: { birth: 1117, death: 1162, kaoju: '推定' },
    dajin_gen_615: { birth: 1127, death: 1172, kaoju: '推定' },
    dajin_gen_621: { birth: 1170, death: 1215, kaoju: '推定' },
    dajin_gen_624: { birth: 1189, death: 1234, kaoju: '推定' },
    dali_gen_633: { birth: 1208, death: 1253, kaoju: '推定' },
    dangxiang_gen_579: { birth: 1016, death: 1061, kaoju: '推定' },
    dangxiang_gen_596: { birth: 1040, death: 1085, kaoju: '推定' },
    dangxiang_gen_597: { birth: 1049, death: 1094, kaoju: '推定' },
    dangxiang_gen_601: { birth: 1086, death: 1156 },
    dangxiang_gen_622: { birth: 1203, death: 1227 },
    danmai_gen_531: { birth: 828, death: 873, kaoju: '推定' },
    danmai_gen_534: { birth: 826, death: 871, kaoju: '推定' },
    danmai_gen_536: { birth: 836, death: 881, kaoju: '推定' },
    danmai_gen_589: { birth: 1019, death: 1076 },
    daqiya_gen_185: { birth: 61, death: 106, debut: 85, kaoju: '推定' },  // CC 12-13 登场：狄奥67.6：多米提安达契亚战争
    dayu_ho_gen_664: { birth: 1362, death: 1407, kaoju: '推定' },
    dayueshi_shouling: { birth: -120, death: -75, kaoju: '推定' },
    dingyang_gen_444: { birth: 575, death: 620, kaoju: '推定' },
    dixiang_gen_130: { birth: -23, death: 22, kaoju: '推定' },
    dixiang_gen_131: { birth: -22, death: 23, kaoju: '推定' },
    dixiang_shouling: { birth: -17, death: 28, kaoju: '推定' },
    dongdao_zongwang_gen_639: { birth: 1257, death: 1287 },
    dongjin_gen_19: { birth: 249, death: 294, kaoju: '推定' },
    dongjin_gen_308: { birth: 225, death: 270, kaoju: '推定' },
    dongjin_gen_309: { birth: 225, death: 270, kaoju: '推定' },
    dongjin_gen_310: { birth: 232, death: 286 },
    dongjin_gen_311: { birth: 238, death: 291 },
    dongjin_gen_314: { birth: 222, death: 285 },
    dongjin_gen_315: { birth: 206, death: 286 },
    dongjin_gen_316: { birth: 223, death: 297 },
    dongjin_gen_321: { birth: 236, death: 297 },
    dongjin_gen_322: { birth: 267, death: 312, kaoju: '推定' },
    dongjin_gen_323: { birth: 255, death: 300, kaoju: '推定' },
    dongjin_gen_324: { birth: 256, death: 301, kaoju: '推定' },
    dongjin_gen_325: { birth: 279, death: 306 },
    dongjin_gen_328: { birth: 277, death: 304 },
    dongjin_gen_331: { birth: 262, death: 307, kaoju: '推定' },
    dongjin_gen_332: { birth: 267, death: 312, kaoju: '推定' },
    dongjin_gen_334: { birth: 280, death: 325, kaoju: '推定' },
    dongjin_gen_335: { birth: 271, death: 316, kaoju: '推定' },
    dongjin_gen_339: { birth: 276, death: 321, kaoju: '推定' },
    dongjin_gen_342: { birth: 296, death: 341, kaoju: '推定' },
    dongjin_gen_355: { birth: 343, death: 388, kaoju: '推定' },
    dongjin_gen_359: { birth: 348, death: 393, kaoju: '推定' },
    dongjin_gen_367: { birth: 354, death: 399, kaoju: '推定' },
    dongjin_gen_370: { birth: 367, death: 412, kaoju: '推定' },
    dongjin_gen_371: { birth: 379, death: 418 },
    dongjin_gen_373: { birth: 372, death: 417, kaoju: '推定' },
    dongjin_gen_375: { birth: 377, death: 418 },
    east_anglia_gen_532: { birth: 841, death: 869 },
    eluosi_diguo_gen_659: { birth: 1337, death: 1382, kaoju: '推定' },
    eluosi_diguo_gen_725: { birth: 1641, death: 1686, kaoju: '推定' },
    eluosi_diguo_gen_730: { birth: 1727, death: 1772, kaoju: '推定' },
    emesa_shouling: { birth: -31, death: 14, kaoju: '推定' },
    falanji_gen_507: { birth: 765, death: 810, kaoju: '推定' },
    falanji_gen_508: { birth: 778, death: 840 },
    falanji_gen_510: { birth: 772, death: 811 },
    falanji_gen_512: { birth: 777, death: 810 },
    falanji_gen_535: { birth: 866, death: 884 },
    falanji_shouling: { birth: 760, death: 805, kaoju: '推定' },
    falanji_shouling_2: { birth: 846, death: 891, kaoju: '推定' },
    fanya_jun_gen_337: { birth: 287, death: 332, kaoju: '推定' },
    fatimids_shouling: { birth: 1005, death: 1050, kaoju: '推定' },
    fergana_aleda_gen_479: { birth: 685, death: 730, kaoju: '推定' },
    friuli_gen_504: { birth: 731, death: 776, kaoju: '推定' },
    fuliu_jun_gen_354: { birth: 323, death: 368, kaoju: '推定' },
    fushi_gen_356: { birth: 346, death: 391, kaoju: '推定' },
    fushi_gen_361: { birth: 338, death: 385 },
    fushi_shouling: { birth: 338, death: 383, kaoju: '推定' },
    fusong_gen_446: { birth: 579, death: 624, kaoju: '推定' },
    gaiwu_jun_gen_388: { birth: 417, death: 446 },
    ganzhou_huihu_gen_574: { birth: 998, death: 1043, kaoju: '推定' },
    gaoche_shouling: { birth: 355, death: 400, kaoju: '推定' },
    gaogouli_gen_284: { birth: 209, death: 248 },
    gaogouli_gen_287: { birth: 215, death: 260, kaoju: '推定' },
    gaogouli_gen_437: { birth: 573, death: 618, kaoju: '推定' },
    gaogouli_gen_454: { birth: 637, death: 682, kaoju: '推定' },
    gaogouli_gen_455: { birth: 635, death: 687, kaoju: '推定' },
    gaogouli_shouling: { birth: 577, death: 622, kaoju: '推定' },
    gaolu_gen_40: { birth: 1611, death: 1675 },
    gaolu_gen_628: { birth: 1214, death: 1270 },
    gaolu_gen_642: { birth: 1290, death: 1340 },
    gaolu_gen_646: { birth: 1300, death: 1345, kaoju: '推定' },
    gaolu_gen_647: { birth: 1293, death: 1350 },
    gaolu_gen_648: { birth: 1306, death: 1351, kaoju: '推定' },
    gaolu_gen_649: { birth: 1319, death: 1364, kaoju: '推定' },
    gaolu_gen_651: { birth: 1320, death: 1380 },
    gaolu_gen_653: { birth: 1331, death: 1391 },
    gaolu_gen_668: { birth: 1387, death: 1432, kaoju: '推定' },
    gaolu_gen_669: { birth: 1390, death: 1438 },
    gaolu_gen_691: { birth: 1488, death: 1525 },
    gaoqi_d_gen_414: { birth: 500, death: 537 },
    gaoqi_d_gen_415: { birth: 501, death: 549 },
    gaoqi_d_gen_424: { birth: 556, death: 577 },
    gaoqi_d_gen_425: { birth: 544, death: 578 },
    gaoqi_d_shouling: { birth: 539, death: 584, kaoju: '推定' },
    gengshi_gen_141: { birth: -5, death: 40, kaoju: '推定' },
    gepids_gen_394: { birth: 415, death: 460, kaoju: '推定' },
    gesake_gen_139: { birth: 1619, death: 1664, kaoju: '推定' },
    gongsun_d_gen_277: { birth: 193, death: 238, kaoju: '推定' },
    gongsun_d_gen_280: { birth: 208, death: 253, kaoju: '推定' },
    goryeo_gen_571: { birth: 963, death: 1008, kaoju: '推定' },
    goryeo_gen_573: { birth: 964, death: 1010 },
    goths_migration_gen_21: { birth: 335, death: 380, kaoju: '推定' },
    goths_migration_gen_297: { birth: 237, death: 282, kaoju: '推定' },
    goths_migration_shouling: { birth: 234, death: 279, kaoju: '推定' },
    guanzhong_jun_gen_216: { birth: 170, death: 215, kaoju: '推定' },
    gusiluo_gen_595: { birth: 1042, death: 1087, kaoju: '推定' },
    gusiluo_gen_599: { birth: 1073, death: 1118, kaoju: '推定' },
    gwynedd_gen_587: { birth: 1007, death: 1063 },
    habusibao_gen_41: { birth: 1609, death: 1680 },
    habusibao_gen_690: { birth: 1487, death: 1527 },
    habusibao_gen_692: { birth: 1489, death: 1525 },
    habusibao_gen_694: { birth: 1459, death: 1530 },
    habusibao_gen_697: { birth: 1481, death: 1541 },
    habusibao_gen_718: { birth: 1643, death: 1690 },
    habusibao_gen_721: { birth: 1655, death: 1707 },
    hafsids_shouling: { birth: 1366, death: 1411, kaoju: '推定' },
    haikou_gen_698: { birth: 1518, death: 1563, kaoju: '推定' },
    haixi_nvzhen_gen_703: { birth: 1541, death: 1586, kaoju: '推定' },
    han_d_gen_14: { birth: 94, death: 139, kaoju: '推定' },
    han_d_gen_142: { birth: -6, death: 39, kaoju: '推定' },
    han_d_gen_144: { birth: -11, death: 34, kaoju: '推定' },
    han_d_gen_145: { birth: -12, death: 33, kaoju: '推定' },
    han_d_gen_146: { birth: -2, death: 43, kaoju: '推定' },
    han_d_gen_15: { birth: 104, death: 149, kaoju: '推定' },
    han_d_gen_150: { birth: -10, death: 35, kaoju: '推定' },
    han_d_gen_153: { birth: -10, death: 35, kaoju: '推定' },
    han_d_gen_156: { birth: -1, death: 44, kaoju: '推定' },
    han_d_gen_157: { birth: 6, death: 58, kaoju: '推定' },
    han_d_gen_158: { birth: 9, death: 54, kaoju: '推定' },
    han_d_gen_159: { birth: -2, death: 43, kaoju: '推定' },
    han_d_gen_16: { birth: 104, death: 181 },
    han_d_gen_160: { birth: 12, death: 57, kaoju: '推定' },
    han_d_gen_161: { birth: 11, death: 56, kaoju: '推定' },
    han_d_gen_162: { birth: 18, death: 63, kaoju: '推定' },
    han_d_gen_163: { birth: 19, death: 76, kaoju: '推定' },
    han_d_gen_169: { birth: 43, death: 88, kaoju: '推定' },
    han_d_gen_17: { birth: 134, death: 179, kaoju: '推定' },
    han_d_gen_170: { birth: 46, death: 91, kaoju: '推定' },
    han_d_gen_171: { birth: 46, death: 91, kaoju: '推定' },
    han_d_gen_172: { birth: 50, death: 95, kaoju: '推定' },
    han_d_gen_174: { birth: 46, death: 91, kaoju: '推定' },
    han_d_gen_175: { birth: 61, death: 118, kaoju: '推定' },
    han_d_gen_176: { birth: 63, death: 108, kaoju: '推定' },
    han_d_gen_179: { birth: 65, death: 110, kaoju: '推定' },
    han_d_gen_181: { birth: 66, death: 111, kaoju: '推定' },
    han_d_gen_182: { birth: 66, death: 111, kaoju: '推定' },
    han_d_gen_193: { birth: 97, death: 142, kaoju: '推定' },
    han_d_gen_195: { birth: 96, death: 141, kaoju: '推定' },
    han_d_gen_198: { birth: 109, death: 154, kaoju: '推定' },
    han_d_gen_201: { birth: 113, death: 158, kaoju: '推定' },
    han_d_gen_202: { birth: 99, death: 144, kaoju: '推定' },
    han_d_gen_203: { birth: 125, death: 170, kaoju: '推定' },
    han_d_gen_205: { birth: 139, death: 184, kaoju: '推定' },
    han_d_gen_206: { birth: 144, death: 189, kaoju: '推定' },
    han_d_gen_207: { birth: 147, death: 192, kaoju: '推定' },
    han_d_gen_212: { birth: 150, death: 195, kaoju: '推定' },
    han_d_gen_214: { birth: 146, death: 191, kaoju: '推定' },
    han_d_gen_219: { birth: 142, death: 187, kaoju: '推定' },
    han_d_gen_247: { birth: 169, death: 214, kaoju: '推定' },
    han_d_gen_248: { birth: 175, death: 220, kaoju: '推定' },
    han_d_gen_48: { birth: -226, death: -163, kaoju: '推定' },
    han_d_gen_49: { birth: -242, death: -189 },
    han_d_gen_7: { birth: -66, death: -21, kaoju: '推定' },
    han_d_gen_73: { birth: -149, death: -91, kaoju: '推定' },
    han_d_gen_74: { birth: -138, death: -91, kaoju: '推定' },
    han_d_gen_75: { birth: -141, death: -96, kaoju: '推定' },
    han_d_gen_78: { birth: -140, death: -91, kaoju: '推定' },
    han_d_gen_79: { birth: -149, death: -104, kaoju: '推定' },
    han_d_gen_81: { birth: -153, death: -108, kaoju: '推定' },
    han_d_gen_82: { birth: -131, death: -80, kaoju: '推定' },
    han_d_gen_84: { birth: -101, death: -46, kaoju: '推定' },
    han_d_gen_86: { birth: -97, death: -52, kaoju: '推定' },
    han_d_gen_88: { birth: -95, death: -39, kaoju: '推定' },
    han_d_shouling: { birth: 151, death: 196, kaoju: '推定' },
    han_zhao_gen_343: { birth: 284, death: 329, kaoju: '推定' },
    hanning_gen_250: { birth: 171, death: 216, kaoju: '推定' },
    hanning_gen_251: { birth: 185, death: 230, kaoju: '推定' },
    hansong_gen_654: { birth: 1318, death: 1363, kaoju: '推定' },
    hasmonean_gen_112: { birth: -82, death: -37, kaoju: '推定' },
    hatra_gen_189: { birth: 87, death: 132, kaoju: '推定' },
    hatra_gen_293: { birth: 195, death: 240, kaoju: '推定' },
    hejian_yong_gen_333: { birth: 261, death: 306, kaoju: '推定' },
    helian_gen_364: { birth: 346, death: 391, kaoju: '推定' },
    helian_gen_379: { birth: 389, death: 434, kaoju: '推定' },
    helin_hanting_gen_635: { birth: 1219, death: 1266 },
    hojo_gen_702: { birth: 1538, death: 1590 },
    hou_han_gen_552: { birth: 931, death: 951, debut: 950, kaoju: '推定' },
    hou_han_gen_553: { birth: 907, death: 952, kaoju: '推定' },
    hou_han_gen_568: { birth: 947, death: 992, kaoju: '推定' },
    hou_jin_gen_29: { birth: 898, death: 975 },
    hou_jin_huangfuyu: { birth: 890, death: 947 },  // 皇甫遇
    hou_jin_gen_549: { birth: 903, death: 948, kaoju: '推定' },
    hou_jin_gen_551: { birth: 914, death: 974 },
    hou_liang_gen_540: { birth: 859, death: 904, kaoju: '推定' },
    hou_liang_gen_541: { birth: 878, death: 923, kaoju: '推定' },
    hou_liang_gen_543: { birth: 858, death: 921 },
    hou_liang_gen_544: { birth: 858, death: 919 },
    hou_liang_lv_shouling: { birth: 359, death: 404, kaoju: '推定' },
    hou_shu_gen_559: { birth: 920, death: 965, kaoju: '推定' },
    hou_shu_gen_561: { birth: 935, death: 980, kaoju: '推定' },
    hou_tang_gen_545: { birth: 873, death: 932 },
    hou_tang_gen_548: { birth: 891, death: 936, kaoju: '推定' },
    hou_womaya_gen_509: { birth: 770, death: 815, kaoju: '推定' },
    hou_zhao_gen_341: { birth: 288, death: 333, kaoju: '推定' },
    huanchu_gen_368: { birth: 365, death: 410, kaoju: '推定' },
    huihu_gen_451: { birth: 632, death: 677, kaoju: '推定' },
    huihu_gen_488: { birth: 709, death: 754, kaoju: '推定' },
    hussites_gen_38: { birth: 1380, death: 1434 },
    jacquerie_gen_652: { birth: 1313, death: 1358, kaoju: '推定' },
    jialatai_gen_57: { birth: -219, death: -174, kaoju: '推定' },
    jialatai_gen_58: { birth: -219, death: -174, kaoju: '推定' },
    jianwen_gen_661: { birth: 1358, death: 1403, kaoju: '推定' },
    jianwen_gen_662: { birth: 1364, death: 1409, kaoju: '推定' },
    jiazini_gen_580: { birth: 1008, death: 1053, kaoju: '推定' },
    jieyan_shouling: { birth: 869, death: 914, kaoju: '推定' },
    jinzhang_gen_658: { birth: 1333, death: 1378, kaoju: '推定' },
    jinzhun_jun_gen_338: { birth: 273, death: 318, kaoju: '推定' },
    juqu_d_gen_385: { birth: 402, death: 447, kaoju: '推定' },
    juqu_d_gen_387: { birth: 396, death: 441, kaoju: '推定' },
    juthungi_shouling: { birth: 236, death: 281, kaoju: '推定' },
    kakuyids_gen_581: { birth: 1018, death: 1063, kaoju: '推定' },
    kangju_shouling: { birth: 90, death: 135, kaoju: '推定' },
    kelimiya_han_gen_134: { birth: 1606, death: 1651, kaoju: '推定' },
    kelimiya_han_gen_137: { birth: 1604, death: 1654 },
    kelimiya_han_gen_723: { birth: 1678, death: 1738 },
    kelite_gen_513: { birth: 780, death: 827, kaoju: '推定' },
    kelite_gen_677: { birth: 1411, death: 1470 },
    kelite_gen_678: { birth: 1448, death: 1493, kaoju: '推定' },
    khoja_gen_728: { birth: 1714, death: 1759, kaoju: '推定' },
    konbaung_gen_729: { birth: 1722, death: 1767, kaoju: '推定' },
    lezhe_gen_676: { birth: 1405, death: 1468 },
    liangzhou_gen_215: { birth: 141, death: 186, kaoju: '推定' },
    liangzhou_gen_218: { birth: 157, death: 212, kaoju: '推定' },
    liao_d_gen_28: { birth: 902, death: 947 },
    liao_d_gen_31: { birth: 972, death: 1031 },
    liao_d_gen_546: { birth: 898, death: 943, kaoju: '推定' },
    liao_d_gen_570: { birth: 963, death: 1009, kaoju: '推定' },
    liao_d_gen_577: { birth: 1016, death: 1055 },
    liao_d_gen_578: { birth: 983, death: 1056 },
    liao_d_gen_603: { birth: 1084, death: 1129, kaoju: '推定' },
    liberators_gen_103: { birth: -85, death: -42 },
    liberators_gen_104: { birth: -86, death: -42 },
    liege_gen_667: { birth: 1384, death: 1408 },
    liege_gen_681: { birth: 1423, death: 1468, kaoju: '推定' },
    lihuaiguang_jun_gen_498: { birth: 729, death: 785 },
    lishouzhen_jun_shouling: { birth: 913, death: 958, kaoju: '推定' },
    liu_qi_gen_608: { birth: 1104, death: 1149, kaoju: '推定' },
    liugubu_gen_572: { birth: 959, death: 1004, kaoju: '推定' },
    liusong_gen_377: { birth: 392, death: 437, kaoju: '推定' },
    liusong_gen_378: { birth: 365, death: 429 },
    liusong_gen_381: { birth: 388, death: 433, kaoju: '推定' },
    liusong_gen_391: { birth: 388, death: 468 },
    liuyong_liang_gen_143: { birth: -18, death: 27, kaoju: '推定' },
    liuzhen_gen_409: { birth: 480, death: 525, kaoju: '推定' },
    lombard_league_gen_617: { birth: 1145, death: 1190, kaoju: '推定' },
    lombard_league_shouling: { birth: 1120, death: 1165, kaoju: '推定' },
    lorraine_gen_685: { birth: 1451, death: 1508 },
    luchuan_gen_671: { birth: 1418, death: 1463, kaoju: '推定' },
    lugii_gen_305: { birth: 247, death: 292, kaoju: '推定' },
    lulong_gen_538: { birth: 850, death: 895, kaoju: '推定' },
    luoma_diguo_gen_10: { birth: -42, death: 37, debut: -12 },  // CC 12-13 登场：潘诺尼亚战争
    luoma_diguo_gen_11: { birth: -15, death: 19 },
    luoma_diguo_gen_119: { birth: -50, death: -5, kaoju: '推定' },
    luoma_diguo_gen_12: { birth: 7, death: 67 },
    luoma_diguo_gen_121: { birth: -55, death: 2 },
    luoma_diguo_gen_122: { birth: -38, death: -9 },
    luoma_diguo_gen_123: { birth: -29, death: 16, kaoju: '推定' },
    luoma_diguo_gen_124: { birth: -23, death: 22, kaoju: '推定' },
    luoma_diguo_gen_125: { birth: -36, death: 16, debut: 6, kaoju: '推定' },  // CC 12-13 登场：巴托之乱
    luoma_diguo_gen_126: { birth: -23, death: 22, kaoju: '推定' },
    luoma_diguo_gen_127: { birth: -46, death: 9 },
    luoma_diguo_gen_13: { birth: 53, death: 117 },
    luoma_diguo_gen_168: { birth: 32, death: 77, kaoju: '推定' },
    luoma_diguo_gen_187: { birth: 73, death: 118, kaoju: '推定' },
    luoma_diguo_gen_294: { birth: 190, death: 243 },
    luoma_diguo_gen_298: { birth: 210, death: 273 },
    luoma_diguo_gen_299: { birth: 237, death: 282, kaoju: '推定' },
    luoma_diguo_gen_300: { birth: 214, death: 270 },
    luoma_diguo_gen_304: { birth: 232, death: 282 },
    luoma_diguo_gen_349: { birth: 318, death: 363, kaoju: '推定' },
    luoma_diguo_gen_350: { birth: 329, death: 374, kaoju: '推定' },
    luoma_diguo_gen_351: { birth: 347, death: 393, kaoju: '推定' },
    luoma_diguo_gen_352: { birth: 328, death: 378 },
    luoma_diguo_gen_353: { birth: 347, death: 395 },
    luoma_diguo_gen_8: { birth: -63, death: 14 },
    luoma_diguo_gen_9: { birth: -63, death: -12 },
    luoma_diguo_shouling: { birth: 325, death: 370, kaoju: '推定' },
    luoma_diguo_shouling_2: { birth: 417, death: 462, kaoju: '推定' },
    luoma_gongheguo_gen_1: { birth: -219, death: -174, kaoju: '推定' },
    luoma_gongheguo_gen_101: { birth: -75, death: 4 },
    luoma_gongheguo_gen_102: { birth: -90, death: -43 },
    luoma_gongheguo_gen_108: { birth: -85, death: -40, kaoju: '推定' },
    luoma_gongheguo_gen_110: { birth: -67, death: -22, kaoju: '推定' },
    luoma_gongheguo_gen_111: { birth: -72, death: -4 },
    luoma_gongheguo_gen_115: { birth: -70, death: -26 },
    luoma_gongheguo_gen_116: { birth: -59, death: -14, kaoju: '推定' },
    luoma_gongheguo_gen_118: { birth: -64, death: 8 },
    luoma_gongheguo_gen_2: { birth: -229, death: -160 },
    luoma_gongheguo_gen_3: { birth: -185, death: -129 },
    luoma_gongheguo_gen_51: { birth: -221, death: -176, kaoju: '推定' },
    luoma_gongheguo_gen_52: { birth: -234, death: -149 },
    bfe_cb_luoma_diguo_5: { birth: -220, death: -175, kaoju: '推定' },
    luoma_gongheguo_gen_59: { birth: -217, death: -172, kaoju: '推定' },
    luoma_gongheguo_gen_6: { birth: -68, death: -23, kaoju: '推定' },
    luoma_gongheguo_gen_60: { birth: -209, death: -154, kaoju: '推定' },
    luoma_gongheguo_gen_63: { birth: -201, death: -156, kaoju: '推定' },
    luoma_gongheguo_gen_64: { birth: -198, death: -141, kaoju: '推定' },
    luoma_gongheguo_gen_65: { birth: -183, death: -138, kaoju: '推定' },
    luoma_gongheguo_gen_67: { birth: -193, death: -148, kaoju: '推定' },
    luoma_gongheguo_gen_68: { birth: -181, death: -136, kaoju: '推定' },
    luoma_gongheguo_shouling: { birth: -214, death: -169, kaoju: '推定' },
    luomen_tubo_gen_526: { birth: 818, death: 863, kaoju: '推定' },
    luomu_gen_618: { birth: 1113, death: 1192 },
    luomu_shouling: { birth: 1141, death: 1186, kaoju: '推定' },
    lvbu_gen_228: { birth: 154, death: 199, kaoju: '推定' },
    lvlin_gen_128: { birth: -9, death: 36, kaoju: '推定' },
    lvlin_gen_129: { birth: -9, death: 61, kaoju: '推定' },
    lvlin_wangkuang: { birth: -15, death: 25, kaoju: '推定' },
    maerta_qishi_gen_693: { birth: 1464, death: 1534 },
    malatya_gen_530: { birth: 818, death: 863, kaoju: '推定' },
    mamuluke_gen_630: { birth: 1212, death: 1257, kaoju: '推定' },
    mamuluke_gen_688: { birth: 1441, death: 1516 },
    mamuluke_gen_689: { birth: 1476, death: 1517 },
    manzhou_d_gen_709: { birth: 1614, death: 1649 },
    manzhou_d_gen_710: { birth: 1607, death: 1652, kaoju: '推定' },
    manzhou_d_gen_726: { birth: 1645, death: 1701 },
    manzhou_d_gen_733: { birth: 1792, death: 1853 },
    manzhou_d_gen_735: { birth: 1818, death: 1858 },
    maqidun_gen_61: { birth: -212, death: -166 },
    menggu_d_gen_620: { birth: 1164, death: 1216 },
    menggu_d_gen_623: { birth: 1198, death: 1243, kaoju: '推定' },
    menggu_d_gen_625: { birth: 1193, death: 1238, kaoju: '推定' },
    ming_d_gen_39: { birth: 1549, death: 1598 },
    ming_d_gen_663: { birth: 1375, death: 1449 },
    ming_d_gen_665: { birth: 1343, death: 1409 },
    ming_d_gen_708: { birth: 1611, death: 1644 },
    minyue_gen_80: { birth: -155, death: -110, kaoju: '推定' },
    moerdaweiya_gen_695: { birth: 1487, death: 1546 },
    murong_gen_360: { birth: 359, death: 386 },
    murong_gen_365: { birth: 353, death: 398, kaoju: '推定' },
    murong_ren_gen_346: { birth: 291, death: 336, kaoju: '推定' },
    nan_liang_gen_402: { birth: 459, death: 504, kaoju: '推定' },
    nan_liang_gen_404: { birth: 464, death: 509, kaoju: '推定' },
    nan_liang_gen_405: { birth: 471, death: 516, kaoju: '推定' },
    nan_liang_gen_408: { birth: 471, death: 516, kaoju: '推定' },
    nan_liang_gen_416: { birth: 511, death: 556, kaoju: '推定' },
    nan_liang_gen_418: { birth: 515, death: 573 },
    nan_liang_gen_420: { birth: 508, death: 555 },
    nan_xiongnu_gen_164: { birth: 11, death: 56, kaoju: '推定' },
    nan_xiongnu_gen_165: { birth: 12, death: 57, kaoju: '推定' },
    nan_xiongnu_gen_184: { birth: 69, death: 124, kaoju: '推定' },
    nanhan_gen_565: { birth: 926, death: 971, kaoju: '推定' },
    nantang_gen_554: { birth: 913, death: 958, kaoju: '推定' },
    nantang_gen_566: { birth: 944, death: 989, kaoju: '推定' },
    nantang_gen_567: { birth: 937, death: 978 },
    nanyue_gen_76: { birth: -156, death: -111, kaoju: '推定' },
    nanyue_gen_77: { birth: -156, death: -111, kaoju: '推定' },
    nanzhao_gen_502: { birth: 754, death: 808 },
    nizari_gen_631: { birth: 1230, death: 1257 },
    northumbria_gen_533: { birth: 822, death: 867, kaoju: '推定' },
    numidia_gen_69: { birth: -238, death: -148 },
    numidia_gen_97: { birth: -85, death: -46 },
    oda_gen_701: { birth: 1522, death: 1583 },
    ogedei_gen_640: { birth: 1235, death: 1301 },
    oirat_ming_gen_686: { birth: 1441, death: 1487, kaoju: '推定' },
    old_saxons_gen_505: { birth: 743, death: 807, debut: 782 },  // CC 12-13 登场：法兰克王室年鉴782
    old_saxons_shouling: { birth: 737, death: 782, debut: 772, kaoju: '推定' },  // CC 12-13 登场：法兰克王室年鉴772
    osman_gen_672: { birth: 1397, death: 1442, kaoju: '推定' },
    osman_gen_673: { birth: 1413, death: 1458, kaoju: '推定' },
    osman_gen_674: { birth: 1404, death: 1451 },
    osman_gen_679: { birth: 1425, death: 1507 },
    osman_gen_713: { birth: 1635, death: 1676 },
    osman_gen_714: { birth: 1638, death: 1683, kaoju: '推定' },
    osman_gen_717: { birth: 1642, death: 1687, kaoju: '推定' },
    osman_gen_720: { birth: 1658, death: 1703, kaoju: '推定' },
    osman_gen_722: { birth: 1637, death: 1691 },
    paermila_gen_296: { birth: 222, death: 267, kaoju: '推定' },
    paermila_gen_301: { birth: 227, death: 272, kaoju: '推定' },
    paermila_gen_302: { birth: 228, death: 273, kaoju: '推定' },
    paermila_gen_303: { birth: 228, death: 273, kaoju: '推定' },
    pajiama_gen_55: { birth: -220, death: -159, kaoju: '推定' },
    pajiama_gen_56: { birth: -220, death: -138 },
    pannonii_shouling: { birth: -48, death: -3, kaoju: '推定' },
    paulicians_gen_529: { birth: 818, death: 863, debut: 843, kaoju: '推定' },  // CC 12-13 登场：投阿拉伯
    pinglu_wang_shouling: { birth: 861, death: 906, kaoju: '推定' },
    pompeians_gen_100: { birth: -67, death: -35 },
    pompeians_gen_90: { birth: -91, death: -46, kaoju: '推定' },
    pompeians_gen_91: { birth: -110, death: -46 },
    pompeians_gen_96: { birth: -95, death: -46 },
    pompeians_gen_98: { birth: -75, death: -45 },
    pompeians_gen_99: { birth: -100, death: -45 },
    qi_li_shouling: { birth: 870, death: 915, kaoju: '推定' },
    qianliang_gen_357: { birth: 346, death: 406 },
    qiaoshu_gen_372: { birth: 368, death: 413, kaoju: '推定' },
    qidan_tang_gen_465: { birth: 652, death: 697, kaoju: '推定' },
    qidan_tang_gen_482: { birth: 689, death: 734, kaoju: '推定' },
    qidan_tang_gen_484: { birth: 708, death: 753, kaoju: '推定' },
    qiedong_qiang_shouling: { birth: 106, death: 151, kaoju: '推定' },
    qiuci_gen_191: { birth: 94, death: 139, kaoju: '推定' },
    qiuci_shouling: { birth: 43, death: 88, kaoju: '推定' },
    qiwanyian_jun_gen_320: { birth: 254, death: 299, kaoju: '推定' },
    raeti_shouling: { birth: -50, death: -5, debut: -15, kaoju: '推定' },  // CC 12-13 登场：德鲁苏斯征雷蒂亚
    ricimer_jun_gen_398: { birth: 418, death: 472 },
    rouran_gen_390: { birth: 419, death: 464, kaoju: '推定' },
    ruidian_si_gen_716: { birth: 1641, death: 1675 },
    ruishi_gen_682: { birth: 1419, death: 1489 },
    ruishi_gen_684: { birth: 1435, death: 1489 },
    sailiugu_gen_71: { birth: -178, death: -133, kaoju: '推定' },
    sailiugu_gen_72: { birth: -170, death: -125, kaoju: '推定' },
    sailiugu_shouling: { birth: -176, death: -131, kaoju: '推定' },
    salian_franks_gen_393: { birth: 395, death: 448 },
    seleisi_gen_62: { birth: -201, death: -156, kaoju: '推定' },
    seleisi_shouling: { birth: -223, death: -178, kaoju: '推定' },
    seljuq_gen_592: { birth: 1040, death: 1085, kaoju: '推定' },
    shache_gen_89: { birth: -110, death: -65, kaoju: '推定' },
    shache_shouling: { birth: 52, death: 97, kaoju: '推定' },
    shangdu_wangchan: { birth: 1295, death: 1330, kaoju: '推定' },
    shanshan_shouling: { birth: -143, death: -98, kaoju: '推定' },
    shaodang_gen_197: { birth: 94, death: 139, kaoju: '推定' },
    shaodang_shouling: { birth: 109, death: 160, kaoju: '推定' },
    shatuo_gen_542: { birth: 862, death: 924 },
    shifa_rouran_shouling: { birth: 485, death: 530, kaoju: '推定' },
    shilang_jun_gen_344: { birth: 288, death: 333, kaoju: '推定' },
    shimazu_gen_707: { birth: 1535, death: 1619 },
    shu_gen_245: { birth: 179, death: 214 },
    shu_gen_246: { birth: 175, death: 220, kaoju: '推定' },
    shu_gen_252: { birth: 176, death: 220 },
    shu_gen_255: { birth: 175, death: 220, kaoju: '推定' },
    shu_gen_259: { birth: 177, death: 222, kaoju: '推定' },
    shu_gen_260: { birth: 177, death: 222, kaoju: '推定' },
    shu_gen_266: { birth: 186, death: 231, kaoju: '推定' },
    shu_gen_271: { birth: 199, death: 244, kaoju: '推定' },
    shu_gen_273: { birth: 189, death: 234, kaoju: '推定' },
    shu_gen_274: { birth: 192, death: 237, kaoju: '推定' },
    shu_gen_286: { birth: 208, death: 253, kaoju: '推定' },
    shu_gen_291: { birth: 219, death: 264, kaoju: '推定' },
    shule_gen_173: { birth: 50, death: 95, kaoju: '推定' },
    shuman_guo_shouling: { birth: 675, death: 720, kaoju: '推定' },
    shuoning_gen_148: { birth: -12, death: 33, kaoju: '推定' },
    shuoning_gaojun: { birth: -10, death: 40 },  // 高峻
    shuoning_gen_149: { birth: -1, death: 45, kaoju: '推定' },
    shuoning_gen_151: { birth: -3, death: 42, kaoju: '推定' },
    shuoning_gen_152: { birth: 4, death: 49, kaoju: '推定' },
    sicambri_gen_120: { birth: -46, death: -1, kaoju: '推定' },
    soissons_shouling: { birth: 436, death: 481, kaoju: '推定' },
    song_gen_32: { birth: 1026, death: 1085 },
    song_gen_33: { birth: 1056, death: 1106 },
    song_gen_34: { birth: 1102, death: 1167 },
    song_gen_35: { birth: 1110, death: 1174 },
    song_gen_556: { birth: 913, death: 963 },
    song_gen_558: { birth: 921, death: 976 },
    song_gen_560: { birth: 908, death: 976 },
    song_gen_562: { birth: 931, death: 999 },
    song_gen_564: { birth: 925, death: 991 },
    song_gen_569: { birth: 925, death: 990 },
    song_gen_575: { birth: 997, death: 1042, kaoju: '推定' },
    song_gen_576: { birth: 991, death: 1056 },
    song_gen_598: { birth: 1035, death: 1082 },
    song_gen_600: { birth: 1074, death: 1119, kaoju: '推定' },
    song_gen_604: { birth: 1075, death: 1120, kaoju: '推定' },
    song_gen_605: { birth: 1065, death: 1127 },
    song_gen_610: { birth: 1119, death: 1142 },
    song_gen_611: { birth: 1131, death: 1176, kaoju: '推定' },
    song_gen_626: { birth: 1186, death: 1266 },
    song_gen_634: { birth: 1213, death: 1275 },
    songjiang_jun_gen_606: { birth: 1077, death: 1122, kaoju: '推定' },
    sou_gen_268: { birth: 180, death: 225, kaoju: '推定' },
    sui_gen_429: { birth: 544, death: 607 },
    sui_gen_430: { birth: 538, death: 592 },
    sui_gen_433: { birth: 549, death: 600 },
    sui_gen_435: { birth: 569, death: 618 },
    sui_gen_440: { birth: 572, death: 617, kaoju: '推定' },
    sunen_jun_gen_366: { birth: 357, death: 402, kaoju: '推定' },
    sunen_jun_gen_369: { birth: 366, death: 411, kaoju: '推定' },
    sunwu_d_gen_243: { birth: 189, death: 217 },
    sunwu_d_gen_244: { birth: 165, death: 210, kaoju: '推定' },
    sunwu_d_gen_256: { birth: 182, death: 249 },
    sunwu_d_gen_257: { birth: 189, death: 234, kaoju: '推定' },
    sunwu_d_gen_258: { birth: 192, death: 237, kaoju: '推定' },
    sunwu_d_gen_263: { birth: 174, death: 241 },
    sunwu_d_gen_265: { birth: 183, death: 228, kaoju: '推定' },
    sunwu_d_gen_270: { birth: 198, death: 249 },
    sunwu_d_gen_281: { birth: 202, death: 247, kaoju: '推定' },
    sunwu_d_gen_317: { birth: 242, death: 284 },
    sunwu_d_gen_318: { birth: 235, death: 280, kaoju: '推定' },
    sunwu_d_gen_319: { birth: 235, death: 280, kaoju: '推定' },
    taiping_gen_734: { birth: 1837, death: 1862 },
    taiping_gen_736: { birth: 1816, death: 1861, kaoju: '推定' },
    takeda_gen_700: { birth: 1546, death: 1582 },
    tang_gen_441: { birth: 566, death: 635 },
    tang_gen_445: { birth: 589, death: 626 },
    tang_gen_447: { birth: 588, death: 638 },
    tang_gen_449: { birth: 620, death: 679, kaoju: '推定' },
    tang_gen_452: { birth: 602, death: 685 },
    tang_gen_457: { birth: 619, death: 683 },
    tang_gen_461: { birth: 644, death: 689, kaoju: '推定' },
    tang_gen_467: { birth: 662, death: 707, kaoju: '推定' },
    tang_gen_468: { birth: 660, death: 732 },
    tang_gen_470: { birth: 667, death: 721 },
    tang_gen_471: { birth: 682, death: 727, kaoju: '推定' },
    tang_gen_477: { birth: 644, death: 726 },
    tang_gen_478: { birth: 685, death: 730, kaoju: '推定' },
    tang_gen_481: { birth: 698, death: 743, kaoju: '推定' },
    tang_gen_483: { birth: 688, death: 733, kaoju: '推定' },
    tang_gen_485: { birth: 702, death: 747, kaoju: '推定' },
    tang_gen_487: { birth: 730, death: 791 },
    tang_gen_492: { birth: 711, death: 756, kaoju: '推定' },
    tang_gen_495: { birth: 730, death: 775, kaoju: '推定' },
    tang_gen_496: { birth: 726, death: 795 },
    tang_gen_501: { birth: 744, death: 789, kaoju: '推定' },
    tang_gen_516: { birth: 761, death: 826 },
    tang_gen_517: { birth: 764, death: 821 },
    tang_gen_520: { birth: 778, death: 823, kaoju: '推定' },
    tang_gen_521: { birth: 784, death: 829, kaoju: '推定' },
    tang_gen_522: { birth: 803, death: 848, kaoju: '推定' },
    tang_gen_527: { birth: 819, death: 864, kaoju: '推定' },
    tang_gen_528: { birth: 827, death: 872, kaoju: '推定' },
    tang_gen_537: { birth: 859, death: 904, kaoju: '推定' },
    tbilisi_emirate_shouling: { birth: 894, death: 939, kaoju: '推定' },
    tianxiong_gen_497: { birth: 751, death: 784 },
    tiemuer_gen_680: { birth: 1424, death: 1469 },
    tirmidh_musa_gen_473: { birth: 659, death: 704, kaoju: '推定' },
    tongma_shouling: { birth: -11, death: 34, kaoju: '推定' },
    toyotomi_gen_704: { birth: 1554, death: 1626 },
    toyotomi_gen_706: { birth: 1555, death: 1600 },
    tubo_gen_464: { birth: 654, death: 699, kaoju: '推定' },
    tubo_gen_466: { birth: 670, death: 715, kaoju: '推定' },
    tubo_gen_469: { birth: 684, death: 729, kaoju: '推定' },
    tubo_gen_480: { birth: 698, death: 743, kaoju: '推定' },
    tubo_gen_486: { birth: 719, death: 764, kaoju: '推定' },
    tubo_gen_493: { birth: 735, death: 783, kaoju: '推定' },
    tubo_gen_494: { birth: 737, death: 782, kaoju: '推定' },
    tubo_gen_499: { birth: 751, death: 796, kaoju: '推定' },
    tubo_gen_500: { birth: 757, death: 802, kaoju: '推定' },
    tubo_gen_503: { birth: 749, death: 794, debut: 794, kaoju: '推定' },  // CC 12-13 登场：神川之战
    tubo_gen_525: { birth: 802, death: 854, kaoju: '推定' },
    tubo_shouling: { birth: 683, death: 746, kaoju: '推定' },
    tubo_shouling_2: { birth: 814, death: 861, kaoju: '推定' },
    tujue_gen_23: { birth: 530, death: 575, kaoju: '推定' },
    tujue_gen_428: { birth: 542, death: 587, kaoju: '推定' },
    tujue_gen_432: { birth: 558, death: 603, kaoju: '推定' },
    tujue_gen_438: { birth: 574, death: 619, kaoju: '推定' },
    tujue_gen_450: { birth: 620, death: 665, kaoju: '推定' },
    tujue_gen_460: { birth: 635, death: 680, kaoju: '推定' },
    tujue_gen_462: { birth: 664, death: 716 },
    tujue_gen_476: { birth: 669, death: 714, kaoju: '推定' },
    tuoba_gen_22: { birth: 408, death: 452, debut: 424, kaoju: '推定' },
    tuoba_gen_376: { birth: 369, death: 448 },
    tuoba_gen_380: { birth: 386, death: 431, kaoju: '推定' },
    tuoba_gen_383: { birth: 406, death: 452, kaoju: '推定' },
    tuoba_gen_386: { birth: 399, death: 444, kaoju: '推定' },
    tuoba_gen_389: { birth: 400, death: 445, kaoju: '推定' },
    tuoba_gen_403: { birth: 468, death: 521 },
    tuoba_gen_406: { birth: 471, death: 516, kaoju: '推定' },
    tuoba_gen_407: { birth: 460, death: 521 },
    tuoba_gen_410: { birth: 479, death: 524, kaoju: '推定' },
    tuoba_gen_411: { birth: 481, death: 526, kaoju: '推定' },
    tuoba_gen_412: { birth: 463, death: 528 },
    tuoba_gen_413: { birth: 489, death: 534, kaoju: '推定' },
    tuolemi_gen_92: { birth: -62, death: -47 },
    tuolemi_gen_93: { birth: -92, death: -47, kaoju: '推定' },
    tuolemi_gen_94: { birth: -69, death: -30 },
    vaccaei_shouling: { birth: -186, death: -141, kaoju: '推定' },
    vandali_tribes_gen_306: { birth: 248, death: 293, kaoju: '推定' },
    veleti_gen_506: { birth: 759, death: 804, kaoju: '推定' },
    wagang_gen_439: { birth: 582, death: 619 },
    wang_zheng_shouling: { birth: 585, death: 630, kaoju: '推定' },
    wende_gen_27: { birth: 876, death: 936 },
    womaya_gen_472: { birth: 674, death: 719, kaoju: '推定' },
    womaya_gen_474: { birth: 669, death: 715 },
    womaya_gen_489: { birth: 689, death: 734, kaoju: '推定' },
    womaya_gen_490: { birth: 693, death: 738, kaoju: '推定' },
    wuhuan_shouling: { birth: 10, death: 55, kaoju: '推定' },
    wujie_huihu_gen_523: { birth: 801, death: 846, kaoju: '推定' },
    wuping_gen_557: { birth: 952, death: 985, debut: 963, kaoju: '推定' },
    wusun_gen_85: { birth: -105, death: -60, kaoju: '推定' },
    wuzhou_d_gen_25: { birth: 652, death: 697, kaoju: '推定' },
    wuzhou_d_gen_26: { birth: 627, death: 712 },
    wuzhou_d_gen_463: { birth: 654, death: 707 },
    xianbei_gen_178: { birth: 65, death: 110, kaoju: '推定' },
    xianbei_gen_208: { birth: 136, death: 181 },
    xianbei_gen_217: { birth: 141, death: 186, kaoju: '推定' },
    xianbei_gen_288: { birth: 217, death: 262, kaoju: '推定' },
    xianbei_gen_307: { birth: 234, death: 279, kaoju: '推定' },
    xianbei_gen_312: { birth: 245, death: 290, kaoju: '推定' },
    xianbei_gen_313: { birth: 249, death: 294, kaoju: '推定' },
    xianbei_gen_345: { birth: 304, death: 349, kaoju: '推定' },
    xianbei_shouling: { birth: 123, death: 168, kaoju: '推定' },
    xiangzhou_jun_gen_417: { birth: 516, death: 580 },
    xianlian_qiang_shouling: { birth: 132, death: 177, kaoju: '推定' },
    xiaobolu_shouling: { birth: 718, death: 763, kaoju: '推定' },
    xibanya_gen_711: { birth: 1621, death: 1686 },
    xibanya_gen_712: { birth: 1629, death: 1679 },
    xike_gen_732: { birth: 1790, death: 1846 },
    xiliangjun_gen_220: { birth: 147, death: 192, kaoju: '推定' },
    xiliangjun_gen_221: { birth: 147, death: 192, kaoju: '推定' },
    xiliangjun_gen_222: { birth: 161, death: 206, kaoju: '推定' },
    xiliangjun_gen_223: { birth: 153, death: 198, kaoju: '推定' },
    xiliangjun_gen_224: { birth: 152, death: 197, kaoju: '推定' },
    xiliangjun_gen_225: { birth: 147, death: 223 },
    xiliangjun_gen_229: { birth: 162, death: 207, kaoju: '推定' },
    xingguo_jun_gen_563: { birth: 921, death: 966, kaoju: '推定' },
    xinluo_gen_456: { birth: 642, death: 687, kaoju: '推定' },
    xinluo_gen_458: { birth: 645, death: 690, kaoju: '推定' },
    xinluo_gen_459: { birth: 646, death: 691, kaoju: '推定' },
    xiongnu_gen_177: { birth: 48, death: 93, kaoju: '推定' },
    xiongnu_gen_180: { birth: 65, death: 110, kaoju: '推定' },
    xiongnu_gen_183: { birth: 51, death: 96, kaoju: '推定' },
    xiongnu_gen_192: { birth: 94, death: 139, kaoju: '推定' },
    xiongnu_gen_199: { birth: 98, death: 143, kaoju: '推定' },
    xiongnu_gen_200: { birth: 110, death: 155, kaoju: '推定' },
    xiongnu_gen_204: { birth: 125, death: 170, kaoju: '推定' },
    xiongnu_gen_42: { birth: -241, death: -196, kaoju: '推定' },
    xiongnu_gen_83: { birth: -130, death: -85, kaoju: '推定' },
    xiongnu_shouling: { birth: -164, death: -119, kaoju: '推定' },
    xiongnu_shouling_2: { birth: -106, death: -61, kaoju: '推定' },
    xiongnu_shouling_3: { birth: 4, death: 73, kaoju: '推定' },
    xiongnu_shouling_4: { birth: 40, death: 85, kaoju: '推定' },
    xiongnu_shouling_5: { birth: 91, death: 136, kaoju: '推定' },
    xiongren_gen_395: { birth: 409, death: 454, kaoju: '推定' },
    xue_qin_gen_442: { birth: 573, death: 618, kaoju: '推定' },
    xueyantuo_gen_448: { birth: 601, death: 646, kaoju: '推定' },
    xuzhou_hongjin_gen_656: { birth: 1307, death: 1352, kaoju: '推定' },
    yada_gen_421: { birth: 518, death: 563, kaoju: '推定' },
    yamato_gen_453: { birth: 633, death: 678, kaoju: '推定' },
    yan_luwan_gen_50: { birth: -256, death: -194 },
    yan_pengchong_gen_147: { birth: -16, death: 29, kaoju: '推定' },
    yangxuangan_jun_gen_436: { birth: 568, death: 613, kaoju: '推定' },
    yelusalengwg_gen_627: { birth: 1205, death: 1246 },
    yelusalengwg_shouling: { birth: 1143, death: 1188, kaoju: '推定' },
    yichang_gen_539: { birth: 868, death: 913, kaoju: '推定' },
    yinaer_jun_gen_584: { birth: 1014, death: 1059, kaoju: '推定' },
    yinggelan_gen_588: { birth: 1026, death: 1057 },
    yinggelan_gen_590: { birth: 1050, death: 1076, debut: 1069, kaoju: '推定' },
    yinggelan_gen_641: { birth: 1312, death: 1377 },
    yinggelan_gen_644: { birth: 1312, death: 1360 },
    yinggelan_gen_645: { birth: 1310, death: 1361 },
    yinggelan_gen_650: { birth: 1330, death: 1376, debut: 1349, kaoju: '推定' },
    yiwu_jun_gen_547: { birth: 884, death: 929, kaoju: '推定' },
    yongxiebu_gen_133: { birth: 1438, death: 1483, kaoju: '推定' },
    yuan_d_gen_37: { birth: 1281, death: 1311 },
    yuan_d_gen_636: { birth: 1227, death: 1286 },
    yuan_d_gen_637: { birth: 1227, death: 1280 },
    yuan_d_gen_638: { birth: 1238, death: 1280 },
    yuan_d_gen_655: { birth: 1321, death: 1366, kaoju: '推定' },
    yuan_d_gen_657: { birth: 1320, death: 1370 },
    yuan_d_gen_660: { birth: 1336, death: 1381, kaoju: '推定' },
    yuan_shao_gen_232: { birth: 155, death: 200, kaoju: '推定' },
    yuan_shao_gen_233: { birth: 155, death: 200, kaoju: '推定' },
    yuan_shao_gen_238: { birth: 159, death: 204, kaoju: '推定' },
    yuan_shao_gen_239: { birth: 162, death: 207, kaoju: '推定' },
    yuan_shao_gen_241: { birth: 160, death: 205, kaoju: '推定' },
    yuan_shao_gen_242: { birth: 161, death: 206, kaoju: '推定' },
    yudan_taizi: { birth: -150, death: -125, debut: -126, kaoju: '推定' },  // CC 12-13 登场：史记·匈奴列传：元朔三年
    yuwen_gen_24: { birth: 543, death: 578 },
    yuwen_gen_419: { birth: 493, death: 568 },
    yuwen_gen_426: { birth: 534, death: 579, kaoju: '推定' },
    yuwen_xu_gen_443: { birth: 569, death: 619 },
    zhaiwei_gen_363: { birth: 348, death: 393, kaoju: '推定' },
    zhangfeng_jun_shouling: { birth: -8, death: 37, kaoju: '推定' },
    zhao_han_gen_43: { birth: -229, death: -184, kaoju: '推定' },
    zhao_han_gen_45: { birth: -242, death: -197, kaoju: '推定' },
    zhao_yi_gen_524: { birth: 799, death: 844, kaoju: '推定' },
    zhao_yi_gen_555: { birth: 915, death: 960, kaoju: '推定' },
    zhaowang_lun_gen_326: { birth: 256, death: 301, kaoju: '推定' },
    zhong_qiang_gen_196: { birth: 104, death: 149, kaoju: '推定' },
    zhongjia_gen_226: { birth: 154, death: 199, kaoju: '推定' },
    zhongxiang_gen_609: { birth: 1108, death: 1135, debut: 1130 },  // CC 12-13 登场：钟相杨幺起事
    zhunge_gen_727: { birth: 1714, death: 1759, kaoju: '推定' },
    ziqing_gen_518: { birth: 774, death: 819, kaoju: '推定' },
    zirids_gen_585: { birth: 1033, death: 1078, kaoju: '推定' },
    zubu_shouling: { birth: 889, death: 934, kaoju: '推定' },
    yicha_gen_737: { birth: 1200, death: 1250, kaoju: '推定' },
    yuan_d_gen_738: { birth: 1233, death: 1318 },
    malacca_gen_739: { birth: 1470, death: 1528, kaoju: '推定' },
    aztec_gen_740: { birth: 1485, death: 1520, kaoju: '推定' },
    xibanya_gen_741: { birth: 1510, death: 1552, kaoju: '推定' },
    tamoyue_gen_742: { birth: 1520, death: 1567, kaoju: '推定' },
    maoyi_gen_743: { birth: 1760, death: 1795, kaoju: '推定' },
    jiaohuangguo_colonna: { birth: 1535, death: 1584 },
    maya_chak_tok_ichaak: { birth: 330, death: 378, kaoju: '推定' },
    saadi_ahmad_mansur: { birth: 1549, death: 1603 },
    morea_kantakouzenos: { birth: 1326, death: 1380, kaoju: '推定' },
    thessalonica_boniface_i: { birth: 1150, death: 1207, kaoju: '推定' },
    hengshan_wuxian: { birth: 1180, death: 1234, kaoju: '推定' },
    khokhar_jasrat: { birth: 1385, death: 1442, kaoju: '推定' },
    suiones_ongentheow: { birth: 450, death: 515, kaoju: '推定' },  // 翁根特奥：《贝奥武夫》称其战死时已是白发老王，约515年
    suiones_king: { birth: 60, death: 115, debut: 98, kaoju: '推定' },  // CC 12-13 登场：塔西佗《日耳曼尼亚志》44
    // ── [2026-11-18] 编年史缺敌帅补将 ──
    chuguo_qingxiangwang: { birth: -315, death: -263, kaoju: '推定' },  // 楚顷襄王
    chuguo_longju: { birth: -240, death: -204, kaoju: '推定' },  // 龙且
    zhao_huzhe: { birth: -275, death: -234, kaoju: '推定' },  // 扈辄
    zhao_zhaocong: { birth: -270, death: -228, kaoju: '推定' },  // 赵葱
    boootiya_ismenias: { birth: -440, death: -382, kaoju: '推定' },  // 伊斯梅尼亚斯
    zhongshan_wangshang: { birth: -335, death: -295, kaoju: '推定' },  // 中山王尚
    han_xincheng_shoujiang: { birth: -334, death: -289, kaoju: '推定' },  // 韩国武将
    wei_yuanyi_shoujiang: { birth: -332, death: -287, kaoju: '推定' },  // 魏国武将
    wei_mangmao: { birth: -325, death: -268, kaoju: '推定' },  // 芒卯
    zhao_jiayan: { birth: -320, death: -273, kaoju: '推定' },  // 贾偃
    han_nanyang_shoujiang: { birth: -303, death: -258, kaoju: '推定' },  // 韩国武将
    qin_wangling: { birth: -300, death: -255, kaoju: '推定' },  // 秦王陵
    zhou_xizhouwengong: { birth: -305, death: -255, kaoju: '推定' },  // 西周文公
    zhou_dongzhoujun: { birth: -295, death: -249, kaoju: '推定' },  // 东周君
    zhao_taiyuan_shoujiang: { birth: -288, death: -243, kaoju: '推定' },  // 赵国武将
    xiongnu_early_chanyu: { birth: -284, death: -239, kaoju: '推定' },  // 匈奴武将
    qin_lvbuwei: { birth: -292, death: -235 },  // 吕不韦
    zhao_zhangshui_shoujiang: { birth: -276, death: -231, kaoju: '推定' },  // 赵国武将
    han_wangan: { birth: -265, death: -226, kaoju: '推定' },  // 韩王安
    yan_taizidan: { birth: -255, death: -226, kaoju: '推定' },  // 燕太子丹
    wei_wangjia: { birth: -265, death: -225, kaoju: '推定' },  // 魏王假
    yan_wangxi: { birth: -270, death: -222, kaoju: '推定' },  // 燕王喜
    qi_wangjian: { birth: -280, death: -221, kaoju: '推定' },  // 齐王建
    xiou_qushuai: { birth: -254, death: -209, debut: -219, kaoju: '推定' },  // 百越武将  // CC 12-13 登场：淮南子
    qin_chenjun_shoucheng: { birth: -249, death: -209, kaoju: '推定' },  // 秦国武将
    zhangchu_zhouwen: { birth: -250, death: -208, kaoju: '推定' },  // 周文
    chuguo_caojiu: { birth: -245, death: -203, kaoju: '推定' },  // 曹咎
    aiaoniya_phocaea_shouling: { birth: -585, death: -540, kaoju: '推定' },  // 爱奥尼亚武将
    feilisidin_gaza_shouling: { birth: -566, death: -521, kaoju: '推定' },  // 非利士武将
    kushi_border_shouling: { birth: -564, death: -519, kaoju: '推定' },  // 库施武将
    naxos_shouling: { birth: -539, death: -470, kaoju: '推定' },  // 纳克索斯武将
    aiaoniya_miletus_shouling: { birth: -534, death: -494, kaoju: '推定' },  // 爱奥尼亚武将
    seleisi_brygi_shouling: { birth: -532, death: -487, kaoju: '推定' },  // 色雷斯武将
    aqimeinide_tigranes: { birth: -525, death: -479, kaoju: '推定' },  // 提格拉涅斯
    aqimeinide_byzantium_shouling: { birth: -518, death: -473, kaoju: '推定' },  // 阿契美尼德武将
    aqimeinide_boges: { birth: -520, death: -476, kaoju: '推定' },  // 博格斯
    aqimeinide_tithraustes: { birth: -510, death: -460, kaoju: '推定' },  // 提托劳斯特斯
    lagoniya_nicomedes: { birth: -495, death: -450, kaoju: '推定' },  // 尼科美德斯
    boootiya_shouling: { birth: -497, death: -452, kaoju: '推定' },  // 底比斯武将
    lagoniya_gythium_shouling: { birth: -495, death: -450, kaoju: '推定' },  // 斯巴达武将
    aqimeinide_artabazus: { birth: -510, death: -445, kaoju: '推定' },  // 阿尔塔巴左斯
    boootiya_sparton: { birth: -487, death: -442, kaoju: '推定' },  // 斯帕尔顿
    aiaoniya_melissus: { birth: -485, death: -430, kaoju: '推定' },  // 梅利苏斯
    seleisi_edoni_shouling: { birth: -476, death: -431, kaoju: '推定' },  // 色雷斯武将
    chalkidike_aristeus: { birth: -475, death: -430, kaoju: '推定' },  // 阿里斯泰乌斯
    xila_phormio: { birth: -475, death: -425, kaoju: '推定' },  // 福尔米奥
    lagoniya_eurylochus: { birth: -468, death: -426, kaoju: '推定' },  // 欧律洛库斯
    lagoniya_epitadas: { birth: -465, death: -425, kaoju: '推定' },  // 埃皮塔达斯
    xila_hippocrates: { birth: -460, death: -424, kaoju: '推定' },  // 希波克拉底
    lagoniya_scione_shouling: { birth: -461, death: -421, kaoju: '推定' },  // 斯巴达武将
    syracuse_hermocrates: { birth: -455, death: -407, kaoju: '推定' },  // 赫尔莫克拉特斯
    syracuse_gylippus: { birth: -455, death: -405, kaoju: '推定' },  // 吉利普斯
    lagoniya_mindarus: { birth: -455, death: -410, kaoju: '推定' },  // 明达罗斯
    lagoniya_helixus: { birth: -450, death: -405, kaoju: '推定' },  // 赫利克苏斯
    xila_thrasyllus: { birth: -450, death: -406, kaoju: '推定' },  // 色拉绪卢斯
    xila_theramenes: { birth: -455, death: -404, kaoju: '推定' },  // 塞拉梅尼
    lagoniya_critias: { birth: -460, death: -403, kaoju: '推定' },  // 克里提亚斯
    yilisi_thrasydaeus: { birth: -445, death: -398, kaoju: '推定' },  // 色拉绪代乌斯
    aqimeinide_artaxerxes_ii: { birth: -445, death: -358 },  // 阿尔塔薛西斯二世
    aqimeinide_cyrus_younger: { birth: -424, death: -401 },  // 小居鲁士（色诺芬《长征记》I.1–8）
    aqimeinide_orontes: { birth: -440, death: -344, kaoju: '推定' },  // 奥龙特斯
    lagoniya_dercylidas: { birth: -445, death: -385, kaoju: '推定' },  // 德基利达斯
    lagoniya_peisander: { birth: -435, death: -394, kaoju: '推定' },  // 佩桑德
    lagoniya_cythera_shouling: { birth: -433, death: -388, kaoju: '推定' },  // 斯巴达武将
    lagoniya_lechaeum_shouling: { birth: -431, death: -386, kaoju: '推定' },  // 斯巴达武将
    lagoniya_gorgopas: { birth: -430, death: -388, kaoju: '推定' },  // 戈尔戈帕斯
    chalkidike_olynthus_shouling: { birth: -421, death: -376, kaoju: '推定' },  // 卡尔基季基同盟武将
    chalkidike_torone_shouling: { birth: -420, death: -375, kaoju: '推定' },  // 卡尔基季基同盟武将
    lagoniya_lysanoridas: { birth: -420, death: -375, kaoju: '推定' },  // 吕萨诺里达斯
    lagoniya_gorgoleon: { birth: -420, death: -375, kaoju: '推定' },  // 戈尔戈莱昂
    lagoniya_nicolochus: { birth: -415, death: -370, kaoju: '推定' },  // 尼科洛库斯
    lagoniya_mnasippus: { birth: -415, death: -372, kaoju: '推定' },  // 姆纳西普斯
    aqimeinide_kyprothemis: { birth: -405, death: -360, kaoju: '推定' },  // 库普罗忒弥斯
    sesali_alexander_pherae: { birth: -400, death: -358, kaoju: '推定' },  // 费莱的亚历山大
    chalkidike_potidaea_shouling: { birth: -403, death: -358, kaoju: '推定' },  // 托罗尼与波提狄亚守帅
    maqidun_perdiccas_iii: { birth: -395, death: -359, kaoju: '推定' },  // 佩尔迪卡斯三世
    xila_argaeus_ii: { birth: -400, death: -359, kaoju: '推定' },  // 阿尔盖乌斯
    boootiya_pammenes: { birth: -400, death: -350, kaoju: '推定' },  // 帕梅内斯
    yili_pleuratus_i: { birth: -385, death: -340, kaoju: '推定' },  // 普莱乌拉图斯一世
    seleisi_kersobleptes: { birth: -390, death: -335, kaoju: '推定' },  // 凯尔索布莱普特斯
    yili_pleurias: { birth: -380, death: -335, kaoju: '推定' },  // 普莱乌里亚斯

    // ── 2026-11-21 第5幕补政权配套武将（7 家）──
    // 🔴 登场年（debut）＝该政权建立／本人实际掌权之年，不得早于政权存续起点，
    //    否则按「生年＋20」会让势力在建国前就在历史模式里出现（如 878 年的南平、881 年的大长和）。
    xifalanji_odo: { birth: 857, death: 898, debut: 885, kaoju: '推定' },  // 厄德（巴黎伯爵）：生年约 857；885 年守巴黎、888 称西法兰克王；898 卒于拉费尔
    dongfalanji_louis_ii: { birth: 806, death: 876, debut: 843, kaoju: '推定' },  // 日耳曼人路易：843 得东法兰克；生年通行作 806（未确）
    shensheng_henry_iv: { birth: 1050, death: 1106, debut: 1065 },  // 亨利四世：1065 年亲政（1050.11.11–1106.8.7）
    nanping_gao_jixing: { birth: 858, death: 929, debut: 907 },  // 高季兴：907 年为荆南节度使据江陵（南平立国）
    dachanghe_zheng_maisi: { birth: 861, death: 909, debut: 902 },  // 郑买嗣：902 灭蒙氏建大长和
    taifa_sevilla_abbad_i: { birth: 984, death: 1042, debut: 1023, kaoju: '推定' },  // 阿巴德一世：1023 据塞维利亚自立；生年约 984
    taifa_zaragoza_mutaman: { birth: 1039, death: 1085, kaoju: '推定' },  // 穆塔曼：生年约 1039，卒 1085（在位 1081–1085，卒于势力存续内）

};

/** 生年（未收录返回 null） */
export function getGeneralBirthYear(generalId: string | null | undefined): number | null {
    return generalId ? GENERAL_LIFE_YEARS[generalId]?.birth ?? null : null;
}

/** 卒年（未收录返回 null） */
export function getGeneralDeathYear(generalId: string | null | undefined): number | null {
    return generalId ? GENERAL_LIFE_YEARS[generalId]?.death ?? null : null;
}

/**
 * 由生年/卒年推登场年（**全项目唯一算法**，别处不许再写 `birth + 20`）：
 *   · 默认 = 生年 + 20（20 岁登场）；
 *   · **跳过不存在的公元 0 年**：生年恰为 -20 时，前 20 年 + 20 落在 0 年 → 顺延到公元 1 年；
 *   · 生年 + 20 晚于卒年（20 岁前卒）→ 以**卒年兜底**，保证至少有一年可登场。
 */
export function debutYearOf(birth: number, death: number): number {
    let y = birth + 20;
    if (birth < 0 && y >= 0) y += 1;   // 无 0 年：0 → 公元 1 年
    return Math.min(y, death);
}

/**
 * 由生年推百年模式消失年（🔴 [2026-10-18 主人定] 百年模式：登场百年 / 生年 + 120 消失，跳过不存在的公元 0 年）。
 */
export function centenarianYearOf(birth: number): number {
    let y = birth + 120;
    if (birth < 0 && y >= 0) y += 1;   // 无 0 年：0 → 公元 1 年
    return y;
}

/** 登场年（未收录返回 null）；条目里写了 `debut` 的例外以 `debut` 为准 */
export function getGeneralDebutYear(generalId: string | null | undefined): number | null {
    const y = generalId ? GENERAL_LIFE_YEARS[generalId] : undefined;
    if (!y) return generalId ? eventGeneralById.get(generalId)?.from ?? null : null;
    return y.debut ?? debutYearOf(y.birth, y.death);
}
