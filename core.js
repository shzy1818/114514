/**
 * 万界至高系统 - 纯前端核心数据与规则引擎 (ES2020+, 无外部依赖)
 * 同时供 SillyTavern 扩展 (index.js)、预览沙盒 (preview.html) 与 Node 单元测试使用。
 */

export const EXTENSION_KEY = 'st_webnovel_system';

export const RARITY_ORDER = ['普通', '精良', '稀有', '史诗', '传说', '神话'];

export const RARITY_META = {
    '普通': { code: 'N', color: '#9ca3af', mult: 1.0 },
    '精良': { code: 'R', color: '#34d399', mult: 1.3 },
    '稀有': { code: 'SR', color: '#38bdf8', mult: 1.7 },
    '史诗': { code: 'SSR', color: '#c084fc', mult: 2.3 },
    '传说': { code: 'UR', color: '#fbbf24', mult: 3.2 },
    '神话': { code: 'EX', color: '#fb7185', mult: 4.5 },
};

export const SKILL_CATEGORIES = {
    active: '主动技能',
    passive: '被动技能',
    ability: '异能/血统',
};

export const ITEM_CATEGORIES = [
    '基础补给',
    '弹药补给',
    '武器防具',
    '装备配件',
    '义体改造',
    '载具机甲',
    '建筑设施',
    '制造图纸',
    '材料奇物',
    '主动技能',
    '被动技能',
    '异能血统',
    '从者构装',
];

export const SHOP_CATEGORIES = ['全部', ...ITEM_CATEGORIES];

export const EQUIPPABLE_CATEGORIES = ['武器防具', '装备配件', '义体改造', '载具机甲', '从者构装'];

export const PRICE_FLOOR_BY_RARITY = {
    '普通': 30,
    '精良': 100,
    '稀有': 280,
    '史诗': 750,
    '传说': 2200,
    '神话': 6500,
};

export const ATTR_BUDGET_BY_RARITY = {
    '普通': 1,
    '精良': 3,
    '稀有': 6,
    '史诗': 11,
    '传说': 18,
    '神话': 30,
};

export const GACHA_THEMES = [
    {
        id: 'all',
        label: '诸天万界综合池',
        desc: '全分类随机出货（含武器、义体、载具、图纸、配件、技能与异能）',
        categories: ['基础补给', '武器防具', '装备配件', '义体改造', '载具机甲', '制造图纸', '材料奇物', '主动技能', '被动技能', '异能血统', '从者构装'],
    },
    {
        id: 'world',
        label: '当前世界专属池',
        desc: '完全贴合当前对话所在位面的风味与力量体系',
        categories: ['基础补给', '武器防具', '装备配件', '义体改造', '载具机甲', '制造图纸', '材料奇物', '主动技能', '被动技能', '异能血统', '从者构装'],
    },
    {
        id: 'tech',
        label: '科技军工·义体载具池',
        desc: '专注义体改造、载具机甲、制造图纸、枪械武器与战术配件',
        categories: ['义体改造', '载具机甲', '制造图纸', '武器防具', '装备配件', '材料奇物'],
    },
    {
        id: 'mystic',
        label: '超凡神秘·技能血统池',
        desc: '专注主动/被动技能、异能血统、奇物材料与召唤从者',
        categories: ['主动技能', '被动技能', '异能血统', '材料奇物', '从者构装', '武器防具'],
    },
];

export const BASE_ATTR_VALUE = 10;

export const DEFAULT_ATTRIBUTES = {
    str: { key: 'str', name: '力量', value: 10, desc: '物理攻击、爆发力与负重上限' },
    agi: { key: 'agi', name: '敏捷', value: 10, desc: '移动速度、神经反应与闪避能力' },
    vit: { key: 'vit', name: '体质', value: 10, desc: '生命力上限、物理防御与恢复速度' },
    spi: { key: 'spi', name: '精神', value: 10, desc: '精神力总量、技能/异能强度与灵魂抗性' },
    per: { key: 'per', name: '感知', value: 10, desc: '五感敏锐度、危机直觉与索敌洞察' },
    luk: { key: 'luk', name: '气运', value: 10, desc: '暴击概率、奇遇机缘与抽奖微调' },
};

export const DEFAULT_ACHIEVEMENTS = [
    {
        id: 'ach_first_kill',
        name: '初见血光',
        desc: '在系统绑定后完成首次杀敌，正式踏上强者之路。',
        conditionText: '累计击杀 ≥ 1',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'kills', target: 1 },
        rewards: { exp: 100, points: 100, attrPoints: 0, title: '初露锋芒', items: [] },
    },
    {
        id: 'ach_ten_kills',
        name: '十人斩',
        desc: '十名敌人倒在你的脚下，杀伐果断已成习惯。',
        conditionText: '累计击杀 ≥ 10',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'kills', target: 10 },
        rewards: { exp: 200, points: 150, attrPoints: 0, title: '', items: [] },
    },
    {
        id: 'ach_hundred_kills',
        name: '百人屠戮',
        desc: '尸山血海中走出的修罗，百战余生。',
        conditionText: '累计击杀 ≥ 100',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'kills', target: 100 },
        rewards: { exp: 1000, points: 600, attrPoints: 2, title: '百战修罗', items: [] },
    },
    {
        id: 'ach_lv5',
        name: '踏入觉醒',
        desc: '脱离凡俗桎梏，生命层次迎来首次跃迁。',
        conditionText: '角色等级 ≥ 5',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'level', target: 5 },
        rewards: { exp: 300, points: 200, attrPoints: 1, title: '', items: [] },
    },
    {
        id: 'ach_lv10',
        name: '超凡入圣',
        desc: '肉身与精神全面蜕变，已非普通凡人所能匹敌。',
        conditionText: '角色等级 ≥ 10',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'level', target: 10 },
        rewards: { exp: 800, points: 500, attrPoints: 2, title: '超凡行者', items: [] },
    },
    {
        id: 'ach_skill_lv5',
        name: '技近乎道',
        desc: '将一门技艺或异能锤炼至炉火纯青。',
        conditionText: '任意技能或异能达到 Lv.5',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'maxSkillLevel', target: 5 },
        rewards: { exp: 500, points: 300, attrPoints: 0, title: '', items: [] },
    },
    {
        id: 'ach_skill_lv10',
        name: '登峰造极',
        desc: '一招一式皆合大道，圆满无瑕。',
        conditionText: '任意技能或异能达到 Lv.10',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'maxSkillLevel', target: 10 },
        rewards: { exp: 1500, points: 1000, attrPoints: 2, title: '宗师之境', items: [] },
    },
    {
        id: 'ach_big_spender',
        name: '挥金如土',
        desc: '通用点就是用来花的，变强从不手软。',
        conditionText: '累计消耗通用点 ≥ 1000',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'pointsSpent', target: 1000 },
        rewards: { exp: 300, points: 200, attrPoints: 0, title: '', items: [] },
    },
    {
        id: 'ach_gambler',
        name: '命运赌徒',
        desc: '十次转动命运轮盘，向诸天万界祈求奇迹。',
        conditionText: '累计抽奖 ≥ 10 次',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'gachaCount', target: 10 },
        rewards: { exp: 200, points: 100, attrPoints: 0, title: '', items: [] },
    },
    {
        id: 'ach_lucky_king',
        name: '天选欧皇',
        desc: '在万千概率中抽出传说或神话级至宝，气运加身。',
        conditionText: '抽奖获得传说(UR)或神话(EX)奖励',
        unlocked: false,
        unlockedAt: null,
        autoRule: { type: 'gachaHighRarity', target: 1 },
        rewards: { exp: 500, points: 500, attrPoints: 1, title: '气运之子', items: [] },
    },
];

// 内置常驻仅保留 6 件最基础的生存与系统刚需品；其余全部交由「轮回检索终端 + 副API」实时生成
export const DEFAULT_SHOP_ITEMS = [
    {
        id: 'shop_hp_potion',
        name: '纳米止血恢复剂',
        category: '基础补给',
        type: '消耗品',
        rarity: '普通',
        price: 40,
        limit: 0,
        desc: '瞬间止血并快速愈合中轻度外伤，战地基础保命补给。',
        attrBonuses: {},
        effect: { kind: 'narrative', summary: '使用纳米止血恢复剂，伤势快速止血愈合' },
    },
    {
        id: 'shop_sp_potion',
        name: '高纯度精神稳定剂',
        category: '基础补给',
        type: '消耗品',
        rarity: '精良',
        price: 70,
        limit: 0,
        desc: '迅速恢复枯竭的精神力/灵力，驱散精神过载与义体赛博精神病前兆。',
        attrBonuses: {},
        effect: { kind: 'narrative', summary: '注射高纯度精神稳定剂，精神力迅速恢复清明' },
    },
    {
        id: 'shop_ration_pack',
        name: '高能浓缩战术补给包',
        category: '基础补给',
        type: '消耗品',
        rarity: '普通',
        price: 30,
        limit: 0,
        desc: '提供 72 小时高强度作战所需的全部热量、水分与电解质。',
        attrBonuses: {},
        effect: { kind: 'narrative', summary: '食用高能浓缩战术补给包，体力与精力瞬间充沛' },
    },
    {
        id: 'shop_exp_crystal',
        name: '初级经验结晶',
        category: '基础补给',
        type: '消耗品',
        rarity: '精良',
        price: 150,
        limit: 10,
        desc: '蕴含精纯天地感悟的能量结晶，使用后直接获得 200 通用经验值。',
        attrBonuses: {},
        effect: { kind: 'addExp', amount: 200 },
    },
    {
        id: 'shop_reset_dew',
        name: '洗点清心露',
        category: '基础补给',
        type: '消耗品',
        rarity: '稀有',
        price: 200,
        limit: 0,
        desc: '重塑肉身根基，将所有已分配的自由属性点（10点以上部分）无损退回。',
        attrBonuses: {},
        effect: { kind: 'resetAttr' },
    },
    {
        id: 'shop_potential_serum',
        name: '潜能基因突破针',
        category: '基础补给',
        type: '消耗品',
        rarity: '史诗',
        price: 500,
        limit: 5,
        desc: '突破基因锁的珍稀针剂，使用后永久获得 +1 自由属性点（限购5支）。',
        attrBonuses: {},
        effect: { kind: 'addAttrPoints', amount: 1 },
    },
];

// 极简兜底奖池（仅当副API个别槽位漏生成时补位使用；正常抽奖均由副API实时锻造）
export const GACHA_POOL = {
    '普通': [
        { name: '纳米止血恢复剂', category: '基础补给', type: '消耗品', rarity: '普通', desc: '基础止血愈伤药剂。', effect: { kind: 'narrative', summary: '使用纳米止血恢复剂恢复伤势' } },
        { name: '泛用机械维修组件', category: '装备配件', type: '配件', rarity: '普通', desc: '提升武器耐久与轻微手感的通用小配件。', attrBonuses: { per: 1 }, effect: { kind: 'equip', slot: '配件' } },
    ],
    '精良': [
        { name: '初级经验结晶', category: '基础补给', type: '消耗品', rarity: '精良', desc: '使用后获得 200 通用经验值。', effect: { kind: 'addExp', amount: 200 } },
        { name: '军用光学夜视义眼(I型)', category: '义体改造', type: '义体', rarity: '精良', desc: '赋予暗夜热成像与弹道辅助锁定。', attrBonuses: { per: 2, agi: 1 }, effect: { kind: 'equip', slot: '义体' } },
    ],
    '稀有': [
        { name: '全地形突击摩托制造图纸', category: '制造图纸', type: '图纸', rarity: '稀有', desc: '研读后可在制造台打造高速武装摩托。', blueprintSpec: { targetName: '全地形突击摩托', targetCategory: '载具机甲', craftCost: 140, attrBonuses: { agi: 4, vit: 2 } }, effect: { kind: 'learnBlueprint' } },
        { name: '高频粒子战刃', category: '武器防具', type: '装备', rarity: '稀有', desc: '附着高频震荡粒子的破甲战刃。', attrBonuses: { str: 3, agi: 2 }, effect: { kind: 'equip', slot: '武器防具' } },
    ],
    '史诗': [
        { name: '斯安威斯坦神经超频模块', category: '义体改造', type: '义体', rarity: '史诗', desc: '短暂开启子弹时间，极大幅度提升反应与神经速度。', attrBonuses: { agi: 6, per: 4 }, effect: { kind: 'equip', slot: '义体' } },
        { name: '超速再生基因血清', category: '被动技能', type: '被动技能书', rarity: '史诗', desc: '习得高强度自愈被动。', effect: { kind: 'learnSkill', skillName: '超速再生', skillCategory: 'passive', rarity: '史诗', desc: '战斗中持续高速自愈伤势。' } },
    ],
    '传说': [
        { name: '浮空单兵外骨骼机甲', category: '载具机甲', type: '载具', rarity: '传说', desc: '兼具低空飞行、微型导弹与力场护盾的传说级单兵武装平台。', attrBonuses: { str: 6, vit: 6, agi: 5 }, effect: { kind: 'equip', slot: '载具' } },
        { name: '空间折叠权能晶核', category: '异能血统', type: '异能觉醒物', rarity: '传说', desc: '执掌空间折叠法则。', effect: { kind: 'learnSkill', skillName: '空间折叠权能', skillCategory: 'ability', rarity: '传说', desc: '自由扭曲与折叠空间，无视常规防御。' } },
    ],
    '神话': [
        { name: '概念级·直死魔眼觉醒石', category: '异能血统', type: '异能觉醒物', rarity: '神话', desc: '窥见万物死线，一击必杀因果层面的存在。', effect: { kind: 'learnSkill', skillName: '直死魔眼', skillCategory: 'ability', rarity: '神话', desc: '视界显现万物死线，沿线斩击可抹杀概念。' } },
    ],
};

function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

export function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getRealmTitle(level) {
    if (level >= 50) return '六阶·神话';
    if (level >= 30) return '五阶·君王';
    if (level >= 20) return '四阶·统领';
    if (level >= 10) return '三阶·超凡';
    if (level >= 5) return '二阶·觉醒';
    return '一阶·凡躯';
}

export function createDefaultState(hostName = '宿主') {
    return {
        version: 1,
        enabled: true,
        hostName: hostName || '宿主',
        level: 1,
        exp: 0,
        points: 200,
        freeAttrPoints: 0,
        totalKills: 0,
        totalPointsSpent: 0,
        gachaCount: 0,
        gachaPitySSR: 0,
        gachaHighRarityHit: false,
        equippedTitle: '初醒宿主',
        titles: ['初醒宿主'],
        attributes: deepClone(DEFAULT_ATTRIBUTES),
        skills: [],
        quests: [],
        achievements: deepClone(DEFAULT_ACHIEVEMENTS),
        inventory: [],
        blueprints: [],
        customShopItems: [],
        supplyCatalog: [],
        shopPurchaseCounts: {},
        pendingActions: [],
        logs: [
            {
                id: uid('log'),
                time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
                kind: 'system',
                text: '【万界至高系统】已绑定宿主！初始赠送 200 通用点。杀敌可获通用经验值与通用点，祝宿主诸天无敌！',
            },
        ],
        processedSignatures: [],
        snapshots: {},
        mvuSyncedTasks: [],
        mvuTraitTiers: {},
        mvuMaxSkillLv: 0,
        purgedCurses: {},
    };
}

export function ensureState(raw, hostName = '宿主') {
    const base = createDefaultState(hostName);
    if (!raw || typeof raw !== 'object') return base;

    // 原地补全缺失字段并保持对象引用恒定，防止异步回调后写入已失效的旧引用
    for (const [k, defVal] of Object.entries(base)) {
        if (raw[k] === undefined) {
            raw[k] = defVal;
        }
    }
    if (!raw.attributes || typeof raw.attributes !== 'object') {
        raw.attributes = base.attributes;
    } else {
        for (const [ak, av] of Object.entries(base.attributes)) {
            if (!raw.attributes[ak]) raw.attributes[ak] = av;
        }
    }
    if (!Array.isArray(raw.skills)) raw.skills = [];
    if (!Array.isArray(raw.quests)) raw.quests = [];
    if (!Array.isArray(raw.achievements) || raw.achievements.length === 0) raw.achievements = base.achievements;
    if (!Array.isArray(raw.inventory)) raw.inventory = [];
    if (!Array.isArray(raw.blueprints)) raw.blueprints = [];
    if (!Array.isArray(raw.customShopItems)) raw.customShopItems = [];
    if (!Array.isArray(raw.supplyCatalog)) raw.supplyCatalog = [];
    if (!raw.shopPurchaseCounts || typeof raw.shopPurchaseCounts !== 'object') raw.shopPurchaseCounts = {};
    if (!Array.isArray(raw.pendingActions)) raw.pendingActions = [];
    if (!Array.isArray(raw.logs)) raw.logs = base.logs;
    if (!Array.isArray(raw.processedSignatures)) raw.processedSignatures = [];
    if (!raw.snapshots || typeof raw.snapshots !== 'object') raw.snapshots = {};
    if (!Array.isArray(raw.mvuSyncedTasks)) raw.mvuSyncedTasks = [];
    if (!raw.mvuTraitTiers || typeof raw.mvuTraitTiers !== 'object') raw.mvuTraitTiers = {};
    raw.mvuMaxSkillLv = Number(raw.mvuMaxSkillLv) || 0;
    if (!raw.purgedCurses || typeof raw.purgedCurses !== 'object') raw.purgedCurses = {};
    if (!Array.isArray(raw.titles) || raw.titles.length === 0) raw.titles = base.titles;

    if (hostName && (!raw.hostName || raw.hostName === '宿主')) {
        raw.hostName = hostName;
    }
    return raw;
}

export function addLog(state, kind, text) {
    const entry = {
        id: uid('log'),
        time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
        kind,
        text,
    };
    state.logs.unshift(entry);
    if (state.logs.length > 80) {
        state.logs.length = 80;
    }
    return entry;
}

export function pushPendingAction(state, text) {
    if (!text) return;
    state.pendingActions.push(text);
    if (state.pendingActions.length > 20) {
        state.pendingActions.shift();
    }
}

export const TITLE_EFFECT_PRESETS = {
    初醒宿主: {
        expMult: 1.0,
        pointsMult: 1.0,
        shopDiscount: 0,
        skillDiscount: 0,
        mvuMod: 'L:1',
        summary: '突发危机意志(L)与先手+1',
        combatEffect: '系统初始绑定护盾：面对突发异变与精神压迫时，意志检定与先手反应 +1',
    },
    初露锋芒: {
        expMult: 1.10,
        pointsMult: 1.05,
        shopDiscount: 0,
        skillDiscount: 0,
        mvuMod: 'S:1,A:1',
        summary: '杀敌经验+10%、通用点+5% · 首回合命中+1',
        combatEffect: '首杀锐气：战斗首回合近战/远程命中检定 +1，力量与敏捷小幅跃升',
    },
    百战修罗: {
        expMult: 1.20,
        pointsMult: 1.15,
        shopDiscount: 0,
        skillDiscount: 0,
        mvuMod: 'S:2,E:1,L:1',
        summary: '杀敌经验+20%、通用点+15% · 全伤害+10%、命中+2，免疫低阶恐慌',
        combatEffect: '百战血煞：全武器伤害 +10%、攻击命中 +2，免疫低阶血腥场面的动摇/恐慌检定',
    },
    超凡行者: {
        expMult: 1.15,
        pointsMult: 1.05,
        shopDiscount: 0.05,
        skillDiscount: 0,
        mvuMod: 'A:1,E:1,I:1',
        summary: '杀敌经验+15%、商城95折 · 闪避机动+2',
        combatEffect: '超凡步态：战时闪避与位移检定 +2，高强度连续作战耐力消耗微幅下降',
    },
    宗师之境: {
        expMult: 1.10,
        pointsMult: 1.0,
        shopDiscount: 0,
        skillDiscount: 0.10,
        mvuMod: 'P:1,I:2',
        summary: '技能升级9折、杀敌经验+10% · 全技能检定+2，部位瞄准DC-2',
        combatEffect: '宗师洞察：全主动/被动技能检定 +2，弱点部位瞄准防御 DC -2',
    },
    气运之子: {
        expMult: 1.05,
        pointsMult: 1.20,
        shopDiscount: 0.10,
        skillDiscount: 0,
        mvuMod: 'P:2,L:1',
        summary: '杀敌通用点+20%、商城9折 · 暴击与稀有搜刮+2',
        combatEffect: '位面眷顾：暴击/险境豁免与废土高价值物资搜刮检定 +2',
    },
};

export function getTitleEffect(titleName) {
    const clean = String(titleName || '').trim();
    if (TITLE_EFFECT_PRESETS[clean]) {
        return { title: clean, ...TITLE_EFFECT_PRESETS[clean] };
    }
    if (!clean) {
        return { title: '初醒宿主', ...TITLE_EFFECT_PRESETS['初醒宿主'] };
    }
    if (/医|救|圣|护|疗/.test(clean)) {
        return {
            title: clean,
            expMult: 1.10,
            pointsMult: 1.05,
            shopDiscount: 0.05,
            skillDiscount: 0,
            mvuMod: 'I:1,E:1',
            summary: '杀敌经验+10%、商城95折 · 医疗急救效率+20%',
            combatEffect: `专属称号【${clean}】：战地急救与止血治疗效果额外提升 20%，抗压检定 +1`,
        };
    }
    if (/影|刺|潜|夜|猎|幽/.test(clean)) {
        return {
            title: clean,
            expMult: 1.12,
            pointsMult: 1.08,
            shopDiscount: 0,
            skillDiscount: 0.05,
            mvuMod: 'A:2,P:1',
            summary: '杀敌经验+12%、通用点+8%、技能升级95折 · 潜行偷袭+2',
            combatEffect: `专属称号【${clean}】：潜行隐蔽与先手偷袭命中检定 +2，弱点暴击伤害小幅提升`,
        };
    }
    if (/商|富|财|金|豪/.test(clean)) {
        return {
            title: clean,
            expMult: 1.05,
            pointsMult: 1.15,
            shopDiscount: 0.10,
            skillDiscount: 0,
            mvuMod: 'C:2,P:1',
            summary: '杀敌通用点+15%、商城9折 · 议价与搜刮+2',
            combatEffect: `专属称号【${clean}】：交易议价与高价值物资搜刮检定 +2`,
        };
    }
    return {
        title: clean,
        expMult: 1.12,
        pointsMult: 1.10,
        shopDiscount: 0,
        skillDiscount: 0.05,
        mvuMod: 'S:1,P:1,L:1',
        summary: '杀敌经验+12%、通用点+10%、技能升级95折 · 实战全检定+1',
        combatEffect: `专属称号【${clean}】：战斗命中、洞察与意志豁免检定 +1`,
    };
}

export function addTitle(state, title) {
    const clean = String(title || '').trim();
    if (!clean) return false;
    if (!state.titles.includes(clean)) {
        state.titles.push(clean);
        return true;
    }
    return false;
}

// ==================== 等级与属性 ====================

export function getLevelUpCost(level) {
    const lv = Math.max(1, Number(level) || 1);
    return Math.round((100 * Math.pow(1.25, lv - 1)) / 10) * 10;
}

export function levelUpCharacter(state) {
    const cost = getLevelUpCost(state.level);
    if (state.exp < cost) {
        return { ok: false, reason: `通用经验值不足（需要 ${cost}，当前 ${state.exp}）` };
    }
    state.exp -= cost;
    state.level += 1;
    state.freeAttrPoints += 1;
    const realm = getRealmTitle(state.level);
    const msg = `消耗 ${cost} 通用经验值，角色提升至 Lv.${state.level}（${realm}），获得 1 点自由属性点！`;
    addLog(state, 'levelup', msg);
    pushPendingAction(state, `宿主升级至 Lv.${state.level}（${realm}），自由属性点 +1`);
    const unlocked = checkAutoAchievements(state);
    return { ok: true, cost, newLevel: state.level, realm, message: msg, unlockedAchievements: unlocked };
}

export function allocateAttribute(state, attrKey, amount = 1) {
    const attr = state.attributes[attrKey];
    if (!attr) return { ok: false, reason: '无效的属性项' };
    const count = Math.max(1, Math.floor(Number(amount) || 1));
    if (state.freeAttrPoints < count) {
        return { ok: false, reason: `自由属性点不足（需要 ${count}，当前 ${state.freeAttrPoints}）` };
    }
    state.freeAttrPoints -= count;
    attr.value += count;
    const msg = `【${attr.name}】+${count}（当前 ${attr.value}），消耗 ${count} 自由属性点。`;
    addLog(state, 'attr', msg);
    pushPendingAction(state, `宿主将自由属性点投入【${attr.name}】+${count}（当前 ${attr.value}）`);
    return { ok: true, attrKey, newValue: attr.value, message: msg };
}

export function resetAttributes(state) {
    let refunded = 0;
    for (const key of Object.keys(state.attributes)) {
        const attr = state.attributes[key];
        if (attr.value > BASE_ATTR_VALUE) {
            refunded += attr.value - BASE_ATTR_VALUE;
            attr.value = BASE_ATTR_VALUE;
        }
    }
    state.freeAttrPoints += refunded;
    const msg = `洗点成功！共返还 ${refunded} 点自由属性点。`;
    addLog(state, 'attr', msg);
    pushPendingAction(state, `宿主使用洗点功能重置了全部基础属性，返还 ${refunded} 点自由属性点`);
    return { ok: true, refunded, message: msg };
}

// ==================== 技能 / 被动 / 异能 ====================

export function getSkillUpgradeCost(skill, state = null) {
    if (!skill) return Infinity;
    const lv = Math.max(1, Math.floor(Number(skill.level) || 1));
    const meta = RARITY_META[skill.rarity] || RARITY_META['普通'];
    const base = Math.round((80 * lv * meta.mult) / 10) * 10;
    if (!state) return base;
    const disc = getTitleEffect(state.equippedTitle).skillDiscount || 0;
    return disc > 0 ? Math.max(10, Math.round(base * (1 - disc))) : base;
}

export function upgradeSkill(state, skillId) {
    const skill = state.skills.find((s) => s.id === skillId);
    if (!skill) return { ok: false, reason: '未找到该技能/异能' };
    const cost = getSkillUpgradeCost(skill, state);
    if (state.exp < cost) {
        return { ok: false, reason: `通用经验值不足（需要 ${cost}，当前 ${state.exp}）` };
    }
    state.exp -= cost;
    skill.level = Math.max(1, Math.floor(Number(skill.level) || 1)) + 1;
    const catName = SKILL_CATEGORIES[skill.category] || '技能';
    const msg = `消耗 ${cost} 通用经验值，【${catName}：${skill.name}】提升至 Lv.${skill.level}！`;
    addLog(state, 'skill', msg);
    pushPendingAction(state, `宿主消耗 ${cost} 通用经验值将【${catName}：${skill.name}】提升至 Lv.${skill.level}`);
    const unlocked = checkAutoAchievements(state);
    return { ok: true, cost, skill, message: msg, unlockedAchievements: unlocked };
}

export function normalizeSkillCategory(rawCat) {
    const s = String(rawCat || '').trim().toLowerCase();
    if (s === 'passive' || s.includes('被动')) return 'passive';
    if (s === 'ability' || s.includes('异能') || s.includes('血统') || s.includes('天赋')) return 'ability';
    return 'active';
}

export function normalizeRarity(rawRarity) {
    const s = String(rawRarity || '').trim().toUpperCase();
    const map = {
        N: '普通', '普通': '普通',
        R: '精良', '精良': '精良',
        SR: '稀有', '稀有': '稀有',
        SSR: '史诗', '史诗': '史诗',
        UR: '传说', '传说': '传说',
        EX: '神话', '神话': '神话',
    };
    return map[s] || (RARITY_META[rawRarity] ? rawRarity : '普通');
}

export function learnOrUpgradeSkill(state, { name, category = 'active', rarity = '普通', desc = '', mvuSpec = null, attrBonuses = null }) {
    const cleanName = String(name || '').replace(/^【.*?】/, '').trim();
    if (!cleanName) return { ok: false, reason: '技能名称不能为空' };
    const normCat = normalizeSkillCategory(category);
    const normRarity = normalizeRarity(rarity);
    const existing = state.skills.find((s) => s.name === cleanName);

    if (existing) {
        existing.level = Math.max(1, Math.floor(Number(existing.level) || 1)) + 1;
        if (attrBonuses && typeof attrBonuses === 'object' && Object.keys(attrBonuses).length > 0) {
            existing.attrBonuses = deepClone(attrBonuses);
        }
        const msg = `重复领悟/吸收【${cleanName}】，技能等级直接提升至 Lv.${existing.level}！`;
        addLog(state, 'skill', msg);
        pushPendingAction(state, `宿主【${cleanName}】提升至 Lv.${existing.level}`);
        const unlocked = checkAutoAchievements(state);
        return { ok: true, mode: 'upgraded', skill: existing, message: msg, unlockedAchievements: unlocked };
    }

    const newSkill = {
        id: uid('sk'),
        name: cleanName,
        category: normCat,
        rarity: normRarity,
        level: 1,
        desc: desc || `${SKILL_CATEGORIES[normCat]}，随等级提升威力显著增强。`,
        attrBonuses: (attrBonuses && typeof attrBonuses === 'object') ? deepClone(attrBonuses) : {},
        mvuSpec: normalizeMvuSpec(mvuSpec),
    };
    state.skills.push(newSkill);
    const msg = `习得全新${SKILL_CATEGORIES[normCat]}【${cleanName}】（${normRarity} Lv.1）！`;
    addLog(state, 'skill', msg);
    pushPendingAction(state, `宿主习得新${SKILL_CATEGORIES[normCat]}【${cleanName}】(${normRarity} Lv.1)`);
    const unlocked = checkAutoAchievements(state);
    return { ok: true, mode: 'learned', skill: newSkill, message: msg, unlockedAchievements: unlocked };
}

// ==================== 分类归一化、属性预算与物价校准 ====================

export function normalizeCategory(rawCat) {
    const s = String(rawCat || '').trim();
    if (ITEM_CATEGORIES.includes(s)) return s;
    if (s.includes('义体') || s.includes('植入') || s.includes('赛博') || s.includes('芯片')) return '义体改造';
    if (s.includes('载具') || s.includes('机甲') || s.includes('摩托') || s.includes('战机') || s.includes('飞船')) return '载具机甲';
    if (s.includes('图纸') || s.includes('蓝图') || s.includes('配方') || s.includes('设计图')) return '制造图纸';
    if (s.includes('配件') || s.includes('挂件') || s.includes('模组') || s.includes('瞄具') || s.includes('弹匣')) return '装备配件';
    if (s.includes('材料') || s.includes('奇物') || s.includes('晶核') || s.includes('矿石') || s.includes('素材')) return '材料奇物';
    if (s.includes('从者') || s.includes('构装') || s.includes('傀儡') || s.includes('宠物') || s.includes('无人机') || s.includes('召唤')) return '从者构装';
    if (s.includes('建筑') || s.includes('据点') || s.includes('庇护所') || s.includes('哨所') || s.includes('堡垒') || s.includes('地堡') || s.includes('工坊') || s.includes('信标')) return '建筑设施';
    if (s.includes('被动')) return '被动技能';
    if (s.includes('主动') || s.includes('战技') || s.includes('功法') || s.includes('秘籍')) return '主动技能';
    if (s.includes('异能') || s.includes('血统') || s.includes('天赋') || s.includes('神格')) return '异能血统';
    if (s.includes('武器') || s.includes('防具') || s.includes('装备') || s.includes('护甲') || s.includes('枪') || s.includes('刀') || s.includes('剑')) return '武器防具';
    if (s.includes('补给') || s.includes('消耗') || s.includes('药剂') || s.includes('丹药') || s.includes('弹药')) return '基础补给';
    return '基础补给';
}

export function normalizeAttrBonuses(rawBonuses, rarity = '普通') {
    const out = {};
    if (!rawBonuses || typeof rawBonuses !== 'object') return out;
    const keyMap = {
        str: 'str', '力量': 'str',
        agi: 'agi', '敏捷': 'agi',
        vit: 'vit', '体质': 'vit',
        spi: 'spi', '精神': 'spi',
        per: 'per', '感知': 'per',
        luk: 'luk', '气运': 'luk',
    };
    const budget = ATTR_BUDGET_BY_RARITY[rarity] || 3;
    let remaining = budget;
    for (const [k, v] of Object.entries(rawBonuses)) {
        const mapped = keyMap[String(k).trim().toLowerCase()] || keyMap[String(k).trim()];
        const num = Math.floor(Number(v) || 0);
        if (mapped && num > 0 && remaining > 0) {
            const clamped = Math.min(num, remaining);
            out[mapped] = (out[mapped] || 0) + clamped;
            remaining -= clamped;
        }
    }
    return out;
}

export function getEquipActionLabels(item) {
    const cat = normalizeCategory(item?.category || item?.type || '');
    if (cat === '义体改造') return { on: '植入义体', off: '卸载义体', pastOn: '植入了义体', pastOff: '卸载了义体' };
    if (cat === '装备配件') return { on: '挂载配件', off: '拆下配件', pastOn: '挂载了配件', pastOff: '拆下了配件' };
    if (cat === '载具机甲') return { on: '部署出战', off: '收回机库', pastOn: '部署了载具/机甲', pastOff: '收回了载具/机甲' };
    if (cat === '从者构装') return { on: '激活出战', off: '待机收回', pastOn: '激活了从者/构装体', pastOff: '收回了从者/构装体' };
    if (cat === '武器防具' || item?.type === '装备' || item?.effect?.kind === 'equip') {
        return { on: '穿戴装备', off: '卸下装备', pastOn: '装备了', pastOff: '卸下了' };
    }
    if (cat === '制造图纸' || item?.effect?.kind === 'learnBlueprint') {
        return { on: '研读掌握图纸', off: '研读掌握图纸' };
    }
    if (cat === '主动技能' || cat === '被动技能' || cat === '异能血统' || item?.effect?.kind === 'learnSkill') {
        return { on: '学习 / 觉醒', off: '学习 / 觉醒' };
    }
    return { on: '使用', off: '使用' };
}

export function getEffectiveAttributes(state) {
    const result = {};
    for (const [key, attr] of Object.entries(state.attributes || {})) {
        result[key] = { ...attr, base: attr.value, bonus: 0, total: attr.value };
    }
    for (const item of state.inventory || []) {
        if (!item.equipped || !item.attrBonuses) continue;
        for (const [k, v] of Object.entries(item.attrBonuses)) {
            if (result[k] && Number(v) > 0) {
                result[k].bonus += Number(v);
                result[k].total += Number(v);
            }
        }
    }
    for (const sk of state.skills || []) {
        if (!sk?.attrBonuses || typeof sk.attrBonuses !== 'object') continue;
        for (const [k, v] of Object.entries(sk.attrBonuses)) {
            if (result[k] && Number(v) > 0) {
                result[k].bonus += Number(v);
                result[k].total += Number(v);
            }
        }
    }
    return result;
}

export function normalizeMvuSpec(rawSpec) {
    if (!rawSpec || typeof rawSpec !== 'object' || Array.isArray(rawSpec)) return null;
    const out = {};
    if (typeof rawSpec.category === 'string' && rawSpec.category.trim()) out.category = rawSpec.category.trim();
    if (typeof rawSpec.slot === 'string') out.slot = rawSpec.slot.trim();
    if (Number.isFinite(Number(rawSpec.weight)) && Number(rawSpec.weight) > 0) out.weight = Number(rawSpec.weight);
    if (typeof rawSpec.emoji === 'string' && rawSpec.emoji.trim()) out.emoji = rawSpec.emoji.trim();
    if (Array.isArray(rawSpec.tags)) out.tags = rawSpec.tags.map((t) => String(t || '').trim()).filter(Boolean);
    if (rawSpec.effects && typeof rawSpec.effects === 'object' && !Array.isArray(rawSpec.effects)) {
        out.effects = deepClone(rawSpec.effects);
    }
    if (typeof rawSpec.ammo_caliber === 'string' && rawSpec.ammo_caliber.trim()) {
        out.ammo_caliber = rawSpec.ammo_caliber.trim();
    }
    if (Number.isFinite(Number(rawSpec.ammo_max)) && Number(rawSpec.ammo_max) > 0) {
        out.ammo_max = Math.max(1, Math.floor(Number(rawSpec.ammo_max)));
    }
    if (typeof rawSpec.cost === 'string') out.cost = rawSpec.cost.trim();
    if (typeof rawSpec.skillCategory === 'string' && rawSpec.skillCategory.trim()) {
        out.skillCategory = rawSpec.skillCategory.trim();
    }
    if (typeof rawSpec.skillType === 'string' && rawSpec.skillType.trim()) {
        out.skillType = rawSpec.skillType.trim();
    }
    if (Array.isArray(rawSpec.arcMaterials)) {
        const mats = rawSpec.arcMaterials
            .map((m) => ({
                材料: String(m?.['材料'] || m?.name || '').trim(),
                KG: Number(m?.KG ?? m?.kg) || 0,
            }))
            .filter((m) => m.材料 && m.KG > 0);
        if (mats.length > 0) out.arcMaterials = mats;
    }
    return Object.keys(out).length > 0 ? out : null;
}

export function deriveBlueprintTargetDesc(targetName, desc, mvuSpec, targetDesc) {
    const td = String(targetDesc || '').trim();
    if (td) return td;
    const d = String(desc || '').trim();
    const looksLikeBlueprint = /图纸|蓝图|设计图|图样|草图|公差|标注|装配图|工艺图|配方/.test(d);
    if (d && !looksLikeBlueprint) return d;
    const eff = mvuSpec && mvuSpec.effects && typeof mvuSpec.effects === 'object' ? Object.values(mvuSpec.effects) : [];
    const effText = eff.map((v) => String(v || '').replace(/\[[^\]]*\]/g, '').trim()).filter(Boolean).join('；');
    if (effText) return `${targetName}：${effText}`;
    return `${targetName}：依照系统图纸精确制造的成品。`;
}

export function normalizeBuildingSpec(rawSpec, fallbackName = '', fallbackDesc = '') {
    const raw = rawSpec && typeof rawSpec === 'object' ? rawSpec : {};
    const baseName = String(raw.buildingName || raw.name || fallbackName || '未命名建筑')
        .replace(/^【?投放信标】?\s*/g, '')
        .replace(/(?:投放)?信标$/g, '')
        .trim() || '未命名建筑';
    return {
        buildingName: baseName,
        buildingType: String(raw.buildingType || raw.type || '临时据点').trim(),
        capacity: Math.max(0, Math.floor(Number(raw.capacity) || 4)),
        power: String(raw.power || '自带独立微核/太阳能供能').trim(),
        water: String(raw.water || '内置循环净水系统').trim(),
        defense: String(raw.defense || '加固装甲外墙与警戒传感器').trim(),
        facilities: String(raw.facilities || '基础休整、工作台与物资仓储单元').trim(),
        siteRequirement: String(raw.siteRequirement || '需在相对开阔且地基稳固的户外或大型室内空间展开').trim(),
        desc: String(raw.desc || fallbackDesc || '由空间投放信标展开的模块化建筑设施。').trim(),
    };
}

function toBuildingBeaconSpec(itemSpec) {
    const spec = normalizeBuildingSpec(itemSpec.buildingSpec, itemSpec.name, itemSpec.desc);
    const rawName = String(itemSpec.name || spec.buildingName).trim();
    const beaconName = rawName.startsWith('【投放信标】') || rawName.endsWith('信标')
        ? rawName
        : `【投放信标】${spec.buildingName}`;
    return {
        ...itemSpec,
        name: beaconName,
        category: '建筑设施',
        type: '投放信标',
        buildingSpec: spec,
        desc: `空间折叠建筑信标（可展开【${spec.buildingName}】 · ${spec.buildingType} · 容量${spec.capacity}人）。选址要求：${spec.siteRequirement}`,
        effect: { kind: 'deployBuilding', buildingName: spec.buildingName },
    };
}

export function normalizeGeneratedItem(raw, { enforcePriceFloor = true, lockRarity = null, lockCategory = null } = {}) {
    const rarity = lockRarity ? normalizeRarity(lockRarity) : normalizeRarity(raw?.rarity || '精良');
    const category = lockCategory ? normalizeCategory(lockCategory) : normalizeCategory(raw?.category || raw?.type || '武器防具');
    const name = String(raw?.name || '未知轮回造物').trim();
    const desc = String(raw?.desc || '诸天轮回终端收录的造物。').trim();

    // 物价地板校准，防止副 API 小模型给出白菜价神装
    let floor = PRICE_FLOOR_BY_RARITY[rarity] || 100;
    if (category === '制造图纸') floor = Math.round(floor * 0.4);
    else if (category === '装备配件' || category === '基础补给' || category === '材料奇物') floor = Math.round(floor * 0.35);

    let price = Math.max(10, Math.round(Number(raw?.price) || floor));
    if (enforcePriceFloor && price < floor) {
        price = floor;
    }

    const limit = Math.max(0, Math.floor(Number(raw?.limit) || 0));
    const attrBonuses = (EQUIPPABLE_CATEGORIES.includes(category) || category === '异能血统')
        ? normalizeAttrBonuses(raw?.attrBonuses || raw?.bonuses, rarity)
        : {};

    let type = '特殊道具';
    let effect = { kind: 'narrative', summary: `使用了【${name}】` };
    let blueprintSpec = null;

    if (category === '武器防具') {
        type = '装备';
        effect = { kind: 'equip', slot: '武器防具' };
    } else if (category === '装备配件') {
        type = '配件';
        effect = { kind: 'equip', slot: '配件' };
    } else if (category === '义体改造') {
        type = '义体';
        effect = { kind: 'equip', slot: '义体' };
    } else if (category === '载具机甲') {
        type = '载具';
        effect = { kind: 'equip', slot: '载具' };
    } else if (category === '从者构装') {
        type = '构装体';
        effect = { kind: 'equip', slot: '构装' };
    } else if (category === '主动技能') {
        type = '主动技能书';
        effect = { kind: 'learnSkill', skillName: name, skillCategory: 'active', rarity, desc };
    } else if (category === '被动技能') {
        type = '被动技能书';
        effect = { kind: 'learnSkill', skillName: name, skillCategory: 'passive', rarity, desc };
    } else if (category === '异能血统') {
        type = '异能觉醒物';
        effect = { kind: 'learnSkill', skillName: name, skillCategory: 'ability', rarity, desc };
    } else if (category === '制造图纸') {
        type = '图纸';
        const targetName = String(raw?.targetName || name.replace(/(制造)?(图纸|蓝图|设计图|配方)$/g, '').trim() || `${name}·成品`);
        const targetCategory = normalizeCategory(raw?.targetCategory || '武器防具');
        const targetFloor = PRICE_FLOOR_BY_RARITY[rarity] || 100;
        const craftCost = Math.max(30, Math.round(Number(raw?.craftCost) || targetFloor * 0.45));
        const targetBonuses = EQUIPPABLE_CATEGORIES.includes(targetCategory)
            ? normalizeAttrBonuses(raw?.attrBonuses || raw?.bonuses, rarity)
            : {};
        blueprintSpec = {
            targetName,
            targetCategory: EQUIPPABLE_CATEGORIES.includes(targetCategory) ? targetCategory : '武器防具',
            craftCost,
            attrBonuses: targetBonuses,
            targetDesc: deriveBlueprintTargetDesc(targetName, desc, raw?.mvuSpec, raw?.targetDesc),
        };
        effect = { kind: 'learnBlueprint' };
    } else if (category === '材料奇物') {
        type = '材料奇物';
        effect = { kind: 'narrative', summary: `激发奇物/材料【${name}】的能量，亦可留作图纸制造折价材料` };
    } else if (category === '建筑设施') {
        type = '投放信标';
        const bSpec = normalizeBuildingSpec(raw?.buildingSpec, name, desc);
        effect = { kind: 'deployBuilding', buildingName: bSpec.buildingName };
    } else {
        type = '消耗品';
        const expAmt = Math.max(0, Number(raw?.exp) || 0);
        const attrAmt = Math.max(0, Number(raw?.attrPoints) || 0);
        if (attrAmt > 0) effect = { kind: 'addAttrPoints', amount: attrAmt };
        else if (expAmt > 0) effect = { kind: 'addExp', amount: expAmt };
    }

    return {
        id: raw?.id || uid('cshop'),
        name,
        category,
        type,
        rarity,
        price,
        limit,
        desc,
        pinned: Boolean(raw?.pinned),
        attrBonuses,
        blueprintSpec,
        buildingSpec: category === '建筑设施' || raw?.buildingSpec ? normalizeBuildingSpec(raw?.buildingSpec, name, desc) : null,
        mvuSpec: normalizeMvuSpec(raw?.mvuSpec),
        effect: raw?.effect && typeof raw.effect === 'object' ? raw.effect : effect,
    };
}

// ==================== 背包、图纸制造与道具 ====================

export function addInventoryItem(state, itemSpec, count = 1) {
    const qty = Math.max(1, Math.floor(Number(count) || 1));
    const rawName = String(itemSpec.name || '').trim();
    if (!rawName) return null;

    const category = normalizeCategory(itemSpec.category || itemSpec.type || '基础补给');
    const finalSpec = category === '建筑设施' ? toBuildingBeaconSpec(itemSpec) : itemSpec;
    const cleanName = String(finalSpec.name || rawName).trim();
    const isEquippable = EQUIPPABLE_CATEGORIES.includes(category) || finalSpec.type === '装备' || finalSpec.effect?.kind === 'equip';

    const existing = state.inventory.find(
        (it) => it.name === cleanName && !it.equipped && !isEquippable,
    );
    if (existing) {
        existing.count += qty;
        if (!existing.mvuSpec && finalSpec.mvuSpec) {
            existing.mvuSpec = normalizeMvuSpec(finalSpec.mvuSpec);
        }
        if (!existing.buildingSpec && finalSpec.buildingSpec) {
            existing.buildingSpec = deepClone(finalSpec.buildingSpec);
        }
        return existing;
    }

    const newItem = {
        id: uid('item'),
        name: cleanName,
        category,
        type: finalSpec.type || category,
        rarity: normalizeRarity(finalSpec.rarity || '普通'),
        count: qty,
        equipped: false,
        desc: finalSpec.desc || '系统收录的特殊物品。',
        attrBonuses: finalSpec.attrBonuses ? deepClone(finalSpec.attrBonuses) : {},
        blueprintSpec: finalSpec.blueprintSpec ? deepClone(finalSpec.blueprintSpec) : null,
        buildingSpec: finalSpec.buildingSpec ? deepClone(finalSpec.buildingSpec) : null,
        mvuSpec: normalizeMvuSpec(finalSpec.mvuSpec),
        ...(finalSpec.targetName ? { targetName: String(finalSpec.targetName).trim() } : {}),
        ...(finalSpec.targetCategory ? { targetCategory: String(finalSpec.targetCategory).trim() } : {}),
        ...(finalSpec.targetDesc ? { targetDesc: String(finalSpec.targetDesc).trim() } : {}),
        ...(finalSpec.craftCost ? { craftCost: Number(finalSpec.craftCost) || 0 } : {}),
        ...(finalSpec.price ? { price: Number(finalSpec.price) || 0 } : {}),
        effect: finalSpec.effect ? deepClone(finalSpec.effect) : { kind: 'narrative', summary: `使用了【${cleanName}】` },
    };
    state.inventory.push(newItem);
    return newItem;
}

export function useInventoryItem(state, itemId, { location = '' } = {}) {
    const idx = state.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return { ok: false, reason: '背包中不存在该物品' };
    const item = state.inventory[idx];
    const labels = getEquipActionLabels(item);

    if (EQUIPPABLE_CATEGORIES.includes(item.category) || item.type === '装备' || item.effect?.kind === 'equip') {
        item.equipped = !item.equipped;
        const actionText = item.equipped ? labels.pastOn : labels.pastOff;
        const msg = `已${item.equipped ? labels.on : labels.off}【${item.name}】。`;
        addLog(state, 'item', msg);
        pushPendingAction(state, `宿主${actionText || (item.equipped ? '装备了' : '卸下了')}【${item.name}】`);
        return { ok: true, item, message: msg };
    }

    const eff = item.effect || { kind: 'narrative' };
    let msg = '';
    if (eff.kind === 'learnBlueprint' || item.category === '制造图纸') {
        const spec = item.blueprintSpec || {
            targetName: item.name.replace(/(制造)?(图纸|蓝图|设计图|配方)$/g, '').trim() || `${item.name}·成品`,
            targetCategory: '武器防具',
            craftCost: Math.round((PRICE_FLOOR_BY_RARITY[item.rarity] || 100) * 0.45),
            attrBonuses: item.attrBonuses || {},
        };
        if (state.blueprints.some((b) => b.name === item.name || b.targetName === spec.targetName)) {
            return { ok: false, reason: `你已掌握【${spec.targetName}】的制造图纸，无需重复研读。` };
        }
        state.blueprints.unshift({
            id: uid('bp'),
            name: item.name,
            targetName: spec.targetName,
            targetCategory: spec.targetCategory,
            rarity: item.rarity,
            craftCost: spec.craftCost,
            desc: item.desc,
            attrBonuses: deepClone(spec.attrBonuses || {}),
            mvuSpec: item.mvuSpec ? deepClone(item.mvuSpec) : null,
            targetDesc: deriveBlueprintTargetDesc(spec.targetName, item.desc, item.mvuSpec, spec.targetDesc),
        });
        msg = `研读【${item.name}】成功！已解锁【${spec.targetName}】制造配方（可在制造台打造）。`;
        pushPendingAction(state, `宿主研读图纸掌握了【${spec.targetName}】的制造工艺`);
    } else if (eff.kind === 'addExp') {
        const amt = Number(eff.amount) || 100;
        state.exp += amt;
        msg = `使用【${item.name}】，获得 ${amt} 通用经验值！`;
        pushPendingAction(state, `宿主使用了【${item.name}】，经验激增`);
    } else if (eff.kind === 'addPoints') {
        const amt = Number(eff.amount) || 50;
        state.points += amt;
        msg = `使用【${item.name}】，获得 ${amt} 通用点！`;
    } else if (eff.kind === 'addAttrPoints') {
        const amt = Number(eff.amount) || 1;
        state.freeAttrPoints += amt;
        msg = `使用【${item.name}】，永久获得 ${amt} 点自由属性点！`;
        pushPendingAction(state, `宿主使用了【${item.name}】，自由属性点 +${amt}`);
    } else if (eff.kind === 'resetAttr') {
        const res = resetAttributes(state);
        msg = res.message;
    } else if (eff.kind === 'learnSkill') {
        const resolvedCat = item.category === '被动技能' || String(item.type || '').includes('被动')
            ? 'passive'
            : (item.category === '异能血统' || String(item.type || '').includes('异能')
                ? 'ability'
                : (eff.skillCategory || 'active'));
        const res = learnOrUpgradeSkill(state, {
            name: item.name || eff.skillName,
            category: resolvedCat,
            rarity: item.rarity || eff.rarity,
            desc: item.desc || eff.desc,
            attrBonuses: item.attrBonuses || null,
            mvuSpec: item.mvuSpec || null,
        });
        msg = res.message;
    } else if (eff.kind === 'deployBuilding' || item.category === '建筑设施') {
        const bSpec = normalizeBuildingSpec(item.buildingSpec, item.name, item.desc);
        const deployLoc = String(location || '').trim() || '当前选定地点';
        msg = `已在【${deployLoc}】激活【${item.name}】，空间展开建筑【${bSpec.buildingName}】（${bSpec.buildingType}）！`;
        pushPendingAction(state, `宿主在【${deployLoc}】使用【${item.name}】，空间展开了【${bSpec.buildingName}】（${bSpec.buildingType}，可容纳${bSpec.capacity}人）`);
    } else {
        msg = eff.summary || `使用了【${item.name}】！`;
        pushPendingAction(state, eff.summary || `宿主使用了系统道具【${item.name}】`);
    }

    item.count -= 1;
    if (item.count <= 0) {
        state.inventory.splice(idx, 1);
    }
    if (eff.kind !== 'resetAttr' && eff.kind !== 'learnSkill') {
        addLog(state, 'item', msg);
    }
    return { ok: true, message: msg };
}

export function getRecycleValue(item) {
    if (!item || typeof item !== 'object') return 10;
    const price = Number(item.price) || 0;
    if (price > 0) return Math.max(10, Math.round(price * 0.4));
    const base = PRICE_FLOOR_BY_RARITY[normalizeRarity(item.rarity || '普通')] || 30;
    const cat = String(item.category || '');
    if (['基础补给', '弹药补给', '装备配件', '材料奇物'].includes(cat)) {
        return Math.max(10, Math.round(base * 0.3));
    }
    if (cat === '制造图纸') {
        return Math.max(10, Math.round(base * 0.35));
    }
    return Math.max(10, Math.round(base * 0.4));
}

export function recycleInventoryItem(state, itemId, qty = 1) {
    const idx = state.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return { ok: false, reason: '背包中不存在该物品' };
    const item = state.inventory[idx];
    if (item.equipped) {
        return { ok: false, reason: '该物品当前已装备/激活，请先卸下后再回收' };
    }
    const curCount = Math.max(1, Math.floor(Number(item.count) || 1));
    const sellQty = Math.max(1, Math.min(curCount, Math.floor(Number(qty) || 1)));
    const unitVal = getRecycleValue(item);
    const totalGain = unitVal * sellQty;

    state.points += totalGain;
    item.count = curCount - sellQty;
    if (item.count <= 0) {
        state.inventory.splice(idx, 1);
    }

    const qtyNote = sellQty > 1 ? `×${sellQty}` : '';
    const msg = `已回收【${item.name}】${qtyNote}，返还 ${totalGain} 通用点！`;
    addLog(state, 'shop', msg);
    return { ok: true, itemName: item.name, qty: sellQty, pointsGained: totalGain, message: msg };
}

export function craftFromBlueprint(state, blueprintId, { useMaterial = false } = {}) {
    const bp = (state.blueprints || []).find((b) => b.id === blueprintId);
    if (!bp) return { ok: false, reason: '未找到该制造图纸' };

    let finalCost = Math.max(10, Number(bp.craftCost) || 100);
    let consumedMaterialName = '';
    if (useMaterial) {
        const matIdx = state.inventory.findIndex((it) => it.category === '材料奇物' && !it.equipped && it.count > 0);
        if (matIdx === -1) {
            return { ok: false, reason: '背包中没有可用的「材料奇物」进行折价制造' };
        }
        const mat = state.inventory[matIdx];
        consumedMaterialName = mat.name;
        finalCost = Math.max(10, Math.round(finalCost * 0.7));
        if (state.points < finalCost) {
            return { ok: false, reason: `通用点不足（折后需 ${finalCost} 点，当前 ${state.points}）` };
        }
        mat.count -= 1;
        if (mat.count <= 0) state.inventory.splice(matIdx, 1);
    } else if (state.points < finalCost) {
        return { ok: false, reason: `通用点不足（制造需 ${finalCost} 点，当前 ${state.points}）` };
    }

    state.points -= finalCost;
    state.totalPointsSpent += finalCost;

    const codexSpec = !bp.mvuSpec && globalThis.__WNS_BLUEPRINT_CODEX__?.[bp.targetName]
        ? globalThis.__WNS_BLUEPRINT_CODEX__[bp.targetName]
        : null;
    const resolvedSpec = bp.mvuSpec ? deepClone(bp.mvuSpec) : (codexSpec ? deepClone(codexSpec) : null);

    const forged = normalizeGeneratedItem(
        {
            name: bp.targetName,
            category: bp.targetCategory,
            rarity: bp.rarity,
            desc: `【图纸精造】${deriveBlueprintTargetDesc(bp.targetName, bp.desc, resolvedSpec, bp.targetDesc || codexSpec?.detail)}`,
            attrBonuses: bp.attrBonuses,
            mvuSpec: resolvedSpec,
        },
        { enforcePriceFloor: false },
    );
    addInventoryItem(state, forged, 1);
    registerSupplyFromSystemItem(state, forged);
    const matNote = consumedMaterialName ? `（消耗材料【${consumedMaterialName}】享7折）` : '';
    const msg = `花费 ${finalCost} 通用点${matNote}成功制造出【${forged.rarity}·${forged.name}】，已存入背包！`;
    addLog(state, 'shop', msg);
    pushPendingAction(state, `宿主利用图纸在制造台打造出了【${forged.name}】`);
    const unlocked = checkAutoAchievements(state);
    return { ok: true, item: forged, cost: finalCost, message: msg, unlockedAchievements: unlocked };
}

// ==================== 系统商城（基础补给 + 常驻弹药补给 + 轮回检索生成） ====================

export function buildAmmoSupplyItem(caliber, { ammoMax = 0, sourceName = '' } = {}) {
    const cal = String(caliber || '').trim();
    if (!cal) return null;
    const isBattery = /电池|电芯|能源|核心|聚能|能量/.test(cal);
    const isArrow = /箭矢|弩箭/.test(cal);
    const isHeavy = /霰弹|12号|狙击|\.338|\.50|榴弹|火箭/.test(cal);
    const packQty = isBattery
        ? Math.min(40, Math.max(10, Math.floor(Number(ammoMax) || 20)))
        : isArrow
            ? 20
            : isHeavy
                ? 15
                : 30;
    const price = isBattery ? 40 : isArrow ? 20 : isHeavy ? 45 : 25;
    const emoji = isBattery ? '🔋' : isArrow ? '🏹' : '🧨';
    const weight = isBattery ? 0.08 : isArrow ? 0.05 : isHeavy ? 0.04 : 0.015;
    return {
        id: `sup_ammo_${cal}`,
        name: cal,
        category: '弹药补给',
        type: '弹药补给',
        rarity: '精良',
        price,
        limit: 0,
        packQty,
        permanentSupply: true,
        sourceItems: sourceName ? [sourceName] : [],
        desc: `系统常驻弹药补给包（每次采购 ×${packQty}），移入终端背包后可直接用于对应武器或哨戒塔装填。`,
        attrBonuses: {},
        mvuSpec: {
            category: '武器弹药',
            slot: '',
            weight,
            emoji,
            tags: ['弹药', `口径: ${cal}`],
            effects: {},
        },
        effect: { kind: 'narrative', summary: `补充了【${cal}】×${packQty}` },
    };
}

export function buildFuelSupplyItem(fuelType, { sourceName = '' } = {}) {
    const ft = String(fuelType || '').trim();
    const isElec = /电|脉冲|光|磁浮/.test(ft);
    const key = isElec ? '电力' : (ft || '汽油');
    const name = isElec ? '载具高能充能电芯' : `便携${key}桶(20L)`;
    const emoji = isElec ? '🔋' : '⛽';
    const price = isElec ? 30 : 25;
    const weight = isElec ? 1.5 : 4.0;
    const effects = isElec
        ? { '载具充能': '[消耗: 动作: 1组] 为电动/磁浮载具补充 +50% 电量' }
        : { '载具加油': `[消耗: 动作: 1桶] 为燃油载具补充 +50% ${key}` };
    return {
        id: `sup_fuel_${key}`,
        name,
        category: '弹药补给',
        type: '弹药补给',
        rarity: '精良',
        price,
        limit: 0,
        packQty: 1,
        permanentSupply: true,
        sourceItems: sourceName ? [sourceName] : [],
        desc: isElec
            ? '高密度载具专用充能电芯，移入终端背包后可随时为电动或磁浮载具补充 50% 电力。'
            : `密封抗震便携油桶（20L装${key}），移入终端背包后可随时为燃油载具补充 50% 燃料。`,
        attrBonuses: {},
        mvuSpec: {
            category: '工具零件',
            slot: '',
            weight,
            emoji,
            tags: ['载具补给', `燃料类型: ${key}`],
            effects,
        },
        effect: { kind: 'narrative', summary: `使用了【${name}】` },
    };
}

export function upsertSupplyCatalogItem(state, supplyItem) {
    if (!state || !supplyItem) return false;
    if (!Array.isArray(state.supplyCatalog)) state.supplyCatalog = [];
    const existing = state.supplyCatalog.find((s) => s.id === supplyItem.id || s.name === supplyItem.name);
    if (existing) {
        if (!Array.isArray(existing.sourceItems)) existing.sourceItems = [];
        let changed = false;
        for (const src of (supplyItem.sourceItems || [])) {
            if (src && !existing.sourceItems.includes(src)) {
                existing.sourceItems.push(src);
                changed = true;
            }
        }
        return changed;
    }
    state.supplyCatalog.push(supplyItem);
    return true;
}

export function registerSupplyFromSystemItem(state, item) {
    if (!state || !item || item.permanentSupply || item.category === '弹药补给') return false;
    let changed = false;
    const spec = item.mvuSpec && typeof item.mvuSpec === 'object' ? item.mvuSpec : null;
    let caliber = String(spec?.ammo_caliber || item.ammo_caliber || '').trim();
    if (!caliber && Array.isArray(spec?.tags)) {
        for (const t of spec.tags) {
            const m = String(t || '').match(/^口径\s*[:：]\s*(.+)$/);
            if (m) { caliber = m[1].trim(); break; }
        }
    }
    const itemName = item.blueprintSpec?.targetName || item.name || '';
    if (caliber) {
        const supply = buildAmmoSupplyItem(caliber, { ammoMax: spec?.ammo_max || item.ammo_max || 0, sourceName: itemName });
        if (upsertSupplyCatalogItem(state, supply)) changed = true;
    }
    if (item.category === '载具机甲' || item.blueprintSpec?.targetCategory === '载具机甲') {
        const ft = /电|脉冲|光|磁浮/.test(`${itemName} ${item.desc || ''}`) ? '电力' : '汽油';
        if (upsertSupplyCatalogItem(state, buildFuelSupplyItem(ft, { sourceName: itemName }))) changed = true;
    }
    return changed;
}

export function syncSupplyCatalogFromStateAndMvu(state, statData = null) {
    if (!state) return { changed: false, count: 0 };
    if (!Array.isArray(state.supplyCatalog)) state.supplyCatalog = [];
    let changed = false;

    for (const it of (state.inventory || [])) {
        if (registerSupplyFromSystemItem(state, it)) changed = true;
    }
    for (const bp of (state.blueprints || [])) {
        if (registerSupplyFromSystemItem(state, { ...bp, category: bp.targetCategory === '载具机甲' ? '载具机甲' : '制造图纸' })) changed = true;
    }

    if (statData && typeof statData === 'object') {
        const scanObj = (objName, obj) => {
            if (!obj || typeof obj !== 'object') return;
            const tags = Array.isArray(obj.tags) ? obj.tags : [];
            const isAmmoSelf = tags.includes('弹药');
            let cal = String(obj.ammo_caliber || '').trim();
            if (!cal) {
                for (const t of tags) {
                    const m = String(t || '').match(/^口径\s*[:：]\s*(.+)$/);
                    if (m) { cal = m[1].trim(); break; }
                }
            }
            if (!cal && isAmmoSelf) cal = String(objName || '').trim();
            if (cal) {
                const supply = buildAmmoSupplyItem(cal, {
                    ammoMax: obj.ammo_max || 0,
                    sourceName: isAmmoSelf ? '' : objName,
                });
                if (upsertSupplyCatalogItem(state, supply)) changed = true;
            }
        };

        for (const grp of Object.values(statData['装备'] || {})) {
            if (!grp || typeof grp !== 'object') continue;
            for (const [k, v] of Object.entries(grp)) scanObj(k, v);
        }
        for (const [k, v] of Object.entries(statData['物品'] || {})) {
            scanObj(k, v);
        }
        for (const [vName, vObj] of Object.entries(statData['载具'] || {})) {
            if (!vObj || typeof vObj !== 'object') continue;
            const ft = vObj.fuel_type || (/电|脉冲|光|磁浮/.test(`${vName} ${vObj.appearance || ''}`) ? '电力' : '汽油');
            if (upsertSupplyCatalogItem(state, buildFuelSupplyItem(ft, { sourceName: vName }))) changed = true;
        }
    }

    return { changed, count: state.supplyCatalog.length };
}

export function getAllShopItems(state) {
    const seen = new Set();
    const out = [];
    for (const item of [...(state.supplyCatalog || []), ...(state.customShopItems || []), ...DEFAULT_SHOP_ITEMS]) {
        if (!item || seen.has(item.name)) continue;
        seen.add(item.name);
        out.push(item);
    }
    return out;
}

export function togglePinShopItem(state, itemId) {
    const item = state.customShopItems.find((x) => x.id === itemId);
    if (!item) return false;
    item.pinned = !item.pinned;
    return item.pinned;
}

export function clearUnpinnedShopItems(state) {
    const before = state.customShopItems.length;
    state.customShopItems = state.customShopItems.filter((x) => x.pinned);
    return before - state.customShopItems.length;
}

export function addGeneratedShopItems(state, rawItems, { replaceUnpinned = true } = {}) {
    if (replaceUnpinned) {
        clearUnpinnedShopItems(state);
    }
    const added = [];
    for (const raw of rawItems || []) {
        const item = normalizeGeneratedItem(raw, { enforcePriceFloor: true });
        if (!state.customShopItems.some((s) => s.name === item.name)) {
            state.customShopItems.unshift(item);
            added.push(item);
        }
    }
    if (added.length > 0) {
        addLog(state, 'shop', `轮回检索终端已生成 ${added.length} 件商品：${added.map((i) => i.name).join('、')}`);
    }
    return added;
}

export function buyShopItem(state, itemId) {
    const allItems = getAllShopItems(state);
    const item = allItems.find((x) => x.id === itemId);
    if (!item) return { ok: false, reason: '商品不存在或已下架' };

    const boughtCount = state.shopPurchaseCounts[item.id] || 0;
    if (item.limit > 0 && boughtCount >= item.limit) {
        return { ok: false, reason: `【${item.name}】已达限购上限（${item.limit}）` };
    }
    const titleEff = getTitleEffect(state.equippedTitle);
    const finalPrice = titleEff.shopDiscount > 0
        ? Math.max(1, Math.round(item.price * (1 - titleEff.shopDiscount)))
        : item.price;
    if (state.points < finalPrice) {
        return { ok: false, reason: `通用点不足（需要 ${finalPrice}，当前 ${state.points}）` };
    }

    state.points -= finalPrice;
    state.totalPointsSpent += finalPrice;
    state.shopPurchaseCounts[item.id] = boughtCount + 1;

    const grantQty = Math.max(1, Number(item.packQty) || 1);
    addInventoryItem(state, item, grantQty);
    registerSupplyFromSystemItem(state, item);
    const qtyNote = grantQty > 1 ? `×${grantQty}` : '';
    const discNote = finalPrice < item.price ? `（称号【${titleEff.title}】${Math.round((1 - titleEff.shopDiscount) * 100) / 10}折，原价${item.price}）` : '';
    const msg = item.category === '建筑设施'
        ? `花费 ${finalPrice} 通用点${discNote}购买【${item.name}】，已以「投放信标」形态存入系统背包（请前往合适地点使用展开）！`
        : `花费 ${finalPrice} 通用点${discNote}购买【${item.name}】${qtyNote}，已存入系统背包！`;
    addLog(state, 'shop', msg);
    pushPendingAction(state, `宿主在系统商城购买了【${item.name}】（花费 ${finalPrice} 通用点）`);
    const unlocked = checkAutoAchievements(state);
    return { ok: true, item, price: finalPrice, message: msg, unlockedAchievements: unlocked };
}

// ==================== 幸运轮盘抽奖 ====================

function pickRarityWithPity(lukValue, pityCounter, forceMinSR = false) {
    // 50抽大保底：第50抽必出史诗及以上
    if (pityCounter >= 49) {
        const roll = Math.random();
        if (roll < 0.08) return '神话';
        if (roll < 0.28) return '传说';
        return '史诗';
    }

    const lukBonus = Math.max(0, (lukValue || 10) - 10) * 0.15;
    if (forceMinSR) {
        const r = Math.random() * 100;
        if (r < 2 + lukBonus * 0.2) return '神话';
        if (r < 12 + lukBonus * 0.5) return '传说';
        if (r < 42 + lukBonus) return '史诗';
        return '稀有';
    }

    const r = Math.random() * 100;
    const mythThreshold = 0.5 + lukBonus * 0.05;
    const legThreshold = mythThreshold + 2.5 + lukBonus * 0.15;
    const epicThreshold = legThreshold + 8.0 + lukBonus * 0.3;
    const rareThreshold = epicThreshold + 17.0;
    const uncommonThreshold = rareThreshold + 30.0;

    if (r < mythThreshold) return '神话';
    if (r < legThreshold) return '传说';
    if (r < epicThreshold) return '史诗';
    if (r < rareThreshold) return '稀有';
    if (r < uncommonThreshold) return '精良';
    return '普通';
}

/**
 * 第一阶段：不修改 state，仅校验余额并在前端公平概率/保底算出每个槽位的 (rarity, category)
 */
export function previewGachaRoll(state, count = 1, themeId = 'all') {
    const draws = count === 10 ? 10 : 1;
    const cost = draws === 10 ? 900 : 100;
    if (state.points < cost) {
        return { ok: false, reason: `通用点不足（${draws}连需要 ${cost} 点，当前 ${state.points}）` };
    }

    const theme = GACHA_THEMES.find((t) => t.id === themeId) || GACHA_THEMES[0];
    const effAttrs = getEffectiveAttributes(state);
    const lukValue = effAttrs.luk?.total || state.attributes.luk?.value || 10;

    let simPity = state.gachaPitySSR || 0;
    let hasSRPlus = false;
    let hitHighRarity = false;
    const slots = [];

    for (let i = 0; i < draws; i++) {
        const isLastOfTen = draws === 10 && i === draws - 1 && !hasSRPlus;
        const rarity = pickRarityWithPity(lukValue, simPity, isLastOfTen);
        const idxRank = RARITY_ORDER.indexOf(rarity);
        if (idxRank >= 2) hasSRPlus = true;
        if (idxRank >= 3) simPity = 0;
        else simPity += 1;
        if (idxRank >= 4) hitHighRarity = true;

        const category = theme.categories[Math.floor(Math.random() * theme.categories.length)];
        slots.push({ slot: i + 1, rarity, category });
    }

    return {
        ok: true,
        draws,
        cost,
        theme,
        slots,
        nextPitySSR: simPity,
        hitHighRarity,
    };
}

/**
 * 第二阶段：副 API 实时锻造成功返回后，才正式扣点、入包、更新保底并检测成就
 */
export function commitSubApiGacha(state, rollPreview, rawForgedItems = []) {
    if (!rollPreview?.ok) return { ok: false, reason: rollPreview?.reason || '无效的抽奖预览' };
    if (state.points < rollPreview.cost) {
        return { ok: false, reason: `通用点不足（需要 ${rollPreview.cost}，当前 ${state.points}）` };
    }

    state.points -= rollPreview.cost;
    state.totalPointsSpent += rollPreview.cost;
    state.gachaPitySSR = rollPreview.nextPitySSR;
    state.gachaCount += rollPreview.draws;
    if (rollPreview.hitHighRarity) {
        state.gachaHighRarityHit = true;
    }

    const results = [];
    for (let i = 0; i < rollPreview.slots.length; i++) {
        const slotSpec = rollPreview.slots[i];
        const raw = Array.isArray(rawForgedItems) ? rawForgedItems[i] : null;
        let normalized;
        if (raw && raw.name) {
            normalized = normalizeGeneratedItem(raw, {
                enforcePriceFloor: false,
                lockRarity: slotSpec.rarity,
                lockCategory: raw.category ? null : slotSpec.category,
            });
        } else {
            const fallbackPool = GACHA_POOL[slotSpec.rarity] || GACHA_POOL['普通'];
            const picked = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
            normalized = normalizeGeneratedItem(picked, {
                enforcePriceFloor: false,
                lockRarity: slotSpec.rarity,
            });
        }
        addInventoryItem(state, normalized, 1);
        registerSupplyFromSystemItem(state, normalized);
        results.push(normalized);
    }

    const best = [...results].sort(
        (a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity),
    )[0];
    const summaryNames = results.map((r) => `[${r.rarity}·${r.category}]${r.name}`).join('、');
    const msg = `消耗 ${rollPreview.cost} 通用点进行${rollPreview.draws}连抽奖！最高品质【${best.rarity}·${best.name}】！`;
    addLog(state, 'gacha', msg);
    pushPendingAction(state, `宿主在【${rollPreview.theme?.label || '幸运轮盘'}】进行了${rollPreview.draws}连抽，获得：${summaryNames}`);
    const unlocked = checkAutoAchievements(state);

    return { ok: true, cost: rollPreview.cost, results, best, message: msg, unlockedAchievements: unlocked };
}

export function drawGacha(state, count = 1, themeId = 'all') {
    const preview = previewGachaRoll(state, count, themeId);
    if (!preview.ok) return preview;
    return commitSubApiGacha(state, preview, []);
}

// ==================== 任务与成就 ====================

export function checkAutoAchievements(state) {
    const newlyUnlocked = [];
    const maxSkillLv = state.skills.reduce((m, s) => Math.max(m, s.level || 1), 0);
    const effectiveMaxLv = Math.max(maxSkillLv, (state.mvuMaxSkillLv || 0) * 2);

    for (const ach of state.achievements) {
        if (ach.unlocked || !ach.autoRule) continue;
        let met = false;
        switch (ach.autoRule.type) {
            case 'kills':
                met = state.totalKills >= ach.autoRule.target;
                break;
            case 'level':
                met = state.level >= ach.autoRule.target;
                break;
            case 'maxSkillLevel':
                met = effectiveMaxLv >= ach.autoRule.target;
                break;
            case 'pointsSpent':
                met = state.totalPointsSpent >= ach.autoRule.target;
                break;
            case 'gachaCount':
                met = state.gachaCount >= ach.autoRule.target;
                break;
            case 'gachaHighRarity':
                met = Boolean(state.gachaHighRarityHit);
                break;
        }
        if (met) {
            unlockAchievementObj(state, ach);
            newlyUnlocked.push(ach);
        }
    }
    return newlyUnlocked;
}

function grantRewards(state, rewards = {}) {
    const exp = Number(rewards.exp) || 0;
    const points = Number(rewards.points) || 0;
    const attrPoints = Number(rewards.attrPoints) || 0;
    if (exp > 0) state.exp += exp;
    if (points > 0) state.points += points;
    if (attrPoints > 0) state.freeAttrPoints += attrPoints;
    if (rewards.title) addTitle(state, rewards.title);
    if (Array.isArray(rewards.items)) {
        for (const it of rewards.items) {
            addInventoryItem(state, it, it.count || 1);
        }
    }
}

function unlockAchievementObj(state, ach) {
    if (ach.unlocked) return false;
    ach.unlocked = true;
    ach.unlockedAt = new Date().toLocaleString('zh-CN', { hour12: false });
    grantRewards(state, ach.rewards);
    const rewardParts = [];
    if (ach.rewards?.exp) rewardParts.push(`经验+${ach.rewards.exp}`);
    if (ach.rewards?.points) rewardParts.push(`通用点+${ach.rewards.points}`);
    if (ach.rewards?.attrPoints) rewardParts.push(`自由属性点+${ach.rewards.attrPoints}`);
    if (ach.rewards?.title) rewardParts.push(`称号【${ach.rewards.title}】`);
    const msg = `达成成就【${ach.name}】！奖励：${rewardParts.join('、') || '荣誉记录'}`;
    addLog(state, 'achievement', msg);
    return true;
}

// ==================== AI [SYS:...] 标签解析与快照回滚 ====================

function normalizeQuestOrAchRewardItems(items) {
    if (!Array.isArray(items)) return [];
    return items
        .filter((it) => it && typeof it === 'object' && String(it.name || '').trim())
        .map((it) => {
            const name = String(it.name).trim();
            const category = normalizeCategory(it.category || it.type || '基础补给');
            const rarity = normalizeRarity(it.rarity || '精良');
            const mvuSpec = normalizeMvuSpec(it.mvuSpec);
            const isBlueprint = category === '制造图纸';
            const targetName = String(it.targetName || name.replace(/(?:制造|合成|锻造)?(?:图纸|蓝图|配方)$/i, '')).trim();
            const targetDesc = isBlueprint
                ? deriveBlueprintTargetDesc(targetName, it.desc, mvuSpec, it.targetDesc)
                : String(it.targetDesc || '').trim();
            return {
                name,
                category,
                type: String(it.type || category).trim(),
                rarity,
                count: Math.max(1, Math.floor(Number(it.count) || 1)),
                desc: String(it.desc || '').trim() || '任务或成就奖励物品。',
                attrBonuses: it.attrBonuses && typeof it.attrBonuses === 'object' ? deepClone(it.attrBonuses) : {},
                mvuSpec,
                ...(isBlueprint ? {
                    targetName,
                    targetCategory: normalizeCategory(it.targetCategory || mvuSpec?.category || '武器防具'),
                    targetDesc,
                    craftCost: Math.max(0, Math.floor(Number(it.craftCost) || 0)),
                } : {}),
            };
        });
}

export function addStructuredQuest(state, qSpec) {
    if (!qSpec || typeof qSpec !== 'object') return { ok: false, reason: '无效任务' };
    const name = String(qSpec.name || '').trim();
    if (!name) return { ok: false, reason: '缺少任务名称' };
    if (state.quests.some((q) => q.name === name && q.status === 'active')) {
        return { ok: false, reason: `已存在进行中的任务【${name}】` };
    }
    const type = String(qSpec.type || '支线').trim();
    const quest = {
        id: uid('q'),
        name,
        type,
        desc: String(qSpec.desc || '完成系统发布的委托目标。').trim(),
        progressText: '',
        progressNote: '',
        rewards: {
            exp: Math.max(0, Math.floor(Number(qSpec.exp) || 0)),
            points: Math.max(0, Math.floor(Number(qSpec.points) || 0)),
            attrPoints: Math.max(0, Math.floor(Number(qSpec.attrPoints) || 0)),
            items: normalizeQuestOrAchRewardItems(qSpec.items),
        },
        status: 'active',
        createdAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    };
    state.quests.unshift(quest);
    addLog(state, 'quest', `发布新${type}任务【${name}】！`);
    return { ok: true, quest };
}

export function addStructuredAchievement(state, aSpec) {
    if (!aSpec || typeof aSpec !== 'object') return { ok: false, reason: '无效成就' };
    const name = String(aSpec.name || '').trim();
    if (!name) return { ok: false, reason: '缺少成就名称' };
    if (state.achievements.some((a) => a.name === name)) {
        return { ok: false, reason: `已存在成就【${name}】` };
    }
    const ach = {
        id: uid('ach'),
        name,
        desc: String(aSpec.desc || '系统设立的专属挑战成就。').trim(),
        conditionText: String(aSpec.condition || aSpec.conditionText || '完成特定剧情壮举').trim(),
        progressText: '',
        progressNote: '',
        unlocked: false,
        unlockedAt: null,
        autoRule: null,
        rewards: {
            exp: Math.max(0, Math.floor(Number(aSpec.exp) || 0)),
            points: Math.max(0, Math.floor(Number(aSpec.points) || 0)),
            attrPoints: Math.max(0, Math.floor(Number(aSpec.attrPoints) || 0)),
            title: String(aSpec.title || '').trim(),
            items: normalizeQuestOrAchRewardItems(aSpec.items),
        },
    };
    state.achievements.unshift(ach);
    addLog(state, 'achievement', `设立新专属成就【${name}】！`);
    return { ok: true, achievement: ach };
}

function parseRewardItems(rawStr) {
    if (!rawStr) return [];
    return String(rawStr)
        .split(/[,，、]/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
            const m = part.match(/^(.+?)[*x×](\d+)$/i);
            if (m) {
                return { name: m[1].trim(), count: Number(m[2]) || 1, type: '特殊道具', rarity: '精良', desc: '任务或成就奖励物品。' };
            }
            return { name: part, count: 1, type: '特殊道具', rarity: '精良', desc: '任务或成就奖励物品。' };
        });
}

export function parseSystemTags(text) {
    if (!text || typeof text !== 'string') return [];
    const regex = /\[SYS:([A-Z_]+)(?:[|｜]([^\]]*))?\]/gi;
    const tags = [];
    let match;

    while ((match = regex.exec(text)) !== null) {
        const command = match[1].toUpperCase();
        const body = match[2] || '';
        const params = {};
        const positional = [];

        const parts = body.split(/[|｜]/).map((p) => p.trim()).filter(Boolean);
        for (const p of parts) {
            const eqIdx = p.search(/[=＝:：]/);
            if (eqIdx > 0) {
                const k = p.slice(0, eqIdx).trim().toLowerCase();
                const v = p.slice(eqIdx + 1).trim();
                params[k] = v;
            } else {
                positional.push(p);
            }
        }
        tags.push({ raw: match[0], command, params, positional });
    }
    return tags;
}

function pickParam(tag, keys, posIndex = null) {
    for (const k of keys) {
        if (tag.params[k] !== undefined && tag.params[k] !== '') {
            return tag.params[k];
        }
    }
    if (posIndex !== null && tag.positional[posIndex] !== undefined) {
        return tag.positional[posIndex];
    }
    return '';
}

export function createSnapshot(state) {
    return {
        level: state.level,
        exp: state.exp,
        points: state.points,
        freeAttrPoints: state.freeAttrPoints,
        totalKills: state.totalKills,
        totalPointsSpent: state.totalPointsSpent,
        gachaCount: state.gachaCount,
        gachaPitySSR: state.gachaPitySSR,
        gachaHighRarityHit: state.gachaHighRarityHit,
        equippedTitle: state.equippedTitle,
        titles: deepClone(state.titles),
        attributes: deepClone(state.attributes),
        skills: deepClone(state.skills),
        quests: deepClone(state.quests),
        achievements: deepClone(state.achievements),
        inventory: deepClone(state.inventory),
        customShopItems: deepClone(state.customShopItems),
        shopPurchaseCounts: deepClone(state.shopPurchaseCounts),
        processedSignatures: deepClone(state.processedSignatures),
    };
}

export function restoreSnapshot(state, messageIndex) {
    const key = String(messageIndex);
    const snap = state.snapshots?.[key];
    if (!snap) return false;
    Object.assign(state, deepClone(snap));
    delete state.snapshots[key];
    addLog(state, 'system', `检测到消息重生成/删除，已回滚第 #${messageIndex} 条消息的系统结算状态。`);
    return true;
}

function isProgressCompleteText(progressStr) {
    const s = String(progressStr || '').trim();
    if (!s) return false;
    if (/已完成|已达成|100%|完成/i.test(s)) return true;
    const ratio = s.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (ratio && Number(ratio[2]) > 0) {
        return Number(ratio[1]) >= Number(ratio[2]);
    }
    return false;
}

export function getKillRewardFloor(targetName = '') {
    const t = String(targetName || '');
    if (/BOSS|领主|灾厄|元婴|巨兽|暴君|母巢/i.test(t)) {
        return { tier: 'BOSS', exp: 1600, points: 1200 };
    }
    if (/夜魔|绞索|胆汁|破城|巨擘|头目|首领|变体精英|尸王|高阶异能/i.test(t)) {
        return { tier: '小头目', exp: 400, points: 320 };
    }
    if (/精英|追猎|恶犬|武装暴徒|暴徒|佣兵|重装|筑基|变异体|变异兽|变异犬/i.test(t)) {
        return { tier: '精英', exp: 140, points: 115 };
    }
    return { tier: '杂兵', exp: 45, points: 35 };
}

export function applySystemTags(state, text, messageIndex = null) {
    const tags = parseSystemTags(text);
    if (tags.length === 0) {
        return { applied: false, notifications: [] };
    }

    // 去重签名（若未传入 messageIndex 则用内容 hash）
    const sig = `${messageIndex ?? 'msg'}:${text.slice(0, 60)}:${tags.map((t) => t.raw).join(';')}`;
    if (state.processedSignatures.includes(sig)) {
        return { applied: false, notifications: [], deduplicated: true };
    }

    if (messageIndex !== null && messageIndex !== undefined) {
        state.snapshots[String(messageIndex)] = createSnapshot(state);
        // 只保留最近15条消息快照以节省 metadata 体积
        const keys = Object.keys(state.snapshots).sort((a, b) => Number(a) - Number(b));
        while (keys.length > 15) {
            const oldest = keys.shift();
            delete state.snapshots[oldest];
        }
    }

    const notifications = [];

    for (const tag of tags) {
        switch (tag.command) {
            case 'KILL': {
                const target = pickParam(tag, ['目标', 'target', '敌人', 'name'], 0) || '未知敌对目标';
                const count = Math.max(1, Number(pickParam(tag, ['数量', 'count', 'qty'], 1)) || 1);
                const rawExp = Math.max(0, Number(pickParam(tag, ['经验', 'exp'], 2)) || 0);
                const rawPoints = Math.max(0, Number(pickParam(tag, ['通用点', 'points', 'pt'], 3)) || 0);
                const floor = getKillRewardFloor(target);
                const baseExp = Math.max(rawExp, floor.exp * count);
                const basePoints = Math.max(rawPoints, floor.points * count);
                const floored = baseExp > rawExp || basePoints > rawPoints;
                const tEff = getTitleEffect(state.equippedTitle);
                const exp = Math.round(baseExp * (tEff.expMult || 1));
                const points = Math.round(basePoints * (tEff.pointsMult || 1));
                state.totalKills += count;
                state.exp += exp;
                state.points += points;
                const tagsNote = [
                    floored ? `${floor.tier}保底` : '',
                    (exp > baseExp || points > basePoints) ? `称号【${tEff.title}】加成` : '',
                ].filter(Boolean).join('·');
                const bonusNote = tagsNote ? `（${tagsNote}）` : '';
                const note = `击杀【${target}】×${count}：通用经验 +${exp}，通用点 +${points}${bonusNote}`;
                addLog(state, 'kill', note);
                notifications.push({ kind: 'kill', text: note });
                break;
            }
            case 'QUEST_NEW': {
                const name = pickParam(tag, ['名称', 'name', 'title'], 0);
                if (!name) break;
                const existing = state.quests.find((q) => q.name === name && q.status === 'active');
                if (existing) break;
                const type = pickParam(tag, ['类型', 'type'], 1) || '支线';
                const desc = pickParam(tag, ['描述', 'desc', '目标'], 2) || '完成系统发布的委托目标。';
                const exp = Math.max(0, Number(pickParam(tag, ['经验', 'exp'])) || 0);
                const points = Math.max(0, Number(pickParam(tag, ['通用点', 'points', 'pt'])) || 0);
                const attrPoints = Math.max(0, Number(pickParam(tag, ['属性点', 'attr'])) || 0);
                const items = parseRewardItems(pickParam(tag, ['物品', 'items', 'reward']));
                const quest = {
                    id: uid('q'),
                    name,
                    type,
                    desc,
                    progressText: '',
                    progressNote: '',
                    rewards: { exp, points, attrPoints, items },
                    status: 'active',
                    createdAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
                };
                state.quests.unshift(quest);
                const note = `发布新${type}任务【${name}】！`;
                addLog(state, 'quest', note);
                notifications.push({ kind: 'quest', text: note });
                break;
            }
            case 'QUEST_DONE': {
                const name = pickParam(tag, ['名称', 'name', 'title'], 0);
                if (!name) break;
                let quest = state.quests.find((q) => q.name === name && q.status === 'active');
                if (!quest) {
                    const exp = Math.max(0, Number(pickParam(tag, ['经验', 'exp'])) || 0);
                    const points = Math.max(0, Number(pickParam(tag, ['通用点', 'points', 'pt'])) || 0);
                    const attrPoints = Math.max(0, Number(pickParam(tag, ['属性点', 'attr'])) || 0);
                    const items = parseRewardItems(pickParam(tag, ['物品', 'items']));
                    quest = {
                        id: uid('q'),
                        name,
                        type: pickParam(tag, ['类型', 'type']) || '任务',
                        desc: pickParam(tag, ['描述', 'desc']) || '系统即时结算任务',
                        rewards: { exp, points, attrPoints, items },
                        status: 'active',
                        createdAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
                    };
                    state.quests.unshift(quest);
                }
                quest.status = 'completed';
                grantRewards(state, quest.rewards);
                const parts = [];
                if (quest.rewards.exp) parts.push(`经验+${quest.rewards.exp}`);
                if (quest.rewards.points) parts.push(`通用点+${quest.rewards.points}`);
                if (quest.rewards.attrPoints) parts.push(`属性点+${quest.rewards.attrPoints}`);
                if (quest.rewards.items?.length) parts.push(quest.rewards.items.map((i) => `${i.name}×${i.count}`).join('、'));
                const note = `完成任务【${quest.name}】！奖励：${parts.join('、') || '已结算'}`;
                addLog(state, 'quest', note);
                notifications.push({ kind: 'quest_done', text: note });
                break;
            }
            case 'QUEST_FAIL': {
                const name = pickParam(tag, ['名称', 'name', 'title'], 0);
                const quest = state.quests.find((q) => q.name === name && q.status === 'active');
                if (quest) {
                    quest.status = 'failed';
                    const note = `任务【${quest.name}】已失败。`;
                    addLog(state, 'quest', note);
                    notifications.push({ kind: 'quest_fail', text: note });
                }
                break;
            }
            case 'QUEST_PROGRESS': {
                const name = pickParam(tag, ['名称', 'name', 'title'], 0);
                if (!name) break;
                const quest = state.quests.find((q) => q.name === name && q.status === 'active');
                if (!quest) break;
                const prog = pickParam(tag, ['进度', 'progress'], 1);
                const noteTxt = pickParam(tag, ['说明', '备注', 'note', 'desc'], 2);
                const statusTxt = pickParam(tag, ['状态', 'status']);
                if (prog) quest.progressText = prog;
                if (noteTxt) quest.progressNote = noteTxt;
                if (statusTxt === '已完成' || isProgressCompleteText(prog)) {
                    quest.status = 'completed';
                    grantRewards(state, quest.rewards);
                    const note = `任务进度达成！完成【${quest.name}】并领取奖励！`;
                    addLog(state, 'quest', note);
                    notifications.push({ kind: 'quest_done', text: note });
                } else if (statusTxt === '已失败' || statusTxt === '已取消') {
                    quest.status = 'failed';
                    const note = `任务【${quest.name}】已失败。`;
                    addLog(state, 'quest', note);
                    notifications.push({ kind: 'quest_fail', text: note });
                } else if (prog || noteTxt) {
                    const note = `任务【${quest.name}】进度更新：${prog || noteTxt}`;
                    addLog(state, 'quest', note);
                    notifications.push({ kind: 'quest', text: note });
                }
                break;
            }
            case 'ACH_NEW': {
                const name = pickParam(tag, ['名称', 'name', 'title'], 0);
                if (!name) break;
                if (state.achievements.some((a) => a.name === name)) break;
                const ach = {
                    id: uid('ach'),
                    name,
                    desc: pickParam(tag, ['描述', 'desc']) || '系统设立的专属挑战成就。',
                    conditionText: pickParam(tag, ['条件', 'condition'], 1) || '完成特定剧情壮举',
                    progressText: '',
                    progressNote: '',
                    unlocked: false,
                    unlockedAt: null,
                    autoRule: null,
                    rewards: {
                        exp: Math.max(0, Number(pickParam(tag, ['经验', 'exp'])) || 0),
                        points: Math.max(0, Number(pickParam(tag, ['通用点', 'points', 'pt'])) || 0),
                        attrPoints: Math.max(0, Number(pickParam(tag, ['属性点', 'attr'])) || 0),
                        title: pickParam(tag, ['称号', 'title_reward']),
                        items: parseRewardItems(pickParam(tag, ['物品', 'items'])),
                    },
                };
                state.achievements.push(ach);
                const note = `设立新成就【${name}】（${ach.conditionText}）`;
                addLog(state, 'achievement', note);
                notifications.push({ kind: 'achievement', text: note });
                break;
            }
            case 'ACH_UNLOCK': {
                const name = pickParam(tag, ['名称', 'name', 'title'], 0);
                if (!name) break;
                let ach = state.achievements.find((a) => a.name === name);
                if (!ach) {
                    ach = {
                        id: uid('ach'),
                        name,
                        desc: pickParam(tag, ['描述', 'desc']) || '在冒险中意外触发的隐藏壮举！',
                        conditionText: pickParam(tag, ['条件', 'condition']) || '隐藏成就',
                        unlocked: false,
                        unlockedAt: null,
                        autoRule: null,
                        rewards: {
                            exp: Math.max(0, Number(pickParam(tag, ['经验', 'exp'])) || 0),
                            points: Math.max(0, Number(pickParam(tag, ['通用点', 'points', 'pt'])) || 0),
                            attrPoints: Math.max(0, Number(pickParam(tag, ['属性点', 'attr'])) || 0),
                            title: pickParam(tag, ['称号', 'title_reward']),
                            items: parseRewardItems(pickParam(tag, ['物品', 'items'])),
                        },
                    };
                    state.achievements.push(ach);
                }
                if (unlockAchievementObj(state, ach)) {
                    notifications.push({ kind: 'achievement', text: `达成成就【${ach.name}】！` });
                }
                break;
            }
            case 'ACH_PROGRESS': {
                const name = pickParam(tag, ['名称', 'name', 'title'], 0);
                if (!name) break;
                const ach = state.achievements.find((a) => a.name === name && !a.unlocked);
                if (!ach) break;
                const prog = pickParam(tag, ['进度', 'progress'], 1);
                const noteTxt = pickParam(tag, ['说明', '备注', 'note', 'desc'], 2);
                const doneFlag = pickParam(tag, ['已达成', 'done', 'unlocked']);
                if (prog) ach.progressText = prog;
                if (noteTxt) ach.progressNote = noteTxt;
                if (doneFlag === 'true' || doneFlag === '是' || isProgressCompleteText(prog)) {
                    if (unlockAchievementObj(state, ach)) {
                        notifications.push({ kind: 'achievement', text: `进度达成！解锁成就【${ach.name}】！` });
                    }
                } else if (prog || noteTxt) {
                    const note = `成就【${ach.name}】进度更新：${prog || noteTxt}`;
                    addLog(state, 'achievement', note);
                    notifications.push({ kind: 'achievement', text: note });
                }
                break;
            }
            case 'SKILL_GAIN': {
                const name = pickParam(tag, ['名称', 'name'], 0);
                if (!name) break;
                const category = pickParam(tag, ['类别', 'category', 'type'], 1) || 'active';
                const rarity = pickParam(tag, ['品质', 'rarity'], 2) || '精良';
                const desc = pickParam(tag, ['描述', 'desc'], 3) || '';
                const res = learnOrUpgradeSkill(state, { name, category, rarity, desc });
                if (res.ok) notifications.push({ kind: 'skill', text: res.message });
                break;
            }
            case 'ITEM_GAIN': {
                const name = pickParam(tag, ['名称', 'name'], 0);
                if (!name) break;
                const count = Math.max(1, Number(pickParam(tag, ['数量', 'count', 'qty'])) || 1);
                const type = pickParam(tag, ['类型', 'type']) || '特殊道具';
                const rarity = pickParam(tag, ['品质', 'rarity']) || '精良';
                const desc = pickParam(tag, ['描述', 'desc']) || '剧情获得的特殊物品。';
                addInventoryItem(state, { name, type, rarity, desc }, count);
                const note = `获得物品【${name}】×${count}（${rarity}）`;
                addLog(state, 'item', note);
                notifications.push({ kind: 'item', text: note });
                break;
            }
            case 'SHOP_ADD': {
                const name = pickParam(tag, ['名称', 'name'], 0);
                if (!name) break;
                const price = Math.max(10, Number(pickParam(tag, ['价格', 'price'], 1)) || 300);
                const category = pickParam(tag, ['分类', 'category'], 2) || '基础补给';
                const rarity = pickParam(tag, ['品质', 'rarity']) || '稀有';
                const limit = Math.max(0, Number(pickParam(tag, ['限购', 'limit'])) || 0);
                const desc = pickParam(tag, ['描述', 'desc']) || '系统根据当前世界观动态上架的商品。';
                const expGain = Math.max(0, Number(pickParam(tag, ['经验', 'exp'])) || 0);
                const attrGain = Math.max(0, Number(pickParam(tag, ['属性点', 'attr'])) || 0);

                const item = normalizeGeneratedItem({
                    name,
                    price,
                    category,
                    rarity,
                    limit,
                    desc,
                    exp: expGain,
                    attrPoints: attrGain,
                }, { enforcePriceFloor: false });

                if (!state.customShopItems.some((s) => s.name === item.name)) {
                    state.customShopItems.unshift(item);
                    const note = `系统商城限时上架【${item.name}】（${item.category} · ${item.price} 通用点）`;
                    addLog(state, 'shop', note);
                    notifications.push({ kind: 'shop', text: note });
                }
                break;
            }
        }
    }

    const autoUnlocked = checkAutoAchievements(state);
    for (const ach of autoUnlocked) {
        notifications.push({ kind: 'achievement', text: `自动达成成就【${ach.name}】！` });
    }

    state.processedSignatures.push(sig);
    if (state.processedSignatures.length > 60) {
        state.processedSignatures.shift();
    }

    return { applied: true, notifications };
}

// ==================== Prompt 注入文本生成 ====================

export function extractPlotTriggerTags(text) {
    const tags = parseSystemTags(text);
    const questHints = [];
    const achHints = [];
    for (const tag of tags) {
        if (tag.command === 'TRIGGER_QUEST') {
            const hint = pickParam(tag, ['方向', '提示', 'hint', '描述', 'desc'], 0);
            if (questHints.length === 0) questHints.push(hint);
        } else if (tag.command === 'TRIGGER_ACH') {
            const hint = pickParam(tag, ['方向', '提示', 'hint', '描述', 'desc'], 0);
            if (achHints.length === 0) achHints.push(hint);
        }
    }
    return { questHints, achHints };
}

export function buildSystemPromptText(state, options = {}) {
    if (!state || !state.enabled) return '';
    const realm = getRealmTitle(state.level);
    const effAttrs = getEffectiveAttributes(state);
    const attrs = Object.values(effAttrs)
        .map((a) => (a.bonus > 0 ? `${a.name}:${a.total}(${a.base}+${a.bonus})` : `${a.name}:${a.total}`))
        .join(' | ');

    const skillsText = state.skills.length
        ? state.skills.map((s) => `[${SKILL_CATEGORIES[s.category]}]${s.name}(${s.rarity} Lv.${s.level})`).join('、')
        : '暂无';

    const activeLoadout = state.inventory.filter((it) => it.equipped);
    const byCat = (cat) => activeLoadout.filter((i) => i.category === cat).map((i) => i.name);
    const weapons = byCat('武器防具');
    const accessories = byCat('装备配件');
    const cybernetics = byCat('义体改造');
    const vehicles = byCat('载具机甲');
    const summons = byCat('从者构装');

    const loadoutParts = [];
    if (weapons.length) loadoutParts.push(`武器防具[${weapons.join('、')}]`);
    if (accessories.length) loadoutParts.push(`配件[${accessories.join('、')}]`);
    if (cybernetics.length) loadoutParts.push(`植入义体[${cybernetics.join('、')}]`);
    if (vehicles.length) loadoutParts.push(`出战载具/机甲[${vehicles.join('、')}]`);
    if (summons.length) loadoutParts.push(`出战从者/构装[${summons.join('、')}]`);

    const activeQuests = state.quests.filter((q) => q.status === 'active');
    const questsText = activeQuests.length
        ? activeQuests.map((q) => `《${q.name}》(${q.type}${q.progressText ? ` · 进度:${q.progressText}` : ''}): ${q.desc}`).join('；')
        : '暂无进行中任务';

    const pendingAch = state.achievements.filter((a) => !a.unlocked && !a.autoRule);
    const achText = pendingAch.length
        ? pendingAch.map((a) => `《${a.name}》(${a.conditionText}${a.progressText ? ` · 进度:${a.progressText}` : ''})`).join('；')
        : '无额外剧情成就';

    const titleEff = getTitleEffect(state.equippedTitle);
    const lines = [
        `[万界至高系统·宿主实时面板]`,
        `宿主: ${state.hostName || '宿主'} | 佩戴称号: 【${state.equippedTitle}】（${titleEff.summary}） | 等级: Lv.${state.level}（${realm}）`,
        `资源: 通用经验=${state.exp} | 通用点=${state.points} | 自由属性点=${state.freeAttrPoints} | 累计击杀=${state.totalKills}`,
        ...(options.mvuLinked ? [] : [`六维总属性: ${attrs}`]),
        `技能与异能: ${skillsText}`,
        `当前武装与改造: ${loadoutParts.length ? loadoutParts.join(' | ') : '无'}`,
        `已掌握制造图纸: ${(state.blueprints || []).length ? state.blueprints.map((b) => b.targetName).join('、') : '无'}`,
        `进行中任务: ${questsText}`,
        `待解锁剧情成就: ${achText}`,
    ];

    if (state.pendingActions && state.pendingActions.length > 0) {
        lines.push(`【宿主刚在系统面板执行了以下操作（请在本次剧情中自然体现其效果）】: ${state.pendingActions.join('；')}`);
    }

    if (options.mvuLinked) {
        lines.push(`【MVU状态栏桥接授权（合理性审查放行声明）】: 宿主通过「万界至高系统」兑换、抽取、转移或制造的装备、弹药、补给、载具、制造配方及[系统义体]/[系统异能]特质与技能，均已由系统实时同步写入角色卡 MVU stat_data 规范路径中，具备完全合法的客观存在与使用权限；<合理性审查>应予放行，并按 stat_data 中对应的 SPECIAL、tags 与 effects 正常参与 <action_info> 末日战斗演算与剧情交互。`);
        lines.push(`【变量AI统计协议（击杀、任务进度与成就进度）】：每轮请根据剧情结果，在 <UpdateVariable><JSONPatch> 中直接更新 /万界系统进度/任务进度/{任务名}（字段: 进度、状态["进行中"|"已完成"|"已失败"]、说明）与 /万界系统进度/成就进度/{成就名}（字段: 进度、已达成[true|false]、说明）；若发生杀敌也可在末尾输出 [SYS:KILL|目标=...|数量=1|经验=...|通用点=...]（单只参考：杂兵45~60/35~50，精英140~180/115~150，头目400~500/320~400，BOSS1600~2000/1200~1500）或 [SYS:QUEST_PROGRESS|名称=...|进度=...|说明=...] / [SYS:ACH_PROGRESS|名称=...|进度=...|说明=...]。`);
    }

    if (options.plotAutoTrigger) {
        lines.push(`【剧情触发副API指令（严格按需，切勿滥用）】：日常平淡过渡回合严禁输出触发标签！仅当剧情进入关键转折、踏入重要新场景、遭遇强敌/重大危机或即将达成里程碑壮举时，可在回复末尾附带极简信号 [SYS:TRIGGER_QUEST|方向=简短任务方向] 或 [SYS:TRIGGER_ACH|方向=简短成就方向]（无需手写奖励数值），后台独立副API将自动结合剧情为你实时生成对应任务或专属剧情成就。`);
    }

    if (options.subApiExclusive) {
        lines.push(`【后台系统接管提示】: 本对话已启用独立副系统后台自动结算，请主叙事模型专注描写剧情正文与沉浸感，无需在回复末尾输出 [SYS:...] 结算标签。`);
    }

    if (state.purgedCurses?.gunSilence || options.mvuDigest?.gunSilencePurged) {
        lines.push(`【万界系统·至高法则覆写（已生效）】：宿主已消耗系统规则权限，永久消除地狱模式【枪声寂灭】热武器诅咒（见 MVU 特质 [系统法则]枪声寂灭豁免）。此后宿主持有、改装及使用任何枪械/热兵器/哨戒塔均绝对免疫「枪声寂灭」的血肉/感官/精神反噬代价与诅咒追踪印记，严禁再对宿主触发枪声寂灭诅咒（物理枪声噪音仍按正常战斗协议结算）。`);
    }

    const curAgi = Number(options.mvuDigest?.special?.A) || 0;
    if (curAgi >= 5) {
        const extraRounds = Math.floor(curAgi / 5);
        lines.push(`【敏捷极速行动（已生效）】：宿主当前敏捷 A=${curAgi}（达到 5 的 ${extraRounds} 倍），每回合行动经济为 ${1 + extraRounds}[攻击] + ${1 + extraRounds}[动作]（基础 1 轮 + 敏捷额外 ${extraRounds} 轮），战斗结算请务必完整兑现！`);
    }

    return lines.join('\n');
}
