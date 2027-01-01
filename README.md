# OpenCode Balance

English | [Русский](README.ru.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**OpenCode Balance** is a plugin for [OpenCode Desktop](https://opencode.ai) that shows the **API balance, credit balance and usage limits** of the provider selected in the composer — right under the prompt input (`window.bottom`).

The balance row updates only while its provider is selected: **DeepSeek** (API balance in USD and CNY), **Deploy** (credit balance in USD), **OpenRouter** (credit balance in USD), **Agnes AI** (account balance in USD), and **OpenCode / OpenCode Go** (5-hour, weekly and monthly usage limits with percent used and reset time).

> Keywords: opencode plugin, opencode desktop, balance widget, API balance, credit balance, usage limits, rate limits, reset time, quota, DeepSeek balance, Deploy balance, OpenRouter balance, Agnes AI balance, OpenCode Go limits.

## Features

| Provider (`providerId`) | What is shown | Data source |
|---|---|---|
| [**DeepSeek**](https://platform.deepseek.com/) — paid DeepSeek models (`deepseek`) | Balance in USD and CNY (e.g. `$0.00 · ¥-0.01`); warning when the account is unavailable | `GET https://api.deepseek.com/user/balance` with your DeepSeek API key |
| [**Deploy**](https://portal.deploy.com/) (`deploy`) | Credit balance in USD (e.g. `$59.68`) | `GET https://ajax-portal.deploy.com/api/organization/<orgId>/balance` with the `hive-portal-production` portal cookie |
| [**OpenRouter**](https://openrouter.ai/) (`openrouter`) | Credit balance in USD (e.g. `-$0.14`); total credits and usage in the tooltip | `GET https://openrouter.ai/api/v1/credits` with your OpenRouter API key |
| [**Agnes AI**](https://platform.agnes-ai.com/) (`agnes`) | Account balance in USD (e.g. `$0.00`); top-up and bonus parts in the tooltip | `GET https://platform-backend.agnes-ai.com/api/user/balance` with the platform session token (`Authorization: Bearer ...`) |
| [**OpenCode / OpenCode Go**](https://opencode.ai/console) (`opencode`, `opencode-go`) | Used percent of the 5-hour rolling, weekly and monthly limits, limit-reached state, nearest reset time, and Console budgets (if any) | Local OpenCode server: `GET /api/experimental/usage/limits` |

Details:

- The row is **hidden and no requests are made** when the selected provider is not one of the above (or when a free DeepSeek model is selected).
- Switching back to a provider refreshes its data immediately; while selected, data is refreshed every 60 seconds by default.
- Hover the row for a tooltip with the full breakdown and update time.
- Works in **OpenCode Desktop 2.6.x** (`contract = "1.0"`, `@opencode/plugin` GUI window API, `window.bottom` slot).
- Status colors: normal values use the regular text color; `status-warning` marks a depleted/negative balance, reached limits or a refresh error with stale data; `status-danger` marks missing data.

## Installation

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
           "refreshSeconds": 60,
           "deployCookie": "hive-portal-production=...",
           "deployOrgId": "your-org-id",
           "openrouterApiKey": "sk-or-v1-...",
           "agnesToken": "your-agnes-session-token"
         }
       }
     ]
   }
   ```

   See [`examples/opencode.example.json`](examples/opencode.example.json) for a full example. **Never commit your real `opencode.json`** — it contains secrets. It is listed in `.gitignore`.

3. Save the config — OpenCode reloads configuration and plugins live (no restart required).

## Options

All options live under the plugin `options` object:

| Option | Default | Description |
|---|---|---|
| `apiKey` | — | DeepSeek API key (`Authorization: Bearer ...`). When empty, the DeepSeek row shows "нет API-ключа". |
| `endpoint` | `https://api.deepseek.com/user/balance` | DeepSeek balance endpoint. |
| `refreshSeconds` | `60` | Refresh period for DeepSeek (and default for other providers), minimum 15 s. |
| `deployCookie` | — | Deploy portal session cookie: the `hive-portal-production` value or the full `hive-portal-production=...` string. |
| `deployOrgId` | `1908718304` | Deploy organization ID (from the portal URL `/organization/<id>/dashboard`). Change it to your own org ID. |
| `deployEndpoint` | `https://ajax-portal.deploy.com/api/organization/<deployOrgId>/balance` | Override the Deploy balance endpoint. |
| `deployRefreshSeconds` | `refreshSeconds` | Refresh period for the Deploy balance, minimum 15 s. |
| `opencodeRefreshSeconds` | `refreshSeconds` | Refresh period for OpenCode usage limits, minimum 15 s. |
| `openrouterApiKey` | — | OpenRouter API key (`Authorization: Bearer ...`). When empty, the OpenRouter row shows "нет API-ключа". |
| `openrouterEndpoint` | `https://openrouter.ai/api/v1/credits` | OpenRouter credits endpoint. |
| `openrouterRefreshSeconds` | `refreshSeconds` | Refresh period for the OpenRouter balance, minimum 15 s. |
| `agnesToken` | — | Agnes AI platform session token from browser `localStorage.token` (or the full `Bearer ...` string). When empty, the Agnes AI row shows "нет токена". |
| `agnesEndpoint` | `https://platform-backend.agnes-ai.com/api/user/balance` | Agnes AI balance endpoint. |
| `agnesRefreshSeconds` | `refreshSeconds` | Refresh period for the Agnes AI balance, minimum 15 s. |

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

Create an API key in [OpenRouter settings](https://openrouter.ai/settings/keys) and put it in `options.openrouterApiKey`. The plugin calls `GET https://openrouter.ai/api/v1/credits` and shows `total_credits - total_usage` as the available balance. Negative balances on free-tier accounts are highlighted as a warning; the tooltip shows total credits and usage separately.

### Agnes AI

Agnes AI does not expose the real account balance through an API key; the platform UI reads it from `platform-backend.agnes-ai.com/api/user/balance` with the logged-in session token:

1. Sign in at [platform.agnes-ai.com](https://platform.agnes-ai.com) and open the Billing → Balance page.
2. DevTools → **Application → Local Storage → `https://platform.agnes-ai.com`** → copy the `token` value.
3. Put it into `options.agnesToken` (the plugin also accepts a full `Bearer ...` string).

The endpoint returns amounts in minor units (`total_minor`, `topup_balance_minor`, `bonus_balance_minor`); the plugin converts them to USD and shows the top-up and bonus parts in the tooltip. The session token is a credential and expires over time: on `HTTP 401` copy a fresh `token` from the browser and update the option.

### OpenCode / OpenCode Go

The plugin reads the local OpenCode server endpoint `GET /api/experimental/usage/limits?location[directory]=<workspace>` (the same data the built-in Usage dialog uses) and parses:

- `go.rolling` — 5-hour rolling window: `percent`, `limited`, `resetsAt`
- `go.weekly` — weekly window
- `go.monthly` — monthly window
- `budgets[]` — Console spend budgets (`limit`, `spent`, `resetsAt`)
- `workspace` — workspace name / Console usage URL

Row example: `OpenCode  5ч 0% · нед 100% · мес 100% · сброс 2д 6ч`.
The tooltip lists each window with its percentage, whether the limit is reached, the absolute reset date/time and countdown. The row is shown for both `opencode` and `opencode-go` provider IDs. Requires a live local OpenCode server signed in to OpenCode Console; otherwise the row shows "не выполнен вход" / an error.

## Commands

Available in the command palette while the matching provider is selected:

- **DeepSeek: обновить баланс** — refresh DeepSeek balance immediately
- **Deploy: обновить баланс** — refresh Deploy balance immediately
- **OpenCode: обновить лимиты** — refresh OpenCode usage limits immediately
- **OpenRouter: обновить баланс** — refresh OpenRouter balance immediately
- **Agnes AI: обновить баланс** — refresh Agnes AI balance immediately

(UI labels are currently in Russian; pull requests with localization are welcome.)

## Security

- Do not commit `opencode.json`, API keys, session cookies or `backups/` — they are covered by `.gitignore`.
- The plugin only makes read-only GET requests to the endpoints listed above.
- `deployCookie` is a session credential for the Deploy portal; treat it like a password.
- `openrouterApiKey` and `agnesToken` are provider credentials; treat them like passwords and never commit them.

## License

[MIT](LICENSE) © 2027 f1devbin

This is an unofficial community plugin and is not affiliated with OpenCode, DeepSeek, Deploy, OpenRouter, or Agnes AI.
