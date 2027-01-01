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

function activeProvider(model) {
    if (isPaidDeepSeek(model)) return "deepseek";
    if (isDeploy(model)) return "deploy";
    if (isOpenCode(model)) return "opencode";
    if (isOpenRouter(model)) return "openrouter";
    if (isAgnes(model)) return "agnes";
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

function formatUntil(timestamp, nowMs) {
    let ms = Number(timestamp) - Number(nowMs);
    if (!Number.isFinite(ms)) return "—";
    if (ms <= 0) return "сейчас";
    const totalMin = Math.ceil(ms / 60000);
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    if (days > 0) return `${days}д ${hours}ч`;
    if (hours > 0) return `${hours}ч ${mins}м`;
    return `${mins}м`;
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
    }

    function setDepState(next) {
        depState = next;
        changed.Fire();
    }

    function setOcState(next) {
        ocState = next;
        changed.Fire();
    }

    function setOrState(next) {
        orState = next;
        changed.Fire();
    }

    function setAgState(next) {
        agState = next;
        changed.Fire();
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
                    error: "в ответе нет balance",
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
        try {
            const res = await Http.FetchAsync({
                url: openrouterEndpoint,
                method: "GET",
                headers: {
                    Authorization: "Bearer " + openrouterApiKey,
                    Accept: "application/json",
                },
                timeout: 15,
            });
            if (stopped) return;

            if (!res.ok) {
                const reason = res.error ? String(res.error) : `HTTP ${res.status}`;
                setOrState({
                    status: "error",
                    totalCredits: orState.totalCredits,
                    totalUsage: orState.totalUsage,
                    balance: orState.balance,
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
                    updatedAt: orState.updatedAt,
                    error: "в ответе нет total_credits/total_usage",
                });
                return;
            }

            setOrState({
                status: "ready",
                totalCredits,
                totalUsage,
                balance: totalCredits - totalUsage,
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
                    error: "в ответе нет total_minor",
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

    async function fetchOpenCode() {
        try {
            if (!Server || typeof Server.RequestAsync !== "function" || !Server.IsLive()) {
                setOcState({
                    status: "error",
                    go: ocState.go,
                    budgets: ocState.budgets,
                    workspace: ocState.workspace,
                    updatedAt: ocState.updatedAt,
                    error: "сервер OpenCode недоступен",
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
        return `${symbol}${amount(info.total)} ${currency}  (пополнено: ${symbol}${amount(info.toppedUp)}, бонус: ${symbol}${amount(info.granted)})`;
    }

    function deepSeekParts() {
        if (dsState.status === "no-key") {
            return {
                text: "нет API-ключа",
                color: "text-weaker",
                help: "Добавьте options.apiKey в opencode.json для плагина opencode-balance",
            };
        }
        if (dsState.infos.length > 0) {
            let help = dsState.infos.map(detailLine).join("\n");
            if (dsState.updatedAt > 0) {
                help += `\nОбновлено: ${timeLabel(dsState.updatedAt)}`;
            }
            if (dsState.status === "error") {
                help += `\nОшибка обновления: ${dsState.error}`;
            }
            const color =
                dsState.status === "unavailable" || dsState.status === "error"
                    ? "status-warning"
                    : "text-base";
            return { text: dsState.infos.map(formatAmount).join(" · "), color, help };
        }
        if (dsState.status === "loading") {
            return { text: "…", color: "text-base", help: "Загрузка баланса DeepSeek" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: dsState.error ? `Ошибка: ${dsState.error}` : "Баланс недоступен",
        };
    }

    function deployParts() {
        if (depState.status === "no-key") {
            return {
                text: "нет cookie",
                color: "text-weaker",
                help: "Добавьте options.deployCookie в opencode.json для плагина opencode-balance",
            };
        }
        if (depState.balance !== "") {
            let help = `Баланс Deploy (кредиты): ${formatMoney(depState.balance, "USD")}`;
            if (depState.updatedAt > 0) {
                help += `\nОбновлено: ${timeLabel(depState.updatedAt)}`;
            }
            if (depState.status === "error") {
                help += `\nОшибка обновления: ${depState.error}`;
            }
            const negative = Number(depState.balance) < 0;
            const color =
                depState.status === "error" || negative ? "status-warning" : "text-base";
            return { text: formatMoney(depState.balance, "USD"), color, help };
        }
        if (depState.status === "loading") {
            return { text: "…", color: "text-base", help: "Загрузка баланса Deploy" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: depState.error ? `Ошибка: ${depState.error}` : "Баланс недоступен",
        };
    }

    function openRouterParts() {
        if (orState.status === "no-key") {
            return {
                text: "нет API-ключа",
                color: "text-weaker",
                help: "Добавьте options.openrouterApiKey в opencode.json для плагина opencode-balance",
            };
        }
        if (orState.balance != null) {
            let help = `Баланс OpenRouter: ${formatMoney(orState.balance, "USD")}`;
            help += `\nКредиты: ${formatMoney(orState.totalCredits, "USD")}`;
            help += `\nИспользовано: ${formatMoney(orState.totalUsage, "USD")}`;
            if (orState.updatedAt > 0) {
                help += `\nОбновлено: ${timeLabel(orState.updatedAt)}`;
            }
            if (orState.status === "error") {
                help += `\nОшибка обновления: ${orState.error}`;
            }
            const negative = Number(orState.balance) < 0;
            const color =
                orState.status === "error" || negative ? "status-warning" : "text-base";
            return { text: formatMoney(orState.balance, "USD"), color, help };
        }
        if (orState.status === "loading") {
            return { text: "…", color: "text-base", help: "Загрузка баланса OpenRouter" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: orState.error ? `Ошибка: ${orState.error}` : "Баланс недоступен",
        };
    }

    function agnesParts() {
        if (agState.status === "no-key") {
            return {
                text: "нет токена",
                color: "text-weaker",
                help: "Добавьте options.agnesToken в opencode.json для плагина opencode-balance",
            };
        }
        if (agState.balance != null) {
            let help = `Баланс Agnes AI: ${formatMoney(agState.balance, agState.currency)}`;
            if (agState.topup != null) {
                help += `\nПополнение: ${formatMoney(agState.topup, agState.currency)}`;
            }
            if (agState.bonus != null) {
                help += `\nБонусы: ${formatMoney(agState.bonus, agState.currency)}`;
            }
            if (agState.updatedAt > 0) {
                help += `\nОбновлено: ${timeLabel(agState.updatedAt)}`;
            }
            if (agState.status === "error") {
                help += `\nОшибка обновления: ${agState.error}`;
            }
            const negative = Number(agState.balance) < 0;
            const color =
                agState.status === "error" || negative ? "status-warning" : "text-base";
            return { text: formatMoney(agState.balance, agState.currency), color, help };
        }
        if (agState.status === "loading") {
            return { text: "…", color: "text-base", help: "Загрузка баланса Agnes AI" };
        }
        return {
            text: "—",
            color: "status-danger",
            help: agState.error ? `Ошибка: ${agState.error}` : "Баланс недоступен",
        };
    }

    function openCodeParts() {
        const hasData = ocState.go != null || ocState.budgets.length > 0;
        if (!hasData) {
            if (ocState.status === "signed-out") {
                return {
                    text: "не выполнен вход",
                    color: "text-weaker",
                    help: "OpenCode Console не подключён (signed out)",
                };
            }
            if (ocState.status === "error") {
                return {
                    text: "—",
                    color: "status-danger",
                    help: ocState.error ? `Ошибка: ${ocState.error}` : "Нет данных о лимитах",
                };
            }
            return { text: "…", color: "text-base", help: "Загрузка лимитов OpenCode" };
        }

        const now = System.Now();
        const windows = [];
        if (ocState.go) {
            windows.push({ key: "rolling", title: "5ч", m: ocState.go.rolling });
            windows.push({ key: "weekly", title: "нед", m: ocState.go.weekly });
            windows.push({ key: "monthly", title: "мес", m: ocState.go.monthly });
        }

        const parts = windows.map((w) => `${w.title} ${percentLabel(w.m.percent)}`);
        if (ocState.budgets.length > 0) {
            for (const b of ocState.budgets) {
                parts.push(`бюджет ${formatMoney(b.spent, "USD")}/${formatMoney(b.limit, "USD")}`);
            }
        }

        const limited = windows.filter((w) => w.m.limited);
        let resetAt = null;
        if (limited.length > 0) {
            resetAt = Math.min(...limited.map((w) => w.m.resetsAt));
        } else if (windows.length > 0) {
            resetAt = Math.min(...windows.map((w) => w.m.resetsAt));
        }
        if (resetAt != null) {
            parts.push(`сброс ${formatUntil(resetAt, now)}`);
        }

        let help = "OpenCode Go";
        if (ocState.workspace && ocState.workspace.name) {
            help += ` · ${ocState.workspace.name}`;
        }
        for (const w of windows) {
            help += `\n${w.title}: ${percentLabel(w.m.percent)}${
                w.m.limited ? " — лимит исчерпан" : ""
            } · сброс ${dateTimeLabel(w.m.resetsAt)} (через ${formatUntil(w.m.resetsAt, now)})`;
        }
        for (const b of ocState.budgets) {
            help += `\nБюджет: ${formatMoney(b.spent, "USD")} из ${formatMoney(b.limit, "USD")} · сброс ${dateTimeLabel(b.resetsAt)} (через ${formatUntil(b.resetsAt, now)})`;
        }
        if (ocState.updatedAt > 0) {
            help += `\nОбновлено: ${timeLabel(ocState.updatedAt)}`;
        }
        if (ocState.status === "error") {
            help += `\nОшибка обновления: ${ocState.error}`;
        }

        const color =
            limited.length > 0 || ocState.status === "error" ? "status-warning" : "text-base";
        return { text: parts.join(" · "), color, help };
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
                return renderBalance("DeepSeek", deepSeekParts());
            });
        },
    });

    ctx.AddCommand({
        id: "refresh",
        title: "DeepSeek: обновить баланс",
        run: () => {
            if (activeNow() !== "deepseek") return;
            lastFetchAt = System.Now();
            task.spawn(fetchDeepSeek);
        },
    });

    ctx.AddCommand({
        id: "refresh-deploy",
        title: "Deploy: обновить баланс",
        run: () => {
            if (activeNow() !== "deploy") return;
            lastFetchAt = System.Now();
            task.spawn(fetchDeploy);
        },
    });

    ctx.AddCommand({
        id: "refresh-opencode",
        title: "OpenCode: обновить лимиты",
        run: () => {
            if (activeNow() !== "opencode") return;
            lastFetchAt = System.Now();
            task.spawn(fetchOpenCode);
        },
    });

    ctx.AddCommand({
        id: "refresh-openrouter",
        title: "OpenRouter: обновить баланс",
        run: () => {
            if (activeNow() !== "openrouter") return;
            lastFetchAt = System.Now();
            task.spawn(fetchOpenRouter);
        },
    });

    ctx.AddCommand({
        id: "refresh-agnes",
        title: "Agnes AI: обновить баланс",
        run: () => {
            if (activeNow() !== "agnes") return;
            lastFetchAt = System.Now();
            task.spawn(fetchAgnes);
        },
    });

    ctx.Disposing.Connect(() => {
        stopped = true;
    });

    task.spawn(async () => {
        while (!stopped) {
            const active = activeNow();
            if (active !== lastActive) {
                lastActive = active;
                lastFetchAt = 0;
                changed.Fire();
            }
            if (active) {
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
                    } else {
                        await fetchAgnes();
                    }
                }
            }
            if (stopped) break;
            await task.wait(active ? 2 : 3);
        }
    });
});
