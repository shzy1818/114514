/**
 * 《缄默之秋3.5_诺改1.0_MVU优化与末日战斗重做版》MVU 双向桥接引擎
 * 严格遵循角色卡内嵌 ZOD Schema 与世界书条目 11/12/13/14/31/591 规范。
 */

import { addLog, pushPendingAction, checkAutoAchievements, applySystemTags, getTitleEffect, deriveBlueprintTargetDesc, normalizeBuildingSpec } from './core.js';

export const JMZQ_SPECIAL_KEYS = [
    { key: 'S', name: '力量', desc: '负重上限、近战与投掷伤害、物理破坏' },
    { key: 'P', name: '感知', desc: '热兵器/弓弩命中、索敌洞察与搜刮发现' },
    { key: 'E', name: '耐力', desc: '生命/体力上限(100+E×5)、负重与抗感染' },
    { key: 'C', name: '魅力', desc: '说服议价、领导力与人类敌对战意威慑' },
    { key: 'I', name: '智力', desc: '技能经验加成、制造配方等级与医疗' },
    { key: 'A', name: '敏捷', desc: '战斗先手、闪避、潜行与高危地形移动' },
    { key: 'L', name: '意志', desc: '精神上限(100+L×5)、恐慌与痛觉豁免' },
];

export const MVU_EMERGENCY_ACTIONS = [
    { id: 'heal_vital', label: '回满生命/体力', cost: 120, desc: '恢复 HP 与体力至上限，并清除流血/轻伤等常规减益' },
    { id: 'heal_sanity', label: '稳定精神 SAN', cost: 100, desc: '恢复精神值(sanity)至上限，缓解幻听与理智崩溃' },
    { id: 'purge_virus', label: '净化 COVID-30', cost: 300, desc: '将感染度(infection)清零，并洗净全身装备“尸血污染”标签' },
    { id: 'full_supply_clean', label: '饱食洁净补给', cost: 60, desc: '回满饱食、饱水与卫生值，清零全身衣甲与武器脏污度' },
];

export const MVU_SKILL_RANK_META = {
    1: { rank: '入门', hit: 0, intent: 1, med: 0, adv: '常规 1d20 检定' },
    2: { rank: '熟练', hit: 2, intent: 2, med: 15, adv: '稳定完成常规操作（可领悟衍生战术招式）' },
    3: { rank: '精通', hit: 4, intent: 4, med: 30, adv: '对Lv0/无智行尸攻击享优势(2d20取高)，每战1次快速换弹' },
    4: { rank: '专家', hit: 6, intent: 6, med: 45, adv: '对≤Lv1目标享优势(2d20取高)，武器卡壳率减半' },
    5: { rank: '大师', hit: 8, intent: 8, med: 60, adv: '对≤Lv2目标享优势(2d20取高)，快速换弹每回合可用' },
};

export const MVU_SKILL_UPGRADE_COSTS = { 1: 120, 2: 260, 3: 480, 4: 800 };
export const MVU_TRAIT_UPGRADE_COSTS = { 1: 200, 2: 380, 3: 620, 4: 950 };
export const MVU_FOUNDATION_SKILL_COST = 100;
export const MVU_TACTICAL_UNLOCK_COST = 150;
export const MVU_TRAIT_AWAKEN_COST = 100;

export const MVU_VALID_ITEM_CATEGORIES = [
    '食物与水', '医疗药品', '建筑材料', '武器弹药',
    '燃料能源', '工具零件', '护甲衣物', '载具配件', '其他杂物',
];

export function inferMvuItemCategory(specCategory, sysCategory = '', name = '', desc = '', tags = []) {
    const raw = String(specCategory || '').trim();
    if (MVU_VALID_ITEM_CATEGORIES.includes(raw)) return raw;
    const tagStr = Array.isArray(tags) ? tags.join(' ') : String(tags || '');
    const text = `${raw} ${name || ''} ${desc || ''} ${tagStr}`;
    if (/武器|枪|刀|剑|斧|炮|弹药|子弹|榴弹|手雷|地雷|箭矢/.test(text)) return '武器弹药';
    if (/护甲|防具|衣|甲|头盔|手套|战靴|背包|护膝/.test(text)) return '护甲衣物';
    if (/医疗|治疗|药|针|剂|绷带|止血|凝胶|血清|疫苗|稳定|急救|康复|消毒|糖原|恢复/.test(text)) return '医疗药品';
    if (/食物|水|口粮|罐头|饼干|饮|餐|肉干|压缩/.test(text)) return '食物与水';
    if (/燃料|电池|汽油|柴油|核能|能源|电芯/.test(text)) return '燃料能源';
    if (/载具配件|车载|引擎|轮胎|装甲板|挂架/.test(text)) return '载具配件';
    if (/建筑材料|建材|钢材|水泥|木材|砖/.test(text)) return '建筑材料';
    if (/工具|零件|组件|芯片|电子|元件|维修|信标/.test(text)) return '工具零件';
    if (sysCategory === '武器防具') return '武器弹药';
    if (sysCategory === '材料奇物') return '工具零件';
    return '其他杂物';
}

export const MVU_VALID_SLOTS = [
    '头部', '面部', '躯干', '手臂', '手部', '腿部', '脚部', '主手', '副手', '背负',
];

export const MVU_VALID_SHELTER_TYPES = [
    '固定住宅', '地下设施', '工业据点', '军事设施', '临时据点', '水上据点', '其他',
];

export const MVU_CAMP_BUILDING_TYPES = [
    '居住', '防御', '生产', '仓储', '医疗', '训练', '研究', '其他',
];

export const MVU_SHELTER_UPGRADE_SPECS = {
    capacity: { label: '居所扩容 (+2人)', cost: 120 },
    power: { label: '供能系统升级', cost: 180 },
    water: { label: '供水净水升级', cost: 160 },
    defense: { label: '防御体系强化', cost: 220 },
    facilities: { label: '功能设施扩展', cost: 200 },
    repair: { label: '全面修缮 (100%)', cost: 80 },
};

export function sanitizeMvuTagsAndEffects(tags = [], effects = {}) {
    let cleanTags = Array.isArray(tags) ? tags.map((t) => String(t || '').trim()).filter(Boolean) : [];
    const hasSingleAlly = cleanTags.some((t) => /^单体\(友方\)$/.test(t));
    if (hasSingleAlly) {
        cleanTags = cleanTags.filter((t) => !/^自身$/.test(t));
    }

    const cleanEffects = {};
    if (effects && typeof effects === 'object' && !Array.isArray(effects)) {
        for (const [k, v] of Object.entries(effects)) {
            if (!k) continue;
            let text = String(v ?? '');
            text = text
                .replace(/\[\s*(?:自身\s*\/\s*单体\(友方\)|单体\(友方\)\s*\/\s*自身)\s*\]/g, '[单体(友方)]')
                .trim();
            cleanEffects[k] = text;
        }
    }
    return { tags: cleanTags, effects: cleanEffects };
}

export function getMvuSkillRankMeta(lv) {
    const n = Math.max(1, Math.floor(Number(lv) || 1));
    if (MVU_SKILL_RANK_META[n]) return MVU_SKILL_RANK_META[n];
    return {
        rank: n >= 10 ? '神话' : '超凡',
        hit: 8 + (n - 5) * 2,
        intent: 8 + (n - 5) * 2,
        med: Math.min(95, 60 + (n - 5) * 5),
        adv: '超凡/神话级专精，全对抗享高阶优势且快速换弹零消耗',
    };
}

function getMvuSkillUpgradeCost(lv) {
    const cur = Math.max(1, Math.floor(Number(lv) || 1));
    if (cur <= 4) return MVU_SKILL_UPGRADE_COSTS[cur] || 800;
    return 800 + (cur - 4) * 400;
}

export function getMvuTraitUpgradeCost(tier) {
    const cur = Math.max(1, Math.floor(Number(tier) || 1));
    if (cur <= 4) return MVU_TRAIT_UPGRADE_COSTS[cur] || 950;
    return 950 + (cur - 4) * 450;
}

export const MVU_FOUNDATION_SKILLS = [
    {
        name: '枪械射击',
        category: '战斗技能',
        attr: 'P',
        effectKey: '枪械操控与弹道修正',
        effectVal: 'Lv.1(入门) 步/手枪基本握持与瞄准呼吸控制，减少无依托射击晃动。',
        desc: '通过万界系统灌输的军警热兵器基础射手课程，涵盖保险解除、据枪稳姿与故障排除。',
    },
    {
        name: '近身格斗',
        category: '战斗技能',
        attr: 'S',
        effectKey: '冷兵器格挡与发力',
        effectVal: 'Lv.1(入门) 掌握基础挥砍重心与护头格挡动作，近身缠斗不易被轻易夺刃。',
        desc: '涵盖冷兵器劈刺轨迹、防扑咬推挡与利用体重卸力的近身保命格斗基础。',
    },
    {
        name: '临床急救',
        category: '生存专业',
        attr: 'I',
        effectKey: '创伤止血与清创',
        effectVal: 'Lv.1(入门) 能正确使用止血带、消毒棉与无菌敷料处理常规外伤。',
        desc: '系统灌输的战地急救SOP，包含动脉压迫止血、骨折临时固定与创口防感染清创。',
    },
    {
        name: '机械维修',
        category: '生存专业',
        attr: 'I',
        effectKey: '器械拆解与检修',
        effectVal: 'Lv.1(入门) 可进行常规枪械保养、车辆基础油水检查与简易部件更换。',
        desc: '涵盖基础机械公差认知、工具拆装与末世载具及武器耐久维护的实用维修手艺。',
    },
    {
        name: '潜行隐蔽',
        category: '生存专业',
        attr: 'A',
        effectKey: '脚步消音与阴影隐蔽',
        effectVal: 'Lv.1(入门) 懂得控制落脚重心、避开碎玻璃并利用遮蔽物降低被听觉索敌概率。',
        desc: '针对听觉敏感型狂病者与敌对哨兵的潜行步态训练，减少移动噪音外泄。',
    },
    {
        name: '废土搜刮',
        category: '生存专业',
        attr: 'P',
        effectKey: '物资辨识与暗格排查',
        effectVal: 'Lv.1(入门) 搜索废墟时更快锁定高价值补给与夹层暗格，降低翻找噪音。',
        desc: '熟知末日前商店、药房与办公楼的物资藏匿规律，提升搜刮效率与危险规避意识。',
    },
];

const RARITY_TO_QUALITY = {
    '普通': '普通',
    '精良': '精良',
    '稀有': '稀有',
    '史诗': '史诗',
    '传说': '传说',
    '神话': '神话',
};

const RARITY_TO_ORIGIN = {
    '普通': '原品民用',
    '精良': '原品警用',
    '稀有': '原品军用',
    '史诗': '原品军用',
    '传说': '原品军用',
    '神话': '原品军用',
};

const RARITY_POWER_SCALE = {
    '普通': 1.0,
    '精良': 1.35,
    '稀有': 1.75,
    '史诗': 2.25,
    '传说': 2.9,
    '神话': 3.8,
};

// ===== 主卡《核心数值总表》兜底标尺（无 mvuSpec 时使用） =====
const RARITY_T = { '普通': 0, '精良': 0.25, '稀有': 0.5, '史诗': 0.75, '传说': 1, '神话': 1 };
const QUALITY_TIER = { '普通': 1, '精良': 2, '稀有': 3, '史诗': 4, '传说': 5, '神话': 5 };
const ORIGIN_BASE = { '民用': 0, '混用': 1.2, '警用': 2.5, '军用': 5 };
const ORIGIN_CUMBER = { '民用': 1.3, '混用': 1.15, '警用': 1.0, '军用': 0.8 };
function originTier(origin) { const s = String(origin || ''); return /军用/.test(s) ? '军用' : /警用/.test(s) ? '警用' : /混用/.test(s) ? '混用' : '民用'; }
function pickRange(min, max, rarity) { const t = RARITY_T[rarity] ?? 0.25; return Math.round(min + (max - min) * t); }
function getETier(rarity, origin) { return ORIGIN_BASE[originTier(origin)] + (QUALITY_TIER[rarity] || 1); }
function r1(n) { return Math.round(n * 10) / 10; }

const SCIFI_FANTASY_RE = /动力|外骨骼|机甲|纳米|等离子|激光|电磁|磁轨|伽马|聚能|高频|光剑|粒子|量子|反物质|零点|轨道|星际|泰坦|阿斯塔特|Astartes|魔导|符文|附魔|灵能|仙器|神器|圣器|秘银|龙鳞|虚空|星穹|因果|概念|原初|超凡|黑科技|聚变|裂变|相位|护盾|力场/i;
const POWER_ARMOR_RE = /动力甲|动力装甲|外骨骼|纳米战衣|机甲战衣|全身甲|全身护甲|魔导.*(?:甲|铠)|星际战甲|动力铠|神装|战甲/i;
const SCIFI_MULT_BY_RARITY = { '普通': 1.1, '精良': 1.25, '稀有': 1.45, '史诗': 1.9, '传说': 2.7, '神话': 3.8 };
function isSciFiOrFantasy(text, rarity) {
    return rarity === '神话' || SCIFI_FANTASY_RE.test(String(text || ''));
}

export function cardFirearmProfile(name, desc, rarity, origin) {
    const text = `${name} ${desc || ''}`;
    const civ = originTier(origin) === '民用';
    let profile;
    if (/火箭筒|榴弹发射器|榴弹枪|迫击炮|火炮|喷火器|火焰喷射/.test(text)) profile = { atk: pickRange(95, 160, rarity), pen: pickRange(60, 80, rarity), dist: '中远程(30)', extra: ['理化毁灭', '范围: 近距(2)+圆(敌方)'] };
    else if (/反器材|\.50|BMG|重狙/.test(text)) profile = { atk: pickRange(95, 160, rarity), pen: pickRange(60, 80, rarity), dist: '超远距(65)', extra: ['理化毁灭'] };
    else if (/手枪|左轮/.test(name)) profile = { atk: civ ? pickRange(24, 32, rarity) : pickRange(34, 44, rarity), pen: 0, dist: '近距(8)', extra: [] };
    else if (/冲锋枪|微冲|SMG/i.test(name)) profile = { atk: pickRange(32, 42, rarity), pen: 0, dist: '近中程(12)', extra: [] };
    else if (/霰弹/.test(name)) profile = { atk: civ ? pickRange(48, 60, rarity) : pickRange(58, 72, rarity), pen: 0, dist: '近距(5)', extra: [] };
    else if (/机枪/.test(name)) profile = { atk: pickRange(52, 68, rarity), pen: pickRange(20, 30, rarity), dist: '中远程(30)', extra: [] };
    else if (/狙击|栓动|精确射手|射手步枪|\.338|7\.62x51|DMR/i.test(text)) profile = { atk: pickRange(68, 95, rarity), pen: pickRange(35, 50, rarity), dist: '远程(45)', extra: [] };
    else profile = { atk: pickRange(46, 62, rarity), pen: pickRange(15, 25, rarity), dist: '中远程(25)', extra: [] };

    if (isSciFiOrFantasy(text, rarity)) {
        const mult = SCIFI_MULT_BY_RARITY[rarity] || 1.4;
        profile.atk = clamp(Math.round(profile.atk * mult), profile.atk, 480);
        profile.pen = clamp(Math.max(profile.pen, 25) + Math.round(mult * 14), 0, 90);
        if (rarity === '传说' || rarity === '神话' || /等离子|伽马|反物质|轨道|零点|魔导炮|电磁炮|磁轨炮|裂变/i.test(text)) {
            if (!profile.extra.includes('理化毁灭')) profile.extra.push('理化毁灭');
        }
    }
    return profile;
}
export function cardMeleeProfile(name, subKind, rarity, origin, desc = '') {
    const civ = originTier(origin) === '民用';
    let profile;
    if (subKind === 'polearm') profile = { atk: pickRange(22, 36, rarity), dist: '极近(1)' };
    else if (/匕首|短刀|刺刀|爪/.test(name)) profile = { atk: civ ? pickRange(10, 18, rarity) : pickRange(20, 28, rarity), dist: '贴身(0)' };
    else if (/破障|军工|战斧/.test(name)) profile = { atk: pickRange(30, 44, rarity), dist: '贴身(0)' };
    else if (subKind === 'blunt' || /斧|撬棍|工兵铲|棍|棒|锤/.test(name)) profile = { atk: pickRange(18, 32, rarity), dist: '贴身(0)' };
    else profile = { atk: pickRange(30, 44, rarity), dist: '贴身(0)' };

    if (isSciFiOrFantasy(`${name} ${desc || ''}`, rarity)) {
        const mult = SCIFI_MULT_BY_RARITY[rarity] || 1.4;
        profile.atk = clamp(Math.round(profile.atk * mult), profile.atk, 380);
    }
    return profile;
}
export function cardArmorProfile(slot, rarity, origin, name = '', desc = '') {
    const text = `${name || ''} ${desc || ''}`;
    if (POWER_ARMOR_RE.test(text)) {
        const baseTorso = { '普通': 28, '精良': 42, '稀有': 58, '史诗': 85, '传说': 135, '神话': 210 }[rarity] || 58;
        const slotMult = slot === '躯干' ? 1.0 : slot === '头部' ? 0.6 : slot === '腿部' ? 0.55 : 0.35;
        const def = clamp(Math.round(baseTorso * slotMult), 10, 260);
        const cumber = slot === '躯干'
            ? clamp(r1(6 - (QUALITY_TIER[rarity] || 3) * 0.6), 2, 6)
            : clamp(r1(def * 0.08), 0.5, 3);
        const qt = QUALITY_TIER[rarity] || 3;
        return {
            def,
            cumber,
            biteProof: clamp(85 + qt * 3, 85, 100),
            infectBlock: clamp(85 + qt * 3, 85, 100),
        };
    }

    const E = getETier(rarity, origin);
    const f = ORIGIN_CUMBER[originTier(origin)];
    let def; let cumber;
    if (slot === '躯干') { def = clamp(Math.round(E * 3.5), 4, 35); cumber = clamp(r1(def * 0.3 * f), 3, 12); }
    else if (slot === '头部') { def = clamp(Math.round(E * 2), 2, 20); cumber = clamp(r1(def * 0.3 * f), 1, 7); }
    else if (slot === '腿部') { def = clamp(Math.round(E * 1.8), 2, 18); cumber = clamp(r1(def * 0.3 * f), 1, 6); }
    else { def = clamp(Math.round(E), 1, 10); cumber = clamp(r1(def * 0.35 * f), 0.5, 4); }
    let biteProof = clamp(Math.round(E * 8), 10, 90);
    let infectBlock = clamp(Math.round(E * 7), 10, 85);

    if (isSciFiOrFantasy(text, rarity)) {
        const mult = SCIFI_MULT_BY_RARITY[rarity] || 1.35;
        const maxCap = slot === '躯干' ? 115 : slot === '头部' ? 65 : slot === '腿部' ? 60 : 35;
        def = clamp(Math.round(def * mult), def, maxCap);
        biteProof = clamp(Math.round(biteProof * 1.15), 25, 100);
        infectBlock = clamp(Math.round(infectBlock * 1.15), 25, 100);
    }
    return { def, cumber, biteProof, infectBlock };
}
export function cardCarryGearProfile(origin) {
    const o = originTier(origin);
    if (o === '军用') return { cumber: 2, offset: 10, carry: 7 };
    if (o === '警用') return { cumber: 1.5, offset: 6, carry: 4 };
    if (o === '混用') return { cumber: 1.2, offset: 4, carry: 3 };
    return { cumber: 1, offset: 2.5, carry: 2 };
}
export function cardVehicleProfile(vType, name, desc, rarity) {
    const text = `${name} ${desc || ''}`;
    let p;
    if (isSciFiOrFantasy(text, rarity) || /浮空|反重力|磁悬浮|星舰|飞舟|穿梭机/.test(text)) {
        p = { dur: [2500, 12000], def: [110, 340], atk: [180, 450] };
    } else if (/自行车|手推车|人力/.test(text)) p = { dur: [120, 200], def: [3, 8], atk: [12, 22] };
    else if (vType === '二轮载具') p = { dur: [220, 380], def: [8, 18], atk: [28, 48] };
    else if (vType === '重装载具' && !/重卡/.test(text)) p = { dur: [2000, 4200], def: [90, 160], atk: [160, 250] };
    else if (vType === '基地型载具' || /重卡|房车|大巴|卡车/.test(text)) p = { dur: [950, 2000], def: [45, 75], atk: [120, 175] };
    else if (vType === '商用车辆' || /SUV|越野|皮卡|四驱/i.test(text)) p = { dur: [680, 850], def: [35, 55], atk: [75, 95] };
    else p = { dur: [500, 650], def: [20, 32], atk: [55, 75] };
    return { durability: pickRange(p.dur[0], p.dur[1], rarity), def: pickRange(p.def[0], p.def[1], rarity), atk: pickRange(p.atk[0], p.atk[1], rarity) };
}

const ATTR_TO_SPECIAL = {
    str: 'S', S: 'S', '力量': 'S',
    per: 'P', P: 'P', '感知': 'P',
    vit: 'E', E: 'E', '体质': 'E', '耐力': 'E',
    C: 'C', '魅力': 'C',
    spi: 'I', I: 'I', '精神': 'I', '智力': 'I',
    agi: 'A', A: 'A', '敏捷': 'A',
    luk: 'L', L: 'L', '气运': 'L', '意志': 'L',
};

function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
}

function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

export function isJmzqStatData(statData) {
    return Boolean(
        statData
        && typeof statData === 'object'
        && statData.SPECIAL
        && statData['核心状态']
        && statData['装备']
        && statData['物品'],
    );
}

let internalCommitDepth = 0;

export function isInternalMvuCommit() {
    return internalCommitDepth > 0;
}

/**
 * 从 SillyTavern 当前对话倒序查找最新含《缄默之秋3.5》MVU stat_data 的楼层
 * 优先定位最新 AI 消息楼层（与角色卡状态栏 resolveMvuEnvelope 一致），并记录尾随的用户楼层
 */
export function findLatestMvuRecord(stContext, mvuGlobal = globalThis.Mvu) {
    const chat = Array.isArray(stContext?.chat) ? stContext.chat : [];
    const maxFloor = chat.length - 1;
    const trailingUserFloors = [];
    for (let i = maxFloor; i >= 0; i--) {
        if (!chat[i]?.is_user) break;
        trailingUserFloors.push(i);
    }

    const readFloorBundle = (fid) => {
        if (mvuGlobal && typeof mvuGlobal.getMvuData === 'function') {
            try {
                const bundle = mvuGlobal.getMvuData({ type: 'message', message_id: fid });
                if (isJmzqStatData(bundle?.stat_data)) return bundle;
            } catch {
                // 忽略单楼层读取异常
            }
        }
        if (typeof fid === 'number' && chat[fid]?.variables) {
            const msg = chat[fid];
            const bundle = Array.isArray(msg.variables) ? msg.variables[msg.swipe_id || 0] : msg.variables;
            if (isJmzqStatData(bundle?.stat_data)) return bundle;
        }
        return null;
    };

    if (maxFloor >= 0) {
        const minScan = Math.max(0, maxFloor - 25);
        // 1. 优先找最新含 stat_data 的 AI 楼层
        for (let i = maxFloor; i >= minScan; i--) {
            if (chat[i]?.is_user) continue;
            const bundle = readFloorBundle(i);
            if (bundle) {
                return {
                    floor: i,
                    trailingUserFloors: trailingUserFloors.filter((uf) => uf > i),
                    bundle: deepClone(bundle),
                    statData: null,
                };
            }
        }
        // 2. 兜底找任意含 stat_data 的楼层
        for (let i = maxFloor; i >= minScan; i--) {
            const bundle = readFloorBundle(i);
            if (bundle) {
                return { floor: i, trailingUserFloors: [], bundle: deepClone(bundle), statData: null };
            }
        }
    } else {
        for (const fid of ['latest', -1, -2, -3]) {
            const bundle = readFloorBundle(fid);
            if (bundle) {
                return { floor: 0, trailingUserFloors: [], bundle: deepClone(bundle), statData: null };
            }
        }
    }

    return null;
}

function writeVariablesDirect(stContext, floor, bundle) {
    const msg = stContext?.chat?.[floor];
    if (!msg?.variables) return false;
    if (Array.isArray(msg.variables)) {
        msg.variables[msg.swipe_id || 0] = deepClone(bundle);
    } else {
        msg.variables = deepClone(bundle);
    }
    return true;
}

function notifyLiveStatusBarRefresh(record, stContext, mvuGlobal) {
    internalCommitDepth += 1;
    try {
        const mvuEndEvent = mvuGlobal?.events?.VARIABLE_UPDATE_ENDED || 'mag_variable_update_ended';
        if (typeof globalThis.eventEmit === 'function') {
            try {
                globalThis.eventEmit(mvuEndEvent, record.bundle, record.bundle);
            } catch {
                // 忽略事件监听内部异常
            }
        }
        if (typeof stContext?.eventSource?.emit === 'function' && stContext?.eventTypes?.MESSAGE_UPDATED) {
            try {
                stContext.eventSource.emit(stContext.eventTypes.MESSAGE_UPDATED, record.floor);
            } catch {
                // 忽略
            }
        }
        if (typeof globalThis.eventEmit === 'function') {
            try {
                globalThis.eventEmit('message_updated', record.floor);
            } catch {
                // 忽略
            }
        }
        if (typeof document !== 'undefined') {
            const frames = document.querySelectorAll(`.mes[mesid="${record.floor}"] iframe`);
            frames.forEach((frame) => {
                try {
                    const win = frame.contentWindow;
                    if (!win) return;
                    if (typeof win.renderUI === 'function' && record.bundle?.stat_data) {
                        win.renderUI(record.bundle.stat_data);
                    } else if (typeof win.refreshStatusBar === 'function') {
                        win.refreshStatusBar();
                    }
                } catch {
                    // 忽略跨域或已销毁 iframe
                }
            });
        }
    } finally {
        internalCommitDepth = Math.max(0, internalCommitDepth - 1);
    }
}

export async function commitMvuRecord(record, stContext, mvuGlobal = globalThis.Mvu) {
    if (!record?.bundle?.stat_data) return false;
    let ok = false;
    if (mvuGlobal && typeof mvuGlobal.replaceMvuData === 'function') {
        try {
            await mvuGlobal.replaceMvuData(record.bundle, { type: 'message', message_id: record.floor });
            ok = true;
        } catch (err) {
            console.warn('[万界至高系统] Mvu.replaceMvuData 失败，尝试直接写回 chat.variables:', err);
        }
    }
    if (!ok) {
        ok = writeVariablesDirect(stContext, record.floor, record.bundle);
    }
    if (ok && Array.isArray(record.trailingUserFloors)) {
        for (const uf of record.trailingUserFloors) {
            if (mvuGlobal && typeof mvuGlobal.replaceMvuData === 'function' && stContext?.chat?.[uf]?.variables) {
                try {
                    await mvuGlobal.replaceMvuData(record.bundle, { type: 'message', message_id: uf });
                    continue;
                } catch {
                    // 回退直接写回
                }
            }
            if (stContext?.chat?.[uf]?.variables) {
                writeVariablesDirect(stContext, uf, record.bundle);
            }
        }
    }
    if (ok && typeof stContext?.saveChat === 'function') {
        try {
            await stContext.saveChat();
        } catch {
            // 忽略后台保存异常，不阻塞已写入的变量状态
        }
    }
    if (ok) {
        notifyLiveStatusBarRefresh(record, stContext, mvuGlobal);
    }
    return ok;
}

export function extractJmzqDigest(statData, sysState = null) {
    if (!isJmzqStatData(statData)) return null;
    const core = statData['核心状态'] || {};
    const env = statData['环境'] || {};
    const load = statData['_负载'] || {};
    const sp = statData.SPECIAL || {};
    const equip = statData['装备'] || {};
    const mainHandNames = Object.keys(equip['主手'] || {});
    const offHandNames = Object.keys(equip['副手'] || {});
    const tasks = Array.isArray(statData['任务队列']) ? statData['任务队列'] : [];

    // 解析角色卡技能列表（主动优先、等级高优先）
    const skillsMap = statData['技能'] && typeof statData['技能'] === 'object' ? statData['技能'] : {};
    const skills = Object.entries(skillsMap).map(([name, raw]) => {
        const obj = (raw && typeof raw === 'object') ? raw : { level: raw, category: '生存专业', type: '被动', cost: '', tags: [], effects: {}, desc: '' };
        const level = Math.max(1, Math.floor(Number(obj.level) || 1));
        const type = obj.type === '主动' || Boolean(obj.cost && String(obj.cost).trim()) ? '主动' : '被动';
        const category = ['战斗技能', '生存专业', '战术招式'].includes(obj.category)
            ? obj.category
            : (type === '主动' ? '战术招式' : '生存专业');
        const tags = Array.isArray(obj.tags) ? obj.tags.filter(Boolean) : [];
        const effects = obj.effects && typeof obj.effects === 'object' && !Array.isArray(obj.effects) ? obj.effects : {};
        const hasDerivedTactical = Object.entries(skillsMap).some(([otherName, otherRaw]) => {
            if (otherName === name) return false;
            const oTags = Array.isArray(otherRaw?.tags) ? otherRaw.tags : [];
            return otherName === `${name}·战技` || oTags.some((t) => String(t).includes(`衍生自:${name}`));
        });
        return {
            name,
            level,
            rank: getMvuSkillRankMeta(level).rank,
            category,
            type,
            cost: String(obj.cost || '').trim(),
            tags,
            effects,
            desc: String(obj.desc || obj['描述'] || ''),
            upgradeCost: getMvuSkillUpgradeCost(level),
            hasDerivedTactical,
        };
    }).sort((a, b) => {
        const ta = a.type === '主动' ? 0 : 1;
        const tb = b.type === '主动' ? 0 : 1;
        if (ta !== tb) return ta - tb;
        return b.level - a.level;
    });

    // 解析角色卡自定义异能/特质
    const traitObj = statData['特质'] || {};
    const customList = Array.isArray(traitObj['自定义']) ? traitObj['自定义'] : [];
    const customDetails = traitObj['自定义详情'] && typeof traitObj['自定义详情'] === 'object' ? traitObj['自定义详情'] : {};
    const customTraits = customList.map((rawItem) => {
        const key = typeof rawItem === 'string' ? rawItem : String(rawItem?.name || rawItem?.名称 || '');
        if (!key) return null;
        const cleanName = key.replace(/^\[[^\]]+\]/, '').trim() || key;
        const detail = customDetails[key] || {};
        const rawDesc = String(detail['描述'] || detail.desc || '');
        const combatEffect = String(detail['战斗常驻效果'] || '');
        const tierMatch = `${combatEffect} ${rawDesc}`.match(/系统进化·(\d)阶/);
        const storedTier = Number(sysState?.mvuTraitTiers?.[key]) || (tierMatch ? Number(tierMatch[1]) : 1);
        const tier = Math.max(1, Math.floor(storedTier));
        const hasActiveMove = Boolean(
            skillsMap[cleanName]
            || skillsMap[`${cleanName}·释放`]
            || skillsMap[`${cleanName}·超频`],
        );
        return {
            key,
            cleanName,
            tier,
            desc: rawDesc,
            attrMod: String(detail['属性修正'] || ''),
            combatEffect,
            upgradeCost: getMvuTraitUpgradeCost(tier),
            hasActiveMove,
            isSystemCreated: key.startsWith('[系统异能]') || key.startsWith('[系统义体]') || key === '[扩展异能]质形重构',
        };
    }).filter(Boolean);

    // 解析扩展内容中的「质形重构」异能（亚空间 + 图谱库 + 金手指）
    const ext = statData['扩展内容'] || {};
    const arcSub = statData['亚空间'] || {};
    const arcMatsMap = arcSub['材料'] && typeof arcSub['材料'] === 'object' ? arcSub['材料'] : {};
    const arcMaterials = Object.entries(arcMatsMap).map(([matName, val]) => {
        const kg = typeof val === 'number' ? val : Number(val?.KG ?? val?.kg ?? 0);
        return { name: matName, kg: Math.round(kg * 1000) / 1000 };
    }).filter((m) => m.kg > 0);
    const arcTotalKg = Math.round(arcMaterials.reduce((s, m) => s + m.kg, 0) * 1000) / 1000;

    const arcBpMap = statData['图谱库'] && typeof statData['图谱库'] === 'object' ? statData['图谱库'] : {};
    const arcBlueprints = Object.entries(arcBpMap).map(([bpName, bp]) => ({
        name: bpName,
        category: String(bp?.['通用品类'] || ''),
        quality: String(bp?.['品质'] || '普通'),
        output: String(bp?.['产出属性'] || ''),
        materials: Array.isArray(bp?.['材料']) ? bp['材料'] : [],
    }));

    const goldenFinger = statData['金手指'] || {};
    const mrEnabled = Boolean(ext['质形重构'] || goldenFinger['已觉醒'] || statData['亚空间'] || statData['图谱库']);
    const mrKey = '[扩展异能]质形重构';
    const mrTier = clamp(Math.floor(Number(sysState?.mvuTraitTiers?.[mrKey]) || 1), 1, 5);
    const matterReconstruct = {
        enabled: mrEnabled,
        awakened: Boolean(goldenFinger['已觉醒'] ?? mrEnabled),
        tier: mrTier,
        upgradeCost: getMvuTraitUpgradeCost(mrTier),
        materials: arcMaterials,
        totalKg: arcTotalKg,
        blueprints: arcBlueprints,
        permBoosts: goldenFinger['永久增幅记录'] || {},
        tempBoosts: Array.isArray(goldenFinger['临时增幅']) ? goldenFinger['临时增幅'] : [],
        hasActiveMove: Boolean(skillsMap['质形重构·瞬息解构'] || skillsMap['质形重构']),
    };

    return {
        worldPhase: statData['世界阶段'] || '未知阶段',
        time: env['时间'] || '',
        location: env.location || '',
        threat: env.threat_level || '',
        noise: env.noise || '',
        special: {
            S: Number(sp.S) || 0,
            P: Number(sp.P) || 0,
            E: Number(sp.E) || 0,
            C: Number(sp.C) || 0,
            I: Number(sp.I) || 0,
            A: Number(sp.A) || 0,
            L: Number(sp.L) || 0,
        },
        core: {
            hp: Number(core.hp_current) || 0,
            hpMax: Number(core.hp_max) || 100,
            stamina: Number(core.stamina_current) || 0,
            staminaMax: Number(core.stamina_max) || 100,
            sanity: Number(core.sanity_current) || 0,
            sanityMax: Number(core.sanity_max) || 100,
            hunger: Number(core.hunger_current) || 0,
            thirst: Number(core.thirst_current) || 0,
            infection: Number(core.infection_current) || 0,
            hygiene: Number(core.hygiene_current) || 0,
        },
        load: {
            weight: Number(load['当前总重_kg']) || 0,
            maxWeight: Number(load['负重上限_kg']) || 25,
            tier: load['负重档位'] || '舒适',
            cumbersomeness: Number(load['总累赘度']) || 0,
        },
        mainHand: mainHandNames[0] || '',
        offHand: offHandNames[0] || '',
        activeTasks: tasks.filter((t) => t && t['状态'] !== '已完成' && t['状态'] !== '已取消').map((t) => t['目标']),
        vehicles: Object.keys(statData['载具'] || {}),
        skills,
        customTraits,
        matterReconstruct,
        negativeTraits: Array.isArray(statData['特质']?.['负面']) ? statData['特质']['负面'].filter(Boolean) : [],
        narrativeMode: String(statData['叙事模式'] || ''),
        gunSilencePurged: Boolean(
            sysState?.purgedCurses?.gunSilence
            || (Array.isArray(statData['特质']?.['自定义']) && statData['特质']['自定义'].includes('[系统法则]枪声寂灭豁免')),
        ),
        shelters: Object.entries(statData['建筑'] || {})
            .filter(([, sh]) => sh && typeof sh === 'object')
            .map(([name, sh]) => ({
                name,
                type: String(sh.type || '其他'),
                status: String(sh.status || '完好'),
                condition: Number(sh.condition) ?? 100,
                location: String(sh.location || ''),
                desc: String(sh.desc || ''),
                capacity: Number(sh.capacity) || 0,
                power: String(sh.power || ''),
                water: String(sh.water || ''),
                defense: String(sh.defense || ''),
                facilities: String(sh.facilities || ''),
            })),
        camp: (() => {
            const c = statData['营地'] && typeof statData['营地'] === 'object' ? statData['营地'] : {};
            const bMap = c['建筑'] && typeof c['建筑'] === 'object' ? c['建筑'] : {};
            return {
                established: Boolean(c['已建立']),
                name: String(c['名称'] || ''),
                location: String(c['所在地'] || ''),
                morale: Number(c['士气']) || 50,
                defenseStatus: String(c['防御状态'] || ''),
                beds: Number(c['经营']?.['床位']) || 0,
                buildings: Object.entries(bMap)
                    .filter(([, b]) => b && typeof b === 'object')
                    .map(([name, b]) => ({
                        name,
                        type: String(b['类型'] || '其他'),
                        level: Number(b['等级']) || 1,
                        effect: String(b['效果'] || ''),
                        condition: Number(b.condition) ?? 100,
                        status: String(b.status || '完好'),
                        desc: String(b.desc || ''),
                    })),
            };
        })(),
    };
}

// ==================== 法则净化：删除负面特质 & 消除枪声寂灭诅咒 ====================

export const MVU_NEGATIVE_TRAIT_PURGE_COST = 150;
export const MVU_GUN_SILENCE_PURGE_COST = 500;

export const JMZQ_NEGATIVE_TRAIT_SPECIAL_MAP = {
    '烟瘾': 'W:-2',
    '嗜酒': 'E:-2',
    '近视': 'P:-2',
    '色盲': 'P:-2',
    '幽闭恐惧': 'W:-2',
    '口吃': 'C:-2',
    '路痴': 'P:-2',
    '洁癖': 'W:-2',
    '夜盲': 'P:-2',
    '嗜甜': 'W:-2',
    '键盘侠': 'C:-2',
    '拖延症': 'I:-1,W:-1',
    '晕车': 'E:-1,A:-1',
    '易胖体质': 'A:-2,E:-1',
    '易瘦体质': 'S:-2,E:-1',
    '过敏体质': 'E:-2',
    '失眠症': 'E:-2,W:-1',
    '晕血症': 'W:-2',
    '听力受损': 'P:-2',
    '哮喘': 'E:-2',
    '胆小': 'W:-2',
    '冲动': 'I:-2,W:-1',
    '多疑': 'C:-2',
    '幻听': 'W:-2',
    '社交恐惧': 'C:-2',
    '嗅觉缺失': 'P:-2',
    '低血压': 'E:-2',
    '暴食症': 'W:-2,E:-1',
    '吝啬': 'C:-2',
    '软弱': 'W:-2',
    '槟榔成瘾': 'E:-1,W:-1',
    '二次元': 'C:-1,I:-1',
    '社畜': 'E:-1,W:-1',
    '选择困难': 'I:-1,W:-1',
    '恋爱脑': 'I:-2',
    '摆烂': 'W:-2',
    '慢性胃病': 'E:-2',
    '情绪化': 'W:-2,C:-1',
    '笨手笨脚': 'A:-2',
    '体弱多病': 'E:-2,S:-2',
    '药瘾': 'E:-2,W:-2',
    '创伤后应激': 'W:-3',
    '慢性病': 'E:-2',
    '失明一目': 'P:-2,A:-1',
    '记忆缺失': 'I:-2',
    '糖尿病': 'E:-2',
    '恐高': 'A:-2,W:-1',
    '厌食症': 'S:-2,E:-2',
    '偏执': 'C:-2,W:-1',
    '关节炎': 'A:-2',
    '赌狗': 'W:-2,C:-1',
    '残疾': 'S:-2,A:-2',
    '心脏病': 'E:-3',
    '独腿': 'A:-2,S:-2',
    '辐射病': 'E:-2,I:-1',
    '癫痫': 'E:-2,W:-2',
    '成瘾人格': 'W:-3',
    '严重疤脸': 'C:-2',
    '畏光': 'P:-2,W:-1',
    '重度失眠': 'E:-2,W:-2',
    '严重过敏': 'E:-3',
    '独臂': 'S:-3,A:-2',
    '精神分裂': 'W:-3,I:-2',
    '失忆症': 'I:-3,W:-2',
    '手抖': 'A:-3',
    '慢性疼痛': 'E:-3,W:-2',
    '半感染者': 'W:-3,E:-2',
    '重度PTSD': 'W:-4,I:-2',
    '晚期辐射病': 'E:-4,I:-2,W:-2',
    '临终之躯': 'S:-3,E:-4,W:-2',
    '夜盲重症': 'P:-3,A:-1',
    '厄运体质': 'L:-2',
    '血友病': 'E:-4,S:-1',
    '重度幽闭恐惧': 'L:-3,A:-2',
    '失语创伤': 'C:-4,L:-2',
};

const VALID_SPECIAL_KEYS = new Set(['S', 'P', 'E', 'C', 'I', 'A', 'L']);

function parseTraitSpecialMods(rawStr) {
    const mods = {};
    if (!rawStr || typeof rawStr !== 'string') return mods;
    for (const pair of rawStr.split(/[,，]/)) {
        const [rawKey, rawVal] = pair.split(/[:：]/);
        if (!rawKey || rawVal == null) continue;
        let key = rawKey.trim().toUpperCase();
        if (key === 'W') key = 'L';
        const val = parseInt(rawVal.trim(), 10);
        if (VALID_SPECIAL_KEYS.has(key) && Number.isFinite(val) && val !== 0) {
            mods[key] = (mods[key] || 0) + val;
        }
    }
    return mods;
}

export function getNegativeTraitSpecialRefund(traitName, statData) {
    const name = String(traitName || '').trim();
    if (!name) return {};
    const detail = statData?.['特质']?.['自定义详情']?.[name];
    const rawStr = JMZQ_NEGATIVE_TRAIT_SPECIAL_MAP[name]
        || (typeof detail === 'object' && detail ? (detail['属性修正'] || detail.special || '') : '');
    const mods = parseTraitSpecialMods(rawStr);
    const refund = {};
    for (const [k, v] of Object.entries(mods)) {
        if (v < 0) refund[k] = Math.abs(v);
    }
    return refund;
}

function extractPassiveFlatStatBonuses(statData) {
    let hpMax = 0;
    let staMax = 0;
    let sanMax = 0;
    let loadMax = 0;
    const skillsMap = statData?.['技能'];
    if (!skillsMap || typeof skillsMap !== 'object' || Array.isArray(skillsMap)) {
        return { hpMax, staMax, sanMax, loadMax };
    }
    for (const sk of Object.values(skillsMap)) {
        if (!sk || typeof sk !== 'object' || sk.type !== '被动') continue;
        const effText = sk.effects && typeof sk.effects === 'object' ? Object.values(sk.effects).join('\n') : '';
        const text = effText || String(sk.desc || '');
        const combo = text.match(/(?:生命|HP)\s*\/\s*(?:体力|STA)\s*\/\s*(?:精神|SAN)上限\s*\+\s*(\d+)/i);
        if (combo) {
            const v = Number(combo[1]) || 0;
            hpMax += v;
            staMax += v;
            sanMax += v;
        } else {
            const hpM = text.match(/(?:生命|HP)上限\s*\+\s*(\d+)/i);
            const staM = text.match(/(?:体力|STA)上限\s*\+\s*(\d+)/i);
            const sanM = text.match(/(?:精神|SAN)上限\s*\+\s*(\d+)/i);
            if (hpM) hpMax += Number(hpM[1]) || 0;
            if (staM) staMax += Number(staM[1]) || 0;
            if (sanM) sanMax += Number(sanM[1]) || 0;
        }
        const loadM = text.match(/负重上限\s*\+\s*(\d+(?:\.\d+)?)\s*(?:kg|公斤)?/i);
        if (loadM) loadMax += Number(loadM[1]) || 0;
    }
    return { hpMax, staMax, sanMax, loadMax };
}

function syncCoreMaxBySpecial(statData, changedKeys) {
    const keys = Array.isArray(changedKeys) ? changedKeys : [];
    const core = statData?.['核心状态'];
    const sp = statData?.SPECIAL;
    if (!sp) return;
    const flat = extractPassiveFlatStatBonuses(statData);
    if (core && keys.includes('E')) {
        const newHpMax = Math.max(50, 100 + (Number(sp.E) || 0) * 5 + flat.hpMax);
        const hpDelta = newHpMax - (Number(core.hp_max) || 100);
        core.hp_max = newHpMax;
        if (hpDelta > 0) {
            core.hp_current = Math.min(newHpMax, (Number(core.hp_current) || 0) + hpDelta);
        }
        const newStaMax = Math.max(50, 100 + (Number(sp.E) || 0) * 5 + flat.staMax);
        const staDelta = newStaMax - (Number(core.stamina_max) || 100);
        core.stamina_max = newStaMax;
        if (staDelta > 0) {
            core.stamina_current = Math.min(newStaMax, (Number(core.stamina_current) || 0) + staDelta);
        }
    }
    if (core && keys.includes('L')) {
        const penalty = Math.max(0, Math.round(Number(core.sanity_max_penalty) || 0));
        const newSanMax = Math.max(25, Math.max(50, 100 + (Number(sp.L) || 0) * 5) - penalty + flat.sanMax);
        const delta = newSanMax - (Number(core.sanity_max) || 100);
        core.sanity_max = newSanMax;
        if (delta > 0) {
            core.sanity_current = Math.min(newSanMax, (Number(core.sanity_current) || 0) + delta);
        }
    }
    const load = statData?.['_负载'];
    if (load && typeof load === 'object' && (keys.includes('S') || keys.includes('E'))) {
        const S = Number(sp.S) || 0;
        const E = Number(sp.E) || 0;
        const baseCap = Math.max(10, 25 + 2.5 * S + 1.5 * E);
        const eq = statData?.['装备'];
        const maxCarryInSlot = (slotName) => {
            const slotMap = eq?.[slotName];
            if (!slotMap || typeof slotMap !== 'object' || Array.isArray(slotMap)) return 0;
            let best = 0;
            for (const it of Object.values(slotMap)) {
                if (!it || typeof it !== 'object' || Array.isArray(it)) continue;
                if (Math.max(0, Math.round(Number(it.count ?? 1))) <= 0) continue;
                best = Math.max(best, Math.max(0, Number(it.carry_bonus) || 0));
            }
            return best;
        };
        const backBonus = maxCarryInSlot('背负');
        const rigBonus = Math.max(maxCarryInSlot('躯干'), maxCarryInSlot('腰胯'));
        const maxWeight = Math.round((baseCap + backBonus + rigBonus + flat.loadMax) * 100) / 100;
        load['负重上限_kg'] = maxWeight;
        const curWeight = Number(load['当前总重_kg']) || 0;
        const weightPct = maxWeight > 0 ? Math.round((curWeight / maxWeight) * 1000) / 10 : 0;
        load['负重率_pct'] = weightPct;
        load['负重档位'] = weightPct <= 50 ? '舒适'
            : weightPct <= 80 ? '轻载'
            : weightPct <= 100 ? '中载'
            : weightPct <= 130 ? '重度超重'
            : '极限超重';
    }
}

export function purgeMvuNegativeTrait(statData, sysState, traitName, { cost = MVU_NEGATIVE_TRAIT_PURGE_COST } = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const name = String(traitName || '').trim();
    if (!name) return { ok: false, reason: '未指定要净化的负面特质' };

    const negList = statData['特质']?.['负面'];
    if (!Array.isArray(negList) || !negList.includes(name)) {
        return { ok: false, reason: `当前角色卡未持有负面特质【${name}】` };
    }
    const finalCost = Math.max(0, Math.floor(Number(cost) || 0));
    if (sysState.points < finalCost) {
        return { ok: false, reason: `通用点不足（净化需 ${finalCost} 点，当前 ${sysState.points}）` };
    }

    const refund = getNegativeTraitSpecialRefund(name, statData);

    sysState.points -= finalCost;
    sysState.totalPointsSpent = (Number(sysState.totalPointsSpent) || 0) + finalCost;
    statData['特质']['负面'] = negList.filter((t) => t !== name);
    if (statData['特质']?.['自定义详情']?.[name]) {
        delete statData['特质']['自定义详情'][name];
    }

    const appliedMap = {};
    let overflowFreePoints = 0;
    if (statData.SPECIAL && Object.keys(refund).length > 0) {
        const changedKeys = [];
        for (const [spKey, addVal] of Object.entries(refund)) {
            const curVal = Number(statData.SPECIAL[spKey]) || 0;
            const newVal = curVal + addVal;
            const applied = Math.max(0, newVal - curVal);
            statData.SPECIAL[spKey] = newVal;
            if (applied > 0) {
                appliedMap[spKey] = applied;
                changedKeys.push(spKey);
            }
        }
        if (overflowFreePoints > 0) {
            sysState.freeAttrPoints = (Number(sysState.freeAttrPoints) || 0) + overflowFreePoints;
        }
        if (changedKeys.length > 0) {
            syncCoreMaxBySpecial(statData, changedKeys);
        }
    }

    const refundParts = Object.entries(appliedMap).map(([k, v]) => `${k}+${v}`);
    const extraParts = [];
    if (refundParts.length > 0) extraParts.push(`返还属性 ${refundParts.join('、')}`);
    if (overflowFreePoints > 0) extraParts.push(`溢出 ${overflowFreePoints} 点转为自由属性点`);
    const refundNote = extraParts.length > 0 ? `（${extraParts.join('，')}）` : '';

    const msg = `消耗 ${finalCost} 通用点，已从 MVU 特质栏永久净化删除负面特质【${name}】${refundNote}！`;
    addLog(sysState, 'system', msg);
    pushPendingAction(sysState, `宿主消耗 ${finalCost} 通用点彻底清除了负面特质【${name}】${refundNote}`);
    return {
        ok: true,
        cost: finalCost,
        traitName: name,
        refunded: appliedMap,
        overflowFreePoints,
        message: msg,
    };
}

export function purgeGunSilenceCurse(statData, sysState, { cost = MVU_GUN_SILENCE_PURGE_COST } = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const customList = statData['特质']?.['自定义'];
    const already = Boolean(
        sysState?.purgedCurses?.gunSilence
        || (Array.isArray(customList) && customList.includes('[系统法则]枪声寂灭豁免')),
    );
    if (already) {
        return { ok: false, reason: '【枪声寂灭】诅咒已永久消除，无需重复操作' };
    }
    const finalCost = Math.max(0, Math.floor(Number(cost) || 0));
    if (sysState.points < finalCost) {
        return { ok: false, reason: `通用点不足（消除诅咒需 ${finalCost} 点，当前 ${sysState.points}）` };
    }

    sysState.points -= finalCost;
    sysState.totalPointsSpent = (Number(sysState.totalPointsSpent) || 0) + finalCost;
    if (!sysState.purgedCurses || typeof sysState.purgedCurses !== 'object') sysState.purgedCurses = {};
    sysState.purgedCurses.gunSilence = true;

    statData['特质'] = statData['特质'] || { 正面: [], 负面: [], 中性: [], 自定义: [], 自定义详情: {} };
    if (!Array.isArray(statData['特质']['自定义'])) statData['特质']['自定义'] = [];
    if (!Array.isArray(statData['特质']['正面'])) statData['特质']['正面'] = [];
    statData['特质']['自定义详情'] = statData['特质']['自定义详情'] || {};

    const traitKey = '[系统法则]枪声寂灭豁免';
    if (!statData['特质']['自定义'].includes(traitKey)) {
        statData['特质']['自定义'].push(traitKey);
    }
    statData['特质']['自定义详情'][traitKey] = {
        描述: '【万界系统·至高法则覆写】已永久消除地狱模式「枪声寂灭」热武器诅咒绑定。宿主持有、改装与使用任何枪械/热兵器/哨戒塔均彻底免疫血肉、感官、精神反噬代价及诅咒追踪印记。',
        属性修正: '',
        战斗常驻效果: '永久免疫地狱模式「枪声寂灭」热武器诅咒代价与追踪印记（物理枪声噪音仍正常计算）',
    };

    const msg = `消耗 ${finalCost} 通用点，已永久消除地狱模式【枪声寂灭】诅咒并写入 MVU 豁免法则！`;
    addLog(sysState, 'system', msg);
    pushPendingAction(sysState, `宿主消耗 ${finalCost} 通用点动用系统至高权限，永久消除了地狱模式【枪声寂灭】热武器诅咒`);
    return { ok: true, cost: finalCost, message: msg };
}

// ==================== SPECIAL 加点 & 末日急救 ====================

export function allocateMvuSpecial(statData, sysState, spKey, amount = 1) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    if (!statData.SPECIAL || !(spKey in statData.SPECIAL)) {
        return { ok: false, reason: `无效的 SPECIAL 属性键: ${spKey}` };
    }
    const count = Math.max(1, Math.floor(Number(amount) || 1));
    if (sysState.freeAttrPoints < count) {
        return { ok: false, reason: `自由属性点不足（需要 ${count}，当前 ${sysState.freeAttrPoints}）` };
    }
    const curVal = Number(statData.SPECIAL[spKey]) || 0;
    const actualAdd = count;
    sysState.freeAttrPoints -= actualAdd;
    statData.SPECIAL[spKey] = curVal + actualAdd;

    // 同步按卡内公式重算上限与负重
    syncCoreMaxBySpecial(statData, [spKey]);

    const spMeta = JMZQ_SPECIAL_KEYS.find((s) => s.key === spKey);
    const msg = `消耗 ${actualAdd} 自由属性点，MVU【${spMeta?.name || spKey} (${spKey})】提升至 ${statData.SPECIAL[spKey]}！`;
    addLog(sysState, 'attr', msg);
    pushPendingAction(sysState, `宿主通过系统将自身 SPECIAL.${spKey} 强化至 ${statData.SPECIAL[spKey]}`);
    return { ok: true, newValue: statData.SPECIAL[spKey], message: msg };
}

export function applyMvuEmergencyAction(statData, sysState, actionId) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '未检测到 MVU 状态数据' };
    const spec = MVU_EMERGENCY_ACTIONS.find((a) => a.id === actionId);
    if (!spec) return { ok: false, reason: '未知的急救操作' };
    if (sysState.points < spec.cost) {
        return { ok: false, reason: `通用点不足（需要 ${spec.cost}，当前 ${sysState.points}）` };
    }

    sysState.points -= spec.cost;
    sysState.totalPointsSpent += spec.cost;
    const core = statData['核心状态'];
    let msg = '';

    if (actionId === 'heal_vital') {
        core.hp_current = core.hp_max || 100;
        core.stamina_current = core.stamina_max || 100;
        if (statData['状态效果']) {
            for (const effName of Object.keys(statData['状态效果'])) {
                if (/流血|擦伤|轻伤|扭伤|淤青|疲惫/.test(effName)) {
                    delete statData['状态效果'][effName];
                }
            }
        }
        msg = `消耗 ${spec.cost} 通用点，生命与体力已恢复至满值（${core.hp_current}/${core.hp_max}）！`;
        pushPendingAction(sysState, '宿主消耗通用点激活系统生命急救，伤势与体力瞬间恢复满值');
    } else if (actionId === 'heal_sanity') {
        core.sanity_current = core.sanity_max || 100;
        msg = `消耗 ${spec.cost} 通用点，精神值(SAN)已稳定至满值（${core.sanity_current}/${core.sanity_max}）！`;
        pushPendingAction(sysState, '宿主激活系统精神镇静，理智与情绪重归清明');
    } else if (actionId === 'purge_virus') {
        core.infection_current = 0;
        // 清理全身装备与物品的尸血污染标签
        for (const slotMap of Object.values(statData['装备'] || {})) {
            for (const eq of Object.values(slotMap || {})) {
                if (Array.isArray(eq?.tags)) {
                    eq.tags = eq.tags.filter((t) => t !== '尸血污染');
                }
            }
        }
        msg = `消耗 ${spec.cost} 通用点，COVID-30 感染度已彻底清零，装备尸血污染已净化！`;
        pushPendingAction(sysState, '宿主花费巨额通用点净化体内 COVID-30 病毒，感染危机解除');
    } else if (actionId === 'full_supply_clean') {
        core.hunger_current = core.hunger_max || 100;
        core.thirst_current = core.thirst_max || 100;
        core.hygiene_current = core.hygiene_max || 100;
        for (const slotMap of Object.values(statData['装备'] || {})) {
            for (const eq of Object.values(slotMap || {})) {
                if (eq && 'dirtiness' in eq) delete eq.dirtiness;
            }
        }
        msg = `消耗 ${spec.cost} 通用点，饱食/饱水/卫生值已补满，全身衣甲污渍已清除！`;
        pushPendingAction(sysState, '宿主使用系统全能补给与洁净光环，饥渴消除且全身焕然一新');
    }

    addLog(sysState, 'shop', msg);
    checkAutoAchievements(sysState);
    return { ok: true, message: msg };
}

// ==================== ZOD 规范实体具现转换器 ====================

function formatSpecialModString(attrBonuses) {
    if (!attrBonuses || typeof attrBonuses !== 'object') return '';
    const agg = {};
    for (const [k, v] of Object.entries(attrBonuses)) {
        const sp = ATTR_TO_SPECIAL[k];
        const num = Math.floor(Number(v) || 0);
        if (sp && num > 0) {
            // 将系统面板小数值柔和映射为 -10..10 的 SPECIAL 修正（1~3点）
            const scaled = clamp(Math.ceil(num / 2), 1, 4);
            agg[sp] = Math.min(4, (agg[sp] || 0) + scaled);
        }
    }
    return Object.entries(agg).map(([k, v]) => `${k}:${v}`).join(',');
}

function inferWeaponSlotAndKind(name, desc) {
    const nm = String(name || '');
    const ds = String(desc || '');
    const text = `${nm} ${ds}`;

    // 1. 名称明确是防具/穿戴物，优先按护甲部位归类，避免被描述中的“防步枪”等字眼误判为枪械
    const armorNameRe = /甲|衣|服|背心|外套|夹克|头盔|面罩|护具|护臂|护膝|护肘|手套|护腕|战靴|靴|鞋|裤|背包|披风|腰带|插板|护甲|盾牌?/;
    const firearmRe = /步枪|手枪|霰弹枪?|狙击枪?|机枪|冲锋枪?|微冲|左轮|卡宾枪?|来复枪?|火枪|气枪|信号枪|火炮|火箭筒|榴弹发射器|电磁枪|脉冲枪|激光枪|射线枪|等离子枪|枪械|热兵器/;
    const polearmRe = /长枪|红缨枪|亮银枪|银枪|铁枪|木枪|竹枪|骨枪|战枪|骑枪|标枪|投枪|刺枪|鱼枪|长矛|战矛|短矛|矛|戟|槊/;
    const meleeRe = /刀|剑|刃|斧|棍|棒|锤|匕首|爪|鞭|撬棍|工兵铲/;
    const bowRe = /弓|弩/;

    if (armorNameRe.test(nm) && !firearmRe.test(nm) && !meleeRe.test(nm) && !polearmRe.test(nm) && !bowRe.test(nm)) {
        return { kind: 'armor', subKind: 'armor', slot: inferArmorSlot(nm, ds) };
    }

    // 2. 明确为冷兵器长枪/长柄（只要不含具体热兵器枪械词，优先识别为冷兵器长枪）
    if (polearmRe.test(nm) && !firearmRe.test(nm)) {
        return { kind: 'melee', subKind: 'polearm', slot: '主手' };
    }

    // 3. 明确的热兵器枪械（先看名称，再看描述；排除了“防步枪”等防具）
    if (firearmRe.test(nm)) {
        return { kind: 'firearm', subKind: 'firearm', slot: /手枪|左轮|微冲/.test(nm) ? '副手' : '主手' };
    }

    // 4. 弓/弩属于远程冷兵器，不应打成热兵器与5.56弹药
    if (bowRe.test(nm)) {
        return { kind: 'bow', subKind: 'bow', slot: '主手' };
    }

    // 5. 其余近战冷兵器
    if (meleeRe.test(nm)) {
        const subKind = /棍|棒|锤|撬棍/.test(nm) ? 'blunt' : 'blade';
        return { kind: 'melee', subKind, slot: /匕首|短刀|爪/.test(nm) ? '副手' : '主手' };
    }

    // 6. 名称无特征时再结合描述兜底判断
    if (polearmRe.test(ds) || (/枪尖|枪杆|枪头|冷兵器/.test(ds) && !firearmRe.test(ds) && !/口径|弹匣|子弹|弹药/.test(ds))) {
        return { kind: 'melee', subKind: 'polearm', slot: '主手' };
    }
    if (firearmRe.test(text)) {
        return { kind: 'firearm', subKind: 'firearm', slot: /手枪|左轮|微冲/.test(text) ? '副手' : '主手' };
    }
    if (bowRe.test(text)) {
        return { kind: 'bow', subKind: 'bow', slot: '主手' };
    }
    if (meleeRe.test(text)) {
        const subKind = /棍|棒|锤|撬棍/.test(text) ? 'blunt' : 'blade';
        return { kind: 'melee', subKind, slot: /匕首|短刀|爪/.test(text) ? '副手' : '主手' };
    }

    return { kind: 'armor', subKind: 'armor', slot: inferArmorSlot(nm, ds) };
}

function inferArmorSlot(name, desc) {
    const text = `${name} ${desc}`;
    if (/头盔|面罩|头套|目镜|眼镜/.test(text)) return /面罩|防毒/.test(text) ? '面部' : '头部';
    if (/护符|项链|项圈|围巾/.test(text)) return '颈部';
    if (/手套|护腕|臂铠/.test(text)) return '手部';
    if (/戒|腰带|枪套|腰包|储物/.test(text)) return '腰胯';
    if (/护膝|裤|腿甲/.test(text)) return '腿部';
    if (/靴|鞋|战靴/.test(text)) return '足部';
    if (/背包|背负|翼|外骨骼|披风/.test(text)) return '背负';
    return '躯干';
}

function inferCaliber(name, desc) {
    const text = `${name} ${desc}`;
    if (/9mm|手枪|冲锋|左轮/.test(text)) return '9mm弹药';
    if (/霰弹|12号/.test(text)) return '12号霰弹';
    if (/狙击|\.338|\.50|反器材/.test(text)) return '.338狙击弹';
    if (/7\.62/.test(text)) return '7.62mm弹药';
    if (/电磁|脉冲|激光|能量/.test(text)) return '高能电池';
    return '5.56mm弹药';
}

function inferVehicleType(name, desc) {
    const text = `${name} ${desc}`;
    if (/摩托|二轮|单车|机车/.test(text)) return '二轮载具';
    if (/房车|移动基地|堡垒|飞艇/.test(text)) return '基地型载具';
    if (/装甲|坦克|步战|重卡|外骨骼/.test(text)) return '重装载具';
    if (/直升机|战机|无人机|飞行|浮空/.test(text)) return '航空载具';
    if (/船|艇|舰/.test(text)) return '水上载具';
    if (/货车|皮卡|卡车|厢车/.test(text)) return '商用车辆';
    return '民用汽车';
}

function inferVehiclePartType(name, desc) {
    const text = `${name} ${desc}`;
    if (/机枪|火炮|武器|挂架|导弹/.test(text)) return '武器挂架';
    if (/引擎|发动机|涡轮|电机/.test(text)) return '引擎';
    if (/胎|履带/.test(text)) return /履带/.test(text) ? '履带' : '轮胎';
    if (/装甲|牛栏|防撞|护盾/.test(text)) return '装甲';
    if (/货厢|后备箱|扩容/.test(text)) return '后备箱';
    if (/航电|雷达|夜视/.test(text)) return '航电系统';
    return '车载设备';
}

function mapSystemLvToMvuLv(sysLv) {
    const lv = Math.max(1, Math.floor(Number(sysLv) || 1));
    if (lv <= 1) return 1;
    if (lv <= 3) return 2;
    if (lv <= 5) return 3;
    if (lv <= 8) return 4;
    if (lv <= 10) return 5;
    return 5 + Math.floor((lv - 9) / 2);
}

function upsertTagPrefix(tags, prefix, newValue) {
    const list = Array.isArray(tags) ? tags.filter((t) => !String(t).startsWith(prefix)) : [];
    list.push(`${prefix}${newValue}`);
    return list;
}

function parseAttrModPairs(attrModStr) {
    const pairs = [];
    for (const part of String(attrModStr || '').split(/[,，]/)) {
        const m = part.trim().match(/^([SPECIAL])\s*[:：]\s*(-?\d+)$/i);
        if (m) pairs.push({ key: m[1].toUpperCase(), val: Number(m[2]) });
    }
    return pairs;
}

export function upgradeMvuSkill(statData, sysState, skillName) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    statData['技能'] = statData['技能'] || {};
    const raw = statData['技能'][skillName];
    if (!raw) return { ok: false, reason: `角色卡 MVU 技能栏中未找到【${skillName}】` };

    const sk = (typeof raw === 'object' && !Array.isArray(raw))
        ? raw
        : { level: Number(raw) || 1, category: '生存专业', type: '被动', cost: '', tags: [], effects: {}, desc: '' };
    statData['技能'][skillName] = sk;

    const curLv = Math.max(1, Math.floor(Number(sk.level) || 1));

    const cost = getMvuSkillUpgradeCost(curLv);
    if (sysState.exp < cost) {
        return { ok: false, reason: `通用经验值不足（需要 ${cost}，当前 ${sysState.exp}）` };
    }

    sysState.exp -= cost;
    const newLv = curLv + 1;
    const meta = getMvuSkillRankMeta(newLv);
    sk.level = newLv;
    sk.type = sk.type === '主动' || Boolean(sk.cost && String(sk.cost).trim()) ? '主动' : '被动';
    sk.category = ['战斗技能', '生存专业', '战术招式'].includes(sk.category)
        ? sk.category
        : (sk.type === '主动' ? '战术招式' : '生存专业');
    sk.tags = Array.isArray(sk.tags) ? sk.tags : [];
    sk.effects = sk.effects && typeof sk.effects === 'object' && !Array.isArray(sk.effects) ? sk.effects : {};

    if (sk.type === '主动') {
        const newPower = clamp(14 + newLv * 9, 20, 65);
        sk.tags = upsertTagPrefix(sk.tags, '威力: ', newPower);
        sk.tags = upsertTagPrefix(sk.tags, '攻击: ', newPower);
        const effKeys = Object.keys(sk.effects);
        if (effKeys.length > 0) {
            const firstKey = effKeys[0];
            const cleanText = String(sk.effects[firstKey] || '').replace(/\s*\[系统强化:[^\]]*\]/g, '').trim();
            sk.effects[firstKey] = `${cleanText} [系统强化: Lv.${newLv}${meta.rank}·威力${newPower}]`.trim();
        } else {
            sk.effects[skillName] = `[消耗: ${sk.cost || '攻击: 8体力'}] [单体(敌方)] 威力 ${newPower}，系统灌顶强化至 Lv.${newLv}${meta.rank}`;
        }
    } else if (sk.category === '战斗技能') {
        sk.effects['系统战斗熟练修正'] = `Lv.${newLv}(${meta.rank}) 命中+${meta.hit}, 意图+${meta.intent} | ${meta.adv}`;
    } else {
        const isMed = /医|急救|包扎|外科|治疗/.test(`${skillName} ${sk.desc || ''}`);
        sk.effects['系统专业熟练修正'] = `Lv.${newLv}(${meta.rank}) 专业检定+${meta.hit}${isMed ? `，医疗效能+${meta.med}%` : ''}`;
    }

    const baseDesc = String(sk.desc || '').replace(/\s*【系统灌顶·Lv\.\d[^】]*】/g, '').trim();
    sk.desc = `${baseDesc}【系统灌顶·Lv.${newLv}${meta.rank}：肌肉记忆与临场判断已跃迁固化】`.trim();

    // 若系统技能库也有同名技能，同步对齐等级
    const sysSkill = (sysState.skills || []).find((s) => s.name === skillName);
    if (sysSkill) {
        sysSkill.level = Math.max(sysSkill.level || 1, newLv * 2);
    }

    sysState.mvuMaxSkillLv = Math.max(Number(sysState.mvuMaxSkillLv) || 0, newLv);
    const msg = `消耗 ${cost} 通用经验，MVU 技能【${skillName}】突破至 Lv.${newLv}（${meta.rank}）！`;
    addLog(sysState, 'skill', msg);
    pushPendingAction(sysState, `宿主消耗 ${cost} 通用经验将【${skillName}】强化至 Lv.${newLv}(${meta.rank})`);
    const unlockedAchievements = checkAutoAchievements(sysState);
    return { ok: true, newLevel: newLv, cost, message: msg, unlockedAchievements };
}

export function learnMvuFoundationSkill(statData, sysState, skillName) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const preset = MVU_FOUNDATION_SKILLS.find((s) => s.name === skillName);
    if (!preset) return { ok: false, reason: `未找到基础技能模板：${skillName}` };
    statData['技能'] = statData['技能'] || {};
    if (statData['技能'][preset.name]) {
        return { ok: false, reason: `角色卡已拥有【${preset.name}】，请直接升级` };
    }
    if (sysState.exp < MVU_FOUNDATION_SKILL_COST) {
        return { ok: false, reason: `通用经验值不足（需要 ${MVU_FOUNDATION_SKILL_COST}，当前 ${sysState.exp}）` };
    }

    sysState.exp -= MVU_FOUNDATION_SKILL_COST;
    statData['技能'][preset.name] = {
        level: 1,
        category: preset.category,
        type: '被动',
        cost: '',
        tags: [`关联属性: ${preset.attr}`],
        effects: {
            [preset.effectKey]: preset.effectVal,
        },
        desc: preset.desc,
    };

    sysState.mvuMaxSkillLv = Math.max(Number(sysState.mvuMaxSkillLv) || 0, 1);
    const msg = `消耗 ${MVU_FOUNDATION_SKILL_COST} 通用经验，已将【${preset.name}】(Lv.1 入门) 直接灌顶至角色卡 MVU！`;
    addLog(sysState, 'skill', msg);
    pushPendingAction(sysState, `宿主通过系统灌顶掌握基础技能【${preset.name}】(Lv.1 入门)`);
    const unlockedAchievements = checkAutoAchievements(sysState);
    return { ok: true, cost: MVU_FOUNDATION_SKILL_COST, message: msg, unlockedAchievements };
}

export function unlockMvuTacticalMove(statData, sysState, baseSkillName) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    statData['技能'] = statData['技能'] || {};
    const base = statData['技能'][baseSkillName];
    if (!base) return { ok: false, reason: `未找到基础技能【${baseSkillName}】` };
    const baseLv = clamp(Math.floor(Number(base.level) || 1), 1, 5);
    if (baseLv < 2) return { ok: false, reason: `【${baseSkillName}】需达到 Lv.2(熟练) 才可领悟衍生战术招式` };

    const already = Object.entries(statData['技能']).some(([k, v]) => {
        const t = Array.isArray(v?.tags) ? v.tags : [];
        return k === `${baseSkillName}·战技` || t.some((x) => String(x).includes(`衍生自:${baseSkillName}`));
    });
    if (already) return { ok: false, reason: `【${baseSkillName}】已领悟衍生战术招式，无需重复解锁` };

    if (sysState.exp < MVU_TACTICAL_UNLOCK_COST) {
        return { ok: false, reason: `通用经验值不足（需要 ${MVU_TACTICAL_UNLOCK_COST}，当前 ${sysState.exp}）` };
    }

    let tpl;
    if (/枪|射|狙|弓|弩/.test(baseSkillName)) {
        tpl = {
            name: '精准点射',
            cost: '攻击: 8体力, 2发弹药',
            attr: 'P',
            target: '单体(敌方)',
            dist: '中远程(20)',
            fn: '伤害',
            desc: `依托【${baseSkillName}】练就的短点射控制，压低枪口上跳精准命中目标要害。`,
            eff: '稳定瞄准并连续点射要害，命中检定获得熟练加值并强化部位命中',
        };
    } else if (/格斗|近战|刀|剑|拳|刺/.test(baseSkillName)) {
        tpl = {
            name: '破甲突刺',
            cost: '攻击: 8体力',
            attr: 'S',
            target: '单体(敌方)',
            dist: '贴身(1)',
            fn: '伤害',
            desc: `由【${baseSkillName}】推演出的近身破防发力招式，集中全身重心贯入一点。`,
            eff: '蓄力爆发突刺或重劈，对护甲与骨质部位造成额外撕裂破甲伤害',
        };
    } else if (/医|急救|护理/.test(baseSkillName)) {
        tpl = {
            name: '战地紧急止血',
            cost: '动作: 8体力',
            attr: 'I',
            target: '单体(友方)',
            dist: '贴身(1)',
            fn: '治疗',
            desc: `基于【${baseSkillName}】沉淀的战地抢救直觉，可在交火间隙极限封堵出血点。`,
            eff: '在战斗回合内快速稳住伤员生命体征并压制流血失血状态',
        };
    } else if (/潜行|闪避|身法|通勤/.test(baseSkillName)) {
        tpl = {
            name: '灵巧脱身步',
            cost: '动作: 6体力',
            attr: 'A',
            target: '自身',
            dist: '贴身(0)',
            fn: '增益',
            desc: `由【${baseSkillName}】脱胎而出的极限位移步法，擅长在狭窄地形与围堵中切出安全身位。`,
            eff: '[位移: 2] 本回合大幅提升闪避与脱战绕行检定，快速脱离近身缠斗',
        };
    } else {
        tpl = {
            name: `${baseSkillName}·临场急智`,
            cost: '动作: 6体力',
            attr: 'I',
            target: '自身',
            dist: '贴身(0)',
            fn: '增益',
            desc: `将【${baseSkillName}】的专业素养转化为战时高速决策本能，从容洞察局势破绽。`,
            eff: '冷静扫描战场地形与目标破绽，为本回合后续行动提供战术先手修正',
        };
    }

    if (statData['技能'][tpl.name]) {
        tpl.name = `${baseSkillName}·${tpl.name}`;
    }

    const power = clamp(14 + baseLv * 9, 20, 65);
    sysState.exp -= MVU_TACTICAL_UNLOCK_COST;
    statData['技能'][tpl.name] = {
        level: baseLv,
        category: '战术招式',
        type: '主动',
        cost: tpl.cost,
        tags: [
            `关联属性: ${tpl.attr}`,
            tpl.target,
            `有效距离: ${tpl.dist}`,
            `核心功能: ${tpl.fn}`,
            `威力: ${power}`,
            `衍生自:${baseSkillName}`,
        ],
        effects: {
            [tpl.name]: `[消耗: ${tpl.cost}] [${tpl.target}] [有效距离: ${tpl.dist}] ${tpl.eff}`,
        },
        desc: tpl.desc,
    };

    const msg = `消耗 ${MVU_TACTICAL_UNLOCK_COST} 通用经验，由【${baseSkillName}】领悟主动战术招式【${tpl.name}】(Lv.${baseLv})，已写入战斗行动选择器！`;
    addLog(sysState, 'skill', msg);
    pushPendingAction(sysState, `宿主从【${baseSkillName}】中领悟主动战术招式【${tpl.name}】`);
    return { ok: true, moveName: tpl.name, cost: MVU_TACTICAL_UNLOCK_COST, message: msg };
}

export function upgradeMvuCustomTrait(statData, sysState, traitKey) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const traitObj = statData['特质'];
    if (!traitObj || !Array.isArray(traitObj['自定义']) || !traitObj['自定义'].includes(traitKey)) {
        return { ok: false, reason: `角色卡未找到自定义异能/特质【${traitKey}】` };
    }

    traitObj['自定义详情'] = traitObj['自定义详情'] || {};
    const detail = traitObj['自定义详情'][traitKey] || { 描述: '', 属性修正: '', 战斗常驻效果: '' };
    traitObj['自定义详情'][traitKey] = detail;

    sysState.mvuTraitTiers = sysState.mvuTraitTiers && typeof sysState.mvuTraitTiers === 'object' ? sysState.mvuTraitTiers : {};
    const tierMatch = `${detail['战斗常驻效果'] || ''} ${detail['描述'] || ''}`.match(/系统进化·(\d)阶/);
    const curTier = Math.max(1, Math.floor(Number(sysState.mvuTraitTiers[traitKey]) || (tierMatch ? Number(tierMatch[1]) : 1)));

    const cost = getMvuTraitUpgradeCost(curTier);
    if (sysState.exp < cost) {
        return { ok: false, reason: `通用经验值不足（需要 ${cost}，当前 ${sysState.exp}）` };
    }

    sysState.exp -= cost;
    const newTier = curTier + 1;
    sysState.mvuTraitTiers[traitKey] = newTier;

    // 强化属性修正：首项主属性 +1（上限 8）
    const pairs = parseAttrModPairs(detail['属性修正']);
    if (pairs.length > 0) {
        pairs[0].val = Math.min(8, pairs[0].val + 1);
        detail['属性修正'] = pairs.map((p) => `${p.key}:${p.val}`).join(',');
    } else {
        detail['属性修正'] = 'L:1,P:1';
    }

    const cleanCombat = String(detail['战斗常驻效果'] || '').replace(/\s*\[系统进化·\d阶\][^[]*/g, '').trim();
    detail['战斗常驻效果'] = `${cleanCombat} [系统进化·${newTier}阶] 异能出力上限提升，精神负荷与副作用反噬减轻`.trim();

    const cleanDesc = String(detail['描述'] || '').replace(/\s*【系统进化·\d阶[^】]*】/g, '').trim();
    detail['描述'] = `${cleanDesc}【系统进化·${newTier}阶：本源回路扩展，核心属性修正已强化为 ${detail['属性修正']}】`.trim();

    // 若已具现对应主动技能，同步提升技能等级
    const cleanName = traitKey.replace(/^\[[^\]]+\]/, '').trim() || traitKey;
    const moveName = statData['技能']?.[cleanName]
        ? cleanName
        : statData['技能']?.[`${cleanName}·释放`]
            ? `${cleanName}·释放`
            : statData['技能']?.[`${cleanName}·超频`]
                ? `${cleanName}·超频`
                : '';
    if (moveName && statData['技能'][moveName]) {
        const mv = statData['技能'][moveName];
        mv.level = Math.max(Number(mv.level) || 1, newTier);
        const newPower = clamp(18 + newTier * 8, 20, 65);
        mv.tags = upsertTagPrefix(mv.tags, '威力: ', newPower);
        mv.tags = upsertTagPrefix(mv.tags, '攻击: ', newPower);
    }

    const msg = `消耗 ${cost} 通用经验，【${traitKey}】进化至 ${newTier} 阶（属性修正 ${detail['属性修正']}）！`;
    addLog(sysState, 'skill', msg);
    pushPendingAction(sysState, `宿主消耗 ${cost} 通用经验进化自身异能/特质【${traitKey}】至 ${newTier} 阶`);
    return { ok: true, newTier, attrMod: detail['属性修正'], cost, message: msg };
}

export function awakenMvuTraitActiveMove(statData, sysState, traitKey) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const traitObj = statData['特质'];
    if (!traitObj || !Array.isArray(traitObj['自定义']) || !traitObj['自定义'].includes(traitKey)) {
        return { ok: false, reason: `角色卡未找到自定义异能/特质【${traitKey}】` };
    }
    const cleanName = traitKey.replace(/^\[[^\]]+\]/, '').trim() || traitKey;
    statData['技能'] = statData['技能'] || {};
    if (statData['技能'][cleanName] || statData['技能'][`${cleanName}·释放`] || statData['技能'][`${cleanName}·超频`]) {
        return { ok: false, reason: `【${cleanName}】已有对应的主动战斗招式` };
    }
    if (sysState.exp < MVU_TRAIT_AWAKEN_COST) {
        return { ok: false, reason: `通用经验值不足（需要 ${MVU_TRAIT_AWAKEN_COST}，当前 ${sysState.exp}）` };
    }

    const detail = traitObj['自定义详情']?.[traitKey] || {};
    const pairs = parseAttrModPairs(detail['属性修正']);
    const mainSp = pairs[0]?.key || 'L';
    const tier = clamp(Math.floor(Number(sysState?.mvuTraitTiers?.[traitKey]) || 1), 1, 5);
    const power = clamp(18 + tier * 8, 20, 65);
    const shortSummary = String(detail['描述'] || '主动激发自身觉醒异能，对目标施加超凡压制或打击').split('\n')[0].slice(0, 80);

    sysState.exp -= MVU_TRAIT_AWAKEN_COST;
    statData['技能'][cleanName] = {
        level: tier,
        category: '战术招式',
        type: '主动',
        cost: '动作: 8体力',
        tags: [
            `关联属性: ${mainSp}`,
            '单体(敌方)',
            '有效距离: 近距(5)',
            '核心功能: 控制',
            `威力: ${power}`,
            `衍生自:${traitKey}`,
        ],
        effects: {
            [cleanName]: `[消耗: 动作: 8体力] [单体(敌方)] [有效距离: 近距(5)] 主动激发${traitKey}：${shortSummary}`,
        },
        desc: `【系统具现·异能战技】将自身固有特质${traitKey}编纂为可控的战斗主动招式，可在战斗行动选择器中直接释放。`,
    };

    const msg = `消耗 ${MVU_TRAIT_AWAKEN_COST} 通用经验，已将${traitKey}具现为主动战斗招式【${cleanName}】写入战斗选择器！`;
    addLog(sysState, 'skill', msg);
    pushPendingAction(sysState, `宿主掌控自身异能并具现为主动招式【${cleanName}】`);
    return { ok: true, moveName: cleanName, cost: MVU_TRAIT_AWAKEN_COST, message: msg };
}

function scaleSkillCost(rawCost, sysLv, fallbackSlot = '动作', baseSta = 8) {
    const slotMatch = String(rawCost || '').match(/(动作|攻击)\s*[:：]/);
    const slot = slotMatch ? slotMatch[1] : fallbackSlot;
    const staMatch = String(rawCost || '').match(/(\d+)\s*体力/);
    const origSta = staMatch ? Number(staMatch[1]) : baseSta;
    const reduced = Math.max(4, origSta - Math.floor(sysLv / 2));
    return `${slot}: ${reduced}体力`;
}

function scaleDistanceLabel(distStr, bonus) {
    const m = String(distStr || '').match(/^([^()]+)\((\d+)\)$/);
    if (!m) return distStr;
    const nextVal = Number(m[2]) + Math.min(4, Math.max(0, bonus));
    return `${m[1].trim()}(${nextVal})`;
}

export function scalePassiveEffectText(baseText, sysLv) {
    let text = String(baseText || '')
        .replace(/\[Lv\.\d+\/10强化:[^\]]*\]\s*/g, '')
        .replace(/\s*【Lv\.\d+[^】]*质变：[^】]*】/g, '')
        .trim();
    const lv = Math.max(1, Math.floor(Number(sysLv) || 1));
    if (!text || lv <= 1) return text;

    const stepMatch = text.match(/每升\s*1\s*级[^0-9]{0,6}\+?\s*(\d+)\s*%/);
    const pctStep = stepMatch ? Math.max(1, Number(stepMatch[1])) : 5;

    const placeholders = [];
    text = text.replace(/（[^）]*每升[^）]*）|\([^)]*每升[^)]*\)/g, (m) => {
        const idx = placeholders.length;
        placeholders.push(m);
        return `__PASSIVE_PH_${idx}__`;
    });

    text = text.replace(/(\d+(?:\.\d+)?)%/g, (_, num) => {
        const nextPct = Math.min(95, Math.round(Number(num) + (lv - 1) * pctStep));
        return `${nextPct}%`;
    });

    const delta = Math.floor(lv / 2);
    text = text.replace(/(?<![A-Za-z0-9.])([+-])\s*(\d+)(?!\s*%)(?!\s*\/)/g, (_, sign, num) => {
        const baseNum = Number(num);
        const nextVal = sign === '+'
            ? Math.min(30, baseNum + delta)
            : Math.min(20, baseNum + delta);
        return `${sign}${nextVal}`;
    });

    text = text.replace(/__PASSIVE_PH_(\d+)__/g, (_, i) => placeholders[Number(i)] || '');

    if (lv >= 10) {
        text += ' 【Lv.10圆满质变：极境常驻，免疫常规同源失误/低级动摇】';
    } else if (lv >= 7) {
        text += ` 【Lv.${lv}大师质变：同领域对抗低阶目标享优势/豁免保底】`;
    } else if (lv >= 4) {
        text += ` 【Lv.${lv}精进质变：对应领域负面环境/状态惩罚再降一档】`;
    }
    return text.trim();
}

function scaleActiveEffectText(baseText, sysLv) {
    let raw = String(baseText || '')
        .replace(/\[Lv\.\d+(?:\/10)?强化:[^\]]*\]\s*/g, '')
        .trim();
    const lv = Math.max(1, Math.floor(Number(sysLv) || 1));
    if (!raw || lv <= 1) return raw;

    const mult = 1 + (lv - 1) * 0.15;
    const headerMatch = raw.match(/^((?:\s*\[[^\]]+\]\s*)+)([\s\S]*)$/);
    const header = headerMatch ? headerMatch[1].trim() : '';
    let body = headerMatch ? headerMatch[2].trim() : raw;
    if (!body) return raw;

    // 1. Key-value stats: HP=35, 基础防御=12, 护盾=50, etc.
    body = body.replace(/(HP|生命值?|基础防御|防御|护甲|护盾|攻击力?|威力|伤害)\s*([=＝:：])\s*(\d+)/gi, (_, k, sep, num) => {
        return `${k}${sep}${Math.max(1, Math.round(Number(num) * mult))}`;
    });

    // 2. Direct numeric deltas: 造成35点伤害 / 恢复40点HP
    body = body.replace(/(造成|恢复|回复|吸收|抵挡|附加|额外造成|降低|提升|增加)\s*(\d+)\s*(点?(?:HP|生命值?|体力|STA|精神值?|SAN|护盾|真实伤害|物理伤害|能量伤害|破甲伤害|伤害|防御|攻击))/gi, (_, verb, num, unit) => {
        return `${verb}${Math.max(1, Math.round(Number(num) * mult))}${unit}`;
    });

    // 3. Percentages: 50% / 35% / 140%
    body = body.replace(/(\d+(?:\.\d+)?)%/g, (match, num, offset, str) => {
        const base = Number(num);
        if (!Number.isFinite(base) || base <= 0) return match;
        const prefix = str.slice(Math.max(0, offset - 8), offset);
        const cap = base > 100 ? 350 : (/减伤|减免|穿透|抗性/.test(prefix) ? 90 : 100);
        return `${Math.min(cap, Math.round(base * mult))}%`;
    });

    // 4. Duration rounds: 至多10回合 / 持续2回合 / 维持3回合
    body = body.replace(/(至多|持续|维持)\s*(\d+)\s*回合/g, (_, kw, num) => {
        return `${kw}${Math.max(1, Math.round(Number(num) * mult))}回合`;
    });

    // 5. Small check bonuses: 闪避+4, 命中+2, DC-2
    const bonusDelta = Math.floor((lv - 1) / 3);
    if (bonusDelta > 0) {
        body = body.replace(/(闪避|命中|检定|先手|豁免|DC)\s*([+-])\s*(\d+)(?!\s*%)/g, (_, stat, sign, num) => {
            const cap = sign === '+' ? 8 : 6;
            const nextVal = Math.min(cap, Number(num) + bonusDelta);
            return `${stat}${sign}${nextVal}`;
        });
    }

    return header ? `${header} ${body}` : body;
}

function buildQuantitativePassiveSpec(skill, sysLv) {
    const text = `${skill?.name || ''} ${skill?.desc || ''}`;
    const bonus = Math.max(1, 1 + Math.floor(sysLv / 2));
    const pct = Math.min(95, 15 + (sysLv - 1) * 5);
    if (/心志|意志|精神|理智|san|恐慌|动摇|冷静|神经|灵魂/i.test(text)) {
        return {
            attr: 'L',
            category: '战斗技能',
            effectKey: '精神防线固化',
            effectVal: `常驻被动：意志(L)与恐慌/动摇豁免检定 +${bonus}；目睹血腥惨状、变异体突袭或尸潮威压时，SAN 损失减少 ${pct}%（Lv.${sysLv}）`,
        };
    }
    if (/弹道|射击|枪|狙|瞄准|提前量|弓|弩|远程|鹰眼/i.test(text)) {
        return {
            attr: 'P',
            category: '战斗技能',
            effectKey: '提前量弹道演算',
            effectVal: `常驻被动：热兵器/激光/弓弩等远程攻击命中检定 +${bonus}；对高速移动目标的远程命中惩罚减半，部位瞄准防御 DC -${bonus}（Lv.${sysLv}）`,
        };
    }
    if (/闪避|身法|潜行|隐蔽|敏捷|跑酷|脚步|反射|躲避/i.test(text)) {
        return {
            attr: 'A',
            category: '战斗技能',
            effectKey: '极限身法反射',
            effectVal: `常驻被动：闪避、先手与潜行检定 +${bonus}；狭小地形闪避惩罚减半，移动噪音降低 ${pct}%（Lv.${sysLv}）`,
        };
    }
    if (/格斗|近战|刀|剑|枪法|体魄|铁骨|抗击打|防御|肌肉/i.test(text)) {
        return {
            attr: 'S',
            category: '战斗技能',
            effectKey: '近战体魄专精',
            effectVal: `常驻被动：近战命中与格挡反击检定 +${bonus}；近身物理受创伤害额外减免 ${Math.min(45, 10 + sysLv * 3)}%（Lv.${sysLv}）`,
        };
    }
    if (/医|急救|包扎|解剖|药理|毒|抗性|自愈|体质|耐力/i.test(text)) {
        return {
            attr: 'E',
            category: '生存专业',
            effectKey: '生理机能强化',
            effectVal: `常驻被动：耐力/急救相关检定 +${bonus}；创伤出血压制与医疗物品恢复效率提升 ${pct}%（Lv.${sysLv}）`,
        };
    }
    return {
        attr: 'I',
        category: '战斗技能',
        effectKey: '系统常驻专精',
        effectVal: `常驻被动：对应领域动作与判定检定 +${bonus}，综合失误率与精力损耗降低 ${pct}%（Lv.${sysLv}） | ${skill?.desc || ''}`.trim(),
    };
}

function resolveSkillSpecialMap(attrBonuses) {
    if (!attrBonuses || typeof attrBonuses !== 'object') return {};
    const keyMap = {
        str: 'S', s: 'S', '力量': 'S',
        per: 'P', p: 'P', '感知': 'P',
        vit: 'E', con: 'E', e: 'E', '体质': 'E', '耐力': 'E',
        cha: 'C', c: 'C', '魅力': 'C',
        int: 'I', i: 'I', '智力': 'I',
        agi: 'A', a: 'A', '敏捷': 'A',
        spi: 'L', luk: 'L', l: 'L', '精神': 'L', '意志': 'L', '幸运': 'L',
    };
    const out = {};
    for (const [rawK, rawV] of Object.entries(attrBonuses)) {
        const sp = keyMap[String(rawK || '').trim().toLowerCase()] || keyMap[String(rawK || '').trim()];
        const val = Math.floor(Number(rawV) || 0);
        if (sp && val > 0) {
            out[sp] = Math.max(out[sp] || 0, val);
        }
    }
    return out;
}

function applySkillAbilityTraitAndSpecial(statData, skill, sysLv, lv, isAbility) {
    const customSpecialMap = resolveSkillSpecialMap(skill?.attrBonuses);
    const hasCustomSpecial = Object.keys(customSpecialMap).length > 0;
    if (!isAbility && !hasCustomSpecial) return;

    statData['特质'] = statData['特质'] || { 正面: [], 负面: [], 中性: [], 自定义: [], 自定义详情: {} };
    statData['特质']['自定义'] = Array.isArray(statData['特质']['自定义']) ? statData['特质']['自定义'] : [];
    statData['特质']['自定义详情'] = statData['特质']['自定义详情'] || {};

    const traitKey = `[系统异能]${skill.name}`;
    if (!statData['特质']['自定义'].includes(traitKey)) {
        statData['特质']['自定义'].push(traitKey);
    }
    const prevDetail = statData['特质']['自定义详情'][traitKey];
    const prevApplied = (prevDetail && typeof prevDetail._appliedSpecial === 'object') ? prevDetail._appliedSpecial : {};
    const nextSpecialMap = hasCustomSpecial
        ? customSpecialMap
        : {
            L: clamp(1 + Math.floor(sysLv / 2), 1, 6),
            P: clamp(1 + Math.floor(sysLv / 4), 1, 4),
        };
    const modStr = Object.entries(nextSpecialMap).map(([k, v]) => `${k}:+${v}`).join(', ');
    if (hasCustomSpecial) {
        statData.SPECIAL = statData.SPECIAL || {};
        const changedKeys = [];
        for (const spKey of ['S', 'P', 'E', 'C', 'I', 'A', 'L']) {
            const targetVal = Number(nextSpecialMap[spKey]) || 0;
            const oldVal = Number(prevApplied[spKey]) || 0;
            const delta = targetVal - oldVal;
            if (delta !== 0) {
                statData.SPECIAL[spKey] = Math.max(0, Math.floor((Number(statData.SPECIAL[spKey]) || 0) + delta));
                changedKeys.push(spKey);
            }
        }
        if (changedKeys.length > 0) {
            syncCoreMaxBySpecial(statData, changedKeys);
        }
    }
    statData['特质']['自定义详情'][traitKey] = {
        描述: skill.desc || '宿主通过万界至高系统觉醒的超凡异能。',
        属性修正: modStr,
        战斗常驻效果: `解锁${isAbility ? '异能血统' : '技能'}【${skill.name}】(MVU Lv.${lv}${hasCustomSpecial ? ` · ${modStr}` : ''})`,
        ...(hasCustomSpecial ? { _appliedSpecial: { ...nextSpecialMap } } : {}),
    };
}

export function materializeSkillToMvu(statData, skill) {
    if (!isJmzqStatData(statData) || !skill?.name) return { ok: false, reason: '无效的 MVU 状态或技能' };
    statData['技能'] = statData['技能'] || {};
    const existing = statData['技能'][skill.name];
    const sysLv = Math.max(1, Math.floor(Number(skill.level) || 1));
    const lv = mapSystemLvToMvuLv(sysLv);
    const meta = getMvuSkillRankMeta(lv);
    const isAbility = skill.category === 'ability';
    const power = Math.max(20, 16 + sysLv * 4);
    const distBonus = Math.floor(sysLv / 2);
    const upgradeTag = sysLv >= 2
        ? `[Lv.${sysLv}强化: 效果强度+${(sysLv - 1) * 15}% / 判定与持续增强]`
        : '';

    const applyActiveGrowth = (rawTags, rawEffects, rawCost) => {
        const isSupportLike = /致盲|闪光|控制|治疗|止血|包扎|增益|潜行|闪避|位移|护盾|烟雾/.test(`${skill.name} ${skill.desc}`);
        const fallbackSlot = isSupportLike ? '动作' : '攻击';
        const finalCost = scaleSkillCost(rawCost, sysLv, fallbackSlot, isAbility ? 10 : 8);

        let nextTags = Array.isArray(rawTags) ? [...rawTags] : [];
        if (nextTags.some((t) => /^威力\s*[:：]/.test(t))) {
            nextTags = upsertTagPrefix(nextTags, '威力: ', power);
        }
        if (nextTags.some((t) => /^攻击\s*[:：]/.test(t))) {
            nextTags = upsertTagPrefix(nextTags, '攻击: ', power);
        }
        const distIdx = nextTags.findIndex((t) => /^有效距离\s*[:：]/.test(t));
        let scaledDist = '';
        if (distIdx >= 0) {
            const rawDist = nextTags[distIdx].replace(/^有效距离\s*[:：]\s*/, '').trim();
            scaledDist = scaleDistanceLabel(rawDist, distBonus);
            nextTags[distIdx] = `有效距离: ${scaledDist}`;
        }

        const nextEffects = {};
        for (const [ek, ev] of Object.entries(rawEffects || {})) {
            let text = String(ev || '');
            if (/\[\s*消耗\s*:[^\]]*\]/.test(text)) {
                text = text.replace(/\[\s*消耗\s*:[^\]]*\]/, `[消耗: ${finalCost}]`);
            } else {
                text = `[消耗: ${finalCost}] ${text}`;
            }
            if (scaledDist && /\[\s*有效距离\s*:[^\]]*\]/.test(text)) {
                text = text.replace(/\[\s*有效距离\s*:[^\]]*\]/, `[有效距离: ${scaledDist}]`);
            }
            text = text.replace(/威力\s*\d+/, `威力${power}`);
            text = scaleActiveEffectText(text, sysLv);
            if (upgradeTag) {
                text = text.includes(`威力${power} · `)
                    ? text.replace(`威力${power} · `, `威力${power} · ${upgradeTag} `)
                    : `${upgradeTag} ${text}`;
            }
            nextEffects[ek] = text.trim();
        }
        return { finalCost, nextTags, nextEffects };
    };

    // 若已在生成时按主卡世界书预生成 mvuSpec，直接零副API消耗落盘并清洗
    if (skill.mvuSpec && typeof skill.mvuSpec === 'object' && (Array.isArray(skill.mvuSpec.tags) || skill.mvuSpec.effects)) {
        const spec = skill.mvuSpec;
        const isPassive = skill.category === 'passive' || spec.skillType === '被动';
        const { tags, effects } = sanitizeMvuTagsAndEffects(spec.tags, spec.effects);
        const catStr = ['战斗技能', '生存专业', '战术招式'].includes(spec.skillCategory)
            ? spec.skillCategory
            : (isPassive ? '战斗技能' : '战术招式');

        const effectEntries = Object.entries(effects || {});
        const passiveEntries = [];
        const activeEntries = [];
        for (const [ek, ev] of effectEntries) {
            const text = String(ev || '');
            if (/\[\s*消耗\s*[:：]\s*([^\]]+)\]/.test(text)) {
                activeEntries.push([ek, text]);
            } else if (/常驻被动|被动/.test(ek) || /\[\s*常驻被动\s*\]/.test(text) || isPassive) {
                passiveEntries.push([ek, text]);
            } else {
                activeEntries.push([ek, text]);
            }
        }

        // 若同时包含常驻被动与独立主动招式（或包含多个主动子招式），拆分为：1个常驻被动血统 + N个独立主动技能
        if (activeEntries.length >= 1 && (passiveEntries.length >= 1 || activeEntries.length >= 2)) {
            if (passiveEntries.length >= 1) {
                const passiveEffects = {};
                for (const [ek, ev] of passiveEntries) {
                    passiveEffects[ek] = scalePassiveEffectText(ev, sysLv);
                }
                const nextPassiveTags = Array.from(new Set([
                    ...tags.filter((t) => !/^系统阶位\s*:/.test(t)),
                    '常驻被动',
                    `系统阶位: Lv.${sysLv}`,
                ]));
                const scaledDesc = scalePassiveEffectText(skill.desc || '', sysLv);
                statData['技能'][skill.name] = {
                    level: lv,
                    category: '战斗技能',
                    type: '被动',
                    cost: '',
                    tags: nextPassiveTags,
                    effects: passiveEffects,
                    desc: `【系统${isAbility ? '血统' : '被动'}·${skill.rarity || '稀有'} Lv.${sysLv}】${scaledDesc}`,
                };
            }
            const parentAttrTags = tags.filter((t) => /^关联属性\s*[:：]/.test(t));
            const splitNames = [];
            for (const [subName, subVal] of activeEntries) {
                const costMatch = String(subVal).match(/\[\s*消耗\s*[:：]\s*([^\]]+)\]/);
                const ownCost = costMatch ? costMatch[1].trim() : '动作: 8体力';
                const bracketTags = [];
                for (const bm of String(subVal).matchAll(/\[(自身|单体[^\]]*|范围\s*[:：][^\]]+|有效距离\s*[:：][^\]]+)\]/g)) {
                    bracketTags.push(bm[1].trim());
                }
                const subTags = Array.from(new Set([
                    ...parentAttrTags,
                    ...bracketTags,
                    `源自: ${skill.name}`,
                    `系统阶位: Lv.${sysLv}`,
                ]));
                statData['技能'][subName] = {
                    level: lv,
                    category: '战术招式',
                    type: '主动',
                    cost: ownCost,
                    tags: subTags,
                    effects: { [subName]: String(subVal).trim() },
                    desc: `【系统主动招式·源自${skill.name} Lv.${sysLv}】${String(subVal).trim()}`,
                };
                splitNames.push(subName);
            }
            applySkillAbilityTraitAndSpecial(statData, skill, sysLv, lv, isAbility);
            syncCoreMaxBySpecial(statData, ['S', 'E', 'L']);
            return {
                ok: true,
                targetPath: `/技能/${skill.name}`,
                message: `【${skill.name}】已拆分为常驻被动与 ${splitNames.length} 个独立主动招式（${splitNames.join('、')}）写入 MVU！`,
            };
        }

        if (isPassive) {
            const passiveEffects = {};
            const baseEff = Object.keys(effects).length > 0 ? effects : { [skill.name]: skill.desc || '系统按主卡规范预生成的被动技能' };
            for (const [ek, ev] of Object.entries(baseEff)) {
                passiveEffects[ek] = scalePassiveEffectText(ev, sysLv);
            }
            const nextPassiveTags = tags.some((t) => /^系统阶位\s*:/.test(t))
                ? upsertTagPrefix(tags, '系统阶位: ', `Lv.${sysLv}`)
                : [...tags, `系统阶位: Lv.${sysLv}`];
            const scaledDesc = scalePassiveEffectText(skill.desc || '', sysLv);
            statData['技能'][skill.name] = {
                level: lv,
                category: catStr,
                type: '被动',
                cost: '',
                tags: nextPassiveTags,
                effects: passiveEffects,
                desc: `【系统被动·${skill.rarity || '稀有'} Lv.${sysLv}】${scaledDesc}`,
            };
            applySkillAbilityTraitAndSpecial(statData, skill, sysLv, lv, isAbility);
            syncCoreMaxBySpecial(statData, ['S', 'E', 'L']);
            return { ok: true, targetPath: `/技能/${skill.name}`, message: `【${skill.name}】(MVU Lv.${lv}·已按主卡规范预生成) 已写入 MVU 技能栏！` };
        } else {
            const firstEffCost = effectEntries.length > 0
                ? String(effectEntries[0][1] || '').match(/\[\s*消耗\s*[:：]\s*([^\]]+)\]/)?.[1]?.trim() || ''
                : '';
            const rawExistingSlot = String(existing?.cost || '').match(/^(动作|攻击)\s*[:：]/)?.[1] || '';
            const rawSpecCost = String(spec.cost || firstEffCost || existing?.cost || '动作: 8体力');
            const baseCost = rawExistingSlot && /^(动作|攻击)\s*[:：]/.test(rawSpecCost)
                ? rawSpecCost.replace(/^(动作|攻击)\s*[:：]/, `${rawExistingSlot}:`)
                : rawSpecCost;
            const baseTags = Array.isArray(tags) && tags.length > 0
                ? tags
                : (Array.isArray(existing?.tags) ? existing.tags : []);
            const baseEffects = Object.keys(effects).length > 0
                ? effects
                : (existing?.effects && Object.keys(existing.effects).length > 0
                    ? existing.effects
                    : { [skill.name]: `[消耗: ${baseCost}] ${skill.desc || '系统按主卡规范预生成的招式'}` });
            const { finalCost, nextTags, nextEffects } = applyActiveGrowth(baseTags, baseEffects, baseCost);
            statData['技能'][skill.name] = {
                level: lv,
                category: catStr,
                type: '主动',
                cost: finalCost,
                tags: nextTags,
                effects: nextEffects,
                desc: `【系统${isAbility ? '异能' : '战技'}·${skill.rarity || '稀有'} Lv.${sysLv}】${skill.desc || ''}`,
            };
        }
        applySkillAbilityTraitAndSpecial(statData, skill, sysLv, lv, isAbility);
        return { ok: true, targetPath: `/技能/${skill.name}`, message: `【${skill.name}】(MVU Lv.${lv}·已按主卡规范预生成) 已写入 MVU 技能栏！` };
    }

    if (skill.category === 'passive') {
        const pSpec = buildQuantitativePassiveSpec(skill, sysLv);
        statData['技能'][skill.name] = {
            level: lv,
            category: pSpec.category,
            type: '被动',
            cost: '',
            tags: [`关联属性: ${pSpec.attr}`, '常驻被动', `系统阶位: Lv.${sysLv}`],
            effects: {
                [pSpec.effectKey]: pSpec.effectVal,
            },
            desc: `【系统习得·${skill.rarity} Lv.${sysLv}】${skill.desc || ''}`,
        };
        applySkillAbilityTraitAndSpecial(statData, skill, sysLv, lv, isAbility);
        return { ok: true, targetPath: `/技能/${skill.name}`, message: `被动技能【${skill.name}】(MVU Lv.${lv}·${meta.rank}) 已写入 MVU 技能栏！` };
    }

    // 主动技能 或 异能血统：若 MVU 中已有同名技能，保留其既有槽位(动作/攻击)与标签结构并随系统等级强化
    const defaultCost = isAbility ? '攻击: 10体力' : (/致盲|闪光|控制|治疗|止血|包扎|增益|潜行|闪避|位移|护盾|烟雾/.test(`${skill.name} ${skill.desc}`) ? '动作: 8体力' : '攻击: 8体力');
    const baseCost = existing?.cost || defaultCost;
    const baseTags = Array.isArray(existing?.tags) && existing.tags.length > 0
        ? existing.tags
        : [
            `关联属性: ${isAbility ? 'L' : 'S'}`,
            '单体(敌方)',
            `有效距离: ${isAbility ? '中距(14)' : '近距(3)'}`,
            '核心功能: 伤害',
            `威力: ${power}`,
            `攻击: ${power}`,
            '伤害类型: 系统超凡',
        ];
    const baseEffects = existing?.effects && Object.keys(existing.effects).length > 0
        ? existing.effects
        : {
            [skill.name]: `[消耗: ${baseCost}] [单体(敌方)] [有效距离: ${isAbility ? '中距(14)' : '近距(3)'}] 威力${power} · ${skill.desc || '系统赋予的超凡主动战技'}`,
        };
    const { finalCost, nextTags, nextEffects } = applyActiveGrowth(baseTags, baseEffects, baseCost);
    statData['技能'][skill.name] = {
        level: lv,
        category: existing?.category || '战术招式',
        type: '主动',
        cost: finalCost,
        tags: nextTags,
        effects: nextEffects,
        desc: `【系统${isAbility ? '异能' : '战技'}·${skill.rarity} Lv.${sysLv}】${skill.desc || ''}`,
    };

    applySkillAbilityTraitAndSpecial(statData, skill, sysLv, lv, isAbility);

    return { ok: true, targetPath: `/技能/${skill.name}`, message: `【${skill.name}】(MVU Lv.${lv}·威力${power}) 已写入 MVU 技能栏（可在战斗行动选择器中使用）！` };
}

function upsertBagItemEntry(statData, name, entry) {
    statData['物品'] = statData['物品'] || {};
    const existing = statData['物品'][name];
    const addCount = Math.max(1, Number(entry?.count) || 1);
    if (existing && typeof existing === 'object' && !Array.isArray(existing) && existing.category === entry.category) {
        existing.count = (Number(existing.count) || 1) + addCount;
        return existing.count;
    }
    statData['物品'][name] = { ...entry, count: addCount };
    return addCount;
}

export function isThrowableItem(name = '', desc = '') {
    const text = `${name} ${desc}`;
    if (/发射器|火箭筒|榴弹枪|枪|炮|图纸|蓝图|设计图|配方/.test(name)) return false;
    return /手雷|手榴弹|破片雷|高爆雷|地雷|阔剑|诡雷|遥控炸弹|定时炸弹|C4|炸药|燃烧瓶|莫洛托夫|闪光弹|震爆弹|烟雾弹|催泪弹|毒气弹|震撼弹|铝热弹|炸药包|诱饵|飞刀|飞镖|一次性投掷物/.test(text);
}

export function buildThrowableMvuItem(item, { qty = 1, quality = '普通', origin = '原品民用', scale = 1 } = {}) {
    const name = String(item?.name || '');
    const desc = String(item?.desc || '').trim();
    const text = `${name} ${desc}`;
    const radiusMatch = text.match(/半径\s*(\d+)\s*[米格]/);
    const radius = radiusMatch ? clamp(Number(radiusMatch[1]) || 3, 1, 10) : 3;
    const rangeLabel = `范围: 近距(${radius})+圆(所有)`;

    let emoji = '💣';
    let weight = 0.35;
    let distLabel = '有效距离: 近距(6)';
    let tags;
    let moveKey = '拉环投掷';
    let unit = '枚';

    if (/燃烧瓶|莫洛托夫|铝热/.test(text)) {
        emoji = '🔥';
        weight = 0.5;
        distLabel = '有效距离: 近距(6)';
        moveKey = '点燃投掷';
        unit = '瓶';
        tags = ['投掷物', rangeLabel, distLabel, `攻击: ${pickRange(60, 95, quality)}`, '伤害类型: 火焰', '理化毁灭', '噪音: 高'];
    } else if (/闪光|震爆|震撼/.test(text)) {
        emoji = '⚡';
        weight = 0.35;
        moveKey = '投掷致盲';
        tags = ['投掷物', '控制', rangeLabel, distLabel, '噪音: 震耳'];
    } else if (/烟雾|催泪|毒气/.test(text)) {
        emoji = '💨';
        weight = 0.35;
        moveKey = '投掷烟幕';
        tags = ['投掷物', '功能道具', rangeLabel, distLabel, '噪音: 低'];
    } else if (/诱饵/.test(text)) {
        emoji = '🎯';
        weight = 0.5;
        distLabel = '有效距离: 近距(6)';
        moveKey = '投掷诱饵';
        tags = ['投掷物', '诱饵', rangeLabel, distLabel, '噪音: 低'];
    } else if (/地雷|阔剑|诡雷|遥控炸弹|定时炸弹|C4|炸药包|炸药/.test(text)) {
        emoji = '💣';
        weight = /阔剑|定向/.test(text) ? 0.55 : 0.8;
        const isDirectional = /阔剑|定向/.test(text);
        const mineRange = isDirectional ? '范围: 近距(6)+扇形(所有)' : '范围: 近距(4)+圆(所有)';
        distLabel = '有效距离: 近距(2)';
        moveKey = isDirectional ? '布设定向起爆' : '布设引爆';
        unit = '枚';
        tags = ['投掷物', '陷阱', mineRange, distLabel, `攻击: ${pickRange(95, 160, quality)}`, `穿透: ${pickRange(60, 80, quality)}%`, '伤害类型: 爆炸物理', '理化毁灭', '噪音: 震耳'];
    } else if (/飞刀|飞镖/.test(text)) {
        emoji = '🗡️';
        weight = 0.25;
        distLabel = '有效距离: 近距(6)';
        moveKey = '掷出飞刃';
        unit = '把';
        tags = ['投掷物', '单体(敌方)', distLabel, `攻击: ${originTier(origin) === '民用' ? pickRange(10, 18, quality) : pickRange(20, 28, quality)}`, '伤害类型: 穿刺', '噪音: 无声'];
    } else {
        tags = ['投掷物', rangeLabel, distLabel, `攻击: ${pickRange(95, 160, quality)}`, `穿透: ${pickRange(60, 80, quality)}%`, '伤害类型: 爆炸物理', '理化毁灭', '噪音: 震耳'];
    }

    const scopeTag = tags.find((t) => t.startsWith('范围:'));
    const scopeBracket = tags.includes('单体(敌方)') ? '[单体(敌方)]' : `[${scopeTag || rangeLabel}]`;
    return {
        emoji,
        count: qty,
        quality,
        origin,
        weight,
        condition: 100,
        category: '武器弹药',
        slot: '',
        cumbersomeness: 0,
        cumbersomeness_offset: 0,
        carry_bonus: 0,
        tags,
        effects: {
            [moveKey]: `[消耗: 攻击: 1${unit}] ${scopeBracket} [${distLabel}] ${desc || '一次性战术投掷物'}`,
        },
        detail: `【系统具现·${quality}】${desc || '一次性战术投掷物'}`,
    };
}

function resolveConsumableFallbackDesc(name, rawDesc, rarity, mvuCategory) {
    const desc = String(rawDesc || '').trim();
    const isPlaceholder = !desc || /^(?:任务或成就奖励物品|系统收录的特殊物品|系统奖励的特殊物品|系统预生成物品)[。.!！]*$/.test(desc);
    if (!isPlaceholder) return desc;

    const nm = String(name || '');
    const sc = RARITY_POWER_SCALE[rarity] || 1;
    const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
    if (/精神|理智|镇静|安定|稳神|神经稳定|SAN/i.test(nm)) {
        return `注射后立即恢复 ${round5(35 * sc)} 点精神值(SAN)，平复焦虑与幻觉并解除[动摇]/轻度恐慌状态。`;
    }
    if (/疫苗|抗病毒|血清|净化|解毒|抑制剂/.test(nm)) {
        return `注射后立即降低 ${Math.min(80, round5(30 * sc))} 点 COVID-30 感染值并清除轻度毒素/污染状态。`;
    }
    if (/营养|能量|兴奋|肾上腺|提神|体力|爆发/.test(nm)) {
        return `注射或服用后立即恢复 ${round5(35 * sc)} 点体力、${round5(25 * sc)} 点饱食度，并在 2 回合内缓解疲劳惩罚。`;
    }
    if (/绷带|止血|急救|医疗|凝胶|愈合|治疗|药|针|剂/.test(nm) || mvuCategory === '医疗药品') {
        return `使用后立即恢复 ${round5(45 * sc)} 点生命值(HP)并立即止住 1~2 级流血创伤。`;
    }
    if (mvuCategory === '食物与水') {
        return `食用后恢复 ${round5(35 * sc)} 点饱食度与 ${round5(25 * sc)} 点饱水度，补充基础体能。`;
    }
    return `【${nm}】标准战地功能补给，可在紧要关头快速启用。`;
}

export function materializeItemToMvu(statData, item, { qty = 1, forceBag = false, swapOccupiedEquip = false } = {}) {
    if (!isJmzqStatData(statData) || !item?.name) return { ok: false, reason: '无效的 MVU 状态或物品' };
    statData['物品'] = statData['物品'] || {};
    statData['装备'] = statData['装备'] || {};
    const quality = RARITY_TO_QUALITY[item.rarity] || '普通';
    const origin = RARITY_TO_ORIGIN[item.rarity] || '原品民用';
    const scale = RARITY_POWER_SCALE[item.rarity] || 1.0;
    const cat = item.category || '基础补给';

    // 0.5 建筑设施 -> 作为「投放信标」存入 MVU /物品 背包，需在合适地点使用后才展开为 /建筑
    if (cat === '建筑设施' || item.effect?.kind === 'deployBuilding') {
        const bSpec = normalizeBuildingSpec(item.buildingSpec, item.name, item.desc);
        const total = upsertBagItemEntry(statData, item.name, {
            emoji: '📡',
            count: qty,
            quality,
            origin: '原品军用',
            weight: 0.8,
            condition: 100,
            category: '工具零件',
            slot: '',
            cumbersomeness: 0,
            cumbersomeness_offset: 0,
            carry_bonus: 0,
            tags: ['功能道具', '建筑信标', '自身', '有效距离: 贴身(0)'],
            effects: {
                '展开建筑': `[消耗: 动作: 1件] [自身] [有效距离: 贴身(0)] 在合适地点激活信标，空间展开建筑【${bSpec.buildingName}】（类型：${bSpec.buildingType}，容量：${bSpec.capacity}人；供能：${bSpec.power}；供水：${bSpec.water}；防御：${bSpec.defense}；设施：${bSpec.facilities}；选址要求：${bSpec.siteRequirement}）`,
            },
            detail: `【系统具现·${quality}】空间建筑投放信标：激活后展开【${bSpec.buildingName}】（${bSpec.buildingType}，容量${bSpec.capacity}人）。供能：${bSpec.power}；供水：${bSpec.water}；防御：${bSpec.defense}；设施：${bSpec.facilities}；选址要求：${bSpec.siteRequirement}。${bSpec.desc}`,
        });
        return { ok: true, targetPath: `/物品/${item.name}`, message: `建筑投放信标【${item.name}】×${qty} 已移入终端背包（现有 ${total} 枚，请前往合适地点展开）！` };
    }

    // 1. 义体改造 -> forceBag 时入 /物品 背包；否则直接植入特质 + 超频技能
    if (cat === '义体改造') {
        if (forceBag) {
            const total = upsertBagItemEntry(statData, item.name, {
                emoji: '🦾',
                count: qty,
                quality,
                origin: '原品军用',
                weight: 0.8,
                condition: 100,
                category: '工具零件',
                slot: '',
                cumbersomeness: 0,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                tags: ['义体组件'],
                effects: { '义体说明': item.desc || '系统具现的黑科技义体改造模块（未植入）。' },
                detail: `【系统具现·${quality}】${item.desc}`,
            });
            return { ok: true, targetPath: `/物品/${item.name}`, message: `义体组件【${item.name}】×${qty} 已移入终端背包（现有 ${total} 件）！` };
        }
        statData['特质'] = statData['特质'] || { 正面: [], 负面: [], 中性: [], 自定义: [], 自定义详情: {} };
        const traitKey = `[系统义体]${item.name}`;
        if (!statData['特质']['自定义'].includes(traitKey)) {
            statData['特质']['自定义'].push(traitKey);
        }
        const modStr = formatSpecialModString(item.attrBonuses) || 'A:1,P:1';
        statData['特质']['自定义详情'][traitKey] = {
            描述: item.desc || '系统植入的军用/黑科技义体改造模块。',
            属性修正: modStr,
            战斗常驻效果: `义体模块【${item.name}】在线运行中（${modStr}）`,
        };
        statData['技能'] = statData['技能'] || {};
        statData['技能'][`${item.name}·超频`] = {
            level: clamp(Math.round(scale), 1, 5),
            category: '战术招式',
            type: '主动',
            cost: '动作: 8体力',
            tags: ['关联属性: A', '自身', '有效距离: 贴身(0)', '增益'],
            effects: {
                '义体超频激活': `[消耗: 动作: 8体力] [自身] [有效距离: 贴身(0)] 激活【${item.name}】超频模式：${item.desc}`,
            },
            desc: `【系统义体模块】${item.desc}`,
        };
        return { ok: true, targetPath: `/特质/自定义/${traitKey}`, message: `义体【${item.name}】已植入 MVU 特质栏并注册战斗超频招式！` };
    }

    // 2. 载具机甲 -> forceBag 时入 /物品 背包；否则部署至 /载具/{name}
    if (cat === '载具机甲') {
        if (forceBag) {
            const total = upsertBagItemEntry(statData, item.name, {
                emoji: '🚗',
                count: qty,
                quality,
                origin: '原品军用',
                weight: 5.0,
                condition: 100,
                category: '工具零件',
                slot: '',
                cumbersomeness: 0,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                tags: ['载具核心'],
                effects: { '载具说明': item.desc || '收纳状态的系统载具/机甲核心。' },
                detail: `【系统具现·${quality}】${item.desc}`,
            });
            return { ok: true, targetPath: `/物品/${item.name}`, message: `载具核心【${item.name}】×${qty} 已移入终端背包（现有 ${total} 件）！` };
        }
        const vType = inferVehicleType(item.name, item.desc);
        const vProf = cardVehicleProfile(vType, item.name, item.desc, item.rarity);
        const dText = String(item.desc || '');
        const durMatch = dText.match(/耐久\s*[:：]?\s*(\d+)/);
        const spdMatch = dText.match(/(?:有效)?速度\s*[:：]?\s*(\d+)/);
        const defMatch = dText.match(/(?:车防|防御)\s*[:：]?\s*(\d+)/);
        const atkMatch = dText.match(/(?:冲撞攻击|冲撞|攻击)\s*[:：]?\s*(\d+)/);
        const maxDur = durMatch ? Number(durMatch[1]) : vProf.durability;
        statData['载具'] = statData['载具'] || {};
        statData['载具'][item.name] = {
            type: vType,
            name: item.name,
            appearance: `【系统具现·${quality}】${item.desc}`,
            durability_current: maxDur,
            durability_max: maxDur,
            condition: 100,
            max_occupants: vType === '二轮载具' ? 2 : vType === '基地型载具' ? 6 : 4,
            driver: '',
            passengers: [],
            status: '完好停放，随时可登车驾驶',
            fuel: 100,
            fuel_type: /电|脉冲|光/.test(item.name + item.desc) ? '电力' : '汽油',
            mileage: 0,
            '性能': {
                '速度': spdMatch ? Number(spdMatch[1]) : Math.round(70 + 18 * scale),
                '防御': defMatch ? Number(defMatch[1]) : vProf.def,
                '攻击': atkMatch ? Number(atkMatch[1]) : vProf.atk,
                '载重': Math.round(180 * scale),
                '描述': item.desc || '系统具现的高机动末日载具。',
            },
            location: statData['环境']?.location || '主角当前所在位置附近',
            storage: { '载具配件': {} },
            '配件': {},
        };
        return { ok: true, targetPath: `/载具/${item.name}`, message: `载具【${item.name}】已停放至当前位置并写入 MVU 载具栏！` };
    }

function inferArcBlueprintMaterials(targetName, targetCategory, desc, scale = 1) {
    const nm = String(targetName || '');
    const text = `${nm} ${desc || ''}`;
    const cat = String(targetCategory || '');
    const mult = clamp(scale, 1, 3);
    let genericCategory = '工具零件';
    let materials;

    if (cat === '载具机甲' || /车|摩托|机甲|坦克|艇|飞/.test(nm)) {
        genericCategory = '工具零件';
        materials = [
            { 材料: '普通金属', KG: Math.round(45 * mult * 10) / 10 },
            { 材料: '特种金属', KG: Math.round(12 * mult * 10) / 10 },
            { 材料: '橡胶', KG: 16 },
            { 材料: '塑料', KG: 8 },
            { 材料: '电子元件', KG: Math.round(2.5 * mult * 10) / 10 },
            { 材料: '玻璃', KG: 4 },
        ];
    } else if (cat === '义体改造' || /义体|神经|植入|芯片|外骨骼/.test(nm)) {
        genericCategory = '工具零件';
        materials = [
            { 材料: '特种金属', KG: Math.round(1.5 * mult * 10) / 10 },
            { 材料: '电子元件', KG: Math.round(1.0 * mult * 10) / 10 },
            { 材料: '塑料', KG: 0.5 },
            { 材料: '生物质', KG: 0.5 },
        ];
    } else if (/手雷|手榴弹|震撼弹|闪光弹|震爆弹|烟雾弹|催泪弹|燃烧瓶|地雷|炸药|破片|引信/.test(text)) {
        genericCategory = '武器弹药';
        materials = [
            { 材料: '普通金属', KG: 0.25 },
            { 材料: '火药', KG: 0.15 },
            { 材料: '化学品', KG: 0.08 },
            { 材料: '塑料', KG: 0.07 },
        ];
    } else if (/枪|步枪|手枪|霰弹|狙击|冲锋|火炮|电磁|脉冲|激光|弩/.test(nm)) {
        genericCategory = '武器弹药';
        materials = [
            { 材料: '普通金属', KG: Math.round(1.8 * mult * 10) / 10 },
            { 材料: '特种金属', KG: Math.round(1.0 * mult * 10) / 10 },
            { 材料: '塑料', KG: 0.6 },
            ...(/电磁|脉冲|激光|能量/.test(text) ? [{ 材料: '电子元件', KG: 0.8 }] : []),
        ];
    } else if (/刀|剑|刃|斧|矛|棍|锤|匕首|撬棍/.test(nm)) {
        genericCategory = '武器弹药';
        materials = [
            { 材料: '普通金属', KG: 1.5 },
            { 材料: '特种金属', KG: Math.round(0.8 * mult * 10) / 10 },
        ];
    } else if (/甲|头盔|护|服|靴|背包|盾/.test(nm)) {
        genericCategory = '护甲衣物';
        materials = [
            { 材料: '布料', KG: 1.2 },
            { 材料: '特种金属', KG: Math.round(1.2 * mult * 10) / 10 },
            { 材料: '塑料', KG: 0.8 },
        ];
    } else if (cat === '装备配件' || /瞄具|消音|配件|模组|握把|弹匣/.test(nm)) {
        genericCategory = '工具零件';
        materials = [
            { 材料: '普通金属', KG: 0.4 },
            { 材料: '塑料', KG: 0.2 },
            { 材料: '电子元件', KG: 0.2 },
        ];
    } else if (/药|剂|针|绷带|止血|消毒|胶囊/.test(nm)) {
        genericCategory = '医疗药品';
        materials = [
            { 材料: '生物质', KG: 0.2 },
            { 材料: '化学品', KG: 0.05 },
            { 材料: '塑料', KG: 0.05 },
        ];
    } else if (/水|口粮|罐头|饼干|食物|面/.test(nm)) {
        genericCategory = '食物与水';
        materials = [
            { 材料: '生物质', KG: 0.3 },
            { 材料: '水', KG: 0.2 },
            { 材料: '塑料', KG: 0.05 },
        ];
    } else {
        genericCategory = '工具零件';
        materials = [
            { 材料: '普通金属', KG: 1.5 },
            { 材料: '特种金属', KG: 0.8 },
            { 材料: '电子元件', KG: 0.4 },
        ];
    }

    const totalKg = Math.round(materials.reduce((s, m) => s + m.KG, 0) * 100) / 100;
    return { genericCategory, materials, totalKg };
}

function correctWeaponCategory(name, category, tags) {
    const tStr = Array.isArray(tags) ? tags.map((t) => String(t || '')).join(' ') : String(tags || '');
    const nStr = String(name || '');
    if (category !== '武器弹药' && (/(?:^|\s)(?:武器|热兵器|长枪|手枪|近战)(?:\s|$)/.test(tStr)
        || /(机枪|步枪|手枪|霰弹枪|狙击枪|冲锋枪|激光枪|等离子枪|电磁枪|榴弹发射器|火箭筒|迫击炮|火炮|喷火器|机枪塔|手雷|地雷|震撼弹)/.test(nStr))) {
        return '武器弹药';
    }
    return category;
}

function normalizeWeaponEmoji(name, category, tags, rawEmoji) {
    const tStr = Array.isArray(tags) ? tags.map((t) => String(t || '')).join(' ') : String(tags || '');
    const nStr = String(name || '');
    const isGun = (category === '武器弹药' || /(?:热兵器|长枪|手枪)/.test(tStr))
        && /(枪|榴弹发射器|火箭筒|迫击炮|火炮|喷火器|机枪塔|加特林|电磁炮|离子炮)/.test(nStr)
        && !/(电池|弹匣|弹药|子弹|炮弹|榴弹$)/.test(nStr);
    if (isGun) return '🔫';
    return rawEmoji || '';
}

    // 3. 制造图纸 -> 同时写入 /可制造/产物/{targetName}（生产工作台）与 /图谱库/{targetName}（质形重构异能制造）
    if (cat === '制造图纸') {
        const spec = item.blueprintSpec || {};
        const targetName = spec.targetName || item.name.replace(/(制造)?(图纸|蓝图|设计图|配方)$/g, '').trim() || `${item.name}·成品`;
        const targetDesc = deriveBlueprintTargetDesc(targetName, item.desc, item.mvuSpec, spec.targetDesc || item.targetDesc);
        const isVeh = spec.targetCategory === '载具机甲';
        const fallbackMeta = inferArcBlueprintMaterials(targetName, spec.targetCategory, item.desc, scale);
        const rawSpec = item.mvuSpec && typeof item.mvuSpec === 'object' ? item.mvuSpec : null;
        const specMaterials = Array.isArray(rawSpec?.arcMaterials) && rawSpec.arcMaterials.length > 0
            ? rawSpec.arcMaterials.map((m) => ({ 材料: String(m['材料'] || '').trim(), KG: Number(m.KG) || 0 })).filter((m) => m.材料 && m.KG > 0)
            : [];
        const finalMaterials = specMaterials.length > 0 ? specMaterials : fallbackMeta.materials;
        const finalWeight = rawSpec?.weight && Number(rawSpec.weight) > 0
            ? Number(rawSpec.weight)
            : Math.round(finalMaterials.reduce((s, m) => s + (Number(m.KG) || 0), 0) * 1000) / 1000;
        const rawCategory = MVU_VALID_ITEM_CATEGORIES.includes(rawSpec?.category)
            ? rawSpec.category
            : fallbackMeta.genericCategory;
        const finalCategory = correctWeaponCategory(targetName, rawCategory, rawSpec?.tags);

        let savedMvuSpec = null;
        if (rawSpec) {
            const { tags: cleanTags, effects: cleanEffects } = sanitizeMvuTagsAndEffects(rawSpec.tags, rawSpec.effects);
            savedMvuSpec = {
                category: finalCategory,
                slot: MVU_VALID_SLOTS.includes(rawSpec.slot) ? rawSpec.slot : '',
                weight: finalWeight,
                emoji: normalizeWeaponEmoji(targetName, finalCategory, cleanTags, rawSpec.emoji || ''),
                tags: cleanTags,
                effects: cleanEffects,
                ...(rawSpec.ammo_caliber ? { ammo_caliber: rawSpec.ammo_caliber, ammo_max: Number(rawSpec.ammo_max) || 10 } : {}),
            };
        }

        statData['可制造'] = statData['可制造'] || { '科技树进度': 0, '科技树': {}, '产物': {}, '预审配方': {} };
        statData['可制造']['产物'] = statData['可制造']['产物'] || {};
        statData['可制造']['产物'][targetName] = {
            '分级': clamp(Math.round(scale), 1, 5),
            '材料': [{ '类别': '工具零件', '最低品质': null, '来源要求': '民用/军用混合材料', '数量': 2 }],
            '所需科技': [],
            '所需技能': {},
            '所需工具': ['基础工具组'],
            '前置建筑': '',
            '前置建筑等级': 1,
            '消耗方式': '物品',
            '耗时分钟': 30,
            '体力消耗': 8,
            '产出类型': isVeh ? '载具' : '物品',
            '产出类别': isVeh ? '载具' : finalCategory,
            '产出品质': quality,
            '产出名称': targetName,
            '产出数量': 1,
            '描述': `【系统图纸】${item.desc}`,
            '产出描述': targetDesc,
            '配方提示': '来自万界至高系统的制造蓝图',
            '重量': finalWeight,
        };

        const hasArcPower = Boolean(
            statData['扩展内容']?.['质形重构']
            || statData['图谱库']
            || statData['金手指']?.['已觉醒'],
        );
        if (hasArcPower) {
            statData['图谱库'] = statData['图谱库'] || {};
            statData['图谱库'][targetName] = {
                '通用品类': finalCategory,
                '材料': finalMaterials,
                '产出属性': `${finalCategory}｜${quality}品质｜${finalWeight}KG｜完整度100｜${targetDesc}`,
                '来源': '图纸收录',
                '品质': quality,
                '产出数量': 1,
                '获得时间': statData['环境']?.['时间'] || '系统研读',
                ...(savedMvuSpec ? { mvuSpec: savedMvuSpec } : {}),
            };
            return {
                ok: true,
                targetPath: `/可制造/产物/${targetName} & /图谱库/${targetName}`,
                message: `制造配方【${targetName}】已同时收录至 MVU 生产工作台（/可制造/产物）与质形重构异能图谱库（/图谱库）！`,
            };
        }

        return { ok: true, targetPath: `/可制造/产物/${targetName}`, message: `制造配方【${targetName}】已收录至 MVU /可制造/产物！` };
    }

    // 4. 装备配件 -> 车载配件写入 /物品/载具配件；枪械配件尝试 MVU 改装烘焙进主手武器
    if (cat === '装备配件') {
        const partText = `${item.name || ''} ${item.desc || ''}`;
        const isExplicitWeaponMod = !/车载|车体|车用|船用|机载/.test(partText)
            && (/导轨|枪口|枪管|弹匣|瞄具|瞄准镜|红点|全息|倍镜|消音|抑制器|握把|枪托|长枪|步枪|手枪|狙击|动能武器|能源武器/.test(partText)
                || /武器配件|武器改装/.test(Array.isArray(item.mvuSpec?.tags) ? item.mvuSpec.tags.join(' ') : ''));
        const isVehiclePart = !isExplicitWeaponMod
            && (/车载|车体|车用|引擎|轮胎|车体装甲|车载装甲|防弹钢板|装甲板|防撞|牛栏|挂架|货厢|履带|航电/.test(partText)
                || item.mvuSpec?.category === '载具配件');
        if (isVehiclePart) {
            const pType = inferVehiclePartType(item.name, item.desc);
            const maxD = Math.round(180 * scale);
            statData['物品']['载具配件'] = statData['物品']['载具配件'] || {};
            statData['物品']['载具配件'][item.name] = {
                name: item.name,
                emoji: '🔩',
                count: 1,
                category: '载具配件',
                type: pType,
                compatible: ['民用汽车', '商用车辆', '二轮载具', '重装载具', '基地型载具'],
                quality,
                effect: item.desc || '强化载具特定性能',
                durability_current: maxD,
                durability_max: maxD,
                condition: 100,
                weight: 5,
                tags: ['车体改装'],
                effects: {},
                detail: `【系统具现·${quality}】${item.desc}`,
                stats: { '速度': pType === '引擎' ? 15 : 0, '防御': pType === '装甲' ? pickRange(15, 40, item.rarity) : 0, '攻击': /牛栏|撞角|尖刺|撞板/.test(item.name + (item.desc || '')) ? pickRange(25, 50, item.rarity) : 0, '载重': pType === '后备箱' ? 80 : 0 },
            };
            return { ok: true, targetPath: `/物品/载具配件/${item.name}`, message: `车载配件【${item.name}】已存入 MVU /物品/载具配件！` };
        }

        if (!forceBag) {
            const mainHand = statData['装备']?.['主手'] || {};
            const mainWeaponKey = Object.keys(mainHand)[0];
            if (mainWeaponKey && mainHand[mainWeaponKey]) {
                const wp = mainHand[mainWeaponKey];
                wp.tags = Array.isArray(wp.tags) ? wp.tags : [];
                const modTag = `改装: ${item.name}`;
                if (!wp.tags.includes(modTag)) wp.tags.push(modTag);
                if (/消音|抑制/.test(item.name)) {
                    wp.tags = wp.tags.filter((t) => !/^噪音\s*[:：]/.test(t));
                    wp.tags.push('噪音: 低(消音)');
                } else if (/瞄具|红点|全息|倍镜|握把/.test(item.name)) {
                    wp.tags.push('命中修正: +2');
                }
                wp.detail = `${wp.detail || ''} [已加装系统配件: ${item.name}]`.trim();
                return { ok: true, targetPath: `/装备/主手/${mainWeaponKey}`, message: `配件【${item.name}】已按 MVU 改装烘焙法加装至主手武器【${mainWeaponKey}】！` };
            }
        }

        const modSpec = item.mvuSpec && typeof item.mvuSpec === 'object' ? item.mvuSpec : null;
        const { tags: specModTags, effects: specModEffects } = modSpec
            ? sanitizeMvuTagsAndEffects(modSpec.tags, modSpec.effects)
            : { tags: [], effects: {} };
        const finalModTags = Array.from(new Set(['武器配件', ...specModTags]));
        const finalModEffects = Object.keys(specModEffects).length > 0
            ? specModEffects
            : { '武器改装': item.desc || '可加装至对应武器提升实战性能' };

        const total = upsertBagItemEntry(statData, item.name, {
            emoji: modSpec?.emoji || '🔧',
            count: qty,
            quality,
            origin,
            weight: Number.isFinite(Number(modSpec?.weight)) && Number(modSpec.weight) > 0 ? Number(modSpec.weight) : 0.4,
            condition: 100,
            category: '工具零件',
            slot: '',
            cumbersomeness: 0,
            cumbersomeness_offset: 0,
            carry_bonus: 0,
            tags: finalModTags,
            effects: finalModEffects,
            detail: `【系统具现·${quality}】${item.desc}`,
        });
        return { ok: true, targetPath: `/物品/${item.name}`, message: `配件【${item.name}】×${qty} 已存入 MVU 背包（现有 ${total} 件）！` };
    }

    // 4.2 若商品/奖品在生成时已按主卡世界书预生成 mvuSpec，直接零副API消耗落盘并做本地防呆清洗
    const specializedCats = ['义体改造', '载具机甲', '制造图纸', '主动技能', '被动技能', '异能血统'];
    if (!specializedCats.includes(cat) && item.mvuSpec && typeof item.mvuSpec === 'object'
        && ((Array.isArray(item.mvuSpec.tags) && item.mvuSpec.tags.length > 0)
            || (item.mvuSpec.effects && Object.keys(item.mvuSpec.effects).length > 0))) {
        const spec = item.mvuSpec;
        const validCat = correctWeaponCategory(item.name, inferMvuItemCategory(spec.category, cat, item.name, item.desc, spec.tags), spec.tags);
        const validSlot = MVU_VALID_SLOTS.includes(spec.slot) ? spec.slot : '';
        const { tags: cleanTags, effects: cleanEffects } = sanitizeMvuTagsAndEffects(spec.tags, spec.effects);
        const hasAoeTag = cleanTags.some((t) => /^(?:范围|群体)\s*[:：]?/.test(String(t || '')));
        if (validCat === '武器弹药' && !hasAoeTag && (/伤害类型\s*[:：].*爆炸/.test(cleanTags.join(' ')) || /榴弹发射器|榴弹枪|火箭筒|迫击炮|火炮|喷火器|火焰喷射/.test(item.name))) {
            cleanTags.push('范围: 近距(2)+圆(敌方)');
        }
        const obj = {
            emoji: normalizeWeaponEmoji(item.name, validCat, cleanTags, spec.emoji || (validCat === '武器弹药' ? '⚔️' : validCat === '护甲衣物' ? '🛡️' : validCat === '医疗药品' ? '💊' : '📦')),
            count: qty,
            quality,
            origin,
            weight: Number.isFinite(Number(spec.weight)) && Number(spec.weight) > 0 ? Number(spec.weight) : 0.5,
            condition: 100,
            category: validCat,
            slot: validSlot,
            cumbersomeness: validSlot ? 1.5 : 0,
            cumbersomeness_offset: 0,
            carry_bonus: 0,
            tags: cleanTags,
            effects: Object.keys(cleanEffects).length > 0 ? cleanEffects : { '物品说明': item.desc || '系统预生成物品' },
            detail: `【系统具现·${quality}】${item.desc || ''}`,
        };
        if (spec.ammo_caliber) {
            const maxAmmo = Math.max(1, Math.floor(Number(spec.ammo_max) || 10));
            obj.ammo_current = maxAmmo;
            obj.ammo_max = maxAmmo;
            obj.ammo_caliber = String(spec.ammo_caliber).trim();
            upsertBagItemEntry(statData, obj.ammo_caliber, {
                emoji: obj.ammo_caliber === '箭矢' ? '🏹' : '🧨',
                count: maxAmmo * 2,
                quality: '精良',
                origin: '原品军用',
                weight: obj.ammo_caliber === '箭矢' ? 0.05 : 0.015,
                condition: 100,
                category: '武器弹药',
                slot: '',
                cumbersomeness: 0,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                tags: ['弹药', `口径: ${obj.ammo_caliber}`],
                effects: {},
                detail: `系统随械配发的 ${obj.ammo_caliber}。`,
            });
        }
        if (validSlot && !forceBag) {
            statData['装备'][validSlot] = statData['装备'][validSlot] || {};
            const slotEmpty = Object.keys(statData['装备'][validSlot]).length === 0;
            if (slotEmpty) {
                statData['装备'][validSlot][item.name] = obj;
                return { ok: true, targetPath: `/装备/${validSlot}/${item.name}`, message: `【${item.name}】（主卡规范预生成）已直接穿戴至 MVU /装备/${validSlot}！` };
            }
            if (swapOccupiedEquip) {
                for (const oldKey of Object.keys(statData['装备'][validSlot])) {
                    const oldObj = statData['装备'][validSlot][oldKey];
                    if (oldObj) upsertBagItemEntry(statData, oldKey, oldObj);
                    delete statData['装备'][validSlot][oldKey];
                }
                statData['装备'][validSlot][item.name] = obj;
                return { ok: true, targetPath: `/装备/${validSlot}/${item.name}`, message: `【${item.name}】（主卡规范预生成）已穿戴至 /装备/${validSlot}（旧装备已退回终端背包）！` };
            }
        }
        const total = upsertBagItemEntry(statData, item.name, obj);
        return { ok: true, targetPath: `/物品/${item.name}`, message: `【${item.name}】×${qty}（主卡规范预生成）已存入 MVU 背包（现有 ${total} 件）！` };
    }

    // 4.5 投掷物（手雷/燃烧瓶/闪光弹/烟雾弹/诱饵等，优先于武器防具与基础补给拦截并存入 /物品）
    if (cat !== '主动技能' && cat !== '被动技能' && cat !== '异能血统' && isThrowableItem(item.name, item.desc)) {
        const throwObj = buildThrowableMvuItem(item, { qty, quality, origin, scale });
        const total = upsertBagItemEntry(statData, item.name, throwObj);
        return { ok: true, targetPath: `/物品/${item.name}`, message: `投掷物【${item.name}】×${qty} 已存入 MVU 背包（现有 ${total} 枚，可在战斗行动选择器投掷）！` };
    }

    // 5. 武器防具 -> 严格按热兵器 / 弓弩 / 冷兵器 / 防具携行具生成并自动穿戴或入包
    if (cat === '武器防具') {
        const { kind, subKind, slot } = inferWeaponSlotAndKind(item.name, item.desc);
        statData['装备'][slot] = statData['装备'][slot] || {};
        const slotEmpty = Object.keys(statData['装备'][slot]).length === 0;

        let obj;
        if (kind === 'firearm') {
            const prof = cardFirearmProfile(item.name, item.desc, item.rarity, origin);
            const caliber = inferCaliber(item.name, item.desc);
            const atk = prof.atk;
            const mag = caliber === '12号霰弹' ? 8 : caliber === '.338狙击弹' ? 5 : 30;
            obj = {
                emoji: '🔫',
                count: 1,
                quality,
                origin,
                weight: slot === '副手' ? 1.1 : 3.2,
                condition: 100,
                category: '武器弹药',
                slot,
                cumbersomeness: slot === '副手' ? 1 : 2.5,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                ammo_current: mag,
                ammo_max: mag,
                ammo_caliber: caliber,
                tags: [
                    '武器', '热兵器',
                    ...(slot === '主手' ? ['长枪'] : []),
                    `攻击: ${atk}`,
                    '关联属性: P',
                    /火箭筒|榴弹发射器|榴弹枪|迫击炮|火炮/.test(item.name + item.desc) ? '伤害类型: 爆炸物理' : '伤害类型: 弹道物理',
                    ...(prof.pen > 0 ? [`穿透: ${prof.pen}%`] : []),
                    `有效距离: ${prof.dist}`,
                    `口径: ${caliber}`,
                    `弹容: ${mag}`,
                    /消音/.test(item.name + item.desc) ? '噪音: 低(消音)' : '噪音: 高',
                    ...prof.extra,
                ],
                effects: {
                    '精准射击': `[消耗: 攻击: 5体力, 2发弹药] [单体(敌方)] [有效距离: ${prof.dist}] 稳定瞄准后射击，精准打击目标要害`,
                },
                detail: `【系统具现·${quality}】${item.desc}`,
            };
            // 赠送配套弹药入背包，防止刚具现没子弹
            statData['物品'][caliber] = statData['物品'][caliber] || {
                emoji: '🧨',
                count: 0,
                quality: '精良',
                origin: '原品军用',
                weight: 0.015,
                condition: 100,
                category: '武器弹药',
                slot: '',
                cumbersomeness: 0,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                tags: ['弹药', `口径: ${caliber}`],
                effects: {},
                detail: `系统随枪配发的 ${caliber}。`,
            };
            statData['物品'][caliber].count += mag * 2;
        } else if (kind === 'bow') {
            const atk = pickRange(30, 44, item.rarity);
            const arrowCaliber = '箭矢';
            obj = {
                emoji: '🏹',
                count: 1,
                quality,
                origin,
                weight: 1.8,
                condition: 100,
                category: '武器弹药',
                slot,
                cumbersomeness: 1.5,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                ammo_current: 1,
                ammo_max: 1,
                ammo_caliber: arrowCaliber,
                tags: [
                    '武器', '冷兵器', '远程',
                    `攻击: ${atk}`,
                    '关联属性: P',
                    '伤害类型: 穿刺',
                    '有效距离: 近中程(14)',
                    `口径: ${arrowCaliber}`,
                    '噪音: 无声',
                ],
                effects: {
                    '静默狙射': '[消耗: 攻击: 5体力, 1发弹药] [单体(敌方)] [有效距离: 近中程(14)] 无声发射箭矢精准穿刺目标要害',
                },
                detail: `【系统具现·${quality}】${item.desc}`,
            };
            upsertBagItemEntry(statData, arrowCaliber, {
                emoji: '🏹',
                count: 20,
                quality: '精良',
                origin: '原品民用',
                weight: 0.05,
                condition: 100,
                category: '武器弹药',
                slot: '',
                cumbersomeness: 0,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                tags: ['弹药', `口径: ${arrowCaliber}`],
                effects: {},
                detail: '系统随弓弩配发的箭矢。',
            });
        } else if (kind === 'melee') {
            const mp = cardMeleeProfile(item.name, subKind, item.rarity, origin, item.desc);
            const atk = mp.atk;
            const isPolearm = subKind === 'polearm';
            const isBlunt = subKind === 'blunt';
            const dmgType = isPolearm ? '穿刺' : isBlunt ? '钝击' : '斩击';
            const effDist = mp.dist;
            const moveName = isPolearm ? '贯喉突刺' : isBlunt ? '重击砸落' : '凌厉斩击';
            const moveDesc = isPolearm
                ? '挺枪疾刺，凭借长柄优势在中近距离精准贯穿目标要害'
                : isBlunt
                    ? '蓄力沉重砸击，附带强力震荡与破甲钝伤'
                    : '挥动系统神兵发动高速劈砍，附带破甲撕裂';
            obj = {
                emoji: isPolearm ? '🔱' : isBlunt ? '🏏' : '🗡️',
                count: 1,
                quality,
                origin,
                weight: isPolearm ? 2.2 : 1.4,
                condition: 100,
                category: '武器弹药',
                slot,
                cumbersomeness: isPolearm ? 2.0 : 1.5,
                cumbersomeness_offset: 0,
                carry_bonus: 0,
                tags: [
                    '武器', '冷兵器',
                    ...(isPolearm ? ['长柄'] : []),
                    `攻击: ${atk}`,
                    '关联属性: S',
                    `伤害类型: ${dmgType}`,
                    `有效距离: ${effDist}`,
                    '噪音: 无声',
                ],
                effects: {
                    [moveName]: `[消耗: 攻击: 6体力] [单体(敌方)] [有效距离: ${effDist}] ${moveDesc}`,
                },
                detail: `【系统具现·${quality}】${item.desc}`,
            };
        } else {
            const isStorage = /储物|空间|背包/.test(item.name + item.desc);
            if (isStorage) {
                const cg = cardCarryGearProfile(origin);
                obj = {
                    emoji: '💍',
                    count: 1,
                    quality,
                    origin,
                    weight: 0.1,
                    condition: 100,
                    category: '护甲衣物',
                    slot,
                    cumbersomeness: cg.cumber,
                    cumbersomeness_offset: cg.offset,
                    carry_bonus: cg.carry,
                    tags: [
                        '防具',
                        '携行具',
                        `负重扩容: +${cg.carry}`,
                        `累赘抵消: ${cg.offset}`,
                        `累赘度: ${cg.cumber}`,
                    ],
                    effects: {
                        '系统防护': item.desc || '提供末世全方位防护或空间携行扩容。',
                    },
                    detail: `【系统具现·${quality}】${item.desc}`,
                };
            } else {
                const ap = cardArmorProfile(slot, item.rarity, origin, item.name, item.desc);
                const armorText = `${item.name} ${item.desc || ''}`;
                let coverTag = '';
                if (slot === '躯干' && /动力甲|动力装甲|全身甲|全身护甲|全身防化服|防化服|防护服|外骨骼战甲|机甲战衣|纳米战衣|连体战衣/.test(armorText)) {
                    const noHead = /无头盔|半身/.test(armorText);
                    coverTag = noHead ? '覆盖部位: 颈部/手部/腰胯/腿部/足部' : '覆盖部位: 头部/面部/颈部/手部/腰胯/腿部/足部';
                } else if (slot === '躯干' && /连体衣|连体服|作战服套装|重型防暴服/.test(armorText)) {
                    coverTag = '覆盖部位: 腰胯/腿部/手部';
                } else if (slot === '头部' && /全覆式头盔|封闭式头盔|防暴头盔|宇航头盔|面甲头盔/.test(armorText)) {
                    coverTag = '覆盖部位: 面部';
                }
                obj = {
                    emoji: '🛡️',
                    count: 1,
                    quality,
                    origin,
                    weight: 2.2,
                    condition: 100,
                    category: '护甲衣物',
                    slot,
                    cumbersomeness: ap.cumber,
                    cumbersomeness_offset: 0,
                    carry_bonus: 0,
                    tags: [
                        '防具',
                        ...(coverTag ? [coverTag] : []),
                        `防御: ${ap.def}`,
                        `累赘度: ${ap.cumber}`,
                        `防刺防咬: ${ap.biteProof}%`,
                        `感染阻断: ${ap.infectBlock}%`,
                    ],
                    effects: {
                        '系统防护': item.desc || '提供末世全方位防护或空间携行扩容。',
                    },
                    detail: `【系统具现·${quality}】${item.desc}`,
                };
            }
        }

        if (forceBag) {
            const existingBag = statData['物品'][item.name];
            if (existingBag && typeof existingBag === 'object' && existingBag.category === obj.category) {
                existingBag.count = (Number(existingBag.count) || 1) + qty;
            } else {
                obj.count = qty;
                statData['物品'][item.name] = obj;
            }
            return { ok: true, targetPath: `/物品/${item.name}`, message: `【${item.name}】×${qty} 已移入终端背包（/物品）！` };
        }

        if (slotEmpty) {
            statData['装备'][slot][item.name] = obj;
            return { ok: true, targetPath: `/装备/${slot}/${item.name}`, message: `【${item.name}】已直接穿戴至 MVU /装备/${slot}！` };
        }
        if (swapOccupiedEquip) {
            for (const oldKey of Object.keys(statData['装备'][slot])) {
                const oldObj = statData['装备'][slot][oldKey];
                if (oldObj) {
                    upsertBagItemEntry(statData, oldKey, oldObj);
                }
                delete statData['装备'][slot][oldKey];
            }
            statData['装备'][slot][item.name] = obj;
            return { ok: true, targetPath: `/装备/${slot}/${item.name}`, message: `【${item.name}】已穿戴至 /装备/${slot}（原槽位旧装备已退回终端背包）！` };
        }
        statData['物品'][item.name] = obj;
        return { ok: true, targetPath: `/物品/${item.name}`, message: `【${item.name}】已存入 MVU 背包（${slot}槽位已有装备）。` };
    }

    // 6. 主动/被动/异能技能书（如果直接同步道具本身）
    if (cat === '主动技能' || cat === '被动技能' || cat === '异能血统') {
        const skCat = cat === '被动技能' ? 'passive' : cat === '异能血统' ? 'ability' : 'active';
        return materializeSkillToMvu(statData, {
            name: item.name || item.effect?.skillName,
            category: skCat,
            rarity: item.rarity,
            level: 1,
            desc: item.desc,
            attrBonuses: item.attrBonuses || null,
            mvuSpec: item.mvuSpec || null,
        });
    }

    // 7. 基础补给 / 材料奇物 / 从者构装 -> 存入 /物品
    const isMed = /药|血|剂|针|恢复|治疗|稳定|露|丹/.test(item.name + item.desc);
    const isFood = /口粮|水|饼干|食物|罐头/.test(item.name + item.desc);
    const mvuCategory = cat === '材料奇物'
        ? '工具零件'
        : isMed
            ? '医疗药品'
            : isFood
                ? '食物与水'
                : '其他杂物';

    const existingItem = statData['物品'][item.name];
    if (existingItem && typeof existingItem === 'object' && existingItem.category === mvuCategory) {
        existingItem.count = (Number(existingItem.count) || 1) + qty;
        return { ok: true, targetPath: `/物品/${item.name}`, message: `【${item.name}】×${qty} 已合并存入 MVU 背包（现有 ${existingItem.count} 件）！` };
    }

    const resolvedDesc = resolveConsumableFallbackDesc(item.name, item.desc, item.rarity, mvuCategory);

    statData['物品'][item.name] = {
        emoji: isMed ? '💉' : isFood ? '🥫' : cat === '材料奇物' ? '⚙️' : '📦',
        count: qty,
        quality,
        origin,
        weight: 0.3,
        condition: 100,
        category: mvuCategory,
        slot: '',
        cumbersomeness: 0,
        cumbersomeness_offset: 0,
        carry_bonus: 0,
        tags: cat === '材料奇物'
            ? ['材料来源: 军用']
            : mvuCategory === '医疗药品'
                ? ['医疗', '治疗', '单体(友方)', '有效距离: 近距(1)']
                : mvuCategory === '食物与水'
                    ? ['消耗品', '自身', '有效距离: 贴身(0)']
                    : ['功能道具', '自身', '有效距离: 贴身(0)'],
        effects: cat === '材料奇物'
            ? { '材料说明': resolvedDesc }
            : mvuCategory === '医疗药品'
                ? { '战地使用': `[消耗: 动作: 1件] [单体(友方)] [有效距离: 近距(1)] ${resolvedDesc}` }
                : mvuCategory === '食物与水'
                    ? { '快速食用': `[消耗: 动作: 1份] [自身] [有效距离: 贴身(0)] ${resolvedDesc}` }
                    : { '快速使用': `[消耗: 动作: 1件] [自身] [有效距离: 贴身(0)] ${resolvedDesc}` },
        detail: `【系统具现·${quality}】${resolvedDesc}`,
    };
    return { ok: true, targetPath: `/物品/${item.name}`, message: `【${item.name}】已存入 MVU 背包（/物品）！` };
}

// ==================== 建筑投放信标展开至 MVU /建筑 ====================

export function deployBuildingBeaconToMvu(statData, sysState, itemId, { location = '' } = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const idx = Array.isArray(sysState?.inventory) ? sysState.inventory.findIndex((it) => it.id === itemId) : -1;
    if (idx === -1) return { ok: false, reason: '系统背包中不存在该建筑投放信标' };

    const item = sysState.inventory[idx];
    const bSpec = normalizeBuildingSpec(item.buildingSpec, item.name, item.desc);
    const deployLocation = String(location || statData['环境']?.location || '').trim() || '当前选定据点';
    const validType = MVU_VALID_SHELTER_TYPES.includes(bSpec.buildingType) ? bSpec.buildingType : '临时据点';

    statData['建筑'] = statData['建筑'] || {};
    let finalName = bSpec.buildingName;
    if (statData['建筑'][finalName]) {
        let seq = 2;
        while (statData['建筑'][`${bSpec.buildingName} (${seq})`]) seq++;
        finalName = `${bSpec.buildingName} (${seq})`;
    }

    statData['建筑'][finalName] = {
        type: validType,
        status: '完好',
        condition: 100,
        location: deployLocation,
        desc: `${bSpec.desc}（通过【${item.name}】于【${deployLocation}】空间展开）`,
        capacity: bSpec.capacity,
        power: bSpec.power,
        water: bSpec.water,
        storage: {},
        defense: bSpec.defense,
        facilities: bSpec.facilities,
    };

    item.count -= 1;
    if (item.count <= 0) {
        sysState.inventory.splice(idx, 1);
    }

    const msg = `已在【${deployLocation}】激活【${item.name}】，空间展开建筑【${finalName}】（${validType}，容量 ${bSpec.capacity} 人）并写入 MVU /建筑 栏！`;
    addLog(sysState, 'item', msg);
    pushPendingAction(sysState, `宿主在【${deployLocation}】激活建筑投放信标【${item.name}】，空间展开了【${finalName}】（${validType}，供能：${bSpec.power}，防御：${bSpec.defense}）`);
    return { ok: true, buildingName: finalName, location: deployLocation, message: msg };
}

// ==================== 建筑升级（庇护所 / 营地建筑属性升级 & 副API设施部署/替换） ====================

function bumpUpgradeTierText(currentText, fallbackBase, upgradeNote) {
    const raw = String(currentText || '').trim();
    const m = raw.match(/\[系统强化 Lv\.(\d+)\]/);
    const nextLv = m ? Number(m[1]) + 1 : 1;
    const cleaned = raw.replace(/\s*\[系统强化 Lv\.\d+\].*$/, '').trim();
    const base = (!cleaned || /^无稳定/.test(cleaned)) ? fallbackBase : cleaned;
    return `${base} [系统强化 Lv.${nextLv}：${upgradeNote}]`;
}

export function upgradeMvuShelterAttr(statData, sysState, shelterName, attrKey) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const spec = MVU_SHELTER_UPGRADE_SPECS[attrKey];
    if (!spec) return { ok: false, reason: `未知的庇护所升级项: ${attrKey}` };
    const sh = statData['建筑']?.[shelterName];
    if (!sh || typeof sh !== 'object') {
        return { ok: false, reason: `MVU /建筑 中未找到庇护所【${shelterName}】` };
    }
    if (attrKey === 'repair' && (Number(sh.condition) || 0) >= 100) {
        return { ok: false, reason: `【${shelterName}】当前完整度已达 100%，无需修缮` };
    }
    if (sysState.points < spec.cost) {
        return { ok: false, reason: `通用点不足（${spec.label}需 ${spec.cost} 点，当前 ${sysState.points}）` };
    }

    sysState.points -= spec.cost;
    sysState.totalPointsSpent = (Number(sysState.totalPointsSpent) || 0) + spec.cost;

    if (attrKey === 'capacity') {
        sh.capacity = (Number(sh.capacity) || 0) + 2;
    } else if (attrKey === 'repair') {
        sh.condition = 100;
        sh.status = '完好';
    } else if (attrKey === 'power') {
        sh.power = bumpUpgradeTierText(sh.power, '高能独立供电核心', '供电功率与储能冗余大幅提升');
    } else if (attrKey === 'water') {
        sh.water = bumpUpgradeTierText(sh.water, '闭环多级净水站', '日产净水量与滤毒精度提升');
    } else if (attrKey === 'defense') {
        sh.defense = bumpUpgradeTierText(sh.defense, '复合装甲墙与自动警戒哨', '抗冲击与周界防线全面加固');
    } else if (attrKey === 'facilities') {
        sh.facilities = bumpUpgradeTierText(sh.facilities, '模块化生活与工作台单元', '新增精密休整与后勤保障模块');
    }

    const msg = `消耗 ${spec.cost} 通用点，完成庇护所【${shelterName}】${spec.label}！`;
    addLog(sysState, 'system', msg);
    pushPendingAction(sysState, `宿主消耗 ${spec.cost} 通用点强化了庇护所【${shelterName}】的【${spec.label}】`);
    return { ok: true, cost: spec.cost, message: msg };
}

export function upgradeMvuCampBuilding(statData, sysState, buildingName, mode = 'level') {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const b = statData['营地']?.['建筑']?.[buildingName];
    if (!b || typeof b !== 'object') {
        return { ok: false, reason: `MVU /营地/建筑 中未找到设施【${buildingName}】` };
    }

    if (mode === 'repair') {
        const cost = 80;
        if ((Number(b.condition) || 0) >= 100) {
            return { ok: false, reason: `营地建筑【${buildingName}】完整度已达 100%，无需修缮` };
        }
        if (sysState.points < cost) {
            return { ok: false, reason: `通用点不足（修缮需 ${cost} 点，当前 ${sysState.points}）` };
        }
        sysState.points -= cost;
        sysState.totalPointsSpent = (Number(sysState.totalPointsSpent) || 0) + cost;
        b.condition = 100;
        b.status = '完好';
        const msg = `消耗 ${cost} 通用点，已将营地建筑【${buildingName}】全面修缮至 100% 完好！`;
        addLog(sysState, 'system', msg);
        pushPendingAction(sysState, `宿主消耗 ${cost} 通用点修缮了营地建筑【${buildingName}】`);
        return { ok: true, cost, message: msg };
    }

    const curLv = Math.max(1, Math.floor(Number(b['等级']) || 1));
    if (curLv >= 5) {
        return { ok: false, reason: `营地建筑【${buildingName}】已达最高等级 Lv.5` };
    }
    const cost = curLv * 150;
    if (sysState.points < cost) {
        return { ok: false, reason: `通用点不足（升至 Lv.${curLv + 1} 需 ${cost} 点，当前 ${sysState.points}）` };
    }

    sysState.points -= cost;
    sysState.totalPointsSpent = (Number(sysState.totalPointsSpent) || 0) + cost;
    const newLv = curLv + 1;
    b['等级'] = newLv;
    b['效果'] = bumpUpgradeTierText(b['效果'], `${b['类型'] || '核心'}功能强化`, `效能全面跃升至 Lv.${newLv}`);
    if (b['类型'] === '居住' && statData['营地']?.['经营']) {
        statData['营地']['经营']['床位'] = (Number(statData['营地']['经营']['床位']) || 0) + 4;
    }

    const msg = `消耗 ${cost} 通用点，营地建筑【${buildingName}】升级至 Lv.${newLv}！`;
    addLog(sysState, 'system', msg);
    pushPendingAction(sysState, `宿主消耗 ${cost} 通用点将营地建筑【${buildingName}】升级至 Lv.${newLv}`);
    return { ok: true, cost, newLevel: newLv, message: msg };
}

export function applyMvuBuildingFacility(statData, sysState, facilitySpec, { targetKind = 'shelter', targetName = '', mode = 'append' } = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    if (!facilitySpec || typeof facilitySpec !== 'object' || !facilitySpec.name) {
        return { ok: false, reason: '无效的建筑设施配置' };
    }
    const price = Math.max(10, Math.floor(Number(facilitySpec.price) || 100));
    if (sysState.points < price) {
        return { ok: false, reason: `通用点不足（部署需 ${price} 点，当前 ${sysState.points}）` };
    }

    if (targetKind === 'shelter') {
        const sh = statData['建筑']?.[targetName];
        if (!sh || typeof sh !== 'object') {
            return { ok: false, reason: `请先在 MVU /建筑 中拥有或选择目标庇护所` };
        }
        sysState.points -= price;
        sysState.totalPointsSpent = (Number(sysState.totalPointsSpent) || 0) + price;

        const field = ['power', 'water', 'defense', 'facilities'].includes(facilitySpec.slotField)
            ? facilitySpec.slotField
            : 'facilities';
        const entryText = `${facilitySpec.name}（${facilitySpec.effect || facilitySpec.desc || '系统部署设施'}）`;
        const curText = String(sh[field] || '').trim();
        if (mode === 'replace' || !curText || /^无稳定/.test(curText)) {
            sh[field] = entryText;
        } else {
            sh[field] = `${curText}；${entryText}`;
        }
        const capBonus = Math.max(0, Math.floor(Number(facilitySpec.capacityBonus) || 0));
        if (capBonus > 0) {
            sh.capacity = (Number(sh.capacity) || 0) + capBonus;
        }
        let syncedCampNote = '';
        if (statData['营地']?.['已建立'] && statData['营地']['名称'] === targetName) {
            statData['营地']['建筑'] = statData['营地']['建筑'] && typeof statData['营地']['建筑'] === 'object' ? statData['营地']['建筑'] : {};
            const campBuildings = statData['营地']['建筑'];
            const validType = MVU_CAMP_BUILDING_TYPES.includes(facilitySpec.campType)
                ? facilitySpec.campType
                : (field === 'defense' ? '防御' : (field === 'power' || field === 'water' ? '生产' : '其他'));
            let campBldName = String(facilitySpec.name).trim();
            if (campBuildings[campBldName]) {
                let seq = 2;
                while (campBuildings[`${campBldName} (${seq})`]) seq++;
                campBldName = `${campBldName} (${seq})`;
            }
            campBuildings[campBldName] = {
                类型: validType,
                等级: clamp(Math.floor(Number(facilitySpec.level) || 1), 1, 5),
                效果: String(facilitySpec.effect || facilitySpec.desc || '系统部署营地设施').trim(),
                condition: 100,
                status: '完好',
                desc: String(facilitySpec.desc || facilitySpec.effect || '').trim(),
            };
            if (validType === '居住' && capBonus > 0 && statData['营地']['经营']) {
                statData['营地']['经营']['床位'] = (Number(statData['营地']['经营']['床位']) || 0) + capBonus;
            }
            syncedCampNote = `（已同步建入 /营地/建筑）`;
        }
        const actionVerb = mode === 'replace' ? '替换' : '加装部署';
        const msg = `消耗 ${price} 通用点，已为庇护所【${targetName}】${actionVerb}设施【${facilitySpec.name}】${syncedCampNote}！`;
        addLog(sysState, 'system', msg);
        pushPendingAction(sysState, `宿主消耗 ${price} 通用点为庇护所【${targetName}】${actionVerb}了【${facilitySpec.name}】（${facilitySpec.effect || facilitySpec.desc}）${syncedCampNote}`);
        return { ok: true, cost: price, message: msg };
    }

    // targetKind === 'camp'
    statData['营地'] = statData['营地'] && typeof statData['营地'] === 'object' ? statData['营地'] : {};
    statData['营地']['建筑'] = statData['营地']['建筑'] && typeof statData['营地']['建筑'] === 'object' ? statData['营地']['建筑'] : {};
    const campBuildings = statData['营地']['建筑'];

    if (mode === 'replace' && targetName && campBuildings[targetName]) {
        delete campBuildings[targetName];
    }

    sysState.points -= price;
    sysState.totalPointsSpent = (Number(sysState.totalPointsSpent) || 0) + price;

    const validType = MVU_CAMP_BUILDING_TYPES.includes(facilitySpec.campType) ? facilitySpec.campType : '其他';
    let finalName = String(facilitySpec.name).trim();
    if (campBuildings[finalName]) {
        let seq = 2;
        while (campBuildings[`${finalName} (${seq})`]) seq++;
        finalName = `${finalName} (${seq})`;
    }
    campBuildings[finalName] = {
        类型: validType,
        等级: clamp(Math.floor(Number(facilitySpec.level) || 1), 1, 5),
        效果: String(facilitySpec.effect || facilitySpec.desc || '系统部署营地设施').trim(),
        condition: 100,
        status: '完好',
        desc: String(facilitySpec.desc || facilitySpec.effect || '').trim(),
    };
    const capBonus = Math.max(0, Math.floor(Number(facilitySpec.capacityBonus) || 0));
    if (validType === '居住' && capBonus > 0 && statData['营地']['经营']) {
        statData['营地']['经营']['床位'] = (Number(statData['营地']['经营']['床位']) || 0) + capBonus;
    }

    const actionVerb = mode === 'replace' && targetName ? `替换【${targetName}】为` : '部署';
    const msg = `消耗 ${price} 通用点，已在营地${actionVerb}设施【${finalName}】（${validType} Lv.${campBuildings[finalName]['等级']}）！`;
    addLog(sysState, 'system', msg);
    pushPendingAction(sysState, `宿主消耗 ${price} 通用点在营地${actionVerb}了【${finalName}】（${campBuildings[finalName]['效果']}）`);
    return { ok: true, cost: price, buildingName: finalName, message: msg };
}

// ==================== 系统背包转移至终端装备栏 / 背包栏 ====================

export function transferItemToMvu(statData, sysState, itemId, { target = 'auto', qty = null, deferDeduct = false } = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const idx = (sysState.inventory || []).findIndex((it) => it.id === itemId);
    if (idx === -1) return { ok: false, reason: '系统背包中不存在该物品' };
    const item = sysState.inventory[idx];
    const moveQty = qty == null ? Math.max(1, Number(item.count) || 1) : clamp(Math.floor(Number(qty) || 1), 1, item.count || 1);

    const equipCats = ['武器防具', '装备配件', '义体改造', '载具机甲', '制造图纸', '主动技能', '被动技能', '异能血统'];
    const resolvedTarget = target === 'auto'
        ? (equipCats.includes(item.category) ? 'equip' : 'bag')
        : target;

    const res = materializeItemToMvu(statData, item, {
        qty: moveQty,
        forceBag: resolvedTarget === 'bag',
        swapOccupiedEquip: resolvedTarget === 'equip',
    });
    if (!res.ok) return res;

    const msg = `已将系统背包的【${item.name}】×${moveQty} 转移至终端（${res.targetPath}）！`;
    const commitDeduct = () => {
        const curIdx = (sysState.inventory || []).findIndex((it) => it.id === itemId);
        if (curIdx === -1) return;
        const curItem = sysState.inventory[curIdx];
        curItem.count = (Number(curItem.count) || 1) - moveQty;
        if (curItem.count <= 0) {
            sysState.inventory.splice(curIdx, 1);
        }
        addLog(sysState, 'item', msg);
        pushPendingAction(sysState, `宿主将系统造物【${item.name}】×${moveQty} 转移到了随身终端装备/背包中`);
    };

    if (!deferDeduct) {
        commitDeduct();
    }
    return { ok: true, targetPath: res.targetPath, movedQty: moveQty, message: msg, commitDeduct };
}

export function transferAllBagItemsToMvu(statData, sysState, { deferDeduct = false } = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const list = [...(sysState.inventory || [])];
    if (list.length === 0) return { ok: false, reason: '系统背包当前为空' };

    const deductors = [];
    for (const item of list) {
        if (['制造图纸', '主动技能', '被动技能', '异能血统', '载具机甲', '义体改造'].includes(item.category)) continue;
        const r = transferItemToMvu(statData, sysState, item.id, { target: 'bag', deferDeduct: true });
        if (r.ok && r.commitDeduct) deductors.push(r.commitDeduct);
    }
    if (deductors.length === 0) {
        return { ok: false, reason: '没有可直接移入终端背包的物资或装备（载具/义体/图纸/技能书请单独部署或研读）' };
    }
    const commitDeduct = () => {
        for (const fn of deductors) fn();
    };
    if (!deferDeduct) {
        commitDeduct();
    }
    return {
        ok: true,
        movedCount: deductors.length,
        message: `已将 ${deductors.length} 项系统背包物品一键转移至末世生存终端背包！`,
        commitDeduct,
    };
}

// ==================== 扩展异能：质形重构（分解异能）联动 ====================

export function getMatterReconstructMoveSpec(tier = 1) {
    const t = Math.max(1, Math.floor(Number(tier) || 1));
    const power = Math.max(20, 18 + t * 8);
    const stamina = Math.max(4, 9 - Math.min(5, t));
    const dist = t >= 4 ? '近距(3)' : t >= 2 ? '近距(2)' : '贴身(1)';
    const speedMult = Number((1 + (t - 1) * 0.5).toFixed(1));
    const staMult = Number(Math.max(0.4, 1 - (t - 1) * 0.15).toFixed(2));
    return {
        tier: t,
        power,
        stamina,
        cost: `动作: ${stamina}体力`,
        dist,
        speedMult,
        staMult,
        effectText: `[消耗: 动作: ${stamina}体力] [单体(敌方)] [有效距离: ${dist}] 威力${power} · 以质形重构原子解构力场撕裂目标护甲、门锁或死物屏障，战后可直接回收概念材料`,
    };
}

export function awakenMatterReconstructMove(statData, sysState) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const mrEnabled = Boolean(statData['扩展内容']?.['质形重构'] || statData['金手指']?.['已觉醒'] || statData['亚空间'] || statData['图谱库']);
    if (!mrEnabled) return { ok: false, reason: '当前存档未启用【质形重构】扩展异能' };

    statData['技能'] = statData['技能'] || {};
    const moveName = '质形重构·瞬息解构';
    if (statData['技能'][moveName] || statData['技能']['质形重构']) {
        return { ok: false, reason: '【质形重构】战斗主动招式已存在' };
    }
    if (sysState.exp < MVU_TRAIT_AWAKEN_COST) {
        return { ok: false, reason: `通用经验值不足（需要 ${MVU_TRAIT_AWAKEN_COST}，当前 ${sysState.exp}）` };
    }

    const mrKey = '[扩展异能]质形重构';
    const tier = Math.max(1, Math.floor(Number(sysState?.mvuTraitTiers?.[mrKey]) || 1));
    const mvSpec = getMatterReconstructMoveSpec(tier);
    sysState.exp -= MVU_TRAIT_AWAKEN_COST;

    statData['技能'][moveName] = {
        level: tier,
        category: '战术招式',
        type: '主动',
        cost: mvSpec.cost,
        tags: [
            '关联属性: I',
            '单体(敌方)',
            `有效距离: ${mvSpec.dist}`,
            '核心功能: 伤害',
            `威力: ${mvSpec.power}`,
            `攻击: ${mvSpec.power}`,
            `衍生自:${mrKey}`,
        ],
        effects: {
            [moveName]: mvSpec.effectText,
        },
        desc: '【扩展异能·战技化】将自身独有的质形重构分解异能压缩为贴身瞬息解构冲击，可在《末日战斗行动选择器》直接释放。',
    };

    const msg = `消耗 ${MVU_TRAIT_AWAKEN_COST} 通用经验，【质形重构】已具现为主动战斗招式【${moveName}】（威力 ${mvSpec.power}）！`;
    addLog(sysState, 'skill', msg);
    pushPendingAction(sysState, `宿主将【质形重构】异能编纂为主动战技【${moveName}】`);
    return { ok: true, moveName, cost: MVU_TRAIT_AWAKEN_COST, message: msg };
}

export function upgradeMatterReconstruct(statData, sysState) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const mrEnabled = Boolean(statData['扩展内容']?.['质形重构'] || statData['金手指']?.['已觉醒'] || statData['亚空间'] || statData['图谱库']);
    if (!mrEnabled) return { ok: false, reason: '当前存档未启用【质形重构】扩展异能' };

    const mrKey = '[扩展异能]质形重构';
    sysState.mvuTraitTiers = sysState.mvuTraitTiers && typeof sysState.mvuTraitTiers === 'object' ? sysState.mvuTraitTiers : {};
    const curTier = Math.max(1, Math.floor(Number(sysState.mvuTraitTiers[mrKey]) || 1));

    const cost = getMvuTraitUpgradeCost(curTier);
    if (sysState.exp < cost) {
        return { ok: false, reason: `通用经验值不足（需要 ${cost}，当前 ${sysState.exp}）` };
    }

    sysState.exp -= cost;
    const newTier = curTier + 1;
    sysState.mvuTraitTiers[mrKey] = newTier;

    // 按阶位增量真实提升 SPECIAL 属性（已解除 10 点上限）
    statData.SPECIAL = statData.SPECIAL || {};
    const tierDeltaMap = {
        2: { I: 1 },
        3: { P: 1 },
        4: { I: 1 },
        5: { I: 1, P: 1 },
    };
    const gainedParts = [];
    for (const [k, delta] of Object.entries(tierDeltaMap[newTier] || (newTier % 2 === 0 ? { I: 1 } : { P: 1 }))) {
        const before = Number(statData.SPECIAL[k]) || 0;
        const after = Math.max(-10, before + delta);
        statData.SPECIAL[k] = after;
        if (after > before) gainedParts.push(`${k}+${after - before}(${after})`);
    }

    const mvSpec = getMatterReconstructMoveSpec(newTier);

    statData['特质'] = statData['特质'] || { 正面: [], 负面: [], 中性: [], 自定义: [], 自定义详情: {} };
    statData['特质']['自定义'] = Array.isArray(statData['特质']['自定义']) ? statData['特质']['自定义'] : [];
    statData['特质']['自定义详情'] = statData['特质']['自定义详情'] || {};
    if (!statData['特质']['自定义'].includes(mrKey)) {
        statData['特质']['自定义'].push(mrKey);
    }
    const attrMod = `I:${Math.min(6, newTier)},P:${Math.min(4, Math.ceil(newTier / 2))}`;
    statData['特质']['自定义详情'][mrKey] = {
        描述: `【系统进化·${newTier}阶】质形重构原子拆解速率、精细度与亚空间重构控制力跃升（炼制 ${mvSpec.speedMult}x 加速 / 体力×${mvSpec.staMult}，${attrMod}）。`,
        属性修正: attrMod,
        战斗常驻效果: `[系统进化·${newTier}阶] 质形重构分解/制造耗时 ${mvSpec.speedMult}x 加速、体力消耗×${mvSpec.staMult}，战时解构力场出力提升`,
    };

    const move = statData['技能']?.['质形重构·瞬息解构'];
    if (move) {
        move.level = newTier;
        move.cost = mvSpec.cost;
        let nextTags = Array.isArray(move.tags)
            ? move.tags.filter((t) => t && t !== '扩展异能' && t !== '质形重构' && t !== '衍生自:')
            : [];
        if (!nextTags.some((t) => String(t).startsWith('衍生自:'))) {
            nextTags.push(`衍生自:${mrKey}`);
        }
        nextTags = upsertTagPrefix(nextTags, '有效距离: ', mvSpec.dist);
        nextTags = upsertTagPrefix(nextTags, '威力: ', mvSpec.power);
        nextTags = upsertTagPrefix(nextTags, '攻击: ', mvSpec.power);
        move.tags = nextTags;
        move.effects = {
            ...(move.effects && typeof move.effects === 'object' ? move.effects : {}),
            '质形重构·瞬息解构': mvSpec.effectText,
        };
    }

    const spNote = gainedParts.length > 0 ? `SPECIAL ${gainedParts.join('、')}` : 'SPECIAL 已达上限';
    const msg = `消耗 ${cost} 通用经验，扩展异能【质形重构】进化至 ${newTier} 阶（${spNote}，炼制 ${mvSpec.speedMult}x 加速）！`;
    addLog(sysState, 'skill', msg);
    pushPendingAction(sysState, `宿主消耗 ${cost} 通用经验将【质形重构】异能进化至 ${newTier} 阶（${spNote}，炼制速度 ${mvSpec.speedMult}x）`);
    return { ok: true, newTier, attrMod, gainedParts, speedMult: mvSpec.speedMult, cost, message: msg };
}

// ==================== 反向联动：变量 AI 任务/成就进度双向同步 ====================

function isMvuProgressDone(progStr) {
    const s = String(progStr || '').trim();
    if (!s) return false;
    if (/已完成|已达成|100%|完成/i.test(s)) return true;
    const ratio = s.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (ratio && Number(ratio[2]) > 0) {
        return Number(ratio[1]) >= Number(ratio[2]);
    }
    return false;
}

export function syncQuestsAndAchievementsToMvu(statData, sysState) {
    if (!isJmzqStatData(statData)) return false;
    const bucket = statData['万界系统进度'] && typeof statData['万界系统进度'] === 'object'
        ? statData['万界系统进度']
        : {};
    const qMap = bucket['任务进度'] && typeof bucket['任务进度'] === 'object' ? { ...bucket['任务进度'] } : {};
    const aMap = bucket['成就进度'] && typeof bucket['成就进度'] === 'object' ? { ...bucket['成就进度'] } : {};

    const activeQuests = (sysState.quests || []).filter((q) => q.status === 'active');
    const activeNames = new Set(activeQuests.map((q) => q.name));
    for (const k of Object.keys(qMap)) {
        if (!activeNames.has(k)) delete qMap[k];
    }
    for (const q of activeQuests) {
        const prev = qMap[q.name] || {};
        qMap[q.name] = {
            类型: q.type,
            目标: q.desc,
            进度: prev['进度'] || q.progressText || '0/1',
            状态: prev['状态'] || '进行中',
            说明: prev['说明'] || q.progressNote || '',
        };
    }

    const pendingAch = (sysState.achievements || []).filter((a) => !a.unlocked && !a.autoRule);
    const pendingAchNames = new Set(pendingAch.map((a) => a.name));
    for (const k of Object.keys(aMap)) {
        if (!pendingAchNames.has(k)) delete aMap[k];
    }
    for (const a of pendingAch) {
        const prev = aMap[a.name] || {};
        aMap[a.name] = {
            条件: a.conditionText,
            进度: prev['进度'] || a.progressText || '0/1',
            已达成: Boolean(prev['已达成']),
            说明: prev['说明'] || a.progressNote || '',
        };
    }

    statData['万界系统进度'] = {
        任务进度: qMap,
        成就进度: aMap,
    };
    return true;
}

export function syncMvuCompletedTasks(statData, sysState) {
    if (!isJmzqStatData(statData)) return [];
    sysState.mvuSyncedTasks = Array.isArray(sysState.mvuSyncedTasks) ? sysState.mvuSyncedTasks : [];
    const tasks = Array.isArray(statData['任务队列']) ? statData['任务队列'] : [];
    const newlyRewarded = [];

    for (const t of tasks) {
        if (!t || t['状态'] !== '已完成') continue;
        const key = String(t['目标'] || '').trim();
        if (!key || sysState.mvuSyncedTasks.includes(key)) continue;

        sysState.mvuSyncedTasks.push(key);
        const expReward = 150;
        const ptReward = 120;
        sysState.exp += expReward;
        sysState.points += ptReward;
        const note = `完成《缄默之秋》营地/剧情任务【${key}】，联动奖励：通用经验 +${expReward}，通用点 +${ptReward}！`;
        addLog(sysState, 'quest', note);
        newlyRewarded.push({ target: key, exp: expReward, points: ptReward, text: note });
    }

    if (newlyRewarded.length > 0) {
        checkAutoAchievements(sysState);
    }
    return newlyRewarded;
}

export function syncMvuVariableProgress(statData, sysState) {
    if (!isJmzqStatData(statData)) return [];
    const notifications = [...syncMvuCompletedTasks(statData, sysState)];

    const bucket = statData['万界系统进度'];
    if (bucket && typeof bucket === 'object') {
        const qMap = bucket['任务进度'] || {};
        for (const [qName, entry] of Object.entries(qMap)) {
            if (!entry || typeof entry !== 'object') continue;
            const quest = (sysState.quests || []).find((q) => q.name === qName && q.status === 'active');
            if (!quest) continue;
            const prog = String(entry['进度'] ?? '').trim();
            const status = String(entry['状态'] ?? '').trim();
            const noteStr = String(entry['说明'] ?? '').trim();
            if (prog) quest.progressText = prog;
            if (noteStr) quest.progressNote = noteStr;

            if (status === '已完成' || isMvuProgressDone(prog)) {
                const res = applySystemTags(sysState, `[SYS:QUEST_DONE|名称=${qName}]`, `mvu_qdone_${qName}`);
                notifications.push(...res.notifications);
            } else if (status === '已失败' || status === '已取消') {
                const res = applySystemTags(sysState, `[SYS:QUEST_FAIL|名称=${qName}]`, `mvu_qfail_${qName}`);
                notifications.push(...res.notifications);
            }
        }

        const aMap = bucket['成就进度'] || {};
        for (const [aName, entry] of Object.entries(aMap)) {
            if (!entry || typeof entry !== 'object') continue;
            const ach = (sysState.achievements || []).find((a) => a.name === aName && !a.unlocked);
            if (!ach) continue;
            const prog = String(entry['进度'] ?? '').trim();
            const done = entry['已达成'] === true || String(entry['已达成']).toLowerCase() === 'true' || isMvuProgressDone(prog);
            const noteStr = String(entry['说明'] ?? '').trim();
            if (prog) ach.progressText = prog;
            if (noteStr) ach.progressNote = noteStr;

            if (done) {
                const res = applySystemTags(sysState, `[SYS:ACH_UNLOCK|名称=${aName}]`, `mvu_adone_${aName}`);
                notifications.push(...res.notifications);
            }
        }
    }

    syncQuestsAndAchievementsToMvu(statData, sysState);
    return notifications;
}

export function syncActiveTitleToMvu(statData, sysState) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const titleName = String(sysState?.equippedTitle || '初醒宿主').trim();
    const eff = getTitleEffect(titleName);
    statData['特质'] = statData['特质'] || { 正面: [], 负面: [], 中性: [], 自定义: [], 自定义详情: {} };
    const customList = Array.isArray(statData['特质']['自定义']) ? statData['特质']['自定义'] : [];
    const customDetails = statData['特质']['自定义详情'] && typeof statData['特质']['自定义详情'] === 'object'
        ? statData['特质']['自定义详情']
        : {};

    // 清除旧的 [系统称号]* 特质，避免切换称号时重复叠加
    statData['特质']['自定义'] = customList.filter((k) => !String(k).startsWith('[系统称号]'));
    for (const k of Object.keys(customDetails)) {
        if (String(k).startsWith('[系统称号]')) delete customDetails[k];
    }

    const traitKey = `[系统称号]${eff.title}`;
    statData['特质']['自定义'].push(traitKey);
    customDetails[traitKey] = {
        描述: `万界系统佩戴称号【${eff.title}】：${eff.summary}`,
        属性修正: eff.mvuMod || 'L:1',
        战斗常驻效果: eff.combatEffect || eff.summary,
    };
    statData['特质']['自定义详情'] = customDetails;
    return { ok: true, title: eff.title, traitKey, effect: eff };
}

/** 直接修改 MVU 宿主的 SPECIAL 七维与核心状态数值 */
export function editMvuHostStats(statData, sysState, patch = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };

    const changedSpecialKeys = [];
    if (patch.special && typeof patch.special === 'object') {
        statData.SPECIAL = statData.SPECIAL || {};
        for (const k of ['S', 'P', 'E', 'C', 'I', 'A', 'L']) {
            const v = Number(patch.special[k]);
            if (Number.isFinite(v) && v >= 0) {
                const nextV = Math.floor(v);
                if (nextV !== Number(statData.SPECIAL[k])) {
                    changedSpecialKeys.push(k);
                }
                statData.SPECIAL[k] = nextV;
            }
        }
    }
    if (changedSpecialKeys.length > 0) {
        syncCoreMaxBySpecial(statData, changedSpecialKeys);
    }

    if (patch.core && typeof patch.core === 'object') {
        statData['核心状态'] = statData['核心状态'] || {};
        const core = statData['核心状态'];
        const maxKeys = ['hp_max', 'stamina_max', 'sanity_max'];
        const curKeys = ['hp_current', 'stamina_current', 'sanity_current'];
        for (const mk of maxKeys) {
            const v = Number(patch.core[mk]);
            if (Number.isFinite(v)) core[mk] = Math.max(1, Math.floor(v));
        }
        for (const ck of curKeys) {
            const v = Number(patch.core[ck]);
            if (Number.isFinite(v)) core[ck] = Math.max(0, Math.floor(v));
        }
    }

    const msg = '已直接修改并保存 MVU 宿主属性/核心状态数值。';
    if (sysState) addLog(sysState, 'system', msg);
    return { ok: true, message: msg };
}

/** 直接修改 MVU 角色卡原生技能或已同步技能（支持改名） */
export function editMvuNativeSkill(statData, sysState, oldName, patch = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const skillsMap = statData['技能'];
    if (!skillsMap || typeof skillsMap !== 'object' || !skillsMap[oldName]) {
        return { ok: false, reason: `MVU /技能 中未找到【${oldName}】` };
    }

    const prevRaw = skillsMap[oldName];
    const existing = (prevRaw && typeof prevRaw === 'object')
        ? prevRaw
        : { level: Number(prevRaw) || 1, category: '生存专业', type: '被动', cost: '', tags: [], effects: {}, desc: '' };

    const newName = String(patch.name || oldName).trim() || oldName;
    const nextLevel = Math.max(1, Math.floor(Number(patch.level ?? existing.level) || 1));
    const nextCategory = ['战斗技能', '生存专业', '战术招式'].includes(patch.category)
        ? patch.category
        : (existing.category || '生存专业');
    const nextType = patch.type === '主动' ? '主动' : (patch.type === '被动' ? '被动' : (existing.type || '被动'));
    const nextCost = patch.cost !== undefined ? String(patch.cost).trim() : String(existing.cost || '').trim();
    const nextDesc = patch.desc !== undefined ? String(patch.desc).trim() : String(existing.desc || existing['描述'] || '').trim();
    const nextTags = Array.isArray(patch.tags) ? patch.tags.map((t) => String(t).trim()).filter(Boolean) : (Array.isArray(existing.tags) ? existing.tags : []);
    const nextEffects = patch.effects && typeof patch.effects === 'object' && !Array.isArray(patch.effects)
        ? patch.effects
        : (existing.effects && typeof existing.effects === 'object' ? existing.effects : {});

    const updated = {
        ...existing,
        level: nextLevel,
        category: nextCategory,
        type: nextType,
        cost: nextCost,
        desc: nextDesc,
        tags: nextTags,
        effects: nextEffects,
    };

    if (newName !== oldName) {
        delete skillsMap[oldName];
    }
    skillsMap[newName] = updated;

    const msg = newName !== oldName
        ? `已修改 MVU 技能【${oldName}】→【${newName}】（Lv.${nextLevel}）。`
        : `已修改并保存 MVU 技能【${newName}】（Lv.${nextLevel}）。`;
    if (sysState) addLog(sysState, 'system', msg);
    return { ok: true, name: newName, message: msg };
}

/** 直接修改 MVU 自定义异能/特质 */
export function editMvuCustomTrait(statData, sysState, traitKey, patch = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    statData['特质'] = statData['特质'] || { 正面: [], 负面: [], 中性: [], 自定义: [], 自定义详情: {} };
    statData['特质']['自定义详情'] = statData['特质']['自定义详情'] || {};
    const detail = (statData['特质']['自定义详情'][traitKey] && typeof statData['特质']['自定义详情'][traitKey] === 'object')
        ? statData['特质']['自定义详情'][traitKey]
        : {};

    if (patch.desc !== undefined) detail['描述'] = String(patch.desc).trim();
    if (patch.attrMod !== undefined) detail['属性修正'] = String(patch.attrMod).trim();
    if (patch.combatEffect !== undefined) detail['战斗常驻效果'] = String(patch.combatEffect).trim();
    statData['特质']['自定义详情'][traitKey] = detail;

    if (patch.tier != null && sysState) {
        sysState.mvuTraitTiers = sysState.mvuTraitTiers || {};
        sysState.mvuTraitTiers[traitKey] = Math.max(1, Math.floor(Number(patch.tier) || 1));
    }

    const msg = `已修改并保存 MVU 特质/异能【${traitKey}】。`;
    if (sysState) addLog(sysState, 'system', msg);
    return { ok: true, message: msg };
}

/** 直接修改 MVU 个人庇护所（/建筑，支持改名并同步 /营地/建筑） */
export function editMvuShelter(statData, sysState, oldName, patch = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const bldMap = statData['建筑'];
    const sh = bldMap?.[oldName];
    if (!sh || typeof sh !== 'object') {
        return { ok: false, reason: `MVU /建筑 中未找到庇护所【${oldName}】` };
    }

    const newName = String(patch.name || oldName).trim() || oldName;
    if (patch.type !== undefined) sh.type = String(patch.type).trim();
    if (patch.location !== undefined) sh.location = String(patch.location).trim();
    if (patch.capacity != null) sh.capacity = Math.max(0, Math.floor(Number(patch.capacity) || 0));
    if (patch.condition != null) sh.condition = clamp(Math.floor(Number(patch.condition) || 0), 0, 100);
    if (patch.status !== undefined) sh.status = String(patch.status).trim();
    if (patch.power !== undefined) sh.power = String(patch.power).trim();
    if (patch.water !== undefined) sh.water = String(patch.water).trim();
    if (patch.defense !== undefined) sh.defense = String(patch.defense).trim();
    if (patch.facilities !== undefined) sh.facilities = String(patch.facilities).trim();

    if (newName !== oldName) {
        delete bldMap[oldName];
        bldMap[newName] = sh;
    }

    const campBldMap = statData['营地']?.['建筑'];
    if (campBldMap && campBldMap[oldName] && typeof campBldMap[oldName] === 'object') {
        const cb = campBldMap[oldName];
        cb.condition = sh.condition;
        cb.status = sh.status;
        if (newName !== oldName) {
            delete campBldMap[oldName];
            campBldMap[newName] = cb;
        }
    }

    const msg = newName !== oldName
        ? `已修改庇护所【${oldName}】→【${newName}】。`
        : `已修改并保存庇护所【${newName}】参数。`;
    if (sysState) addLog(sysState, 'system', msg);
    return { ok: true, name: newName, message: msg };
}

/** 直接修改 MVU 营地建筑（/营地/建筑，支持改名） */
export function editMvuCampBuilding(statData, sysState, oldName, patch = {}) {
    if (!isJmzqStatData(statData)) return { ok: false, reason: '当前对话未检测到《缄默之秋3.5》MVU 数据' };
    const campBldMap = statData['营地']?.['建筑'];
    const b = campBldMap?.[oldName];
    if (!b || typeof b !== 'object') {
        return { ok: false, reason: `MVU /营地/建筑 中未找到设施【${oldName}】` };
    }

    const newName = String(patch.name || oldName).trim() || oldName;
    if (patch.type !== undefined) b['类型'] = String(patch.type).trim();
    if (patch.level != null) b['等级'] = Math.max(1, Math.floor(Number(patch.level) || 1));
    if (patch.condition != null) b.condition = clamp(Math.floor(Number(patch.condition) || 0), 0, 100);
    if (patch.status !== undefined) b.status = String(patch.status).trim();
    if (patch.effect !== undefined) b['效果'] = String(patch.effect).trim();
    if (patch.desc !== undefined) b['描述'] = String(patch.desc).trim();

    if (newName !== oldName) {
        delete campBldMap[oldName];
        campBldMap[newName] = b;
    }

    const msg = newName !== oldName
        ? `已修改营地建筑【${oldName}】→【${newName}】。`
        : `已修改并保存营地建筑【${newName}】参数。`;
    if (sysState) addLog(sysState, 'system', msg);
    return { ok: true, name: newName, message: msg };
}
