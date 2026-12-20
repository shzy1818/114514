import { deriveBlueprintTargetDesc } from './core.js';

let ensuringWbPromise = null;
const ensuredCharactersSet = new Set();

export function buildCharacterBlueprintWbName(charName) {
    const raw = String(charName || '').trim() || '未命名角色';
    const cleaned = raw
        .replace(/[\\/:*?"<>|]+/g, '_')
        .replace(/\.png$/i, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 48);
    return `万界系统图纸档案_${cleaned || '未命名角色'}`;
}

export function inferConsumableSpecForBlueprint(bp, mvuStatData = null) {
    if (!bp || typeof bp !== 'object') return null;
    const targetName = String(bp.targetName || bp.name || '').trim();
    const spec = bp.mvuSpec && typeof bp.mvuSpec === 'object' ? bp.mvuSpec : null;
    const mvuItem = mvuStatData?.['物品']?.[targetName] || null;
    const mvuBp = mvuStatData?.['图谱库']?.[targetName] || null;
    const mergedSpec = spec || mvuBp?.mvuSpec || null;

    let caliber = String(mergedSpec?.ammo_caliber || mvuItem?.ammo_caliber || '').trim();
    if (!caliber) {
        const tags = Array.isArray(mergedSpec?.tags)
            ? mergedSpec.tags
            : (Array.isArray(mvuItem?.tags) ? mvuItem.tags : []);
        for (const t of tags) {
            const m = String(t || '').match(/^口径\s*[:：]\s*(.+)$/);
            if (m) {
                caliber = m[1].trim();
                break;
            }
        }
    }

    if (caliber) {
        const isBattery = /电池|电芯|能源|核心|聚能|能量/.test(caliber);
        const isArrow = /箭矢|弩箭/.test(caliber);
        const isHeavy = /霰弹|12号|狙击|\.338|\.50|榴弹|火箭/.test(caliber);
        const ammoMax = Number(mergedSpec?.ammo_max || mvuItem?.ammo_max) || (isBattery ? 20 : isArrow ? 20 : isHeavy ? 10 : 30);

        if (isBattery) {
            return {
                name: caliber,
                category: '武器弹药',
                weight: 0.08,
                emoji: '🔋',
                packQty: ammoMax,
                tags: ['弹药', `口径: ${caliber}`],
                effectsDesc: `[装填消耗品] 为使用【${caliber}】的能量武器或哨戒装置补充 ${ammoMax} 发/单位能源储备`,
                workbenchMaterials: '电子元件 ×1 + 稀有金属或特种零件 ×1（每组 10~20 枚）',
                arcMaterials: [
                    { 材料: '特种金属', KG: 0.03 },
                    { 材料: '电子元件', KG: 0.03 },
                    { 材料: '化学品', KG: 0.02 },
                ],
            };
        }
        if (isArrow) {
            return {
                name: caliber,
                category: '武器弹药',
                weight: 0.05,
                emoji: '🏹',
                packQty: 20,
                tags: ['弹药', `口径: ${caliber}`],
                effectsDesc: `[装填消耗品] 适配【${targetName}】的制式箭矢，可回收复用（损坏除外）`,
                workbenchMaterials: '木材 ×1 + 普通金属 ×1（每捆 20 支）',
                arcMaterials: [
                    { 材料: '木材', KG: 0.03 },
                    { 材料: '普通金属', KG: 0.02 },
                ],
            };
        }
        return {
            name: caliber,
            category: '武器弹药',
            weight: isHeavy ? 0.04 : 0.015,
            emoji: '🧨',
            packQty: isHeavy ? 15 : 30,
            tags: ['弹药', `口径: ${caliber}`],
            effectsDesc: `[装填消耗品] 为【${targetName}】提供【${caliber}】实弹补给（单匣/组标准装填 ${ammoMax} 发）`,
            workbenchMaterials: isHeavy
                ? '普通金属 ×2 + 火药/军用弹药零件 ×1（每组 15 发）'
                : '普通金属 ×1 + 火药 ×1（每组 30 发）',
            arcMaterials: [
                { 材料: '普通金属', KG: isHeavy ? 0.025 : 0.01 },
                { 材料: '火药', KG: isHeavy ? 0.015 : 0.005 },
            ],
        };
    }

    const isVehicle = bp.targetCategory === '载具机甲' || mvuStatData?.['载具']?.[targetName];
    if (isVehicle) {
        const vText = `${targetName} ${bp.targetDesc || ''} ${bp.desc || ''}`;
        const isElec = /电|脉冲|光|磁浮/.test(vText);
        if (isElec) {
            return {
                name: '载具高能充能电芯',
                category: '工具零件',
                weight: 1.5,
                emoji: '🔋',
                packQty: 1,
                tags: ['载具补给', '燃料类型: 电力'],
                effectsDesc: `[消耗: 动作: 1组] 为【${targetName}】等电动/磁浮载具补充 +50% 电力`,
                workbenchMaterials: '电子元件 ×2 + 工具零件 ×1',
                arcMaterials: [
                    { 材料: '特种金属', KG: 0.5 },
                    { 材料: '电子元件', KG: 0.6 },
                    { 材料: '化学品', KG: 0.4 },
                ],
            };
        }
        return {
            name: '便携汽油桶(20L)',
            category: '工具零件',
            weight: 4.0,
            emoji: '⛽',
            packQty: 1,
            tags: ['载具补给', '燃料类型: 汽油'],
            effectsDesc: `[消耗: 动作: 1桶] 为【${targetName}】等燃油载具补充 +50% 汽油`,
            workbenchMaterials: '化工燃料 ×2 + 塑料容器 ×1',
            arcMaterials: [
                { 材料: '燃料', KG: 3.5 },
                { 材料: '塑料', KG: 0.5 },
            ],
        };
    }

    return null;
}

function formatArcMaterialsLine(mats) {
    if (!Array.isArray(mats) || mats.length === 0) return '按物品实际重量拆解折算';
    return mats.map((m) => `${m['材料'] || m.name} ${m.KG ?? m.kg}KG`).join(' + ');
}

export function buildBlueprintCodexEntry(bp, { mvuStatData = null, existingUid = null } = {}) {
    const targetName = String(bp?.targetName || bp?.name || '未命名成品').trim();
    const spec = bp?.mvuSpec && typeof bp.mvuSpec === 'object' ? bp.mvuSpec : null;
    const mvuProd = mvuStatData?.['可制造']?.['产物']?.[targetName] || null;
    const mvuArc = mvuStatData?.['图谱库']?.[targetName] || null;
    const mvuItem = mvuStatData?.['物品']?.[targetName] || null;

    const effectiveSpec = spec || mvuArc?.mvuSpec || null;
    const quality = bp?.rarity || mvuArc?.['品质'] || mvuProd?.['产出品质'] || mvuItem?.quality || '精良';
    const category = effectiveSpec?.category || mvuArc?.['通用品类'] || mvuProd?.['产出类别'] || mvuItem?.category || bp?.targetCategory || '其他杂物';
    const slot = effectiveSpec?.slot ?? mvuItem?.slot ?? '';
    const weight = Number(effectiveSpec?.weight || mvuProd?.['重量'] || mvuItem?.weight || 0.5);
    const emoji = effectiveSpec?.emoji || mvuItem?.emoji || '📦';
    const targetDesc = deriveBlueprintTargetDesc(targetName, bp?.desc || '', effectiveSpec, bp?.targetDesc || mvuProd?.['产出描述'] || '');

    const tags = Array.isArray(effectiveSpec?.tags) && effectiveSpec.tags.length > 0
        ? effectiveSpec.tags
        : (Array.isArray(mvuItem?.tags) ? mvuItem.tags : []);
    const effectsObj = (effectiveSpec?.effects && Object.keys(effectiveSpec.effects).length > 0)
        ? effectiveSpec.effects
        : (mvuItem?.effects && typeof mvuItem.effects === 'object' ? mvuItem.effects : {});

    // 工作台材料
    const wbMats = Array.isArray(mvuProd?.['材料']) && mvuProd['材料'].length > 0
        ? mvuProd['材料'].map((m) => `${m['类别'] || '材料'}${m['来源要求'] ? `(${m['来源要求']})` : ''} ×${m['数量'] || 1}`).join(' + ')
        : '工具零件(民用/军用混合材料) ×2';
    const wbTools = Array.isArray(mvuProd?.['所需工具']) && mvuProd['所需工具'].length > 0
        ? mvuProd['所需工具'].join('、')
        : '基础工具组';
    const wbTime = Number(mvuProd?.['耗时分钟']) || 30;
    const wbSta = Number(mvuProd?.['体力消耗']) || 8;

    // 亚空间图谱材料
    const arcMats = Array.isArray(effectiveSpec?.arcMaterials) && effectiveSpec.arcMaterials.length > 0
        ? effectiveSpec.arcMaterials
        : (Array.isArray(mvuArc?.['材料']) && mvuArc['材料'].length > 0 ? mvuArc['材料'] : []);

    const consumable = inferConsumableSpecForBlueprint(bp, mvuStatData);

    const lines = [
        `【系统图纸档案：${targetName}】（稳定生成与制造唯一基准）`,
        '',
        '1. 成品基础规格：',
        `- 名称：${targetName} | 品质：${quality} | 九分类：${category} | 槽位：${slot || '无（入背包）'} | 单件重量：${weight}KG | 图标：${emoji} | 完整度：100`,
        '',
        '2. 成品外观与机制介绍：',
        `- ${targetDesc}`,
        '',
        '3. 固定词条与实战效果（每次生成/制造必须严格一致）：',
        `- tags：${tags.length > 0 ? JSON.stringify(tags) : '[]'}`,
    ];

    const effEntries = Object.entries(effectsObj || {});
    if (effEntries.length > 0) {
        for (const [ek, ev] of effEntries) {
            lines.push(`- 效果【${ek}】：${String(ev || '')}`);
        }
    } else {
        lines.push('- effects：{}');
    }
    if (effectiveSpec?.ammo_caliber || mvuItem?.ammo_caliber) {
        lines.push(`- 配套口径：${effectiveSpec?.ammo_caliber || mvuItem?.ammo_caliber} | 弹容上限：${effectiveSpec?.ammo_max || mvuItem?.ammo_max || 10}`);
    }

    lines.push('');
    lines.push('4. 制造所需材料（双通道严格区分）：');
    lines.push(`- 【生产工作台 /可制造/产物】：${wbMats} | 所需工具：${wbTools} | 耗时：${wbTime}分钟 | 体力：${wbSta}`);
    lines.push(`- 【质形重构图谱 /图谱库（亚空间材料）】：${formatArcMaterialsLine(arcMats)}`);

    if (consumable) {
        lines.push('');
        lines.push('5. 配套消耗物详情与所需材料：');
        lines.push(`- 消耗物名称：${consumable.name} | 分类：${consumable.category} | 单件重量：${consumable.weight}KG | 图标：${consumable.emoji} | 单组标准数量：${consumable.packQty}`);
        lines.push(`- 消耗物 tags：${JSON.stringify(consumable.tags)}`);
        lines.push(`- 消耗物效果：${consumable.effectsDesc}`);
        lines.push(`- 消耗物工作台材料：${consumable.workbenchMaterials}`);
        lines.push(`- 消耗物亚空间材料：${formatArcMaterialsLine(consumable.arcMaterials)}`);
    }

    lines.push('');
    lines.push('6. 生成一致性铁律：');
    lines.push(`- 无论由工作台制造、质形重构炼制、系统商城补给或剧情再次提及【${targetName}】及其消耗物，均必须严格沿用本档案的分类、重量、tags、effects、口径与材料配方，严禁每次生成出不同规格的同名物品。`);

    const wnsSpec = {
        name: targetName,
        category,
        slot,
        weight,
        emoji,
        tags,
        effects: effectsObj,
        detail: targetDesc,
        ...(effectiveSpec?.ammo_caliber || mvuItem?.ammo_caliber ? {
            ammo_caliber: effectiveSpec?.ammo_caliber || mvuItem?.ammo_caliber,
            ammo_max: effectiveSpec?.ammo_max || mvuItem?.ammo_max || 10,
        } : {}),
        ...(arcMats.length > 0 ? { arcMaterials: arcMats } : {}),
        ...(consumable ? { consumable } : {}),
    };
    lines.push(`<!--WNS_SPEC:${JSON.stringify(wnsSpec)}-->`);

    const keys = Array.from(new Set([
        targetName,
        bp?.name && bp.name !== targetName ? bp.name : '',
        consumable?.name || '',
    ].filter(Boolean)));

    const entry = {
        uid: Number.isInteger(existingUid) ? existingUid : 0,
        key: keys,
        keysecondary: [],
        comment: `【系统图纸档案】${targetName}`,
        content: lines.join('\n'),
        constant: false,
        selective: false,
        order: 85,
        position: 0,
        disable: false,
        excludeRecursion: false,
        probability: 100,
        useProbability: false,
        depth: 4,
        group: '系统图纸档案',
        scanDepth: null,
        caseSensitive: false,
        matchWholeWords: false,
        automationId: '',
        role: 0,
        sticky: 0,
        cooldown: 0,
        delay: 0,
        vectorized: false,
    };
    return entry;
}

export function upsertBlueprintEntryInWorldData(worldData, entry) {
    const data = worldData && typeof worldData === 'object' ? worldData : { entries: {} };
    if (!data.entries || typeof data.entries !== 'object' || Array.isArray(data.entries)) {
        data.entries = {};
    }

    let existingKey = null;
    let maxUid = -1;
    for (const [k, val] of Object.entries(data.entries)) {
        if (!val || typeof val !== 'object') continue;
        const u = Number(val.uid);
        if (Number.isFinite(u) && u > maxUid) maxUid = u;
        if (val.comment === entry.comment) {
            existingKey = k;
        }
    }

    if (existingKey !== null) {
        const uid = Number.isInteger(Number(data.entries[existingKey]?.uid))
            ? Number(data.entries[existingKey].uid)
            : Number(existingKey);
        data.entries[existingKey] = { ...entry, uid };
        return { worldData: data, uid, updated: true };
    }

    const nextUid = maxUid + 1;
    data.entries[String(nextUid)] = { ...entry, uid: nextUid };
    return { worldData: data, uid: nextUid, updated: false };
}

async function importWorldInfoApi() {
    try {
        return await import('../../../world-info.js');
    } catch {
        return null;
    }
}

async function fetchWorldInfoJson(wbName, stRequestHeaders) {
    const headers = {
        'Content-Type': 'application/json',
        ...(typeof stRequestHeaders === 'function' ? stRequestHeaders() : (stRequestHeaders || {})),
    };
    const resp = await fetch('/api/worldinfo/get', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: wbName }),
        cache: 'no-cache',
    });
    if (!resp.ok) return null;
    return await resp.json();
}

async function saveWorldInfoViaApi(wbName, data, stRequestHeaders) {
    const headers = {
        'Content-Type': 'application/json',
        ...(typeof stRequestHeaders === 'function' ? stRequestHeaders() : (stRequestHeaders || {})),
    };
    const resp = await fetch('/api/worldinfo/edit', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: wbName, data }),
    });
    return resp.ok;
}

export async function ensureCharacterBlueprintWorldbook(ctx, { stRequestHeaders = null } = {}) {
    if (!ctx || ctx.characterId === undefined || ctx.characterId === null) {
        return { ok: false, reason: '未进入角色卡' };
    }
    const charObj = ctx.characters?.[ctx.characterId];
    if (!charObj) return { ok: false, reason: '未找到当前角色卡信息' };

    const charKey = charObj.avatar || charObj.name || String(ctx.characterId);
    const wbName = buildCharacterBlueprintWbName(charObj.name || charObj.avatar);

    if (ensuringWbPromise) {
        return await ensuringWbPromise;
    }

    ensuringWbPromise = (async () => {
        try {
            const wiApi = await importWorldInfoApi();
            let created = false;
            let exists = false;

            const existing = await fetchWorldInfoJson(wbName, stRequestHeaders);
            if (existing && typeof existing === 'object' && existing.entries) {
                exists = true;
            }

            if (!exists) {
                if (wiApi?.createNewWorldInfo) {
                    await wiApi.createNewWorldInfo(wbName, { interactive: false });
                    created = true;
                } else {
                    await saveWorldInfoViaApi(wbName, { entries: {} }, stRequestHeaders);
                    created = true;
                }
            }

            // 绑定为当前角色卡的附加世界书（不覆盖主世界书）
            if (wiApi?.charUpdateAddAuxWorld && charObj.avatar) {
                await wiApi.charUpdateAddAuxWorld(charObj.avatar, wbName);
            }

            const firstEnsure = !ensuredCharactersSet.has(charKey);
            ensuredCharactersSet.add(charKey);
            return { ok: true, worldName: wbName, created, firstEnsure };
        } catch (err) {
            return { ok: false, reason: err?.message || String(err) };
        } finally {
            ensuringWbPromise = null;
        }
    })();

    return await ensuringWbPromise;
}

export function parseWnsSpecFromEntryContent(content) {
    const m = String(content || '').match(/<!--WNS_SPEC:([\s\S]*?)-->/);
    if (!m) return null;
    try {
        const parsed = JSON.parse(m[1]);
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

export function publishBlueprintCodexToWindow(specsMap) {
    if (!specsMap || typeof specsMap !== 'object') return 0;
    const targets = [globalThis];
    try {
        if (globalThis.top && globalThis.top !== globalThis) targets.push(globalThis.top);
    } catch {
        // cross-origin ignore
    }
    let count = 0;
    for (const host of targets) {
        try {
            if (!host.__WNS_BLUEPRINT_CODEX__ || typeof host.__WNS_BLUEPRINT_CODEX__ !== 'object') {
                host.__WNS_BLUEPRINT_CODEX__ = {};
            }
            for (const [k, spec] of Object.entries(specsMap)) {
                if (!k || !spec || typeof spec !== 'object') continue;
                host.__WNS_BLUEPRINT_CODEX__[k] = spec;
                if (spec.consumable && spec.consumable.name) {
                    const c = spec.consumable;
                    host.__WNS_BLUEPRINT_CODEX__[c.name] = {
                        name: c.name,
                        category: c.category || '武器弹药',
                        slot: '',
                        weight: Number(c.weight) || 0.05,
                        emoji: c.emoji || '🧨',
                        tags: Array.isArray(c.tags) ? c.tags : ['弹药'],
                        effects: c.effectsDesc ? { 补给说明: c.effectsDesc } : {},
                        detail: c.effectsDesc || '',
                        arcMaterials: Array.isArray(c.arcMaterials) ? c.arcMaterials : [],
                    };
                }
            }
            count = Object.keys(host.__WNS_BLUEPRINT_CODEX__).length;
        } catch {
            // ignore
        }
    }
    return count;
}

export async function hydrateBlueprintCodexCache(ctx, blueprints = [], { mvuStatData = null, stRequestHeaders = null } = {}) {
    const specsMap = {};
    if (ctx && ctx.characterId !== undefined && ctx.characterId !== null) {
        const charObj = ctx.characters?.[ctx.characterId];
        if (charObj) {
            const wbName = buildCharacterBlueprintWbName(charObj.name || charObj.avatar);
            const wiApi = await importWorldInfoApi();
            let worldData = null;
            if (wiApi?.loadWorldInfo) {
                try {
                    worldData = await wiApi.loadWorldInfo(wbName);
                } catch {
                    worldData = null;
                }
            }
            if (!worldData || !worldData.entries) {
                worldData = await fetchWorldInfoJson(wbName, stRequestHeaders).catch(() => null);
            }
            for (const entry of Object.values(worldData?.entries || {})) {
                const parsed = parseWnsSpecFromEntryContent(entry?.content);
                if (parsed?.name) {
                    specsMap[parsed.name] = parsed;
                }
            }
        }
    }
    for (const bp of (Array.isArray(blueprints) ? blueprints : [])) {
        const targetName = String(bp?.targetName || bp?.name || '').trim();
        if (!targetName || specsMap[targetName]) continue;
        const entry = buildBlueprintCodexEntry(bp, { mvuStatData });
        const parsed = parseWnsSpecFromEntryContent(entry.content);
        if (parsed?.name) specsMap[parsed.name] = parsed;
    }
    const total = publishBlueprintCodexToWindow(specsMap);
    return { ok: true, count: total };
}

export async function syncBlueprintToCharacterWorldbook(ctx, bp, { mvuStatData = null, stRequestHeaders = null } = {}) {
    if (!bp) return { ok: false, reason: '无效图纸' };
    const ensureRes = await ensureCharacterBlueprintWorldbook(ctx, { stRequestHeaders });
    if (!ensureRes.ok) return ensureRes;

    const wbName = ensureRes.worldName;
    const wiApi = await importWorldInfoApi();

    let worldData = null;
    if (wiApi?.loadWorldInfo) {
        try {
            worldData = await wiApi.loadWorldInfo(wbName);
        } catch {
            worldData = null;
        }
    }
    if (!worldData || !worldData.entries) {
        worldData = await fetchWorldInfoJson(wbName, stRequestHeaders);
    }
    if (!worldData || typeof worldData !== 'object') {
        worldData = { entries: {} };
    }

    const entry = buildBlueprintCodexEntry(bp, { mvuStatData });
    const { worldData: nextData, uid, updated } = upsertBlueprintEntryInWorldData(worldData, entry);

    if (wiApi?.saveWorldInfo) {
        await wiApi.saveWorldInfo(wbName, nextData, true);
    } else {
        await saveWorldInfoViaApi(wbName, nextData, stRequestHeaders);
    }

    const parsed = parseWnsSpecFromEntryContent(entry.content);
    if (parsed?.name) publishBlueprintCodexToWindow({ [parsed.name]: parsed });

    return { ok: true, worldName: wbName, entryComment: entry.comment, uid, updated };
}

export async function syncAllBlueprintsToCharacterWorldbook(ctx, blueprints, { mvuStatData = null, stRequestHeaders = null } = {}) {
    const list = Array.isArray(blueprints) ? blueprints : [];
    if (list.length === 0) return { ok: false, reason: '暂无已学图纸' };

    const ensureRes = await ensureCharacterBlueprintWorldbook(ctx, { stRequestHeaders });
    if (!ensureRes.ok) return ensureRes;

    const wbName = ensureRes.worldName;
    const wiApi = await importWorldInfoApi();

    let worldData = null;
    if (wiApi?.loadWorldInfo) {
        try {
            worldData = await wiApi.loadWorldInfo(wbName);
        } catch {
            worldData = null;
        }
    }
    if (!worldData || !worldData.entries) {
        worldData = await fetchWorldInfoJson(wbName, stRequestHeaders);
    }
    if (!worldData || typeof worldData !== 'object') {
        worldData = { entries: {} };
    }

    const specsMap = {};
    for (const bp of list) {
        const entry = buildBlueprintCodexEntry(bp, { mvuStatData });
        upsertBlueprintEntryInWorldData(worldData, entry);
        const parsed = parseWnsSpecFromEntryContent(entry.content);
        if (parsed?.name) specsMap[parsed.name] = parsed;
    }

    if (wiApi?.saveWorldInfo) {
        await wiApi.saveWorldInfo(wbName, worldData, true);
    } else {
        await saveWorldInfoViaApi(wbName, worldData, stRequestHeaders);
    }

    publishBlueprintCodexToWindow(specsMap);

    return { ok: true, worldName: wbName, count: list.length };
}
