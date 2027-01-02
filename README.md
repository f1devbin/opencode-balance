# OpenCode Balance

[![npm](https://img.shields.io/npm/v/opencode-balance.svg)](https://www.npmjs.com/package/opencode-balance)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Install from npm: [`opencode-balance`](https://www.npmjs.com/package/opencode-balance)

**OpenCode Balance** is a plugin for [OpenCode Desktop](https://opencode.ai) that shows the **API balance, credit balance and usage limits** of the provider selected in the composer — right under the prompt input (`window.bottom`).

The balance row updates only while its provider is selected: **DeepSeek** (API balance in USD and CNY), **Deploy** (credit balance in USD), **OpenRouter** (credit balance in USD plus free-model daily quota), **Agnes AI** (account balance in USD and free models), **Google Gemini** (free tier and daily reset note), **Groq** (free/key rate limits and reset), **GitHub Copilot** (chat/completions quotas and monthly reset), **SandBase** (balance in USD plus free-model daily allowance), and **OpenCode / OpenCode Go** (5-hour, weekly and monthly usage limits with percent used and reset time).

> Keywords: opencode plugin, opencode desktop, balance widget, API balance, credit balance, free tier, free quota, usage limits, rate limits, reset time, quota, DeepSeek balance, Deploy balance, OpenRouter balance, Agnes AI balance, Gemini quota, Groq limits, GitHub Copilot quota, SandBase balance, Z.AI free models, OrcaRouter free models, cheapLLM free models, OpenCode Go limits.

## Screenshots

![OpenCode model picker with green and red limit badges](assets/model-picker-badges.png)

*Model picker in OpenCode Desktop: **green** — the limit is not exhausted, **red** — the limit is exhausted or the configured provider is unavailable.*

## Features

| Provider (`providerId`) | What is shown | Data source |
|---|---|---|
| [**DeepSeek**](https://platform.deepseek.com/) — paid DeepSeek models (`deepseek`) | Balance in USD and CNY (e.g. `$0.00 · ¥-0.01`); warning when the account is unavailable | `GET https://api.deepseek.com/user/balance` with your DeepSeek API key |
| [**Deploy**](https://portal.deploy.com/) (`deploy`) | Credit balance in USD (e.g. `$59.68`) | `GET https://ajax-portal.deploy.com/api/organization/<orgId>/balance` with the `hive-portal-production` portal cookie |
| [**OpenRouter**](https://openrouter.ai/) (`openrouter`) | Credit balance in USD (e.g. `-$0.14`), free-model daily quota (e.g. `free 50/50`) and reset time; credits and usage in the tooltip | `GET https://openrouter.ai/api/v1/credits` and `GET https://openrouter.ai/api/v1/key` with your OpenRouter API key |
| [**Agnes AI**](https://platform.agnes-ai.com/) (`agnes`) | Account balance in USD (e.g. `$0.00`), free models note; top-up and bonus parts in the tooltip | `GET https://platform-backend.agnes-ai.com/api/user/balance` with the platform session token (`Authorization: Bearer ...`) |
| [**Google Gemini**](https://ai.google.dev/) (`google`, `gemini`) | `free tier` and reset note when the key/region is usable; otherwise an error row and red model badges. Actual balance/quotas are shown in AI Studio | `GET https://generativelanguage.googleapis.com/v1beta/models` with `x-goog-api-key` to verify key and region |
| [**Groq**](https://groq.com/) (`groq`) | Free-tier/key request and token rate limits with reset time when returned in `x-ratelimit-*` headers; `free tier` otherwise | `GET https://api.groq.com/openai/v1/models` with your Groq API key |
| [**GitHub Copilot**](https://github.com/features/copilot) (`github-copilot`, `copilot`) | Chat, completions and premium quota remaining/entitlement (e.g. `chat 200/200 · comp 2000/2000`), monthly reset time, and model API access check (`no access` when `/models` is rejected) | `GET https://api.github.com/copilot_internal/user` and `GET <endpoints.api>/models` with your GitHub Copilot OAuth token |
| [**SandBase**](https://www.sandbase.ai/) (`sandbase`) | Balance in USD (e.g. `-$0.01`), bonus/cash breakdown, free-model daily allowance (`free 200/day`) and UTC reset time; paid and free-model availability follows the balance | `GET https://api.sandbase.ai/v1/account/balance` with your SandBase API key |
| [**Z.AI / OrcaRouter / cheapLLM**](https://z.ai/) (`zai`, `orcarouter`, `cheapllm`) | Requires `zaiApiKey`, `orcarouterApiKey` or `cheapllmApiKey`; without a key the row shows `no API key` and models are red. With a key, free models show `free` | No API request; free status comes from the OpenCode catalog (`Models.Get`) |
| [**OpenCode / OpenCode Go**](https://opencode.ai/console) (`opencode`, `opencode-go`) | Used percent of the 5-hour rolling, weekly and monthly limits, limit-reached state, effective reset time for exhausted windows, and Console budgets (if any) | Local OpenCode server: `GET /api/experimental/usage/limits` |

Details:

- The row is **hidden** when the selected provider is not one of the above (or when a free DeepSeek model is selected). Provider statuses are still refreshed in the background at startup and when the model picker opens so model rows can be marked.
- Model picker rows get a **`🟢`** badge when the limit is not exhausted and a **`🔴`** badge (with `critical: true`) when the limit is exhausted or the configured provider is unavailable. For example, OpenCode Go models become red when any rolling/weekly/monthly window is limited; OpenRouter free models follow `free_model_daily_requests` while paid models follow the credit balance; GitHub Copilot follows quotas plus the model API access check; SandBase follows the balance for both paid and free models; Google Gemini follows the key/region check; Z.AI, OrcaRouter and cheapLLM require their optional keys and are red without them.
- Switching back to a provider refreshes its data immediately; while selected, data is refreshed every 60 seconds by default.
- Reset time in the row is shown as a countdown plus the date and time in parentheses, e.g. `reset 20d 5h (21.01 10:41)`; OpenRouter/SandBase/Copilot UTC resets show `UTC` in the parentheses, and each window's individual reset is also listed in the tooltip.
- Hover the row for a tooltip with the full breakdown and update time.
- Works in **OpenCode Desktop 2.6.x–2.7.x** (`contract = "1.0"`, `@opencode/plugin` GUI window API, `window.bottom` slot, `Models.SetBadges`). In OpenCode Desktop **2.7.0** model-picker badges may not render even though `Models.SetBadges` succeeds; use the **OpenCode Balance: model statuses** command as a fallback (it groups models into Working / Not working and can switch the active model).
- Status colors: normal values use the regular text color; `status-warning` marks a depleted/negative balance, reached limits or a refresh error with stale data; `status-danger` marks missing data.

## Installation

### From npm (recommended)

Add the published package to the global OpenCode config `~/.config/opencode/opencode.json`:

```jsonc
{
  "plugins": [
    {
      "package": "opencode-balance",
      "options": {
        "apiKey": "sk-your-deepseek-api-key",
        "refreshSeconds": 60,
        "deployCookie": "hive-portal-production=...",
        "deployOrgId": "your-org-id",
        "openrouterApiKey": "sk-or-v1-...",
        "agnesToken": "your-agnes-session-token",
        "googleApiKey": "your-gemini-api-key",
        "groqApiKey": "gsk_...",
        "githubCopilotToken": "your-github-copilot-token",
        "sandbaseApiKey": "sk-..."
      }
    }
  ]
}
```

You can also use the short form `"opencode-balance"` in `plugins` when you don't need options, or pin a version with `"opencode-balance@1.7.1"`. See [`examples/opencode.example.json`](examples/opencode.example.json) for a full example. **Never commit your real `opencode.json`** — it contains secrets. It is listed in `.gitignore`.

Save the config — OpenCode reloads configuration and plugins live (no restart required).

### From a local clone

1. Clone the repository (or copy the plugin folder) to your machine:

   ```bash
   git clone https://github.com/f1devbin/opencode-balance.git
   ```

2. Add the plugin to the global OpenCode config `~/.config/opencode/opencode.json` (the folder contains `plugin.toml` and `init.js`):

   ```jsonc
   {
     "plugins": [
       {
         "package": "/absolute/path/to/opencode-balance",
         "options": {
           "apiKey": "sk-your-deepseek-api-key",
           "refreshSeconds": 60
         }
       }
     ]
   }
   ```

3. Save the config — OpenCode reloads configuration and plugins live (no restart required).

## Options

All options live under the plugin `options` object:

| Option | Default | Description |
|---|---|---|
| `apiKey` | — | DeepSeek API key (`Authorization: Bearer ...`). When empty, the DeepSeek row shows "no API key". |
| `endpoint` | `https://api.deepseek.com/user/balance` | DeepSeek balance endpoint. |
| `refreshSeconds` | `60` | Refresh period for DeepSeek (and default for other providers), minimum 15 s. |
| `deployCookie` | — | Deploy portal session cookie: the `hive-portal-production` value or the full `hive-portal-production=...` string. |
| `deployOrgId` | `1908718304` | Deploy organization ID (from the portal URL `/organization/<id>/dashboard`). Change it to your own org ID. |
| `deployEndpoint` | `https://ajax-portal.deploy.com/api/organization/<deployOrgId>/balance` | Override the Deploy balance endpoint. |
| `deployRefreshSeconds` | `refreshSeconds` | Refresh period for the Deploy balance, minimum 15 s. |
| `opencodeRefreshSeconds` | `refreshSeconds` | Refresh period for OpenCode usage limits, minimum 15 s. |
| `openrouterApiKey` | — | OpenRouter API key (`Authorization: Bearer ...`). When empty, the OpenRouter row shows "no API key". |
| `openrouterEndpoint` | `https://openrouter.ai/api/v1/credits` | OpenRouter credits endpoint. |
| `openrouterKeyEndpoint` | `https://openrouter.ai/api/v1/key` | OpenRouter key endpoint supplying `free_model_daily_requests`. |
| `openrouterRefreshSeconds` | `refreshSeconds` | Refresh period for the OpenRouter balance, minimum 15 s. |
| `agnesToken` | — | Agnes AI platform session token from browser `localStorage.token` (or the full `Bearer ...` string). When empty, the Agnes AI row shows "no token". |
| `agnesEndpoint` | `https://platform-backend.agnes-ai.com/api/user/balance` | Agnes AI balance endpoint. |
| `agnesRefreshSeconds` | `refreshSeconds` | Refresh period for the Agnes AI balance, minimum 15 s. |
| `googleApiKey` | — | Gemini API key; enables the Google Gemini row and key/region check. Balance/quota are not exposed via API key. |
| `googleEndpoint` | `https://generativelanguage.googleapis.com/v1beta/models` | Gemini endpoint used to verify key and region availability. |
| `googleRefreshSeconds` | `refreshSeconds` | Refresh period for the Gemini access check, minimum 15 s. |
| `zaiApiKey` | — | Optional Z.AI API key; required for Z.AI models to be considered available. |
| `orcarouterApiKey` | — | Optional OrcaRouter API key; required for OrcaRouter models to be considered available. |
| `cheapllmApiKey` | — | Optional cheapLLM API key; required for cheapLLM models to be considered available. |
| `groqApiKey` | — | Groq API key. When empty, the Groq row shows "no API key". |
| `groqEndpoint` | `https://api.groq.com/openai/v1/models` | Groq endpoint used for key validation and `x-ratelimit-*` headers. |
| `groqRefreshSeconds` | `refreshSeconds` | Refresh period for Groq limits, minimum 15 s. |
| `githubCopilotToken` | — | GitHub Copilot OAuth access token (or full `Bearer ...` string). When empty, the Copilot row shows "no token". |
| `githubCopilotEndpoint` | `https://api.github.com/copilot_internal/user` | GitHub Copilot quota endpoint. |
| `githubCopilotRefreshSeconds` | `refreshSeconds` | Refresh period for Copilot quotas, minimum 15 s. |
| `sandbaseApiKey` | — | SandBase API key. When empty, the SandBase row shows "no API key". |
| `sandbaseEndpoint` | `https://api.sandbase.ai/v1/account/balance` | SandBase balance endpoint. |
| `sandbaseRefreshSeconds` | `refreshSeconds` | Refresh period for the SandBase balance, minimum 15 s. |
| `sandbaseFreeDailyLimit` | `200` | Documented default daily free-model request limit shown for SandBase (Bronze level; override if your organization level differs). |

## Provider notes

### DeepSeek

Create an API key in the [DeepSeek platform](https://platform.deepseek.com/api_keys) and put it in `options.apiKey`. The plugin displays both currencies returned by `/user/balance` in a stable order (USD first, then CNY). If `is_available` is `false`, the value is highlighted as a warning.

### Deploy

Deploy does not expose a public API-key endpoint for the credit balance; the balance is shown on the portal dashboard and fetched by the portal UI from `ajax-portal.deploy.com/api/organization/<orgId>/balance` using an HttpOnly session cookie `hive-portal-production` (7-day sliding expiration):

1. Sign in at [portal.deploy.com](https://portal.deploy.com) and open your organization dashboard.
2. DevTools → **Application → Cookies → `https://ajax-portal.deploy.com`** → copy the `hive-portal-production` value.
3. Put it into `options.deployCookie`.

Every balance response from the portal rotates the cookie (`Set-Cookie`). The plugin stores the freshest cookie through the OpenCode plugin `Store` service, reuses it on the next refresh and across app restarts. A changed `options.deployCookie` in the config always replaces the stored value. If the cookie expires, the row shows `HTTP 401` in the tooltip — copy a fresh cookie from the browser and update the option.

### OpenRouter

Create an API key in [OpenRouter settings](https://openrouter.ai/settings/keys) and put it in `options.openrouterApiKey`. The plugin calls `GET https://openrouter.ai/api/v1/credits` and shows `total_credits - total_usage` as the available balance. It also calls `GET https://openrouter.ai/api/v1/key` and shows `free_model_daily_requests` (`free <remaining>/<limit>`) with the reset countdown and UTC date/time in parentheses; the daily free-model limit is 50 requests for accounts with fewer than 10 purchased credits and 1000 otherwise. Negative balances are highlighted as a warning; the tooltip shows credits, usage, free-model usage and reset time separately.

### Agnes AI

Agnes AI does not expose the real account balance through an API key; the platform UI reads it from `platform-backend.agnes-ai.com/api/user/balance` with the logged-in session token:

1. Sign in at [platform.agnes-ai.com](https://platform.agnes-ai.com) and open the Billing → Balance page.
2. DevTools → **Application → Local Storage → `https://platform.agnes-ai.com`** → copy the `token` value.
3. Put it into `options.agnesToken` (the plugin also accepts a full `Bearer ...` string).

The endpoint returns amounts in minor units (`total_minor`, `topup_balance_minor`, `bonus_balance_minor`); the plugin converts them to USD and shows the top-up and bonus parts in the tooltip. The row also notes that Agnes free models do not consume the balance (the separate free-model limit is not exposed by the API). The session token is a credential and expires over time: on `HTTP 401` copy a fresh `token` from the browser and update the option.

### Google Gemini

Put your Gemini API key into `options.googleApiKey`. The plugin calls `GET https://generativelanguage.googleapis.com/v1beta/models` with `x-goog-api-key` to verify that the key and region are usable. If Google rejects the request (for example `User location is not supported`), the row shows an error and Gemini models are red. On success the row shows `free tier · reset 00:00 PT` and links to AI Studio; actual free-tier limits and spend are shown at [AI Studio rate limits](https://aistudio.google.com/rate-limit). Daily quotas reset at 00:00 Pacific Time.

### Groq

Put your Groq API key into `options.groqApiKey`. Groq has no public balance endpoint; the plugin calls `GET https://api.groq.com/openai/v1/models` and, when Groq returns `x-ratelimit-limit/remaining/reset-requests` or `...-tokens` headers, shows remaining requests (`free <remaining>/<limit>`) and the reset countdown. Without those headers the row shows `free tier`. If the key or network is rejected (for example `HTTP 403`), the tooltip shows the error.

### GitHub Copilot

Put your GitHub Copilot OAuth access token (or full `Bearer ...` string) into `options.githubCopilotToken`. The plugin calls `GET https://api.github.com/copilot_internal/user` and shows the `quota_snapshots`: chat and completions remaining/entitlement (e.g. `chat 200/200 · comp 2000/2000`), optional premium interactions, and the monthly reset date (`quota_reset_date_utc`). It also checks `GET <endpoints.api>/models`; if model access is rejected (for example `HTTP 403 forbidden: access denied`), the row shows `no access` and Copilot models are red. Unlimited quotas are shown as `∞`; a reached quota is highlighted as a warning.

### SandBase

Put your SandBase API key into `options.sandbaseApiKey`. The plugin calls `GET https://api.sandbase.ai/v1/account/balance` and shows the organization balance (`balance`, plus bonus/cash/credit limit in the tooltip). It also shows the documented free-model daily allowance (default `200` requests/day for the Bronze level, configurable with `options.sandbaseFreeDailyLimit`), the 100 free eligible data-API calls per day in the tooltip, and the reset at 00:00 UTC. SandBase does not expose today's free-quota usage counter through this endpoint, so only the limit and reset time are shown. In practice, when the balance is negative SandBase rejects even `:free` models with `insufficient credit`, so model badges follow the balance for all SandBase models.

### OpenCode / OpenCode Go

The plugin reads the local OpenCode server endpoint `GET /api/experimental/usage/limits?location[directory]=<workspace>` (the same data the built-in Usage dialog uses) and parses:

- `go.rolling` — 5-hour rolling window: `percent`, `limited`, `resetsAt`
- `go.weekly` — weekly window
- `go.monthly` — monthly window
- `budgets[]` — Console spend budgets (`limit`, `spent`, `resetsAt`)
- `workspace` — workspace name / Console usage URL

Row example: `OpenCode  5h 0% · wk 100% · mo 100% · reset 20d 5h (21.01 10:41)` (reset countdown followed by the date and time in parentheses).
When several windows are exhausted, the row shows the latest reset among them (the account unlocks only after the last exhausted window resets), while the tooltip lists each window with its percentage, whether the limit is reached, the absolute reset date/time and countdown. The row is shown for both `opencode` and `opencode-go` provider IDs. Requires a live local OpenCode server signed in to OpenCode Console; otherwise the row shows "signed out" / an error.

## Commands

Available in the command palette while the matching provider is selected:

- **DeepSeek: refresh balance** — refresh DeepSeek balance immediately
- **Deploy: refresh balance** — refresh Deploy balance immediately
- **OpenCode: refresh limits** — refresh OpenCode usage limits immediately
- **OpenRouter: refresh balance** — refresh OpenRouter balance immediately
- **Agnes AI: refresh balance** — refresh Agnes AI balance immediately
- **Groq: refresh limits** — refresh Groq rate limits immediately
- **GitHub Copilot: refresh limits** — refresh Copilot quotas immediately
- **SandBase: refresh balance** — refresh SandBase balance immediately
- **Gemini: check access** — re-check Gemini API key/region access immediately
- **OpenCode Balance: model statuses** — open a filterable list of models grouped into **Working** / **Not working** and switch to the selected model (fallback when OpenCode 2.7.0 hides model-picker badges)

## Security

- Do not commit `opencode.json`, API keys, session cookies or `backups/` — they are covered by `.gitignore`.
- The plugin only makes read-only GET requests to the endpoints listed above.
- `deployCookie` is a session credential for the Deploy portal; treat it like a password.
- `openrouterApiKey`, `agnesToken`, `googleApiKey`, `groqApiKey`, `githubCopilotToken` and `sandbaseApiKey` are provider credentials; treat them like passwords and never commit them.

## License

[MIT](LICENSE) © 2027 f1devbin

This is an unofficial community plugin and is not affiliated with OpenCode, DeepSeek, Deploy, OpenRouter, Agnes AI, Google, Groq, GitHub or SandBase.
