export interface SeaRouteFeature {
    type: 'Feature';
    properties: {
        name: string;
        type: 'sea';
        color?: string;
        id: string;
        startYear?: number;
        endYear?: number;
        startConnection?: string;
        endConnection?: string;
    };
    geometry: {
        type: 'LineString';
        coordinates: [number, number][];
    };
}

export const SEA_ROUTE_DATA: { type: 'FeatureCollection', features: SeaRouteFeature[] } = {
    type: 'FeatureCollection',
    features: [
        {
            type: "Feature",
            properties: {
                name: "珠崖-海康",
                type: "sea",
                id: "road_city_yazhou_city_haikang_1780866737564",
                startConnection: "city_yazhou",
                endConnection: "city_haikang",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [108.98987, 18.43269],
                    [109.16667, 17.75],
                    [109.83333, 17.75],
                    [110.16667, 18.08333],
                    [110.66667, 18.25],
                    [110.91667, 18.5],
                    [111.08333, 19.16667],
                    [111.41667, 19.33333],
                    [111.58333, 19.66667],
                    [111.58333, 20.33333],
                    [110.91667, 20.66667],
                    [110.91667, 20.83333],
                    [110.08, 20.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿卡普尔科-阿加尼亚",
                type: "sea",
                id: "sea_city_acapulco_city_hagatna_20261105",
                startConnection: "city_acapulco",
                endConnection: "city_hagatna",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-99.92, 16.85],
                    [-102, 14.6],
                    [-106, 13.2],
                    [-115, 12.8],
                    [-125, 12.8],
                    [-135, 13],
                    [-145, 13],
                    [-155, 13.2],
                    [-165, 13.3],
                    [-175, 13.3],
                    [-180, 13.3],
                    [175, 13.3],
                    [165, 13.3],
                    [155, 13.3],
                    [147, 13.4],
                    [144.75, 13.4757],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚丁-布拉瓦",
                type: "sea",
                id: "sea_city_aden_city_barawa_1793639780711",
                startConnection: "city_aden",
                endConnection: "city_barawa"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [45.0187, 12.7855],
                    [44.97253, 12.71001],
                    [45, 12],
                    [50.85615, 12.88403],
                    [52.3, 11.6],
                    [50.8379, 8.3029],
                    [49.4, 5],
                    [45.85235, 1.73275],
                    [45.37353, 1.96617],
                    [44.83333, 1.25],
                    [44.03, 1.1],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚丁-吉达",
                type: "sea",
                id: "sea_city_aden_city_jida_1793624747116",
                startConnection: "city_aden",
                endConnection: "city_jida",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [45.0187, 12.7855],
                    [44.97253, 12.71001],
                    [43.74659, 12.40439],
                    [43.3, 12.7],
                    [42.54106, 13.67609],
                    [42.34131, 14.50914],
                    [41.00098, 17.09879],
                    [38.573, 20.80747],
                    [39.00147, 21.47352],
                    [39.19, 21.49],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚丁-摩加迪沙",
                type: "sea",
                id: "sea_city_aden_city_mogadishu_1793854142907",
                startConnection: "city_aden",
                endConnection: "city_mogadishu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [45.0187, 12.7855],
                    [44.97253, 12.71001],
                    [45, 12],
                    [50.85615, 12.88403],
                    [52.3, 11.6],
                    [51.25, 9.16667],
                    [50.91667, 8.83333],
                    [50.58333, 8],
                    [50.08333, 7.5],
                    [50.08333, 7.16667],
                    [49.75, 6.83333],
                    [49.25, 5.5],
                    [48.41667, 4.5],
                    [48.08333, 3.83333],
                    [46.16667, 1.91667],
                    [45.37354, 1.96617],
                    [45.3419, 2.0392],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿尔及尔-帕尔马",
                type: "sea",
                id: "sea_city_aerjier_city_palma_1793845992597",
                startConnection: "city_aerjier",
                endConnection: "city_palma"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3.05, 36.75],
                    [2.97567, 37.48556],
                    [2.42692, 38.74589],
                    [2.26288, 39.12264],
                    [2.65, 39.57],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿尔及尔-巴伦西亚",
                type: "sea",
                id: "sea_city_aerjier_city_valencia_1788228170790",
                startConnection: "city_aerjier",
                endConnection: "city_valencia",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3.05, 36.75],
                    [2.70248, 37.48757],
                    [1.54255, 38.32667],
                    [1.35824, 38.46],
                    [0.75, 38.9],
                    [0.67618, 38.99085],
                    [0.28404, 38.99402],
                    [-0.37, 39.47],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿尔及尔-希波",
                type: "sea",
                id: "sea_city_aerjier_city_xibo_1793609800022",
                startConnection: "city_aerjier",
                endConnection: "city_xibo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3.05, 36.75],
                    [3.33333, 37.41667],
                    [5.16667, 37.41667],
                    [5.33333, 37.25],
                    [5.83333, 37.58333],
                    [7.83333, 37.58333],
                    [7.76, 36.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿尔及尔-休达",
                type: "sea",
                id: "sea_city_aerjier_city_xiuta_1788228157971",
                startConnection: "city_aerjier",
                endConnection: "city_xiuta",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3.05, 36.75],
                    [2.16667, 37.08333],
                    [0.83333, 37.08333],
                    [-0.5, 36.41667],
                    [-1.5, 36.25],
                    [-1.91667, 35.83333],
                    [-2.5, 35.75],
                    [-2.66667, 35.91667],
                    [-3.5, 35.91667],
                    [-3.66667, 35.75],
                    [-4.5, 35.75],
                    [-5.31, 35.89],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "爱丁堡-卑尔根",
                type: "sea",
                id: "sea_city_aidingbao_city_beiergen_1793857014987",
                startConnection: "city_aidingbao",
                endConnection: "city_beiergen"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-3.18, 55.95],
                    [-2.3, 56.3],
                    [-1.4, 57.3],
                    [0.4829, 58.27507],
                    [0.80086, 58.43973],
                    [1.41621, 58.7584],
                    [2.88822, 59.52069],
                    [4.2, 60.2],
                    [4.94449, 60.14093],
                    [5.21101, 60.18129],
                    [5.32, 60.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "爱丁堡-奥斯陆",
                type: "sea",
                id: "sea_city_aidingbao_city_oslo_1794826077427",
                startConnection: "city_aidingbao",
                endConnection: "city_oslo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-3.18, 55.95],
                    [-2.3, 56.3],
                    [-1.4, 57.3],
                    [0.4829, 58.27507],
                    [3.83185, 58.10657],
                    [4.59844, 58.068],
                    [5.95, 58],
                    [8.05, 57.95],
                    [9.6, 58.6],
                    [9.80222, 58.69192],
                    [9.94527, 58.75694],
                    [10.00931, 58.78605],
                    [10.04925, 58.8042],
                    [10.49944, 59.00884],
                    [10.7, 59.1],
                    [10.58395, 59.26588],
                    [10.56267, 59.44577],
                    [10.64129, 59.57451],
                    [10.60421, 59.68213],
                    [10.54604, 59.80694],
                    [10.64987, 59.88532],
                    [10.75, 59.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "爱丁堡-因弗内斯",
                type: "sea",
                id: "sea_city_aidingbao_city_yinfeineisi_1793609000000",
                startConnection: "city_aidingbao",
                endConnection: "city_yinfeineisi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-3.18, 55.95],
                    [-2.3, 56.3],
                    [-1.4, 57.3],
                    [-1.746, 57.664],
                    [-2.0756, 57.7461],
                    [-2.95282, 57.75367],
                    [-3.4434, 57.7579],
                    [-4.22, 57.48],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赤木名城-赤尾木城",
                type: "sea",
                id: "sea_city_akakinagusuku_city_akaogicheng_1793854971610",
                startConnection: "city_akakinagusuku",
                endConnection: "city_akaogicheng"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.674, 28.454],
                    [129.91667, 29.16667],
                    [130.25, 29.5],
                    [130.33333, 29.91667],
                    [130.83333, 29.91667],
                    [131.41667, 30.33333],
                    [131, 30.73],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赤尾木城-府内",
                type: "sea",
                id: "sea_city_akaogicheng_city_funei_20261117",
                startConnection: "city_akaogicheng",
                endConnection: "city_funei"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131, 30.73],
                    [131.50085, 31.37474],
                    [131.75903, 32.18259],
                    [132.16278, 32.82421],
                    [131.99468, 33.41758],
                    [131.61, 33.24],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赤尾木城-长崎",
                type: "sea",
                id: "sea_city_akaogicheng_city_nagasaki_20261117",
                startConnection: "city_akaogicheng",
                endConnection: "city_nagasaki"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131, 30.73],
                    [130.61714, 30.92991],
                    [130.60547, 31.10939],
                    [130.1001, 31.18461],
                    [129.982, 31.49192],
                    [130.08637, 31.8449],
                    [129.74304, 32.46111],
                    [130.0177, 32.59311],
                    [129.8777, 32.7555],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赤尾木城-鹿儿岛城",
                type: "sea",
                id: "sea_city_akaogicheng_city_satsuma_1788088600872",
                startConnection: "city_akaogicheng",
                endConnection: "city_satsuma",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131, 30.73],
                    [130.61714, 30.92991],
                    [130.60547, 31.10939],
                    [130.1001, 31.18461],
                    [129.982, 31.49192],
                    [130.5583, 31.6003],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿卡-阿里什",
                type: "sea",
                id: "sea_city_ake_city_al_arish_20261117",
                startConnection: "city_ake",
                endConnection: "city_al_arish"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.06889, 32.92139],
                    [34.41667, 32.83333],
                    [34.08333, 32.16667],
                    [33.66667, 31.75],
                    [33.8, 31.13],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿卡-加沙",
                type: "sea",
                id: "sea_city_ake_city_jiasa_20261117",
                startConnection: "city_ake",
                endConnection: "city_jiasa"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.06889, 32.92139],
                    [34.41667, 32.83333],
                    [34.08333, 32.16667],
                    [34.4668, 31.5017],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿卡-科洛西",
                type: "sea",
                id: "sea_city_ake_city_kolossi_1793845428189",
                startConnection: "city_ake",
                endConnection: "city_kolossi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.083, 32.9],
                    [33.72957, 34.41595],
                    [32.934, 34.664],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿卡-亚历山大",
                type: "sea",
                id: "sea_city_ake_city_yalishanda_1793164989541",
                startConnection: "city_ake",
                endConnection: "city_yalishanda",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.083, 32.9],
                    [30.07251, 31.74408],
                    [29.8925, 31.1975],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿克曼-赫尔松涅斯",
                type: "sea",
                id: "sea_city_akeman_city_heersongniesi_1788229213515",
                startConnection: "city_akeman",
                endConnection: "city_heersongniesi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.34, 46.19],
                    [31, 45.91667],
                    [31.5, 45.91667],
                    [31.91667, 45.66667],
                    [31.91667, 45.16667],
                    [32.16667, 44.91667],
                    [32.66667, 44.91667],
                    [33.49, 44.61],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿克曼-卡法",
                type: "sea",
                id: "sea_city_akeman_city_kafa_1794826077335",
                startConnection: "city_akeman",
                endConnection: "city_kafa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.34, 46.19],
                    [31, 45.91667],
                    [31.5, 45.91667],
                    [31.91667, 45.66667],
                    [31.91667, 45.16667],
                    [32.16667, 44.91667],
                    [32.66667, 44.91667],
                    [32.91667, 44.66667],
                    [32.91667, 44.33333],
                    [33.16667, 44.08333],
                    [34.5, 44.08333],
                    [34.83333, 44.41667],
                    [35.38, 45.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿克曼-瓦尔纳",
                type: "sea",
                id: "sea_city_akeman_city_waerna_1788229227224",
                startConnection: "city_akeman",
                endConnection: "city_waerna",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.34, 46.19],
                    [30.58333, 45.5],
                    [30.58333, 45],
                    [30.16667, 44.91667],
                    [29.83333, 44.41667],
                    [29.33333, 44.41667],
                    [28.91667, 43.66667],
                    [28.91667, 43.16667],
                    [27.915, 43.214],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿里什-达米埃塔",
                type: "sea",
                id: "sea_city_al_arish_city_damietta_1794826077254",
                startConnection: "city_al_arish",
                endConnection: "city_damietta",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.8, 31.13],
                    [33.66667, 31.75],
                    [32.5, 31.75],
                    [32.16667, 32.08333],
                    [31.81, 31.42],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿里什-马拉托斯",
                type: "sea",
                id: "sea_city_al_arish_city_marathus_1794826077161",
                startConnection: "city_al_arish",
                endConnection: "city_marathus",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.8, 31.13],
                    [33.66667, 31.75],
                    [34.08333, 32.16667],
                    [34.41667, 32.83333],
                    [34.41667, 33.16667],
                    [34.91667, 34],
                    [34.91667, 34.33333],
                    [35.41667, 35],
                    [35.9, 34.84],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安汶-德尔纳特",
                type: "sea",
                id: "sea_city_ambon_city_deernate_1793622841294",
                startConnection: "city_ambon",
                endConnection: "city_deernate",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.1814, -3.6954],
                    [127.95, -3.85],
                    [127.3, -4.08],
                    [126.16667, -4.25],
                    [125.75, -4],
                    [125.41667, -3.5],
                    [125.33333, -2.25],
                    [125, -2.25],
                    [124.83333, -2.41667],
                    [124.16667, -2.41667],
                    [124.12504, -2.15395],
                    [124.33933, -0.33143],
                    [124.33333, 0.08333],
                    [124.83333, 0.08333],
                    [125.5, 1.08333],
                    [125.66667, 0.58333],
                    [126.33333, 0.58333],
                    [126.5, 0.91667],
                    [127.3832, 0.7852],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿姆斯特丹-汉堡",
                type: "sea",
                id: "sea_city_amsterdam_city_hamburg_1793623961504",
                startConnection: "city_amsterdam",
                endConnection: "city_hamburg",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [4.9041, 52.3676],
                    [4.30839, 52.51398],
                    [4.9, 53.5],
                    [6.38405, 53.68551],
                    [8.25, 53.9],
                    [8.74529, 53.90983],
                    [9.04194, 53.87432],
                    [9.22735, 53.87705],
                    [9.33627, 53.84015],
                    [9.39653, 53.77583],
                    [9.49619, 53.71004],
                    [9.53558, 53.63315],
                    [9.63292, 53.58365],
                    [9.99, 53.55],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿姆斯特丹-伊普斯维奇",
                type: "sea",
                id: "sea_city_amsterdam_city_ipswich_20261117",
                startConnection: "city_amsterdam",
                endConnection: "city_ipswich"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [4.9041, 52.3676],
                    [4.30839, 52.51398],
                    [3.32739, 52.24191],
                    [3.04436, 52.01549],
                    [2.93236, 52.01752],
                    [2.79137, 52.02007],
                    [1.76168, 52.03871],
                    [1.16, 52.06],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿姆斯特丹-伦敦",
                type: "sea",
                id: "sea_city_amsterdam_city_lundun_1793623961504",
                startConnection: "city_amsterdam",
                endConnection: "city_lundun",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [4.9041, 52.3676],
                    [4.30839, 52.51398],
                    [3.32739, 52.24191],
                    [3.04436, 52.01549],
                    [2.9, 51.9],
                    [1.80698, 51.70127],
                    [1.53987, 51.6527],
                    [1.25, 51.6],
                    [0.8262, 51.5038],
                    [0.5034, 51.4996],
                    [0.4499, 51.479],
                    [0.4265, 51.4482],
                    [0.3441, 51.45],
                    [0.3126, 51.4722],
                    [0.2137, 51.4867],
                    [-0.12, 51.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿姆斯特丹-里伯",
                type: "sea",
                id: "sea_city_amsterdam_city_ribe_1794826077337",
                startConnection: "city_amsterdam",
                endConnection: "city_ribe",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [4.9041, 52.3676],
                    [4.30839, 52.51398],
                    [4.9, 53.5],
                    [4.20118, 53.92151],
                    [4.33098, 54.03543],
                    [4.66667, 53.91667],
                    [5.66667, 53.91667],
                    [5.83333, 54.08333],
                    [6.33333, 54.08333],
                    [6.5, 54.25],
                    [7.41667, 54.33333],
                    [7.41667, 54.66667],
                    [7.75, 54.83333],
                    [7.75, 55.16667],
                    [8.76, 55.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安布拉基亚-阿波罗尼亚",
                type: "sea",
                id: "sea_city_anbulajiya_city_apollonia_illyria_20261117",
                startConnection: "city_anbulajiya",
                endConnection: "city_apollonia_illyria"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.98, 39.16],
                    [20.8454, 38.95506],
                    [20.77744, 38.9494],
                    [20.73133, 38.92297],
                    [20.3557, 39.1144],
                    [20.169, 39.3866],
                    [19.9437, 39.6324],
                    [19.9547, 39.8141],
                    [19.01129, 40.3617],
                    [19.47, 40.72],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安布拉基亚-布林迪西",
                type: "sea",
                id: "sea_city_anbulajiya_city_brundisium_20261117",
                startConnection: "city_anbulajiya",
                endConnection: "city_brundisium"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.98, 39.16],
                    [20.8454, 38.95506],
                    [20.77744, 38.9494],
                    [20.73133, 38.92297],
                    [20.3557, 39.1144],
                    [20.169, 39.3866],
                    [19.9437, 39.6324],
                    [19.9547, 39.8141],
                    [19.01129, 40.3617],
                    [18.84319, 40.45927],
                    [17.94, 40.63],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安布拉基亚-哈利卡纳苏斯",
                type: "sea",
                id: "sea_city_anbulajiya_city_halikanasu_20261117",
                startConnection: "city_anbulajiya",
                endConnection: "city_halikanasu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.98, 39.16],
                    [20.8454, 38.95506],
                    [20.77744, 38.9494],
                    [20.73133, 38.92297],
                    [20.3557, 39.1144],
                    [20.45858, 38.67378],
                    [20.33316, 38.70034],
                    [19.78558, 39.23512],
                    [19.48919, 39.11802],
                    [19.8, 38.6],
                    [20.31918, 37.97152],
                    [20.39312, 37.88201],
                    [21.5038, 36.8502],
                    [21.93546, 36.48611],
                    [22.119, 36.4492],
                    [22.39158, 36.3728],
                    [22.83815, 36.09734],
                    [23.44932, 36.07632],
                    [23.6, 36.5],
                    [23.923, 36.70719],
                    [24.10253, 36.82236],
                    [24.2489, 36.91625],
                    [24.32819, 36.96711],
                    [24.46665, 37.0503],
                    [24.63662, 37.15241],
                    [24.7035, 37.1926],
                    [24.83076, 37.26906],
                    [24.95974, 37.34657],
                    [25.01586, 37.33031],
                    [25.16928, 37.45968],
                    [25.17263, 37.48348],
                    [25.42036, 37.64279],
                    [25.65789, 37.82153],
                    [25.76963, 37.90562],
                    [25.93489, 38.02998],
                    [25.98914, 38.08091],
                    [26.36622, 37.81339],
                    [26.54165, 37.6889],
                    [26.93833, 37.24336],
                    [27.43, 37.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安布拉基亚-罗马",
                type: "sea",
                id: "sea_city_anbulajiya_city_luoma_1794826077417",
                startConnection: "city_anbulajiya",
                endConnection: "city_luoma",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.98, 39.16],
                    [20.8454, 38.95506],
                    [20.77744, 38.9494],
                    [20.73133, 38.92297],
                    [20.3557, 39.1144],
                    [20.45858, 38.67378],
                    [20.33316, 38.70034],
                    [19.78558, 39.23512],
                    [19.48919, 39.11802],
                    [18.58595, 38.76117],
                    [16.41905, 37.90507],
                    [16.13604, 37.79326],
                    [16.04394, 37.81419],
                    [15.6982, 37.89279],
                    [15.55717, 38.03218],
                    [15.60874, 38.23087],
                    [15.71188, 38.27384],
                    [15.72767, 38.36632],
                    [15.4, 38.8],
                    [14.145, 39.5727],
                    [13.8276, 39.76812],
                    [13.22776, 40.13744],
                    [13.02217, 40.26402],
                    [12.36045, 40.67144],
                    [11.87203, 40.97216],
                    [12.49, 41.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安科纳-阿奎莱亚",
                type: "sea",
                id: "sea_city_ancona_city_aquileia_1794826077278",
                startConnection: "city_ancona",
                endConnection: "city_aquileia",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [13.52, 43.62],
                    [13.66667, 44.08333],
                    [13.33333, 44.41667],
                    [13, 44.41667],
                    [12.91667, 45],
                    [13, 45.08333],
                    [13.37, 45.77],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安科纳-拉古萨",
                type: "sea",
                id: "sea_city_ancona_city_ragusa_1794826077328",
                startConnection: "city_ancona",
                endConnection: "city_ragusa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [13.52, 43.62],
                    [14.52538, 43.61558],
                    [14.66401, 43.60154],
                    [15.24138, 43.54306],
                    [15.36202, 43.53165],
                    [15.94082, 43.04932],
                    [16.3457, 43.2385],
                    [16.3202, 43.08481],
                    [16.61125, 42.76362],
                    [17.84558, 42.42964],
                    [18.09, 42.65],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安科纳-威尼斯",
                type: "sea",
                id: "sea_city_ancona_city_venice_1794826077268",
                startConnection: "city_ancona",
                endConnection: "city_venice",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [13.52, 43.62],
                    [13.66667, 44.08333],
                    [13.33333, 44.41667],
                    [13, 44.41667],
                    [12.91667, 45],
                    [12.31, 45.44],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安菲波利斯-莱姆诺斯",
                type: "sea",
                id: "sea_city_anfeibolisi_city_lemnos_1794826077225",
                startConnection: "city_anfeibolisi",
                endConnection: "city_lemnos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.85, 40.82],
                    [24.58785, 40.51203],
                    [25.06, 39.88],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安菲波利斯-斯基亚索斯",
                type: "sea",
                id: "sea_city_anfeibolisi_city_skiathos_1794826077252",
                startConnection: "city_anfeibolisi",
                endConnection: "city_skiathos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.85, 40.82],
                    [24.58785, 40.51203],
                    [24.95604, 39.99433],
                    [24.4893, 39.94452],
                    [23.87919, 39.87941],
                    [23.38416, 39.9129],
                    [23.49, 39.16],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安格拉-里斯本",
                type: "sea",
                id: "sea_city_angra_city_lisiben_1793854363061",
                startConnection: "city_angra",
                endConnection: "city_lisiben"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-27.22, 38.66],
                    [-26.43285, 38.16695],
                    [-22.3269, 37.85262],
                    [-20.00093, 37.7832],
                    [-17.2095, 37.669],
                    [-14.37038, 37.35903],
                    [-12.26245, 37.12889],
                    [-11.64446, 37.06142],
                    [-11.30311, 37.30161],
                    [-11.13864, 37.41734],
                    [-10.70267, 37.72411],
                    [-9.99896, 38.21927],
                    [-9.13, 38.72],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安格拉杜斯雷斯-卡布弗里乌",
                type: "sea",
                id: "sea_city_angra_dos_reis_city_kabufoliwu_1794826077272",
                startConnection: "city_angra_dos_reis",
                endConnection: "city_kabufoliwu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-44.32, -23.01],
                    [-44.66667, -23.75],
                    [-43.83333, -23.58333],
                    [-43.66667, -23.41667],
                    [-41.66667, -23.41667],
                    [-42.03, -22.88],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安格拉杜斯雷斯-圣维森特",
                type: "sea",
                id: "sea_city_angra_dos_reis_city_saovicente_1794826077275",
                startConnection: "city_angra_dos_reis",
                endConnection: "city_saovicente",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-44.32, -23.01],
                    [-44.66667, -23.75],
                    [-45, -24.25],
                    [-45.33333, -24.25],
                    [-45.5, -24.41667],
                    [-46.33333, -24.41667],
                    [-46.39, -23.96],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安提俄基亚-阿卡",
                type: "sea",
                id: "sea_city_antiejiya_city_ake_20261114",
                startConnection: "city_antiejiya",
                endConnection: "city_ake"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [36.16, 36.2],
                    [35.7, 35.9],
                    [35.59215, 35.53331],
                    [35.39964, 34.87877],
                    [35.36502, 34.76107],
                    [35.29151, 34.51115],
                    [35.02537, 34.51063],
                    [35.083, 32.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安提俄基亚-贝鲁特",
                type: "sea",
                id: "sea_city_antiejiya_city_beirut_20261114",
                startConnection: "city_antiejiya",
                endConnection: "city_beirut"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [36.16, 36.2],
                    [35.7, 35.9],
                    [35.59215, 35.53331],
                    [35.55462, 34.89127],
                    [35.55236, 34.51166],
                    [35.5, 33.89],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安提俄基亚-科洛西",
                type: "sea",
                id: "sea_city_antiejiya_city_kolossi_1793609000001",
                startConnection: "city_antiejiya",
                endConnection: "city_kolossi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [36.16, 36.2],
                    [35.7, 35.9],
                    [35.59215, 35.53331],
                    [35.39964, 34.87877],
                    [35.2934, 34.85642],
                    [34.9808, 34.78634],
                    [34.6809, 34.7191],
                    [33.87014, 34.53733],
                    [32.934, 34.664],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安提俄基亚-米利都",
                type: "sea",
                id: "sea_city_antiejiya_city_miletus_20261117",
                startConnection: "city_antiejiya",
                endConnection: "city_miletus"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [36.16, 36.2],
                    [35.7, 35.9],
                    [34.99157, 35.87376],
                    [34.80612, 35.86689],
                    [34.67849, 35.86217],
                    [34.40477, 35.85203],
                    [33.79933, 35.82961],
                    [33.61787, 35.82288],
                    [33, 35.8],
                    [31.53935, 35.89738],
                    [30.90509, 35.93966],
                    [30, 36],
                    [29.63556, 35.85965],
                    [27.59255, 35.86939],
                    [27.54824, 35.88019],
                    [27.2, 36.2],
                    [27.0304, 36.49851],
                    [27.00278, 36.54711],
                    [26.63587, 37.00899],
                    [26.43015, 37.26675],
                    [26.93833, 37.24336],
                    [27.2783, 37.5303],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安提俄基亚-法塞利斯",
                type: "sea",
                id: "sea_city_antiejiya_city_phaselis_1794826077363",
                startConnection: "city_antiejiya",
                endConnection: "city_phaselis",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [36.16, 36.2],
                    [35.7, 35.9],
                    [34.99157, 35.87376],
                    [34.80612, 35.86689],
                    [34.67849, 35.86217],
                    [34.40477, 35.85203],
                    [33.79933, 35.82961],
                    [33.61787, 35.82288],
                    [33, 35.8],
                    [31.63854, 36.41266],
                    [31.15896, 36.29188],
                    [30.55, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安提瓦里-阿波罗尼亚",
                type: "sea",
                id: "sea_city_antiwali_city_apollonia_illyria_1794826077233",
                startConnection: "city_antiwali",
                endConnection: "city_apollonia_illyria",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [19.1, 42.1],
                    [19.10385, 41.86583],
                    [19.3944, 41.2626],
                    [19.47, 40.72],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥拉-卡拉奇",
                type: "sea",
                id: "sea_city_aola_city_kalaqi_1790766686317",
                startConnection: "city_aola",
                endConnection: "city_kalaqi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [65.51, 25.51],
                    [65, 24.91667],
                    [66, 25.08333],
                    [66.08333, 24.5],
                    [66.66667, 24.41667],
                    [67.01, 24.86],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥拉-索姆纳特",
                type: "sea",
                id: "sea_city_aola_city_suomunate_20261024",
                startConnection: "city_aola",
                endConnection: "city_suomunate",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [65.51, 25.51],
                    [65, 24.91667],
                    [66, 25.08333],
                    [66.08333, 24.5],
                    [66.66667, 24.41667],
                    [67, 23.58333],
                    [67.16667, 23.41667],
                    [67.66667, 23.41667],
                    [68.16667, 22.75],
                    [68.41667, 22.66667],
                    [68.41667, 22],
                    [70, 20.41667],
                    [70.4014, 20.8878],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥林索斯-克拉佐美奈",
                type: "sea",
                id: "sea_city_aolinsuosi_city_kelazuomeinai_1788855106263",
                startConnection: "city_aolinsuosi",
                endConnection: "city_kelazuomeinai",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.35, 40.29],
                    [23.87919, 39.87941],
                    [24.4893, 39.94452],
                    [24.50296, 39.7951],
                    [24.53305, 39.46608],
                    [24.90608, 39.32101],
                    [25.33794, 39.15306],
                    [25.4689, 39.10213],
                    [25.51787, 39.08333],
                    [25.71185, 39.00888],
                    [26.02296, 38.88948],
                    [26.28903, 38.78757],
                    [26.53194, 38.69413],
                    [26.77, 38.36],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥林索斯-斯基亚索斯",
                type: "sea",
                id: "sea_city_aolinsuosi_city_skiathos_1794826077211",
                startConnection: "city_aolinsuosi",
                endConnection: "city_skiathos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.35, 40.29],
                    [23.17973, 39.8161],
                    [23.49, 39.16],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "澳门-海康",
                type: "sea",
                id: "sea_city_aomen_city_haikang_1794826077327",
                startConnection: "city_aomen",
                endConnection: "city_haikang",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [113.5438, 22.1975],
                    [113.5, 21.58333],
                    [113.16667, 21.25],
                    [111.83333, 21.25],
                    [111.66667, 21.08333],
                    [111.16667, 21.08333],
                    [110.91667, 20.83333],
                    [110.08, 20.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "澳门-海门",
                type: "sea",
                id: "sea_city_aomen_city_hepu_1794826077350",
                startConnection: "city_aomen",
                endConnection: "city_hepu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [113.5438, 22.1975],
                    [113.69339, 22.23826],
                    [112.96741, 21.16597],
                    [111.93294, 20.67651],
                    [111.35, 20.4],
                    [110.65979, 20.25704],
                    [109.87976, 20.11268],
                    [109.50623, 20.22097],
                    [109.39636, 21.19209],
                    [108.9679, 21.41216],
                    [109.207, 21.663],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "澳门-马尼拉",
                type: "sea",
                id: "sea_city_aomen_city_manila_1793632000022",
                startConnection: "city_aomen",
                endConnection: "city_manila",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [113.5438, 22.1975],
                    [113.85544, 22.03473],
                    [114.1, 21.7],
                    [115.84106, 19.66628],
                    [117.02818, 18.26449],
                    [118.16186, 16.90825],
                    [119.9, 14.4],
                    [120.53513, 14.26239],
                    [120.9804, 14.5904],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿波罗尼亚-布林迪西",
                type: "sea",
                id: "sea_city_apollonia_illyria_city_brundisium_1794826077215",
                startConnection: "city_apollonia_illyria",
                endConnection: "city_brundisium",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [19.47, 40.72],
                    [18.80516, 40.69977],
                    [17.94, 40.63],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿波罗尼亚-凯法利尼亚",
                type: "sea",
                id: "sea_city_apollonia_illyria_city_kefalonia_20261117",
                startConnection: "city_apollonia_illyria",
                endConnection: "city_kefalonia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [19.47, 40.72],
                    [19.01129, 40.3617],
                    [18.9, 40.1],
                    [18.82344, 39.77362],
                    [18.83333, 39.75],
                    [19, 39.41667],
                    [19.16667, 39.41667],
                    [19.91667, 38.66667],
                    [20.65, 38.25],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿波罗尼亚-科孚",
                type: "sea",
                id: "sea_city_apollonia_illyria_city_kefu_1794826077213",
                startConnection: "city_apollonia_illyria",
                endConnection: "city_kefu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [19.47, 40.72],
                    [19.01129, 40.3617],
                    [18.9, 40.1],
                    [19.21967, 39.7878],
                    [19.78558, 39.23512],
                    [19.92, 39.62],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿波罗尼亚-塔兰托",
                type: "sea",
                id: "sea_city_apollonia_illyria_city_talanduo_1794826077253",
                startConnection: "city_apollonia_illyria",
                endConnection: "city_talanduo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [19.47, 40.72],
                    [19.01129, 40.3617],
                    [18.9, 40.1],
                    [18.52063, 39.76278],
                    [18.1859, 39.7508],
                    [17.1, 40.4],
                    [17.24, 40.47],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿奎莱亚-拉文纳",
                type: "sea",
                id: "sea_city_aquileia_city_ravenna_20261114",
                startConnection: "city_aquileia",
                endConnection: "city_ravenna"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [13.37, 45.77],
                    [13, 45.08333],
                    [12.91667, 45],
                    [12.2, 44.41],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿奎莱亚-萨洛纳",
                type: "sea",
                id: "sea_city_aquileia_city_salona_1794826077319",
                startConnection: "city_aquileia",
                endConnection: "city_salona",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [13.37, 45.77],
                    [13, 45.08333],
                    [13.5, 44.41667],
                    [13.66667, 44.41667],
                    [14.33333, 43.75],
                    [15, 43.41667],
                    [15.25, 43.16667],
                    [15.25, 42.83333],
                    [15.30127, 42.75049],
                    [15.50847, 42.84731],
                    [15.70477, 42.93903],
                    [15.94082, 43.04932],
                    [16.3457, 43.2385],
                    [16.41849, 43.34217],
                    [16.41606, 43.4885],
                    [16.48, 43.54],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿里卡-利马",
                type: "sea",
                id: "sea_city_arica_city_lima_1793854735909",
                startConnection: "city_arica",
                endConnection: "city_lima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-70.31, -18.48],
                    [-70.91667, -18.66667],
                    [-71.66667, -18.08333],
                    [-71.83333, -18.08333],
                    [-72, -17.58333],
                    [-72.33333, -17.58333],
                    [-72.83333, -17.08333],
                    [-73.5, -16.91667],
                    [-73.83333, -16.58333],
                    [-74.16667, -16.58333],
                    [-74.83333, -16.25],
                    [-75.16846, -15.91907],
                    [-75.66667, -15.75],
                    [-75.75, -15.5],
                    [-76.41667, -15],
                    [-76.41667, -14.83333],
                    [-76.91667, -14.16667],
                    [-76.91667, -13.33333],
                    [-77.25, -12.66667],
                    [-77.04, -12.05],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿里卡-瓦尔帕莱索",
                type: "sea",
                id: "sea_city_arica_city_valparaiso_1793854717077",
                startConnection: "city_arica",
                endConnection: "city_valparaiso"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-70.31, -18.48],
                    [-70.91667, -19.16667],
                    [-70.75, -19.33333],
                    [-70.75, -22.5],
                    [-71.08333, -22.66667],
                    [-71.08333, -25],
                    [-71.25, -25.16667],
                    [-71.25, -26.5],
                    [-71.58333, -27.16667],
                    [-71.58333, -27.5],
                    [-71.75, -27.66667],
                    [-71.75, -28.16667],
                    [-72.08333, -28.5],
                    [-72.08333, -29.83333],
                    [-72.25, -30],
                    [-72.08333, -32.5],
                    [-71.62, -33.04],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔纳伊斯-赫尔松涅斯",
                type: "sea",
                id: "sea_city_asu_city_heersongniesi_20261114",
                startConnection: "city_asu",
                endConnection: "city_heersongniesi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.335, 47.269],
                    [37.6629, 46.8238],
                    [36.8592, 45.6212],
                    [36.4, 45.0],
                    [33.95145, 44.15324],
                    [32.27253, 44.12585],
                    [32.91667, 44.66667],
                    [33.49, 44.61],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔纳伊斯-君士坦丁堡",
                type: "sea",
                id: "sea_city_asu_city_junshitandingbao_20261117",
                startConnection: "city_asu",
                endConnection: "city_junshitandingbao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.335, 47.269],
                    [37.6629, 46.8238],
                    [36.8592, 45.6212],
                    [36.4, 45.0],
                    [33.0, 43.0],
                    [29.13243, 41.24245],
                    [28.97, 41.01],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔纳伊斯-卡法",
                type: "sea",
                id: "sea_city_asu_city_kafa_20261114",
                startConnection: "city_asu",
                endConnection: "city_kafa"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.335, 47.269],
                    [37.6629, 46.8238],
                    [36.8592, 45.6212],
                    [36.4, 45.0],
                    [36.66667, 44.75],
                    [35.83333, 44.75],
                    [35.38, 45.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿夫朗什-布鲁日",
                type: "sea",
                id: "sea_city_avranches_city_bruges_1794826077345",
                startConnection: "city_avranches",
                endConnection: "city_bruges",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.36, 48.69],
                    [-2.3118, 49.1649],
                    [-2.31578, 49.34955],
                    [-2.2217, 49.46262],
                    [-2.17582, 49.51778],
                    [-1.99201, 49.73856],
                    [-1.93365, 49.75639],
                    [-1.66574, 49.83825],
                    [-1.47977, 49.89507],
                    [-1.3, 49.95],
                    [-0.67154, 50.15546],
                    [-0.54596, 50.19651],
                    [-0.34336, 50.26275],
                    [0.39288, 50.50344],
                    [1.19389, 50.76531],
                    [1.3, 50.8],
                    [1.4983, 50.96112],
                    [1.64848, 51.07244],
                    [1.86898, 51.23589],
                    [2.33003, 51.33003],
                    [3.22, 51.21],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿夫朗什-坎佩尔",
                type: "sea",
                id: "sea_city_avranches_city_kanpeier_1794826077267",
                startConnection: "city_avranches",
                endConnection: "city_kanpeier",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.36, 48.69],
                    [-2.26646, 48.74628],
                    [-2.63145, 48.84636],
                    [-3.0973, 48.9741],
                    [-4.63503, 48.7176],
                    [-4.89939, 48.50928],
                    [-5.11665, 48.33809],
                    [-4.103, 47.995],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿夫朗什-普利茅斯",
                type: "sea",
                id: "sea_city_avranches_city_plymouth_20261117",
                startConnection: "city_avranches",
                endConnection: "city_plymouth"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.36, 48.69],
                    [-2.43115, 49.1926],
                    [-2.8298, 49.28513],
                    [-3.19704, 49.37036],
                    [-3.49922, 49.4405],
                    [-3.71452, 49.50357],
                    [-3.9889, 49.58394],
                    [-4.05018, 49.6019],
                    [-4.08828, 49.88325],
                    [-4.1427, 50.3755],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "白老-江户城",
                type: "sea",
                id: "sea_city_bailao_city_edo_1794826077414",
                startConnection: "city_bailao",
                endConnection: "city_edo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [141.36, 42.55],
                    [141.58333, 42],
                    [141.75, 41.83333],
                    [141.75, 41.16667],
                    [142.25, 40.66667],
                    [142.25, 40.16667],
                    [142.41667, 40],
                    [142.41667, 39.16667],
                    [141.91667, 38.5],
                    [141.91667, 38],
                    [141.41667, 37.83333],
                    [141.41667, 36.83333],
                    [141.08333, 36.5],
                    [141.25, 36.16667],
                    [141.25, 35.5],
                    [141, 35.41667],
                    [140.5, 34.75],
                    [139.91667, 34.5],
                    [139.6167, 34.42538],
                    [139.63119, 34.71251],
                    [139.63623, 35.0165],
                    [139.79279, 35.23889],
                    [139.68567, 35.3661],
                    [139.84566, 35.49757],
                    [139.8007, 35.75],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "白主-莫约罗",
                type: "sea",
                id: "sea_city_baizhu_city_moyoro_1788229972331",
                startConnection: "city_baizhu",
                endConnection: "city_moyoro",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [142.05, 45.93],
                    [144.16667, 44.58333],
                    [144.27, 44.02],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "白主-宗谷",
                type: "sea",
                id: "sea_city_baizhu_city_zonggu_1794826077220",
                startConnection: "city_baizhu",
                endConnection: "city_zonggu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [142.05, 45.93],
                    [141.58164, 45.79551],
                    [141.93, 45.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴拿马-利马",
                type: "sea",
                id: "sea_city_banama_city_lima_1787915847565",
                startConnection: "city_banama",
                endConnection: "city_lima",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-79.4858, 9.0056],
                    [-79.5, 7.91667],
                    [-78.91667, 7.83333],
                    [-78.58333, 7],
                    [-77.91667, 6.16667],
                    [-78.08333, 6],
                    [-78.08333, 5.16667],
                    [-77.91667, 4.83333],
                    [-78.08333, 4.66667],
                    [-78.08333, 3.66667],
                    [-78.33333, 3.41667],
                    [-78.66667, 3.41667],
                    [-78.83333, 3.08333],
                    [-79.08333, 3],
                    [-79.25, 2.33333],
                    [-79.58333, 2],
                    [-79.66667, 1.58333],
                    [-80, 1.58333],
                    [-80.58333, 1.16667],
                    [-80.58333, 0.5],
                    [-80.91667, 0.16667],
                    [-80.91667, -0.16667],
                    [-81.41667, -0.5],
                    [-81.58333, -0.83333],
                    [-81.58333, -1.5],
                    [-81.41667, -1.66667],
                    [-81.58333, -1.83333],
                    [-81.58333, -2.5],
                    [-80.91667, -3],
                    [-81.75, -3.83333],
                    [-81.75, -5.5],
                    [-81.58333, -5.66667],
                    [-81.58333, -6.33333],
                    [-81.25, -6.83333],
                    [-81.25, -7.16667],
                    [-80.33333, -7.25],
                    [-79.91667, -8.16667],
                    [-79.41667, -8.66667],
                    [-79.25, -9.33333],
                    [-78.91667, -9.66667],
                    [-78.41667, -11],
                    [-78.08333, -11.33333],
                    [-78.08333, -11.66667],
                    [-77.75, -11.83333],
                    [-77.04, -12.05],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴拿马-雷亚尔港",
                type: "sea",
                id: "sea_city_banama_city_realejo_1793854783115",
                startConnection: "city_banama",
                endConnection: "city_realejo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-79.4858, 9.0056],
                    [-79.5, 7.91667],
                    [-79.58333, 7.16667],
                    [-80, 7.08333],
                    [-80.16667, 6.91667],
                    [-82.16667, 6.91667],
                    [-82.33333, 7.08333],
                    [-82.66667, 7.08333],
                    [-82.75, 7.5],
                    [-83, 7.75],
                    [-83.33333, 7.75],
                    [-83.66667, 8.08333],
                    [-84, 8.08333],
                    [-84.41667, 8.5],
                    [-84.5, 9.08333],
                    [-84.83333, 9.08333],
                    [-85, 9.25],
                    [-85.66667, 9.25],
                    [-86, 9.58333],
                    [-86.16667, 9.58333],
                    [-86.41667, 10],
                    [-86.41667, 11],
                    [-86.66667, 11.25],
                    [-86.83333, 11.25],
                    [-87.25, 11.66667],
                    [-87.17, 12.54],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "班达奈拉-安汶",
                type: "sea",
                id: "sea_city_banda_city_ambon_1793623961504",
                startConnection: "city_banda",
                endConnection: "city_ambon",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.9054, -4.5213],
                    [129.83085, -5.11207],
                    [130.58333, -5.16667],
                    [130.41667, -6.5],
                    [129.91667, -6.66667],
                    [129.91667, -7],
                    [130.16667, -7.25],
                    [130.33333, -6.91667],
                    [130.66667, -6.91667],
                    [131.16667, -6.25],
                    [131.41667, -6],
                    [131.41667, -5.16667],
                    [130.66667, -4.25],
                    [130.41667, -4.33333],
                    [130.33333, -4.91667],
                    [129.33333, -4.91667],
                    [129.25, -4.16667],
                    [128.1814, -3.6954],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "班达奈拉-德尔纳特",
                type: "sea",
                id: "sea_city_banda_city_deernate_20261117",
                startConnection: "city_banda",
                endConnection: "city_deernate"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.9054, -4.5213],
                    [129.91259, -5.00205],
                    [129.6659, -5.00488],
                    [127.61266, -3.67057],
                    [126.89981, -2.02724],
                    [126.75, -1.16667],
                    [126.58333, -1],
                    [126.58333, 0.5],
                    [127.3832, 0.7852],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "班加西-扎金索斯",
                type: "sea",
                id: "sea_city_banjiaxi_city_zakynthos_1794826077389",
                startConnection: "city_banjiaxi",
                endConnection: "city_zakynthos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.06, 32.11],
                    [19.9, 32.5],
                    [22, 33.3],
                    [22.62772, 34.24159],
                    [23, 34.8],
                    [22.34068, 35.56075],
                    [21.84608, 36.13144],
                    [21.7, 36.3],
                    [21.4687, 36.57999],
                    [21.33333, 36.41667],
                    [21, 36.91667],
                    [20.66667, 36.91667],
                    [20.58333, 37.16667],
                    [20.9, 37.78],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布拉瓦-马林迪",
                type: "sea",
                id: "sea_city_barawa_city_malindi_1793624747116",
                startConnection: "city_barawa",
                endConnection: "city_malindi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [44.03, 1.1],
                    [44.12, 0.92],
                    [42.58333, -1],
                    [42.58333, -1.16667],
                    [42.08333, -1.66667],
                    [42.08333, -1.83333],
                    [41.33333, -2.58333],
                    [41.16667, -2.58333],
                    [41, -2.91667],
                    [40.58333, -3],
                    [40.1169, -3.2192],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴塞罗那-马西利亚",
                type: "sea",
                id: "sea_city_barcelona_city_masailiya_20261117",
                startConnection: "city_barcelona",
                endConnection: "city_masailiya"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [2.17, 41.38],
                    [2.5, 41.3],
                    [3.3104, 41.7972],
                    [4.35659, 42.54197],
                    [5, 43],
                    [5.37, 43.3],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴塞罗那-纳博讷",
                type: "sea",
                id: "sea_city_barcelona_city_nabone_20261117",
                startConnection: "city_barcelona",
                endConnection: "city_nabone"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [2.17, 41.38],
                    [2.5, 41.3],
                    [3.3104, 41.7972],
                    [3.49484, 42.45373],
                    [3, 43.18],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴塞罗那-巴伦西亚",
                type: "sea",
                id: "sea_city_barcelona_city_valencia_20261117",
                startConnection: "city_barcelona",
                endConnection: "city_valencia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [2.17, 41.38],
                    [1.33333, 40.75],
                    [1.25, 40.5],
                    [0.75, 40.16667],
                    [0.75, 40],
                    [0.25, 39.5],
                    [-0.37, 39.47],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴士拉-奥拉",
                type: "sea",
                id: "sea_city_bashila_city_aola_20261024",
                startConnection: "city_bashila",
                endConnection: "city_aola",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [47.78, 30.5],
                    [48.75, 29.5],
                    [49.16667, 29.75],
                    [49.5, 29.75],
                    [49.75, 29.5],
                    [49.75, 29],
                    [50, 28.91667],
                    [50.58333, 28.33333],
                    [51, 27.41667],
                    [51.4475, 27.5435],
                    [52.36675, 27.08314],
                    [53.3693, 26.5789],
                    [54.39915, 26.19488],
                    [55.06433, 26.15112],
                    [55.34502, 26.13266],
                    [56.34338, 26.44107],
                    [56.54723, 26.51105],
                    [56.76306, 26.42211],
                    [56.93153, 25.96196],
                    [57.1, 25.5],
                    [57.16667, 25.41667],
                    [57.33333, 25.25],
                    [58.33333, 25.25],
                    [58.5, 25.08333],
                    [59.66667, 25.08333],
                    [59.83333, 24.91667],
                    [60.66667, 24.91667],
                    [60.83333, 24.75],
                    [62.66667, 24.75],
                    [62.83333, 24.91667],
                    [63.16667, 24.91667],
                    [63.33333, 24.75],
                    [64.83333, 24.75],
                    [65.51, 25.51],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴达维亚-巨港",
                type: "sea",
                id: "sea_city_batavia_city_sanfoqi_1792485737963",
                startConnection: "city_batavia",
                endConnection: "city_sanfoqi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [106.8133, -6.1352],
                    [106.86813, -5.91658],
                    [106.8, -5.2],
                    [106.1, -3],
                    [105.90519, -2.89234],
                    [105.68628, -2.34565],
                    [105.06324, -2.16898],
                    [104.75, -2.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴约讷-波尔图",
                type: "sea",
                id: "sea_city_bayonne_city_boertu_1794826077392",
                startConnection: "city_bayonne",
                endConnection: "city_boertu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.47, 43.49],
                    [-2.16667, 43.91667],
                    [-3.16667, 43.91667],
                    [-3.33333, 44.08333],
                    [-4, 44.08333],
                    [-4.16667, 43.91667],
                    [-4.83333, 43.91667],
                    [-5, 44.08333],
                    [-7, 44.08333],
                    [-7.16667, 44.25],
                    [-8.5, 44.25],
                    [-8.83333, 43.91667],
                    [-9.33333, 43.91667],
                    [-9.75, 43.66667],
                    [-9.75, 42.66667],
                    [-9.41667, 42],
                    [-9.25, 41],
                    [-8.62, 41.15],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴约讷-波尔多",
                type: "sea",
                id: "sea_city_bayonne_city_bordeaux_20261114",
                startConnection: "city_bayonne",
                endConnection: "city_bordeaux"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.47, 43.49],
                    [-1.91667, 44.16667],
                    [-1.91667, 44.5],
                    [-0.57, 44.83],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴约讷-坎佩尔",
                type: "sea",
                id: "sea_city_bayonne_city_kanpeier_1794826077372",
                startConnection: "city_bayonne",
                endConnection: "city_kanpeier",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.47, 43.49],
                    [-1.91667, 44.16667],
                    [-1.91667, 44.5],
                    [-1.75, 44.66667],
                    [-1.75, 45.5],
                    [-1.91667, 45.83333],
                    [-2.5, 46.41667],
                    [-2.83333, 46.41667],
                    [-3, 46.91667],
                    [-3.66667, 46.91667],
                    [-3.75, 47.16667],
                    [-4.103, 47.995],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卑尔根-里伯",
                type: "sea",
                id: "sea_city_beiergen_city_ribe_1794826077381",
                startConnection: "city_beiergen",
                endConnection: "city_ribe",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.32, 60.39],
                    [5.21101, 60.18129],
                    [4.94449, 60.14093],
                    [4.2, 60.2],
                    [4.58339, 59.30542],
                    [4.8, 58.8],
                    [5.95, 58],
                    [8.05, 57.95],
                    [7.5683, 57.2695],
                    [7.58333, 57],
                    [7.58333, 55.33333],
                    [7.75, 55.16667],
                    [8.76, 55.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "贝雷尼斯-塞拉",
                type: "sea",
                id: "sea_city_beileinisi_city_zeila_20261024",
                startConnection: "city_beileinisi",
                endConnection: "city_zeila",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.48, 23.91],
                    [35.75, 24.66667],
                    [36.08333, 24.5],
                    [36.16667, 24.08333],
                    [36.58333, 24],
                    [36.58333, 23.33333],
                    [36.41667, 23.16667],
                    [37.25, 22.5],
                    [37.25, 22],
                    [37.58333, 21.66667],
                    [37.58333, 21.33333],
                    [37.75, 21.16667],
                    [37.58333, 19.66667],
                    [37.66667, 19.58333],
                    [37.83333, 19.75],
                    [38.5, 19.75],
                    [38.58333, 19.5],
                    [39.08333, 19.16667],
                    [39.08333, 18.16667],
                    [39.41667, 17.5],
                    [39.41667, 17.16667],
                    [40.5, 17.08333],
                    [40.58333, 16.5],
                    [41.00098, 17.09879],
                    [42.34131, 14.50914],
                    [42.54106, 13.67609],
                    [43.3, 12.7],
                    [43.74659, 12.40439],
                    [44.97253, 12.71001],
                    [45.5, 12.75],
                    [45.33333, 12.41667],
                    [43.75, 12.16667],
                    [43.91667, 11.5],
                    [43.4731, 11.3533],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "贝鲁特-法马古斯塔",
                type: "sea",
                id: "sea_city_beirut_city_famagusta_1793845116306",
                startConnection: "city_beirut",
                endConnection: "city_famagusta"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.5, 33.89],
                    [35.02537, 34.51063],
                    [34.88963, 34.51037],
                    [34.6809, 34.7191],
                    [33.94, 35.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "贝鲁特-科洛西",
                type: "sea",
                id: "sea_city_beirut_city_kolossi_1794826077282",
                startConnection: "city_beirut",
                endConnection: "city_kolossi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.5, 33.89],
                    [34.95929, 34.00216],
                    [34.13748, 34.27869],
                    [33.96072, 34.33817],
                    [33.72957, 34.41595],
                    [32.934, 34.664],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "贝鲁特-亚历山大",
                type: "sea",
                id: "sea_city_beirut_city_yalishanda_1793632000021",
                startConnection: "city_beirut",
                endConnection: "city_yalishanda",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.5, 33.89],
                    [34.95929, 34.00216],
                    [34.34367, 33.49617],
                    [33.8998, 33.16007],
                    [33.13818, 32.54221],
                    [32.88603, 32.33766],
                    [32.1, 31.7],
                    [30.07251, 31.74408],
                    [29.8925, 31.1975],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "百慕大-詹姆斯敦",
                type: "sea",
                id: "sea_city_bermuda_city_jamestown_20261103",
                startConnection: "city_bermuda",
                endConnection: "city_jamestown",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-64.68, 32.38],
                    [-64.8, 32.3],
                    [-67.53145, 33.2474],
                    [-67.81104, 33.34438],
                    [-69.08785, 33.78724],
                    [-69.51741, 33.93623],
                    [-69.80409, 34.03567],
                    [-69.8509, 34.0519],
                    [-70.55667, 34.26005],
                    [-70.61701, 34.27784],
                    [-72.28672, 34.77029],
                    [-72.70149, 34.89262],
                    [-72.83967, 34.93337],
                    [-73.72712, 35.1951],
                    [-73.83311, 35.22636],
                    [-74.40088, 35.39381],
                    [-74.63378, 35.4625],
                    [-74.70717, 35.58443],
                    [-74.77298, 35.69375],
                    [-74.7806, 35.70642],
                    [-74.81704, 35.76695],
                    [-74.84525, 35.81381],
                    [-74.99447, 36.06171],
                    [-75.01318, 36.0928],
                    [-75.3372, 36.6311],
                    [-75.7447, 36.809],
                    [-75.8067, 36.8468],
                    [-75.9599, 36.9485],
                    [-76.0085, 36.9585],
                    [-76.26984, 36.99926],
                    [-76.44287, 36.93562],
                    [-76.78, 37.21],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "百慕大-新阿姆斯特丹",
                type: "sea",
                id: "sea_city_bermuda_city_newamsterdam_20261103",
                startConnection: "city_bermuda",
                endConnection: "city_newamsterdam",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-64.68, 32.38],
                    [-64.37023, 33.02972],
                    [-65.2756, 33.7413],
                    [-65.80232, 34.14381],
                    [-67.05709, 35.10269],
                    [-68.14796, 35.93631],
                    [-69.436, 36.9206],
                    [-69.65639, 37.0784],
                    [-69.73835, 37.13709],
                    [-69.84897, 37.21629],
                    [-69.97598, 37.30723],
                    [-70.52135, 37.69772],
                    [-70.98362, 38.02871],
                    [-71.27154, 38.23487],
                    [-71.47218, 38.37853],
                    [-71.64337, 38.5011],
                    [-71.79822, 38.61198],
                    [-72.15014, 38.86395],
                    [-72.28051, 38.9573],
                    [-72.48642, 39.10473],
                    [-72.78466, 39.31828],
                    [-73.783, 40.0331],
                    [-74.01, 40.71],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "波尔图-加的斯",
                type: "sea",
                id: "sea_city_boertu_city_jiadisi_20261117",
                startConnection: "city_boertu",
                endConnection: "city_jiadisi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-8.62, 41.15],
                    [-9.41667, 40.83333],
                    [-9.41667, 40.33333],
                    [-9.58333, 40],
                    [-10.08333, 39.83333],
                    [-10.08333, 39.16667],
                    [-9.91667, 39],
                    [-9.91667, 38.5],
                    [-9.75, 38.16667],
                    [-9.41667, 38],
                    [-9.41667, 36.83333],
                    [-8.5, 36.75],
                    [-8.33333, 36.58333],
                    [-7.5, 36.58333],
                    [-7.16667, 36.75],
                    [-6.28, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "波尔图-里斯本",
                type: "sea",
                id: "sea_city_boertu_city_lisiben_1788230414749",
                startConnection: "city_boertu",
                endConnection: "city_lisiben",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-8.62, 41.15],
                    [-9.41667, 40.83333],
                    [-9.41667, 40.33333],
                    [-9.58333, 40],
                    [-10.08333, 39.83333],
                    [-10.08333, 39.16667],
                    [-9.91667, 39],
                    [-9.91667, 38.5],
                    [-9.13, 38.72],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "波尔多-坎佩尔",
                type: "sea",
                id: "sea_city_bordeaux_city_kanpeier_1787911327972",
                startConnection: "city_bordeaux",
                endConnection: "city_kanpeier",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-0.57, 44.83],
                    [-1.75, 44.66667],
                    [-1.75, 45.5],
                    [-1.91667, 45.83333],
                    [-2.5, 46.41667],
                    [-2.83333, 46.41667],
                    [-3, 46.91667],
                    [-3.66667, 46.91667],
                    [-3.75, 47.16667],
                    [-4.103, 47.995],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "波尔多-南特",
                type: "sea",
                id: "sea_city_bordeaux_city_nantes_1794826077297",
                startConnection: "city_bordeaux",
                endConnection: "city_nantes",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-0.57, 44.83],
                    [-0.76904, 45.3912],
                    [-1.05194, 45.58385],
                    [-1.25, 45.6],
                    [-1.7, 46.1],
                    [-1.56825, 46.31072],
                    [-1.92304, 46.52283],
                    [-2.52347, 46.92511],
                    [-1.55, 47.21],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布鲁日-汉堡",
                type: "sea",
                id: "sea_city_bruges_city_hamburg_1793625339140",
                startConnection: "city_bruges",
                endConnection: "city_hamburg",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3.22, 51.21],
                    [3.34829, 52.00999],
                    [3.32739, 52.24191],
                    [3.90017, 52.70014],
                    [4.9, 53.5],
                    [6.38405, 53.68551],
                    [8.25, 53.9],
                    [8.74529, 53.90983],
                    [9.04194, 53.87432],
                    [9.22735, 53.87705],
                    [9.33627, 53.84015],
                    [9.39653, 53.77583],
                    [9.49619, 53.71004],
                    [9.53558, 53.63315],
                    [9.63292, 53.58365],
                    [9.99, 53.55],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布鲁日-伊普斯维奇",
                type: "sea",
                id: "sea_city_bruges_city_ipswich_1794826077239",
                startConnection: "city_bruges",
                endConnection: "city_ipswich",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3.22, 51.21],
                    [2.3601, 51.6089],
                    [1.16, 52.06],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布鲁日-伦敦",
                type: "sea",
                id: "sea_city_bruges_city_lundun_1793625339140",
                startConnection: "city_bruges",
                endConnection: "city_lundun",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3.22, 51.21],
                    [2.33003, 51.33003],
                    [1.86898, 51.23589],
                    [1.47457, 51.4679],
                    [0.8262, 51.5038],
                    [0.5034, 51.4996],
                    [0.4499, 51.479],
                    [0.4265, 51.4482],
                    [0.3441, 51.45],
                    [0.3126, 51.4722],
                    [0.2137, 51.4867],
                    [-0.12, 51.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布林迪西-安提瓦里",
                type: "sea",
                id: "sea_city_brundisium_city_antiwali_1794628504784",
                startConnection: "city_brundisium",
                endConnection: "city_antiwali"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [17.94, 40.63],
                    [18.75, 41],
                    [18.91667, 41.5],
                    [19.1, 42.1],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布林迪西-科孚",
                type: "sea",
                id: "sea_city_brundisium_city_kefu_1794628487136",
                startConnection: "city_brundisium",
                endConnection: "city_kefu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [17.94, 40.63],
                    [18.84319, 40.45927],
                    [18.9, 40.1],
                    [19.21967, 39.7878],
                    [19.78558, 39.23512],
                    [19.92, 39.62],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布林迪西-萨洛纳",
                type: "sea",
                id: "sea_city_brundisium_city_salona_20261117",
                startConnection: "city_brundisium",
                endConnection: "city_salona"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [17.94, 40.63],
                    [17.55304, 41.19441],
                    [17.33802, 41.38099],
                    [17.3, 41.4],
                    [17.12631, 41.53661],
                    [16.89952, 41.86723],
                    [16.73531, 42.0588],
                    [16.79593, 42.55981],
                    [16.61125, 42.76362],
                    [16.3202, 43.08481],
                    [16.3457, 43.2385],
                    [16.41849, 43.34217],
                    [16.41606, 43.4885],
                    [16.48, 43.54],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布宜诺斯艾利斯-圣胡利安港",
                type: "sea",
                id: "sea_city_buenosaires_city_sanjulian_1793854607122",
                startConnection: "city_buenosaires",
                endConnection: "city_sanjulian"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-58.38, -34.6],
                    [-56.5, -35.1],
                    [-54.6, -35.25],
                    [-56.75, -37.66667],
                    [-56.75, -37.83333],
                    [-57.25, -38.16667],
                    [-57.33333, -38.58333],
                    [-58, -38.75],
                    [-58.16667, -38.91667],
                    [-58.66667, -38.91667],
                    [-58.83333, -39.08333],
                    [-59.5, -39.08333],
                    [-59.66667, -39.25],
                    [-61.16667, -39.25],
                    [-61.75, -39.66667],
                    [-61.75, -40.83333],
                    [-62, -41.25],
                    [-62.33333, -41.25],
                    [-62.5, -41.41667],
                    [-63.5, -41.58333],
                    [-63.25, -41.83333],
                    [-63.25, -43],
                    [-63.66667, -43.25],
                    [-64, -43.25],
                    [-64.91667, -43.83333],
                    [-64.91667, -44.83333],
                    [-65.08333, -45],
                    [-65.16667, -45.41667],
                    [-66, -45.41667],
                    [-66.16667, -45.58333],
                    [-66.66667, -45.58333],
                    [-67.08333, -46],
                    [-66.33333, -46.58333],
                    [-65.41667, -46.66667],
                    [-65.41667, -48.16667],
                    [-65.83333, -48.58333],
                    [-67.16667, -49.25],
                    [-67.72, -49.31],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布佳亚-卡利亚里",
                type: "sea",
                id: "sea_city_bujiaya_city_cagliari_1793164989770",
                startConnection: "city_bujiaya",
                endConnection: "city_cagliari",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.08, 36.75],
                    [5.33333, 37.25],
                    [5.83333, 37.58333],
                    [6.49615, 38.183],
                    [6.71963, 38.2323],
                    [6.82242, 38.25497],
                    [7.51979, 38.4088],
                    [8.4301, 38.6096],
                    [8.9959, 38.8624],
                    [9.12, 39.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布佳亚-纳博讷",
                type: "sea",
                id: "sea_city_bujiaya_city_nabone_1794826077409",
                startConnection: "city_bujiaya",
                endConnection: "city_nabone",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.08, 36.75],
                    [5.33333, 37.25],
                    [5.83333, 37.58333],
                    [6.49615, 38.183],
                    [6.71963, 38.2323],
                    [6.71084, 38.27513],
                    [6.53642, 38.75682],
                    [6.26684, 39.50134],
                    [5.98363, 40.28348],
                    [5.82107, 40.73243],
                    [5.79737, 40.79788],
                    [5.61628, 41.29801],
                    [5.32205, 42.11059],
                    [5.27625, 42.23708],
                    [5.22061, 42.39075],
                    [5.01356, 42.37724],
                    [4.49105, 42.50901],
                    [4.35659, 42.54197],
                    [3.42773, 42.76963],
                    [3, 43.18],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布佳亚-塔拉科",
                type: "sea",
                id: "sea_city_bujiaya_city_tarraco_1794826077379",
                startConnection: "city_bujiaya",
                endConnection: "city_tarraco",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.08, 36.75],
                    [5.33333, 37.25],
                    [5.83333, 37.58333],
                    [6.49615, 38.183],
                    [6.27767, 38.35342],
                    [5.67459, 38.82382],
                    [4.74872, 39.546],
                    [4.5091, 39.7329],
                    [4.64495, 40.10517],
                    [3.72842, 40.34184],
                    [3.34325, 40.44129],
                    [3.19845, 40.47868],
                    [3.06106, 40.51416],
                    [2.76426, 40.5908],
                    [2.55789, 40.64409],
                    [2.45166, 40.67152],
                    [1.80698, 40.83799],
                    [1.25, 41.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布佳亚-巴伦西亚",
                type: "sea",
                id: "sea_city_bujiaya_city_valencia_1793164989786",
                startConnection: "city_bujiaya",
                endConnection: "city_valencia",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.08, 36.75],
                    [5.33333, 37.25],
                    [5.83333, 37.58333],
                    [6.49615, 38.183],
                    [6.27767, 38.35342],
                    [5.0023, 38.5839],
                    [4.20082, 38.76637],
                    [3.42935, 38.94201],
                    [3.03166, 39.03255],
                    [2.26288, 39.12264],
                    [2.07885, 39.14463],
                    [1.26313, 39.24209],
                    [1.12207, 39.25894],
                    [0.82913, 39.29394],
                    [0.387, 39.34676],
                    [-0.37, 39.47],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布佳亚-希波",
                type: "sea",
                id: "sea_city_bujiaya_city_xibo_1794826077277",
                startConnection: "city_bujiaya",
                endConnection: "city_xibo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.08, 36.75],
                    [5.33333, 37.25],
                    [5.83333, 37.58333],
                    [7.83333, 37.58333],
                    [7.76, 36.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡利亚里-希波",
                type: "sea",
                id: "sea_city_cagliari_city_xibo_20261117",
                startConnection: "city_cagliari",
                endConnection: "city_xibo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [9.12, 39.22],
                    [8.9959, 38.8624],
                    [8.4301, 38.6096],
                    [7.51979, 38.4088],
                    [7.51432, 38.12993],
                    [7.50724, 37.7689],
                    [7.5, 37.4],
                    [7.76, 36.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加莱-阿夫勒尔",
                type: "sea",
                id: "sea_city_calais_city_harfleur_1794826077258",
                startConnection: "city_calais",
                endConnection: "city_harfleur",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [1.85, 50.95],
                    [1.11726, 50.56351],
                    [0.49639, 50.42087],
                    [0.29692, 50.37505],
                    [0.2, 49.51],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加莱-伊普斯维奇",
                type: "sea",
                id: "sea_city_calais_city_ipswich_1794826077217",
                startConnection: "city_calais",
                endConnection: "city_ipswich",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [1.85, 50.95],
                    [1.4922, 51.5679],
                    [1.16, 52.06],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加莱-伦敦",
                type: "sea",
                id: "sea_city_calais_city_lundun_1790256986117",
                startConnection: "city_calais",
                endConnection: "city_lundun",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [1.85, 50.95],
                    [1.47457, 51.4679],
                    [0.8262, 51.5038],
                    [0.5034, 51.4996],
                    [0.4499, 51.479],
                    [0.4265, 51.4482],
                    [0.3441, 51.45],
                    [0.3126, 51.4722],
                    [0.2137, 51.4867],
                    [-0.12, 51.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加莱-佩文西",
                type: "sea",
                id: "sea_city_calais_city_pevensey_1794826077206",
                startConnection: "city_calais",
                endConnection: "city_pevensey",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [1.85, 50.95],
                    [1.44137, 50.84903],
                    [0.28, 50.82],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "开普敦-毛里求斯",
                type: "sea",
                id: "sea_city_cape_town_city_mauritius_1793623000001",
                startConnection: "city_cape_town",
                endConnection: "city_mauritius",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.4239, -33.9253],
                    [18.66667, -34.75],
                    [19, -35.08333],
                    [20.5, -35.08333],
                    [20.83333, -34.75],
                    [22.16667, -34.75],
                    [22.5, -34.41667],
                    [24, -34.41667],
                    [24.16667, -34.58333],
                    [25.16667, -34.58333],
                    [25.33333, -34.41667],
                    [26, -34.5],
                    [28.5, -33.5],
                    [34.3579, -31.8789],
                    [40, -30],
                    [44.1176, -28.2595],
                    [48.1, -26.4],
                    [56.11975, -21.76769],
                    [57.45426, -20.01898],
                    [57.5, -20.16],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "开普敦-圣赫勒拿",
                type: "sea",
                id: "sea_city_cape_town_city_sainthelena_1793854264949",
                startConnection: "city_cape_town",
                endConnection: "city_sainthelena"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.4239, -33.9253],
                    [17.91667, -34.66667],
                    [18, -35],
                    [13.9085, -32.5342],
                    [10, -30],
                    [5.02375, -25.29921],
                    [4.7955, -25.0836],
                    [0, -20],
                    [-5.02809, -15.14288],
                    [-5.7249, -15.8556],
                    [-5.71, -15.96],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡塔纳-安科纳",
                type: "sea",
                id: "sea_city_catania_city_ancona_1794826077170",
                startConnection: "city_catania",
                endConnection: "city_ancona",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [15.09, 37.5],
                    [15.58333, 37.5],
                    [16.33333, 37.58333],
                    [16.91667, 38.16667],
                    [17, 38.58333],
                    [17.41667, 38.66667],
                    [17.58333, 38.83333],
                    [17.66667, 39.58333],
                    [17.83333, 39.41667],
                    [18.66667, 39.41667],
                    [18.82344, 39.77362],
                    [18.9, 40.1],
                    [18.18443, 40.6814],
                    [18.10455, 40.74631],
                    [17.55304, 41.19441],
                    [17.33802, 41.38099],
                    [17.3, 41.4],
                    [17.11627, 41.52414],
                    [16.76672, 41.76032],
                    [16.43598, 41.9838],
                    [15.41667, 42.66667],
                    [15.16667, 42.58333],
                    [14.83333, 42.75],
                    [14.25, 43.33333],
                    [13.52, 43.62],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡塔纳-那不勒斯",
                type: "sea",
                id: "sea_city_catania_city_naples_1794826077326",
                startConnection: "city_catania",
                endConnection: "city_naples",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [15.09, 37.5],
                    [15.55717, 38.03218],
                    [15.60874, 38.23087],
                    [15.71188, 38.27384],
                    [15.72767, 38.36632],
                    [15.4, 38.8],
                    [14.47965, 40.14513],
                    [14.26711, 40.45576],
                    [14.26, 40.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡塔纳-鲁斯皮纳",
                type: "sea",
                id: "sea_city_catania_city_ruspina_1794826077169",
                startConnection: "city_catania",
                endConnection: "city_ruspina",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [15.09, 37.5],
                    [15.58584, 37.11657],
                    [15.2, 36.4],
                    [13.26382, 36.90709],
                    [13.2298, 36.86825],
                    [13.05388, 36.66734],
                    [12.93129, 36.52734],
                    [12.55465, 36.09721],
                    [11.3636, 35.98501],
                    [10.82, 35.76],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "宿务-帕拉帕格",
                type: "sea",
                id: "sea_city_cebu_city_palapag_1794826077301",
                startConnection: "city_cebu",
                endConnection: "city_palapag",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [123.8854, 10.3157],
                    [124.15787, 10.45135],
                    [124.17463, 10.80791],
                    [124.18121, 10.94793],
                    [124.10706, 11.2902],
                    [124.29245, 12.11586],
                    [124.26224, 12.32524],
                    [124.16336, 12.49155],
                    [124.32678, 12.94032],
                    [125, 12.57],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "钱波通-哈瓦那",
                type: "sea",
                id: "sea_city_champoton_city_havana_20261117",
                startConnection: "city_champoton",
                endConnection: "city_havana"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-90.72, 19.35],
                    [-91.25, 19.83333],
                    [-91.25, 20.16667],
                    [-90.91667, 20.5],
                    [-90.91667, 21.5],
                    [-90.16667, 21.91667],
                    [-89.16667, 21.91667],
                    [-89, 22.08333],
                    [-86.5036, 22.10091],
                    [-86.11065, 21.85698],
                    [-85.98025, 21.86964],
                    [-85.86182, 21.844],
                    [-85.61841, 21.93585],
                    [-85.31146, 22.16913],
                    [-84.17422, 22.84003],
                    [-84.16667, 23.25],
                    [-83.5, 23.58333],
                    [-82.83333, 23.58333],
                    [-82.38, 23.13],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "钱波通-韦拉克鲁斯",
                type: "sea",
                id: "sea_city_champoton_city_veracruz_1794826077375",
                startConnection: "city_champoton",
                endConnection: "city_veracruz",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-90.72, 19.35],
                    [-91.25, 19.83333],
                    [-91.66667, 19.41667],
                    [-92, 19.25],
                    [-92.66667, 19.25],
                    [-93.33333, 18.91667],
                    [-94.16667, 18.91667],
                    [-94.33333, 18.75],
                    [-94.5, 19.08333],
                    [-94.83333, 19.25],
                    [-95.5, 19.25],
                    [-96.14, 19.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "尖竹汶-北大年",
                type: "sea",
                id: "sea_city_chanthaburi_city_pattani_20261114",
                startConnection: "city_chanthaburi",
                endConnection: "city_pattani"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [102.1, 12.61],
                    [101.75, 12],
                    [101.75, 11.66667],
                    [102.41667, 11.16667],
                    [102.41667, 9.66667],
                    [102.04102, 9.16096],
                    [100.6823, 7.3179],
                    [101.25, 6.867],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瑟堡-阿夫勒尔",
                type: "sea",
                id: "sea_city_cherbourg_city_harfleur_1794826077216",
                startConnection: "city_cherbourg",
                endConnection: "city_harfleur",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.62, 49.64],
                    [-0.82657, 49.43898],
                    [0.2, 49.51],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瑟堡-坎佩尔",
                type: "sea",
                id: "sea_city_cherbourg_city_kanpeier_1794826077285",
                startConnection: "city_cherbourg",
                endConnection: "city_kanpeier",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.62, 49.64],
                    [-2.39189, 49.61638],
                    [-3.19704, 49.37036],
                    [-3.98616, 49.12925],
                    [-4.03041, 49.11573],
                    [-4.21275, 49.00505],
                    [-4.46309, 48.85309],
                    [-4.63503, 48.7176],
                    [-4.89939, 48.50928],
                    [-5.11665, 48.33809],
                    [-4.103, 47.995],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瑟堡-佩文西",
                type: "sea",
                id: "sea_city_cherbourg_city_pevensey_1794826077172",
                startConnection: "city_cherbourg",
                endConnection: "city_pevensey",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.62, 49.64],
                    [-0.83333, 49.91667],
                    [-0.39055, 49.9981],
                    [-0.34336, 50.26275],
                    [0.28, 50.82],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瑟堡-普利茅斯",
                type: "sea",
                id: "sea_city_cherbourg_city_plymouth_1794826077257",
                startConnection: "city_cherbourg",
                endConnection: "city_plymouth",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.62, 49.64],
                    [-2.17812, 49.99878],
                    [-2.93586, 49.9448],
                    [-3.2781, 49.85837],
                    [-4.1427, 50.3755],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瑟堡-圣瓦莱里",
                type: "sea",
                id: "sea_city_cherbourg_city_saint_valery_20261117",
                startConnection: "city_cherbourg",
                endConnection: "city_saint_valery"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.62, 49.64],
                    [-0.83333, 49.91667],
                    [-0.39055, 49.9981],
                    [-0.31351, 49.91477],
                    [0.1, 49.9],
                    [0.37273, 50.10562],
                    [1.63, 50.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赤间关-松山",
                type: "sea",
                id: "sea_city_chijianguan_city_songshan_1793609800005",
                startConnection: "city_chijianguan",
                endConnection: "city_songshan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [130.93, 33.95],
                    [131.21246, 33.79513],
                    [131.9, 33.75],
                    [132.14905, 33.68093],
                    [132.7505, 33.8185],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赤间关-金石馆",
                type: "sea",
                id: "sea_city_chijianguan_city_tsushima_20261117",
                startConnection: "city_chijianguan",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [130.93, 33.95],
                    [130.1, 34.3],
                    [129.2892, 34.2031],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赤间关-原之辻",
                type: "sea",
                id: "sea_city_chijianguan_city_yuanzhishi_20261024",
                startConnection: "city_chijianguan",
                endConnection: "city_yuanzhishi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [130.93, 33.95],
                    [130.1, 34.3],
                    [129.703, 33.791],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希马鲁塔-伊卡里亚",
                type: "sea",
                id: "sea_city_chimarros_city_ikaria_20261117",
                startConnection: "city_chimarros",
                endConnection: "city_ikaria"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.53, 36.965],
                    [25.94945, 37.4041],
                    [26.15, 37.6],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希马鲁塔-罗得城",
                type: "sea",
                id: "sea_city_chimarros_city_rhodes_20261117",
                startConnection: "city_chimarros",
                endConnection: "city_rhodes"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.53, 36.965],
                    [26.21885, 36.96309],
                    [27.00278, 36.54711],
                    [27.40186, 36.52023],
                    [28.22, 36.44],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-哈利卡纳苏斯",
                type: "sea",
                id: "sea_city_chios_city_halikanasu_20261117",
                startConnection: "city_chios",
                endConnection: "city_halikanasu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [26.54165, 37.6889],
                    [26.93833, 37.24336],
                    [27.43, 37.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-卡里斯托斯",
                type: "sea",
                id: "sea_city_chios_city_kalisituosi_20261117",
                startConnection: "city_chios",
                endConnection: "city_kalisituosi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [25.43244, 38.32716],
                    [24.6863, 38.0741],
                    [24.42, 38.01],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-米利都",
                type: "sea",
                id: "sea_city_chios_city_miletus_1794826077218",
                startConnection: "city_chios",
                endConnection: "city_miletus",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [26.54165, 37.6889],
                    [26.93833, 37.24336],
                    [27.2783, 37.5303],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-米蒂利尼",
                type: "sea",
                id: "sea_city_chios_city_mytilene_1794826077196",
                startConnection: "city_chios",
                endConnection: "city_mytilene",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [26.15799, 38.71648],
                    [26.555, 39.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-以弗所",
                type: "sea",
                id: "sea_city_chios_city_yifusuo_1794826077208",
                startConnection: "city_chios",
                endConnection: "city_yifusuo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [26.36622, 37.81339],
                    [27.34, 37.94],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "春武里-尖竹汶",
                type: "sea",
                id: "sea_city_chonburi_city_chanthaburi_20261117",
                startConnection: "city_chonburi",
                endConnection: "city_chanthaburi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [100.98, 13.36],
                    [100.82977, 13.35087],
                    [100.85175, 13.07546],
                    [100.60043, 12.9711],
                    [100.70618, 12.57333],
                    [101.02696, 11.75693],
                    [102.04102, 9.16096],
                    [102.41667, 9.66667],
                    [102.41667, 11.16667],
                    [101.75, 11.66667],
                    [101.75, 12],
                    [102.1, 12.61],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "春武里-北大年",
                type: "sea",
                id: "sea_city_chonburi_city_pattani_1794826077403",
                startConnection: "city_chonburi",
                endConnection: "city_pattani",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [100.98, 13.36],
                    [100.82977, 13.35087],
                    [100.85175, 13.07546],
                    [100.60043, 12.9711],
                    [100.70618, 12.57333],
                    [100.70304, 11.88841],
                    [100.6823, 7.3179],
                    [101.25, 6.867],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "柯枝-果阿",
                type: "sea",
                id: "sea_city_cochin_city_guoa_1793863729592",
                startConnection: "city_cochin",
                endConnection: "city_guoa"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [76.24, 9.97],
                    [75.75, 9.83333],
                    [75.41667, 10.33333],
                    [75.41667, 10.66667],
                    [75.08333, 11.33333],
                    [74.41667, 12.16667],
                    [73.91667, 14.16667],
                    [73.58333, 14.5],
                    [73.25, 15.33333],
                    [73.9117, 15.5023],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "柯枝-孟买",
                type: "sea",
                id: "sea_city_cochin_city_mumbai_1794826077434",
                startConnection: "city_cochin",
                endConnection: "city_mumbai",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [76.24, 9.97],
                    [75.75, 9.83333],
                    [75.41667, 10.33333],
                    [75.41667, 10.66667],
                    [75.08333, 11.33333],
                    [74.41667, 12.16667],
                    [73.91667, 14.16667],
                    [73.58333, 14.5],
                    [73.25, 15.33333],
                    [72.91667, 15.66667],
                    [72.91667, 16.16667],
                    [72.75, 16.33333],
                    [72.75, 17.16667],
                    [72.41667, 17.83333],
                    [72.41667, 18.33333],
                    [72.8354, 18.9388],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "康塞普西翁-瓦尔帕莱索",
                type: "sea",
                id: "sea_city_concepcion_city_valparaiso_1793865566913",
                startConnection: "city_concepcion",
                endConnection: "city_valparaiso"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-73.05, -36.83],
                    [-73.41667, -36],
                    [-73.08333, -35.33333],
                    [-73.08333, -35],
                    [-72.58333, -34.33333],
                    [-72.58333, -33.66667],
                    [-72.25, -33.33333],
                    [-71.62, -33.04],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科林斯-基斯诺斯",
                type: "sea",
                id: "sea_city_corinth_city_kythnos_20261117",
                startConnection: "city_corinth",
                endConnection: "city_kythnos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [22.88, 37.906],
                    [23.6425, 37.8192],
                    [23.7233, 37.63137],
                    [24.42, 37.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科林斯-锡拉库萨",
                type: "sea",
                id: "sea_city_corinth_city_syracuse_1794568240792",
                startConnection: "city_corinth",
                endConnection: "city_syracuse"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [22.88, 37.906],
                    [23.6425, 37.8192],
                    [23.63671, 37.63947],
                    [23.6, 36.5],
                    [23.44932, 36.07632],
                    [22.83815, 36.09734],
                    [22.37763, 36.11317],
                    [21.84608, 36.13144],
                    [21.7, 36.3],
                    [18.12396, 36.79162],
                    [15.58584, 37.11657],
                    [15.28, 37.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "达米埃塔-加沙",
                type: "sea",
                id: "sea_city_damietta_city_jiasa_1794826077283",
                startConnection: "city_damietta",
                endConnection: "city_jiasa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [31.81, 31.42],
                    [32.16667, 32.08333],
                    [32.5, 31.75],
                    [33.66667, 31.75],
                    [34.4668, 31.5017],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "达米埃塔-马特鲁港",
                type: "sea",
                id: "sea_city_damietta_city_matelugang_20261114",
                startConnection: "city_damietta",
                endConnection: "city_matelugang"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [31.81, 31.42],
                    [32.16667, 32.08333],
                    [30.33333, 32.08333],
                    [29, 31.41667],
                    [28.83333, 31.58333],
                    [28.33333, 31.58333],
                    [27.66667, 31.91667],
                    [27.23, 31.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "达米埃塔-亚历山大",
                type: "sea",
                id: "sea_city_damietta_city_yalishanda_20261114",
                startConnection: "city_damietta",
                endConnection: "city_yalishanda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [31.81, 31.42],
                    [31.76148, 31.62532],
                    [30.07251, 31.74408],
                    [29.8925, 31.1975],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "丹吉尔-加的斯",
                type: "sea",
                id: "sea_city_danjier_city_jiadisi_20261114",
                startConnection: "city_danjier",
                endConnection: "city_jiadisi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-5.87, 35.74],
                    [-6.58333, 36],
                    [-6.28, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "丹吉尔-里斯本",
                type: "sea",
                id: "sea_city_danjier_city_lisiben_20261117",
                startConnection: "city_danjier",
                endConnection: "city_lisiben"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-5.87, 35.74],
                    [-6.58333, 36],
                    [-7.16667, 36.75],
                    [-7.5, 36.58333],
                    [-8.33333, 36.58333],
                    [-8.5, 36.75],
                    [-9.41667, 36.83333],
                    [-9.41667, 38],
                    [-9.13, 38.72],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "淡马锡-占卑",
                type: "sea",
                id: "sea_city_danmaxi_city_jambi_20261117",
                startConnection: "city_danmaxi",
                endConnection: "city_jambi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [103.85, 1.29],
                    [103.6, 1.1],
                    [103.62305, 0.73881],
                    [103.84277, 0.56853],
                    [104.1371, -0.58662],
                    [103.61, -1.59],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "淡马锡-巨港",
                type: "sea",
                id: "sea_city_danmaxi_city_sanfoqi_1788932625811",
                startConnection: "city_danmaxi",
                endConnection: "city_sanfoqi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [103.85, 1.29],
                    [104.48229, 1.34131],
                    [105.0066, 1.12676],
                    [105.06324, -2.16898],
                    [104.75, -2.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "耽摩栗底-吉大港",
                type: "sea",
                id: "sea_city_danmoledi_city_jidagang_1793857186135",
                startConnection: "city_danmoledi",
                endConnection: "city_jidagang"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [87.92, 22.28],
                    [87.93869, 21.68423],
                    [88, 21],
                    [90, 21.674],
                    [91, 22],
                    [91.6295, 21.7994],
                    [91.8325, 22.335],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "耽摩栗底-大光",
                type: "sea",
                id: "sea_city_danmoledi_city_yangon_1794826077433",
                startConnection: "city_danmoledi",
                endConnection: "city_yangon",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [87.92, 22.28],
                    [87.93869, 21.68423],
                    [88, 21],
                    [89.72741, 18.84889],
                    [93.63865, 14.54917],
                    [95.26245, 15.26299],
                    [96.39404, 16.41238],
                    [96.24985, 16.5954],
                    [96.15, 16.8],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "丹塔普拉-耽摩栗底",
                type: "sea",
                id: "sea_city_danta_city_danmoledi_1792486086113",
                startConnection: "city_danta",
                endConnection: "city_danmoledi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [84, 18.4],
                    [84.9566, 18.5238],
                    [88, 21],
                    [87.93869, 21.68423],
                    [87.92, 22.28],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "丹塔普拉-科伦坡",
                type: "sea",
                id: "sea_city_danta_city_kelunpo_1793670000004",
                startConnection: "city_danta",
                endConnection: "city_kelunpo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [84, 18.4],
                    [84.16667, 17.91667],
                    [83.65646, 17.41398],
                    [83.45929, 15.27182],
                    [82.99832, 12.03245],
                    [82.25, 7.25],
                    [81.9, 5.9],
                    [80.1, 5.8],
                    [79.82666, 6.42448],
                    [79.8612, 6.9271],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "丹塔普拉-纳加帕蒂南",
                type: "sea",
                id: "sea_city_danta_city_nagapattinam_1794826077431",
                startConnection: "city_danta",
                endConnection: "city_nagapattinam",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [84, 18.4],
                    [84.16667, 17.91667],
                    [83.33333, 17.08333],
                    [82.75, 16.83333],
                    [82.75, 16.5],
                    [82.33333, 16.08333],
                    [81.66667, 15.91667],
                    [81.33333, 15.41667],
                    [80.58333, 15.33333],
                    [80.58333, 14],
                    [80.75, 13.83333],
                    [80.75, 13],
                    [80.58333, 12.83333],
                    [80.58333, 12.33333],
                    [80.25, 11.83333],
                    [80.25, 10.33333],
                    [79.84, 10.77],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "德尔纳特-霍洛",
                type: "sea",
                id: "sea_city_deernate_city_huoluo_1787917619435",
                startConnection: "city_deernate",
                endConnection: "city_huoluo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [127.3832, 0.7852],
                    [126.83333, 1.41667],
                    [126.66667, 1.91667],
                    [126, 1.91667],
                    [125.91667, 1.5],
                    [125.66667, 1.41667],
                    [125.58333, 1.66667],
                    [125.75, 1.83333],
                    [125.75, 2.66667],
                    [126.08333, 3.16667],
                    [126.08333, 3.5],
                    [126.16667, 3.58333],
                    [125.98855, 3.7113],
                    [125.85921, 5.07606],
                    [125.8, 5.7],
                    [125.39108, 5.4793],
                    [125.04089, 5.75674],
                    [123.87519, 6.17227],
                    [123.70606, 7.29436],
                    [123.33333, 7.08333],
                    [123.16667, 6.91667],
                    [122.75, 6.83333],
                    [122.58333, 6.16667],
                    [121.0008, 6.0531],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "的黎波里-锡拉库萨",
                type: "sea",
                id: "sea_city_deliboli_city_syracuse_20261024",
                startConnection: "city_deliboli",
                endConnection: "city_syracuse",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [13.19, 32.88],
                    [13.83333, 33.25],
                    [14.53918, 33.43259],
                    [15.11619, 33.52585],
                    [14.7, 36],
                    [15.11696, 36.33357],
                    [15.28, 37.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蓬莱-卑沙城",
                type: "sea",
                id: "sea_city_dengzhou_city_beishacheng_1788088062728",
                startConnection: "city_dengzhou",
                endConnection: "city_beishacheng",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.72, 37.82],
                    [121.33333, 38.41667],
                    [122, 38.7],
                    [121.78, 39.09],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蓬莱-漂渝津",
                type: "sea",
                id: "sea_city_dengzhou_city_piaoyujin_1793609800014",
                startConnection: "city_dengzhou",
                endConnection: "city_piaoyujin",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.72, 37.82],
                    [119.66667, 37.91667],
                    [119.16667, 38.58333],
                    [118.97114, 38.55545],
                    [117.85034, 38.89103],
                    [117.6, 39.02],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蓬莱-泗沘",
                type: "sea",
                id: "sea_city_dengzhou_city_sabi_1793609800029",
                startConnection: "city_dengzhou",
                endConnection: "city_sabi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.72, 37.82],
                    [121.33333, 38.41667],
                    [122, 38.7],
                    [122.62297, 37.86937],
                    [122.76398, 37.47704],
                    [123.38706, 37.22935],
                    [125.81543, 36.08906],
                    [126.47186, 36.018],
                    [126.94977, 36.25535],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蓬莱-乌骨岛",
                type: "sea",
                id: "sea_city_dengzhou_city_wugudao_20261117",
                startConnection: "city_dengzhou",
                endConnection: "city_wugudao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.72, 37.82],
                    [121.25, 38.33333],
                    [120.9, 38.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "德物岛-瀑池",
                type: "sea",
                id: "sea_city_dewudao_city_haeju_1794822333320",
                startConnection: "city_dewudao",
                endConnection: "city_haeju"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.1, 37.05],
                    [125.91156, 36.89719],
                    [125.71, 38.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "德物岛-开城",
                type: "sea",
                id: "sea_city_dewudao_city_kaesong_1794826077205",
                startConnection: "city_dewudao",
                endConnection: "city_kaesong",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.1, 37.05],
                    [125.5, 37.4],
                    [126.55, 37.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "德物岛-泗沘",
                type: "sea",
                id: "sea_city_dewudao_city_sabi_1794826077209",
                startConnection: "city_dewudao",
                endConnection: "city_sabi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.1, 37.05],
                    [125.87585, 36.49639],
                    [126.47186, 36.018],
                    [126.94977, 36.25535],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "钓鱼岛-平良",
                type: "sea",
                id: "sea_city_diaoyudao_city_gugudao_1788088655001",
                startConnection: "city_diaoyudao",
                endConnection: "city_gugudao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [123.5, 25.75],
                    [123.83333, 25.41667],
                    [124.60555, 25.9109],
                    [124.58889, 24.80933],
                    [125.18921, 25.02588],
                    [125.281, 24.805],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "钓鱼岛-首里",
                type: "sea",
                id: "sea_city_diaoyudao_city_shuri_1788088591571",
                startConnection: "city_diaoyudao",
                endConnection: "city_shuri",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [123.5, 25.75],
                    [123.83333, 25.41667],
                    [124.60555, 25.9109],
                    [127.37571, 25.98507],
                    [127.72, 26.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "洞海城-昆仑岛",
                type: "sea",
                id: "sea_city_donghai_city_kunlundao_1793857625853",
                startConnection: "city_donghai",
                endConnection: "city_kunlundao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [106.49597, 17.62042],
                    [107.08333, 17.83333],
                    [107.33333, 17.58333],
                    [107.66667, 17.58333],
                    [107.83333, 17.08333],
                    [108.41667, 16.83333],
                    [108.91667, 16.33333],
                    [109, 15.91667],
                    [109.41667, 15.83333],
                    [109.41667, 14.83333],
                    [109.58333, 14.66667],
                    [109.58333, 14.16667],
                    [109.75, 14],
                    [109.75, 12],
                    [109.58333, 11.83333],
                    [109.58333, 11.33333],
                    [109.25, 11],
                    [109.25, 10.16667],
                    [108.5, 10.08333],
                    [108.41667, 10.33333],
                    [108.16667, 10.41667],
                    [107.16667, 9.91667],
                    [106.91667, 9.5],
                    [106.61, 8.69],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "洞海城-珠崖",
                type: "sea",
                id: "sea_city_donghai_city_yazhou_1793857596449",
                startConnection: "city_donghai",
                endConnection: "city_yazhou"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [106.49597, 17.62042],
                    [106.94641, 17.72776],
                    [107.58362, 17.92648],
                    [108.56568, 17.96511],
                    [108.98987, 18.43269],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "洞海城-云屯",
                type: "sea",
                id: "sea_city_donghai_city_yuntun_1793857607843",
                startConnection: "city_donghai",
                endConnection: "city_yuntun"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [106.495972, 17.620424],
                    [107.08333, 17.83333],
                    [107.424, 21.072],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "都柏林-南特",
                type: "sea",
                id: "sea_city_dublin_city_nantes_1794826077412",
                startConnection: "city_dublin",
                endConnection: "city_nantes",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-6.26, 53.34],
                    [-5.73355, 52.91713],
                    [-5.74239, 52.7798],
                    [-5.78172, 52.16867],
                    [-5.9, 51.25],
                    [-6.01663, 50.99397],
                    [-5.8714, 50.4096],
                    [-5.78365, 49.9978],
                    [-5.75476, 49.86225],
                    [-5.74044, 49.79502],
                    [-5.56624, 48.97757],
                    [-5.5, 48.91667],
                    [-5.58333, 48.16667],
                    [-5.33333, 47.75],
                    [-5, 47.75],
                    [-4.83333, 47.41667],
                    [-4.16667, 47.41667],
                    [-3.75, 47.16667],
                    [-3.66667, 46.91667],
                    [-3, 46.91667],
                    [-1.55, 47.21],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阇槃-昆仑岛",
                type: "sea",
                id: "sea_city_dupan_city_kunlundao_1793853886157",
                startConnection: "city_dupan",
                endConnection: "city_kunlundao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [109.11, 13.93],
                    [109.75, 14],
                    [109.75, 12],
                    [109.58333, 11.83333],
                    [109.58333, 11.33333],
                    [109.25, 11],
                    [109.25, 10.16667],
                    [108.5, 10.08333],
                    [108.41667, 10.33333],
                    [108.16667, 10.41667],
                    [107.16667, 9.91667],
                    [106.91667, 9.5],
                    [106.61, 8.69],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阇槃-芽庄",
                type: "sea",
                id: "sea_city_dupan_city_nhatrang_20261117",
                startConnection: "city_dupan",
                endConnection: "city_nhatrang"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [109.11, 13.93],
                    [109.75, 14],
                    [109.75, 12],
                    [109.19, 12.24],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "迪拉基乌姆-布林迪西",
                type: "sea",
                id: "sea_city_dyrrachium_city_brundisium_1794629460774",
                startConnection: "city_dyrrachium",
                endConnection: "city_brundisium"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [19.46, 41.32],
                    [18.75, 41],
                    [17.94, 40.63],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "迪拉基乌姆-拉古萨",
                type: "sea",
                id: "sea_city_dyrrachium_city_ragusa_1794826077250",
                startConnection: "city_dyrrachium",
                endConnection: "city_ragusa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [19.46, 41.32],
                    [18.66667, 41.58333],
                    [18.16667, 42.08333],
                    [18.09, 42.65],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "江户城-骏府",
                type: "sea",
                id: "sea_city_edo_city_junfucheng_1788229823105",
                startConnection: "city_edo",
                endConnection: "city_junfucheng",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.8007, 35.75],
                    [139.84566, 35.49757],
                    [139.68567, 35.3661],
                    [139.79279, 35.23889],
                    [139.63623, 35.0165],
                    [139.3, 35],
                    [139.19128, 34.6558],
                    [138.86718, 34.45606],
                    [138.38, 34.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "江户城-串本",
                type: "sea",
                id: "sea_city_edo_city_kushimoto_20261114",
                startConnection: "city_edo",
                endConnection: "city_kushimoto"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.8007, 35.75],
                    [139.84566, 35.49757],
                    [139.68567, 35.3661],
                    [139.79279, 35.23889],
                    [139.63623, 35.0165],
                    [139.3, 35],
                    [139.19128, 34.6558],
                    [138.86718, 34.45606],
                    [138.28766, 34.51335],
                    [135.88989, 33.32823],
                    [135.78, 33.47],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "江户城-下田",
                type: "sea",
                id: "sea_city_edo_city_shimoda_1793853603775",
                startConnection: "city_edo",
                endConnection: "city_shimoda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.8007, 35.75],
                    [139.84566, 35.49757],
                    [139.68567, 35.3661],
                    [139.79279, 35.23889],
                    [139.63623, 35.0165],
                    [138.95, 34.68],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "江户城-鸟羽",
                type: "sea",
                id: "sea_city_edo_city_toba_20261114",
                startConnection: "city_edo",
                endConnection: "city_toba"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.8007, 35.75],
                    [139.84566, 35.49757],
                    [139.68567, 35.3661],
                    [139.79279, 35.23889],
                    [139.63623, 35.0165],
                    [139.3, 35],
                    [139.19128, 34.6558],
                    [138.86718, 34.45606],
                    [138.28766, 34.51335],
                    [137.60651, 34.61513],
                    [136.84, 34.48],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "埃尔米纳-罗安达",
                type: "sea",
                id: "sea_city_elmina_city_luanda_20261102",
                startConnection: "city_elmina",
                endConnection: "city_luanda",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-1.35, 5.08],
                    [-1.16667, 4.75],
                    [-0.33333, 4.91667],
                    [0, 5.25],
                    [0.33333, 5.25],
                    [0.5, 5.41667],
                    [1.16667, 5.41667],
                    [1.83333, 5.91667],
                    [2.33333, 5.91667],
                    [2.51587, 6.07501],
                    [3.83333, 6.08333],
                    [4.58333, 5.5],
                    [4.91667, 4.83333],
                    [4.91667, 4.5],
                    [5.5, 3.91667],
                    [6.83333, 3.91667],
                    [7, 4.08333],
                    [8, 4.08333],
                    [8, 2.91667],
                    [9, 2.91667],
                    [9.16667, 3.08333],
                    [9.25, 3],
                    [9.25, 2.33333],
                    [8.75, 1.33333],
                    [8.75, 0],
                    [8.25, -0.16667],
                    [8.25, -1.16667],
                    [9.08333, -2.66667],
                    [11.25, -4.83333],
                    [11.58333, -5.5],
                    [11.75, -6.5],
                    [12.25, -7.16667],
                    [12.41667, -7.83333],
                    [12.75, -8.33333],
                    [13.2344, -8.8383],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "法马古斯塔-安提俄基亚",
                type: "sea",
                id: "sea_city_famagusta_city_antiejiya_1793845173983",
                startConnection: "city_famagusta",
                endConnection: "city_antiejiya"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.94, 35.12],
                    [34.2, 35.2],
                    [34.81852, 35.48864],
                    [34.86385, 35.5098],
                    [35.06334, 35.60289],
                    [35.7, 35.9],
                    [36.16, 36.2],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "法马古斯塔-拉塔基亚",
                type: "sea",
                id: "sea_city_famagusta_city_latajiya_1794826077243",
                startConnection: "city_famagusta",
                endConnection: "city_latajiya",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.94, 35.12],
                    [34.41667, 35],
                    [34.91667, 35.33333],
                    [35.79, 35.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "法马古斯塔-马拉托斯",
                type: "sea",
                id: "sea_city_famagusta_city_marathus_1794826077247",
                startConnection: "city_famagusta",
                endConnection: "city_marathus",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.94, 35.12],
                    [34.6809, 34.7191],
                    [34.9808, 34.78634],
                    [35.2934, 34.85642],
                    [35.9, 34.84],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "法马古斯塔-推罗",
                type: "sea",
                id: "sea_city_famagusta_city_tuile_1794826077274",
                startConnection: "city_famagusta",
                endConnection: "city_tuile",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.94, 35.12],
                    [34.6809, 34.7191],
                    [34.88963, 34.51037],
                    [35.0516, 34.3484],
                    [35.07408, 34.20933],
                    [35.09018, 34.10974],
                    [35.11553, 33.9496],
                    [35.1962, 33.2709],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "菲利普王城-瓦尔迪维亚",
                type: "sea",
                id: "sea_city_felipe_city_valdivia_1793854643754",
                startConnection: "city_felipe",
                endConnection: "city_valdivia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-70.92, -53.64],
                    [-71.04858, -54.01422],
                    [-72.15546, -53.69508],
                    [-72.37244, -53.55336],
                    [-72.58667, -53.5501],
                    [-73.26233, -53.25207],
                    [-73.4436, -53.09072],
                    [-74.70154, -52.65973],
                    [-75.10148, -52.58762],
                    [-75.25, -52.83333],
                    [-75.58333, -52.66667],
                    [-75.58333, -52],
                    [-75.91667, -51.83333],
                    [-75.91667, -51],
                    [-76.08333, -50.83333],
                    [-76.08333, -49.66667],
                    [-76.25, -49.5],
                    [-76.25, -48.33333],
                    [-76.08333, -48.16667],
                    [-76.08333, -47.66667],
                    [-75.91667, -47.5],
                    [-76.08333, -47.16667],
                    [-76.08333, -46.16667],
                    [-75.41667, -45.33333],
                    [-75.75, -45.16667],
                    [-75.75, -44.33333],
                    [-75.25, -44.16667],
                    [-75.41667, -43.83333],
                    [-75.41667, -43.16667],
                    [-74.91667, -43],
                    [-74.91667, -42.66667],
                    [-74.75, -42.5],
                    [-74.75, -41.83333],
                    [-74.41667, -41.16667],
                    [-74.25, -39.5],
                    [-73.25, -39.81],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "府内-冈丰城",
                type: "sea",
                id: "sea_city_funei_city_okafu_20261117",
                startConnection: "city_funei",
                endConnection: "city_okafu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131.61, 33.24],
                    [131.99468, 33.41758],
                    [132.16278, 32.82421],
                    [132.5116, 32.56302],
                    [133.13393, 32.61817],
                    [133.6377, 33.23639],
                    [133.5756, 33.5972],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "府内-鹿儿岛城",
                type: "sea",
                id: "sea_city_funei_city_satsuma_1793609800026",
                startConnection: "city_funei",
                endConnection: "city_satsuma",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131.61, 33.24],
                    [131.99468, 33.41758],
                    [132.16278, 32.82421],
                    [131.75903, 32.18259],
                    [131.50085, 31.37474],
                    [130.9, 31],
                    [130.61714, 30.92991],
                    [130.60547, 31.10939],
                    [130.1001, 31.18461],
                    [129.982, 31.49192],
                    [130.5583, 31.6003],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "府内-松山",
                type: "sea",
                id: "sea_city_funei_city_songshan_1788088416168",
                startConnection: "city_funei",
                endConnection: "city_songshan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131.61, 33.24],
                    [131.99468, 33.41758],
                    [132.7505, 33.8185],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "冶城-艋舺",
                type: "sea",
                id: "sea_city_fuzhou_city_mengjia_20261117",
                startConnection: "city_fuzhou",
                endConnection: "city_mengjia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.3, 26.07],
                    [119.85947, 26.0284],
                    [120, 25.7],
                    [121.27533, 25.24394],
                    [121.5, 25.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "冶城-牡丹社",
                type: "sea",
                id: "sea_city_fuzhou_city_mudan_1793164989488",
                startConnection: "city_fuzhou",
                endConnection: "city_mudan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.3, 26.07],
                    [119.85947, 26.0284],
                    [120, 25.7],
                    [120, 24.80949],
                    [120, 23.91253],
                    [119.87732, 23.01402],
                    [120.14099, 22.70211],
                    [120.28931, 22.33685],
                    [120.8333, 22.2],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "冶城-临海",
                type: "sea",
                id: "sea_city_fuzhou_city_taizhou_zj_1793609800016",
                startConnection: "city_fuzhou",
                endConnection: "city_taizhou_zj",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.3, 26.07],
                    [120.25, 25.83333],
                    [120.5, 26.08333],
                    [120.91667, 26.16667],
                    [121.08333, 27.0],
                    [121.41667, 27.16667],
                    [121.58333, 27.33333],
                    [121.58333, 27.66667],
                    [122.25, 28.16667],
                    [121.56, 28.665],
                    [121.42, 28.69],
                    [121.29, 28.715],
                    [121.2, 28.79],
                    [121.113, 28.841],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "格但斯克-吕贝克",
                type: "sea",
                id: "sea_city_gdansk_city_lubeck_1794826077365",
                startConnection: "city_gdansk",
                endConnection: "city_lubeck",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.64, 54.35],
                    [19.16667, 54.91667],
                    [19, 55.25],
                    [16.66667, 55.25],
                    [16.5, 55.08333],
                    [16, 55.08333],
                    [15.75, 54.83333],
                    [15.32442, 54.52058],
                    [15.03342, 54.92793],
                    [14.49718, 54.96203],
                    [13.9, 55],
                    [13.52214, 54.88886],
                    [12.86107, 54.6949],
                    [12.2, 54.5],
                    [11.66199, 54.43491],
                    [10.69, 53.87],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "格但斯克-塔林",
                type: "sea",
                id: "sea_city_gdansk_city_talin_1794826077398",
                startConnection: "city_gdansk",
                endConnection: "city_talin",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.64, 54.35],
                    [19.16667, 54.91667],
                    [19.5, 55.41667],
                    [20, 55.41667],
                    [20.33333, 55.75],
                    [20.31196, 55.76764],
                    [20.32616, 56.46855],
                    [20.34353, 57.30853],
                    [20.6, 58.2],
                    [22.6, 59.5],
                    [24.01142, 59.70163],
                    [24.75, 59.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "格但斯克-维斯比",
                type: "sea",
                id: "sea_city_gdansk_city_weishibi_1793004982465",
                startConnection: "city_gdansk",
                endConnection: "city_weishibi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.64, 54.35],
                    [19.10523, 54.48919],
                    [19, 55],
                    [18.59543, 55.77274],
                    [18.54802, 55.85921],
                    [18.11853, 56.64503],
                    [17.7037, 57.39903],
                    [18.29, 57.64],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哥本哈根-哥德堡",
                type: "sea",
                id: "sea_city_gebenhagen_city_gothenburg_1794826077269",
                startConnection: "city_gebenhagen",
                endConnection: "city_gothenburg",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.57, 55.68],
                    [12.75, 55.9],
                    [12.62973, 56.06389],
                    [12.40912, 56.33738],
                    [11.98857, 56.90525],
                    [11.4, 57.7],
                    [11.97, 57.7],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哥本哈根-海瑟比",
                type: "sea",
                id: "sea_city_gebenhagen_city_hedeby_20261117",
                startConnection: "city_gebenhagen",
                endConnection: "city_hedeby"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.57, 55.68],
                    [12.65064, 54.92473],
                    [12.2, 54.5],
                    [11.66199, 54.43491],
                    [11.14295, 54.5945],
                    [9.565, 54.487],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哥本哈根-吕贝克",
                type: "sea",
                id: "sea_city_gebenhagen_city_lubeck_20261117",
                startConnection: "city_gebenhagen",
                endConnection: "city_lubeck"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.57, 55.68],
                    [12.65064, 54.92473],
                    [12.2, 54.5],
                    [11.66199, 54.43491],
                    [10.69, 53.87],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哥本哈根-罗斯托克",
                type: "sea",
                id: "sea_city_gebenhagen_city_rostock_1788229509809",
                startConnection: "city_gebenhagen",
                endConnection: "city_rostock",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.57, 55.68],
                    [12.65064, 54.92473],
                    [12.13, 54.09],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哥本哈根-什切青",
                type: "sea",
                id: "sea_city_gebenhagen_city_shiqieqing_20261117",
                startConnection: "city_gebenhagen",
                endConnection: "city_shiqieqing"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.57, 55.68],
                    [12.68255, 55.30558],
                    [12.97485, 55.2581],
                    [13.22981, 55.25281],
                    [13.83608, 55.24022],
                    [13.9, 55],
                    [14.18155, 54.66213],
                    [14.4, 54.4],
                    [14.55, 53.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "根城-白老",
                type: "sea",
                id: "sea_city_genjo_city_bailao_1788229843402",
                startConnection: "city_genjo",
                endConnection: "city_bailao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [141.4644, 40.5047],
                    [141.75, 41.16667],
                    [141.75, 41.83333],
                    [141.58333, 42],
                    [141.36, 42.55],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "热那亚-罗马",
                type: "sea",
                id: "sea_city_genoa_city_luoma_1793609800019",
                startConnection: "city_genoa",
                endConnection: "city_luoma",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [8.94, 44.4],
                    [9.1674, 43.9909],
                    [9.49526, 43.13287],
                    [9.61827, 42.81096],
                    [9.8437, 42.221],
                    [10.01858, 42.11333],
                    [10.26523, 41.96147],
                    [10.60129, 41.75455],
                    [10.65432, 41.7219],
                    [10.83087, 41.6132],
                    [11.0842, 41.45723],
                    [12.49, 41.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "金海-顺天",
                type: "sea",
                id: "sea_city_gimhae_city_suncheon_k_1794826077214",
                startConnection: "city_gimhae",
                endConnection: "city_suncheon_k",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.88, 35.23],
                    [128.91632, 34.76192],
                    [128.16925, 34.40691],
                    [127.82044, 34.71001],
                    [127.4991, 34.9652],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "金海-金石馆",
                type: "sea",
                id: "sea_city_gimhae_city_tsushima_1788088410176",
                startConnection: "city_gimhae",
                endConnection: "city_tsushima",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.88, 35.23],
                    [128.91632, 34.76192],
                    [129.2892, 34.2031],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "古今岛-石臼岛",
                type: "sea",
                id: "sea_city_gogeumdo_city_shijiudao_1794826077176",
                startConnection: "city_gogeumdo",
                endConnection: "city_shijiudao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.85, 34.42],
                    [126.64315, 33.73542],
                    [125.57373, 34.15273],
                    [123.27354, 34.39385],
                    [122.81468, 34.43924],
                    [121.67104, 34.57685],
                    [119.78668, 35.19065],
                    [119.55, 35.42],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "古今岛-沓氏",
                type: "sea",
                id: "sea_city_gogeumdo_city_tashi_1794826077177",
                startConnection: "city_gogeumdo",
                endConnection: "city_tashi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.85, 34.42],
                    [126.64315, 33.73542],
                    [125.57373, 34.15273],
                    [123.25249, 35.16549],
                    [122.78393, 35.31884],
                    [122.72342, 36.84163],
                    [122.76398, 37.47704],
                    [122.1825, 37.8155],
                    [120.8861, 38.6268],
                    [120.9411, 39.5054],
                    [121.65, 39.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "古今岛-星主厅",
                type: "sea",
                id: "sea_city_gogeumdo_city_xingzhuting_20261117",
                startConnection: "city_gogeumdo",
                endConnection: "city_xingzhuting"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.85, 34.42],
                    [126.64315, 33.73542],
                    [126.5215, 33.5131],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哥德堡-里伯",
                type: "sea",
                id: "sea_city_gothenburg_city_ribe_1794826077313",
                startConnection: "city_gothenburg",
                endConnection: "city_ribe",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [11.97, 57.7],
                    [10.7333, 57.8],
                    [9.97367, 57.86106],
                    [9.91611, 57.86569],
                    [9.75477, 57.87865],
                    [8.01733, 57.3946],
                    [7.5683, 57.2695],
                    [7.58333, 57],
                    [7.58333, 55.33333],
                    [7.75, 55.16667],
                    [8.76, 55.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "五岛-鹿儿岛城",
                type: "sea",
                id: "sea_city_goto_city_satsuma_20261117",
                startConnection: "city_goto",
                endConnection: "city_satsuma"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.841, 32.6955],
                    [129.35303, 32.50976],
                    [129.74304, 32.46111],
                    [130.08637, 31.8449],
                    [129.982, 31.49192],
                    [130.5583, 31.6003],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "五岛-星主厅",
                type: "sea",
                id: "sea_city_goto_city_xingzhuting_20261117",
                startConnection: "city_goto",
                endConnection: "city_xingzhuting"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.841, 32.6955],
                    [128.0145, 33.05486],
                    [127.63316, 32.92518],
                    [127.10358, 33.55513],
                    [126.64315, 33.73542],
                    [126.5215, 33.5131],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瓜纳巴拉-布宜诺斯艾利斯",
                type: "sea",
                id: "sea_city_guanabara_city_buenosaires_1793854599236",
                startConnection: "city_guanabara",
                endConnection: "city_buenosaires"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-43.2, -22.9],
                    [-43.66667, -23.41667],
                    [-43.83333, -23.58333],
                    [-44.66667, -23.75],
                    [-45, -24.25],
                    [-45.33333, -24.25],
                    [-45.5, -24.41667],
                    [-46.33333, -24.41667],
                    [-46.83333, -24.91667],
                    [-47.33333, -25.08333],
                    [-48.08333, -26],
                    [-48.28903, -26.18132],
                    [-47.9, -27.8],
                    [-49.5, -30.5],
                    [-49.574, -32.00543],
                    [-49.91262, -32.28269],
                    [-51.3026, -33.4208],
                    [-54.6, -35.25],
                    [-56.5, -35.1],
                    [-58.38, -34.6],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瓜纳巴拉-圣胡利安港",
                type: "sea",
                id: "sea_city_guanabara_city_sanjulian_1794826077487",
                startConnection: "city_guanabara",
                endConnection: "city_sanjulian",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-43.2, -22.9],
                    [-43.66667, -23.41667],
                    [-43.83333, -23.58333],
                    [-44.66667, -23.75],
                    [-45, -24.25],
                    [-45.33333, -24.25],
                    [-45.5, -24.41667],
                    [-46.33333, -24.41667],
                    [-46.83333, -24.91667],
                    [-47.33333, -25.08333],
                    [-48.08333, -26],
                    [-48.08333, -26.66667],
                    [-47.91667, -26.83333],
                    [-48.08333, -28.16667],
                    [-48.41667, -28.83333],
                    [-49.58333, -29.83333],
                    [-50.41667, -31.5],
                    [-50.66667, -31.58333],
                    [-51.16667, -32.08333],
                    [-51.33333, -32.08333],
                    [-52.08333, -32.83333],
                    [-52.08333, -33.16667],
                    [-53.41667, -34.5],
                    [-53.41667, -34.66667],
                    [-54, -35.08333],
                    [-54.33333, -35.25],
                    [-56.75, -35.33333],
                    [-56.75, -35.66667],
                    [-56.41667, -35.83333],
                    [-56.41667, -37.33333],
                    [-56.75, -37.66667],
                    [-56.75, -37.83333],
                    [-57.25, -38.16667],
                    [-57.33333, -38.58333],
                    [-58, -38.75],
                    [-58.16667, -38.91667],
                    [-58.66667, -38.91667],
                    [-58.83333, -39.08333],
                    [-59.5, -39.08333],
                    [-59.66667, -39.25],
                    [-61.16667, -39.25],
                    [-61.75, -39.66667],
                    [-61.75, -40.83333],
                    [-62, -41.25],
                    [-62.33333, -41.25],
                    [-62.5, -41.41667],
                    [-63.5, -41.58333],
                    [-63.25, -41.83333],
                    [-63.25, -43],
                    [-63.66667, -43.25],
                    [-64, -43.25],
                    [-64.91667, -43.83333],
                    [-64.91667, -44.83333],
                    [-65.08333, -45],
                    [-65.16667, -45.41667],
                    [-66, -45.41667],
                    [-66.16667, -45.58333],
                    [-66.66667, -45.58333],
                    [-67.08333, -46],
                    [-66.33333, -46.58333],
                    [-65.41667, -46.66667],
                    [-65.41667, -48.16667],
                    [-65.83333, -48.58333],
                    [-67.16667, -49.25],
                    [-67.72, -49.31],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瓜纳巴拉-乌巴图巴",
                type: "sea",
                id: "sea_city_guanabara_city_ubatuba_1794826077259",
                startConnection: "city_guanabara",
                endConnection: "city_ubatuba",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-43.2, -22.9],
                    [-43.66667, -23.41667],
                    [-43.83333, -23.58333],
                    [-44.66667, -23.75],
                    [-45.07, -23.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瓜亚基尔-巴拿马",
                type: "sea",
                id: "sea_city_guayaquil_city_banama_1793854770013",
                startConnection: "city_guayaquil",
                endConnection: "city_banama"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-79.89, -2.19],
                    [-80.00931, -2.36002],
                    [-80.11093, -2.63442],
                    [-80.47485, -2.98144],
                    [-81.25, -3],
                    [-81.58333, -2.5],
                    [-81.58333, -1.83333],
                    [-81.41667, -1.66667],
                    [-81.58333, -1.5],
                    [-81.58333, -0.83333],
                    [-81.41667, -0.5],
                    [-80.91667, -0.16667],
                    [-80.91667, 0.16667],
                    [-80.58333, 0.5],
                    [-80.58333, 1.16667],
                    [-80, 1.58333],
                    [-79.66667, 1.58333],
                    [-79.58333, 2],
                    [-79.25, 2.33333],
                    [-79.08333, 3],
                    [-78.83333, 3.08333],
                    [-78.66667, 3.41667],
                    [-78.33333, 3.41667],
                    [-78.08333, 3.66667],
                    [-78.08333, 4.66667],
                    [-77.91667, 4.83333],
                    [-78.08333, 5.16667],
                    [-78.08333, 6],
                    [-77.91667, 6.16667],
                    [-78.58333, 7],
                    [-78.91667, 7.83333],
                    [-79.5, 7.91667],
                    [-79.4858, 9.0056],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "平良-首里",
                type: "sea",
                id: "sea_city_gugudao_city_shuri_1788088593522",
                startConnection: "city_gugudao",
                endConnection: "city_shuri",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [125.281, 24.805],
                    [125.18921, 25.02588],
                    [127.37571, 25.98507],
                    [127.72, 26.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "古里-马林迪",
                type: "sea",
                id: "sea_city_guli_city_malindi_1793865726446",
                startConnection: "city_guli",
                endConnection: "city_malindi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [75.78, 11.25],
                    [75.08333, 11.33333],
                    [74.41667, 12.16667],
                    [74.77844, 12.81716],
                    [74.13352, 12.77336],
                    [75.3, 9.7],
                    [70, 10],
                    [65.12677, 10.03577],
                    [65.0002, 10.0367],
                    [64.69686, 10.03447],
                    [64.30325, 10.03158],
                    [62.0601, 10.5802],
                    [60.82573, 10.86698],
                    [59.894, 11.08346],
                    [55.0415, 12.74752],
                    [54.91667, 12.33333],
                    [54.66667, 12.08333],
                    [53.66667, 11.91667],
                    [53.5, 11.75],
                    [51.83333, 11.75],
                    [51.66667, 11.91667],
                    [51.58333, 11.83333],
                    [51.75, 10.16667],
                    [51.25, 10],
                    [51.25, 9.16667],
                    [50.91667, 8.83333],
                    [50.58333, 8],
                    [50.08333, 7.5],
                    [50.08333, 7.16667],
                    [49.75, 6.83333],
                    [49.25, 5.5],
                    [48.41667, 4.5],
                    [48.08333, 3.83333],
                    [46.16667, 1.91667],
                    [44.83333, 1.25],
                    [42.58333, -1],
                    [42.58333, -1.16667],
                    [42.08333, -1.66667],
                    [42.08333, -1.83333],
                    [41.33333, -2.58333],
                    [41.16667, -2.58333],
                    [41, -2.91667],
                    [40.58333, -3],
                    [40.1169, -3.2192],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "古里-索姆纳特",
                type: "sea",
                id: "sea_city_guli_city_suomunate_1793608167941",
                startConnection: "city_guli",
                endConnection: "city_suomunate",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [75.78, 11.25],
                    [75.08333, 11.33333],
                    [74.41667, 12.16667],
                    [73.91667, 14.16667],
                    [73.58333, 14.5],
                    [73.25, 15.33333],
                    [72.91667, 15.66667],
                    [72.91667, 16.16667],
                    [72.75, 16.33333],
                    [72.75, 17.16667],
                    [72.41667, 17.83333],
                    [72.41667, 18.33333],
                    [72.25, 18.5],
                    [72.4, 19],
                    [72.37793, 20.06625],
                    [70.86456, 20.17714],
                    [70.4014, 20.8878],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "果阿-索姆纳特",
                type: "sea",
                id: "sea_city_guoa_city_suomunate_1793854099322",
                startConnection: "city_guoa",
                endConnection: "city_suomunate"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [73.9117, 15.5023],
                    [73.25, 15.33333],
                    [72.91667, 15.66667],
                    [72.91667, 16.16667],
                    [72.75, 16.33333],
                    [72.75, 17.16667],
                    [72.41667, 17.83333],
                    [72.41667, 18.33333],
                    [72.25, 18.5],
                    [72.4, 19],
                    [72.37793, 20.06625],
                    [70.86456, 20.17715],
                    [70.4014, 20.8878],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "果阿-苏拉特",
                type: "sea",
                id: "sea_city_guoa_city_surat_1794826077391",
                startConnection: "city_guoa",
                endConnection: "city_surat",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [73.9117, 15.5023],
                    [73.25, 15.33333],
                    [72.91667, 15.66667],
                    [72.91667, 16.16667],
                    [72.75, 16.33333],
                    [72.75, 17.16667],
                    [72.41667, 17.83333],
                    [72.41667, 18.33333],
                    [72.25, 18.5],
                    [72.25, 19.33333],
                    [72.08333, 19.5],
                    [72.08333, 20.33333],
                    [72.25, 20.5],
                    [72.16667, 20.75],
                    [72.8311, 21.1702],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瀑池-鸣梁",
                type: "sea",
                id: "sea_city_haeju_city_jindo_1793857296921",
                startConnection: "city_haeju",
                endConnection: "city_jindo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [125.71, 38.03],
                    [125.87585, 36.49639],
                    [125.81543, 36.08906],
                    [125.77423, 35.75097],
                    [125.57373, 34.15273],
                    [126.263, 34.487],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瀑池-皮岛",
                type: "sea",
                id: "sea_city_haeju_city_pidao_1793857324205",
                startConnection: "city_haeju",
                endConnection: "city_pidao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [125.71, 38.03],
                    [125.55, 37.66],
                    [125.25, 37.52],
                    [124.75, 37.52],
                    [124.33333, 37.41667],
                    [124.08333, 37.66667],
                    [124.08333, 38.5],
                    [124.25, 38.66667],
                    [124.08333, 39.33333],
                    [124.6611, 39.5539],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瀑池-泗沘",
                type: "sea",
                id: "sea_city_haeju_city_sabi_20261024",
                startConnection: "city_haeju",
                endConnection: "city_sabi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [125.71, 38.03],
                    [125.87585, 36.49639],
                    [126.47186, 36.018],
                    [126.94977, 36.25535],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海牙-伊普斯维奇",
                type: "sea",
                id: "sea_city_hague_city_ipswich_1794826077266",
                startConnection: "city_hague",
                endConnection: "city_ipswich",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [4.3, 52.07],
                    [3.34829, 52.00999],
                    [3.04436, 52.01549],
                    [2.93236, 52.01752],
                    [2.79137, 52.02007],
                    [1.76168, 52.03871],
                    [1.16, 52.06],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海牙-伦敦",
                type: "sea",
                id: "sea_city_hague_city_lundun_20261114",
                startConnection: "city_hague",
                endConnection: "city_lundun"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [4.3, 52.07],
                    [3.35483, 51.94548],
                    [2.9, 51.9],
                    [1.80698, 51.70127],
                    [1.53987, 51.6527],
                    [1.25, 51.6],
                    [0.8262, 51.5038],
                    [0.5034, 51.4996],
                    [0.4499, 51.479],
                    [0.4265, 51.4482],
                    [0.3441, 51.45],
                    [0.3126, 51.4722],
                    [0.2137, 51.4867],
                    [-0.12, 51.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海牙-里伯",
                type: "sea",
                id: "sea_city_hague_city_ribe_1794826077353",
                startConnection: "city_hague",
                endConnection: "city_ribe",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [4.3, 52.07],
                    [4.08333, 52.83333],
                    [4.08333, 53.33333],
                    [4.66667, 53.91667],
                    [5.66667, 53.91667],
                    [5.83333, 54.08333],
                    [6.33333, 54.08333],
                    [6.5, 54.25],
                    [7.41667, 54.33333],
                    [7.41667, 54.66667],
                    [7.75, 54.83333],
                    [7.75, 55.16667],
                    [8.76, 55.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海康-番禺",
                type: "sea",
                id: "sea_city_haikang_city_panyu_20261024",
                startConnection: "city_haikang",
                endConnection: "city_panyu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [110.08, 20.91],
                    [110.91667, 20.83333],
                    [111.16667, 21.08333],
                    [111.66667, 21.08333],
                    [111.83333, 21.25],
                    [113.16667, 21.25],
                    [113.5, 21.58333],
                    [114.1, 21.7],
                    [113.85544, 22.03473],
                    [113.69339, 22.23826],
                    [113.75341, 22.47214],
                    [113.68515, 22.70399],
                    [113.26, 23.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海阳-澳门",
                type: "sea",
                id: "sea_city_haiyang_city_aomen_1793853829333",
                startConnection: "city_haiyang",
                endConnection: "city_aomen"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [116.6394, 23.6697],
                    [117.16667, 23.08333],
                    [116.83333, 22.58333],
                    [116.5, 22.58333],
                    [115.83333, 22.25],
                    [115, 22.25],
                    [114.5, 21.58333],
                    [114.1, 21.7],
                    [113.85544, 22.03473],
                    [113.5438, 22.1975],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海阳-牡丹社",
                type: "sea",
                id: "sea_city_haiyang_city_mudan_1794826077352",
                startConnection: "city_haiyang",
                endConnection: "city_mudan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [116.6394, 23.6697],
                    [117, 23],
                    [118.03049, 22.69152],
                    [120, 22.1],
                    [120.8333, 22.2],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海阳-番禺",
                type: "sea",
                id: "sea_city_haiyang_city_panyu_1794826077320",
                startConnection: "city_haiyang",
                endConnection: "city_panyu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [116.6394, 23.6697],
                    [117.16667, 23.08333],
                    [116.83333, 22.58333],
                    [116.5, 22.58333],
                    [115.83333, 22.25],
                    [115, 22.25],
                    [114.5, 21.58333],
                    [114.1, 21.7],
                    [113.85544, 22.03473],
                    [113.69339, 22.23826],
                    [113.75341, 22.47214],
                    [113.68515, 22.70399],
                    [113.26, 23.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海阳-平海卫",
                type: "sea",
                id: "sea_city_haiyang_city_pinghaiwei_1794826077310",
                startConnection: "city_haiyang",
                endConnection: "city_pinghaiwei",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [116.6394, 23.6697],
                    [117.16667, 23.08333],
                    [118, 23.41667],
                    [118.5, 24.08333],
                    [119, 24.25],
                    [119.16667, 24.58333],
                    [119.34, 25.23],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哈利卡纳苏斯-克拉佐美奈",
                type: "sea",
                id: "sea_city_halikanasu_city_kelazuomeinai_20261024",
                startConnection: "city_halikanasu",
                endConnection: "city_kelazuomeinai",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.43, 37.03],
                    [26.93833, 37.24336],
                    [26.54165, 37.6889],
                    [26.77, 38.36],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哈利卡纳苏斯-干地亚要塞",
                type: "sea",
                id: "sea_city_halikanasu_city_knossos_20261117",
                startConnection: "city_halikanasu",
                endConnection: "city_knossos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.43, 37.03],
                    [27.345, 36.70099],
                    [27.40567, 36.63869],
                    [27.40186, 36.52023],
                    [27.0304, 36.49851],
                    [27.2, 36.2],
                    [26.91887, 36.10161],
                    [26.80425, 36.06149],
                    [25.82673, 35.71936],
                    [25.13, 35.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哈利卡纳苏斯-法塞利斯",
                type: "sea",
                id: "sea_city_halikanasu_city_phaselis_1794826077303",
                startConnection: "city_halikanasu",
                endConnection: "city_phaselis",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.43, 37.03],
                    [27.345, 36.70099],
                    [27.40567, 36.63869],
                    [27.87166, 36.48859],
                    [28.0085, 36.494],
                    [28.24057, 36.47869],
                    [29.63556, 35.85965],
                    [30, 36],
                    [30.48431, 36.18444],
                    [30.63986, 36.3576],
                    [30.55, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "汉堡-卑尔根",
                type: "sea",
                id: "sea_city_hamburg_city_beiergen_1793625339140",
                startConnection: "city_hamburg",
                endConnection: "city_beiergen",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [9.99, 53.55],
                    [9.63292, 53.58365],
                    [9.53558, 53.63315],
                    [9.49619, 53.71004],
                    [9.39653, 53.77583],
                    [9.33627, 53.84015],
                    [9.22735, 53.87705],
                    [9.04194, 53.87432],
                    [8.74529, 53.90983],
                    [8.25, 53.9],
                    [7.14885, 54.28797],
                    [5.79535, 54.76485],
                    [5.24073, 54.96026],
                    [5.36611, 55.4976],
                    [5.43502, 55.79295],
                    [5.6483, 56.70699],
                    [5.95, 58],
                    [4.8, 58.8],
                    [4.58339, 59.30542],
                    [4.2, 60.2],
                    [4.94449, 60.14093],
                    [5.21101, 60.18129],
                    [5.32, 60.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "汉堡-海牙",
                type: "sea",
                id: "sea_city_hamburg_city_hague_20261024",
                startConnection: "city_hamburg",
                endConnection: "city_hague",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [9.99, 53.55],
                    [9.63292, 53.58365],
                    [9.53558, 53.63315],
                    [9.49619, 53.71004],
                    [9.39653, 53.77583],
                    [9.33627, 53.84015],
                    [9.22735, 53.87705],
                    [9.04194, 53.87432],
                    [8.74529, 53.90983],
                    [8.25, 53.9],
                    [6.38405, 53.68551],
                    [4.9, 53.5],
                    [4.30839, 52.51398],
                    [4.3, 52.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿夫勒尔-佩文西",
                type: "sea",
                id: "sea_city_harfleur_city_pevensey_1794826077224",
                startConnection: "city_harfleur",
                endConnection: "city_pevensey",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [0.2, 49.51],
                    [0.29692, 50.37505],
                    [0.28, 50.82],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿夫勒尔-圣瓦莱里",
                type: "sea",
                id: "sea_city_harfleur_city_saint_valery_20261114",
                startConnection: "city_harfleur",
                endConnection: "city_saint_valery"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [0.2, 49.51],
                    [0.1, 49.9],
                    [0.37273, 50.10562],
                    [1.63, 50.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哈瓦那-圣奥古斯丁",
                type: "sea",
                id: "sea_city_havana_city_shengaogusiding_1793637599403",
                startConnection: "city_havana",
                endConnection: "city_shengaogusiding",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-82.38, 23.13],
                    [-82.47828, 23.8344],
                    [-82.06567, 24.07713],
                    [-81.825, 24.2187],
                    [-80.79708, 24.51333],
                    [-80.3533, 24.7537],
                    [-80.0286, 25.1157],
                    [-79.9482, 25.3329],
                    [-79.815, 25.7903],
                    [-79.9386, 25.9805],
                    [-79.9385, 26.0985],
                    [-79.8891, 26.6483],
                    [-79.8904, 26.7929],
                    [-79.9479, 27.1678],
                    [-80.0488, 27.4715],
                    [-80.0986, 27.5819],
                    [-80.2419, 27.9097],
                    [-80.4249, 28.3836],
                    [-80.4347, 28.4248],
                    [-80.4402, 28.4472],
                    [-80.7948, 29.0791],
                    [-81.1137, 29.9152],
                    [-81.313, 29.897],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海瑟比-罗斯托克",
                type: "sea",
                id: "sea_city_hedeby_city_rostock_1794826077241",
                startConnection: "city_hedeby",
                endConnection: "city_rostock",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [9.565, 54.487],
                    [11.14295, 54.5945],
                    [12.13, 54.09],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海瑟比-什切青",
                type: "sea",
                id: "sea_city_hedeby_city_shiqieqing_20261114",
                startConnection: "city_hedeby",
                endConnection: "city_shiqieqing"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [9.565, 54.487],
                    [11.14295, 54.5945],
                    [11.66199, 54.43491],
                    [12.2, 54.5],
                    [12.86107, 54.6949],
                    [13.52214, 54.88886],
                    [13.9, 55],
                    [14.18155, 54.66213],
                    [14.4, 54.4],
                    [14.55, 53.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赫尔松涅斯-潘提卡彭",
                type: "sea",
                id: "sea_city_heersongniesi_city_pantika_1794826077281",
                startConnection: "city_heersongniesi",
                endConnection: "city_pantika",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.49, 44.61],
                    [33.16667, 44.08333],
                    [34.5, 44.08333],
                    [34.83333, 44.41667],
                    [35.33333, 44.41667],
                    [35.83333, 44.75],
                    [36.66667, 44.75],
                    [36.47, 45.36],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赫尔松涅斯-佩林索斯",
                type: "sea",
                id: "sea_city_heersongniesi_city_perinthus_1794826077383",
                startConnection: "city_heersongniesi",
                endConnection: "city_perinthus",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.49, 44.61],
                    [32.91667, 44.66667],
                    [32.27253, 44.12585],
                    [30.11441, 44.09065],
                    [30.01163, 43.80814],
                    [29.59641, 42.5965],
                    [29.13243, 41.24245],
                    [29.09603, 41.18631],
                    [29.05052, 41.15205],
                    [29.07054, 41.11778],
                    [29.04233, 41.05055],
                    [28.995, 41.02789],
                    [28.97771, 40.97157],
                    [28.50154, 40.82216],
                    [27.96, 40.98],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "赫尔松涅斯-瓦尔纳",
                type: "sea",
                id: "sea_city_heersongniesi_city_waerna_1788229217887",
                startConnection: "city_heersongniesi",
                endConnection: "city_waerna",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.49, 44.61],
                    [32.91667, 44.66667],
                    [32.27253, 44.12585],
                    [30.11441, 44.09065],
                    [29.83333, 44.41667],
                    [29.33333, 44.41667],
                    [28.91667, 43.66667],
                    [28.91667, 43.16667],
                    [27.915, 43.214],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "横屿-艋舺",
                type: "sea",
                id: "sea_city_hengyu_city_mengjia_1794826077290",
                startConnection: "city_hengyu",
                endConnection: "city_mengjia",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.7, 26.77],
                    [119.83337, 26.60572],
                    [119.82788, 26.50376],
                    [119.99542, 26.43492],
                    [120.23257, 26.07852],
                    [120, 25.7],
                    [121.27533, 25.24394],
                    [121.5, 25.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "横屿-临海",
                type: "sea",
                id: "sea_city_hengyu_city_taizhou_zj_1793857540862",
                startConnection: "city_hengyu",
                endConnection: "city_taizhou_zj"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.7, 26.77],
                    [119.83337, 26.60572],
                    [119.82788, 26.50376],
                    [119.99542, 26.43492],
                    [120.23257, 26.07852],
                    [120.7875, 26.97676],
                    [120.71365, 27.69326],
                    [121.3, 27.8],
                    [122.23938, 28.5797],
                    [121.56, 28.665],
                    [121.42, 28.69],
                    [121.29, 28.715],
                    [121.2, 28.79],
                    [121.113, 28.841],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海门-番禺",
                type: "sea",
                id: "sea_city_hepu_city_panyu_1794826077348",
                startConnection: "city_hepu",
                endConnection: "city_panyu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [109.207, 21.663],
                    [108.9679, 21.41216],
                    [109.39636, 21.19209],
                    [109.50623, 20.22097],
                    [109.87976, 20.11268],
                    [110.65979, 20.25704],
                    [111.35, 20.4],
                    [111.93294, 20.67651],
                    [112.96741, 21.16597],
                    [113.69339, 22.23826],
                    [113.75341, 22.47214],
                    [113.68515, 22.70399],
                    [113.26, 23.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海门-富安",
                type: "sea",
                id: "sea_city_hepu_city_phuyen_1794826077430",
                startConnection: "city_hepu",
                endConnection: "city_phuyen",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [109.207, 21.663],
                    [108.5, 21.25],
                    [108.58333, 20.83333],
                    [108.83333, 20.58333],
                    [108.83333, 20.41667],
                    [108.08333, 19.66667],
                    [108.08333, 18.5],
                    [108.4606, 18.4135],
                    [108.56568, 17.96511],
                    [107.83333, 17.08333],
                    [108.41667, 16.83333],
                    [108.91667, 16.33333],
                    [109, 15.91667],
                    [109.41667, 15.83333],
                    [109.41667, 14.83333],
                    [109.58333, 14.66667],
                    [109.58333, 14.16667],
                    [109.75, 14],
                    [109.3, 13.09],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海门-珠崖",
                type: "sea",
                id: "sea_city_hepu_city_yazhou_1788088912400",
                startConnection: "city_hepu",
                endConnection: "city_yazhou",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [109.207, 21.663],
                    [108.5, 21.25],
                    [108.58333, 20.83333],
                    [108.83333, 20.58333],
                    [108.83333, 20.41667],
                    [108.08333, 19.66667],
                    [108.08333, 18.5],
                    [108.4606, 18.4135],
                    [108.98987, 18.43269],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "火奴鲁鲁-穆阿",
                type: "sea",
                id: "sea_city_honolulu_city_mua_1793660000011",
                startConnection: "city_honolulu",
                endConnection: "city_mua"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-157.86, 21.31],
                    [-157.67, 21.1667],
                    [-159.12452, 16.52065],
                    [-159.30865, 16.02879],
                    [-161.09647, 11.25314],
                    [-161.5613, 10.01146],
                    [-162.47307, 7.57594],
                    [-163.85003, 3.89777],
                    [-165.30921, -0.00002],
                    [-166.59888, -3.44502],
                    [-168.50379, -8.53344],
                    [-169.00401, -9.86964],
                    [-169.05541, -10.00693],
                    [-169.32009, -10.71397],
                    [-170.66323, -14.17078],
                    [-170.48035, -14.2737],
                    [-170.7, -14.4],
                    [-173.0562, -17.715],
                    [-174, -17.58333],
                    [-173.91667, -18],
                    [-173.58333, -18.16667],
                    [-173.58333, -19],
                    [-173.91667, -19.16667],
                    [-173.91667, -20],
                    [-174.25, -20.33333],
                    [-174.25, -20.66667],
                    [-174.58333, -21],
                    [-175.12, -21.18],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "霍尔木兹-亚丁",
                type: "sea",
                id: "sea_city_hormuz_city_aden_1793854135165",
                startConnection: "city_hormuz",
                endConnection: "city_aden"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [56.45, 27.1],
                    [56.76306, 26.42211],
                    [56.93153, 25.96196],
                    [57.1, 25.5],
                    [57.16667, 25.41667],
                    [56.83333, 25.41667],
                    [56.75, 25.33333],
                    [56.91667, 25],
                    [57.5, 24.41667],
                    [58.5, 24.41667],
                    [58.66667, 24.08333],
                    [59, 24.08333],
                    [59.33333, 23.58333],
                    [60.25, 22.83333],
                    [60.25, 22.16667],
                    [59.75, 21.16667],
                    [59.25, 20.83333],
                    [59.25, 20.16667],
                    [58.83333, 19.75],
                    [58.08333, 19.66667],
                    [58.25, 19.5],
                    [58.25, 18.83333],
                    [58, 18.58333],
                    [57.33333, 18.58333],
                    [56.91667, 18.16667],
                    [56.75, 17.16667],
                    [55.66667, 17.08333],
                    [55.5, 16.75],
                    [55.16667, 16.58333],
                    [54.16667, 16.58333],
                    [54, 16.41667],
                    [53, 16.25],
                    [52.58333, 15.83333],
                    [52.58333, 15.33333],
                    [51.83333, 14.91667],
                    [50.83333, 14.75],
                    [50.33333, 14.41667],
                    [49.83333, 14.41667],
                    [49, 13.75],
                    [48.66667, 13.58333],
                    [48, 13.58333],
                    [47.66667, 13.25],
                    [47.33333, 13.25],
                    [47.16667, 13.08333],
                    [46, 13.08333],
                    [45.66667, 12.75],
                    [45.0187, 12.7855],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "霍尔木兹-巴士拉",
                type: "sea",
                id: "sea_city_hormuz_city_bashila_1793627000001",
                startConnection: "city_hormuz",
                endConnection: "city_bashila",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [56.45, 27.1],
                    [56.54723, 26.51105],
                    [56.34338, 26.44107],
                    [55.34502, 26.13266],
                    [55.06433, 26.15112],
                    [54.39915, 26.19488],
                    [53.3693, 26.5789],
                    [52.36675, 27.08314],
                    [51.4475, 27.5435],
                    [51, 27.41667],
                    [50.58333, 28.33333],
                    [50, 28.91667],
                    [49.75, 29],
                    [49.75, 29.5],
                    [49.5, 29.75],
                    [49.16667, 29.75],
                    [48.75, 29.5],
                    [47.78, 30.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "霍洛-宿务",
                type: "sea",
                id: "sea_city_huoluo_city_cebu_20261117",
                startConnection: "city_huoluo",
                endConnection: "city_cebu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.0008, 6.0531],
                    [119.83333, 6.41667],
                    [120.16667, 6.91667],
                    [120.83333, 6.91667],
                    [120.91667, 7.16667],
                    [121.41667, 7.5],
                    [121.58333, 7.83333],
                    [121.58333, 8.33333],
                    [121.83333, 8.58333],
                    [121.925, 8.75017],
                    [123.32832, 9.01203],
                    [123.36273, 9.35151],
                    [123.60169, 9.552],
                    [123.84064, 10.1595],
                    [123.8854, 10.3157],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "霍洛-帕拉帕格",
                type: "sea",
                id: "sea_city_huoluo_city_palapag_1794826077422",
                startConnection: "city_huoluo",
                endConnection: "city_palapag",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.0008, 6.0531],
                    [119.83333, 6.41667],
                    [120.16667, 6.91667],
                    [120.83333, 6.91667],
                    [120.91667, 7.16667],
                    [121.41667, 7.5],
                    [121.58333, 7.83333],
                    [121.58333, 8.33333],
                    [121.83333, 8.58333],
                    [121.925, 8.75017],
                    [123.32832, 9.01203],
                    [123.8, 9.1],
                    [124.53874, 9.29876],
                    [124.74426, 10.00266],
                    [124.66736, 10.40813],
                    [124.15787, 10.45135],
                    [124.17463, 10.80791],
                    [124.18121, 10.94793],
                    [124.10706, 11.2902],
                    [124.29245, 12.11586],
                    [124.26224, 12.32524],
                    [124.16336, 12.49155],
                    [124.32678, 12.94032],
                    [125, 12.57],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伊卡里亚-希俄斯",
                type: "sea",
                id: "sea_city_ikaria_city_chios_1794822589266",
                startConnection: "city_ikaria",
                endConnection: "city_chios"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.15, 37.6],
                    [26.12677, 38.21014],
                    [26.14, 38.37],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "占卑-马六甲",
                type: "sea",
                id: "sea_city_jambi_city_malacca_20261117",
                startConnection: "city_jambi",
                endConnection: "city_malacca"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [103.61, -1.59],
                    [104.1371, -0.58662],
                    [103.84277, 0.56853],
                    [103.62305, 0.73881],
                    [103.6, 1.1],
                    [102, 2],
                    [102.25, 2.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "占卑-特罗武兰",
                type: "sea",
                id: "sea_city_jambi_city_teluowulan_1794826120708",
                startConnection: "city_jambi",
                endConnection: "city_teluowulan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [103.61, -1.59],
                    [104.1371, -0.58662],
                    [105.06324, -2.16898],
                    [105.68628, -2.34565],
                    [105.90519, -2.89234],
                    [106.1, -3],
                    [106.8, -5.2],
                    [110.1639, -6.3711],
                    [110.88501, -6.2607],
                    [112.65655, -6.78054],
                    [112.37, -7.55],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "詹姆斯敦-哈瓦那",
                type: "sea",
                id: "sea_city_jamestown_city_havana_1793670000001",
                startConnection: "city_jamestown",
                endConnection: "city_havana"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-76.78, 37.21],
                    [-76.44287, 36.93562],
                    [-76.26984, 36.99926],
                    [-76.0085, 36.9585],
                    [-75.9599, 36.9485],
                    [-75.8067, 36.8468],
                    [-75.7447, 36.809],
                    [-75.3372, 36.6311],
                    [-75.0737, 35.8144],
                    [-75.1, 35.6],
                    [-75.37711, 35.08511],
                    [-76.31071, 33.35045],
                    [-76.97004, 32.12539],
                    [-77.02072, 32.03122],
                    [-77.32224, 31.47098],
                    [-77.5634, 31.0229],
                    [-77.65575, 30.79921],
                    [-77.83826, 30.35715],
                    [-78.07096, 29.79353],
                    [-78.43417, 28.98661],
                    [-78.76985, 28.35715],
                    [-78.89969, 28.16392],
                    [-79.3211, 27.4491],
                    [-79.3328, 26.7372],
                    [-79.5356, 26.0942],
                    [-79.815, 25.7903],
                    [-79.9482, 25.3329],
                    [-80.0286, 25.1157],
                    [-80.3533, 24.7537],
                    [-80.79708, 24.51333],
                    [-81.825, 24.2187],
                    [-82.06567, 24.07713],
                    [-82.47828, 23.8344],
                    [-82.38, 23.13],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "詹姆斯敦-圣多明各",
                type: "sea",
                id: "sea_city_jamestown_city_shengduomingge_1793670000002",
                startConnection: "city_jamestown",
                endConnection: "city_shengduomingge"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-76.78, 37.21],
                    [-76.44287, 36.93562],
                    [-76.26984, 36.99926],
                    [-76.0085, 36.9585],
                    [-75.9599, 36.9485],
                    [-75.8067, 36.8468],
                    [-75.7447, 36.809],
                    [-75.3372, 36.6311],
                    [-75.01318, 36.0928],
                    [-74.99447, 36.06171],
                    [-74.84525, 35.81381],
                    [-74.81704, 35.76695],
                    [-74.7806, 35.70642],
                    [-74.77298, 35.69375],
                    [-74.70717, 35.58443],
                    [-74.63378, 35.4625],
                    [-74.38547, 35.04998],
                    [-74.14548, 34.6513],
                    [-73.97401, 34.36643],
                    [-73.84014, 34.14402],
                    [-72.89759, 32.57816],
                    [-72.59746, 32.05921],
                    [-72.30616, 31.50517],
                    [-72.12936, 31.16891],
                    [-71.80212, 30.5465],
                    [-71.61926, 30.19872],
                    [-71.56145, 30.08877],
                    [-71.25282, 29.50177],
                    [-70.68516, 28.4221],
                    [-70.327, 27.7409],
                    [-70.03234, 27.12265],
                    [-69.57137, 26.15543],
                    [-69.4289, 24.8776],
                    [-69.29711, 23.59989],
                    [-69.13304, 22.00925],
                    [-69.00858, 20.80263],
                    [-68.9, 19.75],
                    [-67.95, 18.5],
                    [-68.61511, 17.95261],
                    [-69.23035, 18.32846],
                    [-69.86206, 18.39623],
                    [-69.8868, 18.4715],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加的斯-特尔德",
                type: "sea",
                id: "sea_city_jiadisi_city_telde_1793854408984",
                startConnection: "city_jiadisi",
                endConnection: "city_telde"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-6.28, 36.52],
                    [-6.58333, 36],
                    [-6.58333, 35.83333],
                    [-7.08333, 34.83333],
                    [-7.66667, 34.25],
                    [-9, 33.75],
                    [-9.75, 33],
                    [-9.75, 32.66667],
                    [-10.41667, 31.83333],
                    [-10.41667, 30.16667],
                    [-11.16667, 29.41667],
                    [-11.33333, 29.41667],
                    [-12, 28.75],
                    [-13, 28.58333],
                    [-13.16667, 28.41667],
                    [-13.41667, 28.5],
                    [-13.08333, 28.66667],
                    [-13.16667, 29.91667],
                    [-14, 29.91667],
                    [-14.08333, 29.66667],
                    [-14.58333, 29.16667],
                    [-14.83333, 28.58333],
                    [-15.42, 28],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加勒-纳加帕蒂南",
                type: "sea",
                id: "sea_city_jiale_city_nagapattinam_1794826077369",
                startConnection: "city_jiale",
                endConnection: "city_nagapattinam",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [80.21, 6.05],
                    [79.83333, 5.58333],
                    [81, 5.58333],
                    [81.16667, 5.75],
                    [81.5, 5.75],
                    [82.08333, 6.16667],
                    [82.08333, 6.5],
                    [82.25, 6.66667],
                    [82.25, 7.83333],
                    [81.75, 8.5],
                    [81.75, 9],
                    [80.66667, 10.25],
                    [80.25, 10.33333],
                    [79.84, 10.77],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加沙-拉塔基亚",
                type: "sea",
                id: "sea_city_jiasa_city_latajiya_1793164989523",
                startConnection: "city_jiasa",
                endConnection: "city_latajiya",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [34.4668, 31.5017],
                    [34.08333, 32.16667],
                    [34.41667, 32.83333],
                    [34.41667, 33.16667],
                    [34.91667, 34],
                    [34.91667, 34.33333],
                    [35.41667, 35],
                    [35.79, 35.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加沙-马拉托斯",
                type: "sea",
                id: "sea_city_jiasa_city_marathus_1794826077331",
                startConnection: "city_jiasa",
                endConnection: "city_marathus",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [34.4668, 31.5017],
                    [34.08333, 32.16667],
                    [34.41667, 32.83333],
                    [34.41667, 33.16667],
                    [34.91667, 34],
                    [34.91667, 34.33333],
                    [35.41667, 35],
                    [35.9, 34.84],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "迦太基-卡利亚里",
                type: "sea",
                id: "sea_city_jiataji_city_cagliari_1788228318164",
                startConnection: "city_jiataji",
                endConnection: "city_cagliari",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.32, 36.85],
                    [10.37303, 37.48209],
                    [10.35893, 37.61585],
                    [10.34115, 37.78447],
                    [10.31916, 37.99304],
                    [10.31151, 38.06561],
                    [10.29394, 38.23221],
                    [9.65, 38.9],
                    [9.12, 39.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "迦太基-巴勒莫",
                type: "sea",
                id: "sea_city_jiataji_city_palermo_1793846077370",
                startConnection: "city_jiataji",
                endConnection: "city_palermo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.32, 36.85],
                    [10.37303, 37.48209],
                    [11, 37.5],
                    [11.15172, 37.43849],
                    [11.40294, 37.63931],
                    [11.76629, 37.92976],
                    [12.09994, 38.19647],
                    [12.74354, 38.24357],
                    [13.36, 38.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "迦太基-希波",
                type: "sea",
                id: "sea_city_jiataji_city_xibo_1794826077270",
                startConnection: "city_jiataji",
                endConnection: "city_xibo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.32, 36.85],
                    [10.37303, 37.48209],
                    [7.5, 37.4],
                    [7.76, 36.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吉达-贝雷尼斯",
                type: "sea",
                id: "sea_city_jida_city_beileinisi_1793609500006",
                startConnection: "city_jida",
                endConnection: "city_beileinisi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.19, 21.49],
                    [39.00147, 21.47352],
                    [38.573, 20.80747],
                    [38.00693, 19.98655],
                    [37.58333, 19.66667],
                    [37.75, 21.16667],
                    [37.58333, 21.33333],
                    [37.58333, 21.66667],
                    [37.25, 22],
                    [37.25, 22.5],
                    [36.41667, 23.16667],
                    [36.58333, 23.33333],
                    [36.58333, 24],
                    [36.16667, 24.08333],
                    [36.08333, 24.5],
                    [35.75, 24.66667],
                    [35.48, 23.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吉达-塞拉",
                type: "sea",
                id: "sea_city_jida_city_zeila_1793609500007",
                startConnection: "city_jida",
                endConnection: "city_zeila",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.19, 21.49],
                    [39.00147, 21.47352],
                    [38.573, 20.80747],
                    [41.00098, 17.09879],
                    [42.34131, 14.50914],
                    [42.54106, 13.67609],
                    [43.3, 12.7],
                    [43.74659, 12.40439],
                    [44.97253, 12.71001],
                    [45.5, 12.75],
                    [45.33333, 12.41667],
                    [43.75, 12.16667],
                    [43.91667, 11.5],
                    [43.4731, 11.3533],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吉大港-普里",
                type: "sea",
                id: "sea_city_jidagang_city_puli_1794826077399",
                startConnection: "city_jidagang",
                endConnection: "city_puli",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [91.8325, 22.335],
                    [91.33333, 21.75],
                    [90.83333, 21.41667],
                    [89.66667, 21.41667],
                    [89.5, 21.25],
                    [87.5, 21.25],
                    [87.41667, 20.5],
                    [86.66667, 19.58333],
                    [86.33333, 19.58333],
                    [85.831, 19.81],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吉大港-直通",
                type: "sea",
                id: "sea_city_jidagang_city_thaton_1793609600004",
                startConnection: "city_jidagang",
                endConnection: "city_thaton",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [91.8325, 22.335],
                    [91.33333, 21.75],
                    [91.41667, 21.16667],
                    [91.75, 20.66667],
                    [91.75, 20.33333],
                    [92.0, 20.25],
                    [92.66667, 19.41667],
                    [92.91667, 19.33333],
                    [92.91667, 18.66667],
                    [93.58333, 18.0],
                    [93.58333, 17.83333],
                    [93.91667, 17.66667],
                    [93.75, 17.33333],
                    [93.75, 15.66667],
                    [94.16667, 15.58333],
                    [94.33333, 15.41667],
                    [95.83333, 15.41667],
                    [97.367, 16.925],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "鸣梁-泗沘",
                type: "sea",
                id: "sea_city_jindo_city_sabi_1788088191410",
                startConnection: "city_jindo",
                endConnection: "city_sabi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.263, 34.487],
                    [125.57373, 34.15273],
                    [125.77423, 35.75097],
                    [126.47186, 36.018],
                    [126.94977, 36.25535],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "骏府-下田",
                type: "sea",
                id: "sea_city_junfucheng_city_shimoda_20261117",
                startConnection: "city_junfucheng",
                endConnection: "city_shimoda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [138.38, 34.97],
                    [138.56781, 34.967],
                    [138.95, 34.68],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "骏府-鸟羽",
                type: "sea",
                id: "sea_city_junfucheng_city_toba_1794826077230",
                startConnection: "city_junfucheng",
                endConnection: "city_toba",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [138.38, 34.97],
                    [138.5, 34.25],
                    [137.33333, 34.25],
                    [136.84, 34.48],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "君士坦丁堡-赫尔松涅斯",
                type: "sea",
                id: "sea_city_junshitandingbao_city_heersongniesi_20261114",
                startConnection: "city_junshitandingbao",
                endConnection: "city_heersongniesi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.97, 41.01],
                    [29.13243, 41.24245],
                    [29.59641, 42.5965],
                    [30.01163, 43.80814],
                    [30.11441, 44.09065],
                    [32.27253, 44.12585],
                    [32.91667, 44.66667],
                    [33.49, 44.61],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "君士坦丁堡-特拉布宗",
                type: "sea",
                id: "sea_city_junshitandingbao_city_telabuzong_20261024",
                startConnection: "city_junshitandingbao",
                endConnection: "city_telabuzong",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.97, 41.01],
                    [29.13243, 41.24245],
                    [32.8322, 42.1344],
                    [35.2956, 42.2056],
                    [36.39145, 41.83517],
                    [36.7369, 41.7184],
                    [38.4316, 41.4112],
                    [39.44912, 41.42386],
                    [39.73, 41],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "君士坦丁堡-瓦尔纳",
                type: "sea",
                id: "sea_city_junshitandingbao_city_waerna_1788229242071",
                startConnection: "city_junshitandingbao",
                endConnection: "city_waerna",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.97, 41.01],
                    [29.13243, 41.24245],
                    [29.08662, 42.53606],
                    [29.07768, 42.78849],
                    [28.43871, 43.02266],
                    [27.915, 43.214],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "君士坦丁堡-羊河",
                type: "sea",
                id: "sea_city_junshitandingbao_city_yanghe_1794826077265",
                startConnection: "city_junshitandingbao",
                endConnection: "city_yanghe",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.97, 41.01],
                    [28.97771, 40.97157],
                    [28.50154, 40.82216],
                    [28.44948, 40.80582],
                    [27.27763, 40.60495],
                    [26.76819, 40.44068],
                    [26.6, 40.332],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡布弗里乌-萨尔瓦多",
                type: "sea",
                id: "sea_city_kabufoliwu_city_salvador_1788856085585",
                startConnection: "city_kabufoliwu",
                endConnection: "city_salvador",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-42.03, -22.88],
                    [-41.33333, -22.58333],
                    [-40.58333, -22.33333],
                    [-40.58333, -21.5],
                    [-40.08333, -21],
                    [-39.75, -20.16667],
                    [-39.41667, -19.83333],
                    [-39.41667, -18.66667],
                    [-39.25, -18.33333],
                    [-38.41667, -18.16667],
                    [-38.41667, -17.5],
                    [-38.75, -17.33333],
                    [-38.75, -16.66667],
                    [-38.58333, -16.5],
                    [-38.58333, -13.5],
                    [-38.51, -12.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡布弗里乌-乌巴图巴",
                type: "sea",
                id: "sea_city_kabufoliwu_city_ubatuba_1794826077308",
                startConnection: "city_kabufoliwu",
                endConnection: "city_ubatuba",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-42.03, -22.88],
                    [-41.66667, -23.41667],
                    [-43.66667, -23.41667],
                    [-43.83333, -23.58333],
                    [-44.66667, -23.75],
                    [-45.07, -23.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "开城-泗沘",
                type: "sea",
                id: "sea_city_kaesong_city_sabi_1794826077256",
                startConnection: "city_kaesong",
                endConnection: "city_sabi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.55, 37.97],
                    [125.5, 37.4],
                    [125.91156, 36.89719],
                    [125.87585, 36.49639],
                    [126.47186, 36.018],
                    [126.94977, 36.25535],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡法-君士坦丁堡",
                type: "sea",
                id: "sea_city_kafa_city_junshitandingbao_1793164989723",
                startConnection: "city_kafa",
                endConnection: "city_junshitandingbao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.38, 45.03],
                    [34.83333, 44.41667],
                    [34.5, 44.08333],
                    [33.16667, 44.08333],
                    [32.91667, 44.33333],
                    [32.27253, 44.12585],
                    [30.11441, 44.09065],
                    [30.01163, 43.80814],
                    [29.59641, 42.5965],
                    [29.13243, 41.24245],
                    [28.97, 41.01],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡法-特拉布宗",
                type: "sea",
                id: "sea_city_kafa_city_telabuzong_1788229297236",
                startConnection: "city_kafa",
                endConnection: "city_telabuzong",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.38, 45.03],
                    [35.83333, 44.75],
                    [36.66667, 44.75],
                    [37, 44.41667],
                    [37.66667, 44.08333],
                    [38, 44.08333],
                    [38.19048, 43.78095],
                    [37.58425, 43.61106],
                    [37.82738, 43.3259],
                    [38.77977, 42.20891],
                    [38.84336, 42.13432],
                    [39.44912, 41.42386],
                    [39.73, 41],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡拉奇-巴士拉",
                type: "sea",
                id: "sea_city_kalaqi_city_bashila_20261114",
                startConnection: "city_kalaqi",
                endConnection: "city_bashila"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [67.01, 24.86],
                    [66.66667, 24.41667],
                    [66.08333, 24.5],
                    [66, 25.08333],
                    [65, 24.91667],
                    [64.83333, 24.75],
                    [63.33333, 24.75],
                    [63.16667, 24.91667],
                    [62.83333, 24.91667],
                    [62.66667, 24.75],
                    [60.83333, 24.75],
                    [60.66667, 24.91667],
                    [59.83333, 24.91667],
                    [59.66667, 25.08333],
                    [58.5, 25.08333],
                    [58.33333, 25.25],
                    [57.33333, 25.25],
                    [57.16667, 25.41667],
                    [57.1, 25.5],
                    [56.93153, 25.96196],
                    [56.76306, 26.42211],
                    [56.54723, 26.51105],
                    [56.34338, 26.44107],
                    [55.34502, 26.13266],
                    [55.06433, 26.15112],
                    [54.39915, 26.19488],
                    [53.3693, 26.5789],
                    [52.36675, 27.08314],
                    [51.4475, 27.5435],
                    [51, 27.41667],
                    [50.58333, 28.33333],
                    [50, 28.91667],
                    [49.75, 29],
                    [49.75, 29.5],
                    [49.5, 29.75],
                    [49.16667, 29.75],
                    [48.75, 29.5],
                    [47.78, 30.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡拉奇-霍尔木兹",
                type: "sea",
                id: "sea_city_kalaqi_city_hormuz_1793854125744",
                startConnection: "city_kalaqi",
                endConnection: "city_hormuz"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [67.01, 24.86],
                    [66.66667, 24.41667],
                    [66.08333, 24.5],
                    [66, 25.08333],
                    [65, 24.91667],
                    [64.83333, 24.75],
                    [63.33333, 24.75],
                    [63.16667, 24.91667],
                    [62.83333, 24.91667],
                    [62.66667, 24.75],
                    [60.83333, 24.75],
                    [60.66667, 24.91667],
                    [59.83333, 24.91667],
                    [59.66667, 25.08333],
                    [58.5, 25.08333],
                    [58.33333, 25.25],
                    [57.33333, 25.25],
                    [57.16667, 25.41667],
                    [57.1, 25.5],
                    [56.93153, 25.96196],
                    [56.76306, 26.42211],
                    [56.45, 27.1],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡拉奇-苏拉特",
                type: "sea",
                id: "sea_city_kalaqi_city_surat_1794826077404",
                startConnection: "city_kalaqi",
                endConnection: "city_surat",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [67.01, 24.86],
                    [66.66667, 24.41667],
                    [67, 23.58333],
                    [67.16667, 23.41667],
                    [67.66667, 23.41667],
                    [68.16667, 22.75],
                    [68.41667, 22.66667],
                    [68.41667, 22],
                    [70, 20.41667],
                    [71.5, 20.41667],
                    [72.16667, 20.75],
                    [72.8311, 21.1702],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡里斯托斯-基斯诺斯",
                type: "sea",
                id: "sea_city_kalisituosi_city_kythnos_1794820618957",
                startConnection: "city_kalisituosi",
                endConnection: "city_kythnos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 38.01],
                    [24.43799, 37.69038],
                    [24.42, 37.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡里斯托斯-斯基亚索斯",
                type: "sea",
                id: "sea_city_kalisituosi_city_skiathos_20261117",
                startConnection: "city_kalisituosi",
                endConnection: "city_skiathos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 38.01],
                    [24.35041, 38.55755],
                    [24.1753, 38.8096],
                    [23.49, 39.16],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡里斯托斯-斯库罗斯",
                type: "sea",
                id: "sea_city_kalisituosi_city_skyros_20261117",
                startConnection: "city_kalisituosi",
                endConnection: "city_skyros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 38.01],
                    [24.35041, 38.55755],
                    [24.563, 38.904],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡里斯托斯-提洛",
                type: "sea",
                id: "sea_city_kalisituosi_city_tiluo_1788854826943",
                startConnection: "city_kalisituosi",
                endConnection: "city_tiluo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 38.01],
                    [24.49098, 37.48278],
                    [24.83076, 37.26906],
                    [25.27, 37.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡里斯托斯-雅典",
                type: "sea",
                id: "sea_city_kalisituosi_city_yadian_1794826077193",
                startConnection: "city_kalisituosi",
                endConnection: "city_yadian",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 38.01],
                    [24.1578, 37.5703],
                    [24.06365, 37.6215],
                    [23.88591, 37.61615],
                    [23.72, 37.98],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "镰仓-骏府",
                type: "sea",
                id: "sea_city_kamakura_city_junfucheng_20261024",
                startConnection: "city_kamakura",
                endConnection: "city_junfucheng",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.5503, 35.3195],
                    [139.19128, 34.6558],
                    [138.86718, 34.45606],
                    [138.38, 34.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "镰仓-胜山馆",
                type: "sea",
                id: "sea_city_kamakura_city_katsuyama_1794826077402",
                startConnection: "city_kamakura",
                endConnection: "city_katsuyama",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.5503, 35.3195],
                    [139.63119, 34.71251],
                    [139.6167, 34.42538],
                    [139.91667, 34.5],
                    [140.5, 34.75],
                    [141, 35.41667],
                    [141.25, 35.5],
                    [141.25, 36.16667],
                    [141.08333, 36.5],
                    [141.41667, 36.83333],
                    [141.41667, 37.83333],
                    [141.91667, 38],
                    [141.91667, 38.5],
                    [142.41667, 39.16667],
                    [142.14592, 39.52928],
                    [142.03823, 40.17344],
                    [141.93316, 40.61898],
                    [141.55609, 41.48183],
                    [141.27759, 41.68199],
                    [140.35254, 41.36364],
                    [139.92, 41.34],
                    [139.84, 41.56],
                    [140.0994, 41.8008],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "镰仓-下田",
                type: "sea",
                id: "sea_city_kamakura_city_shimoda_1793853619258",
                startConnection: "city_kamakura",
                endConnection: "city_shimoda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.5503, 35.3195],
                    [139.19128, 34.6558],
                    [138.95, 34.68],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "镰仓-青叶馆",
                type: "sea",
                id: "sea_city_kamakura_city_xiantai_1794826077318",
                startConnection: "city_kamakura",
                endConnection: "city_xiantai",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [139.5503, 35.3195],
                    [139.63119, 34.71251],
                    [139.6167, 34.42538],
                    [139.91667, 34.5],
                    [140.5, 34.75],
                    [141, 35.41667],
                    [141.25, 35.5],
                    [141.25, 36.16667],
                    [141.08333, 36.5],
                    [141.41667, 36.83333],
                    [141.41667, 37.83333],
                    [140.87, 38.27],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡那封-都柏林",
                type: "sea",
                id: "sea_city_kanafeng_city_dublin_1788853642625",
                startConnection: "city_kanafeng",
                endConnection: "city_dublin",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-4.27, 53.14],
                    [-5.0819, 52.78393],
                    [-5.73355, 52.91713],
                    [-6.26, 53.34],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡那封-坎佩尔",
                type: "sea",
                id: "sea_city_kanafeng_city_kanpeier_1794826077376",
                startConnection: "city_kanafeng",
                endConnection: "city_kanpeier",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-4.27, 53.14],
                    [-5.0819, 52.78393],
                    [-5.44037, 52.11181],
                    [-5.9, 51.25],
                    [-6.01663, 50.99397],
                    [-5.8714, 50.4096],
                    [-5.78365, 49.9978],
                    [-5.67208, 49.87346],
                    [-5.63096, 49.80086],
                    [-5.23633, 49.10414],
                    [-5.15354, 48.95798],
                    [-5.07993, 48.82802],
                    [-5.06401, 48.79992],
                    [-5.00346, 48.69302],
                    [-4.89939, 48.50928],
                    [-5.11665, 48.33809],
                    [-4.103, 47.995],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡那封-普利茅斯",
                type: "sea",
                id: "sea_city_kanafeng_city_plymouth_20261114",
                startConnection: "city_kanafeng",
                endConnection: "city_plymouth"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-4.27, 53.14],
                    [-5.0819, 52.78393],
                    [-5.44037, 52.11181],
                    [-5.9, 51.25],
                    [-6.01663, 50.99397],
                    [-5.8714, 50.4096],
                    [-5.78365, 49.9978],
                    [-5.61144, 49.88167],
                    [-5.19694, 49.93783],
                    [-4.86841, 49.84159],
                    [-4.1427, 50.3755],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "坎佩尔-普利茅斯",
                type: "sea",
                id: "sea_city_kanpeier_city_plymouth_20261117",
                startConnection: "city_kanpeier",
                endConnection: "city_plymouth"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-4.103, 47.995],
                    [-5.11665, 48.33809],
                    [-4.89939, 48.50928],
                    [-4.63503, 48.7176],
                    [-4.46309, 48.85309],
                    [-4.21275, 49.00505],
                    [-4.03041, 49.11573],
                    [-3.98616, 49.12925],
                    [-4.00146, 49.24218],
                    [-4.02111, 49.38728],
                    [-4.04482, 49.56235],
                    [-4.05018, 49.6019],
                    [-4.08828, 49.88325],
                    [-4.1427, 50.3755],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡塔赫纳-波多韦洛",
                type: "sea",
                id: "sea_city_katachena_city_portobelo_1793637560461",
                startConnection: "city_katachena",
                endConnection: "city_portobelo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-75.5442, 10.4266],
                    [-76.11059, 10.25031],
                    [-80, 9.75],
                    [-79.6644, 9.5544],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "胜山馆-宗谷",
                type: "sea",
                id: "sea_city_katsuyama_city_zonggu_20261024",
                startConnection: "city_katsuyama",
                endConnection: "city_zonggu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [140.0994, 41.8008],
                    [139.16667, 42.75],
                    [139.33333, 43.08333],
                    [139.75, 43.33333],
                    [139.75, 43.66667],
                    [140, 43.91667],
                    [140.91667, 44],
                    [140.75, 44.16667],
                    [140.75, 44.66667],
                    [140.41667, 45.16667],
                    [141.58164, 45.79551],
                    [141.93, 45.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "考诺斯-马特鲁港",
                type: "sea",
                id: "sea_city_kaunos_city_matelugang_1794826077385",
                startConnection: "city_kaunos",
                endConnection: "city_matelugang",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.62, 36.83],
                    [28.0085, 36.494],
                    [27.2, 36.2],
                    [27.33718, 35.93162],
                    [27.74596, 35.13191],
                    [27.85316, 34.92218],
                    [27.97791, 34.67813],
                    [28.22582, 34.19314],
                    [28.25906, 34.12811],
                    [28.51088, 33.63545],
                    [28.56976, 33.52026],
                    [28.90553, 32.86339],
                    [29.08695, 32.50846],
                    [29.45505, 31.78833],
                    [29.26535, 31.80941],
                    [28.83333, 31.58333],
                    [28.33333, 31.58333],
                    [27.66667, 31.91667],
                    [27.23, 31.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "考诺斯-法塞利斯",
                type: "sea",
                id: "sea_city_kaunos_city_phaselis_1794826077179",
                startConnection: "city_kaunos",
                endConnection: "city_phaselis",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.62, 36.83],
                    [28.66667, 36.08333],
                    [29, 35.75],
                    [30, 35.75],
                    [30.16667, 35.91667],
                    [30.83333, 35.91667],
                    [30.55, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吉打-淡马锡",
                type: "sea",
                id: "sea_city_kedah_city_danmaxi_20261117",
                startConnection: "city_kedah",
                endConnection: "city_danmaxi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [100.43, 5.71],
                    [100.07996, 5.41368],
                    [100.11841, 4.83921],
                    [99.76381, 4.08452],
                    [100.6, 3.2],
                    [101.3128, 2.58917],
                    [102, 2],
                    [103.6, 1.1],
                    [103.85, 1.29],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吉打-佩迪尔",
                type: "sea",
                id: "sea_city_kedah_city_pidie_1794821340386",
                startConnection: "city_kedah",
                endConnection: "city_pidie"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [100.43, 5.71],
                    [100.07996, 5.41368],
                    [98.76709, 3.87522],
                    [98.66667, 4.58333],
                    [98.25, 5.33333],
                    [97.83333, 5.75],
                    [96.5, 5.75],
                    [95.96, 5.38],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "凯法利尼亚-科孚",
                type: "sea",
                id: "sea_city_kefalonia_city_kefu_1794822067184",
                startConnection: "city_kefalonia",
                endConnection: "city_kefu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.65, 38.25],
                    [19.91667, 38.66667],
                    [19.16667, 39.41667],
                    [19.92, 39.62],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "凯法利尼亚-皮洛斯",
                type: "sea",
                id: "sea_city_kefalonia_city_pylos_1794826077245",
                startConnection: "city_kefalonia",
                endConnection: "city_pylos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.65, 38.25],
                    [21.00073, 37.8673],
                    [21.5038, 36.8502],
                    [21.7, 36.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "凯法利尼亚-扎金索斯",
                type: "sea",
                id: "sea_city_kefalonia_city_zakynthos_1794822033178",
                startConnection: "city_kefalonia",
                endConnection: "city_zakynthos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.65, 38.25],
                    [20.68049, 37.97709],
                    [20.9, 37.78],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "克拉佐美奈-米利都",
                type: "sea",
                id: "sea_city_kelazuomeinai_city_miletus_1794826077201",
                startConnection: "city_kelazuomeinai",
                endConnection: "city_miletus",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.77, 38.36],
                    [26.54165, 37.6889],
                    [26.93833, 37.24336],
                    [27.2783, 37.5303],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科伦坡-柯枝",
                type: "sea",
                id: "sea_city_kelunpo_city_cochin_1793863702505",
                startConnection: "city_kelunpo",
                endConnection: "city_cochin"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [79.8612, 6.9271],
                    [79.25, 6.83333],
                    [79.16667, 8.75],
                    [78.66667, 8.75],
                    [78.41667, 8.16667],
                    [78, 7.75],
                    [76.83333, 7.75],
                    [76.08333, 8.5],
                    [75.75, 9.16667],
                    [75.75, 9.83333],
                    [76.24, 9.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科伦坡-小葛兰",
                type: "sea",
                id: "sea_city_kelunpo_city_quilon_1794826077339",
                startConnection: "city_kelunpo",
                endConnection: "city_quilon",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [79.8612, 6.9271],
                    [79.78958, 6.99458],
                    [77, 8],
                    [76.6, 8.88],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "柯尼斯堡-罗斯托克",
                type: "sea",
                id: "sea_city_kenisibao_city_rostock_1793609800030",
                startConnection: "city_kenisibao",
                endConnection: "city_rostock",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [20.51, 54.71],
                    [19.94139, 54.61513],
                    [19, 55],
                    [15.03342, 54.92793],
                    [14.49718, 54.96203],
                    [13.9, 55],
                    [13.52214, 54.88886],
                    [12.86107, 54.6949],
                    [12.2, 54.5],
                    [12.13, 54.09],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "基尔瓦-布拉瓦",
                type: "sea",
                id: "sea_city_kilwa_city_barawa_1793650000016",
                startConnection: "city_kilwa",
                endConnection: "city_barawa"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.5128, -8.96],
                    [39.91667, -8.83333],
                    [39.91667, -8.5],
                    [40.25, -8.16667],
                    [40.25, -7.16667],
                    [39.91667, -7],
                    [39.91667, -5.83333],
                    [40.25, -5.5],
                    [40.25, -4.5],
                    [40.08333, -4.16667],
                    [40.58333, -3.33333],
                    [40.58333, -3],
                    [41, -2.91667],
                    [41.16667, -2.58333],
                    [41.33333, -2.58333],
                    [42.08333, -1.83333],
                    [42.08333, -1.66667],
                    [42.58333, -1.16667],
                    [42.58333, -1],
                    [44.12, 0.92],
                    [44.03, 1.1],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "基尔瓦-马林迪",
                type: "sea",
                id: "sea_city_kilwa_city_malindi_1793854223322",
                startConnection: "city_kilwa",
                endConnection: "city_malindi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.5128, -8.96],
                    [39.91667, -8.83333],
                    [39.91667, -8.5],
                    [40.25, -8.16667],
                    [40.25, -7.16667],
                    [39.91667, -7],
                    [39.91667, -5.83333],
                    [40.25, -5.5],
                    [40.25, -4.5],
                    [40.08333, -4.16667],
                    [40.58333, -3.33333],
                    [40.1169, -3.2192],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "干地亚要塞-米洛斯",
                type: "sea",
                id: "sea_city_knossos_city_melos_20261117",
                startConnection: "city_knossos",
                endConnection: "city_melos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.13, 35.33],
                    [24.75, 36],
                    [24.423, 36.725],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "干地亚要塞-皮洛斯",
                type: "sea",
                id: "sea_city_knossos_city_pylos_20261117",
                startConnection: "city_knossos",
                endConnection: "city_pylos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.13, 35.33],
                    [24.32334, 35.67641],
                    [24.17981, 35.68909],
                    [24.13447, 35.86884],
                    [23.9, 35.95],
                    [23.44932, 36.07632],
                    [22.83815, 36.09734],
                    [22.39158, 36.3728],
                    [21.7, 36.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "干地亚要塞-罗得城",
                type: "sea",
                id: "sea_city_knossos_city_rhodes_20261117",
                startConnection: "city_knossos",
                endConnection: "city_rhodes"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.13, 35.33],
                    [25.82673, 35.71936],
                    [26.80425, 36.06149],
                    [26.91887, 36.10161],
                    [27.2, 36.2],
                    [28.22, 36.44],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科洛西-马拉托斯",
                type: "sea",
                id: "sea_city_kolossi_city_marathus_20261117",
                startConnection: "city_kolossi",
                endConnection: "city_marathus"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [32.934, 34.664],
                    [33.87014, 34.53733],
                    [34.6809, 34.7191],
                    [34.9808, 34.78634],
                    [35.2934, 34.85642],
                    [35.9, 34.84],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科洛西-法塞利斯",
                type: "sea",
                id: "sea_city_kolossi_city_phaselis_20261117",
                startConnection: "city_kolossi",
                endConnection: "city_phaselis"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [32.934, 34.664],
                    [32.8814, 34.5083],
                    [32.42426, 34.62214],
                    [31.96397, 34.8264],
                    [31.57014, 35.00116],
                    [30.82899, 35.33005],
                    [30.90509, 35.93966],
                    [30.55, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科洛西-推罗",
                type: "sea",
                id: "sea_city_kolossi_city_tuile_20261117",
                startConnection: "city_kolossi",
                endConnection: "city_tuile"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [32.934, 34.664],
                    [33.72957, 34.41595],
                    [33.96072, 34.33817],
                    [34.13748, 34.27869],
                    [34.95929, 34.00216],
                    [35.11553, 33.9496],
                    [35.1962, 33.2709],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "昆仑岛-吞武里",
                type: "sea",
                id: "sea_city_kunlundao_city_tunwuli_1793857640149",
                startConnection: "city_kunlundao",
                endConnection: "city_tunwuli"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [106.61, 8.69],
                    [106, 8.91667],
                    [105.33333, 8.25],
                    [104.33333, 8.25],
                    [104.16667, 9.25],
                    [103.91667, 9.16667],
                    [103.83333, 8.91667],
                    [103, 8.91667],
                    [102.91667, 9.5],
                    [102.41667, 9.66667],
                    [102.04102, 9.16096],
                    [101.02696, 11.75693],
                    [100.70618, 12.57333],
                    [100.60043, 12.9711],
                    [100.53, 13.68],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "串本-能岛城",
                type: "sea",
                id: "sea_city_kushimoto_city_noshima_1793855347617",
                startConnection: "city_kushimoto",
                endConnection: "city_noshima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [135.78, 33.47],
                    [135.2829, 33.47956],
                    [134.98627, 33.87498],
                    [134.85992, 34.09816],
                    [134.393, 34.38878],
                    [134.00574, 34.41824],
                    [133.63495, 34.3321],
                    [133.08109, 34.18238],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "串本-冈丰城",
                type: "sea",
                id: "sea_city_kushimoto_city_okafu_1794826077261",
                startConnection: "city_kushimoto",
                endConnection: "city_okafu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [135.78, 33.47],
                    [135.1, 33.2],
                    [134.23645, 33.10535],
                    [133.5756, 33.5972],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "基斯诺斯-米洛斯",
                type: "sea",
                id: "sea_city_kythnos_city_melos_1794826077195",
                startConnection: "city_kythnos",
                endConnection: "city_melos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 37.39],
                    [24.32819, 36.96711],
                    [24.423, 36.725],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "基斯诺斯-提洛",
                type: "sea",
                id: "sea_city_kythnos_city_tiluo_20261117",
                startConnection: "city_kythnos",
                endConnection: "city_tiluo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 37.39],
                    [24.95974, 37.34657],
                    [25.27, 37.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "拉海纳-火奴鲁鲁",
                type: "sea",
                id: "sea_city_lahaina_city_honolulu_1794822003035",
                startConnection: "city_lahaina",
                endConnection: "city_honolulu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-156.68, 20.89],
                    [-157.42525, 21.05975],
                    [-157.86, 21.31],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "拉海纳-大溪地",
                type: "sea",
                id: "sea_city_lahaina_city_tahiti_1794826077491",
                startConnection: "city_lahaina",
                endConnection: "city_tahiti",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-156.68, 20.89],
                    [-156.72, 20.81],
                    [-156.57165, 20.70988],
                    [-156.42334, 20.47076],
                    [-155.95367, 20.19004],
                    [-155.94269, 19.96044],
                    [-156.12122, 19.7331],
                    [-155.98663, 19.4381],
                    [-155.9729, 19.02317],
                    [-153.70144, 16.45091],
                    [-153.00376, 15.49647],
                    [-151.96135, 13.58901],
                    [-150, 10],
                    [-150.0003, 5.0004],
                    [-150, -0.00003],
                    [-149.99988, -6.98233],
                    [-150, -10],
                    [-149.8519, -13.7006],
                    [-149.7, -17.4],
                    [-149.43, -17.65],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莱姆诺斯-米蒂利尼",
                type: "sea",
                id: "sea_city_lemnos_city_mytilene_20261117",
                startConnection: "city_lemnos",
                endConnection: "city_mytilene"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.06, 39.88],
                    [26.0344, 39.47593],
                    [26.08051, 39.4422],
                    [26.34506, 39.42346],
                    [26.41787, 39.37657],
                    [26.555, 39.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莱姆诺斯-特洛伊",
                type: "sea",
                id: "sea_city_lemnos_city_teluoyi_1794826077199",
                startConnection: "city_lemnos",
                endConnection: "city_teluoyi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.06, 39.88],
                    [25.3211, 39.7578],
                    [26.2389, 39.9575],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莱姆诺斯-萨索斯",
                type: "sea",
                id: "sea_city_lemnos_city_thasos_1794826077202",
                startConnection: "city_lemnos",
                endConnection: "city_thasos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.06, 39.88],
                    [24.95604, 39.99433],
                    [24.711, 40.779],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莱姆诺斯-托罗尼",
                type: "sea",
                id: "sea_city_lemnos_city_torone_1794826077198",
                startConnection: "city_lemnos",
                endConnection: "city_torone",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.06, 39.88],
                    [24.4893, 39.94452],
                    [23.888, 39.977],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里加-斯德哥尔摩",
                type: "sea",
                id: "sea_city_liga_city_sidedegelmo_1791964390898",
                startConnection: "city_liga",
                endConnection: "city_sidedegelmo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.1, 56.95],
                    [23.99414, 57.11239],
                    [22.6593, 57.8769],
                    [21.60461, 57.70708],
                    [20.6, 58.2],
                    [19.61991, 58.97703],
                    [18.06, 59.32],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里加-塔林",
                type: "sea",
                id: "sea_city_liga_city_talin_1794826077300",
                startConnection: "city_liga",
                endConnection: "city_talin",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.1, 56.95],
                    [23.99414, 57.11239],
                    [22.6593, 57.8769],
                    [23.64807, 57.93527],
                    [23.4241, 58.605],
                    [22.6, 59.5],
                    [24.01142, 59.70163],
                    [24.75, 59.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利利拜乌姆-卡利亚里",
                type: "sea",
                id: "sea_city_lilybaeum_city_cagliari_1794629252688",
                startConnection: "city_lilybaeum",
                endConnection: "city_cagliari"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.43, 37.8],
                    [11.76629, 37.92976],
                    [11.66118, 38.16437],
                    [11.46364, 38.60529],
                    [11.02503, 38.67656],
                    [10.23353, 38.80518],
                    [9.65, 38.9],
                    [9.12, 39.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利利拜乌姆-迦太基",
                type: "sea",
                id: "sea_city_lilybaeum_city_jiataji_1794629245763",
                startConnection: "city_lilybaeum",
                endConnection: "city_jiataji"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.43, 37.8],
                    [11.83333, 37.41667],
                    [11.5, 37.41667],
                    [11.40294, 37.63931],
                    [11.15172, 37.43849],
                    [11, 37.5],
                    [10.37303, 37.48209],
                    [10.32, 36.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利利拜乌姆-马耳他",
                type: "sea",
                id: "sea_city_lilybaeum_city_malta_1794826077298",
                startConnection: "city_lilybaeum",
                endConnection: "city_malta",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.43, 37.8],
                    [12.5, 37.25],
                    [13.33333, 36.75],
                    [13.91667, 36.66667],
                    [13.75, 36.5],
                    [13.75, 35.66667],
                    [14.44, 35.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利利拜乌姆-梅西纳",
                type: "sea",
                id: "sea_city_lilybaeum_city_messina_1794826077299",
                startConnection: "city_lilybaeum",
                endConnection: "city_messina",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.43, 37.8],
                    [12.41746, 38.45029],
                    [12.89671, 38.84354],
                    [13.15763, 38.839],
                    [13.55399, 38.8321],
                    [13.71046, 38.82938],
                    [14.94698, 38.80788],
                    [15.55, 38.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利利拜乌姆-鲁斯皮纳",
                type: "sea",
                id: "sea_city_lilybaeum_city_ruspina_1794826077292",
                startConnection: "city_lilybaeum",
                endConnection: "city_ruspina",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.43, 37.8],
                    [11.81456, 37.26922],
                    [11.74634, 37.19743],
                    [11.69922, 37.14785],
                    [11.3579, 36.7887],
                    [11.21521, 36.60331],
                    [11.25, 36.33333],
                    [10.82, 35.76],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利马-瓜亚基尔",
                type: "sea",
                id: "sea_city_lima_city_guayaquil_1793854758255",
                startConnection: "city_lima",
                endConnection: "city_guayaquil"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-77.04, -12.05],
                    [-77.75, -11.83333],
                    [-78.08333, -11.66667],
                    [-78.08333, -11.33333],
                    [-78.41667, -11],
                    [-78.91667, -9.66667],
                    [-79.25, -9.33333],
                    [-79.41667, -8.66667],
                    [-79.91667, -8.16667],
                    [-80.33333, -7.25],
                    [-81.25, -7.16667],
                    [-81.25, -6.83333],
                    [-81.58333, -6.33333],
                    [-81.58333, -5.66667],
                    [-81.75, -5.5],
                    [-81.75, -3.83333],
                    [-80.91667, -3],
                    [-80.47485, -2.98144],
                    [-80.11093, -2.63442],
                    [-80.00931, -2.36002],
                    [-79.89, -2.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利默里克-都柏林",
                type: "sea",
                id: "sea_city_limerick_city_dublin_20261114",
                startConnection: "city_limerick",
                endConnection: "city_dublin"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-8.6957, 52.6664],
                    [-8.94522, 52.66832],
                    [-9.09085, 52.63593],
                    [-9.31413, 52.57845],
                    [-9.37481, 52.60056],
                    [-9.54227, 52.58435],
                    [-9.66605, 52.58582],
                    [-9.72673, 52.55337],
                    [-10.47233, 52.22839],
                    [-10.64673, 51.73426],
                    [-10.22964, 51.53651],
                    [-9.6, 51.3333],
                    [-8.0456, 51.6591],
                    [-6.84301, 51.91116],
                    [-6.27419, 52.03038],
                    [-5.78172, 52.16867],
                    [-5.74239, 52.7798],
                    [-5.73355, 52.91713],
                    [-6.26, 53.34],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "利默里克-南特",
                type: "sea",
                id: "sea_city_limerick_city_nantes_1794826077419",
                startConnection: "city_limerick",
                endConnection: "city_nantes",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-8.6957, 52.6664],
                    [-8.94522, 52.66832],
                    [-9.09085, 52.63593],
                    [-9.31413, 52.57845],
                    [-9.37481, 52.60056],
                    [-9.54227, 52.58435],
                    [-9.66605, 52.58582],
                    [-9.72673, 52.55337],
                    [-10.47233, 52.22839],
                    [-10.64673, 51.73426],
                    [-10.22964, 51.53651],
                    [-9.6, 51.3333],
                    [-6.67401, 49.79761],
                    [-6.5833, 49.75],
                    [-6.19696, 49.36366],
                    [-5.74304, 48.90974],
                    [-5.56624, 48.97757],
                    [-5.5, 48.91667],
                    [-5.58333, 48.16667],
                    [-5.33333, 47.75],
                    [-5, 47.75],
                    [-4.83333, 47.41667],
                    [-4.16667, 47.41667],
                    [-3.75, 47.16667],
                    [-3.66667, 46.91667],
                    [-3, 46.91667],
                    [-1.55, 47.21],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里斯本-埃尔米纳",
                type: "sea",
                id: "sea_city_lisiben_city_elmina_20261117",
                startConnection: "city_lisiben",
                endConnection: "city_elmina"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-9.13, 38.72],
                    [-9.41667, 38],
                    [-9.45209, 37.78159],
                    [-9.25, 36.8],
                    [-9.19853, 36.47228],
                    [-9.13079, 36.04096],
                    [-9.10454, 35.87378],
                    [-9.0811, 35.72453],
                    [-9.02772, 35.38466],
                    [-8.99656, 35.18625],
                    [-8.81084, 34.0037],
                    [-8.75106, 33.62303],
                    [-10.1, 31.8],
                    [-12.19439, 29.15645],
                    [-13.96362, 27.41079],
                    [-14.66667, 26.91667],
                    [-14.91667, 26.66667],
                    [-15.41667, 25.66667],
                    [-15.41667, 25.16667],
                    [-16.16667, 24.41667],
                    [-16.41667, 24.33333],
                    [-16.58333, 23.66667],
                    [-16.91667, 23.16667],
                    [-16.91667, 22.83333],
                    [-17.41667, 22.5],
                    [-17.41667, 22],
                    [-17.58333, 21.83333],
                    [-17.58333, 20.5],
                    [-17.16667, 20.41667],
                    [-16.91667, 20.16667],
                    [-17.08333, 19.83333],
                    [-17.08333, 19.16667],
                    [-16.58333, 18.5],
                    [-16.58333, 17.83333],
                    [-16.91667, 17.33333],
                    [-16.91667, 16.83333],
                    [-17.08333, 16.66667],
                    [-17.08333, 16.16667],
                    [-17.25, 15.83333],
                    [-17.83333, 15.25],
                    [-18.08333, 15.16667],
                    [-18.08333, 14.5],
                    [-17.41667, 14],
                    [-17.25, 13.66667],
                    [-17.25, 12.16667],
                    [-16.91667, 11.83333],
                    [-16.91667, 11],
                    [-16.66667, 10.75],
                    [-15.33333, 10.41667],
                    [-14.41667, 9.5],
                    [-14.33333, 9.08333],
                    [-14, 9.08333],
                    [-13.75, 8.83333],
                    [-13.75, 7.83333],
                    [-13.58333, 7.66667],
                    [-13.5, 7.25],
                    [-12.16667, 6.75],
                    [-11.66667, 6.25],
                    [-11.5, 6.25],
                    [-10.5, 5.41667],
                    [-10.33333, 5.41667],
                    [-9.5, 4.58333],
                    [-8.83333, 4.25],
                    [-8.5, 4.25],
                    [-8.33333, 4.08333],
                    [-7, 4.08333],
                    [-6.5, 4.41667],
                    [-5.66667, 4.58333],
                    [-5.5, 4.75],
                    [-4.5, 4.75],
                    [-4.33333, 4.91667],
                    [-4, 4.91667],
                    [-3.83333, 4.75],
                    [-3.16667, 4.75],
                    [-2.66667, 4.41667],
                    [-1.66667, 4.41667],
                    [-1.16667, 4.75],
                    [-1.35, 5.08],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里斯本-加的斯",
                type: "sea",
                id: "sea_city_lisiben_city_jiadisi_1793854374235",
                startConnection: "city_lisiben",
                endConnection: "city_jiadisi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-9.13, 38.72],
                    [-9.41667, 38],
                    [-9.41667, 36.83333],
                    [-8.5, 36.75],
                    [-8.33333, 36.58333],
                    [-7.5, 36.58333],
                    [-7.16667, 36.75],
                    [-6.28, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里斯本-拉巴特",
                type: "sea",
                id: "sea_city_lisiben_city_labate_1793609600005",
                startConnection: "city_lisiben",
                endConnection: "city_labate",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-9.13, 38.72],
                    [-9.41667, 38],
                    [-9.45209, 37.78159],
                    [-9.25, 36.8],
                    [-9.063, 36.45175],
                    [-8.83818, 36.03308],
                    [-8.75687, 35.88168],
                    [-8.68682, 35.75122],
                    [-8.53556, 35.46954],
                    [-8.4522, 35.31431],
                    [-8.14038, 34.73362],
                    [-8.01885, 34.5073],
                    [-7.7875, 34.07647],
                    [-7.1, 34.4],
                    [-6.822, 34.024],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吕贝克-卑尔根",
                type: "sea",
                id: "sea_city_lubeck_city_beiergen_1793625339140",
                startConnection: "city_lubeck",
                endConnection: "city_beiergen",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.69, 53.87],
                    [11.66199, 54.43491],
                    [11.14295, 54.5945],
                    [10.82988, 54.6793],
                    [11.09455, 55.04684],
                    [10.9, 55.6],
                    [10.92327, 55.83884],
                    [10.95062, 56.11953],
                    [11.13509, 56.71456],
                    [10.77316, 57.13748],
                    [10.69437, 57.37065],
                    [10.7333, 57.8],
                    [9.97367, 57.86106],
                    [9.91611, 57.86569],
                    [9.75477, 57.87865],
                    [8.05, 57.95],
                    [5.95, 58],
                    [4.8, 58.8],
                    [4.58339, 59.30542],
                    [4.2, 60.2],
                    [4.94449, 60.14093],
                    [5.21101, 60.18129],
                    [5.32, 60.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吕贝克-什切青",
                type: "sea",
                id: "sea_city_lubeck_city_shiqieqing_1794826077287",
                startConnection: "city_lubeck",
                endConnection: "city_shiqieqing",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.69, 53.87],
                    [11.66199, 54.43491],
                    [12.2, 54.5],
                    [12.86107, 54.6949],
                    [13.52214, 54.88886],
                    [13.9, 55],
                    [14.18155, 54.66213],
                    [14.4, 54.4],
                    [14.55, 53.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伦敦-阿夫勒尔",
                type: "sea",
                id: "sea_city_lundun_city_harfleur_20261117",
                startConnection: "city_lundun",
                endConnection: "city_harfleur"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-0.12, 51.5],
                    [0.2137, 51.4867],
                    [0.3126, 51.4722],
                    [0.3441, 51.45],
                    [0.4265, 51.4482],
                    [0.4499, 51.479],
                    [0.5034, 51.4996],
                    [0.8262, 51.5038],
                    [1.47457, 51.4679],
                    [1.86898, 51.23589],
                    [1.64848, 51.07244],
                    [1.4983, 50.96112],
                    [1.3, 50.8],
                    [1.27175, 50.76344],
                    [1.11726, 50.56351],
                    [0.49639, 50.42087],
                    [0.29692, 50.37505],
                    [0.2, 49.51],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗马-卡利亚里",
                type: "sea",
                id: "sea_city_luoma_city_cagliari_1788228676707",
                startConnection: "city_luoma",
                endConnection: "city_cagliari",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.49, 41.9],
                    [11.0842, 41.45723],
                    [11.07704, 41.12093],
                    [10.97776, 40.96642],
                    [10.80068, 40.69083],
                    [10.64076, 40.44194],
                    [10.14268, 39.66677],
                    [9.65, 38.9],
                    [9.12, 39.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗马-梅西纳",
                type: "sea",
                id: "sea_city_luoma_city_messina_1794826077359",
                startConnection: "city_luoma",
                endConnection: "city_messina",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.49, 41.9],
                    [11.87203, 40.97216],
                    [12.36045, 40.67144],
                    [12.61019, 40.09738],
                    [12.66742, 39.96583],
                    [12.6899, 39.91415],
                    [13.74365, 39.48094],
                    [14.00827, 39.33881],
                    [14.94698, 38.80788],
                    [15.55, 38.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗马-奥里斯塔诺",
                type: "sea",
                id: "sea_city_luoma_city_oristano_1794826077332",
                startConnection: "city_luoma",
                endConnection: "city_oristano",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.49, 41.9],
                    [11.0842, 41.45723],
                    [10.83087, 41.6132],
                    [10.54131, 41.44926],
                    [10.25785, 41.29661],
                    [9.88739, 41.335],
                    [9.71343, 41.35325],
                    [9.4091, 41.38454],
                    [9.26216, 41.30928],
                    [8.9676, 41.29586],
                    [8.42555, 41.17976],
                    [8.21901, 41.14977],
                    [7.56627, 40.77794],
                    [7.98426, 40.28064],
                    [8.59, 39.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗马-巴勒莫",
                type: "sea",
                id: "sea_city_luoma_city_palermo_20261114",
                startConnection: "city_luoma",
                endConnection: "city_palermo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.49, 41.9],
                    [11.87203, 40.97216],
                    [12.36045, 40.67144],
                    [12.61019, 40.09738],
                    [12.66742, 39.96583],
                    [12.6899, 39.91415],
                    [13.15763, 38.839],
                    [13.3959, 38.2913],
                    [13.36, 38.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马德拉斯-巴达维亚",
                type: "sea",
                id: "sea_city_madras_city_batavia_20261115",
                startConnection: "city_madras",
                endConnection: "city_batavia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [80.2707, 13.0827],
                    [80.58333, 12.33333],
                    [80.25, 11.83333],
                    [80.25, 10.33333],
                    [80.66667, 10.25],
                    [81.75, 9],
                    [81.75, 8.5],
                    [82.25, 7.83333],
                    [82.25, 6.66667],
                    [82.08333, 6.5],
                    [81.9556, 6.1175],
                    [81.9, 5.9],
                    [88.04072, 1.4295],
                    [90, -0.00001],
                    [92.50695, -2.54311],
                    [96.71602, -4.20047],
                    [99.94704, -5.454],
                    [104, -7],
                    [104.82827, -6.59257],
                    [105.42481, -6.29892],
                    [105.75454, -5.97923],
                    [105.86421, -5.89354],
                    [106.09995, -5.81737],
                    [106.86813, -5.91658],
                    [106.8133, -6.1352],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马德拉斯-普里",
                type: "sea",
                id: "sea_city_madras_city_puli_1793623961504",
                startConnection: "city_madras",
                endConnection: "city_puli",
                startYear: 1639,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [80.2707, 13.0827],
                    [80.75, 13],
                    [80.75, 13.83333],
                    [80.58333, 14],
                    [80.58333, 15.33333],
                    [81.33333, 15.41667],
                    [81.66667, 15.91667],
                    [82.33333, 16.08333],
                    [82.75, 16.5],
                    [82.75, 16.83333],
                    [83.33333, 17.08333],
                    [84.16667, 17.91667],
                    [84.33333, 17.91667],
                    [85.33333, 19.08333],
                    [86.33333, 19.58333],
                    [85.831, 19.81],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马六甲-昆仑岛",
                type: "sea",
                id: "sea_city_malacca_city_kunlundao_1793853908735",
                startConnection: "city_malacca",
                endConnection: "city_kunlundao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [102.25, 2.19],
                    [102, 2],
                    [103.6, 1.1],
                    [103.65807, 1.19777],
                    [103.76347, 1.25989],
                    [103.8611, 1.17142],
                    [104.14585, 1.2493],
                    [104.48229, 1.34131],
                    [107.3207, 7.6091],
                    [107, 8.25],
                    [106.61, 8.69],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马六甲-巨港",
                type: "sea",
                id: "sea_city_malacca_city_sanfoqi_1793609800001",
                startConnection: "city_malacca",
                endConnection: "city_sanfoqi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [102.25, 2.19],
                    [102, 2],
                    [103.6, 1.1],
                    [103.65807, 1.19777],
                    [103.76347, 1.25989],
                    [103.8611, 1.17142],
                    [104.14585, 1.2493],
                    [104.48229, 1.34131],
                    [105.0066, 1.12676],
                    [105.06324, -2.16898],
                    [104.75, -2.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马六甲-亚齐",
                type: "sea",
                id: "sea_city_malacca_city_yaqi_1793865566876",
                startConnection: "city_malacca",
                endConnection: "city_yaqi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [102.25, 2.19],
                    [102, 2],
                    [101.3128, 2.58917],
                    [100.6, 3.2],
                    [99.76381, 4.08452],
                    [98.76709, 3.87522],
                    [98.66667, 4.58333],
                    [98.25, 5.33333],
                    [97.83333, 5.75],
                    [96.5, 5.75],
                    [96.16667, 6.08333],
                    [95.32, 5.55],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马耳他-班加西",
                type: "sea",
                id: "sea_city_malta_city_banjiaxi_1793846127197",
                startConnection: "city_malta",
                endConnection: "city_banjiaxi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.44, 35.9],
                    [14.7, 36],
                    [17.67975, 34.8979],
                    [19.48165, 34.23144],
                    [19.37171, 32.40892],
                    [20.06, 32.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马耳他-的黎波里",
                type: "sea",
                id: "sea_city_malta_city_deliboli_1788228978936",
                startConnection: "city_malta",
                endConnection: "city_deliboli",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.44, 35.9],
                    [14.5047, 35.73491],
                    [13.78788, 34.44135],
                    [13.1, 33.2],
                    [13.19, 32.88],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马耳他-迦太基",
                type: "sea",
                id: "sea_city_malta_city_jiataji_1793846105038",
                startConnection: "city_malta",
                endConnection: "city_jiataji"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.44, 35.9],
                    [13.90701, 36.03593],
                    [12.93129, 36.52734],
                    [12.23823, 36.87638],
                    [12.00439, 36.99416],
                    [11.69922, 37.14785],
                    [11.15172, 37.43849],
                    [11, 37.5],
                    [10.37303, 37.48209],
                    [10.32, 36.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马耳他-鲁斯皮纳",
                type: "sea",
                id: "sea_city_malta_city_ruspina_20261117",
                startConnection: "city_malta",
                endConnection: "city_ruspina"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.44, 35.9],
                    [13.90701, 36.03593],
                    [12.55465, 36.09721],
                    [11.3636, 35.98501],
                    [10.82, 35.76],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马耳他-锡拉库萨",
                type: "sea",
                id: "sea_city_malta_city_syracuse_20261117",
                startConnection: "city_malta",
                endConnection: "city_syracuse"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.44, 35.9],
                    [15.11696, 36.33357],
                    [15.28, 37.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马尼拉-宿务",
                type: "sea",
                id: "sea_city_manila_city_cebu_1793629000002",
                startConnection: "city_manila",
                endConnection: "city_cebu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.9804, 14.5904],
                    [120.53513, 14.26239],
                    [120.50217, 13.91141],
                    [120.72464, 13.63531],
                    [121.52254, 13.36827],
                    [121.9146, 12.83122],
                    [122.1892, 12.65345],
                    [122.2315, 12.46479],
                    [122.82372, 11.96544],
                    [123.07777, 11.78805],
                    [123.42384, 11.68115],
                    [124.10706, 11.2902],
                    [124.18121, 10.94793],
                    [124.17463, 10.80791],
                    [124.15787, 10.45135],
                    [123.8854, 10.3157],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马尼拉-帕拉帕格",
                type: "sea",
                id: "sea_city_manila_city_palapag_1793854864046",
                startConnection: "city_manila",
                endConnection: "city_palapag"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.9804, 14.5904],
                    [120.53513, 14.26239],
                    [120.50217, 13.91141],
                    [120.72464, 13.63531],
                    [121.52254, 13.36827],
                    [122.01099, 13.05681],
                    [123.36823, 12.63364],
                    [123.6525, 12.77564],
                    [123.90656, 12.47815],
                    [124.16336, 12.49155],
                    [124.32678, 12.94032],
                    [125, 12.57],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马尼拉-番禺",
                type: "sea",
                id: "sea_city_manila_city_panyu_1793616000002",
                startConnection: "city_manila",
                endConnection: "city_panyu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.9804, 14.5904],
                    [120.53513, 14.26239],
                    [119.9, 14.4],
                    [118.16186, 16.90825],
                    [117.02818, 18.26449],
                    [115.84106, 19.66628],
                    [114.1, 21.7],
                    [113.85544, 22.03473],
                    [113.69339, 22.23826],
                    [113.75341, 22.47214],
                    [113.68515, 22.70399],
                    [113.26, 23.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马尼拉-承天",
                type: "sea",
                id: "sea_city_manila_city_tainan_1793854938240",
                startConnection: "city_manila",
                endConnection: "city_tainan"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.9804, 14.5904],
                    [120.53513, 14.26239],
                    [119.9, 14.4],
                    [119.4, 17],
                    [120, 19],
                    [120, 22.1],
                    [120.14099, 22.70211],
                    [120.2, 22.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马拉托斯-推罗",
                type: "sea",
                id: "sea_city_marathus_city_tuile_1794826077249",
                startConnection: "city_marathus",
                endConnection: "city_tuile",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.9, 34.84],
                    [35.55236, 34.51166],
                    [35.2, 34.2],
                    [35.11553, 33.9496],
                    [35.1962, 33.2709],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马提尼克-奥林达",
                type: "sea",
                id: "sea_city_martinique_city_olinda_1793854547142",
                startConnection: "city_martinique",
                endConnection: "city_olinda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-61.07, 14.6],
                    [-60.58333, 14],
                    [-60.58333, 13.5],
                    [-60.75, 13.33333],
                    [-60.75, 12.66667],
                    [-61.08333, 12.33333],
                    [-61.25, 11.83333],
                    [-61.16667, 11.75],
                    [-61, 11.91667],
                    [-60.33333, 11.91667],
                    [-60.08333, 11.66667],
                    [-60.08333, 11],
                    [-60.58333, 10.66667],
                    [-60.58333, 10],
                    [-60.16667, 9.08333],
                    [-59.66667, 9.08333],
                    [-59, 8.58333],
                    [-58.83333, 8.58333],
                    [-58.08333, 7.83333],
                    [-58.08333, 7.5],
                    [-57.83333, 7.25],
                    [-57.66667, 7.25],
                    [-56.5, 6.41667],
                    [-53.83333, 6.41667],
                    [-53.33333, 6.08333],
                    [-52.83333, 6.08333],
                    [-52.5, 5.91667],
                    [-51.83333, 5.25],
                    [-51.16667, 4.91667],
                    [-50.75, 4.33333],
                    [-50.75, 3.5],
                    [-50.41667, 2.83333],
                    [-50.16667, 2.75],
                    [-50, 2.41667],
                    [-49.83333, 2.41667],
                    [-49.58333, 2.16667],
                    [-49.58333, 1],
                    [-49.33333, 0.91667],
                    [-49, 0.41667],
                    [-48.5, 0.41667],
                    [-47.83333, -0.08333],
                    [-47, -0.08333],
                    [-46.83333, -0.25],
                    [-46.33333, -0.25],
                    [-46.16667, -0.41667],
                    [-45.33333, -0.58333],
                    [-45.16667, -0.75],
                    [-44.66667, -0.75],
                    [-44.25, -1.16667],
                    [-44, -1.75],
                    [-43.33333, -1.75],
                    [-43.16667, -1.91667],
                    [-42.66667, -1.91667],
                    [-42.16667, -2.25],
                    [-41.5, -2.25],
                    [-41.33333, -2.41667],
                    [-41, -2.25],
                    [-39.83333, -2.25],
                    [-38.83333, -2.75],
                    [-36.83333, -4.41667],
                    [-36.5, -4.58333],
                    [-35.16667, -4.58333],
                    [-34.91667, -5],
                    [-34.58333, -6.33333],
                    [-34.41667, -6.5],
                    [-34.41667, -8.16667],
                    [-34.86, -8.01],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马提尼克-圣多明各",
                type: "sea",
                id: "sea_city_martinique_city_shengduomingge_1793637495069",
                startConnection: "city_martinique",
                endConnection: "city_shengduomingge",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-61.07, 14.6],
                    [-61.58333, 14.33333],
                    [-61.91667, 15],
                    [-61.91667, 15.5],
                    [-62.25, 15.66667],
                    [-62.25, 16.33333],
                    [-62.66667, 16.41667],
                    [-63.75, 17.33333],
                    [-64.17758, 17.15326],
                    [-64.9859, 17.2143],
                    [-65.82731, 17.25897],
                    [-66.6, 17.3],
                    [-67.25575, 17.8839],
                    [-67.83333, 17.75],
                    [-69.16667, 17.75],
                    [-69.33333, 18.08333],
                    [-69.8868, 18.4715],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马西利亚-纳博讷",
                type: "sea",
                id: "sea_city_masailiya_city_nabone_1794826077255",
                startConnection: "city_masailiya",
                endConnection: "city_nabone",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.37, 43.3],
                    [5, 42.91667],
                    [4, 43.08333],
                    [3, 43.18],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马西利亚-比萨",
                type: "sea",
                id: "sea_city_masailiya_city_pisa_1794826077334",
                startConnection: "city_masailiya",
                endConnection: "city_pisa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [5.37, 43.3],
                    [5.83333, 42.58333],
                    [6.66667, 42.58333],
                    [7.33333, 43.25],
                    [8.5, 43.58333],
                    [8.66667, 43.91667],
                    [9, 43.91667],
                    [9.41667, 43.66667],
                    [10.4, 43.72],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米洛斯-希马鲁塔",
                type: "sea",
                id: "sea_city_melos_city_chimarros_1794568035252",
                startConnection: "city_melos",
                endConnection: "city_chimarros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.423, 36.725],
                    [24.46665, 37.0503],
                    [24.64371, 36.87383],
                    [25.53, 36.965],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米洛斯-科林斯",
                type: "sea",
                id: "sea_city_melos_city_corinth_1794568049751",
                startConnection: "city_melos",
                endConnection: "city_corinth"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.423, 36.725],
                    [24.05801, 37.20049],
                    [23.77168, 37.62684],
                    [23.6425, 37.8192],
                    [22.88, 37.906],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米洛斯-皮洛斯",
                type: "sea",
                id: "sea_city_melos_city_pylos_1794826077279",
                startConnection: "city_melos",
                endConnection: "city_pylos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.423, 36.725],
                    [23.82499, 36.08752],
                    [23.44932, 36.07632],
                    [22.83815, 36.09734],
                    [22.39158, 36.3728],
                    [21.7, 36.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米洛斯-雅典",
                type: "sea",
                id: "sea_city_melos_city_yadian_1794568045134",
                startConnection: "city_melos",
                endConnection: "city_yadian"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.423, 36.725],
                    [24.15979, 37.35615],
                    [23.9657, 37.5496],
                    [23.88591, 37.61615],
                    [23.72, 37.98],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "艋舺-钓鱼岛",
                type: "sea",
                id: "sea_city_mengjia_city_diaoyudao_1793857092529",
                startConnection: "city_mengjia",
                endConnection: "city_diaoyudao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.5, 25.03],
                    [121.27533, 25.24394],
                    [121.50604, 25.42015],
                    [121.91874, 25.79681],
                    [123.5, 25.75],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "艋舺-刺桐",
                type: "sea",
                id: "sea_city_mengjia_city_qingjingsi_1793857461004",
                startConnection: "city_mengjia",
                endConnection: "city_qingjingsi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.5, 25.03],
                    [121.27533, 25.24394],
                    [120.95123, 25.10974],
                    [120, 24.80949],
                    [119.52371, 24.70771],
                    [118.5833, 24.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "梅西纳-巴勒莫",
                type: "sea",
                id: "sea_city_messina_city_palermo_20261117",
                startConnection: "city_messina",
                endConnection: "city_palermo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [15.55, 38.19],
                    [14.94698, 38.80788],
                    [13.71046, 38.82938],
                    [13.83333, 38.58333],
                    [13.36, 38.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "梅西纳-锡拉库萨",
                type: "sea",
                id: "sea_city_messina_city_syracuse_20261117",
                startConnection: "city_messina",
                endConnection: "city_syracuse"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [15.55, 38.19],
                    [15.58333, 37.5],
                    [15.28, 37.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "梅西纳-扎金索斯",
                type: "sea",
                id: "sea_city_messina_city_zakynthos_1794826077354",
                startConnection: "city_messina",
                endConnection: "city_zakynthos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [15.55, 38.19],
                    [15.55717, 38.03218],
                    [15.6982, 37.89279],
                    [16.04394, 37.81419],
                    [16.13604, 37.79326],
                    [16.41905, 37.90507],
                    [18.39303, 37.9387],
                    [20.31918, 37.97152],
                    [20.68049, 37.97709],
                    [20.9, 37.78],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米利都-希马鲁塔",
                type: "sea",
                id: "sea_city_miletus_city_chimarros_20261117",
                startConnection: "city_miletus",
                endConnection: "city_chimarros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.2783, 37.5303],
                    [26.93833, 37.24336],
                    [26.54165, 37.6889],
                    [26.36622, 37.81339],
                    [25.98914, 38.08091],
                    [25.93489, 38.02998],
                    [25.76963, 37.90562],
                    [25.94945, 37.4041],
                    [25.53, 36.965],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米利都-伊卡里亚",
                type: "sea",
                id: "sea_city_miletus_city_ikaria_1794822599026",
                startConnection: "city_miletus",
                endConnection: "city_ikaria"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.2783, 37.5303],
                    [26.93833, 37.24336],
                    [26.54165, 37.6889],
                    [26.15, 37.6],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "摩加迪沙-苏拉特",
                type: "sea",
                id: "sea_city_mogadishu_city_surat_1793650000007",
                startConnection: "city_mogadishu",
                endConnection: "city_surat"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [45.3419, 2.0392],
                    [45.85235, 1.73275],
                    [49.4, 5],
                    [50.8379, 8.3029],
                    [52.3, 11.6],
                    [53.61885, 13.30001],
                    [56.8103, 14.56763],
                    [59.44496, 15.64493],
                    [61.54, 16.2661],
                    [62.6071, 16.5514],
                    [64.76639, 17.1287],
                    [66.25793, 17.52748],
                    [67.79511, 17.91161],
                    [70, 20],
                    [70.86456, 20.17714],
                    [72.37793, 20.06625],
                    [72.62787, 20.98965],
                    [72.8311, 21.1702],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蒙巴萨-布拉瓦",
                type: "sea",
                id: "sea_city_mombasa_city_barawa_1793650000017",
                startConnection: "city_mombasa",
                endConnection: "city_barawa"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.6667, -4.05],
                    [40.58333, -3.33333],
                    [40.58333, -3],
                    [41, -2.91667],
                    [41.16667, -2.58333],
                    [41.33333, -2.58333],
                    [42.08333, -1.83333],
                    [42.08333, -1.66667],
                    [42.58333, -1.16667],
                    [42.58333, -1],
                    [44.12, 0.92],
                    [44.03, 1.1],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蒙巴萨-柯枝",
                type: "sea",
                id: "sea_city_mombasa_city_cochin_1793650000003",
                startConnection: "city_mombasa",
                endConnection: "city_cochin"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.6667, -4.05],
                    [40.08333, -4.16667],
                    [40.3, -4.2],
                    [47.05822, -1.28],
                    [50, -0.00001],
                    [53.07862, 3.11951],
                    [56.17013, 6.2239],
                    [57.13337, 7.18448],
                    [60, 10],
                    [64.30325, 10.03158],
                    [64.69686, 10.03447],
                    [65.0002, 10.0367],
                    [65.12677, 10.03577],
                    [70, 10],
                    [75.3, 9.7],
                    [76.19568, 9.87686],
                    [76.24, 9.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蒙巴萨-摩加迪沙",
                type: "sea",
                id: "sea_city_mombasa_city_mogadishu_20261024",
                startConnection: "city_mombasa",
                endConnection: "city_mogadishu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.6667, -4.05],
                    [40.58333, -3.33333],
                    [40.58333, -3],
                    [41, -2.91667],
                    [41.16667, -2.58333],
                    [41.33333, -2.58333],
                    [42.08333, -1.83333],
                    [42.08333, -1.66667],
                    [42.58333, -1.16667],
                    [42.58333, -1],
                    [44.83333, 1.25],
                    [45.37353, 1.96617],
                    [45.3419, 2.0392],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "蒙巴萨-莫桑比克",
                type: "sea",
                id: "sea_city_mombasa_city_mozambique_1793854213771",
                startConnection: "city_mombasa",
                endConnection: "city_mozambique"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.6667, -4.05],
                    [40.25, -4.5],
                    [40.25, -5.5],
                    [39.91667, -5.83333],
                    [39.91667, -7],
                    [40.25, -7.16667],
                    [40.25, -8.16667],
                    [39.91667, -8.5],
                    [39.91667, -8.83333],
                    [40.08333, -9],
                    [40.08333, -9.5],
                    [40.75, -9.83333],
                    [41.08333, -10.5],
                    [41.08333, -11.5],
                    [40.91667, -11.66667],
                    [40.91667, -13.66667],
                    [41.25, -14.16667],
                    [41.25, -15],
                    [40.74, -15.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莫约罗-宗谷",
                type: "sea",
                id: "sea_city_moyoro_city_zonggu_1788229995712",
                startConnection: "city_moyoro",
                endConnection: "city_zonggu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [144.27, 44.02],
                    [144.16667, 44.58333],
                    [143.5, 44.91667],
                    [142.91667, 45.33333],
                    [141.93, 45.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莫桑比克-马林迪",
                type: "sea",
                id: "sea_city_mozambique_city_malindi_1793650000014",
                startConnection: "city_mozambique",
                endConnection: "city_malindi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [40.74, -15.03],
                    [41.25, -15],
                    [41.25, -14.16667],
                    [40.91667, -13.66667],
                    [40.91667, -11.66667],
                    [41.08333, -11.5],
                    [41.08333, -10.5],
                    [40.75, -9.83333],
                    [40.08333, -9.5],
                    [40.08333, -9],
                    [39.91667, -8.83333],
                    [39.91667, -8.5],
                    [40.25, -8.16667],
                    [40.25, -7.16667],
                    [39.91667, -7],
                    [39.91667, -5.83333],
                    [40.25, -5.5],
                    [40.25, -4.5],
                    [40.08333, -4.16667],
                    [40.58333, -3.33333],
                    [40.1169, -3.2192],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莫桑比克-索法拉",
                type: "sea",
                id: "sea_city_mozambique_city_sofala_1793854236343",
                startConnection: "city_mozambique",
                endConnection: "city_sofala"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [40.74, -15.03],
                    [41.08333, -15.16667],
                    [40.91667, -15.83333],
                    [40.41667, -16.33333],
                    [40.33333, -16.75],
                    [39.83333, -16.91667],
                    [39.33333, -17.41667],
                    [38.83333, -17.41667],
                    [37.5, -18.08333],
                    [36.66667, -19.25],
                    [36, -19.41667],
                    [35.75, -19.66667],
                    [35.75, -19.83333],
                    [35.25, -20.16667],
                    [34.73, -20.18],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "牡丹社-平良",
                type: "sea",
                id: "sea_city_mudan_city_gugudao_1788088791195",
                startConnection: "city_mudan",
                endConnection: "city_gugudao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.8333, 22.2],
                    [121.32666, 22.69449],
                    [121.87134, 23.97413],
                    [122.07458, 24.55402],
                    [123.41819, 24.57221],
                    [123.97797, 24.46965],
                    [124.58889, 24.80933],
                    [125.18921, 25.02588],
                    [125.281, 24.805],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "牡丹社-龙溪",
                type: "sea",
                id: "sea_city_mudan_city_zhangzhou_1794826077336",
                startConnection: "city_mudan",
                endConnection: "city_zhangzhou",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.8333, 22.2],
                    [120, 22.1],
                    [118.72413, 23.58266],
                    [118.34681, 24.018],
                    [118.13736, 24.39213],
                    [117.65, 24.51],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "孟买-古里",
                type: "sea",
                id: "sea_city_mumbai_city_guli_1793632000016",
                startConnection: "city_mumbai",
                endConnection: "city_guli",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [72.8354, 18.9388],
                    [72.41667, 18.33333],
                    [72.41667, 17.83333],
                    [72.75, 17.16667],
                    [72.75, 16.33333],
                    [72.91667, 16.16667],
                    [72.91667, 15.66667],
                    [73.25, 15.33333],
                    [73.58333, 14.5],
                    [73.91667, 14.16667],
                    [74.41667, 12.16667],
                    [75.08333, 11.33333],
                    [75.78, 11.25],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "孟买-卡拉奇",
                type: "sea",
                id: "sea_city_mumbai_city_kalaqi_1793632000015",
                startConnection: "city_mumbai",
                endConnection: "city_kalaqi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [72.8354, 18.9388],
                    [72.25, 19.33333],
                    [72.08333, 19.5],
                    [72.08333, 20.33333],
                    [72.25, 20.5],
                    [72.16667, 20.75],
                    [71.5, 20.41667],
                    [70, 20.41667],
                    [68.41667, 22],
                    [68.41667, 22.66667],
                    [68.16667, 22.75],
                    [67.66667, 23.41667],
                    [67.16667, 23.41667],
                    [67, 23.58333],
                    [66.66667, 24.41667],
                    [67.01, 24.86],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "孟买-毛里求斯",
                type: "sea",
                id: "sea_city_mumbai_city_mauritius_20261115",
                startConnection: "city_mumbai",
                endConnection: "city_mauritius"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [72.8354, 18.9388],
                    [72.4, 19],
                    [69.99938, 16.13959],
                    [69.9994, 13.7657],
                    [70, 10],
                    [69.67173, 8.6701],
                    [69.17018, 6.63818],
                    [68.02595, 2.00259],
                    [67.53163, -0.00002],
                    [66.99895, -2.15808],
                    [66.70867, -3.33408],
                    [66.02983, -6.08424],
                    [65.05432, -10.0363],
                    [63.93826, -14.09089],
                    [59.20453, -19.37936],
                    [58.20701, -19.63483],
                    [57.5, -20.16],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "孟买-小葛兰",
                type: "sea",
                id: "sea_city_mumbai_city_quilon_1794826077439",
                startConnection: "city_mumbai",
                endConnection: "city_quilon",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [72.8354, 18.9388],
                    [72.41667, 18.33333],
                    [72.41667, 17.83333],
                    [72.75, 17.16667],
                    [72.75, 16.33333],
                    [72.91667, 16.16667],
                    [72.91667, 15.66667],
                    [73.25, 15.33333],
                    [73.58333, 14.5],
                    [73.91667, 14.16667],
                    [74.41667, 12.16667],
                    [75.08333, 11.33333],
                    [75.41667, 10.66667],
                    [75.41667, 10.33333],
                    [75.75, 9.83333],
                    [75.75, 9.16667],
                    [76.6, 8.88],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "孟买-塞拉",
                type: "sea",
                id: "sea_city_mumbai_city_zeila_20261115",
                startConnection: "city_mumbai",
                endConnection: "city_zeila"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [72.8354, 18.9388],
                    [72.4, 19],
                    [70, 20],
                    [65.00527, 20.07611],
                    [64.5005, 20.0838],
                    [59, 20],
                    [58.19183, 18.74251],
                    [56.91667, 18.16667],
                    [56.75, 17.16667],
                    [55.66667, 17.08333],
                    [55.5, 16.75],
                    [55.16667, 16.58333],
                    [54.16667, 16.58333],
                    [54, 16.41667],
                    [53, 16.25],
                    [52.58333, 15.83333],
                    [52.58333, 15.33333],
                    [51.83333, 14.91667],
                    [50.83333, 14.75],
                    [50.33333, 14.41667],
                    [49.83333, 14.41667],
                    [49, 13.75],
                    [48.66667, 13.58333],
                    [48, 13.58333],
                    [47.66667, 13.25],
                    [47.33333, 13.25],
                    [47.16667, 13.08333],
                    [46, 13.08333],
                    [45.66667, 12.75],
                    [45.5, 12.75],
                    [45.33333, 12.41667],
                    [43.75, 12.16667],
                    [43.91667, 11.5],
                    [43.4731, 11.3533],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米蒂利尼-克拉佐美奈",
                type: "sea",
                id: "sea_city_mytilene_city_kelazuomeinai_1794568123420",
                startConnection: "city_mytilene",
                endConnection: "city_kelazuomeinai"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.555, 39.11],
                    [26.67756, 38.60315],
                    [26.77, 38.36],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米蒂利尼-特洛伊",
                type: "sea",
                id: "sea_city_mytilene_city_teluoyi_1794826077197",
                startConnection: "city_mytilene",
                endConnection: "city_teluoyi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.555, 39.11],
                    [26.41787, 39.37657],
                    [26.34506, 39.42346],
                    [26.08051, 39.4422],
                    [25.95347, 39.49498],
                    [26.2389, 39.9575],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "纳博讷-热那亚",
                type: "sea",
                id: "sea_city_nabone_city_genoa_20261114",
                startConnection: "city_nabone",
                endConnection: "city_genoa"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3, 43.18],
                    [4, 43.08333],
                    [5, 42.91667],
                    [5.16667, 42.75],
                    [5.66667, 42.75],
                    [5.83333, 42.58333],
                    [6.66667, 42.58333],
                    [7.33333, 43.25],
                    [8.5, 43.58333],
                    [8.66667, 43.91667],
                    [8.94, 44.4],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "纳博讷-塔拉科",
                type: "sea",
                id: "sea_city_nabone_city_tarraco_1794826077293",
                startConnection: "city_nabone",
                endConnection: "city_tarraco",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [3, 43.18],
                    [3.58333, 42.83333],
                    [3.58333, 41.66667],
                    [3.33333, 41.41667],
                    [2.33333, 40.91667],
                    [1.33333, 40.75],
                    [1.25, 41.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "纳加帕蒂南-马德拉斯",
                type: "sea",
                id: "sea_city_nagapattinam_city_madras_1794819808091",
                startConnection: "city_nagapattinam",
                endConnection: "city_madras"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [79.84, 10.77],
                    [80.25, 10.33333],
                    [80.25, 11.83333],
                    [80.58333, 12.33333],
                    [80.2707, 13.0827],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "长崎-五岛",
                type: "sea",
                id: "sea_city_nagasaki_city_goto_1793853679706",
                startConnection: "city_nagasaki",
                endConnection: "city_goto"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.8777, 32.7555],
                    [129.35303, 32.50976],
                    [128.841, 32.6955],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "长崎-宁波",
                type: "sea",
                id: "sea_city_nagasaki_city_qingyuan_zj_1793844881881",
                startConnection: "city_nagasaki",
                endConnection: "city_qingyuan_zj"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.8777, 32.7555],
                    [129.35303, 32.50976],
                    [128.9, 31.4],
                    [122.9, 31.3],
                    [122.66922, 30.93227],
                    [122.29981, 30.81971],
                    [122.13501, 30.48418],
                    [121.61333, 30.42956],
                    [121.92627, 30.25432],
                    [121.54, 29.87],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "长崎-鹿儿岛城",
                type: "sea",
                id: "sea_city_nagasaki_city_satsuma_1794826077222",
                startConnection: "city_nagasaki",
                endConnection: "city_satsuma",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.8777, 32.7555],
                    [130.0177, 32.59311],
                    [129.74304, 32.46111],
                    [130.08637, 31.8449],
                    [129.982, 31.49192],
                    [130.5583, 31.6003],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "长崎-承天",
                type: "sea",
                id: "sea_city_nagasaki_city_tainan_1793630766053",
                startConnection: "city_nagasaki",
                endConnection: "city_tainan",
                startYear: 1604,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.8777, 32.7555],
                    [129.35303, 32.50976],
                    [128.9, 31.4],
                    [122.9, 31.3],
                    [122.89114, 30.9019],
                    [122.87891, 30.34936],
                    [122.87521, 30.18193],
                    [122.65251, 29.62363],
                    [122.5573, 29.38397],
                    [122.23938, 28.5797],
                    [122.25, 28.16667],
                    [121.58333, 27.66667],
                    [121.58333, 27.33333],
                    [121.41667, 27.16667],
                    [121.08333, 27],
                    [120.91667, 26.16667],
                    [120.5, 26.08333],
                    [120.25, 25.83333],
                    [120.25, 25.16667],
                    [119.75, 24.83333],
                    [119.66667, 24.58333],
                    [119.33882, 24.44886],
                    [120, 23.91253],
                    [119.87732, 23.01402],
                    [120.2, 22.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "囊哈儿-白主",
                type: "sea",
                id: "sea_city_nanghar_city_baizhu_1793616000020",
                startConnection: "city_nanghar",
                endConnection: "city_baizhu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [141.951599, 52.209343],
                    [141.4828, 52.0502],
                    [141.0, 49.0],
                    [140.89813, 45.8379],
                    [142.05, 45.93],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "囊哈儿-宗谷",
                type: "sea",
                id: "sea_city_nanghar_city_zonggu_20261024",
                startConnection: "city_nanghar",
                endConnection: "city_zonggu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [141.9516, 52.20934],
                    [141.4828, 52.0502],
                    [141, 49],
                    [140.89813, 45.8379],
                    [141.58164, 45.79551],
                    [141.93, 45.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "南马都尔-阿加尼亚",
                type: "sea",
                id: "sea_city_nanmadol_city_hagatna_20261103",
                startConnection: "city_nanmadol",
                endConnection: "city_hagatna",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [158.33, 6.84],
                    [158.5, 6.41667],
                    [157.68127, 6.62778],
                    [156.8073, 6.85678],
                    [155.01065, 5.04667],
                    [152.14803, 7.88358],
                    [150, 10],
                    [145.07234, 13.73285],
                    [144.75, 13.4757],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "南马都尔-马尼拉",
                type: "sea",
                id: "sea_city_nanmadol_city_manila_20261117",
                startConnection: "city_nanmadol",
                endConnection: "city_manila"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [158.33, 6.84],
                    [158.5, 6.41667],
                    [157.68127, 6.62778],
                    [156.8073, 6.85678],
                    [155.01065, 5.04667],
                    [152.14803, 7.88358],
                    [150, 10],
                    [145.0002, 10.0367],
                    [140, 10],
                    [135.0002, 10.0367],
                    [130, 10],
                    [126.4, 10.5],
                    [125.7, 13.4],
                    [124.32678, 12.94032],
                    [124.16336, 12.49155],
                    [123.90655, 12.47815],
                    [123.6525, 12.77564],
                    [123.36822, 12.63364],
                    [122.01099, 13.05681],
                    [121.52254, 13.36827],
                    [120.72464, 13.63531],
                    [120.50217, 13.91141],
                    [120.53513, 14.26239],
                    [120.9804, 14.5904],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "那不勒斯-利利拜乌姆",
                type: "sea",
                id: "sea_city_naples_city_lilybaeum_20261117",
                startConnection: "city_naples",
                endConnection: "city_lilybaeum"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.26, 40.85],
                    [14.00515, 40.37553],
                    [13.8276, 39.76812],
                    [13.74365, 39.48094],
                    [13.55399, 38.8321],
                    [13.15763, 38.839],
                    [12.89671, 38.84354],
                    [12.41746, 38.45029],
                    [12.43, 37.8],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "那不勒斯-梅西纳",
                type: "sea",
                id: "sea_city_naples_city_messina_1787581955270",
                startConnection: "city_naples",
                endConnection: "city_messina",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.26, 40.85],
                    [14.26711, 40.45576],
                    [14.47965, 40.14513],
                    [15.4, 38.8],
                    [15.55, 38.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "那不勒斯-奥里斯塔诺",
                type: "sea",
                id: "sea_city_naples_city_oristano_1793609800027",
                startConnection: "city_naples",
                endConnection: "city_oristano",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.26, 40.85],
                    [14.08136, 40.63636],
                    [13.78366, 40.68353],
                    [12.2497, 40.92603],
                    [11.87203, 40.97216],
                    [11.07704, 41.12093],
                    [10.78016, 41.18465],
                    [10.25785, 41.29661],
                    [9.88739, 41.335],
                    [9.71343, 41.35325],
                    [9.4091, 41.38454],
                    [9.26216, 41.30928],
                    [8.9676, 41.29586],
                    [8.42555, 41.17976],
                    [8.21901, 41.14977],
                    [7.56627, 40.77794],
                    [7.98426, 40.28064],
                    [8.59, 39.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "那不勒斯-巴勒莫",
                type: "sea",
                id: "sea_city_naples_city_palermo_1788228775414",
                startConnection: "city_naples",
                endConnection: "city_palermo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.26, 40.85],
                    [14.00515, 40.37553],
                    [13.8276, 39.76812],
                    [13.74365, 39.48094],
                    [13.55399, 38.8321],
                    [13.36, 38.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "新阿姆斯特丹-阿姆斯特丹",
                type: "sea",
                id: "sea_city_newamsterdam_city_amsterdam_20261115",
                startConnection: "city_newamsterdam",
                endConnection: "city_amsterdam"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-74.01, 40.71],
                    [-73.5, 40.25],
                    [-72.83333, 40.25],
                    [-72.66667, 40.41667],
                    [-71.83333, 40.58333],
                    [-71.66667, 40.75],
                    [-71.33333, 40.75],
                    [-71.16667, 40.91667],
                    [-69.58333, 41],
                    [-69.44828, 40.61035],
                    [-68.91015, 40.52259],
                    [-68.86057, 40.54129],
                    [-68.64021, 40.62445],
                    [-64.2, 42.3],
                    [-59.7029, 43.7421],
                    [-55, 45],
                    [-50.00207, 46.55856],
                    [-49.6649, 46.6637],
                    [-47.121, 47.29537],
                    [-44.0207, 48.0652],
                    [-41.65863, 48.50837],
                    [-40.00071, 48.81942],
                    [-38.95262, 49.01606],
                    [-38.0964, 49.1767],
                    [-31.9411, 49.9736],
                    [-31.58091, 50],
                    [-30.17067, 50.10336],
                    [-30.1039, 50.10826],
                    [-30.0001, 50.11587],
                    [-29.89402, 50.12364],
                    [-25.6242, 50.4366],
                    [-20.50901, 50.53045],
                    [-20.00046, 50.53978],
                    [-19.5299, 50.54841],
                    [-19.2306, 50.5539],
                    [-16.72313, 50.46304],
                    [-15.60227, 50.42242],
                    [-12.8532, 50.3228],
                    [-11.78034, 50.22479],
                    [-10.70905, 50.12692],
                    [-6.70992, 49.73023],
                    [-6.5833, 49.75],
                    [-5.9797, 49.78224],
                    [-5.74044, 49.79502],
                    [-5.63096, 49.80086],
                    [-5.49161, 49.8083],
                    [-4.86841, 49.84159],
                    [-4.08828, 49.88325],
                    [-2.93586, 49.9448],
                    [-2.62401, 50.02356],
                    [-2.27088, 50.11274],
                    [-2.10016, 50.13824],
                    [-1.75509, 50.1898],
                    [-1.57758, 50.21632],
                    [-1.25191, 50.26497],
                    [-0.76214, 50.33814],
                    [-0.67251, 50.35808],
                    [-0.50558, 50.39548],
                    [0.30154, 50.5763],
                    [1.14989, 50.76637],
                    [1.3, 50.8],
                    [1.4983, 50.96112],
                    [1.64848, 51.07244],
                    [1.86898, 51.23589],
                    [2.3601, 51.6089],
                    [2.9, 51.9],
                    [3.04436, 52.01549],
                    [3.32739, 52.24191],
                    [4.30839, 52.51398],
                    [4.9041, 52.3676],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "新阿姆斯特丹-都柏林",
                type: "sea",
                id: "sea_city_newamsterdam_city_dublin_20261115",
                startConnection: "city_newamsterdam",
                endConnection: "city_dublin"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-74.01, 40.71],
                    [-73.5, 40.25],
                    [-72.83333, 40.25],
                    [-72.66667, 40.41667],
                    [-71.83333, 40.58333],
                    [-71.66667, 40.75],
                    [-71.33333, 40.75],
                    [-71.16667, 40.91667],
                    [-69.58333, 41],
                    [-69.44828, 40.61035],
                    [-68.91015, 40.52259],
                    [-68.86057, 40.54129],
                    [-68.64021, 40.62445],
                    [-64.2, 42.3],
                    [-59.7029, 43.7421],
                    [-55, 45],
                    [-50.00207, 46.55856],
                    [-49.6649, 46.6637],
                    [-47.121, 47.29537],
                    [-44.0207, 48.0652],
                    [-41.65863, 48.50837],
                    [-40.00071, 48.81942],
                    [-38.95262, 49.01606],
                    [-38.0964, 49.1767],
                    [-31.9411, 49.9736],
                    [-31.58091, 50],
                    [-30.17067, 50.10336],
                    [-30.1039, 50.10826],
                    [-30.0001, 50.11587],
                    [-29.89402, 50.12364],
                    [-25.6242, 50.4366],
                    [-20.50901, 50.53045],
                    [-20.00046, 50.53978],
                    [-19.5299, 50.54841],
                    [-19.2306, 50.5539],
                    [-16.72313, 50.46304],
                    [-15.68808, 50.60929],
                    [-14.92088, 50.7177],
                    [-12.36921, 51.07826],
                    [-10.8, 51.3],
                    [-9.6, 51.3333],
                    [-8.0456, 51.6591],
                    [-6.84301, 51.91116],
                    [-6.27419, 52.03038],
                    [-5.78172, 52.16867],
                    [-5.74239, 52.7798],
                    [-5.73355, 52.91713],
                    [-6.26, 53.34],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "新阿姆斯特丹-埃尔米纳",
                type: "sea",
                id: "sea_city_newamsterdam_city_elmina_20261117",
                startConnection: "city_newamsterdam",
                endConnection: "city_elmina"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-74.01, 40.71],
                    [-73.5, 40.25],
                    [-72.83333, 40.25],
                    [-72.66667, 40.41667],
                    [-71.83333, 40.58333],
                    [-71.66667, 40.75],
                    [-71.33333, 40.75],
                    [-71.16667, 40.91667],
                    [-69.58333, 41],
                    [-69.44828, 40.61035],
                    [-68.91015, 40.52259],
                    [-68.7925, 40.5034],
                    [-68.78298, 40.43595],
                    [-68.76262, 40.29168],
                    [-66.66704, 40.26805],
                    [-60, 40],
                    [-58.34399, 40.03534],
                    [-54.57348, 40.09761],
                    [-50, 40],
                    [-40, 40],
                    [-37.31402, 37.52122],
                    [-35.95958, 36.27127],
                    [-35.00002, 35.38573],
                    [-34.6929, 35.1023],
                    [-33.73066, 34.05612],
                    [-32.57098, 32.79527],
                    [-30.65045, 30.7072],
                    [-30, 30],
                    [-26.9017, 27.7465],
                    [-26.46927, 27.42414],
                    [-24.37737, 25.86469],
                    [-23.8773, 25.4919],
                    [-21.75027, 23.87734],
                    [-21.70473, 23.84277],
                    [-20.9134, 23.2421],
                    [-19.93908, 22.49228],
                    [-18, 21],
                    [-18, 15],
                    [-17.54517, 14.55168],
                    [-17.21558, 14.59422],
                    [-17.15065, 13.51716],
                    [-17.09297, 12.55625],
                    [-16.91667, 11.83333],
                    [-16.91667, 11],
                    [-16.66667, 10.75],
                    [-15.33333, 10.41667],
                    [-14.41667, 9.5],
                    [-14.33333, 9.08333],
                    [-14, 9.08333],
                    [-13.75, 8.83333],
                    [-13.75, 7.83333],
                    [-13.58333, 7.66667],
                    [-13.5, 7.25],
                    [-12.16667, 6.75],
                    [-11.66667, 6.25],
                    [-11.5, 6.25],
                    [-10.5, 5.41667],
                    [-10.33333, 5.41667],
                    [-9.5, 4.58333],
                    [-8.83333, 4.25],
                    [-8.5, 4.25],
                    [-8.33333, 4.08333],
                    [-7, 4.08333],
                    [-6.5, 4.41667],
                    [-5.66667, 4.58333],
                    [-5.5, 4.75],
                    [-4.5, 4.75],
                    [-4.33333, 4.91667],
                    [-4, 4.91667],
                    [-3.83333, 4.75],
                    [-3.16667, 4.75],
                    [-2.66667, 4.41667],
                    [-1.66667, 4.41667],
                    [-1.16667, 4.75],
                    [-1.35, 5.08],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "新阿姆斯特丹-奥林达",
                type: "sea",
                id: "sea_city_newamsterdam_city_olinda_20261117",
                startConnection: "city_newamsterdam",
                endConnection: "city_olinda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-74.01, 40.71],
                    [-73.783, 40.0331],
                    [-73.04093, 39.2422],
                    [-72.50174, 38.67342],
                    [-72.03623, 38.17138],
                    [-71.97894, 38.11031],
                    [-71.94184, 38.00612],
                    [-71.89533, 37.87549],
                    [-71.80279, 37.61558],
                    [-71.78213, 37.55758],
                    [-71.5109, 36.79583],
                    [-71.45698, 36.64438],
                    [-70.6309, 34.3243],
                    [-70.61701, 34.27784],
                    [-70.58086, 34.16452],
                    [-70.21458, 32.99486],
                    [-69.90293, 31.99966],
                    [-69.36472, 30.28099],
                    [-69.34907, 30.23101],
                    [-69.28094, 30.01345],
                    [-69.0025, 29.1243],
                    [-68.97687, 29.03351],
                    [-68.51401, 27.39391],
                    [-67.5286, 23.9033],
                    [-67.03793, 22.01648],
                    [-66.505, 19.96719],
                    [-66.474, 19.84798],
                    [-66.35618, 19.39492],
                    [-66.28638, 19.26174],
                    [-66.1668, 18.6667],
                    [-65.49225, 18.39884],
                    [-65.14071, 18.12807],
                    [-64.93675, 17.78269],
                    [-64.92783, 17.63879],
                    [-64.73488, 17.66103],
                    [-64.17758, 17.15326],
                    [-63.75, 17.33333],
                    [-62.66667, 16.41667],
                    [-62.25, 16.33333],
                    [-62.25, 15.66667],
                    [-61.91667, 15.5],
                    [-61.91667, 15],
                    [-61.58333, 14.33333],
                    [-61.91667, 12.83333],
                    [-62.25, 12.66667],
                    [-62.25, 11.66667],
                    [-61.5, 11.58333],
                    [-61.43686, 11.48678],
                    [-61, 11],
                    [-58.88149, 8.27109],
                    [-58.08333, 7.5],
                    [-57.83333, 7.25],
                    [-57.66667, 7.25],
                    [-56.5, 6.41667],
                    [-53.83333, 6.41667],
                    [-53.33333, 6.08333],
                    [-52.83333, 6.08333],
                    [-52.5, 5.91667],
                    [-51.83333, 5.25],
                    [-51.16667, 4.91667],
                    [-50.75, 4.33333],
                    [-50.75, 3.5],
                    [-50.41667, 2.83333],
                    [-50.16667, 2.75],
                    [-50, 2.41667],
                    [-49.83333, 2.41667],
                    [-49.58333, 2.16667],
                    [-49.58333, 1],
                    [-49.33333, 0.91667],
                    [-49, 0.41667],
                    [-48.5, 0.41667],
                    [-47.83333, -0.08333],
                    [-47, -0.08333],
                    [-46.83333, -0.25],
                    [-46.33333, -0.25],
                    [-46.16667, -0.41667],
                    [-45.33333, -0.58333],
                    [-45.16667, -0.75],
                    [-44.66667, -0.75],
                    [-44.25, -1.16667],
                    [-44, -1.75],
                    [-43.33333, -1.75],
                    [-43.16667, -1.91667],
                    [-42.66667, -1.91667],
                    [-42.16667, -2.25],
                    [-41.5, -2.25],
                    [-41.33333, -2.41667],
                    [-41, -2.25],
                    [-39.83333, -2.25],
                    [-38.83333, -2.75],
                    [-36.83333, -4.41667],
                    [-36.5, -4.58333],
                    [-35.16667, -4.58333],
                    [-34.91667, -5],
                    [-34.58333, -6.33333],
                    [-34.41667, -6.5],
                    [-34.41667, -8.16667],
                    [-34.86, -8.01],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "新阿姆斯特丹-圣多明各",
                type: "sea",
                id: "sea_city_newamsterdam_city_shengduomingge_20261115",
                startConnection: "city_newamsterdam",
                endConnection: "city_shengduomingge"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-74.01, 40.71],
                    [-73.5, 40.25],
                    [-73.75, 39.83333],
                    [-73.75, 39.33333],
                    [-74.07374, 38.9356],
                    [-74.37482, 37.99583],
                    [-74.24182, 37.73051],
                    [-73.81055, 36.87017],
                    [-73.74423, 36.73788],
                    [-73.63759, 36.52514],
                    [-73.61349, 36.47706],
                    [-73.4495, 36.14992],
                    [-73.41586, 36.08281],
                    [-73.26922, 35.79028],
                    [-72.83967, 34.93337],
                    [-72.71852, 34.69168],
                    [-72.37441, 34.00523],
                    [-72.1002, 33.4582],
                    [-71.49476, 32.08308],
                    [-71.29405, 31.62722],
                    [-71.12076, 31.23362],
                    [-70.76172, 30.41814],
                    [-70.66662, 30.20216],
                    [-70.59244, 30.03368],
                    [-70.49155, 29.80452],
                    [-70.00742, 28.70493],
                    [-69.9433, 28.5593],
                    [-69.79884, 28.19574],
                    [-69.6861, 27.18451],
                    [-69.57137, 26.15543],
                    [-69.4289, 24.8776],
                    [-69.29711, 23.59989],
                    [-69.13304, 22.00925],
                    [-69.00858, 20.80263],
                    [-68.9, 19.75],
                    [-67.95, 18.5],
                    [-68.61511, 17.95261],
                    [-69.23035, 18.32846],
                    [-69.86206, 18.39623],
                    [-69.8868, 18.4715],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "芽庄-义安",
                type: "sea",
                id: "sea_city_nhatrang_city_yian_1794826077420",
                startConnection: "city_nhatrang",
                endConnection: "city_yian",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [109.19, 12.24],
                    [109.75, 12],
                    [109.75, 14],
                    [109.58333, 14.16667],
                    [109.58333, 14.66667],
                    [109.41667, 14.83333],
                    [109.41667, 15.83333],
                    [109, 15.91667],
                    [108.91667, 16.33333],
                    [108.41667, 16.83333],
                    [107.83333, 17.08333],
                    [107.66667, 17.58333],
                    [107.33333, 17.58333],
                    [107.08333, 17.83333],
                    [107.08333, 18.33333],
                    [106.83333, 18.41667],
                    [106.25, 19],
                    [105.68, 18.67],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "尼加拉瓜-阿卡普尔科",
                type: "sea",
                id: "sea_city_nicaragua_city_acapulco_20261103",
                startConnection: "city_nicaragua",
                endConnection: "city_acapulco",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-85.83, 11.44],
                    [-86.41667, 11],
                    [-86.66667, 11.25],
                    [-86.83333, 11.25],
                    [-87.25, 11.66667],
                    [-87.25, 11.83333],
                    [-88.33333, 12.75],
                    [-89.33333, 12.91667],
                    [-89.5, 13.1],
                    [-90, 13.08333],
                    [-90.83333, 13.58333],
                    [-91.83333, 13.58333],
                    [-92.5, 14.08333],
                    [-92.66667, 14.08333],
                    [-94.16667, 15.58333],
                    [-94.5, 15.75],
                    [-95, 15.75],
                    [-95.16667, 15.58333],
                    [-95.5, 15.58333],
                    [-96.16667, 15.25],
                    [-97, 15.25],
                    [-97.16667, 15.41667],
                    [-98.16667, 15.58333],
                    [-98.66667, 15.91667],
                    [-99, 15.91667],
                    [-99.33333, 16.25],
                    [-99.89, 16.86],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "尼加拉瓜-通贝斯",
                type: "sea",
                id: "sea_city_nicaragua_city_tumbes_1794826077460",
                startConnection: "city_nicaragua",
                endConnection: "city_tumbes",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-85.83, 11.44],
                    [-86.41667, 11],
                    [-86.41667, 10],
                    [-86.16667, 9.58333],
                    [-86, 9.58333],
                    [-85.66667, 9.25],
                    [-85, 9.25],
                    [-84.83333, 9.08333],
                    [-84.5, 9.08333],
                    [-84.41667, 8.5],
                    [-84, 8.08333],
                    [-83.66667, 8.08333],
                    [-83.33333, 7.75],
                    [-83, 7.75],
                    [-82.75, 7.5],
                    [-82.66667, 7.08333],
                    [-82.33333, 7.08333],
                    [-82.16667, 6.91667],
                    [-80.16667, 6.91667],
                    [-80, 7.08333],
                    [-79.58333, 7.16667],
                    [-79.5, 7.91667],
                    [-78.91667, 7.83333],
                    [-78.58333, 7],
                    [-77.91667, 6.16667],
                    [-78.08333, 6],
                    [-78.08333, 5.16667],
                    [-77.91667, 4.83333],
                    [-78.08333, 4.66667],
                    [-78.08333, 3.66667],
                    [-78.33333, 3.41667],
                    [-78.66667, 3.41667],
                    [-78.83333, 3.08333],
                    [-79.08333, 3],
                    [-79.25, 2.33333],
                    [-79.58333, 2],
                    [-79.66667, 1.58333],
                    [-80, 1.58333],
                    [-80.58333, 1.16667],
                    [-80.58333, 0.5],
                    [-80.91667, 0.16667],
                    [-80.91667, -0.16667],
                    [-81.41667, -0.5],
                    [-81.58333, -0.83333],
                    [-81.58333, -1.5],
                    [-81.41667, -1.66667],
                    [-81.58333, -1.83333],
                    [-81.58333, -2.5],
                    [-80.91667, -3],
                    [-80.45, -3.57],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "尼科巴-加勒",
                type: "sea",
                id: "sea_city_nikoba_city_jiale_1793863647617",
                startConnection: "city_nikoba",
                endConnection: "city_jiale"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [93.53, 8.03],
                    [93.91667, 8],
                    [94.25, 7.66667],
                    [94.16667, 6.41667],
                    [94.32645, 6.15712],
                    [90, 6.4664],
                    [85.9479, 6.1983],
                    [81.9, 5.9],
                    [80.1, 5.8],
                    [80.21, 6.05],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥林达-瓜纳巴拉",
                type: "sea",
                id: "sea_city_olinda_city_guanabara_1793854583865",
                startConnection: "city_olinda",
                endConnection: "city_guanabara"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-34.86, -8.01],
                    [-34.58333, -8.66667],
                    [-34.75, -8.83333],
                    [-34.91667, -9.5],
                    [-35.91667, -10.5],
                    [-35.91667, -10.66667],
                    [-36.91667, -11.5],
                    [-37.58333, -12.83333],
                    [-38.16667, -13.41667],
                    [-38.58333, -13.5],
                    [-38.58333, -16.5],
                    [-38.75, -16.66667],
                    [-38.75, -17.33333],
                    [-38.41667, -17.5],
                    [-38.41667, -18.16667],
                    [-39.25, -18.33333],
                    [-39.41667, -18.66667],
                    [-39.41667, -19.83333],
                    [-39.75, -20.16667],
                    [-40.08333, -21],
                    [-40.58333, -21.5],
                    [-40.58333, -22.33333],
                    [-41.33333, -22.58333],
                    [-41.66667, -23.41667],
                    [-43.66667, -23.41667],
                    [-43.2, -22.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥里斯塔诺-巴塞罗那",
                type: "sea",
                id: "sea_city_oristano_city_barcelona_1792767174297",
                startConnection: "city_oristano",
                endConnection: "city_barcelona",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [8.59, 39.9],
                    [7.98426, 40.28064],
                    [7.56627, 40.77794],
                    [6.89893, 40.56944],
                    [6.62635, 40.91833],
                    [5.90423, 40.81341],
                    [5.79737, 40.79788],
                    [5.05032, 40.68933],
                    [4.73891, 40.64408],
                    [4.0018, 40.53698],
                    [3.45052, 40.81707],
                    [2.98328, 41.05446],
                    [2.17, 41.38],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥里斯塔诺-热那亚",
                type: "sea",
                id: "sea_city_oristano_city_genoa_1792767190662",
                startConnection: "city_oristano",
                endConnection: "city_genoa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [8.59, 39.9],
                    [7.58333, 40.33333],
                    [7.58333, 41.16667],
                    [7.75, 41.5],
                    [8.08333, 41.66667],
                    [8.08333, 42.83333],
                    [9, 43.58333],
                    [9.41667, 43.66667],
                    [9, 43.91667],
                    [8.94, 44.4],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥里斯塔诺-比萨",
                type: "sea",
                id: "sea_city_oristano_city_pisa_1794826077349",
                startConnection: "city_oristano",
                endConnection: "city_pisa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [8.59, 39.9],
                    [7.58333, 40.33333],
                    [7.58333, 41.16667],
                    [7.75, 41.5],
                    [8.08333, 41.66667],
                    [8.08333, 42.83333],
                    [9, 43.58333],
                    [9.41667, 43.66667],
                    [10.4, 43.72],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "大阪-江户城",
                type: "sea",
                id: "sea_city_osaka_city_edo_1793844686271",
                startConnection: "city_osaka",
                endConnection: "city_edo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [135.5262, 34.6873],
                    [135.1, 34.37745],
                    [134.85992, 34.09816],
                    [134.98627, 33.87498],
                    [135.2829, 33.47956],
                    [135.88989, 33.32823],
                    [138.28766, 34.51335],
                    [138.86718, 34.45606],
                    [139.19128, 34.6558],
                    [139.3, 35],
                    [139.63623, 35.0165],
                    [139.79279, 35.23889],
                    [139.68567, 35.3661],
                    [139.84566, 35.49757],
                    [139.8007, 35.75],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "大阪-府内",
                type: "sea",
                id: "sea_city_osaka_city_funei_20261114",
                startConnection: "city_osaka",
                endConnection: "city_funei"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [135.5262, 34.6873],
                    [135.1, 34.37745],
                    [134.85992, 34.09816],
                    [134.89563, 33.79969],
                    [134.23645, 33.10535],
                    [133.13393, 32.61817],
                    [132.5116, 32.56302],
                    [132.16278, 32.82421],
                    [131.99468, 33.41758],
                    [131.61, 33.24],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "大阪-能岛城",
                type: "sea",
                id: "sea_city_osaka_city_noshima_1793844766268",
                startConnection: "city_osaka",
                endConnection: "city_noshima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [135.5262, 34.6873],
                    [135.26367, 34.57669],
                    [134.98077, 34.6253],
                    [134.393, 34.38878],
                    [134.00574, 34.41824],
                    [133.63495, 34.3321],
                    [133.08109, 34.18238],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "大阪-冈丰城",
                type: "sea",
                id: "sea_city_osaka_city_okafu_20261105",
                startConnection: "city_osaka",
                endConnection: "city_okafu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [135.5262, 34.6873],
                    [135.38, 34.65],
                    [135.2, 34.5],
                    [134.98, 34.38],
                    [134.98, 34.25],
                    [134.98627, 33.87498],
                    [134.89563, 33.79969],
                    [134.23645, 33.10535],
                    [133.5756, 33.5972],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "大阪-松山",
                type: "sea",
                id: "sea_city_osaka_city_songshan_1794826077296",
                startConnection: "city_osaka",
                endConnection: "city_songshan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [135.5262, 34.6873],
                    [135.1, 34.37745],
                    [134.85992, 34.09816],
                    [134.89563, 33.79969],
                    [134.23645, 33.10535],
                    [133.13393, 32.61817],
                    [132.5116, 32.56302],
                    [132.16278, 32.82421],
                    [131.99468, 33.41758],
                    [132.7505, 33.8185],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥斯陆-哥本哈根",
                type: "sea",
                id: "sea_city_oslo_city_gebenhagen_1794821593885",
                startConnection: "city_oslo",
                endConnection: "city_gebenhagen"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.75, 59.91],
                    [10.64987, 59.88532],
                    [10.54604, 59.80694],
                    [10.60421, 59.68213],
                    [10.64129, 59.57451],
                    [10.56267, 59.44577],
                    [10.58395, 59.26588],
                    [10.7, 59.1],
                    [10.70164, 59.03711],
                    [10.88745, 58.6855],
                    [11.11647, 58.24286],
                    [11.4, 57.7],
                    [11.98857, 56.90525],
                    [12.40912, 56.33738],
                    [12.62973, 56.06389],
                    [12.75, 55.9],
                    [12.57, 55.68],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "奥斯陆-塔林",
                type: "sea",
                id: "sea_city_oslo_city_talin_1794826077418",
                startConnection: "city_oslo",
                endConnection: "city_talin",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.75, 59.91],
                    [10.64987, 59.88532],
                    [10.54604, 59.80694],
                    [10.60421, 59.68213],
                    [10.64129, 59.57451],
                    [10.56267, 59.44577],
                    [10.58395, 59.26588],
                    [10.7, 59.1],
                    [10.70164, 59.03711],
                    [10.88745, 58.6855],
                    [11.11647, 58.24286],
                    [11.4, 57.7],
                    [11.98857, 56.90525],
                    [12.40912, 56.33738],
                    [12.62973, 56.06389],
                    [12.75, 55.9],
                    [12.92541, 55.65125],
                    [12.7002, 55.51464],
                    [12.68255, 55.30558],
                    [12.97485, 55.2581],
                    [13.22981, 55.25281],
                    [13.83608, 55.24022],
                    [14.37466, 55.22903],
                    [15.80658, 55.72711],
                    [16.20997, 55.95455],
                    [17, 56.4],
                    [18.11853, 56.64503],
                    [20.6, 58.2],
                    [22.6, 59.5],
                    [24.01142, 59.70163],
                    [24.75, 59.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "帕拉帕格-阿加尼亚",
                type: "sea",
                id: "sea_city_palapag_city_hagatna_1793854882429",
                startConnection: "city_palapag",
                endConnection: "city_hagatna"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [125, 12.57],
                    [124.32678, 12.94032],
                    [125.7, 13.4],
                    [129.99923, 14.78548],
                    [131.32922, 15.21408],
                    [131.6188, 15.3074],
                    [134.12315, 16.03538],
                    [136.61044, 16.75839],
                    [137.6401, 17.0577],
                    [139.99963, 17.66272],
                    [140.04302, 17.67385],
                    [144.1523, 14.45644],
                    [144.4046, 14.1196],
                    [144.75, 13.4757],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "帕尔马-巴塞罗那",
                type: "sea",
                id: "sea_city_palma_city_barcelona_1793845935777",
                startConnection: "city_palma",
                endConnection: "city_barcelona"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [2.65, 39.57],
                    [2.4306, 40.39785],
                    [2.44086, 40.53118],
                    [2.45166, 40.67152],
                    [2.17, 41.38],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "帕尔马-迦太基",
                type: "sea",
                id: "sea_city_palma_city_jiataji_1793846066065",
                startConnection: "city_palma",
                endConnection: "city_jiataji"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [2.65, 39.57],
                    [2.6156, 39.4248],
                    [3.04918, 39.23478],
                    [3.47985, 39.21663],
                    [3.43986, 38.99756],
                    [3.42935, 38.94201],
                    [4.20082, 38.76637],
                    [5.0023, 38.5839],
                    [6.27767, 38.35342],
                    [6.67306, 38.28196],
                    [6.71084, 38.27513],
                    [6.82242, 38.25497],
                    [7.51432, 38.12993],
                    [8.33393, 37.98181],
                    [8.67674, 37.91986],
                    [10.35893, 37.61585],
                    [10.37303, 37.48209],
                    [10.32, 36.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "帕尔马-巴伦西亚",
                type: "sea",
                id: "sea_city_palma_city_valencia_1793845928174",
                startConnection: "city_palma",
                endConnection: "city_valencia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [2.65, 39.57],
                    [1.47905, 39.38603],
                    [1.29682, 39.42752],
                    [0.85605, 39.42794],
                    [0.32027, 39.42889],
                    [-0.37, 39.47],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "番禺-巨港",
                type: "sea",
                id: "sea_city_panyu_city_sanfoqi_20261115",
                startConnection: "city_panyu",
                endConnection: "city_sanfoqi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [113.26, 23.12],
                    [113.68515, 22.70399],
                    [113.75341, 22.47214],
                    [113.69339, 22.23826],
                    [113.85544, 22.03473],
                    [114.1, 21.7],
                    [111.39038, 17.21951],
                    [110.92896, 15.6442],
                    [110.55115, 13.78977],
                    [109.75891, 12.14675],
                    [109.58333, 11.83333],
                    [109.58333, 11.33333],
                    [109.25, 11],
                    [109.25, 10.16667],
                    [108.5, 10.08333],
                    [108.41667, 10.33333],
                    [108.16667, 10.41667],
                    [107.16667, 9.91667],
                    [106.91667, 9.5],
                    [107.08333, 9.16667],
                    [107, 8.25],
                    [107.3207, 7.6091],
                    [104.48229, 1.34131],
                    [105.0066, 1.12676],
                    [105.06324, -2.16898],
                    [104.75, -2.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "帕特雷-凯法利尼亚",
                type: "sea",
                id: "sea_city_patras_city_kefalonia_1794822040946",
                startConnection: "city_patras",
                endConnection: "city_kefalonia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [21.73, 38.25],
                    [21.1468, 38.2266],
                    [20.65, 38.25],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "帕特雷-皮洛斯",
                type: "sea",
                id: "sea_city_patras_city_pylos_1794826077227",
                startConnection: "city_patras",
                endConnection: "city_pylos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [21.73, 38.25],
                    [21.3533, 38.21984],
                    [21.15851, 38.13125],
                    [20.98035, 38.0763],
                    [21.00073, 37.8673],
                    [21.5038, 36.8502],
                    [21.7, 36.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "帕特雷-扎金索斯",
                type: "sea",
                id: "sea_city_patras_city_zakynthos_1794822042963",
                startConnection: "city_patras",
                endConnection: "city_zakynthos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [21.73, 38.25],
                    [21.3533, 38.21984],
                    [20.9, 37.78],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "北大年-淡马锡",
                type: "sea",
                id: "sea_city_pattani_city_danmaxi_1793119449342",
                startConnection: "city_pattani",
                endConnection: "city_danmaxi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [101.25, 6.867],
                    [101.91667, 7.16667],
                    [102.33333, 6.75],
                    [102.5, 6.75],
                    [103, 6.25],
                    [103.33333, 6.25],
                    [103.58333, 5.5],
                    [104.08333, 5.16667],
                    [104.08333, 4.5],
                    [103.75, 4.33333],
                    [103.75, 3.5],
                    [104.5, 3.41667],
                    [104.91667, 2.83333],
                    [104.91667, 2.16667],
                    [104.66667, 2.08333],
                    [104.48229, 1.34131],
                    [103.85, 1.29],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "北大年-罗勇",
                type: "sea",
                id: "sea_city_pattani_city_rayong_1794826077393",
                startConnection: "city_pattani",
                endConnection: "city_rayong",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [101.25, 6.867],
                    [101.16667, 7.41667],
                    [100.75, 7.83333],
                    [100.83333, 8.08333],
                    [101.08333, 8.16667],
                    [101.08333, 8.83333],
                    [100.41667, 9],
                    [100.41667, 10.16667],
                    [100.16667, 10.58333],
                    [99.91667, 10.66667],
                    [99.91667, 11.16667],
                    [100.5, 12.25],
                    [101.5, 12.25],
                    [101.28, 12.68],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "澎湖-刺桐",
                type: "sea",
                id: "sea_city_penghu_city_qingjingsi_1788088771773",
                startConnection: "city_penghu",
                endConnection: "city_qingjingsi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.5, 23.5],
                    [118.98005, 23.94994],
                    [119.33882, 24.44886],
                    [118.5833, 24.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "澎湖-承天",
                type: "sea",
                id: "sea_city_penghu_city_tainan_1788088777974",
                startConnection: "city_penghu",
                endConnection: "city_tainan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.5, 23.5],
                    [120, 23.00931],
                    [120.2, 22.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "佩林索斯-瓦尔纳",
                type: "sea",
                id: "sea_city_perinthus_city_waerna_1794826077186",
                startConnection: "city_perinthus",
                endConnection: "city_waerna",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.96, 40.98],
                    [28.50154, 40.82216],
                    [28.97771, 40.97157],
                    [28.995, 41.02789],
                    [29.04233, 41.05055],
                    [29.07054, 41.11778],
                    [29.05052, 41.15205],
                    [29.09603, 41.18631],
                    [29.13243, 41.24245],
                    [29.08662, 42.53606],
                    [29.07768, 42.78849],
                    [28.43871, 43.02266],
                    [27.915, 43.214],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "佩林索斯-羊河",
                type: "sea",
                id: "sea_city_perinthus_city_yanghe_1794826077185",
                startConnection: "city_perinthus",
                endConnection: "city_yanghe",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.96, 40.98],
                    [27.27763, 40.60495],
                    [26.76819, 40.44068],
                    [26.6, 40.332],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "佩文西-普利茅斯",
                type: "sea",
                id: "sea_city_pevensey_city_plymouth_20261117",
                startConnection: "city_pevensey",
                endConnection: "city_plymouth"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [0.28, 50.82],
                    [-0.67251, 50.35808],
                    [-0.76214, 50.33814],
                    [-1.25191, 50.26497],
                    [-1.57758, 50.21632],
                    [-1.75509, 50.1898],
                    [-2.10016, 50.13824],
                    [-2.27088, 50.11274],
                    [-2.62401, 50.02356],
                    [-2.93586, 49.9448],
                    [-3.2781, 49.85837],
                    [-4.1427, 50.3755],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "佩文西-圣瓦莱里",
                type: "sea",
                id: "sea_city_pevensey_city_saint_valery_1794826077210",
                startConnection: "city_pevensey",
                endConnection: "city_saint_valery",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [0.28, 50.82],
                    [0.92274, 50.51889],
                    [1.63, 50.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "法塞利斯-法马古斯塔",
                type: "sea",
                id: "sea_city_phaselis_city_famagusta_20261117",
                startConnection: "city_phaselis",
                endConnection: "city_famagusta"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.55, 36.52],
                    [31.16667, 36.25],
                    [31.5, 36.25],
                    [32.08333, 35.66667],
                    [31.75, 35.5],
                    [31.75, 34.66667],
                    [32.16667, 34.25],
                    [33.33333, 34.25],
                    [33.5, 34.41667],
                    [33.94, 35.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "富安-义安",
                type: "sea",
                id: "sea_city_phuyen_city_yian_1794826077408",
                startConnection: "city_phuyen",
                endConnection: "city_yian",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [109.3, 13.09],
                    [109.75, 14],
                    [109.58333, 14.16667],
                    [109.58333, 14.66667],
                    [109.41667, 14.83333],
                    [109.41667, 15.83333],
                    [109, 15.91667],
                    [108.91667, 16.33333],
                    [108.41667, 16.83333],
                    [107.83333, 17.08333],
                    [107.66667, 17.58333],
                    [107.33333, 17.58333],
                    [107.08333, 17.83333],
                    [107.08333, 18.33333],
                    [106.83333, 18.41667],
                    [106.25, 19],
                    [105.68, 18.67],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "漂渝津-沓氏",
                type: "sea",
                id: "sea_city_piaoyujin_city_tashi_20261117",
                startConnection: "city_piaoyujin",
                endConnection: "city_tashi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [117.6, 39.02],
                    [117.85034, 38.89103],
                    [118.97114, 38.55545],
                    [118.91667, 38.66667],
                    [119.25, 38.83333],
                    [119.66667, 39.41667],
                    [120.66667, 39.91667],
                    [121.65, 39.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "皮岛-蓬莱",
                type: "sea",
                id: "sea_city_pidao_city_dengzhou_20261024",
                startConnection: "city_pidao",
                endConnection: "city_dengzhou",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [124.6611, 39.5539],
                    [124.08333, 39.33333],
                    [123.66667, 39.41667],
                    [123.5, 38.75],
                    [122.33333, 38.75],
                    [121.83333, 38.41667],
                    [121.33333, 38.41667],
                    [120.72, 37.82],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "佩迪尔-马六甲",
                type: "sea",
                id: "sea_city_pidie_city_malacca_20261117",
                startConnection: "city_pidie",
                endConnection: "city_malacca"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [95.96, 5.38],
                    [96.5, 5.75],
                    [97.83333, 5.75],
                    [98.25, 5.33333],
                    [98.66667, 4.58333],
                    [98.76709, 3.87522],
                    [99.76381, 4.08452],
                    [100.6, 3.2],
                    [101.3128, 2.58917],
                    [102, 2],
                    [102.25, 2.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "平海卫-横屿",
                type: "sea",
                id: "sea_city_pinghaiwei_city_hengyu_1794629183660",
                startConnection: "city_pinghaiwei",
                endConnection: "city_hengyu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.34, 25.23],
                    [119.40491, 25.32789],
                    [119.8205, 25.23697],
                    [120, 25.7],
                    [120.23257, 26.07852],
                    [119.99542, 26.43492],
                    [119.82788, 26.50376],
                    [119.83337, 26.60572],
                    [119.7, 26.77],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "平海卫-艋舺",
                type: "sea",
                id: "sea_city_pinghaiwei_city_mengjia_1794629187915",
                startConnection: "city_pinghaiwei",
                endConnection: "city_mengjia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.34, 25.23],
                    [119.40491, 25.32789],
                    [119.8205, 25.23697],
                    [120.66667, 25.58333],
                    [121, 25.75],
                    [121.5, 25.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "平海卫-澎湖",
                type: "sea",
                id: "sea_city_pinghaiwei_city_penghu_1794629194625",
                startConnection: "city_pinghaiwei",
                endConnection: "city_penghu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.34, 25.23],
                    [119.52371, 24.70771],
                    [120, 23.91254],
                    [119.5, 23.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "平海卫-承天",
                type: "sea",
                id: "sea_city_pinghaiwei_city_tainan_20261117",
                startConnection: "city_pinghaiwei",
                endConnection: "city_tainan"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.34, 25.23],
                    [119.52371, 24.70771],
                    [120, 23.91253],
                    [119.87732, 23.01402],
                    [120.2, 22.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "平海卫-龙溪",
                type: "sea",
                id: "sea_city_pinghaiwei_city_zhangzhou_1794629200115",
                startConnection: "city_pinghaiwei",
                endConnection: "city_zhangzhou"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.34, 25.23],
                    [119.09513, 24.64596],
                    [118.5466, 24.4709],
                    [118.50193, 24.36979],
                    [118.13736, 24.39213],
                    [117.65, 24.51],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "比萨-卡利亚里",
                type: "sea",
                id: "sea_city_pisa_city_cagliari_20261114",
                startConnection: "city_pisa",
                endConnection: "city_cagliari"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.4, 43.72],
                    [10.02778, 43.13986],
                    [10.0451, 42.8531],
                    [10.01493, 42.7584],
                    [9.8437, 42.221],
                    [9.94725, 41.98988],
                    [10.09003, 41.67119],
                    [10.12195, 41.59993],
                    [10.25785, 41.29661],
                    [10, 41.02],
                    [9.65, 38.9],
                    [9.12, 39.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "比萨-那不勒斯",
                type: "sea",
                id: "sea_city_pisa_city_naples_20261114",
                startConnection: "city_pisa",
                endConnection: "city_naples"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.4, 43.72],
                    [10.02778, 43.13986],
                    [10.0451, 42.8531],
                    [10.01493, 42.7584],
                    [10.1041, 42.6938],
                    [10.33587, 42.57888],
                    [10.49607, 42.49945],
                    [11.1, 42.2],
                    [11.35892, 41.99894],
                    [11.42353, 41.94877],
                    [11.54724, 41.85271],
                    [12, 41.5],
                    [13.74939, 40.93012],
                    [14.26, 40.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "波多韦洛-亚拉",
                type: "sea",
                id: "sea_city_portobelo_city_yala_1794826077443",
                startConnection: "city_portobelo",
                endConnection: "city_yala",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-79.6644, 9.5544],
                    [-80, 9.75],
                    [-79.6812, 14.20727],
                    [-79.66388, 16.0086],
                    [-79.25373, 16.84673],
                    [-78.71186, 17.95403],
                    [-78.2, 19],
                    [-77.948, 19.715],
                    [-78.58162, 20.24204],
                    [-77.34924, 20.47848],
                    [-76.85, 20.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "皇家港-哈瓦那",
                type: "sea",
                id: "sea_city_portroyal_city_havana_1793637541611",
                startConnection: "city_portroyal",
                endConnection: "city_havana",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-76.84, 17.94],
                    [-76.79993, 17.8742],
                    [-77.12402, 17.63879],
                    [-78.71186, 17.95403],
                    [-81.4389, 19.19705],
                    [-85.20565, 21.45424],
                    [-85.35004, 21.79266],
                    [-85.31146, 22.16913],
                    [-84.17422, 22.84003],
                    [-84.16667, 23.25],
                    [-83.5, 23.58333],
                    [-82.83333, 23.58333],
                    [-82.38, 23.13],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "皇家港-波多韦洛",
                type: "sea",
                id: "sea_city_portroyal_city_portobelo_20261102",
                startConnection: "city_portroyal",
                endConnection: "city_portobelo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-76.84, 17.94],
                    [-76.79993, 17.8742],
                    [-75.90058, 16.9584],
                    [-76.60406, 15.75419],
                    [-77.16329, 14.77309],
                    [-77.63872, 13.97598],
                    [-80, 9.75],
                    [-79.6644, 9.5544],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "皮洛斯-伊卡里亚",
                type: "sea",
                id: "sea_city_pylos_city_ikaria_20261117",
                startConnection: "city_pylos",
                endConnection: "city_ikaria"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [21.7, 36.91],
                    [22.39158, 36.3728],
                    [22.83815, 36.09734],
                    [23.44932, 36.07632],
                    [23.6, 36.5],
                    [23.923, 36.70719],
                    [24.10253, 36.82236],
                    [24.2489, 36.91625],
                    [24.32819, 36.96711],
                    [24.46665, 37.0503],
                    [24.63662, 37.15241],
                    [24.7035, 37.1926],
                    [24.83076, 37.26906],
                    [24.95974, 37.34657],
                    [25.01586, 37.33031],
                    [25.14568, 37.29271],
                    [26.15, 37.6],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "皮洛斯-扎金索斯",
                type: "sea",
                id: "sea_city_pylos_city_zakynthos_1794822059164",
                startConnection: "city_pylos",
                endConnection: "city_zakynthos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [21.7, 36.91],
                    [21, 36.91667],
                    [20.66667, 36.91667],
                    [20.58333, 37.16667],
                    [20.9, 37.78],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "刺桐-海阳",
                type: "sea",
                id: "sea_city_qingjingsi_city_haiyang_1793853817184",
                startConnection: "city_qingjingsi",
                endConnection: "city_haiyang"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [118.5833, 24.9],
                    [119.16667, 24.58333],
                    [119, 24.25],
                    [118.5, 24.08333],
                    [118, 23.41667],
                    [117.16667, 23.08333],
                    [116.6394, 23.6697],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "刺桐-番禺",
                type: "sea",
                id: "sea_city_qingjingsi_city_panyu_1793616000001",
                startConnection: "city_qingjingsi",
                endConnection: "city_panyu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [118.5833, 24.9],
                    [119.16667, 24.58333],
                    [119, 24.25],
                    [118.5, 24.08333],
                    [118, 23.41667],
                    [117.16667, 23.08333],
                    [116.83333, 22.58333],
                    [116.5, 22.58333],
                    [115.83333, 22.25],
                    [115, 22.25],
                    [114.5, 21.58333],
                    [114.1, 21.7],
                    [113.85544, 22.03473],
                    [113.69339, 22.23826],
                    [113.75341, 22.47214],
                    [113.68515, 22.70399],
                    [113.26, 23.12],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "宁波-上海",
                type: "sea",
                id: "sea_city_qingyuan_zj_city_shanghai_20261117",
                startConnection: "city_qingyuan_zj",
                endConnection: "city_shanghai"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.54, 29.87],
                    [121.92627, 30.25432],
                    [121.47, 31.23],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "宁波-首里",
                type: "sea",
                id: "sea_city_qingyuan_zj_city_shuri_1793609800033",
                startConnection: "city_qingyuan_zj",
                endConnection: "city_shuri",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.54, 29.87],
                    [121.86, 30.06],
                    [122.25, 30.22],
                    [122.87891, 30.34936],
                    [122.87521, 30.18193],
                    [124.89169, 29.08143],
                    [125.52859, 28.38821],
                    [127.58898, 26.40071],
                    [127.72, 26.22],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "小葛兰-古里",
                type: "sea",
                id: "sea_city_quilon_city_guli_1793863721276",
                startConnection: "city_quilon",
                endConnection: "city_guli"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [76.6, 8.88],
                    [75.75, 9.16667],
                    [75.75, 9.83333],
                    [75.41667, 10.33333],
                    [75.78, 11.25],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "小葛兰-加勒",
                type: "sea",
                id: "sea_city_quilon_city_jiale_1793863694890",
                startConnection: "city_quilon",
                endConnection: "city_jiale"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [76.6, 8.88],
                    [77, 8],
                    [78.86886, 6.67493],
                    [80.1, 5.8],
                    [80.21, 6.05],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "拉古萨-拉文纳",
                type: "sea",
                id: "sea_city_ragusa_city_ravenna_1788855050388",
                startConnection: "city_ragusa",
                endConnection: "city_ravenna",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.09, 42.65],
                    [17.84558, 42.42964],
                    [16.61125, 42.76362],
                    [16.3202, 43.08481],
                    [16.3457, 43.2385],
                    [15.94082, 43.04932],
                    [15.70477, 42.93903],
                    [15.50847, 42.84731],
                    [15.30127, 42.75049],
                    [15.41667, 42.66667],
                    [15.16667, 42.58333],
                    [14.83333, 42.75],
                    [14.25, 43.33333],
                    [14.08333, 43.83333],
                    [13.83333, 44.08333],
                    [13.66667, 44.08333],
                    [13.33333, 44.41667],
                    [13, 44.41667],
                    [12.2, 44.41],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "复活节岛-利马",
                type: "sea",
                id: "sea_city_rapanui_city_lima_1793637224681",
                startConnection: "city_rapanui",
                endConnection: "city_lima",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-109.36, -27.11],
                    [-109.47189, -27.20579],
                    [-107.24653, -27.42404],
                    [-105.00011, -25.27668],
                    [-104.7972, -25.085],
                    [-100, -20],
                    [-98.75275, -20.01726],
                    [-96.26904, -20.05164],
                    [-95.0004, -20.0692],
                    [-90, -20],
                    [-86.33737, -16.48918],
                    [-85.00019, -15.17039],
                    [-80, -10],
                    [-77.7, -12],
                    [-77.04, -12.05],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "复活节岛-大溪地",
                type: "sea",
                id: "sea_city_rapanui_city_tahiti_1793632000002",
                startConnection: "city_rapanui",
                endConnection: "city_tahiti",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-109.36, -27.11],
                    [-109.99922, -27.23997],
                    [-110, -30],
                    [-112.91761, -30.05455],
                    [-115.0005, -30.0935],
                    [-120, -30],
                    [-125.0005, -30.0935],
                    [-130, -30],
                    [-135.03194, -25.2466],
                    [-140, -20],
                    [-149.43, -17.65],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "复活节岛-瓦尔帕莱索",
                type: "sea",
                id: "sea_city_rapanui_city_valparaiso_1794826077488",
                startConnection: "city_rapanui",
                endConnection: "city_valparaiso",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-109.36, -27.11],
                    [-109.47189, -27.20579],
                    [-107.24653, -27.42404],
                    [-100, -30],
                    [-95.0005, -30.0935],
                    [-94.41689, -30.08259],
                    [-90, -30],
                    [-89.14817, -30.01593],
                    [-85.0005, -30.0935],
                    [-80, -30],
                    [-74.2052, -32.21993],
                    [-72, -33],
                    [-71.62, -33.04],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "拉文纳-萨洛纳",
                type: "sea",
                id: "sea_city_ravenna_city_salona_1794826077321",
                startConnection: "city_ravenna",
                endConnection: "city_salona",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.2, 44.41],
                    [13, 44.41667],
                    [13.33333, 44.41667],
                    [13.66667, 44.08333],
                    [13.83333, 44.08333],
                    [14.08333, 43.83333],
                    [14.25, 43.33333],
                    [14.83333, 42.75],
                    [15.16667, 42.58333],
                    [15.41667, 42.66667],
                    [15.30127, 42.75049],
                    [15.50847, 42.84731],
                    [15.70477, 42.93903],
                    [15.94082, 43.04932],
                    [16.3457, 43.2385],
                    [16.41849, 43.34217],
                    [16.41606, 43.4885],
                    [16.48, 43.54],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗勇-吞武里",
                type: "sea",
                id: "sea_city_rayong_city_tunwuli_1794826077219",
                startConnection: "city_rayong",
                endConnection: "city_tunwuli",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [101.28, 12.68],
                    [101.11296, 12.26217],
                    [100.70618, 12.57333],
                    [100.60043, 12.9711],
                    [100.53, 13.68],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "雷亚尔港-阿卡普尔科",
                type: "sea",
                id: "sea_city_realejo_city_acapulco_1793854797011",
                startConnection: "city_realejo",
                endConnection: "city_acapulco"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-87.17, 12.54],
                    [-88.1, 12.7],
                    [-89.5, 13.1],
                    [-90, 13.08333],
                    [-90.83333, 13.58333],
                    [-91.83333, 13.58333],
                    [-92.5, 14.08333],
                    [-92.66667, 14.08333],
                    [-94.16667, 15.58333],
                    [-94.5, 15.75],
                    [-95, 15.75],
                    [-95.16667, 15.58333],
                    [-95.5, 15.58333],
                    [-96.16667, 15.25],
                    [-97, 15.25],
                    [-97.16667, 15.41667],
                    [-98.16667, 15.58333],
                    [-98.66667, 15.91667],
                    [-99, 15.91667],
                    [-99.33333, 16.25],
                    [-99.92, 16.85],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗得城-哈利卡纳苏斯",
                type: "sea",
                id: "sea_city_rhodes_city_halikanasu_20261117",
                startConnection: "city_rhodes",
                endConnection: "city_halikanasu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.22, 36.44],
                    [27.40186, 36.52023],
                    [27.40567, 36.63869],
                    [27.345, 36.70099],
                    [27.43, 37.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗得城-考诺斯",
                type: "sea",
                id: "sea_city_rhodes_city_kaunos_20261117",
                startConnection: "city_rhodes",
                endConnection: "city_kaunos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.22, 36.44],
                    [28.24057, 36.47869],
                    [28.62, 36.83],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "罗得城-法塞利斯",
                type: "sea",
                id: "sea_city_rhodes_city_phaselis_20261117",
                startConnection: "city_rhodes",
                endConnection: "city_phaselis"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [28.22, 36.44],
                    [28.66667, 36.08333],
                    [29, 35.75],
                    [30, 35.75],
                    [30.16667, 35.91667],
                    [30.83333, 35.91667],
                    [30.55, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里伯-奥斯陆",
                type: "sea",
                id: "sea_city_ribe_city_oslo_1794821608949",
                startConnection: "city_ribe",
                endConnection: "city_oslo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [8.76, 55.33],
                    [7.75, 55.16667],
                    [7.58333, 55.33333],
                    [7.58333, 57],
                    [7.5683, 57.2695],
                    [8.05, 57.95],
                    [9.6, 58.6],
                    [9.80222, 58.69192],
                    [9.94527, 58.75694],
                    [10.00931, 58.78605],
                    [10.04925, 58.8042],
                    [10.49944, 59.00884],
                    [10.7, 59.1],
                    [10.58395, 59.26588],
                    [10.56267, 59.44577],
                    [10.64129, 59.57451],
                    [10.60421, 59.68213],
                    [10.54604, 59.80694],
                    [10.64987, 59.88532],
                    [10.75, 59.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里贝拉-安格拉",
                type: "sea",
                id: "sea_city_ribeira_city_angra_1793854347320",
                startConnection: "city_ribeira",
                endConnection: "city_angra"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-23.6, 14.92],
                    [-23.3185, 15.2424],
                    [-23.71396, 15.52399],
                    [-23.3439, 16.2512],
                    [-21.0708, 20.5041],
                    [-20.89753, 20.8085],
                    [-19.93908, 22.49228],
                    [-18.76187, 24.56037],
                    [-18.9639, 25.5045],
                    [-19.3099, 27.00577],
                    [-19.59397, 28.23828],
                    [-20, 30],
                    [-21.36787, 33.14949],
                    [-21.53436, 33.53282],
                    [-21.8329, 34.2202],
                    [-22.29637, 34.72547],
                    [-22.38669, 34.82394],
                    [-23.89103, 36.40917],
                    [-24.83333, 36.58333],
                    [-25.75, 36.66667],
                    [-25.75, 37.33333],
                    [-26.41667, 37.5],
                    [-26.33333, 38.41667],
                    [-27.22, 38.66],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里贝拉-马提尼克",
                type: "sea",
                id: "sea_city_ribeira_city_martinique_1793854533812",
                startConnection: "city_ribeira",
                endConnection: "city_martinique"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-23.6, 14.92],
                    [-23.4118, 14.7267],
                    [-24.52672, 13.9268],
                    [-26.84997, 12.25999],
                    [-30, 10],
                    [-33.14718, 10.0231],
                    [-34.9998, 10.0367],
                    [-35.93098, 10.02986],
                    [-36.07644, 10.0288],
                    [-40, 10],
                    [-44.9998, 10.0367],
                    [-46.84723, 10.02314],
                    [-50, 10],
                    [-57.94311, 12.47894],
                    [-58.93034, 12.78704],
                    [-59.5983, 12.9955],
                    [-59.77936, 13.31747],
                    [-61.1818, 14.45841],
                    [-61.07, 14.6],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "里贝拉-奥林达",
                type: "sea",
                id: "sea_city_ribeira_city_olinda_1793854483173",
                startConnection: "city_ribeira",
                endConnection: "city_olinda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-23.6, 14.92],
                    [-23.4118, 14.7267],
                    [-24.52672, 13.9268],
                    [-25.5208, 11.9733],
                    [-26.33285, 10.31948],
                    [-27.63021, 7.67726],
                    [-29.22294, 4.35903],
                    [-29.6971, 3.3712],
                    [-30.00016, 2.73349],
                    [-30.87662, 0.88925],
                    [-31.29923, -0.00001],
                    [-31.746, -0.9401],
                    [-32.84908, -3.2547],
                    [-33.8, -5.25],
                    [-33.97522, -6.95914],
                    [-34.20593, -8.09186],
                    [-34.86, -8.01],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "鲁斯皮纳-巴塞罗那",
                type: "sea",
                id: "sea_city_ruspina_city_barcelona_20261117",
                startConnection: "city_ruspina",
                endConnection: "city_barcelona"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [10.82, 35.76],
                    [11.25, 36.33333],
                    [11.21521, 36.60331],
                    [11.3579, 36.7887],
                    [11.03681, 37.34663],
                    [11, 37.5],
                    [10.34115, 37.78447],
                    [9.78007, 38.02673],
                    [8.92653, 38.39526],
                    [8.4301, 38.6096],
                    [7.531, 38.98023],
                    [6.26684, 39.50134],
                    [5.0654, 39.9966],
                    [4.66177, 40.20167],
                    [4.0018, 40.53698],
                    [3.45052, 40.81707],
                    [2.98328, 41.05446],
                    [2.17, 41.38],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣瓦莱里-伦敦",
                type: "sea",
                id: "sea_city_saint_valery_city_lundun_20261114",
                startConnection: "city_saint_valery",
                endConnection: "city_lundun"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [1.63, 50.19],
                    [1.11726, 50.56351],
                    [1.27175, 50.76344],
                    [1.3, 50.8],
                    [1.4983, 50.96112],
                    [1.64848, 51.07244],
                    [1.86898, 51.23589],
                    [1.47457, 51.4679],
                    [0.8262, 51.5038],
                    [0.5034, 51.4996],
                    [0.4499, 51.479],
                    [0.4265, 51.4482],
                    [0.3441, 51.45],
                    [0.3126, 51.4722],
                    [0.2137, 51.4867],
                    [-0.12, 51.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣赫勒拿-罗安达",
                type: "sea",
                id: "sea_city_sainthelena_city_luanda_1793660000006",
                startConnection: "city_sainthelena",
                endConnection: "city_luanda"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-5.71, -15.96],
                    [-5.7249, -15.8556],
                    [-5.02809, -15.14288],
                    [-1.10048, -11.1256],
                    [0, -10],
                    [3.73965, -9.72029],
                    [6.0084, -9.5506],
                    [7.40747, -9.42203],
                    [7.60149, -9.4042],
                    [12, -9],
                    [13.07373, -8.55929],
                    [13.2344, -8.8383],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣赫勒拿-里贝拉",
                type: "sea",
                id: "sea_city_sainthelena_city_ribeira_1793854287094",
                startConnection: "city_sainthelena",
                endConnection: "city_ribeira"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-5.71, -15.96],
                    [-5.7249, -15.8556],
                    [-5.02809, -15.14288],
                    [-7.5827, -12.5384],
                    [-10, -10],
                    [-9.9997, -5.0004],
                    [-10, -0.00002],
                    [-13.4277, 5.5302],
                    [-17, 11],
                    [-19.9826, 13.0051],
                    [-21.7491, 14.17299],
                    [-23, 15],
                    [-23.6, 14.92],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣赫勒拿-萨尔瓦多",
                type: "sea",
                id: "sea_city_sainthelena_city_salvador_1793660000005",
                startConnection: "city_sainthelena",
                endConnection: "city_salvador"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-5.71, -15.96],
                    [-5.7249, -15.8556],
                    [-6.62518, -16.72836],
                    [-10, -20],
                    [-12.08867, -20.02891],
                    [-15.0004, -20.0692],
                    [-20, -20],
                    [-25.0004, -20.0692],
                    [-30, -20],
                    [-33.1245, -16.4971],
                    [-34.76584, -14.63076],
                    [-36.2, -13],
                    [-38.11157, -13.18112],
                    [-38.51, -12.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "萨洛纳-安科纳",
                type: "sea",
                id: "sea_city_salona_city_ancona_1794820871558",
                startConnection: "city_salona",
                endConnection: "city_ancona"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [16.48, 43.54],
                    [16.41606, 43.4885],
                    [16.41849, 43.34217],
                    [16.3457, 43.2385],
                    [15.94082, 43.04932],
                    [15.36202, 43.53165],
                    [15.24138, 43.54306],
                    [14.66401, 43.60154],
                    [14.52538, 43.61558],
                    [13.52, 43.62],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "萨洛纳-威尼斯",
                type: "sea",
                id: "sea_city_salona_city_venice_1794826077330",
                startConnection: "city_salona",
                endConnection: "city_venice",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [16.48, 43.54],
                    [16.41606, 43.4885],
                    [16.41849, 43.34217],
                    [16.3457, 43.2385],
                    [15.94082, 43.04932],
                    [15.70477, 42.93903],
                    [15.50847, 42.84731],
                    [15.30127, 42.75049],
                    [15.25, 42.83333],
                    [15.25, 43.16667],
                    [15, 43.41667],
                    [14.33333, 43.75],
                    [13.66667, 44.41667],
                    [13.5, 44.41667],
                    [13, 45.08333],
                    [12.31, 45.44],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "萨尔瓦多-里贝拉",
                type: "sea",
                id: "sea_city_salvador_city_ribeira_1793854519145",
                startConnection: "city_salvador",
                endConnection: "city_ribeira"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-38.51, -12.97],
                    [-37.58333, -12.83333],
                    [-36.91667, -11.5],
                    [-35.91667, -10.66667],
                    [-35.91667, -10.5],
                    [-35.07385, -9.8498],
                    [-34.20593, -8.09186],
                    [-33.97522, -6.95914],
                    [-33.8, -5.25],
                    [-32.84908, -3.2547],
                    [-31.746, -0.9401],
                    [-31.29923, -0.00001],
                    [-30.87662, 0.88925],
                    [-30.00016, 2.73349],
                    [-29.6971, 3.3712],
                    [-29.22294, 4.35903],
                    [-27.63021, 7.67726],
                    [-26.33285, 10.31948],
                    [-25.5208, 11.9733],
                    [-24.52672, 13.9268],
                    [-23.4118, 14.7267],
                    [-23.6, 14.92],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣胡利安港-菲利普王城",
                type: "sea",
                id: "sea_city_sanjulian_city_felipe_1793854621894",
                startConnection: "city_sanjulian",
                endConnection: "city_felipe"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-67.72, -49.31],
                    [-67.41667, -50.16667],
                    [-67.66667, -50.41667],
                    [-68.5, -50.58333],
                    [-68.75, -50.83333],
                    [-68.41667, -51.5],
                    [-68.08333, -51.83333],
                    [-68.08333, -52.33333],
                    [-68, -52.4],
                    [-68.55342, -52.47933],
                    [-69.17541, -52.36218],
                    [-70.45, -52.7501],
                    [-70.67779, -53.3866],
                    [-70.92, -53.64],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣维森特-布宜诺斯艾利斯",
                type: "sea",
                id: "sea_city_saovicente_city_buenosaires_20261102",
                startConnection: "city_saovicente",
                endConnection: "city_buenosaires",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-46.39, -23.96],
                    [-46.33333, -24.41667],
                    [-46.83333, -24.91667],
                    [-47.33333, -25.08333],
                    [-48.08333, -26],
                    [-48.28903, -26.18132],
                    [-47.9, -27.8],
                    [-49.5, -30.5],
                    [-49.574, -32.00543],
                    [-49.91262, -32.28269],
                    [-51.3026, -33.4208],
                    [-54.6, -35.25],
                    [-56.5, -35.1],
                    [-58.38, -34.6],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣维森特-卡布弗里乌",
                type: "sea",
                id: "sea_city_saovicente_city_kabufoliwu_1788856078051",
                startConnection: "city_saovicente",
                endConnection: "city_kabufoliwu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-46.39, -23.96],
                    [-46.33333, -24.41667],
                    [-45.5, -24.41667],
                    [-45.33333, -24.25],
                    [-45, -24.25],
                    [-44.66667, -23.75],
                    [-43.83333, -23.58333],
                    [-43.66667, -23.41667],
                    [-41.66667, -23.41667],
                    [-42.03, -22.88],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "上海-星主厅",
                type: "sea",
                id: "sea_city_shanghai_city_xingzhuting_1793609800024",
                startConnection: "city_shanghai",
                endConnection: "city_xingzhuting",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.47, 31.23],
                    [121.83975, 31.2586],
                    [122.9, 31.3],
                    [125.34383, 32.98374],
                    [126.03516, 33.45436],
                    [126.5215, 33.5131],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "上海-舟山",
                type: "sea",
                id: "sea_city_shanghai_city_zhoushan_1794826077226",
                startConnection: "city_shanghai",
                endConnection: "city_zhoushan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.47, 31.23],
                    [121.92627, 30.25432],
                    [122.11, 30.02],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣奥古斯丁-亚拉",
                type: "sea",
                id: "sea_city_shengaogusiding_city_yala_20261117",
                startConnection: "city_shengaogusiding",
                endConnection: "city_yala"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-81.313, 29.897],
                    [-81.1137, 29.9152],
                    [-80.7948, 29.0791],
                    [-80.4402, 28.4472],
                    [-80.4347, 28.4248],
                    [-80.4249, 28.3836],
                    [-80.2419, 27.9097],
                    [-80.0986, 27.5819],
                    [-80.0488, 27.4715],
                    [-79.9479, 27.1678],
                    [-79.8904, 26.7929],
                    [-79.8891, 26.6483],
                    [-79.9385, 26.0985],
                    [-79.9386, 25.9805],
                    [-79.815, 25.7903],
                    [-79.9482, 25.3329],
                    [-80.0286, 25.1157],
                    [-79.5, 24.58333],
                    [-79.16667, 24.58333],
                    [-79, 24.25],
                    [-78.83333, 24.25],
                    [-78.25, 23.66667],
                    [-78.16667, 23.25],
                    [-77.5, 23.25],
                    [-76.83333, 23.58333],
                    [-76.41667, 23],
                    [-76.41667, 22.16667],
                    [-76.25, 22],
                    [-76.18277, 21.88947],
                    [-76.85, 20.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣多明各-皇家港",
                type: "sea",
                id: "sea_city_shengduomingge_city_portroyal_1793637518932",
                startConnection: "city_shengduomingge",
                endConnection: "city_portroyal",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-69.8868, 18.4715],
                    [-70.09277, 18.10931],
                    [-70.88928, 18.05187],
                    [-71.37796, 17.39984],
                    [-73, 17.3],
                    [-75.40828, 17.8011],
                    [-76.47034, 17.7016],
                    [-76.84, 17.94],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣彼得堡-格但斯克",
                type: "sea",
                id: "sea_city_shengpidebao_city_gdansk_20261114",
                startConnection: "city_shengpidebao",
                endConnection: "city_gdansk"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.3162, 59.9387],
                    [30.17258, 59.92061],
                    [27.89978, 60.17977],
                    [27.12524, 59.95226],
                    [26.24085, 59.97151],
                    [24.7, 59.8],
                    [24.01142, 59.70163],
                    [22.6, 59.5],
                    [20.6, 58.2],
                    [20.34353, 57.30853],
                    [20.32616, 56.46855],
                    [20.31196, 55.76764],
                    [20.33333, 55.75],
                    [20, 55.41667],
                    [19.5, 55.41667],
                    [19.16667, 54.91667],
                    [18.64, 54.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣彼得堡-柯尼斯堡",
                type: "sea",
                id: "sea_city_shengpidebao_city_kenisibao_1793164989650",
                startConnection: "city_shengpidebao",
                endConnection: "city_kenisibao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.3162, 59.9387],
                    [30.17258, 59.92061],
                    [27.89978, 60.17977],
                    [27.12524, 59.95226],
                    [26.24085, 59.97151],
                    [24.7, 59.8],
                    [24.01142, 59.70163],
                    [22.6, 59.5],
                    [20.6, 58.2],
                    [20.34353, 57.30853],
                    [20.32616, 56.46855],
                    [20.31196, 55.76764],
                    [19, 55],
                    [19.94139, 54.61513],
                    [20.51, 54.71],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣彼得堡-里加",
                type: "sea",
                id: "sea_city_shengpidebao_city_liga_20261114",
                startConnection: "city_shengpidebao",
                endConnection: "city_liga"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.3162, 59.9387],
                    [30.17258, 59.92061],
                    [27.89978, 60.17977],
                    [27.12524, 59.95226],
                    [26.24085, 59.97151],
                    [24.7, 59.8],
                    [24.01142, 59.70163],
                    [22.6, 59.5],
                    [23.4241, 58.605],
                    [23.64807, 57.93527],
                    [22.6593, 57.8769],
                    [23.99414, 57.11239],
                    [24.1, 56.95],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣彼得堡-罗斯托克",
                type: "sea",
                id: "sea_city_shengpidebao_city_rostock_20261114",
                startConnection: "city_shengpidebao",
                endConnection: "city_rostock"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.3162, 59.9387],
                    [30.17258, 59.92061],
                    [27.89978, 60.17977],
                    [27.12524, 59.95226],
                    [26.24085, 59.97151],
                    [24.7, 59.8],
                    [24.01142, 59.70163],
                    [22.6, 59.5],
                    [20.6, 58.2],
                    [18.11853, 56.64503],
                    [17, 56.4],
                    [16.20997, 55.95455],
                    [15.80658, 55.72711],
                    [14.37466, 55.22903],
                    [13.9, 55],
                    [13.52214, 54.88886],
                    [12.86107, 54.6949],
                    [12.2, 54.5],
                    [12.13, 54.09],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣彼得堡-什切青",
                type: "sea",
                id: "sea_city_shengpidebao_city_shiqieqing_20261117",
                startConnection: "city_shengpidebao",
                endConnection: "city_shiqieqing"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.3162, 59.9387],
                    [30.17258, 59.92061],
                    [27.89978, 60.17977],
                    [27.12524, 59.95226],
                    [26.24085, 59.97151],
                    [24.7, 59.8],
                    [24.01142, 59.70163],
                    [22.6, 59.5],
                    [20.6, 58.2],
                    [18.11853, 56.64503],
                    [17, 56.4],
                    [16.74077, 55.93291],
                    [15.66667, 55.75],
                    [15.58333, 55],
                    [15.41667, 54.83333],
                    [15.75, 54.83333],
                    [15.32442, 54.52058],
                    [14.4, 54.4],
                    [14.55, 53.43],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "圣彼得堡-斯德哥尔摩",
                type: "sea",
                id: "sea_city_shengpidebao_city_sidedegelmo_1787916465357",
                startConnection: "city_shengpidebao",
                endConnection: "city_sidedegelmo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [30.3162, 59.9387],
                    [30.17258, 59.92061],
                    [27.89978, 60.17977],
                    [27.12524, 59.95226],
                    [26.24085, 59.97151],
                    [24.7, 59.8],
                    [24.01142, 59.70163],
                    [23.127, 59.7545],
                    [22.19298, 59.66959],
                    [19.91128, 59.31207],
                    [19.61991, 58.97703],
                    [18.06, 59.32],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "石臼岛-文登",
                type: "sea",
                id: "sea_city_shijiudao_city_wendeng_20261117",
                startConnection: "city_shijiudao",
                endConnection: "city_wendeng"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.55, 35.42],
                    [120.33333, 35.41667],
                    [120.66667, 35.58333],
                    [121.16667, 35.58333],
                    [121.33333, 35.91667],
                    [121.66667, 35.91667],
                    [121.83333, 36.41667],
                    [122.05, 37.2],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "石臼岛-乌骨岛",
                type: "sea",
                id: "sea_city_shijiudao_city_wugudao_20261117",
                startConnection: "city_shijiudao",
                endConnection: "city_wugudao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.55, 35.42],
                    [120.33333, 35.41667],
                    [120.66667, 35.58333],
                    [121.16667, 35.58333],
                    [121.33333, 35.91667],
                    [121.66667, 35.91667],
                    [121.83333, 36.41667],
                    [122.5, 36.41667],
                    [122.91667, 36.66667],
                    [122.91667, 37],
                    [123.08333, 37.16667],
                    [123.08333, 37.83333],
                    [122.66667, 37.91667],
                    [122.5, 38.08333],
                    [121.5, 38.08333],
                    [120.9, 38.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "下田-鸟羽",
                type: "sea",
                id: "sea_city_shimoda_city_toba_1793853627188",
                startConnection: "city_shimoda",
                endConnection: "city_toba"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [138.95, 34.68],
                    [138.5, 34.25],
                    [137.33333, 34.25],
                    [136.84, 34.48],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "什切青-里加",
                type: "sea",
                id: "sea_city_shiqieqing_city_liga_1793164989692",
                startConnection: "city_shiqieqing",
                endConnection: "city_liga",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.55, 53.43],
                    [14.4, 54.4],
                    [15.32442, 54.52058],
                    [15.75, 54.83333],
                    [15.41667, 54.83333],
                    [15.58333, 55],
                    [15.66667, 55.75],
                    [16.74077, 55.93291],
                    [17, 56.4],
                    [18.11853, 56.64503],
                    [20.34353, 57.30853],
                    [21.60461, 57.70708],
                    [22.6593, 57.8769],
                    [23.99414, 57.11239],
                    [24.1, 56.95],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "什切青-维斯比",
                type: "sea",
                id: "sea_city_shiqieqing_city_weishibi_1793609800031",
                startConnection: "city_shiqieqing",
                endConnection: "city_weishibi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [14.55, 53.43],
                    [14.4, 54.4],
                    [15.32442, 54.52058],
                    [15.75, 54.83333],
                    [15.41667, 54.83333],
                    [15.58333, 55],
                    [15.66667, 55.75],
                    [16.83333, 55.91667],
                    [17.5, 56.91667],
                    [18.29, 57.64],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "首里-赤木名城",
                type: "sea",
                id: "sea_city_shuri_city_akakinagusuku_1793854963834",
                startConnection: "city_shuri",
                endConnection: "city_akakinagusuku"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [127.72, 26.22],
                    [127.83691, 25.98027],
                    [128.55131, 26.83369],
                    [129.92445, 28.48586],
                    [129.674, 28.454],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "斯德哥尔摩-维斯比",
                type: "sea",
                id: "sea_city_sidedegelmo_city_weishibi_1793609800007",
                startConnection: "city_sidedegelmo",
                endConnection: "city_weishibi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.06, 59.32],
                    [19.61991, 58.97703],
                    [18.82824, 58.35186],
                    [18.29, 57.64],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "斯基亚索斯-斯库罗斯",
                type: "sea",
                id: "sea_city_skiathos_city_skyros_1794820575766",
                startConnection: "city_skiathos",
                endConnection: "city_skyros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.49, 39.16],
                    [24.1753, 38.8096],
                    [24.563, 38.904],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "斯基亚索斯-托罗尼",
                type: "sea",
                id: "sea_city_skiathos_city_torone_1794820577637",
                startConnection: "city_skiathos",
                endConnection: "city_torone"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.49, 39.16],
                    [23.38416, 39.9129],
                    [23.87919, 39.87941],
                    [23.888, 39.977],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "斯库罗斯-莱姆诺斯",
                type: "sea",
                id: "sea_city_skyros_city_lemnos_20261117",
                startConnection: "city_skyros",
                endConnection: "city_lemnos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.563, 38.904],
                    [24.90608, 39.32101],
                    [25.06, 39.88],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "索法拉-开普敦",
                type: "sea",
                id: "sea_city_sofala_city_cape_town_1793854247627",
                startConnection: "city_sofala",
                endConnection: "city_cape_town"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [34.73, -20.18],
                    [35.41667, -20.33333],
                    [35.41667, -20.83333],
                    [35.75, -21.16667],
                    [35.75, -21.5],
                    [35.91667, -21.66667],
                    [35.91667, -24.16667],
                    [35.58333, -24.83333],
                    [34.83333, -25.25],
                    [34, -25.41667],
                    [33.25, -25.83333],
                    [33.25, -27.33333],
                    [33.08333, -27.5],
                    [32.75, -28.83333],
                    [31.41667, -30],
                    [30.91667, -31],
                    [28, -33.58333],
                    [27, -34.08333],
                    [26.16667, -34.25],
                    [26, -34.41667],
                    [25.33333, -34.41667],
                    [25.16667, -34.58333],
                    [24.16667, -34.58333],
                    [24, -34.41667],
                    [22.5, -34.41667],
                    [22.16667, -34.75],
                    [20.83333, -34.75],
                    [20.5, -35.08333],
                    [19, -35.08333],
                    [18.66667, -34.75],
                    [18.4239, -33.9253],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "苏伊士-贝雷尼斯",
                type: "sea",
                id: "sea_city_suez_city_beileinisi_20261114",
                startConnection: "city_suez",
                endConnection: "city_beileinisi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [32.55, 29.97],
                    [32.56, 29.88],
                    [32.65, 29.5],
                    [32.92, 29],
                    [33.32, 28.35],
                    [33.65, 27.95],
                    [34.05, 27.55],
                    [34.5, 27.41667],
                    [34.66667, 26.75],
                    [35.25, 26.66667],
                    [35.25, 26],
                    [35.08333, 25.83333],
                    [35.25, 25.66667],
                    [35.25, 25.33333],
                    [35.75, 24.83333],
                    [35.75, 24.66667],
                    [35.48, 23.91],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "苏伊士-吉达",
                type: "sea",
                id: "sea_city_suez_city_jida_20261114",
                startConnection: "city_suez",
                endConnection: "city_jida"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [32.55, 29.97],
                    [32.56, 29.88],
                    [32.65, 29.5],
                    [32.92, 29],
                    [33.32, 28.35],
                    [33.65, 27.95],
                    [34.05, 27.55],
                    [34.5, 27.41667],
                    [34.83333, 27.41667],
                    [35.75, 26.33333],
                    [35.91667, 26],
                    [35.91667, 25.33333],
                    [36.33333, 25.25],
                    [36.58333, 25],
                    [36.58333, 24.5],
                    [36.91667, 24.16667],
                    [36.91667, 24],
                    [37.66667, 23.75],
                    [38.08333, 23.33333],
                    [38.25, 23],
                    [38.25, 22.5],
                    [38.41667, 22.33333],
                    [38.25, 22.16667],
                    [38.25, 21.5],
                    [38.58333, 21.33333],
                    [39.19, 21.49],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "顺天-金石馆",
                type: "sea",
                id: "sea_city_suncheon_k_city_tsushima_20261024",
                startConnection: "city_suncheon_k",
                endConnection: "city_tsushima",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [127.4991, 34.9652],
                    [127.82044, 34.71001],
                    [128.16925, 34.40691],
                    [129.10062, 34.04667],
                    [129.2892, 34.2031],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "苏拉特-索姆纳特",
                type: "sea",
                id: "sea_city_surat_city_suomunate_1793623961504",
                startConnection: "city_surat",
                endConnection: "city_suomunate",
                startYear: 1615,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [72.8311, 21.1702],
                    [72.16667, 20.75],
                    [71.5, 20.41667],
                    [70, 20.41667],
                    [70.4014, 20.8878],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "大溪地-穆阿",
                type: "sea",
                id: "sea_city_tahiti_city_mua_1793638000002",
                startConnection: "city_tahiti",
                endConnection: "city_mua",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-149.43, -17.65],
                    [-149.7, -17.4],
                    [-150.51597, -17.27376],
                    [-156.23357, -16.38681],
                    [-159.99933, -15.80283],
                    [-165.08606, -15.28948],
                    [-170.7, -14.4],
                    [-173.0562, -17.715],
                    [-174, -17.58333],
                    [-173.91667, -18],
                    [-173.58333, -18.16667],
                    [-173.58333, -19],
                    [-173.91667, -19.16667],
                    [-173.91667, -20],
                    [-174.25, -20.33333],
                    [-174.25, -20.66667],
                    [-174.58333, -21],
                    [-175.12, -21.18],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "承天-艋舺",
                type: "sea",
                id: "sea_city_tainan_city_mengjia_1793865566926",
                startConnection: "city_tainan",
                endConnection: "city_mengjia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.2, 22.99],
                    [119.87732, 23.01402],
                    [120, 23.91253],
                    [120.14923, 23.993],
                    [120.40741, 24.26115],
                    [120.67957, 24.65943],
                    [120.83853, 24.8821],
                    [120.95123, 25.10974],
                    [121.27533, 25.24394],
                    [121.5, 25.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "承天-北大年",
                type: "sea",
                id: "sea_city_tainan_city_pattani_1793630766053",
                startConnection: "city_tainan",
                endConnection: "city_pattani",
                startYear: 1604,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.2, 22.99],
                    [120.14099, 22.70211],
                    [120, 22.1],
                    [117.43799, 21.92254],
                    [116.5017, 20.60111],
                    [115.84106, 19.66628],
                    [114.33833, 17.57013],
                    [112.965, 15.7278],
                    [111.47835, 12.52398],
                    [110.61863, 12.33543],
                    [109.75891, 12.14675],
                    [109.58333, 11.83333],
                    [109.58333, 11.33333],
                    [109.25, 11],
                    [109.25, 10.16667],
                    [108.5, 10.08333],
                    [108.41667, 10.33333],
                    [108.16667, 10.41667],
                    [107.16667, 9.91667],
                    [106.91667, 9.5],
                    [107.08333, 9.16667],
                    [107, 8.25],
                    [107.3207, 7.6091],
                    [104.76456, 6.12006],
                    [103.53364, 5.51118],
                    [102.42416, 6.32349],
                    [101.60568, 6.96323],
                    [101.25, 6.867],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "太宰府-五岛",
                type: "sea",
                id: "sea_city_taizaifu_city_goto_1793621542686",
                startConnection: "city_taizaifu",
                endConnection: "city_goto",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [130.52, 33.51],
                    [130.2594, 33.6615],
                    [130.26049, 33.71574],
                    [129.87247, 33.69664],
                    [129.32756, 33.4999],
                    [129.28711, 33.14215],
                    [129.35303, 32.50976],
                    [128.841, 32.6955],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "临海-刺桐",
                type: "sea",
                id: "sea_city_taizhou_zj_city_qingjingsi_1793616000013",
                startConnection: "city_taizhou_zj",
                endConnection: "city_qingjingsi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.113, 28.841],
                    [121.2, 28.79],
                    [121.29, 28.715],
                    [121.42, 28.69],
                    [121.56, 28.665],
                    [122.25, 28.16667],
                    [121.58333, 27.66667],
                    [121.58333, 27.33333],
                    [121.41667, 27.16667],
                    [121.08333, 27.0],
                    [120.91667, 26.16667],
                    [120.5, 26.08333],
                    [120.25, 25.83333],
                    [120.25, 25.16667],
                    [119.75, 24.83333],
                    [119.66667, 24.58333],
                    [119.16667, 24.58333],
                    [118.5833, 24.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "临海-宁波",
                type: "sea",
                id: "sea_city_taizhou_zj_city_qingyuan_zj_20261024",
                startConnection: "city_taizhou_zj",
                endConnection: "city_qingyuan_zj",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.113, 28.841],
                    [121.2, 28.79],
                    [121.29, 28.715],
                    [121.42, 28.69],
                    [121.56, 28.665],
                    [122.23938, 28.5797],
                    [122.5573, 29.38397],
                    [122.65251, 29.62363],
                    [122.87521, 30.18193],
                    [122.87891, 30.34936],
                    [121.61333, 30.42956],
                    [121.92627, 30.25432],
                    [121.54, 29.87],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔兰托-科孚",
                type: "sea",
                id: "sea_city_talanduo_city_kefu_1788228875492",
                startConnection: "city_talanduo",
                endConnection: "city_kefu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [17.24, 40.47],
                    [17.1, 40.4],
                    [18.1859, 39.7508],
                    [18.52063, 39.76278],
                    [18.82344, 39.77362],
                    [18.83333, 39.75],
                    [19.92, 39.62],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔兰托-锡拉库萨",
                type: "sea",
                id: "sea_city_talanduo_city_syracuse_1788228883605",
                startConnection: "city_talanduo",
                endConnection: "city_syracuse",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [17.24, 40.47],
                    [17.1, 40.4],
                    [17.4058, 39.24095],
                    [17.25857, 38.77784],
                    [16.15276, 37.90053],
                    [16.04394, 37.81419],
                    [15.9, 37.7],
                    [15.346, 37.1486],
                    [15.28, 37.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔林-柯尼斯堡",
                type: "sea",
                id: "sea_city_talin_city_kenisibao_1793164989629",
                startConnection: "city_talin",
                endConnection: "city_kenisibao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.75, 59.43],
                    [24.01142, 59.70163],
                    [22.6, 59.5],
                    [20.6, 58.2],
                    [20.34353, 57.30853],
                    [20.32616, 56.46855],
                    [20.31196, 55.76764],
                    [19, 55],
                    [19.94139, 54.61513],
                    [20.51, 54.71],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔林-斯德哥尔摩",
                type: "sea",
                id: "sea_city_talin_city_sidedegelmo_1791964396680",
                startConnection: "city_talin",
                endConnection: "city_sidedegelmo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.75, 59.43],
                    [24.01142, 59.70163],
                    [23.127, 59.7545],
                    [22.19298, 59.66959],
                    [19.91128, 59.31207],
                    [19.61991, 58.97703],
                    [18.06, 59.32],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塔拉科-帕尔马",
                type: "sea",
                id: "sea_city_tarraco_city_palma_1794629037797",
                startConnection: "city_tarraco",
                endConnection: "city_palma"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [1.25, 41.12],
                    [1.6842, 40.75613],
                    [2.34517, 40.43887],
                    [2.4306, 40.39785],
                    [2.65, 39.57],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "沓氏-蓬莱",
                type: "sea",
                id: "sea_city_tashi_city_dengzhou_20261117",
                startConnection: "city_tashi",
                endConnection: "city_dengzhou"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.65, 39.85],
                    [120.75, 39.66667],
                    [120.41667, 39.33333],
                    [120.41667, 38.83333],
                    [120, 38.25],
                    [120.72, 37.82],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "特拉布宗-潘提卡彭",
                type: "sea",
                id: "sea_city_telabuzong_city_pantika_1788229306131",
                startConnection: "city_telabuzong",
                endConnection: "city_pantika",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [39.73, 41],
                    [39.44912, 41.42386],
                    [38.84336, 42.13432],
                    [38.77977, 42.20891],
                    [37.82738, 43.3259],
                    [37.58425, 43.61106],
                    [38.19048, 43.78095],
                    [38, 44.08333],
                    [37.66667, 44.08333],
                    [37, 44.41667],
                    [36.66667, 44.75],
                    [36.47, 45.36],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "特尔德-里贝拉",
                type: "sea",
                id: "sea_city_telde_city_ribeira_1793854428193",
                startConnection: "city_telde",
                endConnection: "city_ribeira"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-15.42, 28],
                    [-15.12817, 27.99925],
                    [-18, 21],
                    [-20.5422, 18.0164],
                    [-23, 15],
                    [-23.6, 14.92],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "特罗武兰-巴达维亚",
                type: "sea",
                id: "sea_city_teluowulan_city_batavia_20261117",
                startConnection: "city_teluowulan",
                endConnection: "city_batavia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [112.37, -7.55],
                    [112.65655, -6.78054],
                    [110.88501, -6.2607],
                    [110.1639, -6.3711],
                    [106.8, -5.2],
                    [106.86813, -5.91658],
                    [106.8133, -6.1352],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "特洛伊-羊河",
                type: "sea",
                id: "sea_city_teluoyi_city_yanghe_20261117",
                startConnection: "city_teluoyi",
                endConnection: "city_yanghe"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.2389, 39.9575],
                    [26.14362, 39.99293],
                    [26.27, 40.07],
                    [26.38, 40.15],
                    [26.49, 40.255],
                    [26.6, 40.332],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "萨索斯-特洛伊",
                type: "sea",
                id: "sea_city_thasos_city_teluoyi_1794568294815",
                startConnection: "city_thasos",
                endConnection: "city_teluoyi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.711, 40.779],
                    [25.25892, 40.23204],
                    [25.63637, 40.07455],
                    [26.2389, 39.9575],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "提洛-米利都",
                type: "sea",
                id: "sea_city_tiluo_city_miletus_20261117",
                startConnection: "city_tiluo",
                endConnection: "city_miletus"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.27, 37.39],
                    [25.17263, 37.48348],
                    [25.42036, 37.64279],
                    [25.65789, 37.82153],
                    [25.76963, 37.90562],
                    [25.93489, 38.02998],
                    [25.98914, 38.08091],
                    [26.36622, 37.81339],
                    [26.54165, 37.6889],
                    [26.93833, 37.24336],
                    [27.2783, 37.5303],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "鸟羽-大阪",
                type: "sea",
                id: "sea_city_toba_city_osaka_1793853636787",
                startConnection: "city_toba",
                endConnection: "city_osaka"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [136.84, 34.48],
                    [136.99351, 34.16275],
                    [135.88989, 33.32823],
                    [135.2829, 33.47956],
                    [134.98627, 33.87498],
                    [134.85992, 34.09816],
                    [135.1, 34.37745],
                    [135.5262, 34.6873],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "托罗尼-萨索斯",
                type: "sea",
                id: "sea_city_torone_city_thasos_1794568135938",
                startConnection: "city_torone",
                endConnection: "city_thasos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.888, 39.977],
                    [24.4893, 39.94452],
                    [24.711, 40.779],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "通贝斯-瓜亚基尔",
                type: "sea",
                id: "sea_city_tumbes_city_guayaquil_1794826077191",
                startConnection: "city_tumbes",
                endConnection: "city_guayaquil",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-80.45, -3.57],
                    [-80.47485, -2.98144],
                    [-80.11093, -2.63442],
                    [-80.00931, -2.36002],
                    [-79.89, -2.19],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "吞武里-尖竹汶",
                type: "sea",
                id: "sea_city_tunwuli_city_chanthaburi_20261117",
                startConnection: "city_tunwuli",
                endConnection: "city_chanthaburi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [100.53, 13.68],
                    [100.60043, 12.9711],
                    [100.70618, 12.57333],
                    [101.02696, 11.75693],
                    [102.04102, 9.16096],
                    [102.41667, 9.66667],
                    [102.41667, 11.16667],
                    [101.75, 11.66667],
                    [101.75, 12],
                    [102.1, 12.61],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "瓦尔迪维亚-康塞普西翁",
                type: "sea",
                id: "sea_city_valdivia_city_concepcion_1793854662501",
                startConnection: "city_valdivia",
                endConnection: "city_concepcion"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-73.25, -39.81],
                    [-73.91667, -39],
                    [-74.41667, -38.66667],
                    [-74.25, -36.83333],
                    [-74.08333, -36.5],
                    [-73.41667, -36],
                    [-73.05, -36.83],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "巴伦西亚-休达",
                type: "sea",
                id: "sea_city_valencia_city_xiuta_1794826077380",
                startConnection: "city_valencia",
                endConnection: "city_xiuta",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-0.37, 39.47],
                    [0.25, 39.5],
                    [0.58333, 39.16667],
                    [0.58333, 38.5],
                    [-0.08333, 38],
                    [-0.5, 37.25],
                    [-1, 37.25],
                    [-1.33333, 37.08333],
                    [-1.83333, 36.41667],
                    [-4, 36.41667],
                    [-4.75, 36],
                    [-5.31, 35.89],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "威尼斯-拉古萨",
                type: "sea",
                id: "sea_city_venice_city_ragusa_1788229383577",
                startConnection: "city_venice",
                endConnection: "city_ragusa",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [12.31, 45.44],
                    [13, 45.08333],
                    [13.5, 44.41667],
                    [13.66667, 44.41667],
                    [14.33333, 43.75],
                    [15, 43.41667],
                    [15.25, 43.16667],
                    [15.25, 42.83333],
                    [15.30127, 42.75049],
                    [15.50847, 42.84731],
                    [15.70477, 42.93903],
                    [15.94082, 43.04932],
                    [16.3457, 43.2385],
                    [16.3202, 43.08481],
                    [16.61125, 42.76362],
                    [17.84558, 42.42964],
                    [18.09, 42.65],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "韦拉克鲁斯-哈瓦那",
                type: "sea",
                id: "sea_city_veracruz_city_havana_1793637595027",
                startConnection: "city_veracruz",
                endConnection: "city_havana",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-96.14, 19.19],
                    [-95.5, 19.25],
                    [-94.83333, 19.25],
                    [-94.5, 19.08333],
                    [-94.33333, 18.75],
                    [-94.16667, 18.91667],
                    [-93.33333, 18.91667],
                    [-92.66667, 19.25],
                    [-92, 19.25],
                    [-91.66667, 19.41667],
                    [-91.25, 19.83333],
                    [-91.25, 20.16667],
                    [-90.91667, 20.5],
                    [-90.91667, 21.5],
                    [-90.16667, 21.91667],
                    [-89.16667, 21.91667],
                    [-89, 22.08333],
                    [-86.5036, 22.10091],
                    [-86.11065, 21.85698],
                    [-85.98025, 21.86964],
                    [-85.86182, 21.844],
                    [-85.61841, 21.93585],
                    [-85.31146, 22.16913],
                    [-84.17422, 22.84003],
                    [-84.16667, 23.25],
                    [-83.5, 23.58333],
                    [-82.83333, 23.58333],
                    [-82.38, 23.13],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "韦拉克鲁斯-卡塔赫纳",
                type: "sea",
                id: "sea_city_veracruz_city_katachena_20261024",
                startConnection: "city_veracruz",
                endConnection: "city_katachena",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-96.14, 19.19],
                    [-95.5, 19.25],
                    [-94.83333, 19.25],
                    [-94.5, 19.08333],
                    [-94.33333, 18.75],
                    [-94.16667, 18.91667],
                    [-93.33333, 18.91667],
                    [-92.66667, 19.25],
                    [-92, 19.25],
                    [-91.66667, 19.41667],
                    [-91.25, 19.83333],
                    [-91.25, 20.16667],
                    [-90.91667, 20.5],
                    [-90.91667, 21.5],
                    [-90.16667, 21.91667],
                    [-89.16667, 21.91667],
                    [-89, 22.08333],
                    [-86.5036, 22.10091],
                    [-86.11065, 21.85698],
                    [-85.9021, 21.64977],
                    [-85.59991, 20.9331],
                    [-82.8698, 16.0793],
                    [-82.16605, 14.52719],
                    [-81.30559, 12.63985],
                    [-80, 9.75],
                    [-76.11059, 10.25031],
                    [-75.5442, 10.4266],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "万丹-巨港",
                type: "sea",
                id: "sea_city_wandan_city_sanfoqi_20261117",
                startConnection: "city_wandan",
                endConnection: "city_sanfoqi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [106.15, -6.0333],
                    [106.86813, -5.91658],
                    [106.8, -5.2],
                    [106.1, -3],
                    [105.90519, -2.89234],
                    [105.68628, -2.34565],
                    [105.06324, -2.16898],
                    [104.75, -2.99],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "万丹-特罗武兰",
                type: "sea",
                id: "sea_city_wandan_city_teluowulan_1793622841294",
                startConnection: "city_wandan",
                endConnection: "city_teluowulan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [106.15, -6.0333],
                    [106.86813, -5.91658],
                    [106.8, -5.2],
                    [110.1639, -6.3711],
                    [110.88501, -6.2607],
                    [112.65655, -6.78054],
                    [112.37, -7.55],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "维斯比-柯尼斯堡",
                type: "sea",
                id: "sea_city_weishibi_city_kenisibao_1793004975800",
                startConnection: "city_weishibi",
                endConnection: "city_kenisibao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [18.29, 57.64],
                    [17.7037, 57.39903],
                    [18.11853, 56.64503],
                    [18.54802, 55.85921],
                    [18.59543, 55.77274],
                    [19, 55],
                    [19.94139, 54.61513],
                    [20.51, 54.71],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "文登-鸣梁",
                type: "sea",
                id: "sea_city_wendeng_city_jindo_1788088162610",
                startConnection: "city_wendeng",
                endConnection: "city_jindo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [122.05, 37.2],
                    [121.83333, 36.41667],
                    [122.72342, 36.84163],
                    [122.78393, 35.31884],
                    [123.25249, 35.16549],
                    [125.57373, 34.15273],
                    [126.263, 34.487],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "文登-开城",
                type: "sea",
                id: "sea_city_wendeng_city_kaesong_1788088151382",
                startConnection: "city_wendeng",
                endConnection: "city_kaesong",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [122.05, 37.2],
                    [121.83333, 36.41667],
                    [122.72342, 36.84163],
                    [123.38706, 37.22935],
                    [125.5, 37.4],
                    [126.55, 37.97],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "文登-乌骨岛",
                type: "sea",
                id: "sea_city_wendeng_city_wugudao_1794826077235",
                startConnection: "city_wendeng",
                endConnection: "city_wugudao",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [122.05, 37.2],
                    [121.5, 38.08333],
                    [120.9, 38.35],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "永嘉-冶城",
                type: "sea",
                id: "sea_city_wenzhou_city_fuzhou_20261114",
                startConnection: "city_wenzhou",
                endConnection: "city_fuzhou"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.7, 28],
                    [121.08333, 27],
                    [120.91667, 26.16667],
                    [120.5, 26.08333],
                    [120.25, 25.83333],
                    [119.3, 26.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "永嘉-舟山",
                type: "sea",
                id: "sea_city_wenzhou_city_zhoushan_1794826077289",
                startConnection: "city_wenzhou",
                endConnection: "city_zhoushan",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.7, 28],
                    [121.58333, 27.33333],
                    [121.58333, 27.66667],
                    [122.25, 28.16667],
                    [122.23938, 28.5797],
                    [122.5573, 29.38397],
                    [122.65251, 29.62363],
                    [122.87521, 30.18193],
                    [122.11, 30.02],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "乌骨岛-卑沙城",
                type: "sea",
                id: "sea_city_wugudao_city_beishacheng_1794822307087",
                startConnection: "city_wugudao",
                endConnection: "city_beishacheng"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [120.9, 38.35],
                    [121.33333, 38.41667],
                    [122, 38.7],
                    [121.78, 39.09],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "青叶馆-根城",
                type: "sea",
                id: "sea_city_xiantai_city_genjo_20261024",
                startConnection: "city_xiantai",
                endConnection: "city_genjo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [140.87, 38.27],
                    [141.41667, 37.83333],
                    [141.91667, 38],
                    [141.91667, 38.5],
                    [142.41667, 39.16667],
                    [142.41667, 40],
                    [142.25, 40.16667],
                    [142.25, 40.66667],
                    [141.4644, 40.5047],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希波-奥里斯塔诺",
                type: "sea",
                id: "sea_city_xibo_city_oristano_1793164989738",
                startConnection: "city_xibo",
                endConnection: "city_oristano",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [7.76, 36.9],
                    [7.5, 37.4],
                    [7.50724, 37.7689],
                    [7.51432, 38.12993],
                    [7.51979, 38.4088],
                    [7.52511, 38.67996],
                    [7.531, 38.98023],
                    [7.54593, 39.7413],
                    [7.98426, 40.28064],
                    [8.59, 39.9],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "星主厅-鸣梁",
                type: "sea",
                id: "sea_city_xingzhuting_city_jindo_1788088176027",
                startConnection: "city_xingzhuting",
                endConnection: "city_jindo",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.5215, 33.5131],
                    [126.64315, 33.73542],
                    [126.263, 34.487],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "休达-加的斯",
                type: "sea",
                id: "sea_city_xiuta_city_jiadisi_1788228414421",
                startConnection: "city_xiuta",
                endConnection: "city_jiadisi",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-5.31, 35.89],
                    [-5.75, 35.95],
                    [-6.18, 36.15],
                    [-6.36, 36.42],
                    [-6.28, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "休达-拉巴特",
                type: "sea",
                id: "sea_city_xiuta_city_labate_1788230430319",
                startConnection: "city_xiuta",
                endConnection: "city_labate",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-5.31, 35.89],
                    [-5.75, 35.95],
                    [-8.01885, 34.5073],
                    [-7.7875, 34.07647],
                    [-7.1, 34.4],
                    [-6.822, 34.024],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "雅典-干地亚要塞",
                type: "sea",
                id: "sea_city_yadian_city_knossos_1788082742241",
                startConnection: "city_yadian",
                endConnection: "city_knossos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.72, 37.98],
                    [23.7233, 37.63137],
                    [23.96792, 37.0627],
                    [23.99954, 36.98919],
                    [24.02239, 36.93608],
                    [24.10253, 36.82236],
                    [24.34218, 36.48225],
                    [24.37519, 36.4354],
                    [24.58347, 36.41804],
                    [24.7862, 36.11617],
                    [24.75, 36],
                    [25.13, 35.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "雅典-罗得城",
                type: "sea",
                id: "sea_city_yadian_city_rhodes_20261117",
                startConnection: "city_yadian",
                endConnection: "city_rhodes"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.72, 37.98],
                    [23.88591, 37.61615],
                    [23.9657, 37.5496],
                    [24.15979, 37.35615],
                    [24.23668, 37.27952],
                    [24.45763, 37.27678],
                    [24.7035, 37.1926],
                    [24.83076, 37.26906],
                    [24.95974, 37.34657],
                    [25.01586, 37.33031],
                    [25.14568, 37.29271],
                    [25.53844, 37.28502],
                    [26.02335, 37.28312],
                    [26.21885, 36.96309],
                    [27.00278, 36.54711],
                    [27.40186, 36.52023],
                    [28.22, 36.44],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "雅典-斯库罗斯",
                type: "sea",
                id: "sea_city_yadian_city_skyros_20261117",
                startConnection: "city_yadian",
                endConnection: "city_skyros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.72, 37.98],
                    [23.88591, 37.61615],
                    [24.06365, 37.6215],
                    [24.1578, 37.5703],
                    [24.45, 37.8],
                    [24.53795, 37.90202],
                    [24.61209, 37.98802],
                    [24.6863, 38.0741],
                    [24.563, 38.904],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "雅典-提洛",
                type: "sea",
                id: "sea_city_yadian_city_tiluo_20261117",
                startConnection: "city_yadian",
                endConnection: "city_tiluo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.72, 37.98],
                    [23.88591, 37.61615],
                    [23.9657, 37.5496],
                    [24.15979, 37.35615],
                    [24.23668, 37.27952],
                    [24.45763, 37.27678],
                    [25.27, 37.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚拉-圣多明各",
                type: "sea",
                id: "sea_city_yala_city_shengduomingge_1792484957049",
                startConnection: "city_yala",
                endConnection: "city_shengduomingge",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-76.85, 20.35],
                    [-77.16667, 19.58333],
                    [-74.66667, 19.58333],
                    [-74.5, 19.75],
                    [-74, 19.75],
                    [-74.69623, 18.9156],
                    [-75, 18.5],
                    [-74.33333, 17.75],
                    [-72.33333, 17.75],
                    [-72, 17.08333],
                    [-71.33333, 17.08333],
                    [-70.75, 17.66667],
                    [-70.66667, 17.91667],
                    [-69.83333, 17.91667],
                    [-69.8868, 18.4715],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚历山大-阿里什",
                type: "sea",
                id: "sea_city_yalishanda_city_al_arish_20261117",
                startConnection: "city_yalishanda",
                endConnection: "city_al_arish"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [29.8925, 31.1975],
                    [30.07251, 31.74408],
                    [32.1, 31.7],
                    [32.39076, 31.72772],
                    [33.74144, 31.43903],
                    [33.8, 31.13],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚历山大-干地亚要塞",
                type: "sea",
                id: "sea_city_yalishanda_city_knossos_1788082853199",
                startConnection: "city_yalishanda",
                endConnection: "city_knossos",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [29.8925, 31.1975],
                    [29.45505, 31.78833],
                    [29.26535, 31.80941],
                    [28.59571, 32.64027],
                    [28.21243, 33.11581],
                    [28.07367, 33.28798],
                    [27.56827, 33.91506],
                    [27.29755, 34.25095],
                    [26.93263, 34.70372],
                    [26.86193, 34.79145],
                    [26.3941, 35.3719],
                    [25.82673, 35.71936],
                    [25.13, 35.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚历山大-推罗",
                type: "sea",
                id: "sea_city_yalishanda_city_tuile_20261117",
                startConnection: "city_yalishanda",
                endConnection: "city_tuile"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [29.8925, 31.1975],
                    [30.07251, 31.74408],
                    [32.1, 31.7],
                    [32.88603, 32.33766],
                    [33.13818, 32.54221],
                    [33.8998, 33.16007],
                    [34.8, 33],
                    [35.1962, 33.2709],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "大光-直通",
                type: "sea",
                id: "sea_city_yangon_city_thaton_1794819181436",
                startConnection: "city_yangon",
                endConnection: "city_thaton"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [96.15, 16.8],
                    [96.24985, 16.5954],
                    [96.39404, 16.41238],
                    [97.48169, 16.10915],
                    [97.08333, 15.83333],
                    [96.83333, 16.08333],
                    [96.5, 16.08333],
                    [97.367, 16.925],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚齐-淡马锡",
                type: "sea",
                id: "sea_city_yaqi_city_danmaxi_1793853929544",
                startConnection: "city_yaqi",
                endConnection: "city_danmaxi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [95.32, 5.55],
                    [96.16667, 6.08333],
                    [96.5, 5.75],
                    [97.83333, 5.75],
                    [98.25, 5.33333],
                    [98.66667, 4.58333],
                    [98.76709, 3.87522],
                    [99.76381, 4.08452],
                    [100.6, 3.2],
                    [101.3128, 2.58917],
                    [102, 2],
                    [103.6, 1.1],
                    [103.85, 1.29],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "亚齐-尼科巴",
                type: "sea",
                id: "sea_city_yaqi_city_nikoba_1793865566902",
                startConnection: "city_yaqi",
                endConnection: "city_nikoba"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [95.32, 5.55],
                    [94.9, 6.2],
                    [94.4, 7],
                    [93.9, 7.7],
                    [93.53, 8.03],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "义安-珠崖",
                type: "sea",
                id: "sea_city_yian_city_yazhou_1788856705035",
                startConnection: "city_yian",
                endConnection: "city_yazhou",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [105.68, 18.67],
                    [105.98511, 18.91148],
                    [107.28149, 18.71389],
                    [108.4606, 18.4135],
                    [108.98987, 18.43269],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "义安-云屯",
                type: "sea",
                id: "sea_city_yian_city_yuntun_1793609500001",
                startConnection: "city_yian",
                endConnection: "city_yuntun",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [105.68, 18.67],
                    [106.25, 19.0],
                    [106.25, 19.5],
                    [107.424, 21.072],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "以弗所-希马鲁塔",
                type: "sea",
                id: "sea_city_yifusuo_city_chimarros_1788854801970",
                startConnection: "city_yifusuo",
                endConnection: "city_chimarros",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.34, 37.94],
                    [25.93489, 38.02998],
                    [25.76963, 37.90562],
                    [25.94945, 37.4041],
                    [25.53, 36.965],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "以弗所-米蒂利尼",
                type: "sea",
                id: "sea_city_yifusuo_city_mytilene_20261117",
                startConnection: "city_yifusuo",
                endConnection: "city_mytilene"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.34, 37.94],
                    [25.91685, 38.13221],
                    [25.76482, 38.11541],
                    [25.76444, 38.13215],
                    [25.753, 38.63658],
                    [25.74604, 38.70373],
                    [26.555, 39.11],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "因弗内斯-卑尔根",
                type: "sea",
                id: "sea_city_yinfeineisi_city_beiergen_1793857040091",
                startConnection: "city_yinfeineisi",
                endConnection: "city_beiergen"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-4.22, 57.48],
                    [-3.4434, 57.7579],
                    [-2.95282, 57.75367],
                    [-2.8743, 58.64991],
                    [-2.6889, 58.79454],
                    [-1.64094, 59.03698],
                    [-1.18071, 59.12862],
                    [-0.17695, 59.32848],
                    [2.16243, 59.79429],
                    [4.2, 60.2],
                    [4.94449, 60.14093],
                    [5.21101, 60.18129],
                    [5.32, 60.39],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "原之辻-长崎",
                type: "sea",
                id: "sea_city_yuanzhishi_city_nagasaki_1793865566857",
                startConnection: "city_yuanzhishi",
                endConnection: "city_nagasaki"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.703, 33.791],
                    [129.32756, 33.4999],
                    [129.28711, 33.14215],
                    [129.35303, 32.50976],
                    [129.8777, 32.7555],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "原之辻-太宰府",
                type: "sea",
                id: "sea_city_yuanzhishi_city_taizaifu_1788229798481",
                startConnection: "city_yuanzhishi",
                endConnection: "city_taizaifu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.703, 33.791],
                    [130.2594, 33.6615],
                    [130.52, 33.51],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "原之辻-金石馆",
                type: "sea",
                id: "sea_city_yuanzhishi_city_tsushima_1793848032336",
                startConnection: "city_yuanzhishi",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.703, 33.791],
                    [129.73488, 34.02455],
                    [129.2892, 34.2031],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "云屯-海门",
                type: "sea",
                id: "sea_city_yuntun_city_hepu_1793609500002",
                startConnection: "city_yuntun",
                endConnection: "city_hepu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [107.424, 21.072],
                    [108.5, 21.25],
                    [109.207, 21.663],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "塞拉-亚丁",
                type: "sea",
                id: "sea_city_zeila_city_aden_1793650000013",
                startConnection: "city_zeila",
                endConnection: "city_aden"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [43.4731, 11.3533],
                    [43.91667, 11.5],
                    [43.75, 12.16667],
                    [45.33333, 12.41667],
                    [45.0187, 12.7855],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "龙溪-冶城",
                type: "sea",
                id: "sea_city_zhangzhou_city_fuzhou_1793609000005",
                startConnection: "city_zhangzhou",
                endConnection: "city_fuzhou",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [117.65, 24.51],
                    [118.13736, 24.39213],
                    [118.50193, 24.36979],
                    [118.5466, 24.4709],
                    [119.09513, 24.64596],
                    [119.42855, 24.86597],
                    [119.76196, 25.0856],
                    [119.8205, 25.23697],
                    [120, 25.7],
                    [119.85947, 26.0284],
                    [119.3, 26.07],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "龙溪-澎湖",
                type: "sea",
                id: "sea_city_zhangzhou_city_penghu_1793608020997",
                startConnection: "city_zhangzhou",
                endConnection: "city_penghu",
                startYear: -3000,
                endYear: 2000
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [117.65, 24.51],
                    [118.13736, 24.39213],
                    [118.34681, 24.018],
                    [118.72413, 23.58266],
                    [119.5, 23.5],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "舟山-钓鱼岛",
                type: "sea",
                id: "sea_city_zhoushan_city_diaoyudao_1794628451046",
                startConnection: "city_zhoushan",
                endConnection: "city_diaoyudao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [122.11, 30.02],
                    [122.87521, 30.18194],
                    [123.52395, 28.59375],
                    [123.9221, 27.60807],
                    [124.60555, 25.9109],
                    [123.83333, 25.41667],
                    [123.5, 25.75],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马加尔索斯-米利都",
                type: "sea",
                id: "sea_city_magarsos_city_miletus_1796029751558",
                startConnection: "city_magarsos",
                endConnection: "city_miletus"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.3471, 36.5458],
                    [34.67155, 36.25003],
                    [34.05184, 36.08319],
                    [33.7131, 35.99199],
                    [33, 35.8],
                    [31.53935, 35.89738],
                    [30.90509, 35.93966],
                    [30, 36],
                    [29.63557, 35.85965],
                    [27.59255, 35.86939],
                    [27.54824, 35.88019],
                    [27.2, 36.2],
                    [27.0304, 36.49851],
                    [27.00278, 36.54711],
                    [26.63588, 37.00899],
                    [26.43015, 37.26675],
                    [26.93833, 37.24336],
                    [27.2783, 37.5303],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米利都-卡里斯托斯",
                type: "sea",
                id: "sea_city_miletus_city_kalisituosi_1796029759155",
                startConnection: "city_miletus",
                endConnection: "city_kalisituosi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.2783, 37.5303],
                    [26.93833, 37.24336],
                    [26.54165, 37.6889],
                    [26.36622, 37.8134],
                    [25.98914, 38.08091],
                    [25.91685, 38.13221],
                    [25.76482, 38.11541],
                    [25.53803, 38.09035],
                    [24.99144, 38.09053],
                    [24.42, 38.01],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马加尔索斯-贝鲁特",
                type: "sea",
                id: "sea_city_magarsos_city_beirut_1796029773497",
                startConnection: "city_magarsos",
                endConnection: "city_beirut"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.3471, 36.5458],
                    [35.25, 36.16667],
                    [35.25, 35.16667],
                    [35.41667, 35],
                    [34.91667, 34.33333],
                    [35.5, 33.89],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马加尔索斯-法塞利斯",
                type: "sea",
                id: "sea_city_magarsos_city_phaselis_1796029784514",
                startConnection: "city_magarsos",
                endConnection: "city_phaselis"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.3471, 36.5458],
                    [34.67155, 36.25003],
                    [34.05184, 36.08319],
                    [33.7131, 35.99199],
                    [33, 35.8],
                    [31.63854, 36.41266],
                    [31.15896, 36.29188],
                    [30.55, 36.52],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "马加尔索斯-干地亚要塞",
                type: "sea",
                id: "sea_city_magarsos_city_knossos_1796029794871",
                startConnection: "city_magarsos",
                endConnection: "city_knossos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.3471, 36.5458],
                    [34.67155, 36.25003],
                    [34.05184, 36.08319],
                    [33.7131, 35.99199],
                    [33, 35.8],
                    [31.53935, 35.89738],
                    [30.90509, 35.93966],
                    [30, 36],
                    [29.63557, 35.85965],
                    [27.59255, 35.86939],
                    [27.54824, 35.88019],
                    [27.33718, 35.93162],
                    [27.01518, 36.01009],
                    [26.80425, 36.06149],
                    [25.82673, 35.71936],
                    [25.13, 35.33],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海参崴-胜山馆",
                type: "sea",
                id: "sea_city_haishenwai_city_katsuyama_1797593647164",
                startConnection: "city_haishenwai",
                endConnection: "city_katsuyama"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131.89, 43.12],
                    [132, 42.3],
                    [134.95662, 41.90463],
                    [135.95561, 41.77048],
                    [138.91667, 41.16667],
                    [140.0994, 41.8008],
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "朱富雷-里贝拉",
                type: "sea",
                id: "sea_city_juffure_city_ribeira_1798527600399",
                startConnection: "city_juffure",
                endConnection: "city_ribeira"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-16.38, 13.336],
                    [-16.62506, 13.53653],
                    [-17.15065, 13.51716],
                    [-17.21558, 14.59422],
                    [-17.54517, 14.55168],
                    [-18, 15],
                    [-21.29494, 15],
                    [-23, 15],
                    [-23.6, 14.92]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "朱富雷-特尔德",
                type: "sea",
                id: "sea_city_juffure_city_telde_1798527600416",
                startConnection: "city_juffure",
                endConnection: "city_telde"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-16.38, 13.336],
                    [-16.62506, 13.53653],
                    [-17.15065, 13.51716],
                    [-17.21558, 14.59422],
                    [-17.54517, 14.55168],
                    [-18, 15],
                    [-18, 21],
                    [-15.12817, 27.99925],
                    [-15.42, 28.0]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "朱富雷-埃尔米纳",
                type: "sea",
                id: "sea_city_juffure_city_elmina_1798527600433",
                startConnection: "city_juffure",
                endConnection: "city_elmina"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [-16.38, 13.336],
                    [-16.62506, 13.53653],
                    [-17.15065, 13.51716],
                    [-17.09297, 12.55625],
                    [-16.91667, 11.83333],
                    [-16.91667, 11.0],
                    [-16.66667, 10.75],
                    [-15.33333, 10.41667],
                    [-14.41667, 9.5],
                    [-14.33333, 9.08333],
                    [-14.0, 9.08333],
                    [-13.75, 8.83333],
                    [-13.75, 7.83333],
                    [-13.58333, 7.66667],
                    [-13.5, 7.25],
                    [-12.16667, 6.75],
                    [-11.66667, 6.25],
                    [-11.5, 6.25],
                    [-10.5, 5.41667],
                    [-10.33333, 5.41667],
                    [-9.5, 4.58333],
                    [-8.83333, 4.25],
                    [-8.5, 4.25],
                    [-8.33333, 4.08333],
                    [-7.0, 4.08333],
                    [-6.5, 4.41667],
                    [-5.66667, 4.58333],
                    [-5.5, 4.75],
                    [-4.5, 4.75],
                    [-4.33333, 4.91667],
                    [-4.0, 4.91667],
                    [-3.83333, 4.75],
                    [-3.16667, 4.75],
                    [-2.66667, 4.41667],
                    [-1.66667, 4.41667],
                    [-1.16667, 4.75],
                    [-1.35, 5.08]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海参崴-金石馆",
                type: "sea",
                id: "sea_city_haishenwai_city_tsushima_1798529905969",
                startConnection: "city_haishenwai",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [131.89, 43.12],
                    [131.83333, 42.41667],
                    [131.66667, 42.25],
                    [131.33333, 42.25],
                    [131.0, 41.91667],
                    [130.66667, 41.91667],
                    [130.08333, 41.33333],
                    [130.08333, 40.66667],
                    [128.41667, 39.5],
                    [128.41667, 39.33333],
                    [128.75, 39.16667],
                    [128.91667, 38.66667],
                    [129.75, 37.66667],
                    [129.75, 36.66667],
                    [129.91667, 36.5],
                    [129.91667, 35.5],
                    [129.75, 35.33333],
                    [129.75, 34.83333],
                    [129.2892, 34.2031]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希马鲁塔-提洛",
                type: "sea",
                id: "sea_city_chimarros_city_tiluo_1798530068249",
                startConnection: "city_chimarros",
                endConnection: "city_tiluo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.53, 36.965],
                    [25.27, 37.39]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伊卡里亚-提洛",
                type: "sea",
                id: "sea_city_ikaria_city_tiluo_1798530068250",
                startConnection: "city_ikaria",
                endConnection: "city_tiluo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.15, 37.6],
                    [25.94945, 37.4041],
                    [25.27, 37.39]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "基斯诺斯-雅典",
                type: "sea",
                id: "sea_city_kythnos_city_yadian_1798530068251",
                startConnection: "city_kythnos",
                endConnection: "city_yadian"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 37.39],
                    [23.88591, 37.61615],
                    [23.72, 37.98]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米洛斯-提洛",
                type: "sea",
                id: "sea_city_melos_city_tiluo_1798530068252",
                startConnection: "city_melos",
                endConnection: "city_tiluo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.423, 36.725],
                    [24.7035, 37.1926],
                    [25.27, 37.39]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伊卡里亚-克拉佐美奈",
                type: "sea",
                id: "sea_city_ikaria_city_kelazuomeinai_1798530068253",
                startConnection: "city_ikaria",
                endConnection: "city_kelazuomeinai"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.15, 37.6],
                    [26.54165, 37.6889],
                    [26.77, 38.36]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伊卡里亚-以弗所",
                type: "sea",
                id: "sea_city_ikaria_city_yifusuo_1798530068254",
                startConnection: "city_ikaria",
                endConnection: "city_yifusuo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.15, 37.6],
                    [26.36622, 37.8134],
                    [27.34, 37.94]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "拉塔基亚-马加尔索斯",
                type: "sea",
                id: "sea_city_latajiya_city_magarsos_1798530068255",
                startConnection: "city_latajiya",
                endConnection: "city_magarsos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.79, 35.52],
                    [35.7, 35.9],
                    [35.3471, 36.5458]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安提俄基亚-马加尔索斯",
                type: "sea",
                id: "sea_city_antiejiya_city_magarsos_1798530068256",
                startConnection: "city_antiejiya",
                endConnection: "city_magarsos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [36.16, 36.2],
                    [35.7, 35.9],
                    [35.3471, 36.5458]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "斯库罗斯-托罗尼",
                type: "sea",
                id: "sea_city_skyros_city_torone_1798530068257",
                startConnection: "city_skyros",
                endConnection: "city_torone"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.563, 38.904],
                    [24.53305, 39.46608],
                    [23.888, 39.977]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "哈利卡纳苏斯-伊卡里亚",
                type: "sea",
                id: "sea_city_halikanasu_city_ikaria_1798530068258",
                startConnection: "city_halikanasu",
                endConnection: "city_ikaria"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [27.43, 37.03],
                    [26.93833, 37.24336],
                    [26.54165, 37.6889],
                    [26.15, 37.6]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-提洛",
                type: "sea",
                id: "sea_city_chios_city_tiluo_1798530068259",
                startConnection: "city_chios",
                endConnection: "city_tiluo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [26.12677, 38.21014],
                    [25.98914, 38.08091],
                    [25.93489, 38.02998],
                    [25.76963, 37.90562],
                    [25.65789, 37.82153],
                    [25.42036, 37.64279],
                    [25.17263, 37.48348],
                    [25.27, 37.39]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-斯库罗斯",
                type: "sea",
                id: "sea_city_chios_city_skyros_1798530068260",
                startConnection: "city_chios",
                endConnection: "city_skyros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [25.43244, 38.32716],
                    [25.3786, 38.61228],
                    [24.563, 38.904]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伊卡里亚-卡里斯托斯",
                type: "sea",
                id: "sea_city_ikaria_city_kalisituosi_1798530068261",
                startConnection: "city_ikaria",
                endConnection: "city_kalisituosi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.15, 37.6],
                    [25.53803, 38.09034],
                    [24.99144, 38.09053],
                    [24.42, 38.01]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "科林斯-卡里斯托斯",
                type: "sea",
                id: "sea_city_corinth_city_kalisituosi_1798530068262",
                startConnection: "city_corinth",
                endConnection: "city_kalisituosi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [22.88, 37.906],
                    [23.6425, 37.8192],
                    [23.77168, 37.62684],
                    [23.88591, 37.61615],
                    [24.06365, 37.6215],
                    [24.1578, 37.5703],
                    [24.42, 38.01]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-特洛伊",
                type: "sea",
                id: "sea_city_chios_city_teluoyi_1798530068263",
                startConnection: "city_chios",
                endConnection: "city_teluoyi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [26.02296, 38.88948],
                    [25.83053, 39.13602],
                    [25.82525, 39.23737],
                    [26.2389, 39.9575]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "沓氏-乌骨岛",
                type: "sea",
                id: "sea_city_tashi_city_wugudao_1798530068264",
                startConnection: "city_tashi",
                endConnection: "city_wugudao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.65, 39.85],
                    [120.9411, 39.5054],
                    [120.8861, 38.6268],
                    [120.9, 38.35]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "希俄斯-莱姆诺斯",
                type: "sea",
                id: "sea_city_chios_city_lemnos_1798530068265",
                startConnection: "city_chios",
                endConnection: "city_lemnos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.14, 38.37],
                    [26.02296, 38.88948],
                    [25.71185, 39.00888],
                    [25.58451, 39.23956],
                    [25.06, 39.88]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "米蒂利尼-斯库罗斯",
                type: "sea",
                id: "sea_city_mytilene_city_skyros_1798530068266",
                startConnection: "city_mytilene",
                endConnection: "city_skyros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.555, 39.11],
                    [26.28903, 38.78757],
                    [26.02296, 38.88948],
                    [25.71185, 39.00888],
                    [25.51787, 39.08333],
                    [25.4689, 39.10213],
                    [24.563, 38.904]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "五岛-原之辻",
                type: "sea",
                id: "sea_city_goto_city_yuanzhishi_1798530068267",
                startConnection: "city_goto",
                endConnection: "city_yuanzhishi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.841, 32.6955],
                    [129.35303, 32.50976],
                    [129.28711, 33.14215],
                    [129.32756, 33.4999],
                    [129.703, 33.791]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伊卡里亚-斯库罗斯",
                type: "sea",
                id: "sea_city_ikaria_city_skyros_1798530068268",
                startConnection: "city_ikaria",
                endConnection: "city_skyros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.15, 37.6],
                    [25.53803, 38.09034],
                    [25.43244, 38.32716],
                    [25.3786, 38.61228],
                    [24.563, 38.904]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "五岛-金石馆",
                type: "sea",
                id: "sea_city_goto_city_tsushima_1798530068269",
                startConnection: "city_goto",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.841, 32.6955],
                    [128.41667, 33.33333],
                    [128.41667, 33.66667],
                    [128.75, 33.83333],
                    [129.2892, 34.2031]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "安菲波利斯-特洛伊",
                type: "sea",
                id: "sea_city_anfeibolisi_city_teluoyi_1798530068270",
                startConnection: "city_anfeibolisi",
                endConnection: "city_teluoyi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [23.85, 40.82],
                    [24.58785, 40.51203],
                    [25.03787, 40.32427],
                    [25.25892, 40.23204],
                    [25.63637, 40.07455],
                    [26.2389, 39.9575]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "克拉佐美奈-斯库罗斯",
                type: "sea",
                id: "sea_city_kelazuomeinai_city_skyros_1798530068271",
                startConnection: "city_kelazuomeinai",
                endConnection: "city_skyros"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.77, 38.36],
                    [26.53194, 38.69413],
                    [26.28903, 38.78757],
                    [26.02296, 38.88948],
                    [25.71185, 39.00888],
                    [25.51787, 39.08333],
                    [25.4689, 39.10213],
                    [24.563, 38.904]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "顺天-原之辻",
                type: "sea",
                id: "sea_city_suncheon_k_city_yuanzhishi_1798530068272",
                startConnection: "city_suncheon_k",
                endConnection: "city_yuanzhishi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [127.4991, 34.9652],
                    [127.82044, 34.71001],
                    [128.16925, 34.40691],
                    [129.10062, 34.04667],
                    [129.703, 33.791]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "长崎-金石馆",
                type: "sea",
                id: "sea_city_nagasaki_city_tsushima_1798530068273",
                startConnection: "city_nagasaki",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.8777, 32.7555],
                    [129.35303, 32.50976],
                    [129.28711, 33.14215],
                    [129.32756, 33.4999],
                    [129.2892, 34.2031]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "伊卡里亚-罗得城",
                type: "sea",
                id: "sea_city_ikaria_city_rhodes_1798530068274",
                startConnection: "city_ikaria",
                endConnection: "city_rhodes"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [26.15, 37.6],
                    [26.63587, 37.00899],
                    [27.00278, 36.54711],
                    [27.40186, 36.52023],
                    [28.22, 36.44]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "法马古斯塔-马加尔索斯",
                type: "sea",
                id: "sea_city_famagusta_city_magarsos_1798530068275",
                startConnection: "city_famagusta",
                endConnection: "city_magarsos"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [33.94, 35.12],
                    [34.41667, 35],
                    [34.91667, 35.33333],
                    [34.91667, 36.16667],
                    [35.3471, 36.5458]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卡里斯托斯-以弗所",
                type: "sea",
                id: "sea_city_kalisituosi_city_yifusuo_1798530068276",
                startConnection: "city_kalisituosi",
                endConnection: "city_yifusuo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [24.42, 38.01],
                    [24.99144, 38.09053],
                    [25.53803, 38.09034],
                    [25.76482, 38.11541],
                    [25.91685, 38.13221],
                    [27.34, 37.94]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卑沙城-文登",
                type: "sea",
                id: "sea_city_beishacheng_city_wendeng_1798530068277",
                startConnection: "city_beishacheng",
                endConnection: "city_wendeng"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.78, 39.09],
                    [122, 38.7],
                    [121.33333, 38.41667],
                    [121.25, 38.33333],
                    [121.5, 38.08333],
                    [122.05, 37.2]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "加沙-推罗",
                type: "sea",
                id: "sea_city_jiasa_city_tuile_1798530068278",
                startConnection: "city_jiasa",
                endConnection: "city_tuile"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [34.4668, 31.5017],
                    [34.08333, 32.16667],
                    [34.41667, 32.83333],
                    [34.41667, 33.16667],
                    [35.1962, 33.2709]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "阿卡-法马古斯塔",
                type: "sea",
                id: "sea_city_ake_city_famagusta_1798530068279",
                startConnection: "city_ake",
                endConnection: "city_famagusta"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [35.083, 32.9],
                    [34.8, 33],
                    [34.34367, 33.49617],
                    [33.98256, 34.29017],
                    [33.94, 35.12]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "古今岛-金石馆",
                type: "sea",
                id: "sea_city_gogeumdo_city_tsushima_1798530068280",
                startConnection: "city_gogeumdo",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.85, 34.42],
                    [127.33333, 33.75],
                    [127.83333, 33.75],
                    [128.16667, 34.25],
                    [128.75, 34.16667],
                    [129.2892, 34.2031]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "艋舺-澎湖",
                type: "sea",
                id: "sea_city_mengjia_city_penghu_1798530068281",
                startConnection: "city_mengjia",
                endConnection: "city_penghu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.5, 25.03],
                    [121.27533, 25.24394],
                    [120.95123, 25.10974],
                    [120.83853, 24.8821],
                    [120.67957, 24.65943],
                    [120.40741, 24.26115],
                    [120.14923, 23.993],
                    [119.5, 23.5]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "顺天-星主厅",
                type: "sea",
                id: "sea_city_suncheon_k_city_xingzhuting_1798530068282",
                startConnection: "city_suncheon_k",
                endConnection: "city_xingzhuting"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [127.4991, 34.9652],
                    [128.16667, 34.25],
                    [127.83333, 33.75],
                    [127.10358, 33.55513],
                    [126.64315, 33.73542],
                    [126.5215, 33.5131]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "金石馆-星主厅",
                type: "sea",
                id: "sea_city_tsushima_city_xingzhuting_1798530068283",
                startConnection: "city_tsushima",
                endConnection: "city_xingzhuting"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [129.2892, 34.2031],
                    [128.75, 34.16667],
                    [128.16667, 34.25],
                    [127.83333, 33.75],
                    [127.10358, 33.55513],
                    [126.64315, 33.73542],
                    [126.5215, 33.5131]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "莱姆诺斯-提洛",
                type: "sea",
                id: "sea_city_lemnos_city_tiluo_1798530068284",
                startConnection: "city_lemnos",
                endConnection: "city_tiluo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [25.06, 39.88],
                    [25.33794, 39.15306],
                    [25.4689, 39.10213],
                    [25.51787, 39.08333],
                    [25.44463, 38.91164],
                    [25.39623, 38.69218],
                    [25.3786, 38.61228],
                    [25.43244, 38.32716],
                    [25.53803, 38.09034],
                    [25.65789, 37.82153],
                    [25.42036, 37.64279],
                    [25.17263, 37.48348],
                    [25.27, 37.39]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "卑沙城-皮岛",
                type: "sea",
                id: "sea_city_beishacheng_city_pidao_1798530068285",
                startConnection: "city_beishacheng",
                endConnection: "city_pidao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [121.78, 39.09],
                    [122.33333, 38.75],
                    [123.5, 38.75],
                    [123.66667, 39.41667],
                    [124.08333, 39.33333],
                    [124.6611, 39.5539]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "古今岛-五岛",
                type: "sea",
                id: "sea_city_gogeumdo_city_goto_1798530068286",
                startConnection: "city_gogeumdo",
                endConnection: "city_goto"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.85, 34.42],
                    [126.64315, 33.73542],
                    [127.10358, 33.55513],
                    [127.63316, 32.92518],
                    [128.0145, 33.05486],
                    [128.841, 32.6955]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "鹿儿岛城-原之辻",
                type: "sea",
                id: "sea_city_satsuma_city_yuanzhishi_1798530068287",
                startConnection: "city_satsuma",
                endConnection: "city_yuanzhishi"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [130.5583, 31.6003],
                    [129.982, 31.49192],
                    [130.08637, 31.8449],
                    [129.74304, 32.46111],
                    [129.28711, 33.14215],
                    [129.32756, 33.4999],
                    [129.703, 33.791]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "五岛-鸣梁",
                type: "sea",
                id: "sea_city_goto_city_jindo_1798530068288",
                startConnection: "city_goto",
                endConnection: "city_jindo"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.841, 32.6955],
                    [128.0145, 33.05486],
                    [127.63316, 32.92518],
                    [127.10358, 33.55513],
                    [126.64315, 33.73542],
                    [126.263, 34.487]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "冶城-澎湖",
                type: "sea",
                id: "sea_city_fuzhou_city_penghu_1798530068289",
                startConnection: "city_fuzhou",
                endConnection: "city_penghu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [119.3, 26.07],
                    [119.85947, 26.0284],
                    [120, 25.7],
                    [120, 24.80949],
                    [120, 23.91253],
                    [119.5, 23.5]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "漂渝津-乌骨岛",
                type: "sea",
                id: "sea_city_piaoyujin_city_wugudao_1798530068290",
                startConnection: "city_piaoyujin",
                endConnection: "city_wugudao"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [117.6, 39.02],
                    [117.85034, 38.89103],
                    [118.97114, 38.55545],
                    [119.16667, 38.58333],
                    [119.66667, 37.91667],
                    [119.75, 38],
                    [119.75, 38.16667],
                    [120, 38.25],
                    [120.9, 38.35]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "鸣梁-金石馆",
                type: "sea",
                id: "sea_city_jindo_city_tsushima_1798530068291",
                startConnection: "city_jindo",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [126.263, 34.487],
                    [126.64315, 33.73542],
                    [127.10358, 33.55513],
                    [127.83333, 33.75],
                    [128.16667, 34.25],
                    [128.75, 34.16667],
                    [129.2892, 34.2031]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "五岛-顺天",
                type: "sea",
                id: "sea_city_goto_city_suncheon_k_1798530068292",
                startConnection: "city_goto",
                endConnection: "city_suncheon_k"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [128.841, 32.6955],
                    [128.0145, 33.05486],
                    [127.44458, 34.10442],
                    [128.16925, 34.40691],
                    [127.82044, 34.71001],
                    [127.4991, 34.9652]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "鹿儿岛城-金石馆",
                type: "sea",
                id: "sea_city_satsuma_city_tsushima_1798530068293",
                startConnection: "city_satsuma",
                endConnection: "city_tsushima"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [130.5583, 31.6003],
                    [129.982, 31.49192],
                    [130.08637, 31.8449],
                    [129.74304, 32.46111],
                    [129.28711, 33.14215],
                    [129.32756, 33.4999],
                    [129.2892, 34.2031]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "海阳-澎湖",
                type: "sea",
                id: "sea_city_haiyang_city_penghu_1798530068294",
                startConnection: "city_haiyang",
                endConnection: "city_penghu"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [116.6394, 23.6697],
                    [117, 23],
                    [118.03049, 22.69152],
                    [118.20346, 22.93094],
                    [118.72413, 23.58266],
                    [119.5, 23.5]
                ]
            }
        },
        {
            type: "Feature",
            properties: {
                name: "布林迪西-凯法利尼亚",
                type: "sea",
                id: "sea_city_brundisium_city_kefalonia_1798530068295",
                startConnection: "city_brundisium",
                endConnection: "city_kefalonia"
            },
            geometry: {
                type: "LineString",
                coordinates: [
                    [17.94, 40.63],
                    [18.84319, 40.45927],
                    [18.9, 40.1],
                    [18.82344, 39.77362],
                    [18.83333, 39.75],
                    [19, 39.41667],
                    [19.16667, 39.41667],
                    [19.91667, 38.66667],
                    [20.65, 38.25]
                ]
            }
        }
    ]
};
