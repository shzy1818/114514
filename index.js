import {
    EXTENSION_KEY,
    RARITY_META,
    SKILL_CATEGORIES,
    ITEM_CATEGORIES,
    SHOP_CATEGORIES,
    EQUIPPABLE_CATEGORIES,
    GACHA_THEMES,
    DEFAULT_ATTRIBUTES,
    ensureState,
    createDefaultState,
    getRealmTitle,
    getLevelUpCost,
    levelUpCharacter,
    allocateAttribute,
    getSkillUpgradeCost,
    upgradeSkill,
    learnOrUpgradeSkill,
    getAllShopItems,
    buyShopItem,
    syncSupplyCatalogFromStateAndMvu,
    useInventoryItem,
    getRecycleValue,
    recycleInventoryItem,
    getEffectiveAttributes,
    getEquipActionLabels,
    craftFromBlueprint,
    togglePinShopItem,
    clearUnpinnedShopItems,
    addGeneratedShopItems,
    previewGachaRoll,
    commitSubApiGacha,
    applySystemTags,
    restoreSnapshot,
    buildSystemPromptText,
    parseSystemTags,
    extractPlotTriggerTags,
    addStructuredQuest,
    addStructuredAchievement,
    addLog,
    uid,
    getTitleEffect,
} from './core.js';
import {
    SUB_API_PROVIDERS,
    AUTO_JUDGE_MODES,
    OPENAI_PRESET_ENDPOINTS,
    ensureSubApiSettings,
    fetchSubApiModels,
    callSubApi,
    testSubApiConnection,
    buildTurnJudgeMessages,
    buildQuestGenMessages,
    buildAchievementGenMessages,
    buildShopGenMessages,
    buildGachaForgeMessages,
    buildSkillComprehendMessages,
    SUBAPI_SKILL_DEDUCE_COST,
    buildSystemAskMessages,
    parseSubApiItemsPayload,
    parseSubApiSkillPayload,
    parseSubApiSkillCandidatesPayload,
    parseQuestGenJson,
    parseAchievementGenJson,
    buildBuildingFacilityGenMessages,
    parseBuildingFacilityGenJson,
    hasSystemTags,
    detectBoundWorldbookName,
    fetchAvailableWorldbookNames,
    loadBoundWorldbookRules,
    clearWorldbookRuleCache,
} from './sub_api.js';
import {
    JMZQ_SPECIAL_KEYS,
    MVU_EMERGENCY_ACTIONS,
    MVU_FOUNDATION_SKILLS,
    MVU_FOUNDATION_SKILL_COST,
    MVU_TACTICAL_UNLOCK_COST,
    MVU_TRAIT_AWAKEN_COST,
    findLatestMvuRecord,
    commitMvuRecord,
    isInternalMvuCommit,
    extractJmzqDigest,
    allocateMvuSpecial,
    applyMvuEmergencyAction,
    upgradeMvuSkill,
    learnMvuFoundationSkill,
    unlockMvuTacticalMove,
    upgradeMvuCustomTrait,
    awakenMvuTraitActiveMove,
    awakenMatterReconstructMove,
    upgradeMatterReconstruct,
    transferItemToMvu,
    transferAllBagItemsToMvu,
    syncQuestsAndAchievementsToMvu,
    syncMvuVariableProgress,
    materializeItemToMvu,
    materializeSkillToMvu,
    syncMvuCompletedTasks,
    syncActiveTitleToMvu,
    MVU_NEGATIVE_TRAIT_PURGE_COST,
    MVU_GUN_SILENCE_PURGE_COST,
    purgeMvuNegativeTrait,
    purgeGunSilenceCurse,
    deployBuildingBeaconToMvu,
    MVU_SHELTER_UPGRADE_SPECS,
    upgradeMvuShelterAttr,
    upgradeMvuCampBuilding,
    applyMvuBuildingFacility,
    editMvuHostStats,
    editMvuNativeSkill,
    editMvuCustomTrait,
    editMvuShelter,
    editMvuCampBuilding,
} from './mvu_bridge.js';
import {
    ensureCharacterBlueprintWorldbook,
    syncBlueprintToCharacterWorldbook,
    syncAllBlueprintsToCharacterWorldbook,
    buildCharacterBlueprintWbName,
    hydrateBlueprintCodexCache,
} from './blueprint_codex.js';

let activeTab = 'status';
let activeEditor = null;
let activeSkillFilter = 'all';
let skillGenHint = '';
let skillGenCat = 'auto';
let skillCandidates = [];
let skillDeduceStatus = null;
let achGenHint = '';
let activeShopCategory = '全部';
let shopSearchQuery = '';
let shopSearchCat = '全部';
let shopSearchTier = 'gradient';
let buildingFacilityQuery = '';
let buildingTargetValue = '';
let buildingFacilityOptions = [];
let buildingFacilityStatus = null;
let gachaThemeId = 'all';
let gachaWishKeyword = '';
let bagFilter = '全部';
let craftUseMaterial = false;
let lastGachaResults = [];
let subApiBusy = false;
let mvuTransferBusy = false;
let showSubApiKey = false;
let subApiTestStatus = null; // { ok: boolean, message: string } | null
let shopSearchStatus = null; // { ok: boolean, message: string } | null
let wbRuleStatus = null; // { ok: boolean, worldName: string, matchedComments: string[], charCount: number } | null
let availableWorldbookList = [];
let subApiAskAnswer = '';
let questGenHint = '';
let subApiModelFilter = '';
let stPromptFn = null;
let stRequestHeadersFn = null;
let stPromptTypes = { NONE: -1, IN_PROMPT: 0, IN_CHAT: 1, BEFORE_PROMPT: 2 };
let stPromptRoles = { SYSTEM: 0, USER: 1, ASSISTANT: 2 };

function getSTContext() {
    return globalThis.SillyTavern?.getContext?.() || null;
}

async function resolvePromptApi() {
    const ctx = getSTContext();
    if (typeof ctx?.getRequestHeaders === 'function') {
        stRequestHeadersFn = ctx.getRequestHeaders;
    }
    if (ctx?.setExtensionPrompt) {
        stPromptFn = ctx.setExtensionPrompt;
        if (ctx.extension_prompt_types) stPromptTypes = ctx.extension_prompt_types;
        if (ctx.extension_prompt_roles) stPromptRoles = ctx.extension_prompt_roles;
        if (stRequestHeadersFn) return;
    }
    const candidates = ['/script.js', '../../../script.js', '../../../../script.js'];
    for (const path of candidates) {
        try {
            const mod = await import(path);
            if (!stPromptFn && typeof mod.setExtensionPrompt === 'function') {
                stPromptFn = mod.setExtensionPrompt;
                if (mod.extension_prompt_types) stPromptTypes = mod.extension_prompt_types;
                if (mod.extension_prompt_roles) stPromptRoles = mod.extension_prompt_roles;
            }
            if (!stRequestHeadersFn && typeof mod.getRequestHeaders === 'function') {
                stRequestHeadersFn = mod.getRequestHeaders;
            }
            if (stPromptFn && stRequestHeadersFn) return;
        } catch {
            // 忽略路径探测失败，继续尝试下一个候选路径
        }
    }
}

function getGlobalSettings() {
    const ctx = getSTContext();
    if (!ctx) {
        globalThis.__wnsFallbackSettings = globalThis.__wnsFallbackSettings || {
            enabled: true,
            prettifyChatTags: true,
            showFab: true,
            promptDepth: 1,
            subApi: ensureSubApiSettings(null),
        };
        globalThis.__wnsFallbackSettings.subApi = ensureSubApiSettings(globalThis.__wnsFallbackSettings.subApi);
        return globalThis.__wnsFallbackSettings;
    }
    ctx.extensionSettings[EXTENSION_KEY] = ctx.extensionSettings[EXTENSION_KEY] || {
        enabled: true,
        prettifyChatTags: true,
        showFab: true,
        promptDepth: 1,
        autoSyncMvu: true,
        subApi: ensureSubApiSettings(null),
    };
    if (ctx.extensionSettings[EXTENSION_KEY].autoSyncMvu === undefined) {
        ctx.extensionSettings[EXTENSION_KEY].autoSyncMvu = true;
    }
    ctx.extensionSettings[EXTENSION_KEY].subApi = ensureSubApiSettings(
        ctx.extensionSettings[EXTENSION_KEY].subApi,
    );
    return ctx.extensionSettings[EXTENSION_KEY];
}

async function getBoundWbRulesText(cfg, forceRefresh = false) {
    if (!cfg || cfg.wbBindEnabled === false) {
        wbRuleStatus = null;
        return '';
    }
    const ctx = getSTContext();
    const res = await loadBoundWorldbookRules(cfg, {
        stContext: ctx,
        stRequestHeaders: stRequestHeadersFn,
        forceRefresh,
    });
    wbRuleStatus = res;
    return res?.ok ? res.text : '';
}

function getMvuDigestSafe() {
    const rec = findLatestMvuRecord(getSTContext());
    return rec?.bundle?.stat_data ? extractJmzqDigest(rec.bundle.stat_data, getState()) : null;
}

async function tryAutoSyncSkillToMvu(skill, { force = false } = {}) {
    const settings = getGlobalSettings();
    if (!force && !settings.autoSyncMvu) return null;
    const ctx = getSTContext();
    const rec = findLatestMvuRecord(ctx);
    if (!rec?.bundle?.stat_data) return null;
    const res = materializeSkillToMvu(rec.bundle.stat_data, skill);
    if (res.ok) {
        await commitMvuRecord(rec, ctx);
    }
    return res;
}

async function tryAutoSyncItemToMvu(item, { force = false, qty = 1 } = {}) {
    const settings = getGlobalSettings();
    if (!force && !settings.autoSyncMvu) return null;
    const ctx = getSTContext();
    const rec = findLatestMvuRecord(ctx);
    if (!rec?.bundle?.stat_data) return null;
    const res = materializeItemToMvu(rec.bundle.stat_data, item, { qty });
    if (res.ok) {
        await commitMvuRecord(rec, ctx);
    }
    return res;
}

function getSubApiConfig() {
    return getGlobalSettings().subApi;
}

function saveGlobalSettings() {
    const ctx = getSTContext();
    ctx?.saveSettingsDebounced?.();
}

function getState() {
    const ctx = getSTContext();
    const hostName = ctx?.name1 || '宿主';
    if (!ctx?.chatMetadata) {
        globalThis.__wnsFallbackState = ensureState(globalThis.__wnsFallbackState, hostName);
        return globalThis.__wnsFallbackState;
    }
    ctx.chatMetadata[EXTENSION_KEY] = ensureState(ctx.chatMetadata[EXTENSION_KEY], hostName);
    return ctx.chatMetadata[EXTENSION_KEY];
}

async function persistState() {
    const ctx = getSTContext();
    syncExtensionPrompt();
    updateFabBadge();
    if (ctx?.saveMetadata) {
        try {
            await ctx.saveMetadata();
        } catch (err) {
            console.warn('[万界至高系统] saveMetadata 失败:', err);
        }
    }
}

function syncExtensionPrompt() {
    if (!stPromptFn) return;
    const settings = getGlobalSettings();
    const state = getState();
    if (!settings.enabled || !state.enabled) {
        stPromptFn(EXTENSION_KEY, '', stPromptTypes.NONE, 0);
        return;
    }
    const subCfg = getSubApiConfig();
    const mvuDigest = getMvuDigestSafe();
    const text = buildSystemPromptText(state, {
        mvuLinked: Boolean(mvuDigest),
        subApiExclusive: false,
        plotAutoTrigger: Boolean(subCfg.enabled && subCfg.allowPlotAutoTrigger),
    });
    stPromptFn(
        EXTENSION_KEY,
        text,
        stPromptTypes.IN_CHAT,
        Number(settings.promptDepth) || 1,
        false,
        stPromptRoles.SYSTEM,
    );
}

// ==================== UI 浮层通知 ====================

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function showToast(text, title = '【叮！】') {
    let container = document.getElementById('st-wn-sys-toasts');
    if (!container) {
        container = document.createElement('div');
        container.id = 'st-wn-sys-toasts';
        document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = 'wns-toast';
    el.innerHTML = `<span class="wns-toast-title">${escapeHtml(title)}</span><span>${escapeHtml(text)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.3s';
        setTimeout(() => el.remove(), 320);
    }, 3800);
}

function updateFabBadge() {
    const fab = document.getElementById('st-wn-sys-fab');
    if (!fab) return;
    const settings = getGlobalSettings();
    fab.style.display = settings.showFab ? 'flex' : 'none';
    const state = getState();
    const badge = fab.querySelector('.wns-fab-badge');
    const lvLabel = fab.querySelector('.wns-fab-lv');
    if (lvLabel) lvLabel.textContent = `Lv.${state.level}`;
    if (badge) {
        if (state.freeAttrPoints > 0) {
            badge.textContent = `+${state.freeAttrPoints}`;
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
    }
}

// ==================== 模态窗与 7 大面板渲染 ====================

function openModal() {
    const modal = document.getElementById('st-wn-sys-modal');
    if (!modal) return;
    modal.classList.add('open');
    renderModal();
}

function closeModal() {
    activeEditor = null;
    const modal = document.getElementById('st-wn-sys-modal');
    modal?.classList.remove('open');
}

function appendTextToChatInput(text) {
    const ta = document.getElementById('send_textarea');
    if (!ta) return false;
    const clean = String(text || '').trim();
    if (!clean) return false;
    const existing = String(ta.value || '').trim();
    ta.value = existing ? `${existing}\n${clean}` : clean;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    ta.focus();
    return true;
}

function getSubApiBadgeInfo() {
    const cfg = getSubApiConfig();
    if (subApiBusy) return { cls: 'busy', label: '副API: 生成中...' };
    if (!cfg.enabled) return { cls: '', label: '副API: 未启用' };
    return { cls: 'active', label: '副API: 按需生成' };
}

function renderModal() {
    const modal = document.getElementById('st-wn-sys-modal');
    if (!modal || !modal.classList.contains('open')) return;

    const state = getState();
    const realm = getRealmTitle(state.level);
    const subBadge = getSubApiBadgeInfo();
    const mvuDigest = getMvuDigestSafe();
    const sysSkillNames = new Set(state.skills.map((s) => s.name));
    const nativeMvuSkillCount = mvuDigest
        ? mvuDigest.skills.filter((s) => !sysSkillNames.has(s.name)).length
            + mvuDigest.customTraits.filter((t) => !t.isSystemCreated).length
            + (mvuDigest.matterReconstruct?.enabled ? 1 : 0)
        : 0;
    const totalSkillTabCount = state.skills.length + nativeMvuSkillCount;
    const totalBuildingCount = mvuDigest ? ((mvuDigest.shelters?.length || 0) + (mvuDigest.camp?.buildings?.length || 0)) : 0;
    const tabs = [
        { id: 'status', label: '属性面板' },
        { id: 'skills', label: `技能/异能 (${totalSkillTabCount})` },
        { id: 'quests', label: '任务与成就' },
        { id: 'shop', label: '系统商城' },
        { id: 'building', label: `建筑升级 (${totalBuildingCount})` },
        { id: 'gacha', label: '幸运轮盘' },
        { id: 'bag', label: `系统背包 (${state.inventory.length})` },
        { id: 'subapi', label: '副API设置' },
        { id: 'logs', label: '日志与工具' },
    ];

    modal.innerHTML = `
        <div class="wns-window" role="dialog" aria-label="万界至高系统">
            <div class="wns-header">
                <div class="wns-brand">
                    <span class="wns-brand-title">万界至高系统</span>
                    <span class="wns-realm-tag">Lv.${state.level} · ${escapeHtml(realm)}</span>
                    <span class="wns-muted">【${escapeHtml(state.equippedTitle)}】</span>
                    ${mvuDigest ? `<span class="wns-subapi-badge active" data-tab="status" title="已深度联动《缄默之秋3.5》MVU变量">🧬 缄默之秋MVU: 已连接</span>` : ''}
                    <span class="wns-subapi-badge ${subBadge.cls}" data-tab="subapi" title="点击配置独立副 API">${escapeHtml(subBadge.label)}</span>
                </div>
                <div class="wns-resources">
                    <div class="wns-res-pill">通用经验 <span class="wns-res-val cyan">${state.exp}</span></div>
                    <div class="wns-res-pill">通用点 <span class="wns-res-val">${state.points}</span></div>
                    <div class="wns-res-pill">属性点 <span class="wns-res-val emerald">${state.freeAttrPoints}</span></div>
                    <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="host" title="直接编辑宿主数值、属性与称号">✏️ 改数值</button>
                    <button class="wns-btn" data-action="reset-win-pos" title="双击顶栏也可居中复位">居中</button>
                    <button class="wns-close-btn" data-action="close">关闭</button>
                </div>
            </div>
            <div class="wns-tabs">
                ${tabs.map((t) => `<button class="wns-tab ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${escapeHtml(t.label)}</button>`).join('')}
            </div>
            <div class="wns-body">
                ${renderTabBody(state)}
            </div>
            ${activeEditor ? renderEditorOverlay(state, activeEditor) : ''}
        </div>
    `;

    applyWindowPosition();
}

function renderTabBody(state) {
    switch (activeTab) {
        case 'status': return renderStatusTab(state);
        case 'skills': return renderSkillsTab(state);
        case 'quests': return renderQuestsTab(state);
        case 'shop': return renderShopTab(state);
        case 'building': return renderBuildingTab(state);
        case 'gacha': return renderGachaTab(state);
        case 'bag': return renderBagTab(state);
        case 'subapi': return renderSubApiTab(state);
        case 'logs': return renderLogsTab(state);
        default: return '';
    }
}

function formatAttrBonuses(bonuses) {
    if (!bonuses || typeof bonuses !== 'object') return '';
    return Object.entries(bonuses)
        .filter(([, v]) => Number(v) > 0)
        .map(([k, v]) => {
            const label = DEFAULT_ATTRIBUTES[k]?.name || k;
            return `<span class="wns-bonus-tag">${escapeHtml(label)}+${v}</span>`;
        })
        .join('');
}

function renderMvuSpecPreview(spec, { compact = false } = {}) {
    if (!spec || typeof spec !== 'object') return '';
    const tags = Array.isArray(spec.tags) ? spec.tags.filter(Boolean) : [];
    const effects = spec.effects && typeof spec.effects === 'object' ? Object.entries(spec.effects) : [];
    const cost = String(spec.cost || '').trim();
    const skillType = String(spec.skillType || '').trim();
    if (!tags.length && !effects.length && !cost && !skillType) return '';

    const metaParts = [];
    if (skillType) metaParts.push(`类型：${escapeHtml(skillType)}`);
    if (cost) metaParts.push(`消耗：${escapeHtml(cost)}`);

    const shownEffects = compact ? effects.slice(0, 2) : effects;
    const effHtml = shownEffects.map(([k, v]) => `<div><b style="color:#7dd3fc;">${escapeHtml(k)}</b>：${escapeHtml(String(v || ''))}</div>`).join('');
    const tagHtml = tags.length > 0
        ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;">${tags.map((t) => `<span style="padding:1px 5px;border-radius:4px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.25);color:#bae6fd;">${escapeHtml(String(t))}</span>`).join('')}</div>`
        : '';

    return `
        <div style="margin-top:6px;padding:6px 8px;border-radius:6px;background:rgba(15,23,42,0.55);border:1px solid rgba(56,189,248,0.22);font-size:11px;line-height:1.5;color:#cbd5e1;">
            ${metaParts.length > 0 ? `<div style="color:#93c5fd;margin-bottom:2px;">${metaParts.join(' · ')}</div>` : ''}
            ${effHtml}
            ${tagHtml}
        </div>
    `;
}

function renderMvuConsoleHtml(state, mvuDigest) {
    if (!mvuDigest) return '';
    const settings = getGlobalSettings();
    const c = mvuDigest.core;
    const sp = mvuDigest.special;
    const l = mvuDigest.load;
    return `
        <div class="wns-mvu-panel">
            <div class="wns-card-header">
                <span class="wns-card-title" style="color:var(--wns-emerald);">🧬 《缄默之秋3.5》MVU 实时桥接控制台（${escapeHtml(mvuDigest.worldPhase)}）</span>
                <label style="display:flex;align-items:center;gap:6px;font-size:11px;cursor:pointer;">
                    <input type="checkbox" data-action="mvu-toggle-autosync" ${settings.autoSyncMvu ? 'checked' : ''} />
                    <span style="color:#a7f3d0;">穿戴/使用/升级自动同步至角色卡MVU</span>
                </label>
            </div>
            <div class="wns-muted">
                📍 ${escapeHtml(mvuDigest.location || '未知地点')} | ⏰ ${escapeHtml(mvuDigest.time || '')} | 负重：<b>${l.weight}/${l.maxWeight}kg</b>（${escapeHtml(l.tier)}）
            </div>
            <div class="wns-vital-grid">
                <div class="wns-vital-pill"><span>❤️ 生命</span><b>${c.hp}/${c.hpMax}</b></div>
                <div class="wns-vital-pill"><span>⚡ 体力</span><b>${c.stamina}/${c.staminaMax}</b></div>
                <div class="wns-vital-pill"><span>🧠 精神SAN</span><b>${c.sanity}/${c.sanityMax}</b></div>
                <div class="wns-vital-pill"><span>🍖 饱食/饱水</span><b>${c.hunger} / ${c.thirst}</b></div>
                <div class="wns-vital-pill" style="${c.infection > 0 ? 'border-color:rgba(251,113,133,0.65);color:#fda4af;' : ''}"><span>☣️ COVID-30感染</span><b>${c.infection}%</b></div>
                <div class="wns-vital-pill"><span>🧼 卫生值</span><b>${c.hygiene}</b></div>
            </div>
            <div>
                <div class="wns-muted" style="margin-bottom:5px;">原卡 7 维 <b>SPECIAL</b>（可用自由属性点：<b style="color:var(--wns-emerald)">${state.freeAttrPoints}</b>，加点直接写入角色卡并同步生命/精神上限）</div>
                <div class="wns-special-grid">
                    ${JMZQ_SPECIAL_KEYS.map((item) => {
                        const val = sp[item.key] ?? 0;
                        const canAdd = state.freeAttrPoints >= 1;
                        return `
                            <div class="wns-special-cell" title="${escapeHtml(item.desc)}">
                                <div>
                                    <div style="font-size:11px;font-weight:700;color:var(--wns-cyan);">${item.key} · ${item.name}</div>
                                    <div style="font-size:14px;font-weight:800;">${val}</div>
                                </div>
                                <button class="wns-btn emerald" style="padding:3px 7px;" data-action="mvu-add-special" data-sp="${item.key}" ${canAdd ? '' : 'disabled'}>+1</button>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
            <div>
                <div class="wns-muted" style="margin-bottom:5px;">系统末日急救（消耗<b>通用点</b>直接修改角色卡 MVU 核心状态）</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${MVU_EMERGENCY_ACTIONS.map((act) => `
                        <button class="wns-btn ${act.id === 'purge_virus' ? 'rose' : 'gold'}" data-action="mvu-emergency" data-id="${act.id}" title="${escapeHtml(act.desc)}" ${state.points >= act.cost ? '' : 'disabled'}>
                            ${escapeHtml(act.label)} (${act.cost}点)
                        </button>
                    `).join('')}
                </div>
            </div>
            <div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(148,163,184,0.25);">
                <div class="wns-muted" style="margin-bottom:5px;">系统法则净化（删除负面特质 / 消除地狱模式【枪声寂灭】诅咒）</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    ${(mvuDigest.negativeTraits || []).length > 0
                        ? mvuDigest.negativeTraits.map((tr) => `
                            <button class="wns-btn rose" data-action="mvu-purge-neg-trait" data-trait="${escapeHtml(tr)}" title="从 MVU 特质栏永久删除负面特质【${escapeHtml(tr)}】" ${state.points >= MVU_NEGATIVE_TRAIT_PURGE_COST ? '' : 'disabled'}>
                                ✨ 净化「${escapeHtml(tr)}」(${MVU_NEGATIVE_TRAIT_PURGE_COST}点)
                            </button>
                        `).join('')
                        : '<span class="wns-muted" style="color:#6ee7b7;">当前无负面特质</span>'}
                    ${mvuDigest.gunSilencePurged
                        ? '<span class="wns-mvu-tag-pill" style="color:#6ee7b7;border-color:rgba(52,211,153,0.45);">✅ 【枪声寂灭】诅咒已永久消除</span>'
                        : `<button class="wns-btn gold" data-action="mvu-purge-gun-silence" title="写入 MVU 豁免特质并每轮注入至高法则覆写，永久免疫枪声寂灭热武器反噬与追踪印记" ${state.points >= MVU_GUN_SILENCE_PURGE_COST ? '' : 'disabled'}>
                            🔥 消除【枪声寂灭】诅咒 (${MVU_GUN_SILENCE_PURGE_COST}点)
                        </button>`}
                </div>
            </div>
        </div>
    `;
}

function renderStatusTab(state) {
    const cost = getLevelUpCost(state.level);
    const pct = Math.min(100, Math.round((state.exp / cost) * 100));
    const canLvUp = state.exp >= cost;
    const realm = getRealmTitle(state.level);
    const activeLoadout = state.inventory.filter((it) => it.equipped);
    const mvuDigest = getMvuDigestSafe();

    return `
        ${mvuDigest ? renderMvuConsoleHtml(state, mvuDigest) : `
            <div class="wns-card" style="margin-bottom:14px;border-color:rgba(251,191,36,0.4);">
                <div class="wns-card-header">
                    <span class="wns-card-title" style="color:var(--wns-gold);">🧬 等待连接《缄默之秋3.5》MVU 属性面板</span>
                </div>
                <div class="wns-muted">当前对话尚未检测到角色卡 MVU <code>stat_data</code>（开局生成首条回复后将自动连接）。已移除重复的六维属性面板，自由属性点将直接作用于角色卡 7 维 <b>SPECIAL</b>。</div>
            </div>
        `}
        <div class="wns-grid-2" style="margin-bottom: 14px;">
            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">宿主：${escapeHtml(state.hostName || '宿主')}</span>
                    <div style="display:flex;align-items:center;gap:6px;">
                        <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="host">✏️ 编辑数值</button>
                        <span class="wns-realm-tag">${escapeHtml(realm)}</span>
                    </div>
                </div>
                <div class="wns-muted">当前等级：<b>Lv.${state.level}</b>（每升 1 级固定获得 +1 自由属性点，直接强化 MVU SPECIAL）</div>
                <div class="wns-progress-wrap"><div class="wns-progress-bar" style="width:${pct}%"></div></div>
                <div class="wns-card-header">
                    <span class="wns-muted">升级所需通用经验：${state.exp} / ${cost}</span>
                    <button class="wns-btn gold" data-action="level-up" ${canLvUp ? '' : 'disabled'}>消耗 ${cost} 经验升级</button>
                </div>
            </div>
            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">生涯战绩与称号</span>
                    <span class="wns-muted">累计击杀：<b>${state.totalKills}</b></span>
                </div>
                <div class="wns-muted">累计消耗通用点：<b>${state.totalPointsSpent}</b> | 累计抽奖：<b>${state.gachaCount}</b> 次</div>
                <div style="display:flex;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap;">
                    <span class="wns-muted">佩戴称号：</span>
                    <select class="wns-select" data-action="equip-title">
                        ${state.titles.map((t) => {
                            const te = getTitleEffect(t);
                            return `<option value="${escapeHtml(t)}" ${t === state.equippedTitle ? 'selected' : ''}>${escapeHtml(t)}（${escapeHtml(te.summary)}）</option>`;
                        }).join('')}
                    </select>
                </div>
                <div class="wns-muted" style="color:var(--wns-gold);margin-top:4px;">✨ 当前称号效果：${escapeHtml(getTitleEffect(state.equippedTitle).summary)}</div>
            </div>
        </div>

        <div class="wns-card">
            <div class="wns-card-header">
                <span class="wns-card-title">系统已激活造物 / 暂存装备 (${activeLoadout.length})</span>
                <button class="wns-btn" data-action="goto-bag">前往系统背包 / 转移至终端</button>
            </div>
            ${activeLoadout.length === 0
                ? `<div class="wns-muted">系统造物可直接从「系统背包」一键转移至末世生存终端的 /装备 与 /物品 栏。</div>`
                : `<div class="wns-bonus-row">${activeLoadout.map((it) => `<span class="wns-bonus-tag" style="border-color:rgba(56,189,248,0.45);color:#bae6fd;background:rgba(56,189,248,0.12);">[${escapeHtml(it.category)}] ${escapeHtml(it.name)}</span>`).join('')}</div>`}
        </div>
    `;
}

function renderSkillsTab(state) {
    const filters = [
        { id: 'all', label: '全部' },
        { id: 'active', label: '主动技能' },
        { id: 'passive', label: '被动技能' },
        { id: 'ability', label: '异能/血统' },
    ];
    const list = state.skills.filter((s) => activeSkillFilter === 'all' || s.category === activeSkillFilter);
    const mvuDigest = getMvuDigestSafe();
    const hasMvu = Boolean(mvuDigest);
    const mvuSkillMap = new Map((mvuDigest?.skills || []).map((s) => [s.name, s]));
    const sysSkillNames = new Set(state.skills.map((s) => s.name));
    const nativeMvuSkills = (mvuDigest?.skills || []).filter((s) => !sysSkillNames.has(s.name));
    const nativeCustomTraits = (mvuDigest?.customTraits || []).filter((t) => !t.isSystemCreated);
    const unlearnedFoundations = MVU_FOUNDATION_SKILLS.filter((f) => !mvuSkillMap.has(f.name));
    const romanTiers = ['', 'I阶', 'II阶', 'III阶', 'IV阶', 'V阶'];

    const mvuSectionHtml = hasMvu ? `
        <div class="wns-mvu-panel">
            <div class="wns-card-header">
                <span class="wns-card-title" style="color:var(--wns-emerald);">🧬 《缄默之秋3.5》角色卡技能与异能直连强化台</span>
                <span class="wns-muted">当前可用通用经验：<b style="color:var(--wns-cyan)">${state.exp}</b></span>
            </div>

            <div style="margin-bottom:8px;">
                <div class="wns-muted" style="margin-bottom:6px;font-weight:700;color:#e0f2fe;">
                    角色卡现有技能（Lv.1 入门 ~ Lv.5 大师，直接联动卡内战斗命中/意图判定与行动选择器）
                </div>
                ${nativeMvuSkills.length === 0
                    ? `<div class="wns-muted">角色卡暂无独立原生技能（下方可直接灌顶基础技能，或由系统技能同步写入）。</div>`
                    : `<div class="wns-grid-2">
                        ${nativeMvuSkills.map((ms) => {
                            const pct = Math.min(100, Math.round((ms.level / 5) * 100));
                            const canUp = state.exp >= ms.upgradeCost;
                            const canUnlockTac = ms.type === '被动' && ms.level >= 2 && !ms.hasDerivedTactical;
                            const effEntries = Object.entries(ms.effects || {}).filter(([k, v]) => !k.startsWith('_') && v);
                            return `
                                <div class="wns-card" style="background:rgba(15,23,42,0.72);border-color:${ms.type === '主动' ? 'rgba(251,191,36,0.45)' : 'rgba(56,189,248,0.35)'};">
                                    <div class="wns-card-header">
                                        <span class="wns-card-title">${escapeHtml(ms.name)} <span style="color:var(--wns-cyan)">Lv.${ms.level}</span></span>
                                        <span class="wns-skill-rank-badge ${ms.type === '主动' ? 'active' : ''}">${escapeHtml(ms.rank)} · ${escapeHtml(ms.category)}(${escapeHtml(ms.type)})</span>
                                    </div>
                                    <div class="wns-progress-wrap" style="height:6px;margin:2px 0 6px;"><div class="wns-progress-bar" style="width:${pct}%"></div></div>
                                    ${ms.cost ? `<div class="wns-muted" style="color:var(--wns-gold);">消耗：${escapeHtml(ms.cost)}</div>` : ''}
                                    ${ms.tags.length > 0 ? `<div class="wns-bonus-row">${ms.tags.map((t) => `<span class="wns-mvu-tag-pill">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
                                    ${effEntries.map(([k, v]) => `<div class="wns-muted" style="color:#bae6fd;"><b>[${escapeHtml(k)}]</b> ${escapeHtml(String(v))}</div>`).join('')}
                                    <div class="wns-muted">${escapeHtml(ms.desc || '角色卡原生技能。')}</div>
                                    <div class="wns-card-header" style="margin-top:auto;padding-top:4px;">
                                        <span class="wns-muted">升级需 ${ms.upgradeCost} 经验</span>
                                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                            <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="mvu-skill" data-edit-name="${escapeHtml(ms.name)}">✏️ 编辑</button>
                                            ${canUnlockTac ? `<button class="wns-btn" data-action="mvu-unlock-tactical" data-name="${escapeHtml(ms.name)}" ${state.exp >= MVU_TACTICAL_UNLOCK_COST ? '' : 'disabled'}>⚡ 领悟战术招式 (${MVU_TACTICAL_UNLOCK_COST})</button>` : ''}
                                            <button class="wns-btn gold" data-action="mvu-upgrade-skill" data-name="${escapeHtml(ms.name)}" ${canUp ? '' : 'disabled'}>
                                                经验升级 (${ms.upgradeCost})
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>`}
            </div>

            ${mvuDigest?.matterReconstruct?.enabled ? (() => {
                const mr = mvuDigest.matterReconstruct;
                const canUp = state.exp >= mr.upgradeCost;
                const permDone = Object.entries(mr.permBoosts || {}).filter(([, v]) => Boolean(v)).map(([k]) => k);
                return `
                    <div style="margin-bottom:8px;">
                        <div class="wns-muted" style="margin-bottom:6px;font-weight:700;color:#67e8f9;">
                            扩展内容专属异能（【金手指】质形重构 · 亚空间与图谱库实时读取）
                        </div>
                        <div class="wns-card" style="background:rgba(12,24,38,0.82);border-color:rgba(34,211,238,0.5);">
                            <div class="wns-card-header">
                                <span class="wns-card-title" style="color:#67e8f9;">⚛️ 【扩展异能】质形重构（分解/解析/重构）</span>
                                <span class="wns-rarity" style="color:#22d3ee;">${mr.awakened ? `已觉醒 · ${romanTiers[mr.tier] || `${mr.tier}阶`}` : '未觉醒'}</span>
                            </div>
                            <div class="wns-muted">
                                亚空间材料总重：<b>${mr.totalKg} KG</b>
                                ${mr.materials.length > 0 ? ` · ${mr.materials.map((m) => `<span class="wns-mvu-tag-pill">${escapeHtml(m.name)} ${m.kg}kg</span>`).join(' ')}` : '（暂无库存材料）'}
                            </div>
                            <div class="wns-muted">
                                已收录图谱 (${mr.blueprints.length})：${mr.blueprints.length > 0 ? mr.blueprints.map((b) => `<span class="wns-mvu-tag-pill" title="${escapeHtml(b.output)}">${escapeHtml(b.name)}[${escapeHtml(b.quality)}]</span>`).join(' ') : '无'}
                            </div>
                            ${permDone.length > 0 ? `<div class="wns-muted" style="color:var(--wns-emerald);">永久基因增幅已完成：${permDone.join('、')}</div>` : ''}
                            <div class="wns-card-header" style="margin-top:auto;padding-top:4px;">
                                <span class="wns-muted">进化需 ${mr.upgradeCost} 经验</span>
                                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                    ${!mr.hasActiveMove
                                        ? `<button class="wns-btn" data-action="mvu-awaken-mr" ${state.exp >= MVU_TRAIT_AWAKEN_COST ? '' : 'disabled'}>⚔️ 具现战斗招式 (${MVU_TRAIT_AWAKEN_COST})</button>`
                                        : `<span class="wns-mvu-tag-pill" style="color:#a7f3d0;border-color:rgba(52,211,153,0.45);">✓ 已具现「质形重构·瞬息解构」</span>`}
                                    <button class="wns-btn gold" data-action="mvu-upgrade-mr" ${canUp ? '' : 'disabled'}>
                                        经验进化 (${mr.upgradeCost})
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            })() : ''}

            ${nativeCustomTraits.length > 0 ? `
                <div style="margin-bottom:8px;">
                    <div class="wns-muted" style="margin-bottom:6px;font-weight:700;color:#e9d5ff;">
                        角色卡原生异能 / 自定义特质（可消耗经验进化阶位并具现为主动战斗招式）
                    </div>
                    <div class="wns-grid-2">
                        ${nativeCustomTraits.map((tr) => {
                            const canUp = state.exp >= tr.upgradeCost;
                            return `
                                <div class="wns-card" style="background:rgba(24,18,43,0.72);border-color:rgba(192,132,252,0.5);">
                                    <div class="wns-card-header">
                                        <span class="wns-card-title" style="color:#e9d5ff;">${escapeHtml(tr.key)}</span>
                                        <span class="wns-rarity" style="color:#c084fc;">${romanTiers[tr.tier] || `${tr.tier}阶`}</span>
                                    </div>
                                    ${tr.attrMod ? `<div class="wns-muted" style="color:var(--wns-emerald);">属性修正：<b>${escapeHtml(tr.attrMod)}</b></div>` : ''}
                                    ${tr.combatEffect ? `<div class="wns-muted" style="color:#fde68a;">常驻：${escapeHtml(tr.combatEffect)}</div>` : ''}
                                    <div class="wns-muted" style="max-height:76px;overflow:auto;">${escapeHtml(tr.desc)}</div>
                                    <div class="wns-card-header" style="margin-top:auto;padding-top:4px;">
                                        <span class="wns-muted">进化需 ${tr.upgradeCost} 经验</span>
                                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                            <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="mvu-trait" data-edit-name="${escapeHtml(tr.key)}">✏️ 编辑</button>
                                            ${!tr.hasActiveMove
                                                ? `<button class="wns-btn" data-action="mvu-awaken-trait-move" data-key="${escapeHtml(tr.key)}" ${state.exp >= MVU_TRAIT_AWAKEN_COST ? '' : 'disabled'}>⚔️ 具现战斗招式 (${MVU_TRAIT_AWAKEN_COST})</button>`
                                                : `<span class="wns-mvu-tag-pill" style="color:#a7f3d0;border-color:rgba(52,211,153,0.45);">✓ 已具现主动招式</span>`}
                                            <button class="wns-btn gold" data-action="mvu-upgrade-trait" data-key="${escapeHtml(tr.key)}" ${canUp ? '' : 'disabled'}>
                                                经验进化 (${tr.upgradeCost})
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : ''}

            ${unlearnedFoundations.length > 0 ? `
                <div>
                    <div class="wns-muted" style="margin-bottom:5px;">📚 <b>末日基础战斗/生存技能一键灌顶</b>（消耗 <b>${MVU_FOUNDATION_SKILL_COST}</b> 通用经验直接入门 Lv.1，消除未受训命中-2劣势）</div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${unlearnedFoundations.map((f) => `
                            <button class="wns-btn emerald" data-action="mvu-learn-foundation" data-name="${escapeHtml(f.name)}" title="${escapeHtml(f.desc)}" ${state.exp >= MVU_FOUNDATION_SKILL_COST ? '' : 'disabled'}>
                                + ${escapeHtml(f.name)} (${escapeHtml(f.category)} · ${MVU_FOUNDATION_SKILL_COST}经验)
                            </button>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
        </div>
    ` : '';

    return `
        <div class="wns-search-terminal" style="margin-bottom:12px;">
            <div class="wns-card-header">
                <span class="wns-card-title" style="color:var(--wns-cyan);">⚡ 系统技能推演终端（消耗通用经验，由副API结合剧情领悟新技能/异能）</span>
                <span class="wns-muted">可用经验：<b style="color:var(--wns-cyan)">${state.exp}</b></span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <input id="wns-skill-hint-input" class="wns-input" style="flex:2;min-width:200px;" value="${escapeHtml(skillGenHint)}" placeholder="可选期望方向（如：近战反制格斗 / 热兵器精准点射 / 精神抗性被动 / 念动力异能）" />
                <select id="wns-skill-cat-select" class="wns-select">
                    <option value="auto" ${skillGenCat === 'auto' ? 'selected' : ''}>自动推演类别</option>
                    <option value="active" ${skillGenCat === 'active' ? 'selected' : ''}>主动技能 (战技)</option>
                    <option value="passive" ${skillGenCat === 'passive' ? 'selected' : ''}>被动技能 (专精)</option>
                    <option value="ability" ${skillGenCat === 'ability' ? 'selected' : ''}>异能 / 血统</option>
                </select>
                <button class="wns-btn gold" data-action="subapi-comprehend-skill" ${subApiBusy ? 'disabled' : ''}>
                    ${subApiBusy ? '推演中...' : `🔍 推演候选技能（选定领悟消耗 ${SUBAPI_SKILL_DEDUCE_COST} 经验）`}
                </button>
                ${skillCandidates.length > 0 ? `<button class="wns-btn rose" data-action="clear-skill-candidates">🧹 清空候选</button>` : ''}
            </div>
            ${skillDeduceStatus ? `
                <div class="wns-status-banner ${skillDeduceStatus.ok ? 'ok' : 'err'}" style="margin-top:6px;">
                    ${escapeHtml(skillDeduceStatus.message)}
                </div>
            ` : ''}
            ${skillCandidates.length > 0 ? `
                <div class="wns-grid" style="margin-top:8px;">
                    ${skillCandidates.map((cand) => {
                        const meta = RARITY_META[cand.rarity] || RARITY_META['稀有'];
                        const catLabel = /被动|passive/i.test(cand.category) ? '被动专精' : /异能|ability|血统/i.test(cand.category) ? '异能血统' : '主动战技';
                        const canAdopt = state.exp >= SUBAPI_SKILL_DEDUCE_COST;
                        return `
                            <div class="wns-card" style="border-color:${meta.color}66;">
                                <div class="wns-card-header">
                                    <span class="wns-card-title">${escapeHtml(cand.name)}</span>
                                    <span class="wns-rarity" style="color:${meta.color}">${escapeHtml(catLabel)} · ${escapeHtml(cand.rarity)}</span>
                                </div>
                                <div class="wns-muted">${escapeHtml(cand.desc || '系统推演技能')}</div>
                                ${renderMvuSpecPreview(cand.mvuSpec)}
                                <div style="margin-top:auto;display:flex;gap:6px;flex-wrap:wrap;">
                                    <button class="wns-btn emerald" data-action="adopt-deduced-skill" data-id="${cand.id}" ${canAdopt ? '' : 'disabled'}>✨ 领悟习得 (${SUBAPI_SKILL_DEDUCE_COST}经验)</button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : ''}
        </div>

        ${mvuSectionHtml}

        <div class="wns-toolbar">
            <div class="wns-filter-group">
                ${filters.map((f) => `<button class="wns-btn ${activeSkillFilter === f.id ? 'gold' : ''}" data-action="filter-skill" data-filter="${f.id}">${f.label}</button>`).join('')}
            </div>
            <span class="wns-muted">万界系统技能库（无等级上限）：升级自动同步增强角色卡 MVU 技能</span>
        </div>
        ${list.length === 0 ? `<div class="wns-card"><div class="wns-muted">暂无系统独立技能。可通过上方「技能推演终端」、商城购买秘籍或幸运轮盘抽取获得！</div></div>` : `
            <div class="wns-grid-2">
                ${list.map((sk) => {
                    const meta = RARITY_META[sk.rarity] || RARITY_META['普通'];
                    const cost = getSkillUpgradeCost(sk, state);
                    const canUp = state.exp >= cost;
                    const linkedMvu = mvuSkillMap.get(sk.name);
                    return `
                        <div class="wns-card" style="border-color:${meta.color}55;">
                            <div class="wns-card-header">
                                <span class="wns-card-title">${escapeHtml(sk.name)} <span style="color:var(--wns-cyan)">Lv.${sk.level}</span></span>
                                <div style="display:flex;align-items:center;gap:6px;">
                                    ${linkedMvu ? `<span class="wns-mvu-tag-pill" style="color:#a7f3d0;border-color:rgba(52,211,153,0.45);">🧬 MVU Lv.${linkedMvu.level}</span>` : ''}
                                    <span class="wns-rarity" style="color:${meta.color}">${escapeHtml(sk.rarity)} · ${SKILL_CATEGORIES[sk.category]}</span>
                                </div>
                            </div>
                            <div class="wns-muted">${escapeHtml(sk.desc)}</div>
                            ${formatAttrBonuses(sk.attrBonuses) ? `<div class="wns-bonus-row">${formatAttrBonuses(sk.attrBonuses)}</div>` : ''}
                            ${renderMvuSpecPreview(linkedMvu ? { cost: linkedMvu.cost, skillType: linkedMvu.type, tags: linkedMvu.tags, effects: linkedMvu.effects } : sk.mvuSpec)}
                            <div class="wns-card-header" style="margin-top:auto;">
                                <span class="wns-muted">升级需 ${cost} 通用经验</span>
                                <div style="display:flex;gap:6px;">
                                    <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="skill" data-edit-id="${escapeHtml(sk.id)}">✏️ 编辑</button>
                                    ${hasMvu ? `<button class="wns-btn" data-action="mvu-sync-skill" data-id="${sk.id}" title="同步写入角色卡MVU技能与行动选择器">🧬 同步MVU</button>` : ''}
                                    <button class="wns-btn gold" data-action="upgrade-skill" data-id="${sk.id}" ${canUp ? '' : 'disabled'}>
                                        经验升级
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `}
    `;
}

function renderQuestsTab(state) {
    const activeQuests = state.quests.filter((q) => q.status === 'active');
    const historyQuests = state.quests.filter((q) => q.status !== 'active');
    const hasMvu = Boolean(getMvuDigestSafe());

    return `
        <div class="wns-card" style="margin-bottom:14px;">
            <div class="wns-card-header">
                <span class="wns-card-title">系统任务栏（进行中：${activeQuests.length}）</span>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="wns-muted">任务进度由<b>变量 AI (MVU)</b> 自动统计，副API仅按需生成新任务</span>
                    ${hasMvu ? `<button class="wns-btn" data-action="mvu-sync-progress-mirror" title="强制将当前任务与成就同步至变量AI统计表">🧬 同步至变量AI</button>` : ''}
                </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                <input id="wns-quest-hint-input" class="wns-input" style="flex:1;min-width:180px;" value="${escapeHtml(questGenHint)}" placeholder="可选：指定任务方向（如：探索地下实验室 / 复仇悬赏）" />
                <button class="wns-btn gold" data-action="subapi-gen-quest" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '生成中...' : '⚡ 副API生成剧情任务'}</button>
            </div>
            ${activeQuests.length === 0 ? `<div class="wns-muted">当前暂无进行中的系统任务。推进剧情或点击上方按钮由副API生成！</div>` : `
                <div class="wns-grid-2">
                    ${activeQuests.map((q) => `
                        <div class="wns-card" style="background:rgba(15,23,42,0.7);">
                            <div class="wns-card-header">
                                <span class="wns-card-title">【${escapeHtml(q.type)}】${escapeHtml(q.name)}</span>
                                <div style="display:flex;align-items:center;gap:6px;">
                                    ${q.progressText ? `<span class="wns-mvu-tag-pill" style="color:var(--wns-cyan);border-color:rgba(56,189,248,0.45);">进度：${escapeHtml(q.progressText)}</span>` : ''}
                                    <span class="wns-muted">${escapeHtml(q.createdAt || '')}</span>
                                </div>
                            </div>
                            <div class="wns-muted">${escapeHtml(q.desc)}</div>
                            ${q.progressNote ? `<div class="wns-muted" style="color:#a7f3d0;">变量AI记录：${escapeHtml(q.progressNote)}</div>` : ''}
                            <div class="wns-muted" style="color:var(--wns-gold);">
                                奖励：${q.rewards.exp ? `经验+${q.rewards.exp} ` : ''}${q.rewards.points ? `通用点+${q.rewards.points} ` : ''}${q.rewards.attrPoints ? `属性点+${q.rewards.attrPoints} ` : ''}${q.rewards.items?.length ? q.rewards.items.map((i) => `${i.name}×${i.count}`).join('、') : ''}
                            </div>
                            <div style="display:flex;gap:6px;margin-top:4px;">
                                <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="quest" data-edit-id="${escapeHtml(q.id || '')}" data-edit-name="${escapeHtml(q.name)}">✏️ 编辑</button>
                                <button class="wns-btn emerald" data-action="manual-quest-done" data-name="${escapeHtml(q.name)}">手动领奖完成</button>
                                <button class="wns-btn rose" data-action="manual-quest-fail" data-name="${escapeHtml(q.name)}">放弃/失败</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `}
            ${historyQuests.length > 0 ? `
                <details style="margin-top:6px;">
                    <summary class="wns-muted" style="cursor:pointer;">查看历史任务 (${historyQuests.length})</summary>
                    <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
                        ${historyQuests.slice(0, 15).map((q) => `
                            <div class="wns-muted">[${q.status === 'completed' ? '已完成' : '已失败'}] 【${escapeHtml(q.type)}】${escapeHtml(q.name)}</div>
                        `).join('')}
                    </div>
                </details>
            ` : ''}
        </div>

        <div class="wns-card">
            <div class="wns-card-header">
                <span class="wns-card-title">系统成就墙（${state.achievements.filter((a) => a.unlocked).length} / ${state.achievements.length}）</span>
                <span class="wns-muted">内置里程碑自动解锁，剧情专属成就进度由<b>变量 AI</b> 自动统计</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                <input id="wns-ach-hint-input" class="wns-input" style="flex:1;min-width:180px;" value="${escapeHtml(achGenHint)}" placeholder="可选：指定专属剧情成就方向（如：无伤击杀夜魔 / 拯救幸存者小队）" />
                <button class="wns-btn gold" data-action="subapi-gen-achievement" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '生成中...' : '🏆 副API生成专属剧情成就'}</button>
            </div>
            <div class="wns-grid-2">
                ${state.achievements.map((a) => `
                    <div class="wns-card" style="border-color:${a.unlocked ? 'rgba(251,191,36,0.6)' : 'rgba(148,163,184,0.2)'};opacity:${a.unlocked ? '1' : '0.78'};">
                        <div class="wns-card-header">
                            <span class="wns-card-title">${a.unlocked ? '🏆 ' : '🔒 '}${escapeHtml(a.name)}</span>
                            <div style="display:flex;align-items:center;gap:6px;">
                                <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="achievement" data-edit-id="${escapeHtml(a.id || '')}" data-edit-name="${escapeHtml(a.name)}">✏️ 编辑</button>
                                ${!a.unlocked && a.progressText ? `<span class="wns-mvu-tag-pill" style="color:var(--wns-cyan);border-color:rgba(56,189,248,0.45);">进度：${escapeHtml(a.progressText)}</span>` : ''}
                                <span class="wns-rarity" style="color:${a.unlocked ? '#fbbf24' : '#94a3b8'}">${a.unlocked ? '已达成' : '未解锁'}</span>
                            </div>
                        </div>
                        <div class="wns-muted">${escapeHtml(a.desc)}</div>
                        <div class="wns-muted">条件：${escapeHtml(a.conditionText)}</div>
                        ${a.progressNote ? `<div class="wns-muted" style="color:#a7f3d0;">变量AI记录：${escapeHtml(a.progressNote)}</div>` : ''}
                        <div class="wns-muted" style="color:var(--wns-cyan);">
                            奖励：${a.rewards?.exp ? `经验+${a.rewards.exp} ` : ''}${a.rewards?.points ? `通用点+${a.rewards.points} ` : ''}${a.rewards?.attrPoints ? `属性点+${a.rewards.attrPoints} ` : ''}${a.rewards?.title ? `称号【${escapeHtml(a.rewards.title)}】` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

function renderShopTab(state) {
    const mvuRec = findLatestMvuRecord(getSTContext());
    const syncRes = syncSupplyCatalogFromStateAndMvu(state, mvuRec?.bundle?.stat_data || null);
    if (syncRes.changed) {
        queueMicrotask(() => { persistState(); });
    }
    const allItems = getAllShopItems(state);
    const items = allItems.filter((it) => activeShopCategory === '全部' || it.category === activeShopCategory);
    const unpinnedCount = state.customShopItems.filter((x) => !x.pinned).length;

    return `
        <div class="wns-search-terminal">
            <div class="wns-card-header">
                <span class="wns-card-title" style="color:var(--wns-cyan);">✦ 轮回万界检索终端（副API实时生成）</span>
                <span class="wns-muted">可用通用点：<b style="color:var(--wns-gold)">${state.points}</b></span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <input id="wns-shop-search-input" class="wns-input" style="flex:2;min-width:210px;" value="${escapeHtml(shopSearchQuery)}" placeholder="输入期望的物品、型号或关键词（如：斯安威斯坦义体 / 浮空摩托 / 电磁步枪图纸 / 消音瞄具）" />
                <select id="wns-shop-search-cat" class="wns-select">
                    <option value="全部" ${shopSearchCat === '全部' ? 'selected' : ''}>自动匹配分类</option>
                    ${ITEM_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${shopSearchCat === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
                </select>
                <select id="wns-shop-search-tier" class="wns-select">
                    <option value="gradient" ${shopSearchTier === 'gradient' ? 'selected' : ''}>智能梯度 (平民~高阶)</option>
                    <option value="low" ${shopSearchTier === 'low' ? 'selected' : ''}>实用入门 (普通~精良)</option>
                    <option value="mid" ${shopSearchTier === 'mid' ? 'selected' : ''}>主力进阶 (稀有~史诗)</option>
                    <option value="high" ${shopSearchTier === 'high' ? 'selected' : ''}>顶级至宝 (传说~神话)</option>
                </select>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="wns-btn gold" data-action="subapi-search-shop" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '检索生成中...' : '🔍 副API检索生成'}</button>
                <button class="wns-btn" data-action="subapi-random-shop" ${subApiBusy ? 'disabled' : ''}>🎲 随机世界货架</button>
                ${unpinnedCount > 0 ? `<button class="wns-btn rose" data-action="clear-unpinned-shop">🧹 清空未锁定 (${unpinnedCount})</button>` : ''}
            </div>
            ${shopSearchStatus ? `
                <div class="wns-status-banner ${shopSearchStatus.ok ? 'ok' : 'err'}" style="margin-top:4px;">
                    ${escapeHtml(shopSearchStatus.message)}
                </div>
            ` : ''}
        </div>

        <div class="wns-toolbar">
            <div class="wns-filter-group">
                ${SHOP_CATEGORIES.map((c) => `<button class="wns-btn ${activeShopCategory === c ? 'gold' : ''}" data-action="filter-shop" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
            </div>
        </div>
        ${activeShopCategory === '弹药补给' ? `<div class="wns-muted" style="margin:-4px 0 10px 2px;color:#6ee7b7;">🔒 此处自动收录你已持有或采购过的武器、哨戒塔与载具所需弹药/能源，永久保留，不随商城刷新消失。</div>` : ''}

        <div class="wns-grid-3">
            ${items.map((item) => {
                const meta = RARITY_META[item.rarity] || RARITY_META['普通'];
                const bought = state.shopPurchaseCounts[item.id] || 0;
                const soldOut = item.limit > 0 && bought >= item.limit;
                const tEff = getTitleEffect(state.equippedTitle);
                const finalPrice = tEff.shopDiscount > 0 ? Math.max(1, Math.round(item.price * (1 - tEff.shopDiscount))) : item.price;
                const canBuy = !soldOut && state.points >= finalPrice;
                const isCustom = !item.permanentSupply && state.customShopItems.some((c) => c.id === item.id);
                const isEditableShopItem = isCustom || (state.supplyCatalog || []).some((c) => c.id === item.id);
                const bonusHtml = formatAttrBonuses(item.attrBonuses);
                return `
                    <div class="wns-card" style="border-color:${meta.color}55;">
                        <div class="wns-card-header">
                            <span class="wns-card-title">${escapeHtml(item.name)}</span>
                            <div style="display:flex;align-items:center;gap:4px;">
                                ${isEditableShopItem ? `<button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="shop-item" data-edit-id="${escapeHtml(item.id)}">✏️</button>` : ''}
                                ${item.permanentSupply ? `<span class="wns-mvu-tag-pill" style="color:#6ee7b7;border-color:rgba(52,211,153,0.45);">🔒 常驻补给</span>` : ''}
                                ${isCustom ? `<button class="wns-pin-btn ${item.pinned ? 'pinned' : ''}" data-action="toggle-pin-shop" data-id="${item.id}" title="锁定后下次检索不会被清理">${item.pinned ? '★已锁' : '☆锁定'}</button>` : ''}
                                <span class="wns-rarity" style="color:${meta.color}">${escapeHtml(item.rarity)}</span>
                            </div>
                        </div>
                        <div class="wns-muted" style="color:#7dd3fc;">[${escapeHtml(item.category)}]${(item.packQty || 1) > 1 ? ` · <b style="color:var(--wns-gold);">单次采购 ×${item.packQty}</b>` : ''}</div>
                        <div class="wns-muted">${escapeHtml(item.desc)}</div>
                        ${item.sourceItems && item.sourceItems.length > 0 ? `<div class="wns-muted" style="color:#93c5fd;">适配：${escapeHtml(item.sourceItems.join('、'))}</div>` : ''}
                        ${renderMvuSpecPreview(item.mvuSpec)}
                        ${bonusHtml ? `<div class="wns-bonus-row">${bonusHtml}</div>` : ''}
                        ${item.blueprintSpec ? `<div class="wns-muted" style="color:var(--wns-gold);">可制造：${escapeHtml(item.blueprintSpec.targetName)}（造价 ${item.blueprintSpec.craftCost} 点）${item.blueprintSpec.targetDesc ? `<div style="color:#cbd5e1;margin-top:2px;">${escapeHtml(item.blueprintSpec.targetDesc)}</div>` : ''}</div>` : ''}
                        <div class="wns-card-header" style="margin-top:auto;">
                            <span class="wns-muted" style="color:var(--wns-gold);font-weight:700;">
                                ${finalPrice < item.price ? `<s>${item.price}</s> ${finalPrice}` : finalPrice} 点 ${item.limit > 0 ? `(限购 ${bought}/${item.limit})` : ''}
                            </span>
                            <button class="wns-btn gold" data-action="buy-item" data-id="${item.id}" ${canBuy ? '' : 'disabled'}>
                                ${soldOut ? '已售罄' : '购买'}
                            </button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function renderBuildingTab(state) {
    const mvuDigest = getMvuDigestSafe();
    if (!mvuDigest) {
        return `<div class="wns-empty">当前对话未检测到《缄默之秋3.5》MVU 建筑与营地数据。</div>`;
    }
    const shelters = mvuDigest.shelters || [];
    const camp = mvuDigest.camp || { established: false, name: '', location: '', morale: 50, beds: 0, buildings: [] };
    const campBuildings = camp.buildings || [];

    const campNewOpt = { value: 'camp_new::', label: `⛺ 营地新建独立建筑${camp.name ? `（${camp.name}）` : ''}` };
    const targetOptions = camp.established
        ? [
            campNewOpt,
            ...campBuildings.map((b) => ({ value: `camp_replace::${b.name}`, label: `⛺ 营地建筑：${b.name} (${b.type} Lv.${b.level})` })),
            ...shelters.map((sh) => ({ value: `shelter::${sh.name}`, label: `🏠 庇护所：${sh.name} (${sh.type})` })),
        ]
        : [
            ...shelters.map((sh) => ({ value: `shelter::${sh.name}`, label: `🏠 庇护所：${sh.name} (${sh.type})` })),
            ...campBuildings.map((b) => ({ value: `camp_replace::${b.name}`, label: `⛺ 营地建筑：${b.name} (${b.type} Lv.${b.level})` })),
            campNewOpt,
        ];
    if (!buildingTargetValue || !targetOptions.some((o) => o.value === buildingTargetValue)) {
        buildingTargetValue = targetOptions[0]?.value || 'camp_new::';
    }

    const slotLabelMap = { power: '供能', water: '供水', defense: '防御', facilities: '设施' };

    return `
        <div class="wns-search-terminal">
            <div class="wns-card-header">
                <span class="wns-card-title" style="color:var(--wns-cyan);">🏗️ 副API 建筑设施生成与部署/替换终端</span>
                <span class="wns-muted">可用通用点：<b style="color:var(--wns-gold)">${state.points}</b></span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <input id="wns-bld-facility-input" class="wns-input" style="flex:2;min-width:210px;" value="${escapeHtml(buildingFacilityQuery)}" placeholder="输入需求设施（如：冷聚变发电堆 / 自动近防炮塔 / 无菌医疗舱 / 闭环净水站）" />
                <select id="wns-bld-target-select" class="wns-select" style="flex:1;min-width:190px;">
                    ${targetOptions.map((o) => `<option value="${escapeHtml(o.value)}" ${buildingTargetValue === o.value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
                </select>
                <button class="wns-btn gold" data-action="subapi-gen-facility" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '生成中...' : '🔍 生成设施选项'}</button>
            </div>
            ${buildingFacilityStatus ? `
                <div class="wns-status-banner ${buildingFacilityStatus.ok ? 'ok' : 'err'}" style="margin-top:4px;">
                    ${escapeHtml(buildingFacilityStatus.message)}
                </div>
            ` : ''}
            ${buildingFacilityOptions.length > 0 ? `
                <div class="wns-grid" style="margin-top:8px;">
                    ${buildingFacilityOptions.map((fac) => {
                        const meta = RARITY_META[fac.rarity] || RARITY_META['稀有'];
                        const canAfford = state.points >= fac.price;
                        const isCampNew = buildingTargetValue.startsWith('camp_new::');
                        return `
                            <div class="wns-card" style="border-color:${meta.color}66;">
                                <div class="wns-card-header">
                                    <span class="wns-card-title">${escapeHtml(fac.name)}</span>
                                    <span class="wns-rarity" style="color:${meta.color}">${escapeHtml(fac.rarity)} · ${fac.price}点</span>
                                </div>
                                <div class="wns-muted">[${slotLabelMap[fac.slotField] || '设施'}槽位 · 营地:${escapeHtml(fac.campType)} Lv.${fac.level}${fac.capacityBonus > 0 ? ` · +${fac.capacityBonus}容量` : ''}]</div>
                                <div class="wns-muted" style="color:#a7f3d0;">效果：${escapeHtml(fac.effect)}</div>
                                <div class="wns-muted">${escapeHtml(fac.desc)}</div>
                                <div style="margin-top:auto;display:flex;gap:6px;flex-wrap:wrap;">
                                    <button class="wns-btn emerald" data-action="mvu-deploy-facility" data-id="${fac.id}" ${canAfford ? '' : 'disabled'}>⚡ 点数部署 (${fac.price}点)</button>
                                    ${!isCampNew ? `<button class="wns-btn gold" data-action="mvu-replace-facility" data-id="${fac.id}" ${canAfford ? '' : 'disabled'}>🔄 点数替换 (${fac.price}点)</button>` : ''}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : ''}
        </div>

        <div class="wns-section-title">🏠 个人庇护所（MVU /建筑 · ${shelters.length}）</div>
        ${shelters.length === 0
            ? `<div class="wns-empty">当前 MVU /建筑 暂无已展开的个人庇护所（可在商城购买「建筑设施」投放信标并在合适地点展开）。</div>`
            : `<div class="wns-grid">
                ${shelters.map((sh) => `
                    <div class="wns-card" style="border-color:rgba(56,189,248,0.45);">
                        <div class="wns-card-header">
                            <span class="wns-card-title">🏠 ${escapeHtml(sh.name)}</span>
                            <span class="wns-mvu-tag-pill">${escapeHtml(sh.type)} · ${escapeHtml(sh.status)}(${sh.condition}%)</span>
                        </div>
                        <div class="wns-muted">📍 所在地：${escapeHtml(sh.location || '未知')} · 👥 容量：<b>${sh.capacity}</b> 人</div>
                        <div class="wns-muted">⚡ 供能：${escapeHtml(sh.power || '无')}</div>
                        <div class="wns-muted">💧 供水：${escapeHtml(sh.water || '无')}</div>
                        <div class="wns-muted">🛡️ 防御：${escapeHtml(sh.defense || '无')}</div>
                        <div class="wns-muted">🧰 设施：${escapeHtml(sh.facilities || '无')}</div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                            ${Object.entries(MVU_SHELTER_UPGRADE_SPECS).map(([key, spec]) => {
                                const disabled = state.points < spec.cost || (key === 'repair' && sh.condition >= 100);
                                return `<button class="wns-btn ${key === 'repair' ? 'emerald' : 'gold'}" data-action="mvu-upgrade-shelter" data-name="${escapeHtml(sh.name)}" data-key="${key}" ${disabled ? 'disabled' : ''}>${escapeHtml(spec.label)} (${spec.cost}点)</button>`;
                            }).join('')}
                            <button class="wns-btn" data-action="select-bld-target" data-val="shelter::${escapeHtml(sh.name)}">🎯 设为设施目标</button>
                            <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="shelter" data-edit-name="${escapeHtml(sh.name)}">✏️ 编辑</button>
                        </div>
                    </div>
                `).join('')}
            </div>`
        }

        <div class="wns-section-title" style="margin-top:12px;">⛺ 营地建筑（MVU /营地/建筑 · ${campBuildings.length}）${camp.name ? ` · ${escapeHtml(camp.name)} (床位 ${camp.beds} · 士气 ${camp.morale})` : ''}</div>
        ${campBuildings.length === 0
            ? `<div class="wns-empty">当前 MVU /营地/建筑 暂无营地建筑（可在上方选择「营地新建独立建筑」直接通过副API生成并点数部署）。</div>`
            : `<div class="wns-grid">
                ${campBuildings.map((b) => {
                    const lvCost = b.level * 150;
                    const canLv = b.level < 5 && state.points >= lvCost;
                    const canRepair = b.condition < 100 && state.points >= 80;
                    return `
                        <div class="wns-card" style="border-color:rgba(52,211,153,0.45);">
                            <div class="wns-card-header">
                                <span class="wns-card-title">⛺ ${escapeHtml(b.name)}</span>
                                <span class="wns-mvu-tag-pill">${escapeHtml(b.type)} · Lv.${b.level}/5 · ${escapeHtml(b.status)}(${b.condition}%)</span>
                            </div>
                            <div class="wns-muted" style="color:#a7f3d0;">效果：${escapeHtml(b.effect || '无')}</div>
                            ${b.desc ? `<div class="wns-muted">${escapeHtml(b.desc)}</div>` : ''}
                            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                                <button class="wns-btn gold" data-action="mvu-upgrade-camp-bld" data-name="${escapeHtml(b.name)}" data-mode="level" ${canLv ? '' : 'disabled'}>${b.level >= 5 ? '已满级 Lv.5' : `⬆️ 升级 Lv.${b.level + 1} (${lvCost}点)`}</button>
                                <button class="wns-btn emerald" data-action="mvu-upgrade-camp-bld" data-name="${escapeHtml(b.name)}" data-mode="repair" ${canRepair ? '' : 'disabled'}>🔧 修缮 (80点)</button>
                                <button class="wns-btn" data-action="select-bld-target" data-val="camp_replace::${escapeHtml(b.name)}">🎯 设为替换目标</button>
                                <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="camp-building" data-edit-name="${escapeHtml(b.name)}">✏️ 编辑</button>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>`
        }
    `;
}

function renderGachaTab(state) {
    const pityRemain = Math.max(1, 50 - state.gachaPitySSR);
    const mvuDigest = getMvuDigestSafe();
    const curLuck = mvuDigest ? (mvuDigest.special?.L ?? 0) : 0;
    const activeTheme = GACHA_THEMES.find((t) => t.id === gachaThemeId) || GACHA_THEMES[0];

    return `
        <div class="wns-gacha-hero">
            <div style="font-size:18px;font-weight:800;color:var(--wns-purple);margin-bottom:6px;">✦ 诸天万界幸运轮盘（副API实时锻造盲盒）✦</div>
            <div class="wns-muted" style="margin-bottom:10px;">
                单抽 <b>100</b> 通用点 | 十连抽 <b>900</b> 通用点（九折且必出<b>稀有(SR)</b>及以上）<br/>
                距离 50 抽<b>史诗(SSR+)</b>大保底还剩：<b style="color:var(--wns-gold)">${pityRemain}</b> 抽（意志 L:${curLuck}；副API失败绝不扣点）
            </div>
            <div class="wns-filter-group" style="justify-content:center;margin-bottom:10px;">
                ${GACHA_THEMES.map((t) => `<button class="wns-btn ${gachaThemeId === t.id ? 'gold' : ''}" data-action="select-gacha-theme" data-theme="${t.id}">${escapeHtml(t.label)}</button>`).join('')}
            </div>
            <div class="wns-muted" style="margin-bottom:8px;">${escapeHtml(activeTheme.desc)}</div>
            <div style="max-width:460px;margin:0 auto 12px auto;">
                <input id="wns-gacha-wish-input" class="wns-input" style="width:100%;box-sizing:border-box;" value="${escapeHtml(gachaWishKeyword)}" placeholder="可选祈愿倾向（仅影响流派风味，不改变爆率，如：近战刀剑 / 神经义体）" />
            </div>
            <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
                <button class="wns-btn" data-action="gacha" data-count="1" ${subApiBusy || state.points < 100 ? 'disabled' : ''}>${subApiBusy ? '锻造中...' : '单抽 (100 通用点)'}</button>
                <button class="wns-btn gold" data-action="gacha" data-count="10" ${subApiBusy || state.points < 900 ? 'disabled' : ''}>${subApiBusy ? '正在连接副API锻造十连...' : '十连抽 (900 通用点)'}</button>
            </div>
        </div>
        ${lastGachaResults.length > 0 ? `
            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">本次抽奖结果（已全部存入系统背包）</span>
                    <button class="wns-btn" data-action="goto-bag">前往背包/制造台</button>
                </div>
                <div class="wns-gacha-cards">
                    ${lastGachaResults.map((r) => {
                        const meta = RARITY_META[r.rarity] || RARITY_META['普通'];
                        return `
                            <div class="wns-gacha-card" style="--rarity-color:${meta.color}">
                                <div class="wns-rarity" style="color:${meta.color};display:inline-block;margin-bottom:6px;">${escapeHtml(r.rarity)} (${meta.code})</div>
                                <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${escapeHtml(r.name)}</div>
                                <div class="wns-muted" style="font-size:11px;color:#7dd3fc;">[${escapeHtml(r.category || r.type)}]</div>
                                <div class="wns-muted" style="font-size:11px;margin-top:4px;">${escapeHtml(r.desc || '')}</div>
                                ${renderMvuSpecPreview(r.mvuSpec, { compact: true })}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : `<div class="wns-card"><div class="wns-muted">每次抽奖由前端公平掷骰决定品质与分类槽位，再由副 API 结合当前世界观实时锻造独一无二的义体、载具、制造图纸、装备配件、神兵或异能！</div></div>`}
    `;
}

function renderBagTab(state) {
    const bagTabs = ['全部', '已激活挂载', '弹药补给', '异能血统', '技能书', '义体改造', '武器防具', '装备配件', '载具机甲', '制造图纸', '材料奇物', '基础补给'];
    const filtered = state.inventory.filter((it) => {
        if (bagFilter === '全部') return true;
        if (bagFilter === '已激活挂载') return it.equipped;
        if (bagFilter === '技能书') return it.category === '主动技能' || it.category === '被动技能';
        return it.category === bagFilter;
    });
    const matCount = state.inventory
        .filter((it) => it.category === '材料奇物' && !it.equipped)
        .reduce((s, it) => s + (it.count || 1), 0);
    const hasMvu = Boolean(getMvuDigestSafe());

    return `
        <div class="wns-toolbar">
            <div class="wns-filter-group">
                ${bagTabs.map((b) => `<button class="wns-btn ${bagFilter === b ? 'gold' : ''}" data-action="filter-bag" data-filter="${escapeHtml(b)}">${escapeHtml(b)}</button>`).join('')}
            </div>
            ${hasMvu && state.inventory.length > 0 ? `<button class="wns-btn emerald" data-action="mvu-transfer-all-bag" ${mvuTransferBusy ? 'disabled' : ''} title="将系统背包里的物资与装备直接移入末世生存终端 /物品 栏">${mvuTransferBusy ? '转移中...' : '📦 一键全部移入终端背包'}</button>` : ''}
        </div>

        ${filtered.length === 0 ? `<div class="wns-card"><div class="wns-muted">当前分类下暂无物品。快去轮回检索商城或转动幸运轮盘获取装备、义体、载具与图纸吧！</div></div>` : `
            <div class="wns-grid-3">
                ${filtered.map((it) => {
                    const meta = RARITY_META[it.rarity] || RARITY_META['普通'];
                    const labels = getEquipActionLabels(it);
                    const isEquip = EQUIPPABLE_CATEGORIES.includes(it.category) || it.type === '装备' || it.effect?.kind === 'equip';
                    const isBuildingBeacon = it.category === '建筑设施' || it.effect?.kind === 'deployBuilding';
                    const isBpOrSk = it.category === '制造图纸' || ['主动技能', '被动技能', '异能血统'].includes(it.category) || it.effect?.kind === 'learnBlueprint' || it.effect?.kind === 'learnSkill';
                    const btnLabel = isBuildingBeacon ? '🏗️ 展开建筑' : (isEquip ? (it.equipped ? labels.off : labels.on) : labels.on);
                    const recycleUnit = getRecycleValue(it);
                    const curCount = Math.max(1, Math.floor(Number(it.count) || 1));
                    const bonusHtml = formatAttrBonuses(it.attrBonuses);
                    return `
                        <div class="wns-card" style="border-color:${meta.color}55;">
                            <div class="wns-card-header">
                                <span class="wns-card-title">${escapeHtml(it.name)} ×${it.count}</span>
                                <span class="wns-rarity" style="color:${meta.color}">${escapeHtml(it.rarity)}</span>
                            </div>
                            <div class="wns-muted">[${escapeHtml(it.category || it.type)}] ${it.equipped ? '· <b style="color:var(--wns-emerald)">已激活/穿戴</b>' : ''}${it.mvuSpec ? ' · <span style="color:var(--wns-sky)">📜 已按主卡规范预生成</span>' : ''}</div>
                            <div class="wns-muted">${escapeHtml(it.desc)}</div>
                            ${isBuildingBeacon && it.buildingSpec?.siteRequirement ? `<div class="wns-muted" style="color:var(--wns-gold);">📍 选址要求：${escapeHtml(it.buildingSpec.siteRequirement)}</div>` : ''}
                            ${renderMvuSpecPreview(it.mvuSpec)}
                            ${bonusHtml ? `<div class="wns-bonus-row">${bonusHtml}</div>` : ''}
                            <div style="margin-top:auto;display:flex;gap:6px;flex-wrap:wrap;">
                                ${hasMvu && !isBpOrSk ? `
                                    ${it.category === '载具机甲'
                                        ? `<button class="wns-btn emerald" data-action="mvu-transfer-equip" data-id="${it.id}" ${mvuTransferBusy ? 'disabled' : ''} title="直接部署至末世生存终端 /载具 栏（停放在当前位置）">🚗 部署至终端载具栏</button>`
                                        : it.category === '义体改造'
                                            ? `<button class="wns-btn emerald" data-action="mvu-transfer-equip" data-id="${it.id}" ${mvuTransferBusy ? 'disabled' : ''} title="直接植入终端 /特质 栏并注册超频招式">🦾 植入终端特质栏</button>
                                               <button class="wns-btn" data-action="mvu-transfer-bag" data-id="${it.id}" ${mvuTransferBusy ? 'disabled' : ''} title="作为未植入组件暂存入终端 /物品 背包">📦 组件暂存背包</button>`
                                            : `${isEquip ? `<button class="wns-btn emerald" data-action="mvu-transfer-equip" data-id="${it.id}" ${mvuTransferBusy ? 'disabled' : ''} title="直接转移并穿戴/挂载至终端装备栏（旧装备自动退回终端背包）">🛡️ 移入终端装备栏</button>` : ''}
                                               <button class="wns-btn" data-action="mvu-transfer-bag" data-id="${it.id}" ${mvuTransferBusy ? 'disabled' : ''} title="直接转移进末世生存终端 /物品 背包并从系统背包移出">📦 移入终端背包</button>`
                                    }
                                ` : ''}
                                ${(!hasMvu || !isEquip || isBpOrSk) ? `<button class="wns-btn ${it.equipped ? 'rose' : (isBpOrSk ? 'emerald' : 'gold')}" data-action="use-item" data-id="${it.id}">${escapeHtml(btnLabel)}</button>` : ''}
                                <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="bag-item" data-edit-id="${escapeHtml(it.id)}">✏️ 编辑</button>
                                <button class="wns-btn rose" data-action="recycle-item" data-id="${it.id}" data-qty="1" ${it.equipped ? 'disabled title="请先卸下后再回收"' : `title="回收 1 件并返还 ${recycleUnit} 通用点"`}>♻️ 回收 (+${recycleUnit}点)</button>
                                ${curCount > 1 && !it.equipped ? `<button class="wns-btn rose" data-action="recycle-item" data-id="${it.id}" data-qty="${curCount}" title="回收全部 ${curCount} 件并返还 ${recycleUnit * curCount} 通用点">♻️ 全部回收 (+${recycleUnit * curCount}点)</button>` : ''}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `}

        <div class="wns-blueprint-box">
            <div class="wns-card-header" style="margin-bottom:8px;flex-wrap:wrap;gap:8px;">
                <div>
                    <span class="wns-card-title" style="color:var(--wns-gold);">🛠️ 图纸制造台（已掌握配方：${(state.blueprints || []).length}）</span>
                    ${(() => {
                        const ctx = getSTContext();
                        const ch = ctx?.characters?.[ctx?.characterId];
                        return ch ? `<div class="wns-muted" style="font-size:11px;margin-top:2px;">专属档案世界书：<b>${escapeHtml(buildCharacterBlueprintWbName(ch.name || ch.avatar))}</b></div>` : '';
                    })()}
                </div>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    ${(state.blueprints || []).length > 0 ? `<button class="wns-btn" data-action="sync-all-blueprints-wb" title="将所有已学图纸写入当前角色专属图纸档案世界书">📚 同步全部图纸至角色世界书</button>` : ''}
                    <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;">
                        <input type="checkbox" id="wns-craft-use-mat" ${craftUseMaterial ? 'checked' : ''} ${matCount > 0 ? '' : 'disabled'} />
                        <span class="wns-muted">消耗 1 份「材料奇物」享 7 折（背包现有：${matCount}）</span>
                    </label>
                </div>
            </div>
            ${(state.blueprints || []).length === 0
                ? `<div class="wns-muted">暂无已掌握的制造图纸。购买或抽到「制造图纸」后在上方背包点击“研读掌握图纸”即可在此打造成品！</div>`
                : `<div class="wns-grid-3">
                    ${state.blueprints.map((bp) => {
                        const meta = RARITY_META[bp.rarity] || RARITY_META['普通'];
                        const cost = craftUseMaterial && matCount > 0 ? Math.max(10, Math.round(bp.craftCost * 0.7)) : bp.craftCost;
                        const canCraft = state.points >= cost;
                        return `
                            <div class="wns-card" style="border-color:${meta.color}55;">
                                <div class="wns-card-header">
                                    <span class="wns-card-title">${escapeHtml(bp.targetName)}</span>
                                    <span class="wns-rarity" style="color:${meta.color}">${escapeHtml(bp.rarity)}</span>
                                </div>
                                <div class="wns-muted">[${escapeHtml(bp.targetCategory)}]</div>
                                <div class="wns-muted">${escapeHtml(bp.desc)}</div>
                                ${formatAttrBonuses(bp.attrBonuses) ? `<div class="wns-bonus-row">${formatAttrBonuses(bp.attrBonuses)}</div>` : ''}
                                <div class="wns-card-header" style="margin-top:auto;gap:6px;flex-wrap:wrap;">
                                    <span class="wns-muted" style="color:var(--wns-gold);font-weight:700;">制造费 ${cost} 点</span>
                                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                        <button class="wns-btn wns-edit-btn" data-action="open-editor" data-edit-kind="blueprint" data-edit-id="${escapeHtml(bp.id)}">✏️ 编辑</button>
                                        ${hasMvu ? `<button class="wns-btn" data-action="mvu-sync-blueprint" data-id="${bp.id}" title="同时同步至 MVU 生产工作台与质形重构图谱库">🧬 同步工作台/图谱</button>` : ''}
                                        <button class="wns-btn gold" data-action="craft-blueprint" data-id="${bp.id}" ${canCraft ? '' : 'disabled'}>立即打造</button>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>`}
        </div>
    `;
}

function renderSubApiTab(state) {
    const cfg = getSubApiConfig();
    const ctx = getSTContext();
    const profiles = ctx?.extensionSettings?.connectionManager?.profiles || [];
    const isDirectHttp = cfg.provider === 'openai' || cfg.provider === 'gemini' || cfg.provider === 'anthropic';
    const detectedWb = detectBoundWorldbookName(ctx, cfg.wbBoundName);
    const wbOptions = [...new Set([...(availableWorldbookList || []), detectedWb].filter(Boolean))];

    return `
        <div class="wns-grid-2" style="margin-bottom:14px;">
            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">独立副 API 总控（系统后台大脑）</span>
                    <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;">
                        <input type="checkbox" data-subapi-field="enabled" ${cfg.enabled ? 'checked' : ''} />
                        <span style="color:${cfg.enabled ? 'var(--wns-emerald)' : 'var(--wns-muted)'};font-weight:700;">${cfg.enabled ? '已启用' : '未启用'}</span>
                    </label>
                </div>
                <div class="wns-muted">
                    副 API <b>不会在每轮对话后自动触发</b>，完全不拖慢正常跑团速度！它专职负责以下 5 项按需实时生成：<br/>
                    ① 发布新任务 · ② 设立专属剧情成就 · ③ 商城检索生成 · ④ 幸运轮盘盲盒锻造 · ⑤ 技能/异能推演。<br/>
                    每轮击杀、任务进度与成就进度均交由角色卡的 <b>变量 AI (MVU)</b> 自动统计。
                </div>
                <div class="wns-form-row">
                    <span class="wns-form-label">接口协议 / 渠道</span>
                    <select class="wns-select" data-subapi-field="provider">
                        ${SUB_API_PROVIDERS.map((p) => `<option value="${p.id}" ${cfg.provider === p.id ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
                    </select>
                </div>
                <label style="display:flex;align-items:flex-start;gap:6px;cursor:pointer;font-size:12px;margin-top:4px;">
                    <input type="checkbox" data-subapi-field="allowPlotAutoTrigger" ${cfg.allowPlotAutoTrigger ? 'checked' : ''} style="margin-top:2px;" />
                    <span class="wns-muted">允许正文 AI 在关键剧情节点通过 <code>[SYS:TRIGGER_QUEST]</code> / <code>[SYS:TRIGGER_ACH]</code> 自动唤起副 API 生成任务与专属成就（普通回合不触发）</span>
                </label>
                ${cfg.provider === 'st_profile' ? `
                    <div class="wns-form-row">
                        <span class="wns-form-label">选择酒馆 Connection Profile</span>
                        <select class="wns-select" data-subapi-field="stProfileId">
                            <option value="">-- 请选择连接预设 --</option>
                            ${profiles.map((pr) => `<option value="${escapeHtml(pr.id)}" ${cfg.stProfileId === pr.id ? 'selected' : ''}>${escapeHtml(pr.name || pr.id)}</option>`).join('')}
                        </select>
                    </div>
                ` : ''}
            </div>

            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">接口连接参数</span>
                    <button class="wns-btn gold" data-action="subapi-test" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '请求中...' : '测试连接'}</button>
                </div>
                ${cfg.provider === 'openai' ? `
                    <div class="wns-form-row">
                        <span class="wns-form-label">常用兼容端点一键填充</span>
                        <div class="wns-chip-row">
                            ${OPENAI_PRESET_ENDPOINTS.map((p) => `<button class="wns-chip" data-action="subapi-preset" data-url="${escapeHtml(p.url)}" data-model="${escapeHtml(p.model)}">${escapeHtml(p.label)}</button>`).join('')}
                        </div>
                    </div>
                ` : ''}
                ${isDirectHttp ? `
                    <div class="wns-form-row">
                        <span class="wns-form-label">API Base URL</span>
                        <input class="wns-input" data-subapi-field="apiUrl" value="${escapeHtml(cfg.apiUrl)}" placeholder="例如 https://api.openai.com/v1" />
                    </div>
                    <div class="wns-form-row">
                        <span class="wns-form-label">API Key（本地 Ollama 可留空）</span>
                        <div style="display:flex;gap:6px;">
                            <input class="wns-input" style="flex:1;" type="${showSubApiKey ? 'text' : 'password'}" data-subapi-field="apiKey" value="${escapeHtml(cfg.apiKey)}" placeholder="sk-..." />
                            <button class="wns-btn" data-action="subapi-toggle-key">${showSubApiKey ? '隐藏' : '显示'}</button>
                        </div>
                    </div>
                    <div class="wns-form-row">
                        <span class="wns-form-label">模型名称 (Model)</span>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            <input class="wns-input" style="flex:1;min-width:140px;" data-subapi-field="model" value="${escapeHtml(cfg.model)}" placeholder="例如 deepseek-chat / gpt-4o-mini" />
                            <button class="wns-btn" data-action="subapi-fetch-models" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '拉取中...' : '拉取模型'}</button>
                        </div>
                        ${cfg.cachedModels.length > 0 ? (() => {
                            const kw = subApiModelFilter.trim().toLowerCase();
                            const filteredModels = kw
                                ? cfg.cachedModels.filter((m) => m.toLowerCase().includes(kw))
                                : cfg.cachedModels;
                            return `
                                <div style="display:flex;flex-direction:column;gap:4px;margin-top:6px;padding:7px;border-radius:7px;background:rgba(15,23,42,0.65);border:1px solid rgba(56,189,248,0.4);">
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                                        <span style="font-size:11px;color:var(--wns-emerald);font-weight:700;">已拉取可用模型（共 ${cfg.cachedModels.length} 个${kw ? `，匹配 ${filteredModels.length} 个` : ''}）：</span>
                                        ${cfg.cachedModels.length > 10 ? `<input id="wns-model-filter-input" class="wns-input" style="padding:2px 6px;font-size:11px;width:140px;" value="${escapeHtml(subApiModelFilter)}" placeholder="筛选模型关键词..." />` : ''}
                                    </div>
                                    <select id="wns-subapi-model-select" class="wns-select" data-action="subapi-pick-model" style="width:100%;">
                                        <option value="">-- 请选择模型（当前：${escapeHtml(cfg.model || '未选择')}） --</option>
                                        ${filteredModels.map((m) => `<option value="${escapeHtml(m)}" ${m === cfg.model ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
                                    </select>
                                </div>
                            `;
                        })() : ''}
                    </div>
                ` : `
                    <div class="wns-muted" style="padding:10px;background:rgba(15,23,42,0.65);border-radius:8px;">
                        ${cfg.provider === 'st_profile' ? '当前将使用 SillyTavern「连接管理器」中指定的独立预设进行后台请求。' : '当前将直接复用 SillyTavern 正在使用的主 API 通道（generateRaw）执行后台判定。'}
                    </div>
                `}
                ${subApiTestStatus ? `
                    <div class="wns-status-banner ${subApiTestStatus.ok ? 'ok' : 'err'}">
                        ${escapeHtml(subApiTestStatus.message)}
                    </div>
                ` : ''}
            </div>
        </div>

        <div class="wns-grid-2">
            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">采样与上下文参数</span>
                </div>
                <div class="wns-grid-3" style="grid-template-columns:repeat(3,minmax(0,1fr));">
                    <div class="wns-form-row">
                        <span class="wns-form-label">Temperature</span>
                        <input class="wns-input" type="number" step="0.1" min="0" max="2" data-subapi-field="temperature" value="${cfg.temperature}" />
                    </div>
                    <div class="wns-form-row">
                        <span class="wns-form-label">Max Tokens</span>
                        <input class="wns-input" type="number" step="128" min="128" max="8192" data-subapi-field="maxTokens" value="${cfg.maxTokens}" />
                    </div>
                    <div class="wns-form-row">
                        <span class="wns-form-label">参考上下文条数</span>
                        <input class="wns-input" type="number" min="1" max="20" data-subapi-field="contextTurns" value="${cfg.contextTurns}" />
                    </div>
                </div>
                <div class="wns-form-row">
                    <span class="wns-form-label">自定义副 API 额外指令（可选，如指定物价倍率或世界观规则）</span>
                    <textarea class="wns-textarea" rows="3" data-subapi-field="extraPrompt" placeholder="例如：当前为低魔武侠世界，通用点物价按正常的一半计算，严禁出现科幻激光武器。">${escapeHtml(cfg.extraPrompt)}</textarea>
                </div>
            </div>

            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">主卡世界书绑定与规范注入</span>
                    <div style="display:flex;align-items:center;gap:8px;">
                        <label style="display:flex;align-items:center;gap:5px;cursor:pointer;font-size:12px;">
                            <input type="checkbox" data-subapi-field="wbBindEnabled" ${cfg.wbBindEnabled !== false ? 'checked' : ''} />
                            <span style="color:${cfg.wbBindEnabled !== false ? 'var(--wns-emerald)' : 'var(--wns-muted)'};font-weight:700;">${cfg.wbBindEnabled !== false ? '已启用' : '未启用'}</span>
                        </label>
                        <button class="wns-btn" data-action="subapi-refresh-wb" ${subApiBusy ? 'disabled' : ''}>🔄 检测/刷新绑定</button>
                    </div>
                </div>
                <div class="wns-muted">
                    副 API 生成商城物品、抽奖奖品与技能时会自动读取绑定世界书的规则条目，并在系统背包阶段直接预生成符合主卡战斗协议的 <code>mvuSpec</code>（注入终端时<b>零副API消耗</b>）。
                </div>
                <div class="wns-form-row">
                    <span class="wns-form-label">绑定世界书（留空 = 自动绑定当前角色卡主世界书：${escapeHtml(detectedWb || '未检测到')}）</span>
                    <select class="wns-select" data-subapi-field="wbBoundName">
                        <option value="">自动绑定当前角色卡主世界书（${escapeHtml(detectedWb || '自动')}）</option>
                        ${wbOptions.map((n) => `<option value="${escapeHtml(n)}" ${cfg.wbBoundName === n ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('')}
                    </select>
                </div>
                <div class="wns-form-row">
                    <span class="wns-form-label">规则条目匹配关键词（逗号分隔，按权重提取）</span>
                    <input class="wns-input" data-subapi-field="wbRuleKeywords" value="${escapeHtml(cfg.wbRuleKeywords || '')}" placeholder="数值总表,词条规范,生成规则,战斗协议,物品九分类,武器防具,战术招式" />
                </div>
                ${wbRuleStatus ? `
                    <div class="wns-status-banner ${wbRuleStatus.ok ? 'ok' : 'err'}">
                        ${wbRuleStatus.ok
                            ? `已绑定【${escapeHtml(wbRuleStatus.worldName)}】，命中 ${wbRuleStatus.matchedComments.length} 条规范（共 ${wbRuleStatus.charCount} 字）：${escapeHtml(wbRuleStatus.matchedComments.join('、'))}`
                            : `未能在【${escapeHtml(wbRuleStatus.worldName || '当前世界书')}】提取到匹配规则条目，请检查世界书绑定或关键词。`}
                    </div>
                ` : ''}
            </div>

            <div class="wns-card">
                <div class="wns-card-header">
                    <span class="wns-card-title">系统主脑实时交互（独立于主聊天）</span>
                    <span class="wns-muted">宿主：${escapeHtml(state.hostName || '宿主')}</span>
                </div>
                <div class="wns-muted">向副 API 询问当前加点路线、战斗策略或剧情推演建议（不会污染主对话记录）。</div>
                <div style="display:flex;gap:8px;">
                    <input id="wns-subapi-ask-input" class="wns-input" style="flex:1;" placeholder="例如：我现在有2点属性点和300通用点，怎么搭配最稳？" />
                    <button class="wns-btn gold" data-action="subapi-ask" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '思考中...' : '询问主脑'}</button>
                </div>
                ${subApiAskAnswer ? `
                    <div class="wns-status-banner ok" style="white-space:pre-wrap;max-height:170px;overflow-y:auto;">${escapeHtml(subApiAskAnswer)}</div>
                ` : ''}
            </div>
        </div>
    `;
}

function renderLogsTab(state) {
    return `
        <div class="wns-card" style="margin-bottom:14px;">
            <div class="wns-card-header">
                <span class="wns-card-title">标签指令测试器 / 手动结算</span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button class="wns-btn gold" data-action="subapi-rejudge-latest" ${subApiBusy ? 'disabled' : ''}>${subApiBusy ? '判定中...' : '⚡ 副API重判最新回合'}</button>
                    <button class="wns-btn rose" data-action="reset-chat-state">重置当前对话系统存档</button>
                </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <input id="wns-manual-tag-input" class="wns-input" style="flex:1;min-width:220px;" placeholder="输入标签测试，例如：[SYS:KILL|目标=哥布林|数量=1|经验=120|通用点=100]" />
                <button class="wns-btn gold" data-action="run-manual-tag">执行标签</button>
            </div>
        </div>
        <div class="wns-card">
            <div class="wns-card-header">
                <span class="wns-card-title">系统历史日志（最近 ${state.logs.length} 条）</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:7px;">
                ${state.logs.map((l) => `
                    <div class="wns-log-item">
                        <span class="wns-muted">[${escapeHtml(l.time)}]</span> ${escapeHtml(l.text)}
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

function getRecentChatMessages(limit = 6) {
    const ctx = getSTContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    return chat.slice(-Math.max(1, limit));
}

async function runSubApiTurnJudge(messageIndex, { forceRejudge = false } = {}) {
    const cfg = getSubApiConfig();
    if (!cfg.enabled && !forceRejudge) return;
    const ctx = getSTContext();
    const state = getState();
    const recent = getRecentChatMessages(cfg.contextTurns || 4);
    if (recent.length === 0) return;

    subApiBusy = true;
    renderModal();
    try {
        const messages = buildTurnJudgeMessages(state, recent, cfg.extraPrompt, getMvuDigestSafe());
        const res = await callSubApi(cfg, messages, { stContext: ctx, stRequestHeaders: stRequestHeadersFn });
        if (!res.ok) {
            addLog(state, 'system', `副API自动判定失败：${res.error}`);
            if (forceRejudge) showToast(`副API判定失败：${res.error}`, '【副API错误】');
            return;
        }

        if (forceRejudge && messageIndex !== null && messageIndex !== undefined) {
            restoreSnapshot(state, messageIndex);
        }

        if (hasSystemTags(res.text)) {
            const applyRes = applySystemTags(state, res.text, messageIndex);
            if (applyRes.applied) {
                for (const n of applyRes.notifications) {
                    showToast(n.text, '【叮！副系统判定】');
                }
            }
        } else if (forceRejudge) {
            showToast('副API分析后认为本回合无需结算数值（[NONE]）。', '【副API判定】');
        }
        await persistState();
    } finally {
        subApiBusy = false;
        renderModal();
    }
}

// ==================== 面板直改编辑器 ====================

function parseTagsInput(raw) {
    return String(raw || '')
        .split(/[,，\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
}

function formatAttrBonusesForInput(bonuses) {
    if (!bonuses || typeof bonuses !== 'object') return '';
    return Object.entries(bonuses)
        .filter(([, v]) => Number(v) > 0)
        .map(([k, v]) => `${DEFAULT_ATTRIBUTES[k]?.name || k}+${v}`)
        .join(', ');
}

function parseAttrBonusesInput(raw) {
    const out = {};
    const nameToKey = {};
    for (const [k, meta] of Object.entries(DEFAULT_ATTRIBUTES)) {
        if (meta?.name) nameToKey[meta.name] = k;
        nameToKey[k.toLowerCase()] = k;
    }
    const tokens = String(raw || '').split(/[,，、\n]+/).map((s) => s.trim()).filter(Boolean);
    for (const tok of tokens) {
        const m = tok.match(/^(.+?)\s*[:：+]\s*(-?\d+(?:\.\d+)?)$/);
        if (!m) continue;
        const rawName = m[1].trim();
        const val = Math.floor(Number(m[2]) || 0);
        if (val <= 0) continue;
        const key = nameToKey[rawName] || nameToKey[rawName.toLowerCase()] || rawName;
        out[key] = val;
    }
    return out;
}

function formatEffectsForInput(effects) {
    if (!effects || typeof effects !== 'object' || Array.isArray(effects)) return '';
    return Object.entries(effects)
        .filter(([k, v]) => !String(k).startsWith('_') && v !== undefined && v !== null && String(v).trim() !== '')
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
}

function parseEffectsInput(raw) {
    const out = {};
    const lines = String(raw || '').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const idx = trimmed.search(/[:：]/);
        if (idx > 0) {
            const k = trimmed.slice(0, idx).trim();
            const v = trimmed.slice(idx + 1).trim();
            if (k && v) out[k] = v;
        } else {
            out['效果'] = out['效果'] ? `${out['效果']}；${trimmed}` : trimmed;
        }
    }
    return out;
}

function editorFieldHtml(label, field, value, { type = 'text', min = null, max = null, step = null, span2 = false, placeholder = '' } = {}) {
    const minAttr = min !== null ? ` min="${min}"` : '';
    const maxAttr = max !== null ? ` max="${max}"` : '';
    const stepAttr = step !== null ? ` step="${step}"` : '';
    const phAttr = placeholder ? ` placeholder="${escapeHtml(placeholder)}"` : '';
    const cls = span2 ? ' style="grid-column:1 / -1;"' : '';
    return `
        <label class="wns-editor-field"${cls}>
            <span>${escapeHtml(label)}</span>
            <input class="wns-input" type="${type}" data-field="${escapeHtml(field)}" value="${escapeHtml(String(value ?? ''))}"${minAttr}${maxAttr}${stepAttr}${phAttr} />
        </label>
    `;
}

function editorTextareaHtml(label, field, value, { span2 = true, placeholder = '' } = {}) {
    const phAttr = placeholder ? ` placeholder="${escapeHtml(placeholder)}"` : '';
    const cls = span2 ? ' style="grid-column:1 / -1;"' : '';
    return `
        <label class="wns-editor-field"${cls}>
            <span>${escapeHtml(label)}</span>
            <textarea class="wns-editor-textarea" data-field="${escapeHtml(field)}"${phAttr}>${escapeHtml(String(value ?? ''))}</textarea>
        </label>
    `;
}

function editorSelectHtml(label, field, currentVal, options, { span2 = false } = {}) {
    const cls = span2 ? ' style="grid-column:1 / -1;"' : '';
    const opts = options.map((opt) => {
        const val = typeof opt === 'object' ? opt.value : opt;
        const text = typeof opt === 'object' ? opt.label : opt;
        return `<option value="${escapeHtml(val)}" ${String(currentVal) === String(val) ? 'selected' : ''}>${escapeHtml(text)}</option>`;
    }).join('');
    return `
        <label class="wns-editor-field"${cls}>
            <span>${escapeHtml(label)}</span>
            <select class="wns-select" data-field="${escapeHtml(field)}">${opts}</select>
        </label>
    `;
}

function renderEditorOverlay(state, editor) {
    if (!editor || !editor.kind) return '';
    const mvuDigest = getMvuDigestSafe();
    const rarities = Object.keys(RARITY_META);
    let title = '编辑数据';
    let bodyHtml = '';

    if (editor.kind === 'host') {
        title = '✏️ 修改宿主数值与 MVU 属性';
        const sp = mvuDigest?.special || {};
        const core = mvuDigest?.core || {};
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('宿主名称', 'hostName', state.hostName || '宿主')}
                ${editorFieldHtml('宿主等级 (Lv)', 'level', state.level, { type: 'number', min: 1 })}
                ${editorFieldHtml('通用点', 'points', state.points, { type: 'number', min: 0 })}
                ${editorFieldHtml('通用经验', 'exp', state.exp, { type: 'number', min: 0 })}
                ${editorFieldHtml('自由属性点', 'freeAttrPoints', state.freeAttrPoints, { type: 'number', min: 0 })}
                ${editorFieldHtml('累计击杀', 'totalKills', state.totalKills, { type: 'number', min: 0 })}
                ${editorFieldHtml('当前佩戴称号（可自定义）', 'equippedTitle', state.equippedTitle || '初醒宿主', { span2: true })}
            </div>
            ${mvuDigest ? `
                <div class="wns-editor-section">🧬 角色卡 MVU SPECIAL 七维</div>
                <div class="wns-editor-grid">
                    ${['S', 'P', 'E', 'C', 'I', 'A', 'L'].map((k) => editorFieldHtml(JMZQ_SPECIAL_KEYS[k]?.label || k, `sp_${k}`, sp[k] ?? 0, { type: 'number', min: 0 })).join('')}
                </div>
                <div class="wns-editor-section">🧬 角色卡 MVU 核心状态</div>
                <div class="wns-editor-grid">
                    ${editorFieldHtml('当前 HP', 'hp_current', core.hp ?? 0, { type: 'number', min: 0 })}
                    ${editorFieldHtml('最大 HP', 'hp_max', core.hpMax ?? 100, { type: 'number', min: 1 })}
                    ${editorFieldHtml('当前体力', 'stamina_current', core.stamina ?? 0, { type: 'number', min: 0 })}
                    ${editorFieldHtml('最大体力', 'stamina_max', core.staminaMax ?? 100, { type: 'number', min: 1 })}
                    ${editorFieldHtml('当前精神', 'sanity_current', core.sanity ?? 0, { type: 'number', min: 0 })}
                    ${editorFieldHtml('最大精神', 'sanity_max', core.sanityMax ?? 100, { type: 'number', min: 1 })}
                </div>
            ` : ''}
        `;
    } else if (editor.kind === 'skill') {
        const sk = state.skills.find((s) => s.id === editor.id);
        if (!sk) return '';
        title = `✏️ 编辑系统技能 · ${sk.name}`;
        const spec = sk.mvuSpec || {};
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('技能名称', 'name', sk.name)}
                ${editorFieldHtml('技能等级 (Lv)', 'level', sk.level, { type: 'number', min: 1 })}
                ${editorSelectHtml('稀有度', 'rarity', sk.rarity, rarities)}
                ${editorSelectHtml('技能分类', 'category', sk.category, Object.entries(SKILL_CATEGORIES).map(([v, label]) => ({ value: v, label })))}
                ${editorTextareaHtml('技能介绍/描述', 'desc', sk.desc || '')}
            </div>
            <div class="wns-editor-section">🧬 战斗规范 / MVU 参数</div>
            <div class="wns-editor-grid">
                ${editorFieldHtml('消耗 (cost)', 'cost', spec.cost || '', { span2: true, placeholder: '如：动作: 15体力 / 被动无消耗' })}
                ${editorFieldHtml('标签 (逗号分隔)', 'tags', Array.isArray(spec.tags) ? spec.tags.join(', ') : '', { span2: true })}
                ${editorFieldHtml('属性加成词条 (如: 力量+10, 敏捷+8)', 'attrBonuses', formatAttrBonusesForInput(sk.attrBonuses), { span2: true })}
                ${editorTextareaHtml('效果条目 (每行 "效果名: 描述")', 'effects', formatEffectsForInput(spec.effects))}
                ${mvuDigest ? `
                    <label style="grid-column:1 / -1;display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;">
                        <input type="checkbox" data-field="syncMvu" checked />
                        <span>保存后自动同步写入角色卡 MVU 技能栏</span>
                    </label>
                ` : ''}
            </div>
        `;
    } else if (editor.kind === 'mvu-skill') {
        const ms = (mvuDigest?.skills || []).find((s) => s.name === editor.name);
        if (!ms) return '';
        title = `✏️ 编辑角色卡技能 · ${ms.name}`;
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('技能名称', 'name', ms.name)}
                ${editorFieldHtml('技能等级 (Lv)', 'level', ms.level, { type: 'number', min: 1 })}
                ${editorSelectHtml('分类', 'category', ms.category, ['战斗技能', '生存专业', '战术招式'])}
                ${editorSelectHtml('类型', 'type', ms.type, ['主动', '被动'])}
                ${editorFieldHtml('消耗 (cost)', 'cost', ms.cost || '', { span2: true })}
                ${editorFieldHtml('标签 (逗号分隔)', 'tags', Array.isArray(ms.tags) ? ms.tags.join(', ') : '', { span2: true })}
                ${editorTextareaHtml('效果条目 (每行 "效果名: 描述")', 'effects', formatEffectsForInput(ms.effects))}
                ${editorTextareaHtml('技能介绍/描述', 'desc', ms.desc || '')}
            </div>
        `;
    } else if (editor.kind === 'mvu-trait') {
        const tr = (mvuDigest?.customTraits || []).find((t) => t.key === editor.name);
        if (!tr) return '';
        title = `✏️ 编辑特质/异能 · ${tr.key}`;
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('进化阶位 (阶)', 'tier', tr.tier, { type: 'number', min: 1 })}
                ${editorFieldHtml('属性修正', 'attrMod', tr.attrMod || '', { placeholder: '如：I:2, L:1' })}
                ${editorFieldHtml('战斗常驻效果', 'combatEffect', tr.combatEffect || '', { span2: true })}
                ${editorTextareaHtml('详细描述', 'desc', tr.desc || '')}
            </div>
        `;
    } else if (editor.kind === 'bag-item') {
        const it = state.inventory.find((x) => x.id === editor.id);
        if (!it) return '';
        title = `✏️ 编辑背包物品 · ${it.name}`;
        const spec = it.mvuSpec || {};
        const bSpec = it.buildingSpec || null;
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('物品名称', 'name', it.name)}
                ${editorFieldHtml('数量', 'count', it.count ?? 1, { type: 'number', min: 1 })}
                ${editorFieldHtml('参考价值 (通用点)', 'price', it.price ?? 0, { type: 'number', min: 0 })}
                ${editorSelectHtml('稀有度', 'rarity', it.rarity, rarities)}
                ${editorSelectHtml('系统分类', 'category', it.category, ITEM_CATEGORIES, { span2: true })}
                ${editorTextareaHtml('物品介绍/描述', 'desc', it.desc || '')}
            </div>
            <div class="wns-editor-section">📜 MVU 规范参数</div>
            <div class="wns-editor-grid">
                ${editorFieldHtml('MVU 物品分类', 'mvuCategory', spec.category || '', { placeholder: '如：武器防具 / 医疗药品 / 其他杂物' })}
                ${editorFieldHtml('单件重量 (kg)', 'mvuWeight', spec.weight ?? '', { type: 'number', min: 0, step: '0.01' })}
                ${editorFieldHtml('标签 (逗号分隔)', 'tags', Array.isArray(spec.tags) ? spec.tags.join(', ') : '', { span2: true })}
                ${editorFieldHtml('属性加成词条 (如: 力量+10, 敏捷+8)', 'attrBonuses', formatAttrBonusesForInput(it.attrBonuses), { span2: true })}
                ${editorTextareaHtml('效果条目 (每行 "效果名: 描述")', 'effects', formatEffectsForInput(spec.effects))}
            </div>
            ${bSpec ? `
                <div class="wns-editor-section">🏗️ 建筑投放信标参数 (buildingSpec)</div>
                <div class="wns-editor-grid">
                    ${editorFieldHtml('建筑名称', 'bldName', bSpec.name || '')}
                    ${editorFieldHtml('建筑类型', 'bldType', bSpec.type || '')}
                    ${editorFieldHtml('所在地', 'bldLocation', bSpec.location || '')}
                    ${editorFieldHtml('容量 (人)', 'bldCapacity', bSpec.capacity ?? 0, { type: 'number', min: 0 })}
                    ${editorFieldHtml('供能', 'bldPower', bSpec.power || '', { span2: true })}
                    ${editorFieldHtml('供水', 'bldWater', bSpec.water || '', { span2: true })}
                    ${editorFieldHtml('防御', 'bldDefense', bSpec.defense || '', { span2: true })}
                    ${editorFieldHtml('设施清单', 'bldFacilities', bSpec.facilities || '', { span2: true })}
                    ${editorFieldHtml('选址要求', 'bldSiteReq', bSpec.siteRequirement || '', { span2: true })}
                </div>
            ` : ''}
        `;
    } else if (editor.kind === 'blueprint') {
        const bp = (state.blueprints || []).find((b) => b.id === editor.id);
        if (!bp) return '';
        title = `✏️ 编辑图纸配方 · ${bp.targetName}`;
        const spec = bp.mvuSpec || {};
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('成品名称', 'targetName', bp.targetName)}
                ${editorFieldHtml('制造成本 (通用点)', 'craftCost', bp.craftCost ?? 50, { type: 'number', min: 0 })}
                ${editorSelectHtml('稀有度', 'rarity', bp.rarity, rarities)}
                ${editorSelectHtml('成品分类', 'targetCategory', bp.targetCategory, ITEM_CATEGORIES)}
                ${editorTextareaHtml('图纸/成品介绍', 'desc', bp.desc || '')}
                ${editorFieldHtml('MVU 标签 (逗号分隔)', 'tags', Array.isArray(spec.tags) ? spec.tags.join(', ') : '', { span2: true })}
                ${editorFieldHtml('属性加成词条 (如: 力量+10, 敏捷+8)', 'attrBonuses', formatAttrBonusesForInput(bp.attrBonuses), { span2: true })}
                ${editorTextareaHtml('MVU 效果条目 (每行 "效果名: 描述")', 'effects', formatEffectsForInput(spec.effects))}
            </div>
        `;
    } else if (editor.kind === 'shop-item') {
        const item = state.customShopItems.find((x) => x.id === editor.id)
            || (state.supplyCatalog || []).find((x) => x.id === editor.id);
        if (!item) return '';
        title = `✏️ 编辑商城商品 · ${item.name}`;
        const spec = item.mvuSpec || {};
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('商品名称', 'name', item.name)}
                ${editorFieldHtml('售价 (通用点)', 'price', item.price ?? 10, { type: 'number', min: 1 })}
                ${editorFieldHtml('单次采购数量', 'packQty', item.packQty ?? 1, { type: 'number', min: 1 })}
                ${editorFieldHtml('限购上限 (0=不限购)', 'limit', item.limit ?? 0, { type: 'number', min: 0 })}
                ${editorFieldHtml('已购次数 (清0可重新购买)', 'boughtCount', state.shopPurchaseCounts?.[item.id] || 0, { type: 'number', min: 0 })}
                ${editorSelectHtml('稀有度', 'rarity', item.rarity, rarities)}
                ${editorSelectHtml('商品分类', 'category', item.category, ITEM_CATEGORIES)}
                ${editorTextareaHtml('商品介绍/描述', 'desc', item.desc || '')}
                ${editorFieldHtml('MVU 标签 (逗号分隔)', 'tags', Array.isArray(spec.tags) ? spec.tags.join(', ') : '', { span2: true })}
                ${editorFieldHtml('属性加成词条 (如: 力量+10, 敏捷+8)', 'attrBonuses', formatAttrBonusesForInput(item.attrBonuses), { span2: true })}
                ${editorTextareaHtml('MVU 效果条目 (每行 "效果名: 描述")', 'effects', formatEffectsForInput(spec.effects))}
            </div>
        `;
    } else if (editor.kind === 'shelter') {
        const sh = (mvuDigest?.shelters || []).find((s) => s.name === editor.name);
        if (!sh) return '';
        title = `✏️ 编辑庇护所 · ${sh.name}`;
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('庇护所名称', 'name', sh.name)}
                ${editorFieldHtml('建筑类型', 'type', sh.type || '')}
                ${editorFieldHtml('所在地', 'location', sh.location || '', { span2: true })}
                ${editorFieldHtml('容量 (人)', 'capacity', sh.capacity ?? 0, { type: 'number', min: 0 })}
                ${editorFieldHtml('完整度 (%)', 'condition', sh.condition ?? 100, { type: 'number', min: 0, max: 100 })}
                ${editorFieldHtml('建筑状态', 'status', sh.status || '完好', { span2: true })}
                ${editorTextareaHtml('⚡ 供能', 'power', sh.power || '')}
                ${editorTextareaHtml('💧 供水', 'water', sh.water || '')}
                ${editorTextareaHtml('🛡️ 防御', 'defense', sh.defense || '')}
                ${editorTextareaHtml('🧰 设施', 'facilities', sh.facilities || '')}
            </div>
        `;
    } else if (editor.kind === 'camp-building') {
        const b = (mvuDigest?.camp?.buildings || []).find((x) => x.name === editor.name);
        if (!b) return '';
        title = `✏️ 编辑营地建筑 · ${b.name}`;
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('建筑名称', 'name', b.name)}
                ${editorFieldHtml('建筑类型', 'type', b.type || '')}
                ${editorFieldHtml('等级 (Lv)', 'level', b.level ?? 1, { type: 'number', min: 1 })}
                ${editorFieldHtml('完整度 (%)', 'condition', b.condition ?? 100, { type: 'number', min: 0, max: 100 })}
                ${editorFieldHtml('建筑状态', 'status', b.status || '完好', { span2: true })}
                ${editorTextareaHtml('建筑效果', 'effect', b.effect || '')}
                ${editorTextareaHtml('建筑描述', 'desc', b.desc || '')}
            </div>
        `;
    } else if (editor.kind === 'quest') {
        const q = state.quests.find((x) => (editor.id && x.id === editor.id) || x.name === editor.name);
        if (!q) return '';
        title = `✏️ 编辑系统任务 · ${q.name}`;
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('任务标题', 'name', q.name)}
                ${editorFieldHtml('任务类型', 'type', q.type || '支线任务')}
                ${editorTextareaHtml('任务要求/简介', 'desc', q.desc || '')}
                ${editorFieldHtml('当前进度', 'progressText', q.progressText || '')}
                ${editorFieldHtml('变量AI记录备注', 'progressNote', q.progressNote || '')}
                ${editorFieldHtml('奖励经验', 'rewardExp', q.rewards?.exp ?? 0, { type: 'number', min: 0 })}
                ${editorFieldHtml('奖励通用点', 'rewardPoints', q.rewards?.points ?? 0, { type: 'number', min: 0 })}
                ${editorFieldHtml('奖励属性点', 'rewardAttrPoints', q.rewards?.attrPoints ?? 0, { type: 'number', min: 0 })}
            </div>
        `;
    } else if (editor.kind === 'achievement') {
        const a = state.achievements.find((x) => (editor.id && x.id === editor.id) || x.name === editor.name);
        if (!a) return '';
        title = `✏️ 编辑系统成就 · ${a.name}`;
        bodyHtml = `
            <div class="wns-editor-grid">
                ${editorFieldHtml('成就名称', 'name', a.name, { span2: true })}
                ${editorTextareaHtml('成就介绍', 'desc', a.desc || '')}
                ${editorFieldHtml('达成条件', 'conditionText', a.conditionText || '', { span2: true })}
                ${editorFieldHtml('当前进度', 'progressText', a.progressText || '')}
                ${editorFieldHtml('变量AI记录备注', 'progressNote', a.progressNote || '')}
                ${editorFieldHtml('奖励经验', 'rewardExp', a.rewards?.exp ?? 0, { type: 'number', min: 0 })}
                ${editorFieldHtml('奖励通用点', 'rewardPoints', a.rewards?.points ?? 0, { type: 'number', min: 0 })}
                ${editorFieldHtml('奖励属性点', 'rewardAttrPoints', a.rewards?.attrPoints ?? 0, { type: 'number', min: 0 })}
                ${editorFieldHtml('奖励称号', 'rewardTitle', a.rewards?.title || '')}
            </div>
        `;
    }

    if (!bodyHtml) return '';

    return `
        <div class="wns-editor-backdrop" role="presentation">
            <div class="wns-editor-dialog" id="wns-editor-form" role="dialog" aria-label="${escapeHtml(title)}">
                <div class="wns-editor-header">
                    <span class="wns-card-title">${escapeHtml(title)}</span>
                    <button class="wns-close-btn" data-action="close-editor">关闭</button>
                </div>
                <div class="wns-editor-body">
                    ${bodyHtml}
                </div>
                <div class="wns-editor-footer">
                    <button class="wns-btn" data-action="close-editor">取消</button>
                    <button class="wns-btn emerald" data-action="save-editor">💾 保存修改</button>
                </div>
            </div>
        </div>
    `;
}

function readEditorFormValues(modal) {
    const form = modal?.querySelector('#wns-editor-form');
    const values = {};
    if (!form) return values;
    form.querySelectorAll('[data-field]').forEach((el) => {
        const key = el.dataset.field;
        if (!key) return;
        values[key] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return values;
}

async function saveActiveEditor(modal) {
    if (!activeEditor) return;
    const state = getState();
    const v = readEditorFormValues(modal);
    const kind = activeEditor.kind;
    const ctx = getSTContext();
    let mvuDirty = false;
    let mvuRec = null;
    const ensureMvuRec = () => {
        if (!mvuRec) mvuRec = findLatestMvuRecord(ctx);
        return mvuRec;
    };

    let toastMsg = '修改已保存。';

    if (kind === 'host') {
        state.hostName = String(v.hostName || state.hostName || '宿主').trim() || '宿主';
        state.level = Math.max(1, Math.floor(Number(v.level) || 1));
        state.points = Math.max(0, Math.floor(Number(v.points) || 0));
        state.exp = Math.max(0, Math.floor(Number(v.exp) || 0));
        state.freeAttrPoints = Math.max(0, Math.floor(Number(v.freeAttrPoints) || 0));
        state.totalKills = Math.max(0, Math.floor(Number(v.totalKills) || 0));
        const newTitle = String(v.equippedTitle || '').trim();
        if (newTitle) {
            if (!state.titles.includes(newTitle)) state.titles.push(newTitle);
            state.equippedTitle = newTitle;
        }
        const rec = ensureMvuRec();
        if (rec) {
            const special = {};
            for (const k of ['S', 'P', 'E', 'C', 'I', 'A', 'L']) {
                if (v[`sp_${k}`] !== undefined && v[`sp_${k}`] !== '') {
                    special[k] = Number(v[`sp_${k}`]);
                }
            }
            const core = {};
            for (const ck of ['hp_current', 'hp_max', 'stamina_current', 'stamina_max', 'sanity_current', 'sanity_max']) {
                if (v[ck] !== undefined && v[ck] !== '') core[ck] = Number(v[ck]);
            }
            const res = editMvuHostStats(rec.bundle.stat_data, state, { special, core });
            if (res.ok) mvuDirty = true;
            if (newTitle) {
                syncActiveTitleToMvu(rec.bundle.stat_data, state);
                mvuDirty = true;
            }
        }
        addLog(state, 'system', `宿主数值已手动修改并保存（Lv.${state.level}，通用点 ${state.points}，经验 ${state.exp}）。`);
        toastMsg = '宿主数值与属性已保存！';
    } else if (kind === 'skill') {
        const sk = state.skills.find((s) => s.id === activeEditor.id);
        if (!sk) return;
        const oldName = sk.name;
        const newName = String(v.name || oldName).trim() || oldName;
        sk.name = newName;
        sk.level = Math.max(1, Math.floor(Number(v.level) || 1));
        sk.rarity = RARITY_META[v.rarity] ? v.rarity : sk.rarity;
        sk.category = SKILL_CATEGORIES[v.category] ? v.category : sk.category;
        sk.desc = String(v.desc ?? '').trim();
        sk.attrBonuses = parseAttrBonusesInput(v.attrBonuses);
        sk.mvuSpec = sk.mvuSpec && typeof sk.mvuSpec === 'object' ? sk.mvuSpec : {};
        sk.mvuSpec.cost = String(v.cost ?? '').trim();
        sk.mvuSpec.tags = parseTagsInput(v.tags);
        sk.mvuSpec.effects = parseEffectsInput(v.effects);
        if (v.syncMvu) {
            const rec = ensureMvuRec();
            if (rec) {
                if (newName !== oldName && rec.bundle.stat_data?.['技能']?.[oldName]) {
                    delete rec.bundle.stat_data['技能'][oldName];
                }
                const mRes = materializeSkillToMvu(rec.bundle.stat_data, sk);
                if (mRes.ok) mvuDirty = true;
            }
        }
        addLog(state, 'system', `已编辑系统技能【${sk.name}】Lv.${sk.level}。`);
        toastMsg = `已保存技能【${sk.name}】${mvuDirty ? '并同步至 MVU' : ''}！`;
    } else if (kind === 'mvu-skill') {
        const rec = ensureMvuRec();
        if (!rec) {
            showToast('未检测到角色卡 MVU 数据，无法保存。', '【提示】');
            return;
        }
        const res = editMvuNativeSkill(rec.bundle.stat_data, state, activeEditor.name, {
            name: v.name,
            level: Number(v.level),
            category: v.category,
            type: v.type,
            cost: v.cost,
            desc: v.desc,
            tags: parseTagsInput(v.tags),
            effects: parseEffectsInput(v.effects),
        });
        if (!res.ok) {
            showToast(res.reason || '保存失败', '【提示】');
            return;
        }
        mvuDirty = true;
        toastMsg = res.message;
    } else if (kind === 'mvu-trait') {
        const rec = ensureMvuRec();
        if (!rec) {
            showToast('未检测到角色卡 MVU 数据，无法保存。', '【提示】');
            return;
        }
        const res = editMvuCustomTrait(rec.bundle.stat_data, state, activeEditor.name, {
            tier: Number(v.tier),
            attrMod: v.attrMod,
            combatEffect: v.combatEffect,
            desc: v.desc,
        });
        if (!res.ok) {
            showToast(res.reason || '保存失败', '【提示】');
            return;
        }
        mvuDirty = true;
        toastMsg = res.message;
    } else if (kind === 'bag-item') {
        const it = state.inventory.find((x) => x.id === activeEditor.id);
        if (!it) return;
        it.name = String(v.name || it.name).trim() || it.name;
        it.count = Math.max(1, Math.floor(Number(v.count) || 1));
        it.price = Math.max(0, Math.floor(Number(v.price) || 0));
        it.rarity = RARITY_META[v.rarity] ? v.rarity : it.rarity;
        it.category = ITEM_CATEGORIES.includes(v.category) ? v.category : it.category;
        it.desc = String(v.desc ?? '').trim();
        if (it.effect && typeof it.effect === 'object') {
            if (it.effect.kind === 'learnSkill') {
                it.effect.skillName = it.name;
                it.effect.desc = it.desc;
                it.effect.rarity = it.rarity;
                it.effect.skillCategory = it.category === '被动技能' ? 'passive' : it.category === '异能血统' ? 'ability' : 'active';
            } else if ('desc' in it.effect) {
                it.effect.desc = it.desc;
            }
        }
        const tags = parseTagsInput(v.tags);
        const effects = parseEffectsInput(v.effects);
        const mvuCat = String(v.mvuCategory ?? '').trim();
        const mvuW = v.mvuWeight !== '' && v.mvuWeight !== undefined ? Math.max(0, Number(v.mvuWeight) || 0) : null;
        if (it.mvuSpec || tags.length > 0 || Object.keys(effects).length > 0 || mvuCat || mvuW !== null) {
            it.mvuSpec = it.mvuSpec && typeof it.mvuSpec === 'object' ? it.mvuSpec : {};
            if (mvuCat) it.mvuSpec.category = mvuCat;
            if (mvuW !== null) it.mvuSpec.weight = mvuW;
            it.mvuSpec.tags = tags;
            it.mvuSpec.effects = effects;
        }
        if (it.buildingSpec) {
            it.buildingSpec.name = String(v.bldName || it.buildingSpec.name || '').trim();
            it.buildingSpec.type = String(v.bldType ?? it.buildingSpec.type ?? '').trim();
            it.buildingSpec.location = String(v.bldLocation ?? it.buildingSpec.location ?? '').trim();
            it.buildingSpec.capacity = Math.max(0, Math.floor(Number(v.bldCapacity) || 0));
            it.buildingSpec.power = String(v.bldPower ?? '').trim();
            it.buildingSpec.water = String(v.bldWater ?? '').trim();
            it.buildingSpec.defense = String(v.bldDefense ?? '').trim();
            it.buildingSpec.facilities = String(v.bldFacilities ?? '').trim();
            it.buildingSpec.siteRequirement = String(v.bldSiteReq ?? '').trim();
        }
        it.attrBonuses = parseAttrBonusesInput(v.attrBonuses);
        addLog(state, 'system', `已修改背包物品【${it.name}】×${it.count}。`);
        toastMsg = `已保存物品【${it.name}】！`;
    } else if (kind === 'blueprint') {
        const bp = (state.blueprints || []).find((b) => b.id === activeEditor.id);
        if (!bp) return;
        bp.targetName = String(v.targetName || bp.targetName).trim() || bp.targetName;
        bp.craftCost = Math.max(0, Math.floor(Number(v.craftCost) || 0));
        bp.rarity = RARITY_META[v.rarity] ? v.rarity : bp.rarity;
        bp.targetCategory = ITEM_CATEGORIES.includes(v.targetCategory) ? v.targetCategory : bp.targetCategory;
        bp.desc = String(v.desc ?? '').trim();
        const tags = parseTagsInput(v.tags);
        const effects = parseEffectsInput(v.effects);
        if (bp.mvuSpec || tags.length > 0 || Object.keys(effects).length > 0) {
            bp.mvuSpec = bp.mvuSpec && typeof bp.mvuSpec === 'object' ? bp.mvuSpec : {};
            bp.mvuSpec.tags = tags;
            bp.mvuSpec.effects = effects;
        }
        bp.attrBonuses = parseAttrBonusesInput(v.attrBonuses);
        addLog(state, 'system', `已修改图纸【${bp.targetName}】。`);
        toastMsg = `已保存图纸【${bp.targetName}】！`;
    } else if (kind === 'shop-item') {
        const item = state.customShopItems.find((x) => x.id === activeEditor.id)
            || (state.supplyCatalog || []).find((x) => x.id === activeEditor.id);
        if (!item) return;
        item.name = String(v.name || item.name).trim() || item.name;
        item.price = Math.max(1, Math.floor(Number(v.price) || 1));
        item.packQty = Math.max(1, Math.floor(Number(v.packQty) || 1));
        item.limit = Math.max(0, Math.floor(Number(v.limit) || 0));
        const newBought = Math.max(0, Math.floor(Number(v.boughtCount) || 0));
        state.shopPurchaseCounts = state.shopPurchaseCounts || {};
        if (newBought <= 0) delete state.shopPurchaseCounts[item.id];
        else state.shopPurchaseCounts[item.id] = newBought;
        item.attrBonuses = parseAttrBonusesInput(v.attrBonuses);
        item.rarity = RARITY_META[v.rarity] ? v.rarity : item.rarity;
        item.category = ITEM_CATEGORIES.includes(v.category) ? v.category : item.category;
        item.desc = String(v.desc ?? '').trim();
        if (item.effect && typeof item.effect === 'object') {
            if (item.effect.kind === 'learnSkill') {
                item.effect.skillName = item.name;
                item.effect.desc = item.desc;
                item.effect.rarity = item.rarity;
                item.effect.skillCategory = item.category === '被动技能' ? 'passive' : item.category === '异能血统' ? 'ability' : 'active';
            } else if ('desc' in item.effect) {
                item.effect.desc = item.desc;
            }
        }
        const tags = parseTagsInput(v.tags);
        const effects = parseEffectsInput(v.effects);
        if (item.mvuSpec || tags.length > 0 || Object.keys(effects).length > 0) {
            item.mvuSpec = item.mvuSpec && typeof item.mvuSpec === 'object' ? item.mvuSpec : {};
            item.mvuSpec.tags = tags;
            item.mvuSpec.effects = effects;
        }
        addLog(state, 'system', `已修改商城商品【${item.name}】。`);
        toastMsg = `已保存商品【${item.name}】！`;
    } else if (kind === 'shelter') {
        const rec = ensureMvuRec();
        if (!rec) {
            showToast('未检测到角色卡 MVU 数据，无法保存。', '【提示】');
            return;
        }
        const res = editMvuShelter(rec.bundle.stat_data, state, activeEditor.name, {
            name: v.name,
            type: v.type,
            location: v.location,
            capacity: Number(v.capacity),
            condition: Number(v.condition),
            status: v.status,
            power: v.power,
            water: v.water,
            defense: v.defense,
            facilities: v.facilities,
        });
        if (!res.ok) {
            showToast(res.reason || '保存失败', '【提示】');
            return;
        }
        mvuDirty = true;
        toastMsg = res.message;
    } else if (kind === 'camp-building') {
        const rec = ensureMvuRec();
        if (!rec) {
            showToast('未检测到角色卡 MVU 数据，无法保存。', '【提示】');
            return;
        }
        const res = editMvuCampBuilding(rec.bundle.stat_data, state, activeEditor.name, {
            name: v.name,
            type: v.type,
            level: Number(v.level),
            condition: Number(v.condition),
            status: v.status,
            effect: v.effect,
            desc: v.desc,
        });
        if (!res.ok) {
            showToast(res.reason || '保存失败', '【提示】');
            return;
        }
        mvuDirty = true;
        toastMsg = res.message;
    } else if (kind === 'quest') {
        const q = state.quests.find((x) => (activeEditor.id && x.id === activeEditor.id) || x.name === activeEditor.name);
        if (!q) return;
        q.name = String(v.name || q.name).trim() || q.name;
        q.type = String(v.type || q.type || '支线任务').trim();
        q.desc = String(v.desc ?? '').trim();
        q.progressText = String(v.progressText ?? '').trim();
        q.progressNote = String(v.progressNote ?? '').trim();
        q.rewards = q.rewards && typeof q.rewards === 'object' ? q.rewards : {};
        q.rewards.exp = Math.max(0, Math.floor(Number(v.rewardExp) || 0));
        q.rewards.points = Math.max(0, Math.floor(Number(v.rewardPoints) || 0));
        q.rewards.attrPoints = Math.max(0, Math.floor(Number(v.rewardAttrPoints) || 0));
        const rec = ensureMvuRec();
        if (rec) {
            syncQuestsAndAchievementsToMvu(rec.bundle.stat_data, state);
            mvuDirty = true;
        }
        addLog(state, 'system', `已修改任务【${q.name}】。`);
        toastMsg = `已保存任务【${q.name}】！`;
    } else if (kind === 'achievement') {
        const a = state.achievements.find((x) => (activeEditor.id && x.id === activeEditor.id) || x.name === activeEditor.name);
        if (!a) return;
        a.name = String(v.name || a.name).trim() || a.name;
        a.desc = String(v.desc ?? '').trim();
        a.conditionText = String(v.conditionText ?? '').trim();
        a.progressText = String(v.progressText ?? '').trim();
        a.progressNote = String(v.progressNote ?? '').trim();
        a.rewards = a.rewards && typeof a.rewards === 'object' ? a.rewards : {};
        a.rewards.exp = Math.max(0, Math.floor(Number(v.rewardExp) || 0));
        a.rewards.points = Math.max(0, Math.floor(Number(v.rewardPoints) || 0));
        a.rewards.attrPoints = Math.max(0, Math.floor(Number(v.rewardAttrPoints) || 0));
        const rTitle = String(v.rewardTitle ?? '').trim();
        if (rTitle) a.rewards.title = rTitle;
        else delete a.rewards.title;
        const rec = ensureMvuRec();
        if (rec) {
            syncQuestsAndAchievementsToMvu(rec.bundle.stat_data, state);
            mvuDirty = true;
        }
        addLog(state, 'system', `已修改成就【${a.name}】。`);
        toastMsg = `已保存成就【${a.name}】！`;
    }

    if (mvuDirty && mvuRec) {
        await commitMvuRecord(mvuRec, ctx);
    }
    await persistState();
    activeEditor = null;
    renderModal();
    showToast(toastMsg, '【已保存】');
}

// ==================== 交互事件委托 ====================

async function handleModalClick(e) {
    if (e.target.classList?.contains('wns-editor-backdrop')) {
        activeEditor = null;
        renderModal();
        return;
    }

    const target = e.target.closest('[data-action], [data-tab]');
    if (!target) {
        if (e.target.id === 'st-wn-sys-modal') closeModal();
        return;
    }

    if (target.dataset.tab) {
        activeTab = target.dataset.tab;
        renderModal();
        return;
    }

    const action = target.dataset.action;
    const state = getState();
    let needSave = false;

    switch (action) {
        case 'close':
            closeModal();
            return;
        case 'open-editor':
            activeEditor = {
                kind: target.dataset.editKind || '',
                id: target.dataset.editId || '',
                name: target.dataset.editName || '',
            };
            renderModal();
            return;
        case 'close-editor':
            activeEditor = null;
            renderModal();
            return;
        case 'save-editor':
            await saveActiveEditor(document.getElementById('st-wn-sys-modal'));
            return;
        case 'reset-win-pos': {
            const settings = getGlobalSettings();
            settings.windowPos = null;
            saveGlobalSettings();
            applyWindowPosition();
            return;
        }
        case 'level-up': {
            const res = levelUpCharacter(state);
            showToast(res.ok ? res.message : res.reason, res.ok ? '【等级提升！】' : '【系统提示】');
            needSave = res.ok;
            break;
        }
        case 'add-attr': {
            const res = allocateAttribute(state, target.dataset.key, Number(target.dataset.amt) || 1);
            showToast(res.ok ? res.message : res.reason, res.ok ? '【属性强化】' : '【系统提示】');
            needSave = res.ok;
            break;
        }
        case 'filter-skill':
            activeSkillFilter = target.dataset.filter;
            break;
        case 'mvu-toggle-autosync': {
            const settings = getGlobalSettings();
            settings.autoSyncMvu = target.checked;
            saveGlobalSettings();
            showToast(settings.autoSyncMvu ? '已开启：系统操作自动同步至《缄默之秋》MVU！' : '已切换为手动同步 MVU。', '【MVU 联动】');
            return;
        }
        case 'mvu-add-special': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = allocateMvuSpecial(rec.bundle.stat_data, state, target.dataset.sp, 1);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【SPECIAL 强化】');
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-emergency': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = applyMvuEmergencyAction(rec.bundle.stat_data, state, target.dataset.id);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【系统急救完成】');
                needSave = true;
            } else {
                showToast(res.reason, '【通用点不足】');
            }
            break;
        }
        case 'mvu-purge-neg-trait': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = purgeMvuNegativeTrait(rec.bundle.stat_data, state, target.dataset.trait);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【负面特质已净化】');
                needSave = true;
            } else {
                showToast(res.reason, '【净化失败】');
            }
            break;
        }
        case 'mvu-purge-gun-silence': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = purgeGunSilenceCurse(rec.bundle.stat_data, state);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【枪声寂灭诅咒已消除】');
                needSave = true;
            } else {
                showToast(res.reason, '【消除失败】');
            }
            break;
        }
        case 'mvu-sync-skill': {
            const sk = state.skills.find((s) => s.id === target.dataset.id);
            if (!sk) return;
            const res = await tryAutoSyncSkillToMvu(sk, { force: true });
            showToast(res?.ok ? res.message : (res?.reason || '未检测到 MVU 数据'), '【MVU 同步】');
            break;
        }
        case 'mvu-upgrade-skill': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = upgradeMvuSkill(rec.bundle.stat_data, state, target.dataset.name);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【技能突破！】');
                if (res.unlockedAchievements?.length) {
                    res.unlockedAchievements.forEach((a) => showToast(`成就解锁：${a.name}`, '【系统成就】'));
                }
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-learn-foundation': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = learnMvuFoundationSkill(rec.bundle.stat_data, state, target.dataset.name);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【技能灌顶成功】');
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-unlock-tactical': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = unlockMvuTacticalMove(rec.bundle.stat_data, state, target.dataset.name);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【战技领悟！】');
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-upgrade-trait': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = upgradeMvuCustomTrait(rec.bundle.stat_data, state, target.dataset.key);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【异能进化！】');
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-awaken-trait-move': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = awakenMvuTraitActiveMove(rec.bundle.stat_data, state, target.dataset.key);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【战技具现！】');
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-awaken-mr': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = awakenMatterReconstructMove(rec.bundle.stat_data, state);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【质形重构·战技具现！】');
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-upgrade-mr': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const res = upgradeMatterReconstruct(rec.bundle.stat_data, state);
            if (res.ok) {
                await commitMvuRecord(rec, ctx);
                showToast(res.message, '【质形重构·异能进化！】');
                needSave = true;
            } else {
                showToast(res.reason, '【MVU 提示】');
            }
            break;
        }
        case 'mvu-transfer-equip':
        case 'mvu-transfer-bag': {
            if (mvuTransferBusy) return;
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            mvuTransferBusy = true;
            renderModal();
            try {
                const liveState = getState();
                const res = transferItemToMvu(rec.bundle.stat_data, liveState, target.dataset.id, {
                    target: action === 'mvu-transfer-equip' ? 'equip' : 'bag',
                    deferDeduct: true,
                });
                if (res.ok) {
                    const committed = await commitMvuRecord(rec, ctx);
                    if (committed) {
                        res.commitDeduct?.();
                        showToast(res.message, '【物品已转移至终端】');
                        needSave = true;
                    } else {
                        showToast('写入终端 MVU 失败，已保护物品保留在系统背包中！', '【转移失败】');
                    }
                } else {
                    showToast(res.reason, '【转移提示】');
                }
            } finally {
                mvuTransferBusy = false;
            }
            break;
        }
        case 'mvu-transfer-all-bag': {
            if (mvuTransferBusy) return;
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            mvuTransferBusy = true;
            renderModal();
            try {
                const liveState = getState();
                const res = transferAllBagItemsToMvu(rec.bundle.stat_data, liveState, { deferDeduct: true });
                if (res.ok) {
                    const committed = await commitMvuRecord(rec, ctx);
                    if (committed) {
                        res.commitDeduct?.();
                        showToast(res.message, '【批量转移完成】');
                        needSave = true;
                    } else {
                        showToast('写入终端 MVU 失败，已保护物品保留在系统背包中！', '【批量转移失败】');
                    }
                } else {
                    showToast(res.reason, '【转移提示】');
                }
            } finally {
                mvuTransferBusy = false;
            }
            break;
        }
        case 'mvu-sync-progress-mirror': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到《缄默之秋3.5》MVU 数据。', '【MVU 提示】');
                return;
            }
            const notes = syncMvuVariableProgress(rec.bundle.stat_data, state);
            await commitMvuRecord(rec, ctx);
            notes.forEach((n) => showToast(n.text, '【变量AI进度结算】'));
            showToast('已将进行中任务与剧情成就同步至 MVU /万界系统进度，交由变量 AI 持续统计！', '【同步完成】');
            needSave = true;
            break;
        }
        case 'subapi-comprehend-skill': {
            const hInput = document.getElementById('wns-skill-hint-input');
            const cSelect = document.getElementById('wns-skill-cat-select');
            if (hInput) skillGenHint = hInput.value.trim();
            if (cSelect) skillGenCat = cSelect.value || 'auto';

            const cfg = getSubApiConfig();
            if (!cfg.enabled) {
                showToast('请先在「副API设置」中启用并配置独立副API，才能实时推演技能！', '【需要启用副API】');
                activeTab = 'subapi';
                break;
            }

            subApiBusy = true;
            skillDeduceStatus = { ok: true, message: `正在连接副API（${cfg.model || cfg.provider}）推演候选技能，请稍候...` };
            renderModal();
            const wbRulesText = await getBoundWbRulesText(cfg);
            const messages = buildSkillComprehendMessages(
                state,
                getRecentChatMessages(cfg.contextTurns || 4),
                { hint: skillGenHint, category: skillGenCat },
                cfg.extraPrompt,
                getMvuDigestSafe(),
                wbRulesText,
            );
            const res = await callSubApi(cfg, messages, { stContext: getSTContext(), stRequestHeaders: stRequestHeadersFn, minMaxTokens: 4096 });
            subApiBusy = false;
            if (!res.ok) {
                skillDeduceStatus = { ok: false, message: `技能推演失败（未扣除经验）：${res.error}` };
                showToast(`技能推演失败（已保护经验未扣除）：${res.error}`, '【副API错误】');
                break;
            }
            const cands = parseSubApiSkillCandidatesPayload(res.text, skillGenCat);
            if (!cands || cands.length === 0) {
                skillDeduceStatus = { ok: false, message: '副API未返回有效的候选技能列表（未扣除经验），请重试。' };
                showToast('副API未返回有效的技能推演数据（已保护经验未扣除），请重试。', '【解析提示】');
                break;
            }
            skillCandidates = cands;
            skillDeduceStatus = { ok: true, message: `已推演出 ${cands.length} 个候选技能（暂未扣经验），请挑选心仪的一项点击「领悟习得」。` };
            break;
        }
        case 'clear-skill-candidates':
            skillCandidates = [];
            skillDeduceStatus = null;
            break;
        case 'adopt-deduced-skill': {
            const cand = skillCandidates.find((c) => c.id === target.dataset.id);
            if (!cand) {
                showToast('未找到该候选技能，请重新推演', '【技能领悟】');
                break;
            }
            const liveState = getState();
            if (liveState.exp < SUBAPI_SKILL_DEDUCE_COST) {
                showToast(`通用经验不足（领悟需 ${SUBAPI_SKILL_DEDUCE_COST}，当前 ${liveState.exp}）。`, '【经验不足】');
                break;
            }
            liveState.exp -= SUBAPI_SKILL_DEDUCE_COST;
            const applyRes = learnOrUpgradeSkill(liveState, {
                name: cand.name,
                category: cand.category,
                rarity: cand.rarity,
                desc: cand.desc,
                mvuSpec: cand.mvuSpec,
            });
            if (applyRes.ok) {
                if (applyRes.skill) await tryAutoSyncSkillToMvu(applyRes.skill);
                skillCandidates = [];
                skillDeduceStatus = null;
                showToast(applyRes.message, '【技能领悟成功！】');
                needSave = true;
            } else {
                liveState.exp += SUBAPI_SKILL_DEDUCE_COST;
                showToast(applyRes.reason || '技能应用失败，已退还经验。', '【系统提示】');
            }
            break;
        }
        case 'mvu-sync-item': {
            const it = state.inventory.find((i) => i.id === target.dataset.id);
            if (!it) return;
            const res = await tryAutoSyncItemToMvu(it, { force: true, qty: it.count || 1 });
            showToast(res?.ok ? res.message : (res?.reason || '未检测到 MVU 数据'), '【MVU 具现】');
            break;
        }
        case 'upgrade-skill': {
            const res = upgradeSkill(state, target.dataset.id);
            showToast(res.ok ? res.message : res.reason, res.ok ? '【技能突破！】' : '【系统提示】');
            if (res.ok && res.skill) {
                await tryAutoSyncSkillToMvu(res.skill);
            }
            needSave = res.ok;
            break;
        }
        case 'manual-quest-done': {
            const res = applySystemTags(state, `[SYS:QUEST_DONE|名称=${target.dataset.name}]`, `manual_${uid()}`);
            if (res.applied) {
                res.notifications.forEach((n) => showToast(n.text));
                needSave = true;
            }
            break;
        }
        case 'manual-quest-fail': {
            const res = applySystemTags(state, `[SYS:QUEST_FAIL|名称=${target.dataset.name}]`, `manual_${uid()}`);
            if (res.applied) {
                res.notifications.forEach((n) => showToast(n.text));
                needSave = true;
            }
            break;
        }
        case 'filter-shop':
            activeShopCategory = target.dataset.cat;
            break;
        case 'buy-item': {
            const res = buyShopItem(state, target.dataset.id);
            showToast(res.ok ? res.message : res.reason, res.ok ? '【购买成功】' : '【余额不足】');
            needSave = res.ok;
            break;
        }
        case 'select-gacha-theme':
            gachaThemeId = target.dataset.theme || 'all';
            break;
        case 'gacha': {
            const cnt = Number(target.dataset.count) || 1;
            const wishInput = document.getElementById('wns-gacha-wish-input');
            if (wishInput) gachaWishKeyword = wishInput.value.trim();

            const rollPreview = previewGachaRoll(state, cnt, gachaThemeId);
            if (!rollPreview.ok) {
                showToast(rollPreview.reason, '【通用点不足】');
                break;
            }

            const cfg = getSubApiConfig();
            if (!cfg.enabled) {
                showToast('请先在「副API设置」中启用并配置独立副API，才能实时锻造盲盒奖品！', '【需要启用副API】');
                activeTab = 'subapi';
                break;
            }

            subApiBusy = true;
            renderModal();
            const wbRulesText = await getBoundWbRulesText(cfg);
            const messages = buildGachaForgeMessages(
                state,
                rollPreview.slots,
                { themeLabel: rollPreview.theme.label, wishKeyword: gachaWishKeyword },
                getRecentChatMessages(cfg.contextTurns || 4),
                cfg.extraPrompt,
                getMvuDigestSafe(),
                wbRulesText,
            );
            const res = await callSubApi(cfg, messages, {
                stContext: getSTContext(),
                stRequestHeaders: stRequestHeadersFn,
                minMaxTokens: 4096,
                timeoutMs: 90000,
            });
            subApiBusy = false;
            if (!res.ok) {
                showToast(`副API锻造抽奖失败（已保护通用点未扣费）：${res.error}`, '【副API错误】');
                break;
            }
            const forgedItems = parseSubApiItemsPayload(res.text);
            const liveState = getState();
            const commitRes = commitSubApiGacha(liveState, rollPreview, forgedItems);
            if (commitRes.ok) {
                lastGachaResults = commitRes.results;
                showToast(commitRes.message, '【幸运轮盘！】');
                needSave = true;
            } else {
                showToast(commitRes.reason, '【系统提示】');
            }
            break;
        }
        case 'goto-bag':
            activeTab = 'bag';
            break;
        case 'filter-bag':
            bagFilter = target.dataset.filter || '全部';
            break;
        case 'recycle-item': {
            const targetItem = state.inventory.find((i) => i.id === target.dataset.id);
            if (!targetItem) {
                showToast('背包中不存在该物品', '【系统回收】');
                break;
            }
            const qty = Math.max(1, Math.min(Number(targetItem.count) || 1, Math.floor(Number(target.dataset.qty) || 1)));
            const gain = getRecycleValue(targetItem) * qty;
            if (!window.confirm(`确定要回收【${targetItem.name}】×${qty} 吗？\n回收后将从系统背包移除并返还 ${gain} 通用点。`)) {
                break;
            }
            const res = recycleInventoryItem(state, targetItem.id, qty);
            showToast(res.ok ? res.message : res.reason, '【系统回收】');
            needSave = res.ok;
            break;
        }
        case 'use-item': {
            const targetItem = state.inventory.find((i) => i.id === target.dataset.id);
            if (targetItem && (targetItem.category === '建筑设施' || targetItem.effect?.kind === 'deployBuilding')) {
                const ctx = getSTContext();
                const rec = findLatestMvuRecord(ctx);
                const curLoc = String(rec?.bundle?.stat_data?.['环境']?.location || '').trim();
                const bSpec = targetItem.buildingSpec || {};
                const bName = bSpec.buildingName || targetItem.name;
                const siteReq = bSpec.siteRequirement || '需在相对开阔且地基稳固的地点展开';
                const actionLine = `我在${curLoc ? `【${curLoc}】` : '当前位置'}取出并激活了【${targetItem.name}】，尝试在此处空间展开建筑【${bName}】（类型：${bSpec.buildingType || '据点'}，容量：${bSpec.capacity ?? 4}人；供能：${bSpec.power || '独立供能'}；供水：${bSpec.water || '净水系统'}；防御：${bSpec.defense || '装甲防护'}；设施：${bSpec.facilities || '基础生活与仓储设施'}；选址要求：${siteReq}）。`;
                const filled = appendTextToChatInput(actionLine);
                if (filled) {
                    closeModal();
                    showToast(`已将【${bName}】的展开指令填入输入框（未直接写入MVU，请发送由正文AI处理）`, '【建筑展开】');
                } else {
                    showToast('未找到聊天输入框，无法填入展开指令', '【建筑展开】');
                }
                break;
            }
            const wasSkillOrBlueprint = targetItem && (targetItem.category === '制造图纸' || targetItem.effect?.kind === 'learnBlueprint' || targetItem.effect?.kind === 'learnSkill' || ['主动技能', '被动技能', '异能血统'].includes(targetItem.category));
            const res = useInventoryItem(state, target.dataset.id);
            showToast(res.ok ? res.message : res.reason, '【背包物品】');
            if (res.ok && targetItem) {
                if (targetItem.equipped || !wasSkillOrBlueprint) {
                    if (targetItem.equipped) {
                        await tryAutoSyncItemToMvu(targetItem, { qty: 1 });
                    }
                } else if (targetItem.category === '制造图纸' || targetItem.effect?.kind === 'learnBlueprint') {
                    await tryAutoSyncItemToMvu(targetItem, { qty: 1 });
                    const learnedBp = (state.blueprints || []).find((b) => b.name === targetItem.name || b.targetName === targetItem.blueprintSpec?.targetName);
                    if (learnedBp) {
                        const ctx = getSTContext();
                        const rec = findLatestMvuRecord(ctx);
                        const wbRes = await syncBlueprintToCharacterWorldbook(ctx, learnedBp, { mvuStatData: rec?.bundle?.stat_data || null, stRequestHeaders: stRequestHeadersFn });
                        if (wbRes?.ok) {
                            showToast(`已写入角色专属图纸世界书【${wbRes.worldName}】→ ${wbRes.entryComment}`, '【图纸归档】');
                        }
                    }
                } else {
                    const skName = targetItem.effect?.skillName || targetItem.name;
                    const learnedSk = state.skills.find((s) => s.name === skName.replace(/^【.*?】/, '').trim());
                    if (learnedSk) await tryAutoSyncSkillToMvu(learnedSk);
                }
            }
            needSave = res.ok;
            break;
        }
        case 'mvu-sync-blueprint': {
            const bp = (state.blueprints || []).find((b) => b.id === target.dataset.id);
            if (!bp) return;
            const res = await tryAutoSyncItemToMvu({
                name: bp.name,
                category: '制造图纸',
                rarity: bp.rarity,
                desc: bp.desc,
                targetDesc: bp.targetDesc || '',
                mvuSpec: bp.mvuSpec || null,
                blueprintSpec: bp,
            }, { force: true, qty: 1 });
            showToast(res?.ok ? res.message : (res?.reason || '未检测到 MVU 数据'), '【图纸双向同步】');
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            await syncBlueprintToCharacterWorldbook(ctx, bp, { mvuStatData: rec?.bundle?.stat_data || null, stRequestHeaders: stRequestHeadersFn });
            break;
        }
        case 'sync-all-blueprints-wb': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            const wbRes = await syncAllBlueprintsToCharacterWorldbook(ctx, state.blueprints || [], { mvuStatData: rec?.bundle?.stat_data || null, stRequestHeaders: stRequestHeadersFn });
            showToast(
                wbRes?.ok ? `已将 ${wbRes.count} 份图纸全部写入并绑定至【${wbRes.worldName}】！` : (wbRes?.reason || '同步失败'),
                wbRes?.ok ? '【图纸档案世界书】' : '【提示】',
            );
            break;
        }
        case 'craft-blueprint': {
            const matCheck = document.getElementById('wns-craft-use-mat');
            if (matCheck) craftUseMaterial = matCheck.checked;
            const res = craftFromBlueprint(state, target.dataset.id, { useMaterial: craftUseMaterial });
            showToast(res.ok ? res.message : res.reason, res.ok ? '【制造成功！】' : '【制造失败】');
            needSave = res.ok;
            break;
        }
        case 'run-manual-tag': {
            const input = document.getElementById('wns-manual-tag-input');
            const val = input?.value?.trim();
            if (!val) return;
            const res = applySystemTags(state, val, `manual_${uid()}`);
            if (res.applied) {
                res.notifications.forEach((n) => showToast(n.text));
                input.value = '';
                needSave = true;
            } else {
                showToast('未识别到有效的 [SYS:...] 标签格式', '【格式提示】');
            }
            break;
        }
        case 'reset-chat-state': {
            const ctx = getSTContext();
            const fresh = createDefaultState(ctx?.name1 || '宿主');
            if (ctx?.chatMetadata) {
                ctx.chatMetadata[EXTENSION_KEY] = fresh;
            } else {
                globalThis.__wnsFallbackState = fresh;
            }
            lastGachaResults = [];
            showToast('已重置当前对话的万界至高系统存档。', '【系统重置】');
            needSave = true;
            break;
        }
        case 'subapi-preset': {
            const cfg = getSubApiConfig();
            cfg.apiUrl = target.dataset.url || cfg.apiUrl;
            if (target.dataset.model) cfg.model = target.dataset.model;
            cfg.cachedModels = [];
            saveGlobalSettings();
            subApiTestStatus = { ok: true, message: `已套用预设地址：${cfg.apiUrl}（模型：${cfg.model}）` };
            break;
        }
        case 'subapi-toggle-key':
            showSubApiKey = !showSubApiKey;
            break;
        case 'subapi-refresh-wb': {
            syncSubApiDomInputs();
            clearWorldbookRuleCache();
            const cfg = getSubApiConfig();
            subApiBusy = true;
            renderModal();
            availableWorldbookList = await fetchAvailableWorldbookNames(getSTContext());
            await getBoundWbRulesText(cfg, true);
            subApiBusy = false;
            showToast(
                wbRuleStatus?.ok
                    ? `已绑定【${wbRuleStatus.worldName}】，提取 ${wbRuleStatus.matchedComments.length} 条规范。`
                    : '未检测到匹配的世界书规范条目，请检查世界书名称或关键词。',
                '【世界书绑定检测】',
            );
            break;
        }
        case 'subapi-fetch-models': {
            syncSubApiDomInputs();
            const cfg = getSubApiConfig();
            subApiBusy = true;
            subApiModelFilter = '';
            renderModal();
            const res = await fetchSubApiModels(cfg, { stRequestHeaders: stRequestHeadersFn });
            subApiBusy = false;
            if (res.ok) {
                const latestCfg = getSubApiConfig();
                latestCfg.cachedModels = res.models;
                if (!latestCfg.model && res.models.length > 0) {
                    latestCfg.model = res.models[0];
                }
                saveGlobalSettings();
                subApiTestStatus = { ok: true, message: `成功拉取 ${res.models.length} 个可用模型，请在下方下拉框选择。` };
            } else {
                subApiTestStatus = { ok: false, message: `拉取模型失败：${res.error}` };
            }
            break;
        }
        case 'subapi-test': {
            syncSubApiDomInputs();
            const cfg = getSubApiConfig();
            subApiBusy = true;
            subApiTestStatus = { ok: true, message: '正在连接副 API 进行测试...' };
            renderModal();
            const res = await testSubApiConnection(cfg, { stContext: getSTContext(), stRequestHeaders: stRequestHeadersFn });
            subApiBusy = false;
            subApiTestStatus = res.ok
                ? { ok: true, message: `连接成功（耗时 ${res.latencyMs}ms）：${res.text}` }
                : { ok: false, message: `连接失败（${res.latencyMs}ms）：${res.error}` };
            break;
        }
        case 'subapi-ask': {
            syncSubApiDomInputs();
            const input = document.getElementById('wns-subapi-ask-input');
            const q = input?.value?.trim();
            if (!q) {
                showToast('请先输入想询问系统主脑的问题。', '【提示】');
                return;
            }
            const cfg = getSubApiConfig();
            subApiBusy = true;
            renderModal();
            const messages = buildSystemAskMessages(state, getRecentChatMessages(cfg.contextTurns || 4), q, cfg.extraPrompt, getMvuDigestSafe());
            const res = await callSubApi(cfg, messages, { stContext: getSTContext(), stRequestHeaders: stRequestHeadersFn });
            subApiBusy = false;
            if (res.ok) {
                subApiAskAnswer = res.text;
            } else {
                subApiAskAnswer = `请求失败：${res.error}`;
            }
            break;
        }
        case 'subapi-gen-quest': {
            const hintInput = document.getElementById('wns-quest-hint-input');
            if (hintInput) questGenHint = hintInput.value.trim();
            const cfg = getSubApiConfig();
            subApiBusy = true;
            renderModal();
            const wbRulesTextQ = await getBoundWbRulesText(cfg);
            const messages = buildQuestGenMessages(state, getRecentChatMessages(cfg.contextTurns || 4), questGenHint, cfg.extraPrompt, getMvuDigestSafe(), wbRulesTextQ);
            const res = await callSubApi(cfg, messages, { stContext: getSTContext(), stRequestHeaders: stRequestHeadersFn, minMaxTokens: 4096 });
            subApiBusy = false;
            if (!res.ok) {
                showToast(`副API生成任务失败：${res.error}`, '【副API错误】');
                break;
            }
            const liveState = getState();
            const parsedQuests = parseQuestGenJson(res.text);
            let applied = false;
            if (parsedQuests.length > 0) {
                let addedCount = 0;
                for (const q of parsedQuests) {
                    if (addStructuredQuest(liveState, q).ok) addedCount++;
                }
                applied = addedCount > 0;
            } else {
                applied = applySystemTags(liveState, res.text, `subquest_${uid()}`).applied;
            }
            if (applied) {
                const ctx = getSTContext();
                const rec = findLatestMvuRecord(ctx);
                if (rec?.bundle?.stat_data) {
                    syncQuestsAndAchievementsToMvu(rec.bundle.stat_data, liveState);
                    await commitMvuRecord(rec, ctx);
                }
                applyRes.notifications.forEach((n) => showToast(n.text, '【叮！新任务】'));
                needSave = true;
            } else {
                showToast('副API未返回有效的任务标签。', '【提示】');
            }
            break;
        }
        case 'subapi-gen-achievement': {
            const hintInput = document.getElementById('wns-ach-hint-input');
            if (hintInput) achGenHint = hintInput.value.trim();
            const cfg = getSubApiConfig();
            if (!cfg.enabled) {
                showToast('请先在「副API设置」中启用并配置独立副API！', '【需要启用副API】');
                activeTab = 'subapi';
                break;
            }
            subApiBusy = true;
            renderModal();
            const wbRulesTextA = await getBoundWbRulesText(cfg);
            const messages = buildAchievementGenMessages(state, getRecentChatMessages(cfg.contextTurns || 4), achGenHint, cfg.extraPrompt, getMvuDigestSafe(), wbRulesTextA);
            const res = await callSubApi(cfg, messages, { stContext: getSTContext(), stRequestHeaders: stRequestHeadersFn, minMaxTokens: 4096 });
            subApiBusy = false;
            if (!res.ok) {
                showToast(`副API生成成就失败：${res.error}`, '【副API错误】');
                break;
            }
            const liveState = getState();
            const parsedAchs = parseAchievementGenJson(res.text);
            let applied = false;
            if (parsedAchs.length > 0) {
                let addedCount = 0;
                for (const a of parsedAchs) {
                    if (addStructuredAchievement(liveState, a).ok) addedCount++;
                }
                applied = addedCount > 0;
            } else {
                applied = applySystemTags(liveState, res.text, `subach_${uid()}`).applied;
            }
            if (applied) {
                const ctx = getSTContext();
                const rec = findLatestMvuRecord(ctx);
                if (rec?.bundle?.stat_data) {
                    syncQuestsAndAchievementsToMvu(rec.bundle.stat_data, liveState);
                    await commitMvuRecord(rec, ctx);
                }
                applyRes.notifications.forEach((n) => showToast(n.text, '【叮！新专属成就】'));
                needSave = true;
            } else {
                showToast('副API未返回有效的成就标签。', '【提示】');
            }
            break;
        }
        case 'mvu-upgrade-shelter': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到当前对话的 MVU 变量数据', '【建筑升级】');
                break;
            }
            const res = upgradeMvuShelterAttr(rec.bundle.stat_data, state, target.dataset.name, target.dataset.key);
            if (res.ok) await commitMvuRecord(rec, ctx);
            showToast(res.ok ? res.message : res.reason, '【建筑升级】');
            needSave = res.ok;
            break;
        }
        case 'mvu-upgrade-camp-bld': {
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到当前对话的 MVU 变量数据', '【建筑升级】');
                break;
            }
            const res = upgradeMvuCampBuilding(rec.bundle.stat_data, state, target.dataset.name, target.dataset.mode || 'level');
            if (res.ok) await commitMvuRecord(rec, ctx);
            showToast(res.ok ? res.message : res.reason, '【营地升级】');
            needSave = res.ok;
            break;
        }
        case 'select-bld-target':
            buildingTargetValue = target.dataset.val || '';
            break;
        case 'subapi-gen-facility': {
            const qInput = document.getElementById('wns-bld-facility-input');
            const tSelect = document.getElementById('wns-bld-target-select');
            if (qInput) buildingFacilityQuery = qInput.value.trim();
            if (tSelect) buildingTargetValue = tSelect.value;

            const cfg = getSubApiConfig();
            if (!cfg.enabled) {
                showToast('请先在「副API设置」中启用并配置独立副API！', '【需要启用副API】');
                activeTab = 'subapi';
                break;
            }
            const [tKind, tName] = String(buildingTargetValue || '').split('::');
            const targetKind = tKind === 'shelter' ? 'shelter' : 'camp';
            const targetLabel = tKind === 'shelter'
                ? `庇护所【${tName}】`
                : tKind === 'camp_replace'
                    ? `营地建筑【${tName}】`
                    : '营地新建建筑';

            subApiBusy = true;
            buildingFacilityStatus = { ok: true, message: `正在连接副API（${cfg.model || cfg.provider}）生成设施方案...` };
            renderModal();
            const messages = buildBuildingFacilityGenMessages(
                state,
                getRecentChatMessages(cfg.contextTurns || 4),
                { query: buildingFacilityQuery, targetLabel, targetKind },
                cfg.extraPrompt,
                getMvuDigestSafe(),
            );
            const res = await callSubApi(cfg, messages, { stContext: getSTContext(), stRequestHeaders: stRequestHeadersFn, minMaxTokens: 4096 });
            subApiBusy = false;
            if (!res.ok) {
                buildingFacilityStatus = { ok: false, message: `副API生成失败：${res.error}` };
                showToast(`副API生成设施失败：${res.error}`, '【副API错误】');
                break;
            }
            const parsed = parseBuildingFacilityGenJson(res.text);
            if (parsed.length === 0) {
                buildingFacilityStatus = { ok: false, message: '副API返回格式无法解析为设施列表，请重试。' };
                showToast('副API返回未能解析为设施选项', '【格式异常】');
                break;
            }
            buildingFacilityOptions = parsed;
            buildingFacilityStatus = { ok: true, message: `已生成 ${parsed.length} 个设施方案，可直接点击部署或替换。` };
            break;
        }
        case 'mvu-deploy-facility':
        case 'mvu-replace-facility': {
            const fac = buildingFacilityOptions.find((f) => f.id === target.dataset.id);
            if (!fac) {
                showToast('未找到该设施方案，请重新生成', '【建筑部署】');
                break;
            }
            const ctx = getSTContext();
            const rec = findLatestMvuRecord(ctx);
            if (!rec?.bundle?.stat_data) {
                showToast('未检测到当前对话的 MVU 变量数据', '【建筑部署】');
                break;
            }
            const tSelect = document.getElementById('wns-bld-target-select');
            if (tSelect) buildingTargetValue = tSelect.value;
            const [tKind, tName] = String(buildingTargetValue || '').split('::');
            const targetKind = tKind === 'shelter' ? 'shelter' : 'camp';
            const mode = action === 'mvu-replace-facility' ? 'replace' : 'append';
            const res = applyMvuBuildingFacility(rec.bundle.stat_data, state, fac, {
                targetKind,
                targetName: tName || '',
                mode,
            });
            if (res.ok) await commitMvuRecord(rec, ctx);
            showToast(res.ok ? res.message : res.reason, mode === 'replace' ? '【建筑替换】' : '【建筑部署】');
            needSave = res.ok;
            break;
        }
        case 'subapi-search-shop':
        case 'subapi-random-shop': {
            const qInput = document.getElementById('wns-shop-search-input');
            const cSelect = document.getElementById('wns-shop-search-cat');
            const tSelect = document.getElementById('wns-shop-search-tier');
            if (qInput) shopSearchQuery = qInput.value.trim();
            if (cSelect) shopSearchCat = cSelect.value;
            if (tSelect) shopSearchTier = tSelect.value;

            const isRandom = action === 'subapi-random-shop';
            const cfg = getSubApiConfig();
            if (!cfg.enabled) {
                showToast('请先在「副API设置」中启用并配置独立副API，即可使用轮回检索终端！', '【需要启用副API】');
                activeTab = 'subapi';
                break;
            }

            subApiBusy = true;
            shopSearchStatus = { ok: true, message: `正在连接副API（${cfg.model || cfg.provider}）生成商品，请稍候...` };
            renderModal();
            const wbRulesText = await getBoundWbRulesText(cfg);
            const messages = buildShopGenMessages(
                state,
                getRecentChatMessages(cfg.contextTurns || 4),
                {
                    query: isRandom ? '' : shopSearchQuery,
                    category: isRandom ? '全部' : shopSearchCat,
                    tierMode: shopSearchTier,
                    count: 6,
                },
                cfg.extraPrompt,
                getMvuDigestSafe(),
                wbRulesText,
            );
            const res = await callSubApi(cfg, messages, {
                stContext: getSTContext(),
                stRequestHeaders: stRequestHeadersFn,
                minMaxTokens: 4096,
                timeoutMs: 90000,
            });
            subApiBusy = false;
            if (!res.ok) {
                shopSearchStatus = { ok: false, message: `检索失败（${res.latencyMs}ms）：${res.error}` };
                showToast(`轮回检索失败：${res.error}`, '【副API错误】');
                break;
            }
            const parsedItems = parseSubApiItemsPayload(res.text);
            const liveState = getState();
            const added = addGeneratedShopItems(liveState, parsedItems, { replaceUnpinned: true });
            if (added.length > 0) {
                activeShopCategory = '全部';
                shopSearchStatus = { ok: true, message: `已成功生成 ${added.length} 件商品（耗时 ${res.latencyMs}ms）。` };
                showToast(`轮回检索终端已为你实时生成 ${added.length} 件商品！`, '【检索完成】');
                needSave = true;
            } else {
                const preview = String(res.text || '').replace(/\s+/g, ' ').slice(0, 160);
                shopSearchStatus = { ok: false, message: `副API返回格式未能解析出商品（原始返回预览：${preview || '空'}）` };
                showToast('副API返回格式未能解析出商品，详情见检索终端下方提示。', '【解析提示】');
            }
            break;
        }
        case 'toggle-pin-shop': {
            const pinned = togglePinShopItem(state, target.dataset.id);
            showToast(pinned ? '已锁定该商品，下次检索将保留。' : '已取消锁定。', '【商城收藏】');
            needSave = true;
            break;
        }
        case 'clear-unpinned-shop': {
            const removed = clearUnpinnedShopItems(state);
            showToast(`已清理 ${removed} 件未锁定的动态商品。`, '【商城清理】');
            needSave = removed > 0;
            break;
        }
        case 'subapi-rejudge-latest': {
            const ctx = getSTContext();
            const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
            let latestIdx = chat.length - 1;
            while (latestIdx >= 0 && chat[latestIdx]?.is_user) {
                latestIdx -= 1;
            }
            if (latestIdx < 0) {
                showToast('当前对话还没有 AI 回复可供判定。', '【提示】');
                return;
            }
            await runSubApiTurnJudge(latestIdx, { forceRejudge: true });
            return;
        }
    }

    if (needSave) {
        await persistState();
    }
    renderModal();
}

function syncSubApiDomInputs() {
    const modal = document.getElementById('st-wn-sys-modal');
    if (!modal) return;
    const cfg = getSubApiConfig();
    let changed = false;
    modal.querySelectorAll('[data-subapi-field]').forEach((el) => {
        const field = el.dataset.subapiField;
        if (!field) return;
        const val = el.type === 'checkbox'
            ? el.checked
            : el.type === 'number'
                ? Number(el.value)
                : el.value;
        if (cfg[field] !== val) {
            cfg[field] = val;
            changed = true;
        }
    });
    if (changed) saveGlobalSettings();
}

function handleModalInput(e) {
    const target = e.target;
    if (target.id === 'wns-model-filter-input') {
        subApiModelFilter = target.value;
        const select = document.getElementById('wns-subapi-model-select');
        if (select) {
            const cfg = getSubApiConfig();
            const kw = subApiModelFilter.trim().toLowerCase();
            const filtered = kw
                ? cfg.cachedModels.filter((m) => m.toLowerCase().includes(kw))
                : cfg.cachedModels;
            select.innerHTML = `
                <option value="">-- 请选择模型（匹配 ${filtered.length} 个） --</option>
                ${filtered.map((m) => `<option value="${escapeHtml(m)}" ${m === cfg.model ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
            `;
        }
        return;
    }

    const field = target.dataset?.subapiField;
    if (field && target.type !== 'checkbox' && target.tagName !== 'SELECT') {
        const cfg = getSubApiConfig();
        cfg[field] = target.type === 'number' ? Number(target.value) : target.value;
        saveGlobalSettings();
    }
}

async function handleModalChange(e) {
    const target = e.target;
    if (target.dataset.action === 'equip-title') {
        const state = getState();
        state.equippedTitle = target.value;
        const tEff = getTitleEffect(target.value);
        addLog(state, 'system', `宿主切换佩戴称号为【${target.value}】（${tEff.summary}）。`);
        const ctx = getSTContext();
        const rec = findLatestMvuRecord(ctx);
        if (rec?.bundle?.stat_data) {
            const syncRes = syncActiveTitleToMvu(rec.bundle.stat_data, state);
            if (syncRes.ok) {
                await commitMvuRecord(rec, ctx);
            }
        }
        showToast(`已佩戴称号【${target.value}】：${tEff.summary}`, '【称号切换生效】');
        await persistState();
        renderModal();
        return;
    }

    if (target.dataset.action === 'subapi-pick-model' && target.value) {
        const cfg = getSubApiConfig();
        cfg.model = target.value;
        saveGlobalSettings();
        renderModal();
        return;
    }

    if (target.id === 'wns-quest-hint-input') {
        questGenHint = target.value;
        return;
    }
    if (target.id === 'wns-ach-hint-input') {
        achGenHint = target.value;
        return;
    }
    if (target.id === 'wns-skill-hint-input') {
        skillGenHint = target.value;
        return;
    }
    if (target.id === 'wns-skill-cat-select') {
        skillGenCat = target.value;
        return;
    }
    if (target.id === 'wns-shop-search-input') {
        shopSearchQuery = target.value;
        return;
    }
    if (target.id === 'wns-bld-facility-input') {
        buildingFacilityQuery = target.value;
        return;
    }
    if (target.id === 'wns-bld-target-select') {
        buildingTargetValue = target.value;
        renderModal();
        return;
    }
    if (target.id === 'wns-shop-search-cat') {
        shopSearchCat = target.value;
        return;
    }
    if (target.id === 'wns-shop-search-tier') {
        shopSearchTier = target.value;
        return;
    }
    if (target.id === 'wns-gacha-wish-input') {
        gachaWishKeyword = target.value;
        return;
    }
    if (target.id === 'wns-craft-use-mat') {
        craftUseMaterial = target.checked;
        renderModal();
        return;
    }

    const field = target.dataset.subapiField;
    if (field) {
        const cfg = getSubApiConfig();
        if (target.type === 'checkbox') {
            cfg[field] = target.checked;
        } else if (target.type === 'number') {
            cfg[field] = Number(target.value);
        } else {
            cfg[field] = target.value;
        }
        saveGlobalSettings();
        syncExtensionPrompt();
        if (field === 'enabled' || field === 'provider' || field === 'autoJudgeMode') {
            renderModal();
        }
    }
}

// ==================== 聊天消息美化与事件挂载 ====================

function prettifyMessageDom(messageIndex) {
    const settings = getGlobalSettings();
    if (!settings.prettifyChatTags) return;
    const mesEl = document.querySelector(`.mes[mesid="${messageIndex}"] .mes_text`);
    if (!mesEl || mesEl.dataset.wnsPrettified === '1') return;

    const rawText = mesEl.textContent || '';
    const tags = parseSystemTags(rawText);
    if (tags.length === 0) return;

    // 仅在渲染层隐藏原始 [SYS:...] 文本并附加美观折叠条，不改动实际 chat[i].mes 数据
    let html = mesEl.innerHTML;
    html = html.replace(/\[SYS:[A-Z_]+(?:[|｜][^\]]*)?\]/gi, '');
    mesEl.innerHTML = html;

    const details = document.createElement('details');
    details.className = 'wns-chat-settlement';
    details.innerHTML = `
        <summary>✦ 万界至高系统 · 本回合实时结算 (${tags.length} 项)</summary>
        <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;">
            ${tags.map((t) => `<div>• <code>${escapeHtml(t.raw)}</code></div>`).join('')}
        </div>
    `;
    mesEl.appendChild(details);
    mesEl.dataset.wnsPrettified = '1';
}

function mountExtensionSettings() {
    const container = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!container || document.getElementById('wns-settings-block')) return;

    const settings = getGlobalSettings();
    const wrapper = document.createElement('div');
    wrapper.id = 'wns-settings-block';
    wrapper.className = 'inline-drawer';
    wrapper.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>万界至高系统 (玩家外挂)</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" style="padding:8px 10px;display:flex;flex-direction:column;gap:8px;">
            <label class="checkbox_label">
                <input type="checkbox" id="wns-set-enabled" ${settings.enabled ? 'checked' : ''} />
                <span>启用万界至高系统（向 AI 注入宿主面板并自动结算）</span>
            </label>
            <label class="checkbox_label">
                <input type="checkbox" id="wns-set-fab" ${settings.showFab ? 'checked' : ''} />
                <span>显示右下角系统悬浮球</span>
            </label>
            <label class="checkbox_label">
                <input type="checkbox" id="wns-set-prettify" ${settings.prettifyChatTags ? 'checked' : ''} />
                <span>折叠美化聊天正文中的 [SYS:...] 结算标签</span>
            </label>
            <div style="display:flex;gap:6px;">
                <button id="wns-open-panel-btn" class="menu_button" style="flex:1;">打开系统面板 (/sys)</button>
                <button id="wns-open-subapi-btn" class="menu_button" style="flex:1;">配置独立副 API</button>
            </div>
        </div>
    `;
    container.appendChild(wrapper);

    wrapper.querySelector('#wns-set-enabled')?.addEventListener('change', (e) => {
        settings.enabled = e.target.checked;
        saveGlobalSettings();
        syncExtensionPrompt();
    });
    wrapper.querySelector('#wns-set-fab')?.addEventListener('change', (e) => {
        settings.showFab = e.target.checked;
        saveGlobalSettings();
        updateFabBadge();
    });
    wrapper.querySelector('#wns-set-prettify')?.addEventListener('change', (e) => {
        settings.prettifyChatTags = e.target.checked;
        saveGlobalSettings();
    });
    wrapper.querySelector('#wns-open-panel-btn')?.addEventListener('click', openModal);
    wrapper.querySelector('#wns-open-subapi-btn')?.addEventListener('click', () => {
        activeTab = 'subapi';
        openModal();
    });
}

function applyFabPosition() {
    const fab = document.getElementById('st-wn-sys-fab');
    if (!fab) return;
    const pos = getGlobalSettings().fabPos;
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;

    const maxX = Math.max(8, window.innerWidth - fab.offsetWidth - 8);
    const maxY = Math.max(8, window.innerHeight - fab.offsetHeight - 8);
    const x = Math.min(Math.max(8, pos.x), maxX);
    const y = Math.min(Math.max(8, pos.y), maxY);
    fab.style.left = `${x}px`;
    fab.style.top = `${y}px`;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
}

function applyWindowPosition() {
    const win = document.querySelector('#st-wn-sys-modal .wns-window');
    if (!win) return;
    const settings = getGlobalSettings();
    const pos = settings.windowPos;
    const rect = win.getBoundingClientRect();
    const w = rect.width || Math.min(window.innerWidth * 0.96, 980);
    const h = rect.height || Math.min(window.innerHeight * 0.9, 720);

    let x;
    let y;
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        const minX = -(w - 140);
        const maxX = Math.max(12, window.innerWidth - 140);
        const maxY = Math.max(12, window.innerHeight - 60);
        x = Math.min(Math.max(minX, pos.x), maxX);
        y = Math.min(Math.max(8, pos.y), maxY);
    } else {
        x = Math.max(8, Math.round((window.innerWidth - w) / 2));
        y = Math.max(8, Math.round((window.innerHeight - h) / 2));
    }

    win.style.left = `${x}px`;
    win.style.top = `${y}px`;
}

function setupFabDrag(fab) {
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;
    let suppressClick = false;

    fab.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const rect = fab.getBoundingClientRect();
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        origX = rect.left;
        origY = rect.top;
        fab.classList.add('dragging');
        fab.setPointerCapture?.(e.pointerId);
    });

    fab.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        moved = true;
        const maxX = Math.max(8, window.innerWidth - fab.offsetWidth - 8);
        const maxY = Math.max(8, window.innerHeight - fab.offsetHeight - 8);
        const x = Math.min(Math.max(8, origX + dx), maxX);
        const y = Math.min(Math.max(8, origY + dy), maxY);
        fab.style.left = `${x}px`;
        fab.style.top = `${y}px`;
        fab.style.right = 'auto';
        fab.style.bottom = 'auto';
    });

    const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        fab.classList.remove('dragging');
        if (fab.hasPointerCapture?.(e.pointerId)) {
            fab.releasePointerCapture(e.pointerId);
        }
        if (moved) {
            suppressClick = true;
            setTimeout(() => { suppressClick = false; }, 120);
            const rect = fab.getBoundingClientRect();
            const settings = getGlobalSettings();
            settings.fabPos = { x: Math.round(rect.left), y: Math.round(rect.top) };
            saveGlobalSettings();
        }
    };

    fab.addEventListener('pointerup', endDrag);
    fab.addEventListener('pointercancel', endDrag);
    fab.addEventListener('click', (e) => {
        if (suppressClick) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        const modal = document.getElementById('st-wn-sys-modal');
        if (modal?.classList.contains('open')) {
            closeModal();
        } else {
            openModal();
        }
    });
}

function setupWindowDrag(modal) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;
    let activeWin = null;

    modal.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const header = e.target.closest('.wns-header');
        if (!header) return;
        if (e.target.closest('button, input, select, textarea, a, [data-action], [data-tab]')) return;
        const win = header.closest('.wns-window');
        if (!win) return;

        const rect = win.getBoundingClientRect();
        dragging = true;
        activeWin = win;
        startX = e.clientX;
        startY = e.clientY;
        origX = rect.left;
        origY = rect.top;
        win.classList.add('dragging');
        e.preventDefault();
    });

    window.addEventListener('pointermove', (e) => {
        if (!dragging || !activeWin) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const rect = activeWin.getBoundingClientRect();
        const minX = -(rect.width - 140);
        const maxX = Math.max(12, window.innerWidth - 140);
        const maxY = Math.max(12, window.innerHeight - 60);
        const x = Math.min(Math.max(minX, origX + dx), maxX);
        const y = Math.min(Math.max(8, origY + dy), maxY);
        activeWin.style.left = `${x}px`;
        activeWin.style.top = `${y}px`;
    });

    const endWinDrag = () => {
        if (!dragging || !activeWin) return;
        const rect = activeWin.getBoundingClientRect();
        activeWin.classList.remove('dragging');
        dragging = false;
        activeWin = null;
        const settings = getGlobalSettings();
        settings.windowPos = { x: Math.round(rect.left), y: Math.round(rect.top) };
        saveGlobalSettings();
    };

    window.addEventListener('pointerup', endWinDrag);
    window.addEventListener('pointercancel', endWinDrag);

    modal.addEventListener('dblclick', (e) => {
        const header = e.target.closest('.wns-header');
        if (!header || e.target.closest('button, [data-action], [data-tab]')) return;
        const settings = getGlobalSettings();
        settings.windowPos = null;
        saveGlobalSettings();
        applyWindowPosition();
    });
}

function mountBaseDom() {
    if (!document.getElementById('st-wn-sys-fab')) {
        const fab = document.createElement('div');
        fab.id = 'st-wn-sys-fab';
        fab.title = '拖动调整位置，点击打开/关闭万界至高系统面板 (/sys)';
        fab.innerHTML = `
            <span class="wns-fab-dot"></span>
            <span>系统面板</span>
            <span class="wns-fab-lv">Lv.1</span>
            <span class="wns-fab-badge" style="display:none;">+0</span>
        `;
        document.body.appendChild(fab);
        setupFabDrag(fab);
        applyFabPosition();
    }

    if (!document.getElementById('st-wn-sys-modal')) {
        const modal = document.createElement('div');
        modal.id = 'st-wn-sys-modal';
        modal.addEventListener('click', handleModalClick);
        modal.addEventListener('input', handleModalInput);
        modal.addEventListener('change', handleModalChange);
        modal.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target?.id === 'wns-shop-search-input') {
                e.preventDefault();
                modal.querySelector('[data-action="subapi-search-shop"]')?.click();
            }
        });
        document.body.appendChild(modal);
        setupWindowDrag(modal);
    }

    window.addEventListener('resize', () => {
        applyFabPosition();
        applyWindowPosition();
    });

    updateFabBadge();
}

function registerSlashCommand() {
    const ctx = getSTContext();
    if (!ctx?.SlashCommandParser || !ctx?.SlashCommand) return;
    try {
        ctx.SlashCommandParser.addCommandObject(
            ctx.SlashCommand.fromProps({
                name: 'sys',
                callback: (_args, value) => {
                    const arg = String(value || '').trim().toLowerCase();
                    if (arg === 'prompt' || arg === 'status') {
                        return buildSystemPromptText(getState());
                    }
                    openModal();
                    return '';
                },
                helpString: '打开「万界至高系统」玩家外挂面板；使用 /sys status 可输出当前面板文本。',
            }),
        );
    } catch (err) {
        console.warn('[万界至高系统] 注册斜杠命令失败:', err);
    }
}

async function initExtension() {
    await resolvePromptApi();
    mountBaseDom();
    mountExtensionSettings();
    registerSlashCommand();
    syncExtensionPrompt();
    ensureCharacterBlueprintWorldbook(getSTContext(), { stRequestHeaders: stRequestHeadersFn }).then((r) => {
        if (r?.ok && r.created) {
            showToast(`已为当前角色新建并绑定专属图纸档案世界书【${r.worldName}】`, '【图纸世界书】');
        }
        const curCtx = getSTContext();
        const rec = findLatestMvuRecord(curCtx);
        hydrateBlueprintCodexCache(curCtx, getState().blueprints || [], { mvuStatData: rec?.bundle?.stat_data || null, stRequestHeaders: stRequestHeadersFn });
    });

    const ctx = getSTContext();
    if (!ctx?.eventSource || !ctx?.eventTypes) return;
    const { eventSource, eventTypes } = ctx;

    eventSource.on(eventTypes.CHAT_CHANGED, () => {
        lastGachaResults = [];
        syncExtensionPrompt();
        updateFabBadge();
        renderModal();
        ensureCharacterBlueprintWorldbook(getSTContext(), { stRequestHeaders: stRequestHeadersFn }).then((r) => {
            if (r?.ok && r.created) {
                showToast(`已为当前角色新建并绑定专属图纸档案世界书【${r.worldName}】`, '【图纸世界书】');
            }
            const curCtx = getSTContext();
            const rec = findLatestMvuRecord(curCtx);
            hydrateBlueprintCodexCache(curCtx, getState().blueprints || [], { mvuStatData: rec?.bundle?.stat_data || null, stRequestHeaders: stRequestHeadersFn });
        });
    });

    eventSource.on(eventTypes.GENERATION_STARTED, () => {
        syncExtensionPrompt();
    });

    const syncWithMvuProgress = async (currentCtx, state) => {
        const mvuRec = findLatestMvuRecord(currentCtx);
        if (!mvuRec?.bundle?.stat_data) return false;
        const notes = syncMvuVariableProgress(mvuRec.bundle.stat_data, state);
        for (const n of notes) {
            showToast(n.text, '【叮！变量AI进度结算】');
        }
        await commitMvuRecord(mvuRec, currentCtx);
        return true;
    };

    const runPlotTriggeredSubApi = async (messageIndex, triggers) => {
        const subCfg = getSubApiConfig();
        if (!subCfg.enabled || !subCfg.allowPlotAutoTrigger) return;
        const currentCtx = getSTContext();
        const state = getState();
        let changed = false;

        if (triggers.questHints.length > 0) {
            const qSig = `plot_trig_q_${messageIndex}`;
            if (!state.processedSignatures.includes(qSig)) {
                state.processedSignatures.push(qSig);
                const hint = triggers.questHints[0] || '';
                const messages = buildQuestGenMessages(state, getRecentChatMessages(subCfg.contextTurns || 4), hint, subCfg.extraPrompt, getMvuDigestSafe());
                const qRes = await callSubApi(subCfg, messages, { stContext: currentCtx, stRequestHeaders: stRequestHeadersFn, minMaxTokens: 4096 });
                if (qRes.ok) {
                    const applyRes = applySystemTags(state, qRes.text, `plot_q_${messageIndex}_${uid()}`);
                    if (applyRes.applied) {
                        applyRes.notifications.forEach((n) => showToast(n.text, '【叮！剧情触发新任务】'));
                        changed = true;
                    }
                }
            }
        }

        if (triggers.achHints.length > 0) {
            const aSig = `plot_trig_a_${messageIndex}`;
            if (!state.processedSignatures.includes(aSig)) {
                state.processedSignatures.push(aSig);
                const hint = triggers.achHints[0] || '';
                const messages = buildAchievementGenMessages(state, getRecentChatMessages(subCfg.contextTurns || 4), hint, subCfg.extraPrompt, getMvuDigestSafe());
                const aRes = await callSubApi(subCfg, messages, { stContext: currentCtx, stRequestHeaders: stRequestHeadersFn, minMaxTokens: 4096 });
                if (aRes.ok) {
                    const applyRes = applySystemTags(state, aRes.text, `plot_a_${messageIndex}_${uid()}`);
                    if (applyRes.applied) {
                        applyRes.notifications.forEach((n) => showToast(n.text, '【叮！剧情触发专属成就】'));
                        changed = true;
                    }
                }
            }
        }

        if (changed) {
            const rec = findLatestMvuRecord(currentCtx);
            if (rec?.bundle?.stat_data) {
                syncQuestsAndAchievementsToMvu(rec.bundle.stat_data, state);
                await commitMvuRecord(rec, currentCtx);
            }
            await persistState();
            renderModal();
        }
    };

    const handleIncomingMessage = async (messageIndex) => {
        const settings = getGlobalSettings();
        const state = getState();
        if (!settings.enabled || !state.enabled) return;

        const currentCtx = getSTContext();
        const msg = currentCtx?.chat?.[messageIndex];
        if (!msg || msg.is_user) return;

        // 消费本轮 pendingActions
        if (state.pendingActions.length > 0) {
            state.pendingActions = [];
        }

        // 解析主回复/变量回复中携带的 [SYS:...] 标签（不再每轮自动调用副API）
        const res = applySystemTags(state, msg.mes || '', messageIndex);
        if (res.applied) {
            for (const n of res.notifications) {
                showToast(n.text);
            }
        }

        // 双向同步变量 AI 的任务进度、成就进度与 /任务队列 完成发奖
        await syncWithMvuProgress(currentCtx, state);

        await persistState();
        renderModal();
        setTimeout(() => prettifyMessageDom(messageIndex), 80);

        // 仅当正文 AI 明确判断到达关键剧情节点并输出触发信号时，才按需唤起副 API 生成任务/专属成就
        const subCfg = getSubApiConfig();
        if (subCfg.enabled && subCfg.allowPlotAutoTrigger) {
            const triggers = extractPlotTriggerTags(msg.mes || '');
            if (triggers.questHints.length > 0 || triggers.achHints.length > 0) {
                runPlotTriggeredSubApi(messageIndex, triggers).catch((err) => {
                    console.warn('[万界至高系统] 剧情节点触发副API生成异常:', err);
                });
            }
        }
    };

    // 监听酒馆 MVU 变量更新完成事件，确保变量 AI（额外模型解析）更新后实时同步进度
    const mvuEventName = globalThis.Mvu?.events?.VARIABLE_UPDATE_ENDED || 'mag_variable_update_ended';
    if (typeof globalThis.eventOn === 'function') {
        try {
            globalThis.eventOn(mvuEventName, async () => {
                if (isInternalMvuCommit()) return;
                const state = getState();
                if (!getGlobalSettings().enabled || !state.enabled) return;
                const currentCtx = getSTContext();
                if (await syncWithMvuProgress(currentCtx, state)) {
                    await persistState();
                    renderModal();
                }
            });
        } catch {
            // 忽略未安装酒馆助手 eventOn 时的异常
        }
    }

    if (eventTypes.MESSAGE_RECEIVED) {
        eventSource.on(eventTypes.MESSAGE_RECEIVED, handleIncomingMessage);
    }

    if (eventTypes.MESSAGE_SWIPED) {
        eventSource.on(eventTypes.MESSAGE_SWIPED, async (messageIndex) => {
            const state = getState();
            restoreSnapshot(state, messageIndex);
            await handleIncomingMessage(messageIndex);
        });
    }

    if (eventTypes.MESSAGE_DELETED) {
        eventSource.on(eventTypes.MESSAGE_DELETED, async (messageIndex) => {
            const state = getState();
            if (restoreSnapshot(state, messageIndex)) {
                await persistState();
                renderModal();
            }
        });
    }

    if (eventTypes.CHARACTER_MESSAGE_RENDERED) {
        eventSource.on(eventTypes.CHARACTER_MESSAGE_RENDERED, (messageIndex) => {
            prettifyMessageDom(messageIndex);
        });
    }
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initExtension);
    } else {
        initExtension();
    }
}
