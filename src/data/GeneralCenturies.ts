/**
 * 武将成名世纪表（generalId → 世纪）。
 *
 * 用途：配合文化区构成「文化区 × 时代」二维支文化，决定军团编成。
 *
 * ── 标注口径（改这张表前必读，口径不一致数据就废了）──
 *  · 取**成名年代**：代表性战功 / 事迹所在世纪，**不取生年、不取卒年**。
 *    廉颇活八十余岁，按生年落前 4 世纪，按长平战役成名则是前 3 世纪 —— 取后者。
 *  · 公元前用**负数**：前 3 世纪 = -3，前 11 世纪 = -11。**没有 0 世纪**，0 表示「待标」。
 *  · 世纪边界：1–100 年 = 1 世纪；101–200 = 2 世纪；前 100–前 1 = 前 1 世纪。
 *  · 跨世纪成名：取战功密度最高的那个世纪；确实骑跨的在行尾注明。
 *  · **存疑宁可留 0，不要猜**。留 0 会被 era:audit 列出来单独复核，猜错了没人发现。
 *
 * 校验：node scripts/audit_general_centuries.cjs
 */
export const GENERAL_CENTURIES: Record<string, number> = {
    'buni_hanno': -3,  // 汉诺
    'manzheboyi_gitarja': 14,  // 吉塔尔贾
    'manzheboyi_mpu_nala': 14,  // 纳拉
    'seleisi_rhoemetalces_ii': 1,  // 罗伊梅塔尔克斯二世
    'yuchi_xiumoba': 1,  // 休莫霸
    'sengjialuo_valagamba': -2,  // 瓦拉甘巴
    'sengjialuo_sena_i': 9,  // 犀那一世
    'xiongren_ruga': 5,  // 鲁加
    'xiongren_octar': 5,  // 奥克塔尔
    'hussites_hynek_krusina': 15,  // 希内克·克鲁希纳
    'hussites_zelivsky': 15,  // 扬·热利夫斯基
    'hussites_capek': 15,  // 扬·恰佩克
    'aztec_ahuitzotl': 15,  // 阿维特索特
    'aztec_cuitlahuac': 16,  // 奎特拉瓦克
    'maya_kan_bahlam_ii': 7,  // 坎巴兰二世
    'manding_sakura': 13,  // 萨库拉
    'manding_mahmud_iv': 16,  // 马哈茂德四世
    'xike_lal_singh': 19,  // 拉尔·辛格
    'xike_tej_singh': 19,  // 特吉·辛格
    'gurjara_mahendrapala_i': 9,  // 摩醯因陀罗波罗一世
    'gurjara_rajyapala': 11,  // 罗阇耶波罗
    'gelujiya_giorgi_iv': 13,  // 吉奥尔吉四世
    'boluo_gopala': 8,  // 瞿波罗
    'boluo_mahipala_ii': 11,  // 摩醯波罗二世
    'boluo_ramapala': 11,  // 罗摩波罗
    'dongxu_mingyi_nyo': 16,  // 明吉瑜
    'ethiopia_iyasu_i': 18,  // 伊亚苏一世
    'cilicia_armenia_kostandin_i': 11,  // 科斯坦丁一世
    'cilicia_armenia_thoros_i': 12,  // 托罗斯一世
    'tamoyue_guaixara': 16,  // 瓜伊沙拉
    'tamoyue_pindobucu': 16,  // 平多布苏
    'tamoyue_paranapucu': 16,  // 帕拉纳普苏
    'mapuche_caupolican': 16,  // 考波利坎
    'mapuche_pelantaro': 16,  // 佩兰塔罗
    'muisca_nemequene': 16,  // 内梅克内
    'muisca_tisquesusa': 16,  // 蒂斯克苏萨
    'muisca_sagipa': 16,  // 萨吉帕
    // ── 2026-10-25 归位/新增势力补世纪 ──
    'luoma_diguo_leo_ix': 11,     // 利奥九世 · 教皇（1049–1054，奇维塔泰之战）
    'bfe2_rezin': -8,             // 利汛 · 亚兰（大马士革）王（前 8 世纪，前 732 亡）
    'bfe3_46': -1,                // 维钦托利 · 高卢联军首领（前 82–前 46）
    'mozambique_ataide': 17,  // 阿泰德 · putaoya · 莫桑比克（1607/08 守城退荷兰）
    'luanda_novais': 16,      // 诺瓦伊斯 · putaoya · 罗安达（1576 建城、1586 守御）
    'capetown_riebeeck': 17,  // 里贝克 · nidelan · 开普敦（1652 建城）

    'kilwa_suleiman': 12,  // 苏莱曼哈桑 · kilwa · 基尔瓦
    'mombasa_yusuf': 17,  // 优素福 · mombasa · 蒙巴萨
    'mogadishu_abubakr': 14,  // 阿布伯克尔 · mogadishu · 摩加迪沙
    'zuraid_yasir': 12,  // 亚西尔 · zuraid · 亚丁

    'xibanya_beilaerde': 19,  // 贝拉尔德 · xibanya · 马德里（1808 五月二日守蒙莱昂）
    'manding_musa': 14,  // 穆萨 · manding · 廷巴克图（1353 太守）
    'arakan_mingbin': 16,  // 明彬 · arakan · 妙乌
    'dusong_zhangru': 13,  // 张濡 · song · 独松关
    'xianxia_zhengcai': 17,  // 郑彩 · longwu · 仙霞关
    'tianjing_wangliang': 1,  // 王梁 · donghan · 天井关
    'zijing_hanqing': 15,  // 韩青 · ming_d · 紫荆关
    'ningwu_zhouyuji': 17,  // 周遇吉 · ming_d · 宁武关
    // 🔴 [2026-10-25 补、与 GeneralEra 同步] 明末 4 将原先没有成名世纪（era 被默认成城堡时代）
    'gen_qiu_luan': 16,  // 仇鸾 · ming_d · 大同（1550 庚戌之变率勤王军御俺答于北京）
    'gen_yang_hao': 17,  // 杨镐 · ming_d · 襄平/辽阳（1619 萨尔浒四路丧师）
    'gen_hong_chengchou': 17,  // 洪承畴 · ming_d · 宁远城（1641 松锦之战督师十三万）
    'gen_wang_qiaonian': 17,  // 汪乔年 · ming_d · 长安（1642 襄城之战殉国）
    'tang_guoyuanzhen': 8,  // 郭元振 · tang · 赤亭关
    'putaoya_afonso': 15,  // 阿方索 · putaoya · 布拉干萨
    'montereau_pressy': 15,  // 普雷西 · bogendigongguo · 蒙特罗
    'guyan_jiaolian': 17,  // 焦琏 · longwu · 古严关
    'yumen_suoban': 2,  // 索班 · donghan · 玉门关
    'yangguan_lixi': -2,  // 李息 · han_d · 阳关
    'wusheng_dongxian': 12,  // 董先 · song · 武胜关


    // ══════ STEPPE（103 人，已标 0）══════
    'ashide_ashidejieli': 7,                            // 阿史德颉利 · ashide · 黑沙城
    'ashina_ashinayandou': 6,                           // 阿史那燕都 · ashina · 金微山
    'baidi_baidizi': -6,                                 // 白狄子 · baidi · 集宁
    'bayegu_qulishi': 7,                                // 屈利失 · bayegu · 稽落山
    'borjigin_tuolei': 13,                               // 拖雷 · borjigin · 曲雕阿兰
    'bulat_beiduanchaer': 10,                            // 孛端察儿 · bulat · 石勒喀城
    'buriat_tumenjiergale': 18,                          // 吉尔嘎勒 · buriat · 赤塔
    'chahar_yantiemuer': 14,                             // 燕帖木儿 · chahar · 兴和城
    'chechen_chechenhanshuolei': 17,                     // 硕垒 · chechen · 巴彦图门
    'chenli_d_zuoxianwang': 14,                          // 张必先 · chenli_d · 姑衍山
    'cheshihou_angui': -1,                               // 安归 · cheshihou · 迪化城
    'choros_tuohuan': 15,                                // 脱欢 · choros · 和博克
    'chuyue_shatuonasu': 7,                             // 沙陀那速 · chuyue · 独山城
    'da_yuan_kuokuotiemuer': 14,                         // 扩廓帖木儿 · da_yuan · 应昌
    'dada_ming_dayanhan': 15,                            // 巴图蒙克 · dada_ming · 河套
    'dingling_weilu': -1,                                // 卫律 · dingling · 贝加尔
    'donghu_tuiyin': 1,                                 // 推寅 · donghu · 巴彦乌拉
    'dongsheng_weishang': -2,                            // 魏尚 · dongsheng · 君子津
    'dongshengwei_wangyue': 15,                          // 王越 · dongshengwei · 增山
    'duolu_ashinahelu': 7,                              // 阿史那贺鲁 · duolu · 孛罗城
    'dzungar_galedanceling': 18,                         // 噶勒丹策凌 · dzungar · 塔城
    'gaoche_afuzhiluo': 5,                              // 阿伏至罗 · gaoche · 浚稽山
    'geluolu_chisipijia': 8,                            // 炽俟毗伽 · geluolu · 弓月城
    'gen_astrakhan_khan': 15,                            // 阿斯特拉 · fuerjia · 察里津
    'gen_batu': 13,                                      // 拔都 · jinzhang · 萨莱
    'gen_karasakal': 18,                                 // 卡拉萨卡尔 · bashekeer · 乌法
    'gen_onas_khan': 16,                                 // 欧拿斯 · nuogai · 萨马拉
    'gen_ulugh_muhammad': 15,                            // 兀鲁黑 · baojiaer · 喀山
    'heisha_d_houlihu': -2,                              // 呴犁湖 · heisha_d · 特尔门
    'hongirad_dexuechan': 12,                            // 德薛禅 · hongirad · 捕鱼儿海
    'huige_gulipeiluo': 8,                              // 骨力裴罗 · huige · 卜古罕城
    'porbazhyn_mouyu': 8,                               // 牟羽可汗 · porbazhyn_huihu · 博尔巴任
    'huihu_dunmohedagan': 8,                            // 顿莫贺达干 · huihu · 青岭牙帐
    'huite_amuersana': 18,                               // 阿睦尔撒纳 · huite · 额尔齐斯
    'huyan_peicen': 1,                                  // 呼衍蒲奴 · huyan · 淖毛湖
    'jalair_muhuali': 13,                                // 木华黎 · jalair · 巴拉斯城
    'juqu_d_juqumengxun': 5,                            // 沮渠蒙逊 · juqu_d · 表氏
    'kaerka_abadaihan': 16,                              // 阿巴岱 · kaerka · 推河城
    'kazakh_hasimu': 16,                                 // 哈斯木 · kazakh · 亚西
    'kelie_zhaheganbu': 13,                              // 札合敢不 · kelie · 都尉溷河
    'kereyid_wanghan': 12,                               // 脱斡霖 · kereyid · 汪吉河
    'kiyad_yesugai': 12,                                 // 也速该 · kiyad · 不儿罕山
    'kumo_xiwanghuilibao': 12,                           // 回离保 · kumo · 马盂山
    'kumoxi_ahuihui': 8,                                // 阿会毁 · kumoxi · 饶乐水
    'liao_d_yelvabaoji': 10,                             // 耶律阿保机 · liao_d · 临潢府
    'lushui_dongzhuo': 2,                               // 董卓 · lushui · 媪围
    'manghuti_weidaer': 13,                              // 畏答儿 · manghuti · 乌利洪
    'mangshi_mangshiwang': 11,                           // 恰格里 · mangshi · 曼格什拉克
    'menggu_d_chengjisihan': 13,                         // 成吉思汗 · menggu_d · 哈拉和林
    'mengwu_hebulehan': 12,                              // 合不勒 · mengwu · 狼居胥山
    'merkit_boyan': 14,                                  // 伯颜 · merkit · 买卖城
    'murong_murongke': 4,                               // 慕容恪 · murong · 棘城
    'naiman_taiyanghan': 13,                             // 塔阳 · naiman · 福海
    'nuoyan_d_sanyinnuoyan': 17,                         // 三音诺颜 · nuoyan_d · 赛音山达
    'ogodei_chuoermahan': 13,                            // 绰儿马罕 · ogodei · 也迷里
    'oirat_ming_gaerdan': 17,                            // 噶尔丹 · oirat_ming · 科布多
    'ongut_alawusi': 13,                                 // 阿剌兀思 · ongut · 净州塞
    'pugu_ashinaguduolu': 7,                            // 骨咄禄 · pugu · 燕然山
    'qidan_shulvping': 10,                               // 述律平 · qidan · 木叶山
    'qincha_baqiman': 13,                                // 巴奇曼 · qincha · 萨拉托夫
    'quanrong_yiquhai': -4,                              // 义渠骇 · quanrong · 威戎
    'rouran_shelun': 5,                                 // 社仑 · rouran · 赛尔乌苏
    'salai_salaiwang': 14,                               // 埃迪古 · salai · 萨莱楚克
    'shatuo_likeyong': 9,                               // 李克用 · shatuo · 光禄城
    'shiwei_saihou': 7,                                 // 塞呴 · shiwei · 俱轮泊
    'sunite_sousai': 17,                                 // 叟塞 · sunite · 赛汉塔拉
    'tatar_mieguzhen': 12,                               // 蔑古真 · tatar · 额布都格
    'tiele_qibiheli': 7,                                // 契苾何力 · tiele · 瀚海
    'tuerhute_wobaxi': 18,                               // 渥巴锡 · tuerhute · 鹰娑川
    'tujue_ashinatumen': 6,                             // 阿史那土门 · tujue · 于都斤山
    'tumed_andahan': 16,                                 // 俺答 · tumed · 归化城
    'tumengken_tumengken': 16,                           // 图蒙肯 · tumengken · 拜达里克
    'tuoming_tuomin': 19,                                // 妥明 · tuoming · 达坂城
    'tushetu_tuxietuhan': 17,                            // 衮布 · tushetu · 库伦
    'tuva_qinggunzabu': 18,                              // 青滚杂卜 · tuva · 唐努
    'wala_mahamu': 15,
    'wala_yexian': 15,                                   // 也先 · wala · 博尔巴任
    'oirat_ming_boyan': 15,  // 伯颜帖木儿
    'wugu_d_tugelile': 11,                               // 图格里勒 · wugu_d · 毡的
    'wuhuan_tadun': 3,                                  // 蹋顿 · wuhuan · 白狼山
    'wuhuan_qiuliju': 2,                                  // 丘力居 · wuhuan · 张纯之乱
    'wuhuan_louban': 3,                                  // 楼班 · wuhuan · 白狼山
    'wuli_d_celeng': 18,                                 // 策棱 · wuli_d · 扎布汗
    'wuliangha_subutai': 13,                             // 速不台 · wuliangha · 薛灵哥
    'wulianghai_chelingwubashen': 18,                    // 车凌乌巴什 · wulianghai · 布尔根
    'wuxi_shamoke': 3,                                  // 沙摩柯 · wuxi · 八面山
    'wuzhou_limu': -3,                                   // 李牧 · wuzhou · 善无
    'wuzhumuqin_duoerji': 17,                            // 多尔济 · wuzhumuqin · 乌里雅斯太
    'xiajiasi_are': 9,                                  // 阿热 · xiajiasi · 乌布萨泊
    'xianhai_shamalike': 11,                             // 沙马利克 · xianhai · 养吉干
    'xibo_d_tubote': 18,                                 // 图伯特 · xibo_d · 固尔札
    'xiemian_xiemianwang': 7,                           // 齐贝尔 · xiemian · 谢缅杰尔
    'xierhe_saerjue': 10,                                // 塞尔柱 · xierhe · 哲德
    'xijue_ganyanshou': -1,                              // 郅支 · xijue · 郅支城
    'xiliao_yelvdashi': 12,                              // 耶律大石 · xiliao · 碎叶
    'xingan_hailancha': 18,                              // 海兰察 · xingan · 哈拉盖图
    'xiongnu_maodun': -3,                                // 冒顿 · xiongnu · 头曼城
    'xueyantuo_yinan': 7,                               // 夷男 · xueyantuo · 燕然勒石
    'yaoluoge_yaoluogepusa': 7,                         // 药罗葛菩萨 · yaoluoge · 娑陵
    'yel_yelvxiuge': 10,                                 // 耶律休哥 · yel · 降圣
    'yidier_yidiewang': 10,                              // 约瑟夫 · yidier · 伊蒂尔
    'yuan_d_hubilie': 13,                                // 忽必烈 · yuan_d · 上都
    'yuezhi_xihou': 10,                                  // 黄头 · yuezhi · 删丹
    'yujiulu_yujiulv': 5,                               // 郁久闾大檀 · yujiulu · 弱水畔
    'zhadalan_zhamuhe': 12,                              // 札木合 · zhadalan · 阔亦田
    'zhasaketu_zhasakesubadi': 17,                       // 素巴第 · zhasaketu · 乌城
    'zhuerqi_sachabieqi': 12,                            // 撒察别乞 · zhuerqi · 温都尔汗
    'zubu_mogusi': 11,                                   // 磨古斯 · zubu · 特尔浑

    // ══════ CENTRAL（86 人，已标 0）══════
    'baibo_guotai': 2,                                  // 郭太 · baibo · 白波谷
    'bailian_wangconger': 18,                            // 王聪儿 · bailian · 武当
    'beidi_yaochang': 4,                                // 姚苌 · beidi · 萧关
    'bozhou_d_yujin': 2,                                // 于禁 · bozhou_d · 聊城
    'cai_lishuo': 4,                                    // 石勒 · cai · 新蔡
    'cao_d_caocao': 3,                                  // 曹操 · cao_d · 谯县
    'chanzhou_chairong': 10,                             // 柴荣 · chanzhou · 濮阳
    'chimei_fanchong': 1,                               // 樊崇 · chimei · 莒城
    'dang_d_zhuwen': 10,                                 // 朱温 · dang_d · 虞城
    'dashun_lizicheng': 17,                              // 李自成 · dashun · 子午谷
    'daxi_ming_zhangxianzhong': 17,                      // 张献忠 · daxi_ming · 涪城
    'dixiang_wangmang': 1,                              // 王莽 · dixiang · 宛城
    'dongxian_sunbin': -4,                               // 孙膑 · dongxian · 郯城
    'fengzhou_wujie': 12,                                // 吴玠 · fengzhou · 大散关
    'guide_d_xiaohe': -3,                                // 萧何 · guide_d · 永城
    'han_baoyuan': -3,                                   // 暴鸢 · han · 新郑
    'caoren': 3,                                         // 曹仁 · wei · 宛城
    'han_d_liubang': -3,                                 // 刘邦 · han_d · 南郑
    'hao_d_weirui': 6,                                  // 韦睿 · hao_d · 钟离
    'hongnong_jun_yangsu': 6,                           // 杨素 · hongnong_jun · 函谷关
    'huai_zhuyuanzhang': 14,                             // 朱元璋 · huai · 盱眙
    'huaiyang_zhouyafu': -2,                             // 周亚夫 · huaiyang · 宛丘
    'jiaodong_tiandan': -3,                              // 田单 · jiaodong · 即墨
    'jibei_wangkuang': 2,                               // 王匡 · jibei · 奉高
    'jin_xianzhen': -7,                                  // 先轸 · jin · 曲沃
    'jin_xike': -7,  // 郤克
    'jinan_tiexuan': 14,                                 // 铁铉 · jinan · 历下
    'jianwen_xuhuizu': 14,  // 徐辉祖
    'jingzhou_gs_huangfusong': 2,                       // 皇甫嵩 · jingzhou_gs · 安定
    'jiyuan_huluguang': 6,                              // 斛律光 · gaoqi_d · 晋阳
    'kong_d_caogui': -7,                                 // 曹刿 · kong_d · 曲阜
    'lai_wangshifan': 10,                                // 王师范 · lai · 青石关
    'li_lx_d_liguang': -2,                               // 李广 · li_lx_d · 襄武
    'li_s_mayuan': 1,                                   // 马援 · li_s · 海门
    'liang_d_zhangxun': 8,                              // 张巡 · liang_d · 商丘
    'liguo_zhaoshe': -3,                                 // 赵奢 · liguo · 阏与
    'lingwu_guoziyi': 8,                                // 郭子仪 · xinping · 新平
    'long2_weixiaokuan': 6,                             // 韦孝宽 · long2 · 汧源
    'lulin_liuxiu': 1,                                  // 刘秀 · lulin · 昆阳
    'luming_luxiangsheng': 17,                           // 卢象升 · luming · 大名
    'mengcheng_d_gaoqiong': 11,                          // 高琼 · mengcheng_d · 蒙城
    'mi_mizhu': 2,                                      // 麋竺 · mi · 朐城
    'mushi_muchong': 5,                                 // 公孙五楼 · mushi · 大岘关
    'pingnan_muying': 14,                                // 沐英 · pingnan · 腾越城
    'pizhou_lvbu': 2,                                   // 吕布 · pizhou · 下邳
    'qi_simarangju': -6,                                 // 司马穰苴 · qi · 临淄
    'qianzhou_lisheng': 8,                              // 李晟 · qianzhou · 奉天
    'qin_simacuo': -4,                                   // 司马错 · qin · 天水
    'qing_quduan': 12,                                   // 曲端 · qing · 合水
    'ranwei_d_ranmin': 4,                               // 冉闵 · ranwei_d · 巨鹿
    'ruo_wangjian': -3,                                  // 王翦 · ruo · 武关
    'ruzhou_sunjian': 2,                                // 孙坚 · ruzhou · 广成关
    'shang_fuhao': -13,                                   // 妇好 · shang · 安阳
    'shangzhou_shangyang': -4,                           // 商鞅 · shangzhou · 商邑
    'shen_shenbo': -9,                                   // 申伯 · shen · 安康
    'sima_d_simayi': 3,                                 // 司马懿 · sima_d · 获嘉
    'sizhou_hanshizhong': 12,                            // 韩世忠 · sizhou · 淮安
    'song_zhaokuangyin': 10,                             // 赵匡胤 · song · 开封
    'sunqin_sunchuanting': 17,                           // 孙传庭 · sunqin · 潼关
    'suzhou_d_shikefa': 17,                              // 史可法 · suzhou_d · 符离
    'tang_lishimin': 7,                                 // 李世民 · tang · 长安
    'tianxiong_tianchengsi': 8,                         // 田承嗣 · tianxiong · 大名
    'tongma_taishici': 2,                               // 太史慈 · tongma · 黔陬
    'tongzhou_liuzhiyuan': 10,                           // 刘知远 · tongzhou · 长宁
    'wang_d_liuyu': 5,                                  // 刘裕 · wang_d · 琅琊
    'wazhai_zhanghan': -3,                               // 章邯 · wazhai · 定陶
    'wei_wuqi': -4,                                      // 吴起 · wei · 安邑
    'wudu_dengai': 3,                                   // 邓艾 · wudu · 武都
    'wuzhou_d_wuzetian': 7,                             // 武则天 · wuzhou_d · 洛阳
    'xiao_d_xiaoyan': 6,                                // 萧衍 · xiao_d · 氶城
    'xiayang_d_dengyu': 1,                              // 邓禹 · xiayang_d · 龙门
    'xichu_xiangyu': -3,                                 // 项羽 · xichu · 彭城
    'xin_baiqi': -3,                                     // 白起 · xin · 长子
    'xiongding_murongyong': 4,                          // 慕容永 · xiongding · 天井关
    'yangguan_lihao': 5,                                // 李暠 · yangguan · 阳关
    'yangshao_zhoubo': -2,                               // 周勃 · yangshao · 渑池
    'yansui_wangwei': 16,                                // 王威 · yansui · 榆林
    'yao_liuyuan': 4,                                   // 刘渊 · yao · 临汾
    'yaozhou_limaozhen': 9,                             // 李茂贞 · yaozhou · 金锁关
    'yeli_yeliwangrong': 11,                             // 野利旺荣 · yeli · 克夷门
    'yin_dixin': -11,                                     // 子受 · yin · 朝歌
    'yingzhou_d_liuqi': 12,                              // 刘锜 · yingzhou_d · 顺昌
    'yuan_cj_d_lishuo': 9,                              // 李愬 · yuan_cj_d · 悬瓠
    'yun_wuli': -6,                                      // 吾离 · yun · 陆浑关
    'yuzhou_zuti': 4,                                   // 祖逖 · yuzhou · 雍丘
    'zhao_lianpo': -3,                                   // 廉颇 · zhao · 邯郸
    'zhengzhou_chenqingzhi': 6,                         // 陈庆之 · zhengzhou · 虎牢关
    'zhong_xiexuan': 4,                                 // 谢玄 · zhong · 寿春
    'zhou_jifa': -11,                                     // 姬发 · zhou · 岐山

    // ══════ TIBET（67 人，已标 0）══════
    'ali_gandancaiwang': 17,                             // 甘丹才旺 · ali · 噶大克
    'bailan_pabala': 15,                                 // 帕巴拉 · bailan · 察木多
    'bailang_tangzeng': 6,                              // 唐缯 · bailang · 阿墩子
    'daca_dacajilong': 18,                               // 达擦济咙 · daca · 八宿宗
    'dafeichuan_nuohebo': 7,                            // 诺曷钵 · dafeichuan · 大非川
    'dalung_sangjiwen': 13,                              // 桑吉温 · dalung · 类乌齐
    // 'dong_nangqianjiabo': 12,   // 🔴 [2026-11-09 主人令「没名字的武将删除」] 无本名（＝囊谦王称号）已删
    'dulan_dashibatuer': 18,                             // 达什巴图尔 · dulan · 台吉乃尔
    'duomi_lunkongre': 9,                               // 论恐热 · duomi · 白海堡
    'faqiang_niechizanpu': -2,                           // 聂赤 · faqiang · 萨噶
    'fuguo_yizeng': 6,                                  // 宜缯 · fuguo · 芒康宗
    'galangdiba_wangqindundui': 18,                      // 旺钦顿堆 · galangdiba · 噶朗宗
    'ganden_zongkaba': 15,                               // 宗喀巴 · ganden · 黑河宗
    'gandenpozhang_dibasangjiejiacuo': 17,               // 桑结嘉措 · gandenpozhang · 扎敦宗
    'gaoliang_geshuhan': 8,                             // 哥舒翰 · gaoliang · 潘城
    'gar_kham_dengbazeren': 18,                          // 登巴泽仁 · gar_kham · 德格
    'gar_lunqinling': 7,                                // 论钦陵 · gar · 萨毗城
    'gaxa_zhashi': 18,                                   // 扎什端珠布 · gaxa · 卓木
    'gling_lingesar': 11,                                // 格萨尔 · gling · 结古宗
    'golog_wandezhaxi': 18,                              // 完德扎西 · golog · 牛鼻子梁
    'gongbu_gongbumangbuzhi': 8,                        // 工布莽布支 · gongbu · 太昭
    'gongtang_gongtangcang': 18,                         // 贡唐仓 · gongtang · 吉麦
    'guangwu_xinwuxian': -1,                             // 辛武贤 · guangwu · 令居
    'guge_chizhaxichabade': 11,                          // 扎西查巴 · guge · 札布让
    'gurkha_baduersaye': 18,                             // 巴都尔萨野 · gurkha · 加德满都
    'heyuan_d_heichichangzhi': 7,                       // 黑齿常之 · heyuan_d · 花石峡
    'hor_chisang': 17,                                   // 赤桑 · hor · 索宗
    'humi_zhentan': 8,                                  // 真檀 · humi · 昏度多
    'jiantang_sangjiejia': 17,                           // 桑杰嘉措 · jiantang · 独克宗
    'jiashi_wangxuance': 7,                             // 王玄策 · jiashi · 喀吉尔
    'jinchuan_g_shaluoben': 18,                          // 莎罗奔 · jinchuan_g · 勒乌围
    'kalun_dexinga': 19,                                 // 德兴阿 · kalun · 尕斯淖尔
    'kangba_suonuomugunbu': 18,                          // 索诺木衮布 · kangba · 理塘宗
    'karmapa_queyingduoji': 17,                          // 却英多吉 · karmapa · 楚布寺
    'keliya_fuduxin': 7,                                // 伏阇信 · keliya · 阿什库尔
    'khon_basiba': 13,                                   // 八思巴 · khon · 萨迦
    'khoshut_gushihan': 17,                              // 图鲁拜琥 · khoshut · 当雄
    'khoshut_ochirtu': 17,  // 鄂齐尔图
    'khyungpo_qiongbobangse': 7,                        // 琼波邦色 · khyungpo · 丁青宗
    'kongsa_kongsayiduo': 18,                            // 孔萨益多 · kongsa · 甘孜
    'ladakh_senggelangjie': 17,                          // 僧格朗杰 · ladakh · 列城
    'lang_clan_jiangqujianzan': 14,                      // 绛曲坚赞 · lang_clan · 匹播
    'lopi_abo': 18,                                      // 阿波 · lopi · 墨脱
    'monpa_meire': 17,                                   // 洛珠嘉措 · monpa · 错那
    'nandou_sushili': 8,                                // 苏失利 · nandou · 孽多
    'nanjie_nanjiewangqiu': 17,                          // 南杰旺秋 · nanjie · 日土宗
    'niang_suonanjiabo': 15,                             // 索南加波 · niang · 觉木宗
    'nvguo_mojie': 8,                                   // 末羯 · nvguo · 玛旁雍错
    'pazhu_redangunsangpa': 15,                          // 热丹衮桑帕 · pazhu · 江孜
    'qifu_d_qifuchipan': 5,                             // 乞伏炽磐 · qifu_d · 枹罕
    'qinghai_yuezhongqi': 18,                            // 岳钟琪 · qinghai · 噶斯口
    'shanzhou_wangzhongsi': 8,                          // 王忠嗣 · shanzhou · 乐都
    'shaodang_mitang': 1,                               // 迷唐 · shaodang · 玛曲
    'song2_houjunji': 7,                                // 侯君集 · song2 · 嘉诚
    'spurgyal_dariniansai': 6,                          // 达日年塞 · spurgyal · 甲玛赤康
    'tsangpa_pengcuonanjie': 17,                         // 彭措南杰 · tsangpa · 桑珠孜
    'tubo_songzanganbu': 7,                             // 松赞干布 · tubo · 逻些
    'tufa_d_tufanutan': 5,                              // 秃发傉檀 · tufa_d · 青唐城
    'tuyu_d_kualv': 6,                                  // 夸吕 · tuyu_d · 浇河
    'xiadun_xiazhongawanglangjie': 17,                   // 阿旺朗杰 · xiadun · 廷布
    'xiangxiong_limixia_x': 7,                          // 李迷夏 · xiangxiong · 穹窿银
    'xianlingqiang_dianling': 2,                        // 滇零 · xianlingqiang · 允吾
    'xiaobolu_meijinmang': 8,                           // 没谨忙 · xiaobolu · 菩提城
    'xihai_d_fulianchou': 6,                            // 伏连筹 · xihai_d · 伏俟城
    'xihai_d_shuluogan': 5,  // 树洛干
    'xihai_d_fuyun': 7,                            // 伏允 · xihai_d · 伏俟城
    'xining_yangyingju': 18,                             // 杨应琚 · xining · 马海台
    'xiutu_jinridi': -1,                                 // 金日磾 · xiutu · 大斗拔谷
    'yangtong_chisongdezan': 8,                         // 赤松德赞 · yangtong · 龙木错

    // ══════ JIANGNAN（63 人，已标 0）══════
    'changshaguo_xinqiji': 12,                           // 辛弃疾 · changshaguo · 长沙
    'chizhou_changyuchun': 14,                           // 常遇春 · chizhou · 大通
    'chu_d_lukang': 2,                                  // 陆康 · chu_d · 潜山
    'chu_guanyu': 3,                                    // 关羽 · chu · 江陵
    'chunshen_huangxie': -3,                             // 黄歇 · chunshen · 上海
    'chuzhou_d_huangfuhui': 10,                          // 皇甫晖 · chuzhou_d · 清流关
    'danyang_huanwen': 4,                               // 桓温 · danyang · 姑孰
    'dayu_wangshouren': 16,                              // 王守仁 · dayu · 南康
    'fang_guozhen_fangguozhen': 16,                      // 卢镗 · fang_guozhen · 宁波
    'fangla_fangla': 12,                                 // 方腊 · fangla · 帮源洞
    'fu2_zhoudi': 6,                                    // 周迪 · fu2 · 临川
    'gumie_liuyu': 17,                                   // 李之芳 · gumie · 信安
    'heng_hetengjiao': 17,                               // 何腾蛟 · heng · 临烝
    'hongzhou_zhuwenzheng': 14,                          // 朱文正 · hongzhou · 豫章
    'hu_d_husansheng': 15,                               // 吴允诚 · hu_d · 白峤
    'huang_d_sunshuao': 3,                              // 贾逵 · huang_d · 弋阳
    'huangwang_huangchao': 9,                           // 黄巢 · huangwang · 仙霞关
    'jiang_s_huanggai': 3,                              // 黄盖 · jiang_s · 泉陵
    'jinling_tandaoji': 5,                              // 檀道济 · jinling · 金陵
    'jiujiang_zhouyu': 3,                               // 周瑜 · jiujiang · 柴桑
    'kejia_wentianxiang': 13,                            // 黄凤 · kejia · 黄连
    'li_bian': 10,                                       // 李昪 · taizhou · 海陵
    'linshihong_linshihong': 7,                         // 林士弘 · linshihong · 鄱阳
    'liu_yingbu': -3,                                    // 英布 · liu · 六安
    'lu_zhangliao': 3,                                  // 张辽 · lu · 合肥
    'lujian_zhanghuangyan': 17,                          // 张煌言 · lujian · 金华
    'mi_chu_xionglv': -6,                                // 熊旅 · mi_chu · 云梦
    'min_wangshenzhi': 10,                               // 王审知 · min · 冶城
    'ming_zheng_zhengchenggong': 17,                     // 郑成功 · ming_zheng · 承天
    'ouyang_ouyangwei': 6,                              // 欧阳頠 · ouyang · 庐陵
    'ouyue_zouyao': -2,                                  // 驺摇 · ouyue · 临海
    'qi_d_qijiguang': 16,                                // 戚继光 · qi_d · 横屿
    'qian_d_yudayou': 16,                                // 俞大猷 · qian_d · 嘉兴
    'qiufu_qiufu': 9,                                   // 裘甫 · qiufu · 剡城
    'quanzhou_liucongxiao': 10,                          // 留从效 · quanzhou · 刺桐
    'ruochu_doulian': -8,                                // 鬬廉 · ruochu · 竟陵
    'shanyue_sunce': 2,                                 // 孙策 · shanyue · 宛陵城
    'shaozhou_d_mayin': 10,                              // 马殷 · shaozhou_d · 邵州
    'she_ethnic_leiwanxing': 7,                         // 雷万兴 · she_ethnic · 敕木山（唐·畲族抗唐首领）
    'shenshi_wentianxiang': 13,                           // 文天祥 · shenshi · 独松关
    'shuntian_linshuangwen': 18,                         // 林爽文 · shuntian · 彰化
    'sui_yangjian': 6,                                  // 杨坚 · sui · 汉东
    'sunwu_d_sunquan': 3,                               // 孙权 · sunwu_d · 武昌
    'taiping_shidakai': 19,                              // 石达开 · taiping · 金田村
    'tingzhou_d_chenmin': 12,                            // 陈敏 · tingzhou_d · 瑞金
    'wan_liuyuan': 12,                                   // 刘源 · wan · 皖口
    'wang_s_wanghua': 7,                                // 汪华 · wang_s · 黟城
    'wenzhou_zhangcong': 14,                             // 方国珍 · wenzhou · 永嘉
    'wu_sunwu': -6,                                      // 孙武 · wu · 姑苏
    'wuwu_d_lvmeng': 3,                                 // 吕蒙 · wuwu_d · 濡须口
    'wuyue_qianliu': 10,                                 // 钱镠 · wuyue · 杭州
    'xiangzhou_lvwenhuan': 13,                           // 吕文焕 · xiangzhou · 襄阳
    'xie_xiefangde': 13,                                 // 谢枋得 · xie_cj_d · 葛溪
    'xushouhui_zhaopusheng': 14,                         // 赵普胜 · xushouhui · 蕲春
    'yang_zhou_yangxingmi': 9,                          // 杨行密 · yang_zhou · 广陵
    'yezongliu_yezongliu': 15,                           // 叶宗留 · yezongliu · 丽水
    'ying_caojingzong': 6,                              // 曹景宗 · ying · 郊郢
    'yiyang_d_mengzongzheng': 13,                        // 孟宗政 · yiyang_d · 武胜关
    'yue_d_lusu': 3,                                    // 鲁肃 · yue_d · 巴陵
    'yue_goujian': -5,                                   // 勾践 · yue · 会稽
    'chuguo_qujian': -6,   // 屈建 · chuguo
    'chuguo_qushen': -6,   // 屈申 · chuguo
    'chuguo_yuanqijiang': -6,   // 薳启疆 · chuguo
    'chuguo_yuanba': -6,   // 薳罢 · chuguo
    'chuguo_yanggai': -6,   // 阳匄 · chuguo
    'chuguo_yuanyue': -6,   // 薳越 · chuguo
    'chuguo_yuanyan': -6,   // 薳延 · chuguo
    'wu_wuwangliao': -6,   // 吴王僚 · wu
    'bfe_cb_wu_1': -6,   // 阖闾 · wu
    'bfe2_zi_chang': -6,   // 囊瓦，前506年柏举之战
    'wu_fuchai': -5,   // 夫差，前494年夫椒之战
    'jin_zhiyao': -5,   // 知瑶
    'zhao_shi_zhaoxiangzi': -5,   // 赵襄子
    'qin_wujiang': -5,   // 秦国武将
    'wei_leyang': -5,   // 乐羊
    'zhongshan_wujiang': -5,   // 中山国武将
    'jiangqi_tianbu': -5,   // 田布
    'chuguo_chuhuaiwangxionghuai': -3,   // 熊槐
    'qi_wujiang': -4,   // 田齐武将
    'bfe_cb_wei_1': -3,   // 公孙喜
    'han_hanju': -4,  // 韩举
    'qi_hannie': -3,   // 韩聂
    'song_guo_songwangyan': -3,   // 宋王偃
    'bfe3_7': -3,   // 胡阳
    'bfe3_9': -3,   // 王龁
    'qin_mengao': -3,   // 蒙骜
    'zhao_zhaosheng': -3,   // 赵胜
    'qin_teng': -3,   // 腾
    'qin_wangben': -3,   // 王贲
    'bfe3_13': -3,   // 项燕
    'bfe3_14': -3,   // 屠睢
    'bfe3_16': -3,   // 桀骏
    'zhangchu_zhanghe': -3,   // 张贺
    'wei_jiu_weijiu': -3,   // 魏咎
    'xiongnu_wujiang': -3,   // 匈奴武将
    'chuguo_qugai': -4,   // 屈匄
    'qin_weizhang': -4,   // 魏章
    'chuguo_wujiang': -4,   // 楚国武将
    'qin_ganmao': -4,   // 甘茂
    'han_wujiang': -4,   // 韩国武将
    'yue_wuqiang': -4,   // 无强
    'chuguo_tangmei': -4,   // 唐昧
    'chuguo_chuweiwang': -4,   // 楚威王
    'qi_shenfu': -4,   // 申缚
    'qin_gongsunyan': -4,   // 公孙衍
    'qi_kuangzhang': -4,   // 匡章
    'yan_wujiang': -4,   // 燕国武将
    'bfe3_2': -4,   // 芦子霸王
    'zhao_shi_kongqing': -5,   // 孔青
    'bfe2_pang_juan': -4,   // 庞涓
    'wu_fugai': -6,   // 夫概
    'wu_xucheng': -5,   // 徐承
    'qin_zipu': -6,   // 子蒲
    'jiangqi_wujiang': -5,   // 姜齐武将
    'wu_taiziyou': -5,   // 太子友 · wu
    'wu_wujiang': -6,   // 吴国武将 · wu
    'qing_shi_qingfeng': -6,   // 庆封 · wu
    'xu_guo_zhangyu': -6,   // 章禹 · xu_guo
    'bfe_cb_qi_1': -5,   // 国书 · jiangqi
    'zaoyang_d_menggong': 13,                            // 孟珙 · zaoyang_d · 枣阳
    'zhangshicheng_zhangshicheng': 14,                   // 张士诚 · zhangshicheng · 延陵
    'zizhou_wangjian': 10,                               // 王建 · zizhou · 梓州

    // ══════ LINGNAN（62 人，已标 0）══════
    'basha_d_daogengmeng': 18,                           // 刀更孟 · basha_d · 上丁
    'buyi_d_weichaoyuan': 18,                            // 韦朝元 · buyi_d · 罗博
    'cen_d_cenmeng': 16,                                 // 岑猛 · cen_d · 凌云
    'champa_zhipenge': 14,                               // 制蓬峨 · champa · 美山
    'champa_fanwen': 4,  // 范文
    'chaozhou_d_mafa': 13,                               // 马发 · chaozhou_d · 海阳
    'chen_chenbaxian': 6,                               // 陈霸先 · chen · 清远
    'chen2_zhaofan': 3,                                 // 赵范 · chen2 · 桂阳
    'chendiaoyan_chendiaoyan': 13,                       // 陈吊眼 · chendiaoyan · 龙溪
    'dacheng_chenkai': 19,                               // 陈开 · dacheng · 政和
    'daozhou_yangzaixing': 12,                           // 杨再兴 · daozhou · 麦岭关
    'dayue_chenguojun': 13,                              // 陈国峻 · dayue · 昇龙
    'dengmaoqi_dengmaoqi': 15,                           // 邓茂七 · dengmaoqi · 沙戍堡
    'duanzhou_d_caojin': 11,                             // 曹觐 · duanzhou_d · 肇庆
    'funan_fanman': 3,                                  // 范蔓 · funan · 毗耶陀
    'geng_gengjingzhong': 17,                            // 耿精忠 · geng · 延平
    'gouding_wubo': -1,                                  // 毋波 · gouding · 广南
    'guangping_ruanwenzhang': 18,                        // 阮文张 · guangping · 洞海城
    'guangxin_shixie': 2,                               // 士燮 · guangxin · 苍梧
    'guangzhou_liuyin': 10,                              // 刘隐 · guangzhou · 番禺
    'guizhou_lidingguo': 17,                             // 李定国 · guizhou · 古严关
    'jing_dingbuling': 10,                               // 丁部领 · jing · 华闾
    'jingjiang_qushisi': 17,                             // 瞿式耜 · jingjiang · 永安
    'ketagalan_huangqingyun': 17,                        // 黄青云 · ketagalan · 艋舺
    'lancang_faang': 14,                                 // 法昂 · lancang · 琅勃拉邦
    'leizhou_limao': 7,                                 // 李茂 · leizhou · 海康
    'leloi': 15,                                         // 黎利 · leloi · 蓝山
    'linyi_fanyangmai': 5,                              // 范阳迈 · linyi · 象林
    'liren_funanshe': 16,                                // 符南蛇 · liren · 珠崖
    'liuzhou_shenxiyi': 16,                              // 沈希仪 · liuzhou · 潭中
    'longwu_huangdaozhou': 17,                           // 黄道周 · longwu · 建宁
    'luodian_shexiang': 14,                              // 奢香 · luodian · 大方城
    'luoping_zhangshijie': 13,                           // 张世杰 · luoping · 厓山
    'luoyue_zhengce': 1,                                // 征侧 · luoyue · 花山
    'miao_amishi': 15,                                   // 阿迷氏 · miao · 可乐城
    'miao_qing_yangwanzhe': 14,                          // 杨完者 · miao_qing · 且兰城
    'minyue_wuzhu': -2,                                  // 无诸 · minyue · 崇安
    'monong_anong': 11,                                  // 阿侬 · monong · 邦敦
    'nanyue_zhaotuo': -3,                                // 赵佗 · nanyue · 龙川
    'nguyen_guangnan_ruanfuying': 18,                    // 阮福映 · nguyen_guangnan · 富春
    'nong2_nongzhigao': 11,                              // 侬智高 · nong2 · 广源
    'nongzhigao_huangshimi': 11,                         // 黄师宓 · nongzhigao · 晋兴
    'paiwan_alugu': 19,                                  // 阿禄古 · paiwan · 牡丹社
    'paiyao_huangguasi': 18,                             // 黄瓜四 · paiyao · 阳山关
    'panyao_pandaxiao': 14,                               // 盘大孝 · panyao · 临贺
    'qian_songjingyang': 10,                             // 宋景阳 · qian · 顺元
    'ryukyu_shangbazhi': 15,                             // 尚巴志 · ryukyu · 首里
    'shaozhou_zhangzhensun': 13,                         // 张镇孙 · shaozhou · 韶关
    'shengmiao_baoli': 18,                               // 包利 · shengmiao · 甲定
    'shixing_houandou': 6,                              // 侯安都 · shixing · 横浦关
    'shuizhen_qudaren': 16,                              // 区大任 · shuizhen · 三菩
    'shuizu_panxinjian': 19,                             // 潘新简 · shuizu · 三都
    'tian_sizhou_tianyougong': 12,                       // 田祐恭 · tian_sizhou · 㵲溪
    'xian_d_xianfuren': 6,                              // 冼英 · xian_d · 高凉
    'xinggu_cuanxi': 3,                                 // 爨习 · xinggu · 罗雄
    'xinjiang_maji': 13,                                 // 马塈 · xinjiang · 始安
    'xiou_yixusong': -3,                                 // 译吁宋 · xiou · 布山
    'yelang_duotong': -2,                                // 多同 · yelang · 普定
    'yingzhou_liuyan': 10,                               // 刘龑 · yingzhou · 湟溪关
    'zangke_xielongyu': 7,                              // 谢龙羽 · zangke · 胜境关
    'zhancheng_zhimin': 13,                              // 制旻 · zhancheng · 阇槃
    'zhuang_d_washifuren': 16,                           // 瓦氏 · zhuang_d · 田阳

    // ══════ CENTRAL_ASIA（49 人，已标 0）══════
    'aba_shapuer': 3,                                   // 沙普尔 · aba · 尼沙布尔
    'ailan_shuteluke': -12,                               // 舒特鲁克 · ailan · 苏萨
    'an_xibanni': 16,                                    // 昔班尼 · an · 布哈拉
    'ansxi_aershake': -3,                                // 阿尔沙克 · ansxi · 尼萨
    'anushidgin_yile': 12,                               // 伊勒 · anushidgin · 希瓦
    'aqimeinide_daliushi': -6,
    'daliushi_iii': -4,                           // 大流士 · aqimeinide · 波斯波利斯
    'aqimeinide_aertabazanuosi': -4,
  'kapaduoxiya_sabiktas': -4,
  'maermajika_paraetos': -4,                      // 帕拉伊托斯 · maermajika · 马特鲁港
  'ameng_jisi': -4,                                    // 阿曼阿托 · ameng · 锡瓦绿洲
  'eerbulushi_beisusi': -4,                            // 贝苏斯 · eerbulushi · 蓝氏城（高加米拉会战）
  'aliya_satibazanishi': -4,                           // 萨提巴扎尼斯 · aliya · 赫拉特
  'xuliya_shoujiang': -4,                              // 马泽乌斯 · xuliya · 塔普萨库斯
  'meisuobudamiya_shoujiang': -4,                      // 萨宾 · meisuobudamiya · 尼西比斯
    'asaibaijiang_xuliewu': 13,                          // 旭烈兀 · asaibaijiang · 马拉盖
    'yilihanguo_d_chupan': 14,  // 出班
    'babuer_babuer': 16,                                 // 巴布尔 · babuer · 喀布尔
    'badakhshan_yaerbeige': 17,                          // 雅尔贝格 · badakhshan · 法扎巴德
    'baha_gaiwamu': 15,                                  // 盖瓦姆 · baha · 泰巴德
    'delan_sulun': -1,                                   // 苏伦 · delan · 法拉
    'dulan_d_aihamaide': 18,                             // 艾哈迈德 · dulan_d · 坎大哈
    'fanyanna_xieer': 7,                                // 谢尔 · fanyanna · 巴米扬
    'gelujiya_tamaer': 12,                               // 塔玛尔 · gelujiya · 第比利斯
    'guishuang_qiujiuque': 1,                           // 丘就却 · guishuang · 蓝氏城
    'guzgan_abuhalisi': 10,                              // 阿布哈里斯 · guzgan · 法里亚布
    'hali_gedaerzi': 1,                                 // 戈达尔兹 · hali · 萨拉赫斯
    'huarazim_mohemo': 13,                               // 摩诃末 · huarazim · 玉龙杰赤
    'huluo_jiyasiding': 12,                              // 吉亚斯丁 · huluo · 菲鲁兹库赫
    'jiazini_mahamaode': 11,                             // 马哈茂德 · jiazini · 哥疾宁
    'jibin_jianisejia': 2,                              // 迦腻色迦 · jibin · 白沙瓦
    'jie_sijinti': 7,                                   // 斯谨提 · jie · 羯霜那
    'kalan_suhela': 5,                                  // 苏赫拉 · kalan · 图斯
    'kawusi_haidaer': 19,                                // 海达尔 · kawusi · 吉扎克
    'keerjisi_bagelate': 10,                             // 巴格拉特 · keerjisi · 库塔伊西
    'keerkezi_manasi': 9,                               // 玛纳斯 · keerkezi · 斯姆哈纳
    'kesa_bulan': 8,                                    // 布兰 · kesa · 打耳班
    'kumisi_aerpu': 11,                                  // 阿尔普 · kumisi · 达姆甘
    'shahelude_weisitamu': 6,                            // 维斯塔姆 · shahelude · 比斯塔姆（6世纪萨珊叛乱割据）
    'maer_d_bahelamuchubin': 6,                         // 巴赫拉姆 · maer_d · 彭迪
    'mamon_mameng': 10,                                  // 马蒙 · huarazim · 玉龙杰赤
    'midi_daiaokaisi': -7,                               // 戴奥凯斯 · midi · 哈马丹
    'muer_mujier': 12,                                   // 穆吉尔 · muer · 马尔夫鲁德
    'najie_minande': -2,                                 // 米南德 · najie · 顶骨城
    'pangzha_halixinge': 19,                             // 哈里辛格 · pangzha · 阿托克
    'qiepantuo_luozhentan': 8,                          // 罗真檀 · qiepantuo · 护密城
    'saerbadaer_lazhake': 14,                            // 拉扎克 · saerbadaer · 白哈格
    'safawei_d_abasi': 16,                               // 阿拔斯 · safawei_d · 伊斯法罕
    'safawei_d_imamquli': 17,  // 伊玛目库里
    'saman_yisimayi': 9,                                // 伊斯玛仪 · saman · 阿母城
    'seljuq_sangjiaer': 12,                              // 桑贾尔 · seljuq · 木鹿
    'sogdian_dewasitiqi': 8,                            // 德瓦什提奇 · sogdian · 瓦拉赫沙
    'sogdian_aokexiate': -4,                             // 奥克夏特斯 · sogdian · 索格底亚那岩山（公元前328年岩山之战守帅）
    'tiemuer_tiemuer': 14,                               // 帖木儿 · tiemuer · 撒马尔罕
    'wulaertu_ajishenti': 5,                             // 瓦尔丹 · wulaertu · 埃里温
    'armenia_arsacid_mushegh': 4,  // 穆舍格
    'armenia_arsacid_vasak': 4,  // 瓦萨克
    'wulaertu_ashot3': 10,                               // 阿硕特三世 · wulaertu · 阿尼（953–977 在位）
    'xierwan_farukusha': 18,                             // 法鲁克沙 · xierwan · 巴库（1685-1719）
    'xisi_yakubusafaer': 9,                             // 雅库布 · xisi · 博斯特
    'yada_ahexiong': 5,                                 // 阿赫雄 · yada · 悉万斤
    'yanda_touluoman': 5,                               // 头罗曼 · yanda · 阿缓城
    'yilihanguo_d_hezan': 13,                            // 合赞 · yilihanguo_d · 大不里士
    'yilihanguo_yisimeier': 16,                          // 伊斯梅尔 · yilihanguo · 赞詹

    // ══════ NORTH（48 人，已标 0）══════
    'bing_liji': 7,                                     // 李勣 · bing · 晋阳
    'cangzhou_liurengong': 9,                           // 刘仁恭 · cangzhou · 清池
    'changshan_yangyanzhao': 10,                         // 杨延昭 · changshan · 倒马关
    'dai_d_shijingtang': 10,                             // 石敬瑭 · dai_d · 灵仙
    'dingxiang_d_lijing': 7,                            // 李靖 · dingxiang_d · 恶阳岭
    'dingzhou_d_murongchui': 4,                         // 慕容垂 · dingzhou · 中山
    'dizhou_wangyanzhang': 10,                           // 王彦章 · dizhou · 乐安
    'liang_d_zhuyouning': 10,                       // 朱友宁 · liang_d · 开封
    'erzhu_erzhurong': 6,                               // 尔朱荣 · erzhu · 秀容川
    'gaoqi_d_gaohuan': 6,                               // 高欢 · gaoqi_d · 蓨城
    'gongsun_d_gongsundu': 2,                           // 公孙度 · gongsun_d · 襄平
    'gongsun_d_gongsunkang': 3,  // 公孙康
    'guzhu_tianyu': 3,                                  // 田豫 · guzhu · 肥如
    'hejian_gongsunzan': 2,                             // 公孙瓒 · hejian · 文安
    'heng1_yangye': 10,                                  // 杨业 · heng1 · 雁门关
    'huo_songlaosheng': 7,                              // 宋老生 · huo · 灵石关
    'jianzhou_nvzhen_limanzhu': 15,                      // 李满住 · 大清（原建州女真，2026-11-09 并入大清）· 浑江
    'jinzhou_lichengliang': 16,                          // 李成梁 · jinzhou · 徒河
    'liangshidu_longjia': -4,                            // 龙贾 · liangshidu · 绥德
    'lingqiu_zhaowuling': -4,                            // 赵雍 · lingqiu · 平型关
    'linhu_mafang': 16,                                  // 马芳 · linhu · 偏头关
    'linyu_wusangui': 17,                                // 吴三桂 · linyu · 山海关
    'liwang_liguangbi': 8,                              // 李光弼 · liwang · 乐成
    'loufan_xuerengui': 7,                              // 薛仁贵 · loufan · 宁武关
    'ming_d_zhudi': 15,                                  // 朱棣 · ming_d · 北京
    'pingyuan_yanzhenqing': 8,                          // 颜真卿 · pingyuan · 平原城
    'qingyuan_bd_zhoudewei': 10,                         // 周德威 · qingyuan_bd · 保定
    'qu_d_quyi': 2,                                     // 麴义 · qu_d · 界桥
    'shanrong_lanyu': 14,                                // 蓝玉 · shanrong · 无终
    'shizhao_d_shihu': 4,                               // 石虎 · shizhao_d · 邢台
    'shizhou_liucong': 4,                               // 刘聪 · shizhou · 离石
    'han_zhao_huyanyan': 4,  // 呼延晏
    'ssangseong_lizichun': 14,                           // 李子春 · ssangseong · 铁岭关
    'tuoba_tuobagui': 4,                                // 拓跋珪 · tuoba · 大同
    'weihaiwei_sudingfang': 7,                          // 苏定方 · weihaiwei · 文登
    'wuyuan_d_chengui': 2,                              // 陈龟 · wuyuan_d · 固阳塞
    'xianyu_hanxin': -3,                                 // 韩信 · xianyu · 井陉关
    'xuan_xuda': 14,                                     // 徐达 · xuan · 宣化
    'yan_leyi': -3,                                      // 乐毅 · yan · 古北口
    'yanchuan_d_yuefei': 12,                             // 岳飞 · yanchuan_d · 郾城
    'yang_aner_yangan': 13,                              // 杨安 · yang_aner · 蓬莱
    'yangshe_yangshezhi': -6,                            // 羊舌职 · yangshe · 铜鞮
    'yi_yuqian': 15,                                     // 于谦 · yi · 紫荆关
    'ming_yanghong': 15,                                 // 杨洪 · ming · 宣化（2026-10-24 补）
    'hou_zhou_guowei': 10,                               // 郭威 · hou_zhou · 安阳（2026-10-24 补）
    'song_lijilong': 10,                                 // 李继隆 · song · 濮阳（2026-10-24 补）
    'yingzhou_d2_licunxu': 10,                           // 李存勖 · yingzhou_d2 · 彰国军城
    'you_gengyan': 1,                                   // 耿弇 · you · 居庸关
    'yunzhong_tuobaliwei': 3,                           // 拓跋力微 · yunzhong · 盛乐
    'yuwen_yuwentai': 6,                                // 宇文泰 · yuwen · 武川镇
    'zhe_d_zheyuqing': 10,                               // 折御卿 · zhe_d · 府谷
    'zhongshan_yangaoqing': 8,                          // 颜杲卿 · zhongshan · 真定
    'zhuozhou_anlushan': 8,                             // 安禄山 · zhuozhou · 范阳
    'zu_d_yuanchonghuan': 17,                            // 袁崇焕 · zu_d · 宁远城

    // ══════ BASHU（47 人，已标 0）══════
    'agui': 18,                                          // 阿桂 · agui · 美诺寨
    'ba_bamanzi': -4,                                    // 巴蔓子 · ba · 重庆
    'baishui_yanghuai': 3,                              // 杨怀 · baishui · 白水关
    'bandun_fanmu': -3,                                  // 范目 · bandun · 汉昌
    'boren_ada': 16,                                     // 阿大 · boren · 珙县
    'chenghan_lite': 4,                                 // 李特 · chenghan · 鹿头关
    'chenghan_lixiong': 4,  // 李雄
    'chenzhou_d_zhanghao': 8,                           // 张镐 · chenzhou_d · 沅陵
    'cong_puhu': 3,                                     // 朴胡 · cong · 宕渠
    'dangchang_liangmiding': 6,                         // 梁弥定 · dangchang · 迭部
    'fu_zhou_yanyan': 3,                                // 严颜 · fu_zhou · 涪陵
    'fushi_wangmeng': 4,                                // 王猛 · fushi · 略阳
    'guo_jixin': -3,                                     // 纪信 · guo · 南充
    'haikou_wangzhi': 16,                                // 汪直 · haikou · 钓鱼岛
    'hezhou_wangjian': 13,                               // 王坚 · hezhou · 钓鱼城
    'huizhou_zhugeliang': 3,                            // 诸葛亮 · huizhou_d · 河池
    'jingmen_zhaoyun': 3,                               // 赵云 · jingmen · 当阳
    'kuai_kuaiyue': 2,                                  // 蒯越 · kuai · 房陵
    'kui_gongsunshu': 1,                                // 公孙述 · kui · 白帝城
    'langzhou_zhangfei': 3,                             // 张飞 · langzhou · 隆城
    'liao_houhongyuan': 4,                              // 侯弘远 · liao · 江阳
    'lizhou_d_liaohua': 3,                              // 廖化 · lizhou_d · 剑门关
    'miaomin_shiliudeng': 18,                            // 石柳邓 · miaomin · 平陇
    'nanzhong_mazhong': 3,                              // 马忠 · nanzhong · 宛温
    'qianhui_baiyanhu': 19,                              // 白彦虎 · qianhui · 偏刀水
    'qianzhong_wubayue': 18,                             // 吴八月 · qianzhong · 芷江
    'qingqiang_jiangwei': 3,                            // 姜维 · qingqiang · 汶山城
    'qingyi_fanchangsheng': 4,                          // 范长生 · qingyi · 严道
    'aiaoniya_hermophantus': -6,  // 赫尔蒙凡图斯
    'yili_teuta': -3,  // 图塔
    'jiaohuangguo_cesare': 15,  // 切萨雷
    'sijitai_scopasis': -6,  // 斯科帕西斯
    'midi_cyaxares': -7,  // 基亚克萨雷斯
    'qiong_rengui': 1,                                  // 任贵 · qiong · 邛都
    'qiuchi_yangnandang': 5,                            // 杨难当 · qiuchi · 上禄
    'ran_d_ranshouzhong': 14,                            // 冉守忠 · ran_d · 秀山
    'she_shechongming': 17,                              // 奢崇明 · she · 叙永
    'shu_liubei': 3,                                    // 刘备 · shu · 成都
    'shuixi_anbangyan': 17,                              // 安邦彦 · shuixi · 毕节
    'sou_gaodingyuan': 3,                               // 高定元 · sou · 乐山
    'sou_weiqu': 3,  // 隗渠
    'tan_d_qinhou': 14,                                  // 覃垕 · tan_d · 慈利
    'tujia_d_qinliangyu': 17,                            // 秦良玉 · tujia_d · 石柱
    'wanzhou_shangguankui': 13,                          // 上官夔 · wanzhou · 南浦
    'weizhou_weigao': 8,                                // 韦皋 · weizhou · 薛城
    'wuling_xiangdancheng': 1,                          // 相单程 · wuling · 壶头山
    'wumeng_azi': 14,                                    // 阿资 · wumeng · 石门关
    'xiang_d_xiangdakun': 16,                            // 覃大旺 · xiang_d · 散毛关
    'yang_bozhou_yangyinglong': 16,                      // 杨应龙 · yang_bozhou · 海龙屯
    'yidou_luxun': 3,                                   // 陆逊 · yidou · 夷陵
    'yong_lujili': -7,                                   // 庐戢黎 · yong · 竹山
    'zhongxiang_ganning': 3,                            // 甘宁 · zhongxiang · 常德
    'zhuoshi_gaopian': 9,                               // 高骈 · zhuoshi · 临邛
    'zi_changhong': -5,                                  // 苌弘 · zi · 盘石

    // ══════ LATIN（47 人，已标 0）══════
    'duluo_sangqiao': 12,                                // 桑乔一世 · duluo · 波尔图
    'gen_abd_al_rahman_iii': 10,                         // 阿卜杜拉 · andaluoxiya · 科尔多瓦
    'gen_afonso_henriques': 12,                          // 阿方索一世 · putaoya · 里斯本
    'gen_alain_i': 9,                                   // 阿兰 · bulietani · 雷恩
    'gen_alfonso_ix': 13,                                // 阿方索九世 · leangongguo · 萨拉曼卡
    'gen_alfonso_vi': 11,                                // 阿方索六世 · kasidiliya · 托莱多
    'gen_andrea_doria': 16,                              // 安德烈亚 · liguliya · 热那亚
    'gen_barbarossa': 16,                                // 巴巴罗萨 · babali · 阿尔及尔
    'gen_basarab_i': 14,                                 // 巴萨拉布 · kuertaiya · 库尔泰亚
    'mengtainiya_radu_iii': 15,                          // 拉杜三世 · mengtainiya · 布加勒斯特
    'gen_black_prince': 14,                              // 黑太子 · aquidan · 波尔多
    'gen_cangrande': 14,                                 // 坎格兰德 · bohepingyuan · 维罗纳
    'safuyi_ameidi': 14,                                  // 阿梅迪奥 · safuyi · 尚贝里
    'talanduo_aqita': -4,                                // 阿契塔 · talanduo · 塔兰托
    'gen_charles_i_naples': 13,                          // 卡洛 · kanpaniya · 那不勒斯
    'bogendi_chali': 15,                                 // 大胆查理 · bogendi · 第戎
    'bogendi_gundioc': 5,                    // 贡迪奥克 · bogendi_wangguo · 日内瓦
    'bogendi_rudolf_i': 9,                    // 鲁道夫一世 · bogendi_wangguo · 日内瓦
    'bulabante_yuehanyishi': 13,                         // 约翰一世 · bulabante · 布鲁塞尔
    'gen_charles_vii': 15,                               // 查理七世 · gaolu · 巴黎
    'gen_clovis_i': 5,                                  // 克洛维 · gaolu_luoma · 里昂
    'gen_constantine_great': 4,                         // 君士坦丁 · mozeer · 特里尔
    'gen_dandolo': 13,                                   // 丹多洛 · yadelaiya · 威尼斯
    'gen_dragut': 16,                                    // 德拉古特 · telibolisi · 的黎波里
    'gen_el_cid': 11,                                    // 熙德 · balunxiya · 巴伦西亚
    'gen_eleanor': 14,                                   // 埃莱奥诺拉 · sading · 卡利亚里
    'gen_fernando_iii': 13,                              // 费尔南多 · guadaer · 塞维利亚
    'gen_frederic_ii': 13,                               // 腓特烈二世 · xixiliwangguo · 巴勒莫
    'gen_gilles_de_rais': 15,                            // 吉尔德雷斯 · aermolika · 南特
    'gen_hamilcar': -3,                                  // 哈米尔卡 · feiniqi · 加的斯
    'gen_hammad': 11,                                    // 哈马德 · hamade · 布佳亚
    'gen_hannibal': -3,                                  // 汉尼拔 · buni · 迦太基
    'gen_henry_navigator': 15,                           // 恩里克 · zhibuluotuo · 休达
    'gen_idris_i': 8,                                   // 伊德里斯 · yidelisi · 非斯
    'gen_james_i_aragon': 13,                            // 海梅 · alagong · 萨拉戈萨
    'gen_julius_caesar': -1,                             // 恺撒 · luoma_diguo · 罗马城
    'gen_lorenzo_medici': 15,                            // 洛伦佐 · tuosikana · 佛罗伦萨
    'gen_magas': -3,                                     // 马加斯 · jileinaijia · 班加西
    'gen_muhammad_i': 13,                                // 穆罕默德 · nasier · 格拉纳达
    'gen_raymond_iv': 11,                                // 雷蒙四世 · gaolu · 图卢兹
    'gen_raymond_v': 12,                                 // 雷蒙五世 · langgeduoke · 图卢兹
    'gen_robert_ii': 11,                                 // 罗贝尔二世 · fulandesi · 加莱
    'gen_roger_i': 11,                                   // 罗杰 · moxina · 梅西纳
    'lunbadi_alboin': 6,                                 // 阿尔博因 · lunbadi · 米兰
    'gen_tashfin': 11,                                   // 塔什芬 · mulabite · 马拉喀什
    'gen_theodoric_great': 5,                           // 狄奥多里克 · donggete · 拉文纳
    'donggete_berig': 1,                     // 贝里格 · donggete · 维斯比
    'gen_ugolino': 13,                                   // 乌戈里诺 · anuo · 比萨
    'gen_uqba': 7,                                      // 乌克巴 · womaya · 凯鲁万
    'gen_basil_ii': 10,                                  // 巴西尔二世 · baizanting · 君士坦丁堡
    'gen_wifred_hairy': 9,                              // 威弗雷德 · jiatailuoniya · 巴塞罗那
    'gen_yaghmurasen': 13,                               // 亚格姆拉森 · zhayan · 特莱姆森
    'kasidiliya_afangsuoshiyi': 14,                      // 阿方索十一 · kasidiliya · 马德里
    'kejila_shulunbao': 18,                              // 舒伦堡 · kejila · 科孚
    'maerta_qishi_walaite': 16,                          // 瓦莱特 · maerta_qishi · 马耳他

    // ══════ DIANQIAN（46 人，已标 0）══════
    'ahaomu_laqite': 17,                                 // 拉其特 · ahaomu · 戈尔冈
    'ailao_leilao': 1,                                  // 类牢 · ailao · 永昌
    'ava_minye_kyawswa': 15,                             // 明耶觉苏瓦 · ava · 因瓦
    'baiman_gaoshengtai': 11,                            // 高升泰 · baiman · 威楚
    'boluo_vijaya': -6,                              // 毗阇耶 · 波罗帝国 · 高达城（约公元前543年，古典）
    'boluo_damoboluo': 8,                               // 达磨波罗 · boluo · 高达城
    'chenla_duyebamo': 12,                               // 阇耶跋摩 · chenla · 吴哥
    'cuanshi_cuanlongyan': 5,                           // 爨龙颜 · cuanshi · 曲靖
    'cuanshi_acha': 8,  // 阿姹
    'dai_daoyingmeng': 15,                               // 刀应勐 · dai · 勐泐城
    'dali_duansiping': 8,                               // 段思平 · dali · 羊苴咩
    'dangzhou_qiangduan': 3,                            // 强端 · dangzhou · 阴平
    'deli_alawuding': 13,                                // 阿拉乌丁 · deli · 德里
    'dian_cuanchongdao': 8,                             // 爨崇道 · dian · 通海城
    'dianguo_zhuangqiao': -3,                            // 庄蹻 · dianguo · 滇池
    'dongxu_mangruiti': 16,                              // 莽瑞体 · dongxu · 凯图玛蒂
    'dongzu_wumian': 14,                                 // 吴勉 · dongzu · 雷公山
    'hani_d_zhebi': 17,                                  // 遮比 · hani_d · 思陀
    'hantawadi_mangyinglong': 16,                        // 莽应龙 · hantawadi · 勃固城
    'jiashi_jiashiwang_d': -6,                           // 梵摩达 · jiashi_d · 瓦拉纳西
    'jieri_jieriwang': 7,                               // 哈尔沙 · jieri · 曲女城
    'jingdong_taohong': 14,                              // 陶洪 · jingdong · 银生城
    'jingpozu_zaodan': 19,                               // 早丹 · jingpozu · 密支那
    'konbaung_yongjiya': 18,                             // 雍笈牙 · konbaung · 瑞波
    'kongque_zhantuoluo': -4,                            // 旃陀罗笈多 · kongque · 华氏城
    'kunming_yi_lucheng': 1,                            // 卤承 · kunming_yi · 会川
    'luchuan_sirenfa': 15,                               // 思任发 · luchuan · 勐卯
    'luohu_ganmuding': 14,                               // 敢木丁 · luohu · 呵叻城
    'mingzheng_jianzandechang': 18,                      // 坚参德昌 · mingzheng · 打箭炉（清 乾隆朝）
    'mojietuo_pinbisuoluo': -6,                          // 频毗娑罗 · mojietuo · 王舍城
    'mon_monuhe': 11,                                    // 摩奴诃 · mon · 直通城
    'mowoer_akeba': 16,                                  // 阿克巴 · mowoer · 阿格拉
    'mu_lijiang_muzeng': 17,                             // 木增 · mu_lijiang · 大研
    'nanzhao_geluofeng': 8,                             // 阁罗凤 · nanzhao · 蒙舍城
    'pagan_anulvtuo': 11,                                // 阿奴律陀 · pagan · 蒲甘
    'pyu_duttabaung': 4,                                // 杜达巴翁 · pyu · 室利差罗（传说纪年不可信，取考古对应的 4 世纪伐毗湿奴城之战）
    'pyu_moluo': 8,                                     // 摩罗惹 · pyu · 室利差罗
    'siam_nalixuan': 16,                                 // 纳黎萱 · siam · 阿瑜陀耶
    'suke_langanheng': 13,                               // 兰甘亨 · suke · 素可泰
    'sumo_sumowang': -6,                                 // 苏摩 · sumo · 耽摩栗底
    'taiyuan_menglai': 13,                               // 孟莱 · taiyuan · 清坎城
    'wazu_banhongwang': 20,                              // 胡玉山 · wazu · 沧源
    'wenling_shilang': 17,                               // 施琅 · wenling · 澎湖
    'wuman_gaipin': 8,                                  // 盖聘 · wuman · 乌蒙山
    'xike_lanjite': 19,                                  // 兰季特辛格 · xike · 拉合尔
    'xingwei_hanba': 14,                                 // 罕拔 · xingwei · 木邦
    'yangzhou_wangping': 3,                             // 王平 · yangzhou · 兴势山
    'yueyi_zhangyi': 3,                                 // 张嶷 · yueyi · 越嶲
    'zuo_d_wufu': 14,                                    // 吴复 · zuo_d · 清溪关

    // ══════ SLAVIC（43 人，已标 0）══════
    'gen_albert_riga': 13,                               // 阿尔伯特 · baojian_qishi · 里加
    'gen_alexander_nef': 13,                             // 涅夫斯基 · liulike · 诺夫哥罗德
    'luosi_dmitry_aleksandrovich': 13,       // 德米特里·亚历山德罗维奇 · luosi · 拉多加
    'xinbuli_boiorix': -2,                   // 波伊奥里克斯 · xinbuli · 耶灵
    'awaer_bayan': 6,                        // 巴彦 · awaer · 塞格德
    'baizanting_belisarius': 6,              // 贝利撒留 · baizanting · 罗马城
    'chenla_bhavavarman': 6,                 // 拔婆跋摩一世 · chenla · 三菩
    'boximiya_wallenstein': 17,              // 华伦斯坦 · boximiya · 布拉格
    'luxitaniya_viriathus': -2,              // 维里亚图斯 · luxitaniya · 里斯本
    'tuoerkete_topiltzin': 10,               // 托皮尔岑 · tuoerkete · 特诺奇提特兰
    'yadian_gongguo_otto': 13,               // 拉罗什 · yadian_gongguo · 雅典
    'mayapan_hunac_ceel': 13,                // 胡纳克 · mayapan · 乌斯马尔
    'songhai_askia_muhammad': 15,            // 阿斯基亚 · songhai · 廷巴克图
    'shahi_jayapala': 10,                    // 贾亚帕拉 · shahi · 白沙瓦
    'xisa_chastana': 2,                      // 查斯塔纳 · xisa · 帕坦
    'ante_boz': 4,                          // 博兹 · ante · 基辅
    'suweihui_requiarius': 5,                // 雷基亚尔 · suweihui · 波尔图
    'baizanting_nikephoros_phokas': 10,      // 福卡斯 · baizanting · 伊科尼乌姆
    'yibiluliya_pharnavaz': -3,              // 法尔纳瓦兹一世 · yibiluliya · 第比利斯
    'gelujiya_erekle_ii': 18,                // 埃雷克莱二世 · gelujiya · 第比利斯
    'litaowan_ostrogski': 15,                // 奥斯特罗格斯基 · litaowan · 维尔纽斯
    'wulaertu_davit_bek': 17,                // 达维德 · wulaertu · 埃里温
    'yicha_canek': 16,                       // 卡内克 · yicha · 蒂卡尔
    'mengjiala_shamsuddin': 14,              // 沙姆斯丁 · mengjiala · 戈尔冈
    'habusibao_eugene': 17,                  // 欧根亲王 · habusibao · 塞格德
    'gesake_khmelnytsky': 17,                // 赫梅利尼茨基 · gesake · 谢缅杰尔
    'bfe_vetilius': -2,                      // 维特里乌斯 · luoma_diguo · 罗马城
    'bfe_garcilaso': 16,                      // 加西拉索
    'bfe_michael_epirus': 13,                      // 米海尔一世
    'bfe_siyaj_kak': 4,                      // 西亚赫卡克
    'bfe_spearthrower_owl': 4,               // 掷矛鸮
    'bfe_netimeras': 11,                     // 内蒂梅尔
    'laqiweiwu_yanushi': 17,                     // 雅努什拉齐维乌
    'sibolaituo_guido': 9,                     // 圭多三世
    'bfe_agallianos': 8,                     // 阿加利诺斯
    'bfe_krakus': 4,                         // 克拉库斯
    'bfe_dinga_cisse': 4,                    // 丁加西塞
    'bfe_dewawarman': 2,                      // 德瓦瓦尔曼
    'bfe_joseph_brant': 18,                      // 约瑟夫布兰特
    'bfe_divico': -2,                      // 迪维科
    'bfe_arminius': 1,                      // 阿米尼乌斯
    'bfe_kinizsi': 15,                      // 基尼日
    'bfe_jezzar': 18,                      // 贾扎尔
    'bfe_narses': 6,                      // 纳尔塞斯
    'bfe_stilicho': 5,                      // 斯提利科
    'bfe_gleb_beloozero': 13,                      // 格列布
    'bfe_boudica': 1,                      // 布狄卡
    'bfe_triarius': -1,                      // 特里阿里乌斯 · luoma_diguo · 罗马城
    'bfe_chelyadnin': 16,                    // 切利亚德宁 · mosike_gongguo · 莫斯科
    'bfe_mustafa_ii': 17,                    // 穆斯塔法二世 · osman · 埃迪尔内
    'bfe_perozes': 6,                        // 佩罗泽斯 · sashan · 呼勒万
    'bfe_mansfeld': 17,                      // 曼斯菲尔德 · boximiya · 布拉格
    'bfe_sonni_baru': 15,                    // 桑尼巴鲁 · songhai · 廷巴克图
    'bfe_agha_mohammad': 18,                 // 阿迦穆罕默德 · qiajia · 卡曼尼亚
    'bfe_kehaya_mustafa': 19,                // 穆斯塔法 · osman · 斯巴达
    'bfe_abdulaziz_crete': 10,               // 阿齐兹 · aguelabu · 凯鲁万
    'eluosi_diguo_apraksin': 17,             // 阿普拉克辛 · eluosi_diguo · 拉多加
    'bfe_peter_delyan': 11,                  // 彼得德良 · baojialiya · 斯科普里
    'bfe_vitalian': 6,                        // 维塔利安 · baizanting · 普罗夫迪夫
    'bfe_alexios_branas': 12,                // 布拉纳斯 · baizanting · 普罗夫迪夫
    'bfe_taycanamo': 9,                       // 塔卡伊纳莫 · qimu · 昌昌
    'bfe_maniakes': 11,                       // 马尼亚克 · baizanting · 锡拉库萨
    'bfe_rhetogenes': -2,                    // 雷图格诺斯 · arevaci · 努曼提亚
    'bfe_purnavarman': 5,                     // 普尔纳跋摩 · taluma · 巴达维亚
    'bfe_apokaukos': 10,                      // 巴希尔 · baizanting · 斯巴达
    'baizanting_thomas': 15,                   // 巴列奥略 · baizanting · 斯巴达
    'bfe_maroboduus': -1,                    // 马罗博杜斯 · suweihui · 布拉格
    'yili_bato': -1,                         // 巴托 · yili · 布达佩斯
    'daqiya_burebista': -1,                  // 布雷比斯塔 · daqiya · 索非亚
    'danmai_christian_iv': 16,               // 克里斯蒂安四世 · danmai · 哥本哈根
    'gen_rurik': 9,                                      // 留里克 · liulike · 拉多加（862 据拉多加/诺夫哥罗德）
    'gen_sineus': 9,                                     // 西涅乌斯 · liulike · 白湖（862 据白湖）
    'gen_algirdas': 14,                                  // 阿尔吉尔达斯 · litaowan · 维尔纽斯（2026-10-31 同人合并，原 litaowan_algirdas 已删）
    'gen_andrey_bogolyub': 12,                           // 安德烈 · fulajimier_gongguo · 弗拉基米尔
    'gen_aspurgus': 1,                                  // 阿斯普尔 · taolika · 赫尔松涅斯
    'gen_breslav': 11,                                   // 布列斯拉夫 · xideweina · 波洛茨克
    'gen_casimir_great': 14,                             // 卡齐米日 · piyasite · 克拉科夫
    'gen_daniel_galitsky': 13,                           // 丹尼尔 · jialixiya · 加利奇
    'gen_daumantas': 13,                                 // 道曼塔斯 · pusikefu_gongheguo · 普斯科夫
    'gen_dmitry_donskoy': 14,                            // 顿斯科伊 · mosike_gongguo · 莫斯科
    'eluosi_diguo_peter': 18,                            // 彼得大帝 · eluosi_diguo · 圣彼得堡
    'gen_dmitry_suzdal': 14,                             // 康斯坦丁诺 · suzidaer · 下诺城
    'gen_dragan': 14,                                    // 德拉甘 · lagusa · 拉古萨
    'gen_gastold': 15,                                   // 加斯托尔德 · bolisiya · 布列斯特
    'gen_gediminas': 14,                                 // 格迪米纳斯 · litaowan · 维尔纽斯
    'gen_grigory_donets': 17,                            // 多涅茨 · siluoboda · 哈尔科夫
    'bosi_puluosi_liukong': -4,                           // 琉孔一世 · bosi_puluosi · 潘提卡彭
    'gen_haci_giray': 15,                                // 哈吉格来 · kelimiya · 卡法
    'kelimiya_han_devlet': 16,  // 德夫莱特
    'gen_jogaila': 15,                                   // 雅盖沃 · bolan · 华沙
    'gen_krum': 9,                                      // 克鲁姆 · saierdika · 索非亚
    'baojialiya_aseni': 12,                              // 阿森一世 · baojialiya · 特尔诺沃
    'gen_mehmed_giray': 16,                              // 迈赫迈德 · deniesite · 阿克曼
    'gen_mikhail_tatarinov': 17,                         // 塔塔里诺夫 · dunhe · 阿速城
    'gen_mikhail_tver': 14,                              // 米哈伊尔 · teweier_gongguo · 特维尔
    'gen_mstislav': 11,                                  // 姆斯蒂 · qiernigeweifu_gongguo · 切尔尼戈夫
    'gen_nikola_zrinski': 16,                            // 兹林斯基 · keluodiya · 格拉代茨
    'gen_prettenberg': 16,                               // 普雷特贝格 · liwoniya · 塔林
    'gen_przemysl_ii': 13,                               // 普热梅斯 · dabolan · 波兹南
    'gen_romshlav': 12,                                  // 罗姆什拉夫 · daniebo · 斯摩棱斯克
    'gen_semyon_saburov': 16,                            // 萨布罗夫 · yedi · 沃罗涅日
    'don_vorontsov': 16,                                 // 沃隆佐夫 · fuerjia · 察里津
    'nogai_votkhovsky': 16,                              // 沃特霍夫斯基 · nuogai · 萨马拉
    'bashkir_nagoy': 16,                                 // 纳吉 · bashekeer · 乌法
    'eguo_zasekin': 16,                                  // 扎谢金 · eguo_biandi · 萨拉托夫
    'gen_sergey_belgorod': 16,                           // 谢尔盖 · beisilafu · 别尔哥罗德
    'gen_simeon_great': 10,                              // 西美昂 · seleisi · 普罗夫迪夫
    'gen_stefan_dusan': 14,                              // 斯蒂芬杜尚 · saierweiya · 贝尔格莱德
    'gen_stephen_great': 15,                             // 斯蒂芬 · moerdaweiya · 雅西
    'moerdaweiya_ioan': 16,  // 约安三世
    'gen_tvrtko': 14,                                    // 特夫尔特科 · bosiniya · 萨拉热窝
    'gen_vlad_impaler': 15,                              // 弗拉德三世 · walajiyia · 特尔戈维
    'gen_vladimir_monomakh': 12,                         // 莫诺马赫 · peilieya_gongguo · 佩列斯拉夫
    'gen_vyacheslav_tartu': 13,                          // 维切斯拉夫 · chude · 尤里耶夫
    'kaleiliya_kelimu': 18,                              // 克利姆索博列夫 · kaleiliya · 基日岛
    'gen_vyshnevetsky': 16,                              // 拜达 · qiekase · 切尔卡瑟
    'gen_vytautas_great': 15,                            // 维托夫特 · nieman · 格罗德诺
    'gen_yaroslav': 11,                                  // 雅罗斯拉夫 · luosi · 基辅
    'gen_yuri_ryazan': 13,                               // 尤里 · ouka · 梁赞
    'gen_zhytomyr': 9,                                  // 日托米尔 · zhituo · 日托米尔
    'shaiyue_aerpade': 9,                               // 阿尔帕德 · shaiyue · 维雷茨基

    // ══════ WESTERN（42 人，已标 0）══════
    'adao_d_mafushou': 19,                               // 马福寿 · adao_d · 昆岗
    'bailong_suomai': 4,                                // 索劢 · bailong · 三陇沙
    'chagatai_genggong': 1,                             // 耿恭 · donghan · 玉门关
    'chagatai_gouju': 1,                                // 姑句 · chagatai · 务涂城（元始中＝1 世纪）
    'chagatai_chexie': 5,  // 车歇
    'chagatai_cheyiluo': 5,  // 车伊洛
    'dayuan_wugua': -2,                                  // 毋寡 · dayuan · 贵山城
    'dayuzi_yinalechihei': 13,                           // 亦纳勒赤黑 · dayuzi · 讹答剌
    'duerbote_duerbote_taiji': 17,                       // 博贝 · duerbote · 托克逊
    'juandu_peixingjian': 7,                            // 裴行俭 · juandu · 排修城
    'kala_satuke': 10,                                   // 萨图克 · kala · 奥什
    'kangju_chebishi': 8,                               // 车鼻施 · kangju · 康卡
    'kepantuo_dulimi': 6,                               // 阇梨密 · kepantuo · 公主堡
    'khoja_apakehezhuo': 17,                             // 阿帕克和卓 · khoja · 休循
    'kokand_alimukuli': 19,                              // 阿里木库力 · kokand · 浩罕
    'loulan_suojie': 4,                                 // 索劼 · loulan · 精绝
    'pisha_weichisheng': 8,                             // 尉迟胜 · pisha · 麻扎塔格
    'pishan_daihu': 1,                                  // 代胡 · pishan · 固玛
    'qiemo_anmoshenpan': 1,                             // 安末深盘 · qiemo · 播仙
    'qiuci_baiba': 1,                                   // 白霸 · qiuci · 伊逻卢
    'quli_chentang': -1,                                 // 陈汤 · quli · 轮台
    'ruoqiang_quhulai': 1,                              // 去胡来 · ruoqiang · 卡克里克
    'sai_gaijiayun': 8,                                 // 盖嘉运 · sai · 握瑟德
    'shache_xian_suoche_shachexian': 1,                 // 莎车贤 · shache · 渠莎
    'shanshan_weituqi': -1,                              // 尉屠耆 · shanshan · 扜泥城
    'shi_clan_moheduotutun': 8,                         // 莫贺咄吐屯 · shi_clan · 柘折城
    'shule_aersilan': 11,                                // 阿尔斯兰 · shule · 盘橐
    'tajikezu_kuerban': 18,                              // 库尔班 · tajikezu · 霍罗格
    'tujishi_sulukehan': 8,                             // 苏禄 · tujishi · 怛罗斯
    'weili_weilifan': -1,                                // 尉犁泛 · weili · 库尔勒
    'weitou_douti': 1,                                  // 兜题 · weitou · 阿合奇
    'weiwuer_yusubu': 15,                                // 玉素布 · weiwuer · 玉尔滚
    'wensu_guyi': -1,                                    // 姑翼 · wensu · 三重城
    'wuhu_dukake': 10,                                   // 都卡克 · wuhu · 真珠河
    'wusun_liejiaomi': -2,                               // 猎骄靡 · wusun · 赤谷城
    'xiye_zihe': -1,                                     // 子合 · xiye · 叶城
    'yanqi_longtuqizhi': 7,                             // 龙突骑支 · yanqi · 员渠城
    'yarkand_abudulatifu': 17,                           // 拉提夫 · yarkand · 英吉沙尔
    'yiduhu_baershu': 13,                                // 巴尔术 · yiduhu · 高昌
    'yiwu_hanshen': 15,                                  // 罕慎 · yiwu · 哈密卫
    'yuchi_weichiyao': 8,                               // 尉迟曜 · yuchi · 于阗
    'yumi_anguo': 2,                                    // 成国 · yumi · 阿赫雅尔
    'zhaowu_timuermieli': 13,                            // 帖木儿灭里 · zhaowu · 忽毡
    'zhuxie_zhuxiechixin': 9,                           // 朱邪赤心 · zhuxie · 大石城

    // ══════ NORTHEAST（41 人，已标 0）══════
    'aisin_d_huangtaiji': 17,                            // 皇太极 · aisin_d · 赫图阿拉
    'aola_menglielun': 17,                               // 孟烈伦 · aola · 雅克萨
    'bohai_dazuorong': 7,                               // 大祚荣 · bohai · 龙泉府
    'dajin_wanyanaguda': 12,                             // 完颜阿骨打 · dajin · 会宁府
    'dawoer_baerdaqi': 17,                               // 巴尔达齐 · dawoer · 莫尔根
    'dazhen_wanyantiege': 12,                            // 完颜铁哥 · dazhen · 双城子（恤品路）
    'dongdan_yelvbei': 10,                               // 耶律倍 · dongdan · 敖东城
    'dongping_langtan': 17,                              // 郎坦 · dongping · 锡尔喀
    'dongxia_puxianwannu': 13,                           // 蒲鲜万奴 · dongxia · 珲春（东夏南京）
    'elunchunzu_gaishan': 17,                            // 盖山 · elunchunzu · 呼玛
    'ewenki_gentemuer': 17,                              // 根特木尔 · ewenki · 尼布楚
    'fuyu_weichoutai': 2,                               // 尉仇台 · fuyu · 黄龙府
    'haixi_nvzhen_baiyindali': 17,                       // 拜音达里 · haixi_nvzhen · 辉发
    'heishui_nishuli': 8,                               // 倪属利稽 · heishui · 拉哈苏苏
    'hezhe_shaerhuda': 17,                               // 沙尔虎达 · hezhe · 乌云
    'houliao_yelvliuge': 13,                             // 耶律留哥 · houliao · 咸平
    'huimo_gaoyanshou': 7,                              // 高延寿 · huimo · 乌骨城
    'jilin_fujun': 18,                                   // 富俊 · jilin · 宽城子
    'jilizhou_chengmingzhen': 7,                        // 程名振 · jilizhou · 卑沙城
    'jurchen_wanyanzongbi': 12,                          // 完颜宗弼 · jurchen · 五国城
    'keerqin_aoba': 17,                                  // 奥巴 · keerqin · 达尔罕
    'manzhou_d_duoergun': 17,                            // 多尔衮 · manzhou_d · 沈阳
    'manzhou_nuerhachi': 17,                             // 努尔哈赤 · manzhou · 萨尔浒
    'houjin_eyidu': 17,  // 额亦都
    'mao_wenlong_maowenlong': 17,                        // 毛文龙 · mao_wenlong · 皮岛
    'maomingan_suoetu': 17,                              // 索额图 · maomingan · 格尔必齐
    'mohe_wanyanzonghan': 12,                            // 完颜宗翰 · mohe · 勃利
    'nanai_zhahaluo': 17,                                // 扎哈罗 · nanai · 瓦伦
    'nifuhe_baerhudai': 17,                              // 巴尔虎代 · nifuhe · 盆奴里
    'pinghai_laihuer': 7,                               // 来护儿 · pinghai · 漂渝津
    'suolun_bomuboguoer': 17,                            // 博穆博果尔 · suolun · 卜奎
    'sushen_tudiji': 7,                                 // 突地稽 · sushen · 东康
    'wangyan_wangyan': 12,                               // 王彦 · wangyan · 飞狐
    'wuji_yilizhi': 5,                                  // 乙力支 · wuji · 伯都
    'wula_buzhantai': 16,                                // 布占泰 · wula · 乌舍城
    'wure_wuzhaodu': 10,                                 // 乌昭度 · wure · 尼满
    'xianbei_tuobamao': 1,                              // 拓跋毛 · xianbei · 嘎仙洞
    'yehe_jintaiji': 17,                                 // 金台吉 · yehe · 八面关
    'yeren_nvzhen_boke': 17,                             // 博克 · yeren_nvzhen · 瑷珲
    'yilou_naoya': 3,                                   // 恼犽 · yilou · 凤林城
    'yingzhou_ying_d_muronghuang': 4,                   // 慕容皝 · yingzhou_ying_d · 朝阳
    'yizhou_wanyanloushi': 12,                           // 完颜娄室 · yizhou · 蒺藜山

    // ══════ HEXI（36 人，已标 0）══════
    'anxi_guoxin': 8,                                   // 郭昕 · anxi · 拨换城
    'baiyang_mengtian': -3,                              // 蒙恬 · baiyang · 高阙塞
    'cangsong_machao': 3,                               // 马超 · cangsong · 赤乌堡
    'chijin_qiewangshijia': 15,                          // 且旺失加 · chijin · 赤金堡
    'chile_hulvjin': 6,                                 // 斛律金 · chile · 九原
    'dangxiang_liyuanhao': 11,                           // 李元昊 · dangxiang · 兴庆府
    'didao_wangshao': 11,                                // 王韶 · didao · 狄道
    'ganzhou_dourong': 1,                               // 窦融 · ganzhou · 张掖
    'ganzhou_huihu_yeluohu': 11,                        // 夜落纥 · ganzhou_huihu · 张掖
    'guazhou_zhangshougui': 8,                          // 张守珪 · guazhou · 晋昌城
    'guiyi_caoyijin': 10,                                // 曹议金 · guiyi · 玉门关
    'helian_helianbobo': 5,                             // 赫连勃勃 · helian · 统万城
    'hepan_gaoxianzhi': 8,                              // 高仙芝 · hepan · 石头城
    'huan_zhongshidao': 12,                              // 种师道 · huan · 方渠
    'huizhou_yaosi': 11,                                 // 姚兕 · huizhou · 祖厉
    'jiluo_d_douxian': 1,                               // 窦宪 · jiluo_d · 涿邪山
    'kang_liangshidou': 7,                              // 梁师都 · kang · 长泽
    'lanzhou_zhaochongguo': -1,                          // 赵充国 · lanzhou · 皋兰
    'liangzhou_zhanggui': 4,                            // 张轨 · liangzhou · 姑臧
    'ningkou_liling': -1,                                // 李陵 · ningkou · 遮虏障
    'pugu_puguhuaien': 8,                               // 仆固怀恩 · lingzhou · 回乐
    'pulei_dougu': 1,                                   // 窦固 · donghan · 敦煌
    'shazhou_zhangyichao': 9,                           // 张议潮 · shazhou · 敦煌
    'shuofang_weiqing': -2,                              // 卫青 · shuofang · 延恩
    'suzhou_huoqubing': -2,                              // 霍去病 · suzhou · 嘉峪关
    'wei2_hunjian': 8,                                  // 浑瑊 · wei2 · 静塞
    'weiming_weiminglinggong': 13,                       // 嵬名山 · weiming · 鸡鹿塞
    'weiyuan_d_niangengyao': 18,                         // 年羹尧 · weiyuan · 浩门
    'woye_huangfugui': 2,                               // 皇甫规 · woye · 临戎
    'xiazhou_lijiqian': 10,                              // 李继迁 · xiazhou · 靖边堡
    'xingxingxia_guoxiaoke': 7,                         // 郭孝恪 · xingxingxia · 五峰燧
    'xiqin_wanyanchenheshang': 13,                       // 完颜陈和尚 · xiqin · 真宁
    'xiyuduhu_banchao': 1,                              // 班超 · xiyuduhu · 它乾城
    'yanzhou_zhongshiheng': 11,                          // 种世衡 · yanzhou · 朐衍城
    'yingli_jilasiyi': 11,                               // 籍辣思义 · yingli · 鸣沙
    'zhai_han_diqing': 11,                               // 狄青 · zhai_han · 肤施

    // ══════ WEST_ASIA（36 人，已标 0）══════
    'abasi_mansuer': 8,                                 // 曼苏尔 · abasi · 巴格达
    'samaila_muataisuimu': 9,                           // 穆阿台绥姆 · samaila · 萨迈拉
    'aiaoniya_alisita': -5,                              // 阿里斯塔 · aiaoniya · 以弗所
    'yiaoniya_hegesistratus': -4,                        // 赫格西斯特 · yiaoniya · 米利都（公元前334年米利都围城战守将）
    'aiji_lameisisi': -13,                                // 拉美西斯 · aiji · 孟菲斯
    'alabo_qiyade': 7,                                  // 齐亚德 · alabo · 巴士拉
    'aosiruowen_baodewen': 11,                           // 鲍德温 · aosiruowen · 埃德萨
    'ayoubu_salaheding': 12,                             // 萨拉赫丁 · ayoubu · 阿勒颇
    'beileinisi_tuolemiershi': -3,                       // 托勒密二世 · beileinisi · 贝雷尼斯
    'zhagewei_gebulei': 12,                              // 格布雷梅斯凯尔 · zhagewei · 拉利贝拉
    'adal_ghazi': 16,                                   // 格拉尼 · adal · 塞拉
    'suomunate_kumalapala': 12,                          // 库马拉帕拉 · suomunate · 索姆纳特
    'sengjialuo_dutugamo': -2,                            // 杜图伽摩尼 · sengjialuo · 阿努拉德
    'bendou_alikesai': 13,                               // 阿历克塞 · bendou · 特拉布宗
    'saipulusi_juyi': 12,                                 // 居伊 · saipulusi · 尼科西亚
    'bendou_d_mitelidati': -1,                           // 密特里达梯 · bendou_d · 阿马西亚
    'bitiniya_diaoduoer': 13,                            // 狄奥多尔 · bitiniya · 尼凯亚
    'dedan_dedanwang': -6,                               // 卡比里尔 · dedan · 泰马
    'dibisi_tutemosi': -15,                               // 图特摩斯 · dibisi · 瓦塞特
    'fulijiya_maidasi': -8,                              // 迈达斯 · fulijiya · 戈尔迪乌姆
    'gulaishi_aibu': 7,                                 // 艾布苏富扬 · gulaishi · 麦加
    'guyashu_shamushi': -18,                              // 沙姆希阿达 · guyashu · 亚述城
    'heti_muwatali': -13,                                 // 穆瓦塔利 · heti · 哈图沙
    'jialatai_deaota': -1,                               // 德奥塔鲁斯 · jialatai · 安卡拉
    'jialedi_nibujianisa': -6,                           // 尼布甲尼撒 · jialedi · 巴比伦
    'ldiya_keluoyisi': -6,                               // 克罗伊斯 · ldiya · 斯法尔德
    'luomu_jilijie': 11,                                 // 基利杰 · luomu · 伊科尼乌姆
    'luomu_suleiman': 11,  // 苏莱曼沙
    'luomu_kayqubad': 13,  // 凯库巴德
    'osman_mehmed_ii': 15,                              // 穆罕默德二世 · osman · 布尔萨（1453 攻陷君士坦丁堡）
    'maidina_halide': 7,                                // 哈立德 · maidina · 麦地那
    'emesene_xierkuhe': 12,                             // 希尔库赫 · emesene · 埃梅萨（今霍姆斯；1169 卒）
    'nabatai_aleitasi': -1,                              // 阿雷塔斯 · nabatai · 佩特拉
    'paermila_zhinuobiya': 3,                           // 芝诺比娅 · paermila · 塔德莫尔
    'pajiama_oumainisi': -3,                             // 欧迈尼斯 · pajiama · 佩尔加蒙
    'qiliqiya_pangpei': -1,                              // 庞培 · qiliqiya · 阿达纳
    'ribale_faheerdaolai': 10,                           // 法赫尔道莱 · ribale · 雷伊
    'sailiugu_antiaoke': -3,                             // 安条克 · sailiugu · 安提俄基亚
    'shengdian_qishi_demolai': 13,                       // 莫莱 · shengdian_qishi · 阿卡
    'sumeier_zhajixi': -24,                              // 扎吉西 · sumeier · 乌鲁克
    'teluoyi_heketuoer': -12,                             // 赫克托耳 · teluoyi · 特洛伊
    'tuolemi_tuolemi': -4,                               // 托勒密一世 · tuolemi · 亚历山大
    'womaya_muaweiye': 7,                               // 穆阿维叶 · womaya · 大马士革
    'xibolai_dawei': -10,                                 // 大卫 · xibolai · 耶路撒冷
    'xikesuosi_salidi': -17,                              // 萨利蒂 · xikesuosi · 阿瓦里斯
    'yashu_saergong': -8,                                // 萨尔贡 · yashu · 尼尼微
    'youfaladi_yehaiya': 9,                             // 叶海亚 · youfaladi · 阿纳特

    // ══════ JAPAN（35 人，已标 6）══════
    'aizu_pushengshixiang': 16,                         // 蒲生氏乡 · aizu · 鹤之城
    'aki_maoliyuanjiu': 16,                             // 毛利元就 · aki · 吉田郡山
    'anmei_yuwandaqin': 16,                              // 与湾大亲 · anmei · 赤木名城
    'ashikaga_zulizunshi': 14,                          // 足利尊氏 · ashikaga · 京都
    'chosokabe_changzongwobuyuanqin': 16,                // 长宗我部 · chosokabe · 冈丰城
    'date_d_yidazhengzong': 16,                         // 伊达政宗 · date_d · 青叶城
    'echigo_shangshanqianxin': 16,                      // 上杉谦信 · echigo · 春日山
    'edo_dechuanjiakang': 16,                           // 德川家康 · edo · 江户城
    'fujiwara_yuanyijing': 12,                           // 源义经 · fujiwara · 柳之御所
    'fujiwara_xiuheng': 12,                           // 藤原秀衡 · fujiwara · 柳之御所（奥州藤原氏三代当主）
    'gen_minamoto_yoritomo': 12,                     // 源赖朝 · genji · 镰仓（1180年设幕府）
    'gonggu_gonggudaozhu': 15,                           // 麻利芝 · gonggu · 平良
    'hashiba_fengchenxiuji': 16,                         // 丰臣秀吉 · hashiba · 姬路城
    'toyotomi_asai_chacha': 16,                          // 浅井茶茶（淀殿） · toyotomi · 大阪
    'higo_d_juchiwuguang': 14,                           // 菊池武光 · higo_d · 熊本
    'iga_d_baididanbo': 16,                              // 百地丹波 · iga_d · 名张
    'iyo_d_cunshangwuji': 16,                            // 村上武吉 · iyo_d · 松山
    'izumo_shanzhonglujie': 16,                          // 山中鹿介 · izumo · 月山富田
    'jibei2_qingshuizongzhi': 16,                        // 清水宗治 · jibei2 · 备中高松城
    'jinchuan_jinchuanyiyuan': 16,                       // 今川义元 · jinchuan · 骏府
    'kaga_d_xiajianlailian': 16,                         // 下间赖廉 · kaga_d · 金泽
    'kai_wutianxinxuan': 16,                             // 武田信玄 · kai · 躑躅崎馆
    'mino_dagujiji': 16,                                 // 大谷吉继 · mino · 不破关
    'nanbu_nanbuqingzheng': 16,                          // 南部晴政 · nanbu · 根城
    'osumi_ganfujianxu': 16,                             // 肝付兼续 · osumi · 赤尾木城
    'otomo_d_lihuadaoxue': 16,                           // 立花道雪 · otomo_d · 府内
    'owari_zhitianxinchang': 16,                         // 织田信长 · owari · 热田城
    'oda_takigawa': 16,  // 泷川一益
    'sagami_beitiaoshikang': 16,                         // 北条氏康 · sagami · 箱根关
    'sanada_d_zhentianxingcun': 17,                      // 真田幸村 · sanada_d · 上田城
    'satsuma_daojinjiajiu': 16,                          // 岛津家久 · satsuma · 鹿儿岛城
    'shimotsuke_yudougongguanggang': 16,                 // 宇都宫广纲 · shimotsuke · 宇都宫城
    'so_zongyizhi': 16,                                  // 宗义智 · so · 金石城
    'goto_xuanya': 16,                                  // 五岛玄雅 · goto · 五岛（文禄·庆长之役从军、1603 立福江藩）
    'omura_sumitada': 16,                               // 大村纯忠 · omura · 长崎（1571 开港、1580 献港）
    'zhamolin_trimumpala': 15,                          // 特里穆帕拉 · zhamolin · 柯枝（1498 达伽马、1503 柯枝保卫战）
    'putaoya_suosa': 16,                                // 索萨 · putaoya · 澳门（1554 协议）
    'putaoya_almeida': 16,                              // 阿尔梅达 · putaoya · 科伦坡（1505 锡兰）
    'voc_coen': 17,                                     // 科恩 · voc · 班达（1621）
    'mowoer_mukelabuhan': 17,                           // 穆卡拉布汗 · mowoer · 苏拉特（1615）
    'yinggelan_dai': 17,                                // 戴 · yinggelan · 马德拉斯（1639）
    'yinggelan_angjier': 17,                            // 昂吉尔 · yinggelan · 孟买（1668）
    'yinggelan_chanuoke': 17,                           // 查诺克 · yinggelan · 加尔各答（1690）
    'gaolu_dipaerkai': 17,                              // 迪帕尔凯 · gaolu · 马提尼克（1635）
    'wandan_ageng': 17,                                 // 阿贡 · wandan · 万丹（1651–1683 抗荷）
    'voc_speult': 17,                                   // 斯佩尔特 · voc · 安汶（1623 安汶事件）
    'yinggelan_delake': 16,                             // 德雷克 · yinggelan · 普利茅斯（1577–80 环球）
    // 🔴 [2026-11-04] 'xinxibanya_laijiasipi' 已删除（同人并入 xishudongyin_lijiasipi，16 世纪事迹不变）
    'suwa_d_zoufanglaizhong': 16,                        // 诹访赖重 · suwa_d · 高岛
    'taira_pingzhisheng': 12,                            // 平知盛 · taira · 赤间关
    'totomi_jiujingzhongci': 16,                         // 酒井忠次 · totomi · 浜松城
    'yamato_nanmuzhengcheng': 14,                        // 楠木正成 · yamato · 千早城
    'yamato_sakanouenotamuramaro': 8,                    // 坂上田村麻吕 · yamato · 京都
    'yizhi_beigou': 3,                                  // 难升米 · yizhi · 原之辻
    'zhuqian_shaoerzineng': 13,                          // 少贰资能 · zhuqian · 太宰府

    // ══════ GERMANIC（34 人，已标 0）══════
    'danmai_abusalong': 12,                              // 阿布萨隆 · danmai · 哥本哈根
    'danmai_harald': 10,                                 // 蓝牙哈拉尔 · danmai · 耶灵（958–986）
    'danmai_godfred': 9,                                 // 戈德弗雷德 · danmai · 海瑟比（卒 810）
    'gen_albrecht_bear': 12,                             // 阿尔布雷 · asikanani · 勃兰登堡
    'gen_alfred_great': 9,                              // 阿尔弗雷德 · anggelu · 伦敦
    'gen_ansgar': 9,                                    // 安斯加尔 · weixi · 不莱梅
    'gen_casimir_iv': 15,                                // 卡西米尔 · boumeilaniyan · 格但斯克
    'gen_charlemagne': 8,                               // 查理曼 · jialuolin · 亚琛
    'gen_charles_ix': 16,                                // 卡尔九世 · ruidian_yota · 哥德堡
    'gen_charles_martel': 8,                            // 查理马特 · falanji · 科隆
    'gen_civilis': 1,                                   // 西维利斯 · batawei · 乌特勒支
    'gen_domhnall': 9,                                  // 多姆纳尔 · gaer · 都柏林
    'tuomengde_aobulaien': 12,                          // 奥布赖恩 · tuomengde · 利默里克
    'gen_eric_bloodaxe': 10,                             // 埃里克 · weijing_york · 约克
    'gen_frederick_i_nuremberg': 15,                     // 腓特烈一世 · huohengsuolun · 纽伦堡
    'gen_gero_margrave': 10,                             // 杰罗 · wende · 马格德堡
    'gen_henry_borwin': 12,                              // 博尔温 · meikelunbao · 罗斯托克
    'gen_jan_zizka': 15,                                 // 扬杰斯卡 · boximiya · 布拉格
    'gen_julian_apostate': 4,                           // 尤里安 · aersasi · 斯特拉斯堡
    'gen_ludwig_iv': 14,                                 // 路德维希 · pufaerci · 海德堡
    'gen_maximilian': 15,                                // 马克西米 · habusibao · 维也纳
    'gen_mojmir_i': 9,                                  // 莫伊米尔 · damolaweiya · 布尔诺
    'gen_offa_mercia': 8,                               // 奥法 · maixiya · 牛津
    'gen_olaf_skotkonung': 10,                           // 奥拉夫 · nuosi · 乌普萨拉
    'gen_onuist_i': 8,                                  // 奥恩格斯 · piketai · 爱丁堡
    'piketai_calgacus': 1,                    // 卡尔加库斯 · piketai · 斯昆
    'gen_otto_great': 10,                                // 奥托一世 · rierman · 美因茨
    'pelianci_hengli2': 11,
    'gen_stortebeker': 14,                               // 克劳斯 · vitalien · 维斯比
    'gaekwad_damaji': 18,                               // 达马吉 · gaekwad · 帕坦
    'gen_swatopluk': 9,                                 // 斯瓦托 · molaweiya · 奥尔穆茨
    'gen_tassilo_iii': 8,                               // 塔西洛三世 · bafaliya · 雷根斯堡
    'gen_ulrich_augsburg': 10,                           // 乌尔里希 · shiwaben · 奥格斯堡
    'gen_ulrich_jungingen': 15,                          // 容金根 · tiaodun_qishi · 柯尼斯堡
    'gen_willem_juliette': 13,                           // 威廉一世 · didi · 布鲁日
    'gen_william_silent': 16,                            // 威廉奥兰治 · nidelan · 海牙
    'gen_william_wallace': 13,                           // 华莱士 · kanbuliya · 卡莱尔
    'scotland_douglas': 14,  // 道格拉斯
    'scotland_johngraham': 17,               // 格雷厄姆 · scotland · 因弗内斯
    'scotland_hughmackay': 17,               // 麦凯 · scotland · 爱丁堡
    'gen_winkelried': 14,                                   // 温克尔里德 · ruishi · 巴塞尔（1386年森帕赫战役）
    'xiongyati_yannuoshi': 15,                          // 匈雅提亚诺什 · xiongyati · 胡内多阿拉
    'mazhaer_majiashi': 15,                             // 马加什一世 · mazhaer · 布达佩斯
    'mangsite_bulaienbolu': 10,                         // 布赖恩博鲁 · mangsite · 卡舍尔
    'ruidian_si_biergeyaer': 13,                         // 比尔格雅尔 · ruidian_si · 斯德哥尔摩

    // ══════ KOREA（23 人，已标 0）══════
    'baiji_jiebo': 7,                                   // 阶伯 · baiji · 泗沘
    'chen3_jizhun': -2,                                  // 箕准 · chen3 · 大木岳
    'hafsids_abuzakariya': 13,   // 阿布·扎卡里亚 · hafsids · 迦太基
    'rhodes_theophiliscus': -3,   // 提奥菲利斯库斯 · rhodes · 罗得城
    'bactria_euthydemus': -3,   // 欧西德莫斯 · bactria · 蓝氏城
    'achaea_aratus': -3,   // 阿拉托斯 · achaea · 科林斯
    'achaea_philopoemen': -3,   // 菲洛波门 · achaea · 曼丁尼亚
    'aitolia_dorimachus': -3,   // 多里马科斯 · aitolia · 德尔斐
    'zheng_guo_handa': -5,   // 罕达 · zheng_guo · 新郑
    'zhangfeng_jun_zhangfeng': 1,   // 张丰 · zhangfeng_jun · 范阳
    'hou_liang_lv_lvguang': 4,   // 吕光 · hou_liang_lv · 姑臧
    'wang_zheng_wangshichong': 7,   // 王世充 · wang_zheng · 洛阳
    'nanqi_xiaodaocheng': 5,   // 萧道成 · nanqi · 淮安
    'wei_guo_wangsunjia': -6,   // 王孙贾 · wei_guo · 濮阳
    'wei_guo_sunliangfu': -6,   // 孙良夫 · wei_guo · 濮阳
    'gija_joseon_jifou': -3,   // 箕否 · gija_joseon · 平壤
    'hansa_warendorp': 14,   // 瓦伦多普 · hansa · 吕贝克
    'beiliao_yelvchun': 12,   // 耶律淳 · beiliao · 北京
    'didi_ryhove': 16,   // 里霍夫 · didi · 布鲁日
    'hansa_simon_utrecht': 15,   // 西蒙乌得勒支 · hansa · 汉堡
    'chungju_d_quanli': 16,                              // 权栗 · chungju_d · 国原城
    'danluo_jintongjing': 13,                            // 金通精 · danluo · 星主厅
    'donghui_nanlv': -2,                                 // 南闾 · donghui · 德源
    'gaogouli_yizhiwende': 7,                           // 乙支文德 · gaogouli · 平壤
    'gaya_jinshoulu': 1,                                // 金首露 · gaya · 金海
    'goryeo_jianghanzan': 11,                            // 姜邯赞 · goryeo · 开城
    'hui_bunaihou': 3,                                  // 不耐 · hui · 何瑟罗
    'jingcheng_d_yuyouzhao': 15,                         // 鱼有沼 · jingcheng_d · 笼耳
    'joseon_lichenggui': 14,                             // 李成桂 · joseon · 汉城
    'lelang_wangqi': 3,                                 // 王颀 · lelang · 息城
    'luzhou_zhangwenxiu': 8,                            // 张文休 · luzhou · 鸭绿府
    'naju_d_wangjian_wangye': 10,                        // 王礏 · naju_d · 锦城
    'sabeol_jinshimin': 16,                              // 金时敏 · sabeol · 三白
    'sambyeol_lishunchen': 16,                           // 李舜臣 · sambyeol · 鸣梁
    'sheng_d_liyiqi': 16,                                // 李亿祺 · sheng_d · 顺天
    'ssangseong_cuiying': 14,                            // 崔莹 · hai2 · 瀑池
    'woju_yinguan': 12,                                  // 尹瓘 · woju · 咸兴
    'xingliao_dayanlin': 11,                             // 大延琳 · xingliao · 龙湾
    'xinluo_jinyuxin': 7,                               // 金庾信 · xinluo · 金城
    'xinluo_yisifu': 6,  // 异斯夫
    'xuantu_yuangaisuwen': 7,                           // 渊盖苏文 · xuantu · 国内城
    'zhen_zhenxuan': 10,                                 // 甄萱 · zhen · 完山

    // ══════ NUERGAN（9 人，已标 0）—— 2026-08-19 起属 NORTHEAST 东北支文化 ══════
    'ayinu_hushemoquan': 15,                             // 胡奢魔犬 · ayinu · 白老
    'beihai_shamusheyun': 17,                            // 沙牟奢允 · beihai · 宗谷
    'eluoke_amuhaer': 18,                                // 阿穆哈尔 · eluoke · 诺托罗
    'feiyaka_cemutehe': 17,                              // 策穆特赫 · feiyaka · 普禄
    'jilimi_takuna': 13,                                 // 塔库纳 · jilimi · 囊哈儿
    'jilimi_yaerqi': 18,  // 雅尔齐
    'kakizaki_liqiqingguang': 16,                        // 蛎崎庆广 · kakizaki · 胜山馆
    'kuye_kuye_qichayi': 18,                             // 齐查伊 · kuye · 白主
    'nuergan_kangwang': 15,                              // 康旺 · nuergan · 特林

    // ══════ GREEK（7 人，已标 0）—— 2026-08-19 起属 LATIN 拉丁支文化 ══════
    'gen_alexander_great': -4,                           // 亚历山大 · maqidun · 佩拉
    'xiaofulijiya_aerxitis': -4,
    'kanan_azemier': -4,
    'feilisidin_batisi': -4,                            // 巴提斯 · 腓利斯丁 · 加沙（公元前332年加沙围城战守将）                               // 阿泽米尔 · 腓尼基 · 推罗（公元前332年推罗战役守将）                        // 阿尔西提斯 · 小弗里吉亚 · 达斯基利翁
    'gen_city_syracuse': -4,                             // 阿加索克利 · xilagu · 锡拉库萨
    'gen_epaminondas': -4,                               // 伊巴密浓达 · boootiya · 底比斯
    'yipilusi_piluoshi': -3,                              // 皮洛士 · yipilusi · 安布拉基亚
    'gen_leonidas': -5,                                  // 列奥尼达 · lagoniya · 斯巴达
    'gen_themistocles': -5,                              // 地米斯托 · xila · 雅典
    'gen_villaret': 14,                                  // 维拉雷 · luodesi · 罗得城
    'muwaxide_yakubu': 12,
    'varendra_devapala': 9,
    'chatigangren_wumeide': 17,
    'duonaobaojia_tzimiskes': 10,
    'lumiliya_lalashahin': 14,
    'jialiboli_kaluoyang': 13,                           // 卡洛扬 · 加里波利 · 鲁西翁（1206 鲁西翁之战成名 → 13 世纪）
    'yilaka_tundama': 16,
    'xingelana_dawila': 16,
    'gualani_nicolas': 17,
    'xiadunhe_sviatoslav': 10,
    'ternate_babula': 16,
    'sulu_paduka': 15,
    'xishudongyin_lijiasipi': 16,
    'puxiangyindu_albukeerke': 16,
    'xiyindu_batuoluome': 15,
    'jialebi_brasilesuo': 18,
    'gen_boleslaw_brave': 11,
    'gen_topa_inca': 15,
    'gen_bir_hambir': 16,
    'gen_ivan_sratsimir': 14,
    'gen_fasilides': 17,
    'gen_francis_i': 16,
    'gen_sargis_jaqeli': 13,
    'gen_man_singh_tomar': 16,
    'gen_ibrahim_qutb': 16,
    'gen_adityawarman': 14,
    'gen_chan_chak': 10,
    'gen_joao_i': 14,
    'gen_ferdinand_ii': 16,                              // 斐迪南二世 · trastamara · 拉莫塔堡（1452-1516，收复那不勒斯与创立西班牙方阵）
    'gen_seuthes_iii': -4,
    'gen_chabrias': -4,
    'wangdaer_gaisalike': 5,                             // 盖萨里克 · xiluoma · 希波

    // ══════ 封建与全库新增武将成名世纪（57人，史实核定补入）══════
    'xiongren_atila':                    5,     // 阿提拉 · xiongren · 匈人帝国上帝之鞭（在位434-453）
    'talike_talike':                     8,     // 塔里克 · talike · 直布罗陀征服者（711年渡海）
    'sanfoqi_dapunta':                   7,     // 达本陀 · sanfoqi · 三佛齐开国君主（683年立国）
    'gen_panangkaran':                   8,     // 帕南卡兰 · medang · 夏连特拉王朝国王（746-784在位）
    'gen_mihirabhoja':                   9,     // 迷企罗波阇 · gurjara · 普腊蒂哈腊帝国皇帝（836-885在位）
    'zhuluo_lajindela':                  11,    // 拉金德拉一世 · zhuluo · 朱罗帝国大帝远征南洋（1014-1044在位）
    'nuowei_halaer':                     9,     // 哈拉尔一世 · nuowei · 金发哈拉尔统一挪威（872-930在位）
    'sashan_aerdaxier':                  3,     // 阿尔达希尔一世 · sashan · 萨珊波斯开国君主（224-242在位）
    'gen_ezana':                         4,     // 埃扎纳 · ethiopia · 阿克苏姆帝国定教大帝（320-360在位）
    'gen_bolusi':                        -4,    // 波鲁斯 · bulu · 古印度波鲁斯国王对抗亚历山大（公元前326年海达斯佩斯河战役）
    'sijitai_ateas':                     -4,    // 阿泰阿斯 · sijitai · 斯基泰国王（公元前339年阵亡）
    'sijitai_satraces':                  -4,    // 萨特拉克斯 · sijitai · 锡尔河（公元前329年锡尔河战役斯基泰统帅）
    'aswaka_cleophis':                   -4,    // 克莱奥菲斯 · asakaini · 马萨加（公元前327年马萨加战役守帅）
    'aornos_aphrikes':                   -4,    // 阿夫里凯斯 · asakaini · 奥诺斯岩（公元前326年奥诺斯岩围城战守帅）
    'julushi_catanes':                   -4,    // 卡塔涅斯 · julushi · 居鲁士城（公元前329年居鲁士城围攻守帅）
    'halikanasu_memnon':             -4,    // 门农 · 罗得岛 · 哈利卡纳苏斯（公元前334年哈利卡纳苏斯围城战守帅）
    'wukexiya_madates':                  -4,    // 马达泰斯 · wukexiya · 乌克西亚（扎格罗斯及乌克西亚部落首领；旧写「提里巴斯」已改，2026-10-02）
    'dasaleiti_kleitos':                 -4,    // 克莱图斯 · dasaleiti · 佩利昂（公元前335年佩利昂围城战守帅）
    'dibisi_phoinix':                    -4,    // 菲尼克斯 · boootiya · 底比斯（公元前335年底比斯战役守帅）
    'jite_shouling':                     -4,    // 科托罗 · seleisi · 多瑙河渡口（公元前335年多瑙河渡河战役守帅）
    'suogediyana_arimazes':    -4,    // 阿里马泽斯 · suogediyana · 索格狄亚那（公元前327年索格狄亚那岩守将）
    'sute_spitamenes':                   -4,    // 斯皮塔米尼斯 · sute · 诺塔卡（公元前328年粟特起义统帅）
    'jiduoluoxiya_xibiertiwusi':         -4,    // 西比尔提乌斯 · jiduoluoxiya · 普拉（公元前325年吉德罗西亚总督）
    'aolitai_shouling':                  -4,    // 拉托尼斯 · aolitai · 兰巴基亚（公元前325年奥里泰人首领）
    'kamanniya_zongdu':                  -4,    // 阿斯普兰斯 · kamanniyaxingsheng · 卡曼尼亚（公元前325年卡曼尼亚总督）
    'keerman_xierzhan_shoujiang':        -4,    // 霍斯劳 · keerman · 锡尔詹（克尔曼防守将领）
    'zhageluosi_guanjiang':              -4,    // 巴赫拉姆 · zhageluosi · 呼勒万（扎格罗斯关隘守将）
    'lulisitan_shoujiang':               -4,    // 舒特鲁克 · lulisitan · 伊拉姆（埃兰/苏萨守帅）
    'golpayegan_yicheng':                -4,    // 尼扎姆 · golpayegan_diqu · 古尔帕耶甘（波斯腹地要道守将）

    // 🔴 [2026-09-19 主人令「全删除」→「都给我删了」] 拉米亚战争那几位的战役事件已删除，人物记录暂留；
    //    其中**欧迈尼斯已按「都给我删了」连同孤儿势力 kapaduoxiya 一并删除**（见下行注释）。
    'xila_leosthenes':                   -4,    // 莱奥斯塞尼斯 · xila · 普拉塔纳斯（公元前323年普拉塔纳斯战役希腊联军统帅；该战役已删除）
    'maqidun_antipater':                 -4,    // 安提帕特 · maqidun · 普拉塔纳斯/拉米亚（公元前323年普拉塔纳斯战役马其顿守帅；该战役已删除）
    'xila_antiphilus':                   -4,    // 安提菲洛斯 · xila · 克兰农（公元前322年克兰农战役希腊同盟总司令；该战役已删除）
    // 🔴 [2026-09-19 主人令「都给我删了」] 欧迈尼斯（gen_eumenes）的记录已删除 —— 他挂的势力 kapaduoxiya 已删。
    'maqidun_craterus':                  -4,    // 克拉特罗斯 · maqidun · 赫勒斯滂（公元前321年赫勒斯滂战役守帅；该战役已删除）
    'wulaertu_guo_saerdu':               -9,    // 萨尔杜里一世 · wulaertu_guo · 乌拉尔图国王（前9世纪）
    'wuer_wuernamu':                     -21,   // 乌尔纳姆 · wuer · 乌尔第三王朝开国法典创立者（约公元前2112年）
    'fujisi_fujiweng':                   -4,    // 福基翁 · fujisi · 雅典城邦政治家军事家（前4世纪）
    'yilisi_yifeituosi':                 -8,    // 伊菲托斯 · yilisi · 古希腊伊利斯国王恢复奥运会（公元前776年）
    'kushi_amanilunnasi':                -1,    // 阿玛尼伦纳斯 · kushi · 库施独眼女王击退罗马军（约公元前24年）
    'jiaye_punafamo':                    7,     // 普那伐摩 · jiaye · 摩揭陀国王护持菩提伽耶（7世纪初）
    'disidelusi_disidelusi':             2,     // 罗马帝国武将 · disidelusi · 罗马阿非利加行省竞技场督造官（2世纪）
    'yisatisi_yisatisi':                 -6,    // 伊萨提斯 · yisatisi · 古波斯行省总督（前6世纪）
    'yisatisi_falukezhade':              7,     // 法鲁克扎德 · yisatisi · 萨珊波斯末期将领（7世纪中叶）
    'keernuwaye_geladelong':             5,     // 格拉德隆 · keernuwaye · 凯尔特布列塔尼科努瓦耶国王（5世纪）
    'gen_henry_v':                       15,    // 亨利五世 · yinggelan · 阿金库尔战役英王（1415年成名）
    'gen_baodewen_iv':                   12,    // 鲍德温四世 · yelusalengwg · 耶路撒冷麻风王蒙吉萨战役（1177年成名）
    'mamuluke_baibaisi':                 13,    // 拜巴尔斯 · mamuluke · 马穆鲁克阿音札鲁特击退蒙古（1260年成名）
    'gen_vladimir_andreyevich':          14,    // 勇者弗拉基米尔 · xieerpuhuofu_gongguo · 库利科沃战役伏击奇功（1380年成名）
    'gen_parameswara':                   15,    // 拜里米苏拉 · malacca · 马六甲苏丹国开国君主（约1400年成名）
    'pandiya_jiatawaerman':              13,    // 贾塔瓦尔曼 · pandiya · 潘地亚王朝复兴雄主（1251-1268在位）
    'gen_sundjata':                      13,    // 松迪亚塔 · manding · 马里帝国开国狮父（1235年吉里纳之战）
    'aolisha_anatabamo':                 12,    // 阿纳塔跋摩 · aolisha · 东恒伽王朝国王建造太阳神庙（12世纪）
    'gen_jasawchan':                     8,     // 亚斯纳昌 · maya · 玛雅蒂卡尔第二十任君主打败卡拉克穆尔（682-734在位，8世纪）
    'gen_pakal':                         7,     // 帕卡尔 · maya · 帕伦克大帝（603-683，7世纪）
    'gen_saguamanchica':                 15,    // 萨瓜曼奇卡 · muisca · 穆伊斯卡联合酋长（1470-1490在位）
    'gen_pachacuti':                     15,    // 帕查库提 · tawantinsuyu · 印加帝国缔造者（1438-1471在位）
    'pomeilaniya_bogislaw':              15,    // 博吉斯拉夫十世 · pomeilaniya · 波美拉尼亚公国统帅（1474-1523在位）
    'gen_kaernute_kotuatousi':           1,     // 科图阿图斯 · kaernute · 高卢卡努特部落抗罗马首领（公元1世纪）
    'bolan_suobiesiji':                  17,    // 扬三世·索别斯基 · bolan · 维也纳之战翼骑兵冲锋（1683年解围）
    'xibanya_pisaluo':                   16,    // 皮萨罗 · xibanya · 西班牙征服印加帝国（1532年成名）
    'xibanya_aerwa': 16,                     // 阿尔瓦公爵 · xibanya · 布鲁塞尔（米尔贝格 1547）
    'wende_johnfriedrich': 16,               // 约翰腓特烈 · wende · 马格德堡
    'wende_hengist': 5,                      // 亨吉斯特 · wende · 马格德堡
    'old_saxons_hessi': 8,  // 赫西
    'wende_heinrich_loewe': 12,              // 狮子亨利 · wende · 不伦瑞克
    'gen_cuauhtemoc':                    16,    // 库奥特莫克 · aztec · 阿兹特克抵抗西班牙末代君主（1520-1521成名）
    'maya_balaj_chan_kawiil': 7,   // 巴拉吉坎卡维尔 · maya
    'xibanya_don_juan': 16,   // 唐胡安 · xibanya
    'genji_yoshinaka': 12,   // 木曾义仲 · genji
    'luosi_mstislav_bold': 13,   // 勇者姆斯季斯拉夫 · luosi
    'putaoya_vasco_da_gama': 16,   // 达伽马 · putaoya
    'nuowei_leif': 11,   // 莱夫埃里克松 · nuowei
    'nuowei_karlsefni': 11,   // 卡尔塞夫尼 · nuowei
    'falanji_robert_i': 10,   // 纽斯特里亚的罗贝尔 · falanji
    'yinggelan_stephen': 12,   // 布洛瓦的斯蒂芬 · yinggelan
    'ruidian_bjorn': 9,   // 比约恩 · ruidian_si
    'danmai_ragnar': 9,   // 拉格纳 · danmai
    'weiershi_vortigern': 5,   // 沃蒂根 · subroman_britain
    'baizanting_alexios_i': 11,   // 阿莱克修斯一世 · baizanting
    'aztec_moctezuma_ii': 16,   // 蒙特祖玛二世 · aztec
    'kong_d_ranqiu': -5,   // 冉求 · kong_d
    'gengshi_liuyan': 1,   // 刘縯 · gengshi
    'jiangqi_jiangziya': -11,   // 姜子牙 · jiangqi
    'jiangqi_guanzhong': -7,   // 管仲 · jiangqi
    'yue_fanli': -5,   // 范蠡 · yue
    'han_d_zhangliang': -3,   // 张良 · han_d
    'han_d_caocan': -3,   // 曹参 · han_d
    'han_d_kouxun': 1,   // 寇恂 · donghan
    'han_d_jiafu': 1,   // 贾复 · donghan
    'sunwu_d_lukang': 3,   // 陆抗 · sunwu_d
    'xijin_yanghu': 3,   // 羊祜 · xijin
    'dongjin_taokan': 4,   // 陶侃 · dongjin
    'liusong_wangzhene': 5,   // 王镇恶 · liusong
    'nan_liang_wangsengbian': 6,   // 王僧辩 · nan_liang
    'dangxiang_yebeima': 11,   // 叶悖麻 · dangxiang
    'tang_lixiaogong': 7,   // 李孝恭 · tang
    'tang_yuchijingde': 7,   // 尉迟敬德 · tang
    'tang_zhangrenyuan': 8,   // 张仁愿 · tang
    'qifu_d_guoren': 4,   // 乞伏国仁 · qifu_d
    'qifu_d_qiangui': 4,   // 乞伏乾归 · qifu_d
    'qifu_d_tanda': 5,   // 乞伏昙达 · qifu_d
    'nanqi_yuanchongzu': 5,   // 垣崇祖 · nanqi
    'nanqi_zhoupanlong': 5,   // 周盘龙 · nanqi
    'nanqi_chenxianda': 5,   // 陈显达 · nanqi
    'yangwu_lishenfu': 9,   // 李神福 · yangwu
    'yangwu_zhouben': 10,   // 周本 · yangwu
    'yangwu_xuwen': 10,   // 徐温 · yangwu
    'tokugawa_honda_tadakatsu': 16,   // 本多忠胜 · tokugawa
    'tokugawa_ii_naomasa': 16,   // 井伊直政 · tokugawa
    'tokugawa_sakakibara': 16,   // 榊原康政 · tokugawa
    'nidelan_maurits': 16,   // 毛里茨 · nidelan
    'nidelan_tromp': 17,   // 特龙普 · nidelan
    'nidelan_ruyter': 17,   // 鲁伊特 · nidelan
    'boximiya_otakar_ii': 13,   // 奥托卡二世 · boximiya
    'boximiya_jiri': 15,   // 伊日 · boximiya
    'boximiya_jan_luxembourg': 14,   // 卢森堡的约翰 · boximiya
    'danmai_valdemar_i': 12,   // 瓦尔德马一世 · danmai
    'danmai_valdemar_ii': 13,   // 瓦尔德马二世 · danmai
    'danmai_margrete_i': 14,   // 玛格丽特一世 · danmai
    'kongque_bindusara': -3,   // 宾头娑罗 · kongque
    'kongque_ashoka': -3,   // 阿育王 · kongque
    'guishuang_yangaozhen': 1,   // 阎膏珍 · guishuang
    'kanata_krishnadevaraya': 16,   // 克里希纳德瓦拉亚 · kanata
    'kanata_bukka_i': 14,   // 布卡一世 · kanata
    'kanata_devaraya_ii': 15,   // 提婆罗耶二世 · kanata
    'gujarat_mahmud_begada': 15,   // 马茂德贝格达 · gujarat
    'gujarat_bahadur_shah': 16,   // 巴哈杜尔沙 · gujarat
    'gujarat_malik_ayaz': 16,   // 马利克阿亚兹 · gujarat
    'gu_aiji_ahmose_i': -16,   // 雅赫摩斯一世 · gu_aiji
    'gu_aiji_seti_i': -13,   // 塞提一世 · gu_aiji
    'gu_aiji_horemheb': -14,   // 霍伦海布 · gu_aiji
    'florence_hawkwood': 14,   // 霍克伍德 · florence
    'florence_ferrucci': 16,   // 费鲁奇 · florence
    'jiatailuoniya_ramon_iii': 12,   // 拉蒙·贝伦格尔三世 · jiatailuoniya
    'jiatailuoniya_ramon_iv': 12,   // 拉蒙·贝伦格尔四世 · jiatailuoniya
    'jiatailuoniya_lauria': 13,   // 罗杰·德·劳里亚 · jiatailuoniya
    'corinth_timoleon': -4,   // 提莫莱昂 · corinth
    'corinth_periander': -6,   // 佩里安德 · corinth
    'corinth_aristeus': -5,   // 阿里斯特乌斯 · corinth
    'taimier_shivaji': 17,   // 希瓦吉 · taimier
    'taimier_bajirao': 18,   // 巴吉拉奥一世 · taimier
    'taimier_mahadaji': 18,   // 马哈达吉·辛迪亚 · taimier
    'siam_uthong': 14,   // 乌通王 · siam
    'siam_samphraya': 15,   // 波隆摩罗阇二世 · siam
    'siam_kosalek': 17,   // 科沙勒 · siam
    'machu_xudexun': 10,   // 许德勋 · machu
    'machu_qinyanhui': 10,   // 秦彦晖 · machu
    'machu_liqiong': 9,   // 李琼 · machu
    'gen_lautaro':                       16,    // 劳塔罗 · mapuche · 马普切抗西班牙反殖民统帅（1553年图卡佩尔战役）
    'gen_arariboia':                     16,    // 阿拉里博亚 · tupi · 图皮南巴部落酋长（16世纪）
    'gen_tibirica':                      16,    // 蒂巴里萨 · 巴西图皮尼金酋长（16世纪）
    'gen_chicomacatl':                   16,    // 奇科马卡特 · tuotuonake · 托托纳克胖酋长联络科尔特斯（1519年）
    'gen_hatuey':                        16,    // 哈土依 · taino · 加勒比泰诺人反抗西班牙首领（1511年）
    'gen_bentejui':                      15,    // 本特胡伊 · guanche · 加那利柏柏尔关切人抵抗卡斯蒂利亚首领（1483年）
    'gen_hurao':                         17,    // 胡劳 · chamorro · 关岛查莫罗反抗西班牙首领（1671年围攻阿加尼亚）
    'gen_noli':                          15,    // 诺利 · putaoya · 佛得角航海探险总督（1462年成名）
    'gen_tome_sousa':                    16,    // 托梅·德·索萨 · baiyiya · 葡萄牙首任巴西总督建立萨尔瓦多（1549年）
    'gen_cortes':                        16,    // 科尔特斯 · tuotuonake · 1519 韦拉克鲁斯登陆、征服阿兹特克
    'gen_velazquez':                     16,    // 贝拉斯克斯 · taino · 1519 哈瓦那建城、古巴征服
    'gen_martim_afonso':                 16,    // 马丁阿方索 · putaoya · 1532 圣维森特建镇
    'gen_morosini':                      17,    // 莫罗西尼 · kelite · 1669 干地亚守城
    'gen_caffa_consul':                  14,    // 斯夸尔 · kelimiya · 热那亚卡法领事（Squarciafico 家族）
    'gen_nur_ad_din':                    12,    // 努尔丁 · antiaokegongguo · 叙利亚抗十字军
    'gen_abgar':                          1,    // 阿布加尔 · aosiruowen · 奥斯若恩王
    'gen_bonifatius':                     5,    // 博尼法提乌斯 · xiluoma · 罗马阿非利加守将
    'gen_cipriano_figueiredo':           16,    // 西普里亚诺 · yasuer · 亚速尔群岛抵抗西班牙名督（1581年萨尔加战役）
    'liaozu_saitatila':                  16,    // 赛塔提腊 · liaozu · 澜沧王国迁都万象抗缅雄主（1548-1571在位）
    'kanata_lamalaya':                   16,    // 阿里亚·拉玛·拉亚 · kanata · 维奢耶那伽罗王朝塔利科塔战役（1565年）
    'adile_adilesha':                    16,    // 尤素福·阿迪勒·沙阿 · adile · 比贾布尔苏丹国开国君主（1489-1510成名）
    'foluolida_meinendeshi':             16,    // 佩德罗·梅嫩德斯 · foluolida · 建立圣奥古斯丁（1565年成名）
    'meitai_hagenba':                    17,    // 哈根巴（Khagemba） · meitai · 曼尼普尔梅泰王国雄主（1597-1652在位）
    'aimala_katali':                     18,    // 图帕克·卡塔里 · aimala · 艾马拉原住民起义围攻拉巴斯（1781年）
    'gen_maha_thiha_thura':              18,    // 摩诃悉都 · miandian · 缅甸贡榜王朝清缅战争名将（1765-1769年成名）
    'panfeiliya_apollonios':             -3,    // 阿波罗尼奥斯 · panfeiliya · 佩尔格（圆锥曲线论作者）
    'hesitiya_yiasong':               -4,    // 伊阿宋（费莱的伊阿宋） · hesitiya · 佩利纳（前4世纪色萨利霸主，公元前375年统一色萨利）
    'hekaniya_artabazos':             -4,    // 阿尔塔巴佐斯 · hekaniya · 兹拉卡塔（前4世纪波斯宿将，大流士三世死后坐镇赫卡尼亚）
    'baihaliye_djedkhonsu':              -6,    // 杰德孔苏 · baihaliye · 拜哈里耶（第二十六王朝绿洲总督）
    'kuida_chakar':                      15,    // 恰卡尔 · kuida · 奎达（俾路支英雄）
    'zhalange_barsaentes':               -4,    // 巴尔塞恩特斯 · zhalange · 扎兰格（德兰吉亚总督）
    'shiyuzu_aolaqiuzhang':              -4,    // 阿波罗多洛斯 · shiyuzu · 奥拉（公元前325年食鱼族阻截尼阿库斯舰队）
    'maikelan_punong':                   10,    // 普农 · maikelan · 特尔巴特（俾路支霍特氏族传说英雄，约10世纪）
    'sumeier_nabopalasa':                -7,    // 那波帕拉萨 · sumeier · 乌鲁克（前626年于乌鲁克击败亚述驻军创立新巴比伦帝国）
    'wuer_boshasha':                     -6,    // 伯沙撒 · wuer · 乌尔城（新巴比伦摄政王坐镇乌尔与下游防区）
    'guyashu_tigelate':                  -8,    // 提格拉特 · guyashu · 亚述城（提格拉特帕拉沙尔三世，前746年于亚述城即位创立常备军）
    'xikesuosi_samutike':                -7,    // 萨姆提克 · xikesuosi · 阿瓦里斯（萨姆提克一世，驱逐亚述驻军统一埃及）
    'dibisi_tahaerka':                   -7,    // 塔哈尔卡 · dibisi · 瓦塞特（埃及第二十五王朝法老，驻瓦塞特北抗亚述）
    'heti_alialate':                     -4,    // 阿里阿拉特 · heti · 哈图沙（卡帕多细亚国王阿里阿拉特一世）
    'aiji_neiketaneibu':                 -4,    // 内克塔内布 · aiji · 孟菲斯（埃及第三十王朝开国法老，前373年于孟菲斯防线大破波斯大军）
    'shang_weiwuji':                     -3,    // 魏无忌 · shang · 安阳（战国信陵君，前257年于安阳夺晋鄙军救赵破秦）
    'yamaxun_faernake':                  -2,    // 法尔纳克 · yamaxun · 忒弥斯基拉（本都国王法尔纳克一世，统辖忒弥斯基拉并克锡诺普）
    'teluoyi_maniya':                    -5,    // 马尼亚 · teluoyi · 特洛伊（达达诺斯女副总督，镇守伊利昂与特洛阿斯）
    'ailan_julushi':                     -6,    // 居鲁士二世 · ailan · 苏萨（波斯帝国创立者，定都苏萨）
    'zhou_jifu':                         -9,    // 吉甫 · zhou · 岐山（西周太师尹吉甫，前823年自岐周统周六师北伐猃狁）
    'yin_yuejin':                         3,    // 乐进 · yin · 朝歌（建安十年攻拔朝歌斩严敬）
    'xibolai_majiabi':                   -2,    // 犹大马加比 · xibolai · 耶路撒冷（前164年率义军收复耶路撒冷）
    'bfe_rusa_i': -8,   // 2026-10-25 按经典战 -714 年补
    'bfe_qijie': -3,   // 2026-10-25 按经典战 -279 年补
    'bfe_chuzi': -3,   // 2026-10-25 按经典战 -284 年补
    'bfe_lifu': -3,   // 2026-10-25 按经典战 -251 年补
    'bfe_touman': -3,   // 2026-10-25 按经典战 -215 年补
    'bfe_xiangliang': -3,   // 2026-10-25 按经典战 -208 年补
    'bfe_crassus': -1,   // 2026-10-25 按经典战 -53 年补
    'bfe_zhanghe': 3,   // 2026-10-25 按经典战 215 年补
    'bfe_andragoras': -3,   // 2026-10-25 按经典战 -238 年补
    'bfe_mendenus': -4,   // 2026-10-25 按经典战 -329 年补
    'bfe_erigius': -4,   // 2026-10-25 按经典战 -328 年补
    'bfe_shulezhong': 1,   // 2026-10-25 按经典战 91 年补
    'bfe_zhangping': -3,   // 2026-10-25 按经典战 -205 年补
    'bfe_wangjing': 3,   // 2026-10-25 按经典战 255 年补
    'bfe_wangyan': 4,   // 2026-10-25 按经典战 311 年补
    'bfe_zhanghedu': 4,   // 2026-10-25 按经典战 350 年补
    'bfe_murongbao': 4,   // 2026-10-25 按经典战 395 年补
    'bfe_yangyu': 6,   // 2026-10-25 按经典战 529 年补
    'bfe_vahan': 7,   // 2026-10-25 按经典战 636 年补
    'bfe_likaigu': 7,   // 2026-10-25 按经典战 698 年补
    'bfe_abdullah_ali': 8,   // 2026-10-25 按经典战 754 年补
    'bfe_leo_phokas': 10,   // 2026-10-25 按经典战 917 年补
    'bfe_bulcsu': 10,   // 2026-10-25 按经典战 955 年补
    'bfe_liurenshan': 10,   // 2026-10-25 按经典战 957 年补
    'bfe_chengong': 11,   // 2026-10-25 按经典战 1052 年补
    'bfe_muhammad_ghur': 12,   // 2026-10-25 按经典战 1191 年补
    'bfe_youxian': 13,   // 2026-10-25 按经典战 1239 年补
    'bfe_umar': 13,   // 2026-10-25 按经典战 1288 年补
    'bfe_chagatai': 13,   // 2026-10-25 按经典战 1221 年补
    'bfe_kniprode': 14,   // 2026-10-25 按经典战 1370 年补
    'bfe_suleiman_pasha': 15,   // 2026-10-25 按经典战 1475 年补
    'bfe_frederick_iii': 15,   // 2026-10-25 按经典战 1485 年补
    'bfe_yibula': 16,   // 2026-10-25 按经典战 1510 年补
    'bfe_takayutpi': 16,   // 2026-10-25 按经典战 1538 年补
    'bfe_mingyiswa': 16,   // 2026-10-25 按经典战 1593 年补
    'bfe_potocki': 17,   // 2026-10-25 按经典战 1648 年补
    'bfe_fuquan': 17,   // 2026-10-25 按经典战 1690 年补
    'bfe_tsering_dondub': 18,   // 2026-10-25 按经典战 1720 年补
    'bfe_zengguoquan': 19,   // 2026-10-25 按经典战 1862 年补
    'bfe_xiaoceling': 18,   // 2026-10-25 按经典战 1731 年补
    'bfe_mahathammaracha': 16,   // 2026-10-25 按经典战 1569 年补
    'bfe_quzhisheng': 7,   // 2026-10-25 按经典战 640 年补
    'bfe_arslan_shah': 12,   // 2026-10-25 按经典战 1117 年补
    'bfe_bogislaw_i': 12,   // 2026-10-25 按经典战 1184 年补
    'bfe_wanggeon': 10,   // 2026-10-25 按经典战 927 年补
    'bfe_oda_nobuhide': 16,   // 2026-10-25 按经典战 1548 年补
    'bfe_liuping': 11,   // 2026-10-25 按经典战 1040 年补
    'bfe_taobao': 4,   // 2026-10-25 按经典战 320 年补
    'bfe_ashina_duzhi': 7,   // 2026-10-25 按经典战 680 年补
    'bfe_achaemenes': -5,   // 2026-10-25 按经典战 -480 年补
    'bfe_huyan_wang': 1,   // 2026-10-25 按经典战 73 年补
    'bfe_ukita_hideie': 16,   // 2026-10-25 按经典战 1592 年补
    'bfe_todo_takakage': 16,   // 2026-10-25 按经典战 1597 年补
    'bfe_sogo_kazumasa': 16,   // 2026-10-25 按经典战 1582 年补
    'bfe_ashina_yoshihiro': 16,   // 2026-10-25 按经典战 1589 年补
    'bfe_wanggao': 16,   // 2026-10-25 按经典战 1574 年补
    'bfe_aulax': 10,   // 2026-10-25 按经典战 969 年补
    'feilisidin_geliya': -11,   // 2026-10-25 按经典战 -1025 年补
    'haikou_maohaifeng': 16,   // 2026-10-25 按岑港 1558 年补
    'handong_liuheita': 7,   // 2026-10-25 按 622 洺水年补
    'bfe_sinan_pasha': 16,
    'bfe_qutlugh_khwaja': 13,
    'khoshut_lhasang': 17,
    'yuan_nahachu': 14,
    'baiji_shenjian': 10,
    'dayan_cuiqianyou': 8,
    'ethiopia_lebnadengel': 16,
    'houhan_lishouzhen': 10,
    'dulan_azimuhan': 19,
    'buni_mathos': -3,
    'tang_qikerang': 9,
    'xiongnu_hunxiewang': -2,
    'khon_wangzun': 14,
    'dulan_muzaffarkhan': 19,
    'qin_hengyi': -3,
    'dajin_wanyaneke': 13,
    'kuman_tugorkan': 11,
    'kuman_oleshky_boniak': 11,  // 博尼亚克
    'baizanting_diaofeilusi': 9,
    'zhelouqi_puliteweilajie': 12,
    'baojian_herman': 13,
    'qi_tianji': -4,
    'yuenan_ruanguangzuan': 18,
    'osman_kapadan': 18,
    'bfe_andronikos_komnenos': 12,
    'tujue_abo_dagan': 8,
    'xiongnu_yizhixie': -2,
    'luosi_svyatopolk': 11,
    'shu_masu': 3,
    'dajin_wanyan_zhongde': 13,
    'halapeng_yiba': 13,
    'yuan_shidielibisi': 14,
    'muwaxide_axatafu': 13,
    'gepids_cunimund': 6,
    'uesugi_chaoding': 16,
    'tujishi_tuhuoxian': 8,
    'dongjin_simachi': 4,
    'zhao_zhaokuo': -3,
    'kalbids_ibnhawwas': 11,
    'zhanger': -3,   // 张耳（前 3 世纪：前 207 巨鹿）
    'gaogouli_liuli': 1,   // 琉璃明王（1 世纪：3 年迁都国内城）
    'otomo_sorin': 16,   // 大友宗麟（16 世纪）
    'ming_shenyourong': 17,   // 沈有容（17 世纪：1604 澎湖）
    'bfe3_67': 2,   // 王国 · liangzhou · 姑臧（2 世纪：188 围陈仓，成名于凉州之乱）
    'yinggelan_lionheart': 12,
    'yinggelan_henryii': 12,
    'yinggelan_clare': 12,
    'yinggelan_fastolf': 14,
    'weiershi_arthur': 6,
    'yinggelan_lancelot': 5,
    'yinggelan_gawain': 6,
    'weiershi_mordred': 6,
    'yinggelan_tristan': 6,
    'yinggelan_robinhood': 12,
    'yinggelan_littlejohn': 12,
    'yinggelan_nottingham': 12,
    'yinggelan_friartuck': 12,
    'yinggelan_aethelfrith': 6,
    'yinggelan_tostig': 11,
    'gaolu_conqueror': 11,
    'gaolu_roland': 8,
    'gaolu_reynald': 12,
    'gaolu_lahire': 14,
    'gaolu_alencon': 15,
    'gaolu_bertrand': 14,
    'gaolu_demetz': 14,
    'gaolu_josselyne': 14,
    'gaolu_graville': 14,
    'gaolu_richemont': 14,
    'nuowei_hardrada': 11,
    'nuowei_erikred': 10,
    'nuowei_hrolf': 9,
    'nuowei_ulf': 11,
    'nuowei_halldor': 11,
    'nuowei_kalf': 10,
    'nuowei_finn': 10,
    'nuowei_einar': 10,
    'kasidiliya_sancho': 11,
    'xibanya_orellana': 16,
    'xibanya_gonzalo': 16,
    'yuenan_lelai': 14,
    'yuenan_letrien': 14,
    'yuenan_luunhanchu': 13,
    'yuenan_buibi': 11,
    'chenla_suryavarman': 10,
    'chenla_jayaviravarman': 11,
    'chenla_udayaditya': 11,
    'feierganna_qutlugh': 15,
    'jinzhang_tokhtamysh': 14,
    'jinzhang_urus': 14,
    'inca_huayna': 15,
    'han_liubiao': 2,
    'han_yanbaihu': 2,
    'han_yuji': 2,
    'baibo_zhangjue': 2,
    'ethiopia_abraha': 6,
    'ethiopia_yekuno': 13,
    'shiwaben_barbarossa': 12,
    'wende_siegfried': 8,
    'kelimiya_embriaco': 12,
    'lunbadi_sforza': 15,
    'maqidun_hephaistion': -3,
    'maqidun_nearchos': -3,
    'manzheboyi_radenwijaya': 13,
    'manzheboyi_jayanegara': 13,
    'luosi_yury': 12,
    'wulaertu_mleh': 12,
    'wulaertu_stephan': 12,
    'gelujiya_ivane': 12,
    'gelujiya_zakare': 12,
    'gurjara_chand': 12,
    'gurjara_sanyogita': 12,
    'kanata_amoghavarsha': 9,
    'xiongren_bleda': 4,
    'bolan_zawisza': 14,
    'sashan_khosrow': 6,
    'baojialiya_konstantin': 13,
    'osman_selim': 15,
    'mazhaer_toldi': 14,
    'womaya_musa': 7,
    'aztec_itzcoatl': 14,
    'bogendi_jacqueline': 15,
    'jiaohuangguo_leoi': 5,
    'nanchou_kitabatake': 14,
    'sashan_shah': 7,
    'abasi_imam': 9,
    'gaolu_bureau': 14,
    'gaolu_lorrain': 14,
    'gaolu_jeannehachette': 15,
    'ethiopia_eleni': 15,
    'bolan_maria': 14,
    'han_fengting': -3,
    'qi_luzhonglian': -3,
    'song_bizaiyu': 12,
    'shu_mengda': 2,
    'ming_d_wuweizhong': 16,
    'longwu_zhengzhilong': 17,
    'ming_d_tanlun': 16,
    'han_zhao_liuyao': 3,
    'song_lixianzhong': 12,
    'taiping_yangxiuqing': 19,
    'han_lubode': -1,
    'wei_xuchu': 2,
    'chuguo_yangyouji': -6,
    'chuguo_doubobi': -7,
    'chuguo_pandang': -5,
    'shu_zhangyi': 2,
    'shu_hezhi': 2,
    'shu_wulan': 2,
    'cen_d_cenyunhan': 16,
    'safawei_d_tahmasp': 16,
    'chu_sunfu': 3,
    'han_d_pengyue': -2,   // 彭越 · 梁王（卒前196）
    'shu_haopu': 3,
    'wu_taohuang': 3,
    'han_d_wuyang': -3,
    'tuoba_weijingxin': 6,
    'zhangchu_chensheng': -3,
    'desheng_liutong': 15,
    'wuzhou_wangwenjin': 7,
    'liusong_tanshao': 5,
    'ming_d_wanghuazhen': 17,   // 王化贞
    'gaogouli_yangwanchun': 7,   // 杨万春
    'gen_fernan_gonzalez': 10,   // 费尔南·冈萨雷斯
    'safuyi_daen': 18,   // 道恩
    'gen_geraldo_sem_pavor': 12,   // 无畏者吉拉尔多
    'osman_muhtar_pasha': 19,   // 穆赫塔尔帕夏
    'gaolu_tuweinuo': 19,   // 图韦诺
    'xibanya_menacho': 19,   // 梅纳乔
    'gen_ignacio_loyola': 16,   // 罗耀拉
    'xiwasi_burhandin': 14,   // 布尔汉丁
    'mengguqieke_bahramshah': 12,   // 巴赫拉姆沙
    'malwan_ibn_marwan': 9,   // 伊本·马尔万
    'oda_kukiyoshitaka': 16,   // 九鬼嘉隆
    'putaoya_duarte_coelho': 16,   // 杜阿尔特·科埃略
    'xibanya_sarmiento': 16,   // 萨米恩托
    'xibanya_alvarado': 16,   // 阿尔瓦拉多
    'xibanya_hurtado_mendoza': 16,   // 赫塔多·门多萨
    'hojo_shimizuyasuhide': 16,   // 清水康英
    'sumuroyi_sumuroy': 17,   // 苏穆罗伊
    'toyotomi_horiuchiujiyoshi': 16,   // 堀内氏善
    'han_d_sunang': -2,
    'tang_malin': 8,   // 马璘
    'tang_duanxiushi': 8,   // 段秀实
    'hou_liang_liuzhijun': 10,   // 刘知俊
    'song_weisheng': 12,   // 魏胜
    'tang_litongjie': 9,   // 李同捷
    'han_d_gengkui': 1,   // 耿夔
    'han_d_cuishi': 2,   // 崔寔
    'liao_d_yelniehu': 12,   // 耶律聂呼
    'tang_zhanggongjin': 7,   // 张公谨
    'han_d_lianfan': 1,   // 廉范
    'han_d_jiazong': 1,   // 贾宗
    'han_d_wangbiao': 1,   // 王彪
    'tang_luoyi': 9,   // 骆怡
    'tang_zhaorongguo': 9,   // 赵荣国
    'han_d_yiquanguo': -1,   // 义渠安国
    'adiyabeina_yizhatesi': 1,   // 伊扎特斯
    'mazhaer_xiongyatilasiluo': 15,   // 匈雅提拉斯洛
    'xila_hagenong': -5,   // 哈格农
    'xila_nixiyasi': -5,   // 尼西亚斯
    'xila_feiluokelisi': -5,   // 菲洛克利斯
    'baizanting_peiteluonasi': 9,   // 佩特罗纳斯
    'bolan_aoboerqike': 14,   // 奥波尔奇克
    'bolan_laishenqinsiji': 18,   // 莱什琴斯基
    'ruidian_si_mona': 18,   // 默纳
    'ruidian_si_lili': 18,   // 利利
    'luosi_siweinieerde': 10,   // 斯维涅尔德
    'eluosi_diguo_pashenkefu': 17,   // 帕什科夫
    'eluosi_diguo_bieketuofu': 17,   // 别克托夫
    'gesake_bulawen': 18,   // 布拉温
    'litaowan_dashenkeweiqi': 16,   // 达什克维奇
    'moerdaweiya_lepushenneiyanu': 16,   // 勒普什内亚努
    'moerdaweiya_lupu': 17,   // 卢普
    'putaoya_meineisaisi': 15,   // 梅内塞斯
    'suolun_mabudai': 17,   // 玛布岱
    'suolun_guiguda': 17,  // 桂古达尔
    'manzhou_d_sabusu': 17,   // 萨布素
    'joseon_shenla': 16,   // 申砬
    'joseon_liyi': 16,   // 李镒
    'joseon_jinxie': 16,   // 金澥
    'shunga_danatipo': -1,   // 达那提婆
    'mowoer_sadatehan': 18,   // 萨达特汗
    'cueva_panjiyake': 16,   // 潘基亚科
    'han_d_wangji': -2,   // 王吉
    'tang_baizhizhen': 8,   // 白志贞
    'qianshu_wangzongshou': 9,   // 王宗寿
    'tang_changhe': 7,   // 常何
    'tang_ligaoqian': 7,   // 李高迁
    'dali_gaoliangcheng': 12,   // 高量成
    'dali_gaozhisheng': 11,  // 高智升
    'tang_chendaci': 8,   // 陈大慈
    'shu_wangsi': 3,   // 王嗣
    'tang_xianyushuming': 8,   // 鲜于叔明
    'tang_guyanhui': 9,   // 顾彦晖
    'manzhou_d_dongtianbi': 18,   // 董天弼
    'tang_zhangchengjian': 8,   // 张丞简
    'tang_xiechongben': 9,   // 谢崇本
    'song_xielin': 11,   // 谢麟
    'song_zhangjianhou': 12,   // 张建侯
    'wuyue_caogui': 9,   // 曹圭
    'wuyue_caoxin': 9,   // 曹信
    'tang_tianjun': 9,   // 田頵
    'tang_qinyan': 9,   // 秦彦
    'chalkidike_lasiteniesi': -4,   // 拉斯特涅斯
    'chalkidike_outikelatesi': -4,   // 欧提克拉特斯
    'naxos_lgedamisi': -6,   // 吕格达米斯
    'phokis_feiluomoluosi': -4,   // 菲洛墨洛斯
    'phokis_aonuomakusi': -4,   // 奥诺马库斯
    'etruria_porsena': -6,
    'etruria_tolumnius': -5,
    'wuguobu_hunchang': 11,   // 浑敞
    'jienei_keyikongboluo': 13,   // 科伊孔博罗
    'kaabu_dilamakan': 13,   // 蒂拉马坎
    'songhai_sonni_ali': 15,   // 索尼·阿里
    'kano_kanajeji': 14,   // 卡纳杰吉
    'zazzau_amina': 16,   // 阿米娜
    'bornu_aluma': 16,   // 伊德里斯·阿卢马
    'ayier_agaba': 17,   // 阿加巴
    'banbala_bidun': 18,   // 比顿·库利巴利
    'balti_alixieerhan': 17,   // 阿里谢尔汗
    'qingyuan_yijun_ounanxi': 13,   // 欧南喜
    'zhenghe_yijun_huanghua': 13,   // 黄华
    'latin_empire_diaili': 13,   // 蒂埃里
    'anjou_luyisanshi': 15,   // 路易三世
    'pisa_manfuleidi': 14,   // 曼弗雷迪
    'aqimeinide_aerxitesi': -4,   // 阿尔西特斯
    'baizanting_likaliao': 13,   // 利卡里奥
    'lagoniya_kelierlidasi': -5,   // 克利尔里达斯
    'gaolu_wulixi': 19,   // 乌里希
    'yinggelan_yuehanjifade': 13,   // 约翰吉法德

    'mulabite_abubakr': 11,   // 阿布贝克尔
    'inca_apocamac': 15,   // 阿波卡马克
    'xibanya_cordoba': 16,   // 科尔多瓦
    'xibanya_jufre': 16,   // 胡弗雷
    'putaoya_raposo': 17,   // 拉波索
    'ayoubu_turanshah': 12,   // 图兰沙
    'bolinixiya_isokelekel': 17,   // 伊索克勒克尔
    'yinggelan_somers': 17,   // 萨默斯
    // ── 2026-11-08 知名战敌将 ──
    'ruidian_gustav': 17,
    'luoma_catulus': -3,
    'bfe_harold_godwinson': 11,
    'bfe_mstislav_kiev': 13,
    'bfe_xiaotalin': 10,
    'bfe_fu_rui': 4,
    'bfe_alutai': 15,
    'bfe_yao_shao': 5,
    'bfe_chen_jingxuan': 9,
    'bfe_tran_duc_tong': 14,
    'bfe_wang_lin': 6,
    'bfe_liu_shang': 1,
    'bfe_shoni_yorihisa': 14,
    'qin_huigong': -4,
    'rouran_doulun': 5,
    'xianbei_ruoluobaneng': 4,
    'mowoer_ramsingh': 17,
    'manding_mahmud_iii': 16,
    'womaya_hubayra': 8,
    'ladakh_dedannanjie': 17,
    'yaqi_yisikanda': 17,   // 伊斯坎达尔 · yaqi · 亚齐
    'malindi_bashiri': 15,   // 巴希里 · malindi · 马林迪
    'aquidan_odo': 8,   // 奥多 · aquidan · 波尔多
    'aguelabu_ibrahim_i': 9, // 易卜拉欣一世 · 阿格拉布 · 凯鲁万
    'baojiaer_chelbir': 13, // 切尔比尔 · 保加尔 · 喀山
    'fulandesi_robert_i': 13, // 罗贝尔一世 · 阿图瓦 · 加莱
    'mac_macdengyong': 16, // 莫登庸 · 莫朝 · 昇龙
    'baizanting_ouranos': 10, // 乌拉诺斯 · 拜占庭 · 底比斯
    'ghana_bassi': 11, // 巴欣 · 加纳帝国 · 库姆比萨利赫
    'jiaohuangguo_albornoz': 14, // 阿尔沃诺斯 · 教皇国 · 罗马
    'osman_piyale_pasha': 16, // 皮亚莱帕夏 · 奥斯曼帝国 · 君士坦丁堡
    'mazhaer_ulazlo_i': 15, // 乌拉斯洛一世 · 匈牙利 · 塞格德
    'mazhaer_balint_torok': 16, // 特勒克 · 匈牙利 · 塞格德
    'lycia_shouling': -6,
    'paeonia_shouling': -6,
    'dolopes_shouling': -5,
    'messenia_shouling': -5,
    'thasos_shouling': -5,
    'mytilene_shouling': -5,
    'epidaurus_shouling': -5,
    'melos_shouling': -5,
    'mantinea_shouling': -4,
    'methone_shouling': -4,
    'chalcis_shouling': -5,
    'malli_shouling': -4,
    'kesaiya_shouling': -4,
    'rhodes_shouling': -4,
    'linhu_shouling': -3,
    'abasi_gen_491': 8,
    'abasi_gen_583': 11,
    'achaea_shouling': -3,
    'aitolia_shouling': -3,
    'alamanni_shouling': 3,
    'alans_gen_401': 5,
    'ansxi_gen_106': -1,
    'ansxi_gen_107': -1,
    'ansxi_gen_109': -1,
    'ansxi_gen_113': -1,
    'ansxi_gen_167': 1,
    'ansxi_gen_188': 2,
    'ansxi_gen_4': -2,
    'antiaokegongguo_gen_616': 12,
    'antioch_principality_gen_632': 13,
    'antioch_principality_shouling': 12,
    'antonians_gen_105': -1,
    'antonians_gen_5': -1,
    'aq_qoyunlu_gen_687': 16,
    'aquitani_shouling': -1,
    'arevaci_gen_66': -2,
    'arevaci_shouling': -2,
    'armenia_arsacid_gen_166': 1,
    'armenia_artaxiad_tigranes2': -1,
    'armenia_artaxiad_artaxias': -2,
    'armenia_arsacid_gen_186': 2,
    'armenia_arsacid_shouling': 1,
    'asai_gen_699': 16,
    'asikanani_gen_715': 17,
    'atropatene_gen_114': -1,
    'awaer_shouling': 8,
    'ayoubu_gen_619': 12,
    'ayoubu_gen_629': 13,
    'bactria_shouling': -2,
    'bafaliya_gen_719': 17,
    'baibo_gen_209': 2,
    'baibo_gen_211': 2,
    'baibo_gen_213': 2,
    'baibo_shouling': 2,
    'baima_di_shouling': 2,
    'baizanting_gen_36': 12,
    'baizanting_gen_392': 5,
    'baizanting_gen_514': 9,
    'baizanting_gen_591': 11,
    'baizanting_gen_593': 11,
    'baizanting_gen_594': 11,
    'baizanting_shouling': 11,
    'baojialiya_gen_515': 9,
    'basasiri_jun_gen_582': 11,
    'bastarnae_gen_117': -1,
    'beiyan_gen_384': 5,
    'bfe_cb_baibo_1': 2,
    'bfe_cb_bendou_d_1': -1,
    'bfe_cb_caowei_1': 3,
    'bfe_cb_caowei_3': 3,
    'bfe_cb_dianguo_1': 3,
    'bfe_cb_dongjin_2': 4,
    'bfe_cb_dongjin_4': 4,
    'bfe_cb_dongjin_5': 4,
    'bfe_cb_fushi_2': 4,
    'bfe_cb_fushi_4': 4,
    'bfe_cb_gaogouli_1': 4,
    'bfe_cb_gongsun_d_1': 3,
    'bfe_cb_hou_qin_1': 5,
    'bfe_cb_jingzhou_1': 3,
    'bfe_cb_liao_d_1': 10,
    'bfe_cb_luoma_diguo_8': 3,
    'bfe_cb_sashan_2': 4,
    'bfe_cb_sunwu_d_1': 3,
    'bfe_cb_tuoba_1': 5,
    'bfe_cb_xianbei_2': 4,
    'bfe_cb_yanqi_1': 2,
    'bfe_cb_yuan_shao_1': 2,
    'bfe_cb_zhao_3': 1,
    'bingzhou_jun_gen_434': 7,
    'bobai_jun_gen_705': 16,
    'bogendigongguo_gen_683': 15,
    'bohemia_duchy_gen_511': 9,
    'bolan_gen_135': 17,
    'bolan_gen_136': 17,
    'bolan_gen_138': 17,
    'bolan_gen_696': 16,
    'bolan_gen_724': 17,
    'bosiniya_gen_675': 15,
    'boximiya_gen_670': 15,
    'brionne_gen_586': 11,
    'bukhara_sogd_gen_475': 8,
    'buliedian_gen_731': 19,
    'bulietani_gen_643': 14,
    'buni_gen_70': -2,
    'camunni_shouling': -1,
    'canlang_qiang_shouling': 1,
    'cantabri_shouling': -1,
    'caowei_gen_18': 3,
    'caowei_gen_227': 2,
    'caowei_gen_234': 3,
    'caowei_gen_235': 3,
    'caowei_gen_237': 3,
    'caowei_gen_240': 3,
    'caowei_gen_249': 3,
    'caowei_gen_253': 3,
    'caowei_gen_254': 3,
    'caowei_gen_261': 3,
    'caowei_gen_269': 3,
    'caowei_gen_272': 3,
    'caowei_gen_275': 3,
    'caowei_gen_278': 3,
    'caowei_gen_279': 3,
    'caowei_gen_282': 3,
    'caowei_gen_283': 3,
    'caowei_gen_285': 3,
    'caowei_gen_289': 3,
    'caowei_gen_290': 3,
    'caowei_shouling': 3,
    'chagatai_gen_190': 2,
    'chagatai_gen_87': -1,
    'chagatai_shouling': 1,
    'chen_gen_422': 6,
    'chen_gen_423': 6,
    'chen_gen_427': 6,
    'chen_gen_431': 6,
    'chengde_gen_519': 9,
    'chengde_gen_550': 10,
    'chengdu_ying_gen_327': 4,
    'chengdu_ying_gen_330': 4,
    'chengjia_gen_154': 1,
    'chengjia_gen_155': 1,
    'cherusci_shouling': -1,
    'dada_ming_gen_132': 15,
    'dada_ming_gen_666': 15,
    'dai_chenxi_gen_44': -2,
    'dai_chenxi_gen_46': -2,
    'dai_chenxi_gen_47': -2,
    'dajin_gen_602': 12,
    'dajin_gen_607': 12,
    'dajin_gen_612': 12,
    'dajin_gen_613': 12,
    'dajin_gen_614': 12,
    'dajin_gen_615': 12,
    'dajin_gen_621': 13,
    'dajin_gen_624': 13,
    'dali_gen_633': 13,
    'dangxiang_gen_579': 11,
    'dangxiang_gen_596': 11,
    'dangxiang_gen_597': 11,
    'dangxiang_gen_601': 12,
    'dangxiang_gen_622': 13,
    'danmai_gen_531': 9,
    'danmai_gen_534': 9,
    'danmai_gen_536': 9,
    'danmai_gen_589': 11,
    'daqiya_gen_185': 2,
    'dayu_ho_gen_664': 15,
    'dayueshi_shouling': -1,
    'dingyang_gen_444': 7,
    'dixiang_gen_130': 1,
    'dixiang_gen_131': 1,
    'dixiang_shouling': 1,
    'dongdao_zongwang_gen_639': 13,
    'dongjin_gen_19': 3,
    'dongjin_gen_308': 3,
    'dongjin_gen_309': 3,
    'dongjin_gen_310': 3,
    'dongjin_gen_311': 3,
    'dongjin_gen_314': 3,
    'dongjin_gen_315': 3,
    'dongjin_gen_316': 3,
    'dongjin_gen_321': 3,
    'dongjin_gen_322': 3,
    'dongjin_gen_323': 3,
    'dongjin_gen_324': 3,
    'dongjin_gen_325': 4,
    'dongjin_gen_328': 4,
    'dongjin_gen_331': 4,
    'dongjin_gen_332': 4,
    'dongjin_gen_334': 4,
    'dongjin_gen_335': 4,
    'dongjin_gen_339': 4,
    'dongjin_gen_342': 4,
    'dongjin_gen_355': 4,
    'dongjin_gen_359': 4,
    'dongjin_gen_367': 4,
    'dongjin_gen_370': 5,
    'dongjin_gen_371': 5,
    'dongjin_gen_373': 5,
    'dongjin_gen_375': 5,
    'east_anglia_gen_532': 9,
    'eluosi_diguo_gen_659': 14,
    'eluosi_diguo_gen_725': 17,
    'eluosi_diguo_gen_730': 18,
    'emesa_shouling': 1,
    'falanji_gen_507': 8,
    'falanji_gen_508': 8,
    'falanji_gen_510': 9,
    'falanji_gen_512': 9,
    'falanji_gen_535': 9,
    'falanji_shouling': 8,
    'falanji_shouling_2': 9,
    'fanya_jun_gen_337': 4,
    'fatimids_shouling': 11,
    'fergana_aleda_gen_479': 8,
    'friuli_gen_504': 8,
    'fuliu_jun_gen_354': 4,
    'fushi_gen_356': 4,
    'fushi_gen_361': 4,
    'fushi_shouling': 4,
    'fusong_gen_446': 7,
    'gaiwu_jun_gen_388': 5,
    'ganzhou_huihu_gen_574': 11,
    'gaoche_shouling': 4,
    'gaogouli_gen_284': 3,
    'gaogouli_gen_287': 3,
    'gaogouli_gen_437': 7,
    'gaogouli_gen_454': 7,
    'gaogouli_gen_455': 7,
    'gaogouli_shouling': 7,
    'gaolu_gen_40': 17,
    'gaolu_gen_628': 13,
    'gaolu_gen_642': 14,
    'gaolu_gen_646': 14,
    'gaolu_gen_647': 14,
    'gaolu_gen_648': 14,
    'gaolu_gen_649': 14,
    'gaolu_gen_651': 14,
    'gaolu_gen_653': 14,
    'gaolu_gen_668': 15,
    'gaolu_gen_669': 15,
    'gaolu_gen_691': 16,
    'gaoqi_d_gen_414': 6,
    'gaoqi_d_gen_415': 6,
    'gaoqi_d_gen_424': 6,
    'gaoqi_d_gen_425': 6,
    'gaoqi_d_shouling': 6,
    'gengshi_gen_141': 1,
    'gepids_gen_394': 5,
    'gesake_gen_139': 17,
    'gongsun_d_gen_277': 3,
    'gongsun_d_gen_280': 3,
    'goryeo_gen_571': 10,
    'goryeo_gen_573': 11,
    'goths_migration_gen_21': 4,
    'goths_migration_gen_297': 3,
    'goths_migration_shouling': 3,
    'guanzhong_jun_gen_216': 3,
    'gusiluo_gen_595': 11,
    'gusiluo_gen_599': 12,
    'gwynedd_gen_587': 11,
    'habusibao_gen_41': 17,
    'habusibao_gen_690': 16,
    'habusibao_gen_692': 16,
    'habusibao_gen_694': 16,
    'habusibao_gen_697': 16,
    'habusibao_gen_718': 17,
    'habusibao_gen_721': 17,
    'hafsids_shouling': 15,
    'haikou_gen_698': 16,
    'haixi_nvzhen_gen_703': 16,
    'han_d_gen_14': 2,
    'han_d_gen_142': 1,
    'han_d_gen_144': 1,
    'han_d_gen_145': 1,
    'han_d_gen_146': 1,
    'han_d_gen_15': 2,
    'han_d_gen_150': 1,
    'han_d_gen_153': 1,
    'han_d_gen_156': 1,
    'han_d_gen_157': 1,
    'han_d_gen_158': 1,
    'han_d_gen_159': 1,
    'han_d_gen_16': 2,
    'han_d_gen_160': 1,
    'han_d_gen_161': 1,
    'han_d_gen_162': 1,
    'han_d_gen_163': 1,
    'han_d_gen_169': 1,
    'han_d_gen_17': 2,
    'han_d_gen_170': 1,
    'han_d_gen_171': 1,
    'han_d_gen_172': 1,
    'han_d_gen_174': 1,
    'han_d_gen_175': 1,
    'han_d_gen_176': 1,
    'han_d_gen_179': 1,
    'han_d_gen_181': 1,
    'han_d_gen_182': 1,
    'han_d_gen_193': 2,
    'han_d_gen_195': 2,
    'han_d_gen_198': 2,
    'han_d_gen_201': 2,
    'han_d_gen_202': 2,
    'han_d_gen_203': 2,
    'han_d_gen_205': 2,
    'han_d_gen_206': 2,
    'han_d_gen_207': 2,
    'han_d_gen_212': 2,
    'han_d_gen_214': 2,
    'han_d_gen_219': 2,
    'han_d_gen_247': 3,
    'han_d_gen_248': 3,
    'han_d_gen_48': -2,
    'han_d_gen_49': -2,
    'han_d_gen_7': -1,
    'han_d_gen_73': -2,
    'han_d_gen_74': -2,
    'han_d_gen_75': -2,
    'han_d_gen_78': -2,
    'han_d_gen_79': -2,
    'han_d_gen_81': -2,
    'han_d_gen_82': -2,
    'han_d_gen_84': -1,
    'han_d_gen_86': -1,
    'han_d_gen_88': -1,
    'han_d_shouling': 2,
    'han_zhao_gen_343': 4,
    'hanning_gen_250': 3,
    'hanning_gen_251': 3,
    'hansong_gen_654': 14,
    'hasmonean_gen_112': -1,
    'hatra_gen_189': 2,
    'hatra_gen_293': 3,
    'hejian_yong_gen_333': 4,
    'helian_gen_364': 4,
    'helian_gen_379': 5,
    'helin_hanting_gen_635': 13,
    'hojo_gen_702': 16,
    'hou_han_gen_552': 10,
    'hou_han_gen_553': 10,
    'hou_han_gen_568': 10,
    'hou_jin_gen_29': 10,
    'hou_jin_huangfuyu': 10,  // 皇甫遇
    'hou_jin_gen_549': 10,
    'hou_jin_gen_551': 10,
    'hou_liang_gen_540': 10,
    'hou_liang_gen_541': 10,
    'hou_liang_gen_543': 10,
    'hou_liang_gen_544': 10,
    'hou_liang_lv_shouling': 4,
    'hou_shu_gen_559': 10,
    'hou_shu_gen_561': 10,
    'hou_tang_gen_545': 10,
    'hou_tang_gen_548': 10,
    'hou_womaya_gen_509': 8,
    'hou_zhao_gen_341': 4,
    'huanchu_gen_368': 5,
    'huihu_gen_451': 7,
    'huihu_gen_488': 8,
    'hussites_gen_38': 15,
    'jacquerie_gen_652': 14,
    'jialatai_gen_57': -2,
    'jialatai_gen_58': -2,
    'jianwen_gen_661': 15,
    'jianwen_gen_662': 15,
    'jiazini_gen_580': 11,
    'jieyan_shouling': 10,
    'jinzhang_gen_658': 14,
    'jinzhun_jun_gen_338': 4,
    'juqu_d_gen_385': 5,
    'juqu_d_gen_387': 5,
    'juthungi_shouling': 3,
    'kakuyids_gen_581': 11,
    'kangju_shouling': 2,
    'kelimiya_han_gen_134': 17,
    'kelimiya_han_gen_137': 17,
    'kelimiya_han_gen_723': 17,
    'kelite_gen_513': 9,
    'kelite_gen_677': 15,
    'kelite_gen_678': 15,
    'khoja_gen_728': 18,
    'konbaung_gen_729': 18,
    'lezhe_gen_676': 15,
    'liangzhou_gen_215': 2,
    'liangzhou_gen_218': 2,
    'liao_d_gen_28': 10,
    'liao_d_gen_31': 11,
    'liao_d_gen_546': 10,
    'liao_d_gen_570': 10,
    'liao_d_gen_577': 11,
    'liao_d_gen_578': 11,
    'liao_d_gen_603': 12,
    'liberators_gen_103': -1,
    'liberators_gen_104': -1,
    'liege_gen_667': 15,
    'liege_gen_681': 15,
    'lihuaiguang_jun_gen_498': 8,
    'lishouzhen_jun_shouling': 10,
    'liu_qi_gen_608': 12,
    'liugubu_gen_572': 11,
    'liusong_gen_377': 5,
    'liusong_gen_378': 5,
    'liusong_gen_381': 5,
    'liusong_gen_391': 5,
    'liuyong_liang_gen_143': 1,
    'liuzhen_gen_409': 6,
    'lombard_league_gen_617': 12,
    'lombard_league_shouling': 12,
    'lorraine_gen_685': 15,
    'luchuan_gen_671': 15,
    'lugii_gen_305': 3,
    'lulong_gen_538': 9,
    'luoma_diguo_gen_10': 1,
    'luoma_diguo_gen_11': 1,
    'luoma_diguo_gen_119': -1,
    'luoma_diguo_gen_12': 1,
    'luoma_diguo_gen_121': -1,
    'luoma_diguo_gen_122': -1,
    'luoma_diguo_gen_123': 1,
    'luoma_diguo_gen_124': 1,
    'luoma_diguo_gen_125': 1,
    'luoma_diguo_gen_126': 1,
    'luoma_diguo_gen_127': 1,
    'luoma_diguo_gen_13': 2,
    'luoma_diguo_gen_168': 1,
    'luoma_diguo_gen_187': 2,
    'luoma_diguo_gen_294': 3,
    'luoma_diguo_gen_298': 3,
    'luoma_diguo_gen_299': 3,
    'luoma_diguo_gen_300': 3,
    'luoma_diguo_gen_304': 3,
    'luoma_diguo_gen_349': 4,
    'luoma_diguo_gen_350': 4,
    'luoma_diguo_gen_351': 4,
    'luoma_diguo_gen_352': 4,
    'luoma_diguo_gen_353': 4,
    'luoma_diguo_gen_8': -1,
    'luoma_diguo_gen_9': -1,
    'luoma_diguo_shouling': 4,
    'luoma_diguo_shouling_2': 5,
    'luoma_gongheguo_gen_1': -2,
    'luoma_gongheguo_gen_101': -1,
    'luoma_gongheguo_gen_102': -1,
    'luoma_gongheguo_gen_108': -1,
    'luoma_gongheguo_gen_110': -1,
    'luoma_gongheguo_gen_111': -1,
    'luoma_gongheguo_gen_115': -1,
    'luoma_gongheguo_gen_116': -1,
    'luoma_gongheguo_gen_118': -1,
    'luoma_gongheguo_gen_2': -2,
    'luoma_gongheguo_gen_3': -2,
    'luoma_gongheguo_gen_51': -2,
    'luoma_gongheguo_gen_52': -2,
    'bfe_cb_luoma_diguo_5': -2,
    'bfe_cb_maqidun_1': -4,
    'luoma_gongheguo_gen_59': -2,
    'luoma_gongheguo_gen_6': -1,
    'luoma_gongheguo_gen_60': -2,
    'luoma_gongheguo_gen_63': -2,
    'luoma_gongheguo_gen_64': -2,
    'luoma_gongheguo_gen_65': -2,
    'luoma_gongheguo_gen_67': -2,
    'luoma_gongheguo_gen_68': -2,
    'luoma_gongheguo_shouling': -2,
    'luomen_tubo_gen_526': 9,
    'luomu_gen_618': 12,
    'luomu_shouling': 12,
    'lvbu_gen_228': 2,
    'lvlin_gen_128': 1,
    'lvlin_gen_129': 1,
    'lvlin_wangkuang': 1,
    'maerta_qishi_gen_693': 16,
    'malatya_gen_530': 9,
    'mamuluke_gen_630': 13,
    'mamuluke_gen_688': 16,
    'mamuluke_gen_689': 16,
    'manzhou_d_gen_709': 17,
    'manzhou_d_gen_710': 17,
    'manzhou_d_gen_726': 17,
    'manzhou_d_gen_733': 19,
    'manzhou_d_gen_735': 19,
    'maqidun_gen_61': -2,
    'menggu_d_gen_620': 13,
    'menggu_d_gen_623': 13,
    'menggu_d_gen_625': 13,
    'ming_d_gen_39': 16,
    'ming_d_gen_663': 15,
    'ming_d_gen_665': 15,
    'ming_d_gen_708': 17,
    'minyue_gen_80': -2,
    'moerdaweiya_gen_695': 16,
    'murong_gen_360': 4,
    'murong_gen_365': 4,
    'murong_ren_gen_346': 4,
    'nan_liang_gen_402': 6,
    'nan_liang_gen_404': 6,
    'nan_liang_gen_405': 6,
    'nan_liang_gen_408': 6,
    'nan_liang_gen_416': 6,
    'nan_liang_gen_418': 6,
    'nan_liang_gen_420': 6,
    'nan_xiongnu_gen_164': 1,
    'nan_xiongnu_gen_165': 1,
    'nan_xiongnu_gen_184': 1,
    'nanhan_gen_565': 10,
    'nantang_gen_554': 10,
    'nantang_gen_566': 10,
    'nantang_gen_567': 10,
    'nanyue_gen_76': -2,
    'nanyue_gen_77': -2,
    'nanzhao_gen_502': 8,
    'nizari_gen_631': 13,
    'northumbria_gen_533': 9,
    'numidia_gen_69': -2,
    'numidia_gen_97': -1,
    'oda_gen_701': 16,
    'ogedei_gen_640': 14,
    'oirat_ming_gen_686': 15,
    'old_saxons_gen_505': 8,
    'old_saxons_shouling': 8,
    'osman_gen_672': 15,
    'osman_gen_673': 15,
    'osman_gen_674': 15,
    'osman_gen_679': 15,
    'osman_gen_713': 17,
    'osman_gen_714': 17,
    'osman_gen_717': 17,
    'osman_gen_720': 17,
    'osman_gen_722': 17,
    'paermila_gen_296': 3,
    'paermila_gen_301': 3,
    'paermila_gen_302': 3,
    'paermila_gen_303': 3,
    'pajiama_gen_55': -2,
    'pajiama_gen_56': -2,
    'pannonii_shouling': -1,
    'paulicians_gen_529': 9,
    'pinglu_wang_shouling': 9,
    'pompeians_gen_100': -1,
    'pompeians_gen_90': -1,
    'pompeians_gen_91': -1,
    'pompeians_gen_96': -1,
    'pompeians_gen_98': -1,
    'pompeians_gen_99': -1,
    'qi_li_shouling': 10,
    'qianliang_gen_357': 4,
    'qiaoshu_gen_372': 5,
    'qidan_tang_gen_465': 7,
    'qidan_tang_gen_482': 8,
    'qidan_tang_gen_484': 8,
    'qiedong_qiang_shouling': 2,
    'qiuci_gen_191': 2,
    'qiuci_shouling': 1,
    'qiwanyian_jun_gen_320': 3,
    'raeti_shouling': -1,
    'ricimer_jun_gen_398': 5,
    'rouran_gen_390': 5,
    'ruidian_si_gen_716': 17,
    'ruishi_gen_682': 15,
    'ruishi_gen_684': 15,
    'sailiugu_gen_71': -2,
    'sailiugu_gen_72': -2,
    'sailiugu_shouling': -2,
    'salian_franks_gen_393': 5,
    'seleisi_gen_62': -2,
    'seleisi_shouling': -2,
    'seljuq_gen_592': 11,
    'shache_gen_89': -1,
    'shache_shouling': 1,
    'shangdu_wangchan': 14,
    'shanshan_shouling': -2,
    'shaodang_gen_197': 2,
    'shaodang_shouling': 2,
    'shatuo_gen_542': 10,
    'shifa_rouran_shouling': 6,
    'shilang_jun_gen_344': 4,
    'shimazu_gen_707': 16,
    'shu_gen_245': 3,
    'shu_gen_246': 3,
    'shu_gen_252': 3,
    'shu_gen_255': 3,
    'shu_gen_259': 3,
    'shu_gen_260': 3,
    'shu_gen_266': 3,
    'shu_gen_271': 3,
    'shu_gen_273': 3,
    'shu_gen_274': 3,
    'shu_gen_286': 3,
    'shu_gen_291': 3,
    'shule_gen_173': 1,
    'shuman_guo_shouling': 8,
    'shuoning_gen_148': 1,
    'shuoning_gaojun': 1,  // 高峻
    'shuoning_gen_149': 1,
    'shuoning_gen_151': 1,
    'shuoning_gen_152': 1,
    'sicambri_gen_120': -1,
    'soissons_shouling': 5,
    'song_gen_32': 11,
    'song_gen_33': 12,
    'song_gen_34': 12,
    'song_gen_35': 12,
    'song_gen_556': 10,
    'song_gen_558': 10,
    'song_gen_560': 10,
    'song_gen_562': 10,
    'song_gen_564': 10,
    'song_gen_569': 10,
    'song_gen_575': 11,
    'song_gen_576': 11,
    'song_gen_598': 11,
    'song_gen_600': 12,
    'song_gen_604': 12,
    'song_gen_605': 12,
    'song_gen_610': 12,
    'song_gen_611': 12,
    'song_gen_626': 13,
    'song_gen_634': 13,
    'songjiang_jun_gen_606': 12,
    'sou_gen_268': 3,
    'sui_gen_429': 6,
    'sui_gen_430': 6,
    'sui_gen_433': 6,
    'sui_gen_435': 7,
    'sui_gen_440': 7,
    'sunen_jun_gen_366': 4,
    'sunen_jun_gen_369': 5,
    'sunwu_d_gen_243': 3,
    'sunwu_d_gen_244': 3,
    'sunwu_d_gen_256': 3,
    'sunwu_d_gen_257': 3,
    'sunwu_d_gen_258': 3,
    'sunwu_d_gen_263': 3,
    'sunwu_d_gen_265': 3,
    'sunwu_d_gen_270': 3,
    'sunwu_d_gen_281': 3,
    'sunwu_d_gen_317': 3,
    'sunwu_d_gen_318': 3,
    'sunwu_d_gen_319': 3,
    'taiping_gen_734': 19,
    'taiping_gen_736': 19,
    'takeda_gen_700': 16,
    'tang_gen_441': 7,
    'tang_gen_445': 7,
    'tang_gen_447': 7,
    'tang_gen_449': 7,
    'tang_gen_452': 7,
    'tang_gen_457': 7,
    'tang_gen_461': 7,
    'tang_gen_467': 8,
    'tang_gen_468': 8,
    'tang_gen_470': 8,
    'tang_gen_471': 8,
    'tang_gen_477': 8,
    'tang_gen_478': 8,
    'tang_gen_481': 8,
    'tang_gen_483': 8,
    'tang_gen_485': 8,
    'tang_gen_487': 8,
    'tang_gen_492': 8,
    'tang_gen_495': 8,
    'tang_gen_496': 8,
    'tang_gen_501': 8,
    'tang_gen_516': 9,
    'tang_gen_517': 9,
    'tang_gen_520': 9,
    'tang_gen_521': 9,
    'tang_gen_522': 9,
    'tang_gen_527': 9,
    'tang_gen_528': 9,
    'tang_gen_537': 9,
    'tbilisi_emirate_shouling': 10,
    'tianxiong_gen_497': 8,
    'tiemuer_gen_680': 15,
    'tirmidh_musa_gen_473': 8,
    'tongma_shouling': 1,
    'toyotomi_gen_704': 16,
    'toyotomi_gen_706': 16,
    'tubo_gen_464': 7,
    'tubo_gen_466': 7,
    'tubo_gen_469': 8,
    'tubo_gen_480': 8,
    'tubo_gen_486': 8,
    'tubo_gen_493': 8,
    'tubo_gen_494': 8,
    'tubo_gen_499': 8,
    'tubo_gen_500': 8,
    'tubo_gen_503': 8,
    'tubo_gen_525': 9,
    'tubo_shouling': 8,
    'tubo_shouling_2': 9,
    'tujue_gen_23': 6,
    'tujue_gen_428': 6,
    'tujue_gen_432': 6,
    'tujue_gen_438': 7,
    'tujue_gen_450': 7,
    'tujue_gen_460': 7,
    'tujue_gen_462': 7,
    'tujue_gen_476': 8,
    'tuoba_gen_22': 5,
    'tuoba_gen_376': 5,
    'tuoba_gen_380': 5,
    'tuoba_gen_383': 5,
    'tuoba_gen_386': 5,
    'tuoba_gen_389': 5,
    'tuoba_gen_403': 6,
    'tuoba_gen_406': 6,
    'tuoba_gen_407': 6,
    'tuoba_gen_410': 6,
    'tuoba_gen_411': 6,
    'tuoba_gen_412': 6,
    'tuoba_gen_413': 6,
    'tuolemi_gen_92': -1,
    'tuolemi_gen_93': -1,
    'tuolemi_gen_94': -1,
    'vaccaei_shouling': -2,
    'vandali_tribes_gen_306': 3,
    'veleti_gen_506': 8,
    'wagang_gen_439': 7,
    'wang_zheng_shouling': 7,
    'wende_gen_27': 10,
    'womaya_gen_472': 8,
    'womaya_gen_474': 8,
    'womaya_gen_489': 8,
    'womaya_gen_490': 8,
    'wuhuan_shouling': 1,
    'wujie_huihu_gen_523': 9,
    'wuping_gen_557': 10,
    'wusun_gen_85': -1,
    'wuzhou_d_gen_25': 7,
    'wuzhou_d_gen_26': 7,
    'wuzhou_d_gen_463': 7,
    'xianbei_gen_178': 1,
    'xianbei_gen_208': 2,
    'xianbei_gen_217': 2,
    'xianbei_gen_288': 3,
    'xianbei_gen_307': 3,
    'xianbei_gen_312': 3,
    'xianbei_gen_313': 3,
    'xianbei_gen_345': 4,
    'xianbei_shouling': 2,
    'xiangzhou_jun_gen_417': 6,
    'xianlian_qiang_shouling': 2,
    'xiaobolu_shouling': 8,
    'xibanya_gen_711': 17,
    'xibanya_gen_712': 17,
    'xike_gen_732': 19,
    'xiliangjun_gen_220': 2,
    'xiliangjun_gen_221': 2,
    'xiliangjun_gen_222': 2,
    'xiliangjun_gen_223': 2,
    'xiliangjun_gen_224': 2,
    'xiliangjun_gen_225': 2,
    'xiliangjun_gen_229': 2,
    'xingguo_jun_gen_563': 10,
    'xinluo_gen_456': 7,
    'xinluo_gen_458': 7,
    'xinluo_gen_459': 7,
    'xiongnu_gen_177': 1,
    'xiongnu_gen_180': 1,
    'xiongnu_gen_183': 1,
    'xiongnu_gen_192': 2,
    'xiongnu_gen_199': 2,
    'xiongnu_gen_200': 2,
    'xiongnu_gen_204': 2,
    'xiongnu_gen_42': -2,
    'xiongnu_gen_83': -1,
    'xiongnu_shouling': -2,
    'xiongnu_shouling_2': -1,
    'xiongnu_shouling_3': 1,
    'xiongnu_shouling_4': 1,
    'xiongnu_shouling_5': 2,
    'xiongren_gen_395': 5,
    'xue_qin_gen_442': 7,
    'xueyantuo_gen_448': 7,
    'xuzhou_hongjin_gen_656': 14,
    'yada_gen_421': 6,
    'yamato_gen_453': 7,
    'yan_luwan_gen_50': -2,
    'yan_pengchong_gen_147': 1,
    'yangxuangan_jun_gen_436': 7,
    'yelusalengwg_gen_627': 13,
    'yelusalengwg_shouling': 12,
    'yichang_gen_539': 9,
    'yinaer_jun_gen_584': 11,
    'yinggelan_gen_588': 11,
    'yinggelan_gen_590': 11,
    'yinggelan_gen_641': 14,
    'yinggelan_gen_644': 14,
    'yinggelan_gen_645': 14,
    'yinggelan_gen_650': 14,
    'yiwu_jun_gen_547': 10,
    'yongxiebu_gen_133': 15,
    'yuan_d_gen_37': 14,
    'yuan_d_gen_636': 13,
    'yuan_d_gen_637': 13,
    'yuan_d_gen_638': 13,
    'yuan_d_gen_655': 14,
    'yuan_d_gen_657': 14,
    'yuan_d_gen_660': 14,
    'yuan_shao_gen_232': 2,
    'yuan_shao_gen_233': 2,
    'yuan_shao_gen_238': 3,
    'yuan_shao_gen_239': 3,
    'yuan_shao_gen_241': 3,
    'yuan_shao_gen_242': 3,
    'yudan_taizi': -2,
    'yuwen_gen_24': 6,
    'yuwen_gen_419': 6,
    'yuwen_gen_426': 6,
    'yuwen_xu_gen_443': 7,
    'zhaiwei_gen_363': 4,
    'zhangfeng_jun_shouling': 1,
    'zhao_han_gen_43': -2,
    'zhao_han_gen_45': -2,
    'zhao_yi_gen_524': 9,
    'zhao_yi_gen_555': 10,
    'zhaowang_lun_gen_326': 4,
    'zhong_qiang_gen_196': 2,
    'zhongjia_gen_226': 2,
    'zhongxiang_gen_609': 12,
    'zhunge_gen_727': 18,
    'ziqing_gen_518': 9,
    'zirids_gen_585': 11,
    'zubu_shouling': 10,
    'yicha_gen_737': 13,
    'yuan_d_gen_738': 13,
    'malacca_gen_739': 16,
    'aztec_gen_740': 16,
    'xibanya_gen_741': 16,
    'tamoyue_gen_742': 16,
    'maoyi_gen_743': 18,
    'jiaohuangguo_colonna': 16,
    'maya_chak_tok_ichaak': 4,
    'saadi_ahmad_mansur': 16,
    'morea_kantakouzenos': 14,
    'thessalonica_boniface_i': 13,
    'hengshan_wuxian': 13,
    'khokhar_jasrat': 15,
    'suiones_king': 1,
    'suiones_ongentheow': 6,  // 翁根特奥：乌鸦林之战约 510～515
    'chuguo_qingxiangwang': -3,
    'chuguo_fuchu': -3,
    'chuguo_longju': -3,
    'zhao_huzhe': -3,
    'zhao_zhaocong': -3,
    'boootiya_ismenias': -4,
    'zhao_pangnuan': -3,
    'xila_anaxicrates': -5,
    'qin_renxiao': -3,
    'lagoniya_pausanias': -5,
    'luoma_gongheguo_marcius': -2,
    'pagan_narathihapate': 13,
    'dayue_chenjiong': 13,
    'luomu_kaykhusraw': 13,
    'bolan_henryk_ii': 13,
    'luosi_dmytro': 13,
    'suzidaer_yuri_ii': 13,
    'goryeo_piaoxi': 13,
    'qin_weisili': -3,
    'zhongshan_wangshang': -3,
    'han_xincheng_shoujiang': -3,
    'wei_yuanyi_shoujiang': -3,
    'wei_mangmao': -3,
    'zhao_jiayan': -3,
    'han_nanyang_shoujiang': -3,
    'qin_wangling': -3,
    'zhou_xizhouwengong': -3,
    'zhou_dongzhoujun': -3,
    'zhao_taiyuan_shoujiang': -3,
    'xiongnu_early_chanyu': -3,
    'qin_lvbuwei': -3,
    'zhao_zhangshui_shoujiang': -3,
    'han_wangan': -3,
    'yan_taizidan': -3,
    'wei_wangjia': -3,
    'yan_wangxi': -3,
    'qi_wangjian': -3,
    'xiou_qushuai': -3,
    'qin_chenjun_shoucheng': -3,
    'zhangchu_zhouwen': -3,
    'chuguo_caojiu': -3,
    'aiaoniya_phocaea_shouling': -6,
    'feilisidin_gaza_shouling': -6,
    'kushi_border_shouling': -6,
    'naxos_shouling': -5,
    'aiaoniya_miletus_shouling': -5,
    'seleisi_brygi_shouling': -5,
    'aqimeinide_tigranes': -5,
    'aqimeinide_byzantium_shouling': -5,
    'aqimeinide_boges': -5,
    'aqimeinide_tithraustes': -5,
    'lagoniya_nicomedes': -5,
    'boootiya_shouling': -5,
    'lagoniya_gythium_shouling': -5,
    'aqimeinide_artabazus': -5,
    'boootiya_sparton': -5,
    'aiaoniya_melissus': -5,
    'seleisi_edoni_shouling': -5,
    'chalkidike_aristeus': -5,
    'xila_phormio': -5,
    'xila_xanthippus': -5,   // 克桑提普斯 · xila · 雅典（前479 米卡列）
    'lagoniya_eurylochus': -5,
    'lagoniya_epitadas': -5,
    'xila_hippocrates': -5,
    'lagoniya_scione_shouling': -5,
    'syracuse_hermocrates': -5,
    'syracuse_gylippus': -5,
    'lagoniya_mindarus': -5,
    'lagoniya_helixus': -5,
    'xila_thrasyllus': -5,
    'xila_theramenes': -5,
    'lagoniya_critias': -5,
    'yilisi_thrasydaeus': -4,
    'aqimeinide_artaxerxes_ii': -4,
    'aqimeinide_orontes': -4,
    'lagoniya_dercylidas': -4,
    'lagoniya_peisander': -4,
    'lagoniya_cythera_shouling': -4,
    'lagoniya_lechaeum_shouling': -4,
    'lagoniya_gorgopas': -4,
    'chalkidike_olynthus_shouling': -4,
    'chalkidike_torone_shouling': -4,
    'lagoniya_lysanoridas': -4,
    'lagoniya_gorgoleon': -4,
    'lagoniya_nicolochus': -4,
    'lagoniya_mnasippus': -4,
    'aqimeinide_kyprothemis': -4,
    'sesali_alexander_pherae': -4,
    'chalkidike_potidaea_shouling': -4,
    'maqidun_perdiccas_iii': -4,
    'xila_argaeus_ii': -4,
    'boootiya_pammenes': -4,
    'yili_pleuratus_i': -4,
    'seleisi_kersobleptes': -4,
    'yili_pleurias': -4,

    // ── 2026-11-21 第5幕补政权配套武将（成名世纪）──
    'xifalanji_odo': 9,
    'dongfalanji_louis_ii': 9,
    'shensheng_henry_iv': 11,
    'nanping_gao_jixing': 9,
    'dachanghe_zheng_maisi': 9,
    'taifa_sevilla_abbad_i': 11,
    'taifa_zaragoza_mutaman': 11,
};

/** 取武将成名世纪；未标注 / 未收录返回 null（0 视为未标） */
export function getGeneralCentury(generalId: string | null | undefined): number | null {
    if (!generalId) return null;
    const c = GENERAL_CENTURIES[generalId];
    return c === undefined || c === 0 ? null : c;
}
