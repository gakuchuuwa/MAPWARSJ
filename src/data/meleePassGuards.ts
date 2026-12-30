/**
 * 乱斗·关隘要塞的守将：势力都安排好以后，还没有武将的关隘要塞，照这张表派一员史上与此地有关的武将去守，关隘归他所属的势力。
 * 🔴 [2026-12-29 主人「看看哪些关隘和要塞无势力武将把手。以历史为标准，专门给这个关隘要塞安排一个武将过来把守」「确保所有的关隘要塞都有武将把守」]
 *   · 守关的只守关，不出征，玩家也不跟随。🔴 [2026-12-29 主人「不用跟随了，跟随是为了远征，这些武将本身也是守将」]
 *   · 列了几位的，每局随机去一位；本家至少留一员在自己的据点，只有一员的势力不能列；
 *   · 表里没有的，用老家就在这里的武将。派法见 events/meleeSeating.ts rollMeleePassGuards。
 */
export const MELEE_PASS_GUARDS: Readonly<Record<string, readonly string[]>> = {
    city_pingxingguan: ['qingyuan_bd_zhoudewei'], // 平型关：周德威，约906年任代州刺史，关在代州境内
    city_qingshiguan: ['jiangqi_gaowupi'], // 青石关：高无丕，前484年艾陵之战帅上军，关正当临淄往艾陵的路
    city_huangxiguan: ['nanyue_gen_76'], // 湟溪关：吕嘉，前112年反汉，发兵守要害处
    city_xingxingxia: ['han_d_gen_169'], // 五峰燧：耿忠，73年随窦固出酒泉塞击呼衍王，取伊吾卢
    city_yangguan: ['han_d_gen_193', 'han_d_peicen', 'bfe3_36'], // 阳关：张朗、裴岑、李广利，前二人为敦煌太守，李广利两次由敦煌西征大宛
    city_shoujiangcheng: ['bfe3_35'], // 受降城：公孙敖，前105年筑受降城
    city_guanglu_pass: ['han_d_gen_78'], // 高台梁：韩说，前102年徐自为筑光禄塞，韩说屯兵其旁
    city_wusun_beisai: ['tujue_gen_450'], // 乌孙北塞：阿史那斛勃，车鼻可汗，据金山之北
    city_tanggu: ['yangzhou_wangping', 'shu_gen_286'], // 傥谷：王平、费祎，244年王平据兴势拒曹爽，费祎率军来援
    city_liugu: ['song2_houjunji'], // 柳谷：侯君集，640年征高昌，军至柳谷
    city_biliniusi_pass: ['qiliqiya_pangpei'], // 比利牛斯隘：庞培，前71年平西班牙归来，在隘口立纪功碑
    city_brenner_pass: ['luoma_diguo_gen_122'], // 布雷诺隘：德鲁苏斯，前15年越阿尔卑斯征雷蒂亚
    city_beishacheng: ['jilizhou_chengmingzhen'], // 卑沙城：程名振，645年夜袭卑沙城
    city_dabancheng: ['juandu_peixingjian', 'han_d_gen_174'], // 达坂城：裴行俭、耿秉，裴行俭任西州都督府长史；耿秉74年由此一带入山击车师后部
    city_mailingguan: ['song_gen_564'], // 麦岭关：潘美，970年伐南汉，克富川、贺州
    city_hepancheng: ['tang_gen_492'], // 石头城：封常清，753年由安西过葱岭征大勃律
    city_jianshuijinguan: ['ningkou_liling'], // 肩水金关：李陵，屯张掖、酒泉备胡，前99年出居延
    city_jingbianbao: ['yansui_wangwei'], // 靖边堡：王威，明延绥镇将领
    city_hericourt: ['bogendigongguo_gen_683'], // 埃里库尔：雅克德萨伏依，1474年埃里库尔之战统勃艮第军
    city_kljuc: ['bosiniya_gen_675'], // 克柳奇：斯特凡托马舍维奇，1463年被围于克柳奇，出降
    city_singara: ['luoma_diguo_gen_187', 'luoma_diguo_gen_350'], // 辛加拉：卢修斯奎图斯、乌尔西基努斯，卢修斯约115年取辛加拉；乌尔西基努斯359年任东方骑兵长官
    city_lianyun: ['hepan_gaoxianzhi', 'nandou_sushili'], // 连云堡：高仙芝、苏失利，747年高仙芝破连云堡；苏失利是当时的小勃律王
    city_baoanjun: ['zhai_han_diqing', 'bfe_liuping'], // 保安军：狄青、刘平，1039年狄青在此破夏军；刘平1040年应召来援
    city_pinghaiwei: ['qi_d_qijiguang', 'qian_d_yudayou', 'ming_d_tanlun'], // 平海卫：戚继光、俞大猷、谭纶，1563年平海卫之战，谭纶以福建巡抚统军
    city_saerkeer: ['yidier_yidiewang'], // 萨尔克尔：约瑟夫，965年失萨尔克尔时的可萨可汗
    city_bam_citadel: ['xisi_yakubusafaer'], // 巴姆：雅库布，869年取巴姆，以为大本营
    city_bedzin: ['gen_casimir_great'], // 本津堡：卡齐米日，14世纪中叶把木堡改筑成石堡
    city_weirong: ['song_renfu'], // 威戎：任福，1041年好水川之战，战场就在附近
    city_daerban: ['sashan_khosrow'], // 打耳班：霍斯劳一世，6世纪筑打耳班石墙
    city_juyongguan: ['han_d_gen_146'], // 居庸关：耿舒，29年复军都，关在军都山
    city_hanguguan: ['qin_mengao'], // 函谷关：蒙骜，前247年信陵君率五国兵追至函谷关，秦兵不敢出
    city_hulaoguan: ['chuguo_caojiu', 'liusong_gen_378'], // 虎牢关：曹咎、毛德祖，前203年曹咎守成皋；423年毛德祖守虎牢
    city_jianmenguan: ['lizhou_d_liaohua', 'shu_zhangyi', 'qingqiang_jiangwei'], // 剑门关：廖化、张翼、姜维，263年同守剑阁拒钟会
    city_baishuiguan: ['baishui_yanghuai'], // 白水关：杨怀，212年守白水关
    city_dusong: ['dusong_zhangru'], // 独松关：张濡，1275年守独松关
    city_labate: ['gen_abu_yahya', 'muwaxide_axatafu'], // 拉巴特：阿布叶海亚、阿夏塔夫，穆瓦希德渡海用兵的集结地；营建它的雅库布曼苏尔是本家唯一名将，留在老家
    city_piantouguan: ['linhu_mafang'], // 偏头关：马芳，明九边名将
    city_lingshiguan: ['huo_songlaosheng'], // 灵石关：宋老生，617年屯霍邑拒李渊
    city_wuguan: ['qin_weizhang'], // 武关：魏章，前312年丹阳、蓝田之战拒楚
    city_xiaoguan: ['han_d_sunang'], // 萧关：孙卬，前166年匈奴入朝那萧关，都尉孙卬战死
    city_jingxingguan: ['bfe3_18'], // 井陉关：陈馀，前204年守井陉口拒韩信
    city_daomaguan: ['changshan_yangyanzhao'], // 倒马关：杨延昭，守北宋河北边关
    city_zijingguan: ['zijing_hanqing'], // 紫荆关：韩青，1449年守紫荆关战死
    city_shanhaiguan: ['linyu_wusangui'], // 山海关：吴三桂，1644年守山海关
    city_wushengguan: ['nan_liang_gen_402'], // 武胜关：蔡道恭，504年守义阳
    city_diaoyucheng: ['hezhou_wangjian'], // 钓鱼城：王坚，1259年守钓鱼城
    city_gaoque: ['xiongnu_baiyangwang'], // 高阙塞：白羊王，前127年在河南地被卫青击走
    city_hengpuguan: ['shixing_houandou', 'ouyang_ouyangwei'], // 横浦关：侯安都、欧阳頠，都是始兴一带的主事人：侯安都随陈霸先由此北上，欧阳頠在梁末任始兴内史
    city_yangshanguan: ['paiyao_huangguasi'], // 阳山关：黄瓜四，连州一带瑶民首领
    city_chiting: ['tang_guoyuanzhen'], // 赤亭关：郭元振，任安西大都护
    city_yumenguan: ['chagatai_genggong'], // 玉门关：耿恭，76年自疏勒城还，生入玉门关
    city_jilusai: ['han_d_gengkui', 'nan_xiongnu_shizi'], // 鸡鹿塞：耿夔、师子，89年随窦宪出鸡鹿塞，破北匈奴
    city_lulong_pass: ['qidan_tang_gen_482'], // 卢龙塞：可突于，733年与唐军战于榆关外都山
    city_fankou: ['chuguo_yuanyan'], // 樊口：薳延，楚国守江口的将领
    city_lushi: ['yun_luhunzi', 'yun_wuli'], // 陆浑关：陆浑子、吾离，前638年允戎迁于伊川陆浑
    city_chijin: ['chijin_qiewangshijia'], // 赤金堡：且旺失加，赤斤蒙古卫首领
    city_pidao: ['mao_wenlong_maowenlong'], // 皮岛：毛文龙，1622年起据皮岛开镇
    city_ningwuguan: ['ningwu_zhouyuji'], // 宁武关：周遇吉，1644年守宁武关战死
    city_yanmenguan: ['heng1_yangye', 'han_d_gen_207'], // 雁门关：杨业、臧旻，杨业980年在雁门破辽军；臧旻177年出雁门击鲜卑
    city_wuchuanzhen: ['yuwen_yuwentai'], // 武川镇：宇文泰，代郡武川人
    city_shimenguan: ['weizhou_weigao'], // 石门关：韦皋，镇西川，开石门道通南诏
    city_guyanguan: ['guyan_jiaolian'], // 古严关：焦琏，守桂林、严关拒清军
    city_akakinagusuku: ['anmei_yuwandaqin'], // 赤木名城：与湾大亲，奄美大岛首领
    city_duluohe: ['kaerka_abadaihan'], // 推河堡：阿巴岱，据推河、鄂尔浑一带
    city_longtanshancheng: ['jilin_fujun'], // 龙潭山：富俊，吉林将军
    city_wugucheng: ['huimo_gaoyanshou'], // 乌骨城：高延寿，645年率军援安市城
    city_chijianguan: ['taira_pingzhisheng'], // 赤间关：平知盛，1185年据彦岛，战于坛浦
    city_guizhicheng: ['jibei2_qingshuizongzhi'], // 备中高松城：清水宗治，1582年守备中高松城
    city_xinghe: ['menggu_d_gen_620'], // 兴和城：石抹明安，1211年在抚州一带归蒙古
    city_jingkou: ['wuwu_d_lvmeng', 'sunwu_d_zhuyi'], // 濡须口：吕蒙、朱异，213年吕蒙劝筑濡须坞；朱异继父朱桓领兵
    city_ningyuan: ['zu_d_yuanchonghuan'], // 宁远城：袁崇焕，1626年守宁远
    city_qingxiguan: ['zuo_d_wufu'], // 清溪关：吴复，洪武年间随军征西南
    city_shengjingguan: ['zangke_xielongyu'], // 胜境关：谢龙羽，牂牁首领
    city_qingliuguan: ['chuzhou_d_huangfuhui'], // 清流关：皇甫晖，956年守清流关拒赵匡胤
    city_juyansai: ['han_lubode'], // 遮虏障：路博德，前102年筑遮虏障于居延
    city_atuoke: ['pangzha_halixinge'], // 阿托克：哈里辛格，1813年阿托克之战统锡克军
    city_cheollyeong: ['ssangseong_lizichun'], // 铁岭关：李子春，1356年助高丽收复双城
    city_peiluximu: ['aiji_neiketaneibu'], // 佩鲁西姆：内克塔内布，前373年守佩鲁西姆拒波斯
    city_khotyn: ['osman_gen_714'], // 霍京：侯赛因帕夏，1673年霍京之战守军主将
    city_zhennanguan: ['ming_d_gen_663', 'gen_wang_tong'], // 镇南关：张辅、王通，张辅1406年由此一路入安南；王通1426年援交趾
    city_delusitaer: ['gen_ivaylo'], // 德鲁斯塔尔：伊瓦伊洛，1279年守德鲁斯塔尔
    city_mengteluo: ['montereau_pressy'], // 蒙特罗：普雷西，1420年守蒙特罗
    city_hawadeng: ['gen_dafydd'], // 哈瓦登：戴菲德，1282年袭取哈瓦登
    city_jinqi: ['gen_rajaram'], // 金奇：拉贾拉姆，1690年代守金奇
    city_baku: ['xierwan_farukusha'], // 巴库：法鲁克沙，希尔万沙，1501年败于萨法维
    city_la_mota: ['gen_ferdinand_ii'], // 拉莫塔堡：斐迪南二世，天主教双王经营拉莫塔堡
    city_atacama: ['inca_apocamac'], // 阿塔卡马：阿波卡马克，印加将领，统南部道路
};
