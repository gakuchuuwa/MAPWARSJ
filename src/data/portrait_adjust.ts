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
        "/assets/CENTRAL/shang_fuhao.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/CENTRAL/tang_lishimin.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/yangshao_zhoubo.png": {
            "scale": 1.22,
            "offsetX": 13,
            "offsetY": -9
        },
        "/assets/CENTRAL/yin_dixin.png": {
            "scale": 0.97,
            "offsetX": 20,
            "offsetY": -33
        },
        "/assets/KHMER/siam_nalixuan.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/CENTRAL/wuzhou_d_wuzetian.png": {
            "scale": 1.38,
            "offsetX": 1,
            "offsetY": 23
        },
        "/assets/CENTRAL/song_zhaokuangyin.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/heyuan_d_heichichangzhi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HUGUANG/chunshen_huangxie.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/dongxian_sunbin.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/JIANGNAN/wu_sunwu.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/BASHU/gouding_wubo.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/JIANGNAN/jinling_tandaoji.png": {
            "scale": 1.15,
            "offsetX": 19,
            "offsetY": -2
        },
        "/assets/BURMESE/dai_daoyingmeng.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/WEI/lingqiu_zhaowuling.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/huaiyang_zhouyafu.png": {
            "scale": 1.02,
            "offsetX": 12,
            "offsetY": 20
        },
        "/assets/HUGUANG/dacheng_chenkai.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/CENTRAL/qianzhou_lisheng.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/shangzhou_shangyang.png": {
            "scale": 1.08,
            "offsetX": 4,
            "offsetY": -8
        },
        "/assets/HEXI/shazhou_zhangyichao.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/chanzhou_chairong.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/WEI/zhuozhou_anlushan.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/WEI/linyu_wusangui.png": {
            "scale": 1.07,
            "offsetX": 11,
            "offsetY": -6
        },
        "/assets/WEI/jingdong_taohong.png": {
            "scale": 0.98,
            "offsetX": 1,
            "offsetY": -27
        },
        "/assets/CENTRAL/han_baoyuan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/BASHU/chu_guanyu.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/BASHU/jingmen_zhaoyun.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/VIETNAMESE/luoyue_zhengce.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/CENTRAL/qin_simacuo.png": {
            "scale": 1.24,
            "offsetX": 14,
            "offsetY": -2
        },
        "/assets/CENTRAL/zhou_jifa.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEI/dangzhou_qiangduan.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/fengzhou_wujie.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/WEI/jinzhou_lichengliang.png": {
            "scale": 1.08,
            "offsetX": 10,
            "offsetY": -63
        },
        "/assets/JIANGNAN/wuwu_d_lvmeng.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/JIANGNAN/ruzhou_sunjian.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/dizhou_wangyanzhang.png": {
            "scale": 0.95,
            "offsetX": 15,
            "offsetY": 6
        },
        "/assets/BASHU/baiman_gaoshengtai.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -51
        },
        "/assets/JIANGNAN/zhong_xiexuan.png": {
            "scale": 1.02,
            "offsetX": 14,
            "offsetY": 16
        },
        "/assets/WEI/huang_d_sunshuao.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/yanchuan_d_yuefei.png": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -30
        },
        "/assets/KHMER/champa_zhipenge.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/KHMER/luohu_ganmuding.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/KOREA/baiji_jiebo.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL_ASIA/tiemuer_tiemuer.png": {
            "scale": 0.98,
            "offsetX": 4,
            "offsetY": -7
        },
        "/assets/JAPAN/ashikaga_zulizunshi.png": {
            "scale": 0.96,
            "offsetX": 5,
            "offsetY": -30
        },
        "/assets/NORTHEAST/fuyu_weichoutai.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/HEXI/liangzhou_zhanggui.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/TIBET/gar_lunqinling.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/MONGOL/borjigin_tuolei.png": {
            "scale": 1.15,
            "offsetX": 11,
            "offsetY": -14
        },
        "/assets/XIANBEI/liao_d_yelvabaoji.png": {
            "scale": 1.03,
            "offsetX": 12,
            "offsetY": -6
        },
        "/assets/JAPAN/edo_dechuanjiakang.png": {
            "scale": 0.9,
            "offsetX": 7,
            "offsetY": -11
        },
        "/assets/MONGOL/wulianghai_chelingwubashen.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/HUGUANG/chendiaoyan_chendiaoyan.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/MONGOL/huige_gulipeiluo.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/NORTHEAST/bohai_dazuorong.png": {
            "scale": 1,
            "offsetX": 11,
            "offsetY": 14
        },
        "/assets/WEI/chijin_qiewangshijia.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/WEI/cao_d_caocao.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/bailang_tangzeng.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/NORTHEAST/aola_menglielun.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/NORTHEAST/dajin_wanyanaguda.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HUGUANG/heng_hetengjiao.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/NORTHEAST/eluoke_amuhaer.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/NORTHEAST/jilimi_takuna.png": {
            "scale": 0.85,
            "offsetX": 8,
            "offsetY": -14
        },
        "/assets/JIANGNAN/yue_goujian.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MONGOL/pugu_ashinaguduolu.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BASHU/fu_zhou_yanyan.png": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/NORTHEAST/manzhou_d_duoergun.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/HUGUANG/bailian_wangconger.png": {
            "scale": 1.41,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/MONGOL/keerkezi_manasi.png": {
            "scale": 1,
            "offsetX": 17,
            "offsetY": -20
        },
        "/assets/BASHU/yangzhou_wangping.png": {
            "scale": 0.91,
            "offsetX": 7,
            "offsetY": 5
        },
        "/assets/WEI/hongzhou_zhuwenzheng.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JIANGNAN/linshihong_linshihong.png": {
            "scale": 1.04,
            "offsetX": 8,
            "offsetY": 21
        },
        "/assets/BASHU/chenghan_lite.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/BASHU/shu_liubei.png": {
            "scale": 0.89,
            "offsetX": -1,
            "offsetY": -11
        },
        "/assets/liuhan/__闲置__liuhan_16.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/WEI/pingnan_muying.png": {
            "scale": 0.91,
            "offsetX": 9,
            "offsetY": -6
        },
        "/assets/BASHU/qingyi_fanchangsheng.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/JAPAN/hashiba_fengchenxiuji.png": {
            "scale": 1.06,
            "offsetX": 5,
            "offsetY": -83
        },
        "/assets/WEI/fang_guozhen_fangguozhen.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/JIANGNAN/ouyue_zouyao.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/WEI/gongsun_d_gongsundu.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/huizhou_zhugeliang.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL/xiangzhou_lvwenhuan.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/JIANGNAN/wuyue_qianliu.png": {
            "scale": 0.84,
            "offsetX": 9,
            "offsetY": -4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_12.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/tianxiong_tianchengsi.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/WEI/zhao_lianpo.png": {
            "scale": 0.85,
            "offsetX": 8,
            "offsetY": 5
        },
        "/assets/JAPAN/shimotsuke_yudougongguanggang.png": {
            "scale": 1,
            "offsetX": -4,
            "offsetY": -41
        },
        "/assets/SASANIAN/hali_gedaerzi.png": {
            "scale": 0.85,
            "offsetX": 13,
            "offsetY": 26
        },
        "/assets/WESTERN/yuchi_weichiyao.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/WESTERN/yumi_anguo.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/MONGOL/kaerka_abadaihan.png": {
            "scale": 0.99,
            "offsetX": 1,
            "offsetY": -23
        },
        "/assets/WEI/sima_d_simayi.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/JIANGNAN/quanzhou_liucongxiao.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/lizhou_d_liaohua.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/huizhou_yaosi.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/CENTRAL/xiayang_d_dengyu.png": {
            "scale": 1.1,
            "offsetX": 5,
            "offsetY": 17
        },
        "/assets/CENTRAL/pizhou_lvbu.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/WEI/hejian_gongsunzan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/BASHU/wumeng_azi.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/mengcheng_d_gaoqiong.png": {
            "scale": 1.03,
            "offsetX": 20,
            "offsetY": -18
        },
        "/assets/CENTRAL/beidi_yaochang.png": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -6
        },
        "/assets/CENTRAL/yingzhou_d_liuqi.png": {
            "scale": 1.08,
            "offsetX": -2,
            "offsetY": -35
        },
        "/assets/WEI/lu_zhangliao.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL/qi_simarangju.png": {
            "scale": 1.05,
            "offsetX": 4,
            "offsetY": 5
        },
        "/assets/KOREA/sheng_d_liyiqi.png": {
            "scale": 0.99,
            "offsetX": -2,
            "offsetY": -3
        },
        "/assets/KOREA/zhen_zhenxuan.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/xin_baiqi.png": {
            "scale": 1.03,
            "offsetX": 4,
            "offsetY": 13
        },
        "/assets/BASHU/ba_bamanzi.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/baishui_yanghuai.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/chenzhou_d_zhanghao.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/HUGUANG/jingjiang_qushisi.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/TIBET/dangchang_liangmiding.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/BASHU/daxi_ming_zhangxianzhong.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/guo_jixin.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/BASHU/miao_amishi.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BASHU/liao_houhongyuan.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/WEI/ran_d_ranshouzhong.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/JIANGNAN/zhangshicheng_zhangshicheng.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/chaozhou_d_mafa.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/WEI/qu_d_quyi.png": {
            "scale": 0.84,
            "offsetX": 5,
            "offsetY": -40
        },
        "/assets/BASHU/sou_gaodingyuan.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/BASHU/shuixi_anbangyan.png": {
            "scale": 0.96,
            "offsetX": 25,
            "offsetY": 4
        },
        "/assets/BASHU/chen2_zhaofan.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/BASHU/langzhou_zhangfei.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JIANGNAN/yuzhou_zuti.png": {
            "scale": 0.84,
            "offsetX": 1,
            "offsetY": 4
        },
        "/assets/WEI/xiang_d_xiangdakun.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/BASHU/yang_bozhou_yangyinglong.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/zuo_d_wufu.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 43
        },
        "/assets/CENTRAL_ASIA/wuhu_dukake.png": {
            "scale": 0.94,
            "offsetX": 2,
            "offsetY": 5
        },
        "/assets/CENTRAL_ASIA/yada_ahexiong.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WESTERN/yiwu_hanshen.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/sogdian_dewasitiqi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL_ASIA/shi_clan_moheduotutun.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/TIBET/guge_chizhaxichabade.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL_ASIA/kazakh_hasimu.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WESTERN/tuoming_tuomin.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/CENTRAL_ASIA/shule_aersilan.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/SASANIAN/kalan_suhela.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL_ASIA/jie_sijinti.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/TIBET/faqiang_niechizanpu.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WESTERN/pishan_daihu.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MUGHAL/baha_gaiwamu.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_05.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/duanzhou_d_caojin.png": {
            "scale": 0.89,
            "offsetX": 16,
            "offsetY": 6
        },
        "/assets/zhaosong/__闲置__zhaosong_24.png": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -14
        },
        "/assets/CENTRAL/__闲置__CENTRAL_43.png": {
            "scale": 0.94,
            "offsetX": 3,
            "offsetY": 7
        },
        "/assets/WEI/shatuo_likeyong.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/BASHU/mi_mizhu.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__CENTRAL_40.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/CENTRAL/yaozhou_limaozhen.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_41.png": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/zhe_d_zheyuqing.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/wanzhou_shangguankui.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/zi_changhong.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WEI/gaoqi_d_gaohuan.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WEI/sunqin_sunchuanting.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/suzhou_d_shikefa.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEI/ming_d_zhudi.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/JIANGNAN/jinan_tiexuan.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -55
        },
        "/assets/daming/__闲置__JIANGNAN_22.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": -78
        },
        "/assets/daming/__闲置__daming_14.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/KHMER/basha_d_daogengmeng.png": {
            "scale": 1.23,
            "offsetX": -31,
            "offsetY": 51
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_21.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/CENTRAL/kunming_yi_lucheng.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_26.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/WEI/mu_lijiang_muzeng.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BURMESE/pyu_moluo.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/WEI/shuizhen_qudaren.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/BURMESE/hantawadi_mangyinglong.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/WESTERN/humi_zhentan.png": {
            "scale": 1.06,
            "offsetX": 4,
            "offsetY": -4
        },
        "/assets/WEI/chile_hulvjin.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEI/erzhu_erzhurong.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/HEXI/__闲置__HEXI_14.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/HEXI/__闲置__HEXI_20.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HEXI/__闲置__HEXI_15.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/xingxingxia_guoxiaoke.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/XIANBEI/da_yuan_kuokuotiemuer.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HEXI/yingli_jilasiyi.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/HEXI/__闲置__HEXI_05.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/JAPAN/totomi_jiujingzhongci.png": {
            "scale": 0.97,
            "offsetX": 3,
            "offsetY": -28
        },
        "/assets/JAPAN/__闲置__JAPAN_06.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JAPAN/__闲置__JAPAN_08.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -47
        },
        "/assets/JAPAN/__闲置__JAPAN_09.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JAPAN/__闲置__JAPAN_14.png": {
            "scale": 1.12,
            "offsetX": 21,
            "offsetY": -11
        },
        "/assets/JAPAN/aizu_pushengshixiang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/JAPAN/anmei_yuwandaqin.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/JAPAN/higo_d_juchiwuguang.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/JAPAN/iyo_d_cunshangwuji.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JAPAN/izumo_shanzhonglujie.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -55
        },
        "/assets/JAPAN/jinchuan_jinchuanyiyuan.png": {
            "scale": 1.07,
            "offsetX": 21,
            "offsetY": -14
        },
        "/assets/JAPAN/kai_wutianxinxuan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/JAPAN/kakizaki_liqiqingguang.png": {
            "scale": 0.92,
            "offsetX": 1,
            "offsetY": -2
        },
        "/assets/JAPAN/mino_dagujiji.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/JAPAN/otomo_d_lihuadaoxue.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/JAPAN/owari_zhitianxinchang.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -39
        },
        "/assets/JAPAN/sagami_beitiaoshikang.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/JAPAN/sanada_d_zhentianxingcun.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/JAPAN/satsuma_daojinjiajiu.png": {
            "scale": 0.91,
            "offsetX": 6,
            "offsetY": -22
        },
        "/assets/JAPAN/suwa_d_zoufanglaizhong.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/JAPAN/taira_pingzhisheng.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JAPAN/zhuqian_shaoerzineng.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/JIANGNAN/fu2_zhoudi.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEI/hu_d_husansheng.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JIANGNAN/jiang_s_huanggai.png": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/JIANGNAN/jiujiang_zhouyu.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JIANGNAN/lujian_zhanghuangyan.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/WEI/qian_d_yudayou.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JIANGNAN/shanyue_sunce.png": {
            "scale": 0.99,
            "offsetX": 3,
            "offsetY": -26
        },
        "/assets/CENTRAL/wan_liuyuan.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/wan_lukang.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/CENTRAL/wang_s_wanghua.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/NORTHEAST/wenling_shilang.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/xie_xiefangde.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/JIANGNAN/yezongliu_yezongliu.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/JIANGNAN/ying_caojingzong.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/KOREA/chungju_d_quanli.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/KOREA/danluo_jintongjing.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/KOREA/donghui_nanlv.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/KOREA/gaya_jinshoulu.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/KOREA/hui_bunaihou.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/KOREA/jingcheng_d_yuyouzhao.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/KOREA/joseon_lichenggui.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/lelang_wangqi.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/NORTHEAST/luzhou_zhangwenxiu.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/KOREA/naju_d_wangjian_wangye.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/KOREA/sambyeol_lishunchen.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/KOREA/ssangseong_cuiying.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/KOREA/ssangseong_lizichun.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BASHU/buyi_d_weichaoyuan.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/HUGUANG/cen_d_cenmeng.png": {
            "scale": 1.21,
            "offsetX": 17,
            "offsetY": 11
        },
        "/assets/WEI/yangshe_yangshezhi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/BASHU/dongzu_wumian.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/HUGUANG/guangzhou_liuyin.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/KHMER/linyi_fanyangmai.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/HUGUANG/longwu_huangdaozhou.png": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/XIANBEI/miao_qing_yangwanzhe.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/shen_shenbo.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/yan_leyi.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/guide_d_xiaohe.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/HUGUANG/yingzhou_liuyan.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/litang/__闲置__litang_05.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/suzhou_huoqubing.png": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": -11
        },
        "/assets/CENTRAL/ningkou_liling.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/dongsheng_weishang.png": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": -74
        },
        "/assets/CENTRAL/dixiang_wangmang.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/quli_chentang.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/NORTHEAST/qinghai_yuezhongqi.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/NORTHEAST/dawoer_baerdaqi.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/NORTHEAST/wula_buzhantai.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/manqing/__闲置__manqing_06.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/CENTRAL/pinghai_laihuer.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/qingyuan_bd_zhoudewei.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/NORTH/__闲置__NORTH_04.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WEI/guzhu_tianyu.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/haixi_nvzhen_baiyindali.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/NORTHEAST/heishui_nishuli.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/NORTHEAST/jilin_fujun.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/XIANBEI/keerqin_aoba.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/NORTHEAST/kuye_kuye_qichayi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/mao_wenlong_maowenlong.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/NORTHEAST/nifuhe_baerhudai.png": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/nuergan_kangwang.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/NORTHEAST/suolun_bomuboguoer.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/NORTHEAST/sushen_tudiji.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/NORTHEAST/wure_wuzhaodu.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/NORTHEAST/yehe_jintaiji.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/NORTHEAST/dongping_langtan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/panjun/__闲置__panjun_24.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/panjun/__闲置__PANJUN_14.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/panjun/__闲置__PANJUN_18.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WEI/baibo_guotai.png": {
            "scale": 1,
            "offsetX": 11,
            "offsetY": 20
        },
        "/assets/CENTRAL/dashun_lizicheng.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/panjun/__闲置__PANJUN_04.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/LINGNAN/__闲置__WESTERN_24.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/panjun/__闲置__PANJUN_12.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/TIBET/gar_kham_dengbazeren.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/bayegu_qulishi.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/MONGOL/bulat_beiduanchaer.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/MONGOL/buriat_tumenjiergale.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/MONGOL/dingling_weilu.png": {
            "scale": 1.22,
            "offsetX": 27,
            "offsetY": -7
        },
        "/assets/CENTRAL_ASIA/geluolu_chisipijia.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MONGOL/heisha_d_houlihu.png": {
            "scale": 0.9,
            "offsetX": 8,
            "offsetY": 2
        },
        "/assets/MONGOL/huyan_peicen.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/TIBET/ali_gandancaiwang.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/TIBET/gongbu_gongbumangbuzhi.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/MONGOL/kiyad_yesugai.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/XIANBEI/kumo_xiwanghuilibao.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/XIANBEI/kumoxi_ahuihui.png": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TIBET/pazhu_redangunsangpa.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/MONGOL/naiman_taiyanghan.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/MONGOL/nuoyan_d_sanyinnuoyan.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/TIBET/niang_suonanjiabo.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/XIANBEI/ongut_alawusi.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/XIANBEI/qidan_shulvping.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/MONGOL/shiwei_saihou.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/XIANBEI/sunite_sousai.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/MONGOL/tatar_mieguzhen.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/XIANBEI/tumed_andahan.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/MONGOL/tumengken_tumengken.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/MONGOL/tushetu_tuxietuhan.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/TIBET/kangba_suonuomugunbu.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WESTERN/qiuci_baiba.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/XIANBEI/wuzhumuqin_duoerji.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/TIBET/__闲置__TIBET_06.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/TIBET/xihai_d_fulianchou.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/MONGOL/yaoluoge_yaoluogepusa.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/XIANBEI/yuan_d_hubilie.png": {
            "scale": 1.13,
            "offsetX": 4,
            "offsetY": -14
        },
        "/assets/MONGOL/yujiulu_yujiulv.png": {
            "scale": 1.25,
            "offsetX": 18,
            "offsetY": -3
        },
        "/assets/TIBET/tuyu_d_kualv.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/zhadalan_zhamuhe.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/MONGOL/zhuerqi_sachabieqi.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/XIANBEI/tufa_d_tufanutan.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/TIBET/gongtang_gongtangcang.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/TIBET/bailan_pabala.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/TIBET/dalung_sangjiwen.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/dulan_dashibatuer.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/TIBET/fuguo_yizeng.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/gandenpozhang_dibasangjiejiacuo.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TIBET/jinchuan_g_shaluoben.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/NORTHEAST/kalun_dexinga.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/TIBET/karmapa_queyingduoji.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/WESTERN/keliya_fuduxin.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TIBET/khyungpo_qiongbobangse.png": {
            "scale": 1,
            "offsetX": 32,
            "offsetY": 5
        },
        "/assets/TIBET/kongsa_kongsayiduo.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/TIBET/tubo_songzanganbu.png": {
            "scale": 1.05,
            "offsetX": 14,
            "offsetY": 5
        },
        "/assets/TIBET/yangtong_chisongdezan.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JIANGNAN/bailong_suomai.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MONGOL/duerbote_duerbote_taiji.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL_ASIA/kala_satuke.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/WESTERN/ruoqiang_quhulai.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/WESTERN/xiye_zihe.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/wuzhou/__闲置__wuzhou_02.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/wuzhou/__闲置__wuzhou_04.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/wuzhou/__闲置__wuzhou_08.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/wuzhou/__闲置__wuzhou_10.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/wuzhou/__闲置__wuzhou_11.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/wuzhou/__闲置__wuzhou_14.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/wuzhou/__闲置__wuzhou_15.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/wuzhou/__闲置__wuzhou_16.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/wuzhou/__闲置__wuzhou_18.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/wuzhou/__闲置__wuzhou_19.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/xianqin/__闲置__xianqin_06.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/xianqin/__闲置__xianqin_08.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/xianqin/__闲置__xianqin_11.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/yingqin/__闲置__yingqin_01.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/yingqin/__闲置__yingqin_04.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/yingqin/__闲置__yingqin_05.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/yingqin/__闲置__yingqin_06.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/yingqin/__闲置__yingqin_08.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/yingqin/__闲置__yingqin_09.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/yingqin/__闲置__yingqin_10.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/ruo_wangjian.png": {
            "scale": 1.05,
            "offsetX": 4,
            "offsetY": 11
        },
        "/assets/CENTRAL/sizhou_hanshizhong.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/CENTRAL/tingzhou_d_chenmin.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/zaoyang_d_menggong.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/zhaosong/__闲置__zhaosong_17.png": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": 24
        },
        "/assets/CENTRAL/changshaguo_xinqiji.png": {
            "scale": 0.9,
            "offsetX": 3,
            "offsetY": -39
        },
        "/assets/CENTRAL/luoping_zhangshijie.png": {
            "scale": 1.15,
            "offsetX": 7,
            "offsetY": 24
        },
        "/assets/CENTRAL/chagatai_genggong.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/xiutu_jinridi.png": {
            "scale": 0.95,
            "offsetX": 15,
            "offsetY": 18
        },
        "/assets/NORTHEAST/weiyuan_d_niangengyao.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/HEXI/lushui_dongzhuo.png": {
            "scale": 1.13,
            "offsetX": 12,
            "offsetY": -31
        },
        "/assets/WEI/bozhou_d_yujin.png": {
            "scale": 1.03,
            "offsetX": 7,
            "offsetY": 27
        },
        "/assets/CENTRAL/shanzhou_wangzhongsi.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WEI/tujia_d_qinliangyu.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/CENTRAL/__闲置__CENTRAL_42.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/xianqin/__闲置__xianqin_15.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/HUGUANG/xichu_xiangyu.png": {
            "scale": 1.26,
            "offsetX": -29,
            "offsetY": -30
        },
        "/assets/liuhan/__闲置__liuhan_13.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/VIETNAMESE/jing_dingbuling.png": {
            "scale": 1.05,
            "offsetX": -1,
            "offsetY": 21
        },
        "/assets/CENTRAL/zhuoshi_gaopian.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/JIANGNAN/liu_yingbu.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JIANGNAN/ouyang_ouyangwei.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/sui_yangjian.png": {
            "scale": 1.05,
            "offsetX": 13,
            "offsetY": -12
        },
        "/assets/JIANGNAN/danyang_huanwen.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JIANGNAN/yidou_luxun.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/heng1_yangye.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_01.png": {
            "scale": 0.79,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/CENTRAL/yiyang_d_mengzongzheng.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/HEXI/yuezhi_xihou.png": {
            "scale": 1.16,
            "offsetX": -10,
            "offsetY": -7
        },
        "/assets/LINGNAN/__闲置__LINGNAN_15.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/VIETNAMESE/leloi.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WEI/liuzhou_shenxiyi.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/HUGUANG/minyue_wuzhu.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JIANGNAN/zhongxiang_ganning.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BENGALIS/ahaomu_laqite.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/BURMESE/jingpozu_zaodan.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/BASHU/shuizu_panxinjian.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/NORTHEAST/wazu_banhongwang.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/BASHU/dali_duansiping.png": {
            "scale": 0.99,
            "offsetX": 10,
            "offsetY": 5
        },
        "/assets/LINGNAN/__闲置__LINGNAN_08.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/sunwu_d_sunquan.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/HUGUANG/xushouhui_zhaopusheng.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BURMESE/dongxu_mangruiti.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/NORTHEAST/xining_yangyingju.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/panjun/__闲置__PANJUN_20.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/JIANGNAN/shuntian_linshuangwen.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/zhaosong/__闲置__zhaosong_15.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/hao_d_weirui.png": {
            "scale": 1.01,
            "offsetX": 13,
            "offsetY": 6
        },
        "/assets/LINGNAN/__闲置__LINGNAN_11.png": {
            "scale": 0.93,
            "offsetX": -13,
            "offsetY": 26
        },
        "/assets/HUGUANG/nong2_nongzhigao.png": {
            "scale": 0.95,
            "offsetX": -10,
            "offsetY": 21
        },
        "/assets/HEXI/__闲置__HEXI_07.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/li_lx_d_liguang.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/HEXI/__闲置__HEXI_09.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/wei2_hunjian.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/HUGUANG/mi_chu_xionglv.png": {
            "scale": 0.9,
            "offsetX": 15,
            "offsetY": -13
        },
        "/assets/CENTRAL/lulin_liuxiu.png": {
            "scale": 1.07,
            "offsetX": 10,
            "offsetY": 0
        },
        "/assets/CENTRAL/shaozhou_zhangzhensun.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/li_s_mayuan.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/fushi_wangmeng.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/LINGNAN/__闲置__LINGNAN_12.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/HUGUANG/monong_anong.png": {
            "scale": 0.79,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL_ASIA/seljuq_sangjiaer.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/HEXI/__闲置__HEXI_10.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/CENTRAL/qing_quduan.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_28.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/WEI/luming_luxiangsheng.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/daming/__闲置__daming_09.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/WEI/huai_zhuyuanzhang.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/HEXI/__闲置__HEXI_16.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/HEXI/xiazhou_lijiqian.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/guazhou_zhangshougui.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/HEXI/dangxiang_liyuanhao.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/pingyuan_yanzhenqing.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_05.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/WEI/tongzhou_liuzhiyuan.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JIANGNAN/she_ethnic_leiwanxing.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/HUGUANG/wuling_xiangdancheng.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/LINGNAN/__闲置__LINGNAN_13.png": {
            "scale": 0.82,
            "offsetX": 10,
            "offsetY": 9
        },
        "/assets/CENTRAL/bing_liji.png": {
            "scale": 0.88,
            "offsetX": 1,
            "offsetY": -40
        },
        "/assets/VIETNAMESE/dayue_chenguojun.png": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": 3
        },
        "/assets/CENTRAL/loufan_xuerengui.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/cangzhou_liurengong.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/JIANGNAN/taiping_shidakai.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/panjun/__闲置__PANJUN_22.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/woye_huangfugui.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/JIANGNAN/chuzhou_d_huangfuhui.png": {
            "scale": 1.43,
            "offsetX": 10,
            "offsetY": 27
        },
        "/assets/CENTRAL/jingzhou_gs_huangfusong.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_27.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__CENTRAL_29.png": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/__闲置__CENTRAL_30.png": {
            "scale": 1.26,
            "offsetX": 21,
            "offsetY": -34
        },
        "/assets/CENTRAL/__闲置__CENTRAL_31.png": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/XIANBEI/chahar_yantiemuer.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HEXI/xianlingqiang_dianling.png": {
            "scale": 1.09,
            "offsetX": 8,
            "offsetY": -2
        },
        "/assets/MONGOL/oirat_ming_gaerdan.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MONGOL/wala_yexian.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/STEPPE/__闲置__STEPPE_47.png": {
            "scale": 1.05,
            "offsetX": 4,
            "offsetY": -7
        },
        "/assets/MONGOL/wuliangha_subutai.png": {
            "scale": 1.03,
            "offsetX": 6,
            "offsetY": -17
        },
        "/assets/JAPAN/nanbu_nanbuqingzheng.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/yuwen_yuwentai.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/WEI/shizhao_d_shihu.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/yingzhou_ying_d_muronghuang.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/XIANBEI/dingzhou_d_murongchui.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/MONGOL/huite_amuersana.png": {
            "scale": 1.15,
            "offsetX": 10,
            "offsetY": 3
        },
        "/assets/NORTHEAST/wuji_yilizhi.png": {
            "scale": 1.14,
            "offsetX": 7,
            "offsetY": 3
        },
        "/assets/XIANBEI/murong_murongke.png": {
            "scale": 0.85,
            "offsetX": 3,
            "offsetY": 10
        },
        "/assets/NORTHEAST/yeren_nvzhen_boke.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/KOREA/huimo_gaoyanshou.png": {
            "scale": 1.12,
            "offsetX": 3,
            "offsetY": -7
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_14.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/XIANBEI/xiongding_murongyong.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/XIANBEI/baidi_baidizi.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WESTERN/cheshihou_angui.png": {
            "scale": 0.93,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/WEI/wudu_dengai.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/JAPAN/fujiwara_yuanyijing.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JAPAN/__闲置__JAPAN_17.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/XIANBEI/mushi_muchong.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -52
        },
        "/assets/JIANGNAN/xiao_d_xiaoyan.png": {
            "scale": 1.1,
            "offsetX": 4,
            "offsetY": -30
        },
        "/assets/CENTRAL/song2_houjunji.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/liwang_liguangbi.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/CENTRAL/jiashi_wangxuance.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/WEI/tuoba_tuobagui.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/XIANBEI/yunzhong_tuobaliwei.png": {
            "scale": 1.13,
            "offsetX": -22,
            "offsetY": 28
        },
        "/assets/XIANBEI/xianbei_tuobamao.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/STEPPE/__闲置__STEPPE_56.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL/pugu_puguhuaien.png": {
            "scale": 1.03,
            "offsetX": 3,
            "offsetY": -21
        },
        "/assets/WEI/yao_liuyuan.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/zangke_xielongyu.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_17.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/WESTERN/xiliao_yelvdashi.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/KOREA/xuantu_yuangaisuwen.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/yizhou_wanyanloushi.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/NORTHEAST/dazhen_wanyantiege.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/NORTHEAST/jurchen_wanyanzongbi.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_28.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/mohe_wanyanzonghan.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/WEI/xuan_xuda.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/shixing_houandou.png": {
            "scale": 1,
            "offsetX": 14,
            "offsetY": -8
        },
        "/assets/WEI/yingzhou_d2_licunxu.png": {
            "scale": 0.87,
            "offsetX": 7,
            "offsetY": 4
        },
        "/assets/XIANBEI/kang_liangshidou.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/shuofang_weiqing.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL_ASIA/kawusi_haidaer.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WEI/dai_d_shijingtang.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/tuerhute_wobaxi.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/WEI/shanrong_lanyu.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JAPAN/__闲置__JAPAN_21.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/JAPAN/aki_maoliyuanjiu.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JAPAN/jibei2_qingshuizongzhi.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/pulei_dougu.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/XIANBEI/merkit_boyan.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL/zhongshan_yangaoqing.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/__多余__CENTRAL_01.png": {
            "scale": 1.15,
            "offsetX": 13,
            "offsetY": 27
        },
        "/assets/WEI/jiyuan_huluguang.png": {
            "scale": 0.93,
            "offsetX": 9,
            "offsetY": -5
        },
        "/assets/MONGOL/kelie_zhaheganbu.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/MONGOL/xijue_ganyanshou.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL/hezhou_wangjian.png": {
            "scale": 1,
            "offsetX": 14,
            "offsetY": 7
        },
        "/assets/BASHU/cuanshi_cuanlongyan.png": {
            "scale": 0.8809,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/NORTH/__闲置__NORTH_03.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/wangyan_wangyan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/JAPAN/haikou_wangzhi.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/shenshi_wentianxiang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/HUGUANG/zhuang_d_washifuren.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__CENTRAL_32.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/JIANGNAN/wang_d_liuyu.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HUGUANG/shaozhou_d_mayin.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JIANGNAN/yue_d_lusu.png": {
            "scale": 1.11,
            "offsetX": -1,
            "offsetY": -3
        },
        "/assets/CENTRAL/kong_d_caogui.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/NORTHEAST/gumie_liuyu.png": {
            "scale": 1.1,
            "offsetX": 14,
            "offsetY": -8
        },
        "/assets/WEI/cai_lishuo.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/NORTHEAST/agui.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL/__闲置__CENTRAL_33.png": {
            "scale": 0.71,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/hongnong_jun_yangsu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/weihaiwei_sudingfang.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_34.png": {
            "scale": 0.96,
            "offsetX": 12,
            "offsetY": -6
        },
        "/assets/HUGUANG/guizhou_lidingguo.png": {
            "scale": 0.85,
            "offsetX": 4,
            "offsetY": -1
        },
        "/assets/CENTRAL/juandu_peixingjian.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL/lingwu_guoziyi.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/hepan_gaoxianzhi.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/WEI/chizhou_changyuchun.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/JIANGNAN/fangla_fangla.png": {
            "scale": 1.26,
            "offsetX": -8,
            "offsetY": -38
        },
        "/assets/BASHU/luodian_shexiang.png": {
            "scale": 0.77,
            "offsetX": 1,
            "offsetY": -4
        },
        "/assets/BASHU/nanzhao_geluofeng.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/dian_cuanchongdao.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/SASANIAN/guzgan_abuhalisi.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/mamon_mameng.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_97.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL_ASIA/jiazini_mahamaode.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/nongzhigao_huangshimi.png": {
            "scale": 1.03,
            "offsetX": 14,
            "offsetY": 24
        },
        "/assets/JIANGNAN/taizhou_libian.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/JAPAN/gonggu_gonggudaozhu.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/daming/__闲置__daming_13.png": {
            "scale": 0.98,
            "offsetX": 9,
            "offsetY": -38
        },
        "/assets/WEI/yi_yuqian.png": {
            "scale": 0.97,
            "offsetX": 14,
            "offsetY": 6
        },
        "/assets/CENTRAL/jiaodong_tiandan.png": {
            "scale": 0.92,
            "offsetX": 32,
            "offsetY": -49
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_27.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/MONGOL/jalair_muhuali.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/baiyang_mengtian.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_19.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/JIANGNAN/yang_zhou_yangxingmi.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/BURMESE/pagan_anulvtuo.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/TIBET/duomi_lunkongre.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/galangdiba_wangqindundui.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/NORTHEAST/mingzheng_jianzandechang.png": {
            "scale": 0.78,
            "offsetX": 6,
            "offsetY": 8
        },
        "/assets/WEI/hani_d_zhebi.png": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/WEI/zu_d_yuanchonghuan.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/zhaosong/__闲置__zhaosong_18.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/CENTRAL/yanzhou_zhongshiheng.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/zhaosong/__闲置__zhaosong_16.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/zhaosong/__闲置__zhaosong_20.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/zhaosong/__闲置__zhaosong_21.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/zhaosong/__闲置__zhaosong_22.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/zhaosong/__闲置__zhaosong_27.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/huan_zhongshidao.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/XIANBEI/dongdan_yelvbei.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/XIANBEI/houliao_yelvliuge.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/XIANBEI/yel_yelvxiuge.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/CENTRAL/__闲置__CENTRAL_36.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/JIANGNAN/tongma_taishici.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/CENTRAL/huangwang_huangchao.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/BASHU/dianguo_zhuangqiao.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL_ASIA/jibin_jianisejia.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JAPAN/__闲置__JAPAN_24.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/JAPAN/echigo_shangshanqianxin.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/JAPAN/iga_d_baididanbo.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/panjun/__闲置__PANJUN_23.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/MALAY/ketagalan_huangqingyun.png": {
            "scale": 0.94,
            "offsetX": 7,
            "offsetY": 28
        },
        "/assets/CENTRAL_ASIA/chuyue_shatuonasu.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/JAPAN/__闲置__JAPAN_26.png": {
            "scale": 0.84,
            "offsetX": 7,
            "offsetY": -20
        },
        "/assets/JAPAN/date_d_yidazhengzong.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/HUGUANG/liren_funanshe.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/leizhou_limao.png": {
            "scale": 1.02,
            "offsetX": 30,
            "offsetY": -9
        },
        "/assets/CENTRAL/xinjiang_maji.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BASHU/qingqiang_jiangwei.png": {
            "scale": 1,
            "offsetX": -13,
            "offsetY": -16
        },
        "/assets/BASHU/ailao_leilao.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_20.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/KHMER/zhancheng_zhimin.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/gaoliang_geshuhan.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_26.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/CENTRAL/yuan_cj_d_lishuo.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/liang_d_zhangxun.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/weizhou_weigao.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/WEI/dayu_wangshouren.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/manqing/__闲置__NORTHEAST_30.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -62
        },
        "/assets/CENTRAL/jilizhou_chengmingzhen.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/__闲置__CENTRAL_22.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/__闲置__CENTRAL_19.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/qi_d_qijiguang.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -56
        },
        "/assets/daming/__闲置__JIANGNAN_20.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/yang_aner_yangan.png": {
            "scale": 1.21,
            "offsetX": 10,
            "offsetY": -18
        },
        "/assets/MONGOL/rouran_shelun.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/HUGUANG/nanyue_zhaotuo.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -42
        },
        "/assets/HUGUANG/yong_lujili.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -42
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_98.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/MONGOL/dzungar_galedanceling.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/CENTRAL/__闲置__CENTRAL_39.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/BASHU/cangsong_machao.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/xianqin/__闲置__xianqin_36.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/xianqin/__闲置__xianqin_34.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/daming/__闲置__JIANGNAN_21.png": {
            "scale": 1.1,
            "offsetX": 6,
            "offsetY": 3
        },
        "/assets/JIANGNAN/ming_zheng_zhengchenggong.png": {
            "scale": 0.99,
            "offsetX": 10,
            "offsetY": -2
        },
        "/assets/WEI/wei_wuqi.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/WEI/jin_xianzhen.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/xianqin/__闲置__xianqin_29.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/xianqin/__闲置__xianqin_30.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/xianqin/__闲置__xianqin_31.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/NORTHEAST/xiqin_wanyanchenheshang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/MONGOL/choros_tuohuan.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/guangxin_shixie.png": {
            "scale": 0.82,
            "offsetX": 1,
            "offsetY": -12
        },
        "/assets/JAPAN/__闲置__JAPAN_27.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/JAPAN/chosokabe_changzongwobuyuanqin.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/litang/__闲置__litang_10.png": {
            "scale": 1.07,
            "offsetX": 11,
            "offsetY": -5
        },
        "/assets/xianqin/__闲置__xianqin_33.png": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/TIBET/lang_clan_jiangqujianzan.png": {
            "scale": 1.07,
            "offsetX": 12,
            "offsetY": -15
        },
        "/assets/STEPPE/__闲置__STEPPE_69.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_36.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MONGOL/manghuti_weidaer.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/HUGUANG/chenli_d_zuoxianwang.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/HEXI/weiming_weiminglinggong.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/MONGOL/mengwu_hebulehan.png": {
            "scale": 1.05,
            "offsetX": -18,
            "offsetY": -28
        },
        "/assets/zhaosong/__闲置__zhaosong_25.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/didao_wangshao.png": {
            "scale": 0.92,
            "offsetX": 19,
            "offsetY": 0
        },
        "/assets/TIBET/daca_dacajilong.png": {
            "scale": 1.1,
            "offsetX": 23,
            "offsetY": 14
        },
        "/assets/BASHU/kui_gongsunshu.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/lai_wangshifan.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/BASHU/cong_puhu.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/HUGUANG/ruochu_doulian.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_20.png": {
            "scale": 0.76,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/TIBET/xiaobolu_meijinmang.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -53
        },
        "/assets/xianqin/__闲置__xianqin_37.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/HEXI/quanrong_yiquhai.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/CENTRAL/chimei_fanchong.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL_ASIA/badakhshan_yaerbeige.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/JAPAN/__闲置__JAPAN_28.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/JAPAN/yizhi_beigou.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JAPAN/osumi_ganfujianxu.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/JAPAN/__闲置__JAPAN_30.png": {
            "scale": 1.11,
            "offsetX": 22,
            "offsetY": -8
        },
        "/assets/JAPAN/so_zongyizhi.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_37.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/NORTHEAST/maomingan_suoetu.png": {
            "scale": 1,
            "offsetX": 13,
            "offsetY": -25
        },
        "/assets/KOREA/xinluo_jinyuxin.png": {
            "scale": 0.89,
            "offsetX": 2,
            "offsetY": 0
        },
        "/assets/KOREA/__闲置__KOREA_09.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/KOREA/goryeo_jianghanzan.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/BURMESE/xingwei_hanba.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/NORTHEAST/adao_d_mafushou.png": {
            "scale": 1.11,
            "offsetX": 1,
            "offsetY": -23
        },
        "/assets/liuhan/__闲置__liuhan_23.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/BASHU/shengmiao_baoli.png": {
            "scale": 0.94,
            "offsetX": 5,
            "offsetY": -2
        },
        "/assets/HEXI/yangguan_lihao.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/__闲置__CENTRAL_44.png": {
            "scale": 0.76,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/xianqin/__闲置__xianqin_38.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/wuzhou/__闲置__wuzhou_20.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/JAPAN/__闲置__JAPAN_32.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/JAPAN/kaga_d_xiajianlailian.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/wuzhou/__闲置__wuzhou_25.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/liuhan/__闲置__liuhan_24.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/daming/__闲置__JIANGNAN_23.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/wuzhou/__闲置__wuzhou_22.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/wuzhou/__闲置__wuzhou_23.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/CENTRAL/__闲置__CENTRAL_45.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/wuzhou/__闲置__wuzhou_24.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/BASHU/yueyi_zhangyi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/CENTRAL_ASIA/mangshi_mangewang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/CUMAN/xiemian_xiemianwang.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/SASANIAN/xierwan_farukusha.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ORIE/dedan_dedanwang.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/MACEDONIAN/beileinisi_tuolemiershi.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ORIE/nabatai_aleitasi.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/SASANIAN/ansxi_aershake.png": {
            "scale": 1.1,
            "offsetX": 2,
            "offsetY": 26
        },
        "/assets/ORIE/guyashu_shamushi.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/FRANKS/jialatai_deaota.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/aiaoniya_alisita.png": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CUMAN/kesa_bulan.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/aiji_lameisisi.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__闲置__PERSIAN_03.png": {
            "scale": 1.03,
            "offsetX": 7,
            "offsetY": 2
        },
        "/assets/CENTRAL/dang_d_zhuwen.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__CENTRAL_46.png": {
            "scale": 0.96,
            "offsetX": 13,
            "offsetY": 7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_47.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/SASANIAN/saerbadaer_lazhake.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_29.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/PERSIAN/aqimeinide_daliushi.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/SASANIAN/safawei_d_abasi.png": {
            "scale": 1.04,
            "offsetX": 13,
            "offsetY": -8
        },
        "/assets/BYZANTINE/bendou_alikesai.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/TURKS/heti_muwatali.png": {
            "scale": 1.29,
            "offsetX": -9,
            "offsetY": 0
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_21.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/TURKS/fulijiya_maidasi.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/TURKS/ldiya_keluoyisi.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/GREECE/pajiama_oumainisi.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/BYZANTINE/bitiniya_diaoduoer.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_55.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/TURKS/luomu_jilijie.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/MACEDONIAN/sailiugu_antiaoke.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/ORIE/womaya_muaweiye.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_42.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/ORIE/xibolai_dawei.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/MACEDONIAN/tuolemi_tuolemi.png": {
            "scale": 1.55,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_39.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ORIE/jialedi_nibujianisa.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/ORIE/paermila_zhinuobiya.png": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": 5
        },
        "/assets/litang/__闲置__litang_14.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_02.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ORIE/abasi_mansuer.png": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": 25
        },
        "/assets/ORIE/xikesuosi_salidi.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ORIE/yashu_saergong.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/xianqin/__闲置__xianqin_39.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ORIE/youfaladi_yehaiya.png": {
            "scale": 1.1,
            "offsetX": 4,
            "offsetY": 30
        },
        "/assets/CENTRAL/__闲置__CENTRAL_57.png": {
            "scale": 0.95,
            "offsetX": 2,
            "offsetY": 7
        },
        "/assets/ROMA/qiliqiya_pangpei.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/STEPPE/__闲置__STEPPE_50.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_46.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/ORIE/gulaishi_aibu.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_48.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_50.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_51.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_52.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_54.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_03.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_04.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_05.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_06.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_07.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_09.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_11.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_12.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_13.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_17.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/STEPPE/__闲置__WEST_ASIA_20.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_22.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/zhaosong/__闲置__zhaosong_26.png": {
            "scale": 0.97,
            "offsetX": 14,
            "offsetY": -13
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_23.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_30.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_31.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_33.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_35.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_36.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_37.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_39.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_38.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_40.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_41.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_42.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_43.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_44.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/ORIE/ayoubu_salaheding.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_45.png": {
            "scale": 0.77,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_21.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_25.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_24.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_27.png": {
            "scale": 1.44,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_28.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_30.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/INDIA/__闲置__CENTRAL_ASIA_31.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_50.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_55.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_57.png": {
            "scale": 1.47,
            "offsetX": 0,
            "offsetY": 48
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_61.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_62.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_65.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_66.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_68.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/STEPPE/__闲置__CENTRAL_ASIA_72.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_73.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_76.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/WEST_ASIA/__闲置__CENTRAL_ASIA_77.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/STEPPE/__闲置__CENTRAL_ASIA_83.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_88.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_91.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_93.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/CENTRAL_ASIA/saman_yisimayi.png": {
            "scale": 1.21,
            "offsetX": 12,
            "offsetY": 21
        },
        "/assets/CENTRAL_ASIA/yanda_touluoman.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/PERSIAN/xisi_safaer.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_96.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/SASANIAN/delan_sulun.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MACEDONIAN/najie_minande.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_104.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL_ASIA/wugu_d_tugelile.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/kumisi_aerpu.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_119.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/PERSIAN/ribale_faheerdaolai.png": {
            "scale": 1.07,
            "offsetX": -2,
            "offsetY": -17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_107.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/SASANIAN/yilihanguo_d_hezan.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/STEPPE/__闲置__STEPPE_52.png": {
            "scale": 0.76,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/SASANIAN/asaibaijiang_xuliewu.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/ARMENIANS/wulaertu_ajishenti.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GEORGIANS/gelujiya_tamaer.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/GEORGIANS/keerjisi_bagelate.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PERSIAN/midi_daiaokaisi.png": {
            "scale": 1.21,
            "offsetX": -2,
            "offsetY": 18
        },
        "/assets/CENTRAL/wuyuan_d_chengui.png": {
            "scale": 0.99,
            "offsetX": 1,
            "offsetY": -7
        },
        "/assets/liuhan/__闲置__liuhan_22.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/HUGUANG/wuxi_shamoke.png": {
            "scale": 1.07,
            "offsetX": 16,
            "offsetY": 13
        },
        "/assets/TIBET/shaodang_mitang.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/TIBET/golog_wandezhaxi.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/TIBET/nanjie_nanjiewangqiu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -63
        },
        "/assets/TIBET/nandou_sushili.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/jiluo_d_douxian.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/MONGOL/kereyid_wanghan.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MONGOL/xiongnu_maodun.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/TIBET/monpa_luozhujiacuo.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/TIBET/gling_gesaer.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/TIBET/lopi_abo.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/TIBET/jiantang_sangjiejiacuo.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/XIANBEI/wuhuan_tadun.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/HEXI/loulan_suojie.png": {
            "scale": 1,
            "offsetX": -1,
            "offsetY": -12
        },
        "/assets/WESTERN/__闲置__WESTERN_38.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BASHU/boren_ada.png": {
            "scale": 0.9709,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/daming/__闲置__daming_12.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_15.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_34.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/KOREA/woju_yinguan.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/CENTRAL/jibei_wangkuang.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL_ASIA/huarazim_mohemo.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/qianzhong_wubayue.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/kuai_kuaiyue.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/HUGUANG/xiou_yixusong.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BASHU/qiong_rengui.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/she_shechongming.png": {
            "scale": 0.93,
            "offsetX": 9,
            "offsetY": -10
        },
        "/assets/JIANGNAN/wenzhou_fangguozhen.png": {
            "scale": 0.96,
            "offsetX": 9,
            "offsetY": -5
        },
        "/assets/TIBET/gaxa_zhashenduanzhubu.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MONGOL/khoshut_gushihan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/spurgyal_dariniansai.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/TIBET/xiangxiong_limixia.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/HUGUANG/miaomin_shiliudeng.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/CENTRAL/tian_sizhou_tianyougong.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/VIETNAMESE/guangping_ruanwenzhang.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/HUGUANG/paiyao_huangguasi.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/BASHU/yelang_duotong.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/TIBET/hor_chisang.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/NORTHEAST/geng_gengjingzhong.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/MALAY/paiwan_alugu.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/KHMER/lancang_faang.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/HUGUANG/dengmaoqi_dengmaoqi.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/VIETNAMESE/nguyen_guangnan_ruanfuying.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/TIBET/xiadun_awanglangjie.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/TIBET/ladakh_senggelangjie.png": {
            "scale": 0.95,
            "offsetX": 23,
            "offsetY": 2
        },
        "/assets/WESTERN/yanqi_longtuqizhi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WESTERN/wensu_guyi.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WESTERN/weitou_douti.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/JAPAN/ryukyu_shangbazhi.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/HEXI/yeli_yeliwangrong.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/HEXI/yun_wuli.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/VIETNAMESE/__闲置__VIETNAMESE_01.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/JAPAN/ayinu_hushemoquan.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WESTERN/qiepantuo_luozhentan.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/WESTERN/dayuan_wugua.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/TIBET/khon_basiba.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WESTERN/weili_weilifan.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/WESTERN/qiemo_anmoshenpan.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/TIBET/ganden_zongkaba.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/TIBET/nvguo_mojie.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/WESTERN/shanshan_weituqi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/WESTERN/wusun_liejiaomi.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/STEPPE/__闲置__STEPPE_59.png": {
            "scale": 0.76,
            "offsetX": 2,
            "offsetY": -25
        },
        "/assets/XIANBEI/dada_ming_dayanhan.png": {
            "scale": 0.95,
            "offsetX": 2,
            "offsetY": 42
        },
        "/assets/HEXI/juqu_d_juqumengxun.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/TIBET/__闲置__TIBET_02.png": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/BASHU/qiuchi_yangnandang.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_49.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_78.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/SASANIAN/aba_shapuer.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL_ASIA/guishuang_qiujiuque.png": {
            "scale": 1.19,
            "offsetX": -2,
            "offsetY": -6
        },
        "/assets/CENTRAL_ASIA/muer_mujier.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/SASANIAN/yilihanguo_yisimeier.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/HUGUANG/xian_d_xianfuren.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_23.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_24.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_25.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/KHMER/suke_langanheng.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/HEXI/__闲置__HEXI_17.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/XIANBEI/qifu_d_qifuchipan.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL_ASIA/__多余__CENTRAL_ASIA_01.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/WESTERN/khoja_apakehezhuo.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/WESTERN/__闲置__WESTERN_33.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/zhuxie_zhuxiechixin.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WESTERN/pisha_weichisheng.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/tajikezu_kuerban.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WESTERN/yiduhu_baershu.png": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/WESTERN/__闲置__WESTERN_36.png": {
            "scale": 0.88,
            "offsetX": 11,
            "offsetY": -12
        },
        "/assets/CENTRAL_ASIA/tujishi_sulu.png": {
            "scale": 1.06,
            "offsetX": 11,
            "offsetY": 1
        },
        "/assets/JAPAN/__闲置__JAPAN_38.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 52
        },
        "/assets/ROMA/gen_julian_apostate.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/LATIN/__多余__LATIN_03.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/ROMA/gen_julius_caesar.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/LATIN/__多余__LATIN_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/SPANISH/gen_alfonso_ix.png": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 52
        },
        "/assets/LATIN/kejila_shulunbao.png": {
            "scale": 1.19,
            "offsetX": 7,
            "offsetY": 17
        },
        "/assets/LATIN/bohepingyuan_diaoduolike.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/LATIN/__闲置__LATIN_03.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/BYZANTINE/gen_aspurgus.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/SICILIANS/gen_frederic_ii.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/FRANKS/gen_ansgar.png": {
            "scale": 1.42,
            "offsetX": -1,
            "offsetY": 33
        },
        "/assets/SPARTANS/gen_leonidas.png": {
            "scale": 1.17,
            "offsetX": 16,
            "offsetY": -2
        },
        "/assets/LATIN/lagusa_delagan.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/GERMANIC/bafaliya_taxiluosanshi.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/VIKINGS/gen_charles_ix.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PORTUGUESE/gen_afonso_henriques.png": {
            "scale": 1,
            "offsetX": 4,
            "offsetY": 2
        },
        "/assets/POLES/meikelunbao_hengliboluo.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/CELTS/gen_domhnall.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BURGUNDIANS/gen_willem_juliette.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/LATIN/anuo_wugelinuo.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SPANISH/gen_fernando_iii.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SPANISH/gen_el_cid.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/LATIN/__多余__LATIN_01.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/SICILIANS/gen_roger_i.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/SICILIANS/gen_eleanor.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/BERBER/yidelisi_yidelisi.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CUMAN/qiekase_weishenniao.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/gen_albert_riga.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BULGARIANS/gen_krum.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/SLAVIC/bosiniya_tefuerteke.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/BERBER/mulabite_tashenfen.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/BERBER/zhayan_yalimoluo.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/TURKS/babali_babaluosa.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BERBER/hamade_hamade.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_109.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ORIE/aguelabu_aokeba.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/TURKS/telibolisi_delagute.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/GREECE/gen_magas.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/habusibao_makeximi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/ROMA/gen_constantine_great.png": {
            "scale": 1.15,
            "offsetX": 2,
            "offsetY": 29
        },
        "/assets/BRITONS/gen_offa_mercia.png": {
            "scale": 1.18,
            "offsetX": 6,
            "offsetY": 15
        },
        "/assets/BURGUNDIANS/gen_robert_ii.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/GERMANIC/__闲置__GERMANIC_16.png": {
            "scale": 1.0533,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/LITHUANIANS/gen_algirdas.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GERMANIC/nidelan_weilian.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/VIKINGS/gen_olaf_skotkonung.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/POLES/gen_casimir_iv.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/FRANKS/gen_charles_martel.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/FRANKS/gen_raymond_v.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CELTS/gen_gilles_de_rais.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SICILIANS/gen_city_syracuse.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/LATIN/tuosikana_luolunzuo.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/LATIN/yadelaiya_danduoluo.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/FRANKS/kanpaniya_kaluo.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/SPANISH/jiatailuoniya_weifuleide.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/ORIE/gen_muhammad_i.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/LATIN/liguliya_andelieya.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BULGARIANS/gen_simeon_great.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/SLAVIC/gen_stefan_dusan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/LITHUANIANS/gen_gastold.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/SLAVIC/teweier_gongguo_mihayier.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/SLAVIC/zhituo_rituomier.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/SAXONS/gen_gero_margrave.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/GERMANIC/pufaerci_ludeweixi.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/GERMANIC/__闲置__GERMANIC_15.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/SAXONS/hansa_kelaosi.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GERMANIC/__闲置__GERMANIC_01.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/VIKINGS/gen_eric_bloodaxe.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/GERMANIC/asikanani_aerbulei.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GERMANIC/huohengsuolun_feitelieyishi.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/GERMANIC/__闲置__GERMANIC_02.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/FRANKS/gen_charlemagne.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BOHEMIANS/gen_jan_zizka.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GERMANIC/__闲置__GERMANIC_03.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/FRANKS/gen_charles_vii.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/BRITONS/gen_alfred_great.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/GERMANIC/__闲置__GERMANIC_06.png": {
            "scale": 1.0318,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/SAXONS/gen_otto_great.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GERMANIC/__闲置__GERMANIC_07.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GERMANIC/batawei_xiweilisi.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/FRANKS/gen_clovis_i.png": {
            "scale": 1.04,
            "offsetX": 5,
            "offsetY": 12
        },
        "/assets/CELTS/gen_william_wallace.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/BRITONS/gen_black_prince.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/FRANKS/gen_raymond_iv.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/LATIN/__闲置__LATIN_21.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 32
        },
        "/assets/GOTHS/gen_theodoric_great.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SPANISH/gen_alfonso_vi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ORIE/gen_abd_al_rahman_iii.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/SPANISH/gen_james_i_aragon.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CELTS/gen_alain_i.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/__闲置__GERMANIC_09.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/GERMANIC/__闲置__GERMANIC_12.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/GERMANIC/__闲置__GERMANIC_13.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/__闲置__GERMANIC_08.png": {
            "scale": 0.98,
            "offsetX": -1,
            "offsetY": 1
        },
        "/assets/SLAVIC/fulajimier_gongguo_andelie.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/VARANGIANS/pusikefu_gongheguo_daomantasi.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/SLAVIC/jialixiya_dannier.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/SLAVIC/qiernigeweifu_gongguo_musidi.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BOHEMIANS/gen_mojmir_i.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SLAVIC/daniebo_luomushenlafu.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/BOHEMIANS/gen_swatopluk.png": {
            "scale": 1.12,
            "offsetX": -19,
            "offsetY": 11
        },
        "/assets/VARANGIANS/luosi_yaluosilafu.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/VARANGIANS/liulike_niefusiji.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/SLAVIC/__闲置__SLAVIC_10.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/SLAVIC/beisilafu_xieergai.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/gen_batu.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/SLAVIC/suzidaer_kangsitandingnuo.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/SLAVIC/moerdaweiya_sidifendadi.png": {
            "scale": 1.22,
            "offsetX": 11,
            "offsetY": 8
        },
        "/assets/SLAVIC/mosike_gongguo_dunsikeyi.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/SLAVIC/walajiyia_fuladesanshi.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL_ASIA/gen_ulugh_muhammad.png": {
            "scale": 1.26,
            "offsetX": -6,
            "offsetY": 18
        },
        "/assets/LITHUANIANS/gen_vytautas_great.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/GERMANIC/tiaodun_qishi_wuerlixi.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/LITHUANIANS/gen_gediminas.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SLAVIC/peilieya_gongguo_monuomahe.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/GERMANIC/gen_prettenberg.png": {
            "scale": 1.13,
            "offsetX": 6,
            "offsetY": 14
        },
        "/assets/SLAVIC/__闲置__SLAVIC_08.png": {
            "scale": 1.31,
            "offsetX": 7,
            "offsetY": 17
        },
        "/assets/VARANGIANS/gen_vyacheslav_tartu.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SLAVIC/gen_basarab_i.png": {
            "scale": 1.22,
            "offsetX": 16,
            "offsetY": 8
        },
        "/assets/TURKS/gen_mehmed_giray.png": {
            "scale": 1.26,
            "offsetX": 1,
            "offsetY": 14
        },
        "/assets/CENTRAL_ASIA/gen_astrakhan_khan.png": {
            "scale": 1.25,
            "offsetX": 9,
            "offsetY": -10
        },
        "/assets/CENTRAL_ASIA/gen_onas_khan.png": {
            "scale": 1.34,
            "offsetX": 5,
            "offsetY": 1
        },
        "/assets/CENTRAL_ASIA/gen_karasakal.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/xierhe_saerjue.png": {
            "scale": 1.23,
            "offsetX": 14,
            "offsetY": -7
        },
        "/assets/SLAVIC/xideweina_buliesilafu.png": {
            "scale": 1.1,
            "offsetX": -5,
            "offsetY": 4
        },
        "/assets/LATIN/__闲置__LATIN_24.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/LATIN/__闲置__LATIN_19.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/shiwaben_shengwuerlixi.png": {
            "scale": 1.0547,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/GERMANIC/ruishi_ciwenli.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/FRANKS/shengdian_qishi_demolai.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/LATIN/maerta_qishi_walaite.png": {
            "scale": 0.8774,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/BASHU/zizhou_wangjian.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/__闲置__CENTRAL_26.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_49.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_51.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/__闲置__CENTRAL_52.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/__闲置__CENTRAL_53.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/CENTRAL/__闲置__CENTRAL_54.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/CENTRAL/__闲置__CENTRAL_56.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/__闲置__CENTRAL_55.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/__闲置__CENTRAL_58.png": {
            "scale": 1.55,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/__闲置__CENTRAL_59.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_120.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__CENTRAL_08.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/LATIN/__闲置__LATIN_07.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/LATIN/__闲置__LATIN_11.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/POLES/gen_przemysl_ii.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/SLAVIC/siluoboda_duonieci.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/LATIN/__闲置__LATIN_23.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BENGALIS/boluo_damoboluo.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/fanyanna_xieer.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/MUGHAL/deli_alawuding.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/MUGHAL/jiashi_jiashiwang_d.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/MUGHAL/jieri_jieriwang.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MUGHAL/kongque_zhantuoluo.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MUGHAL/mojietuo_pinbisuoluo.png": {
            "scale": 0.99,
            "offsetX": 2,
            "offsetY": 9
        },
        "/assets/MUGHAL/mowoer_akeba.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/PURU/xike_lanjite.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BENGALIS/sumo_sumowang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/LATIN/gen_villaret.png": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": 0
        },
        "/assets/SLAVIC/__闲置__SLAVIC_01.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/SLAVIC/yedi_sabuluofu.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/JAPAN/__闲置__JAPAN_29.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/JAPAN/__闲置__JAPAN_31.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JAPAN/__闲置__JAPAN_34.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/JAPAN/yamato_nanmuzhengcheng.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/KOREA/__闲置__KOREA_10.png": {
            "scale": 1.17,
            "offsetX": -5,
            "offsetY": 0
        },
        "/assets/CENTRAL/lanzhou_zhaochongguo.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/liuhan/__闲置__liuhan_26.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/xiyuduhu_banchao.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/STEPPE/__闲置__STEPPE_48.png": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/STEPPE/__闲置__STEPPE_49.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/TIBET/dafeichuan_nuohebo.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_110.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/CUMAN/qincha_baqiman.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/xingliao_dayanlin.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/STEPPE/__闲置__STEPPE_46.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/STEPPE/__闲置__STEPPE_63.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL_ASIA/kangju_chebishi.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_09.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/NORTHEAST/elunchunzu_gaishan.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JAPAN/__闲置__JAPAN_35.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/JAPAN/beihai_shamusheyun.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/LINGNAN/__闲置__LINGNAN_16.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/KHMER/funan_fanman.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/TIBET/gurkha_badouersaye.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_17.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUGHAL/babuer_babuer.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/DANES/danmai_abusalong.png": {
            "scale": 0.98,
            "offsetX": 22,
            "offsetY": 10
        },
        "/assets/VIKINGS/ruidian_si_biergeyaer.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/SPANISH/kasidiliya_afangsuoshiyi.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/PORTUGUESE/duluo_sangqiao.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/TURKS/teluoyi_heketuoer.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/ORIE/alabo_qiyade.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_28.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -48
        },
        "/assets/BURMESE/mon_monuhe.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_27.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_29.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -63
        },
        "/assets/STEPPE/__闲置__STEPPE_64.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/STEPPE/__闲置__STEPPE_67.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/STEPPE/__闲置__STEPPE_65.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/MONGOL/menggu_d_chengjisihan.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/WESTERN/__闲置__WESTERN_39.png": {
            "scale": 0.71,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/WESTERN/kepantuo_dulimi.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/KOREA/__闲置__KOREA_13.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/KOREA/sabeol_jinshimin.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/KOREA/__闲置__KOREA_14.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -54
        },
        "/assets/KOREA/chen3_jizhun.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_40.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/NORTHEAST/dongxia_puxianwannu.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/litang/__闲置__litang_17.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/NORTH/__闲置__NORTH_05.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WEI/liangshidu_longjia.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/NORTHEAST/ewenki_gentemuer.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/litang/__闲置__litang_11.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/litang/__闲置__litang_16.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/litang/__闲置__litang_15.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/dingxiang_d_lijing.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/LINGNAN/__闲置__LINGNAN_05.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/xianqin/__闲置__liuhan_21.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/GERMANIC/__闲置__GERMANIC_14.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/dayuzi_yinalechihei.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/WEI/yansui_wangwei.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/SLAVIC/__闲置__SLAVIC_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/MAGYAR/shaiyue_aerpade.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/STEPPE/__闲置__STEPPE_70.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/STEPPE/__闲置__STEPPE_71.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CUMAN/yidier_yidiewang.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/STEPPE/__闲置__STEPPE_73.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL_ASIA/salai_salaiwang.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/STEPPE/__闲置__STEPPE_74.png": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/huihu_dunmohedagan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/STEPPE/__闲置__STEPPE_75.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/MONGOL/ogodei_chuoermahan.png": {
            "scale": 1.08,
            "offsetX": 22,
            "offsetY": -6
        },
        "/assets/MONGOL/xueyantuo_yinan.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/daming/__闲置__daming_16.png": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": 37
        },
        "/assets/WEI/dongshengwei_wangyue.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/LINGNAN/__闲置__LINGNAN_17.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/BASHU/xinggu_cuanxi.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_30.png": {
            "scale": 1.04,
            "offsetX": 13,
            "offsetY": 19
        },
        "/assets/BASHU/wuman_cuangui.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/HUGUANG/tan_d_qinhou.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GERMANIC/gen_nikola_zrinski.png": {
            "scale": 1.08,
            "offsetX": 6,
            "offsetY": 3
        },
        "/assets/CUMAN/dunhe_tatalinuofu.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/STEPPE/__闲置__STEPPE_77.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/tuva_qinggunzabu.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/STEPPE/__闲置__STEPPE_79.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/MONGOL/ashide_ashidejieli.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/STEPPE/__闲置__STEPPE_80.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/MONGOL/ashina_ashinayandou.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/STEPPE/__闲置__STEPPE_81.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL_ASIA/duolu_ashinahelu.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/STEPPE/__闲置__STEPPE_82.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/tujue_ashinatumen.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_31.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -44
        },
        "/assets/KHMER/chenla_duyebamo.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/NORTHEAST/yilou_naoya.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/NORTHEAST/feiyaka_cemutehe.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/LATIN/__闲置__LATIN_14.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/LATIN/__闲置__LATIN_13.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BYZANTINE/gen_basil_ii.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BASHU/__闲置__BASHU_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/BASHU/bandun_fanmu.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/HUGUANG/panyao_pandaxiao.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GREECE/yipilusi_piluoshi.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/BULGARIANS/baojialiya_aseni.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREECE/talanduo_aqita.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/BURGUNDIANS/safuyi_ameidi.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/BYZANTINE/bosi_puluosi_liukong.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/FRANKS/saipulusi_juyi.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/LATIN/__闲置__LATIN_15.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_57.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_56.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HEXI/guiyi_caoyijin.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/TURKS/osman_mehmed_ii.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/BERBER/buni_hanniba.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/__闲置__NORTHEAST_41.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/CENTRAL/__闲置__CENTRAL_60.png": {
            "scale": 1.53,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/LINGNAN/__闲置__LINGNAN_20.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/qian_songjingyang.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/LINGNAN/__闲置__LINGNAN_21.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BASHU/nanzhong_mazhong.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_36.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_37.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BURMESE/konbaung_yongjiya.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/NORTH/__闲置__NORTH_06.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/CENTRAL/huo_songlaosheng.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/HEXI/__闲置__HEXI_18.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/HEXI/__闲置__HEXI_19.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/XIANBEI/helian_helianbobo.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -36
        },
        "/assets/STEPPE/__闲置__STEPPE_83.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/WEI/shizhou_liucong.png": {
            "scale": 1.09,
            "offsetX": 10,
            "offsetY": -10
        },
        "/assets/liuhan/__闲置__liuhan_29.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -46
        },
        "/assets/CENTRAL/guangwu_xinwuxian.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/liuhan/__闲置__liuhan_30.png": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": -30
        },
        "/assets/CENTRAL/ganzhou_dourong.png": {
            "scale": 0.94,
            "offsetX": 2,
            "offsetY": -29
        },
        "/assets/NORTHEAST/xibo_d_tubote.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/DIANQIAN/__闲置__DIANQIAN_35.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BURMESE/ava_minye_kyawswa.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_45.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/NORTHEAST/nanai_zhahaluo.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/AMERICA/aztec_kuaotemoke.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MAYANS/gen_jasawchan.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MAPUCHE/gen_lautaro.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MUISCA/gen_saguamanchica.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/TUPI/gen_arariboia.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -54
        },
        "/assets/AFRICA/manding_songdiyata.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/MALAY/malacca_bailimisula.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GURJARAS/gen_mihirabhoja.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SPANISH/xibanya_pisaluo.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/INDIA/__闲置__india_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/INDIA/__多余__INDIA_01.png": {
            "scale": 1.03,
            "offsetX": -7,
            "offsetY": -14
        },
        "/assets/INDIA/__多余__INDIA_02.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/INDIA/__闲置__INDIA_03.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/ETHIOPIANS/gen_ezana.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BURMESE/meitai_hagenba.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_111.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_25.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_27.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/ARMENIANS/wulaertu_guo_saerdu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/STEPPE/__闲置__STEPPE_78.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/STEPPE/__闲置__STEPPE_84.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/STEPPE/__多余__STEPPE_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MAGYAR/xiongyati_yannuoshi.png": {
            "scale": 1.04,
            "offsetX": 12,
            "offsetY": 9
        },
        "/assets/GERMANIC/__多余__GERMANIC_02.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/POLES/pomeilaniya_bojisilafu.png": {
            "scale": 1.25,
            "offsetX": 12,
            "offsetY": 29
        },
        "/assets/CENTRAL_ASIA/__多余__CENTRAL_ASIA_02.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SASANIAN/sashan_aerdaxier.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SLAVIC/__多余__SLAVIC_01.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/SLAVIC/xieerpuhuofu_gongguo_yongzhefulaji.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/STEPPE/__多余__STEPPE_01.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/HUNS/xiongren_atila.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/GERMANIC/__多余__GERMANIC_01.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BERBER/__多余__BERBER_01.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/talike_talike.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/AMERICA/__闲置__AMERICA_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/AMERICA/__多余__AMERICA_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/AMERICA/__多余__AMERICA_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/AMERICA/__多余__AMERICA_03.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/AMERICA/__多余__AMERICA_04.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/AMERICA/__多余__AMERICA_05.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/AMERICA/__多余__AMERICA_06.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/AMERICA/__多余__AMERICA_07.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/AMERICA/__闲置__AMERICA_04.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/AMERICA/__闲置__AMERICA_03.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/AMERICA/__闲置__AMERICA_02.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/BERBER/gen_bentejui.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/PORTUGUESE/gen_noli.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PORTUGUESE/gen_tome_sousa.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/PORTUGUESE/gen_cipriano_figueiredo.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/INDIA/4e400b15-4ab8-459d-86cd-dba94bdb809d.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/INDIA/__多余__INDIA_03.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/INDIA/__多余__INDIA_04.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/INDIA/__多余__INDIA_05.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/LATIN/__多余__LATIN_04.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/LATIN/__闲置__LATIN_20.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/AFRICA/__多余__AFRICA_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/MUGHAL/jiaye_punafamo.png": {
            "scale": 1.15,
            "offsetX": -12,
            "offsetY": 5
        },
        "/assets/PURU/__闲置__PURU_01.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/ORIE/wuer_wuernamu.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL_ASIA/__多余__CENTRAL_ASIA_03.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/ROMA/disidelusi_disidelusi.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/AFRICA/__闲置__AFRICA_04.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/GERMANIC/__多余__GERMANIC_03.png": {
            "scale": 1.15,
            "offsetX": -6,
            "offsetY": 11
        },
        "/assets/ATHENIANS/fujisi_fujiweng.png": {
            "scale": 1.23,
            "offsetX": -17,
            "offsetY": 53
        },
        "/assets/MUGHAL/adile_adilesha.png": {
            "scale": 1.01,
            "offsetX": -7,
            "offsetY": 12
        },
        "/assets/INDIA/kanata_lamalaya.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/INDIA/aolisha_anatabamo.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/AFRICA/__多余__AFRICA_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/ETHIOPIANS/kushi_amanilunnasi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/DIANQIAN/__多余__DIANQIAN_01.png": {
            "scale": 1.05,
            "offsetX": -3,
            "offsetY": 4
        },
        "/assets/KHMER/liaozu_saitatila.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/GERMANIC/__多余__GERMANIC_04.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_28.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEST_ASIA/__多余__WEST_ASIA_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/FRANKS/gen_baodewen_iv.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/SLAVIC/__多余__SLAVIC_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SLAVIC/__闲置__SLAVIC_04.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/INCA/aimala_katali.png": {
            "scale": 1,
            "offsetX": -4,
            "offsetY": -1
        },
        "/assets/AMERICA/54a7b0d4-53b4-436a-82e5-f691606c836d.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/TUPI/gualani_nicolas.png": {
            "scale": 1.17,
            "offsetX": 8,
            "offsetY": -11
        },
        "/assets/AMERICA/284a4093-ed85-4ceb-958c-76574fb2fb62.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MUISCA/yilaka_tundama.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/TURKS/lumiliya_lalashahin.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/WEST_ASIA/f6b4e1a8-c6d2-4a83-893c-06778ad9e37f.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BENGALIS/varendra_devapala.png": {
            "scale": 1.13,
            "offsetX": -7,
            "offsetY": -16
        },
        "/assets/MALAY/gen_panangkaran.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/AFRICA/__多余__AFRICA_03.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ORIE/samaila_muataisuimu.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/SAXONS/pelianci_hengliershi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CELTS/mangsite_bulaienbolu.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/BURGUNDIANS/bulabante_yuehanyishi.png": {
            "scale": 1.17,
            "offsetX": -6,
            "offsetY": 11
        },
        "/assets/SPANISH/jialebi_brasilesuo.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SLAVIC/eluosi_diguo_peter.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ETHIOPIANS/zhagewei_gebulei.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ORIE/adal_ghazi.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/MALAY/ternate_babula.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/MALAY/sulu_paduka.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/SPANISH/xishudongyin_lijiasipi.png": {
            "scale": 0.87,
            "offsetX": 1,
            "offsetY": -17
        },
        "/assets/INDIA/sengjialuo_dutugamo.png": {
            "scale": 1.02,
            "offsetX": 7,
            "offsetY": -28
        },
        "/assets/PORTUGUESE/puxiangyindu_albukeerke.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/xingelana_dawila.png": {
            "scale": 0.99,
            "offsetX": 13,
            "offsetY": -29
        },
        "/assets/SPANISH/xiyindu_batuoluome.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GURJARAS/suomunate_kumalapala.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/zhaosong/__闲置__zhaosong_28.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/changshan_yangyanzhao.png": {
            "scale": 1.06,
            "offsetX": 12,
            "offsetY": -19
        },
        "/assets/TIBET/__闲置__TIBET_04.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/TIBET/tsangpa_pengcuonanjie.png": {
            "scale": 1.07,
            "offsetX": 11,
            "offsetY": -1
        },
        "/assets/PORTUGUESE/gen_henry_navigator.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/PURU/gen_bolusi.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_113.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/CENTRAL_ASIA/anushidgin_yile.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_114.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/PERSIAN/dulan_d_aihamaide.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/LATIN/__闲置__LATIN_18.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BERBER/gen_hamilcar.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/LATIN/gen_hamilcar.png": {
            "scale": 1.09,
            "offsetX": -1,
            "offsetY": -2
        },
        "/assets/MACEDONIAN/gen_alexander_great.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/PERSIAN/xiaofulijiya_aerxitis.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/GERMANIC/__闲置__GERMANIC_19.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CELTS/gen_onuist_i.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GERMANIC/gen_onuist_i.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/FRANKS/gen_kaernute_kotuatousi.png": {
            "scale": 1.21,
            "offsetX": -7,
            "offsetY": 30
        },
        "/assets/CELTS/keernuwaye_geladelong.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/GREEK/__闲置__LATIN_04.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/GREEK/__闲置__LATIN_08.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/GREEK/__多余__GREEK_01.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/GREEK/__多余__GREEK_02.png": {
            "scale": 1.21,
            "offsetX": -17,
            "offsetY": 53
        },
        "/assets/GREEK/__多余__GREEK_03.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GREEK/__闲置__GREEK_01.png": {
            "scale": 1.44,
            "offsetX": 0,
            "offsetY": 58
        },
        "/assets/SLAVIC/mengtainiya_radu_iii.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/GREEK/__多余__GREEK_04.png": {
            "scale": 1.17,
            "offsetX": 7,
            "offsetY": -2
        },
        "/assets/GREEK/__多余__GREEK_05.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/GREEK/__多余__GREEK_06.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/GREEK/__闲置__GREEK_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GREEK/__多余__GREEK_07.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/GREECE/yilisi_yifeituosi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GREEK/__多余__GREEK_08.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/GREEK/__多余__GREEK_09.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ATHENIANS/gen_chabrias.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/THRACIAN/gen_seuthes_iii.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/SPANISH/__多余__SPANISH_06.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/SPANISH/__多余__SPANISH_07.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/SPANISH/__多余__SPANISH_03.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/SPANISH/__多余__SPANISH_08.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/SPANISH/foluolida_meinendeshi.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_01.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_02.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_09.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPANISH/__多余__SPANISH_04.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SPANISH/__多余__SPANISH_05.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SPANISH/__多余__SPANISH_10.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/SPANISH/__多余__SPANISH_11.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SPANISH/trastamara_feidinanershi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/PORTUGUESE/gen_joao_i.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/PERSIAN/__多余__PERSIAN_07.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/PERSIAN/__多余__PERSIAN_01.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/PERSIAN/__多余__PERSIAN_02.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/PERSIAN/__多余__PERSIAN_08.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__多余__PERSIAN_03.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/PERSIAN/__多余__PERSIAN_06.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PERSIAN/__多余__PERSIAN_10.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/PERSIAN/__多余__PERSIAN_11.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PERSIAN/__多余__PERSIAN_04.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/PERSIAN/__多余__PERSIAN_05.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/PERSIAN/__多余__PERSIAN_12.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__多余__PERSIAN_13.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/PERSIAN/__多余__PERSIAN_14.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/PERSIAN/__多余__PERSIAN_15.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SASANIAN/yisatisi_falukezhade.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PERSIAN/__闲置__PERSIAN_02.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MAYANS/gen_chan_chak.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -49
        },
        "/assets/AFRICA/__闲置__AFRICA_02.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_01.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_02.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_03.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_04.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_05.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_06.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_07.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/BURMESE/luchuan_sirenfa.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_08.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_09.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_10.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_11.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_12.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/MALAY/gen_adityawarman.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/MUGHAL/gen_ibrahim_qutb.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/WEST_ASIA/__多余__WEST_ASIA_02.png": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": 25
        },
        "/assets/GEORGIANS/gen_sargis_jaqeli.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/FRANKS/gen_francis_i.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/BULGARIANS/gen_ivan_sratsimir.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/AFRICA/a8086659-75b7-434b-b8ec-4bf3dd259ff9.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/ETHIOPIANS/gen_fasilides.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/SLAVIC/__闲置__SLAVIC_05.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/POLES/gen_casimir_great.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/INCA/gen_pachacuti.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/POLES/gen_boleslaw_brave.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/INCA/gen_topa_inca.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/GREEK/gen_epaminondas.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREEK/__多余__GREEK_15.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ATHENIANS/gen_themistocles.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_58.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/ORIE/sumeier_zhajixi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_59.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/PERSIAN/huluo_jiyasiding.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/MUGHAL/chatigangren_wumeide.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BENGALIS/gen_bir_hambir.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/WEI/ranwei_d_ranmin.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BURGUNDIANS/bogendi_chali.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SOUTHEAST_ASIA/__闲置__MALAY_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CELTS/tuomengde_aobulaien.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_116.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/CENTRAL_ASIA/xianhai_shamalike.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/SLAVIC/__多余__SLAVIC_04.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SLAVIC/__闲置__SLAVIC_06.png": {
            "scale": 1.19,
            "offsetX": 10,
            "offsetY": 37
        },
        "/assets/POLES/bolan_suobiesiji.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/GERMANIC/__闲置__GERMANIC_17.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/GERMANIC/gen_henry_v.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/STEPPE/__闲置__STEPPE_89.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/BRITONS/gen_henry_v.png": {
            "scale": 1,
            "offsetX": 6,
            "offsetY": 17
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_117.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL_ASIA/an_xibanni.png": {
            "scale": 1.15,
            "offsetX": 6,
            "offsetY": -17
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_30.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/HUGUANG/min_wangshenzhi.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -48
        },
        "/assets/SOUTHEAST_ASIA/__多余__SOUTHEAST_ASIA_13.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/MALAY/sanfoqi_dapunta.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/STEPPE/__闲置__STEPPE_87.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/STEPPE/__闲置__STEPPE_88.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/STEPPE/__多余__STEPPE_04.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/CUMAN/sijitai_ateas.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/ETHIOPIANS/gen_yodit.png": {
            "scale": 1.42,
            "offsetX": -18,
            "offsetY": 18
        },
        "/assets/AFRICA/suosuo_sumangulu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/INDIA/taimier_lajialamu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/MUGHAL/gen_man_singh_tomar.png": {
            "scale": 1.06,
            "offsetX": 3,
            "offsetY": -5
        },
        "/assets/INDIA/__闲置__INDIA_06.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/INDIA/zhuluo_lajialajiayishi.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/FRANKS/gen_bernard_armagnac.png": {
            "scale": 1.06,
            "offsetX": -12,
            "offsetY": -5
        },
        "/assets/LATIN/__闲置__LATIN_22.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/FRANKS/gen_joanofarc.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/SICILIANS/gen_robert_guiscard.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/ROMA/zeta_bolangjiabin.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SPANISH/gen_urdaneta.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GERMANIC/gen_stuyvesant.png": {
            "scale": 1.04,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/FRANKS/gen_champlain.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/NORTH/__闲置__daming_11.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/panjun/baodi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/PERSIAN/gen_datis.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/POLES/gen_jadwiga.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/LITHUANIANS/gen_kestutis.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/MAPUCHE/gen_casimiro_bigua.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/TUPI/gen_cunhambebe.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/MUISCA/gen_cuchacique.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/INCA/gen_minchancaman.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/MUISCA/gen_pacanchiq.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -42
        },
        "/assets/MAPUCHE/gen_galvarino.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/MAPUCHE/gen_guacolda.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/VIETNAMESE/gen_dinhle.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MALAY/gen_sang_nila_utama.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/BURMESE/gen_maha_thiha_thura.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/STEPPE/__闲置__STEPPE_91.png": {
            "scale": 1.05,
            "offsetX": 1,
            "offsetY": 4
        },
        "/assets/MONGOL/gen_kuchlug.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CUMAN/gen_girgen.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/WESTERN/shache_xian_suoche_shachexian.png": {
            "scale": 1.11,
            "offsetX": 1,
            "offsetY": -23
        },
        "/assets/WESTERN/__多余__WESTERN_01.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/WESTERN/shache_shachexian.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/GREECE/gen_artemisia.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SPARTANS/gen_lysander.png": {
            "scale": 1.38,
            "offsetX": -2,
            "offsetY": 43
        },
        "/assets/BULGARIANS/gen_ivaylo.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/SLAVIC/image.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/BULGARIANS/jialiboli_kaluoyang.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEST_ASIA/daliushi_iii.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_60.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/PERSIAN/daliushi_iii.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL_ASIA/daliushi_iii.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ORIE/kanan_azemier.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_61.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/PERSIAN/feilisidin_batisi.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/PERSIAN/aqimeinide_aertabazanuosi.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/ARMENIANS/gen_thoros.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/STEPPE/__闲置__STEPPE_92.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/STEPPE/__闲置__STEPPE_93.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/hongirad_dexuechan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/MACEDONIAN/gen_cleitus.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SPARTANS/gen_brasidas.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/TURKS/gen_osman_i.png": {
            "scale": 1.18,
            "offsetX": -26,
            "offsetY": 30
        },
        "/assets/CENTRAL_ASIA/__闲置__CENTRAL_ASIA_118.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL_ASIA/zhaowu_timuermieli.png": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": -10
        },
        "/assets/WESTERN/gen_qutlugh.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_31.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/JIANGNAN/qiufu_qiufu.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEI/linhu_mafang.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_43.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_44.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_42.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/NORTH/__闲置__NORTH_08.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/NORTHEAST/jianzhou_nvzhen_limanzhu.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CUMAN/sijitai_satraces.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/STEPPE/__闲置__STEPPE_94.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/chechen_chechenhanshuolei.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/STEPPE/chechen_chechenhanshuolei.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JAPAN/fujiwara_tengyuanxiuheng.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JAPAN/genji_yuanlaichao.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ATHENIANS/gen_aristides.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/zhengzhou_chenqingzhi.png": {
            "scale": 1.21,
            "offsetX": -7,
            "offsetY": 0
        },
        "/assets/STEPPE/__闲置__STEPPE_95.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/XIANBEI/donghu_tuiyin.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/SASANIAN/maer_d_bahelamuchubin.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/PERSIAN/zhageluosi_guanjiang.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/PERSIAN/ailan_shuteluke.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/THRACIAN/dasaleiti_kleitos.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/THRACIAN/jite_shouling.png": {
            "scale": 1.1,
            "offsetX": -6,
            "offsetY": 8
        },
        "/assets/GREECE/dibisi_phoinix.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/PERSIAN/yiaoniya_hegesistratus.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/PERSIAN/halikanasu_memnon.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL_ASIA/suogediyana_alimazeshi.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/PURU/aswaka_cleophis.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/PURU/aornos_aphrikes.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/PURU/malli_malavapala.png": {
            "scale": 1.08,
            "offsetX": -3,
            "offsetY": 16
        },
        "/assets/WEI/caoren.png": {
            "scale": 1.25,
            "offsetX": -9,
            "offsetY": 2
        },
        "/assets/CENTRAL_ASIA/julushi_kataniesi.png": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_63.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/lulisitan_shoujiang.png": {
            "scale": 1.16,
            "offsetX": 1,
            "offsetY": -17
        },
        "/assets/INDIA/__闲置__INDIA_04.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MUGHAL/muertan_naxierding.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PURU/muxikani_muxikanuosi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/INDIA/pandiya_jiatawaerman.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/PURU/pangzha_halixinge.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MACEDONIAN/shiyuzu_aolaqiuzhang.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/INDIA/__闲置__INDIA_05.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/MUGHAL/xindu_bahelamuhan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/ORIE/ameng_jisi.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BYZANTINE/duonaobaojia_tzimiskes.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEST_ASIA/__闲置__WEST_ASIA_62.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/ORIE/maidina_halide.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/GREECE/hesitiya_yiasong.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/MACEDONIAN/gen_philip_ii.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/PERSIAN/gen_artaphernes.png": {
            "scale": 0.92,
            "offsetX": 6,
            "offsetY": 0
        },
        "/assets/MACEDONIAN/gen_parmenion.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/kuida_chakar.png": {
            "scale": 1.11,
            "offsetX": 13,
            "offsetY": 2
        },
        "/assets/BRITONS/gen_edward_longshanks.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CELTS/gen_dafydd.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/TURKS/kapaduoxiya_sabiktas.png": {
            "scale": 1.14,
            "offsetX": -9,
            "offsetY": -5
        },
        "/assets/MALAY/gen_hurao.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/ORIE/emesene_xierkuhe.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/__闲置__GERMANIC_18.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/PERSIAN/eerbulushi_beisusi.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL_ASIA/sute_sipitaminisi.png": {
            "scale": 1.11,
            "offsetX": 4,
            "offsetY": -5
        },
        "/assets/BURGUNDIANS/gen_john_fearless.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/AFRICA/__闲置__AFRICA_03.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/LATIN/kelimiya_aobeituosikuaer.png": {
            "scale": 1.28,
            "offsetX": 2,
            "offsetY": 3
        },
        "/assets/MONGOL/porbazhyn_mouyu.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/SLAVIC/eguo_zasekin.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/CENTRAL/zhou_jifu.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/WEST_ASIA/__多余__WEST_ASIA_03.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ORIE/aosiruowen_abujiaer.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/ORIE/bfe2_shalmaneser_iii.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/PERSIAN/teluoyi_maniya.png": {
            "scale": 1.14,
            "offsetX": -2,
            "offsetY": 28
        },
        "/assets/PERSIAN/meisuobudamiya_shoujiang.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/bfe3_57.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/PERSIAN/xuliya_shoujiang.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WEI/bfe3_76.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/WEI/gen_wang_qiaonian.png": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/SLAVIC/gen_vasili_iii.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/tang_limi.png": {
            "scale": 1.41,
            "offsetX": -11,
            "offsetY": 15
        },
        "/assets/BURMESE/gen_nanda_bayin.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/INDIA/gen_sadashivrao.png": {
            "scale": 1.02,
            "offsetX": 8,
            "offsetY": -20
        },
        "/assets/WEI/gen_wang_ji.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/TURKS/gen_kara_mustafa.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/MAGYAR/gen_lajos_ii.png": {
            "scale": 1.28,
            "offsetX": 33,
            "offsetY": 34
        },
        "/assets/GOTHS/wangdaer_gaisalike.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 43
        },
        "/assets/LATIN/lunbadi_desiderius.png": {
            "scale": 1.18,
            "offsetX": -31,
            "offsetY": 42
        },
        "/assets/DANES/danmai_guthrum.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/BERBER/malin_abulhasan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/ORIE/womaya_muslim.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL_ASIA/xiliao_uthman.png": {
            "scale": 1.23,
            "offsetX": 12,
            "offsetY": 6
        },
        "/assets/MUGHAL/bfe3_27.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/MONGOL/huihu_wusa.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/MONGOL/__闲置__MONGOL_01.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/xiajiasi_are.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/song_zhangjun.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL/bfe_niu_han.png": {
            "scale": 1.15,
            "offsetX": -1,
            "offsetY": -10
        },
        "/assets/WEI/gen_hong_chengchou.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/aisin_d_huangtaiji.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/INCA/bfe_chanca_chief.png": {
            "scale": 1.26,
            "offsetX": 14,
            "offsetY": -39
        },
        "/assets/CENTRAL/shuofang_sujian.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/menggu_d_mongke.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/CENTRAL/han_d_lixi.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/HEXI/bfe3_67.png": {
            "scale": 1.14,
            "offsetX": 15,
            "offsetY": 22
        },
        "/assets/MONGOL/bfe_huyan_wang.png": {
            "scale": 1.04,
            "offsetX": 5,
            "offsetY": 5
        },
        "/assets/CENTRAL/tang_guoyuanzhen.png": {
            "scale": 1.2,
            "offsetX": 13,
            "offsetY": 14
        },
        "/assets/HUGUANG/bfe3_16.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/XIANBEI/gen_zhang_rou.png": {
            "scale": 1.18,
            "offsetX": 1,
            "offsetY": 1
        },
        "/assets/WEI/bfe_qijie.png": {
            "scale": 1.1,
            "offsetX": -1,
            "offsetY": -13
        },
        "/assets/WEI/ming_d_hanqing.png": {
            "scale": 1.14,
            "offsetX": 6,
            "offsetY": -5
        },
        "/assets/BURMESE/halapeng_yiba.png": {
            "scale": 1.06,
            "offsetX": 6,
            "offsetY": -16
        },
        "/assets/HEXI/bfe3_69.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/WEI/gen_wang_tong.png": {
            "scale": 1.44,
            "offsetX": -22,
            "offsetY": 40
        },
        "/assets/XIANBEI/bfe_umar.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ROMA/bfe3_81.png": {
            "scale": 1.16,
            "offsetX": 4,
            "offsetY": 3
        },
        "/assets/CENTRAL_ASIA/jiazini_masud.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/BYZANTINE/bfe_andronikos_komnenos.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ORIE/antiaokegongguo_nuerding.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/GEORGIANS/yibiluliya_pharnavaz.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/MACEDONIAN/bfe_mendenus.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/SASANIAN/shahelude_weisitamu.png": {
            "scale": 1,
            "offsetX": -11,
            "offsetY": -21
        },
        "/assets/PERSIAN/hekaniya_aertabazuosi.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CUMAN/kuman_tugorkan.png": {
            "scale": 0.8,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/BYZANTINE/baizanting_isaac_ii.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/SASANIAN/__闲置__SASANIAN_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ARMENIANS/wulaertu_davit_bek.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/ARMENIANS/wulaertu_ashot3.png": {
            "scale": 1,
            "offsetX": 15,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/gen_mamai.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BYZANTINE/bfe_vahan.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/GERMANIC/bfe_kniprode.png": {
            "scale": 1.04,
            "offsetX": 1,
            "offsetY": 12
        },
        "/assets/LITHUANIANS/__闲置__LITHUANIANS_01.png": {
            "scale": 0.9,
            "offsetX": 5,
            "offsetY": -22
        },
        "/assets/JAPAN/bfe_sue_harutaka.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/SASANIAN/bfe3_73.png": {
            "scale": 1.04,
            "offsetX": 25,
            "offsetY": -5
        },
        "/assets/PERSIAN/ailan_julushiershi.png": {
            "scale": 1.4,
            "offsetX": -5,
            "offsetY": 0
        },
        "/assets/ORIE/sumeier_nabopalasa.png": {
            "scale": 1.26,
            "offsetX": 14,
            "offsetY": 12
        },
        "/assets/BURMESE/arakan_mingbin.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/GURJARAS/gurjara_vatsaraja.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL_ASIA/bfe_arslan_shah.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/CENTRAL/bfe3_58.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEI/__闲置__WEI_02.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/CENTRAL/you_gengyan.png": {
            "scale": 1.36,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/XIANBEI/liao_d_tianzuodi.png": {
            "scale": 0.9,
            "offsetX": 2,
            "offsetY": -3
        },
        "/assets/CENTRAL/bfe3_56.png": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__CENTRAL_67.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MONGOL/bfe_youxian.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/WEI/bfe_taobao.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/liang_d_wangjingren.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/XIANBEI/yuan_d_manzihaiya.png": {
            "scale": 1.22,
            "offsetX": 10,
            "offsetY": -9
        },
        "/assets/BYZANTINE/bfe3_92.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/GOTHS/gepids_cunimund.png": {
            "scale": 0.86,
            "offsetX": 8,
            "offsetY": -13
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_33.png": {
            "scale": 1.14,
            "offsetX": 8,
            "offsetY": -10
        },
        "/assets/JIANGNAN/nanqi_xiaobaojuan.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/qi_tianji.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/bfe2_pang_juan.png": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": 21
        },
        "/assets/CENTRAL/bfe_wu_yuanji.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/CENTRAL/__闲置__wuzhou_24.png": {
            "scale": 1.03,
            "offsetX": 8,
            "offsetY": 19
        },
        "/assets/WEI/gaoqi_d_xiaogui.png": {
            "scale": 1.26,
            "offsetX": 24,
            "offsetY": 8
        },
        "/assets/ORIE/guyashu_tigelate.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ORIE/gen_sayf_al_dawla.png": {
            "scale": 1.02,
            "offsetX": 8,
            "offsetY": -5
        },
        "/assets/NORTHEAST/bohai_dayinzhuan.png": {
            "scale": 1.1,
            "offsetX": 11,
            "offsetY": 15
        },
        "/assets/CENTRAL/bfe_likaigu.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/WEI/ming_yanghong.png": {
            "scale": 1.2,
            "offsetX": -18,
            "offsetY": -22
        },
        "/assets/CENTRAL/bfe_chengong.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/WEI/gen_feng_sheng.png": {
            "scale": 1.18,
            "offsetX": 31,
            "offsetY": 5
        },
        "/assets/XIANBEI/yuan_nahachu.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/INDIA/sengjialuo_mahinda_v.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/han_d_wangliang.png": {
            "scale": 1.11,
            "offsetX": 16,
            "offsetY": 1
        },
        "/assets/BYZANTINE/__闲置__BYZANTINE_01.png": {
            "scale": 1.14,
            "offsetX": 11,
            "offsetY": 24
        },
        "/assets/GOTHS/gen_alaric.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/ROMA/bfe3_91.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/GERMANIC/baojian_herman.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/VARANGIANS/luosi_dmitry_aleksandrovich.png": {
            "scale": 0.98,
            "offsetX": 5,
            "offsetY": -8
        },
        "/assets/FRANKS/bfe3_46.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/BURGUNDIANS/gen_philip_good.png": {
            "scale": 0.98,
            "offsetX": 6,
            "offsetY": 13
        },
        "/assets/MONGOL/gen_chogtu_khan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CENTRAL/dang_d_pangshigu.png": {
            "scale": 1.05,
            "offsetX": 1,
            "offsetY": 12
        },
        "/assets/CENTRAL/tang_zhuci.png": {
            "scale": 1.31,
            "offsetX": -8,
            "offsetY": 15
        },
        "/assets/CENTRAL/bfe3_7.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/WEI/zhao_gerong.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/bfe_sun_ru.png": {
            "scale": 0.96,
            "offsetX": 3,
            "offsetY": -6
        },
        "/assets/CELTS/gen_john_comyn.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/CELTS/gen_llywelyn.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CELTS/scotland_hughmackay.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/ROMA/luoma_xiageliwusi.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/VIKINGS/gaer_sigtrygg.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/PORTUGUESE/luxitaniya_viriathus.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/ROMA/bfe_vetilius.png": {
            "scale": 1.08,
            "offsetX": 2,
            "offsetY": 14
        },
        "/assets/INCA/gen_atahualpa.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/HUGUANG/gen_chen_youliang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/NORTHEAST/bfe_zengguoquan.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/MONGOL/gen_lobsang_danjin.png": {
            "scale": 1.17,
            "offsetX": 23,
            "offsetY": 21
        },
        "/assets/TIBET/khon_wangzun.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/MALAY/bfe_rajah_sulayman.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/JIANGNAN/dayu_liqianshi.png": {
            "scale": 1.1,
            "offsetX": 12,
            "offsetY": 24
        },
        "/assets/VIETNAMESE/yuenan_ruanguangzuan.png": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": 0
        },
        "/assets/CENTRAL/yuwen_yuwenxian.png": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": 18
        },
        "/assets/CENTRAL/tuoba_yuanying.png": {
            "scale": 1.29,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL/__闲置__wuzhou_02.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/__闲置__wuzhou_23.png": {
            "scale": 0.97,
            "offsetX": 2,
            "offsetY": 29
        },
        "/assets/HUGUANG/bfe3_13.png": {
            "scale": 1.2,
            "offsetX": 23,
            "offsetY": -4
        },
        "/assets/TIBET/bfe_jaya_prakash.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/MUGHAL/bfe_pushyamitra.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MUGHAL/gen_ibrahim_lodi.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/MUGHAL/bfe_prasenajit.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUGHAL/bfe_anga_king.png": {
            "scale": 1.06,
            "offsetX": -1,
            "offsetY": -4
        },
        "/assets/GURJARAS/xisa_chastana.png": {
            "scale": 0.88,
            "offsetX": 11,
            "offsetY": -1
        },
        "/assets/MACEDONIAN/bfe3_6.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/HUGUANG/gen_xiao_xian.png": {
            "scale": 1.16,
            "offsetX": -3,
            "offsetY": 14
        },
        "/assets/AFRICA/songhai_askia_muhammad.png": {
            "scale": 0.92,
            "offsetX": 10,
            "offsetY": -9
        },
        "/assets/AFRICA/bfe_sonni_baru.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/PORTUGUESE/bfe_portuguese_officer.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/PORTUGUESE/tupinijin_madingafangsuo.png": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/BASHU/bfe3_83.png": {
            "scale": 1.16,
            "offsetX": 30,
            "offsetY": -17
        },
        "/assets/CENTRAL/bfe3_17.png": {
            "scale": 1.01,
            "offsetX": 12,
            "offsetY": 8
        },
        "/assets/LATIN/bfe_albert_lombard.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 35
        },
        "/assets/POLES/bfe_potocki.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/GEORGIANS/gelujiya_erekle_ii.png": {
            "scale": 1.32,
            "offsetX": 8,
            "offsetY": 15
        },
        "/assets/SLAVIC/gen_vukasin.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/SPARTANS/xilawangguo_petros.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ROMA/luoma_diguo_leo_ix.png": {
            "scale": 1.06,
            "offsetX": 25,
            "offsetY": 15
        },
        "/assets/LATIN/kelite_moluoxini.png": {
            "scale": 1.24,
            "offsetX": 13,
            "offsetY": 28
        },
        "/assets/LATIN/__闲置__LATIN_25.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/BURGUNDIANS/bogendigongguo_rangdepuleixi.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/xin_liuchong.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/PERSIAN/bfe_agha_mohammad.png": {
            "scale": 1.22,
            "offsetX": 13,
            "offsetY": -24
        },
        "/assets/PERSIAN/keerman_huosilao.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JAPAN/bfe_ukita_hideie.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/KHMER/champa_jaya_indravarman_iv.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/THRACIAN/yili_bato.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/FRANKS/falanji_kalman.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/LATIN/gen_maximilian_sforza.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/ORIE/aiji_neiketaneibu.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/PERSIAN/bfe2_pharnabazus.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 48
        },
        "/assets/PERSIAN/xisi_amr.png": {
            "scale": 1.04,
            "offsetX": 25,
            "offsetY": -9
        },
        "/assets/GERMANIC/hre_siegfried.png": {
            "scale": 1.18,
            "offsetX": 19,
            "offsetY": 32
        },
        "/assets/CENTRAL/__闲置__CENTRAL_68.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEI/bfe_wangjing.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/POLES/bfe_bogislaw_i.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/FRANKS/gen_louis_xi.png": {
            "scale": 1.22,
            "offsetX": 1,
            "offsetY": 39
        },
        "/assets/JAPAN/gen_akechi_mitsuhide.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/ROMA/wangdaer_bonifatiwusi.png": {
            "scale": 1.24,
            "offsetX": 6,
            "offsetY": 21
        },
        "/assets/CENTRAL/song_peiji.png": {
            "scale": 1.14,
            "offsetX": 16,
            "offsetY": 16
        },
        "/assets/MUGHAL/bfe2_dhanananda.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/BASHU/bfe3_75.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/HUGUANG/longwu_zhengcai.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/HUGUANG/bfe2_zi_chang.png": {
            "scale": 1.3,
            "offsetX": 16,
            "offsetY": 4
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_34.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/CENTRAL/daozhou_yangzaixing.png": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/BASHU/bfe3_78.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 29
        },
        "/assets/PERSIAN/dulan_muzaffarkhan.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SLAVIC/eluosi_diguo_apraksin.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/SLAVIC/kaleiliya_kelimusuoboliefu.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/VARANGIANS/gen_sineus.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 42
        },
        "/assets/SLAVIC/ante_boz.png": {
            "scale": 0.9,
            "offsetX": 8,
            "offsetY": 10
        },
        "/assets/ATHENIANS/bfe2_cleon.png": {
            "scale": 1.16,
            "offsetX": -14,
            "offsetY": 29
        },
        "/assets/SAXONS/wende_heinrich_loewe.png": {
            "scale": 0.96,
            "offsetX": 4,
            "offsetY": 0
        },
        "/assets/DANES/danmai_godfred.png": {
            "scale": 1.18,
            "offsetX": -9,
            "offsetY": 29
        },
        "/assets/ORIE/abasi_mustasim.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/ATHENIANS/bfe2_conon.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 49
        },
        "/assets/BERBER/womaya_yahya.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/SPANISH/kasidiliya_peideluobeilaerde.png": {
            "scale": 0.94,
            "offsetX": 4,
            "offsetY": -9
        },
        "/assets/SPANISH/gen_ramiro_ii.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/BRITONS/gen_gilbert.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BULGARIANS/duonaobaojia_samuel.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/VARANGIANS/luosi_svyatopolk.png": {
            "scale": 0.9,
            "offsetX": 5,
            "offsetY": -23
        },
        "/assets/SICILIANS/hre_manfred.png": {
            "scale": 1.08,
            "offsetX": 23,
            "offsetY": 44
        },
        "/assets/JAPAN/bfe_sogo_kazumasa.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/JAPAN/bfe_oda_nobuhide.png": {
            "scale": 0.92,
            "offsetX": 2,
            "offsetY": 6
        },
        "/assets/FRANKS/gen_boucicaut.png": {
            "scale": 1.18,
            "offsetX": 7,
            "offsetY": 37
        },
        "/assets/GURJARAS/bfe_muzaffar_shah.png": {
            "scale": 0.96,
            "offsetX": 7,
            "offsetY": -26
        },
        "/assets/ORIE/gen_aristobulus_ii.png": {
            "scale": 1.16,
            "offsetX": 14,
            "offsetY": 18
        },
        "/assets/MAYANS/gen_uaxaclajuun.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -71
        },
        "/assets/MAYANS/yicha_canek.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/SPANISH/tuotuonake_keertesi.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/KOREA/bfe_wanggeon.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/JIANGNAN/bfe_gao_zhihui.png": {
            "scale": 1.1,
            "offsetX": -13,
            "offsetY": 11
        },
        "/assets/XIANBEI/yuan_d_daulashah.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUGHAL/gen_hemu.png": {
            "scale": 1,
            "offsetX": 1,
            "offsetY": -20
        },
        "/assets/INDIA/bfe_kalinga_king.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/PERSIAN/mixiya_arsames.png": {
            "scale": 1.1,
            "offsetX": 20,
            "offsetY": 13
        },
        "/assets/ATHENIANS/yadian_gongguo_otto.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/GREECE/__闲置__LATIN_08.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 36
        },
        "/assets/PERSIAN/bfe_achaemenes.png": {
            "scale": 0.88,
            "offsetX": 8,
            "offsetY": -2
        },
        "/assets/ORIE/gen_harkhuf.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/ROMA/bfe_crassus.png": {
            "scale": 0.89,
            "offsetX": 5,
            "offsetY": 13
        },
        "/assets/HEXI/bfe3_44.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HEXI/bfe3_43.png": {
            "scale": 1.18,
            "offsetX": 10,
            "offsetY": 18
        },
        "/assets/TIBET/tubo_muzheng.png": {
            "scale": 1.22,
            "offsetX": 24,
            "offsetY": 23
        },
        "/assets/WESTERN/bfe_shulezhong.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/sai_gaijiayun.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ATHENIANS/bfe_gouras.png": {
            "scale": 0.91,
            "offsetX": 8,
            "offsetY": 10
        },
        "/assets/TURKS/osman_kapadan.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BULGARIANS/baojialiya_mikhail.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/BYZANTINE/baizanting_alexios_v.png": {
            "scale": 1.1,
            "offsetX": 8,
            "offsetY": 26
        },
        "/assets/GERMANIC/bfe3_86.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 51
        },
        "/assets/MONGOL/tujue_abo_dagan.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/TIBET/xihai_d_fuyun.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/MONGOL/__闲置__MONGOL_02.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/MONGOL/__闲置__STEPPE_83.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/ming_d_zhouyuji.png": {
            "scale": 1.16,
            "offsetX": 12,
            "offsetY": 4
        },
        "/assets/MONGOL/tujue_xielikehan.png": {
            "scale": 1.24,
            "offsetX": 6,
            "offsetY": 0
        },
        "/assets/XIANBEI/liao_d_xiaoduli.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/XIANBEI/bfe_murongbao.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/CENTRAL/song_renfu.png": {
            "scale": 1.21,
            "offsetX": 44,
            "offsetY": 7
        },
        "/assets/BENGALIS/mengjiala_shamsuddin.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/HUGUANG/longwu_jiaolian.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/HUGUANG/zhongxiang_zhongxiang.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/MACEDONIAN/bfe_antigonus.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL_ASIA/jinzhang_nogai.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_48.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/hezhe_shaerhuda.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ORIE/womaya_abdrahman.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 42
        },
        "/assets/BRITONS/yinggelan_warenne.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 51
        },
        "/assets/JIANGNAN/bfe_wangyan.png": {
            "scale": 1.15,
            "offsetX": -16,
            "offsetY": 6
        },
        "/assets/CENTRAL/bfe_liuping.png": {
            "scale": 0.91,
            "offsetX": 2,
            "offsetY": -30
        },
        "/assets/BURMESE/gen_si_lunfa.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/INDIA/bfe3_25.png": {
            "scale": 0.96,
            "offsetX": 11,
            "offsetY": -21
        },
        "/assets/INDIA/zhuluo_lajindela.png": {
            "scale": 1.28,
            "offsetX": 13,
            "offsetY": -29
        },
        "/assets/GURJARAS/zhelouqi_puliteweilajie.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BYZANTINE/baizanting_nikephoros_phokas.png": {
            "scale": 1.36,
            "offsetX": -6,
            "offsetY": 39
        },
        "/assets/ATHENIANS/xilawangguo_kolokotronis.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/TURKS/bfe_kehaya_mustafa.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/GERMANIC/habusibao_eugene.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/TURKS/bfe_mustafa_ii.png": {
            "scale": 0.94,
            "offsetX": 5,
            "offsetY": -8
        },
        "/assets/MAGYAR/mazhaer_bela_iv.png": {
            "scale": 1.22,
            "offsetX": 20,
            "offsetY": 46
        },
        "/assets/WEI/bfe3_71.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/WEI/houhan_lishouzhen.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/hou_zhou_guowei.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/MONGOL/xijue_ashina_funian.png": {
            "scale": 1.17,
            "offsetX": 5,
            "offsetY": 16
        },
        "/assets/KHMER/bfe_mahathammaracha.png": {
            "scale": 1.28,
            "offsetX": 1,
            "offsetY": -70
        },
        "/assets/ATHENIANS/gen_miltiades.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/VIKINGS/gen_charles_xii.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GERMANIC/bfe_sigismund.png": {
            "scale": 1.16,
            "offsetX": 14,
            "offsetY": 25
        },
        "/assets/WESTERN/__闲置__WESTERN_41.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/WESTERN/yarkand_abudulatifu.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ORIE/xibolai_youdamajiabi.png": {
            "scale": 1.22,
            "offsetX": -17,
            "offsetY": 29
        },
        "/assets/CENTRAL_ASIA/kokand_alimukuli.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/WEI/bfe2_xun_linfu.png": {
            "scale": 1.19,
            "offsetX": 21,
            "offsetY": 9
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_16.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/MONGOL/__闲置__MONGOL_03.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/MONGOL/gaoche_afuzhiluo.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/yin_yuejin.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/WESTERN/__闲置__WESTERN_42.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/WESTERN/weiwuer_yusubu.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BURGUNDIANS/bogendi_gundioc.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/GERMANIC/shiwaben_barbarossa.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/MONGOL/__闲置__MONGOL_04.png": {
            "scale": 0.78,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MONGOL/zubu_mogusi.png": {
            "scale": 1.1,
            "offsetX": 7,
            "offsetY": 18
        },
        "/assets/MONGOL/zhasaketu_zhasakesubadi.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/JAPAN/bfe_todo_takakage.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/JAPAN/otomo_sorin.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/KOREA/bfe3_31.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/WEI/gen_yang_hao.png": {
            "scale": 1.16,
            "offsetX": 8,
            "offsetY": -20
        },
        "/assets/MAGYAR/bfe_bulcsu.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/han_fengting.png": {
            "scale": 1.11,
            "offsetX": 20,
            "offsetY": -6
        },
        "/assets/TURKS/gen_mustafa_pasha.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/SPARTANS/bfe2_cleombrotus_i.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/LITHUANIANS/litaowan_ostrogski.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/CENTRAL/sui_yuwenshu.png": {
            "scale": 1.47,
            "offsetX": -25,
            "offsetY": 50
        },
        "/assets/XIANBEI/bfe_yibula.png": {
            "scale": 1.18,
            "offsetX": -2,
            "offsetY": -10
        },
        "/assets/CENTRAL/bfe3_70.png": {
            "scale": 1.22,
            "offsetX": 12,
            "offsetY": 20
        },
        "/assets/SPANISH/gen_juan_i_castile.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/WEI/ming_shenyourong.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/HUGUANG/longwu_zhengzhilong.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/JIANGNAN/__闲置__zhaosong_24.png": {
            "scale": 0.94,
            "offsetX": 12,
            "offsetY": -14
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_15.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/GREECE/bfe_ypsilantis.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/CENTRAL/__多余__CENTRAL_02.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/CENTRAL/zhangchu_chensheng.png": {
            "scale": 0.97,
            "offsetX": 13,
            "offsetY": -10
        },
        "/assets/WEI/gen_qiu_luan.png": {
            "scale": 1.24,
            "offsetX": 24,
            "offsetY": -22
        },
        "/assets/NORTHEAST/__多余__NORTHEAST_01.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/gen_zengguofan.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/KHMER/66cc862e-676b-4ac9-8bf1-d4125fe1e3e8.png": {
            "scale": 1.13,
            "offsetX": -5,
            "offsetY": -19
        },
        "/assets/MALAY/__闲置__MALAY_03.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/KHMER/taiyuan_menglai.png": {
            "scale": 1.17,
            "offsetX": -5,
            "offsetY": -19
        },
        "/assets/MALAY/gen_rajah_hijau.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/BASHU/dali_gaoliangcheng.png": {
            "scale": 1,
            "offsetX": 14,
            "offsetY": 3
        },
        "/assets/BASHU/nanzhao_duanqiuxian.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BURMESE/pyu_duttabaung.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/__多余__CENTRAL_03.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/tiele_qibiheli.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/HEXI/ganzhou_huihu_yeluohu.png": {
            "scale": 1.24,
            "offsetX": 11,
            "offsetY": 24
        },
        "/assets/CENTRAL/tang_zhangchengjian.png": {
            "scale": 1.02,
            "offsetX": 19,
            "offsetY": -31
        },
        "/assets/CENTRAL/han_d_wangji.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/LATIN/gen_pietro_tiepolo.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 42
        },
        "/assets/LATIN/pisa_manfuleidi.png": {
            "scale": 0.88,
            "offsetX": 1,
            "offsetY": -13
        },
        "/assets/SICILIANS/bfe_landi.png": {
            "scale": 1.24,
            "offsetX": 24,
            "offsetY": 0
        },
        "/assets/HUGUANG/bfe_xiangliang.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/SLAVIC/nuogai_wotehuofusiji_v2.png": {
            "scale": 1.3,
            "offsetX": 5,
            "offsetY": 21
        },
        "/assets/CUMAN/gesake_khmelnytsky.png": {
            "scale": 1.2,
            "offsetX": 2,
            "offsetY": 10
        },
        "/assets/WEI/__闲置__daming_13.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/XIANBEI/qingyuan_yijun_ounanxi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/BURMESE/bfe_mingyiswa.png": {
            "scale": 0.88,
            "offsetX": -6,
            "offsetY": -20
        },
        "/assets/JIANGNAN/wuyue_caoxin.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/MUISCA/cueva_panjiyake.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/MAYANS/mayapan_hunac_ceel.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -33
        },
        "/assets/MAYANS/gen_pakal.png": {
            "scale": 1.04,
            "offsetX": 7,
            "offsetY": -19
        },
        "/assets/WESTERN/bfe_guangde.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/INDIA/zhamolin_trimumpala.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MACEDONIAN/bfe3_23.png": {
            "scale": 1.1,
            "offsetX": 9,
            "offsetY": 19
        },
        "/assets/MAGYAR/mazhaer_charles_i.png": {
            "scale": 1.16,
            "offsetX": 31,
            "offsetY": 45
        },
        "/assets/VARANGIANS/luosi_siweinieerde.png": {
            "scale": 0.94,
            "offsetX": 8,
            "offsetY": -8
        },
        "/assets/SLAVIC/moerdaweiya_lepushenneiyanu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/LITHUANIANS/bfe_smolensk_voivode.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/TIBET/tubo_lunmangre.png": {
            "scale": 1.17,
            "offsetX": 19,
            "offsetY": 27
        },
        "/assets/BASHU/shu_wangsi.png": {
            "scale": 1.2,
            "offsetX": 23,
            "offsetY": -11
        },
        "/assets/XIANBEI/gen_toghus_temur.png": {
            "scale": 1.22,
            "offsetX": 22,
            "offsetY": 17
        },
        "/assets/WEI/tuoba_yuanying.png": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/TUPI/gen_hatuey.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/MONGOL/__闲置__STEPPE_87.png": {
            "scale": 1.2,
            "offsetX": 5,
            "offsetY": -9
        },
        "/assets/BURMESE/__闲置__DIANQIAN_23.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/BURMESE/__闲置__DIANQIAN_24.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/BURMESE/__闲置__DIANQIAN_25.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/BURMESE/__闲置__DIANQIAN_30.png": {
            "scale": 1.04,
            "offsetX": 13,
            "offsetY": 19
        },
        "/assets/BURMESE/__闲置__DIANQIAN_35.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BURMESE/__闲置__DIANQIAN_36.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_13.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_28.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_30.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_55.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BYZANTINE/__闲置__WEST_ASIA_60.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL/bfe3_14.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__litang_05.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/__闲置__litang_10.png": {
            "scale": 1.07,
            "offsetX": 11,
            "offsetY": -5
        },
        "/assets/CENTRAL/__闲置__litang_11.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/__闲置__litang_14.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL/__闲置__litang_15.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/__闲置__litang_16.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__litang_17.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__liuhan_13.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL/__闲置__liuhan_16.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/__闲置__liuhan_22.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/CENTRAL/__闲置__liuhan_23.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/CENTRAL/__闲置__liuhan_24.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/__闲置__liuhan_26.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/CENTRAL/__闲置__liuhan_29.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -46
        },
        "/assets/CENTRAL/__闲置__liuhan_30.png": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": -30
        },
        "/assets/CENTRAL/__闲置__wuzhou_04.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__wuzhou_08.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/CENTRAL/__闲置__wuzhou_10.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/__闲置__wuzhou_11.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/CENTRAL/__闲置__wuzhou_14.png": {
            "scale": 1.06,
            "offsetX": 6,
            "offsetY": 10
        },
        "/assets/CENTRAL/__闲置__wuzhou_15.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/__闲置__wuzhou_16.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/__闲置__wuzhou_18.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/__闲置__wuzhou_19.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/CENTRAL/__闲置__wuzhou_20.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/CENTRAL/__闲置__wuzhou_22.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/__闲置__wuzhou_25.png": {
            "scale": 0.85,
            "offsetX": 0,
            "offsetY": -45
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_21.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_28.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_50.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/GREECE/__闲置__CENTRAL_ASIA_61.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/GREECE/__闲置__GREEK_01.png": {
            "scale": 1.44,
            "offsetX": 0,
            "offsetY": 58
        },
        "/assets/GREECE/__闲置__GREEK_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GREECE/__闲置__WEST_ASIA_07.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/GREECE/__闲置__WEST_ASIA_09.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/GREECE/__闲置__WEST_ASIA_31.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/GREECE/__闲置__WEST_ASIA_33.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/GREECE/__闲置__WEST_ASIA_35.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GREECE/__闲置__WEST_ASIA_38.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/GREECE/__闲置__WEST_ASIA_48.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREECE/__闲置__WEST_ASIA_57.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/GREECE/__闲置__WEST_ASIA_58.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/GREECE/__闲置__WEST_ASIA_59.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 20
        },
        "/assets/GREECE/__闲置__WEST_ASIA_61.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/GREECE/__闲置__WEST_ASIA_62.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/GREECE/__闲置__WEST_ASIA_63.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MUGHAL/mowoer_mukelabuhan.png": {
            "scale": 0.83,
            "offsetX": -1,
            "offsetY": 2
        },
        "/assets/JIANGNAN/__多余__JIANGNAN_01.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/JIANGNAN/__闲置__zhaosong_15.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/JIANGNAN/__闲置__zhaosong_16.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/JIANGNAN/__闲置__zhaosong_17.png": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": 24
        },
        "/assets/JIANGNAN/__闲置__zhaosong_18.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/JIANGNAN/__闲置__zhaosong_20.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": 22
        },
        "/assets/JIANGNAN/__闲置__zhaosong_21.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/JIANGNAN/__闲置__zhaosong_22.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JIANGNAN/__闲置__zhaosong_25.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/JIANGNAN/__闲置__zhaosong_26.png": {
            "scale": 0.97,
            "offsetX": 14,
            "offsetY": -13
        },
        "/assets/JIANGNAN/__闲置__zhaosong_27.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/JIANGNAN/__闲置__zhaosong_28.png": {
            "scale": 0.81,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/LATIN/__闲置__WEST_ASIA_06.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/MALAY/__闲置__MALAY_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/__闲置__CENTRAL_ASIA_72.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/MONGOL/__闲置__CENTRAL_ASIA_83.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/MONGOL/__闲置__STEPPE_46.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MONGOL/__闲置__STEPPE_47.png": {
            "scale": 1.05,
            "offsetX": 4,
            "offsetY": -7
        },
        "/assets/MONGOL/__闲置__STEPPE_48.png": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/MONGOL/__闲置__STEPPE_49.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/MONGOL/__闲置__STEPPE_63.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/MONGOL/__闲置__STEPPE_64.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/MONGOL/__闲置__STEPPE_69.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/MONGOL/__闲置__STEPPE_71.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/MONGOL/__闲置__STEPPE_78.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MONGOL/__闲置__STEPPE_80.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/MONGOL/__闲置__STEPPE_81.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/MONGOL/__闲置__STEPPE_84.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/MONGOL/__闲置__STEPPE_88.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/MONGOL/__闲置__STEPPE_91.png": {
            "scale": 1.05,
            "offsetX": 1,
            "offsetY": 4
        },
        "/assets/MONGOL/__闲置__STEPPE_92.png": {
            "scale": 0.82,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/MONGOL/__闲置__STEPPE_93.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/__闲置__STEPPE_94.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/MONGOL/__闲置__STEPPE_95.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/MONGOL/__闲置__WEST_ASIA_20.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/NORTHEAST/__闲置__manqing_06.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_30.png": {
            "scale": 0.86,
            "offsetX": 0,
            "offsetY": -62
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_05.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_08.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_11.png": {
            "scale": 0.93,
            "offsetX": -13,
            "offsetY": 26
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_12.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_13.png": {
            "scale": 0.82,
            "offsetX": 10,
            "offsetY": 9
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_17.png": {
            "scale": 0.87,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_20.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/VIETNAMESE/__闲置__LINGNAN_21.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/VIETNAMESE/__闲置__WESTERN_24.png": {
            "scale": 0.84,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/WEI/__闲置__daming_09.png": {
            "scale": 0.99,
            "offsetX": 19,
            "offsetY": -22
        },
        "/assets/WEI/__闲置__daming_12.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/WEI/__闲置__daming_14.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/WEI/__闲置__daming_16.png": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": 37
        },
        "/assets/WEI/__闲置__JIANGNAN_20.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/WEI/__闲置__JIANGNAN_21.png": {
            "scale": 1.1,
            "offsetX": 6,
            "offsetY": 3
        },
        "/assets/WEI/__闲置__JIANGNAN_22.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": -78
        },
        "/assets/WEI/__闲置__JIANGNAN_23.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/WEI/__闲置__NORTH_03.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/WEI/__闲置__NORTH_04.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/WEI/__闲置__NORTH_05.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/WEI/__闲置__NORTH_06.png": {
            "scale": 0.83,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/WEI/__闲置__NORTH_08.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/xianqin/__闲置__yingqin_01.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/xianqin/__闲置__yingqin_04.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/xianqin/__闲置__yingqin_05.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/xianqin/__闲置__yingqin_06.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/xianqin/__闲置__yingqin_08.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/xianqin/__闲置__yingqin_09.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/xianqin/__闲置__yingqin_10.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BURMESE/gen_razadarit.png": {
            "scale": 1.12,
            "offsetX": 22,
            "offsetY": -29
        },
        "/assets/CENTRAL/bfe3_45.png": {
            "scale": 1.22,
            "offsetX": 26,
            "offsetY": 17
        },
        "/assets/MONGOL/khoshut_lhasang.png": {
            "scale": 0.97,
            "offsetX": -3,
            "offsetY": 0
        },
        "/assets/BENGALIS/gen_shashanka.png": {
            "scale": 1.08,
            "offsetX": 26,
            "offsetY": -8
        },
        "/assets/NORTHEAST/dajin_wanyanchengyu.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/LITHUANIANS/gen_jogaila.png": {
            "scale": 1.18,
            "offsetX": 45,
            "offsetY": 18
        },
        "/assets/BERBER/mulabite_abubakr.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/INCA/inca_huayna.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/SPANISH/xibanya_cordoba.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/ORIE/abasi_imam.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/__多余__ORIE_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/ORIE/ayoubu_turanshah.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/PORTUGUESE/__多余__PORTUGUESE_01.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/PORTUGUESE/putaoya_raposo.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BRITONS/gen_suffolk.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/BRITONS/gen_vernon.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 47
        },
        "/assets/CELTS/weiershi_arthur.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/CELTS/weiershi_mordred.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/BRITONS/yinggelan_clare.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/BRITONS/yinggelan_delake.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CELTS/yinggelan_gawain.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/BRITONS/yinggelan_friartuck.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BRITONS/yinggelan_fastolf.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/BRITONS/yinggelan_henlimogen.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/BRITONS/yinggelan_henryii.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CELTS/yinggelan_lancelot.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/BRITONS/yinggelan_lionheart.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BRITONS/yinggelan_littlejohn.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/BRITONS/yinggelan_nottingham.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BRITONS/yinggelan_robinhood.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CELTS/yinggelan_tristan.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/BRITONS/yinggelan_yuehansimisi.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BRITONS/yinggelan_yuehanjifade.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/TURKS/bfe_sinan_pasha.png": {
            "scale": 1.1,
            "offsetX": 8,
            "offsetY": -7
        },
        "/assets/CENTRAL/song_bizaiyu.png": {
            "scale": 1.03,
            "offsetX": 14,
            "offsetY": -30
        },
        "/assets/WEI/wei_xuchu.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/__闲置__CENTRAL_70.png": {
            "scale": 1.21,
            "offsetX": 22,
            "offsetY": 17
        },
        "/assets/FRANKS/gen_raymond_berenguer_iv.png": {
            "scale": 1.16,
            "offsetX": 18,
            "offsetY": 3
        },
        "/assets/HUNS/awaer_bayan.png": {
            "scale": 1.2,
            "offsetX": -16,
            "offsetY": 29
        },
        "/assets/TURKS/bfe_suleiman_pasha.png": {
            "scale": 1.1,
            "offsetX": 9,
            "offsetY": -19
        },
        "/assets/LATIN/__闲置__LATIN_26.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/LATIN/lunbadi_alboin.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/JAPAN/__闲置__JAPAN_36.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JAPAN/__多余__JAPAN_01.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JAPAN/toyotomi_asai_chacha.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/BURMESE/gen_binnya_dala.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/BYZANTINE/baizanting_peiteluonasi.png": {
            "scale": 1.32,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/VIETNAMESE/yuenan_buibi.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ROMA/bfe_gaius_livius.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/HUGUANG/han_liubiao.png": {
            "scale": 1.16,
            "offsetX": 26,
            "offsetY": 9
        },
        "/assets/CENTRAL/bfe_chuzi.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/JIANGNAN/liusong_tanshao.png": {
            "scale": 1.31,
            "offsetX": 33,
            "offsetY": -8
        },
        "/assets/WEI/tuoba_weijingxin.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -9
        },
        "/assets/CENTRAL/song_weisheng.png": {
            "scale": 1.07,
            "offsetX": 5,
            "offsetY": -7
        },
        "/assets/SASANIAN/__闲置__SASANIAN_01.png": {
            "scale": 0.96,
            "offsetX": 9,
            "offsetY": -4
        },
        "/assets/SASANIAN/safawei_d_tahmasp.png": {
            "scale": 0.86,
            "offsetX": 13,
            "offsetY": -35
        },
        "/assets/SPANISH/xibanya_hurtado_mendoza.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/song_dongxian.png": {
            "scale": 1.2,
            "offsetX": 1,
            "offsetY": 4
        },
        "/assets/PERSIAN/kesaiya_kashtiliash.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/han_d_wangbiao.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/CENTRAL/__闲置__CENTRAL_72.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/HEXI/qianhui_baiyanhu.png": {
            "scale": 0.91,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/BERBER/__闲置__BERBER_01.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/BERBER/bfe_bomilcar.png": {
            "scale": 1.17,
            "offsetX": 3,
            "offsetY": 48
        },
        "/assets/SLAVIC/saierweiya_xingeliqi.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/BERBER/bfe_abdulaziz_crete.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/BERBER/muwaxide_axatafu.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/BERBER/muwaxide_yakubu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/BERBER/gen_kusaila.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/BERBER/gen_ali_ibn_yusuf.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 37
        },
        "/assets/BERBER/gen_abu_yahya.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/BERBER/buni_mathos.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/BASHU/shu_hezhi.png": {
            "scale": 1,
            "offsetX": -11,
            "offsetY": -29
        },
        "/assets/SASANIAN/sashan_beilusi.png": {
            "scale": 1.08,
            "offsetX": 21,
            "offsetY": -7
        },
        "/assets/CELTS/bfe_dalriada_king.png": {
            "scale": 1.22,
            "offsetX": -19,
            "offsetY": 25
        },
        "/assets/CENTRAL/liang_d_zhuyouning.png": {
            "scale": 1.11,
            "offsetX": 20,
            "offsetY": -6
        },
        "/assets/NORTHEAST/gen_furdan.png": {
            "scale": 1.02,
            "offsetX": 10,
            "offsetY": -37
        },
        "/assets/ORIE/abasi_muwafake.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GERMANIC/bfe_coyett.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/JAPAN/oda_kukiyoshitaka.png": {
            "scale": 1.22,
            "offsetX": 29,
            "offsetY": 10
        },
        "/assets/ROMA/aitiliusi.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/SLAVIC/bfe_chelyadnin.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/XIANBEI/yuan_d_tuotuo.png": {
            "scale": 1.04,
            "offsetX": 2,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/jiazini_khusrau_malik.png": {
            "scale": 1.07,
            "offsetX": 5,
            "offsetY": 4
        },
        "/assets/BASHU/shu_zhangyi.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/KHMER/siam_zhengxin.png": {
            "scale": 1.04,
            "offsetX": 4,
            "offsetY": -25
        },
        "/assets/WEI/bfe_zhanghe.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/BASHU/qianshu_wangzongshou.png": {
            "scale": 1.08,
            "offsetX": 11,
            "offsetY": -4
        },
        "/assets/SPANISH/gen_ignacio_loyola.png": {
            "scale": 1.16,
            "offsetX": 19,
            "offsetY": 25
        },
        "/assets/SPANISH/gen_fernan_gonzalez.png": {
            "scale": 0.92,
            "offsetX": 6,
            "offsetY": 2
        },
        "/assets/VARANGIANS/gen_rurik.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/LATIN/yidali_wangguo_garibaldi.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ROMA/waluo.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/ROMA/jiaohuangguo_leoi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/ROMA/luoma_catulus.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/ROMA/bfe3_79.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 47
        },
        "/assets/ROMA/bfe3_77.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/ROMA/bfe3_63.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 15
        },
        "/assets/ROMA/bfe3_51.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 48
        },
        "/assets/ROMA/bfe3_4.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ROMA/baolusi.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/ROMA/__闲置__WEST_ASIA_09.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/HUGUANG/bfe2_ziyu.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL/han_d_pengyue.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/JIANGNAN/wu_taohuang.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/song_xielin.png": {
            "scale": 1.2,
            "offsetX": 29,
            "offsetY": 8
        },
        "/assets/JIANGNAN/taiping_yangxiuqing.png": {
            "scale": 1.08,
            "offsetX": 6,
            "offsetY": -10
        },
        "/assets/JIANGNAN/__闲置__JIANGNAN_32.png": {
            "scale": 1.02,
            "offsetX": 6,
            "offsetY": 1
        },
        "/assets/WEI/ming_d_wuweizhong.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/kejia_wentianxiang.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/CENTRAL/bfe3_88.png": {
            "scale": 1.13,
            "offsetX": 16,
            "offsetY": 6
        },
        "/assets/NORTHEAST/manzhou_nuerhachi.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/NORTHEAST/dajin_wanyan_zhongde.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -29
        },
        "/assets/NORTHEAST/dajin_wanyaneke.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/bfe_liu_shang.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/MALAY/sumuroyi_sumuroy.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/MALAY/gen_gajah_mada.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/JAPAN/__闲置__JAPAN_37.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/JAPAN/bfe_ajibaldo.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/HUGUANG/chuguo_yangyouji.png": {
            "scale": 1.02,
            "offsetX": -9,
            "offsetY": -47
        },
        "/assets/WEI/zhuozhou_anshouzhong.png": {
            "scale": 0.99,
            "offsetX": 12,
            "offsetY": 4
        },
        "/assets/CENTRAL/han_d_sunang.png": {
            "scale": 1.29,
            "offsetX": 22,
            "offsetY": 10
        },
        "/assets/BURMESE/bfe_takayutpi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/JAPAN/toyotomi_horiuchiujiyoshi.png": {
            "scale": 1.08,
            "offsetX": 33,
            "offsetY": 12
        },
        "/assets/MONGOL/rouran_anagui.png": {
            "scale": 1.24,
            "offsetX": 11,
            "offsetY": 0
        },
        "/assets/MONGOL/rouran_doulun.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JAPAN/haikou_maohaifeng.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/JIANGNAN/wuzhou_wangwenjin.png": {
            "scale": 1.32,
            "offsetX": 11,
            "offsetY": 24
        },
        "/assets/CENTRAL/song_zhangru.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/tang_tianjun.png": {
            "scale": 1.02,
            "offsetX": 16,
            "offsetY": -19
        },
        "/assets/JIANGNAN/gen_liu_guoxuan.png": {
            "scale": 1.26,
            "offsetX": 20,
            "offsetY": 6
        },
        "/assets/SASANIAN/yilihanguo_kitbuqa.png": {
            "scale": 1.1,
            "offsetX": 12,
            "offsetY": 16
        },
        "/assets/MONGOL/bfe3_38.png": {
            "scale": 1.3,
            "offsetX": 42,
            "offsetY": -17
        },
        "/assets/FRANKS/aosiruowen_baodewen.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/ORIE/gen_toghtekin.png": {
            "scale": 1.14,
            "offsetX": 33,
            "offsetY": 12
        },
        "/assets/MACEDONIAN/gen_perdiccas.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/KOREA/baiji_shenjian.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_54.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/xingan_hailancha.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/NORTHEAST/bfe_fuquan.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -55
        },
        "/assets/NORTHEAST/gen_kangxi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/NORTHEAST/gen_mingrui.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/NORTHEAST/gen_nikan.png": {
            "scale": 0.93,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/NORTHEAST/manzhou_d_sabusu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/ORIE/bfe2_enlil_nadin_ahi.png": {
            "scale": 1.04,
            "offsetX": 7,
            "offsetY": 3
        },
        "/assets/WEI/zhuozhou_shisiming.png": {
            "scale": 1.14,
            "offsetX": 5,
            "offsetY": 19
        },
        "/assets/CENTRAL/song_lijilong.png": {
            "scale": 1.17,
            "offsetX": 14,
            "offsetY": 4
        },
        "/assets/CENTRAL/long2_weixiaokuan.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/PERSIAN/__闲置__PERSIAN_05.png": {
            "scale": 1,
            "offsetX": 11,
            "offsetY": -5
        },
        "/assets/PERSIAN/gen_cambyses.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/CENTRAL/bfe2_bao_shuya.png": {
            "scale": 1.21,
            "offsetX": 12,
            "offsetY": 12
        },
        "/assets/WEI/erzhu_erzhuzhao.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/bfe_prince_chao.png": {
            "scale": 1.19,
            "offsetX": 25,
            "offsetY": -4
        },
        "/assets/WEI/zhanger.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/baibo_zhangjue.png": {
            "scale": 1.28,
            "offsetX": 17,
            "offsetY": 1
        },
        "/assets/WEI/ming_d_tanlun.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -40
        },
        "/assets/WEI/bfe3_85.png": {
            "scale": 1.28,
            "offsetX": 34,
            "offsetY": 10
        },
        "/assets/WEI/__闲置__daming_15.png": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/CENTRAL/bfe_cb_qin_1.png": {
            "scale": 1.05,
            "offsetX": 7,
            "offsetY": -5
        },
        "/assets/CENTRAL/han_d_jiazong.png": {
            "scale": 1.04,
            "offsetX": 3,
            "offsetY": -16
        },
        "/assets/XIANBEI/bfe3_74.png": {
            "scale": 1.3,
            "offsetX": 25,
            "offsetY": 22
        },
        "/assets/XIANBEI/bfe3_87.png": {
            "scale": 1.2,
            "offsetX": 15,
            "offsetY": 0
        },
        "/assets/JIANGNAN/dongjin_simachi.png": {
            "scale": 1.15,
            "offsetX": 4,
            "offsetY": -2
        },
        "/assets/CENTRAL/__闲置__xianqin_08.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL/__闲置__xianqin_29.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -37
        },
        "/assets/CENTRAL/__闲置__xianqin_30.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/__闲置__xianqin_33.png": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/CENTRAL/__闲置__xianqin_37.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/CENTRAL/__闲置__xianqin_38.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/CENTRAL/__闲置__xianqin_39.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/__闲置__yingqin_05.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/CENTRAL/__闲置__yingqin_08.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/SASANIAN/yisatisi_yisatisi.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/PERSIAN/kamanniyaxingsheng_asipulansi.png": {
            "scale": 1.24,
            "offsetX": -13,
            "offsetY": -8
        },
        "/assets/SASANIAN/sashan_shah.png": {
            "scale": 0.92,
            "offsetX": 1,
            "offsetY": -17
        },
        "/assets/PERSIAN/midi_astyages.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/PERSIAN/aqimeinide_mazares.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/TURKS/ldiya_pactyes.png": {
            "scale": 1.08,
            "offsetX": 3,
            "offsetY": -15
        },
        "/assets/PERSIAN/aqimeinide_harpagus.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/aiaoniya_charopinus.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/lycia_shouling.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -15
        },
        "/assets/ORIE/wuer_boshasha.png": {
            "scale": 1.16,
            "offsetX": -7,
            "offsetY": -2
        },
        "/assets/CUMAN/sijitai_tomyris.png": {
            "scale": 1.25,
            "offsetX": 12,
            "offsetY": 13
        },
        "/assets/ORIE/bfe_achish.png": {
            "scale": 1.18,
            "offsetX": 4,
            "offsetY": -37
        },
        "/assets/ORIE/aiji_psamtik_iii.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ORIE/bfe2_nidintu_bel.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/PERSIAN/midi_phraortes.png": {
            "scale": 1.12,
            "offsetX": -17,
            "offsetY": -27
        },
        "/assets/PERSIAN/aqimeinide_megabazus.png": {
            "scale": 0.98,
            "offsetX": 7,
            "offsetY": 15
        },
        "/assets/PERSIAN/aqimeinide_megabates.png": {
            "scale": 1.18,
            "offsetX": 13,
            "offsetY": 1
        },
        "/assets/GREECE/naxos_lgedamisi.png": {
            "scale": 1.1,
            "offsetX": 4,
            "offsetY": 15
        },
        "/assets/ORIE/bfe_abdulaziz_crete.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ORIE/bfe2_nabonidus.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/aiaoniya_dionysius.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/PERSIAN/bfe2_mardonius.png": {
            "scale": 1.02,
            "offsetX": 11,
            "offsetY": 10
        },
        "/assets/SPARTANS/lagoniya_leotychidas.png": {
            "scale": 1.24,
            "offsetX": 15,
            "offsetY": -6
        },
        "/assets/PERSIAN/aqimeinide_artaphernes_younger.png": {
            "scale": 1.18,
            "offsetX": 13,
            "offsetY": -3
        },
        "/assets/ATHENIANS/xila_cimon.png": {
            "scale": 1.2,
            "offsetX": 30,
            "offsetY": 0
        },
        "/assets/GREECE/thasos_shouling.png": {
            "scale": 1.18,
            "offsetX": 4,
            "offsetY": -6
        },
        "/assets/SPARTANS/lagoniya_archidamus_ii.png": {
            "scale": 1.14,
            "offsetX": 22,
            "offsetY": -25
        },
        "/assets/GREECE/messenia_shouling.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/ATHENIANS/xila_pericles.png": {
            "scale": 1.28,
            "offsetX": 0,
            "offsetY": 31
        },
        "/assets/GREECE/boootiya_pagondas.png": {
            "scale": 1.18,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_myronides.png": {
            "scale": 1.26,
            "offsetX": 12,
            "offsetY": 6
        },
        "/assets/ATHENIANS/xila_tolmides.png": {
            "scale": 1,
            "offsetX": 4,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_feiluokelisi.png": {
            "scale": 0.98,
            "offsetX": 29,
            "offsetY": 0
        },
        "/assets/ROMA/luoma_gongheguo_gen_63.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/TIBET/bfe_cb_tubo_1.png": {
            "scale": 1.17,
            "offsetX": 35,
            "offsetY": 19
        },
        "/assets/XIANBEI/yongxiebu_gen_133.png": {
            "scale": 1.22,
            "offsetX": 31,
            "offsetY": -6
        },
        "/assets/JIANGNAN/bfe_cb_dongjin_3.png": {
            "scale": 1.49,
            "offsetX": 69,
            "offsetY": -1
        },
        "/assets/SAXONS/wende_johnfriedrich.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/VIETNAMESE/bfe_tran_duc_tong.png": {
            "scale": 1.16,
            "offsetX": 57,
            "offsetY": -5
        },
        "/assets/WEI/tuoba_gen_383.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/MONGOL/bfe_xiaoceling.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/TIBET/tubo_shouling_2.png": {
            "scale": 1.01,
            "offsetX": 5,
            "offsetY": -5
        },
        "/assets/HUGUANG/bfe_cb_jingzhou_1.png": {
            "scale": 1.32,
            "offsetX": 17,
            "offsetY": -17
        },
        "/assets/XIANBEI/xianbei_gen_312.png": {
            "scale": 1.08,
            "offsetX": 5,
            "offsetY": 28
        },
        "/assets/ORIE/gen_muhammad_xii.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 30
        },
        "/assets/CENTRAL_ASIA/fergana_aleda_gen_479.png": {
            "scale": 1.17,
            "offsetX": 32,
            "offsetY": 8
        },
        "/assets/WEI/bfe_lifu.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/TIBET/tubo_gen_500.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/MACEDONIAN/maqidun_gen_61.png": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": -30
        },
        "/assets/JIANGNAN/dongjin_gen_375.png": {
            "scale": 1.18,
            "offsetX": 12,
            "offsetY": -2
        },
        "/assets/CENTRAL/tang_gen_467.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/CENTRAL/han_d_shouling.png": {
            "scale": 1.05,
            "offsetX": 3,
            "offsetY": 0
        },
        "/assets/MONGOL/nan_xiongnu_gen_165.png": {
            "scale": 1.16,
            "offsetX": 9,
            "offsetY": 6
        },
        "/assets/JIANGNAN/nan_liang_gen_402.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 26
        },
        "/assets/BRITONS/bfe_harold_godwinson.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/VIKINGS/nuowei_erikred.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/MALAY/bfe_purnavarman.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -22
        },
        "/assets/CENTRAL/tang_gen_468.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/zhao_yi_gen_524.png": {
            "scale": 1.44,
            "offsetX": 32,
            "offsetY": 35
        },
        "/assets/TIBET/tubo_gen_493.png": {
            "scale": 1.15,
            "offsetX": 2,
            "offsetY": -17
        },
        "/assets/MONGOL/huihu_gen_451.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ROMA/bfe_cb_gallic_empire_1.png": {
            "scale": 1.08,
            "offsetX": -9,
            "offsetY": -29
        },
        "/assets/CENTRAL/han_d_gen_144.png": {
            "scale": 1.27,
            "offsetX": 5,
            "offsetY": 16
        },
        "/assets/XIANBEI/yuan_d_gen_660.png": {
            "scale": 1.16,
            "offsetX": -3,
            "offsetY": 7
        },
        "/assets/XIANBEI/liao_d_gen_28.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/hou_jin_gen_549.png": {
            "scale": 1.28,
            "offsetX": 2,
            "offsetY": 0
        },
        "/assets/CENTRAL/chengdu_ying_gen_327.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/JIANGNAN/dongjin_gen_328.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/BRITONS/buliedian_gen_731.png": {
            "scale": 1.06,
            "offsetX": 6,
            "offsetY": -14
        },
        "/assets/PURU/xike_gen_732.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MONGOL/xiongnu_shouling.png": {
            "scale": 1.14,
            "offsetX": 5,
            "offsetY": -7
        },
        "/assets/XIANBEI/bfe3_90.png": {
            "scale": 1.1,
            "offsetX": 23,
            "offsetY": 20
        },
        "/assets/ORIE/feilisidin_gaza_shouling.png": {
            "scale": 0.86,
            "offsetX": 3,
            "offsetY": -7
        },
        "/assets/ETHIOPIANS/kushi_border_shouling.png": {
            "scale": 1,
            "offsetX": 19,
            "offsetY": -10
        },
        "/assets/GREECE/naxos_shouling.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -27
        },
        "/assets/THRACIAN/seleisi_brygi_shouling.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/PERSIAN/aqimeinide_tigranes.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/PERSIAN/aqimeinide_byzantium_shouling.png": {
            "scale": 1.32,
            "offsetX": 25,
            "offsetY": -17
        },
        "/assets/PERSIAN/aqimeinide_tithraustes.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/SPARTANS/lagoniya_nicomedes.png": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": 10
        },
        "/assets/GREECE/boootiya_shouling.png": {
            "scale": 1.62,
            "offsetX": 3,
            "offsetY": 47
        },
        "/assets/SPARTANS/lagoniya_gythium_shouling.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/PERSIAN/aqimeinide_artabazus.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/GREECE/boootiya_sparton.png": {
            "scale": 1.16,
            "offsetX": 10,
            "offsetY": -11
        },
        "/assets/ATHENIANS/xila_hagenong.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/THRACIAN/seleisi_edoni_shouling.png": {
            "scale": 0.98,
            "offsetX": 16,
            "offsetY": 0
        },
        "/assets/GREECE/corcyra_meiciades.png": {
            "scale": 1.08,
            "offsetX": -5,
            "offsetY": -19
        },
        "/assets/GREECE/corinth_timanor.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/GREECE/chalkidike_aristeus.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/ATHENIANS/xila_callias.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 39
        },
        "/assets/ATHENIANS/xila_phormio.png": {
            "scale": 0.98,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/ATHENIANS/xila_paches.png": {
            "scale": 1.06,
            "offsetX": 2,
            "offsetY": 12
        },
        "/assets/GREECE/mytilene_shouling.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/ATHENIANS/xila_nixiyasi.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/SICILIANS/syracuse_gylippus.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 9
        },
        "/assets/SPARTANS/lagoniya_mindarus.png": {
            "scale": 0.9,
            "offsetX": 15,
            "offsetY": -2
        },
        "/assets/ATHENIANS/xila_alcibiades.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/SPARTANS/lagoniya_helixus.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -43
        },
        "/assets/SPARTANS/lagoniya_callicratidas.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/ATHENIANS/xila_thrasyllus.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/ATHENIANS/xila_theramenes.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/ATHENIANS/xila_thrasybulus.png": {
            "scale": 1.34,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/SPARTANS/lagoniya_critias.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/GREECE/yilisi_thrasydaeus.png": {
            "scale": 1.28,
            "offsetX": 30,
            "offsetY": 12
        },
        "/assets/SPARTANS/lagoniya_agis_ii.png": {
            "scale": 1.24,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/ATHENIANS/xila_xenophon.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/aqimeinide_artaxerxes_ii.png": {
            "scale": 1.12,
            "offsetX": 21,
            "offsetY": 4
        },
        "/assets/PERSIAN/aqimeinide_orontes.png": {
            "scale": 1.2,
            "offsetX": 30,
            "offsetY": -21
        },
        "/assets/SPARTANS/lagoniya_dercylidas.png": {
            "scale": 1.26,
            "offsetX": 30,
            "offsetY": 23
        },
        "/assets/GREECE/boootiya_ismenias.png": {
            "scale": 1.14,
            "offsetX": 17,
            "offsetY": 15
        },
        "/assets/SPARTANS/lagoniya_peisander.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/SPARTANS/lagoniya_cythera_shouling.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/SPARTANS/lagoniya_lechaeum_shouling.png": {
            "scale": 0.96,
            "offsetX": 6,
            "offsetY": -29
        },
        "/assets/ATHENIANS/xila_iphicrates.png": {
            "scale": 1.1,
            "offsetX": 16,
            "offsetY": 6
        },
        "/assets/SPARTANS/lagoniya_gorgopas.png": {
            "scale": 1,
            "offsetX": 2,
            "offsetY": 3
        },
        "/assets/GREECE/mantinea_shouling.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/SPARTANS/lagoniya_agesipolis_i.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/SPARTANS/lagoniya_phoebidas.png": {
            "scale": 1.26,
            "offsetX": 23,
            "offsetY": -7
        },
        "/assets/SPARTANS/lagoniya_teleutias.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/GREECE/chalkidike_torone_shouling.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/SPARTANS/lagoniya_lysanoridas.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/GREECE/boootiya_pelopidas.png": {
            "scale": 1.14,
            "offsetX": 34,
            "offsetY": 34
        },
        "/assets/SPARTANS/bfe2_pollis.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 34
        },
        "/assets/SPARTANS/lagoniya_gorgoleon.png": {
            "scale": 1.18,
            "offsetX": 7,
            "offsetY": -16
        },
        "/assets/SPARTANS/lagoniya_nicolochus.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_timotheus.png": {
            "scale": 1.12,
            "offsetX": 7,
            "offsetY": -8
        },
        "/assets/VIKINGS/nuowei_hardrada.png": {
            "scale": 0.98,
            "offsetX": 15,
            "offsetY": 0
        },
        "/assets/DANES/danmai_gen_589.png": {
            "scale": 1.02,
            "offsetX": 2,
            "offsetY": 10
        },
        "/assets/JIANGNAN/jianwen_gen_662.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/ming_d_gen_663.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/VIETNAMESE/dayu_ho_gen_664.png": {
            "scale": 1.2,
            "offsetX": 7,
            "offsetY": 7
        },
        "/assets/GREECE/aiaoniya_phocaea_shouling.png": {
            "scale": 1.22,
            "offsetX": 23,
            "offsetY": -11
        },
        "/assets/MACEDONIAN/antigonid_demetrius.png": {
            "scale": 1.3,
            "offsetX": 10,
            "offsetY": 0
        },
        "/assets/WEI/bfe_dou_jiande.png": {
            "scale": 1.03,
            "offsetX": 13,
            "offsetY": 10
        },
        "/assets/CENTRAL/yuwen_xu_gen_443.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/JIANGNAN/sunwu_d_gen_256.png": {
            "scale": 1.2,
            "offsetX": 9,
            "offsetY": 4
        },
        "/assets/JIANGNAN/sunwu_d_gen_263.png": {
            "scale": 1.04,
            "offsetX": 2,
            "offsetY": -6
        },
        "/assets/WEI/gaoqi_d_gen_414.png": {
            "scale": 1.06,
            "offsetX": 8,
            "offsetY": -5
        },
        "/assets/GREECE/plataea_eupompides.png": {
            "scale": 1.26,
            "offsetX": 13,
            "offsetY": -15
        },
        "/assets/SPARTANS/lagoniya_eurylochus.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_demosthenes.png": {
            "scale": 1.16,
            "offsetX": 22,
            "offsetY": 5
        },
        "/assets/SPARTANS/lagoniya_epitadas.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/ATHENIANS/xila_hippocrates.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/SPARTANS/lagoniya_scione_shouling.png": {
            "scale": 1.04,
            "offsetX": 6,
            "offsetY": -2
        },
        "/assets/GREECE/epidaurus_shouling.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/GREECE/argos_thrasyllus.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -20
        },
        "/assets/GREECE/melos_shouling.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -32
        },
        "/assets/ATHENIANS/xila_cleomedes.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/SICILIANS/syracuse_hermocrates.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": -31
        },
        "/assets/PERSIAN/1795090587302-2dab7cac-5a34-485d-a901-8b742d141b55-01a1f3bc-2466-7b23-bca9-9e768c14f29f.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/PERSIAN/__闲置__PERSIAN_06.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/PERSIAN/bfe2_xerxes_i.png": {
            "scale": 1.04,
            "offsetX": 24,
            "offsetY": 16
        },
        "/assets/PERSIAN/aliya_satibazanishi.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/PERSIAN/aqimeinide_boges.png": {
            "scale": 0.88,
            "offsetX": 5,
            "offsetY": 9
        },
        "/assets/PERSIAN/aqimeinide_kyprothemis.png": {
            "scale": 0.92,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/PERSIAN/atropatene_gen_114.png": {
            "scale": 1.17,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/PERSIAN/bfe_cb_zand_dynasty_1.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/PERSIAN/golpayegan_yicheng.png": {
            "scale": 1.13,
            "offsetX": -10,
            "offsetY": -18
        },
        "/assets/PERSIAN/kakuyids_gen_581.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/MACEDONIAN/jiduoluoxiya_xibiertiwusi.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/CENTRAL_ASIA/maikelan_punong.png": {
            "scale": 1.01,
            "offsetX": -7,
            "offsetY": 3
        },
        "/assets/PERSIAN/midi_gaumata.png": {
            "scale": 1.17,
            "offsetX": 2,
            "offsetY": -5
        },
        "/assets/PERSIAN/nizari_gen_631.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/tirmidh_musa_gen_473.png": {
            "scale": 1.11,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/PERSIAN/xisi_yakubusafaer.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 2
        },
        "/assets/PERSIAN/zhalange_baersaientesi.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/XIANBEI/yuan_d_gen_638.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/FRANKS/gaolu_gen_642.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 14
        },
        "/assets/BRITONS/yinggelan_gen_641.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -35
        },
        "/assets/CENTRAL/tang_gen_452.png": {
            "scale": 1.27,
            "offsetX": 5,
            "offsetY": 4
        },
        "/assets/JAPAN/yamato_gen_453.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/__闲置__CENTRAL_75.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/CENTRAL/__闲置__PANJUN_04.png": {
            "scale": 0.97,
            "offsetX": 0,
            "offsetY": -38
        },
        "/assets/CENTRAL/__闲置__PANJUN_12.png": {
            "scale": 0.99,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/CENTRAL/__闲置__PANJUN_14.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL/__闲置__PANJUN_18.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -6
        },
        "/assets/CENTRAL/__闲置__PANJUN_20.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/CENTRAL/__闲置__PANJUN_22.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/CENTRAL/__闲置__PANJUN_23.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/CENTRAL/__闲置__panjun_24.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MONGOL/xiongnu_gen_204.png": {
            "scale": 1.36,
            "offsetX": -11,
            "offsetY": 13
        },
        "/assets/CENTRAL/__闲置__CENTRAL_76.png": {
            "scale": 1.25,
            "offsetX": 31,
            "offsetY": 11
        },
        "/assets/CENTRAL/han_d_gen_16.png": {
            "scale": 1.23,
            "offsetX": 19,
            "offsetY": -15
        },
        "/assets/SPARTANS/lagoniya_archidamus_iii.png": {
            "scale": 1.28,
            "offsetX": 25,
            "offsetY": -13
        },
        "/assets/GREECE/arcadia_lycomedes.png": {
            "scale": 1,
            "offsetX": 13,
            "offsetY": -31
        },
        "/assets/CENTRAL/bfe3_36.png": {
            "scale": 1.21,
            "offsetX": 34,
            "offsetY": 25
        },
        "/assets/MONGOL/xiongnu_gen_83.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": -26
        },
        "/assets/GREECE/chalkidike_olynthus_shouling.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/chalkidike_potidaea_shouling.png": {
            "scale": 1.28,
            "offsetX": 10,
            "offsetY": -18
        },
        "/assets/SPARTANS/lagoniya_agesilaus.png": {
            "scale": 1.28,
            "offsetX": 16,
            "offsetY": 8
        },
        "/assets/MACEDONIAN/maqidun_perdiccas_iii.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/THRACIAN/yili_bardylis.png": {
            "scale": 1.2,
            "offsetX": 5,
            "offsetY": -9
        },
        "/assets/ATHENIANS/xila_argaeus_ii.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GREECE/phokis_feiluomoluosi.png": {
            "scale": 1.22,
            "offsetX": -8,
            "offsetY": -4
        },
        "/assets/GREECE/methone_shouling.png": {
            "scale": 1.1,
            "offsetX": 12,
            "offsetY": -12
        },
        "/assets/GREECE/phokis_aonuomakusi.png": {
            "scale": 1.08,
            "offsetX": 0,
            "offsetY": 28
        },
        "/assets/GREECE/chalkidike_outikelatesi.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/THRACIAN/yili_pleuratus_i.png": {
            "scale": 1.18,
            "offsetX": 16,
            "offsetY": -10
        },
        "/assets/THRACIAN/seleisi_kersobleptes.png": {
            "scale": 1.02,
            "offsetX": 5,
            "offsetY": -5
        },
        "/assets/GREECE/bfe2_theagenes.png": {
            "scale": 1.18,
            "offsetX": 8,
            "offsetY": 42
        },
        "/assets/THRACIAN/yili_pleurias.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/ATHENIANS/xila_leosthenes.png": {
            "scale": 1.09,
            "offsetX": 11,
            "offsetY": 35
        },
        "/assets/MACEDONIAN/maqidun_antipater.png": {
            "scale": 1.3,
            "offsetX": 0,
            "offsetY": 53
        },
        "/assets/ATHENIANS/xila_antiphilus.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 45
        },
        "/assets/MACEDONIAN/bfe_cb_maqidun_1.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/MACEDONIAN/maqidun_craterus.png": {
            "scale": 1.16,
            "offsetX": 0,
            "offsetY": 41
        },
        "/assets/GREECE/rhodes_shouling.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/MACEDONIAN/bactria_shouling.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MACEDONIAN/__闲置__MACEDONIAN_02.png": {
            "scale": 1.16,
            "offsetX": 16,
            "offsetY": -12
        },
        "/assets/MACEDONIAN/maqidun_coenus.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/GREECE/chalcis_shouling.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/__闲置__PERSIAN_07.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/PERSIAN/aqimeinide_aerxitesi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -14
        },
        "/assets/MACEDONIAN/bfe3_19.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/HUGUANG/__闲置__HUGUANG_01.png": {
            "scale": 1.1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/WEI/wei_mangmao.png": {
            "scale": 1.12,
            "offsetX": 10,
            "offsetY": -22
        },
        "/assets/CENTRAL/han_nanyang_shoujiang.png": {
            "scale": 1.41,
            "offsetX": 64,
            "offsetY": -16
        },
        "/assets/WEI/shang_weiwuji.png": {
            "scale": 1.24,
            "offsetX": -26,
            "offsetY": 13
        },
        "/assets/CENTRAL/bfe3_9.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/zhou_xizhouwengong.png": {
            "scale": 1.05,
            "offsetX": 6,
            "offsetY": -15
        },
        "/assets/CENTRAL/zhou_dongzhoujun.png": {
            "scale": 1.01,
            "offsetX": 9,
            "offsetY": -41
        },
        "/assets/WEI/zhao_taiyuan_shoujiang.png": {
            "scale": 0.94,
            "offsetX": 19,
            "offsetY": -21
        },
        "/assets/MACEDONIAN/塞琉古帝国 · 塞琉古一世.png": {
            "scale": 1.16,
            "offsetX": -21,
            "offsetY": -21
        },
        "/assets/MACEDONIAN/__闲置__MACEDONIAN_03.png": {
            "scale": 1.1,
            "offsetX": 8,
            "offsetY": 7
        },
        "/assets/MACEDONIAN/gen_seleucus_i.png": {
            "scale": 1.18,
            "offsetX": 4,
            "offsetY": -21
        },
        "/assets/WEI/__多余__WEI_02.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/baibo_gen_209.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/zhongshan_wangshang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/WEI/__多余__WEI_01.png": {
            "scale": 1,
            "offsetX": 7,
            "offsetY": -10
        },
        "/assets/WEI/zhongshan_simazhou.png": {
            "scale": 1,
            "offsetX": 7,
            "offsetY": -10
        },
        "/assets/XIANBEI/__多余__XIANBEI_01.png": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": -18
        },
        "/assets/XIANBEI/__闲置__XIANBEI_03.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -1
        },
        "/assets/XIANBEI/linhu_shouling.png": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": -18
        },
        "/assets/CENTRAL/__闲置__CENTRAL_78.png": {
            "scale": 1.15,
            "offsetX": 9,
            "offsetY": -16
        },
        "/assets/MONGOL/xiongnu_early_chanyu.png": {
            "scale": 0.95,
            "offsetX": 9,
            "offsetY": 21
        },
        "/assets/WEI/zhao_zhangshui_shoujiang.png": {
            "scale": 1.02,
            "offsetX": 9,
            "offsetY": -33
        },
        "/assets/WEI/zhao_huzhe.png": {
            "scale": 1.02,
            "offsetX": 13,
            "offsetY": -23
        },
        "/assets/CENTRAL/han_wangan.png": {
            "scale": 1.15,
            "offsetX": 24,
            "offsetY": -6
        },
        "/assets/WEI/zhao_zhaocong.png": {
            "scale": 1.22,
            "offsetX": 13,
            "offsetY": -31
        },
        "/assets/NORTHEAST/__闲置__NORTHEAST_56.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -7
        },
        "/assets/NORTHEAST/wuli_d_celeng.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/XIANBEI/bfe_xiaotalin.png": {
            "scale": 1.36,
            "offsetX": 34,
            "offsetY": -20
        },
        "/assets/CENTRAL/han_d_gen_15.png": {
            "scale": 1.37,
            "offsetX": 41,
            "offsetY": 16
        },
        "/assets/TIBET/shaodang_gen_197.png": {
            "scale": 1.21,
            "offsetX": 29,
            "offsetY": 3
        },
        "/assets/MONGOL/xiongnu_gen_199.png": {
            "scale": 1.26,
            "offsetX": 32,
            "offsetY": -6
        },
        "/assets/ROMA/luoma_gongheguo_shouling.png": {
            "scale": 1.24,
            "offsetX": 7,
            "offsetY": -26
        },
        "/assets/SPANISH/arevaci_shouling.png": {
            "scale": 1.24,
            "offsetX": 9,
            "offsetY": -14
        },
        "/assets/CENTRAL/song_gen_604.png": {
            "scale": 1.23,
            "offsetX": 37,
            "offsetY": 13
        },
        "/assets/BYZANTINE/baizanting_gen_594.png": {
            "scale": 1.28,
            "offsetX": 27,
            "offsetY": 0
        },
        "/assets/MONGOL/dongdao_zongwang_gen_639.png": {
            "scale": 1.1,
            "offsetX": 27,
            "offsetY": 7
        },
        "/assets/WEI/lulong_gen_538.png": {
            "scale": 1.36,
            "offsetX": 46,
            "offsetY": 24
        },
        "/assets/WEI/yichang_gen_539.png": {
            "scale": 1.38,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/CENTRAL/hou_liang_gen_540.png": {
            "scale": 1.43,
            "offsetX": 10,
            "offsetY": 28
        },
        "/assets/WEI/liuzhen_gen_409.png": {
            "scale": 1,
            "offsetX": 10,
            "offsetY": -16
        },
        "/assets/CENTRAL/tang_gen_496.png": {
            "scale": 1.31,
            "offsetX": 40,
            "offsetY": -1
        },
        "/assets/WEI/tianxiong_gen_497.png": {
            "scale": 1.28,
            "offsetX": 40,
            "offsetY": -6
        },
        "/assets/WEI/bfe_cb_gongsun_d_1.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/ORIE/hatra_gen_293.png": {
            "scale": 1.04,
            "offsetX": 18,
            "offsetY": 5
        },
        "/assets/WEI/caowei_shouling.png": {
            "scale": 1.2,
            "offsetX": 5,
            "offsetY": -2
        },
        "/assets/KOREA/gaogouli_gen_284.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/WEI/caowei_gen_18.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/GERMANIC/ruishi_gen_682.png": {
            "scale": 1.3,
            "offsetX": 13,
            "offsetY": 23
        },
        "/assets/BURGUNDIANS/bogendigongguo_gen_683.png": {
            "scale": 1.12,
            "offsetX": 11,
            "offsetY": -2
        },
        "/assets/GERMANIC/ruishi_gen_684.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 8
        },
        "/assets/MONGOL/menggu_d_gen_625.png": {
            "scale": 1.26,
            "offsetX": 29,
            "offsetY": 8
        },
        "/assets/CENTRAL/song_gen_626.png": {
            "scale": 1.35,
            "offsetX": 2,
            "offsetY": -6
        },
        "/assets/GERMANIC/bfe_arminius.png": {
            "scale": 1.08,
            "offsetX": 11,
            "offsetY": -20
        },
        "/assets/ROMA/luoma_diguo_gen_127.png": {
            "scale": 1.06,
            "offsetX": 14,
            "offsetY": -18
        },
        "/assets/CENTRAL/dixiang_shouling.png": {
            "scale": 1.19,
            "offsetX": 6,
            "offsetY": -8
        },
        "/assets/GREECE/aqimeinide_cyrus_younger.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/GREECE/__闲置__GREECE_10.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 17
        },
        "/assets/GREECE/gen_epaminondas.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/CENTRAL/qin_jiu.png": {
            "scale": 1.11,
            "offsetX": 4,
            "offsetY": 12
        },
        "/assets/CENTRAL/qin_lvbuwei.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": 3
        },
        "/assets/CENTRAL/__闲置__CENTRAL_93.png": {
            "scale": 1.05,
            "offsetX": 7,
            "offsetY": -6
        },
        "/assets/CENTRAL/qin_mengao.png": {
            "scale": 1.03,
            "offsetX": 10,
            "offsetY": 18
        },
        "/assets/CENTRAL/__闲置__CENTRAL_94.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/CENTRAL/__闲置__CENTRAL_96.png": {
            "scale": 1.29,
            "offsetX": 3,
            "offsetY": 3
        },
        "/assets/CENTRAL/qin_teng.png": {
            "scale": 1.17,
            "offsetX": 5,
            "offsetY": 27
        },
        "/assets/CENTRAL/__闲置__CENTRAL_97.png": {
            "scale": 1.31,
            "offsetX": 17,
            "offsetY": 0
        },
        "/assets/CENTRAL/qin_wangben.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/WEI/yan_wangxi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/CENTRAL/qi_wangjian.png": {
            "scale": 0.95,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/MONGOL/bfe_touman.png": {
            "scale": 0.96,
            "offsetX": 0,
            "offsetY": 23
        },
        "/assets/HUGUANG/xiou_qushuai.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -23
        },
        "/assets/HUGUANG/__多余__HUGUANG_01.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": 27
        },
        "/assets/HUGUANG/chuguo_fuchu.png": {
            "scale": 1.12,
            "offsetX": 10,
            "offsetY": 27
        },
        "/assets/HUGUANG/__多余__HUGUANG_02.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/__闲置__CENTRAL_99.png": {
            "scale": 1.14,
            "offsetX": 3,
            "offsetY": 1
        },
        "/assets/HUGUANG/chuguo_qingxiangwang.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/HUGUANG/__闲置__HUGUANG_02.png": {
            "scale": 1.33,
            "offsetX": 36,
            "offsetY": -26
        },
        "/assets/HUGUANG/cen_d_cenyunhan.png": {
            "scale": 0.94,
            "offsetX": 0,
            "offsetY": -18
        },
        "/assets/HUGUANG/chuguo_doubobi.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/HUGUANG/chuguo_caojiu.png": {
            "scale": 1.21,
            "offsetX": 0,
            "offsetY": -8
        },
        "/assets/HUGUANG/chuguo_pandang.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -30
        },
        "/assets/HUGUANG/desheng_liutong.png": {
            "scale": 1.12,
            "offsetX": 0,
            "offsetY": -13
        },
        "/assets/MONGOL/yuan_d_hudu.png": {
            "scale": 1.06,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/MONGOL/menggu_d_wulianghetai.png": {
            "scale": 1.04,
            "offsetX": -5,
            "offsetY": -3
        },
        "/assets/MONGOL/yuan_d_xindu.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/MONGOL/menggu_d_baiju.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -3
        },
        "/assets/MONGOL/jinzhang_baidaer.png": {
            "scale": 1.42,
            "offsetX": 47,
            "offsetY": 26
        },
        "/assets/MONGOL/menggu_d_salita.png": {
            "scale": 1.18,
            "offsetX": 15,
            "offsetY": -3
        },
        "/assets/CENTRAL_ASIA/__闲置__WEST_ASIA_20.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 6
        },
        "/assets/CUMAN/__闲置__CENTRAL_ASIA_72.png": {
            "scale": 1.25,
            "offsetX": 0,
            "offsetY": 18
        },
        "/assets/CUMAN/__闲置__CENTRAL_ASIA_83.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CUMAN/__闲置__STEPPE_48.png": {
            "scale": 1.27,
            "offsetX": 0,
            "offsetY": 33
        },
        "/assets/CUMAN/__闲置__STEPPE_49.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -4
        },
        "/assets/CUMAN/__闲置__STEPPE_63.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CUMAN/__闲置__STEPPE_64.png": {
            "scale": 1.26,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEI/__闲置__WEI_25.png": {
            "scale": 1,
            "offsetX": 16,
            "offsetY": -23
        },
        "/assets/WEI/yan_taizidan.png": {
            "scale": 1.1,
            "offsetX": -3,
            "offsetY": 12
        },
        "/assets/ATHENIANS/xila_xanthippus.png": {
            "scale": 1.09,
            "offsetX": -17,
            "offsetY": 38
        },
        "/assets/BURMESE/pagan_narathihapate.png": {
            "scale": 1.23,
            "offsetX": 0,
            "offsetY": -16
        },
        "/assets/CENTRAL/qin_weisili.png": {
            "scale": 1.31,
            "offsetX": 29,
            "offsetY": 36
        },
        "/assets/KOREA/goryeo_piaoxi.png": {
            "scale": 1.14,
            "offsetX": 0,
            "offsetY": -10
        },
        "/assets/ROMA/luoma_gongheguo_marcius.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -25
        },
        "/assets/CENTRAL/qin_renxiao.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": 16
        },
        "/assets/CENTRAL/zhao_pangnuan.png": {
            "scale": 1.03,
            "offsetX": 7,
            "offsetY": -16
        },
        "/assets/ATHENIANS/bfe_cb_xila_1.png": {
            "scale": 0.9,
            "offsetX": 0,
            "offsetY": 4
        },
        "/assets/ATHENIANS/bfe_karaiskakis.png": {
            "scale": 0.88,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ATHENIANS/xila_anaxicrates.png": {
            "scale": 1.09,
            "offsetX": -14,
            "offsetY": 26
        },
        "/assets/ATHENIANS/xila_callimachus.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 7
        },
        "/assets/SPARTANS/lagoniya_pausanias.png": {
            "scale": 1.14,
            "offsetX": 20,
            "offsetY": -42
        },
        "/assets/THRACIAN/__闲置__THRACIAN_02.png": {
            "scale": 1.22,
            "offsetX": 0,
            "offsetY": -34
        },
        "/assets/THRACIAN/paeonia_shouling.png": {
            "scale": 1,
            "offsetX": -10,
            "offsetY": 13
        },
        "/assets/GREECE/__闲置__GREECE_08.png": {
            "scale": 1.08,
            "offsetX": 25,
            "offsetY": -14
        },
        "/assets/SICILIANS/gen_bohemond.png": {
            "scale": 1.19,
            "offsetX": 0,
            "offsetY": 38
        },
        "/assets/WEI/__闲置__WEI_26.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/WEI/liguo_zhaoshe.png": {
            "scale": 1.06,
            "offsetX": -12,
            "offsetY": -1
        },
        "/assets/WEI/__闲置__WEI_27.png": {
            "scale": 1.16,
            "offsetX": 9,
            "offsetY": -22
        },
        "/assets/WEI/zhao_zhaokuo.png": {
            "scale": 1,
            "offsetX": -3,
            "offsetY": -23
        },
        "/assets/WEI/__闲置__WEI_28.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/CENTRAL/wuzhou_limu.png": {
            "scale": 0.89,
            "offsetX": 0,
            "offsetY": -19
        },
        "/assets/WEI/__闲置__WEI_29.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": -11
        },
        "/assets/WEI/wei_wangjia.png": {
            "scale": 1.12,
            "offsetX": 6,
            "offsetY": -6
        },
        "/assets/CENTRAL/qin_hengyi.png": {
            "scale": 1.11,
            "offsetX": 18,
            "offsetY": 2
        },
        "/assets/CENTRAL/qin_chenjun_shoucheng.png": {
            "scale": 1.07,
            "offsetX": 15,
            "offsetY": 4
        },
        "/assets/CENTRAL/__闲置__CENTRAL_102.png": {
            "scale": 1.05,
            "offsetX": 0,
            "offsetY": 5
        },
        "/assets/CENTRAL/gen_li_xin.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 10
        },
        "/assets/CENTRAL/__闲置__CENTRAL_103.png": {
            "scale": 1.02,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/CENTRAL/wazhai_zhanghan.png": {
            "scale": 1.03,
            "offsetX": 8,
            "offsetY": 27
        },
        "/assets/WEI/__闲置__WEI_30.png": {
            "scale": 1.2,
            "offsetX": 0,
            "offsetY": -17
        },
        "/assets/WEI/wei_yuanyi_shoujiang.png": {
            "scale": 1.56,
            "offsetX": -24,
            "offsetY": 21
        },
        "/assets/BYZANTINE/belli_shouling.png": {
            "scale": 1.04,
            "offsetX": 0,
            "offsetY": 19
        },
        "/assets/CENTRAL/__闲置__CENTRAL_104.png": {
            "scale": 1.03,
            "offsetX": 0,
            "offsetY": -5
        },
        "/assets/CENTRAL/han_d_liubang.png": {
            "scale": 1.11,
            "offsetX": 13,
            "offsetY": 27
        },
        "/assets/CENTRAL/__闲置__CENTRAL_105.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 12
        },
        "/assets/CENTRAL/xianyu_hanxin.png": {
            "scale": 1.07,
            "offsetX": 0,
            "offsetY": 25
        },
        "/assets/WEI/bfe3_18.png": {
            "scale": 1.16,
            "offsetX": 6,
            "offsetY": 8
        },
        "/assets/MONGOL/xiongnu_gen_42.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": 13
        },
        "/assets/WEI/zhao_han_gen_43.png": {
            "scale": 1,
            "offsetX": 15,
            "offsetY": -30
        },
        "/assets/WEI/dai_chenxi_gen_44.png": {
            "scale": 1.16,
            "offsetX": 5,
            "offsetY": -7
        },
        "/assets/CENTRAL/han_d_gen_48.png": {
            "scale": 1.25,
            "offsetX": 15,
            "offsetY": -7
        },
        "/assets/WEI/yan_luwan_gen_50.png": {
            "scale": 1.1,
            "offsetX": 23,
            "offsetY": -4
        },
        "/assets/HUGUANG/__闲置__HUGUANG_03.png": {
            "scale": 1.13,
            "offsetX": 0,
            "offsetY": -12
        },
        "/assets/WEI/chuguo_longju.png": {
            "scale": 1.2,
            "offsetX": -29,
            "offsetY": -5
        },
        "/assets/ROMA/luoma_gongheguo_gen_51.png": {
            "scale": 1.06,
            "offsetX": 1,
            "offsetY": -24
        },
        "/assets/ROMA/__闲置__ROMA_03.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -24
        },
        "/assets/ROMA/1796274309287-1719dd4e-5519-4daf-bf24-f90d2f9c9563-01a23a4a-6917-7e31-b7c2-6fce3c0fe231.png": {
            "scale": 1.04,
            "offsetX": 19,
            "offsetY": 0
        },
        "/assets/ROMA/1796274703794-c9118bdd-a744-4adb-9e85-7523b1e76484-01a23a50-9287-7f59-a708-49dbaa55bebd.png": {
            "scale": 1.01,
            "offsetX": 0,
            "offsetY": -28
        },
        "/assets/ROMA/1796274835445-5fa18788-d6a2-4491-970c-9057a5a5b7ea-01a23a52-accd-74a8-9029-1005c640e73a.png": {
            "scale": 1.18,
            "offsetX": 0,
            "offsetY": -21
        },
        "/assets/ROMA/1796274881828-cbae02d6-8c50-4896-b00b-3f030250ad77-01a23a52-ebe3-7fc0-b7b7-c1785130d869.png": {
            "scale": 1.1,
            "offsetX": -7,
            "offsetY": 18
        },
        "/assets/ROMA/__闲置__ROMA_04.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 0
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_5.png": {
            "scale": 1.1,
            "offsetX": -7,
            "offsetY": 18
        },
        "/assets/ROMA/aijidiusi.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 11
        },
        "/assets/ROMA/罗马帝国｜蒂斯德鲁斯督造.png": {
            "scale": 1.15,
            "offsetX": 0,
            "offsetY": 21
        },
        "/assets/ROMA/罗马帝国｜戈尔迪安三世.png": {
            "scale": 1.1,
            "offsetX": -3,
            "offsetY": 13
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_8.png": {
            "scale": 1.1,
            "offsetX": -3,
            "offsetY": 13
        },
        "/assets/ROMA/罗马帝国｜凯里亚利斯.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_7.png": {
            "scale": 1.09,
            "offsetX": 0,
            "offsetY": 24
        },
        "/assets/ROMA/罗马共和国｜科塔.png": {
            "scale": 0.95,
            "offsetX": 13,
            "offsetY": 18
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_6.png": {
            "scale": 0.95,
            "offsetX": 13,
            "offsetY": 18
        },
        "/assets/ROMA/罗马帝国｜李锡尼.png": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -10
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_9.png": {
            "scale": 1,
            "offsetX": 12,
            "offsetY": -10
        },
        "/assets/ROMA/1796276835639-4b6ae769-4845-4806-a68a-78c2472da8f0-01a23a70-1ba9-70b6-b302-9c4b4bfa67b4.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_3.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": -2
        },
        "/assets/ROMA/高卢帝国｜泰特里库斯一世.png": {
            "scale": 1.08,
            "offsetX": -9,
            "offsetY": -29
        },
        "/assets/ROMA/罗马共和国｜西庇阿.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 1
        },
        "/assets/ROMA/bfe_cb_luoma_diguo_4.png": {
            "scale": 1,
            "offsetX": 0,
            "offsetY": 1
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
