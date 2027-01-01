/**
 * 立绘显示调校：文件夹默认 + 单张覆盖 + 调校尺（样片/标线）
 * 由 PortraitTuner（/portrait-tuner.html）与游戏内 F2 校正器共同维护（均按立绘自身路径存单张覆盖）。
 * 读取见 PortraitAdjust.ts#resolvePortraitAdjust：自身路径 → canonical 兜底 → 文件夹默认。
 *
 * folders 键示例："/assets/daming/"
 * images 键示例："/assets/daming/daming (1).png"
 */
export interface PortraitAdjustValues {
    /** 相对缩放，默认 1 */
    scale?: number;
    /** 水平偏移（设计 px，CombatUI 会乘 COMBAT_UI_SCALE） */
    offsetX?: number;
    /** 垂直偏移（设计 px，正值向下） */
    offsetY?: number;
}

/** 全局默认：胸线水平位置（画布归一化 0–1，左→右） */
export const PORTRAIT_GUIDE_DEFAULT_CHEST_LINE_X = 0.5;
/** 全局默认：眼线垂直位置（画布归一化 0–1，顶→底） */
export const PORTRAIT_GUIDE_DEFAULT_EYE_LINE_Y = 0.24;

/** 调校工具专用：样片 + 眼线/胸线（CombatUI 不读取） */
export interface PortraitFolderGuide {
    /** 样片路径 */
    samplePath: string;
    /** 眼线 Y：768×1024 画布归一化 0–1（顶→底） */
    eyeLineY: number;
    /** 胸线 X：画布归一化 0–1（左→右） */
    chestLineX: number;
}

/** 文件夹未配置 guide 时的默认值 */
export const PORTRAIT_GUIDE_DEFAULT: PortraitFolderGuide = {
    samplePath: '',
    eyeLineY: PORTRAIT_GUIDE_DEFAULT_EYE_LINE_Y,
    chestLineX: PORTRAIT_GUIDE_DEFAULT_CHEST_LINE_X,
};

export interface PortraitAdjustData {
    folders?: Record<string, PortraitAdjustValues>;
    images?: Record<string, PortraitAdjustValues>;
    folderGuides?: Record<string, PortraitFolderGuide>;
}

export const DEFAULT_PORTRAIT_ADJUST: PortraitAdjustData = {
    "folders": {
        "/assets/BASHU/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL_ASIA/": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/DIANQIAN/": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/HEXI/": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JAPAN/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/JIANGNAN/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/KOREA/": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/LINGNAN/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/NORTH/": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/NORTHEAST/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/STEPPE/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/TIBET/": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WESTERN/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/daming/": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/litang/": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/liuhan/": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/manqing/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/panjun/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/pugan/": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/wuzhou/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/xianqin/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/yingqin/": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/zhaosong/": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        }
    },
    "images": {
        "/assets/CENTRAL/shang_fuhao.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/CENTRAL/tang_lishimin.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/yangshao_zhoubo.webp": {
            "scale": 1.22,
            "offsetX": 19,
            "offsetY": -11
        },
        "/assets/CENTRAL/yin_dixin.webp": {
            "scale": 0.97,
            "offsetX": 20,
            "offsetY": -33
        },
        "/assets/KHMER/siam_nalixuan.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/CENTRAL/wuzhou_d_wuzetian.webp": {
            "scale": 1.38,
            "offsetX": 1,
            "offsetY": 23
        },
        "/assets/CENTRAL/heyuan_d_heichichangzhi.webp": {
            "scale": 1.06,
            "offsetX": 7,
            "offsetY": 0
        },
        "/assets/HUGUANG/chunshen_huangxie.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/dongxian_sunbin.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/JIANGNAN/wu_sunwu.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/BASHU/gouding_wubo.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/JIANGNAN/jinling_tandaoji.webp": {
            "scale": 1.15,
            "offsetX": 19,
            "offsetY": -2
        },
        "/assets/BURMESE/dai_daoyingmeng.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/WEI/lingqiu_zhaowuling.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/huaiyang_zhouyafu.webp": {
            "scale": 1.02,
            "offsetX": 12,
            "offsetY": 20
        },
        "/assets/HUGUANG/dacheng_chenkai.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/CENTRAL/shangzhou_shangyang.webp": {
            "scale": 1.08,
            "offsetX": 4,
            "offsetY": -8
        },
        "/assets/HEXI/shazhou_zhangyichao.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/chanzhou_chairong.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/WEI/zhuozhou_anlushan.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/WEI/linyu_wusangui.webp": {
            "scale": 1.05,
            "offsetX": 11,
            "offsetY": -6
        },
        "/assets/WEI/jingdong_taohong.webp": {
            "scale": 0.98,
            "offsetX": 1,
            "offsetY": -27
        },
        "/assets/CENTRAL/han_baoyuan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/BASHU/chu_guanyu.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/BASHU/jingmen_zhaoyun.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/VIETNAMESE/luoyue_zhengce.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/CENTRAL/__闲置__CENTRAL_266.webp": {
            "scale": 1.2,
            "offsetX": 14,
            "offsetY": -2
        },
        "/assets/CENTRAL/zhou_jifa.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEI/dangzhou_qiangduan.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/fengzhou_wujie.webp": {
            "scale": 1.24,
            "offsetX": 38,
            "offsetY": -6
        },
        "/assets/WEI/jinzhou_lichengliang.webp": {
            "scale": 1.08,
            "offsetX": 10,
            "offsetY": -63
        },
        "/assets/JIANGNAN/wuwu_d_lvmeng.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/JIANGNAN/ruzhou_sunjian.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BASHU/baiman_gaoshengtai.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -51
        },
        "/assets/JIANGNAN/zhong_xiexuan.webp": {
            "scale": 1.3,
            "offsetX": 1,
            "offsetY": -15
        },
        "/assets/WEI/huang_d_sunshuao.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/yanchuan_d_yuefei.webp": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -30
        },
        "/assets/KHMER/champa_zhipenge.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/KHMER/luohu_ganmuding.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/KOREA/baiji_jiebo.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL_ASIA/tiemuer_tiemuer.webp": {
            "scale": 0.98,
            "offsetX": 4,
            "offsetY": -7
        },
        "/assets/JAPAN/ashikaga_zulizunshi.webp": {
            "scale": 0.96,
            "offsetX": 5,
            "offsetY": -30
        },
        "/assets/NORTHEAST/fuyu_weichoutai.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/HEXI/liangzhou_zhanggui.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/TIBET/gar_lunqinling.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/XIANBEI/liao_d_yelvabaoji.webp": {
            "scale": 1.03,
            "offsetX": 12,
            "offsetY": -6
        },
        "/assets/JAPAN/edo_dechuanjiakang.webp": {
            "scale": 0.9,
            "offsetX": 7,
            "offsetY": -11
        },
        "/assets/MONGOL/wulianghai_chelingwubashen.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/HUGUANG/chendiaoyan_chendiaoyan.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/MONGOL/huige_gulipeiluo.webp": {
            "scale": 0.86,
            "offsetX": -3,
            "offsetY": 2
        },
        "/assets/NORTHEAST/bohai_dazuorong.webp": {
            "scale": 1.26,
            "offsetX": 11,
            "offsetY": 7
        },
        "/assets/WEI/chijin_qiewangshijia.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/WEI/cao_d_caocao.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/bailang_tangzeng.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/NORTHEAST/aola_menglielun.webp": {
            "scale": 0.88,
            "offsetX": 1,
            "offsetY": 15
        },
        "/assets/NORTHEAST/dajin_wanyanaguda.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HUGUANG/heng_hetengjiao.webp": {
            "scale": 1.11,
            "offsetX": 17,
            "offsetY": -1
        },
        "/assets/NORTHEAST/eluoke_amuhaer.webp": {
            "scale": 1.24,
            "offsetX": 11,
            "offsetY": -8
        },
        "/assets/NORTHEAST/jilimi_takuna.webp": {
            "scale": 0.85,
            "offsetX": 8,
            "offsetY": -14
        },
        "/assets/JIANGNAN/yue_goujian.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MONGOL/pugu_ashinaguduolu.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BASHU/fu_zhou_yanyan.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/NORTHEAST/manzhou_d_duoergun.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/HUGUANG/bailian_wangconger.webp": {
            "scale": 1.41,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/MONGOL/keerkezi_manasi.webp": {
            "scale": 1,
            "offsetX": 17,
            "offsetY": -20
        },
        "/assets/WEI/hongzhou_zhuwenzheng.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JIANGNAN/linshihong_linshihong.webp": {
            "scale": 1.04,
            "offsetX": 8,
            "offsetY": 21
        },
        "/assets/BASHU/chenghan_lite.webp": {
            "scale": 0.97,
            "offsetX": 29,
            "offsetY": 5
        },
        "/assets/BASHU/shu_liubei.webp": {
            "scale": 0.89,
            "offsetX": -1,
            "offsetY": -11
        },
        "/assets/liuhan/__闲置__liuhan_16.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/BASHU/qingyi_fanchangsheng.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/JAPAN/hashiba_fengchenxiuji.webp": {
            "scale": 1.02,
            "offsetX": 5,
            "offsetY": -83
        },
        "/assets/WEI/fang_guozhen_fangguozhen.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/JIANGNAN/ouyue_zouyao.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/WEI/gongsun_d_gongsundu.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/huizhou_zhugeliang.webp": {
            "scale": 1.01,
            "offsetX": -2,
            "offsetY": 18
        },
        "/assets/CENTRAL/xiangzhou_lvwenhuan.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/JIANGNAN/wuyue_qianliu.webp": {
            "scale": 0.84,
            "offsetX": 9,
            "offsetY": -4
        },
        "/assets/WEI/tianxiong_tianchengsi.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/WEI/zhao_lianpo.webp": {
            "scale": 0.85,
            "offsetX": 8,
            "offsetY": 5
        },
        "/assets/JAPAN/shimotsuke_yudougongguanggang.webp": {
            "scale": 1,
            "offsetX": -4,
            "offsetY": -41
        },
        "/assets/SASANIAN/hali_gedaerzi.webp": {
            "scale": 0.85,
            "offsetX": 13,
            "offsetY": 26
        },
        "/assets/WESTERN/yuchi_weichiyao.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/WESTERN/yumi_anguo.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/MONGOL/kaerka_abadaihan.webp": {
            "scale": 0.99,
            "offsetX": 1,
            "offsetY": -23
        },
        "/assets/WEI/sima_d_simayi.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/BASHU/lizhou_d_liaohua.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/huizhou_yaosi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/CENTRAL/pizhou_lvbu.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/WEI/hejian_gongsunzan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/BASHU/wumeng_azi.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/mengcheng_d_gaoqiong.webp": {
            "scale": 1.03,
            "offsetX": 20,
            "offsetY": -18
        },
        "/assets/CENTRAL/beidi_yaochang.webp": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -6
        },
        "/assets/WEI/lu_zhangliao.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL/qi_simarangju.webp": {
            "scale": 1.03,
            "offsetX": 4,
            "offsetY": 5
        },
        "/assets/KOREA/sheng_d_liyiqi.webp": {
            "scale": 0.99,
            "offsetX": -2,
            "offsetY": -3
        },
        "/assets/KOREA/zhen_zhenxuan.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/xin_baiqi.webp": {
            "scale": 1.03,
            "offsetX": 4,
            "offsetY": 13
        },
        "/assets/BASHU/ba_bamanzi.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/baishui_yanghuai.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/chenzhou_d_zhanghao.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/HUGUANG/jingjiang_qushisi.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BASHU/daxi_ming_zhangxianzhong.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/BASHU/miao_amishi.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BASHU/liao_houhongyuan.webp": {
            "scale": 1.01,
            "offsetX": 39,
            "offsetY": 6
        },
        "/assets/WEI/ran_d_ranshouzhong.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/JIANGNAN/zhangshicheng_zhangshicheng.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/chaozhou_d_mafa.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/WEI/qu_d_quyi.webp": {
            "scale": 0.84,
            "offsetX": 5,
            "offsetY": -37
        },
        "/assets/BASHU/sou_gaodingyuan.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/BASHU/shuixi_anbangyan.webp": {
            "scale": 0.96,
            "offsetX": 25,
            "offsetY": 4
        },
        "/assets/BASHU/chen2_zhaofan.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/BASHU/langzhou_zhangfei.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JIANGNAN/yuzhou_zuti.webp": {
            "scale": 1.26,
            "offsetX": 21,
            "offsetY": -21
        },
        "/assets/BASHU/yang_bozhou_yangyinglong.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/zuo_d_wufu.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 43
        },
        "/assets/CENTRAL_ASIA/wuhu_dukake.webp": {
            "scale": 0.94,
            "offsetX": 2,
            "offsetY": 5
        },
        "/assets/CENTRAL_ASIA/yada_ahexiong.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WESTERN/yiwu_hanshen.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/sogdian_dewasitiqi.webp": {
            "scale": 1.04,
            "offsetX": 1,
            "offsetY": 15
        },
        "/assets/CENTRAL_ASIA/shi_clan_moheduotutun.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/TIBET/guge_chizhaxichabade.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL_ASIA/kazakh_hasimu.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WESTERN/tuoming_tuomin.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/CENTRAL_ASIA/shule_aersilan.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/SASANIAN/kalan_suhela.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/TIBET/faqiang_niechizanpu.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WESTERN/pishan_daihu.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MUGHAL/baha_gaiwamu.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_05.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/zhaosong/__闲置__zhaosong_24.webp": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -14
        },
        "/assets/CENTRAL/__闲置__CENTRAL_43.webp": {
            "scale": 0.94,
            "offsetX": 3,
            "offsetY": 7
        },
        "/assets/WEI/shatuo_likeyong.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/BASHU/mi_mizhu.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__CENTRAL_41.webp": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/wanzhou_shangguankui.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WEI/gaoqi_d_gaohuan.webp": {
            "scale": 1.11,
            "offsetX": 14,
            "offsetY": -10
        },
        "/assets/WEI/sunqin_sunchuanting.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/suzhou_d_shikefa.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEI/ming_d_zhudi.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/JIANGNAN/jinan_tiexuan.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -55
        },
        "/assets/daming/__闲置__JIANGNAN_22.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": -78
        },
        "/assets/daming/__闲置__daming_14.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/KHMER/basha_d_daogengmeng.webp": {
            "scale": 1.23,
            "offsetX": -31,
            "offsetY": 51
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_21.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/CENTRAL/kunming_yi_lucheng.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_26.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/WEI/mu_lijiang_muzeng.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BURMESE/pyu_moluo.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/WEI/shuizhen_qudaren.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/BURMESE/hantawadi_mangyinglong.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/WESTERN/humi_zhentan.webp": {
            "scale": 1.02,
            "offsetX": 4,
            "offsetY": -4
        },
        "/assets/WEI/chile_hulvjin.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEI/erzhu_erzhurong.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/HEXI/__闲置__HEXI_14.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/HEXI/__闲置__HEXI_20.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/XIANBEI/da_yuan_kuokuotiemuer.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HEXI/yingli_jilasiyi.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/JAPAN/totomi_jiujingzhongci.webp": {
            "scale": 0.97,
            "offsetX": 3,
            "offsetY": -28
        },
        "/assets/JAPAN/__闲置__JAPAN_06.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JAPAN/__闲置__JAPAN_08.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -47
        },
        "/assets/JAPAN/__闲置__JAPAN_09.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JAPAN/__闲置__JAPAN_14.webp": {
            "scale": 1.12,
            "offsetX": 21,
            "offsetY": -11
        },
        "/assets/JAPAN/aizu_pushengshixiang.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/JAPAN/anmei_yuwandaqin.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/JAPAN/higo_d_juchiwuguang.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/JAPAN/iyo_d_cunshangwuji.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JAPAN/izumo_shanzhonglujie.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -55
        },
        "/assets/JAPAN/jinchuan_jinchuanyiyuan.webp": {
            "scale": 1.07,
            "offsetX": 21,
            "offsetY": -14
        },
        "/assets/JAPAN/kai_wutianxinxuan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/JAPAN/kakizaki_liqiqingguang.webp": {
            "scale": 0.92,
            "offsetX": 1,
            "offsetY": -2
        },
        "/assets/JAPAN/mino_dagujiji.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/JAPAN/otomo_d_lihuadaoxue.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/JAPAN/owari_zhitianxinchang.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -39
        },
        "/assets/JAPAN/sagami_beitiaoshikang.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/JAPAN/sanada_d_zhentianxingcun.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/JAPAN/satsuma_daojinjiajiu.webp": {
            "scale": 0.91,
            "offsetX": 6,
            "offsetY": -22
        },
        "/assets/JAPAN/suwa_d_zoufanglaizhong.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/JAPAN/taira_pingzhisheng.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JAPAN/zhuqian_shaoerzineng.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/JIANGNAN/fu2_zhoudi.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEI/hu_d_husansheng.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JIANGNAN/jiang_s_huanggai.webp": {
            "scale": 1.3,
            "offsetX": 10,
            "offsetY": -33
        },
        "/assets/JIANGNAN/jiujiang_zhouyu.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/WEI/qian_d_yudayou.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JIANGNAN/shanyue_sunce.webp": {
            "scale": 0.99,
            "offsetX": 3,
            "offsetY": -26
        },
        "/assets/CENTRAL/wan_liuyuan.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/wan_lukang.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/CENTRAL/wang_s_wanghua.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/xie_xiefangde.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/JIANGNAN/yezongliu_yezongliu.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/KOREA/chungju_d_quanli.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/KOREA/danluo_jintongjing.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/KOREA/donghui_nanlv.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/KOREA/gaya_jinshoulu.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/KOREA/hui_bunaihou.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/KOREA/jingcheng_d_yuyouzhao.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/KOREA/joseon_lichenggui.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/lelang_wangqi.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/NORTHEAST/luzhou_zhangwenxiu.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/KOREA/naju_d_wangjian_wangye.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/KOREA/sambyeol_lishunchen.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/KOREA/ssangseong_cuiying.webp": {
            "scale": 0.94,
            "offsetX": 8,
            "offsetY": -29
        },
        "/assets/KOREA/ssangseong_lizichun.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/buyi_d_weichaoyuan.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/HUGUANG/cen_d_cenmeng.webp": {
            "scale": 1.17,
            "offsetX": 31,
            "offsetY": 11
        },
        "/assets/WEI/yangshe_yangshezhi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/BASHU/dongzu_wumian.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/HUGUANG/guangzhou_liuyin.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/KHMER/linyi_fanyangmai.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/longwu_huangdaozhou.webp": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL/shen_shenbo.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/yan_leyi.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/guide_d_xiaohe.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/HUGUANG/yingzhou_liuyan.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/litang/__闲置__litang_05.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/suzhou_huoqubing.webp": {
            "scale": 1.04,
            "offsetX": 1,
            "offsetY": -11
        },
        "/assets/CENTRAL/ningkou_liling.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/dongsheng_weishang.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": -74
        },
        "/assets/NORTHEAST/qinghai_yuezhongqi.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/NORTHEAST/dawoer_baerdaqi.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/NORTHEAST/wula_buzhantai.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/manqing/__闲置__manqing_06.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/WEI/qingyuan_bd_zhoudewei.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/NORTH/__闲置__NORTH_04.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WEI/guzhu_tianyu.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/NORTHEAST/haixi_nvzhen_baiyindali.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/NORTHEAST/heishui_nishuli.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/NORTHEAST/jilin_fujun.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/XIANBEI/keerqin_aoba.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/NORTHEAST/kuye_kuye_qichayi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/mao_wenlong_maowenlong.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/NORTHEAST/nifuhe_baerhudai.webp": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/nuergan_kangwang.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/NORTHEAST/suolun_bomuboguoer.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/NORTHEAST/sushen_tudiji.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/NORTHEAST/wure_wuzhaodu.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/NORTHEAST/yehe_jintaiji.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/panjun/__闲置__panjun_24.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/panjun/__闲置__PANJUN_14.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/panjun/__闲置__PANJUN_18.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WEI/baibo_guotai.webp": {
            "scale": 1,
            "offsetX": 11,
            "offsetY": 20
        },
        "/assets/CENTRAL/dashun_lizicheng.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/panjun/__闲置__PANJUN_04.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/LINGNAN/__闲置__WESTERN_24.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/panjun/__闲置__PANJUN_12.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/TIBET/gar_kham_dengbazeren.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/bayegu_qulishi.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/MONGOL/bulat_beiduanchaer.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/MONGOL/buriat_tumenjiergale.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/MONGOL/dingling_weilu.webp": {
            "scale": 1.18,
            "offsetX": 27,
            "offsetY": -7
        },
        "/assets/CENTRAL_ASIA/geluolu_chisipijia.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MONGOL/heisha_d_houlihu.webp": {
            "scale": 0.9,
            "offsetX": 8,
            "offsetY": 2
        },
        "/assets/MONGOL/huyan_peicen.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/TIBET/ali_gandancaiwang.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/TIBET/gongbu_gongbumangbuzhi.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/MONGOL/kiyad_yesugai.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/XIANBEI/kumo_xiwanghuilibao.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/XIANBEI/kumoxi_ahuihui.webp": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TIBET/pazhu_redangunsangpa.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/MONGOL/naiman_taiyanghan.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/MONGOL/nuoyan_d_sanyinnuoyan.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/TIBET/niang_suonanjiabo.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/XIANBEI/ongut_alawusi.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/XIANBEI/qidan_shulvping.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/MONGOL/shiwei_saihou.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/XIANBEI/sunite_sousai.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/MONGOL/tatar_mieguzhen.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/XIANBEI/tumed_andahan.webp": {
            "scale": 1.29,
            "offsetX": 8,
            "offsetY": -7
        },
        "/assets/MONGOL/tumengken_tumengken.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/MONGOL/tushetu_tuxietuhan.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/TIBET/kangba_suonuomugunbu.webp": {
            "scale": 1.13,
            "offsetX": 7,
            "offsetY": -8
        },
        "/assets/WESTERN/qiuci_baiba.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/XIANBEI/wuzhumuqin_duoerji.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/TIBET/__闲置__TIBET_06.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/TIBET/xihai_d_fulianchou.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/MONGOL/yaoluoge_yaoluogepusa.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/XIANBEI/yuan_d_hubilie.webp": {
            "scale": 1.23,
            "offsetX": -1,
            "offsetY": -23
        },
        "/assets/MONGOL/zhadalan_zhamuhe.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/MONGOL/zhuerqi_sachabieqi.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/TIBET/gongtang_gongtangcang.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/TIBET/bailan_pabala.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/TIBET/dalung_sangjiwen.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/dulan_dashibatuer.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/TIBET/fuguo_yizeng.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/gandenpozhang_dibasangjiejiacuo.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TIBET/jinchuan_g_shaluoben.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/TIBET/karmapa_queyingduoji.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/WESTERN/keliya_fuduxin.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TIBET/khyungpo_qiongbobangse.webp": {
            "scale": 1,
            "offsetX": 32,
            "offsetY": 5
        },
        "/assets/TIBET/kongsa_kongsayiduo.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/TIBET/tubo_songzanganbu.webp": {
            "scale": 1.05,
            "offsetX": 14,
            "offsetY": 5
        },
        "/assets/TIBET/yangtong_chisongdezan.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JIANGNAN/bailong_suomai.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MONGOL/duerbote_duerbote_taiji.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL_ASIA/kala_satuke.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/WESTERN/ruoqiang_quhulai.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/WESTERN/xiye_zihe.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/wuzhou/__闲置__wuzhou_02.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/wuzhou/__闲置__wuzhou_04.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/wuzhou/__闲置__wuzhou_08.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/wuzhou/__闲置__wuzhou_10.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/wuzhou/__闲置__wuzhou_11.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/wuzhou/__闲置__wuzhou_14.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/wuzhou/__闲置__wuzhou_15.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/wuzhou/__闲置__wuzhou_16.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/wuzhou/__闲置__wuzhou_18.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/wuzhou/__闲置__wuzhou_19.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/xianqin/__闲置__xianqin_06.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/xianqin/__闲置__xianqin_08.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/xianqin/__闲置__xianqin_11.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/yingqin/__闲置__yingqin_01.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/yingqin/__闲置__yingqin_04.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/yingqin/__闲置__yingqin_05.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/yingqin/__闲置__yingqin_06.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/yingqin/__闲置__yingqin_08.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/yingqin/__闲置__yingqin_09.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/yingqin/__闲置__yingqin_10.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/ruo_wangjian.webp": {
            "scale": 0.99,
            "offsetX": 4,
            "offsetY": 11
        },
        "/assets/CENTRAL/sizhou_hanshizhong.webp": {
            "scale": 1.25,
            "offsetX": 5,
            "offsetY": -24
        },
        "/assets/CENTRAL/tingzhou_d_chenmin.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/zhaosong/__闲置__zhaosong_17.webp": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": 24
        },
        "/assets/CENTRAL/changshaguo_xinqiji.webp": {
            "scale": 0.9,
            "offsetX": 3,
            "offsetY": -39
        },
        "/assets/CENTRAL/luoping_zhangshijie.webp": {
            "scale": 1.15,
            "offsetX": 7,
            "offsetY": 24
        },
        "/assets/CENTRAL/chagatai_genggong.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/xiutu_jinridi.webp": {
            "scale": 0.95,
            "offsetX": 15,
            "offsetY": 18
        },
        "/assets/HEXI/lushui_dongzhuo.webp": {
            "scale": 1.13,
            "offsetX": 12,
            "offsetY": -31
        },
        "/assets/WEI/bozhou_d_yujin.webp": {
            "scale": 1.03,
            "offsetX": 7,
            "offsetY": 27
        },
        "/assets/WEI/tujia_d_qinliangyu.webp": {
            "scale": 1.28,
            "offsetX": 6,
            "offsetY": 23
        },
        "/assets/xianqin/__闲置__xianqin_15.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/HUGUANG/xichu_xiangyu.webp": {
            "scale": 1.26,
            "offsetX": -29,
            "offsetY": -30
        },
        "/assets/liuhan/__闲置__liuhan_13.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/VIETNAMESE/jing_dingbuling.webp": {
            "scale": 1.05,
            "offsetX": -1,
            "offsetY": 21
        },
        "/assets/CENTRAL/zhuoshi_gaopian.webp": {
            "scale": 1.04,
            "offsetX": -24,
            "offsetY": 4
        },
        "/assets/JIANGNAN/liu_yingbu.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JIANGNAN/ouyang_ouyangwei.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/sui_yangjian.webp": {
            "scale": 1.05,
            "offsetX": 13,
            "offsetY": -12
        },
        "/assets/JIANGNAN/danyang_huanwen.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_01.webp": {
            "scale": 0.79,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/CENTRAL/yiyang_d_mengzongzheng.webp": {
            "scale": 1.18,
            "offsetX": 23,
            "offsetY": -13
        },
        "/assets/HEXI/yuezhi_xihou.webp": {
            "scale": 1.16,
            "offsetX": -10,
            "offsetY": -7
        },
        "/assets/LINGNAN/__闲置__LINGNAN_15.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/VIETNAMESE/leloi.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WEI/liuzhou_shenxiyi.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/HUGUANG/minyue_wuzhu.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JIANGNAN/zhongxiang_ganning.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BENGALIS/ahaomu_laqite.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/BURMESE/jingpozu_zaodan.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/BASHU/shuizu_panxinjian.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BASHU/dali_duansiping.webp": {
            "scale": 0.99,
            "offsetX": 10,
            "offsetY": 5
        },
        "/assets/LINGNAN/__闲置__LINGNAN_08.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/sunwu_d_sunquan.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/HUGUANG/xushouhui_zhaopusheng.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BURMESE/dongxu_mangruiti.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/panjun/__闲置__PANJUN_20.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/JIANGNAN/shuntian_linshuangwen.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/zhaosong/__闲置__zhaosong_15.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_66.webp": {
            "scale": 1.01,
            "offsetX": 13,
            "offsetY": 6
        },
        "/assets/LINGNAN/__闲置__LINGNAN_11.webp": {
            "scale": 0.93,
            "offsetX": -13,
            "offsetY": 26
        },
        "/assets/HUGUANG/nong2_nongzhigao.webp": {
            "scale": 0.95,
            "offsetX": -10,
            "offsetY": 21
        },
        "/assets/CENTRAL/lulin_liuxiu.webp": {
            "scale": 1.29,
            "offsetX": 10,
            "offsetY": -19
        },
        "/assets/CENTRAL/shaozhou_zhangzhensun.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/fushi_wangmeng.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/LINGNAN/__闲置__LINGNAN_12.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/HUGUANG/monong_anong.webp": {
            "scale": 0.79,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL_ASIA/seljuq_sangjiaer.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/CENTRAL/qing_quduan.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_28.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/WEI/luming_luxiangsheng.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/daming/__闲置__daming_09.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/WEI/huai_zhuyuanzhang.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/HEXI/xiazhou_lijiqian.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/guazhou_zhangshougui.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/HEXI/dangxiang_liyuanhao.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/pingyuan_yanzhenqing.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_05.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/JIANGNAN/she_ethnic_leiwanxing.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/HUGUANG/wuling_xiangdancheng.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/LINGNAN/__闲置__LINGNAN_13.webp": {
            "scale": 0.82,
            "offsetX": 10,
            "offsetY": 9
        },
        "/assets/CENTRAL/bing_liji.webp": {
            "scale": 1.14,
            "offsetX": 7,
            "offsetY": -6
        },
        "/assets/VIETNAMESE/dayue_chenguojun.webp": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": 3
        },
        "/assets/CENTRAL/loufan_xuerengui.webp": {
            "scale": 1.44,
            "offsetX": 42,
            "offsetY": -71
        },
        "/assets/CENTRAL/cangzhou_liurengong.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/JIANGNAN/taiping_shidakai.webp": {
            "scale": 1.02,
            "offsetX": 2,
            "offsetY": 1
        },
        "/assets/panjun/__闲置__PANJUN_22.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/woye_huangfugui.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL/jingzhou_gs_huangfusong.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/XIANBEI/chahar_yantiemuer.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HEXI/xianlingqiang_dianling.webp": {
            "scale": 1.09,
            "offsetX": 8,
            "offsetY": -2
        },
        "/assets/MONGOL/oirat_ming_gaerdan.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MONGOL/wala_yexian.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/STEPPE/__闲置__STEPPE_47.webp": {
            "scale": 1.05,
            "offsetX": 4,
            "offsetY": -7
        },
        "/assets/JAPAN/nanbu_nanbuqingzheng.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/yuwen_yuwentai.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/WEI/shizhao_d_shihu.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/yingzhou_ying_d_muronghuang.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/XIANBEI/dingzhou_d_murongchui.webp": {
            "scale": 1.03,
            "offsetX": -8,
            "offsetY": 33
        },
        "/assets/MONGOL/huite_amuersana.webp": {
            "scale": 1.15,
            "offsetX": 10,
            "offsetY": 3
        },
        "/assets/NORTHEAST/wuji_yilizhi.webp": {
            "scale": 1.14,
            "offsetX": 7,
            "offsetY": 3
        },
        "/assets/XIANBEI/murong_murongke.webp": {
            "scale": 1.07,
            "offsetX": 15,
            "offsetY": 33
        },
        "/assets/NORTHEAST/yeren_nvzhen_boke.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/KOREA/huimo_gaoyanshou.webp": {
            "scale": 1.1,
            "offsetX": 3,
            "offsetY": -7
        },
        "/assets/XIANBEI/xiongding_murongyong.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/XIANBEI/baidi_baidizi.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WESTERN/cheshihou_angui.webp": {
            "scale": 0.93,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/WEI/wudu_dengai.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/JAPAN/fujiwara_yuanyijing.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JAPAN/__闲置__JAPAN_17.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/XIANBEI/mushi_muchong.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -52
        },
        "/assets/JIANGNAN/xiao_d_xiaoyan.webp": {
            "scale": 1.1,
            "offsetX": 4,
            "offsetY": -30
        },
        "/assets/CENTRAL/song2_houjunji.webp": {
            "scale": 1.06,
            "offsetX": 24,
            "offsetY": -11
        },
        "/assets/CENTRAL/jiashi_wangxuance.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/WEI/tuoba_tuobagui.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/XIANBEI/yunzhong_tuobaliwei.webp": {
            "scale": 1.13,
            "offsetX": -22,
            "offsetY": 28
        },
        "/assets/XIANBEI/xianbei_tuobamao.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/STEPPE/__闲置__STEPPE_56.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL/pugu_puguhuaien.webp": {
            "scale": 1.03,
            "offsetX": 3,
            "offsetY": -21
        },
        "/assets/WEI/yao_liuyuan.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/CENTRAL/zangke_xielongyu.webp": {
            "scale": 1.26,
            "offsetX": 5,
            "offsetY": -33
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_17.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/WESTERN/xiliao_yelvdashi.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/KOREA/xuantu_yuangaisuwen.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/yizhou_wanyanloushi.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/NORTHEAST/dazhen_wanyantiege.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/NORTHEAST/jurchen_wanyanzongbi.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/mohe_wanyanzonghan.webp": {
            "scale": 0.87,
            "offsetX": -3,
            "offsetY": 11
        },
        "/assets/JIANGNAN/shixing_houandou.webp": {
            "scale": 1.04,
            "offsetX": 14,
            "offsetY": -8
        },
        "/assets/WEI/yingzhou_d2_licunxu.webp": {
            "scale": 0.87,
            "offsetX": 7,
            "offsetY": 4
        },
        "/assets/XIANBEI/kang_liangshidou.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/shuofang_weiqing.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL_ASIA/kawusi_haidaer.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WEI/dai_d_shijingtang.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/tuerhute_wobaxi.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/JAPAN/aki_maoliyuanjiu.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JAPAN/jibei2_qingshuizongzhi.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/pulei_dougu.webp": {
            "scale": 0.94,
            "offsetX": 10,
            "offsetY": -23
        },
        "/assets/XIANBEI/merkit_boyan.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/zhongshan_yangaoqing.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/WEI/jiyuan_huluguang.webp": {
            "scale": 0.93,
            "offsetX": 9,
            "offsetY": -5
        },
        "/assets/MONGOL/kelie_zhaheganbu.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/MONGOL/xijue_ganyanshou.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL/hezhou_wangjian.webp": {
            "scale": 1,
            "offsetX": 14,
            "offsetY": 7
        },
        "/assets/BASHU/cuanshi_cuanlongyan.webp": {
            "scale": 0.8809,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/NORTH/__闲置__NORTH_03.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/wangyan_wangyan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/JAPAN/haikou_wangzhi.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/shenshi_wentianxiang.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/HUGUANG/zhuang_d_washifuren.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__CENTRAL_32.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/JIANGNAN/wang_d_liuyu.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HUGUANG/shaozhou_d_mayin.webp": {
            "scale": 1.05,
            "offsetX": 21,
            "offsetY": -6
        },
        "/assets/JIANGNAN/yue_d_lusu.webp": {
            "scale": 1.11,
            "offsetX": -1,
            "offsetY": -3
        },
        "/assets/CENTRAL/kong_d_caogui.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/NORTHEAST/gumie_liuyu.webp": {
            "scale": 1.1,
            "offsetX": 14,
            "offsetY": -8
        },
        "/assets/WEI/cai_lishuo.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/NORTHEAST/agui.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/__闲置__CENTRAL_33.webp": {
            "scale": 0.71,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/hongnong_jun_yangsu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/weihaiwei_sudingfang.webp": {
            "scale": 1.04,
            "offsetX": 4,
            "offsetY": -4
        },
        "/assets/HUGUANG/guizhou_lidingguo.webp": {
            "scale": 0.81,
            "offsetX": 6,
            "offsetY": -3
        },
        "/assets/CENTRAL/juandu_peixingjian.webp": {
            "scale": 1.23,
            "offsetX": 8,
            "offsetY": 3
        },
        "/assets/CENTRAL/lingwu_guoziyi.webp": {
            "scale": 1.37,
            "offsetX": 23,
            "offsetY": -39
        },
        "/assets/CENTRAL/hepan_gaoxianzhi.webp": {
            "scale": 1.31,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/fangla_fangla.webp": {
            "scale": 1.26,
            "offsetX": -8,
            "offsetY": -38
        },
        "/assets/BASHU/luodian_shexiang.webp": {
            "scale": 0.77,
            "offsetX": 1,
            "offsetY": -4
        },
        "/assets/BASHU/nanzhao_geluofeng.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/SASANIAN/guzgan_abuhalisi.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/mamon_mameng.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_97.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL_ASIA/jiazini_mahamaode.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/nongzhigao_huangshimi.webp": {
            "scale": 1.03,
            "offsetX": 14,
            "offsetY": 24
        },
        "/assets/JAPAN/gonggu_gonggudaozhu.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/daming/__闲置__daming_13.webp": {
            "scale": 0.98,
            "offsetX": 9,
            "offsetY": -38
        },
        "/assets/WEI/yi_yuqian.webp": {
            "scale": 0.93,
            "offsetX": 24,
            "offsetY": 6
        },
        "/assets/CENTRAL/jiaodong_tiandan.webp": {
            "scale": 0.92,
            "offsetX": 32,
            "offsetY": -49
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_27.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/MONGOL/jalair_muhuali.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/baiyang_mengtian.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/JIANGNAN/yang_zhou_yangxingmi.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/BURMESE/pagan_anulvtuo.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/TIBET/duomi_lunkongre.webp": {
            "scale": 0.93,
            "offsetX": -14,
            "offsetY": -2
        },
        "/assets/TIBET/galangdiba_wangqindundui.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/NORTHEAST/mingzheng_jianzandechang.webp": {
            "scale": 0.78,
            "offsetX": 6,
            "offsetY": 8
        },
        "/assets/WEI/hani_d_zhebi.webp": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/WEI/zu_d_yuanchonghuan.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/zhaosong/__闲置__zhaosong_18.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/zhaosong/__闲置__zhaosong_16.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/zhaosong/__闲置__zhaosong_20.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/zhaosong/__闲置__zhaosong_21.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/zhaosong/__闲置__zhaosong_22.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/zhaosong/__闲置__zhaosong_27.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/huan_zhongshidao.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/XIANBEI/dongdan_yelvbei.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/XIANBEI/houliao_yelvliuge.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/XIANBEI/yel_yelvxiuge.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/JIANGNAN/tongma_taishici.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/CENTRAL/huangwang_huangchao.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/BASHU/dianguo_zhuangqiao.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL_ASIA/jibin_jianisejia.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JAPAN/__闲置__JAPAN_24.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/JAPAN/echigo_shangshanqianxin.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/JAPAN/iga_d_baididanbo.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/panjun/__闲置__PANJUN_23.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/MALAY/ketagalan_huangqingyun.webp": {
            "scale": 0.94,
            "offsetX": 7,
            "offsetY": 28
        },
        "/assets/CENTRAL_ASIA/chuyue_shatuonasu.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/JAPAN/__闲置__JAPAN_26.webp": {
            "scale": 0.84,
            "offsetX": 7,
            "offsetY": -20
        },
        "/assets/JAPAN/date_d_yidazhengzong.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/HUGUANG/liren_funanshe.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/leizhou_limao.webp": {
            "scale": 1.02,
            "offsetX": 30,
            "offsetY": -9
        },
        "/assets/CENTRAL/xinjiang_maji.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BASHU/qingqiang_jiangwei.webp": {
            "scale": 1,
            "offsetX": -13,
            "offsetY": -16
        },
        "/assets/BASHU/ailao_leilao.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_20.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/KHMER/zhancheng_zhimin.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/gaoliang_geshuhan.webp": {
            "scale": 1.13,
            "offsetX": -27,
            "offsetY": 20
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_26.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/CENTRAL/yuan_cj_d_lishuo.webp": {
            "scale": 1.26,
            "offsetX": 4,
            "offsetY": -3
        },
        "/assets/WEI/dayu_wangshouren.webp": {
            "scale": 1.13,
            "offsetX": 29,
            "offsetY": -8
        },
        "/assets/manqing/__闲置__NORTHEAST_30.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -62
        },
        "/assets/CENTRAL/jilizhou_chengmingzhen.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/__闲置__CENTRAL_22.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/__闲置__CENTRAL_19.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/qi_d_qijiguang.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -56
        },
        "/assets/daming/__闲置__JIANGNAN_20.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/yang_aner_yangan.webp": {
            "scale": 1.21,
            "offsetX": 10,
            "offsetY": -18
        },
        "/assets/MONGOL/rouran_shelun.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/HUGUANG/nanyue_zhaotuo.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -42
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_98.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/MONGOL/dzungar_galedanceling.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/BASHU/cangsong_machao.webp": {
            "scale": 1.02,
            "offsetX": 16,
            "offsetY": -37
        },
        "/assets/xianqin/__闲置__xianqin_36.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/xianqin/__闲置__xianqin_34.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/daming/__闲置__JIANGNAN_21.webp": {
            "scale": 1.1,
            "offsetX": 6,
            "offsetY": 3
        },
        "/assets/JIANGNAN/ming_zheng_zhengchenggong.webp": {
            "scale": 0.99,
            "offsetX": 10,
            "offsetY": -2
        },
        "/assets/WEI/wei_wuqi.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/WEI/jin_xianzhen.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/xianqin/__闲置__xianqin_29.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/xianqin/__闲置__xianqin_30.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/xianqin/__闲置__xianqin_31.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/MONGOL/choros_tuohuan.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/guangxin_shixie.webp": {
            "scale": 0.82,
            "offsetX": 1,
            "offsetY": -12
        },
        "/assets/JAPAN/__闲置__JAPAN_27.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/JAPAN/chosokabe_changzongwobuyuanqin.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/litang/__闲置__litang_10.webp": {
            "scale": 1.07,
            "offsetX": 11,
            "offsetY": -5
        },
        "/assets/xianqin/__闲置__xianqin_33.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/TIBET/lang_clan_jiangqujianzan.webp": {
            "scale": 1.07,
            "offsetX": 12,
            "offsetY": -15
        },
        "/assets/STEPPE/__闲置__STEPPE_69.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/MONGOL/manghuti_weidaer.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/HUGUANG/chenli_d_zuoxianwang.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/HEXI/weiming_weiminglinggong.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/MONGOL/mengwu_hebulehan.webp": {
            "scale": 1.05,
            "offsetX": -18,
            "offsetY": -28
        },
        "/assets/zhaosong/__闲置__zhaosong_25.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/didao_wangshao.webp": {
            "scale": 0.92,
            "offsetX": 19,
            "offsetY": 0
        },
        "/assets/TIBET/daca_dacajilong.webp": {
            "scale": 1.04,
            "offsetX": 14,
            "offsetY": 12
        },
        "/assets/BASHU/kui_gongsunshu.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/lai_wangshifan.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/BASHU/cong_puhu.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/HUGUANG/ruochu_doulian.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_20.webp": {
            "scale": 0.76,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/TIBET/xiaobolu_meijinmang.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -53
        },
        "/assets/xianqin/__闲置__xianqin_37.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/HEXI/quanrong_yiquhai.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/CENTRAL/chimei_fanchong.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL_ASIA/badakhshan_yaerbeige.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/JAPAN/__闲置__JAPAN_28.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/JAPAN/yizhi_beigou.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JAPAN/osumi_ganfujianxu.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/JAPAN/__闲置__JAPAN_30.webp": {
            "scale": 1.11,
            "offsetX": 22,
            "offsetY": -8
        },
        "/assets/JAPAN/so_zongyizhi.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/NORTHEAST/maomingan_suoetu.webp": {
            "scale": 1,
            "offsetX": 13,
            "offsetY": -25
        },
        "/assets/KOREA/xinluo_jinyuxin.webp": {
            "scale": 0.89,
            "offsetX": 2,
            "offsetY": 0
        },
        "/assets/KOREA/__闲置__KOREA_09.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/KOREA/goryeo_jianghanzan.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/NORTHEAST/adao_d_mafushou.webp": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": -16
        },
        "/assets/liuhan/__闲置__liuhan_23.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/BASHU/shengmiao_baoli.webp": {
            "scale": 0.94,
            "offsetX": 5,
            "offsetY": -2
        },
        "/assets/HEXI/yangguan_lihao.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_44.webp": {
            "scale": 0.76,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/xianqin/__闲置__xianqin_38.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/wuzhou/__闲置__wuzhou_20.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/JAPAN/__闲置__JAPAN_32.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/JAPAN/kaga_d_xiajianlailian.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/wuzhou/__闲置__wuzhou_25.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/liuhan/__闲置__liuhan_24.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/daming/__闲置__JIANGNAN_23.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/wuzhou/__闲置__wuzhou_22.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/wuzhou/__闲置__wuzhou_23.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/CENTRAL/__闲置__CENTRAL_45.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/wuzhou/__闲置__wuzhou_24.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/BASHU/yueyi_zhangyi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/CENTRAL_ASIA/mangshi_mangewang.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/CUMAN/xiemian_xiemianwang.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/SASANIAN/xierwan_farukusha.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ORIE/dedan_dedanwang.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/MACEDONIAN/beileinisi_tuolemiershi.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ORIE/nabatai_aleitasi.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/SASANIAN/ansxi_aershake.webp": {
            "scale": 1.1,
            "offsetX": 2,
            "offsetY": 26
        },
        "/assets/ORIE/guyashu_shamushi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/FRANKS/jialatai_deaota.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/aiaoniya_alisita.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CUMAN/kesa_bulan.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/aiji_lameisisi.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__闲置__PERSIAN_03.webp": {
            "scale": 1.03,
            "offsetX": 7,
            "offsetY": 2
        },
        "/assets/CENTRAL/dang_d_zhuwen.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_46.webp": {
            "scale": 0.96,
            "offsetX": 13,
            "offsetY": 7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_47.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/PERSIAN/aqimeinide_daliushi.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/SASANIAN/safawei_d_abasi.webp": {
            "scale": 1.04,
            "offsetX": 13,
            "offsetY": -8
        },
        "/assets/BYZANTINE/bendou_alikesai.webp": {
            "scale": 1.1,
            "offsetX": 6,
            "offsetY": 3
        },
        "/assets/TURKS/heti_muwatali.webp": {
            "scale": 1.29,
            "offsetX": -9,
            "offsetY": 0
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_21.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/TURKS/fulijiya_maidasi.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/TURKS/ldiya_keluoyisi.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/GREECE/pajiama_oumainisi.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/BYZANTINE/bitiniya_diaoduoer.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_55.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TURKS/luomu_jilijie.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/MACEDONIAN/sailiugu_antiaoke.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/ORIE/womaya_muaweiye.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_42.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/ORIE/xibolai_dawei.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/MACEDONIAN/tuolemi_tuolemi.webp": {
            "scale": 1.55,
            "offsetX": 2,
            "offsetY": 34
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_39.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ORIE/jialedi_nibujianisa.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/ORIE/paermila_zhinuobiya.webp": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": 5
        },
        "/assets/litang/__闲置__litang_14.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_02.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ORIE/abasi_mansuer.webp": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": 25
        },
        "/assets/ORIE/xikesuosi_salidi.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ORIE/yashu_saergong.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/xianqin/__闲置__xianqin_39.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ORIE/youfaladi_yehaiya.webp": {
            "scale": 1.1,
            "offsetX": 4,
            "offsetY": 30
        },
        "/assets/CENTRAL/__闲置__CENTRAL_57.webp": {
            "scale": 0.95,
            "offsetX": 2,
            "offsetY": 7
        },
        "/assets/ROMA/qiliqiya_pangpei.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/STEPPE/__闲置__STEPPE_50.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_46.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/ORIE/gulaishi_aibu.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_48.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_50.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_51.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_52.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_54.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_03.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_04.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_05.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_06.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_07.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_09.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_11.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_12.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_13.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_17.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/STEPPE/__闲置__WEST_ASIA_20.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_22.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/zhaosong/__闲置__zhaosong_26.webp": {
            "scale": 0.97,
            "offsetX": 14,
            "offsetY": -13
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_23.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_30.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_31.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_33.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_35.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_36.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_37.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_39.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_38.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_40.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_41.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_42.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_43.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_44.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/ORIE/ayoubu_salaheding.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_45.webp": {
            "scale": 0.77,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_21.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_25.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_24.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_27.webp": {
            "scale": 1.44,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_28.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_30.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_31.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_50.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_55.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_57.webp": {
            "scale": 1.47,
            "offsetX": 0,
            "offsetY": 48
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_61.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_62.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_65.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_66.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_68.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/STEPPE/__闲置__CENTRAL_ASIA_72.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_73.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_76.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_77.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/STEPPE/__闲置__CENTRAL_ASIA_83.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_88.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_91.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_93.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/CENTRAL_ASIA/saman_yisimayi.webp": {
            "scale": 1.19,
            "offsetX": 12,
            "offsetY": 20
        },
        "/assets/CENTRAL_ASIA/yanda_touluoman.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/PERSIAN/__闲置__PERSIAN_08.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_96.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/SASANIAN/delan_sulun.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MACEDONIAN/najie_minande.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_104.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL_ASIA/kumisi_aerpu.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/PERSIAN/ribale_faheerdaolai.webp": {
            "scale": 1.07,
            "offsetX": -2,
            "offsetY": -17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_107.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/SASANIAN/yilihanguo_d_hezan.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/STEPPE/__闲置__STEPPE_52.webp": {
            "scale": 0.76,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ARMENIANS/wulaertu_ajishenti.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GEORGIANS/gelujiya_tamaer.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/GEORGIANS/keerjisi_bagelate.webp": {
            "scale": 1.24,
            "offsetX": 10,
            "offsetY": 15
        },
        "/assets/PERSIAN/midi_daiaokaisi.webp": {
            "scale": 1.21,
            "offsetX": -2,
            "offsetY": 18
        },
        "/assets/CENTRAL/wuyuan_d_chengui.webp": {
            "scale": 0.99,
            "offsetX": 1,
            "offsetY": -7
        },
        "/assets/liuhan/__闲置__liuhan_22.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/HUGUANG/wuxi_shamoke.webp": {
            "scale": 1.07,
            "offsetX": 16,
            "offsetY": 13
        },
        "/assets/TIBET/shaodang_mitang.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/TIBET/golog_wandezhaxi.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/TIBET/nanjie_nanjiewangqiu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -63
        },
        "/assets/TIBET/nandou_sushili.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/jiluo_d_douxian.webp": {
            "scale": 0.94,
            "offsetX": -8,
            "offsetY": -26
        },
        "/assets/MONGOL/kereyid_wanghan.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MONGOL/xiongnu_maodun.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/TIBET/monpa_luozhujiacuo.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/TIBET/gling_gesaer.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/TIBET/lopi_abo.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/TIBET/jiantang_sangjiejiacuo.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/XIANBEI/wuhuan_tadun.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 35
        },
        "/assets/HEXI/loulan_suojie.webp": {
            "scale": 1,
            "offsetX": -1,
            "offsetY": -12
        },
        "/assets/BASHU/boren_ada.webp": {
            "scale": 0.9709,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/daming/__闲置__daming_12.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_15.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_34.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/KOREA/woju_yinguan.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/CENTRAL/jibei_wangkuang.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL_ASIA/huarazim_mohemo.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/qianzhong_wubayue.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/kuai_kuaiyue.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/HUGUANG/xiou_yixusong.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BASHU/qiong_rengui.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/she_shechongming.webp": {
            "scale": 0.93,
            "offsetX": 9,
            "offsetY": -10
        },
        "/assets/JIANGNAN/wenzhou_fangguozhen.webp": {
            "scale": 0.96,
            "offsetX": 9,
            "offsetY": -5
        },
        "/assets/TIBET/gaxa_zhashenduanzhubu.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MONGOL/khoshut_gushihan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/spurgyal_dariniansai.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/TIBET/xiangxiong_limixia.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/HUGUANG/miaomin_shiliudeng.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/CENTRAL/tian_sizhou_tianyougong.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/VIETNAMESE/guangping_ruanwenzhang.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/HUGUANG/paiyao_huangguasi.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/BASHU/yelang_duotong.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/TIBET/hor_chisang.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/NORTHEAST/geng_gengjingzhong.webp": {
            "scale": 1.18,
            "offsetX": -22,
            "offsetY": -15
        },
        "/assets/MALAY/paiwan_alugu.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/KHMER/lancang_faang.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/HUGUANG/dengmaoqi_dengmaoqi.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/VIETNAMESE/nguyen_guangnan_ruanfuying.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/TIBET/xiadun_awanglangjie.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/TIBET/ladakh_senggelangjie.webp": {
            "scale": 0.95,
            "offsetX": 23,
            "offsetY": 2
        },
        "/assets/WESTERN/yanqi_longtuqizhi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WESTERN/wensu_guyi.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WESTERN/weitou_douti.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/JAPAN/ryukyu_shangbazhi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/HEXI/yeli_yeliwangrong.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/HEXI/yun_wuli.webp": {
            "scale": 1.18,
            "offsetX": 16,
            "offsetY": -14
        },
        "/assets/VIETNAMESE/__闲置__VIETNAMESE_01.webp": {
            "scale": 0.91,
            "offsetX": -8,
            "offsetY": -20
        },
        "/assets/JAPAN/ayinu_hushemoquan.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WESTERN/dayuan_wugua.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/TIBET/khon_basiba.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WESTERN/weili_weilifan.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/WESTERN/qiemo_anmoshenpan.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/TIBET/ganden_zongkaba.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/TIBET/nvguo_mojie.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/WESTERN/shanshan_weituqi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/WESTERN/wusun_liejiaomi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/STEPPE/__闲置__STEPPE_59.webp": {
            "scale": 0.76,
            "offsetX": 2,
            "offsetY": -25
        },
        "/assets/XIANBEI/dada_ming_dayanhan.webp": {
            "scale": 0.93,
            "offsetX": 2,
            "offsetY": 38
        },
        "/assets/HEXI/juqu_d_juqumengxun.webp": {
            "scale": 1.06,
            "offsetX": -8,
            "offsetY": -5
        },
        "/assets/TIBET/__闲置__TIBET_02.webp": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/BASHU/qiuchi_yangnandang.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_49.webp": {
            "scale": 1.04,
            "offsetX": 3,
            "offsetY": -12
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_78.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/SASANIAN/aba_shapuer.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL_ASIA/guishuang_qiujiuque.webp": {
            "scale": 1.19,
            "offsetX": -2,
            "offsetY": -6
        },
        "/assets/CENTRAL_ASIA/muer_mujier.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/SASANIAN/yilihanguo_yisimeier.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/HUGUANG/xian_d_xianfuren.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_23.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_24.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_25.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/KHMER/suke_langanheng.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/HEXI/__闲置__HEXI_17.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/XIANBEI/qifu_d_qifuchipan.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL_ASIA/__多余__CENTRAL_ASIA_01.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/WESTERN/khoja_apakehezhuo.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/WESTERN/__闲置__WESTERN_33.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/zhuxie_zhuxiechixin.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WESTERN/pisha_weichisheng.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/tajikezu_kuerban.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WESTERN/yiduhu_baershu.webp": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/WESTERN/__闲置__WESTERN_36.webp": {
            "scale": 0.88,
            "offsetX": 11,
            "offsetY": -12
        },
        "/assets/CENTRAL_ASIA/tujishi_sulu.webp": {
            "scale": 1.06,
            "offsetX": 11,
            "offsetY": 1
        },
        "/assets/JAPAN/__闲置__JAPAN_38.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 52
        },
        "/assets/ROMA/gen_julian_apostate.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/LATIN/__多余__LATIN_03.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/ROMA/gen_julius_caesar.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/LATIN/__多余__LATIN_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/SPANISH/gen_alfonso_ix.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 52
        },
        "/assets/LATIN/kejila_shulunbao.webp": {
            "scale": 1.19,
            "offsetX": 7,
            "offsetY": 17
        },
        "/assets/LATIN/bohepingyuan_diaoduolike.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/LATIN/etruria_porsena.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/LATIN/etruria_tolumnius.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/LATIN/__闲置__LATIN_03.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/BYZANTINE/gen_aspurgus.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/SICILIANS/gen_frederic_ii.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/FRANKS/gen_ansgar.webp": {
            "scale": 1.46,
            "offsetX": -1,
            "offsetY": 33
        },
        "/assets/SPARTANS/gen_leonidas.webp": {
            "scale": 1.17,
            "offsetX": 16,
            "offsetY": -2
        },
        "/assets/LATIN/lagusa_delagan.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/GERMANIC/bafaliya_taxiluosanshi.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/VIKINGS/gen_charles_ix.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PORTUGUESE/gen_afonso_henriques.webp": {
            "scale": 1.05,
            "offsetX": -2,
            "offsetY": 0
        },
        "/assets/POLES/meikelunbao_hengliboluo.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/CELTS/gen_domhnall.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BURGUNDIANS/gen_willem_juliette.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/LATIN/anuo_wugelinuo.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SPANISH/gen_fernando_iii.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SPANISH/gen_el_cid.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/LATIN/__多余__LATIN_01.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/SICILIANS/gen_roger_i.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/SICILIANS/gen_eleanor.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/BERBER/yidelisi_yidelisi.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CUMAN/qiekase_weishenniao.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/gen_albert_riga.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BULGARIANS/gen_krum.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/SLAVIC/bosiniya_tefuerteke.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/BERBER/mulabite_tashenfen.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/BERBER/zhayan_yalimoluo.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/TURKS/babali_babaluosa.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BERBER/hamade_hamade.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_109.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ORIE/aguelabu_aokeba.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/TURKS/telibolisi_delagute.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/GREECE/gen_magas.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/habusibao_makeximi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/ROMA/gen_constantine_great.webp": {
            "scale": 1.15,
            "offsetX": 2,
            "offsetY": 29
        },
        "/assets/BRITONS/gen_offa_mercia.webp": {
            "scale": 1.18,
            "offsetX": 6,
            "offsetY": 15
        },
        "/assets/BURGUNDIANS/gen_robert_ii.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/GERMANIC/__闲置__GERMANIC_16.webp": {
            "scale": 1.0533,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/LITHUANIANS/gen_algirdas.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GERMANIC/nidelan_weilian.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/VIKINGS/gen_olaf_skotkonung.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/POLES/gen_casimir_iv.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/FRANKS/gen_charles_martel.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/FRANKS/gen_raymond_v.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CELTS/gen_gilles_de_rais.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SICILIANS/gen_city_syracuse.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/LATIN/tuosikana_luolunzuo.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/LATIN/yadelaiya_danduoluo.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/FRANKS/kanpaniya_kaluo.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/SPANISH/jiatailuoniya_weifuleide.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/ORIE/gen_muhammad_i.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/LATIN/liguliya_andelieya.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BULGARIANS/gen_simeon_great.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/SLAVIC/gen_stefan_dusan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/LITHUANIANS/gen_gastold.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/SLAVIC/teweier_gongguo_mihayier.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/SLAVIC/zhituo_rituomier.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/SAXONS/gen_gero_margrave.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/GERMANIC/pufaerci_ludeweixi.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/GERMANIC/__闲置__GERMANIC_15.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/SAXONS/hansa_kelaosi.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GERMANIC/__闲置__GERMANIC_01.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/VIKINGS/gen_eric_bloodaxe.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/GERMANIC/asikanani_aerbulei.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GERMANIC/huohengsuolun_feitelieyishi.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/GERMANIC/__闲置__GERMANIC_02.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/FRANKS/gen_charlemagne.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BOHEMIANS/gen_jan_zizka.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GERMANIC/__闲置__GERMANIC_03.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/FRANKS/gen_charles_vii.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/BRITONS/gen_alfred_great.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/GERMANIC/__闲置__GERMANIC_06.webp": {
            "scale": 1.0318,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/SAXONS/gen_otto_great.webp": {
            "scale": 1.08,
            "offsetX": 2,
            "offsetY": 0
        },
        "/assets/GERMANIC/__闲置__GERMANIC_07.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GERMANIC/batawei_xiweilisi.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/FRANKS/gen_clovis_i.webp": {
            "scale": 1.04,
            "offsetX": 5,
            "offsetY": 12
        },
        "/assets/CELTS/gen_william_wallace.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/BRITONS/gen_black_prince.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/FRANKS/gen_raymond_iv.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/LATIN/__闲置__LATIN_21.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/GOTHS/gen_theodoric_great.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SPANISH/gen_alfonso_vi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ORIE/gen_abd_al_rahman_iii.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/SPANISH/gen_james_i_aragon.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CELTS/gen_alain_i.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/__闲置__GERMANIC_09.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/GERMANIC/__闲置__GERMANIC_12.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/GERMANIC/__闲置__GERMANIC_13.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/__闲置__GERMANIC_08.webp": {
            "scale": 0.98,
            "offsetX": -1,
            "offsetY": 1
        },
        "/assets/SLAVIC/fulajimier_gongguo_andelie.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/VARANGIANS/pusikefu_gongheguo_daomantasi.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/SLAVIC/jialixiya_dannier.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/SLAVIC/qiernigeweifu_gongguo_musidi.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BOHEMIANS/gen_mojmir_i.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SLAVIC/daniebo_luomushenlafu.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/BOHEMIANS/gen_swatopluk.webp": {
            "scale": 1.12,
            "offsetX": -19,
            "offsetY": 11
        },
        "/assets/VARANGIANS/luosi_yaluosilafu.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/VARANGIANS/liulike_niefusiji.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/SLAVIC/__闲置__SLAVIC_10.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/SLAVIC/beisilafu_xieergai.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/gen_batu.webp": {
            "scale": 1.11,
            "offsetX": 1,
            "offsetY": -10
        },
        "/assets/SLAVIC/suzidaer_kangsitandingnuo.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/SLAVIC/moerdaweiya_sidifendadi.webp": {
            "scale": 1.22,
            "offsetX": 11,
            "offsetY": 8
        },
        "/assets/SLAVIC/mosike_gongguo_dunsikeyi.webp": {
            "scale": 1.23,
            "offsetX": 5,
            "offsetY": 7
        },
        "/assets/SLAVIC/walajiyia_fuladesanshi.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL_ASIA/gen_ulugh_muhammad.webp": {
            "scale": 1.26,
            "offsetX": -6,
            "offsetY": 18
        },
        "/assets/LITHUANIANS/gen_vytautas_great.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/tiaodun_qishi_wuerlixi.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/LITHUANIANS/gen_gediminas.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SLAVIC/peilieya_gongguo_monuomahe.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/GERMANIC/gen_prettenberg.webp": {
            "scale": 1.13,
            "offsetX": 6,
            "offsetY": 14
        },
        "/assets/SLAVIC/__闲置__SLAVIC_08.webp": {
            "scale": 1.31,
            "offsetX": 7,
            "offsetY": 17
        },
        "/assets/VARANGIANS/gen_vyacheslav_tartu.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SLAVIC/gen_basarab_i.webp": {
            "scale": 1.22,
            "offsetX": 16,
            "offsetY": 8
        },
        "/assets/TURKS/gen_mehmed_giray.webp": {
            "scale": 1.26,
            "offsetX": 1,
            "offsetY": 14
        },
        "/assets/CENTRAL_ASIA/gen_astrakhan_khan.webp": {
            "scale": 1.25,
            "offsetX": 9,
            "offsetY": -10
        },
        "/assets/CENTRAL_ASIA/gen_onas_khan.webp": {
            "scale": 1.34,
            "offsetX": 5,
            "offsetY": 1
        },
        "/assets/CENTRAL_ASIA/gen_karasakal.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/xierhe_saerjue.webp": {
            "scale": 1.23,
            "offsetX": 14,
            "offsetY": -7
        },
        "/assets/SLAVIC/xideweina_buliesilafu.webp": {
            "scale": 1.1,
            "offsetX": -5,
            "offsetY": 4
        },
        "/assets/LATIN/__闲置__LATIN_24.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/LATIN/__闲置__LATIN_19.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/shiwaben_shengwuerlixi.webp": {
            "scale": 1.0547,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/GERMANIC/ruishi_ciwenli.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/FRANKS/shengdian_qishi_demolai.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/LATIN/maerta_qishi_walaite.webp": {
            "scale": 0.8774,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/BASHU/zizhou_wangjian.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/__闲置__CENTRAL_26.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_49.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_51.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/__闲置__CENTRAL_53.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/CENTRAL/__闲置__CENTRAL_56.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_55.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/__闲置__CENTRAL_58.webp": {
            "scale": 1.55,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/__闲置__CENTRAL_59.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_120.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_08.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/LATIN/__闲置__LATIN_07.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/LATIN/__闲置__LATIN_11.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/POLES/gen_przemysl_ii.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/SLAVIC/siluoboda_duonieci.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/LATIN/__闲置__LATIN_23.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BENGALIS/boluo_damoboluo.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/fanyanna_xieer.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/MUGHAL/deli_alawuding.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/MUGHAL/jiashi_jiashiwang_d.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/MUGHAL/jieri_jieriwang.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MUGHAL/kongque_zhantuoluo.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MUGHAL/mojietuo_pinbisuoluo.webp": {
            "scale": 0.99,
            "offsetX": 2,
            "offsetY": 9
        },
        "/assets/MUGHAL/mowoer_akeba.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/PURU/xike_lanjite.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BENGALIS/sumo_sumowang.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/LATIN/gen_villaret.webp": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": 0
        },
        "/assets/SLAVIC/yedi_sabuluofu.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/JAPAN/__闲置__JAPAN_29.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/JAPAN/__闲置__JAPAN_31.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JAPAN/__闲置__JAPAN_34.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/JAPAN/yamato_nanmuzhengcheng.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/KOREA/__闲置__KOREA_10.webp": {
            "scale": 1.17,
            "offsetX": -5,
            "offsetY": 0
        },
        "/assets/CENTRAL/lanzhou_zhaochongguo.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/liuhan/__闲置__liuhan_26.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/STEPPE/__闲置__STEPPE_48.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/STEPPE/__闲置__STEPPE_49.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/TIBET/dafeichuan_nuohebo.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_110.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/CUMAN/qincha_baqiman.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/xingliao_dayanlin.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/STEPPE/__闲置__STEPPE_46.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/STEPPE/__闲置__STEPPE_63.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL_ASIA/kangju_chebishi.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_09.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/NORTHEAST/elunchunzu_gaishan.webp": {
            "scale": 1.08,
            "offsetX": 1,
            "offsetY": 7
        },
        "/assets/JAPAN/__闲置__JAPAN_35.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/JAPAN/beihai_shamusheyun.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/LINGNAN/__闲置__LINGNAN_16.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/KHMER/funan_fanman.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/TIBET/gurkha_badouersaye.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/MUGHAL/babuer_babuer.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/DANES/danmai_abusalong.webp": {
            "scale": 0.98,
            "offsetX": 22,
            "offsetY": 10
        },
        "/assets/VIKINGS/ruidian_si_biergeyaer.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/SPANISH/kasidiliya_afangsuoshiyi.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/PORTUGUESE/duluo_sangqiao.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/TURKS/teluoyi_heketuoer.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/ORIE/alabo_qiyade.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_28.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -48
        },
        "/assets/BURMESE/mon_monuhe.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_27.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_29.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -63
        },
        "/assets/STEPPE/__闲置__STEPPE_64.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/STEPPE/__闲置__STEPPE_67.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/STEPPE/__闲置__STEPPE_65.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/WESTERN/kepantuo_dulimi.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/KOREA/__闲置__KOREA_13.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/KOREA/sabeol_jinshimin.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/KOREA/__闲置__KOREA_14.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -54
        },
        "/assets/KOREA/chen3_jizhun.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_40.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/NORTHEAST/dongxia_puxianwannu.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/litang/__闲置__litang_17.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/NORTH/__闲置__NORTH_05.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WEI/liangshidu_longjia.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/NORTHEAST/ewenki_gentemuer.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/litang/__闲置__litang_11.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/litang/__闲置__litang_16.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/litang/__闲置__litang_15.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/dingxiang_d_lijing.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/LINGNAN/__闲置__LINGNAN_05.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/xianqin/__闲置__liuhan_21.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/GERMANIC/__闲置__GERMANIC_14.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/dayuzi_yinalechihei.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/WEI/yansui_wangwei.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/SLAVIC/__闲置__SLAVIC_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/MAGYAR/shaiyue_aerpade.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/STEPPE/__闲置__STEPPE_70.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/STEPPE/__闲置__STEPPE_71.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CUMAN/yidier_yidiewang.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/STEPPE/__闲置__STEPPE_73.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL_ASIA/salai_salaiwang.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/STEPPE/__闲置__STEPPE_74.webp": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/huihu_dunmohedagan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/STEPPE/__闲置__STEPPE_75.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/MONGOL/ogodei_chuoermahan.webp": {
            "scale": 1.08,
            "offsetX": 22,
            "offsetY": -6
        },
        "/assets/MONGOL/xueyantuo_yinan.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/daming/__闲置__daming_16.webp": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": 37
        },
        "/assets/WEI/dongshengwei_wangyue.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/LINGNAN/__闲置__LINGNAN_17.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/BASHU/xinggu_cuanxi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_30.webp": {
            "scale": 1.04,
            "offsetX": 13,
            "offsetY": 19
        },
        "/assets/HUGUANG/tan_d_qinhou.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GERMANIC/gen_nikola_zrinski.webp": {
            "scale": 1.14,
            "offsetX": 7,
            "offsetY": 3
        },
        "/assets/CUMAN/dunhe_tatalinuofu.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/STEPPE/__闲置__STEPPE_77.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/tuva_qinggunzabu.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/STEPPE/__闲置__STEPPE_79.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/MONGOL/ashide_ashidejieli.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/STEPPE/__闲置__STEPPE_80.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/MONGOL/ashina_ashinayandou.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/STEPPE/__闲置__STEPPE_81.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL_ASIA/duolu_ashinahelu.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/STEPPE/__闲置__STEPPE_82.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/tujue_ashinatumen.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_31.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -44
        },
        "/assets/KHMER/chenla_duyebamo.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/NORTHEAST/yilou_naoya.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/NORTHEAST/feiyaka_cemutehe.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/LATIN/__闲置__LATIN_14.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/LATIN/__闲置__LATIN_13.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BYZANTINE/gen_basil_ii.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BASHU/__闲置__BASHU_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/BASHU/bandun_fanmu.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/HUGUANG/panyao_pandaxiao.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GREECE/yipilusi_piluoshi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/BULGARIANS/baojialiya_aseni.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREECE/talanduo_aqita.webp": {
            "scale": 1.12,
            "offsetX": 1,
            "offsetY": 24
        },
        "/assets/BURGUNDIANS/safuyi_ameidi.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/BYZANTINE/bosi_puluosi_liukong.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/FRANKS/saipulusi_juyi.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/LATIN/__闲置__LATIN_15.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_57.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_56.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HEXI/guiyi_caoyijin.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/TURKS/osman_mehmed_ii.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/__闲置__NORTHEAST_41.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/CENTRAL/__闲置__CENTRAL_60.webp": {
            "scale": 1.53,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/LINGNAN/__闲置__LINGNAN_20.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/qian_songjingyang.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/LINGNAN/__闲置__LINGNAN_21.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BASHU/nanzhong_mazhong.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_36.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_37.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BURMESE/konbaung_yongjiya.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/NORTH/__闲置__NORTH_06.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/CENTRAL/huo_songlaosheng.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/HEXI/__闲置__HEXI_18.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/HEXI/__闲置__HEXI_19.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/XIANBEI/helian_helianbobo.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/STEPPE/__闲置__STEPPE_83.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/WEI/shizhou_liucong.webp": {
            "scale": 1.33,
            "offsetX": 47,
            "offsetY": -31
        },
        "/assets/liuhan/__闲置__liuhan_29.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -46
        },
        "/assets/CENTRAL/guangwu_xinwuxian.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/liuhan/__闲置__liuhan_30.webp": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": -30
        },
        "/assets/CENTRAL/ganzhou_dourong.webp": {
            "scale": 0.94,
            "offsetX": 2,
            "offsetY": -29
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_35.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BURMESE/ava_minye_kyawswa.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_45.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/nanai_zhahaluo.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/AMERICA/aztec_kuaotemoke.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MAYANS/gen_jasawchan.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MAPUCHE/gen_lautaro.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MUISCA/gen_saguamanchica.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/TUPI/gen_arariboia.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -54
        },
        "/assets/AFRICA/manding_songdiyata.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/MALAY/malacca_bailimisula.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GURJARAS/gen_mihirabhoja.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/INDIA/__闲置__india_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/INDIA/__多余__INDIA_01.webp": {
            "scale": 1.03,
            "offsetX": -7,
            "offsetY": -14
        },
        "/assets/INDIA/__多余__INDIA_02.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/INDIA/__闲置__INDIA_03.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/ETHIOPIANS/gen_ezana.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BURMESE/meitai_hagenba.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_111.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_25.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_27.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/ARMENIANS/wulaertu_guo_saerdu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/STEPPE/__闲置__STEPPE_78.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/STEPPE/__闲置__STEPPE_84.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/STEPPE/__多余__STEPPE_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MAGYAR/xiongyati_yannuoshi.webp": {
            "scale": 1.06,
            "offsetX": 16,
            "offsetY": 9
        },
        "/assets/GERMANIC/__多余__GERMANIC_02.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/POLES/pomeilaniya_bojisilafu.webp": {
            "scale": 1.25,
            "offsetX": 12,
            "offsetY": 29
        },
        "/assets/CENTRAL_ASIA/__多余__CENTRAL_ASIA_02.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SASANIAN/sashan_aerdaxier.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SLAVIC/__多余__SLAVIC_01.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/SLAVIC/xieerpuhuofu_gongguo_yongzhefulaji.webp": {
            "scale": 0.96,
            "offsetX": 17,
            "offsetY": 2
        },
        "/assets/STEPPE/__多余__STEPPE_01.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/HUNS/xiongren_atila.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/GERMANIC/__多余__GERMANIC_01.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BERBER/__多余__BERBER_01.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/talike_talike.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/AMERICA/__闲置__AMERICA_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/AMERICA/__多余__AMERICA_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/AMERICA/__多余__AMERICA_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/AMERICA/__多余__AMERICA_03.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/AMERICA/__多余__AMERICA_04.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/AMERICA/__多余__AMERICA_05.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/AMERICA/__多余__AMERICA_06.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/AMERICA/__多余__AMERICA_07.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/AMERICA/__闲置__AMERICA_04.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/AMERICA/__闲置__AMERICA_03.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/AMERICA/__闲置__AMERICA_02.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/BERBER/gen_bentejui.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/PORTUGUESE/gen_noli.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PORTUGUESE/gen_tome_sousa.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/PORTUGUESE/gen_cipriano_figueiredo.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/INDIA/4e400b15-4ab8-459d-86cd-dba94bdb809d.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/INDIA/__多余__INDIA_03.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/INDIA/__多余__INDIA_04.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/INDIA/__多余__INDIA_05.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/LATIN/__多余__LATIN_04.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/LATIN/__闲置__LATIN_20.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/AFRICA/__多余__AFRICA_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/MUGHAL/jiaye_punafamo.webp": {
            "scale": 1.15,
            "offsetX": -12,
            "offsetY": 5
        },
        "/assets/PURU/__闲置__PURU_01.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/ORIE/wuer_wuernamu.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL_ASIA/__多余__CENTRAL_ASIA_03.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/ROMA/__闲置__ROMA_09.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/AFRICA/__闲置__AFRICA_04.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/GERMANIC/__多余__GERMANIC_03.webp": {
            "scale": 1.15,
            "offsetX": -6,
            "offsetY": 11
        },
        "/assets/ATHENIANS/fujisi_fujiweng.webp": {
            "scale": 1.23,
            "offsetX": -17,
            "offsetY": 53
        },
        "/assets/MUGHAL/adile_adilesha.webp": {
            "scale": 1.01,
            "offsetX": -7,
            "offsetY": 12
        },
        "/assets/INDIA/kanata_lamalaya.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/INDIA/aolisha_anatabamo.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/AFRICA/__多余__AFRICA_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/ETHIOPIANS/kushi_amanilunnasi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/DIANQIAN/__多余__DIANQIAN_01.webp": {
            "scale": 1.05,
            "offsetX": -3,
            "offsetY": 4
        },
        "/assets/KHMER/liaozu_saitatila.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/GERMANIC/__多余__GERMANIC_04.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_28.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEST_ASIA/__多余__WEST_ASIA_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/FRANKS/gen_baodewen_iv.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/SLAVIC/__多余__SLAVIC_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SLAVIC/__闲置__SLAVIC_04.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/INCA/aimala_katali.webp": {
            "scale": 1,
            "offsetX": -4,
            "offsetY": -1
        },
        "/assets/AMERICA/54a7b0d4-53b4-436a-82e5-f691606c836d.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/TUPI/gualani_nicolas.webp": {
            "scale": 1.17,
            "offsetX": 8,
            "offsetY": -11
        },
        "/assets/AMERICA/284a4093-ed85-4ceb-958c-76574fb2fb62.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MUISCA/yilaka_tundama.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/TURKS/lumiliya_lalashahin.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/WEST_ASIA/f6b4e1a8-c6d2-4a83-893c-06778ad9e37f.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BENGALIS/varendra_devapala.webp": {
            "scale": 1.13,
            "offsetX": -7,
            "offsetY": -16
        },
        "/assets/MALAY/gen_panangkaran.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/AFRICA/__多余__AFRICA_03.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ORIE/samaila_muataisuimu.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/SAXONS/pelianci_hengliershi.webp": {
            "scale": 1.04,
            "offsetX": -14,
            "offsetY": 3
        },
        "/assets/BURGUNDIANS/bulabante_yuehanyishi.webp": {
            "scale": 1.17,
            "offsetX": -6,
            "offsetY": 11
        },
        "/assets/SPANISH/jialebi_brasilesuo.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SLAVIC/eluosi_diguo_peter.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ETHIOPIANS/zhagewei_gebulei.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ORIE/adal_ghazi.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/MALAY/ternate_babula.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/MALAY/sulu_paduka.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/SPANISH/xishudongyin_lijiasipi.webp": {
            "scale": 0.87,
            "offsetX": 1,
            "offsetY": -17
        },
        "/assets/INDIA/sengjialuo_dutugamo.webp": {
            "scale": 1.06,
            "offsetX": 7,
            "offsetY": -30
        },
        "/assets/PORTUGUESE/puxiangyindu_albukeerke.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/xingelana_dawila.webp": {
            "scale": 0.99,
            "offsetX": 13,
            "offsetY": -29
        },
        "/assets/SPANISH/xiyindu_batuoluome.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GURJARAS/suomunate_kumalapala.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/zhaosong/__闲置__zhaosong_28.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/TIBET/tsangpa_pengcuonanjie.webp": {
            "scale": 1.07,
            "offsetX": 11,
            "offsetY": -1
        },
        "/assets/PORTUGUESE/gen_henry_navigator.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/PURU/gen_bolusi.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_113.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/CENTRAL_ASIA/anushidgin_yile.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/PERSIAN/dulan_d_aihamaide.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/LATIN/__闲置__LATIN_18.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BERBER/gen_hamilcar.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/LATIN/gen_hamilcar.webp": {
            "scale": 1.09,
            "offsetX": -1,
            "offsetY": -2
        },
        "/assets/MACEDONIAN/gen_alexander_great.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/PERSIAN/xiaofulijiya_aerxitis.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/GERMANIC/__闲置__GERMANIC_19.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CELTS/gen_onuist_i.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GERMANIC/gen_onuist_i.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/FRANKS/gen_kaernute_kotuatousi.webp": {
            "scale": 1.21,
            "offsetX": -7,
            "offsetY": 30
        },
        "/assets/CELTS/keernuwaye_geladelong.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/GREEK/__闲置__LATIN_04.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/GREEK/__闲置__LATIN_08.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/GREEK/__多余__GREEK_01.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/GREEK/__多余__GREEK_02.webp": {
            "scale": 1.21,
            "offsetX": -17,
            "offsetY": 53
        },
        "/assets/GREEK/__多余__GREEK_03.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GREEK/__闲置__GREEK_01.webp": {
            "scale": 1.44,
            "offsetX": 0,
            "offsetY": 58
        },
        "/assets/GREEK/__多余__GREEK_04.webp": {
            "scale": 1.17,
            "offsetX": 7,
            "offsetY": -2
        },
        "/assets/GREEK/__多余__GREEK_05.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/GREEK/__多余__GREEK_06.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/GREEK/__闲置__GREEK_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GREEK/__多余__GREEK_07.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/GREECE/yilisi_yifeituosi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GREEK/__多余__GREEK_08.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GREEK/__多余__GREEK_09.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ATHENIANS/gen_chabrias.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/THRACIAN/gen_seuthes_iii.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/SPANISH/__多余__SPANISH_06.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/SPANISH/__多余__SPANISH_07.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/SPANISH/__多余__SPANISH_03.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/SPANISH/__多余__SPANISH_08.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/SPANISH/foluolida_meinendeshi.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_01.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_02.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_09.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_04.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SPANISH/__多余__SPANISH_05.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SPANISH/__多余__SPANISH_10.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/SPANISH/__多余__SPANISH_11.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SPANISH/trastamara_feidinanershi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/PORTUGUESE/gen_joao_i.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/PERSIAN/__多余__PERSIAN_07.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/PERSIAN/__多余__PERSIAN_01.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/PERSIAN/__多余__PERSIAN_02.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/PERSIAN/__多余__PERSIAN_08.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__多余__PERSIAN_03.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/PERSIAN/__多余__PERSIAN_06.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PERSIAN/__多余__PERSIAN_10.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/PERSIAN/__多余__PERSIAN_11.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PERSIAN/__多余__PERSIAN_04.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/PERSIAN/__多余__PERSIAN_05.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/PERSIAN/__多余__PERSIAN_12.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__多余__PERSIAN_13.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/PERSIAN/__多余__PERSIAN_14.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/PERSIAN/__多余__PERSIAN_15.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SASANIAN/yisatisi_falukezhade.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PERSIAN/__闲置__PERSIAN_02.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MAYANS/gen_chan_chak.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/AFRICA/__闲置__AFRICA_02.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_01.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_02.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_03.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_04.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_05.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_06.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_07.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/BURMESE/luchuan_sirenfa.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_08.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_09.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_10.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_11.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_12.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/MALAY/gen_adityawarman.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/MUGHAL/gen_ibrahim_qutb.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/WEST_ASIA/__多余__WEST_ASIA_02.webp": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": 25
        },
        "/assets/GEORGIANS/gen_sargis_jaqeli.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/FRANKS/gen_francis_i.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/BULGARIANS/gen_ivan_sratsimir.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/AFRICA/a8086659-75b7-434b-b8ec-4bf3dd259ff9.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/ETHIOPIANS/gen_fasilides.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/POLES/gen_casimir_great.webp": {
            "scale": 1.13,
            "offsetX": 1,
            "offsetY": -16
        },
        "/assets/INCA/gen_pachacuti.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/POLES/gen_boleslaw_brave.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/INCA/gen_topa_inca.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/GREEK/gen_epaminondas.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREEK/__多余__GREEK_15.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ATHENIANS/gen_themistocles.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_58.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/ORIE/sumeier_zhajixi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_59.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/PERSIAN/huluo_jiyasiding.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/MUGHAL/chatigangren_wumeide.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BENGALIS/gen_bir_hambir.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/WEI/ranwei_d_ranmin.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BURGUNDIANS/bogendi_chali.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SOUTHEAST_ASIA/__闲置__MALAY_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CELTS/tuomengde_aobulaien.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_116.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/CENTRAL_ASIA/xianhai_shamalike.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/SLAVIC/__多余__SLAVIC_04.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SLAVIC/__闲置__SLAVIC_06.webp": {
            "scale": 1.19,
            "offsetX": 10,
            "offsetY": 37
        },
        "/assets/POLES/bolan_suobiesiji.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/GERMANIC/__闲置__GERMANIC_17.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/GERMANIC/gen_henry_v.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/STEPPE/__闲置__STEPPE_89.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/BRITONS/gen_henry_v.webp": {
            "scale": 0.94,
            "offsetX": 6,
            "offsetY": 17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_117.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL_ASIA/an_xibanni.webp": {
            "scale": 1.09,
            "offsetX": 6,
            "offsetY": -17
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_30.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/HUGUANG/min_wangshenzhi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -48
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_13.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/MALAY/sanfoqi_dapunta.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/STEPPE/__闲置__STEPPE_87.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/STEPPE/__闲置__STEPPE_88.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/STEPPE/__多余__STEPPE_04.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/CUMAN/sijitai_ateas.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/ETHIOPIANS/gen_yodit.webp": {
            "scale": 1.16,
            "offsetX": -17,
            "offsetY": 25
        },
        "/assets/AFRICA/suosuo_sumangulu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/INDIA/taimier_lajialamu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/MUGHAL/gen_man_singh_tomar.webp": {
            "scale": 1.06,
            "offsetX": 3,
            "offsetY": -5
        },
        "/assets/INDIA/__闲置__INDIA_06.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/INDIA/zhuluo_lajialajiayishi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/FRANKS/gen_bernard_armagnac.webp": {
            "scale": 1.06,
            "offsetX": -12,
            "offsetY": -5
        },
        "/assets/LATIN/__闲置__LATIN_22.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/FRANKS/gen_joanofarc.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SICILIANS/gen_robert_guiscard.webp": {
            "scale": 1.13,
            "offsetX": 17,
            "offsetY": 18
        },
        "/assets/ROMA/zeta_bolangjiabin.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SPANISH/gen_urdaneta.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GERMANIC/gen_stuyvesant.webp": {
            "scale": 1.14,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/FRANKS/gen_champlain.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/NORTH/__闲置__daming_11.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/panjun/baodi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/PERSIAN/gen_datis.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/POLES/gen_jadwiga.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/LITHUANIANS/gen_kestutis.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/MAPUCHE/gen_casimiro_bigua.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/TUPI/gen_cunhambebe.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/MUISCA/gen_cuchacique.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/INCA/gen_minchancaman.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/MUISCA/gen_pacanchiq.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -42
        },
        "/assets/MAPUCHE/gen_galvarino.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MAPUCHE/gen_guacolda.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/VIETNAMESE/gen_dinhle.webp": {
            "scale": 1.04,
            "offsetX": 6,
            "offsetY": -7
        },
        "/assets/MALAY/gen_sang_nila_utama.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/BURMESE/gen_maha_thiha_thura.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/STEPPE/__闲置__STEPPE_91.webp": {
            "scale": 1.05,
            "offsetX": 1,
            "offsetY": 4
        },
        "/assets/MONGOL/gen_kuchlug.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CUMAN/gen_girgen.webp": {
            "scale": 0.85,
            "offsetX": 2,
            "offsetY": 3
        },
        "/assets/WESTERN/shache_xian_suoche_shachexian.webp": {
            "scale": 1.11,
            "offsetX": 1,
            "offsetY": -23
        },
        "/assets/WESTERN/__多余__WESTERN_01.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/WESTERN/shache_shachexian.webp": {
            "scale": 0.96,
            "offsetX": 7,
            "offsetY": 1
        },
        "/assets/GREECE/gen_artemisia.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SPARTANS/gen_lysander.webp": {
            "scale": 1.38,
            "offsetX": -2,
            "offsetY": 43
        },
        "/assets/BULGARIANS/gen_ivaylo.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/SLAVIC/image.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/BULGARIANS/jialiboli_kaluoyang.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/WEST_ASIA/daliushi_iii.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_60.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/PERSIAN/daliushi_iii.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/daliushi_iii.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ORIE/kanan_azemier.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_61.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/PERSIAN/feilisidin_batisi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/PERSIAN/aqimeinide_aertabazanuosi.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/ARMENIANS/gen_thoros.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/STEPPE/__闲置__STEPPE_92.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/STEPPE/__闲置__STEPPE_93.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/hongirad_dexuechan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MACEDONIAN/gen_cleitus.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TURKS/gen_osman_i.webp": {
            "scale": 1.2,
            "offsetX": -26,
            "offsetY": 30
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_118.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WESTERN/gen_qutlugh.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_31.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/JIANGNAN/qiufu_qiufu.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEI/linhu_mafang.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_44.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_42.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/NORTH/__闲置__NORTH_08.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/NORTHEAST/jianzhou_nvzhen_limanzhu.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CUMAN/sijitai_satraces.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/STEPPE/__闲置__STEPPE_94.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/chechen_chechenhanshuolei.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/STEPPE/chechen_chechenhanshuolei.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JAPAN/fujiwara_tengyuanxiuheng.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JAPAN/genji_yuanlaichao.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ATHENIANS/gen_aristides.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/STEPPE/__闲置__STEPPE_95.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/XIANBEI/donghu_tuiyin.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/SASANIAN/maer_d_bahelamuchubin.webp": {
            "scale": 1.07,
            "offsetX": -2,
            "offsetY": 6
        },
        "/assets/PERSIAN/zhageluosi_guanjiang.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/PERSIAN/ailan_shuteluke.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/THRACIAN/dasaleiti_kleitos.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/THRACIAN/jite_shouling.webp": {
            "scale": 1.1,
            "offsetX": -6,
            "offsetY": 8
        },
        "/assets/GREECE/dibisi_phoinix.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/PERSIAN/yiaoniya_hegesistratus.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/PERSIAN/halikanasu_memnon.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL_ASIA/suogediyana_alimazeshi.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/PURU/aswaka_cleophis.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/PURU/aornos_aphrikes.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/PURU/malli_malavapala.webp": {
            "scale": 1.08,
            "offsetX": -3,
            "offsetY": 16
        },
        "/assets/CENTRAL_ASIA/julushi_kataniesi.webp": {
            "scale": 1.33,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_63.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/lulisitan_shoujiang.webp": {
            "scale": 1.16,
            "offsetX": 1,
            "offsetY": -17
        },
        "/assets/INDIA/__闲置__INDIA_04.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MUGHAL/muertan_naxierding.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PURU/muxikani_muxikanuosi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/INDIA/pandiya_jiatawaerman.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/PURU/pangzha_halixinge.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MACEDONIAN/shiyuzu_aolaqiuzhang.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/INDIA/__闲置__INDIA_05.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/MUGHAL/xindu_bahelamuhan.webp": {
            "scale": 1.04,
            "offsetX": -4,
            "offsetY": -4
        },
        "/assets/ORIE/ameng_jisi.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BYZANTINE/duonaobaojia_tzimiskes.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_62.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/ORIE/maidina_halide.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/GREECE/hesitiya_yiasong.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/MACEDONIAN/gen_philip_ii.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/PERSIAN/gen_artaphernes.webp": {
            "scale": 0.9,
            "offsetX": 6,
            "offsetY": 0
        },
        "/assets/MACEDONIAN/gen_parmenion.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/kuida_chakar.webp": {
            "scale": 1.11,
            "offsetX": 13,
            "offsetY": 2
        },
        "/assets/BRITONS/gen_edward_longshanks.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/CELTS/gen_dafydd.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/TURKS/kapaduoxiya_sabiktas.webp": {
            "scale": 1.14,
            "offsetX": -9,
            "offsetY": -5
        },
        "/assets/MALAY/gen_hurao.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/ORIE/emesene_xierkuhe.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/__闲置__GERMANIC_18.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/PERSIAN/eerbulushi_beisusi.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL_ASIA/sute_sipitaminisi.webp": {
            "scale": 1.17,
            "offsetX": 4,
            "offsetY": -6
        },
        "/assets/BURGUNDIANS/gen_john_fearless.webp": {
            "scale": 1.12,
            "offsetX": 1,
            "offsetY": -3
        },
        "/assets/AFRICA/__闲置__AFRICA_03.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/LATIN/kelimiya_aobeituosikuaer.webp": {
            "scale": 1.28,
            "offsetX": 2,
            "offsetY": 3
        },
        "/assets/MONGOL/porbazhyn_mouyu.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/zhou_jifu.webp": {
            "scale": 1.27,
            "offsetX": -6,
            "offsetY": 5
        },
        "/assets/WEST_ASIA/__多余__WEST_ASIA_03.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ORIE/aosiruowen_abujiaer.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/ORIE/bfe2_shalmaneser_iii.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/PERSIAN/teluoyi_maniya.webp": {
            "scale": 1.14,
            "offsetX": -2,
            "offsetY": 28
        },
        "/assets/PERSIAN/meisuobudamiya_shoujiang.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/xuliya_shoujiang.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WEI/bfe3_76.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/gen_wang_qiaonian.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/SLAVIC/gen_vasili_iii.webp": {
            "scale": 1.16,
            "offsetX": 23,
            "offsetY": 9
        },
        "/assets/CENTRAL/tang_limi.webp": {
            "scale": 1.41,
            "offsetX": -11,
            "offsetY": 15
        },
        "/assets/BURMESE/gen_nanda_bayin.webp": {
            "scale": 1.08,
            "offsetX": 11,
            "offsetY": -23
        },
        "/assets/INDIA/gen_sadashivrao.webp": {
            "scale": 1.02,
            "offsetX": 8,
            "offsetY": -20
        },
        "/assets/TURKS/gen_kara_mustafa.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/MAGYAR/gen_lajos_ii.webp": {
            "scale": 1.28,
            "offsetX": 33,
            "offsetY": 34
        },
        "/assets/GOTHS/wangdaer_gaisalike.webp": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/LATIN/lunbadi_desiderius.webp": {
            "scale": 1.18,
            "offsetX": -31,
            "offsetY": 42
        },
        "/assets/DANES/danmai_guthrum.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/BERBER/malin_abulhasan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/ORIE/womaya_muslim.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL_ASIA/xiliao_uthman.webp": {
            "scale": 1.23,
            "offsetX": 12,
            "offsetY": 6
        },
        "/assets/MUGHAL/bfe3_27.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/MONGOL/huihu_wusa.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/MONGOL/__闲置__MONGOL_01.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/xiajiasi_are.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/bfe_niu_han.webp": {
            "scale": 1.17,
            "offsetX": -1,
            "offsetY": -10
        },
        "/assets/WEI/gen_hong_chengchou.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/aisin_d_huangtaiji.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/INCA/bfe_chanca_chief.webp": {
            "scale": 1.28,
            "offsetX": 14,
            "offsetY": -39
        },
        "/assets/MONGOL/menggu_d_mongke.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/CENTRAL/han_d_lixi.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/HEXI/bfe3_67.webp": {
            "scale": 1.14,
            "offsetX": 15,
            "offsetY": 22
        },
        "/assets/MONGOL/bfe_huyan_wang.webp": {
            "scale": 1.04,
            "offsetX": 5,
            "offsetY": 5
        },
        "/assets/CENTRAL/tang_guoyuanzhen.webp": {
            "scale": 1.2,
            "offsetX": 13,
            "offsetY": 14
        },
        "/assets/HUGUANG/bfe3_16.webp": {
            "scale": 1.1,
            "offsetX": 10,
            "offsetY": 17
        },
        "/assets/XIANBEI/gen_zhang_rou.webp": {
            "scale": 1.18,
            "offsetX": 1,
            "offsetY": 1
        },
        "/assets/WEI/bfe_qijie.webp": {
            "scale": 1.06,
            "offsetX": -1,
            "offsetY": -13
        },
        "/assets/WEI/ming_d_hanqing.webp": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -5
        },
        "/assets/BURMESE/halapeng_yiba.webp": {
            "scale": 1.12,
            "offsetX": 6,
            "offsetY": -19
        },
        "/assets/HEXI/bfe3_69.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/WEI/gen_wang_tong.webp": {
            "scale": 1.44,
            "offsetX": -22,
            "offsetY": 40
        },
        "/assets/XIANBEI/bfe_umar.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ROMA/bfe3_81.webp": {
            "scale": 1.16,
            "offsetX": 4,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/jiazini_masud.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/BYZANTINE/bfe_andronikos_komnenos.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ORIE/antiaokegongguo_nuerding.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/MACEDONIAN/bfe_mendenus.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SASANIAN/shahelude_weisitamu.webp": {
            "scale": 1,
            "offsetX": -11,
            "offsetY": -21
        },
        "/assets/PERSIAN/hekaniya_aertabazuosi.webp": {
            "scale": 1.2,
            "offsetX": -12,
            "offsetY": -4
        },
        "/assets/CUMAN/kuman_tugorkan.webp": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BYZANTINE/baizanting_isaac_ii.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/SASANIAN/__闲置__SASANIAN_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ARMENIANS/wulaertu_davit_bek.webp": {
            "scale": 1.06,
            "offsetX": 3,
            "offsetY": -17
        },
        "/assets/ARMENIANS/wulaertu_ashot3.webp": {
            "scale": 1,
            "offsetX": 15,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/gen_mamai.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BYZANTINE/bfe_vahan.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/bfe_kniprode.webp": {
            "scale": 1.04,
            "offsetX": 1,
            "offsetY": 12
        },
        "/assets/LITHUANIANS/__闲置__LITHUANIANS_01.webp": {
            "scale": 0.9,
            "offsetX": 5,
            "offsetY": -22
        },
        "/assets/JAPAN/bfe_sue_harutaka.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/SASANIAN/bfe3_73.webp": {
            "scale": 1.04,
            "offsetX": 25,
            "offsetY": -5
        },
        "/assets/PERSIAN/ailan_julushiershi.webp": {
            "scale": 1.4,
            "offsetX": -5,
            "offsetY": 0
        },
        "/assets/ORIE/sumeier_nabopalasa.webp": {
            "scale": 1.28,
            "offsetX": 14,
            "offsetY": 12
        },
        "/assets/BURMESE/arakan_mingbin.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/GURJARAS/gurjara_vatsaraja.webp": {
            "scale": 1.16,
            "offsetX": -2,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/bfe_arslan_shah.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/CENTRAL/bfe3_58.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEI/__闲置__WEI_02.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL/you_gengyan.webp": {
            "scale": 1.18,
            "offsetX": 55,
            "offsetY": -19
        },
        "/assets/XIANBEI/liao_d_tianzuodi.webp": {
            "scale": 0.9,
            "offsetX": 2,
            "offsetY": -3
        },
        "/assets/CENTRAL/bfe3_56.webp": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/liang_d_wangjingren.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/XIANBEI/yuan_d_manzihaiya.webp": {
            "scale": 1.22,
            "offsetX": 10,
            "offsetY": -9
        },
        "/assets/BYZANTINE/bfe3_92.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/GOTHS/gepids_cunimund.webp": {
            "scale": 1.12,
            "offsetX": 8,
            "offsetY": -2
        },
        "/assets/JIANGNAN/nanqi_xiaobaojuan.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/qi_tianji.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/bfe2_pang_juan.webp": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": 21
        },
        "/assets/CENTRAL/bfe_wu_yuanji.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL/__闲置__wuzhou_24.webp": {
            "scale": 1.03,
            "offsetX": 8,
            "offsetY": 19
        },
        "/assets/ORIE/guyashu_tigelate.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ORIE/gen_sayf_al_dawla.webp": {
            "scale": 1.02,
            "offsetX": 8,
            "offsetY": -5
        },
        "/assets/NORTHEAST/bohai_dayinzhuan.webp": {
            "scale": 1.4,
            "offsetX": -10,
            "offsetY": -47
        },
        "/assets/CENTRAL/bfe_likaigu.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/WEI/ming_yanghong.webp": {
            "scale": 1.2,
            "offsetX": -18,
            "offsetY": -22
        },
        "/assets/CENTRAL/bfe_chengong.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/INDIA/sengjialuo_mahinda_v.webp": {
            "scale": 1.06,
            "offsetX": 2,
            "offsetY": 1
        },
        "/assets/CENTRAL/han_d_wangliang.webp": {
            "scale": 1.11,
            "offsetX": 16,
            "offsetY": 1
        },
        "/assets/BYZANTINE/__闲置__BYZANTINE_01.webp": {
            "scale": 1.14,
            "offsetX": 11,
            "offsetY": 24
        },
        "/assets/GOTHS/gen_alaric.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/ROMA/bfe3_91.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/GERMANIC/baojian_herman.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/VARANGIANS/luosi_dmitry_aleksandrovich.webp": {
            "scale": 0.98,
            "offsetX": 5,
            "offsetY": -8
        },
        "/assets/FRANKS/bfe3_46.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/BURGUNDIANS/gen_philip_good.webp": {
            "scale": 0.98,
            "offsetX": 6,
            "offsetY": 13
        },
        "/assets/MONGOL/gen_chogtu_khan.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/dang_d_pangshigu.webp": {
            "scale": 1.05,
            "offsetX": 1,
            "offsetY": 12
        },
        "/assets/CENTRAL/tang_zhuci.webp": {
            "scale": 1.41,
            "offsetX": -8,
            "offsetY": 15
        },
        "/assets/CENTRAL/bfe3_7.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/WEI/zhao_gerong.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/bfe_sun_ru.webp": {
            "scale": 0.96,
            "offsetX": 3,
            "offsetY": -6
        },
        "/assets/CELTS/gen_john_comyn.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/CELTS/gen_llywelyn.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CELTS/scotland_hughmackay.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/ROMA/luoma_xiageliwusi.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/VIKINGS/gaer_sigtrygg.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/PORTUGUESE/luxitaniya_viriathus.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/ROMA/bfe_vetilius.webp": {
            "scale": 1.12,
            "offsetX": 2,
            "offsetY": 14
        },
        "/assets/INCA/gen_atahualpa.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/gen_chen_youliang.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/NORTHEAST/bfe_zengguoquan.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/MONGOL/gen_lobsang_danjin.webp": {
            "scale": 1.17,
            "offsetX": 23,
            "offsetY": 21
        },
        "/assets/TIBET/khon_wangzun.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/MALAY/bfe_rajah_sulayman.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/JIANGNAN/dayu_liqianshi.webp": {
            "scale": 1.14,
            "offsetX": 22,
            "offsetY": 24
        },
        "/assets/VIETNAMESE/yuenan_ruanguangzuan.webp": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": 0
        },
        "/assets/CENTRAL/yuwen_yuwenxian.webp": {
            "scale": 1.02,
            "offsetX": -2,
            "offsetY": -6
        },
        "/assets/CENTRAL/tuoba_yuanying.webp": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL/__闲置__wuzhou_02.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/__闲置__wuzhou_23.webp": {
            "scale": 0.97,
            "offsetX": 2,
            "offsetY": 29
        },
        "/assets/HUGUANG/bfe3_13.webp": {
            "scale": 1.2,
            "offsetX": 23,
            "offsetY": -4
        },
        "/assets/TIBET/bfe_jaya_prakash.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/MUGHAL/bfe_pushyamitra.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MUGHAL/gen_ibrahim_lodi.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/MUGHAL/bfe_prasenajit.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUGHAL/bfe_anga_king.webp": {
            "scale": 1.1,
            "offsetX": -1,
            "offsetY": -4
        },
        "/assets/GURJARAS/xisa_chastana.webp": {
            "scale": 0.88,
            "offsetX": 11,
            "offsetY": -1
        },
        "/assets/MACEDONIAN/bfe3_6.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/HUGUANG/gen_xiao_xian.webp": {
            "scale": 1.16,
            "offsetX": -3,
            "offsetY": 14
        },
        "/assets/AFRICA/songhai_askia_muhammad.webp": {
            "scale": 0.92,
            "offsetX": 10,
            "offsetY": -9
        },
        "/assets/AFRICA/bfe_sonni_baru.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/PORTUGUESE/bfe_portuguese_officer.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/PORTUGUESE/tupinijin_madingafangsuo.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/BASHU/bfe3_83.webp": {
            "scale": 1.1,
            "offsetX": 30,
            "offsetY": -10
        },
        "/assets/CENTRAL/bfe3_17.webp": {
            "scale": 1.01,
            "offsetX": 12,
            "offsetY": 8
        },
        "/assets/LATIN/bfe_albert_lombard.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 45
        },
        "/assets/POLES/bfe_potocki.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/GEORGIANS/gelujiya_erekle_ii.webp": {
            "scale": 1.32,
            "offsetX": 8,
            "offsetY": 15
        },
        "/assets/SPARTANS/__闲置__SPARTANS_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ROMA/luoma_diguo_leo_ix.webp": {
            "scale": 1.06,
            "offsetX": 25,
            "offsetY": 15
        },
        "/assets/LATIN/kelite_moluoxini.webp": {
            "scale": 1.24,
            "offsetX": 13,
            "offsetY": 28
        },
        "/assets/LATIN/__闲置__LATIN_25.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/BURGUNDIANS/bogendigongguo_rangdepuleixi.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/xin_liuchong.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/PERSIAN/bfe_agha_mohammad.webp": {
            "scale": 1.22,
            "offsetX": 13,
            "offsetY": -24
        },
        "/assets/PERSIAN/keerman_huosilao.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JAPAN/bfe_ukita_hideie.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/KHMER/champa_jaya_indravarman_iv.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/THRACIAN/yili_bato.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/FRANKS/falanji_kalman.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/LATIN/gen_maximilian_sforza.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/ORIE/aiji_neiketaneibu.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PERSIAN/bfe2_pharnabazus.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 48
        },
        "/assets/PERSIAN/xisi_amr.webp": {
            "scale": 1.06,
            "offsetX": 28,
            "offsetY": -9
        },
        "/assets/GERMANIC/hre_siegfried.webp": {
            "scale": 1.18,
            "offsetX": 19,
            "offsetY": 32
        },
        "/assets/CENTRAL/__闲置__CENTRAL_68.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEI/bfe_wangjing.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/POLES/bfe_bogislaw_i.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/FRANKS/gen_louis_xi.webp": {
            "scale": 1.22,
            "offsetX": 1,
            "offsetY": 39
        },
        "/assets/JAPAN/gen_akechi_mitsuhide.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ROMA/wangdaer_bonifatiwusi.webp": {
            "scale": 1.24,
            "offsetX": 6,
            "offsetY": 21
        },
        "/assets/MUGHAL/bfe2_dhanananda.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/BASHU/bfe3_75.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/HUGUANG/longwu_zhengcai.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/HUGUANG/bfe2_zi_chang.webp": {
            "scale": 1.3,
            "offsetX": 16,
            "offsetY": 4
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_34.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/CENTRAL/daozhou_yangzaixing.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/bfe3_78.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/PERSIAN/dulan_muzaffarkhan.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SLAVIC/eluosi_diguo_apraksin.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SLAVIC/kaleiliya_kelimusuoboliefu.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/VARANGIANS/gen_sineus.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 42
        },
        "/assets/SLAVIC/ante_boz.webp": {
            "scale": 0.9,
            "offsetX": 8,
            "offsetY": 10
        },
        "/assets/ATHENIANS/bfe2_cleon.webp": {
            "scale": 1.16,
            "offsetX": -14,
            "offsetY": 29
        },
        "/assets/SAXONS/wende_heinrich_loewe.webp": {
            "scale": 0.96,
            "offsetX": 4,
            "offsetY": 0
        },
        "/assets/DANES/danmai_godfred.webp": {
            "scale": 1.18,
            "offsetX": -9,
            "offsetY": 29
        },
        "/assets/ORIE/abasi_mustasim.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/ATHENIANS/bfe2_conon.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 49
        },
        "/assets/BERBER/womaya_yahya.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/SPANISH/kasidiliya_peideluobeilaerde.webp": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": -9
        },
        "/assets/SPANISH/gen_ramiro_ii.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/BRITONS/gen_gilbert.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BULGARIANS/duonaobaojia_samuel.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/VARANGIANS/luosi_svyatopolk.webp": {
            "scale": 0.92,
            "offsetX": 9,
            "offsetY": -22
        },
        "/assets/SICILIANS/hre_manfred.webp": {
            "scale": 1.08,
            "offsetX": 23,
            "offsetY": 44
        },
        "/assets/JAPAN/bfe_sogo_kazumasa.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/JAPAN/bfe_oda_nobuhide.webp": {
            "scale": 0.92,
            "offsetX": 2,
            "offsetY": 6
        },
        "/assets/FRANKS/gen_boucicaut.webp": {
            "scale": 1.18,
            "offsetX": 7,
            "offsetY": 37
        },
        "/assets/GURJARAS/bfe_muzaffar_shah.webp": {
            "scale": 0.96,
            "offsetX": 7,
            "offsetY": -26
        },
        "/assets/ORIE/gen_aristobulus_ii.webp": {
            "scale": 1.16,
            "offsetX": 14,
            "offsetY": 18
        },
        "/assets/MAYANS/gen_uaxaclajuun.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -74
        },
        "/assets/MAYANS/yicha_canek.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/SPANISH/tuotuonake_keertesi.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/KOREA/bfe_wanggeon.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JIANGNAN/bfe_gao_zhihui.webp": {
            "scale": 1.1,
            "offsetX": -13,
            "offsetY": 11
        },
        "/assets/XIANBEI/yuan_d_daulashah.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/MUGHAL/gen_hemu.webp": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": -20
        },
        "/assets/INDIA/bfe_kalinga_king.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/PERSIAN/mixiya_arsames.webp": {
            "scale": 1.1,
            "offsetX": 20,
            "offsetY": 13
        },
        "/assets/ATHENIANS/yadian_gongguo_otto.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/GREECE/__闲置__LATIN_08.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/PERSIAN/bfe_achaemenes.webp": {
            "scale": 0.88,
            "offsetX": 8,
            "offsetY": -2
        },
        "/assets/ORIE/gen_harkhuf.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ROMA/bfe_crassus.webp": {
            "scale": 0.89,
            "offsetX": 5,
            "offsetY": 13
        },
        "/assets/HEXI/bfe3_44.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HEXI/bfe3_43.webp": {
            "scale": 1.18,
            "offsetX": 10,
            "offsetY": 18
        },
        "/assets/TIBET/tubo_muzheng.webp": {
            "scale": 1.22,
            "offsetX": 24,
            "offsetY": 23
        },
        "/assets/WESTERN/bfe_shulezhong.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/ATHENIANS/__闲置__ATHENIANS_01.webp": {
            "scale": 0.91,
            "offsetX": 8,
            "offsetY": 10
        },
        "/assets/TURKS/osman_kapadan.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BULGARIANS/baojialiya_mikhail.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/BYZANTINE/baizanting_alexios_v.webp": {
            "scale": 1.1,
            "offsetX": 8,
            "offsetY": 26
        },
        "/assets/GERMANIC/bfe3_86.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 51
        },
        "/assets/MONGOL/tujue_abo_dagan.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/TIBET/xihai_d_fuyun.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MONGOL/__闲置__MONGOL_02.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/MONGOL/__闲置__STEPPE_83.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/ming_d_zhouyuji.webp": {
            "scale": 1.16,
            "offsetX": 12,
            "offsetY": 4
        },
        "/assets/MONGOL/tujue_xielikehan.webp": {
            "scale": 1.24,
            "offsetX": 6,
            "offsetY": 0
        },
        "/assets/XIANBEI/liao_d_xiaoduli.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/XIANBEI/bfe_murongbao.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/CENTRAL/song_renfu.webp": {
            "scale": 1.21,
            "offsetX": 44,
            "offsetY": 7
        },
        "/assets/BENGALIS/mengjiala_shamsuddin.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/HUGUANG/longwu_jiaolian.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/HUGUANG/zhongxiang_zhongxiang.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/MACEDONIAN/bfe_antigonus.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL_ASIA/jinzhang_nogai.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/NORTHEAST/hezhe_shaerhuda.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ORIE/womaya_abdrahman.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 42
        },
        "/assets/BRITONS/yinggelan_warenne.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 51
        },
        "/assets/JIANGNAN/bfe_wangyan.webp": {
            "scale": 1.15,
            "offsetX": -16,
            "offsetY": 6
        },
        "/assets/CENTRAL/bfe_liuping.webp": {
            "scale": 0.91,
            "offsetX": 2,
            "offsetY": -30
        },
        "/assets/BURMESE/gen_si_lunfa.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/INDIA/bfe3_25.webp": {
            "scale": 0.96,
            "offsetX": 11,
            "offsetY": -21
        },
        "/assets/INDIA/zhuluo_lajindela.webp": {
            "scale": 1.26,
            "offsetX": 13,
            "offsetY": -29
        },
        "/assets/GURJARAS/zhelouqi_puliteweilajie.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BYZANTINE/baizanting_nikephoros_phokas.webp": {
            "scale": 1.36,
            "offsetX": -6,
            "offsetY": 39
        },
        "/assets/ATHENIANS/__闲置__ATHENIANS_03.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/TURKS/bfe_kehaya_mustafa.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/GERMANIC/habusibao_eugene.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/TURKS/bfe_mustafa_ii.webp": {
            "scale": 0.94,
            "offsetX": 5,
            "offsetY": -8
        },
        "/assets/MAGYAR/mazhaer_bela_iv.webp": {
            "scale": 1.22,
            "offsetX": 20,
            "offsetY": 46
        },
        "/assets/WEI/houhan_lishouzhen.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/hou_zhou_guowei.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/MONGOL/xijue_ashina_funian.webp": {
            "scale": 1.17,
            "offsetX": 5,
            "offsetY": 16
        },
        "/assets/KHMER/bfe_mahathammaracha.webp": {
            "scale": 1.18,
            "offsetX": 1,
            "offsetY": -64
        },
        "/assets/ATHENIANS/gen_miltiades.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/VIKINGS/gen_charles_xii.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GERMANIC/bfe_sigismund.webp": {
            "scale": 1.16,
            "offsetX": 14,
            "offsetY": 25
        },
        "/assets/WESTERN/__闲置__WESTERN_41.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/WESTERN/yarkand_abudulatifu.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ORIE/xibolai_youdamajiabi.webp": {
            "scale": 1.22,
            "offsetX": -17,
            "offsetY": 29
        },
        "/assets/CENTRAL_ASIA/kokand_alimukuli.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/WEI/bfe2_xun_linfu.webp": {
            "scale": 1.19,
            "offsetX": 21,
            "offsetY": 9
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_16.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/MONGOL/__闲置__MONGOL_03.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/MONGOL/gaoche_afuzhiluo.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/yin_yuejin.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WESTERN/__闲置__WESTERN_42.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/WESTERN/weiwuer_yusubu.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BURGUNDIANS/bogendi_gundioc.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/GERMANIC/shiwaben_barbarossa.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/MONGOL/__闲置__MONGOL_04.webp": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/zubu_mogusi.webp": {
            "scale": 1.1,
            "offsetX": 7,
            "offsetY": 18
        },
        "/assets/MONGOL/zhasaketu_zhasakesubadi.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/JAPAN/otomo_sorin.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/KOREA/bfe3_31.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEI/gen_yang_hao.webp": {
            "scale": 1.16,
            "offsetX": 8,
            "offsetY": -20
        },
        "/assets/MAGYAR/bfe_bulcsu.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/han_fengting.webp": {
            "scale": 1.17,
            "offsetX": 20,
            "offsetY": -6
        },
        "/assets/TURKS/gen_mustafa_pasha.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/SPARTANS/bfe2_cleombrotus_i.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/LITHUANIANS/litaowan_ostrogski.webp": {
            "scale": 1.02,
            "offsetX": 3,
            "offsetY": 5
        },
        "/assets/CENTRAL/sui_yuwenshu.webp": {
            "scale": 1.47,
            "offsetX": -25,
            "offsetY": 50
        },
        "/assets/XIANBEI/bfe_yibula.webp": {
            "scale": 1.14,
            "offsetX": -2,
            "offsetY": -10
        },
        "/assets/CENTRAL/bfe3_70.webp": {
            "scale": 1.22,
            "offsetX": 12,
            "offsetY": 20
        },
        "/assets/SPANISH/gen_juan_i_castile.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/WEI/ming_shenyourong.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/HUGUANG/longwu_zhengzhilong.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_15.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/GREECE/__闲置__GREECE_11.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL/zhangchu_chensheng.webp": {
            "scale": 0.97,
            "offsetX": 13,
            "offsetY": -10
        },
        "/assets/WEI/gen_qiu_luan.webp": {
            "scale": 1.24,
            "offsetX": 24,
            "offsetY": -22
        },
        "/assets/NORTHEAST/__多余__NORTHEAST_01.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/gen_zengguofan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/KHMER/66cc862e-676b-4ac9-8bf1-d4125fe1e3e8.webp": {
            "scale": 1.13,
            "offsetX": -5,
            "offsetY": -19
        },
        "/assets/MALAY/__闲置__MALAY_03.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/KHMER/taiyuan_menglai.webp": {
            "scale": 1.17,
            "offsetX": -5,
            "offsetY": -19
        },
        "/assets/MALAY/gen_rajah_hijau.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/BASHU/dali_gaoliangcheng.webp": {
            "scale": 1,
            "offsetX": 14,
            "offsetY": 3
        },
        "/assets/BASHU/nanzhao_duanqiuxian.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BURMESE/pyu_duttabaung.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/__多余__CENTRAL_03.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL/tiele_qibiheli.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/HEXI/ganzhou_huihu_yeluohu.webp": {
            "scale": 1.24,
            "offsetX": 11,
            "offsetY": 24
        },
        "/assets/CENTRAL/tang_zhangchengjian.webp": {
            "scale": 1.02,
            "offsetX": 19,
            "offsetY": -31
        },
        "/assets/CENTRAL/han_d_wangji.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/LATIN/gen_pietro_tiepolo.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 42
        },
        "/assets/LATIN/pisa_manfuleidi.webp": {
            "scale": 0.88,
            "offsetX": 1,
            "offsetY": -13
        },
        "/assets/SICILIANS/__闲置__SICILIANS_01.webp": {
            "scale": 1.24,
            "offsetX": 24,
            "offsetY": 0
        },
        "/assets/HUGUANG/bfe_xiangliang.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/SLAVIC/nuogai_wotehuofusiji_v2.webp": {
            "scale": 1.3,
            "offsetX": 5,
            "offsetY": 21
        },
        "/assets/CUMAN/gesake_khmelnytsky.webp": {
            "scale": 1.24,
            "offsetX": 21,
            "offsetY": 9
        },
        "/assets/XIANBEI/qingyuan_yijun_ounanxi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BURMESE/bfe_mingyiswa.webp": {
            "scale": 0.88,
            "offsetX": -6,
            "offsetY": -20
        },
        "/assets/JIANGNAN/wuyue_caoxin.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/MUISCA/cueva_panjiyake.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/MAYANS/mayapan_hunac_ceel.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/MAYANS/gen_pakal.webp": {
            "scale": 1.04,
            "offsetX": 7,
            "offsetY": -19
        },
        "/assets/WESTERN/bfe_guangde.webp": {
            "scale": 1.28,
            "offsetX": 8,
            "offsetY": 0
        },
        "/assets/INDIA/zhamolin_trimumpala.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MACEDONIAN/bfe3_23.webp": {
            "scale": 1.06,
            "offsetX": 9,
            "offsetY": 19
        },
        "/assets/MAGYAR/mazhaer_charles_i.webp": {
            "scale": 1.22,
            "offsetX": 41,
            "offsetY": 47
        },
        "/assets/VARANGIANS/luosi_siweinieerde.webp": {
            "scale": 0.94,
            "offsetX": 8,
            "offsetY": -12
        },
        "/assets/LITHUANIANS/bfe_smolensk_voivode.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/TIBET/tubo_lunmangre.webp": {
            "scale": 1.15,
            "offsetX": 19,
            "offsetY": 25
        },
        "/assets/XIANBEI/gen_toghus_temur.webp": {
            "scale": 1.22,
            "offsetX": 22,
            "offsetY": 17
        },
        "/assets/WEI/tuoba_yuanying.webp": {
            "scale": 1.28,
            "offsetX": -16,
            "offsetY": -22
        },
        "/assets/TUPI/gen_hatuey.webp": {
            "scale": 1.06,
            "offsetX": 2,
            "offsetY": 29
        },
        "/assets/MONGOL/__闲置__STEPPE_87.webp": {
            "scale": 1.2,
            "offsetX": 5,
            "offsetY": -9
        },
        "/assets/BURMESE/__闲置__DIANQIAN_23.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/BURMESE/__闲置__DIANQIAN_24.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/BURMESE/__闲置__DIANQIAN_25.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/BURMESE/__闲置__DIANQIAN_30.webp": {
            "scale": 1.04,
            "offsetX": 13,
            "offsetY": 19
        },
        "/assets/BURMESE/__闲置__DIANQIAN_36.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_13.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_30.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_55.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_60.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL/bfe3_14.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__litang_05.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/__闲置__litang_10.webp": {
            "scale": 1.07,
            "offsetX": 11,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__litang_11.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/__闲置__litang_14.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL/__闲置__litang_16.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__litang_17.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__liuhan_13.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL/__闲置__liuhan_16.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/__闲置__liuhan_22.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/CENTRAL/__闲置__liuhan_23.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL/__闲置__liuhan_26.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/__闲置__liuhan_29.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -46
        },
        "/assets/CENTRAL/__闲置__liuhan_30.webp": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": -30
        },
        "/assets/CENTRAL/__闲置__wuzhou_04.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__wuzhou_08.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/__闲置__wuzhou_10.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__wuzhou_11.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL/__闲置__wuzhou_14.webp": {
            "scale": 1,
            "offsetX": 6,
            "offsetY": 10
        },
        "/assets/CENTRAL/__闲置__wuzhou_15.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/__闲置__wuzhou_16.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/__闲置__wuzhou_18.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/__闲置__wuzhou_19.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/__闲置__wuzhou_20.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/__闲置__wuzhou_22.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/__闲置__wuzhou_25.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_21.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_28.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_50.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_61.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/GREECE/__闲置__GREEK_01.webp": {
            "scale": 1.44,
            "offsetX": 0,
            "offsetY": 58
        },
        "/assets/GREECE/__闲置__GREEK_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GREECE/__闲置__WEST_ASIA_07.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/GREECE/__闲置__WEST_ASIA_09.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/GREECE/__闲置__WEST_ASIA_31.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/GREECE/__闲置__WEST_ASIA_33.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GREECE/__闲置__WEST_ASIA_35.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GREECE/__闲置__WEST_ASIA_38.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/GREECE/__闲置__WEST_ASIA_48.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREECE/__闲置__WEST_ASIA_57.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/GREECE/__闲置__WEST_ASIA_58.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/GREECE/__闲置__WEST_ASIA_59.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/GREECE/__闲置__WEST_ASIA_61.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/GREECE/__闲置__WEST_ASIA_62.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/GREECE/__闲置__WEST_ASIA_63.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUGHAL/mowoer_mukelabuhan.webp": {
            "scale": 0.83,
            "offsetX": -1,
            "offsetY": 2
        },
        "/assets/JIANGNAN/__多余__JIANGNAN_01.webp": {
            "scale": 1.26,
            "offsetX": 30,
            "offsetY": 12
        },
        "/assets/JIANGNAN/__闲置__zhaosong_15.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/__闲置__zhaosong_17.webp": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": 24
        },
        "/assets/JIANGNAN/__闲置__zhaosong_18.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/JIANGNAN/__闲置__zhaosong_20.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/JIANGNAN/__闲置__zhaosong_22.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JIANGNAN/__闲置__zhaosong_25.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/JIANGNAN/__闲置__zhaosong_26.webp": {
            "scale": 0.97,
            "offsetX": 14,
            "offsetY": -13
        },
        "/assets/JIANGNAN/__闲置__zhaosong_27.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JIANGNAN/__闲置__zhaosong_28.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/LATIN/__闲置__WEST_ASIA_06.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/MONGOL/__闲置__CENTRAL_ASIA_72.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/MONGOL/__闲置__CENTRAL_ASIA_83.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/MONGOL/__闲置__STEPPE_46.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/__闲置__STEPPE_47.webp": {
            "scale": 1.05,
            "offsetX": 4,
            "offsetY": -7
        },
        "/assets/MONGOL/__闲置__STEPPE_48.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/MONGOL/__闲置__STEPPE_49.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/MONGOL/__闲置__STEPPE_63.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/MONGOL/__闲置__STEPPE_64.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/MONGOL/__闲置__STEPPE_69.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/MONGOL/__闲置__STEPPE_71.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/MONGOL/__闲置__STEPPE_78.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MONGOL/__闲置__STEPPE_80.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/MONGOL/__闲置__STEPPE_81.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/MONGOL/__闲置__STEPPE_84.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/MONGOL/__闲置__STEPPE_88.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/MONGOL/__闲置__STEPPE_91.webp": {
            "scale": 1.05,
            "offsetX": 1,
            "offsetY": 4
        },
        "/assets/MONGOL/__闲置__STEPPE_92.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/MONGOL/__闲置__STEPPE_93.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/__闲置__STEPPE_94.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/__闲置__STEPPE_95.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MONGOL/__闲置__WEST_ASIA_20.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/NORTHEAST/__闲置__manqing_06.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_30.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -62
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_05.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_08.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_11.webp": {
            "scale": 0.93,
            "offsetX": -13,
            "offsetY": 26
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_13.webp": {
            "scale": 0.82,
            "offsetX": 10,
            "offsetY": 9
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_17.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_20.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_21.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/VIETNAMESE/__闲置__WESTERN_24.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/WEI/__闲置__daming_14.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/WEI/__闲置__daming_16.webp": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": 37
        },
        "/assets/WEI/__闲置__JIANGNAN_20.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WEI/__闲置__JIANGNAN_21.webp": {
            "scale": 1.1,
            "offsetX": 6,
            "offsetY": 3
        },
        "/assets/WEI/__闲置__JIANGNAN_22.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": -78
        },
        "/assets/WEI/__闲置__JIANGNAN_23.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/WEI/__闲置__NORTH_05.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/xianqin/__闲置__yingqin_01.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/xianqin/__闲置__yingqin_04.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/xianqin/__闲置__yingqin_05.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/xianqin/__闲置__yingqin_06.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/xianqin/__闲置__yingqin_08.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/xianqin/__闲置__yingqin_09.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/xianqin/__闲置__yingqin_10.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BURMESE/gen_razadarit.webp": {
            "scale": 1.12,
            "offsetX": 22,
            "offsetY": -29
        },
        "/assets/CENTRAL/bfe3_45.webp": {
            "scale": 1.22,
            "offsetX": 26,
            "offsetY": 17
        },
        "/assets/MONGOL/khoshut_lhasang.webp": {
            "scale": 0.97,
            "offsetX": -3,
            "offsetY": 0
        },
        "/assets/BENGALIS/gen_shashanka.webp": {
            "scale": 1.08,
            "offsetX": 26,
            "offsetY": -8
        },
        "/assets/NORTHEAST/dajin_wanyanchengyu.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/LITHUANIANS/gen_jogaila.webp": {
            "scale": 1.18,
            "offsetX": 45,
            "offsetY": 18
        },
        "/assets/BERBER/mulabite_abubakr.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/INCA/inca_huayna.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/SPANISH/xibanya_cordoba.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ORIE/abasi_imam.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/__多余__ORIE_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/ORIE/ayoubu_turanshah.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/PORTUGUESE/__多余__PORTUGUESE_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/PORTUGUESE/putaoya_raposo.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BRITONS/gen_suffolk.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/BRITONS/gen_vernon.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 47
        },
        "/assets/CELTS/weiershi_arthur.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/CELTS/weiershi_mordred.webp": {
            "scale": 0.89,
            "offsetX": 2,
            "offsetY": -17
        },
        "/assets/BRITONS/yinggelan_clare.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/BRITONS/yinggelan_delake.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CELTS/yinggelan_gawain.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BRITONS/yinggelan_friartuck.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BRITONS/yinggelan_fastolf.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/BRITONS/yinggelan_henlimogen.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/BRITONS/yinggelan_henryii.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CELTS/yinggelan_lancelot.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/BRITONS/yinggelan_lionheart.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BRITONS/yinggelan_littlejohn.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BRITONS/yinggelan_nottingham.webp": {
            "scale": 0.92,
            "offsetX": 14,
            "offsetY": 0
        },
        "/assets/BRITONS/yinggelan_robinhood.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CELTS/yinggelan_tristan.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/BRITONS/yinggelan_yuehansimisi.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BRITONS/yinggelan_yuehanjifade.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/TURKS/bfe_sinan_pasha.webp": {
            "scale": 1.1,
            "offsetX": 8,
            "offsetY": -7
        },
        "/assets/CENTRAL/song_bizaiyu.webp": {
            "scale": 1.03,
            "offsetX": 14,
            "offsetY": -30
        },
        "/assets/WEI/wei_xuchu.webp": {
            "scale": 1.15,
            "offsetX": 17,
            "offsetY": -9
        },
        "/assets/FRANKS/gen_raymond_berenguer_iv.webp": {
            "scale": 1.16,
            "offsetX": 18,
            "offsetY": 3
        },
        "/assets/HUNS/awaer_bayan.webp": {
            "scale": 1.16,
            "offsetX": -1,
            "offsetY": 5
        },
        "/assets/TURKS/bfe_suleiman_pasha.webp": {
            "scale": 1.08,
            "offsetX": 10,
            "offsetY": -19
        },
        "/assets/LATIN/__闲置__LATIN_26.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/LATIN/lunbadi_alboin.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/JAPAN/__闲置__JAPAN_36.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JAPAN/__多余__JAPAN_01.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/JAPAN/toyotomi_asai_chacha.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BURMESE/gen_binnya_dala.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BYZANTINE/baizanting_peiteluonasi.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/VIETNAMESE/yuenan_buibi.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ROMA/bfe_gaius_livius.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/HUGUANG/han_liubiao.webp": {
            "scale": 1.16,
            "offsetX": 26,
            "offsetY": 9
        },
        "/assets/CENTRAL/bfe_chuzi.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/WEI/tuoba_weijingxin.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/song_weisheng.webp": {
            "scale": 1.07,
            "offsetX": 5,
            "offsetY": -7
        },
        "/assets/SASANIAN/safawei_d_tahmasp.webp": {
            "scale": 0.86,
            "offsetX": 13,
            "offsetY": -35
        },
        "/assets/SPANISH/xibanya_hurtado_mendoza.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/song_dongxian.webp": {
            "scale": 1.22,
            "offsetX": 3,
            "offsetY": 4
        },
        "/assets/PERSIAN/kesaiya_kashtiliash.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/__闲置__CENTRAL_72.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/HEXI/qianhui_baiyanhu.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/BERBER/__闲置__BERBER_01.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/BERBER/bfe_bomilcar.webp": {
            "scale": 1.17,
            "offsetX": 3,
            "offsetY": 48
        },
        "/assets/SLAVIC/__闲置__SLAVIC_13.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/BERBER/bfe_abdulaziz_crete.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/BERBER/muwaxide_axatafu.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/BERBER/muwaxide_yakubu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BERBER/gen_kusaila.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/BERBER/gen_ali_ibn_yusuf.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/BERBER/gen_abu_yahya.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/BERBER/buni_mathos.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/SASANIAN/sashan_beilusi.webp": {
            "scale": 1.08,
            "offsetX": 21,
            "offsetY": -7
        },
        "/assets/CELTS/bfe_dalriada_king.webp": {
            "scale": 1.22,
            "offsetX": -19,
            "offsetY": 25
        },
        "/assets/CENTRAL/liang_d_zhuyouning.webp": {
            "scale": 1.11,
            "offsetX": 20,
            "offsetY": -6
        },
        "/assets/NORTHEAST/gen_furdan.webp": {
            "scale": 1.02,
            "offsetX": 10,
            "offsetY": -37
        },
        "/assets/ORIE/abasi_muwafake.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GERMANIC/bfe_coyett.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JAPAN/oda_kukiyoshitaka.webp": {
            "scale": 1.22,
            "offsetX": 29,
            "offsetY": 10
        },
        "/assets/ROMA/aitiliusi.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/SLAVIC/bfe_chelyadnin.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/XIANBEI/yuan_d_tuotuo.webp": {
            "scale": 1.04,
            "offsetX": 2,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/jiazini_khusrau_malik.webp": {
            "scale": 1.07,
            "offsetX": 5,
            "offsetY": 4
        },
        "/assets/BASHU/shu_zhangyi.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/KHMER/siam_zhengxin.webp": {
            "scale": 1.06,
            "offsetX": 4,
            "offsetY": -25
        },
        "/assets/BASHU/qianshu_wangzongshou.webp": {
            "scale": 1.16,
            "offsetX": 15,
            "offsetY": -4
        },
        "/assets/SPANISH/gen_ignacio_loyola.webp": {
            "scale": 1.12,
            "offsetX": 19,
            "offsetY": 24
        },
        "/assets/SPANISH/gen_fernan_gonzalez.webp": {
            "scale": 0.92,
            "offsetX": 10,
            "offsetY": 2
        },
        "/assets/VARANGIANS/gen_rurik.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/ROMA/waluo.webp": {
            "scale": 1.25,
            "offsetX": -8,
            "offsetY": 30
        },
        "/assets/ROMA/jiaohuangguo_leoi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/ROMA/luoma_catulus.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ROMA/bfe3_79.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 47
        },
        "/assets/ROMA/bfe3_77.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/ROMA/bfe3_63.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/ROMA/bfe3_51.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 48
        },
        "/assets/ROMA/bfe3_4.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ROMA/baolusi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/ROMA/__闲置__WEST_ASIA_09.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/HUGUANG/bfe2_ziyu.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/han_d_pengyue.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/JIANGNAN/wu_taohuang.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/song_xielin.webp": {
            "scale": 1.2,
            "offsetX": 29,
            "offsetY": 8
        },
        "/assets/JIANGNAN/taiping_yangxiuqing.webp": {
            "scale": 1.14,
            "offsetX": 15,
            "offsetY": -24
        },
        "/assets/WEI/ming_d_wuweizhong.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/kejia_wentianxiang.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/NORTHEAST/manzhou_nuerhachi.webp": {
            "scale": 1.08,
            "offsetX": 12,
            "offsetY": -25
        },
        "/assets/CENTRAL/bfe_liu_shang.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/MALAY/sumuroyi_sumuroy.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/MALAY/gen_gajah_mada.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JAPAN/__闲置__JAPAN_37.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/JAPAN/bfe_ajibaldo.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/HUGUANG/chuguo_yangyouji.webp": {
            "scale": 1.02,
            "offsetX": -9,
            "offsetY": -47
        },
        "/assets/WEI/zhuozhou_anshouzhong.webp": {
            "scale": 0.99,
            "offsetX": 12,
            "offsetY": 4
        },
        "/assets/CENTRAL/han_d_sunang.webp": {
            "scale": 1.29,
            "offsetX": 22,
            "offsetY": 10
        },
        "/assets/BURMESE/bfe_takayutpi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/MONGOL/rouran_anagui.webp": {
            "scale": 1.24,
            "offsetX": 11,
            "offsetY": 0
        },
        "/assets/MONGOL/rouran_doulun.webp": {
            "scale": 1.1,
            "offsetX": 2,
            "offsetY": -13
        },
        "/assets/JAPAN/haikou_maohaifeng.webp": {
            "scale": 1.18,
            "offsetX": 1,
            "offsetY": -12
        },
        "/assets/JIANGNAN/wuzhou_wangwenjin.webp": {
            "scale": 1.32,
            "offsetX": 11,
            "offsetY": 24
        },
        "/assets/CENTRAL/song_zhangru.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/tang_tianjun.webp": {
            "scale": 1.06,
            "offsetX": 16,
            "offsetY": -19
        },
        "/assets/JIANGNAN/gen_liu_guoxuan.webp": {
            "scale": 1.26,
            "offsetX": 20,
            "offsetY": 6
        },
        "/assets/SASANIAN/yilihanguo_kitbuqa.webp": {
            "scale": 1.1,
            "offsetX": 12,
            "offsetY": 16
        },
        "/assets/MONGOL/bfe3_38.webp": {
            "scale": 1.3,
            "offsetX": 42,
            "offsetY": -17
        },
        "/assets/FRANKS/aosiruowen_baodewen.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/ORIE/gen_toghtekin.webp": {
            "scale": 1.14,
            "offsetX": 33,
            "offsetY": 15
        },
        "/assets/MACEDONIAN/gen_perdiccas.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/KOREA/baiji_shenjian.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_54.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/xingan_hailancha.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/gen_kangxi.webp": {
            "scale": 0.96,
            "offsetX": 8,
            "offsetY": -3
        },
        "/assets/NORTHEAST/gen_mingrui.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/NORTHEAST/gen_nikan.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/NORTHEAST/manzhou_d_sabusu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/ORIE/bfe2_enlil_nadin_ahi.webp": {
            "scale": 1.04,
            "offsetX": 7,
            "offsetY": 3
        },
        "/assets/WEI/zhuozhou_shisiming.webp": {
            "scale": 1.08,
            "offsetX": 5,
            "offsetY": 19
        },
        "/assets/CENTRAL/long2_weixiaokuan.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/PERSIAN/__闲置__PERSIAN_05.webp": {
            "scale": 1,
            "offsetX": 11,
            "offsetY": -5
        },
        "/assets/PERSIAN/gen_cambyses.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/CENTRAL/bfe2_bao_shuya.webp": {
            "scale": 1.21,
            "offsetX": 12,
            "offsetY": 12
        },
        "/assets/WEI/erzhu_erzhuzhao.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/bfe_prince_chao.webp": {
            "scale": 1.19,
            "offsetX": 25,
            "offsetY": -4
        },
        "/assets/WEI/zhanger.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/baibo_zhangjue.webp": {
            "scale": 1.28,
            "offsetX": 17,
            "offsetY": 1
        },
        "/assets/WEI/ming_d_tanlun.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/WEI/__闲置__daming_15.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/__闲置__CENTRAL_259.webp": {
            "scale": 1.05,
            "offsetX": 7,
            "offsetY": -5
        },
        "/assets/CENTRAL/han_d_jiazong.webp": {
            "scale": 1.04,
            "offsetX": 7,
            "offsetY": -16
        },
        "/assets/XIANBEI/bfe3_74.webp": {
            "scale": 1.26,
            "offsetX": 28,
            "offsetY": 24
        },
        "/assets/XIANBEI/bfe3_87.webp": {
            "scale": 1.16,
            "offsetX": 15,
            "offsetY": 37
        },
        "/assets/CENTRAL/__闲置__xianqin_08.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL/__闲置__xianqin_29.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/CENTRAL/__闲置__xianqin_30.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/__闲置__xianqin_33.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/CENTRAL/__闲置__xianqin_37.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/CENTRAL/__闲置__xianqin_38.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__yingqin_05.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/__闲置__yingqin_08.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SASANIAN/yisatisi_yisatisi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/PERSIAN/kamanniyaxingsheng_asipulansi.webp": {
            "scale": 1.24,
            "offsetX": -13,
            "offsetY": -8
        },
        "/assets/SASANIAN/sashan_shah.webp": {
            "scale": 0.92,
            "offsetX": 1,
            "offsetY": -17
        },
        "/assets/PERSIAN/midi_astyages.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/PERSIAN/aqimeinide_mazares.webp": {
            "scale": 1.14,
            "offsetX": 3,
            "offsetY": 6
        },
        "/assets/TURKS/ldiya_pactyes.webp": {
            "scale": 1.08,
            "offsetX": 3,
            "offsetY": -15
        },
        "/assets/PERSIAN/aqimeinide_harpagus.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/aiaoniya_charopinus.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/lycia_shouling.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/ORIE/wuer_boshasha.webp": {
            "scale": 1.16,
            "offsetX": -7,
            "offsetY": -2
        },
        "/assets/CUMAN/sijitai_tomyris.webp": {
            "scale": 1.25,
            "offsetX": 12,
            "offsetY": 13
        },
        "/assets/ORIE/bfe_achish.webp": {
            "scale": 1.12,
            "offsetX": 6,
            "offsetY": -37
        },
        "/assets/ORIE/aiji_psamtik_iii.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ORIE/bfe2_nidintu_bel.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/PERSIAN/midi_phraortes.webp": {
            "scale": 1.12,
            "offsetX": -17,
            "offsetY": -27
        },
        "/assets/PERSIAN/aqimeinide_megabazus.webp": {
            "scale": 0.98,
            "offsetX": 7,
            "offsetY": 15
        },
        "/assets/PERSIAN/aqimeinide_megabates.webp": {
            "scale": 1.18,
            "offsetX": 13,
            "offsetY": 1
        },
        "/assets/GREECE/naxos_lgedamisi.webp": {
            "scale": 1.1,
            "offsetX": 4,
            "offsetY": 15
        },
        "/assets/ORIE/bfe_abdulaziz_crete.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/bfe2_nabonidus.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/aiaoniya_dionysius.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/PERSIAN/bfe2_mardonius.webp": {
            "scale": 1.02,
            "offsetX": 11,
            "offsetY": 10
        },
        "/assets/SPARTANS/lagoniya_leotychidas.webp": {
            "scale": 1.24,
            "offsetX": 15,
            "offsetY": -6
        },
        "/assets/PERSIAN/aqimeinide_artaphernes_younger.webp": {
            "scale": 1.16,
            "offsetX": 13,
            "offsetY": -4
        },
        "/assets/ATHENIANS/xila_cimon.webp": {
            "scale": 1.2,
            "offsetX": 30,
            "offsetY": 0
        },
        "/assets/GREECE/thasos_shouling.webp": {
            "scale": 1.18,
            "offsetX": 4,
            "offsetY": -6
        },
        "/assets/SPARTANS/lagoniya_archidamus_ii.webp": {
            "scale": 1.14,
            "offsetX": 22,
            "offsetY": -25
        },
        "/assets/GREECE/messenia_shouling.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/ATHENIANS/xila_pericles.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/ATHENIANS/xila_myronides.webp": {
            "scale": 1.26,
            "offsetX": 12,
            "offsetY": 6
        },
        "/assets/ATHENIANS/xila_tolmides.webp": {
            "scale": 1,
            "offsetX": 4,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_feiluokelisi.webp": {
            "scale": 0.98,
            "offsetX": 29,
            "offsetY": 0
        },
        "/assets/ROMA/luoma_gongheguo_gen_63.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/TIBET/bfe_cb_tubo_1.webp": {
            "scale": 1.17,
            "offsetX": 35,
            "offsetY": 19
        },
        "/assets/XIANBEI/yongxiebu_gen_133.webp": {
            "scale": 1.22,
            "offsetX": 31,
            "offsetY": -6
        },
        "/assets/JIANGNAN/bfe_cb_dongjin_3.webp": {
            "scale": 1.49,
            "offsetX": 69,
            "offsetY": -1
        },
        "/assets/SAXONS/wende_johnfriedrich.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/WEI/tuoba_gen_383.webp": {
            "scale": 1.34,
            "offsetX": -4,
            "offsetY": -20
        },
        "/assets/MONGOL/bfe_xiaoceling.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/TIBET/__闲置__TIBET_15.webp": {
            "scale": 1.01,
            "offsetX": 5,
            "offsetY": -5
        },
        "/assets/XIANBEI/xianbei_gen_312.webp": {
            "scale": 1.08,
            "offsetX": 5,
            "offsetY": 28
        },
        "/assets/ORIE/gen_muhammad_xii.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/CENTRAL_ASIA/fergana_aleda_gen_479.webp": {
            "scale": 1.17,
            "offsetX": 32,
            "offsetY": 8
        },
        "/assets/WEI/bfe_lifu.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/TIBET/tubo_gen_500.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/MACEDONIAN/maqidun_gen_61.webp": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": -30
        },
        "/assets/JIANGNAN/dongjin_gen_375.webp": {
            "scale": 1.18,
            "offsetX": 12,
            "offsetY": -2
        },
        "/assets/CENTRAL/tang_gen_467.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/han_d_shouling.webp": {
            "scale": 1.05,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/MONGOL/nan_xiongnu_gen_165.webp": {
            "scale": 1.16,
            "offsetX": 9,
            "offsetY": 6
        },
        "/assets/JIANGNAN/nan_liang_gen_402.webp": {
            "scale": 1.16,
            "offsetX": 20,
            "offsetY": 7
        },
        "/assets/BRITONS/bfe_harold_godwinson.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/VIKINGS/nuowei_erikred.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/MALAY/bfe_purnavarman.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/__闲置__CENTRAL_269.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/zhao_yi_gen_524.webp": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -12
        },
        "/assets/TIBET/tubo_gen_493.webp": {
            "scale": 1.15,
            "offsetX": 2,
            "offsetY": -17
        },
        "/assets/MONGOL/huihu_gen_451.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ROMA/bfe_cb_gallic_empire_1.webp": {
            "scale": 1.08,
            "offsetX": -9,
            "offsetY": -29
        },
        "/assets/CENTRAL/han_d_gen_144.webp": {
            "scale": 1.33,
            "offsetX": 27,
            "offsetY": 17
        },
        "/assets/XIANBEI/yuan_d_gen_660.webp": {
            "scale": 1.18,
            "offsetX": -3,
            "offsetY": 7
        },
        "/assets/XIANBEI/liao_d_gen_28.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/hou_jin_gen_549.webp": {
            "scale": 1.02,
            "offsetX": 12,
            "offsetY": -17
        },
        "/assets/JIANGNAN/dongjin_gen_328.webp": {
            "scale": 1.16,
            "offsetX": 58,
            "offsetY": -1
        },
        "/assets/BRITONS/buliedian_gen_731.webp": {
            "scale": 1.06,
            "offsetX": 6,
            "offsetY": -14
        },
        "/assets/PURU/xike_gen_732.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/MONGOL/__闲置__MONGOL_52.webp": {
            "scale": 1.14,
            "offsetX": 5,
            "offsetY": -7
        },
        "/assets/XIANBEI/bfe3_90.webp": {
            "scale": 1.1,
            "offsetX": -9,
            "offsetY": 30
        },
        "/assets/ORIE/feilisidin_gaza_shouling.webp": {
            "scale": 0.86,
            "offsetX": 3,
            "offsetY": -7
        },
        "/assets/ETHIOPIANS/kushi_border_shouling.webp": {
            "scale": 1,
            "offsetX": 19,
            "offsetY": -10
        },
        "/assets/GREECE/naxos_shouling.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/THRACIAN/__闲置__THRACIAN_03.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/PERSIAN/aqimeinide_tigranes.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/PERSIAN/aqimeinide_byzantium_shouling.webp": {
            "scale": 1.32,
            "offsetX": 25,
            "offsetY": -17
        },
        "/assets/PERSIAN/aqimeinide_tithraustes.webp": {
            "scale": 1.1,
            "offsetX": 6,
            "offsetY": -7
        },
        "/assets/SPARTANS/lagoniya_nicomedes.webp": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": 10
        },
        "/assets/GREECE/boootiya_shouling.webp": {
            "scale": 1.62,
            "offsetX": 3,
            "offsetY": 47
        },
        "/assets/SPARTANS/__闲置__SPARTANS_04.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/PERSIAN/aqimeinide_artabazus.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/GREECE/boootiya_sparton.webp": {
            "scale": 1.16,
            "offsetX": 10,
            "offsetY": -11
        },
        "/assets/ATHENIANS/xila_hagenong.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/THRACIAN/__闲置__THRACIAN_04.webp": {
            "scale": 0.98,
            "offsetX": 16,
            "offsetY": 0
        },
        "/assets/GREECE/corcyra_meiciades.webp": {
            "scale": 1.08,
            "offsetX": -5,
            "offsetY": -19
        },
        "/assets/GREECE/corinth_timanor.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/GREECE/chalkidike_aristeus.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ATHENIANS/xila_callias.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/ATHENIANS/xila_phormio.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/ATHENIANS/xila_paches.webp": {
            "scale": 1.06,
            "offsetX": 2,
            "offsetY": 12
        },
        "/assets/GREECE/mytilene_shouling.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/ATHENIANS/xila_nixiyasi.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/SICILIANS/syracuse_gylippus.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SPARTANS/lagoniya_mindarus.webp": {
            "scale": 0.9,
            "offsetX": 15,
            "offsetY": -2
        },
        "/assets/ATHENIANS/xila_alcibiades.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/SPARTANS/lagoniya_helixus.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/SPARTANS/lagoniya_callicratidas.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/ATHENIANS/xila_thrasyllus.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/ATHENIANS/xila_theramenes.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/ATHENIANS/xila_thrasybulus.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/SPARTANS/lagoniya_critias.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/GREECE/yilisi_thrasydaeus.webp": {
            "scale": 1.28,
            "offsetX": 30,
            "offsetY": 12
        },
        "/assets/SPARTANS/lagoniya_agis_ii.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/ATHENIANS/xila_xenophon.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/aqimeinide_artaxerxes_ii.webp": {
            "scale": 1.1,
            "offsetX": 21,
            "offsetY": 4
        },
        "/assets/PERSIAN/aqimeinide_orontes.webp": {
            "scale": 1.2,
            "offsetX": 30,
            "offsetY": -21
        },
        "/assets/SPARTANS/lagoniya_dercylidas.webp": {
            "scale": 1.26,
            "offsetX": 30,
            "offsetY": 23
        },
        "/assets/GREECE/boootiya_ismenias.webp": {
            "scale": 1.14,
            "offsetX": 17,
            "offsetY": 15
        },
        "/assets/SPARTANS/lagoniya_peisander.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/SPARTANS/__闲置__SPARTANS_03.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/SPARTANS/lagoniya_lechaeum_shouling.webp": {
            "scale": 0.96,
            "offsetX": 6,
            "offsetY": -29
        },
        "/assets/ATHENIANS/xila_iphicrates.webp": {
            "scale": 1.1,
            "offsetX": 16,
            "offsetY": 6
        },
        "/assets/SPARTANS/lagoniya_gorgopas.webp": {
            "scale": 1,
            "offsetX": 2,
            "offsetY": 3
        },
        "/assets/GREECE/mantinea_shouling.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/SPARTANS/lagoniya_agesipolis_i.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/SPARTANS/lagoniya_phoebidas.webp": {
            "scale": 1.26,
            "offsetX": 23,
            "offsetY": -7
        },
        "/assets/SPARTANS/lagoniya_teleutias.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/GREECE/__闲置__GREECE_15.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/SPARTANS/lagoniya_lysanoridas.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/GREECE/boootiya_pelopidas.webp": {
            "scale": 1.08,
            "offsetX": 21,
            "offsetY": 33
        },
        "/assets/SPARTANS/bfe2_pollis.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/SPARTANS/lagoniya_gorgoleon.webp": {
            "scale": 1.14,
            "offsetX": 7,
            "offsetY": -19
        },
        "/assets/ATHENIANS/xila_timotheus.webp": {
            "scale": 1.12,
            "offsetX": 7,
            "offsetY": -8
        },
        "/assets/VIKINGS/nuowei_hardrada.webp": {
            "scale": 0.94,
            "offsetX": 15,
            "offsetY": 0
        },
        "/assets/DANES/danmai_gen_589.webp": {
            "scale": 0.98,
            "offsetX": 2,
            "offsetY": 10
        },
        "/assets/JIANGNAN/jianwen_gen_662.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/VIETNAMESE/dayu_ho_gen_664.webp": {
            "scale": 1.2,
            "offsetX": 7,
            "offsetY": 7
        },
        "/assets/GREECE/aiaoniya_phocaea_shouling.webp": {
            "scale": 1.22,
            "offsetX": 23,
            "offsetY": -11
        },
        "/assets/MACEDONIAN/antigonid_demetrius.webp": {
            "scale": 1.3,
            "offsetX": 10,
            "offsetY": 0
        },
        "/assets/WEI/bfe_dou_jiande.webp": {
            "scale": 1.03,
            "offsetX": 13,
            "offsetY": 10
        },
        "/assets/CENTRAL/yuwen_xu_gen_443.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/JIANGNAN/sunwu_d_gen_263.webp": {
            "scale": 1.04,
            "offsetX": 2,
            "offsetY": -6
        },
        "/assets/WEI/gaoqi_d_gen_414.webp": {
            "scale": 1.06,
            "offsetX": 8,
            "offsetY": -5
        },
        "/assets/GREECE/plataea_eupompides.webp": {
            "scale": 1.26,
            "offsetX": 13,
            "offsetY": -15
        },
        "/assets/SPARTANS/lagoniya_eurylochus.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_demosthenes.webp": {
            "scale": 1.22,
            "offsetX": 23,
            "offsetY": 5
        },
        "/assets/SPARTANS/lagoniya_epitadas.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ATHENIANS/xila_hippocrates.webp": {
            "scale": 1.12,
            "offsetX": 14,
            "offsetY": -5
        },
        "/assets/SPARTANS/__闲置__SPARTANS_05.webp": {
            "scale": 1.04,
            "offsetX": 6,
            "offsetY": -2
        },
        "/assets/GREECE/epidaurus_shouling.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/GREECE/argos_thrasyllus.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/GREECE/melos_shouling.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/ATHENIANS/xila_cleomedes.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SICILIANS/syracuse_hermocrates.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/PERSIAN/1795090587302-2dab7cac-5a34-485d-a901-8b742d141b55-01a1f3bc-2466-7b23-bca9-9e768c14f29f.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/PERSIAN/__闲置__PERSIAN_06.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/PERSIAN/bfe2_xerxes_i.webp": {
            "scale": 1.04,
            "offsetX": 24,
            "offsetY": 16
        },
        "/assets/PERSIAN/aliya_satibazanishi.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PERSIAN/aqimeinide_boges.webp": {
            "scale": 0.84,
            "offsetX": 5,
            "offsetY": 6
        },
        "/assets/PERSIAN/aqimeinide_kyprothemis.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/PERSIAN/atropatene_gen_114.webp": {
            "scale": 1.17,
            "offsetX": 8,
            "offsetY": 5
        },
        "/assets/PERSIAN/bfe_cb_zand_dynasty_1.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/PERSIAN/golpayegan_yicheng.webp": {
            "scale": 1.13,
            "offsetX": -10,
            "offsetY": -18
        },
        "/assets/PERSIAN/kakuyids_gen_581.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/MACEDONIAN/jiduoluoxiya_xibiertiwusi.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/maikelan_punong.webp": {
            "scale": 1.07,
            "offsetX": -7,
            "offsetY": 3
        },
        "/assets/PERSIAN/midi_gaumata.webp": {
            "scale": 1.21,
            "offsetX": 9,
            "offsetY": -6
        },
        "/assets/PERSIAN/nizari_gen_631.webp": {
            "scale": 1.11,
            "offsetX": 26,
            "offsetY": 1
        },
        "/assets/PERSIAN/tirmidh_musa_gen_473.webp": {
            "scale": 1.17,
            "offsetX": 20,
            "offsetY": 7
        },
        "/assets/PERSIAN/xisi_yakubusafaer.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/PERSIAN/zhalange_baersaientesi.webp": {
            "scale": 1.14,
            "offsetX": 4,
            "offsetY": 25
        },
        "/assets/XIANBEI/yuan_d_gen_638.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/FRANKS/gaolu_gen_642.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BRITONS/yinggelan_gen_641.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/JAPAN/yamato_gen_453.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_75.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/__闲置__PANJUN_04.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/CENTRAL/__闲置__PANJUN_12.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/CENTRAL/__闲置__PANJUN_14.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL/__闲置__PANJUN_18.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__PANJUN_20.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__PANJUN_23.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/__闲置__panjun_24.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MONGOL/xiongnu_gen_204.webp": {
            "scale": 1.36,
            "offsetX": -11,
            "offsetY": 13
        },
        "/assets/SPARTANS/lagoniya_archidamus_iii.webp": {
            "scale": 1.28,
            "offsetX": 25,
            "offsetY": -13
        },
        "/assets/GREECE/arcadia_lycomedes.webp": {
            "scale": 1,
            "offsetX": 13,
            "offsetY": -31
        },
        "/assets/CENTRAL/bfe3_36.webp": {
            "scale": 1.21,
            "offsetX": 34,
            "offsetY": 25
        },
        "/assets/MONGOL/xiongnu_gen_83.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/GREECE/chalkidike_olynthus_shouling.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/__闲置__GREECE_14.webp": {
            "scale": 1.28,
            "offsetX": 10,
            "offsetY": -18
        },
        "/assets/SPARTANS/lagoniya_agesilaus.webp": {
            "scale": 1.28,
            "offsetX": 16,
            "offsetY": 8
        },
        "/assets/MACEDONIAN/maqidun_perdiccas_iii.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/THRACIAN/yili_bardylis.webp": {
            "scale": 1.14,
            "offsetX": 5,
            "offsetY": -9
        },
        "/assets/ATHENIANS/xila_argaeus_ii.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/phokis_feiluomoluosi.webp": {
            "scale": 1.22,
            "offsetX": -8,
            "offsetY": -4
        },
        "/assets/GREECE/methone_shouling.webp": {
            "scale": 1.1,
            "offsetX": 12,
            "offsetY": -12
        },
        "/assets/GREECE/phokis_aonuomakusi.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/GREECE/chalkidike_outikelatesi.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/THRACIAN/yili_pleuratus_i.webp": {
            "scale": 1.18,
            "offsetX": 16,
            "offsetY": -10
        },
        "/assets/THRACIAN/seleisi_kersobleptes.webp": {
            "scale": 1,
            "offsetX": 5,
            "offsetY": -5
        },
        "/assets/GREECE/bfe2_theagenes.webp": {
            "scale": 1.14,
            "offsetX": 8,
            "offsetY": 42
        },
        "/assets/THRACIAN/yili_pleurias.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/ATHENIANS/xila_leosthenes.webp": {
            "scale": 1.09,
            "offsetX": 11,
            "offsetY": 35
        },
        "/assets/MACEDONIAN/maqidun_antipater.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 53
        },
        "/assets/ATHENIANS/xila_antiphilus.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 45
        },
        "/assets/MACEDONIAN/bfe_cb_maqidun_1.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MACEDONIAN/maqidun_craterus.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/GREECE/rhodes_shouling.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MACEDONIAN/bactria_shouling.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MACEDONIAN/__闲置__MACEDONIAN_02.webp": {
            "scale": 1.16,
            "offsetX": 16,
            "offsetY": -12
        },
        "/assets/MACEDONIAN/maqidun_coenus.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/GREECE/chalcis_shouling.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__闲置__PERSIAN_07.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/aqimeinide_aerxitesi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MACEDONIAN/bfe3_19.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/wei_mangmao.webp": {
            "scale": 1.12,
            "offsetX": 10,
            "offsetY": -22
        },
        "/assets/CENTRAL/__闲置__CENTRAL_338.webp": {
            "scale": 1.41,
            "offsetX": 64,
            "offsetY": -16
        },
        "/assets/WEI/shang_weiwuji.webp": {
            "scale": 1.24,
            "offsetX": -26,
            "offsetY": 13
        },
        "/assets/CENTRAL/bfe3_9.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/zhou_xizhouwengong.webp": {
            "scale": 1.05,
            "offsetX": 6,
            "offsetY": -15
        },
        "/assets/CENTRAL/zhou_dongzhoujun.webp": {
            "scale": 1.01,
            "offsetX": 9,
            "offsetY": -41
        },
        "/assets/WEI/zhao_taiyuan_shoujiang.webp": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": -21
        },
        "/assets/MACEDONIAN/塞琉古帝国 · 塞琉古一世.webp": {
            "scale": 1.16,
            "offsetX": -21,
            "offsetY": -21
        },
        "/assets/MACEDONIAN/__闲置__MACEDONIAN_03.webp": {
            "scale": 1.1,
            "offsetX": 8,
            "offsetY": 7
        },
        "/assets/MACEDONIAN/gen_seleucus_i.webp": {
            "scale": 1.18,
            "offsetX": 4,
            "offsetY": -21
        },
        "/assets/WEI/__多余__WEI_02.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEI/baibo_gen_209.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/zhongshan_wangshang.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/__多余__WEI_01.webp": {
            "scale": 1.12,
            "offsetX": 6,
            "offsetY": -6
        },
        "/assets/WEI/zhongshan_simazhou.webp": {
            "scale": 1,
            "offsetX": 7,
            "offsetY": -10
        },
        "/assets/XIANBEI/__多余__XIANBEI_01.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/XIANBEI/linhu_shouling.webp": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": -18
        },
        "/assets/MONGOL/__闲置__MONGOL_47.webp": {
            "scale": 0.95,
            "offsetX": 9,
            "offsetY": 21
        },
        "/assets/WEI/__闲置__WEI_127.webp": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": -33
        },
        "/assets/WEI/zhao_huzhe.webp": {
            "scale": 1.02,
            "offsetX": 13,
            "offsetY": -23
        },
        "/assets/CENTRAL/han_wangan.webp": {
            "scale": 1.15,
            "offsetX": 24,
            "offsetY": -6
        },
        "/assets/WEI/zhao_zhaocong.webp": {
            "scale": 1.22,
            "offsetX": 13,
            "offsetY": -31
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_56.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/XIANBEI/bfe_xiaotalin.webp": {
            "scale": 1.36,
            "offsetX": 34,
            "offsetY": -20
        },
        "/assets/CENTRAL/han_d_gen_15.webp": {
            "scale": 1.37,
            "offsetX": 41,
            "offsetY": 16
        },
        "/assets/TIBET/shaodang_gen_197.webp": {
            "scale": 1.21,
            "offsetX": 29,
            "offsetY": 3
        },
        "/assets/MONGOL/xiongnu_gen_199.webp": {
            "scale": 1.24,
            "offsetX": 32,
            "offsetY": -6
        },
        "/assets/ROMA/luoma_gongheguo_shouling.webp": {
            "scale": 1.24,
            "offsetX": 7,
            "offsetY": -26
        },
        "/assets/SPANISH/arevaci_shouling.webp": {
            "scale": 1.24,
            "offsetX": 9,
            "offsetY": -15
        },
        "/assets/CENTRAL/song_gen_604.webp": {
            "scale": 1.23,
            "offsetX": 37,
            "offsetY": 13
        },
        "/assets/BYZANTINE/baizanting_gen_594.webp": {
            "scale": 1.28,
            "offsetX": 27,
            "offsetY": 0
        },
        "/assets/MONGOL/dongdao_zongwang_gen_639.webp": {
            "scale": 1.1,
            "offsetX": 27,
            "offsetY": 7
        },
        "/assets/WEI/lulong_gen_538.webp": {
            "scale": 1.36,
            "offsetX": 46,
            "offsetY": 24
        },
        "/assets/WEI/yichang_gen_539.webp": {
            "scale": 1.38,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/WEI/liuzhen_gen_409.webp": {
            "scale": 1.22,
            "offsetX": 25,
            "offsetY": 6
        },
        "/assets/CENTRAL/tang_gen_496.webp": {
            "scale": 1.31,
            "offsetX": 40,
            "offsetY": -1
        },
        "/assets/WEI/tianxiong_gen_497.webp": {
            "scale": 1.28,
            "offsetX": 40,
            "offsetY": -6
        },
        "/assets/WEI/bfe_cb_gongsun_d_1.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/ORIE/hatra_gen_293.webp": {
            "scale": 1.04,
            "offsetX": 18,
            "offsetY": 5
        },
        "/assets/WEI/caowei_shouling.webp": {
            "scale": 1.2,
            "offsetX": 5,
            "offsetY": -2
        },
        "/assets/KOREA/gaogouli_gen_284.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/GERMANIC/ruishi_gen_682.webp": {
            "scale": 1.28,
            "offsetX": 13,
            "offsetY": 23
        },
        "/assets/BURGUNDIANS/bogendigongguo_gen_683.webp": {
            "scale": 1.12,
            "offsetX": 11,
            "offsetY": -2
        },
        "/assets/GERMANIC/ruishi_gen_684.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/MONGOL/menggu_d_gen_625.webp": {
            "scale": 1.24,
            "offsetX": 29,
            "offsetY": 8
        },
        "/assets/CENTRAL/song_gen_626.webp": {
            "scale": 1.35,
            "offsetX": 2,
            "offsetY": -6
        },
        "/assets/GERMANIC/bfe_arminius.webp": {
            "scale": 1.08,
            "offsetX": 11,
            "offsetY": -20
        },
        "/assets/ROMA/luoma_diguo_gen_127.webp": {
            "scale": 1.06,
            "offsetX": 14,
            "offsetY": -18
        },
        "/assets/CENTRAL/dixiang_shouling.webp": {
            "scale": 1.19,
            "offsetX": 6,
            "offsetY": -8
        },
        "/assets/GREECE/aqimeinide_cyrus_younger.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GREECE/__闲置__GREECE_10.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREECE/gen_epaminondas.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/CENTRAL/qin_jiu.webp": {
            "scale": 1.11,
            "offsetX": 4,
            "offsetY": 12
        },
        "/assets/CENTRAL/qin_lvbuwei.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/qin_mengao.webp": {
            "scale": 1.03,
            "offsetX": 10,
            "offsetY": 18
        },
        "/assets/CENTRAL/__闲置__CENTRAL_96.webp": {
            "scale": 1.29,
            "offsetX": 3,
            "offsetY": 3
        },
        "/assets/CENTRAL/qin_teng.webp": {
            "scale": 1.13,
            "offsetX": 5,
            "offsetY": 24
        },
        "/assets/CENTRAL/qin_wangben.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEI/yan_wangxi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/CENTRAL/qi_wangjian.webp": {
            "scale": 0.93,
            "offsetX": 10,
            "offsetY": -11
        },
        "/assets/MONGOL/bfe_touman.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/HUGUANG/xiou_qushuai.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/HUGUANG/__多余__HUGUANG_01.webp": {
            "scale": 1.1,
            "offsetX": 10,
            "offsetY": 17
        },
        "/assets/HUGUANG/chuguo_fuchu.webp": {
            "scale": 1.12,
            "offsetX": 10,
            "offsetY": 27
        },
        "/assets/HUGUANG/__多余__HUGUANG_02.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HUGUANG/chuguo_qingxiangwang.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HUGUANG/__闲置__HUGUANG_02.webp": {
            "scale": 1.32,
            "offsetX": 17,
            "offsetY": -17
        },
        "/assets/HUGUANG/cen_d_cenyunhan.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/HUGUANG/chuguo_doubobi.webp": {
            "scale": 1.07,
            "offsetX": 13,
            "offsetY": 6
        },
        "/assets/HUGUANG/chuguo_pandang.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/HUGUANG/desheng_liutong.webp": {
            "scale": 1.24,
            "offsetX": 5,
            "offsetY": -15
        },
        "/assets/MONGOL/yuan_d_hudu.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MONGOL/yuan_d_xindu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/MONGOL/jinzhang_baidaer.webp": {
            "scale": 1.42,
            "offsetX": 47,
            "offsetY": 26
        },
        "/assets/MONGOL/menggu_d_salita.webp": {
            "scale": 1.18,
            "offsetX": 15,
            "offsetY": -3
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_20.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CUMAN/__闲置__CENTRAL_ASIA_72.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/CUMAN/__闲置__CENTRAL_ASIA_83.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CUMAN/__闲置__STEPPE_48.webp": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/CUMAN/__闲置__STEPPE_49.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CUMAN/__闲置__STEPPE_63.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CUMAN/__闲置__STEPPE_64.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEI/__闲置__WEI_25.webp": {
            "scale": 1,
            "offsetX": 16,
            "offsetY": -23
        },
        "/assets/WEI/yan_taizidan.webp": {
            "scale": 1.1,
            "offsetX": -3,
            "offsetY": 12
        },
        "/assets/ATHENIANS/xila_xanthippus.webp": {
            "scale": 1.09,
            "offsetX": -17,
            "offsetY": 38
        },
        "/assets/BURMESE/pagan_narathihapate.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/qin_weisili.webp": {
            "scale": 1.31,
            "offsetX": 29,
            "offsetY": 36
        },
        "/assets/KOREA/goryeo_piaoxi.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/ROMA/luoma_gongheguo_marcius.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL/qin_renxiao.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/zhao_pangnuan.webp": {
            "scale": 1.03,
            "offsetX": 7,
            "offsetY": -16
        },
        "/assets/ATHENIANS/bfe_cb_xila_1.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ATHENIANS/__闲置__ATHENIANS_02.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_anaxicrates.webp": {
            "scale": 1.09,
            "offsetX": -14,
            "offsetY": 26
        },
        "/assets/ATHENIANS/xila_callimachus.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/SPARTANS/lagoniya_pausanias.webp": {
            "scale": 1.14,
            "offsetX": 20,
            "offsetY": -42
        },
        "/assets/THRACIAN/__闲置__THRACIAN_02.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/THRACIAN/paeonia_shouling.webp": {
            "scale": 1,
            "offsetX": -10,
            "offsetY": 13
        },
        "/assets/SICILIANS/gen_bohemond.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/WEI/__闲置__WEI_26.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/WEI/liguo_zhaoshe.webp": {
            "scale": 1.08,
            "offsetX": -12,
            "offsetY": -4
        },
        "/assets/WEI/__闲置__WEI_27.webp": {
            "scale": 1.16,
            "offsetX": 9,
            "offsetY": -22
        },
        "/assets/WEI/zhao_zhaokuo.webp": {
            "scale": 1,
            "offsetX": -3,
            "offsetY": -23
        },
        "/assets/WEI/__闲置__WEI_28.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/CENTRAL/wuzhou_limu.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/WEI/__闲置__WEI_29.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/qin_hengyi.webp": {
            "scale": 1.07,
            "offsetX": 23,
            "offsetY": 6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_355.webp": {
            "scale": 1.07,
            "offsetX": 15,
            "offsetY": 4
        },
        "/assets/CENTRAL/gen_li_xin.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/wazhai_zhanghan.webp": {
            "scale": 1.03,
            "offsetX": 8,
            "offsetY": 27
        },
        "/assets/WEI/__闲置__WEI_30.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEI/wei_yuanyi_shoujiang.webp": {
            "scale": 1.56,
            "offsetX": -24,
            "offsetY": 21
        },
        "/assets/BYZANTINE/belli_shouling.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL/han_d_liubang.webp": {
            "scale": 1.11,
            "offsetX": -1,
            "offsetY": 27
        },
        "/assets/CENTRAL/xianyu_hanxin.webp": {
            "scale": 1.07,
            "offsetX": -16,
            "offsetY": 25
        },
        "/assets/WEI/bfe3_18.webp": {
            "scale": 1.16,
            "offsetX": 6,
            "offsetY": 8
        },
        "/assets/MONGOL/xiongnu_gen_42.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/WEI/zhao_han_gen_43.webp": {
            "scale": 1,
            "offsetX": 15,
            "offsetY": -30
        },
        "/assets/WEI/dai_chenxi_gen_44.webp": {
            "scale": 1.16,
            "offsetX": 5,
            "offsetY": -7
        },
        "/assets/WEI/yan_luwan_gen_50.webp": {
            "scale": 1.1,
            "offsetX": 23,
            "offsetY": -4
        },
        "/assets/HUGUANG/__闲置__HUGUANG_03.webp": {
            "scale": 0.88,
            "offsetX": 15,
            "offsetY": -13
        },
        "/assets/WEI/chuguo_longju.webp": {
            "scale": 1.2,
            "offsetX": -29,
            "offsetY": -5
        },
        "/assets/ROMA/luoma_gongheguo_gen_51.webp": {
            "scale": 1.06,
            "offsetX": 1,
            "offsetY": -24
        },
        "/assets/ROMA/__闲置__ROMA_03.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/ROMA/__闲置__ROMA_04.webp": {
            "scale": 1.04,
            "offsetX": 19,
            "offsetY": 0
        },
        "/assets/ROMA/__闲置__ROMA_05.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/ROMA/__闲置__ROMA_06.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/ROMA/1796274881828-cbae02d6-8c50-4896-b00b-3f030250ad77-01a23a52-ebe3-7fc0-b7b7-c1785130d869.webp": {
            "scale": 1.1,
            "offsetX": -7,
            "offsetY": 18
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_5.webp": {
            "scale": 1.1,
            "offsetX": -7,
            "offsetY": 18
        },
        "/assets/ROMA/aijidiusi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ROMA/__多余__ROMA_03.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/ROMA/__多余__ROMA_04.webp": {
            "scale": 1.1,
            "offsetX": -3,
            "offsetY": 13
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_8.webp": {
            "scale": 1.1,
            "offsetX": -3,
            "offsetY": 13
        },
        "/assets/ROMA/__多余__ROMA_05.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_7.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ROMA/__多余__ROMA_07.webp": {
            "scale": 0.95,
            "offsetX": 13,
            "offsetY": 18
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_6.webp": {
            "scale": 0.95,
            "offsetX": 13,
            "offsetY": 18
        },
        "/assets/ROMA/__多余__ROMA_06.webp": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -10
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_9.webp": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -10
        },
        "/assets/ROMA/__多余__ROMA_01.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_3.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ROMA/__多余__ROMA_02.webp": {
            "scale": 1.08,
            "offsetX": -9,
            "offsetY": -29
        },
        "/assets/ROMA/__多余__ROMA_08.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_4.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/BERBER/__闲置__BERBER_02.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/ROMA/luoma_gongheguo_gen_1.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/FRANKS/jialatai_gen_57.webp": {
            "scale": 0.98,
            "offsetX": 1,
            "offsetY": 16
        },
        "/assets/MONGOL/xiongnu_yizhixie.webp": {
            "scale": 0.98,
            "offsetX": -7,
            "offsetY": -13
        },
        "/assets/HUGUANG/nanyue_gen_76.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/han_lubode.webp": {
            "scale": 1.02,
            "offsetX": 8,
            "offsetY": 21
        },
        "/assets/CENTRAL/__多余__CENTRAL_06.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/CENTRAL/xiyuduhu_banchao.webp": {
            "scale": 1.09,
            "offsetX": 1,
            "offsetY": 21
        },
        "/assets/CENTRAL/__多余__CENTRAL_04.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/li_lx_d_liguang.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/__多余__CENTRAL_05.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL/__闲置__CENTRAL_109.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/__闲置__CENTRAL_110.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/li_s_mayuan.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/FRANKS/gaolu_conqueror.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JIANGNAN/dongjin_gen_355.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/XIANBEI/liao_d_gen_546.webp": {
            "scale": 1.28,
            "offsetX": 11,
            "offsetY": -3
        },
        "/assets/XIANBEI/hou_tang_gen_545.webp": {
            "scale": 1.3,
            "offsetX": 8,
            "offsetY": 15
        },
        "/assets/WEI/tuoba_gen_411.webp": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": -37
        },
        "/assets/WEI/han_zhao_liuyao.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": -66
        },
        "/assets/HUNS/alans_gen_401.webp": {
            "scale": 1.26,
            "offsetX": 9,
            "offsetY": 4
        },
        "/assets/ROMA/ricimer_jun_gen_398.webp": {
            "scale": 1.38,
            "offsetX": -35,
            "offsetY": 2
        },
        "/assets/CENTRAL/caowei_gen_261.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/WEI/caowei_gen_261.webp": {
            "scale": 1.4,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/zubu_shouling.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEI/__闲置__WEI_35.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/caowei_gen_18.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/TIBET/tubo_gen_466.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/CENTRAL/wuzhou_d_gen_26.webp": {
            "scale": 1.13,
            "offsetX": 1,
            "offsetY": 17
        },
        "/assets/WEI/__闲置__WEI_36.webp": {
            "scale": 1.25,
            "offsetX": -9,
            "offsetY": 2
        },
        "/assets/CENTRAL/caowei_gen_254.webp": {
            "scale": 0.99,
            "offsetX": 5,
            "offsetY": -12
        },
        "/assets/WEI/__闲置__WEI_38.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEI/bfe_cb_zhao_3.webp": {
            "scale": 1.08,
            "offsetX": 2,
            "offsetY": -10
        },
        "/assets/BASHU/__多余__BASHU_01.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/BASHU/shu_gen_255.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/LATIN/kelite_gen_677.webp": {
            "scale": 1.08,
            "offsetX": 8,
            "offsetY": -2
        },
        "/assets/CENTRAL/__闲置__CENTRAL_112.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/chengdu_ying_gen_330.webp": {
            "scale": 1.31,
            "offsetX": 15,
            "offsetY": 20
        },
        "/assets/JIANGNAN/__多余__JIANGNAN_02.webp": {
            "scale": 1.16,
            "offsetX": 18,
            "offsetY": 17
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_41.webp": {
            "scale": 1.15,
            "offsetX": 4,
            "offsetY": -2
        },
        "/assets/JIANGNAN/dongjin_simachi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/JIANGNAN/dongjin_gen_310.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JIANGNAN/__多余__JIANGNAN_03.webp": {
            "scale": 1.17,
            "offsetX": 20,
            "offsetY": 13
        },
        "/assets/JIANGNAN/bfe_cb_dongjin_4.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JIANGNAN/__多余__JIANGNAN_04.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JIANGNAN/dongjin_gen_325.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/JIANGNAN/__多余__JIANGNAN_05.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/JIANGNAN/hejian_yong_gen_333.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/JIANGNAN/__多余__JIANGNAN_06.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/JIANGNAN/bfe_cb_dongjin_2.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/MONGOL/xiongnu_gen_180.webp": {
            "scale": 1.2,
            "offsetX": 5,
            "offsetY": -8
        },
        "/assets/CENTRAL/han_d_gen_179.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MONGOL/xiongnu_gen_183.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/han_d_gen_181.webp": {
            "scale": 1.17,
            "offsetX": 10,
            "offsetY": 3
        },
        "/assets/MONGOL/nan_xiongnu_gen_184.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/WESTERN/chagatai_gen_190.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/CENTRAL/han_d_suoban.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/MONGOL/xiongnu_gen_192.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/WEI/yiwu_jun_gen_547.webp": {
            "scale": 1.26,
            "offsetX": 24,
            "offsetY": 12
        },
        "/assets/JIANGNAN/dongjin_gen_371.webp": {
            "scale": 1.26,
            "offsetX": -36,
            "offsetY": -62
        },
        "/assets/BASHU/qiaoshu_gen_372.webp": {
            "scale": 1.18,
            "offsetX": 8,
            "offsetY": -9
        },
        "/assets/XIANBEI/__闲置__XIANBEI_06.webp": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -5
        },
        "/assets/WEI/xiangzhou_jun_gen_417.webp": {
            "scale": 1,
            "offsetX": 21,
            "offsetY": -2
        },
        "/assets/WEI/shanrong_lanyu.webp": {
            "scale": 1.12,
            "offsetX": 4,
            "offsetY": -17
        },
        "/assets/WEI/hou_jin_gen_551.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/FRANKS/yelusalengwg_amalric.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/THRACIAN/seleisi_shouling.webp": {
            "scale": 1.2,
            "offsetX": 15,
            "offsetY": -13
        },
        "/assets/ROMA/luoma_gongheguo_gen_59.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/ROMA/luoma_gongheguo_gen_60.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/MALAY/manzheboyi_jayanegara.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/MALAY/manzheboyi_mpu_nala.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/ROMA/pompeians_gen_100.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/PERSIAN/aqimeinide_gobryas.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/xibanya_gonzalo.webp": {
            "scale": 0.88,
            "offsetX": 12,
            "offsetY": -17
        },
        "/assets/HUGUANG/chuguo_qujian.webp": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -5
        },
        "/assets/SPANISH/xibanya_aerwa.webp": {
            "scale": 1.06,
            "offsetX": 6,
            "offsetY": -23
        },
        "/assets/ORIE/ayoubu_gen_629.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/ORIE/ayoubu_gen_619.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/ORIE/ayoubu_lulu.webp": {
            "scale": 1.02,
            "offsetX": 13,
            "offsetY": -5
        },
        "/assets/PORTUGUESE/putaoya_nuowayisi.webp": {
            "scale": 1.04,
            "offsetX": 18,
            "offsetY": -10
        },
        "/assets/SLAVIC/eluosi_diguo_bieketuofu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/PORTUGUESE/putaoya_duarte_coelho.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/TUPI/__闲置__TUPI_02.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/TUPI/__闲置__TUPI_03.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/FRANKS/falanji_gen_535.webp": {
            "scale": 1.08,
            "offsetX": 1,
            "offsetY": 18
        },
        "/assets/MAPUCHE/__闲置__MAPUCHE_01.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/WESTERN/yuchi_xiumoba.webp": {
            "scale": 1.22,
            "offsetX": 1,
            "offsetY": -15
        },
        "/assets/GURJARAS/gurjara_mahendrapala_i.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/GURJARAS/gurjara_nagabhata_ii.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/bfe_cb_qi_1.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/KOREA/gaogouli_gen_437.webp": {
            "scale": 1.11,
            "offsetX": 2,
            "offsetY": -5
        },
        "/assets/CENTRAL/jiangqi_tianbu.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/KOREA/gaogouli_gen_287.webp": {
            "scale": 1.13,
            "offsetX": 3,
            "offsetY": 11
        },
        "/assets/CENTRAL/bfe2_qi_qinggong.webp": {
            "scale": 1.29,
            "offsetX": 17,
            "offsetY": 5
        },
        "/assets/KOREA/gaogouli_liuli.webp": {
            "scale": 1.05,
            "offsetX": 9,
            "offsetY": -28
        },
        "/assets/BOHEMIANS/hussites_capek.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/INDIA/sengjialuo_valagamba.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BOHEMIANS/hussites_zelivsky.webp": {
            "scale": 1.16,
            "offsetX": 13,
            "offsetY": 4
        },
        "/assets/BOHEMIANS/hussites_gen_38.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/INDIA/boluo_vijaya.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BOHEMIANS/hussites_hynek_krusina.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/INDIA/sengjialuo_sena_i.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/AMERICA/aztec_ahuitzotl.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/AMERICA/aztec_gen_740.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/AMERICA/aztec_itzcoatl.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -47
        },
        "/assets/BYZANTINE/baizanting_likaliao.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/GEORGIANS/gelujiya_giorgi_iv.webp": {
            "scale": 1.18,
            "offsetX": 1,
            "offsetY": 10
        },
        "/assets/BYZANTINE/bfe_narses.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BYZANTINE/bfe_alexios_branas.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/GEORGIANS/gelujiya_zakare.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/GEORGIANS/gelujiya_ivane.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/BENGALIS/boluo_mahipala_ii.webp": {
            "scale": 1.2,
            "offsetX": 4,
            "offsetY": 1
        },
        "/assets/BENGALIS/boluo_gopala.webp": {
            "scale": 1.2,
            "offsetX": -2,
            "offsetY": -8
        },
        "/assets/GREECE/boootiya_pammenes.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/蜀汉｜陈式.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/BASHU/shu_gen_271.webp": {
            "scale": 1.16,
            "offsetX": 13,
            "offsetY": 2
        },
        "/assets/BASHU/蜀汉｜法正.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/BASHU/蜀汉｜张南.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/shu_gen_260.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/蜀汉｜魏延.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BASHU/shu_gen_273.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/VARANGIANS/xiadunhe_siweiyatuosilafu.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/DANES/danmai_gen_534.webp": {
            "scale": 1.04,
            "offsetX": 9,
            "offsetY": 8
        },
        "/assets/DANES/danmai_gen_536.webp": {
            "scale": 1.04,
            "offsetX": 20,
            "offsetY": 10
        },
        "/assets/DANES/danmai_gen_531.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/INCA/inca_apocamac.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/MUGHAL/feierganna_qutlugh.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_123.webp": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": -10
        },
        "/assets/CENTRAL_ASIA/zhaowu_timuermieli.webp": {
            "scale": 1.05,
            "offsetX": 15,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/huarazim_jalal.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ETHIOPIANS/ethiopia_lebnadengel.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ETHIOPIANS/ethiopia_iyasu_i.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ETHIOPIANS/ethiopia_eleni.webp": {
            "scale": 1,
            "offsetX": 4,
            "offsetY": -8
        },
        "/assets/ETHIOPIANS/ethiopia_yekuno.webp": {
            "scale": 0.96,
            "offsetX": 13,
            "offsetY": -28
        },
        "/assets/MACEDONIAN/bfe_andragoras.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/MACEDONIAN/sailiugu_gen_72.webp": {
            "scale": 1.2,
            "offsetX": 1,
            "offsetY": 27
        },
        "/assets/GOTHS/donggete_berig.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/BRITONS/yinggelan_angjier.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/GOTHS/goths_migration_gen_21.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/GOTHS/goths_migration_gen_297.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GOTHS/gen_ataulf.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/MONGOL/__闲置__MONGOL_51.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/THRACIAN/seleisi_rhoemetalces_ii.webp": {
            "scale": 1.28,
            "offsetX": -9,
            "offsetY": -11
        },
        "/assets/ARMENIANS/cilicia_armenia_kostandin_i.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/THRACIAN/seleisi_gen_62.webp": {
            "scale": 0.92,
            "offsetX": 5,
            "offsetY": 18
        },
        "/assets/ARMENIANS/cilicia_armenia_thoros_i.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/POLES/bolan_gen_135.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/BURMESE/dongxu_mingyi_nyo.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/MAYANS/maya_chak_tok_ichaak.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/MAYANS/maya_kan_bahlam_ii.webp": {
            "scale": 1.2,
            "offsetX": -12,
            "offsetY": -45
        },
        "/assets/GERMANIC/voc_coen.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/PURU/xike_tej_singh.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/VIKINGS/nuowei_ulf.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/TURKS/osman_gen_674.webp": {
            "scale": 1.1,
            "offsetX": 21,
            "offsetY": 22
        },
        "/assets/TURKS/osman_gen_722.webp": {
            "scale": 1.06,
            "offsetX": 6,
            "offsetY": 16
        },
        "/assets/KHMER/chenla_udayaditya.webp": {
            "scale": 1.02,
            "offsetX": 7,
            "offsetY": -56
        },
        "/assets/KHMER/chenla_jayaviravarman.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/NORTHEAST/dajin_gen_612.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/AFRICA/manding_sakura.webp": {
            "scale": 1.22,
            "offsetX": 51,
            "offsetY": 51
        },
        "/assets/VIETNAMESE/yuenan_letrien.webp": {
            "scale": 1,
            "offsetX": 14,
            "offsetY": -17
        },
        "/assets/AFRICA/manding_musa.webp": {
            "scale": 0.96,
            "offsetX": 6,
            "offsetY": -4
        },
        "/assets/AFRICA/manding_mahmud_iv.webp": {
            "scale": 1.2,
            "offsetX": 60,
            "offsetY": 47
        },
        "/assets/AFRICA/manding_mahmud_iii.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/VIETNAMESE/yuenan_lelai.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/SPANISH/xibanya_gen_711.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/ROMA/pompeians_gen_91.webp": {
            "scale": 1.04,
            "offsetX": 2,
            "offsetY": -32
        },
        "/assets/SPANISH/taino_beilasikesi.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ROMA/pompeians_gen_99.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/ROMA/pompeians_gen_96.webp": {
            "scale": 1.16,
            "offsetX": 10,
            "offsetY": 15
        },
        "/assets/ROMA/pompeians_gen_90.webp": {
            "scale": 1.04,
            "offsetX": 4,
            "offsetY": -18
        },
        "/assets/SLAVIC/bashekeer_naji_v2.webp": {
            "scale": 1.24,
            "offsetX": 4,
            "offsetY": 31
        },
        "/assets/HEXI/__闲置__HEXI_25.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/TUPI/tamoyue_pindobucu.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/TUPI/tamoyue_paranapucu.webp": {
            "scale": 1.04,
            "offsetX": 2,
            "offsetY": -11
        },
        "/assets/GURJARAS/gurjara_rajyapala.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JIANGNAN/dongjin_gen_314.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/JIANGNAN/dongjin_gen_308.webp": {
            "scale": 1.09,
            "offsetX": 14,
            "offsetY": -17
        },
        "/assets/JIANGNAN/dongjin_gen_335.webp": {
            "scale": 0.94,
            "offsetX": 8,
            "offsetY": -10
        },
        "/assets/VIKINGS/nuowei_einar.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/AFRICA/bfe_dinga_cisse.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/ROMA/luoma_gongheguo_gen_118.webp": {
            "scale": 1,
            "offsetX": 17,
            "offsetY": -29
        },
        "/assets/AFRICA/jienei_keyikongboluo.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/KOREA/gaogouli_gen_454.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/TURKS/gen_bayezid_i.webp": {
            "scale": 1.06,
            "offsetX": 8,
            "offsetY": -10
        },
        "/assets/CENTRAL/__闲置__CENTRAL_155.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/__闲置__CENTRAL_156.webp": {
            "scale": 1.13,
            "offsetX": 16,
            "offsetY": 6
        },
        "/assets/CENTRAL/__多余__CENTRAL_01.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/BYZANTINE/baizanting_gen_514.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BYZANTINE/baizanting_gen_591.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/BYZANTINE/baizanting_romanosi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/BRITONS/yinggelan_gen_650.webp": {
            "scale": 1.14,
            "offsetX": 11,
            "offsetY": 5
        },
        "/assets/VARANGIANS/bfe_mstislav_kiev.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/VARANGIANS/bfe_gleb_beloozero.webp": {
            "scale": 0.96,
            "offsetX": 9,
            "offsetY": -7
        },
        "/assets/VARANGIANS/luosi_yury.webp": {
            "scale": 1.26,
            "offsetX": 46,
            "offsetY": -9
        },
        "/assets/BRITONS/yinggelan_gen_645.webp": {
            "scale": 1.24,
            "offsetX": 6,
            "offsetY": 5
        },
        "/assets/JIANGNAN/wu_fuchai.webp": {
            "scale": 1.06,
            "offsetX": 3,
            "offsetY": 8
        },
        "/assets/SASANIAN/ansxi_gen_113.webp": {
            "scale": 1.16,
            "offsetX": 14,
            "offsetY": 11
        },
        "/assets/SASANIAN/ansxi_gen_167.webp": {
            "scale": 1.42,
            "offsetX": 12,
            "offsetY": 0
        },
        "/assets/JIANGNAN/wu_xucheng.webp": {
            "scale": 1.2,
            "offsetX": 13,
            "offsetY": -5
        },
        "/assets/SASANIAN/ansxi_gen_106.webp": {
            "scale": 1.28,
            "offsetX": 5,
            "offsetY": 9
        },
        "/assets/JIANGNAN/qing_shi_qingfeng.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/GERMANIC/habusibao_gen_694.webp": {
            "scale": 0.9,
            "offsetX": 19,
            "offsetY": 9
        },
        "/assets/GERMANIC/habusibao_gen_690.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/MUGHAL/mowoer_ramsingh.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JAPAN/gen_ishida_mitsunari.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CUMAN/gesake_bulawen.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/JAPAN/__多余__JAPAN_02.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/JAPAN/__闲置__JAPAN_39.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/JAPAN/toyotomi_gen_706.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/LATIN/kelite_gen_678.webp": {
            "scale": 1.18,
            "offsetX": 13,
            "offsetY": -9
        },
        "/assets/MAGYAR/bfe_kinizsi.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/MONGOL/bfe3_48.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/BRITONS/yinggelan_gen_644.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/qin_gongsunyan.webp": {
            "scale": 1.17,
            "offsetX": -7,
            "offsetY": -5
        },
        "/assets/ARMENIANS/__多余__ARMENIANS_02.webp": {
            "scale": 1.13,
            "offsetX": 16,
            "offsetY": 24
        },
        "/assets/ARMENIANS/__闲置__ARMENIANS_01.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/ARMENIANS/wulaertu_mleh.webp": {
            "scale": 1.13,
            "offsetX": 48,
            "offsetY": 24
        },
        "/assets/ARMENIANS/__多余__ARMENIANS_01.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/ARMENIANS/__闲置__ARMENIANS_02.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/ARMENIANS/wulaertu_stephan.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BERBER/buni_gen_70.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/BERBER/buni_hanno.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/BERBER/__闲置__BERBER_03.webp": {
            "scale": 1.06,
            "offsetX": 16,
            "offsetY": 0
        },
        "/assets/BURGUNDIANS/bogendi_jacqueline.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/JAPAN/bfe_xu_hai.webp": {
            "scale": 1.04,
            "offsetX": -9,
            "offsetY": 27
        },
        "/assets/PORTUGUESE/putaoya_suosa.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/KHMER/chenla_bhavavarman.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/WEI/__多余__WEI_04.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/WEI/yuan_shao_gen_241.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/WEI/__多余__WEI_03.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/WEI/bfe3_71.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/WEI/yuan_shao_gen_242.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/WEI/__闲置__WEI_54.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WEI/yuan_shao_gen_233.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/HEXI/__多余__HEXI_01.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/HEXI/xiliangjun_gen_224.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/HEXI/__多余__HEXI_03.webp": {
            "scale": 1.28,
            "offsetX": 21,
            "offsetY": -3
        },
        "/assets/HEXI/__闲置__HEXI_29.webp": {
            "scale": 1.29,
            "offsetX": 29,
            "offsetY": -1
        },
        "/assets/HEXI/xiliangjun_gen_225.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/HEXI/__多余__HEXI_04.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HEXI/__闲置__HEXI_30.webp": {
            "scale": 1.09,
            "offsetX": 14,
            "offsetY": -31
        },
        "/assets/HEXI/xiliangjun_gen_221.webp": {
            "scale": 1.16,
            "offsetX": 30,
            "offsetY": 10
        },
        "/assets/HEXI/__闲置__HEXI_31.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BERBER/gen_hannibal.webp": {
            "scale": 1.04,
            "offsetX": -20,
            "offsetY": -1
        },
        "/assets/HEXI/xiliangjun_gen_220.webp": {
            "scale": 1.01,
            "offsetX": 1,
            "offsetY": -3
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_49.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/JIANGNAN/yidou_luxun.webp": {
            "scale": 1.24,
            "offsetX": 21,
            "offsetY": 37
        },
        "/assets/JIANGNAN/sunwu_d_gen_244.webp": {
            "scale": 1.23,
            "offsetX": 53,
            "offsetY": 11
        },
        "/assets/JIANGNAN/sunwu_d_gen_256.webp": {
            "scale": 1.12,
            "offsetX": -2,
            "offsetY": 0
        },
        "/assets/JIANGNAN/bfe_cb_sunwu_d_1.webp": {
            "scale": 1.2,
            "offsetX": 12,
            "offsetY": 28
        },
        "/assets/XIANBEI/xianbei_gen_208.webp": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": 0
        },
        "/assets/XIANBEI/__多余__XIANBEI_02.webp": {
            "scale": 1.16,
            "offsetX": 2,
            "offsetY": -5
        },
        "/assets/XIANBEI/xianbei_gen_345.webp": {
            "scale": 1.16,
            "offsetX": 2,
            "offsetY": -5
        },
        "/assets/XIANBEI/__多余__XIANBEI_03.webp": {
            "scale": 1.02,
            "offsetX": 5,
            "offsetY": 37
        },
        "/assets/XIANBEI/xianbei_gen_307.webp": {
            "scale": 1.1,
            "offsetX": 3,
            "offsetY": 37
        },
        "/assets/XIANBEI/__多余__XIANBEI_04.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/XIANBEI/__闲置__XIANBEI_23.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/XIANBEI/tufa_d_tufanutan.webp": {
            "scale": 1.04,
            "offsetX": 29,
            "offsetY": 39
        },
        "/assets/XIANBEI/__多余__XIANBEI_05.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 40
        },
        "/assets/XIANBEI/bfe_cb_tufa_d_1.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 40
        },
        "/assets/XIANBEI/dada_ming_gen_132.webp": {
            "scale": 1.23,
            "offsetX": 18,
            "offsetY": 5
        },
        "/assets/XIANBEI/__闲置__XIANBEI_29.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/XIANBEI/__闲置__XIANBEI_30.webp": {
            "scale": 1.07,
            "offsetX": 1,
            "offsetY": 18
        },
        "/assets/ROMA/luoma_diguo_gen_123.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/NORTHEAST/dajin_gen_607.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/SPANISH/kasidiliya_afangsuoba.webp": {
            "scale": 1.12,
            "offsetX": 6,
            "offsetY": 0
        },
        "/assets/HUNS/xiongren_octar.webp": {
            "scale": 1.3,
            "offsetX": 7,
            "offsetY": 2
        },
        "/assets/HUNS/xiongren_bleda.webp": {
            "scale": 1.04,
            "offsetX": 4,
            "offsetY": 9
        },
        "/assets/PURU/xike_lal_singh.webp": {
            "scale": 1.16,
            "offsetX": 5,
            "offsetY": -9
        },
        "/assets/VIKINGS/ruidian_si_gen_716.webp": {
            "scale": 1.14,
            "offsetX": 15,
            "offsetY": -4
        },
        "/assets/SAXONS/wende_gen_27.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BULGARIANS/baojialiya_gen_515.webp": {
            "scale": 1.22,
            "offsetX": 1,
            "offsetY": 7
        },
        "/assets/TUPI/tamoyue_guaixara.webp": {
            "scale": 1.08,
            "offsetX": -2,
            "offsetY": -37
        },
        "/assets/BULGARIANS/bfe_peter_delyan.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/TUPI/tamoyue_gen_742.webp": {
            "scale": 1.2,
            "offsetX": -12,
            "offsetY": -38
        },
        "/assets/GERMANIC/habusibao_gen_41.webp": {
            "scale": 1.08,
            "offsetX": 12,
            "offsetY": -1
        },
        "/assets/BENGALIS/boluo_ramapala.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/POLES/bolan_gen_724.webp": {
            "scale": 1.1,
            "offsetX": 10,
            "offsetY": -7
        },
        "/assets/POLES/bolan_gen_138.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUISCA/muisca_tisquesusa.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/ORIE/paermila_gen_301.webp": {
            "scale": 1.22,
            "offsetX": 15,
            "offsetY": 14
        },
        "/assets/ORIE/paermila_gen_296.webp": {
            "scale": 1.16,
            "offsetX": 19,
            "offsetY": 2
        },
        "/assets/ORIE/paermila_gen_302.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/ORIE/paermila_gen_303.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/LATIN/kelite_gen_513.webp": {
            "scale": 1.12,
            "offsetX": 1,
            "offsetY": -8
        },
        "/assets/MALAY/manzheboyi_gitarja.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/BASHU/__多余__BASHU_02.webp": {
            "scale": 1.08,
            "offsetX": -2,
            "offsetY": 28
        },
        "/assets/BASHU/yangzhou_wangping.webp": {
            "scale": 1.14,
            "offsetX": 20,
            "offsetY": 26
        },
        "/assets/BASHU/shu_gen_252.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 35
        },
        "/assets/JAPAN/__闲置__JAPAN_41.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL/haikou_gen_698.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MAPUCHE/mapuche_caupolican.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PORTUGUESE/putaoya_afangsuo.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ROMA/luoma_diguo_gen_304.webp": {
            "scale": 1.22,
            "offsetX": 25,
            "offsetY": -8
        },
        "/assets/ROMA/luoma_diguo_gen_12.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/ROMA/luoma_diguo_gen_353.webp": {
            "scale": 1.06,
            "offsetX": 12,
            "offsetY": -8
        },
        "/assets/NORTHEAST/dajin_gen_602.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/VIKINGS/ruidian_gustav.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/VIETNAMESE/dayue_chenqingyu.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/POLES/bolan_maria.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/qin_ganmao.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/HEXI/__闲置__HEXI_32.webp": {
            "scale": 1.35,
            "offsetX": 8,
            "offsetY": -7
        },
        "/assets/HEXI/xiliangjun_gen_223.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/SPANISH/kasidiliya_sancho.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/JIANGNAN/liusong_gen_377.webp": {
            "scale": 1.38,
            "offsetX": 58,
            "offsetY": 34
        },
        "/assets/HEXI/dangxiang_gen_597.webp": {
            "scale": 1.01,
            "offsetX": 1,
            "offsetY": -21
        },
        "/assets/KHMER/chenla_suryavarman.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/HUNS/xiongren_gen_395.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HUNS/xiongren_ruga.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/INCA/gen_atoc.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/BASHU/shu_hezhi.webp": {
            "scale": 0.94,
            "offsetX": -20,
            "offsetY": -28
        },
        "/assets/GERMANIC/nidelan_yangfanlibeike.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/DANES/danmai_harald.webp": {
            "scale": 1.16,
            "offsetX": 3,
            "offsetY": 24
        },
        "/assets/TURKS/gen_suleiman.webp": {
            "scale": 1,
            "offsetX": 9,
            "offsetY": -9
        },
        "/assets/ROMA/pompeians_gen_98.webp": {
            "scale": 1.16,
            "offsetX": 12,
            "offsetY": -17
        },
        "/assets/TURKS/osman_gen_714.webp": {
            "scale": 1.2,
            "offsetX": 12,
            "offsetY": 9
        },
        "/assets/CENTRAL/qi_kuangzhang.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/CENTRAL/qi_shenfu.webp": {
            "scale": 1.13,
            "offsetX": 12,
            "offsetY": -8
        },
        "/assets/CENTRAL/qi_hannie.webp": {
            "scale": 1.15,
            "offsetX": -8,
            "offsetY": -10
        },
        "/assets/MACEDONIAN/sailiugu_gen_71.webp": {
            "scale": 1.14,
            "offsetX": 36,
            "offsetY": -23
        },
        "/assets/NORTHEAST/kalun_dexinga.webp": {
            "scale": 1.04,
            "offsetX": 20,
            "offsetY": 1
        },
        "/assets/NORTHEAST/manzhou_d_feiyanggu.webp": {
            "scale": 1.28,
            "offsetX": 15,
            "offsetY": -33
        },
        "/assets/MUISCA/muisca_sagipa.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUGHAL/mowoer_sadatehan.webp": {
            "scale": 0.9,
            "offsetX": 8,
            "offsetY": -11
        },
        "/assets/MUISCA/muisca_nemequene.webp": {
            "scale": 1.28,
            "offsetX": 17,
            "offsetY": -27
        },
        "/assets/SLAVIC/eluosi_diguo_gen_725.webp": {
            "scale": 1.12,
            "offsetX": 7,
            "offsetY": -16
        },
        "/assets/VIETNAMESE/yuenan_luunhanchu.webp": {
            "scale": 1.06,
            "offsetX": 25,
            "offsetY": -2
        },
        "/assets/HUGUANG/chuguo_qugai.webp": {
            "scale": 1.16,
            "offsetX": 16,
            "offsetY": -9
        },
        "/assets/MONGOL/rouran_gen_390.webp": {
            "scale": 1.18,
            "offsetX": -7,
            "offsetY": 10
        },
        "/assets/CUMAN/gesake_gen_139.webp": {
            "scale": 1.08,
            "offsetX": 4,
            "offsetY": -5
        },
        "/assets/CENTRAL_ASIA/seljuq_gen_592.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/PORTUGUESE/putaoya_meineisaisi.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/SASANIAN/bfe_cb_sashan_2.webp": {
            "scale": 1.04,
            "offsetX": 23,
            "offsetY": -23
        },
        "/assets/FRANKS/falanji_gen_507.webp": {
            "scale": 1.02,
            "offsetX": 3,
            "offsetY": 16
        },
        "/assets/FRANKS/falanji_shouling_2.webp": {
            "scale": 1.14,
            "offsetX": 17,
            "offsetY": -11
        },
        "/assets/HEXI/dangxiang_gen_579.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/HEXI/dangxiang_gen_622.webp": {
            "scale": 1.06,
            "offsetX": 11,
            "offsetY": -28
        },
        "/assets/HEXI/__闲置__HEXI_37.webp": {
            "scale": 1.15,
            "offsetX": 1,
            "offsetY": -13
        },
        "/assets/HEXI/dangxiang_gen_596.webp": {
            "scale": 0.89,
            "offsetX": 2,
            "offsetY": 5
        },
        "/assets/BASHU/__闲置__BASHU_12.webp": {
            "scale": 1.2,
            "offsetX": 23,
            "offsetY": -11
        },
        "/assets/BASHU/shu_wangsi.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/BASHU/shu_gen_286.webp": {
            "scale": 0.93,
            "offsetX": 7,
            "offsetY": 1
        },
        "/assets/MACEDONIAN/panfeiliya_apollonios.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_85.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/NORTHEAST/weiyuan_d_niangengyao.webp": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": -13
        },
        "/assets/NORTHEAST/bfe_fuquan.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/KOREA/joseon_shenla.webp": {
            "scale": 1.15,
            "offsetX": 14,
            "offsetY": -23
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_124.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/wugu_d_tugelile.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/shu_gen_259.webp": {
            "scale": 1.26,
            "offsetX": 21,
            "offsetY": -5
        },
        "/assets/TURKS/osman_selim.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -52
        },
        "/assets/HEXI/__多余__HEXI_02.webp": {
            "scale": 1.16,
            "offsetX": 1,
            "offsetY": -10
        },
        "/assets/HEXI/dangxiang_gen_601.webp": {
            "scale": 1.28,
            "offsetX": 38,
            "offsetY": -5
        },
        "/assets/MONGOL/__多余__MONGOL_01.webp": {
            "scale": 1.04,
            "offsetX": -5,
            "offsetY": -3
        },
        "/assets/XIANBEI/yujiulu_yujiulv.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/BASHU/shu_mengda.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/JIANGNAN/shu_gen_246.webp": {
            "scale": 1.09,
            "offsetX": 10,
            "offsetY": 18
        },
        "/assets/MAGYAR/mazhaer_balint_torok.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/BURGUNDIANS/__闲置__BURGUNDIANS_01.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/BURGUNDIANS/liege_gen_681.webp": {
            "scale": 1.06,
            "offsetX": 13,
            "offsetY": 8
        },
        "/assets/SPANISH/taifa_zaragoza_mutaman.webp": {
            "scale": 1.02,
            "offsetX": 4,
            "offsetY": -2
        },
        "/assets/BERBER/numidia_gen_69.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ARMENIANS/paulicians_gen_529.webp": {
            "scale": 1.16,
            "offsetX": 16,
            "offsetY": 15
        },
        "/assets/GREECE/yamaxun_faernake.webp": {
            "scale": 1.36,
            "offsetX": 14,
            "offsetY": 5
        },
        "/assets/INCA/bfe_taycanamo.webp": {
            "scale": 1.24,
            "offsetX": -4,
            "offsetY": 0
        },
        "/assets/MALAY/bolinixiya_kameihameiha.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/NORTHEAST/manzhou_d_kongyoude.webp": {
            "scale": 1.28,
            "offsetX": 59,
            "offsetY": -13
        },
        "/assets/MALAY/bolinixiya_yisuokelekeer.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/NORTHEAST/haixi_nvzhen_gen_703.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/MALAY/bolinixiya_momo.webp": {
            "scale": 1.08,
            "offsetX": 24,
            "offsetY": 9
        },
        "/assets/MALAY/malacca_gen_739.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/BRITONS/bfe_boudica.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BRITONS/yinggelan_gen_588.webp": {
            "scale": 1.12,
            "offsetX": 1,
            "offsetY": -11
        },
        "/assets/JAPAN/yamato_sakanouenotamuramaro.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/VIKINGS/nuowei_hrolf.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/JAPAN/shimazu_gen_707.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/CELTS/bulietani_gen_643.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/ETHIOPIANS/ethiopia_abraha.webp": {
            "scale": 0.86,
            "offsetX": 8,
            "offsetY": -40
        },
        "/assets/SLAVIC/eluosi_diguo_gen_659.webp": {
            "scale": 1.24,
            "offsetX": 32,
            "offsetY": -3
        },
        "/assets/PORTUGUESE/putaoya_azanbuya.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/VIETNAMESE/mac_macdengyong.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/BASHU/shu_gen_266.webp": {
            "scale": 1.16,
            "offsetX": 3,
            "offsetY": -1
        },
        "/assets/VIKINGS/ruidian_si_lili.webp": {
            "scale": 0.92,
            "offsetX": 10,
            "offsetY": -13
        },
        "/assets/FRANKS/bfe_divico.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/FRANKS/jialatai_gen_58.webp": {
            "scale": 1.04,
            "offsetX": 14,
            "offsetY": 6
        },
        "/assets/JIANGNAN/chen_gen_431.webp": {
            "scale": 1.18,
            "offsetX": 32,
            "offsetY": -4
        },
        "/assets/JIANGNAN/chen_gen_423.webp": {
            "scale": 1.34,
            "offsetX": 28,
            "offsetY": 18
        },
        "/assets/JIANGNAN/chen_gen_427.webp": {
            "scale": 1.12,
            "offsetX": 14,
            "offsetY": 6
        },
        "/assets/ORIE/mamuluke_gen_630.webp": {
            "scale": 1.22,
            "offsetX": 8,
            "offsetY": -13
        },
        "/assets/SPARTANS/lagoniya_kelierlidasi.webp": {
            "scale": 1.02,
            "offsetX": 1,
            "offsetY": 1
        },
        "/assets/POLES/bolan_gen_696.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/INDIA/kanata_amoghavarsha.webp": {
            "scale": 0.98,
            "offsetX": 19,
            "offsetY": -40
        },
        "/assets/CUMAN/kuman_oleshky_boniak.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/MAYANS/yicha_gen_737.webp": {
            "scale": 1.06,
            "offsetX": 13,
            "offsetY": -25
        },
        "/assets/BULGARIANS/baojialiya_konstantin.webp": {
            "scale": 1.12,
            "offsetX": 12,
            "offsetY": -12
        },
        "/assets/NORTHEAST/dajin_zhanganguo.webp": {
            "scale": 1.28,
            "offsetX": 32,
            "offsetY": 2
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_90.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/NORTHEAST/dajin_wanyaneke.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_92.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_93.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/dajin_gen_621.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_94.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/NORTHEAST/dajin_wanyan_zhongde.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_95.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/xiqin_wanyanchenheshang.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/HEXI/ganzhou_huihu_gen_574.webp": {
            "scale": 1.05,
            "offsetX": 2,
            "offsetY": -9
        },
        "/assets/GOTHS/vandali_tribes_gen_306.webp": {
            "scale": 1.04,
            "offsetX": 1,
            "offsetY": 14
        },
        "/assets/GOTHS/xigete_fuleidelike.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GOTHS/xigete_diaoduolike_ii.webp": {
            "scale": 1.08,
            "offsetX": 3,
            "offsetY": 5
        },
        "/assets/GOTHS/gepids_gen_394.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/song_gen_569.webp": {
            "scale": 1.19,
            "offsetX": -31,
            "offsetY": -114
        },
        "/assets/CENTRAL/song_gen_564.webp": {
            "scale": 1.03,
            "offsetX": 9,
            "offsetY": 0
        },
        "/assets/BASHU/shu_gen_274.webp": {
            "scale": 1.22,
            "offsetX": 15,
            "offsetY": 12
        },
        "/assets/WEI/caowei_gen_279.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/chengjia_gen_155.webp": {
            "scale": 1.16,
            "offsetX": 7,
            "offsetY": 7
        },
        "/assets/HUGUANG/bfe3_22.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BYZANTINE/bfe_cb_bendou_d_1.webp": {
            "scale": 1.04,
            "offsetX": 5,
            "offsetY": 11
        },
        "/assets/POLES/bolan_henryk_ii.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/GREECE/aitolia_shouling.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/MUGHAL/bfe_rasul_khan.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MONGOL/zhunge_gen_727.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/ROMA/luoma_diguo_gen_122.webp": {
            "scale": 1.2,
            "offsetX": 20,
            "offsetY": -16
        },
        "/assets/ROMA/luoma_diguo_gen_121.webp": {
            "scale": 1.04,
            "offsetX": 15,
            "offsetY": 7
        },
        "/assets/JAPAN/694a8ae9-7ff5-4f55-b65f-d06429a4df90.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/JAPAN/bfe_todo_takakage.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/JAPAN/toyotomi_gen_704.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/JAPAN/__闲置__JAPAN_45.webp": {
            "scale": 1.08,
            "offsetX": 33,
            "offsetY": 12
        },
        "/assets/JAPAN/toyotomi_horiuchiujiyoshi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/GREECE/achaea_shouling.webp": {
            "scale": 1.08,
            "offsetX": -39,
            "offsetY": 11
        },
        "/assets/GREECE/pajiama_gen_55.webp": {
            "scale": 1.04,
            "offsetX": 22,
            "offsetY": 10
        },
        "/assets/GREECE/pajiama_gen_56.webp": {
            "scale": 1.34,
            "offsetX": 39,
            "offsetY": 34
        },
        "/assets/HEXI/qianliang_gen_357.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/song_gen_598.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/song_zhangjianhou.webp": {
            "scale": 1.03,
            "offsetX": 6,
            "offsetY": -11
        },
        "/assets/CENTRAL/heng1_yangye.webp": {
            "scale": 1.13,
            "offsetX": 8,
            "offsetY": -8
        },
        "/assets/SASANIAN/ansxi_gen_107.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/HEXI/liangzhou_gen_215.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/song_gen_575.webp": {
            "scale": 1.21,
            "offsetX": 2,
            "offsetY": -27
        },
        "/assets/CENTRAL/song_gen_560.webp": {
            "scale": 1.07,
            "offsetX": 22,
            "offsetY": -21
        },
        "/assets/CENTRAL/song_gen_600.webp": {
            "scale": 1.15,
            "offsetX": -2,
            "offsetY": -7
        },
        "/assets/SASANIAN/ansxi_gen_188.webp": {
            "scale": 1.26,
            "offsetX": 11,
            "offsetY": 1
        },
        "/assets/HEXI/liangzhou_gen_218.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/HEXI/juqu_d_gen_385.webp": {
            "scale": 1.28,
            "offsetX": 42,
            "offsetY": -3
        },
        "/assets/HEXI/juqu_d_gen_387.webp": {
            "scale": 1.14,
            "offsetX": 3,
            "offsetY": -11
        },
        "/assets/BASHU/shu_gen_291.webp": {
            "scale": 0.84,
            "offsetX": 5,
            "offsetY": -13
        },
        "/assets/DANES/xinbuli_boiorix.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/VIKINGS/nuowei_halldor.webp": {
            "scale": 1.1,
            "offsetX": 9,
            "offsetY": 20
        },
        "/assets/GERMANIC/voc_speult.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SLAVIC/fuerjia_wolongzuofu_v2.webp": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": 40
        },
        "/assets/SLAVIC/__闲置__SLAVIC_12.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/SLAVIC/eguo_zasekin.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 40
        },
        "/assets/CENTRAL/wuzhou_d_gen_25.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BYZANTINE/bfe_apokaukos.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CUMAN/bfe_cimmerian_king.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/NORTHEAST/suolun_mabudai.webp": {
            "scale": 1.26,
            "offsetX": -33,
            "offsetY": -4
        },
        "/assets/NORTHEAST/suolun_guiguda.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/AMERICA/bfe_siyaj_kak.webp": {
            "scale": 1.12,
            "offsetX": -3,
            "offsetY": -24
        },
        "/assets/SASANIAN/safawei_d_imamquli.webp": {
            "scale": 1.16,
            "offsetX": 7,
            "offsetY": -19
        },
        "/assets/AMERICA/bfe_spearthrower_owl.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/CUMAN/__闲置__SLAVIC_12.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/GURJARAS/gurjara_sanyogita.webp": {
            "scale": 1.38,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL_ASIA/jinzhang_urus.webp": {
            "scale": 1.01,
            "offsetX": 14,
            "offsetY": -14
        },
        "/assets/CENTRAL_ASIA/jinzhang_gen_658.webp": {
            "scale": 1.01,
            "offsetX": 12,
            "offsetY": 9
        },
        "/assets/GURJARAS/suomunate_bhima_i.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/XIANBEI/murong_gen_360.webp": {
            "scale": 1.06,
            "offsetX": -12,
            "offsetY": 13
        },
        "/assets/HUGUANG/chuguo_yuanyue.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/JIANGNAN/nantang_gen_567.webp": {
            "scale": 1.17,
            "offsetX": 20,
            "offsetY": 13
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_65.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JIANGNAN/bfe_liurenshan.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_57.webp": {
            "scale": 1.18,
            "offsetX": 8,
            "offsetY": 8
        },
        "/assets/JIANGNAN/nantang_gen_566.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_59.webp": {
            "scale": 1.43,
            "offsetX": 10,
            "offsetY": 27
        },
        "/assets/JIANGNAN/chuzhou_d_huangfuhui.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/JIANGNAN/li_bian.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JIANGNAN/nantang_gen_554.webp": {
            "scale": 1.16,
            "offsetX": 18,
            "offsetY": 17
        },
        "/assets/BOHEMIANS/boximiya_gen_670.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/JIANGNAN/quanzhou_liucongxiao.webp": {
            "scale": 1.08,
            "offsetX": 13,
            "offsetY": 17
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_64.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/ARMENIANS/armenia_arsacid_gen_166.webp": {
            "scale": 1.1,
            "offsetX": 10,
            "offsetY": 2
        },
        "/assets/JAPAN/__闲置__JAPAN_46.webp": {
            "scale": 1.16,
            "offsetX": 25,
            "offsetY": 5
        },
        "/assets/KOREA/goryeo_gen_573.webp": {
            "scale": 1.09,
            "offsetX": 8,
            "offsetY": 8
        },
        "/assets/MACEDONIAN/thessalonica_boniface_i.webp": {
            "scale": 1.12,
            "offsetX": 14,
            "offsetY": -37
        },
        "/assets/MACEDONIAN/tuolemi_gen_94.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CELTS/scotland_johngraham.webp": {
            "scale": 1.02,
            "offsetX": 1,
            "offsetY": 0
        },
        "/assets/JIANGNAN/sunwu_d_gen_258.webp": {
            "scale": 1.04,
            "offsetX": -16,
            "offsetY": 15
        },
        "/assets/JIANGNAN/sunwu_d_gen_317.webp": {
            "scale": 1.04,
            "offsetX": 6,
            "offsetY": 1
        },
        "/assets/VIETNAMESE/__闲置__VIETNAMESE_02.webp": {
            "scale": 1.16,
            "offsetX": 57,
            "offsetY": -5
        },
        "/assets/LITHUANIANS/bfe_netimeras.webp": {
            "scale": 1.02,
            "offsetX": 1,
            "offsetY": -8
        },
        "/assets/CENTRAL/__闲置__CENTRAL_172.webp": {
            "scale": 1.25,
            "offsetX": 15,
            "offsetY": -7
        },
        "/assets/CENTRAL/han_d_gen_206.webp": {
            "scale": 1.35,
            "offsetX": 21,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__CENTRAL_128.webp": {
            "scale": 1.74,
            "offsetX": 0,
            "offsetY": 85
        },
        "/assets/CENTRAL/__闲置__CENTRAL_170.webp": {
            "scale": 1.25,
            "offsetX": 11,
            "offsetY": 13
        },
        "/assets/CENTRAL/han_d_gen_14.webp": {
            "scale": 1.17,
            "offsetX": -5,
            "offsetY": 6
        },
        "/assets/CENTRAL/han_d_gen_153.webp": {
            "scale": 1.14,
            "offsetX": 49,
            "offsetY": -18
        },
        "/assets/CENTRAL/han_d_gen_48.webp": {
            "scale": 1.18,
            "offsetX": 5,
            "offsetY": -5
        },
        "/assets/CENTRAL/quli_chentang.webp": {
            "scale": 1.15,
            "offsetX": 38,
            "offsetY": -19
        },
        "/assets/CENTRAL/__闲置__CENTRAL_174.webp": {
            "scale": 1.1,
            "offsetX": 5,
            "offsetY": 17
        },
        "/assets/CENTRAL/xiayang_d_dengyu.webp": {
            "scale": 1.31,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL/han_d_gen_17.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/han_d_gen_170.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/han_d_gen_171.webp": {
            "scale": 1.21,
            "offsetX": -2,
            "offsetY": -16
        },
        "/assets/CENTRAL/__闲置__CENTRAL_179.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/han_d_wangbiao.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/han_d_gen_195.webp": {
            "scale": 1.31,
            "offsetX": -17,
            "offsetY": -6
        },
        "/assets/CENTRAL/shanzhou_wangzhongsi.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/weizhou_weigao.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/__闲置__CENTRAL_185.webp": {
            "scale": 1.27,
            "offsetX": 5,
            "offsetY": 4
        },
        "/assets/CENTRAL/tang_gen_452.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ORIE/malindi_bashiri.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/ORIE/mamuluke_gen_688.webp": {
            "scale": 1.08,
            "offsetX": 2,
            "offsetY": -6
        },
        "/assets/ORIE/maidina_kuerdi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/ORIE/mamuluke_baibaisi.webp": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": 0
        },
        "/assets/NORTHEAST/bfe_wanggao.webp": {
            "scale": 0.92,
            "offsetX": 14,
            "offsetY": 20
        },
        "/assets/FRANKS/gaolu_labuerdonei.webp": {
            "scale": 0.96,
            "offsetX": -13,
            "offsetY": 0
        },
        "/assets/FRANKS/gaolu_gen_40.webp": {
            "scale": 1.18,
            "offsetX": 5,
            "offsetY": -20
        },
        "/assets/SASANIAN/__闲置__SASANIAN_03.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/TIBET/tuyu_d_kualv.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/SASANIAN/yilihanguo_d_chupan.webp": {
            "scale": 1.18,
            "offsetX": -7,
            "offsetY": -27
        },
        "/assets/CENTRAL_ASIA/dayueshi_shouling.webp": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/PURU/khokhar_jasrat.webp": {
            "scale": 1.18,
            "offsetX": 4,
            "offsetY": -7
        },
        "/assets/VIKINGS/nuowei_finn.webp": {
            "scale": 0.94,
            "offsetX": 6,
            "offsetY": -15
        },
        "/assets/VIKINGS/nuowei_kalf.webp": {
            "scale": 0.96,
            "offsetX": 1,
            "offsetY": -2
        },
        "/assets/THRACIAN/daqiya_gen_185.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/THRACIAN/yili_teuta.webp": {
            "scale": 1.12,
            "offsetX": 4,
            "offsetY": -19
        },
        "/assets/CUMAN/sijitai_scopasis.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CUMAN/sijitai_idanthyrsus.webp": {
            "scale": 1.3,
            "offsetX": 23,
            "offsetY": 5
        },
        "/assets/CENTRAL/han_d_gen_81.webp": {
            "scale": 1.15,
            "offsetX": 13,
            "offsetY": -31
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_98.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/NORTHEAST/xining_yangyingju.webp": {
            "scale": 0.96,
            "offsetX": 9,
            "offsetY": -8
        },
        "/assets/ROMA/luoma_gongheguo_gen_3.webp": {
            "scale": 1.04,
            "offsetX": 16,
            "offsetY": -40
        },
        "/assets/XIANBEI/gen_beg_arslan.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/bfe_alutai.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TURKS/wujie_huihu_gen_523.webp": {
            "scale": 1.4,
            "offsetX": 61,
            "offsetY": 6
        },
        "/assets/XIANBEI/dada_ming_gen_666.webp": {
            "scale": 1.26,
            "offsetX": 12,
            "offsetY": -8
        },
        "/assets/NORTHEAST/manzhou_d_dongtianbi.webp": {
            "scale": 0.98,
            "offsetX": 15,
            "offsetY": -23
        },
        "/assets/THRACIAN/daqiya_burebista.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_99.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_100.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/NORTHEAST/wazu_banhongwang.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -55
        },
        "/assets/XIANBEI/yuwen_gen_419.webp": {
            "scale": 1.24,
            "offsetX": 4,
            "offsetY": 13
        },
        "/assets/CENTRAL/yuwen_gen_426.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/caowei_gen_289.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/CENTRAL/caowei_gen_249.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/caowei_gen_285.webp": {
            "scale": 0.96,
            "offsetX": 12,
            "offsetY": -6
        },
        "/assets/WEI/bfe_cb_caowei_1.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEI/caowei_gen_289.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/NORTHEAST/jilimi_yaerqi.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/GERMANIC/habusibao_gen_697.webp": {
            "scale": 1.04,
            "offsetX": 9,
            "offsetY": -20
        },
        "/assets/CELTS/vaccaei_shouling.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/TIBET/shaodang_shouling.webp": {
            "scale": 1.21,
            "offsetX": 6,
            "offsetY": 17
        },
        "/assets/TURKS/luomu_suleiman.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/GERMANIC/sicambri_gen_120.webp": {
            "scale": 1.24,
            "offsetX": 1,
            "offsetY": 39
        },
        "/assets/POLES/bolan_gen_136.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/BASHU/hanning_gen_250.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/hanning_gen_251.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/BASHU/__闲置__BASHU_13.webp": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/BASHU/dian_cuanchongdao.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/BERBER/numidia_gen_97.webp": {
            "scale": 1.18,
            "offsetX": 19,
            "offsetY": -16
        },
        "/assets/ORIE/mamuluke_gen_689.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/song_zhangjun.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/__闲置__CENTRAL_188.webp": {
            "scale": 0.89,
            "offsetX": 16,
            "offsetY": 6
        },
        "/assets/CENTRAL/yanzhou_zhongshiheng.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/zhai_han_diqing.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/FRANKS/falanji_baodewen.webp": {
            "scale": 1.24,
            "offsetX": 11,
            "offsetY": 30
        },
        "/assets/CENTRAL/han_d_gen_7.webp": {
            "scale": 1.23,
            "offsetX": 26,
            "offsetY": -16
        },
        "/assets/CENTRAL/han_d_gen_182.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/VIETNAMESE/bfe_ngo_nhat_khanh.webp": {
            "scale": 1.06,
            "offsetX": 8,
            "offsetY": 11
        },
        "/assets/CENTRAL/han_d_gen_16.webp": {
            "scale": 0.97,
            "offsetX": 5,
            "offsetY": -12
        },
        "/assets/FRANKS/xifalanji_odo.webp": {
            "scale": 1,
            "offsetX": 33,
            "offsetY": 27
        },
        "/assets/FRANKS/gaolu_alencon.webp": {
            "scale": 1.06,
            "offsetX": 3,
            "offsetY": 15
        },
        "/assets/SPANISH/xibanya_menacho.webp": {
            "scale": 1.02,
            "offsetX": 11,
            "offsetY": 0
        },
        "/assets/FRANKS/gaolu_demetz.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/SPANISH/xibanya_jialai.webp": {
            "scale": 1.04,
            "offsetX": 1,
            "offsetY": 5
        },
        "/assets/KOREA/xinluo_gen_459.webp": {
            "scale": 1.01,
            "offsetX": 10,
            "offsetY": 1
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_63.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/WEI/lujian_zhanghuangyan.webp": {
            "scale": 0.99,
            "offsetX": 19,
            "offsetY": -22
        },
        "/assets/MONGOL/menggu_d_gen_620.webp": {
            "scale": 1.16,
            "offsetX": 8,
            "offsetY": 1
        },
        "/assets/TURKS/luomu_gen_618.webp": {
            "scale": 1.22,
            "offsetX": 16,
            "offsetY": 17
        },
        "/assets/XIANBEI/__闲置__XIANBEI_31.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/XIANBEI/yuan_nahachu.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/TURKS/osman_gen_673.webp": {
            "scale": 1.3,
            "offsetX": 12,
            "offsetY": 16
        },
        "/assets/WEI/zhao_shi_zhaoxiangzi.webp": {
            "scale": 1.36,
            "offsetX": 21,
            "offsetY": 20
        },
        "/assets/CENTRAL/duanzhou_d_caojin.webp": {
            "scale": 1.17,
            "offsetX": 29,
            "offsetY": -3
        },
        "/assets/WEI/__闲置__WEI_60.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WEI/xiang_d_xiangdakun.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/TIBET/tubo_gen_469.webp": {
            "scale": 0.99,
            "offsetX": 8,
            "offsetY": 8
        },
        "/assets/BASHU/__闲置__JIANGNAN_49.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BRITONS/weiershi_mordred.webp": {
            "scale": 0.89,
            "offsetX": 2,
            "offsetY": -17
        },
        "/assets/JAPAN/__闲置__VIETNAMESE_02.webp": {
            "scale": 1.16,
            "offsetX": 57,
            "offsetY": -5
        },
        "/assets/HEXI/xiliangjun_gen_229.webp": {
            "scale": 1.01,
            "offsetX": -4,
            "offsetY": 0
        },
        "/assets/TIBET/tubo_gen_499.webp": {
            "scale": 1.33,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/WESTERN/__闲置__WESTERN_43.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/WESTERN/qiepantuo_luozhentan.webp": {
            "scale": 1.05,
            "offsetX": 5,
            "offsetY": -1
        },
        "/assets/WEI/gen_shi_chaoyi.webp": {
            "scale": 1.04,
            "offsetX": 1,
            "offsetY": 5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_192.webp": {
            "scale": 1.19,
            "offsetX": 27,
            "offsetY": -4
        },
        "/assets/CENTRAL/lihuaiguang_jun_gen_498.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/CENTRAL/xue_qin_gen_442.webp": {
            "scale": 1.01,
            "offsetX": 9,
            "offsetY": -3
        },
        "/assets/CENTRAL/shuofang_sujian.webp": {
            "scale": 1.35,
            "offsetX": 19,
            "offsetY": -25
        },
        "/assets/CENTRAL/__闲置__CENTRAL_195.webp": {
            "scale": 1.17,
            "offsetX": 11,
            "offsetY": -14
        },
        "/assets/MONGOL/bobai_jun_gen_705.webp": {
            "scale": 1.22,
            "offsetX": 14,
            "offsetY": 3
        },
        "/assets/XIANBEI/xianbei_shouling.webp": {
            "scale": 1.38,
            "offsetX": 14,
            "offsetY": 20
        },
        "/assets/MONGOL/xiongnu_wujiang.webp": {
            "scale": 1.2,
            "offsetX": 24,
            "offsetY": -7
        },
        "/assets/CENTRAL/zaoyang_d_menggong.webp": {
            "scale": 1.19,
            "offsetX": -12,
            "offsetY": -26
        },
        "/assets/PERSIAN/bfe_cb_barakzai_afghan_1.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/CENTRAL_ASIA/tiemuer_gen_680.webp": {
            "scale": 1.21,
            "offsetX": 6,
            "offsetY": 5
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_125.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL_ASIA/jie_sijinti.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_122.webp": {
            "scale": 1.19,
            "offsetX": 24,
            "offsetY": 23
        },
        "/assets/CENTRAL/__闲置__CENTRAL_197.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/yaozhou_limaozhen.webp": {
            "scale": 1.21,
            "offsetX": 22,
            "offsetY": 17
        },
        "/assets/CENTRAL/__闲置__CENTRAL_267.webp": {
            "scale": 1.31,
            "offsetX": 11,
            "offsetY": -8
        },
        "/assets/CENTRAL/tang_gen_471.webp": {
            "scale": 1.05,
            "offsetX": 13,
            "offsetY": -24
        },
        "/assets/HEXI/hou_liang_lv_lvguang.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WESTERN/bfe_quzhisheng.webp": {
            "scale": 1.04,
            "offsetX": 7,
            "offsetY": -1
        },
        "/assets/CENTRAL_ASIA/shuman_guo_shouling.webp": {
            "scale": 1.17,
            "offsetX": 28,
            "offsetY": 0
        },
        "/assets/WEI/__闲置__WEI_61.webp": {
            "scale": 1.18,
            "offsetX": 31,
            "offsetY": 5
        },
        "/assets/HEXI/guanzhong_jun_gen_216.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEI/caowei_gen_272.webp": {
            "scale": 1.02,
            "offsetX": -3,
            "offsetY": -24
        },
        "/assets/HUGUANG/chuguo_yuanyan.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/__闲置__WEI_64.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/WEI/gen_feng_sheng.webp": {
            "scale": 1.2,
            "offsetX": 18,
            "offsetY": -18
        },
        "/assets/CENTRAL/anxi_guoxin.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/XIANBEI/murong_ren_gen_346.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/XIANBEI/bfe_cb_liao_d_1.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/HEXI/wuzhou_d_gen_463.webp": {
            "scale": 1.09,
            "offsetX": 13,
            "offsetY": 2
        },
        "/assets/CENTRAL/tang_gen_516.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/han_wujiang.webp": {
            "scale": 1.31,
            "offsetX": 4,
            "offsetY": -5
        },
        "/assets/JIANGNAN/taiping_gen_734.webp": {
            "scale": 0.94,
            "offsetX": -18,
            "offsetY": -34
        },
        "/assets/BASHU/wuman_gaipin.webp": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/bfe_zhangping.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/shuoning_gaojun.webp": {
            "scale": 1.29,
            "offsetX": 34,
            "offsetY": 9
        },
        "/assets/CENTRAL/shuoning_gen_148.webp": {
            "scale": 1.1,
            "offsetX": 5,
            "offsetY": 11
        },
        "/assets/WEI/bfe_cb_wei_1.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/CENTRAL/__闲置__CENTRAL_340.webp": {
            "scale": 1.03,
            "offsetX": 13,
            "offsetY": -27
        },
        "/assets/CENTRAL/hou_liang_liuzhijun.webp": {
            "scale": 0.93,
            "offsetX": 14,
            "offsetY": -40
        },
        "/assets/CENTRAL/__闲置__CENTRAL_202.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/guo_jixin.webp": {
            "scale": 1.31,
            "offsetX": 17,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_203.webp": {
            "scale": 0.95,
            "offsetX": 15,
            "offsetY": 6
        },
        "/assets/CENTRAL/dizhou_wangyanzhang.webp": {
            "scale": 1.11,
            "offsetX": 18,
            "offsetY": -10
        },
        "/assets/XIANBEI/__闲置__XIANBEI_32.webp": {
            "scale": 1.2,
            "offsetX": 23,
            "offsetY": -9
        },
        "/assets/XIANBEI/miao_qing_yangwanzhe.webp": {
            "scale": 1.26,
            "offsetX": 56,
            "offsetY": -2
        },
        "/assets/MONGOL/yuan_d_gen_738.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/zhaiwei_gen_363.webp": {
            "scale": 1.11,
            "offsetX": -1,
            "offsetY": -3
        },
        "/assets/JIANGNAN/yue_wuqiang.webp": {
            "scale": 1.22,
            "offsetX": 24,
            "offsetY": -17
        },
        "/assets/CENTRAL/yangxuangan_jun_gen_436.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/GEORGIANS/__闲置__GEORGIANS_02.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/GEORGIANS/yibiluliya_pharnavaz.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/ARMENIANS/armenia_artaxiad_tigranes2.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/ARMENIANS/bfe_rusa_i.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/BYZANTINE/baizanting_ouranos.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ROMA/bfe_stilicho.webp": {
            "scale": 1.1,
            "offsetX": 5,
            "offsetY": 23
        },
        "/assets/GREECE/achaea_aratus.webp": {
            "scale": 1.12,
            "offsetX": 1,
            "offsetY": -25
        },
        "/assets/GREECE/bfe_callias.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 40
        },
        "/assets/GREECE/achaea_philopoemen.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/AMERICA/aztec_cuitlahuac.webp": {
            "scale": 1.04,
            "offsetX": -5,
            "offsetY": 2
        },
        "/assets/POLES/lugii_gen_305.webp": {
            "scale": 1.18,
            "offsetX": 25,
            "offsetY": 7
        },
        "/assets/BASHU/__闲置__CENTRAL_202.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/WEI/__闲置__CENTRAL_197.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/WEI/__闲置__CENTRAL_43.webp": {
            "scale": 0.94,
            "offsetX": 3,
            "offsetY": 7
        },
        "/assets/WEI/__闲置__CENTRAL_57.webp": {
            "scale": 0.95,
            "offsetX": 2,
            "offsetY": 7
        },
        "/assets/CELTS/scotland_douglas.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/ARMENIANS/armenia_artaxiad_artaxias.webp": {
            "scale": 1.24,
            "offsetX": -7,
            "offsetY": -62
        },
        "/assets/WEI/bfe_cb_yuan_shao_1.webp": {
            "scale": 1.32,
            "offsetX": -18,
            "offsetY": 10
        },
        "/assets/CENTRAL/fushi_gen_356.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/JIANGNAN/dongjin_gen_19.webp": {
            "scale": 0.92,
            "offsetX": 12,
            "offsetY": -14
        },
        "/assets/BASHU/shu_haopu.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/VIETNAMESE/bfe_tran_duc_tong.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/KHMER/champa_fanwen.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TIBET/gusiluo_gen_599.webp": {
            "scale": 0.93,
            "offsetX": 1,
            "offsetY": 9
        },
        "/assets/TIBET/zhong_qiang_gen_196.webp": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/bfe_cb_hou_qin_1.webp": {
            "scale": 1.37,
            "offsetX": 13,
            "offsetY": -9
        },
        "/assets/WEI/__闲置__WEI_62.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/WEI/bfe_zhanghe.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/TIBET/shaodang_dianwu.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/WEI/dangchang_liangmiding.webp": {
            "scale": 0.96,
            "offsetX": 13,
            "offsetY": 7
        },
        "/assets/BASHU/chenghan_lixiong.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/SLAVIC/moerdaweiya_ioan.webp": {
            "scale": 1.22,
            "offsetX": 1,
            "offsetY": -10
        },
        "/assets/TURKS/mengguqieke_bahramshah.webp": {
            "scale": 1.28,
            "offsetX": 8,
            "offsetY": 11
        },
        "/assets/BYZANTINE/gen_constantine_xi.webp": {
            "scale": 1.2,
            "offsetX": 30,
            "offsetY": 23
        },
        "/assets/MONGOL/bfe3_34.webp": {
            "scale": 1.3,
            "offsetX": 14,
            "offsetY": 0
        },
        "/assets/JIANGNAN/sunwu_d_gen_243.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/JIANGNAN/chu_sunfu.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GOTHS/xigete_roderic.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 49
        },
        "/assets/PORTUGUESE/putaoya_ataide.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/MONGOL/wuli_d_celeng.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_103.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/NORTHEAST/dongping_langtan.webp": {
            "scale": 0.9,
            "offsetX": 14,
            "offsetY": 8
        },
        "/assets/WEI/__闲置__WEI_63.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/ming_d_gen_663.webp": {
            "scale": 1.1,
            "offsetX": -6,
            "offsetY": -25
        },
        "/assets/WEI/ming_d_gen_665.webp": {
            "scale": 1.18,
            "offsetX": 4,
            "offsetY": -5
        },
        "/assets/INDIA/sengjialuo_boluojialuoliu.webp": {
            "scale": 0.86,
            "offsetX": 24,
            "offsetY": -27
        },
        "/assets/GERMANIC/habusibao_gen_718.webp": {
            "scale": 1.04,
            "offsetX": 6,
            "offsetY": 2
        },
        "/assets/WESTERN/chagatai_cheyiluo.webp": {
            "scale": 1.12,
            "offsetX": 2,
            "offsetY": -7
        },
        "/assets/WESTERN/chagatai_chexie.webp": {
            "scale": 1.14,
            "offsetX": 7,
            "offsetY": -7
        },
        "/assets/WESTERN/chagatai_gen_87.webp": {
            "scale": 0.94,
            "offsetX": 29,
            "offsetY": -7
        },
        "/assets/GERMANIC/bfe_frederick_iii.webp": {
            "scale": 1.24,
            "offsetX": 25,
            "offsetY": 6
        },
        "/assets/MAGYAR/mazhaer_majiashi.webp": {
            "scale": 1.06,
            "offsetX": 7,
            "offsetY": 1
        },
        "/assets/ROMA/liberators_gen_104.webp": {
            "scale": 1.24,
            "offsetX": 35,
            "offsetY": -41
        },
        "/assets/ROMA/liberators_gen_103.webp": {
            "scale": 1.04,
            "offsetX": 9,
            "offsetY": -11
        },
        "/assets/SLAVIC/__闲置__SLAVIC_14.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/SLAVIC/gen_vukasin.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/AMERICA/gen_chicomacatl.webp": {
            "scale": 1.18,
            "offsetX": 14,
            "offsetY": 19
        },
        "/assets/AMERICA/bfe_joseph_brant.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/MONGOL/__闲置__MONGOL_37.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/MONGOL/asaibaijiang_xuliewu.webp": {
            "scale": 1.34,
            "offsetX": 25,
            "offsetY": 24
        },
        "/assets/SLAVIC/__闲置__SLAVIC_15.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SLAVIC/mengtainiya_radu_iii.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/GOTHS/bastarnae_gen_117.webp": {
            "scale": 1.3,
            "offsetX": -6,
            "offsetY": 33
        },
        "/assets/MAGYAR/mazhaer_xiongyatilasiluo.webp": {
            "scale": 1.04,
            "offsetX": 2,
            "offsetY": 0
        },
        "/assets/BYZANTINE/bfe_leo_phokas.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 45
        },
        "/assets/WEI/beiliao_yelvchun.webp": {
            "scale": 1.2,
            "offsetX": 13,
            "offsetY": -5
        },
        "/assets/ATHENIANS/__闲置__SLAVIC_15.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GOTHS/rierman_odoacer.webp": {
            "scale": 1.18,
            "offsetX": 1,
            "offsetY": 42
        },
        "/assets/BYZANTINE/baizanting_nikephoros_i.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/GREECE/lezhe_gen_676.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/ROMA/luoma_diguo_gen_298.webp": {
            "scale": 1.12,
            "offsetX": 6,
            "offsetY": -11
        },
        "/assets/GREECE/aiaoniya_hermophantus.webp": {
            "scale": 1.28,
            "offsetX": 15,
            "offsetY": -4
        },
        "/assets/GREECE/__闲置__GREECE_12.webp": {
            "scale": 1.18,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/GREECE/boootiya_pagondas.webp": {
            "scale": 1.08,
            "offsetX": 25,
            "offsetY": -14
        },
        "/assets/VIKINGS/nuowei_halaer.webp": {
            "scale": 1.06,
            "offsetX": -9,
            "offsetY": 20
        },
        "/assets/TURKS/osman_piyale_pasha.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/FRANKS/antioch_principality_gen_632.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/ORIE/abasi_gen_491.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/BYZANTINE/baizanting_gen_392.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CELTS/gwynedd_gen_587.webp": {
            "scale": 1.04,
            "offsetX": 8,
            "offsetY": 3
        },
        "/assets/AMERICA/aztec_moctezuma_ii.webp": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": -57
        },
        "/assets/HUGUANG/chuguo_chuhuaiwangxionghuai.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEI/__闲置__WEI_11.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/MALAY/wandan_ageng.webp": {
            "scale": 0.86,
            "offsetX": 2,
            "offsetY": 1
        },
        "/assets/NORTHEAST/bfe_cb_manzhou_d_1.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/JIANGNAN/dongjin_gen_339.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/BASHU/sou_gen_268.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/BASHU/bfe_dian_chief.webp": {
            "scale": 1.12,
            "offsetX": 20,
            "offsetY": 10
        },
        "/assets/BASHU/dali_gaozhisheng.webp": {
            "scale": 1.2,
            "offsetX": 3,
            "offsetY": -13
        },
        "/assets/MONGOL/wala_mahamu.webp": {
            "scale": 1.12,
            "offsetX": 13,
            "offsetY": -20
        },
        "/assets/MONGOL/oirat_ming_gen_686.webp": {
            "scale": 1.34,
            "offsetX": 38,
            "offsetY": 35
        },
        "/assets/CENTRAL/__闲置__CENTRAL_205.webp": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": 16
        },
        "/assets/CENTRAL/song_peiji.webp": {
            "scale": 1.25,
            "offsetX": 31,
            "offsetY": -13
        },
        "/assets/CENTRAL/han_d_gen_49.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/TIBET/luomen_tubo_gen_526.webp": {
            "scale": 1.23,
            "offsetX": 9,
            "offsetY": 13
        },
        "/assets/CENTRAL/__闲置__CENTRAL_206.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/zi_changhong.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ROMA/jiaohuangguo_albornoz.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/LATIN/lunbadi_sforza.webp": {
            "scale": 0.94,
            "offsetX": 5,
            "offsetY": 13
        },
        "/assets/LATIN/maerta_qishi_gen_693.webp": {
            "scale": 1.22,
            "offsetX": 16,
            "offsetY": 5
        },
        "/assets/ROMA/luoma_diguo_gen_300.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/bfe_cb_xibanya_1.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/MAYANS/maya_balaj_chan_kawiil.webp": {
            "scale": 1.18,
            "offsetX": 32,
            "offsetY": -27
        },
        "/assets/ORIE/adiyabeina_yizhatesi.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SASANIAN/sashan_khosrow.webp": {
            "scale": 1.26,
            "offsetX": 18,
            "offsetY": 0
        },
        "/assets/TURKS/basasiri_jun_gen_582.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/ORIE/dibisi_tahaerka.webp": {
            "scale": 1.22,
            "offsetX": 1,
            "offsetY": 21
        },
        "/assets/ORIE/bfe2_esarhaddon.webp": {
            "scale": 1.16,
            "offsetX": 15,
            "offsetY": -11
        },
        "/assets/ORIE/hatra_gen_189.webp": {
            "scale": 1.28,
            "offsetX": -3,
            "offsetY": 11
        },
        "/assets/ORIE/feilisidin_geliya.webp": {
            "scale": 1.22,
            "offsetX": 14,
            "offsetY": 0
        },
        "/assets/ORIE/bfe3_1.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/FRANKS/yelusalengwg_gen_627.webp": {
            "scale": 1.12,
            "offsetX": 5,
            "offsetY": -10
        },
        "/assets/GERMANIC/habusibao_gen_692.webp": {
            "scale": 1.04,
            "offsetX": 8,
            "offsetY": 0
        },
        "/assets/MAGYAR/mazhaer_toldi.webp": {
            "scale": 1.02,
            "offsetX": 14,
            "offsetY": -4
        },
        "/assets/PERSIAN/midi_cyaxares.webp": {
            "scale": 1.24,
            "offsetX": -6,
            "offsetY": -14
        },
        "/assets/SASANIAN/bfe_cb_sashan_1.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/SASANIAN/saerbadaer_lazhake.webp": {
            "scale": 0.94,
            "offsetX": 9,
            "offsetY": -4
        },
        "/assets/SASANIAN/__闲置__SASANIAN_05.webp": {
            "scale": 1.22,
            "offsetX": 27,
            "offsetY": 12
        },
        "/assets/SASANIAN/ansxi_gen_4.webp": {
            "scale": 1.08,
            "offsetX": 5,
            "offsetY": 13
        },
        "/assets/SASANIAN/bfe_cb_tahirid_1.webp": {
            "scale": 1,
            "offsetX": 23,
            "offsetY": -8
        },
        "/assets/SASANIAN/bfe_cb_tahirid_3.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/CENTRAL_ASIA/sailiugu_yaghi.webp": {
            "scale": 1.15,
            "offsetX": 43,
            "offsetY": 12
        },
        "/assets/MACEDONIAN/bactria_euthydemus.webp": {
            "scale": 1.18,
            "offsetX": 8,
            "offsetY": 17
        },
        "/assets/CENTRAL_ASIA/yada_gen_421.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL_ASIA/bukhara_sogd_gen_475.webp": {
            "scale": 1.09,
            "offsetX": -12,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/kelimiya_han_gen_723.webp": {
            "scale": 1.13,
            "offsetX": 15,
            "offsetY": -7
        },
        "/assets/CENTRAL_ASIA/tujishi_tuhuoxian.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL_ASIA/bfe_ashina_duzhi.webp": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WESTERN/yiduhu_quwentai.webp": {
            "scale": 1.36,
            "offsetX": 28,
            "offsetY": 13
        },
        "/assets/MONGOL/tujue_gen_23.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SASANIAN/bfe_meherdates.webp": {
            "scale": 1.02,
            "offsetX": 3,
            "offsetY": -5
        },
        "/assets/MONGOL/tujue_gen_438.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/WESTERN/chagatai_gouju.webp": {
            "scale": 1.06,
            "offsetX": 12,
            "offsetY": -5
        },
        "/assets/WESTERN/bfe_cb_yanqi_1.webp": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/zheng_guo_handa.webp": {
            "scale": 1.13,
            "offsetX": -13,
            "offsetY": -6
        },
        "/assets/WEI/tuoba_gen_380.webp": {
            "scale": 1.24,
            "offsetX": 17,
            "offsetY": -8
        },
        "/assets/WEI/tuoba_gen_413.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/tuoba_gen_386.webp": {
            "scale": 1.5,
            "offsetX": 31,
            "offsetY": -47
        },
        "/assets/WEI/bfe_cb_tuoba_1.webp": {
            "scale": 1.28,
            "offsetX": 35,
            "offsetY": -18
        },
        "/assets/WEI/wei_leyang.webp": {
            "scale": 1.24,
            "offsetX": 9,
            "offsetY": -2
        },
        "/assets/CENTRAL/song_gen_34.webp": {
            "scale": 1.19,
            "offsetX": 6,
            "offsetY": -9
        },
        "/assets/CENTRAL/han_d_gen_88.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WEI/caowei_gen_290.webp": {
            "scale": 0.95,
            "offsetX": 15,
            "offsetY": 6
        },
        "/assets/BASHU/__闲置__CENTRAL_206.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/han_d_gen_159.webp": {
            "scale": 1.21,
            "offsetX": 3,
            "offsetY": -10
        },
        "/assets/JIANGNAN/fusong_gen_446.webp": {
            "scale": 1.16,
            "offsetX": 27,
            "offsetY": 21
        },
        "/assets/CENTRAL/dingyang_gen_444.webp": {
            "scale": 1.26,
            "offsetX": -35,
            "offsetY": 17
        },
        "/assets/WEI/dai_chenxi_gen_47.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/dai_chenxi_gen_46.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/han_d_gen_146.webp": {
            "scale": 1.2,
            "offsetX": 23,
            "offsetY": -13
        },
        "/assets/CENTRAL/tang_gen_478.webp": {
            "scale": 1.13,
            "offsetX": 4,
            "offsetY": -27
        },
        "/assets/JIANGNAN/nan_liang_wangsengbian.webp": {
            "scale": 1.2,
            "offsetX": 8,
            "offsetY": -12
        },
        "/assets/CENTRAL/__闲置__CENTRAL_84.webp": {
            "scale": 1.13,
            "offsetX": 48,
            "offsetY": 4
        },
        "/assets/JIANGNAN/bfe_wang_lin.webp": {
            "scale": 1.26,
            "offsetX": 2,
            "offsetY": -2
        },
        "/assets/CENTRAL/dixiang_wangmang.webp": {
            "scale": 1.37,
            "offsetX": 17,
            "offsetY": 4
        },
        "/assets/CENTRAL/dixiang_gen_131.webp": {
            "scale": 1.16,
            "offsetX": 23,
            "offsetY": 17
        },
        "/assets/CENTRAL/tang_gen_461.webp": {
            "scale": 1.33,
            "offsetX": 32,
            "offsetY": -8
        },
        "/assets/BASHU/chengjia_gen_154.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/xuzhou_hongjin_gen_656.webp": {
            "scale": 1.07,
            "offsetX": 20,
            "offsetY": -28
        },
        "/assets/WEI/caowei_gen_234.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/XIANBEI/hou_zhao_gen_341.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/CENTRAL/han_d_gen_75.webp": {
            "scale": 1.07,
            "offsetX": 23,
            "offsetY": 4
        },
        "/assets/MONGOL/__闲置__MONGOL_38.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/MONGOL/bfe_youxian.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/JIANGNAN/nan_liang_gen_405.webp": {
            "scale": 1.26,
            "offsetX": 11,
            "offsetY": 5
        },
        "/assets/JIANGNAN/sunwu_d_lukang.webp": {
            "scale": 1.26,
            "offsetX": 14,
            "offsetY": 14
        },
        "/assets/CENTRAL/liu_qi_gen_608.webp": {
            "scale": 1.25,
            "offsetX": 26,
            "offsetY": 10
        },
        "/assets/BASHU/nanzhao_gen_502.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/WEI/xuan_xuda.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/WEI/handong_liuheita.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/wei2_hunjian.webp": {
            "scale": 1.16,
            "offsetX": 20,
            "offsetY": -21
        },
        "/assets/WESTERN/shule_gen_173.webp": {
            "scale": 1.1,
            "offsetX": 5,
            "offsetY": 14
        },
        "/assets/CENTRAL/zhangchu_zhanghe.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/WEI/lvbu_gen_228.webp": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/CENTRAL/lvbu_gen_228.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/mi_chu_xionglv.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/JIANGNAN/dongjin_gen_334.webp": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MONGOL/__闲置__MONGOL_39.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/MONGOL/menggu_d_wulianghetai.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/zhongjia_gen_226.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/han_d_gen_74.webp": {
            "scale": 1.06,
            "offsetX": 9,
            "offsetY": 0
        },
        "/assets/TIBET/bfe_sonom.webp": {
            "scale": 1.19,
            "offsetX": 25,
            "offsetY": 8
        },
        "/assets/BASHU/bfe3_2.webp": {
            "scale": 1.16,
            "offsetX": 3,
            "offsetY": 7
        },
        "/assets/BASHU/dachanghe_zheng_maisi.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CELTS/mangsite_bulaienbolu.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/bingzhou_jun_gen_434.webp": {
            "scale": 1.55,
            "offsetX": 78,
            "offsetY": 47
        },
        "/assets/ETHIOPIANS/gen_dagnajan.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/SLAVIC/moerdaweiya_gen_695.webp": {
            "scale": 1.05,
            "offsetX": 5,
            "offsetY": 9
        },
        "/assets/SLAVIC/moerdaweiya_lepushenneiyanu.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/SPANISH/xibanya_pisaluo.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/SPARTANS/gen_brasidas.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/SPARTANS/lagoniya_nicolochus.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/__闲置__XIANBEI_09.webp": {
            "scale": 1.2,
            "offsetX": 15,
            "offsetY": 0
        },
        "/assets/XIANBEI/__闲置__XIANBEI_10.webp": {
            "scale": 1.1,
            "offsetX": 23,
            "offsetY": 20
        },
        "/assets/XIANBEI/__闲置__XIANBEI_11.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/WEI/chengde_gen_519.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/WEI/chengde_gen_550.webp": {
            "scale": 1.1,
            "offsetX": 13,
            "offsetY": -3
        },
        "/assets/CENTRAL/liuyong_liang_gen_143.webp": {
            "scale": 1.09,
            "offsetX": 7,
            "offsetY": -14
        },
        "/assets/HEXI/dangxiang_yebeima.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/HEXI/zhengzhou_chenqingzhi.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_105.webp": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/NORTHEAST/wenling_shilang.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/tang_gen_449.webp": {
            "scale": 1.11,
            "offsetX": 19,
            "offsetY": -19
        },
        "/assets/JIANGNAN/gongsun_d_gongsunkang.webp": {
            "scale": 1.17,
            "offsetX": -7,
            "offsetY": 3
        },
        "/assets/WEI/gongsun_d_gen_277.webp": {
            "scale": 1.2,
            "offsetX": 11,
            "offsetY": 1
        },
        "/assets/XIANBEI/shilang_jun_gen_344.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/__闲置__CENTRAL_270.webp": {
            "scale": 1.21,
            "offsetX": 2,
            "offsetY": -16
        },
        "/assets/WEI/ming_d_gen_39.webp": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -26
        },
        "/assets/CENTRAL/song_gen_35.webp": {
            "scale": 1.29,
            "offsetX": 26,
            "offsetY": 1
        },
        "/assets/JIANGNAN/bfe3_28.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/han_d_gen_150.webp": {
            "scale": 1.17,
            "offsetX": 7,
            "offsetY": -10
        },
        "/assets/CENTRAL/gengshi_liuyan.webp": {
            "scale": 1.33,
            "offsetX": 9,
            "offsetY": 4
        },
        "/assets/CENTRAL/bfe3_57.webp": {
            "scale": 1.19,
            "offsetX": 9,
            "offsetY": 2
        },
        "/assets/CENTRAL/lvlin_wangkuang.webp": {
            "scale": 1.19,
            "offsetX": 11,
            "offsetY": 7
        },
        "/assets/HUGUANG/lvlin_gen_128.webp": {
            "scale": 1.16,
            "offsetX": 24,
            "offsetY": -2
        },
        "/assets/XIANBEI/yuan_d_gen_37.webp": {
            "scale": 1.24,
            "offsetX": 23,
            "offsetY": 8
        },
        "/assets/CENTRAL/__闲置__CENTRAL_211.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/JIANGNAN/hansong_gen_654.webp": {
            "scale": 1.2,
            "offsetX": 9,
            "offsetY": 4
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_104.webp": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/KOREA/gaogouli_gen_455.webp": {
            "scale": 1.35,
            "offsetX": -20,
            "offsetY": -57
        },
        "/assets/KOREA/gija_joseon_jifou.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/XIANBEI/helian_gen_364.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/XIANBEI/helian_gen_379.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/sui_gen_429.webp": {
            "scale": 1.14,
            "offsetX": 3,
            "offsetY": 1
        },
        "/assets/JIANGNAN/sui_gen_430.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/qin_simacuo_v2.webp": {
            "scale": 1.13,
            "offsetX": 14,
            "offsetY": 8
        },
        "/assets/XIANBEI/beiyan_gen_384.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/shuoning_gen_152.webp": {
            "scale": 1.25,
            "offsetX": 16,
            "offsetY": -6
        },
        "/assets/CENTRAL/wang_zheng_wangshichong.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/__闲置__CENTRAL_214.webp": {
            "scale": 1.17,
            "offsetX": 14,
            "offsetY": 4
        },
        "/assets/CENTRAL/song_lijilong.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__CENTRAL_215.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/caoren.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/XIANBEI/yuan_d_gen_636.webp": {
            "scale": 1.22,
            "offsetX": -3,
            "offsetY": -40
        },
        "/assets/JIANGNAN/hao_d_weirui_v2.webp": {
            "scale": 1.2,
            "offsetX": 1,
            "offsetY": 9
        },
        "/assets/JIANGNAN/pinghai_laihuer.webp": {
            "scale": 1.1,
            "offsetX": 3,
            "offsetY": -6
        },
        "/assets/XIANBEI/yuan_d_gen_637.webp": {
            "scale": 1.38,
            "offsetX": 14,
            "offsetY": -33
        },
        "/assets/BASHU/__闲置__BASHU_16.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -51
        },
        "/assets/BASHU/__闲置__BASHU_17.webp": {
            "scale": 1,
            "offsetX": 14,
            "offsetY": 3
        },
        "/assets/CENTRAL/__闲置__CENTRAL_218.webp": {
            "scale": 1.25,
            "offsetX": 4,
            "offsetY": 6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_224.webp": {
            "scale": 1.37,
            "offsetX": 13,
            "offsetY": -9
        },
        "/assets/CENTRAL/__闲置__CENTRAL_226.webp": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_227.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/__闲置__CENTRAL_233.webp": {
            "scale": 1.19,
            "offsetX": 6,
            "offsetY": -8
        },
        "/assets/CENTRAL/__闲置__CENTRAL_240.webp": {
            "scale": 1.15,
            "offsetX": 10,
            "offsetY": -7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_243.webp": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__CENTRAL_244.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_245.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_251.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_252.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_126.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/HUGUANG/__闲置__HUGUANG_06.webp": {
            "scale": 1.34,
            "offsetX": 17,
            "offsetY": 12
        },
        "/assets/VIETNAMESE/__闲置__VIETNAMESE_03.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/VIKINGS/__闲置__VIKINGS_01.webp": {
            "scale": 0.94,
            "offsetX": 15,
            "offsetY": 0
        },
        "/assets/VIKINGS/__闲置__VIKINGS_02.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEI/__闲置__WEI_72.webp": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WESTERN/__闲置__WESTERN_45.webp": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/XIANBEI/__闲置__XIANBEI_36.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/NORTHEAST/dajin_gen_615.webp": {
            "scale": 1.18,
            "offsetX": 16,
            "offsetY": -20
        },
        "/assets/CENTRAL/wagang_gen_439.webp": {
            "scale": 1.31,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/JIANGNAN/dongjin_gen_324.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/XIANBEI/qidan_tang_gen_465.webp": {
            "scale": 1.24,
            "offsetX": 8,
            "offsetY": 5
        },
        "/assets/WEI/__闲置__WEI_74.webp": {
            "scale": 1.1,
            "offsetX": 6,
            "offsetY": -27
        },
        "/assets/WEI/__闲置__WEI_75.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/dayan_cuiqianyou.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/gen_li_jinglong.webp": {
            "scale": 1.34,
            "offsetX": 2,
            "offsetY": -10
        },
        "/assets/JIANGNAN/dongjin_gen_331.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/JAPAN/genji_yoshinaka.webp": {
            "scale": 1.24,
            "offsetX": 20,
            "offsetY": -2
        },
        "/assets/JAPAN/hojo_shimizuyasuhide.webp": {
            "scale": 1.14,
            "offsetX": 26,
            "offsetY": 19
        },
        "/assets/JAPAN/nanchou_kitabatake.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/JAPAN/bfe_cb_heishi_1.webp": {
            "scale": 1.38,
            "offsetX": 0,
            "offsetY": 60
        },
        "/assets/KOREA/xinluo_gen_458.webp": {
            "scale": 1.35,
            "offsetX": 14,
            "offsetY": -30
        },
        "/assets/KOREA/xinluo_yisifu.webp": {
            "scale": 1.41,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/KOREA/xinluo_gen_456.webp": {
            "scale": 1.43,
            "offsetX": 35,
            "offsetY": -2
        },
        "/assets/HUGUANG/minyue_gen_80.webp": {
            "scale": 1.1,
            "offsetX": 10,
            "offsetY": 17
        },
        "/assets/HUGUANG/nanhan_gen_565.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JIANGNAN/gen_li_xiucheng.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/JIANGNAN/taiping_gen_736.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/BURMESE/xingwei_hanba.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BURMESE/bfe_cb_dianguo_1.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/JIANGNAN/dongjin_gen_367.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JIANGNAN/dongjin_gen_373.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/JIANGNAN/dongjin_taokan.webp": {
            "scale": 1.2,
            "offsetX": 33,
            "offsetY": 17
        },
        "/assets/CENTRAL/__闲置__CENTRAL_254.webp": {
            "scale": 1.15,
            "offsetX": 2,
            "offsetY": 12
        },
        "/assets/MONGOL/shifa_rouran_shouling.webp": {
            "scale": 1.36,
            "offsetX": 65,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_255.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL/__闲置__CENTRAL_256.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/MONGOL/xueyantuo_gen_448.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/__闲置__CENTRAL_257.webp": {
            "scale": 1.07,
            "offsetX": 10,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_258.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/bfe_cb_wu_1.webp": {
            "scale": 1.26,
            "offsetX": 30,
            "offsetY": 12
        },
        "/assets/TIBET/liugubu_gen_572.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/CENTRAL/han_d_kouxun.webp": {
            "scale": 1.19,
            "offsetX": 14,
            "offsetY": 12
        },
        "/assets/CENTRAL/__闲置__CENTRAL_271.webp": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/__闲置__XIANBEI_37.webp": {
            "scale": 1.13,
            "offsetX": 4,
            "offsetY": -14
        },
        "/assets/XIANBEI/__闲置__XIANBEI_38.webp": {
            "scale": 1.18,
            "offsetX": 1,
            "offsetY": 1
        },
        "/assets/XIANBEI/__闲置__XIANBEI_39.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/XIANBEI/__闲置__XIANBEI_40.webp": {
            "scale": 1.2,
            "offsetX": 8,
            "offsetY": 4
        },
        "/assets/XIANBEI/__闲置__XIANBEI_41.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/han_d_gen_156.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_107.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/NORTHEAST/xibo_d_tubote.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/KOREA/goryeo_gen_571.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_108.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/KOREA/gaogouli_shouling.webp": {
            "scale": 1.29,
            "offsetX": 7,
            "offsetY": -32
        },
        "/assets/WEI/tuoba_gen_22.webp": {
            "scale": 1.22,
            "offsetX": -19,
            "offsetY": -34
        },
        "/assets/CENTRAL/song_gen_611.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/__闲置__han_d_gen_14.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/bfe_su_ding.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/WEI/__闲置__tuoba_gen_411.webp": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": -37
        },
        "/assets/WEI/__闲置__WEI_88.webp": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/WEI/__闲置__WEI_89.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/XIANBEI/__闲置__XIANBEI_43.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/XIANBEI/__闲置__XIANBEI_46.webp": {
            "scale": 1.13,
            "offsetX": -22,
            "offsetY": 28
        },
        "/assets/CENTRAL/hou_liang_gen_540.webp": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/CENTRAL/fanya_jun_gen_337.webp": {
            "scale": 1.15,
            "offsetX": 9,
            "offsetY": -16
        },
        "/assets/WEI/caowei_gen_282.webp": {
            "scale": 1.16,
            "offsetX": 3,
            "offsetY": -2
        },
        "/assets/HUGUANG/chuguo_yuanba.webp": {
            "scale": 1.18,
            "offsetX": 12,
            "offsetY": -5
        },
        "/assets/JIANGNAN/dongjin_gen_342.webp": {
            "scale": 1.36,
            "offsetX": 17,
            "offsetY": 13
        },
        "/assets/MONGOL/__闲置__MONGOL_45.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/MONGOL/menggu_d_chengjisihan.webp": {
            "scale": 1.2,
            "offsetX": 8,
            "offsetY": -38
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_69.webp": {
            "scale": 0.84,
            "offsetX": 1,
            "offsetY": 4
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_70.webp": {
            "scale": 1.02,
            "offsetX": 14,
            "offsetY": 16
        },
        "/assets/JIANGNAN/nanqi_yuanchongzu.webp": {
            "scale": 1.06,
            "offsetX": -12,
            "offsetY": -6
        },
        "/assets/JIANGNAN/nanqi_chenxianda.webp": {
            "scale": 1.18,
            "offsetX": 19,
            "offsetY": 14
        },
        "/assets/JIANGNAN/nanqi_zhoupanlong.webp": {
            "scale": 1.18,
            "offsetX": 29,
            "offsetY": 4
        },
        "/assets/JIANGNAN/nanqi_xiaodaocheng.webp": {
            "scale": 1.38,
            "offsetX": -8,
            "offsetY": 14
        },
        "/assets/JIANGNAN/jianghuaizhangyingyijun_zhangying.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_68.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_287.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL/song_gen_556.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/CENTRAL/song_gen_562.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/song_zhaokuangyin.webp": {
            "scale": 1.23,
            "offsetX": 31,
            "offsetY": -17
        },
        "/assets/CENTRAL/song_zhaoguangyi.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/sui_gen_433.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/WEI/liusong_tanshao.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BASHU/shuoning_gen_151.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/shuoning_gen_149.webp": {
            "scale": 1.47,
            "offsetX": 14,
            "offsetY": 12
        },
        "/assets/CENTRAL/han_d_caocan.webp": {
            "scale": 1.23,
            "offsetX": 7,
            "offsetY": 5
        },
        "/assets/WEI/hou_jin_gen_29.webp": {
            "scale": 1.16,
            "offsetX": 1,
            "offsetY": -7
        },
        "/assets/WEI/hou_jin_huangfuyu.webp": {
            "scale": 1.18,
            "offsetX": 18,
            "offsetY": -3
        },
        "/assets/MONGOL/__闲置__MONGOL_56.webp": {
            "scale": 1.15,
            "offsetX": 11,
            "offsetY": -14
        },
        "/assets/MONGOL/borjigin_tuolei.webp": {
            "scale": 1.16,
            "offsetX": 14,
            "offsetY": -34
        },
        "/assets/CENTRAL/zhe_d_zheyuqing.webp": {
            "scale": 1.19,
            "offsetX": 23,
            "offsetY": -3
        },
        "/assets/CENTRAL/yingzhou_d_liuqi.webp": {
            "scale": 1.17,
            "offsetX": 7,
            "offsetY": -14
        },
        "/assets/JIANGNAN/nanping_gao_jixing.webp": {
            "scale": 1.1,
            "offsetX": -1,
            "offsetY": -8
        },
        "/assets/VIETNAMESE/hepujiaozhiqiyilianjun_lianglong.webp": {
            "scale": 1.24,
            "offsetX": 15,
            "offsetY": -7
        },
        "/assets/WEI/tuoba_gen_376.webp": {
            "scale": 1.18,
            "offsetX": 15,
            "offsetY": -27
        },
        "/assets/XIANBEI/shangdu_wangchan.webp": {
            "scale": 1.24,
            "offsetX": 1,
            "offsetY": -6
        },
        "/assets/MONGOL/bfe3_64.webp": {
            "scale": 1.38,
            "offsetX": 18,
            "offsetY": 6
        },
        "/assets/XIANBEI/__闲置__XIANBEI_47.webp": {
            "scale": 1.23,
            "offsetX": -1,
            "offsetY": -23
        },
        "/assets/CENTRAL/__闲置__CENTRAL_377.webp": {
            "scale": 1.03,
            "offsetX": 14,
            "offsetY": -30
        },
        "/assets/CENTRAL/bfe_li_song.webp": {
            "scale": 1.43,
            "offsetX": 22,
            "offsetY": 25
        },
        "/assets/CENTRAL/gengshi_gen_141.webp": {
            "scale": 1.41,
            "offsetX": 5,
            "offsetY": -3
        },
        "/assets/CENTRAL/tang_lixiaogong.webp": {
            "scale": 1.41,
            "offsetX": 9,
            "offsetY": -18
        },
        "/assets/XIANBEI/nan_xiongnu_shizi.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_367.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/fuyu_daisu.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": -47
        },
        "/assets/CENTRAL/__闲置__CENTRAL_366.webp": {
            "scale": 0.88,
            "offsetX": 1,
            "offsetY": -40
        },
        "/assets/CENTRAL/__闲置__CENTRAL_381.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/NORTHEAST/manzhou_d_duoduo.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/wuhuan_louban.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 50
        },
        "/assets/XIANBEI/wuhuan_rongzhugui.webp": {
            "scale": 1.18,
            "offsetX": 17,
            "offsetY": -10
        },
        "/assets/XIANBEI/wuhuan_wuzhiju.webp": {
            "scale": 1.38,
            "offsetX": 2,
            "offsetY": -56
        },
        "/assets/XIANBEI/wuhuan_qiuliju.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/CENTRAL/__闲置__CENTRAL_369.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/__闲置__CENTRAL_374.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__CENTRAL_386.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/dixiang_wangjun.webp": {
            "scale": 1.25,
            "offsetX": 9,
            "offsetY": -1
        },
        "/assets/CENTRAL/dixiang_wangkuang.webp": {
            "scale": 1.13,
            "offsetX": 8,
            "offsetY": -19
        },
        "/assets/CENTRAL/__闲置__CENTRAL_358.webp": {
            "scale": 1.27,
            "offsetX": 29,
            "offsetY": -2
        },
        "/assets/CENTRAL/dixiang_gen_130.webp": {
            "scale": 1.19,
            "offsetX": 15,
            "offsetY": -8
        },
        "/assets/CENTRAL/chen_gui_gongzizhao.webp": {
            "scale": 1.31,
            "offsetX": 7,
            "offsetY": 7
        },
        "/assets/JIANGNAN/liusong_gen_381.webp": {
            "scale": 1.28,
            "offsetX": 55,
            "offsetY": -39
        },
        "/assets/JIANGNAN/liusong_gen_391.webp": {
            "scale": 1.2,
            "offsetX": 18,
            "offsetY": 8
        },
        "/assets/JIANGNAN/yangwu_lishenfu.webp": {
            "scale": 1.22,
            "offsetX": -12,
            "offsetY": -6
        },
        "/assets/JIANGNAN/yangwu_xuwen.webp": {
            "scale": 1.24,
            "offsetX": 14,
            "offsetY": -17
        },
        "/assets/JIANGNAN/yangwu_zhouben.webp": {
            "scale": 1.06,
            "offsetX": 1,
            "offsetY": -2
        },
        "/assets/CENTRAL/__闲置__CENTRAL_368.webp": {
            "scale": 1.13,
            "offsetX": -27,
            "offsetY": 20
        },
        "/assets/CENTRAL/__闲置__CENTRAL_370.webp": {
            "scale": 1.06,
            "offsetX": 7,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_371.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL/__闲置__CENTRAL_376.webp": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__CENTRAL_384.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__CENTRAL_388.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/JIANGNAN/liusong_wangzhene.webp": {
            "scale": 1.18,
            "offsetX": 14,
            "offsetY": -12
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_71.webp": {
            "scale": 1.18,
            "offsetX": 29,
            "offsetY": 6
        },
        "/assets/WEI/liusong_gen_378.webp": {
            "scale": 1.32,
            "offsetX": 5,
            "offsetY": -7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_365.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_378.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_380.webp": {
            "scale": 1.2,
            "offsetX": 13,
            "offsetY": 14
        },
        "/assets/CENTRAL/__闲置__CENTRAL_385.webp": {
            "scale": 0.94,
            "offsetX": 1,
            "offsetY": -44
        },
        "/assets/CENTRAL/__闲置__CENTRAL_387.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/__闲置__CENTRAL_359.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/song_gen_33.webp": {
            "scale": 1.12,
            "offsetX": -2,
            "offsetY": -35
        },
        "/assets/CENTRAL/__闲置__CENTRAL_360.webp": {
            "scale": 1.08,
            "offsetX": 12,
            "offsetY": -19
        },
        "/assets/CENTRAL/__多余__CENTRAL_02.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/CENTRAL/changshan_yangyanzhao.webp": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/liao_d_gen_31.webp": {
            "scale": 1.32,
            "offsetX": -2,
            "offsetY": -4
        },
        "/assets/CENTRAL/zhaowang_lun_gen_326.webp": {
            "scale": 1.31,
            "offsetX": 19,
            "offsetY": 20
        },
        "/assets/CENTRAL/__闲置__CENTRAL_361.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/chengdu_ying_gen_327.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/WEI/zhao_yi_gen_555.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/wei_guo_wangsunjia.webp": {
            "scale": 1.23,
            "offsetX": 8,
            "offsetY": 8
        },
        "/assets/CENTRAL/wei_guo_sunliangfu.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/MONGOL/xiongnu_baiyangwang.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/WEI/zhao_liusui_liusui.webp": {
            "scale": 1.36,
            "offsetX": 13,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_362.webp": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/tang_gen_447.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/han_zhao_gen_343.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -59
        },
        "/assets/WEI/han_zhao_huyanyan.webp": {
            "scale": 1.26,
            "offsetX": 22,
            "offsetY": -32
        },
        "/assets/CENTRAL/tang_gen_522_v2.webp": {
            "scale": 1.15,
            "offsetX": 20,
            "offsetY": -10
        },
        "/assets/CENTRAL/__闲置__CENTRAL_363.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/liwang_liguangbi.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/__闲置__HUGUANG_10.webp": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -42
        },
        "/assets/CENTRAL/yong_lujili.webp": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_110.webp": {
            "scale": 1.1,
            "offsetX": 11,
            "offsetY": 15
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_111.webp": {
            "scale": 1,
            "offsetX": 11,
            "offsetY": 14
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_112.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEI/ming_d_gen_708.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WEI/__闲置__WEI_134.webp": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL/tang_gen_441.webp": {
            "scale": 1.47,
            "offsetX": 5,
            "offsetY": -9
        },
        "/assets/JIANGNAN/bfe_cb_huanchu_1.webp": {
            "scale": 1.44,
            "offsetX": 1,
            "offsetY": -6
        },
        "/assets/WEI/huanchu_gen_368.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEI/caowei_gen_227.webp": {
            "scale": 1.3,
            "offsetX": 20,
            "offsetY": -10
        },
        "/assets/HUGUANG/chuguo_tangmei.webp": {
            "scale": 1.22,
            "offsetX": 10,
            "offsetY": -4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_373.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__yuwen_gen_426.webp": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_389.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL/__闲置__CENTRAL_390.webp": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": 18
        },
        "/assets/XIANBEI/__闲置__yuwen_gen_419.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/WEI/gaoqi_d_gen_425.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/WEI/gaoqi_d_gen_415.webp": {
            "scale": 1.2,
            "offsetX": 19,
            "offsetY": -6
        },
        "/assets/WEI/__闲置__WEI_129.webp": {
            "scale": 1.26,
            "offsetX": 24,
            "offsetY": 8
        },
        "/assets/WEI/gaoqi_d_xiaogui.webp": {
            "scale": 1.3,
            "offsetX": 17,
            "offsetY": -24
        },
        "/assets/WEI/gen_wangzhen.webp": {
            "scale": 1.28,
            "offsetX": 32,
            "offsetY": 5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_364.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/xingxingxia_guoxiaoke.webp": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/WEI/__闲置__WEI_130.webp": {
            "scale": 0.91,
            "offsetX": 9,
            "offsetY": -6
        },
        "/assets/WEI/pingnan_muying.webp": {
            "scale": 1.22,
            "offsetX": -8,
            "offsetY": -24
        },
        "/assets/WEI/chizhou_changyuchun.webp": {
            "scale": 1.14,
            "offsetX": 2,
            "offsetY": -28
        },
        "/assets/MONGOL/__闲置__MONGOL_57.webp": {
            "scale": 1.04,
            "offsetX": -5,
            "offsetY": -3
        },
        "/assets/MONGOL/__闲置__MONGOL_58.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/MONGOL/__闲置__MONGOL_59.webp": {
            "scale": 1.03,
            "offsetX": 6,
            "offsetY": -17
        },
        "/assets/MONGOL/wuliangha_subutai.webp": {
            "scale": 1.12,
            "offsetX": 3,
            "offsetY": 6
        },
        "/assets/MONGOL/__多余__MONGOL_02.webp": {
            "scale": 1.12,
            "offsetX": 3,
            "offsetY": 6
        },
        "/assets/MONGOL/menggu_d_baiju.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/WEI/__闲置__WEI_135.webp": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/XIANBEI/baidi_guziyuandi.webp": {
            "scale": 1.1,
            "offsetX": -6,
            "offsetY": 0
        },
        "/assets/XIANBEI/baidi_feizimiangao.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/XIANBEI/__闲置__XIANBEI_18.webp": {
            "scale": 1.08,
            "offsetX": 9,
            "offsetY": 16
        },
        "/assets/WEI/__闲置__WEI_132.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/tongzhou_liuzhiyuan.webp": {
            "scale": 1.35,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/hou_han_gen_553.webp": {
            "scale": 1.41,
            "offsetX": 64,
            "offsetY": -73
        },
        "/assets/WEI/hou_han_gen_568.webp": {
            "scale": 1.24,
            "offsetX": 10,
            "offsetY": -9
        },
        "/assets/HUGUANG/qinfeng_chu_qinfeng.webp": {
            "scale": 1.16,
            "offsetX": 8,
            "offsetY": -6
        },
        "/assets/WEI/lufang_lufang.webp": {
            "scale": 1.28,
            "offsetX": 6,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_391.webp": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/sai_gaijiayun.webp": {
            "scale": 1.27,
            "offsetX": 19,
            "offsetY": -7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_392.webp": {
            "scale": 1.09,
            "offsetX": -2,
            "offsetY": -9
        },
        "/assets/TIBET/balti_alixieerhan.webp": {
            "scale": 1.17,
            "offsetX": 29,
            "offsetY": -9
        },
        "/assets/CENTRAL/liang_d_zhangxun.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/sunwu_d_gen_265.webp": {
            "scale": 1.53,
            "offsetX": 64,
            "offsetY": -64
        },
        "/assets/CENTRAL/song_gen_634.webp": {
            "scale": 1.25,
            "offsetX": 1,
            "offsetY": -24
        },
        "/assets/NORTHEAST/manzhou_d_feiyanggu_闲置.webp": {
            "scale": 1.28,
            "offsetX": 15,
            "offsetY": -33
        },
        "/assets/JIANGNAN/jianwen_xuhuizu.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/JIANGNAN/jianwen_gen_661.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/CENTRAL/pangmeng_jun_pangmeng.webp": {
            "scale": 1.15,
            "offsetX": 1,
            "offsetY": -18
        },
        "/assets/CENTRAL/yang_hu_yanghu.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL/kong_d_ranqiu.webp": {
            "scale": 1.27,
            "offsetX": 43,
            "offsetY": -6
        },
        "/assets/CENTRAL/kong_d_kongqiu.webp": {
            "scale": 1.33,
            "offsetX": 1,
            "offsetY": 0
        },
        "/assets/CENTRAL/kong_d_jisunyiru.webp": {
            "scale": 1.31,
            "offsetX": 21,
            "offsetY": 4
        },
        "/assets/CENTRAL/kong_d_luzhaogongjichou.webp": {
            "scale": 1.39,
            "offsetX": 51,
            "offsetY": -26
        },
        "/assets/HUGUANG/__闲置__HUGUANG_11.webp": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/__闲置__WEI_136.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/WEI/chuguo_caojiu.webp": {
            "scale": 1.12,
            "offsetX": -26,
            "offsetY": -6
        },
        "/assets/HUGUANG/chuguo_chuweiwang.webp": {
            "scale": 1.22,
            "offsetX": 8,
            "offsetY": -18
        },
        "/assets/CENTRAL/han_shencha.webp": {
            "scale": 1.27,
            "offsetX": 44,
            "offsetY": -9
        },
        "/assets/CENTRAL/yuwen_gen_24.webp": {
            "scale": 1.15,
            "offsetX": 1,
            "offsetY": 2
        },
        "/assets/JIANGNAN/dongjin_gen_359.webp": {
            "scale": 1.18,
            "offsetX": 5,
            "offsetY": 7
        },
        "/assets/JIANGNAN/dongjin_gen_370.webp": {
            "scale": 1.42,
            "offsetX": 44,
            "offsetY": 18
        },
        "/assets/JIANGNAN/dongjin_gen_370_闲置.webp": {
            "scale": 1.42,
            "offsetX": 44,
            "offsetY": 18
        },
        "/assets/JIANGNAN/dongjin_gen_373_闲置.webp": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/JIANGNAN/dongjin_gen_375_闲置.webp": {
            "scale": 1.18,
            "offsetX": 12,
            "offsetY": -2
        },
        "/assets/JIANGNAN/wuyue_caogui.webp": {
            "scale": 1.31,
            "offsetX": 33,
            "offsetY": -8
        },
        "/assets/JIANGNAN/wuyue_caogui_闲置.webp": {
            "scale": 1.31,
            "offsetX": 33,
            "offsetY": -8
        },
        "/assets/JIANGNAN/wuyue_caoxin_闲置.webp": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/JIANGNAN/wuyue_qianliu_闲置.webp": {
            "scale": 0.84,
            "offsetX": 9,
            "offsetY": -4
        },
        "/assets/JIANGNAN/dongjin_gen_315.webp": {
            "scale": 1.22,
            "offsetX": -19,
            "offsetY": -47
        },
        "/assets/CENTRAL/dongjin_buchan.webp": {
            "scale": 1.23,
            "offsetX": 11,
            "offsetY": 1
        },
        "/assets/CENTRAL/wei_wangjia.webp": {
            "scale": 1.27,
            "offsetX": 16,
            "offsetY": 23
        },
        "/assets/WEI/tuoba_gen_389.webp": {
            "scale": 1.34,
            "offsetX": -25,
            "offsetY": -11
        },
        "/assets/WEI/tuoba_gen_407.webp": {
            "scale": 1.3,
            "offsetX": 24,
            "offsetY": -17
        },
        "/assets/WEI/zhangfeng_jun_zhangfeng.webp": {
            "scale": 1.34,
            "offsetX": 7,
            "offsetY": 7
        },
        "/assets/JIANGNAN/bfe_zhu_chenhao.webp": {
            "scale": 1.06,
            "offsetX": 1,
            "offsetY": -6
        },
        "/assets/CENTRAL/chagatai_genggong_闲置.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/han_d_gen_146_闲置.webp": {
            "scale": 1.2,
            "offsetX": 23,
            "offsetY": -13
        },
        "/assets/CENTRAL/you_gengyan_闲置.webp": {
            "scale": 1.18,
            "offsetX": 55,
            "offsetY": -19
        },
        "/assets/NORTHEAST/geng_gengjingzhong_闲置.webp": {
            "scale": 1.18,
            "offsetX": -22,
            "offsetY": -15
        },
        "/assets/JAPAN/asai_gen_699.webp": {
            "scale": 0.96,
            "offsetX": 1,
            "offsetY": -27
        },
        "/assets/JAPAN/oda_gen_701.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/JAPAN/oda_takigawa.webp": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/JAPAN/asai_gen_699_闲置.webp": {
            "scale": 0.96,
            "offsetX": 1,
            "offsetY": -27
        },
        "/assets/JAPAN/gen_akechi_mitsuhide_闲置.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/JAPAN/oda_gen_701_闲置.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/JAPAN/taira_pingzhisheng_闲置.webp": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JAPAN/bfe_cb_heishi_1_闲置.webp": {
            "scale": 1.38,
            "offsetX": 0,
            "offsetY": 60
        },
        "/assets/JIANGNAN/wu_wuwangzhufan.webp": {
            "scale": 1.14,
            "offsetX": -9,
            "offsetY": -11
        },
        "/assets/JIANGNAN/wu_fugai.webp": {
            "scale": 1.24,
            "offsetX": 6,
            "offsetY": -7
        },
        "/assets/JAPAN/higo_d_juchiwuguang_闲置.webp": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/JAPAN/nanchou_kitabatake_闲置.webp": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/JAPAN/yamato_nanmuzhengcheng_闲置.webp": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/XIANBEI/qifu_d_qiangui.webp": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/qifu_d_guoren.webp": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/XIANBEI/qifu_d_tanda.webp": {
            "scale": 1.36,
            "offsetX": 34,
            "offsetY": -72
        },
        "/assets/WEI/__闲置__WEI_137.webp": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/__闲置__WEI_138.webp": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/WEI/gen_wang_ji.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/WEI/dongshengwei_wangyue_闲置.webp": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/gen_wang_ji_闲置.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/WEI/yi_yuqian_闲置.webp": {
            "scale": 0.93,
            "offsetX": 24,
            "offsetY": 6
        },
        "/assets/CENTRAL/qi_guo_chunqiu_qijiangongchun.webp": {
            "scale": 1.11,
            "offsetX": 5,
            "offsetY": -10
        },
        "/assets/CENTRAL/jiangqi_gaofa.webp": {
            "scale": 1.29,
            "offsetX": 12,
            "offsetY": -14
        },
        "/assets/CENTRAL/jiangqi_guoxia.webp": {
            "scale": 1.45,
            "offsetX": 0,
            "offsetY": -94
        },
        "/assets/CENTRAL/bfe2_qi_qinggong_闲置.webp": {
            "scale": 1.29,
            "offsetX": 17,
            "offsetY": 5
        },
        "/assets/CENTRAL/bfe_cb_qi_1_闲置.webp": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/CENTRAL/__闲置__CENTRAL_393.webp": {
            "scale": 1.09,
            "offsetX": 14,
            "offsetY": 6
        },
        "/assets/WEI/fushi_shouling.webp": {
            "scale": 1.22,
            "offsetX": 21,
            "offsetY": -16
        },
        "/assets/CENTRAL/__闲置__CENTRAL_394.webp": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/WEI/fushi_gen_361.webp": {
            "scale": 1.3,
            "offsetX": 17,
            "offsetY": 1
        },
        "/assets/CENTRAL/__闲置__CENTRAL_395.webp": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/WEI/bfe_cb_fushi_4.webp": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/__闲置__CENTRAL_396.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL/__闲置__CENTRAL_397.webp": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/WEI/fuliu_jun_gen_354.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/__闲置__CENTRAL_398.webp": {
            "scale": 1.21,
            "offsetX": 21,
            "offsetY": -34
        },
        "/assets/CENTRAL/__闲置__CENTRAL_399.webp": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/CENTRAL/__闲置__CENTRAL_400.webp": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/bfe_fu_rui.webp": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/dai_chenyu_xiashuo.webp": {
            "scale": 1.24,
            "offsetX": 26,
            "offsetY": -4
        },
        "/assets/CENTRAL/tang_gen_477.webp": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/WEI/shatuo_gen_542.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/XIANBEI/hou_tang_gen_548.webp": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/tang_gen_468_v2.webp": {
            "scale": 1.31,
            "offsetX": 16,
            "offsetY": -2
        },
        "/assets/WEI/qingyuan_bd_zhoudewei_闲置.webp": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WEI/shatuo_gen_542_闲置.webp": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WEI/shatuo_likeyong_闲置.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/WEI/yingzhou_d2_licunxu_闲置.webp": {
            "scale": 0.87,
            "offsetX": 7,
            "offsetY": 4
        },
        "/assets/WEI/zhuxie_zhuxiechixin_闲置.webp": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WEI/shatuo_likeyong_v2.webp": {
            "scale": 1.3,
            "offsetX": 49,
            "offsetY": -36
        },
        "/assets/WEI/yingzhou_d2_licunxu_v2.webp": {
            "scale": 1.34,
            "offsetX": 29,
            "offsetY": -8
        },
        "/assets/WEI/shatuo_gen_542_v2.webp": {
            "scale": 1.16,
            "offsetX": 15,
            "offsetY": 3
        },
        "/assets/WESTERN/wusun_gen_85.webp": {
            "scale": 1.16,
            "offsetX": 12,
            "offsetY": -7
        },
        "/assets/WESTERN/wusun_gen_85_闲置.webp": {
            "scale": 1.16,
            "offsetX": 12,
            "offsetY": -7
        },
        "/assets/WESTERN/wusun_liejiaomi_闲置.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/WEI/__闲置__WEI_139.webp": {
            "scale": 1.28,
            "offsetX": 34,
            "offsetY": 10
        },
        "/assets/XIANBEI/bfe3_85.webp": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/WEI/__闲置__WEI_140.webp": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/XIANBEI/bfe_taobao.webp": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_75.webp": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/ying_caojingzong.webp": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -3
        }
    },
    "folderGuides": {
        "/assets/hexi/": {
            "samplePath": "",
            "eyeLineY": 0.24,
            "chestLineX": 0.5
        },
        "/assets/beifang/": {
            "samplePath": "",
            "eyeLineY": 0.24,
            "chestLineX": 0.5
        },
        "/assets/riben/": {
            "samplePath": "",
            "eyeLineY": 0.24,
            "chestLineX": 0.5
        },
        "/assets/yingqin/": {
            "samplePath": "",
            "eyeLineY": 0.24,
            "chestLineX": 0.5
        }
    }
};
