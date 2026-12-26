// 每项按起始年排列，第三格标明无年代时采用的样貌（默认最后一幅）。
// 只在据点当年为大城时使用，年份不决定城级，也不依赖可变的显示名。
import {yamashiro,yue,lingnan,neva,kalikata} from './early.mjs';
import {hanLuoyang,easternCapital,changan} from './capitals.mjs';
import {weiLuoyang} from './luoyang.mjs';
import {linzi,pingcheng,ye,kaifeng,beijing} from './northChina.mjs';
import {suzhou,chengdu,jiankang,yingtian,hangzhou} from './waterCities.mjs';
import {fuzhou,wuchang,guangzhou} from './southernChina.mjs';
import {edo,osaka,kyoto} from './japan.mjs';
import {carthage,alexandria,antioch,rome} from './antiquity.mjs';
import {constantinople,cordoba,naples} from './mediterranean.mjs';
import {london,paris,vienna,petersburg,newYork} from './europe.mjs';
import {ctesiphon,baghdad,isfahan} from './iranIraq.mjs';
import {delhi,agra,ahmedabad,hampi,bombay,calcutta} from './india.mjs';

export const GRAND_CITIES = {
    city_changan: [[583,(T,c)=>changan(T,c,false)],[663,(T,c)=>changan(T,c,true)]],
    city_luoyang: [
        [100,hanLuoyang],
        [510,(T,c)=>weiLuoyang(T,c,false)],
        [517,(T,c)=>weiLuoyang(T,c,true),true],
        [605,(T,c)=>easternCapital(T,c,false)],
        [640,(T,c)=>easternCapital(T,c,true)],
    ],
    city_linzi: [[null,linzi]],
    city_datong: [[null,pingcheng]],
    city_anyang: [[null,ye]],
    city_bianliang: [[980,(T,c)=>kaifeng(T,c,false),true],[1214,(T,c)=>kaifeng(T,c,true)]],
    city_beijing: [[1421,(T,c)=>beijing(T,c,false)],[1553,(T,c)=>beijing(T,c,true)]],
    city_gusu: [[null,suzhou]],
    city_chengdu: [[null,chengdu]],
    city_nanjing: [[480,jiankang],[1368,yingtian]],
    city_hangzhou: [[-494,yue],[1160,(T,c)=>hangzhou(T,c,'song'),true],[1276,(T,c)=>hangzhou(T,c,'yuan')],[1835,(T,c)=>hangzhou(T,c,'qing')]],
    city_fuzhou: [[null,fuzhou]],
    city_wuchang: [[1840,(T,c)=>wuchang(T,c,true),true],[1884,(T,c)=>wuchang(T,c,false)]],
    city_panyu: [[-219,lingnan],[1770,(T,c)=>guangzhou(T,c,true),true],[1856,(T,c)=>guangzhou(T,c,false)]],
    city_edo: [[null,edo]],
    city_osaka: [[null,osaka]],
    city_kyoto: [[603,yamashiro],[1626,kyoto]],
    city_jiataji: [[-550,T=>carthage(T,false)],[-200,T=>carthage(T,true)]],
    city_yalishanda: [[null,alexandria]],
    city_antiejiya: [[null,antioch]],
    city_luoma: [[-50,T=>rome(T,'republic')],[128,T=>rome(T,'imperial'),true],[275,T=>rome(T,'walled')]],
    city_junshitandingbao: [[535,T=>constantinople(T,535),true],[1540,T=>constantinople(T,1540)],
        [1557,T=>constantinople(T,1557)],[1616,T=>constantinople(T,1616)]],
    city_cordoba: [[null,cordoba]],
    city_naples: [[null,naples]],
    city_lundun: [[1690,T=>london(T,1690)],[1710,T=>london(T,1710)],[1750,T=>london(T,1750),true],
        [1762,T=>london(T,1762)],[1769,T=>london(T,1769)],[1831,T=>london(T,1831)],[1894,T=>london(T,1894)]],
    city_bali: [[1690,T=>paris(T,false),true],[1889,T=>paris(T,true)]],
    city_weiyeena: [[1845,T=>vienna(T,true),true],[1865,T=>vienna(T,false)]],
    city_shengpidebao: [[1240,neva],[1850,petersburg]],
    city_newamsterdam: [[1850,T=>newYork(T,false)],[1883,T=>newYork(T,true)]],
    city_bageda: [[540,ctesiphon],[800,baghdad]],
    city_yisifahan: [[null,isfahan]],
    city_deli: [[1648,T=>delhi(T,false)],[1656,T=>delhi(T,true)]],
    city_agela: [[1600,T=>agra(T,false)],[1648,T=>agra(T,true)]],
    city_ahmedabad: [[null,ahmedabad]],
    city_hengbi: [[-250,T=>hampi(T,true)],[1500,T=>hampi(T,false)]],
    city_mumbai: [[1855,T=>bombay(T,1855),true],[1862,T=>bombay(T,1862)],[1888,T=>bombay(T,1888)]],
    city_kolkata: [[1596,kalikata],[1860,calcutta]],
};
