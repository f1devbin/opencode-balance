const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

const CURRENCY_SYMBOL = {
    USD: "$",
    CNY: "¥",
    EUR: "€",
    GBP: "£",
    RUB: "₽",
};

const ROW = Object.freeze({ align: "center", justify: "center", w: "full", gap: 8, h: 28, px: 10 });
const LABEL = Object.freeze({ size: 13, weight: "medium", color: "text-weak", noWrap: true });
const VALUE = Object.freeze({ size: 15, weight: "semibold", mono: true, tabular: true, noWrap: true });

const DEPLOY_COOKIE_NAME = "hive-portal-production";
const CURRENCY_ORDER = { USD: 0, CNY: 1, EUR: 2, GBP: 3, RUB: 4 };

function isPaidDeepSeek(model) {
    if (!model) return false;
    const provider = String(model.providerId || "").toLowerCase();
    const id = String(model.modelId || "").toLowerCase();
    const name = String(model.name || "").toLowerCase();
    if (provider !== "deepseek") return false;
    if (id.includes("free") || name.includes("free")) return false;
    return true;
}

function isDeploy(model) {
    if (!model) return false;
    return String(model.providerId || "").toLowerCase() === "deploy";
}

function isOpenCode(model) {
    if (!model) return false;
    const provider = String(model.providerId || "").toLowerCase();
    return provider === "opencode" || provider === "opencode-go";
}

function isOpenRouter(model) {
    if (!model) return false;
    return String(model.providerId || "").toLowerCase() === "openrouter";
}

function isAgnes(model) {
    if (!model) return false;
    return String(model.providerId || "").toLowerCase() === "agnes";
}

function isGoogle(model) {
    if (!model) return false;
    const provider = String(model.providerId || "").toLowerCase();
    return provider === "google" || provider === "gemini";
}

function isGroq(model) {
    if (!model) return false;
    return String(model.providerId || "").toLowerCase() === "groq";
}

function isGithubCopilot(model) {
    if (!model) return false;
    const provider = String(model.providerId || "").toLowerCase();
    return provider === "github-copilot" || provider === "copilot";
}

function isSandbase(model) {
    if (!model) return false;
    return String(model.providerId || "").toLowerCase() === "sandbase";
}

function isZai(model) {
    if (!model) return false;
    const provider = String(model.providerId || "").toLowerCase();
    return provider === "zai" || provider === "z-ai";
}

function isOrcaRouter(model) {
    if (!model) return false;
    return String(model.providerId || "").toLowerCase() === "orcarouter";
}

function isCheapLLM(model) {
    if (!model) return false;
    return String(model.providerId || "").toLowerCase() === "cheapllm";
}

function activeProvider(model) {
    if (isPaidDeepSeek(model)) return "deepseek";
    if (isDeploy(model)) return "deploy";
    if (isOpenCode(model)) return "opencode";
    if (isOpenRouter(model)) return "openrouter";
    if (isAgnes(model)) return "agnes";
    if (isGoogle(model)) return "google";
    if (isGroq(model)) return "groq";
    if (isGithubCopilot(model)) return "copilot";
    if (isSandbase(model)) return "sandbase";
    if (isZai(model)) return "zai";
    if (isOrcaRouter(model)) return "orcarouter";
    if (isCheapLLM(model)) return "cheapllm";
    return null;
}

function parseCookieValue(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const marker = DEPLOY_COOKIE_NAME + "=";
    const idx = s.indexOf(marker);
    if (idx >= 0) return s.slice(idx + marker.length).split(";")[0].trim();
    return s;
}

function extractSetCookie(header) {
    if (!header) return "";
    const parts = Array.isArray(header) ? header : String(header).split(/\r?\n/);
    for (const part of parts) {
        const value = parseCookieValue(part);
        if (value) return value;
    }
    return "";
}

function formatMoney(value, currency) {
    const num = Number(value);
    const text = Number.isFinite(num) ? Math.abs(num).toFixed(2) : String(value);
    const sign = Number.isFinite(num) && num < 0 ? "-" : "";
    const symbol = CURRENCY_SYMBOL[currency];
    return symbol
        ? `${sign}${symbol}${text}`
        : `${sign}${text} ${currency || ""}`.trim();
}

function timeLabel(timestamp) {
    const d = new Date(timestamp);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
}

function dateTimeLabel(timestamp) {
    const d = new Date(timestamp);
    const dd = String(d.getDate()).padStart(2, "0");
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}.${mo} ${timeLabel(timestamp)}`;
}

function utcTimeLabel(timestamp) {
    const d = new Date(timestamp);
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mm = String(d.getUTCMinutes()).padStart(2, "0");
    return `${hh}:${mm} UTC`;
}

function utcDateTimeLabel(timestamp) {
    const d = new Date(timestamp);
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
    return `${dd}.${mo} ${utcTimeLabel(timestamp)}`;
}

function nextUtcMidnight(nowMs) {
    const d = new Date(Number(nowMs));
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

function headerValue(headers, name) {
    if (!headers) return "";
    const lower = String(name).toLowerCase();
    if (typeof headers.get === "function") {
        const value = headers.get(name);
        return value == null ? "" : String(value);
    }
    for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === lower) {
            const value = headers[key];
            return Array.isArray(value) ? String(value[0] || "") : String(value || "");
        }
    }
    return "";
}

function parseDurationMs(value) {
    const s = String(value == null ? "" : value).trim();
    if (!s) return null;
    let total = 0;
    let matched = false;
    const re = /(\d+(?:\.\d+)?)(ms|s|m|h|d)/g;
    let m;
    while ((m = re.exec(s))) {
        matched = true;
        const n = Number(m[1]);
        const unit = m[2];
        const factor =
            unit === "ms" ? 1 : unit === "s" ? 1000 : unit === "m" ? 60000 : unit === "h" ? 3600000 : 86400000;
        total += n * factor;
    }
    if (matched) return total;
    if (/^\d+(?:\.\d+)?$/.test(s)) return Number(s) * 1000;
    return null;
}

function toFiniteNumber(value) {
    if (value == null || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

function formatUntil(timestamp, nowMs) {
    let ms = Number(timestamp) - Number(nowMs);
    if (!Number.isFinite(ms)) return "—";
    if (ms <= 0) return "now";
    const totalMin = Math.ceil(ms / 60000);
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
}

function percentLabel(percent) {
    const n = Number(percent);
    return Number.isFinite(n) ? `${Math.round(n)}%` : "—";
}

function parseMeter(m) {
    if (!m || typeof m !== "object") return null;
    if (
        typeof m.percent !== "number" ||
        typeof m.limited !== "boolean" ||
        typeof m.resetsAt !== "number"
    ) {
        return null;
    }
    return {
        percent: Math.max(0, Math.min(100, m.percent)),
        limited: m.limited === true,
        resetsAt: Math.floor(m.resetsAt),
    };
}

module.exports = plugin.defineWindow((ctx) => {
    const Http = ctx.GetService("Http");
    const System = ctx.GetService("System");
    const Console = ctx.GetService("Console");
    const Composer = ctx.GetService("Composer");
    const Store = ctx.GetService("Store");
    const Server = ctx.GetService("Server");
    let Models = null;
    try {
        Models = ctx.GetService("Models");
    } catch (_) {}
    let Dialog = null;
    try {
        Dialog = ctx.GetService("Dialog");
    } catch (_) {}

    const options = ctx.options || {};

    // DeepSeek options.
    const apiKey = typeof options.apiKey === "string" ? options.apiKey.trim() : "";
    const endpoint =
        typeof options.endpoint === "string" && options.endpoint.trim()
            ? options.endpoint.trim()
            : "https://api.deepseek.com/user/balance";
    const refreshSeconds = Math.max(15, Number(options.refreshSeconds) || 60);

    // Deploy options.
    const deployOrgId = String(options.deployOrgId || "1908718304").trim();
    const deployEndpoint =
        typeof options.deployEndpoint === "string" && options.deployEndpoint.trim()
            ? options.deployEndpoint.trim()
            : `https://ajax-portal.deploy.com/api/organization/${encodeURIComponent(deployOrgId)}/balance`;
    const deploySeed = typeof options.deployCookie === "string" ? options.deployCookie.trim() : "";
    const deployRefreshSeconds = Math.max(
        15,
        Number(options.deployRefreshSeconds) || refreshSeconds
    );
    const opencodeRefreshSeconds = Math.max(
        15,
        Number(options.opencodeRefreshSeconds) || refreshSeconds
    );

    // OpenRouter options.
    const openrouterApiKey =
        typeof options.openrouterApiKey === "string" ? options.openrouterApiKey.trim() : "";
    const openrouterEndpoint =
        typeof options.openrouterEndpoint === "string" && options.openrouterEndpoint.trim()
            ? options.openrouterEndpoint.trim()
            : "https://openrouter.ai/api/v1/credits";
    const openrouterKeyEndpoint =
        typeof options.openrouterKeyEndpoint === "string" && options.openrouterKeyEndpoint.trim()
            ? options.openrouterKeyEndpoint.trim()
            : "https://openrouter.ai/api/v1/key";
    const openrouterRefreshSeconds = Math.max(
        15,
        Number(options.openrouterRefreshSeconds) || refreshSeconds
    );

    // Agnes AI options.
    const agnesTokenRaw = typeof options.agnesToken === "string" ? options.agnesToken.trim() : "";
    const agnesToken = agnesTokenRaw.replace(/^Bearer\s+/i, "").trim();
    const agnesEndpoint =
        typeof options.agnesEndpoint === "string" && options.agnesEndpoint.trim()
            ? options.agnesEndpoint.trim()
            : "https://platform-backend.agnes-ai.com/api/user/balance";
    const agnesRefreshSeconds = Math.max(
        15,
        Number(options.agnesRefreshSeconds) || refreshSeconds
    );

    // Google Gemini options (no balance/quota endpoint is available with an API key,
    // but the models endpoint verifies that the key and region are usable).
    const googleApiKey = typeof options.googleApiKey === "string" ? options.googleApiKey.trim() : "";
    const googleEndpoint =
        typeof options.googleEndpoint === "string" && options.googleEndpoint.trim()
            ? options.googleEndpoint.trim()
            : "https://generativelanguage.googleapis.com/v1beta/models";
    const googleRefreshSeconds = Math.max(
        15,
        Number(options.googleRefreshSeconds) || refreshSeconds
    );

    // Groq options.
    const groqApiKey = typeof options.groqApiKey === "string" ? options.groqApiKey.trim() : "";
    const groqEndpoint =
        typeof options.groqEndpoint === "string" && options.groqEndpoint.trim()
            ? options.groqEndpoint.trim()
            : "https://api.groq.com/openai/v1/models";
    const groqRefreshSeconds = Math.max(15, Number(options.groqRefreshSeconds) || refreshSeconds);

    // GitHub Copilot options.
    const githubCopilotTokenRaw =
        typeof options.githubCopilotToken === "string" ? options.githubCopilotToken.trim() : "";
    const githubCopilotToken = githubCopilotTokenRaw.replace(/^Bearer\s+/i, "").trim();
    const githubCopilotEndpoint =
        typeof options.githubCopilotEndpoint === "string" && options.githubCopilotEndpoint.trim()
            ? options.githubCopilotEndpoint.trim()
            : "https://api.github.com/copilot_internal/user";
    const githubCopilotRefreshSeconds = Math.max(
        15,
        Number(options.githubCopilotRefreshSeconds) || refreshSeconds
    );

    // SandBase options.
    const sandbaseApiKey =
        typeof options.sandbaseApiKey === "string" ? options.sandbaseApiKey.trim() : "";
    const sandbaseEndpoint =
        typeof options.sandbaseEndpoint === "string" && options.sandbaseEndpoint.trim()
            ? options.sandbaseEndpoint.trim()
            : "https://api.sandbase.ai/v1/account/balance";
    const sandbaseRefreshSeconds = Math.max(
        15,
        Number(options.sandbaseRefreshSeconds) || refreshSeconds
    );
    const sandbaseFreeDailyLimit = Math.max(
        0,
        options.sandbaseFreeDailyLimit != null && Number.isFinite(Number(options.sandbaseFreeDailyLimit))
            ? Number(options.sandbaseFreeDailyLimit)
            : 200
    );
    const sandbaseFreeDataDailyLimit = 100;

    // Optional keys for free-only providers (without them OpenCode requests fail auth).
    const zaiApiKey = typeof options.zaiApiKey === "string" ? options.zaiApiKey.trim() : "";
    const orcarouterApiKey =
        typeof options.orcarouterApiKey === "string" ? options.orcarouterApiKey.trim() : "";
    const cheapllmApiKey =
        typeof options.cheapllmApiKey === "string" ? options.cheapllmApiKey.trim() : "";

    // The Deploy portal rotates its session cookie on every response. The Store keeps
    // the freshest cookie across app restarts; a changed options.deployCookie wins.
    const storedCookie = Store.Value("deployCookie", "");
    const storedSeed = Store.Value("deployCookieSeed", "");
    if (deploySeed && String(storedSeed.Get() || "") !== deploySeed) {
        storedSeed.Set(deploySeed);
        storedCookie.Set(parseCookieValue(deploySeed));
    }

    function deployCookieNow() {
        const stored = String(storedCookie.Get() || "").trim();
        return stored || parseCookieValue(deploySeed);
    }

    const changed = ctx.CreateSignal();
    let stopped = false;
    let lastFetchAt = 0;
    let lastActive = null;

    let dsState = {
        status: apiKey ? "loading" : "no-key",
        infos: [],
        updatedAt: 0,
        error: "",
    };
    let depState = {
        status: deployCookieNow() ? "loading" : "no-key",
        balance: "",
        updatedAt: 0,
        error: "",
    };
    let ocState = {
        status: "loading",
        go: null,
        budgets: [],
        workspace: null,
        updatedAt: 0,
        error: "",
    };
    let orState = {
        status: openrouterApiKey ? "loading" : "no-key",
        totalCredits: null,
        totalUsage: null,
        balance: null,
        freeDaily: null,
        keyError: "",
        updatedAt: 0,
        error: "",
    };
    let agState = {
        status: agnesToken ? "loading" : "no-key",
        balance: null,
        topup: null,
        bonus: null,
        currency: "USD",
        updatedAt: 0,
        error: "",
    };
    let gmState = {
        status: googleApiKey ? "loading" : "no-key",
        models: 0,
        updatedAt: 0,
        error: "",
    };
    let grState = {
        status: groqApiKey ? "loading" : "no-key",
        requests: null,
        tokens: null,
        resetRequestsAt: 0,
        resetTokensAt: 0,
        updatedAt: 0,
        error: "",
    };
    let cpState = {
        status: githubCopilotToken ? "loading" : "no-key",
        plan: "",
        sku: "",
        quotas: [],
        resetAt: 0,
        accessOk: true,
        accessError: "",
        updatedAt: 0,
        error: "",
    };
    let sbState = {
        status: sandbaseApiKey ? "loading" : "no-key",
        balance: null,
        bonus: null,
        cash: null,
        creditLimit: null,
        updatedAt: 0,
        error: "",
    };

    function currentModel() {
        try {
            return Composer.Model();
        } catch (_) {
            return null;
        }
    }

    function activeNow() {
        return activeProvider(currentModel());
    }

    function setDsState(next) {
        dsState = next;
        changed.Fire();
        updateBadges();
    }

    function setDepState(next) {
        depState = next;
        changed.Fire();
        updateBadges();
    }

    function setOcState(next) {
        ocState = next;
        changed.Fire();
        updateBadges();
    }

    function setOrState(next) {
        orState = next;
        changed.Fire();
        updateBadges();
    }

    function setAgState(next) {
        agState = next;
        changed.Fire();
        updateBadges();
    }

    function setGmState(next) {
        gmState = next;
        changed.Fire();
        updateBadges();
    }

    function setGrState(next) {
        grState = next;
        changed.Fire();
        updateBadges();
    }

    function setCpState(next) {
        cpState = next;
        changed.Fire();
        updateBadges();
    }

    function setSbState(next) {
        sbState = next;
        changed.Fire();
        updateBadges();
    }

    async function fetchDeepSeek() {
        if (!apiKey) return;
        try {
            const res = await Http.FetchAsync({
                url: endpoint,
                method: "GET",
                headers: {
                    Authorization: "Bearer " + apiKey,
                    Accept: "application/json",
                },
                timeout: 15,
            });
            if (stopped) return;

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setDsState({
                    status: "error",
                    infos: dsState.infos,
                    updatedAt: dsState.updatedAt,
                    error: reason,
                });
                return;
            }

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.length > 0) {
                data = JSON.parse(res.text);
            }

            const infos = Array.isArray(data && data.balance_infos)
                ? data.balance_infos
                      .map((item) => ({
                          currency: String(item.currency || ""),
                          total: String(item.total_balance ?? "0"),
                          granted: String(item.granted_balance ?? "0"),
                          toppedUp: String(item.topped_up_balance ?? "0"),
                      }))
                      .sort(
                          (a, b) =>
                              (CURRENCY_ORDER[a.currency] ?? 99) -
                              (CURRENCY_ORDER[b.currency] ?? 99)
                      )
                : [];

            setDsState({
                status: data && data.is_available === false ? "unavailable" : "ready",
                infos,
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance:", reason);
            setDsState({
                status: "error",
                infos: dsState.infos,
                updatedAt: dsState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchDeploy() {
        const cookie = deployCookieNow();
        if (!cookie) return;
        try {
            const res = await Http.FetchAsync({
                url: deployEndpoint,
                method: "GET",
                headers: {
                    Cookie: `${DEPLOY_COOKIE_NAME}=${cookie}`,
                    Accept: "application/json",
                },
                timeout: 15,
            });
            if (stopped) return;

            // Keep the rotated session cookie for the next request and restart.
            if (res.headers) {
                const setCookie = res.headers["set-cookie"] || res.headers["Set-Cookie"];
                const fresh = extractSetCookie(setCookie);
                if (fresh && fresh !== cookie) {
                    try {
                        storedCookie.Set(fresh);
                    } catch (_) {}
                }
            }

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setDepState({
                    status: "error",
                    balance: depState.balance,
                    updatedAt: depState.updatedAt,
                    error: reason,
                });
                return;
            }

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.length > 0) {
                data = JSON.parse(res.text);
            }

            const payload = data && data.data ? data.data : null;
            const billing = payload && payload.billing_info ? payload.billing_info : null;
            const rawBalance =
                billing && billing.balance != null
                    ? billing.balance
                    : payload && payload.balance != null
                    ? payload.balance
                    : data && data.balance != null
                    ? data.balance
                    : null;

            if (rawBalance == null || String(rawBalance).trim() === "") {
                setDepState({
                    status: "error",
                    balance: depState.balance,
                    updatedAt: depState.updatedAt,
                    error: "no balance in response",
                });
                return;
            }

            setDepState({
                status: "ready",
                balance: String(rawBalance),
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: deploy:", reason);
            setDepState({
                status: "error",
                balance: depState.balance,
                updatedAt: depState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchOpenRouter() {
        if (!openrouterApiKey) return;
        const headers = {
            Authorization: "Bearer " + openrouterApiKey,
            Accept: "application/json",
        };
        try {
            const [res, keyRes] = await Promise.all([
                Http.FetchAsync({ url: openrouterEndpoint, method: "GET", headers, timeout: 15 }),
                Http.FetchAsync({ url: openrouterKeyEndpoint, method: "GET", headers, timeout: 15 }),
            ]);
            if (stopped) return;

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setOrState({
                    status: "error",
                    totalCredits: orState.totalCredits,
                    totalUsage: orState.totalUsage,
                    balance: orState.balance,
                    freeDaily: orState.freeDaily,
                    keyError: orState.keyError,
                    updatedAt: orState.updatedAt,
                    error: reason,
                });
                return;
            }

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.length > 0) {
                data = JSON.parse(res.text);
            }

            const payload = data && data.data && typeof data.data === "object" ? data.data : null;
            const totalCredits = payload ? Number(payload.total_credits) : NaN;
            const totalUsage = payload ? Number(payload.total_usage) : NaN;

            if (!payload || !Number.isFinite(totalCredits) || !Number.isFinite(totalUsage)) {
                setOrState({
                    status: "error",
                    totalCredits: orState.totalCredits,
                    totalUsage: orState.totalUsage,
                    balance: orState.balance,
                    freeDaily: orState.freeDaily,
                    keyError: orState.keyError,
                    updatedAt: orState.updatedAt,
                    error: "no total_credits/total_usage in response",
                });
                return;
            }

            let freeDaily = null;
            let keyError = "";
            if (keyRes && keyRes.ok) {
                let keyData = keyRes.json;
                if (!keyData && typeof keyRes.text === "string" && keyRes.text.length > 0) {
                    try {
                        keyData = JSON.parse(keyRes.text);
                    } catch (_) {}
                }
                const kp =
                    keyData && keyData.data && typeof keyData.data === "object"
                        ? keyData.data
                        : null;
                const f =
                    kp && kp.free_model_daily_requests && typeof kp.free_model_daily_requests === "object"
                        ? kp.free_model_daily_requests
                        : null;
                if (f) {
                    const used = Number(f.used);
                    const limit = Number(f.limit);
                    const remaining = Number(f.remaining);
                    if (Number.isFinite(used) && Number.isFinite(limit) && Number.isFinite(remaining)) {
                        freeDaily = { used, limit, remaining };
                    }
                }
            } else if (keyRes) {
                keyError = keyRes.error ? String(keyRes.error) : `HTTP ${keyRes.status}`;
            }

            setOrState({
                status: "ready",
                totalCredits,
                totalUsage,
                balance: totalCredits - totalUsage,
                freeDaily,
                keyError,
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: openrouter:", reason);
            setOrState({
                status: "error",
                totalCredits: orState.totalCredits,
                totalUsage: orState.totalUsage,
                balance: orState.balance,
                freeDaily: orState.freeDaily,
                keyError: orState.keyError,
                updatedAt: orState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchAgnes() {
        if (!agnesToken) return;
        try {
            const res = await Http.FetchAsync({
                url: agnesEndpoint,
                method: "GET",
                headers: {
                    Authorization: "Bearer " + agnesToken,
                    Accept: "application/json",
                },
                timeout: 15,
            });
            if (stopped) return;

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setAgState({
                    status: "error",
                    balance: agState.balance,
                    topup: agState.topup,
                    bonus: agState.bonus,
                    currency: agState.currency,
                    updatedAt: agState.updatedAt,
                    error: reason,
                });
                return;
            }

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.length > 0) {
                data = JSON.parse(res.text);
            }

            const payload =
                data && data.data && typeof data.data === "object" ? data.data : null;
            const toUnits = (value) => {
                const n = Number(value);
                return Number.isFinite(n) ? n / 100 : null;
            };
            const rawTotal =
                payload && payload.total_minor != null
                    ? payload.total_minor
                    : payload && payload.available_total_minor != null
                    ? payload.available_total_minor
                    : null;
            const balance = rawTotal != null ? toUnits(rawTotal) : null;

            if (!payload || balance == null) {
                setAgState({
                    status: "error",
                    balance: agState.balance,
                    topup: agState.topup,
                    bonus: agState.bonus,
                    currency: agState.currency,
                    updatedAt: agState.updatedAt,
                    error: "no total_minor in response",
                });
                return;
            }

            setAgState({
                status: "ready",
                balance,
                topup: toUnits(payload.topup_balance_minor),
                bonus: toUnits(payload.bonus_balance_minor),
                currency: String(payload.currency || "USD").toUpperCase(),
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: agnes:", reason);
            setAgState({
                status: "error",
                balance: agState.balance,
                topup: agState.topup,
                bonus: agState.bonus,
                currency: agState.currency,
                updatedAt: agState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchGemini() {
        if (!googleApiKey) return;
        try {
            const res = await Http.FetchAsync({
                url: googleEndpoint,
                method: "GET",
                headers: {
                    "x-goog-api-key": googleApiKey,
                    Accept: "application/json",
                },
                timeout: 15,
            });
            if (stopped) return;

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.length > 0) {
                try {
                    data = JSON.parse(res.text);
                } catch (_) {}
            }

            if (!res.ok) {
                let reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                if (data && data.error && data.error.message) {
                    reason += `: ${data.error.message}`;
                }
                setGmState({
                    status: "error",
                    models: gmState.models,
                    updatedAt: gmState.updatedAt,
                    error: reason,
                });
                return;
            }

            const models = data && Array.isArray(data.models) ? data.models.length : 0;
            setGmState({
                status: "ready",
                models,
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: gemini:", reason);
            setGmState({
                status: "error",
                models: gmState.models,
                updatedAt: gmState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchGroq() {
        if (!groqApiKey) return;
        try {
            const res = await Http.FetchAsync({
                url: groqEndpoint,
                method: "GET",
                headers: {
                    Authorization: "Bearer " + groqApiKey,
                    Accept: "application/json",
                },
                timeout: 15,
            });
            if (stopped) return;

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setGrState({
                    status: "error",
                    requests: grState.requests,
                    tokens: grState.tokens,
                    resetRequestsAt: grState.resetRequestsAt,
                    resetTokensAt: grState.resetTokensAt,
                    updatedAt: grState.updatedAt,
                    error: reason,
                });
                return;
            }

            const now = System.Now();
            const parse = (kind) => {
                const limit = toFiniteNumber(
                    headerValue(res.headers, `x-ratelimit-limit-${kind}`)
                );
                const remaining = toFiniteNumber(
                    headerValue(res.headers, `x-ratelimit-remaining-${kind}`)
                );
                const resetMs = parseDurationMs(
                    headerValue(res.headers, `x-ratelimit-reset-${kind}`)
                );
                if (limit == null && remaining == null && resetMs == null) return null;
                return {
                    limit,
                    remaining,
                    resetAt: resetMs != null ? now + resetMs : 0,
                };
            };
            const requests = parse("requests");
            const tokens = parse("tokens");
            setGrState({
                status: "ready",
                requests,
                tokens,
                resetRequestsAt: requests && requests.resetAt ? requests.resetAt : 0,
                resetTokensAt: tokens && tokens.resetAt ? tokens.resetAt : 0,
                updatedAt: now,
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: groq:", reason);
            setGrState({
                status: "error",
                requests: grState.requests,
                tokens: grState.tokens,
                resetRequestsAt: grState.resetRequestsAt,
                resetTokensAt: grState.resetTokensAt,
                updatedAt: grState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchCopilot() {
        if (!githubCopilotToken) return;
        const headers = {
            Authorization: "Bearer " + githubCopilotToken,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2025-04-01",
            "User-Agent": "opencode-balance",
            "Editor-Version": "vscode/1.99.0",
        };
        try {
            const res = await Http.FetchAsync({
                url: githubCopilotEndpoint,
                method: "GET",
                headers,
                timeout: 15,
            });
            if (stopped) return;

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setCpState({
                    status: "error",
                    plan: cpState.plan,
                    sku: cpState.sku,
                    quotas: cpState.quotas,
                    resetAt: cpState.resetAt,
                    accessOk: cpState.accessOk,
                    accessError: cpState.accessError,
                    updatedAt: cpState.updatedAt,
                    error: reason,
                });
                return;
            }

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.length > 0) {
                data = JSON.parse(res.text);
            }
            if (!data || typeof data !== "object") {
                setCpState({
                    status: "error",
                    plan: cpState.plan,
                    sku: cpState.sku,
                    quotas: cpState.quotas,
                    resetAt: cpState.resetAt,
                    accessOk: cpState.accessOk,
                    accessError: cpState.accessError,
                    updatedAt: cpState.updatedAt,
                    error: "empty GitHub Copilot response",
                });
                return;
            }

            const quotas = [];
            if (data.quota_snapshots && typeof data.quota_snapshots === "object") {
                for (const id of Object.keys(data.quota_snapshots)) {
                    const raw = data.quota_snapshots[id];
                    if (!raw || typeof raw !== "object") continue;
                    const limit = toFiniteNumber(
                        raw.entitlement != null ? raw.entitlement : raw.quota_remaining
                    );
                    const remaining = toFiniteNumber(
                        raw.remaining != null ? raw.remaining : raw.quota_remaining
                    );
                    quotas.push({
                        id,
                        limit,
                        remaining,
                        unlimited: raw.unlimited === true,
                        hasQuota: raw.has_quota !== false,
                        percent: toFiniteNumber(raw.percent_remaining),
                    });
                }
            }

            const resetRaw = data.quota_reset_date_utc || data.quota_reset_date;
            let resetAt = 0;
            if (resetRaw) {
                const parsed = Date.parse(String(resetRaw));
                if (Number.isFinite(parsed)) resetAt = parsed;
            }

            // Quotas can be present even when the Copilot API refuses model calls
            // (for example HTTP 403 "forbidden: access denied").
            let accessOk = true;
            let accessError = "";
            const apiBase =
                data.endpoints && typeof data.endpoints.api === "string" && data.endpoints.api.trim()
                    ? data.endpoints.api.trim().replace(/\/+$/, "")
                    : "https://api.individual.githubcopilot.com";
            try {
                const mres = await Http.FetchAsync({
                    url: apiBase + "/models",
                    method: "GET",
                    headers,
                    timeout: 15,
                });
                if (stopped) return;
                if (!mres || !mres.ok) {
                    accessOk = false;
                    let reason = mres && mres.error ? String(mres.error) : `HTTP ${mres ? mres.status : 0}`;
                    const body = mres && typeof mres.text === "string" ? mres.text.trim() : "";
                    if (body && body.length <= 200) reason += `: ${body}`;
                    accessError = reason;
                }
            } catch (err) {
                accessOk = false;
                accessError = err && err.message ? String(err.message) : "request failed";
            }

            setCpState({
                status: "ready",
                plan: data.copilot_plan ? String(data.copilot_plan) : "",
                sku: data.access_type_sku ? String(data.access_type_sku) : "",
                quotas,
                resetAt,
                accessOk,
                accessError,
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: copilot:", reason);
            setCpState({
                status: "error",
                plan: cpState.plan,
                sku: cpState.sku,
                quotas: cpState.quotas,
                resetAt: cpState.resetAt,
                accessOk: cpState.accessOk,
                accessError: cpState.accessError,
                updatedAt: cpState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchSandbase() {
        if (!sandbaseApiKey) return;
        try {
            const res = await Http.FetchAsync({
                url: sandbaseEndpoint,
                method: "GET",
                headers: {
                    Authorization: "Bearer " + sandbaseApiKey,
                    Accept: "application/json",
                },
                timeout: 15,
            });
            if (stopped) return;

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setSbState({
                    status: "error",
                    balance: sbState.balance,
                    bonus: sbState.bonus,
                    cash: sbState.cash,
                    creditLimit: sbState.creditLimit,
                    updatedAt: sbState.updatedAt,
                    error: reason,
                });
                return;
            }

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.length > 0) {
                data = JSON.parse(res.text);
            }
            const balance = data && typeof data === "object" ? toFiniteNumber(data.balance) : null;
            if (!data || balance == null) {
                setSbState({
                    status: "error",
                    balance: sbState.balance,
                    bonus: sbState.bonus,
                    cash: sbState.cash,
                    creditLimit: sbState.creditLimit,
                    updatedAt: sbState.updatedAt,
                    error: "no balance in response",
                });
                return;
            }

            setSbState({
                status: "ready",
                balance,
                bonus: toFiniteNumber(data.bonus_balance),
                cash: toFiniteNumber(data.cash_balance),
                creditLimit: toFiniteNumber(data.credit_limit),
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: sandbase:", reason);
            setSbState({
                status: "error",
                balance: sbState.balance,
                bonus: sbState.bonus,
                cash: sbState.cash,
                creditLimit: sbState.creditLimit,
                updatedAt: sbState.updatedAt,
                error: reason,
            });
        }
    }

    async function fetchOpenCode() {
        try {
            if (!Server || typeof Server.RequestAsync !== "function" || !Server.IsLive()) {
                setOcState({
                    status: "error",
                    go: ocState.go,
                    budgets: ocState.budgets,
                    workspace: ocState.workspace,
                    updatedAt: ocState.updatedAt,
                    error: "OpenCode server unavailable",
                });
                return;
            }

            let directory = "";
            try {
                directory = Composer.Directory() || "";
            } catch (_) {}

            const encode =
                typeof Server.EncodeUri === "function"
                    ? Server.EncodeUri(directory)
                    : encodeURIComponent(directory);
            const path = `/api/experimental/usage/limits?location%5Bdirectory%5D=${encode}`;
            const res = await Server.RequestAsync("GET", path, null, { timeout: 15 });
            if (stopped) return;

            if (!res || !res.ok) {
                const reason = res && res.error ? String(res.error) : `HTTP ${res && res.status}`;
                setOcState({
                    status: "error",
                    go: ocState.go,
                    budgets: ocState.budgets,
                    workspace: ocState.workspace,
                    updatedAt: ocState.updatedAt,
                    error: reason,
                });
                return;
            }

            let data = res.json;
            if (!data && typeof res.text === "string" && res.text.trim().length > 0) {
                data = JSON.parse(res.text);
            }
            if (data === null || data === undefined) {
                setOcState({
                    status: "signed-out",
                    go: null,
                    budgets: [],
                    workspace: null,
                    updatedAt: System.Now(),
                    error: "",
                });
                return;
            }

            const payload =
                data && typeof data === "object" && data.workspace == null && data.data && typeof data.data === "object"
                    ? data.data
                    : data;

            if (!payload || typeof payload !== "object") {
                setOcState({
                    status: "signed-out",
                    go: null,
                    budgets: [],
                    workspace: null,
                    updatedAt: System.Now(),
                    error: "",
                });
                return;
            }

            const rawGo = payload.go && typeof payload.go === "object" ? payload.go : null;
            let go = null;
            if (rawGo) {
                const rolling = parseMeter(rawGo.rolling);
                const weekly = parseMeter(rawGo.weekly);
                const monthly = parseMeter(rawGo.monthly);
                if (rolling && weekly && monthly) go = { rolling, weekly, monthly };
            }

            const budgets = [];
            if (Array.isArray(payload.budgets)) {
                for (const b of payload.budgets) {
                    if (
                        b &&
                        typeof b === "object" &&
                        typeof b.limit === "number" &&
                        typeof b.spent === "number" &&
                        typeof b.resetsAt === "number"
                    ) {
                        budgets.push({
                            limit: b.limit,
                            spent: b.spent,
                            resetsAt: Math.floor(b.resetsAt),
                        });
                    }
                }
            }

            const w = payload.workspace && typeof payload.workspace === "object" ? payload.workspace : null;
            const workspace = w
                ? {
                      name: typeof w.name === "string" ? w.name : "",
                      usageUrl: typeof w.usageURL === "string" ? w.usageURL : "",
                  }
                : null;

            setOcState({
                status: "ready",
                go,
                budgets,
                workspace,
                updatedAt: System.Now(),
                error: "",
            });
        } catch (err) {
            if (stopped) return;
            const reason = err && err.message ? String(err.message) : "request failed";
            Console.Warn("opencode-balance: opencode:", reason);
            setOcState({
                status: "error",
                go: ocState.go,
                budgets: ocState.budgets,
                workspace: ocState.workspace,
                updatedAt: ocState.updatedAt,
                error: reason,
            });
        }
    }

    function formatAmount(info) {
        const num = Number(info.total);
        const text = Number.isFinite(num) ? num.toFixed(2) : info.total;
        const symbol = CURRENCY_SYMBOL[info.currency];
        return symbol ? `${symbol}${text}` : `${text} ${info.currency}`.trim();
    }

    function detailLine(info) {
        const symbol = CURRENCY_SYMBOL[info.currency] || "";
        const amount = (value) => {
            const num = Number(value);
            return Number.isFinite(num) ? num.toFixed(2) : String(value);
        };
        const currency = info.currency || "?";
        return `${symbol}${amount(info.total)} ${currency}  (topped up: ${symbol}${amount(info.toppedUp)}, bonus: ${symbol}${amount(info.granted)})`;
    }

    function deepSeekParts() {
        if (dsState.status === "no-key") {
            return {
                text: "no API key",
                color: "text-weaker",
                help: "Add options.apiKey to opencode.json for the opencode-balance plugin",
            };
        }
        if (dsState.infos.length > 0) {
            let help = dsState.infos.map(detailLine).join("\n");
            if (dsState.updatedAt > 0) {
                help += `\nUpdated: ${timeLabel(dsState.updatedAt)}`;
            }
            if (dsState.status === "error") {
                help += `\nRefresh error: ${dsState.error}`;
            }
            const color =
                dsState.status === "unavailable" || dsState.status === "error"
                    ? "status-warning"
                    : "text-base";
            return { text: dsState.infos.map(formatAmount).join(" · "), color, help };
        }
        if (dsState.status === "loading") {
            return { text: "…", color: "text-base", help: "Loading DeepSeek balance" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: dsState.error ? `Error: ${dsState.error}` : "Balance unavailable",
        };
    }

    function deployParts() {
        if (depState.status === "no-key") {
            return {
                text: "no cookie",
                color: "text-weaker",
                help: "Add options.deployCookie to opencode.json for the opencode-balance plugin",
            };
        }
        if (depState.balance !== "") {
            let help = `Deploy balance (credits): ${formatMoney(depState.balance, "USD")}`;
            if (depState.updatedAt > 0) {
                help += `\nUpdated: ${timeLabel(depState.updatedAt)}`;
            }
            if (depState.status === "error") {
                help += `\nRefresh error: ${depState.error}`;
            }
            const negative = Number(depState.balance) < 0;
            const color =
                depState.status === "error" || negative ? "status-warning" : "text-base";
            return { text: formatMoney(depState.balance, "USD"), color, help };
        }
        if (depState.status === "loading") {
            return { text: "…", color: "text-base", help: "Loading Deploy balance" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: depState.error ? `Error: ${depState.error}` : "Balance unavailable",
        };
    }

    function openRouterParts() {
        if (orState.status === "no-key") {
            return {
                text: "no API key",
                color: "text-weaker",
                help: "Add options.openrouterApiKey to opencode.json for the opencode-balance plugin",
            };
        }
        if (orState.balance != null) {
            const now = System.Now();
            const resetAt = nextUtcMidnight(now);
            const free = orState.freeDaily;
            const parts = [formatMoney(orState.balance, "USD")];
            let help = `OpenRouter balance: ${formatMoney(orState.balance, "USD")}`;
            help += `\nCredits: ${formatMoney(orState.totalCredits, "USD")}`;
            help += `\nUsed: ${formatMoney(orState.totalUsage, "USD")}`;
            if (free) {
                parts.push(`free ${free.remaining}/${free.limit}`);
                parts.push(`reset ${formatUntil(resetAt, now)} (${utcDateTimeLabel(resetAt)})`);
                help += `\nFree models: ${free.remaining} of ${free.limit} remaining (${free.used} used)`;
                help += `\nFree limit reset: ${utcDateTimeLabel(resetAt)} (in ${formatUntil(resetAt, now)})`;
            } else if (orState.keyError) {
                help += `\nFree limit error: ${orState.keyError}`;
            }
            if (orState.updatedAt > 0) {
                help += `\nUpdated: ${timeLabel(orState.updatedAt)}`;
            }
            if (orState.status === "error") {
                help += `\nRefresh error: ${orState.error}`;
            }
            const negative = Number(orState.balance) < 0;
            const limited = free && free.remaining <= 0;
            const color =
                orState.status === "error" || negative || limited ? "status-warning" : "text-base";
            return { text: parts.join(" · "), color, help };
        }
        if (orState.status === "loading") {
            return { text: "…", color: "text-base", help: "Loading OpenRouter balance" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: orState.error ? `Error: ${orState.error}` : "Balance unavailable",
        };
    }

    function agnesParts() {
        if (agState.status === "no-key") {
            return {
                text: "no token",
                color: "text-weaker",
                help: "Add options.agnesToken to opencode.json for the opencode-balance plugin",
            };
        }
        if (agState.balance != null) {
            let help = `Agnes AI balance: ${formatMoney(agState.balance, agState.currency)}`;
            if (agState.topup != null) {
                help += `\nTop-up: ${formatMoney(agState.topup, agState.currency)}`;
            }
            if (agState.bonus != null) {
                help += `\nBonuses: ${formatMoney(agState.bonus, agState.currency)}`;
            }
            help += "\nAgnes free models do not consume the balance; the separate limit is not exposed by the API";
            if (agState.updatedAt > 0) {
                help += `\nUpdated: ${timeLabel(agState.updatedAt)}`;
            }
            if (agState.status === "error") {
                help += `\nRefresh error: ${agState.error}`;
            }
            const negative = Number(agState.balance) < 0;
            const color =
                agState.status === "error" || negative ? "status-warning" : "text-base";
            return {
                text: `${formatMoney(agState.balance, agState.currency)} · free models`,
                color,
                help,
            };
        }
        if (agState.status === "loading") {
            return { text: "…", color: "text-base", help: "Loading Agnes AI balance" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: agState.error ? `Error: ${agState.error}` : "Balance unavailable",
        };
    }

    function geminiParts() {
        if (gmState.status === "no-key") {
            return {
                text: "no API key",
                color: "text-weaker",
                help: "Add options.googleApiKey to opencode.json for the opencode-balance plugin",
            };
        }
        if (gmState.status === "error") {
            let help = `Gemini API unavailable: ${gmState.error}`;
            help += "\nSee free limits and usage in AI Studio: https://aistudio.google.com/rate-limit";
            if (gmState.updatedAt > 0) help += `\nUpdated: ${timeLabel(gmState.updatedAt)}`;
            return { text: "—", color: "status-danger", help };
        }
        if (gmState.status === "loading") {
            return { text: "…", color: "text-base", help: "Checking Gemini API access" };
        }
        let help = "Gemini API: key is active; balance and actual tier are not exposed via API key";
        if (gmState.models > 0) help += `\nModels available: ${gmState.models}`;
        help += "\nSee free limits and usage in AI Studio: https://aistudio.google.com/rate-limit";
        help += "\nDaily quotas reset at 00:00 PT (America/Los_Angeles)";
        help += "\nIf billing is enabled for the project, paid rates apply";
        if (gmState.updatedAt > 0) help += `\nUpdated: ${timeLabel(gmState.updatedAt)}`;
        return { text: "free tier · reset 00:00 PT", color: "text-base", help };
    }

    function groqParts() {
        if (grState.status === "no-key") {
            return {
                text: "no API key",
                color: "text-weaker",
                help: "Add options.groqApiKey to opencode.json for the opencode-balance plugin",
            };
        }
        const req = grState.requests;
        const tok = grState.tokens;
        if (req || tok) {
            const now = System.Now();
            const parts = [];
            let help = "Groq API (key limits)";
            if (req && req.limit != null && req.remaining != null) {
                parts.push(`free ${req.remaining}/${req.limit}`);
                help += `\nRequests: ${req.remaining} of ${req.limit} remaining`;
                if (req.resetAt > 0) {
                    help += ` · reset ${dateTimeLabel(req.resetAt)} (in ${formatUntil(req.resetAt, now)})`;
                }
            }
            if (tok && tok.limit != null && tok.remaining != null) {
                help += `\nTokens: ${tok.remaining} of ${tok.limit} remaining`;
                if (tok.resetAt > 0) {
                    help += ` · reset ${dateTimeLabel(tok.resetAt)} (in ${formatUntil(tok.resetAt, now)})`;
                }
            }
            const resetAt =
                req && req.resetAt > 0 ? req.resetAt : tok && tok.resetAt > 0 ? tok.resetAt : 0;
            if (resetAt > 0) {
                parts.push(`reset ${formatUntil(resetAt, now)} (${dateTimeLabel(resetAt)})`);
            }
            if (parts.length === 0) parts.push("free tier");
            if (grState.updatedAt > 0) help += `\nUpdated: ${timeLabel(grState.updatedAt)}`;
            if (grState.status === "error") help += `\nRefresh error: ${grState.error}`;
            const limited =
                (req && req.limit != null && req.remaining != null && req.remaining <= 0) ||
                (tok && tok.limit != null && tok.remaining != null && tok.remaining <= 0);
            const color = grState.status === "error" || limited ? "status-warning" : "text-base";
            return { text: parts.join(" · "), color, help };
        }
        if (grState.status === "ready") {
            return {
                text: "free tier",
                color: "text-base",
                help: "Groq API: key is active, but rate-limit headers were not returned",
            };
        }
        if (grState.status === "loading") {
            return { text: "…", color: "text-base", help: "Loading Groq limits" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: grState.error ? `Error: ${grState.error}` : "Groq limits unavailable",
        };
    }

    function copilotParts() {
        if (cpState.status === "no-key") {
            return {
                text: "no token",
                color: "text-weaker",
                help: "Add options.githubCopilotToken to opencode.json for the opencode-balance plugin",
            };
        }
        if (cpState.quotas.length > 0) {
            const now = System.Now();
            const shortName = (id) =>
                id === "chat"
                    ? "chat"
                    : id === "completions"
                    ? "comp"
                    : id === "premium_interactions"
                    ? "prem"
                    : id;
            const fullName = (id) =>
                id === "chat"
                    ? "Chat"
                    : id === "completions"
                    ? "Completions"
                    : id === "premium_interactions"
                    ? "Premium"
                    : id;
            const parts = [];
            let help = "GitHub Copilot";
            if (cpState.plan) help += ` (${cpState.plan}${cpState.sku ? ` · ${cpState.sku}` : ""})`;
            let limited = false;
            const accessDenied = cpState.accessOk === false;
            if (accessDenied) {
                help += `\nModel access: ${cpState.accessError || "no access"}`;
            }
            for (const q of cpState.quotas) {
                const hasNumbers = q.limit != null || q.remaining != null;
                if (q.unlimited) {
                    parts.push(`${shortName(q.id)} ∞`);
                    help += `\n${fullName(q.id)}: unlimited`;
                    continue;
                }
                if (!hasNumbers) continue;
                if ((q.limit || 0) <= 0 && (q.remaining || 0) <= 0) continue;
                const rem = q.remaining != null ? q.remaining : "—";
                const lim = q.limit != null ? q.limit : "—";
                parts.push(`${shortName(q.id)} ${rem}/${lim}`);
                const pct = q.percent != null ? ` (${Math.round(q.percent)}%)` : "";
                help += `\n${fullName(q.id)}: ${rem} of ${lim}${pct}`;
                if (q.hasQuota && q.limit != null && q.limit > 0 && q.remaining != null && q.remaining <= 0) {
                    limited = true;
                }
            }
            if (cpState.resetAt > 0) {
                parts.push(
                    `reset ${formatUntil(cpState.resetAt, now)} (${utcDateTimeLabel(cpState.resetAt)})`
                );
                help += `\nQuota reset: ${utcDateTimeLabel(cpState.resetAt)} (in ${formatUntil(cpState.resetAt, now)})`;
            }
            if (parts.length === 0) parts.push("free tier");
            if (cpState.updatedAt > 0) help += `\nUpdated: ${timeLabel(cpState.updatedAt)}`;
            if (cpState.status === "error") help += `\nRefresh error: ${cpState.error}`;
            if (accessDenied) {
                return { text: "no access", color: "status-warning", help };
            }
            const color = cpState.status === "error" || limited ? "status-warning" : "text-base";
            return { text: parts.join(" · "), color, help };
        }
        if (cpState.status === "ready") {
            return {
                text: "free tier",
                color: "text-base",
                help: "GitHub Copilot: no quotas found in API response",
            };
        }
        if (cpState.status === "loading") {
            return { text: "…", color: "text-base", help: "Loading GitHub Copilot quotas" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: cpState.error ? `Error: ${cpState.error}` : "GitHub Copilot quotas unavailable",
        };
    }

    function sandbaseParts() {
        if (sbState.status === "no-key") {
            return {
                text: "no API key",
                color: "text-weaker",
                help: "Add options.sandbaseApiKey to opencode.json for the opencode-balance plugin",
            };
        }
        if (sbState.balance != null) {
            const now = System.Now();
            const resetAt = nextUtcMidnight(now);
            const parts = [formatMoney(sbState.balance, "USD")];
            let help = `SandBase balance: ${formatMoney(sbState.balance, "USD")}`;
            if (sbState.bonus != null) help += `\nBonuses: ${formatMoney(sbState.bonus, "USD")}`;
            if (sbState.cash != null) help += `\nCash: ${formatMoney(sbState.cash, "USD")}`;
            if (sbState.creditLimit != null) {
                help += `\nCredit limit: ${formatMoney(sbState.creditLimit, "USD")}`;
            }
            if (sandbaseFreeDailyLimit > 0) {
                parts.push(`free ${sandbaseFreeDailyLimit}/day`);
                parts.push(`reset ${formatUntil(resetAt, now)} (${utcDateTimeLabel(resetAt)})`);
                help += `\nFree models: up to ${sandbaseFreeDailyLimit} requests/day (Bronze default level; usage counter is not exposed by the API)`;
                help += `\nFree data API: up to ${sandbaseFreeDataDailyLimit} calls/day`;
                help += `\nReset: ${utcDateTimeLabel(resetAt)} (in ${formatUntil(resetAt, now)})`;
            }
            if (sbState.updatedAt > 0) help += `\nUpdated: ${timeLabel(sbState.updatedAt)}`;
            if (sbState.status === "error") help += `\nRefresh error: ${sbState.error}`;
            const negative = Number(sbState.balance) < 0;
            const color = sbState.status === "error" || negative ? "status-warning" : "text-base";
            return { text: parts.join(" · "), color, help };
        }
        if (sbState.status === "loading") {
            return { text: "…", color: "text-base", help: "Loading SandBase balance" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: sbState.error ? `Error: ${sbState.error}` : "SandBase balance unavailable",
        };
    }

    function freeOnlyParts(label, model, optionName, apiKey) {
        if (!apiKey) {
            return {
                text: "no API key",
                color: "text-weaker",
                help: `Add options.${optionName} to opencode.json for the opencode-balance plugin`,
            };
        }
        const providerId = model && model.providerId ? model.providerId : "";
        const modelId = model && model.modelId ? model.modelId : "";
        const free = isFreeModelEntry({
            providerId,
            modelId,
            name: model && model.name,
        });
        if (!free) {
            return {
                text: "no data",
                color: "text-weaker",
                help: `${label}: balance and limits for this provider are not tracked`,
            };
        }
        let help = `${label}: free model`;
        help += "\nProvider balance and limits are not tracked through this API";
        return { text: "free", color: "text-base", help };
    }

    function openCodeParts() {
        const hasData = ocState.go != null || ocState.budgets.length > 0;
        if (!hasData) {
            if (ocState.status === "signed-out") {
                return {
                    text: "signed out",
                    color: "text-weaker",
                    help: "OpenCode Console is not connected (signed out)",
                };
            }
            if (ocState.status === "error") {
                return {
                    text: "—",
                    color: "status-danger",
                    help: ocState.error ? `Error: ${ocState.error}` : "No usage data",
                };
            }
            return { text: "…", color: "text-base", help: "Loading OpenCode limits" };
        }

        const now = System.Now();
        const windows = [];
        if (ocState.go) {
            windows.push({ key: "rolling", title: "5h", m: ocState.go.rolling });
            windows.push({ key: "weekly", title: "wk", m: ocState.go.weekly });
            windows.push({ key: "monthly", title: "mo", m: ocState.go.monthly });
        }

        const parts = windows.map((w) => `${w.title} ${percentLabel(w.m.percent)}`);
        if (ocState.budgets.length > 0) {
            for (const b of ocState.budgets) {
                parts.push(`budget ${formatMoney(b.spent, "USD")}/${formatMoney(b.limit, "USD")}`);
            }
        }

        const limited = windows.filter((w) => w.m.limited);
        let resetAt = null;
        if (limited.length > 0) {
            // When several windows are exhausted, access returns only after the
            // last exhausted window resets (e.g. monthly outlives weekly).
            resetAt = Math.max(...limited.map((w) => w.m.resetsAt));
        } else if (windows.length > 0) {
            resetAt = Math.min(...windows.map((w) => w.m.resetsAt));
        }
        if (resetAt != null) {
            parts.push(`reset ${formatUntil(resetAt, now)} (${dateTimeLabel(resetAt)})`);
        }

        let help = "OpenCode Go";
        if (ocState.workspace && ocState.workspace.name) {
            help += ` · ${ocState.workspace.name}`;
        }
        for (const w of windows) {
            help += `\n${w.title}: ${percentLabel(w.m.percent)}${
                w.m.limited ? " — limit reached" : ""
            } · reset ${dateTimeLabel(w.m.resetsAt)} (in ${formatUntil(w.m.resetsAt, now)})`;
        }
        for (const b of ocState.budgets) {
            help += `\nBudget: ${formatMoney(b.spent, "USD")} of ${formatMoney(b.limit, "USD")} · reset ${dateTimeLabel(b.resetsAt)} (in ${formatUntil(b.resetsAt, now)})`;
        }
        if (ocState.updatedAt > 0) {
            help += `\nUpdated: ${timeLabel(ocState.updatedAt)}`;
        }
        if (ocState.status === "error") {
            help += `\nRefresh error: ${ocState.error}`;
        }

        const color =
            limited.length > 0 || ocState.status === "error" ? "status-warning" : "text-base";
        return { text: parts.join(" · "), color, help };
    }

    function isFreeModelEntry(entry) {
        if (!entry) return false;
        if (entry.free === true) return true;
        if (Models && typeof Models.Get === "function") {
            try {
                const info = Models.Get(entry.providerId, entry.modelId);
                if (info && info.paid === false) return true;
            } catch (_) {}
        }
        const id = String(entry.modelId || "").toLowerCase();
        const name = String(entry.name || "").toLowerCase();
        return id.includes(":free") || name.includes("(free") || name.includes(" free");
    }

    function copilotLimited() {
        return cpState.quotas.some(
            (q) =>
                q.hasQuota &&
                !q.unlimited &&
                q.limit != null &&
                q.limit > 0 &&
                q.remaining != null &&
                q.remaining <= 0
        );
    }

    function groqLimited() {
        const req = grState.requests;
        const tok = grState.tokens;
        return Boolean(
            (req && req.limit != null && req.remaining != null && req.remaining <= 0) ||
                (tok && tok.limit != null && tok.remaining != null && tok.remaining <= 0)
        );
    }

    function modelAvailability(entry) {
        if (!entry) return null;
        const provider = String(entry.providerId || "").toLowerCase();
        const free = isFreeModelEntry(entry);

        if (provider === "deepseek") {
            if (free) return dsState.status === "no-key" ? null : "available";
            if (dsState.status === "ready") return "available";
            if (dsState.status === "unavailable") return "limited";
            if (dsState.status === "error" && dsState.infos.length > 0) return "limited";
            if (dsState.status === "error") return "limited";
            return null;
        }

        if (provider === "deploy") {
            if (depState.balance !== "") {
                const n = Number(depState.balance);
                if (Number.isFinite(n)) return n > 0 ? "available" : "limited";
            }
            if (depState.status === "error") return "limited";
            return null;
        }

        if (provider === "openrouter") {
            if (free) {
                if (orState.freeDaily) return orState.freeDaily.remaining > 0 ? "available" : "limited";
                if (orState.balance != null) return orState.balance > 0 ? "available" : null;
                if (orState.status === "error") return "limited";
                return null;
            }
            if (orState.balance != null) return orState.balance > 0 ? "available" : "limited";
            if (orState.status === "error") return "limited";
            return null;
        }

        if (provider === "agnes") {
            if (free) {
                if (agState.balance != null) return "available";
                if (agState.status === "error") return "limited";
                return null;
            }
            if (agState.balance != null) return agState.balance > 0 ? "available" : "limited";
            if (agState.status === "error") return "limited";
            return null;
        }

        if (provider === "google" || provider === "gemini") {
            if (!googleApiKey) return "limited";
            if (gmState.status === "ready") return "available";
            if (gmState.status === "error") return "limited";
            return null;
        }

        if (provider === "groq") {
            if (grState.requests || grState.tokens) return groqLimited() ? "limited" : "available";
            if (grState.status === "error") return "limited";
            return null;
        }

        if (provider === "github-copilot" || provider === "copilot") {
            if (cpState.quotas.length > 0) {
                if (cpState.accessOk === false) return "limited";
                return copilotLimited() ? "limited" : "available";
            }
            if (cpState.status === "error") return "limited";
            return null;
        }

        if (provider === "sandbase") {
            if (sbState.balance != null) return sbState.balance > 0 ? "available" : "limited";
            if (sbState.status === "error") return "limited";
            return null;
        }

        if (provider === "opencode" || provider === "opencode-go") {
            if (provider === "opencode" && free) return "available";
            if (ocState.go) {
                const limited =
                    ocState.go.rolling.limited ||
                    ocState.go.weekly.limited ||
                    ocState.go.monthly.limited;
                return limited ? "limited" : "available";
            }
            if (ocState.status === "error") return "limited";
            return null;
        }

        if (provider === "zai" || provider === "z-ai") {
            if (!zaiApiKey) return "limited";
            return free ? "available" : null;
        }
        if (provider === "orcarouter") {
            if (!orcarouterApiKey) return "limited";
            return free ? "available" : null;
        }
        if (provider === "cheapllm") {
            if (!cheapllmApiKey) return "limited";
            return free ? "available" : null;
        }

        return null;
    }

    let cachedBadges = [];

    function publishBadges() {
        if (!Models || typeof Models.SetBadges !== "function") return;
        try {
            Models.SetBadges(cachedBadges);
        } catch (err) {
            Console.Warn(
                "opencode-balance: badges:",
                err && err.message ? String(err.message) : String(err)
            );
        }
    }

    function updateBadges() {
        if (!Models || typeof Models.SetBadges !== "function") return;
        let entries = [];
        try {
            entries = typeof Models.List === "function" ? Models.List() || [] : [];
        } catch (_) {
            entries = [];
        }
        const badges = [];
        for (const entry of entries) {
            if (!entry || !entry.providerId || !entry.modelId) continue;
            const availability = modelAvailability(entry);
            if (availability === "available") {
                badges.push({
                    providerId: entry.providerId,
                    modelId: entry.modelId,
                    label: "🟢",
                });
            } else if (availability === "limited") {
                badges.push({
                    providerId: entry.providerId,
                    modelId: entry.modelId,
                    label: "🔴",
                    critical: true,
                });
            }
        }
        cachedBadges = badges;
        publishBadges();
    }

    function buildModelStatusOptions() {
        if (!Models || typeof Models.List !== "function") return [];
        let entries = [];
        try {
            entries = Models.List() || [];
        } catch (_) {
            entries = [];
        }
        const working = [];
        const notWorking = [];
        for (const entry of entries) {
            if (!entry || !entry.providerId || !entry.modelId) continue;
            const availability = modelAvailability(entry);
            if (availability !== "available" && availability !== "limited") continue;
            const providerName = entry.providerName || entry.providerId;
            const name = entry.name || entry.modelId;
            const option = {
                value: entry.providerId + "\u0000" + entry.modelId,
                label: `${name} — ${providerName}`,
                description: `${entry.providerId}/${entry.modelId}${entry.free ? " · Free" : ""}`,
                group: availability === "available" ? "Working" : "Not working",
            };
            if (availability === "available") working.push(option);
            else notWorking.push(option);
        }
        return working.concat(notWorking);
    }

    function renderBalance(label, parts) {
        return ui.row(ROW, { help: parts.help }, [
            ui.text(label, LABEL),
            ui.text(parts.text, VALUE, { color: parts.color }),
        ]);
    }

    ctx.AddSlot({
        id: "balance",
        at: "window.bottom",
        render: (view) => {
            const model = currentModel();
            const active = activeProvider(model);
            const key = `${active || "0"}:${model && model.providerId ? model.providerId : ""}:${model && model.modelId ? model.modelId : ""}:${changed.Version()}`;
            return view.Memo("opencode-balance", key, () => {
                if (!active) return null;
                if (active === "deploy") return renderBalance("Deploy", deployParts());
                if (active === "opencode") return renderBalance("OpenCode", openCodeParts());
                if (active === "openrouter") return renderBalance("OpenRouter", openRouterParts());
                if (active === "agnes") return renderBalance("Agnes AI", agnesParts());
                if (active === "google") return renderBalance("Gemini", geminiParts());
                if (active === "groq") return renderBalance("Groq", groqParts());
                if (active === "copilot") return renderBalance("Copilot", copilotParts());
                if (active === "sandbase") return renderBalance("SandBase", sandbaseParts());
                if (active === "zai") {
                    return renderBalance(
                        "Z.AI",
                        freeOnlyParts("Z.AI", model, "zaiApiKey", zaiApiKey)
                    );
                }
                if (active === "orcarouter") {
                    return renderBalance(
                        "OrcaRouter",
                        freeOnlyParts("OrcaRouter", model, "orcarouterApiKey", orcarouterApiKey)
                    );
                }
                if (active === "cheapllm") {
                    return renderBalance(
                        "cheapLLM",
                        freeOnlyParts("cheapLLM", model, "cheapllmApiKey", cheapllmApiKey)
                    );
                }
                return renderBalance("DeepSeek", deepSeekParts());
            });
        },
    });

    ctx.AddCommand({
        id: "refresh",
        title: "DeepSeek: refresh balance",
        run: () => {
            if (activeNow() !== "deepseek") return;
            lastFetchAt = System.Now();
            task.spawn(fetchDeepSeek);
        },
    });

    ctx.AddCommand({
        id: "refresh-deploy",
        title: "Deploy: refresh balance",
        run: () => {
            if (activeNow() !== "deploy") return;
            lastFetchAt = System.Now();
            task.spawn(fetchDeploy);
        },
    });

    ctx.AddCommand({
        id: "refresh-opencode",
        title: "OpenCode: refresh limits",
        run: () => {
            if (activeNow() !== "opencode") return;
            lastFetchAt = System.Now();
            task.spawn(fetchOpenCode);
        },
    });

    ctx.AddCommand({
        id: "refresh-openrouter",
        title: "OpenRouter: refresh balance",
        run: () => {
            if (activeNow() !== "openrouter") return;
            lastFetchAt = System.Now();
            task.spawn(fetchOpenRouter);
        },
    });

    ctx.AddCommand({
        id: "refresh-agnes",
        title: "Agnes AI: refresh balance",
        run: () => {
            if (activeNow() !== "agnes") return;
            lastFetchAt = System.Now();
            task.spawn(fetchAgnes);
        },
    });

    ctx.AddCommand({
        id: "refresh-groq",
        title: "Groq: refresh limits",
        run: () => {
            if (activeNow() !== "groq") return;
            lastFetchAt = System.Now();
            task.spawn(fetchGroq);
        },
    });

    ctx.AddCommand({
        id: "refresh-copilot",
        title: "GitHub Copilot: refresh limits",
        run: () => {
            if (activeNow() !== "copilot") return;
            lastFetchAt = System.Now();
            task.spawn(fetchCopilot);
        },
    });

    ctx.AddCommand({
        id: "refresh-sandbase",
        title: "SandBase: refresh balance",
        run: () => {
            if (activeNow() !== "sandbase") return;
            lastFetchAt = System.Now();
            task.spawn(fetchSandbase);
        },
    });

    ctx.AddCommand({
        id: "refresh-google",
        title: "Gemini: check access",
        run: () => {
            if (activeNow() !== "google") return;
            lastFetchAt = System.Now();
            task.spawn(fetchGemini);
        },
    });

    ctx.AddCommand({
        id: "model-statuses",
        title: "OpenCode Balance: model statuses",
        run: () => {
            task.spawn(async () => {
                await refreshAll();
                if (!Dialog || typeof Dialog.SelectAsync !== "function") return;
                const options = buildModelStatusOptions();
                if (options.length === 0) return;
                const picked = await Dialog.SelectAsync({
                    title: "Model statuses",
                    body: "Models grouped by current availability. Choosing a model switches the active composer to it.",
                    options,
                    placeholder: "Filter models",
                });
                if (!picked) return;
                const sep = picked.indexOf("\u0000");
                if (sep < 0) return;
                const providerId = picked.slice(0, sep);
                const modelId = picked.slice(sep + 1);
                try {
                    if (Composer && typeof Composer.SetModel === "function") {
                        Composer.SetModel(providerId, modelId);
                    }
                } catch (_) {}
            });
        },
    });

    let refreshingAll = false;
    let refreshAllPromise = null;
    function refreshAll() {
        if (stopped) return Promise.resolve();
        if (refreshAllPromise) return refreshAllPromise;
        refreshingAll = true;
        refreshAllPromise = (async () => {
            try {
                await Promise.all([
                    fetchDeepSeek(),
                    fetchDeploy(),
                    fetchOpenRouter(),
                    fetchAgnes(),
                    fetchOpenCode(),
                    fetchGemini(),
                    fetchGroq(),
                    fetchCopilot(),
                    fetchSandbase(),
                ]);
            } finally {
                refreshingAll = false;
                lastFetchAt = System.Now();
                refreshAllPromise = null;
            }
        })();
        return refreshAllPromise;
    }

    ctx.Disposing.Connect(() => {
        stopped = true;
    });

    if (Models && Models.Changed && typeof Models.Changed.Connect === "function") {
        try {
            Models.Changed.Connect(() => updateBadges());
        } catch (_) {}
    }
    if (Composer && Composer.PickerChanged && typeof Composer.PickerChanged.Connect === "function") {
        try {
            Composer.PickerChanged.Connect((picker) => {
                if (String(picker || "").toLowerCase() === "model") {
                    // Republish immediately from cache: a dormant plugin or a host reload can
                    // clear model badges, and the network refresh below may take a moment.
                    publishBadges();
                    task.spawn(refreshAll);
                }
            });
        } catch (_) {}
    }
    updateBadges();
    task.spawn(refreshAll);

    task.spawn(async () => {
        while (!stopped) {
            const active = activeNow();
            if (active !== lastActive) {
                lastActive = active;
                lastFetchAt = 0;
                changed.Fire();
            }
            if (active && !refreshingAll) {
                const now = System.Now();
                const interval =
                    active === "deploy"
                        ? deployRefreshSeconds
                        : active === "opencode"
                        ? opencodeRefreshSeconds
                        : active === "openrouter"
                        ? openrouterRefreshSeconds
                        : active === "agnes"
                        ? agnesRefreshSeconds
                        : active === "google"
                        ? googleRefreshSeconds
                        : active === "groq"
                        ? groqRefreshSeconds
                        : active === "copilot"
                        ? githubCopilotRefreshSeconds
                        : active === "sandbase"
                        ? sandbaseRefreshSeconds
                        : refreshSeconds;
                if (lastFetchAt === 0 || now - lastFetchAt >= interval * 1000) {
                    lastFetchAt = now;
                    if (active === "deepseek") {
                        await fetchDeepSeek();
                    } else if (active === "deploy") {
                        await fetchDeploy();
                    } else if (active === "opencode") {
                        await fetchOpenCode();
                    } else if (active === "openrouter") {
                        await fetchOpenRouter();
                    } else if (active === "agnes") {
                        await fetchAgnes();
                    } else if (active === "google") {
                        await fetchGemini();
                    } else if (active === "groq") {
                        await fetchGroq();
                    } else if (active === "copilot") {
                        await fetchCopilot();
                    } else if (active === "sandbase") {
                        await fetchSandbase();
                    }
                }
            }
            if (stopped) break;
            publishBadges();
            await task.wait(active ? 2 : 3);
        }
    });
});
