import { ITEM_CATEGORIES, buildSystemPromptText, parseSystemTags } from './core.js';

export const DEFAULT_SUB_API_SETTINGS = {
    enabled: false,
    provider: 'openai',        // 'openai' | 'gemini' | 'anthropic' | 'st_profile' | 'st_main'
    apiUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    stProfileId: '',
    temperature: 0.4,
    maxTokens: 4096,
    contextTurns: 4,
    autoJudgeMode: 'manual', // 按需触发：仅用于生成任务、专属成就、商城、抽奖与技能推演
    allowPlotAutoTrigger: true,
    wbBindEnabled: true,
    wbBoundName: '',
    wbRuleKeywords: '数值总表,词条规范,生成规则,战斗协议,物品九分类,武器防具,战术招式',
    extraPrompt: '',
    cachedModels: [],
};

export const SUB_API_PROVIDERS = [
    { id: 'openai', label: 'OpenAI 兼容接口 (独立 URL + Key)' },
    { id: 'gemini', label: 'Google Gemini 原生接口' },
    { id: 'anthropic', label: 'Anthropic Claude 原生接口' },
    { id: 'st_profile', label: '酒馆连接预设 (Connection Profile)' },
    { id: 'st_main', label: '复用酒馆当前主 API (generateRaw)' },
];

export const AUTO_JUDGE_MODES = [
    { id: 'fallback', label: '智能补位（主模型漏标时由副API自动补全结算）' },
    { id: 'exclusive', label: '完全接管（主模型专注剧情，全部结算交由副API后台判定）' },
    { id: 'manual', label: '仅手动触发（仅通过面板按钮调用副API）' },
];

export const OPENAI_PRESET_ENDPOINTS = [
    { label: 'OpenAI 官方', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    { label: 'DeepSeek', url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { label: '硅基流动', url: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-72B-Instruct' },
    { label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.0-flash-001' },
    { label: 'Gemini 兼容', url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
    { label: '本地 Ollama', url: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
];

export function ensureSubApiSettings(raw) {
    if (!raw || typeof raw !== 'object') {
        return { ...DEFAULT_SUB_API_SETTINGS, cachedModels: [] };
    }
    // 原地补全缺失或非法字段，保持对象引用不变，避免异步回调写入被覆盖的旧引用
    for (const [k, defVal] of Object.entries(DEFAULT_SUB_API_SETTINGS)) {
        if (raw[k] === undefined) {
            raw[k] = Array.isArray(defVal) ? [...defVal] : defVal;
        }
    }
    raw.temperature = Number.isFinite(Number(raw.temperature)) ? Number(raw.temperature) : DEFAULT_SUB_API_SETTINGS.temperature;
    raw.maxTokens = Math.max(128, Number(raw.maxTokens) || DEFAULT_SUB_API_SETTINGS.maxTokens);
    raw.contextTurns = Math.max(1, Math.min(20, Number(raw.contextTurns) || DEFAULT_SUB_API_SETTINGS.contextTurns));
    if (!Array.isArray(raw.cachedModels)) raw.cachedModels = [];
    raw.wbBindEnabled = raw.wbBindEnabled !== false;
    raw.wbBoundName = typeof raw.wbBoundName === 'string' ? raw.wbBoundName.trim() : '';
    raw.wbRuleKeywords = typeof raw.wbRuleKeywords === 'string' && raw.wbRuleKeywords.trim()
        ? raw.wbRuleKeywords.trim()
        : DEFAULT_SUB_API_SETTINGS.wbRuleKeywords;
    return raw;
}

// ==================== 主卡世界书绑定与规则提取 ====================

const wbRulesCache = new Map(); // key: `${wbName}::${keywords}` -> { ts, data }
const WB_CACHE_TTL_MS = 60 * 1000;

export function clearWorldbookRuleCache() {
    wbRulesCache.clear();
}

export function extractWorldbookRuleContext(entries, { keywords = DEFAULT_SUB_API_SETTINGS.wbRuleKeywords, maxChars = 16000 } = {}) {
    const rawList = Array.isArray(entries)
        ? entries
        : (entries && typeof entries === 'object' ? Object.values(entries) : []);
    const kwList = String(keywords || DEFAULT_SUB_API_SETTINGS.wbRuleKeywords)
        .split(/[,，、\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);

    const scored = [];
    for (const e of rawList) {
        if (!e || e.disable || e.disabled) continue;
        const comment = String(e.comment || e.name || '').trim();
        const content = String(e.content || '').trim();
        if (!content) continue;
        // 跳过自身配套世界书的通用条目，聚焦主卡规则
        if (/^【系统(世界观|协议|数值|任务|成就|商城|演出)】/.test(comment)) continue;

        let score = 0;
        for (const kw of kwList) {
            if (comment.includes(kw)) score += 10;
            if (content.includes(kw)) score += 3;
        }
        if (/ItemSchema|WeaponSchema|SkillSchema|\[消耗\s*:|有效距离\s*:|物品九分类/.test(content)) {
            score += 8;
        }
        if (/数值总表|核心数值/.test(comment)) score += 100;
        if (score > 0) {
            let finalContent = content;
            if (content.length > 4000 && !/数值总表|核心数值|词条规范/.test(comment)) {
                finalContent = content
                    .split('\n')
                    .filter((line) => /^[#<]/.test(line.trim()) || /攻击|防御|穿透|伤害|有效距离|消耗|tags|effects|标签|词条|物品|武器|护甲|防具|累赘|理化毁灭|口径|弹容|载具/.test(line))
                    .join('\n')
                    .slice(0, 3000);
            }
            scored.push({ score, comment, content: finalContent });
        }
    }

    scored.sort((a, b) => b.score - a.score);
    const parts = [];
    const matchedComments = [];
    let totalLen = 0;
    for (const item of scored) {
        const header = `【规则条目: ${item.comment || '未命名'}】`;
        const block = `${header}\n${item.content}`;
        if (totalLen + block.length > maxChars) {
            const remain = maxChars - totalLen - header.length - 12;
            if (remain > 300) {
                parts.push(`${header}\n${item.content.slice(0, remain)}…`);
                matchedComments.push(item.comment || '未命名');
                totalLen = maxChars;
            }
            break;
        }
        parts.push(block);
        matchedComments.push(item.comment || '未命名');
        totalLen += block.length + 2;
    }

    const text = parts.join('\n\n');
    return {
        text,
        matchedComments,
        charCount: text.length,
    };
}

export function detectBoundWorldbookName(stContext, preferredName = '') {
    const pref = String(preferredName || '').trim();
    if (pref) return pref;

    const charId = stContext?.characterId;
    const charObj = charId !== undefined && charId !== null ? stContext?.characters?.[charId] : null;
    const primary = String(charObj?.data?.extensions?.world || '').trim();
    if (primary && !primary.includes('万界至高系统_配套世界书')) return primary;

    const globalSel = stContext?.worldInfoSettings?.world_info?.globalSelect
        || stContext?.extensionSettings?.world_info?.globalSelect
        || [];
    if (Array.isArray(globalSel)) {
        const firstNonSys = globalSel.map((x) => String(x || '').trim()).find((x) => x && !x.includes('万界至高系统_配套世界书'));
        if (firstNonSys) return firstNonSys;
    }

    const chatLore = String(stContext?.chatMetadata?.world_info || '').trim();
    if (chatLore && !chatLore.includes('万界至高系统_配套世界书')) return chatLore;
    return primary || '';
}

export async function fetchAvailableWorldbookNames(stContext) {
    const names = new Set();
    try {
        const mod = await import('/scripts/world-info.js');
        if (Array.isArray(mod?.world_names)) {
            mod.world_names.forEach((n) => { if (n) names.add(String(n)); });
        }
    } catch {
        // 非浏览器环境忽略
    }
    const charId = stContext?.characterId;
    const charWorld = stContext?.characters?.[charId]?.data?.extensions?.world;
    if (charWorld) names.add(String(charWorld));
    const globalSel = stContext?.worldInfoSettings?.world_info?.globalSelect || [];
    if (Array.isArray(globalSel)) {
        globalSel.forEach((n) => { if (n) names.add(String(n)); });
    }
    return [...names].filter(Boolean);
}

export async function loadBoundWorldbookRules(cfg, { stContext = null, stRequestHeaders = null, forceRefresh = false } = {}) {
    const empty = { ok: false, worldName: '', text: '', matchedComments: [], charCount: 0, source: 'none' };
    if (cfg && cfg.wbBindEnabled === false) return empty;

    const worldName = detectBoundWorldbookName(stContext, cfg?.wbBoundName || '');
    const keywords = cfg?.wbRuleKeywords || DEFAULT_SUB_API_SETTINGS.wbRuleKeywords;
    const cacheKey = `${worldName || '__embedded__'}::${keywords}`;

    if (!forceRefresh && wbRulesCache.has(cacheKey)) {
        const cached = wbRulesCache.get(cacheKey);
        if (Date.now() - cached.ts < WB_CACHE_TTL_MS) {
            return cached.data;
        }
    }

    let entries = null;
    let source = 'none';

    if (worldName && typeof fetch === 'function') {
        try {
            const headers = {
                'Content-Type': 'application/json',
                ...(typeof stRequestHeaders === 'function' ? stRequestHeaders() : (stRequestHeaders || {})),
            };
            const resp = await fetch('/api/worldinfo/get', {
                method: 'POST',
                headers,
                body: JSON.stringify({ name: worldName }),
            });
            if (resp.ok) {
                const json = await resp.json();
                if (json?.entries && typeof json.entries === 'object') {
                    entries = json.entries;
                    source = 'api';
                }
            }
        } catch {
            // 降级到角色卡内嵌 worldbook
        }
    }

    if (!entries) {
        const charId = stContext?.characterId;
        const embedded = stContext?.characters?.[charId]?.data?.character_book?.entries;
        if (embedded) {
            entries = embedded;
            source = 'embedded';
        }
    }

    if (!entries) {
        return { ...empty, worldName };
    }

    const extracted = extractWorldbookRuleContext(entries, { keywords });
    const result = {
        ok: extracted.charCount > 0,
        worldName: worldName || '角色卡内嵌世界书',
        text: extracted.text,
        matchedComments: extracted.matchedComments,
        charCount: extracted.charCount,
        source,
    };
    wbRulesCache.set(cacheKey, { ts: Date.now(), data: result });
    return result;
}

// ==================== URL 智能清洗 ====================

export function normalizeOpenAiBaseUrl(rawUrl) {
    let url = String(rawUrl || '').trim();
    if (!url) return 'https://api.openai.com/v1';
    url = url.replace(/\/+$/, '');
    url = url.replace(/\/chat\/completions$/i, '');
    url = url.replace(/\/models$/i, '');
    url = url.replace(/\/+$/, '');

    try {
        const parsed = new URL(url);
        if (!parsed.pathname || parsed.pathname === '/') {
            return `${parsed.origin}/v1`;
        }
        return url;
    } catch {
        return url;
    }
}

export function normalizeGeminiBaseUrl(rawUrl) {
    let url = String(rawUrl || '').trim();
    if (!url) return 'https://generativelanguage.googleapis.com/v1beta';
    url = url.replace(/\/+$/, '');
    if (url.endsWith('/openai')) {
        url = url.slice(0, -'/openai'.length);
    }
    try {
        const parsed = new URL(url);
        if (!parsed.pathname || parsed.pathname === '/') {
            return `${parsed.origin}/v1beta`;
        }
        return url;
    } catch {
        return url;
    }
}

export function normalizeAnthropicBaseUrl(rawUrl) {
    let url = String(rawUrl || '').trim();
    if (!url) return 'https://api.anthropic.com/v1';
    url = url.replace(/\/+$/, '');
    url = url.replace(/\/messages$/i, '');
    url = url.replace(/\/+$/, '');
    try {
        const parsed = new URL(url);
        if (!parsed.pathname || parsed.pathname === '/') {
            return `${parsed.origin}/v1`;
        }
        return url;
    } catch {
        return url;
    }
}

export function buildOpenAiUrlCandidates(rawUrl) {
    const primary = normalizeOpenAiBaseUrl(rawUrl);
    const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '').replace(/\/models$/i, '').replace(/\/+$/, '');
    const list = [primary];
    if (primary.endsWith('/v1')) {
        list.push(primary.slice(0, -3));
    } else if (primary) {
        list.push(`${primary}/v1`);
    }
    if (trimmed && !list.includes(trimmed)) {
        list.push(trimmed);
    }
    return Array.from(new Set(list.filter(Boolean)));
}

export function extractModelList(payload) {
    const rawList = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.models)
            ? payload.models
            : Array.isArray(payload)
                ? payload
                : [];
    const set = new Set();
    for (const item of rawList) {
        const id = typeof item === 'string'
            ? item
            : (item?.id || item?.name || item?.model || '');
        const clean = String(id).trim().replace(/^models\//, '');
        if (clean) set.add(clean);
    }
    return Array.from(set).sort();
}

// ==================== 模型列表拉取 ====================

export async function fetchSubApiModels(config, { fetchImpl = globalThis.fetch, stRequestHeaders = null } = {}) {
    const cfg = ensureSubApiSettings(config);
    if (typeof fetchImpl !== 'function') {
        return { ok: false, models: [], error: '当前环境不支持 fetch 请求' };
    }

    try {
        if (cfg.provider === 'openai') {
            const candidates = buildOpenAiUrlCandidates(cfg.apiUrl);
            const errors = [];

            // 1) 若在 SillyTavern 内，优先通过酒馆后端代理绕过浏览器 CORS 限制
            if (typeof stRequestHeaders === 'function') {
                for (const base of candidates) {
                    try {
                        const proxyRes = await fetchImpl('/api/backends/chat-completions/status', {
                            method: 'POST',
                            headers: stRequestHeaders(),
                            body: JSON.stringify({
                                chat_completion_source: 'custom',
                                custom_url: base,
                                custom_include_headers: cfg.apiKey ? `Authorization: Bearer ${cfg.apiKey}` : '',
                            }),
                        });
                        if (proxyRes.ok) {
                            const data = await proxyRes.json();
                            const list = extractModelList(data);
                            if (list.length > 0) return { ok: true, models: list };
                            errors.push(`后端代理(${base}): 返回成功但模型列表为空`);
                        } else {
                            errors.push(`后端代理(${base}): HTTP ${proxyRes.status}`);
                        }
                    } catch (e) {
                        errors.push(`后端代理(${base}): ${e?.message || String(e)}`);
                    }
                }
            }

            // 2) 直接请求 /models（兼容纯浏览器或沙盒）
            const headers = {};
            if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;
            for (const base of candidates) {
                try {
                    const res = await fetchImpl(`${base}/models`, { method: 'GET', headers });
                    if (res.ok) {
                        const data = await res.json();
                        const list = extractModelList(data);
                        if (list.length > 0) return { ok: true, models: list };
                        errors.push(`直连(${base}/models): 返回成功但模型列表为空`);
                    } else {
                        const errText = await res.text().catch(() => '');
                        errors.push(`HTTP ${res.status}: ${errText.slice(0, 120)}`);
                    }
                } catch (e) {
                    errors.push(`直连(${base}/models): ${e?.message || String(e)}`);
                }
            }
            return { ok: false, models: [], error: errors[0] || '未能拉取到可用模型' };
        }

        if (cfg.provider === 'gemini') {
            const base = normalizeGeminiBaseUrl(cfg.apiUrl);
            const url = `${base}/models${cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : ''}`;
            const res = await fetchImpl(url, { method: 'GET' });
            if (!res.ok) {
                const errText = await res.text().catch(() => '');
                return { ok: false, models: [], error: `HTTP ${res.status}: ${errText.slice(0, 160)}` };
            }
            const data = await res.json();
            const list = extractModelList(data);
            return list.length > 0
                ? { ok: true, models: list }
                : { ok: false, models: [], error: 'Gemini 返回成功但模型列表为空' };
        }

        if (cfg.provider === 'anthropic') {
            const base = normalizeAnthropicBaseUrl(cfg.apiUrl);
            const headers = {
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true',
            };
            if (cfg.apiKey) headers['x-api-key'] = cfg.apiKey;
            const res = await fetchImpl(`${base}/models`, { method: 'GET', headers }).catch(() => null);
            if (res?.ok) {
                const data = await res.json();
                const list = extractModelList(data);
                if (list.length > 0) return { ok: true, models: list };
            }
            return {
                ok: true,
                models: [
                    'claude-sonnet-4-20250514',
                    'claude-3-7-sonnet-latest',
                    'claude-3-5-haiku-latest',
                ],
            };
        }

        return { ok: false, models: [], error: '当前渠道无需在线拉取模型列表' };
    } catch (err) {
        return { ok: false, models: [], error: err?.message || String(err) };
    }
}

// ==================== 统一调用入口 ====================

function extractOpenAiText(data) {
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
        return content.map((c) => (typeof c === 'string' ? c : c?.text || '')).join('');
    }
    if (typeof data?.choices?.[0]?.text === 'string') return data.choices[0].text;
    return '';
}

function extractAnthropicText(data) {
    if (Array.isArray(data?.content)) {
        return data.content.map((b) => (b?.type === 'text' ? b.text : '')).join('');
    }
    return typeof data?.completion === 'string' ? data.completion : '';
}

function extractGeminiText(data) {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
        return parts.map((p) => p?.text || '').join('');
    }
    return '';
}

export async function callSubApi(config, messages, { stContext = null, stRequestHeaders = null, fetchImpl = globalThis.fetch, timeoutMs = 90000, minMaxTokens = 0 } = {}) {
    const cfg = ensureSubApiSettings(config);
    const effectiveMaxTokens = Math.max(cfg.maxTokens, Number(minMaxTokens) || 0);
    const started = Date.now();
    const msgList = Array.isArray(messages) ? messages : [];

    try {
        if (cfg.provider === 'st_profile') {
            const svc = stContext?.ConnectionManagerRequestService;
            if (!svc?.sendRequest) {
                return { ok: false, text: '', latencyMs: Date.now() - started, error: '当前酒馆未提供 ConnectionManagerRequestService' };
            }
            if (!cfg.stProfileId) {
                return { ok: false, text: '', latencyMs: Date.now() - started, error: '请先选择一个酒馆连接预设 (Connection Profile)' };
            }
            const res = await svc.sendRequest(cfg.stProfileId, {
                messages: msgList,
                max_tokens: effectiveMaxTokens,
                temperature: cfg.temperature,
            });
            const text = typeof res === 'string'
                ? res
                : res?.content || extractOpenAiText(res) || extractAnthropicText(res) || '';
            return { ok: Boolean(text), text: String(text || '').trim(), latencyMs: Date.now() - started, error: text ? '' : '连接预设返回空内容' };
        }

        if (cfg.provider === 'st_main') {
            const genRaw = stContext?.generateRaw;
            if (typeof genRaw !== 'function') {
                return { ok: false, text: '', latencyMs: Date.now() - started, error: '当前酒馆上下文未暴露 generateRaw 方法' };
            }
            const sysMsg = msgList.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
            const userPrompt = msgList.filter((m) => m.role !== 'system').map((m) => m.content).join('\n\n');
            const text = await genRaw({ systemPrompt: sysMsg, prompt: userPrompt });
            return { ok: Boolean(text), text: String(text || '').trim(), latencyMs: Date.now() - started, error: text ? '' : 'generateRaw 返回空内容' };
        }

        if (typeof fetchImpl !== 'function') {
            return { ok: false, text: '', latencyMs: Date.now() - started, error: '当前环境不支持 fetch 请求' };
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

        try {
            if (cfg.provider === 'openai') {
                const candidates = buildOpenAiUrlCandidates(cfg.apiUrl);
                let lastError = '未能连接到 OpenAI 兼容接口';

                for (const base of candidates) {
                    if (typeof stRequestHeaders === 'function') {
                        try {
                            const proxyRes = await fetchImpl('/api/backends/chat-completions/generate', {
                                method: 'POST',
                                headers: stRequestHeaders(),
                                signal: controller?.signal,
                                body: JSON.stringify({
                                    chat_completion_source: 'custom',
                                    custom_url: base,
                                    custom_include_headers: cfg.apiKey ? `Authorization: Bearer ${cfg.apiKey}` : '',
                                    model: cfg.model || 'gpt-4o-mini',
                                    messages: msgList,
                                    temperature: cfg.temperature,
                                    max_tokens: effectiveMaxTokens,
                                    stream: false,
                                }),
                            });
                            if (proxyRes.ok) {
                                const data = await proxyRes.json();
                                const text = (extractOpenAiText(data) || data?.content || '').trim();
                                if (text) return { ok: true, text, latencyMs: Date.now() - started, error: '' };
                                const hasReasoning = Boolean(data?.choices?.[0]?.message?.reasoning_content || data?.choices?.[0]?.message?.reasoning);
                                lastError = hasReasoning
                                    ? '模型思考过程耗尽了 Max Tokens（未输出正文），请在副API设置中调大 Max Tokens（建议 4096+）或换用非思考快速模型'
                                    : '模型返回内容为空';
                                continue;
                            }
                            const errBody = await proxyRes.text().catch(() => '');
                            lastError = `代理 HTTP ${proxyRes.status}: ${errBody.slice(0, 220)}`;
                            if (proxyRes.status !== 404) {
                                // 若非路径 404 且非 CORS，尝试下一个候选或直连前保留真实错误
                            }
                        } catch (proxyErr) {
                            if (proxyErr?.name === 'AbortError') throw proxyErr;
                            lastError = proxyErr?.message || String(proxyErr);
                        }
                    }

                    try {
                        const headers = { 'Content-Type': 'application/json' };
                        if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;
                        const res = await fetchImpl(`${base}/chat/completions`, {
                            method: 'POST',
                            headers,
                            signal: controller?.signal,
                            body: JSON.stringify({
                                model: cfg.model || 'gpt-4o-mini',
                                messages: msgList,
                                temperature: cfg.temperature,
                                max_tokens: effectiveMaxTokens,
                                stream: false,
                            }),
                        });
                        if (!res.ok) {
                            const errText = await res.text().catch(() => '');
                            lastError = `HTTP ${res.status}: ${errText.slice(0, 220)}`;
                            continue;
                        }
                        const data = await res.json();
                        const text = extractOpenAiText(data).trim();
                        if (text) return { ok: true, text, latencyMs: Date.now() - started, error: '' };
                        const hasReasoning = Boolean(data?.choices?.[0]?.message?.reasoning_content || data?.choices?.[0]?.message?.reasoning);
                        lastError = hasReasoning
                            ? '模型思考过程耗尽了 Max Tokens（未输出正文），请在副API设置中调大 Max Tokens（建议 4096+）或换用非思考快速模型'
                            : '模型返回内容为空';
                    } catch (directErr) {
                        if (directErr?.name === 'AbortError') throw directErr;
                        // 仅当还没有代理拿到更有价值的 HTTP 错误时覆盖
                        if (!lastError || lastError === '未能连接到 OpenAI 兼容接口') {
                            lastError = directErr?.message || String(directErr);
                        }
                    }
                }

                return { ok: false, text: '', latencyMs: Date.now() - started, error: lastError };
            }

            if (cfg.provider === 'gemini') {
                const base = normalizeGeminiBaseUrl(cfg.apiUrl);
                const modelId = (cfg.model || 'gemini-2.0-flash').replace(/^models\//, '');
                const url = `${base}/models/${encodeURIComponent(modelId)}:generateContent${cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : ''}`;
                const sysText = msgList.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
                const userText = msgList.filter((m) => m.role !== 'system').map((m) => m.content).join('\n\n');
                const body = {
                    contents: [{ role: 'user', parts: [{ text: userText }] }],
                    generationConfig: {
                        temperature: cfg.temperature,
                        maxOutputTokens: cfg.maxTokens,
                    },
                };
                if (sysText) {
                    body.systemInstruction = { parts: [{ text: sysText }] };
                }
                const res = await fetchImpl(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller?.signal,
                    body: JSON.stringify(body),
                });
                if (!res.ok) {
                    const errText = await res.text().catch(() => '');
                    return { ok: false, text: '', latencyMs: Date.now() - started, error: `HTTP ${res.status}: ${errText.slice(0, 220)}` };
                }
                const data = await res.json();
                const text = extractGeminiText(data).trim();
                return { ok: Boolean(text), text, latencyMs: Date.now() - started, error: text ? '' : 'Gemini 返回内容为空' };
            }

            if (cfg.provider === 'anthropic') {
                const base = normalizeAnthropicBaseUrl(cfg.apiUrl);
                const sysText = msgList.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
                const userMessages = msgList
                    .filter((m) => m.role !== 'system')
                    .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));
                const headers = {
                    'Content-Type': 'application/json',
                    'anthropic-version': '2023-06-01',
                    'anthropic-dangerous-direct-browser-access': 'true',
                };
                if (cfg.apiKey) headers['x-api-key'] = cfg.apiKey;
                const res = await fetchImpl(`${base}/messages`, {
                    method: 'POST',
                    headers,
                    signal: controller?.signal,
                    body: JSON.stringify({
                        model: cfg.model || 'claude-3-5-haiku-latest',
                        system: sysText || undefined,
                        messages: userMessages,
                        max_tokens: cfg.maxTokens,
                        temperature: cfg.temperature,
                    }),
                });
                if (!res.ok) {
                    const errText = await res.text().catch(() => '');
                    return { ok: false, text: '', latencyMs: Date.now() - started, error: `HTTP ${res.status}: ${errText.slice(0, 220)}` };
                }
                const data = await res.json();
                const text = extractAnthropicText(data).trim();
                return { ok: Boolean(text), text, latencyMs: Date.now() - started, error: text ? '' : 'Anthropic 返回内容为空' };
            }

            return { ok: false, text: '', latencyMs: Date.now() - started, error: `未知接口类型: ${cfg.provider}` };
        } finally {
            if (timer) clearTimeout(timer);
        }
    } catch (err) {
        const isAbort = err?.name === 'AbortError';
        return {
            ok: false,
            text: '',
            latencyMs: Date.now() - started,
            error: isAbort ? '请求超时（超过 45 秒未响应）' : (err?.message || String(err)),
        };
    }
}

export async function testSubApiConnection(config, opts = {}) {
    const messages = [
        { role: 'system', content: '你是万界至高系统的后台判定副脑。请简短响应连通性测试。' },
        { role: 'user', content: '请仅回复：【万界至高系统·副API连接正常】' },
    ];
    return callSubApi(config, messages, opts);
}

// ==================== 副 API 系统主脑 Prompt 构造器 ====================

function formatRecentContext(recentMessages, contextTurns = 4) {
    const list = Array.isArray(recentMessages) ? recentMessages.slice(-Math.max(1, contextTurns)) : [];
    if (list.length === 0) return '（暂无前文对话）';
    return list
        .map((m, idx) => {
            const role = m.is_user ? '【玩家/宿主】' : '【剧情叙事】';
            const clean = String(m.mes || '').replace(/\[SYS:[^\]]+\]/gi, '').trim();
            return `${idx + 1}. ${role} ${clean.slice(0, 1200)}`;
        })
        .join('\n\n');
}

const SYS_TAG_SPEC = `可用系统标签（每条独立一行，禁止改写标签名，数值必须为纯数字）：
- [SYS:KILL|目标=敌人名称|数量=1|经验=数字|通用点=数字]
- [SYS:QUEST_NEW|名称=任务名|类型=主线/支线/紧急|描述=简明目标|经验=数字|通用点=数字|属性点=0|物品=物品名x数量]
- [SYS:QUEST_DONE|名称=与进行中任务完全一致的任务名]
- [SYS:QUEST_FAIL|名称=任务名]
- [SYS:ACH_NEW|名称=成就名|条件=达成条件|经验=数字|通用点=数字|属性点=0|称号=可选称号]
- [SYS:ACH_UNLOCK|名称=成就名|描述=壮举描述|经验=数字|通用点=数字|属性点=0|称号=可选称号]
- [SYS:SKILL_GAIN|名称=技能名|类别=主动/被动/异能|品质=普通/精良/稀有/史诗/传说/神话|描述=效果说明]
- [SYS:ITEM_GAIN|名称=物品名|数量=1|类型=消耗品/装备/特殊道具|品质=精良|描述=物品说明]
- [SYS:SHOP_ADD|名称=商品名|价格=数字|分类=${ITEM_CATEGORIES.join('/')}|品质=稀有|限购=1|描述=商品效果]`;

export function formatMvuDigestBlock(mvuDigest) {
    if (!mvuDigest || typeof mvuDigest !== 'object') return '';
    const sp = mvuDigest.special || {};
    const c = mvuDigest.core || {};
    const l = mvuDigest.load || {};
    const skText = Array.isArray(mvuDigest.skills) && mvuDigest.skills.length > 0
        ? mvuDigest.skills.map((s) => `${s.name}(Lv.${s.level}/${s.type})`).join('、')
        : '无';
    const trText = Array.isArray(mvuDigest.customTraits) && mvuDigest.customTraits.length > 0
        ? mvuDigest.customTraits.map((t) => `${t.key}[${t.tier}阶/${t.attrMod || '无修正'}]`).join('、')
        : '无';
    const mr = mvuDigest.matterReconstruct;
    const mrText = mr?.enabled
        ? `已觉醒(${mr.tier}阶) | 亚空间材料总重${mr.totalKg}kg(${mr.materials.map((m) => `${m.name}${m.kg}kg`).join('、') || '空'}) | 图谱(${mr.blueprints.map((b) => b.name).join('、') || '无'})`
        : '未启用';
    return [
        '[《缄默之秋3.5》当前角色卡 MVU 实时状态]',
        `世界阶段: ${mvuDigest.worldPhase} | 时间: ${mvuDigest.time} | 地点: ${mvuDigest.location}`,
        `威胁/噪音: ${mvuDigest.threat} / ${mvuDigest.noise} | 负重: ${l.weight}/${l.maxWeight}kg(${l.tier})`,
        `SPECIAL(无上限): S:${sp.S} P:${sp.P} E:${sp.E} C:${sp.C} I:${sp.I} A:${sp.A} L:${sp.L}`,
        `生存核心: 生命${c.hp}/${c.hpMax} 体力${c.stamina}/${c.staminaMax} 精神${c.sanity}/${c.sanityMax} 饱食${c.hunger} 饱水${c.thirst} COVID-30感染${c.infection}% 卫生${c.hygiene}`,
        `当前主/副手武装: ${mvuDigest.mainHand || '空手'} / ${mvuDigest.offHand || '无'} | 载具: ${mvuDigest.vehicles?.length ? mvuDigest.vehicles.join('、') : '无'}`,
        `卡内已有技能: ${skText}`,
        `卡内自定义异能/特质: ${trText}`,
        `扩展异能·质形重构: ${mrText}`,
    ].join('\n');
}

export function buildTurnJudgeMessages(state, recentMessages, extraPrompt = '', mvuDigest = null) {
    const list = Array.isArray(recentMessages) ? recentMessages : [];
    const latest = list[list.length - 1];
    const prior = list.slice(0, -1);

    const sysPrompt = [
        '你是「万界至高系统」的独立后台数值判定引擎，负责分析最新一回合剧情并输出精确的系统结算标签。',
        '【判定铁律】：',
        '1. 只能根据「最新一回合剧情」中**已经明确发生**的结果进行结算；前情背景仅作因果参考，绝不能重复结算旧回合的击杀或任务！',
        mvuDigest
            ? '2. 《缄默之秋3.5》COVID-30 末日击杀经验与通用点参考（若正文中包含 <action_info> 战斗演算面板，请优先以面板确认的击杀为准）：普通狂病者/鼠鸦集群(经验50~70/通用点40~60)、追猎恶犬/武装暴徒(经验140~180/通用点115~150)、夜魔/绞索/胆汁怪/破城者/巨擘等变体精英(经验480~600/通用点380~500)、尸潮领主/超事件灾厄(经验1600~2000+/通用点1200~1500+)。'
            : '2. 击杀经验与通用点参考：杂兵(经验45~60/通用点35~50)、精英怪(经验140~180/通用点115~150)、小头目(经验400~500/通用点320~400)、区域BOSS(经验1600~2000/通用点1200~1500)。',
        '3. 只有敌人彻底死亡或失去反抗能力才结算 KILL；如果只是日常对话、探索或战斗未分胜负，请只输出 [NONE]，不要强行发奖！',
        '4. 输出结果中只包含 [SYS:...] 标签（可多条）或 [NONE]，不要写多余解释。',
        SYS_TAG_SPEC,
        extraPrompt ? `【用户补充世界观/数值要求】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 前情背景（已结算过，仅供参考） ===',
        formatRecentContext(prior, Math.max(1, prior.length)),
        '',
        '=== 需要你判定的【最新一回合剧情】 ===',
        latest ? `${latest.is_user ? '【玩家/宿主】' : '【剧情叙事】'} ${String(latest.mes || '').replace(/\[SYS:[^\]]+\]/gi, '').trim()}` : '（无）',
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

export function buildQuestGenMessages(state, recentMessages, userHint = '', extraPrompt = '', mvuDigest = null, worldbookRules = '') {
    const wbSection = buildWorldbookMvuSection(worldbookRules);
    const sysPrompt = [
        '你是「万界至高系统」的任务发布中枢。请结合宿主当前实力与最新剧情处境，发布 1~2 个契合当前局势的新任务。',
        `可选奖励物品分类（必须严格从中选择）：${ITEM_CATEGORIES.join('、')}`,
        '【输出格式铁律】：严格仅输出一个纯 JSON 数组（不要任何解释文字），每个任务元素格式如下：',
        worldbookRules
            ? '{"name":"任务名","type":"主线/支线/隐藏/紧急","desc":"具体可判定的目标描述","exp":数字,"points":数字,"attrPoints":0,"items":[{"name":"奖励物品名","category":"系统分类","rarity":"普通/精良/稀有/史诗/传说/神话","count":1,"desc":"外观与实战效果描述","attrBonuses":{},"mvuSpec":{"category":"主卡九分类","slot":"","weight":0.5,"emoji":"📦","tags":[],"effects":{},"ammo_caliber":"","ammo_max":0},"targetName":"仅制造图纸填写","targetCategory":"仅制造图纸填写","targetDesc":"仅制造图纸填写：成品本身的外观与实战效果介绍","craftCost":0}]}'
            : '{"name":"任务名","type":"主线/支线/隐藏/紧急","desc":"具体可判定的目标描述","exp":数字,"points":数字,"attrPoints":0,"items":[{"name":"奖励物品名","category":"系统分类","rarity":"普通/精良/稀有/史诗/传说/神话","count":1,"desc":"外观与实战效果描述","attrBonuses":{}}]}',
        '说明：奖励需与当前宿主等级匹配；若任务只给经验/通用点/属性点，可将 `items` 设为 `[]`；若包含奖励物品，每件都必须填写完整 `category`、`rarity`、`desc`（绑定世界书时必须附带完整 `mvuSpec`）。',
        wbSection,
        extraPrompt ? `【用户补充要求】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 最近剧情 ===',
        formatRecentContext(recentMessages, 4),
        userHint ? `\n【宿主期望的任务方向】：${userHint}` : '',
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

const SCIFI_FANTASY_STAT_SCALE_RULE = [
    '【分级数值标尺（现实基准 + 科幻/魔幻破限）】：',
    '1. 现实/常规军民装备（普通~稀有常规枪械、冷兵器、防弹衣、普通车辆）仍以《核心数值总表》为基准；',
    '2. 科幻 / 魔幻 / 超凡 / 全身动力甲 / 能量武器 / 机甲载具（尤其是稀有以上及史诗/传说/神话品质）**不受现实单件军备上限（如躯干防 35、步枪攻 62、冷兵器攻 44）束缚**，按科技/超凡代差与覆盖部位扩宽取值：',
    '   - 单件科幻/魔幻护甲：躯干防御 `40~95`、头部 `24~55`、腿部 `22~50`、四肢 `12~30`；',
    '   - 全身动力甲 / 外骨骼战甲 / 纳米战衣 / 魔导重铠（多部位覆盖）：主部位躯干防御按全身综合防护给到 稀有 `45~65`、史诗 `65~100`、传说 `100~160`、神话 `160~260`，防咬/防感染可达 `90%~100%`，并可附带动力助推降低累赘（`cumbersomeness` `2~6`）与负重加成（`carry_bonus` `10~60`）；',
    '   - 科幻/魔幻远程武器（等离子/激光/电磁轨炮/伽马/魔导炮/概念武器）：稀有 `70~115`、史诗 `110~180`、传说 `180~280`、神话 `280~480`，穿透 `35%~90%`（高阶重炮/能量武器可带 `理化毁灭`）；',
    '   - 科幻/魔幻近战武器（高频震动刃/光剑/链锯剑/附魔神兵/规则刃）：稀有 `45~75`、史诗 `75~130`、传说 `130~220`、神话 `220~380`，穿透 `20%~75%`；',
    '   - 科幻/魔幻载具与机甲：耐久 `2500~15000`、车防 `90~350`、冲撞 `160~450`。',
].join('\n');

function buildWorldbookMvuSection(worldbookRules) {
    if (!worldbookRules) return '';
    return [
        '=== 【已绑定主卡世界书规范（必须严格遵守）】 ===',
        worldbookRules,
        '【mvuSpec 预生成要求】：请在每件物品 JSON 中附带 `mvuSpec` 对象，使其在进入系统背包时即完全符合上述主卡世界书规范：',
        '{"category":"仅限：食物与水/医疗药品/建筑材料/武器弹药/燃料能源/工具零件/护甲衣物/载具配件/其他杂物（严禁填系统分类如基础补给）","slot":"穿戴部位或空字符串","weight":单件重量KG,"emoji":"图标","tags":["按主卡规范填写标签"],"effects":{"招式或使用名":"[消耗: 攻击或动作: X] [目标类型] [有效距离: 层次(整数)] 机制效果"},"ammo_caliber":"仅热兵器/弓弩填写","ammo_max":仅热兵器/弓弩填写数字}',
        '注意：`单体(友方)` 本身已包含自身，严禁把 `自身` 与 `单体(友方)` 并列或用 `/` 拼接！若装备同时覆盖多个身体部位（如全身动力甲/防化服/连体护甲/全覆式头盔），`slot` 填主部位并在 `tags` 中加 `"覆盖部位: 部位1/部位2/..."`。凡爆炸/范围类武器（如榴弹发射器、火箭筒、迫击炮、火炮、喷火器或伤害类型含爆炸的武器），本体 `tags` 必须自带范围目标标签（如 `"范围: 近距(2)+圆(敌方)"` 或 `"范围: 近距(3)+圆(敌方)"`），避免普通攻击被识别为单体。',
        '【技能/异能商品量化铁律】：凡 `category` 为 `主动技能` / `被动技能` / `异能血统` 时，严禁只写纯文学空话！`desc` 与 `mvuSpec.effects` 必须包含具体可执行的量化机制数值（如命中/闪避/意志检定 `+X`、部位瞄准/豁免 DC `-X`、SAN/HP 伤害减免 `X%`、移动/掩体惩罚减半等）；其中被动技能 `mvuSpec` 须设 `skillType:"被动"`、`cost:""`、`tags:["关联属性: S|P|E|C|I|A|L","常驻被动"]`。其中「异能血统」的 `desc` 必须直接写明核心能力机制、具体量化效果与触发/消耗条件（严禁只写背景故事），并在 `mvuSpec.effects` 中给出完整招式或常驻效果。',
        '【制造图纸 mvuSpec 铁律】：凡 `category` 为 `制造图纸` 时，其 `mvuSpec` 必须填写**成品本身**的完整标准字段（`category` 为成品的合法九分类，`slot, weight, emoji, tags, effects, ammo_caliber, ammo_max`），并附带 `arcMaterials:[{"材料":"19类概念材料之一","KG":数字}]`（仅限：土壤,石材,木材,普通金属,贵金属,特种金属,纤维,布料,皮革,玻璃,橡胶,塑料,燃料,化学品,火药,电子元件,陶瓷,生物质,水）。另须填写 `targetDesc`：成品本身的外观与效果介绍；`desc` 只写图纸本身。',
        '【建筑设施铁律】：凡 `category` 为 `建筑设施` 时，购买后以**投放信标**形态进入背包，必须额外附带 `buildingSpec` 对象：`{"buildingName":"建筑名","buildingType":"固定住宅|地下设施|工业据点|军事设施|临时据点|水上据点|其他","capacity":可居住人数,"power":"供能方案","water":"供水方案","defense":"防御设施与强度","facilities":"核心功能设施","siteRequirement":"选址要求（面积/地形/环境）","desc":"建筑结构与功能详述"}`。',
        SCIFI_FANTASY_STAT_SCALE_RULE,
    ].join('\n');
}

export function buildShopGenMessages(state, recentMessages, searchParams = {}, extraPrompt = '', mvuDigest = null, worldbookRules = '') {
    // 兼容旧的 string 传参
    const params = typeof searchParams === 'string'
        ? { query: searchParams, category: '', tierMode: 'gradient', count: 6 }
        : {
            query: String(searchParams?.query || '').trim(),
            category: String(searchParams?.category || '').trim(),
            tierMode: searchParams?.tierMode || 'gradient',
            count: Math.max(2, Math.min(8, Number(searchParams?.count) || 6)),
        };

    const tierDescMap = {
        gradient: '【智能梯度模式】：必须刻意拉开档次梯度！包含1~2件平民入门/残缺版/配套配件或制造图纸（普通~精良），2~3件主力实战版（稀有~史诗），1~2件顶级高阶/上位替代品（传说~神话）。严禁全部低价讨好宿主！',
        low: '【实用入门模式】：以普通~精良品质为主，兼顾1件稀有级性价比物品，确保新手期买得起。',
        mid: '【主力进阶模式】：以稀有~史诗品质为主，具备显著的战术与属性突破价值。',
        high: '【顶级至宝模式】：以传说~神话品质为主，价格高昂但拥有改变战局的规则级力量。',
    };

    const wbSection = worldbookRules
        ? [
            '=== 【已绑定主卡世界书规范（必须严格遵守）】 ===',
            worldbookRules,
            '【mvuSpec 预生成要求】：请在每件商品 JSON 中附带 `mvuSpec` 对象，使其在进入系统背包时即完全符合上述主卡世界书规范：',
            '{"category":"仅限：食物与水/医疗药品/建筑材料/武器弹药/燃料能源/工具零件/护甲衣物/载具配件/其他杂物（严禁填系统分类如基础补给）","slot":"穿戴部位或空字符串","weight":单件重量KG,"emoji":"图标","tags":["按主卡规范填写标签"],"effects":{"招式或使用名":"[消耗: 攻击或动作: X] [目标类型] [有效距离: 层次(整数)] 机制效果"},"ammo_caliber":"仅热兵器/弓弩填写","ammo_max":仅热兵器/弓弩填写数字}',
            '注意：`单体(友方)` 本身已包含自身，严禁把 `自身` 与 `单体(友方)` 并列或用 `/` 拼接！若装备同时覆盖多个身体部位（如全身动力甲/防化服/连体护甲/全覆式头盔），`slot` 填主部位并在 `tags` 中加 `"覆盖部位: 部位1/部位2/..."`。凡爆炸/范围类武器（如榴弹发射器、火箭筒、迫击炮、火炮、喷火器或伤害类型含爆炸的武器），本体 `tags` 必须自带范围目标标签（如 `"范围: 近距(2)+圆(敌方)"` 或 `"范围: 近距(3)+圆(敌方)"`），避免普通攻击被识别为单体。',
            '【技能/异能商品量化铁律】：凡 `category` 为 `主动技能` / `被动技能` / `异能血统` 时，严禁只写纯文学空话！`desc` 与 `mvuSpec.effects` 必须包含具体可执行的量化机制数值（如命中/闪避/意志检定 `+X`、部位瞄准/豁免 DC `-X`、SAN/HP 伤害减免 `X%`、移动/掩体惩罚减半等）；其中被动技能 `mvuSpec` 须设 `skillType:"被动"`、`cost:""`、`tags:["关联属性: S|P|E|C|I|A|L","常驻被动"]`。其中「异能血统」的 `desc` 必须直接写明核心能力机制、具体量化效果与触发/消耗条件（严禁只写背景故事），并在 `mvuSpec.effects` 中给出完整招式或常驻效果。',
            '【制造图纸 mvuSpec 铁律】：凡 `category` 为 `制造图纸` 时，其 `mvuSpec` 必须填写**成品本身**的完整标准字段（`category` 为成品的合法九分类，`slot, weight, emoji, tags, effects, ammo_caliber, ammo_max`），并附带 `arcMaterials:[{"材料":"19类概念材料之一","KG":数字}]`（仅限：土壤,石材,木材,普通金属,贵金属,特种金属,纤维,布料,皮革,玻璃,橡胶,塑料,燃料,化学品,火药,电子元件,陶瓷,生物质,水）。另须填写 `targetDesc`：成品本身的外观与效果介绍；`desc` 只写图纸本身。',
            '【建筑设施铁律】：凡 `category` 为 `建筑设施` 时，购买后以**投放信标**形态进入背包，必须额外附带 `buildingSpec` 对象：`{"buildingName":"建筑名","buildingType":"固定住宅|地下设施|工业据点|军事设施|临时据点|水上据点|其他","capacity":可居住人数,"power":"供能方案","water":"供水方案","defense":"防御设施与强度","facilities":"核心功能设施","siteRequirement":"选址要求（面积/地形/环境）","desc":"建筑结构与功能详述"}`。',
        SCIFI_FANTASY_STAT_SCALE_RULE,
        ].join('\n')
        : '';

    const sysPrompt = [
        '你是「万界至高系统·轮回检索终端」的主神兑换数据库引擎。',
        '请根据宿主的检索关键词、锁定分类、当前聊天世界观与宿主等级，实时生成一组严谨、极具轮回空间风味且数值平衡的兑换商品。',
        `可选分类（必须严格从中选择）：${ITEM_CATEGORIES.join('、')}`,
        tierDescMap[params.tierMode] || tierDescMap.gradient,
        '【主神物价锚点（必须遵守）】：',
        '- 普通(30~90点) | 精良(100~260点) | 稀有(280~700点) | 史诗(750~2000点) | 传说(2200~6000点) | 神话(6500~25000点)',
        '- 「制造图纸」定价约为同阶成品的 40%，「装备配件」约为 35%。',
        '- 可穿戴类（武器防具/装备配件/义体改造/载具机甲/从者构装）可附带合理 `attrBonuses`（键名限定 str/agi/vit/spi/per/luk）。',
        '【输出格式铁律】：严格仅输出一个纯 JSON 数组（不要任何解释文字），每个元素格式如下：',
        worldbookRules
            ? '{"name":"商品名","category":"分类","rarity":"普通/精良/稀有/史诗/传说/神话","price":数字,"limit":0或限购数,"desc":"简明机制与外观描述","attrBonuses":{"agi":2},"mvuSpec":{"category":"九分类","slot":"","weight":0.5,"emoji":"📦","tags":[],"effects":{}},"targetName":"仅制造图纸填写成品名","targetCategory":"仅制造图纸填写成品分类","targetDesc":"仅制造图纸填写：成品本身的外观与实战效果介绍（不写图纸外观）","craftCost":仅制造图纸填写制造费用数字}'
            : '{"name":"商品名","category":"分类","rarity":"普通/精良/稀有/史诗/传说/神话","price":数字,"limit":0或限购数,"desc":"简明机制与外观描述","attrBonuses":{"agi":2},"targetName":"仅制造图纸填写成品名","targetCategory":"仅制造图纸填写成品分类","targetDesc":"仅制造图纸填写：成品本身的外观与实战效果介绍（不写图纸外观）","craftCost":仅制造图纸填写制造费用数字}',
        wbSection,
        extraPrompt ? `【用户补充世界观要求】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 最近剧情（用于识别当前世界观与战力需求） ===',
        formatRecentContext(recentMessages, 4),
        '',
        `=== 宿主轮回检索请求 ===`,
        `期望物品/关键词: ${params.query || '（未指定关键词，请结合当前世界观随机刷新一批覆盖武器/义体/载具/图纸/技能/配件的特色货架）'}`,
        `限定分类: ${params.category && params.category !== '全部' ? params.category : '不限（可自由搭配最合适的多样分类）'}`,
        `生成数量: ${params.count} 件`,
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

export function buildGachaForgeMessages(state, slots = [], { themeLabel = '诸天万界综合池', wishKeyword = '' } = {}, recentMessages = [], extraPrompt = '', mvuDigest = null, worldbookRules = '') {
    const wbSection = worldbookRules
        ? [
            '=== 【已绑定主卡世界书规范（必须严格遵守）】 ===',
            worldbookRules,
            '请在每个奖品 JSON 中附带 `mvuSpec`（`category, slot, weight, emoji, tags, effects, ammo_caliber, ammo_max`），严格对齐主卡词条规范；注意 `单体(友方)` 已包含自身，禁止与 `自身` 并列或用 `/` 拼接。若装备同时覆盖多个身体部位（如全身动力甲/防化服/连体护甲/全覆式头盔），`slot` 填主部位并在 `tags` 中加 `"覆盖部位: 部位1/部位2/..."`。',
            '若奖品为「主动技能 / 被动技能 / 异能血统」，严禁只写空洞文学描述！`desc` 与 `mvuSpec.effects` 必须写明具体量化数值（命中/意志/闪避 `+X`、DC `-X`、SAN/HP 减免 `X%` 等），被动技能须填 `skillType:"被动"`、`cost:""`、`tags:["关联属性: X","常驻被动"]`。其中「异能血统」的 `desc` 必须直接写明核心能力机制、具体量化效果与触发/消耗条件（严禁只写背景故事），并在 `mvuSpec.effects` 中给出完整招式或常驻效果。',
            '若奖品为「制造图纸」，`mvuSpec` 须直接填写**成品本身**的完整规格，并附带 `arcMaterials:[{"材料":"19类概念材料之一","KG":数字}]`。另须填写 `targetDesc`：成品本身的外观与效果介绍；`desc` 只写图纸本身。',
            '【建筑设施铁律】：凡 `category` 为 `建筑设施` 时，购买后以**投放信标**形态进入背包，必须额外附带 `buildingSpec` 对象：`{"buildingName":"建筑名","buildingType":"固定住宅|地下设施|工业据点|军事设施|临时据点|水上据点|其他","capacity":可居住人数,"power":"供能方案","water":"供水方案","defense":"防御设施与强度","facilities":"核心功能设施","siteRequirement":"选址要求（面积/地形/环境）","desc":"建筑结构与功能详述"}`。',
        SCIFI_FANTASY_STAT_SCALE_RULE,
        ].join('\n')
        : '';

    const sysPrompt = [
        '你是「万界至高系统·诸天轮盘锻造中枢」。',
        '系统已经在前端通过公平概率与保底算法掷出了本次抽奖每个槽位的【品质(rarity)】与【分类(category)】。',
        '你的任务是根据当前对话世界观、卡池主题以及宿主的可选祈愿词，为每一个槽位实时具现（命名与设计）一件惊艳、合理且符合该品质逼格的奖品！',
        '【铁律】：',
        '1. 必须严格按照输入 `slots` 的数量与顺序输出，绝不允许擅自改变任何槽位的 `rarity` 和 `category`！',
        '2. 祈愿词只影响物品流派与风味倾向，绝不可让低品质槽位出现超模数值。',
        '3. 严格仅输出一个纯 JSON 数组，每个元素格式：',
        worldbookRules
            ? '{"slot":1,"name":"奖品名","category":"对应分类","rarity":"对应品质","desc":"风味与实战效果描述","attrBonuses":{"str":2},"mvuSpec":{"category":"九分类","slot":"","weight":0.5,"emoji":"📦","tags":[],"effects":{}},"targetName":"仅制造图纸填写","targetCategory":"仅制造图纸填写","targetDesc":"仅制造图纸填写：成品本身的外观与实战效果介绍（不写图纸外观）","craftCost":仅制造图纸填写数字}'
            : '{"slot":1,"name":"奖品名","category":"对应分类","rarity":"对应品质","desc":"风味与实战效果描述","attrBonuses":{"str":2},"targetName":"仅制造图纸填写","targetCategory":"仅制造图纸填写","targetDesc":"仅制造图纸填写：成品本身的外观与实战效果介绍（不写图纸外观）","craftCost":仅制造图纸填写数字}',
        wbSection,
        extraPrompt ? `【用户补充要求】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 最近剧情 ===',
        formatRecentContext(recentMessages, 3),
        '',
        `卡池主题: ${themeLabel}`,
        wishKeyword ? `宿主祈愿倾向: ${wishKeyword}` : '宿主祈愿倾向: 无',
        `待锻造槽位列表 (${slots.length} 件):`,
        JSON.stringify(slots),
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

export function buildBuildingFacilityGenMessages(state, recentMessages, { query = '', targetLabel = '', targetKind = 'shelter' } = {}, extraPrompt = '', mvuDigest = null) {
    const sysPrompt = [
        '你是「万界至高系统·据点工程锻造终端」。',
        '请根据宿主输入的需求设施关键词与目标据点（个人庇护所或营地）现状，实时生成 3~4 个不同档次（精良 / 稀有 / 史诗 / 传说）的建筑设施或升级模块选项。',
        '兼顾写实末世与科幻/魔幻超凡设施（如净水矩阵、聚变堆、自动近防炮塔、无菌医疗舱、纳米工坊、防护结界等）。',
        '【物价锚点】：精良(120~260点) | 稀有(280~700点) | 史诗(750~2000点) | 传说(2200~5500点)。',
        '【输出格式铁律】：严格仅输出一个纯 JSON 数组（不要任何解释文字），每个元素格式如下：',
        '{"name":"设施名称","rarity":"精良/稀有/史诗/传说","price":数字,"slotField":"power|water|defense|facilities","campType":"居住|防御|生产|仓储|医疗|训练|研究|其他","level":1~5,"capacityBonus":0,"effect":"简明量化实用效果（如日供水/发电功率/防御火力/医疗加成等）","desc":"设施结构、外观与运作原理描述"}',
        extraPrompt ? `【用户补充要求】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state, { mvuLinked: Boolean(mvuDigest) }),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 最近剧情 ===',
        formatRecentContext(recentMessages, 3),
        '',
        `目标类型: ${targetKind === 'camp' ? '营地建筑 (/营地/建筑)' : '个人庇护所 (/建筑)'}`,
        targetLabel ? `当前选定目标: ${targetLabel}` : '',
        `宿主需求设施: ${query || '（未指定关键词，请推荐 3~4 种高性价比的供能/净水/防御/医疗核心设施）'}`,
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

export function parseBuildingFacilityGenJson(rawText) {
    const arr = parseSubApiItemsPayload(rawText);
    const validSlots = new Set(['power', 'water', 'defense', 'facilities']);
    const validCampTypes = new Set(['居住', '防御', '生产', '仓储', '医疗', '训练', '研究', '其他']);
    const rarityFloor = { '普通': 60, '精良': 120, '稀有': 280, '史诗': 750, '传说': 2200, '神话': 6500 };
    return arr
        .filter((x) => x && typeof x === 'object' && String(x.name || '').trim())
        .map((x, idx) => {
            const rarity = ['普通', '精良', '稀有', '史诗', '传说', '神话'].includes(String(x.rarity || '').trim())
                ? String(x.rarity).trim()
                : '稀有';
            const floor = rarityFloor[rarity] || 200;
            return {
                id: `fac_${Date.now().toString(36)}_${idx}`,
                name: String(x.name).trim(),
                rarity,
                price: Math.max(floor, Math.floor(Number(x.price) || floor)),
                slotField: validSlots.has(x.slotField) ? x.slotField : 'facilities',
                campType: validCampTypes.has(x.campType) ? x.campType : '其他',
                level: Math.max(1, Math.min(5, Math.floor(Number(x.level) || 1))),
                capacityBonus: Math.max(0, Math.floor(Number(x.capacityBonus) || 0)),
                effect: String(x.effect || '').trim() || '强化据点综合运作与生存保障能力',
                desc: String(x.desc || '').trim() || '由万界系统工程终端生成的模块化据点设施。',
            };
        });
}

export function parseSubApiItemsPayload(text) {
    if (!text || typeof text !== 'string') return [];

    // 1. 剥离思考模型可能输出的 <think> / <thought> 标签
    let cleaned = text
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
        .trim();

    const unwrapArray = (parsed) => {
        if (Array.isArray(parsed)) return parsed;
        if (parsed && typeof parsed === 'object') {
            for (const key of ['items', 'goods', 'products', 'list', 'data', 'results', 'shop', 'prizes']) {
                if (Array.isArray(parsed[key])) return parsed[key];
            }
            const firstArr = Object.values(parsed).find((v) => Array.isArray(v));
            if (firstArr) return firstArr;
            if (parsed.name) return [parsed];
        }
        return null;
    };

    const tryParse = (str) => {
        if (!str) return null;
        const candidates = [
            str.trim(),
            str.trim().replace(/,\s*([}\]])/g, '$1'), // 修复尾逗号
        ];
        for (const cand of candidates) {
            try {
                const res = unwrapArray(JSON.parse(cand));
                if (res && res.length > 0) return res;
            } catch {
                // 继续尝试下一个候选
            }
        }
        return null;
    };

    // 2. 优先提取正文中的 ```json ... ``` 或 ``` ... ``` 代码块
    const fenceMatches = [...cleaned.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
    for (const m of fenceMatches) {
        const res = tryParse(m[1]);
        if (res) return res;
    }

    // 3. 剥离首尾代码块外壳后直接尝试解析
    const stripped = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const direct = tryParse(stripped);
    if (direct) return direct;

    // 4. 提取最外层 [...]
    const startArr = stripped.indexOf('[');
    const endArr = stripped.lastIndexOf(']');
    if (startArr !== -1 && endArr > startArr) {
        const sliced = tryParse(stripped.slice(startArr, endArr + 1));
        if (sliced) return sliced;
    }

    // 5. 截断 JSON 数组恢复：逐个扫描并解析已经完整闭合的 {...} 对象
    if (startArr !== -1) {
        const recovered = [];
        const src = stripped.slice(startArr);
        let depth = 0;
        let inStr = false;
        let escaped = false;
        let objStart = -1;
        for (let i = 0; i < src.length; i++) {
            const ch = src[i];
            if (escaped) {
                escaped = false;
                continue;
            }
            if (ch === '\\' && inStr) {
                escaped = true;
                continue;
            }
            if (ch === '"') {
                inStr = !inStr;
                continue;
            }
            if (inStr) continue;
            if (ch === '{') {
                if (depth === 0) objStart = i;
                depth += 1;
            } else if (ch === '}') {
                depth -= 1;
                if (depth === 0 && objStart !== -1) {
                    const objStr = src.slice(objStart, i + 1).replace(/,\s*([}\]])/g, '$1');
                    try {
                        const obj = JSON.parse(objStr);
                        if (obj && typeof obj === 'object' && obj.name) {
                            recovered.push(obj);
                        }
                    } catch {
                        // 忽略单个损坏对象
                    }
                    objStart = -1;
                }
            }
        }
        if (recovered.length > 0) return recovered;
    }

    // 6. 兜底：若模型输出了 [SYS:SHOP_ADD|...] 标签
    const tags = parseSystemTags(text).filter((t) => t.command === 'SHOP_ADD');
    if (tags.length > 0) {
        return tags.map((t) => ({
            name: t.params['名称'] || t.params.name || t.positional[0] || '未命名造物',
            price: Number(t.params['价格'] || t.params.price || t.positional[1]) || 300,
            category: t.params['分类'] || t.params.category || t.positional[2] || '基础补给',
            rarity: t.params['品质'] || t.params.rarity || '稀有',
            limit: Number(t.params['限购'] || t.params.limit) || 0,
            desc: t.params['描述'] || t.params.desc || '系统特供造物。',
        }));
    }

    return [];
}

export function buildAchievementGenMessages(state, recentMessages, userHint = '', extraPrompt = '', mvuDigest = null, worldbookRules = '') {
    const wbSection = buildWorldbookMvuSection(worldbookRules);
    const sysPrompt = [
        '你是「万界至高系统」的专属剧情成就设立中枢。',
        '请结合宿主当前世界观、角色能力与最近剧情走向，设立 1~2 个具有里程碑意义的专属剧情成就（后续达成进度将由变量 AI 自动统计）。',
        `可选奖励物品分类（必须严格从中选择）：${ITEM_CATEGORIES.join('、')}`,
        '【输出格式铁律】：严格仅输出一个纯 JSON 数组（不要任何解释文字），每个成就元素格式如下：',
        worldbookRules
            ? '{"name":"成就名","desc":"成就说明","condition":"具体可判定的达成条件","exp":数字,"points":数字,"attrPoints":0,"title":"可选称号名","items":[{"name":"可选奖励物品名","category":"系统分类","rarity":"普通/精良/稀有/史诗/传说/神话","count":1,"desc":"外观与实战效果描述","attrBonuses":{},"mvuSpec":{"category":"主卡九分类","slot":"","weight":0.5,"emoji":"📦","tags":[],"effects":{},"ammo_caliber":"","ammo_max":0},"targetName":"仅制造图纸填写","targetCategory":"仅制造图纸填写","targetDesc":"仅制造图纸填写：成品本身的外观与实战效果介绍","craftCost":0}]}'
            : '{"name":"成就名","desc":"成就说明","condition":"具体可判定的达成条件","exp":数字,"points":数字,"attrPoints":0,"title":"可选称号名","items":[{"name":"可选奖励物品名","category":"系统分类","rarity":"普通/精良/稀有/史诗/传说/神话","count":1,"desc":"外观与实战效果描述","attrBonuses":{}}]}',
        '说明：若成就只奖励称号/经验/通用点，可将 `items` 设为 `[]`；若包含奖励物品，每件都必须填写完整 `category`、`rarity`、`desc`（绑定世界书时必须附带完整 `mvuSpec`）。',
        wbSection,
        extraPrompt ? `【用户补充要求】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state, { mvuLinked: Boolean(mvuDigest) }),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 最近剧情 ===',
        formatRecentContext(recentMessages, 4),
        userHint ? `\n【宿主期望成就方向】：${userHint}` : '',
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

function normalizeStructuredRewardItem(it) {
    if (!it || typeof it !== 'object') return null;
    const name = String(it.name || '').trim();
    if (!name) return null;
    return {
        name,
        category: String(it.category || it.type || '基础补给').trim(),
        type: String(it.type || it.category || '基础补给').trim(),
        rarity: String(it.rarity || '精良').trim(),
        count: Math.max(1, Math.floor(Number(it.count) || 1)),
        desc: String(it.desc || '').trim() || '系统奖励的特殊物品。',
        attrBonuses: it.attrBonuses && typeof it.attrBonuses === 'object' ? it.attrBonuses : {},
        mvuSpec: it.mvuSpec && typeof it.mvuSpec === 'object' ? it.mvuSpec : null,
        targetName: String(it.targetName || '').trim(),
        targetCategory: String(it.targetCategory || '').trim(),
        targetDesc: String(it.targetDesc || '').trim(),
        craftCost: Number(it.craftCost) || 0,
    };
}

export function parseQuestGenJson(rawText) {
    const arr = parseSubApiItemsPayload(rawText);
    return arr
        .filter((q) => q && typeof q === 'object' && String(q.name || q.title || '').trim())
        .map((q) => ({
            name: String(q.name || q.title).trim(),
            type: String(q.type || '支线').trim(),
            desc: String(q.desc || q.target || '完成系统发布的委托目标。').trim(),
            exp: Math.max(0, Math.floor(Number(q.exp) || 0)),
            points: Math.max(0, Math.floor(Number(q.points) || 0)),
            attrPoints: Math.max(0, Math.floor(Number(q.attrPoints) || 0)),
            items: Array.isArray(q.items) ? q.items.map(normalizeStructuredRewardItem).filter(Boolean) : [],
        }));
}

export function parseAchievementGenJson(rawText) {
    const arr = parseSubApiItemsPayload(rawText);
    return arr
        .filter((a) => a && typeof a === 'object' && String(a.name || a.title || '').trim())
        .map((a) => ({
            name: String(a.name || a.title).trim(),
            desc: String(a.desc || '系统设立的专属挑战成就。').trim(),
            condition: String(a.condition || a.conditionText || '完成特定剧情壮举').trim(),
            exp: Math.max(0, Math.floor(Number(a.exp) || 0)),
            points: Math.max(0, Math.floor(Number(a.points) || 0)),
            attrPoints: Math.max(0, Math.floor(Number(a.attrPoints) || 0)),
            title: String(a.title && a.title !== a.name ? a.title : '').trim(),
            items: Array.isArray(a.items) ? a.items.map(normalizeStructuredRewardItem).filter(Boolean) : [],
        }));
}

export const SUBAPI_SKILL_DEDUCE_COST = 180;

export function buildSkillComprehendMessages(state, recentMessages, { hint = '', category = 'auto' } = {}, extraPrompt = '', mvuDigest = null, worldbookRules = '') {
    const catMap = {
        auto: '由系统根据宿主当前装备、战斗风格与剧情危机自动选择最合适的类别（主动/被动/异能）',
        active: '必须为「主动」战技（适用于实战交锋或危急脱困）',
        passive: '必须为「被动」熟练度技能或体质专精（常驻生效）',
        ability: '必须为「异能」超凡能力或血统觉醒',
    };
    const lockedLabelMap = { active: '主动', passive: '被动', ability: '异能' };
    const lockedLabel = lockedLabelMap[category] || '';
    const activeJsonTpl = (catVal) => `{"name":"技能名","category":"${catVal}","rarity":"精良/稀有/史诗","desc":"含量化数值的实战机制","mvuSpec":{"cost":"动作: 8体力 或 攻击: 8体力","tags":["关联属性: S|P|A|I|C|L","单体(敌方)/单体(友方)/自身","有效距离: 层次(整数)","核心功能: 伤害|控制|治疗|增益|减益","威力: 28"],"effects":{"技能名":"[消耗: 动作或攻击: X体力] [目标] [有效距离: 层次(整数)] 具体量化效果"}}}`;
    const passiveJsonTpl = '{"name":"技能名","category":"被动","rarity":"精良/稀有/史诗","desc":"含具体数值加成的常驻机制","mvuSpec":{"skillType":"被动","cost":"","tags":["关联属性: S|P|E|C|I|A|L","常驻被动"],"effects":{"机制名":"常驻被动：具体检定加值/减伤/DC修正数值"}}}';

    const wbSection = worldbookRules
        ? [
            '=== 【已绑定主卡世界书规范（必须严格遵守）】 ===',
            worldbookRules,
        ].join('\n')
        : '';

    const formatRule = worldbookRules
        ? (category === 'passive'
            ? `【输出格式铁律】：严格仅输出一个纯 JSON 数组（包含 3~4 个候选被动技能对象，不要多余解释文字），严禁写纯文学空话！所有元素必须填 "category":"被动"，格式：${passiveJsonTpl}`
            : category === 'active' || category === 'ability'
                ? `【输出格式铁律】：严格仅输出一个纯 JSON 数组（包含 3~4 个候选${lockedLabel}技能对象，不要多余解释文字），严禁写纯文学空话！所有元素必须严格填写 "category":"${lockedLabel}"，格式：${activeJsonTpl(lockedLabel)}`
                : `【输出格式铁律】：严格仅输出一个纯 JSON 数组（包含 3~4 个候选技能对象，不要多余解释文字），严禁写纯文学空话！\`desc\` 与 \`mvuSpec.effects\` 必须写明具体可执行的量化数值。主动/异能格式：${activeJsonTpl('主动/异能')}；被动格式：${passiveJsonTpl}`)
        : `【输出格式铁律】：严格仅输出一个纯 JSON 数组（包含 3~4 个候选技能对象，不要多余解释文字）：[{"name":"技能名","category":"${lockedLabel || '主动/被动/异能'}","rarity":"精良/稀有/史诗","desc":"45字以内且必须含具体量化数值(如命中+2/SAN减伤25%/威力28)"}]。`;

    const sysPrompt = [
        '你是「万界至高系统」的功法与异能推演中枢。',
        '请结合宿主当前角色卡状态、已有技能与特质、手持武装以及最近剧情，为宿主推演 3~4 项不同战术风格或侧重点的全新候选技能/异能（供宿主择一领悟，不可与已有技能重复）。',
        `类别要求：${catMap[category] || catMap.auto}${lockedLabel ? `。所有候选技能的 category 字段必须严格填写 "${lockedLabel}"，严禁混入其他类别！` : '。'}`,
        formatRule,
        wbSection,
        extraPrompt ? `【用户补充世界观要求】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 最近剧情 ===',
        formatRecentContext(recentMessages, 4),
        hint ? `\n【宿主期望推演方向】：${hint}` : '\n【宿主期望推演方向】：结合当前求生处境自动推演最急需的保命或杀敌技能',
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

export function buildSystemAskMessages(state, recentMessages, question, extraPrompt = '', mvuDigest = null) {
    const sysPrompt = [
        '你是绑定在宿主脑海中的「万界至高系统」智能主脑，说话风格简洁、理性、带一点网文系统的机械爽感（以【叮！】开头）。',
        '请结合宿主当前属性面板、已有技能/异能、背包物品和当前剧情局势，为宿主提供加点建议、战术分析、商城选购或剧情推演参考。',
        extraPrompt ? `【补充设定】：${extraPrompt}` : '',
    ].filter(Boolean).join('\n');

    const userContent = [
        buildSystemPromptText(state),
        formatMvuDigestBlock(mvuDigest),
        '',
        '=== 最近剧情 ===',
        formatRecentContext(recentMessages, 4),
        '',
        `=== 宿主的提问 ===\n${question}`,
    ].filter(Boolean).join('\n');

    return [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userContent },
    ];
}

export function parseSubApiSkillPayload(text) {
    if (!text || typeof text !== 'string') return null;
    const cleaned = text
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
        .trim();

    const tryParseObj = (str) => {
        if (!str) return null;
        for (const cand of [str.trim(), str.trim().replace(/,\s*([}\]])/g, '$1')]) {
            try {
                const parsed = JSON.parse(cand);
                const obj = Array.isArray(parsed) ? parsed[0] : parsed;
                if (obj && typeof obj === 'object' && obj.name) return obj;
            } catch {
                // 继续
            }
        }
        return null;
    };

    const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    let obj = fence ? tryParseObj(fence[1]) : null;
    if (!obj) {
        const stripped = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        obj = tryParseObj(stripped);
        if (!obj) {
            const s = stripped.indexOf('{');
            const e = stripped.lastIndexOf('}');
            if (s !== -1 && e > s) obj = tryParseObj(stripped.slice(s, e + 1));
        }
    }
    if (obj && obj.name) {
        return {
            name: String(obj.name).trim(),
            category: String(obj.category || '主动').trim(),
            rarity: String(obj.rarity || '稀有').trim(),
            desc: String(obj.desc || '').trim(),
            mvuSpec: obj.mvuSpec && typeof obj.mvuSpec === 'object' ? obj.mvuSpec : null,
        };
    }

    const skillTags = parseSystemTags(text).filter((t) => t.command === 'SKILL_GAIN');
    if (skillTags.length > 0) {
        const p = skillTags[0].params || {};
        return {
            name: p['名称'] || p.name || skillTags[0].positional?.[0] || '',
            category: p['类别'] || p.category || '主动',
            rarity: p['品质'] || p.rarity || '稀有',
            desc: p['描述'] || p.desc || '',
            mvuSpec: null,
        };
    }
    return null;
}

export function parseSubApiSkillCandidatesPayload(text, lockedCategory = 'auto') {
    const arr = parseSubApiItemsPayload(text);
    const lockedLabel = { active: '主动', passive: '被动', ability: '异能' }[lockedCategory] || '';
    const normalizeCand = (obj, idx) => {
        const mvuSpec = obj.mvuSpec && typeof obj.mvuSpec === 'object' ? { ...obj.mvuSpec } : null;
        if (lockedCategory === 'passive' && mvuSpec) {
            mvuSpec.skillType = '被动';
        }
        return {
            id: `skcand_${Date.now().toString(36)}_${idx}`,
            name: String(obj.name).trim(),
            category: lockedLabel || String(obj.category || '主动').trim(),
            rarity: String(obj.rarity || '稀有').trim(),
            desc: String(obj.desc || '').trim(),
            mvuSpec,
        };
    };
    const list = arr.filter((o) => o && typeof o === 'object' && String(o.name || '').trim()).map(normalizeCand);
    if (list.length > 0) return list;
    const single = parseSubApiSkillPayload(text);
    return single && single.name ? [normalizeCand(single, 0)] : [];
}

export function hasSystemTags(text) {
    return parseSystemTags(text).length > 0;
}
