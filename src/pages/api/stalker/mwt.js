import * as cfg from "@/config/api";
import axios from "axios";

const API = "https://mwtapi.artstorm.com";

const MWT = {
  game: "MWT Tank Battles",
  packageName: "com.Shooter.ModernWarfront",
  version: "0.27.0.12034513",
  apiBase: API,
  playFabTitleId: "67732",
  titleDataVersion: "0.27.0",
  liveVerified: true,
};

const APP_VERSION = "t0.27.0_a0.27.0.12034513";
const CLIENT_VERSION = "Version_0.27.0";
const CLIENT_PLATFORM = "android/googleplay";
const CLIENT_VERSION_TYPE = "Mobile";
const GAME = "mwt";
const LANGUAGE = "en";
const DEFAULT_CUSTOM_ID = cfg.MWT_CUSTOM_ID;

const STATISTICS = [
  "Battles", "Victories", "Defeats", "Deaths",
  "Kills", "KillAssists", "KillTank", "KillLAV",
  "KillAntiAir", "KillArtillery", "KillDrone", "KillMLRS",
  "KillsAircraft", "KillsHelicopter", "KillsProjectile", "CannonHits",
  "CannonShots", "MissilesHits", "MissileShots", "LauncherHits",
  "LauncherShots", "ZonesCaptured", "Likes", "Damage",
  "Experiences", "KillsWeekly", "BattlesDailyOnline", "BattlesDailyOffline",
  "PlayInSquad", "Sucides",
];

const LEADERBOARD_STATISTICS = ["Experiences", "KillsWeekly", "Damage", "Likes"];

const UNITS = [
  "2c31vena", "2s19mstas", "2s1gvozdika", "2s35koalitsiyasvx2",
  "2s38derivation", "2s3makatciya", "9a522smerch", "9k31strela1",
  "a10a", "abramsx", "adats", "aft09",
  "aft10", "ah1zviper", "ah2rooivalkcsh", "ah64e",
  "ahskrab", "airfield", "alhussein", "alkafil1",
  "alkhalidii", "alphajeta", "altay", "amcamk2",
  "amx10rc", "amx30super", "antiairnpc", "arjunmk2",
  "as21redback", "ascod2", "av8bharrier", "b2spirit",
  "bm572kochevnik", "bmd3", "bmp1", "bmp2",
  "bmp2sarath", "bmpt72", "boeingf47", "bpla400t",
  "brm1k", "btr60pb", "btr80", "btr80a",
  "btr82a", "btrbm", "c101aviojet", "centauro15539lw",
  "centauroi120", "centurionmk5avre", "challenger1falcon", "challenger2bn",
  "challenger3", "cheonma2", "cm25", "cr500",
  "cr500r", "cr500rv2", "customdrone", "cv90120",
  "dassaultse", "defiant", "desertwarrior", "ebrcjaguar",
  "ec655tigerhap", "ef2000", "ef2000tiger", "embt120",
  "embt140", "enterprise", "enterprise2", "enterprisewithphases",
  "erc90f4sagaie", "f14d", "f15se", "f16",
  "f18fsuperhornet", "f22", "f2b", "f35a",
  "f35b", "f4ephantom", "felon1", "felon1v2",
  "felonx", "fh77bwl52archer", "fk2000", "fv101scorpion90",
  "fv101scorpion90tai", "fv40303", "fv4034challenger2tes", "fxgodzilla",
  "g652rhino", "gepard1a2", "granadba1000r", "granadba1000t",
  "hornet", "hornetv2", "hstvl", "hunterafv",
  "invictus", "is7", "it1dragon", "j10",
  "j15", "j16", "j20", "j35",
  "j36", "j50trident", "jh7a", "jrvg1",
  "k1a1", "k21105", "k21knifv", "k2blackpanther",
  "k30biho", "k31cheonma", "k3ngmbt", "ka50",
  "ka52m", "ka58", "ka90", "karrar",
  "kf21boramae", "kf31lynx", "kndsleopard2120arc3", "kndsleopard2arc3",
  "kurganets25", "kw2jupiter120", "lancet53", "lav150",
  "lav25", "lav300", "lav600", "lavad",
  "leclercevolution", "leclercmsc", "leclercsii2azur", "leclerct40",
  "leclerct4140", "leonardoaw249", "leopard2a4", "leopard2a5",
  "leopard2a6mc2", "leopard2a7plus", "leopard2a8", "leopard2revolution",
  "leopardc2a1", "leopardi", "lvkv9040c", "m109",
  "m109a6paladin", "m10booker", "m110a2", "m1128",
  "m113a1", "m113hellfire", "m163", "m1a1",
  "m1a1aimtusk", "m1a2d", "m1a2sepv2", "m1abramsblock3",
  "m1agds", "m1cattb", "m1e3", "m270mlrs",
  "m3a3", "m3bradley", "m41", "m42a1",
  "m48gau8avenger", "m551", "m60", "m60a3mzk",
  "m60a3tts", "m84as3", "maus", "mbt70",
  "merkavamk3b", "merkavamk4", "mgm166alosat", "mh60ldap",
  "mh6mlittlebird", "mi171sh", "mi24superhind", "mi28nm",
  "mi35p", "mi8tv", "mig31", "mig35",
  "mig41m", "mirage2000drmv", "mshorad", "namertsrikhon",
  "nloslps", "northropf5e", "object122tm", "object477a",
  "object490b", "object640", "object685", "object775",
  "object787", "oh1ninja", "oto76", "pandur2",
  "pantherkf51", "pantherkf51u", "pantsirs1", "pantsirsm",
  "panzer87140", "pereh", "perunb", "perunf",
  "pgz04a", "pgz09", "pinakamk3", "pl1",
  "pll05", "plz05", "plz07b", "pt76b",
  "pt91twardy", "ptl02", "ptz89", "pzh2000",
  "q5ananchang", "qn506", "rafalecf3", "rah66comanche",
  "rooikatmttd", "rq28a", "s97raider", "saabjasgripene",
  "saabsk60b", "saksham", "sbspindad", "sh16",
  "shilka", "shkhvz77", "sidam25", "sk105a3",
  "skyranger35lynx", "sr5gmlrs", "stingray", "stormerad",
  "strf9040bill", "strv105", "strv2000", "su152taran",
  "su24m", "su25", "su34", "su35",
  "su37", "su39", "su47berkut", "su57",
  "su57m", "su75", "switchblade600remote", "t104bastion",
  "t110", "t114bat", "t129atak", "t14",
  "t14152", "t15armata", "t20monolit", "t25pamir",
  "t54e1", "t55a", "t55amd1", "t62",
  "t62545", "t64bv", "t72", "t72abturms",
  "t72b1", "t72b3m", "t80um1bars", "t84u",
  "t90a", "t90m", "t95m", "tansam1c",
  "tcmags", "tempest", "tfxkaan", "toc1a",
  "tornadof3", "tos3drakon", "tu222", "tunguskam1",
  "type100", "type10l55", "type10tkx", "type16mcv",
  "type59", "type61", "type625e", "type69",
  "type74e", "type74gkai", "type74sph", "type75mlrs",
  "type83sph", "type86", "type89ifv", "type89mlrs",
  "type90aproto", "type99a2140", "v280valor", "vak191b",
  "vbci2", "vickersmk7", "vijayanta", "vn20",
  "vt12", "vt4a1", "vt4a1drone", "whiteemperorb",
  "wlynxmk88a", "wma301", "wpbanders", "wz10",
  "wz211", "x2shinshin", "xm1203nlos", "xm1a3",
  "xm1gm", "xm2001crusader", "xm800t", "xm803",
  "xm8ags", "xm975", "yak141", "yf23",
  "z11wb", "z19e", "z20harbinassault", "z9gharbin",
  "z9waharbin", "zbd86", "zbl08", "zlt11",
  "zsu572", "ztq15", "ztz201", "ztz59d1",
  "ztz85ii", "ztz96", "ztz96ap", "ztz99a",
  "ztz99iii",
];

const WEAPONS = [
  "120atm_object122tm_120mm", "2a100mt2t_125mm", "2a20_115mm", "2a20_t62545_115mm",
  "2a28_73mm", "2a28_bmp1_73mm", "2a31_122mm", "2a33_152mm",
  "2a38_30mm", "2a38М_30mm", "2a42_30mm", "2a42_bmd3_30mm",
  "2a42_bmp2_30mm", "2a42_bmp2sarath_30mm", "2a42_bmpt72_30mm", "2a42_object477a_30mm",
  "2a42_t20monolit_30mm", "2a42_t95m_30mm", "2a42k_t104bastion_30mm", "2a46_125mm",
  "2a46_pt91twardy_125mm", "2a46_t72abturms_125mm", "2a46_t72b1_125mm", "2a46m1_125mm",
  "2a46m1_object640_125mm", "2a46m1_t80um1bars_125mm", "2a46m5_125mm", "2a46m5_t90m_125mm",
  "2a46m_m84as3_125mm", "2a48_100mm", "2a64_152mm", "2a72_30mm",
  "2a72_btr82a_30mm", "2a72_object787_30mm", "2a72x2_object787_30mm", "2a73_object477a_152mm",
  "2a73_object490b_152mm", "2a80_120mm", "2a821m_125mm", "2a83_t95m_152mm",
  "2a83m2_t104bastion_152mm", "2a83m_t14152_152mm", "2a86_koalitsiya_152mm", "2a90_2s38derivation_57mm",
  "2a90_t15armata_57mm", "2a91_bm572_57mm", "2k4_180mm", "6s21_12mm",
  "9a5013_80mm", "9k111fagot_120mm", "9k111fagot_perunf_120mm", "9k135kornet_bmp2sarath_130mm",
  "9k32strela_72mm", "9k338_70mm", "9k38iglav_72mm", "9m14_125mm",
  "9m17falanga_140mm", "9m31_120mm", "9m335_90mm", "9m336verba_72mm",
  "9А1_4071К_30mm", "aa52_7mm", "aaf1n_7mm", "aam19ya6_90mm",
  "aam3_127mm", "aam4_200mm", "aam57e6m_170mm", "aam5_130mm",
  "aam6_200mm", "aam95ya6_180mm", "aasm250_273mm", "aasm500_356mm",
  "aasm500х3_356mm", "abramsx_stinger_70mm", "abramsx_switchblade300_100mm", "ag300m_150mm",
  "agm114hellfire_180mm", "agm114kx2_180mm", "agm12b_300mm", "agm154c_330mm",
  "agm154cx8_330mm", "agm158a_550mm", "agm158ax4_550mm", "agm169jagm_178mm",
  "agm179a_178mm", "agm62_380mm", "agm65_300mm", "agm84hk_340mm",
  "agr20brl_70mm", "ags17_t95_30mm", "ags30_cheonma2_30mm", "ags30_object490b_30mm",
  "ags30_t20_30mm", "aim120_178mm", "aim120c5_178mm", "aim132_166mm",
  "aim54c_380mm", "aim7_200mm", "aim92_70mm", "aim92sul_70mm",
  "aim9_127mm", "aim9l_127mm", "aim9m_127mm", "akan_40mm",
  "akan_m70bc_40mm", "akanm55_30mm", "akanm85_27mm", "akd10_170mm",
  "akd10_x2_170mm", "akd9_170mm", "akd9_x2_170mm", "akeronmp_140mm",
  "akf088c_360mm", "akf98a_490mm", "akf98a_j36_490mm", "aletwinlauncher_180mm",
  "alhussein_l11a5_120mm", "am39_350mm", "antiairnpc_aam57e6m_170mm", "apkws_70mm",
  "ar1_180mm", "aresxm274_75mm", "arjunmk2_ctg120_120mm", "armata_haubica_l52_155mm",
  "arx30rws_30mm", "as30_342mm", "as30l_342mm", "ascalon_120mm",
  "ascalon_140mm", "ascalon_leclercevolution_120mm", "ascod2_otomelara_120mm", "ashmii_350mm",
  "asm3_350mm", "astrair_178mm", "astramk2_190mm", "at1k_110mm",
  "at1k_170mm", "at1k_k3ngmbt_110mm", "atgmshj10_170mm", "atgmshj9_152mm",
  "azp23_23mm", "b8c7_80mm", "b8m1_80mm", "b8v20_80mm",
  "ba21_120mm", "bdu33x3_100mm", "bluearrow5a_72mm", "bluearrow5a_customdrone_72mm",
  "bm572_9k135kornet_130mm", "bmp2sarath_hero120_120mm", "bmpt72_9m120ataka_130mm", "boforsl70_40mm",
  "bozdogan_160mm", "brahmosng_500mm", "bre122_sr5gmlrs_122mm", "brimstone_188mm",
  "browningm2_12mm", "bulsae5_150mm", "bushmaster2mk44_30mm", "bushmaster2mk44_hunterafv_30mm",
  "bushmaster2mk44_namertsrikhon_30mm", "bushmaster2mk44_pandur2_30mm", "bushmastermk3_m1agds_35mm", "bushmastermk44s_as21redback_40mm",
  "c24_240mm", "c68_57mm", "c6a1flex_7mm", "c705kd_180mm",
  "catshunter_420mm", "cbu87x3_410mm", "cc420_30mm", "centauro15539lw_fh70_155mm",
  "centurionmk5avre_l9a1_165mm", "challenger1falcon_ctg120_120mm", "challenger3_rh120l55_120mm", "cirit2_70mm",
  "cirit4_70mm", "cm102a_150mm", "cm25_bgm71tow_152mm", "cm501xa_230mm",
  "cm502kg_300mm", "cm506kg_150mm", "cn08_l55_120mm", "cn105_105mm",
  "cn105f1_105mm", "cn120_120mm", "cn120_leclercmsc_120mm", "cn90f4_90mm",
  "cockerillhp_k21105_105mm", "cockerillmk3ma1_90mm", "cockerillmk3ma1_fv101scorpion90tai_90mm", "coltmk12_20mm",
  "crotale_165mm", "crows_12mm", "cslm12_7mm", "ctas_leclerct40_30mm",
  "ctg_120mm", "d10t2c_t55amd1_100mm", "d10t2s_100mm", "d10t2s_alkafil1_100mm",
  "d126_object775_125mm", "d56t_76mm", "daewook4_40mm", "defa553_30mm",
  "desertwarrior_bgm71ctow_152mm", "droneremotelauncher", "dshk_12mm", "dshk_14mm",
  "ebrcjaguar_ctc_40mm", "ef2000_mauserbk27_27mm", "enterprisewithphases_phalanx_20mm", "enterprisewithphases_seahawksigma_30mm",
  "enterprisewithphases_searam_200mm", "eosr400mk2_m1e3_40mm", "f14d_m61a2_20mm", "f15se_m61a2_20mm",
  "f16_m61a2_20mm", "f18f_m61a2_20mm", "f22_m61a2_20mm", "f2b_m61a2_20mm",
  "f47_aim120c5_178mm", "f47_aim174b_340mm", "f47_gbu12_paveway2_273mm", "f47_gbu38_273mm",
  "f47_gbu48paveway2_360mm", "f47_mbdameteor_178mm", "f5e_m61a2_20mm", "fab250_285mm",
  "fab250m62_300mm", "fab250x6_285mm", "fab500_500mm", "fasgwanl_200mm",
  "fasgwl_76mm", "fgm148jawelin_127mm", "fh77l52_155mm", "fim92estinger_70mm",
  "fk2000_300mm", "flw200_12mm", "fn6_72mm", "fnherstalt2b_7mm",
  "fnmag_7mm", "fs70_70mm", "ft3_280mm", "ft3_j36_280mm",
  "ft9_127mm", "fv40303_l11a5_120mm", "fz231_70mm", "fz233_70mm",
  "fz275_70mm", "fz90_70mm", "g652rhino_g6l52_155mm", "gau12_25mm",
  "gau13a_20mm", "gau19_12mm", "gau19mh6_12mm", "gau22_25mm",
  "gau8avenger_30mm", "gbu12_paveway2_273mm", "gbu22paveway3х3_273mm", "gbu24_paveway3_460mm",
  "gbu28paveway3х4_383mm", "gbu31_350mm", "gbu31x8_350mm", "gbu32jdam_498mm",
  "gbu38_273mm", "gbu38x18_273mm", "gbu39_190mm", "gbu48paveway2_360mm",
  "gbu53_180mm", "gbu53x18_180mm", "gbu54bljdam_273mm", "gcs1_300mm",
  "gepard1a2_fliegefaust2stinger_70mm", "giatam30781_30mm", "gokdogan_160mm", "gr220_sr5gmlrs_220mm",
  "granadba1000t_bpladoublerpg26_72mm", "grome2_300mm", "gsh23m_23mm", "gsh301_30mm",
  "gsh302_30mm", "gsh623_23mm", "gt7_105mm", "hd1a_375mm",
  "hermes_200mm", "hj10_170mm", "hj10_x2_170mm", "hj12_135mm",
  "hj73b_125mm", "hj73b_zbl08_125mm", "hj8e_120mm", "hj8e_x2_120mm",
  "hornet_mastf_180mm", "hot3_150mm", "hr130hp_k3ngmbt_130mm", "imimg251_120mm",
  "imimg253_120mm", "irist_127mm", "izdeliye305_200mm", "j35_gsh301_30mm",
  "jcv_105mm", "jlau3a_70mm", "jrvg1_76mm", "jsw_105mm",
  "jsw_120mm", "k40_40mm", "k6_12mm", "k6hmg_7mm",
  "ka50_2a42_30mm", "ka52m_2a42_30mm", "ka58_2a42_30mm", "ka58_pturataka_130mm",
  "kab250_255mm", "kab500kr_500mm", "kab500l_500mm", "kalcm_500mm",
  "kanstrv101_105mm", "karrar_2a46_125mm", "kashtanm_fk2000_30mm", "kba3_125mm",
  "kbab02_25mm", "kd21_1200mm", "kd88_360mm", "kemankes_250mm",
  "kf51panther_hero120_120mm", "kggb_273mm", "kgk82siha_273mm", "kh69_400mm",
  "kinjal_1200mm", "km256_120mm", "knds30rws_30mm", "kndsleopard2120arc3_natol55_120mm",
  "konkursm_135mm", "kpsamchiron_80mm", "kpvt_14mm", "kpvt_btr60_14mm",
  "ksp39c_7mm", "ksp88_12mm", "kt12_12mm", "kt7_7mm",
  "kurganets25_2a42_30mm", "kurganets25_9m113m_135mm", "kurganets25_9m134_82mm", "kw2jupiter120_roteml44hpsg_120mm",
  "kwk40l36_75mm", "kwk44l55_128mm", "l21a1_12mm", "l30a1_120mm",
  "l30e4_120mm", "l37a2_7mm", "l50_155mm", "l71_105mm",
  "l7a3_105mm", "l7a3_leopardc2a1_105mm", "l7a3_leopardi_105mm", "l7a3_type74gkai_105mm",
  "l8a2_7mm", "l94a1_7mm", "lancet53", "lancet_180mm",
  "landlgr4_fz275_70mm", "landlgr4_hydra_70mm", "lau10_127mm", "lau10x3_127mm",
  "lau150_150mm", "lau3wtu1_70mm", "lau51_70mm", "lau61_80mm",
  "lau68_70mm", "lau_51_x1_70mm", "lavad_gau12u_25mm", "lavad_stinger_70mm",
  "leclercevolution_rch170akeron_120mm", "leclerctermi_140mm", "leonardotow4_152mm", "lrf_stingray_105mm",
  "ls6_190mm", "ls6_j36_190mm", "lt2_500mm", "lumtas4_160mm",
  "m113hellfire_agm114hellfire_180mm", "m113hellfire_agm114hellfire_laser_180mm", "m117cone45_400mm", "m117cone45x3bombs_400mm",
  "m126_155mm", "m134mh60l_7mm", "m134mh6_7mm", "m139_20mm",
  "m1919a4e1_7mm", "m197_20mm", "m197_aw249_20mm", "m1e3_stinger_70mm",
  "m201a1_203mm", "m2020_125mm", "m219_7mm", "m230_30mm",
  "m230mh60l_30mm", "m240_7mm", "m242_25mm", "m242_adats_25mm",
  "m242_desertwarrior_25mm", "m242_m3_25mm", "m242_m3a3_25mm", "m256_120mm",
  "m256a1_120mm", "m256a1_m1a2sepv2_120mm", "m256a2_120mm", "m256a2_m1e3_120mm",
  "m256a2fastdraw_xm1a3_120mm", "m260launcher_70mm", "m270mlrs_227mm", "m270mlrs_610mm",
  "m284_155mm", "m2_40mm", "m2hb_12mm", "m32_76mm",
  "m35_105mm", "m39a2_20mm", "m3_bgm71tow_152mm", "m3a3_bgm71tow_152mm",
  "m40a1c_106mm", "m48gau8avenger_gau8_30mm", "m58_t110_120mm", "m60d_7mm",
  "m61_20mm", "m61a2_20mm", "m621_20mm", "m68_105mm",
  "m68_m60_105mm", "m68_m60a3tts_105mm", "m68_sk105a3_105mm", "m68_tcmags_105mm",
  "m68_xm1gm_105mm", "m68a1e8_105mm", "m693_20mm", "m69_152mm",
  "m72law_66mm", "m73_7mm", "m81_152mm", "m85_12mm",
  "m86_7mm", "m87_12mm", "m8c_12mm", "maml_160mm",
  "matrar550magic2_160mm", "matrasuper530d_263mm", "matratype155_68mm", "mauserbk27_27mm",
  "mbdaakeron2_150mm", "mbdaakeron4_150mm", "mbdafulgur_70mm", "mbdameteor_178mm",
  "mbdamistral_92mm", "mg34_7mm", "mg3_7mm", "mg3a1_7mm",
  "mg42_7mm", "mgm166_163mm", "mi171sh_6p49kord_12mm", "mi171sh_6p49kord_wings_12mm",
  "mi28nm_2a42_30mm", "mi35p_gh23l_23mm", "mi8tv_afanaseva12_12mm", "micaem_160mm",
  "mim146_152mm", "mim146_m1agds_152mm", "minbombm40_370mm", "minbombm50_450mm",
  "minbombm56_400mm", "mit_12mm", "mk30_kf31lynx_30mm", "mk3ma_90mm",
  "mk62_300mm", "mk81_229mm", "mk81x3bombs_229mm", "mk82_273mm",
  "mk82_small_273mm", "mk82x18_273mm", "mk82x3_273mm", "mk83_360mm",
  "mk83x3_360mm", "mk84_458mm", "mk84x8_458mm", "mke_120mm",
  "mmp_140mm", "mo101_220mm", "mshorad_agm114hellfire_180mm", "mshorad_stinger_70mm",
  "narb13l_120mm", "nasmmr_480mm", "nato140_140mm", "natterrcws_7mm",
  "nexter30m791_30mm", "nexter_20mm", "nlosc_xm1203nlos_155mm", "nloslps_taipers_152mm",
  "npzk140_strv2000_140mm", "nsvt_12mm", "object787_s8_80mm", "oerlikonkaa_20mm",
  "oerlikonkda_35mm", "oerlikonkde_type89ifv_35mm", "otobreda_76mm", "otomelara_120mm",
  "pantsirairfield_30mm", "panzer87140_ruag_140mm", "pg99352_35mm", "phalanx_20mm",
  "pinakamk3_214mm", "pkt_7mm", "pktm_7mm", "pl10_160mm",
  "pl12_200mm", "pl12_j36_200mm", "pl15_200mm", "pl17_200mm",
  "pl17_j36_200mm", "pl2_127mm", "pl5_127mm", "pl66_type83sph_152mm",
  "pl7_157mm", "plz155_plz05_155mm", "psrakm49_145mm", "ptp86_100mm",
  "pturataka_130mm", "ptz89_120mm", "pzh2000_rh155l52_155mm", "q5ananchang_type23_23mm",
  "qjc88a_12mm", "qjk99_12mm", "qjt_6mm", "qjy201_7mm",
  "qlz04_ztq15_35mm", "qm502cdd_151mm", "qn201dd_70mm", "qn506_s570_350mm",
  "r27_230mm", "r37_380mm", "r40td_300mm", "r60_120mm",
  "r73_170mm", "r77_200mm", "r93m_170mm", "rah66_agm114hellfire_180mm",
  "rb05a_300mm", "rb74m_127mm", "rb75_305mm", "rb99_178mm",
  "rbs56_150mm", "rcws_30mm", "rgm184a_500mm", "rh120_120mm",
  "rh120_leopard2a5_120mm", "rh120l44_120mm", "rh120l55_120mm", "rh120l55_leopard2a8_120mm",
  "rh120l55a1_leopard2a6mc2_120mm", "rh120x2l44_120mm", "rh130l52_130mm", "rh130l52_pantherkf51u_130mm",
  "rh202_20mm", "rheinmetallrmg_7mm", "rj10_200mm", "roland_160mm",
  "rp46_7mm", "rs6rws_12mm", "ruagl50_120mm", "rudram_400mm",
  "rvvmd_200mm", "rvvsd_200mm", "s70_130mm", "saawx2_180mm",
  "saawx4_180mm", "samptype25_273mm", "samptype25х3_273mm", "sbspindad_122mm",
  "searam_200mm", "sg43goryunov_7mm", "sgmt_7mm", "sh16_155mm",
  "shkhvz77_dana_152mm", "sidam25_oerlikonkba_25mm", "sidam25_satcp_mistral_90mm", "sigmg50_12mm",
  "skyflash_203mm", "skyranger35lynx_fim92kstinger_70mm", "skyranger35lynx_oerlikonkdg_35mm", "smerch_300mm",
  "sntdynamicskkcb_30mm", "soltam_60mm", "somj_450mm", "spice1000_356mm",
  "spice250_190mm", "spikelr_bmp2sarath_110mm", "spikelr_hunterafv_110mm", "spikelr_namertsrikhon_110mm",
  "spikelr_pandur2_110mm", "spikenlos_150mm", "spikerl_110mm", "sppu221_23mm",
  "srakm56d_135mm", "startreak_130mm", "stormerad_fim92estinger_70mm", "stormerad_gau12u_25mm",
  "stormshadow_480mm", "su24m_gsh623_23mm", "su34_gsh302_30mm", "sudarshan_350mm",
  "suu20_100mm", "sw6_180mm", "switchblade600remote", "t140e2_105mm",
  "t14kord_12mm", "t15armata_9k129_135mm", "t72b3m_2a46m5_125mm", "t95mkord_12mm",
  "tamuz_150mm", "tansam1c_type81_160mm", "taurus_kepd350_1080mm", "telson12_70mm",
  "telson22_70mm", "tempest_gbu54bljdam_273mm", "tempest_spear3er_180mm", "tg250_385mm",
  "tk715a_7mm", "tkb666_7mm", "tkgl55_type10l55_120mm", "tl20_220mm",
  "tl20_j36_220mm", "tl6_280mm", "tm197b_20mm", "tos3drakon_220mm",
  "toshibatype91_80mm", "tp15_600mm", "ty90_90mm", "type05mortar_120mm",
  "type100_ch901_350mm", "type10l55_hero30_100mm", "type10l55_stinger_70mm", "type12ssm_350mm",
  "type130x4_130mm", "type1_250mm", "type23_23mm", "type2_200mm",
  "type3_500_500mm", "type54_12mm", "type571_57mm", "type59_100mm",
  "type59t_7mm", "type61_90mm", "type625eshorad_fb10a_120mm", "type625eshorad_type630_30mm",
  "type6285tc_85mm", "type69_100mm", "type71_120mm", "type74_7mm",
  "type75mlrs_130mm", "type83_105mm", "type85_73mm", "type86_7mm",
  "type87_25mm", "type89_122mm", "type89ifv_type79_152mm", "type89mlrs_122mm",
  "type90_127mm", "type90_x2_127mm", "type90l_120mm", "type97mg_7mm",
  "type99a2140_140mm", "type99a_125mm", "ub1657um_57mm", "ub3257um_57mm",
  "ukm2000c_7mm", "ulauncher_72mm", "ulaunchernar_120mm", "umtas4_160mm",
  "upk23250_23mm", "v3eadarter_166mm", "vectorf2_20mm", "vickersmk7_l11a5_120mm",
  "vihr_130mm", "vijayanta_royalordnancel7a1_105mm", "vn20_qjc88aback_12mm", "vt12_rh120l44left_120mm",
  "vt12_rh120l44right_120mm", "w85_12mm", "whiteemperorb_gsh623_23mm", "wkmb_12mm",
  "wma301_type83_105mm", "wpbanders_ruagctg_120mm", "wz10_px10a_25mm", "x23m_275mm",
  "x25ml_275mm", "x29t_380mm", "x31ad_360mm", "x38_300mm",
  "x38mle_310mm", "x51a_650mm", "x59m_380mm", "xm150e5_152mm",
  "xm150e6_152mm", "xm291_140mm", "xm297e2_155mm", "xm301_20mm",
  "xm307_30mm", "xm312_12mm", "xm312_customdrone_12mm", "xm35_105mm",
  "xm360_120mm", "xm360e1_120mm", "xm914_12mm", "xm914_30mm",
  "xm914_mshorad_30mm", "xm915_20mm", "xmde_200mm", "yf23_m61a2_20mm",
  "yj1000_500mm", "zlt11_zpl98a_105mm", "zpl02_type100_30mm", "zpl02_vn20_30mm",
  "zpl04_vn20_100mm", "zpt90_25mm", "zpt98_125mm", "zpt98_85ii_125mm",
  "zpt98_96_125mm", "zpt98_vt4a1_125mm", "zpt98a_ztz96ap_125mm", "zpt99_30mm",
  "zpt99a_125mm", "zpz02_30mm", "zt3swift_127mm", "zt6mokopa_178mm",
  "ztq15_zpl94_105mm", "ztz201_smoothbore_105mm", "zur9m311_152mm",
];

const MAPS = [
  "mainmenuscene", "map_aridfrontier", "map_blizzardassault", "map_blizzardassault_mini",
  "map_blizzardassault_ng", "map_desertnight", "map_desertscene", "map_desertscene_ng",
  "map_desertscene_ng_tutorial", "map_easterncity", "map_easternprovince", "map_easternprovince_ng",
  "map_firestorm", "map_goldenresort", "map_goldenresort_mini", "map_goldenresort_ng",
  "map_grandcanyon", "map_hazbariisland_sector_2_alfaristranding", "map_hazbariisland_sector_3_tarfir", "map_hazbariisland_sector_4_southernhazbariterritory",
  "map_iceworld", "map_korea", "map_lorica", "map_luanda",
  "map_luanda_ng", "map_oldfactory", "map_quarry", "map_quarry_ng",
  "map_valleydragon", "map_vehiclespolygon", "map_waterpowerplant",
];

const CAMOUFLAGES = [
  "/camo_ambrush_ale", "/camo_ambrush_autumn", "/camo_ambrush_azul", "/camo_ambrush_bloodforged",
  "/camo_ambrush_darkverdant", "/camo_ambrush_dusthold", "/camo_ambrush_earlybloom", "/camo_ambrush_emeraldgleam",
  "/camo_ambrush_erin", "/camo_ambrush_europe", "/camo_ambrush_fiesta", "/camo_ambrush_graywinter",
  "/camo_ambrush_marine", "/camo_ambrush_neoncharm", "/camo_ambrush_predatorbloom", "/camo_ambrush_rockysand",
  "/camo_ambrush_snowtrees", "/camo_ambrush_tinsel", "/camo_ambrush_urbangray", "/camo_ambrush_vineyard",
  "/camo_ambush_gold", "/camo_baor_drysteppe", "/camo_baor_forest", "/camo_baor_graphitegold",
  "/camo_baor_verde", "/camo_bariolage_bloodforged", "/camo_bariolage_centreeurope", "/camo_bariolage_earlybloom",
  "/camo_bariolage_kosovowinter", "/camo_bariolage_northwinter", "/camo_bariolage_predatorbloom", "/camo_bariolage_sahara",
  "/camo_base_4bo", "/camo_base_aomidoriiro", "/camo_base_bronze", "/camo_base_callistegreen",
  "/camo_base_crimsonpact", "/camo_base_darkgreen", "/camo_base_deserttan", "/camo_base_graphitegold",
  "/camo_base_gray", "/camo_base_junlu", "/camo_base_lightolivedrab", "/camo_base_metal",
  "/camo_base_nouryokushoku", "/camo_base_oil", "/camo_base_olivedrab", "/camo_base_protectivegreen",
  "/camo_base_rustbelt", "/camo_base_sand", "/camo_base_shamo", "/camo_base_sinaigrey",
  "/camo_birchweave", "/camo_birthdaypacking", "/camo_carcblack", "/camo_carcbrown",
  "/camo_carcgreen", "/camo_cheetah_bloodforged", "/camo_cheetah_candystrike", "/camo_cheetah_duskpredator",
  "/camo_cheetah_emeraldgleam", "/camo_cheetah_erythristicpredator", "/camo_cheetah_frostpredator", "/camo_cheetah_ghostpredator",
  "/camo_cheetah_gold", "/camo_cheetah_imperial", "/camo_cheetah_marine", "/camo_cheetah_metal",
  "/camo_cheetah_neoncharm", "/camo_cheetah_northverdant", "/camo_cheetah_predatorbloom", "/camo_cheetah_sandyforest",
  "/camo_cheetah_savannapredator", "/camo_cheetah_shadowpredator", "/camo_cheetah_toxic", "/camo_cheetah_urbangray",
  "/camo_chekermask", "/camo_circuitflow_azul", "/camo_circuitflow_graphitegold", "/camo_circuitflow_sandyforest",
  "/camo_circuitflow_ultraviolet", "/camo_circuitflow_urbangray", "/camo_clearcolor_black", "/camo_clearcolor_clouddancer",
  "/camo_clearcolor_cosmicorange", "/camo_clearcolor_darkcherry", "/camo_clearcolor_deepbrown", "/camo_clearcolor_frostyblue",
  "/camo_clearcolor_wasabi", "/camo_clearcolor_white", "/camo_darkgreen", "/camo_deserttan",
  "/camo_destructedunit", "/camo_digital_airfielddisruptive", "/camo_digital_candystrike", "/camo_digital_crimsonfrost",
  "/camo_digital_earlybloom", "/camo_digital_marine", "/camo_digital_metal", "/camo_digital_neoncharm",
  "/camo_digital_rockysand", "/camo_digital_sandyforest", "/camo_digital_urbangray", "/camo_discoball",
  "/camo_disruptive_arid", "/camo_disruptive_ashengold", "/camo_disruptive_bloodbrilliance", "/camo_disruptive_bloodforged",
  "/camo_disruptive_gold", "/camo_disruptive_graywinter", "/camo_disruptive_junglure", "/camo_disruptive_metal",
  "/camo_disruptive_neoncharm", "/camo_disruptive_sandyforest", "/camo_disruptive_tropicalverdant", "/camo_disruptive_urbangray",
  "/camo_dualtex_arctic", "/camo_dualtex_bloodbrilliance", "/camo_dualtex_candystrike", "/camo_dualtex_darkverdant",
  "/camo_dualtex_desert", "/camo_dualtex_europe", "/camo_dualtex_goldverdant", "/camo_dualtex_mediumgreen_m",
  "/camo_dualtex_metal", "/camo_dualtex_metalverdant", "/camo_dualtex_neoncharm", "/camo_dualtex_reddesert",
  "/camo_dualtex_summerverdant", "/camo_dualtex_tropicalverdant", "/camo_dualtex_winterverdant", "/camo_eaglewings_iridescentgold",
  "/camo_eaglewings_silver", "/camo_eaglewings_wood", "/camo_earthbrown", "/camo_earthred",
  "/camo_earthyellow", "/camo_fielddrab", "/camo_florfuego", "/camo_fluid_azul",
  "/camo_fluid_bloodforged", "/camo_fluid_freestate", "/camo_fluid_goldverdant", "/camo_fluid_lagoon",
  "/camo_fluid_metal", "/camo_fluid_oil", "/camo_fluid_predatorbloom", "/camo_fluid_toxic",
  "/camo_fmilitarygreen", "/camo_forestgreen", "/camo_gold", "/camo_graffiti_emeraldgleam",
  "/camo_graffiti_erin", "/camo_graffiti_rgb", "/camo_graffiti_urbangreen", "/camo_hex_blizzard",
  "/camo_hex_bloodbrilliance", "/camo_hex_bloodforged", "/camo_hex_darkverdant", "/camo_hex_desert",
  "/camo_hex_emeraldgleam", "/camo_hex_gold", "/camo_hex_graywinter", "/camo_hex_imperial",
  "/camo_hex_junglure", "/camo_hex_marine", "/camo_hex_mediumgreen", "/camo_hex_metal",
  "/camo_hex_neoncharm", "/camo_hex_northverdant", "/camo_hex_northwinter", "/camo_hex_rockysand",
  "/camo_hex_sandyforest", "/camo_hex_snowtrees", "/camo_hex_standart", "/camo_hex_tropicalverdant",
  "/camo_hex_urbangray", "/camo_hex_verdantalloy", "/camo_hex_winterverdant", "/camo_hurts_darkverdant",
  "/camo_inferno", "/camo_inferno_cursed", "/camo_interiorgreen", "/camo_kingcheetah_bloodforged",
  "/camo_kingcheetah_candystrike", "/camo_kingcheetah_duskpredator", "/camo_kingcheetah_emeraldgleam", "/camo_kingcheetah_erythristicpredator",
  "/camo_kingcheetah_frostpredator", "/camo_kingcheetah_ghostpredator", "/camo_kingcheetah_gold", "/camo_kingcheetah_imperial",
  "/camo_kingcheetah_marine", "/camo_kingcheetah_metal", "/camo_kingcheetah_neoncharm", "/camo_kingcheetah_northverdant",
  "/camo_kingcheetah_predatorbloom", "/camo_kingcheetah_sandyforest", "/camo_kingcheetah_savannapredator", "/camo_kingcheetah_shadowpredator",
  "/camo_kingcheetah_toxic", "/camo_kingcheetah_urbangray", "/camo_kpa_bloodforged", "/camo_kpa_chosondust",
  "/camo_kpa_metal", "/camo_lagarto_orinoco", "/camo_leaffall_autumn", "/camo_leaffall_darkverdant",
  "/camo_leaffall_emeraldgleam", "/camo_leaffall_gold", "/camo_leaffall_verdant", "/camo_linkage_ashengold",
  "/camo_linkage_bloodforged", "/camo_linkage_erin", "/camo_linkage_gold", "/camo_linkage_imperial",
  "/camo_linkage_metal", "/camo_linkage_neoncharm", "/camo_linkage_plasticpop", "/camo_linkage_urbangray",
  "/camo_loong_azul", "/camo_loong_lagoon", "/camo_loong_predatorbloom", "/camo_masster_aridverdant",
  "/camo_masster_bloodbrilliance", "/camo_masster_bloodforged", "/camo_masster_candystrike", "/camo_masster_crimsonfrost",
  "/camo_masster_crimsongold", "/camo_masster_darkverdant", "/camo_masster_desert", "/camo_masster_europe",
  "/camo_masster_gold", "/camo_masster_junglure", "/camo_masster_mediumgreen_m", "/camo_masster_metal",
  "/camo_masster_metalverdant", "/camo_masster_neoncharm", "/camo_masster_reddesert", "/camo_masster_sumadija",
  "/camo_masster_summerforest", "/camo_masster_summerverdant", "/camo_masster_taurus", "/camo_masster_tropicalverdant",
  "/camo_masster_verdantalloy", "/camo_masster_winterverdant", "/camo_mediumgreen", "/camo_merdc_bloodbrilliance",
  "/camo_merdc_candystrike", "/camo_merdc_darkverdant", "/camo_merdc_desert", "/camo_merdc_greydesert",
  "/camo_merdc_mediumgreen_m", "/camo_merdc_neoncharm", "/camo_merdc_reddesert", "/camo_merdc_snowtemplateplains",
  "/camo_merdc_snowterrain", "/camo_merdc_snowtree", "/camo_merdc_summerverdant", "/camo_merdc_tigris",
  "/camo_merdc_tropicverdant", "/camo_merdc_verdant", "/camo_merdc_winterverdant", "/camo_nightblack",
  "/camo_olddualtex_europe", "/camo_olddualtex_marine", "/camo_oldglory_blackline", "/camo_oldglory_freestate",
  "/camo_oldglory_ranger", "/camo_oldglory_serviceworn", "/camo_oldglory_vanguard", "/camo_pantera_crimsonfrost",
  "/camo_pantera_daggerwood", "/camo_pantera_dusthold", "/camo_pantera_earlybloom", "/camo_pantera_metal",
  "/camo_panterhurt_candystrike", "/camo_pixel_clayverdant", "/camo_pixel_metalverdant", "/camo_pixel_urbanforest",
  "/camo_pixel_urbangreen", "/camo_pixelado_badia", "/camo_pixelado_desierto", "/camo_pixelado_verde",
  "/camo_pla_candystrike", "/camo_pla_emeraldgleam", "/camo_pla_gold", "/camo_pla_marine",
  "/camo_pla_metalverdant", "/camo_pla_neoncharm", "/camo_pla_rockysand", "/camo_pla_sandyforest",
  "/camo_pla_urbangray", "/camo_placeholder", "/camo_python_azul", "/camo_python_goldverdant",
  "/camo_python_graphitegold", "/camo_python_metal", "/camo_python_silver", "/camo_python_toxic",
  "/camo_python_verdant", "/camo_python_verde", "/camo_quiltedfield", "/camo_razor_azul",
  "/camo_razor_bloodforged", "/camo_razor_drysteppe", "/camo_razor_earlybloom", "/camo_razor_erin",
  "/camo_razor_gold", "/camo_razor_metal", "/camo_razor_urbangreen", "/camo_razor_verdant",
  "/camo_razor_verdantalloy", "/camo_roka_azul", "/camo_roka_candystrike", "/camo_roka_emeraldgleam",
  "/camo_roka_metal", "/camo_roka_neoncharm", "/camo_roka_verdant", "/camo_roka_verdantalloy",
  "/camo_rose_bloodbrilliance", "/camo_sakura_arid", "/camo_sakura_ashengold", "/camo_sakura_bloodforged",
  "/camo_sakura_celestialbloom", "/camo_sakura_earlybloom", "/camo_sakura_imperial", "/camo_sakura_lagoon",
  "/camo_sakura_metal", "/camo_sakura_neoncharm", "/camo_sakura_northwinter", "/camo_sakura_predatorbloom",
  "/camo_sakura_sahara", "/camo_sakura_verdant", "/camo_sand", "/camo_sandbrown",
  "/camo_sandgrey", "/camo_scatter_rgb", "/camo_scatter_toxic", "/camo_scavenger",
  "/camo_scavenger_iridescentgold", "/camo_scavenger_verde", "/camo_sequin_azul", "/camo_sequin_gold",
  "/camo_sequin_metal", "/camo_sequin_toxic", "/camo_shearflow_snowfield", "/camo_shearflow_tinsel",
  "/camo_shearflow_urbangreen", "/camo_soccerball_aridverdant", "/camo_soccerball_blackline", "/camo_soccerball_crimsonfrost",
  "/camo_soccerball_erin", "/camo_soccerball_ghostpredator", "/camo_soccerball_graphitegold", "/camo_soccerball_graywinter",
  "/camo_soccerball_imperial", "/camo_soccerball_metal", "/camo_soccerball_obsidiangold", "/camo_splinter_azul",
  "/camo_splinter_blackmetal", "/camo_splinter_blizzard", "/camo_splinter_candystrike", "/camo_splinter_christmas",
  "/camo_splinter_desert", "/camo_splinter_emeraldgleam", "/camo_splinter_forest", "/camo_splinter_gold",
  "/camo_splinter_graywinter", "/camo_splinter_marine", "/camo_splinter_metal", "/camo_splinter_neoncharm",
  "/camo_splinter_northverdant", "/camo_splinter_northwinter", "/camo_splinter_predatorbloom", "/camo_splinter_snowfield",
  "/camo_splinter_wintersignal", "/camo_splinterdazzle_lime", "/camo_splinterdazzle_limewinter", "/camo_splinterdazzle_metal",
  "/camo_tiger_ashengold", "/camo_tiger_bronze", "/camo_tiger_crimsongold", "/camo_tiger_emeraldgleam",
  "/camo_tiger_fiesta", "/camo_tiger_gold", "/camo_tiger_goldverdant", "/camo_tiger_metal",
  "/camo_tiger_sandyforest", "/camo_tiger_toxic", "/camo_topomap_azul", "/camo_topomap_night",
  "/camo_topomap_northwinter", "/camo_topomap_silver", "/camo_topomap_snowfield", "/camo_ukiyowave_graphitegold",
  "/camo_ukiyowave_metalverdant", "/camo_unionjack_freestate", "/camo_unionjack_serviceworn", "/camo_unionjack_vanguard",
  "/camo_vdp_drysteppe", "/camo_vdp_emeraldgleam", "/camo_wavehide_azul", "/camo_wavehide_crimsongold",
  "/camo_wavehide_fiesta", "/camo_wavehide_gold", "/camo_wavehide_goldverdant", "/camo_wavehide_graphitegold",
  "/camo_wavehide_imperial", "/camo_wavehide_marine", "/camo_wavehide_metal", "/camo_wavehide_snowterrain",
  "/camo_wavehide_verdant", "/camo_white", "/camo_woodland_australian", "/camo_woodland_candystrike",
  "/camo_woodland_desert", "/camo_woodland_gold", "/camo_woodland_neoncharm", "/camo_woodland_standardtan",
  "/camo_woodland_standart", "/camo_woodland_winter", "/camoskin_archivefilm", "/camoskin_auroraborealis",
  "/camoskin_cake", "/camoskin_dragonboat", "/camoskin_eaglewings", "/camoskin_emeraldcrystal",
  "/camoskin_festivefoliage", "/camoskin_fleshtank", "/camoskin_forestsoul", "/camoskin_fractureshell",
  "/camoskin_fractureshell_chocolate", "/camoskin_frozenburst", "/camoskin_gogglemirror", "/camoskin_gogglemirror_gold",
  "/camoskin_harvesthide", "/camoskin_haystack", "/camoskin_holitempest", "/camoskin_hotrodflames",
  "/camoskin_incandescentsteel", "/camoskin_ironwale", "/camoskin_jadedragonscales", "/camoskin_jagerblind",
  "/camoskin_katanaedge", "/camoskin_northernlights", "/camoskin_pinata_tuttifrutti", "/camoskin_pixelflux_redfire",
  "/camoskin_rosefall", "/camoskin_seaspirit", "/camoskin_soundwave", "/camoskin_tidalsurge",
  "/camoskin_unionjackflutter",
];

const sessionCache = new Map();

class MwtStalker {
  constructor({ customId = DEFAULT_CUSTOM_ID } = {}) {
    this.base = API;
    this.customId = String(customId || DEFAULT_CUSTOM_ID).trim();
    this.client = axios.create({
      baseURL: this.base,
      timeout: 30_000,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "accept-encoding": "gzip, deflate",
        accept: "*/*",
      },
      validateStatus: () => true,
    });
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => this._snake(item));
    }
    if (typeof obj === "object" && obj.constructor === Object) {
      const result = {};
      for (const key of Object.keys(obj)) {
        const snakeKey = key
          .replace(/([a-z])([A-Z])/g, "$1_$2")
          .replace(/@/g, "at_")
          .toLowerCase();
        result[snakeKey] = this._snake(obj[key]);
      }
      return result;
    }
    return obj;
  }

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s === "true" || s === "1" || s === "yes";
  }

  _parseIds(input) {
    if (Array.isArray(input)) return input.map((v) => String(v).trim()).filter(Boolean);
    return String(input || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }

  _customTags(session) {
    const tags = {
      AppVersion: APP_VERSION,
      ClientVersion: CLIENT_VERSION,
      ClientPlatform: CLIENT_PLATFORM,
      ClientVersionType: CLIENT_VERSION_TYPE,
      Game: GAME,
      LocalTime: String(Math.floor(Date.now() / 1000)),
      Language: LANGUAGE,
    };
    if (session?.playerToken) tags.PlayerToken = session.playerToken;
    if (session?.abOverride) tags.ABTitleDataVersionOverride = session.abOverride;
    return tags;
  }

  async _callFunction(funcName, argument, session = null) {
    const body = {
      FunctionArgument: argument,
      CustomTags: this._customTags(session),
      AuthenticationContext: session?.authenticationContext ?? null,
      CallerEntityProfile: {
        DisplayName: null,
        Lineage: { MasterPlayerAccountId: session?.playFabId ?? null },
      },
    };

    const res = await this.client.post(`/${funcName}`, body);
    const data = res.data;
    if (res.status >= 400) {
      throw new Error(`MWT_HTTP_${res.status}: ${JSON.stringify(data)}`);
    }
    if (data?.Error) {
      throw new Error(`MWT_${data.Error.Code}: ${data.Error.Message ?? ""}`);
    }
    return data;
  }

  async _ensureSession(customId = this.customId, force = false) {
    const cid = String(customId || this.customId).trim();
    if (!force && sessionCache.has(cid)) {
      return sessionCache.get(cid);
    }

    console.log(`[MWT] Login guest (${cid})...`);
    const data = await this._callFunction("LoginMultiFunction/LoginGuest", {
      CustomId: cid,
      CreateAccount: false,
      CustomTags: null,
      InfoRequestParameters: null,
    });

    const session = {
      playFabId: data.PlayFabId,
      playFabTitleId: data.PlayFabTitleId,
      authenticationContext: data.AuthenticationContext,
      playerToken: data.PlayerToken,
      abOverride: data.ABTestsState?.ABTitleDataVersionOverride ?? null,
      newlyCreated: data.NewlyCreated,
      displayName: data.InfoResultPayload?.PlayerProfile?.DisplayName ?? null,
    };
    sessionCache.set(cid, session);
    return session;
  }

  _cleanProfile(data) {
    const statistics = {};
    for (const item of data.Statistics ?? []) statistics[item.Name] = item.Value;
    return {
      playerId: data.PlayerId,
      displayName: data.DisplayName,
      avatarUrl: data.AvatarUrl ?? null,
      lastLogin: data.LastLogin ?? null,
      created: data.Created ?? null,
      statistics,
    };
  }

  _cleanClanState(state) {
    return state
      ? {
          ClanId: state.ClanId,
          Tag: state.Tag,
          TagColor: state.TagColor,
          EmblemData: state.EmblemData,
          FlagData: state.FlagData,
          BackgroundData: state.BackgroundData,
        }
      : null;
  }

  _cleanLeaderboard(statisticName, data) {
    return {
      statisticName,
      version: data.Version,
      nextReset: data.NextReset,
      entries: (data.Leaderboard ?? []).map((entry) => ({
        position: entry.Position,
        playFabId: entry.PlayFabId,
        displayName: entry.DisplayName,
        statValue: entry.StatValue,
      })),
    };
  }

  async loginGuest({ custom_id = "", customId = "", force = false } = {}) {
    console.log("[MWT] Menjalankan 'login'...");
    try {
      const cid = String(custom_id || customId || this.customId).trim();
      const session = await this._ensureSession(cid, this._parseBool(force, false));
      return { status: true, result: this._snake(session) };
    } catch (e) {
      console.error("[MWT][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async serverInfo({ custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'server_info'...");
    try {
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const bootstrap = await this._callFunction("GetBootstrapConfig", {}, session);
      return {
        status: true,
        result: this._snake({
          ...MWT,
          bootstrap,
          counts: {
            units: UNITS.length,
            weapons: WEAPONS.length,
            maps: MAPS.length,
            camouflages: CAMOUFLAGES.length,
            statistics: STATISTICS.length,
          },
        }),
      };
    } catch (e) {
      console.error("[MWT][ERR] server_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async profileStates({ player_ids = "", playerIds = "", ids = "", custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'states'...");
    try {
      const list = this._parseIds(player_ids || playerIds || ids);
      if (!list.length) throw new Error("Parameter 'player_ids' (atau 'ids') wajib diisi.");
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction("GetPlayerProfileStates", { PlayerIds: list }, session);
      const result = {};
      for (const [id, st] of Object.entries(data.ProfileStates ?? {})) {
        const clanState = this._cleanClanState(st.ClanState);
        result[id] = {
          playerId: id,
          name: st.Name,
          level: st.Level,
          avatar: st.Avatar,
          clan: clanState,
          lastLoginDate: st.LastLoginDate,
          statistics: st.Statistics ?? {},
        };
      }
      return { status: true, result: this._snake(result) };
    } catch (e) {
      console.error("[MWT][ERR] states:", e.message);
      return { status: false, result: e.message };
    }
  }

  async displayNames({ player_ids = "", playerIds = "", ids = "", custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'names'...");
    try {
      const list = this._parseIds(player_ids || playerIds || ids);
      if (!list.length) throw new Error("Parameter 'player_ids' (atau 'ids') wajib diisi.");
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction("GetPlayerDisplayNames", { PlayerIds: list }, session);
      return { status: true, result: this._snake(data.DisplayNames ?? {}) };
    } catch (e) {
      console.error("[MWT][ERR] names:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalkAccount({ player_id = "", playerId = "", id = "", custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'stalk'...");
    try {
      const pid = String(player_id || playerId || id || "").trim();
      if (!pid) throw new Error("Parameter 'player_id' (atau 'id') wajib diisi.");
      const session = await this._ensureSession(custom_id || customId || this.customId);

      const profile = await this._callFunction(
        "GetPlayerProfile",
        {
          PlayerId: pid,
          ShowDisplayName: true,
          ShowStatistics: true,
          ShowAvatarUrl: true,
          ShowContactEmailAddresses: false,
          ShowLocations: false,
          ShowLastLogin: true,
          ShowCreated: true,
        },
        session
      );

      const statesData = await this._callFunction("GetPlayerProfileStates", { PlayerIds: [pid] }, session);
      const st = statesData.ProfileStates?.[pid] ?? {};
      const clan = this._cleanClanState(st.ClanState);

      return {
        status: true,
        result: this._snake({
          ...this._cleanProfile(profile),
          level: st.Level ?? null,
          avatar: st.Avatar ?? null,
          clan: clan
            ? {
                clanId: clan.ClanId,
                tag: clan.Tag,
                tagColor: clan.TagColor,
                emblemData: clan.EmblemData,
                flagData: clan.FlagData,
                backgroundData: clan.BackgroundData,
              }
            : null,
        }),
      };
    } catch (e) {
      console.error("[MWT][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankList({
    statistic = "KillsWeekly",
    statistic_name = "",
    statisticName = "",
    stat = "",
    start = 0,
    count = 100,
    around = false,
    custom_id = "",
    customId = "",
  } = {}) {
    console.log("[MWT] Menjalankan 'rank'...");
    try {
      const statName = String(statistic_name || statisticName || stat || statistic || "KillsWeekly").trim();
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction(
        "GetLeaderboard",
        {
          StatisticName: statName,
          StartPosition: Number(start) || 0,
          Count: Number(count) || 100,
          IsAroundPlayer: this._parseBool(around, false),
        },
        session
      );
      return { status: true, result: this._snake(this._cleanLeaderboard(statName, data)) };
    } catch (e) {
      console.error("[MWT][ERR] rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchByName({
    nickname = "",
    name = "",
    q = "",
    query = "",
    statistic = "KillsWeekly",
    statistic_name = "",
    exact = false,
    custom_id = "",
    customId = "",
  } = {}) {
    console.log("[MWT] Menjalankan 'search_player'...");
    try {
      const target = String(nickname || name || q || query || "").trim().toLowerCase();
      if (!target) throw new Error("Parameter 'nickname' (atau 'q') wajib diisi.");
      const isExact = this._parseBool(exact, false);

      const rankRes = await this.rankList({
        statistic: statistic_name || statistic,
        custom_id: custom_id || customId,
      });
      if (!rankRes.status) return rankRes;

      const entries = rankRes.result?.entries || [];
      const matched = entries.filter((entry) => {
        const dn = String(entry.display_name ?? "").toLowerCase();
        return isExact ? dn === target : dn.includes(target);
      });

      return { status: true, result: matched };
    } catch (e) {
      console.error("[MWT][ERR] search_player:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clanList({
    q = "",
    query = "",
    search = "",
    phrase = "",
    search_phrase = "",
    page_size = 20,
    limit = "",
    custom_id = "",
    customId = "",
  } = {}) {
    console.log("[MWT] Menjalankan 'clans'...");
    try {
      const searchPhrase = String(search_phrase || phrase || q || query || search || "").trim();
      const ps = Number(limit || page_size) || 20;
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction(
        "ClansMultiFunction/GetClansList",
        {
          PageSize: ps,
          SearchPhrase: searchPhrase,
          ShowOnlyLevelSuitableClans: false,
          JoinModes: null,
        },
        session
      );
      return { status: true, result: this._snake(data.Items ?? []) };
    } catch (e) {
      console.error("[MWT][ERR] clans:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clanDetail({ clan_id = "", clanId = "", id = "", custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'clan_detail'...");
    try {
      const cid = String(clan_id || clanId || id || "").trim();
      if (!cid) throw new Error("Parameter 'clan_id' (atau 'id') wajib diisi.");
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction("clans_GetClanDetails", { ClanId: cid }, session);
      const creator = data.CreatorData
        ? {
            playerId: data.CreatorData.PlayerId,
            name: data.CreatorData.Name,
            level: data.CreatorData.Level,
            avatar: data.CreatorData.Avatar,
            lastActivityDate: data.CreatorData.LastActivityDate,
            totalClanPoints: data.CreatorData.TotalClanPoints,
            seasonClanPoints: data.CreatorData.SeasonClanPoints,
            weekClanPoints: data.CreatorData.WeekClanPoints,
            isOnline: data.CreatorData.IsOnline,
          }
        : null;
      return { status: true, result: this._snake({ ...data, CreatorData: creator }) };
    } catch (e) {
      console.error("[MWT][ERR] clan_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clanRating({ custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'clan_rating'...");
    try {
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction("clans_GetClansListByRating", { OrderBy: null }, session);
      return {
        status: true,
        result: this._snake({
          myClanPlaceInRating: data.MyClanPlaceInRating ?? null,
          items: data.Items ?? [],
        }),
      };
    } catch (e) {
      console.error("[MWT][ERR] clan_rating:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clanMembers({ page_size = 50, limit = "", custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'clan_members'...");
    try {
      const ps = Number(limit || page_size) || 50;
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction("ClansMultiFunction/GetClanMembersList", { PageSize: ps }, session);
      return { status: true, result: this._snake(data.Items ?? []) };
    } catch (e) {
      console.error("[MWT][ERR] clan_members:", e.message);
      return { status: false, result: e.message };
    }
  }

  async titleData({ custom_id = "", customId = "" } = {}) {
    console.log("[MWT] Menjalankan 'title_data'...");
    try {
      const session = await this._ensureSession(custom_id || customId || this.customId);
      const data = await this._callFunction("GetTitleData", {}, session);
      const parsed = typeof data.Content === "string" ? JSON.parse(data.Content) : data;
      return { status: true, result: this._snake(parsed) };
    } catch (e) {
      console.error("[MWT][ERR] title_data:", e.message);
      return { status: false, result: e.message };
    }
  }

  units({ q = "", keyword = "" } = {}) {
    const kw = String(q || keyword || "").trim().toLowerCase();
    const list = kw ? UNITS.filter((name) => name.toLowerCase().includes(kw)) : UNITS;
    return { status: true, result: { total: list.length, units: list } };
  }

  weapons({ q = "", keyword = "" } = {}) {
    const kw = String(q || keyword || "").trim().toLowerCase();
    const list = kw ? WEAPONS.filter((name) => name.toLowerCase().includes(kw)) : WEAPONS;
    return { status: true, result: { total: list.length, weapons: list } };
  }

  staticData() {
    return {
      status: true,
      result: {
        statistics: STATISTICS,
        leaderboard_statistics: LEADERBOARD_STATISTICS,
        maps: MAPS,
        camouflages: CAMOUFLAGES,
      },
    };
  }
}

export default {
  name: "mwt",
  aliases: ["/api/game/mwt","/api/stalker/mwt_tank","/api/stalker/tankbattles"],
  description: "MWT Tank Battles Account & Clan Stalker API (sumber: mwtapi.artstorm.com)",
  category: "stalker",
  example: "/api/stalker/mwt?action=rank&statistic=KillsWeekly",
  required: ["action"],
  options: {
    action: [
      "stalk",
      "search_player",
      "rank",
      "rank_around",
      "states",
      "names",
      "clans",
      "clan_detail",
      "clan_rating",
      "clan_members",
      "server_info",
      "title_data",
      "units",
      "weapons",
      "static_data",
      "login",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/stalker/mwt",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "stalk",
      "search_player",
      "rank",
      "rank_around",
      "states",
      "names",
      "clans",
      "clan_detail",
      "clan_rating",
      "clan_members",
      "server_info",
      "title_data",
      "units",
      "weapons",
      "static_data",
      "login",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new MwtStalker({
      customId: params.custom_id || params.customId || DEFAULT_CUSTOM_ID,
    });

    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalkAccount(params);
          break;
        case "search_player":
          response = await api.searchByName(params);
          break;
        case "rank":
          response = await api.rankList(params);
          break;
        case "rank_around":
          response = await api.rankList({ ...params, around: true });
          break;
        case "states":
          response = await api.profileStates(params);
          break;
        case "names":
          response = await api.displayNames(params);
          break;
        case "clans":
        case "search_clan":
          response = await api.clanList(params);
          break;
        case "clan_detail":
          response = await api.clanDetail(params);
          break;
        case "clan_rating":
          response = await api.clanRating(params);
          break;
        case "clan_members":
          response = await api.clanMembers(params);
          break;
        case "server_info":
          response = await api.serverInfo(params);
          break;
        case "title_data":
          response = await api.titleData(params);
          break;
        case "units":
          response = api.units(params);
          break;
        case "weapons":
          response = api.weapons(params);
          break;
        case "static_data":
          response = api.staticData();
          break;
        case "login":
          response = await api.loginGuest(params);
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      return res.status(200).json({
        action,
        ...response,
      });
    } catch (error) {
      console.error(`[FATAL ERROR] Gagal pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal.",
        error: error.message || "Unknown Error",
      });
    }
  },
};