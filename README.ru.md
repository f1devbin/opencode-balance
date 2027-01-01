# OpenCode Balance

[English](README.md) | Русский

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**OpenCode Balance** — плагин для [OpenCode Desktop](https://opencode.ai), который показывает **баланс API, баланс кредитов и израсходованные лимиты** выбранного в композере провайдера прямо под строкой ввода (`window.bottom`).

Строка обновляется и запрашивает данные только пока выбран соответствующий провайдер: **DeepSeek** (баланс API в USD и CNY), **Deploy** (баланс кредитов в USD), **OpenRouter** (баланс кредитов в USD и дневная квота бесплатных моделей), **Agnes AI** (баланс аккаунта в USD и бесплатные модели), **Google Gemini** (бесплатный тариф и примечание о сбросе), **Groq** (бесплатные лимиты/лимиты ключа и сброс), **GitHub Copilot** (квоты чата/автодополнения и месячный сброс), **SandBase** (баланс в USD и дневной лимит бесплатных моделей) и **OpenCode / OpenCode Go** (лимиты за 5 часов, неделю и месяц: сколько израсходовано и когда сброс).

> Ключевые слова: opencode plugin, opencode desktop, balance widget, API balance, credit balance, free tier, free quota, usage limits, rate limits, reset time, quota, DeepSeek balance, Deploy balance, OpenRouter balance, Agnes AI balance, Gemini quota, Groq limits, GitHub Copilot quota, SandBase balance, Z.AI free models, OrcaRouter free models, cheapLLM free models, OpenCode Go limits.

## Скриншоты

![Список моделей OpenCode с зелёными и красными значками лимитов](assets/model-picker-badges.png)

*Список моделей в OpenCode Desktop: **зелёный** — лимит не исчерпан, **красный** — лимит исчерпан или настроенный провайдер недоступен.*

## Возможности

| Провайдер (`providerId`) | Что показывается | Источник данных |
|---|---|---|
| [**DeepSeek**](https://platform.deepseek.com/) — платные модели (`deepseek`) | Баланс в USD и CNY (например `$0.00 · ¥-0.01`); предупреждение, если аккаунт недоступен | `GET https://api.deepseek.com/user/balance` по API-ключу DeepSeek |
| [**Deploy**](https://portal.deploy.com/) (`deploy`) | Баланс кредитов в USD (например `$59.68`) | `GET https://ajax-portal.deploy.com/api/organization/<orgId>/balance` с cookie `hive-portal-production` |
| [**OpenRouter**](https://openrouter.ai/) (`openrouter`) | Баланс кредитов в USD (например `-$0.14`), дневная квота бесплатных моделей (например `free 50/50`) и время сброса; кредиты и расход в подсказке | `GET https://openrouter.ai/api/v1/credits` и `GET https://openrouter.ai/api/v1/key` по API-ключу OpenRouter |
| [**Agnes AI**](https://platform.agnes-ai.com/) (`agnes`) | Баланс аккаунта в USD (например `$0.00`), пометка о бесплатных моделях; пополнение и бонусы в подсказке | `GET https://platform-backend.agnes-ai.com/api/user/balance` с токеном сессии платформы (`Authorization: Bearer ...`) |
| [**Google Gemini**](https://ai.google.dev/) (`google`, `gemini`) | `free tier` и примечание о сбросе, если ключ/регион работают; иначе строка с ошибкой и красные значки моделей. Баланс/квоты — в AI Studio | `GET https://generativelanguage.googleapis.com/v1beta/models` с `x-goog-api-key` для проверки ключа и региона |
| [**Groq**](https://groq.com/) (`groq`) | Лимиты запросов и токенов (остаток и сброс) из заголовков `x-ratelimit-*`, если они пришли; иначе `free tier` | `GET https://api.groq.com/openai/v1/models` по API-ключу Groq |
| [**GitHub Copilot**](https://github.com/features/copilot) (`github-copilot`, `copilot`) | Остаток/лимит квот чата, автодополнения и premium (например `chat 200/200 · comp 2000/2000`), месячный сброс и проверка доступа к API моделей (`нет доступа`, если `/models` отклонён) | `GET https://api.github.com/copilot_internal/user` и `GET <endpoints.api>/models` с OAuth-токеном GitHub Copilot |
| [**SandBase**](https://www.sandbase.ai/) (`sandbase`) | Баланс в USD (например `-$0.01`), бонусы/кэш, дневной лимит бесплатных моделей (`free 200/д`) и сброс в 00:00 UTC; доступность платных и бесплатных моделей следует балансу | `GET https://api.sandbase.ai/v1/account/balance` по API-ключу SandBase |
| [**Z.AI / OrcaRouter / cheapLLM**](https://z.ai/) (`zai`, `orcarouter`, `cheapllm`) | Нужен `zaiApiKey`, `orcarouterApiKey` или `cheapllmApiKey`; без ключа строка показывает `нет API-ключа`, а модели красные. С ключом бесплатные модели показывают `free` | Без сетевого запроса; признак бесплатности берётся из каталога OpenCode (`Models.Get`) |
| [**OpenCode / OpenCode Go**](https://opencode.ai/console) (`opencode`, `opencode-go`) | Процент использования лимитов 5ч / неделя / месяц, признак исчерпания, фактическое время сброса для исчерпанных окон, бюджеты Console (если есть) | Локальный сервер OpenCode: `GET /api/experimental/usage/limits` |

- Строка **скрыта**, если выбран другой провайдер или бесплатная модель DeepSeek. Статусы провайдеров при этом всё равно обновляются в фоне при запуске и открытии списка моделей, чтобы помечать строки моделей.
- В списке моделей строки получают значок **`🟢`**, если лимит не исчерпан, и **`🔴`** (`critical: true`), если лимит исчерпан или настроенный провайдер недоступен. Например, модели OpenCode Go краснеют при исчерпании любого окна (5ч/неделя/месяц); бесплатные модели OpenRouter следуют `free_model_daily_requests`, платные — балансу; GitHub Copilot — квотам и проверке доступа к API моделей; SandBase — балансу для платных и бесплатных моделей; Google Gemini — проверке ключа/региона; Z.AI, OrcaRouter и cheapLLM требуют необязательные ключи и без них красные.
- При возврате на провайдера данные обновляются сразу; дальше — раз в 60 секунд по умолчанию.
- Время сброса в строке показывается как обратный отсчёт и дата/время в скобках, например `сброс 20д 5ч (21.01 10:41)`; для сбросов в UTC (OpenRouter/SandBase/Copilot) в скобках указан `UTC`, а индивидуальные сбросы каждого окна перечислены в подсказке.
- При наведении — подсказка с полной расшифровкой и временем обновления.
- Цвета: обычное значение — базовый цвет; `status-warning` — отрицательный/недоступный баланс, исчерпанный лимит или ошибка обновления при старых данных; `status-danger` — данных нет.

## Установка

1. Склонируйте репозиторий (или скопируйте папку плагина):

   ```bash
   git clone https://github.com/f1devbin/opencode-balance.git
   ```

2. Добавьте плагин в глобальный конфиг `~/.config/opencode/opencode.json`:

   ```jsonc
   {
     "plugins": [
       {
         "package": "/абсолютный/путь/к/opencode-balance",
         "options": {
           "apiKey": "sk-ваш-ключ-deepseek",
           "refreshSeconds": 60,
           "deployCookie": "hive-portal-production=...",
           "deployOrgId": "ваш-org-id",
           "openrouterApiKey": "sk-or-v1-...",
           "agnesToken": "ваш-токен-сессии-agnes",
           "googleApiKey": "ваш-ключ-gemini",
           "groqApiKey": "gsk_...",
           "githubCopilotToken": "ваш-токен-github-copilot",
           "sandbaseApiKey": "sk-..."
         }
       }
     ]
   }
   ```

   Пример: [`examples/opencode.example.json`](examples/opencode.example.json). **Не коммитьте настоящий `opencode.json`** — он в `.gitignore`.

3. Сохраните конфиг — OpenCode перезагружает плагины на лету.

## Опции

| Опция | По умолчанию | Описание |
|---|---|---|
| `apiKey` | — | API-ключ DeepSeek (`Authorization: Bearer ...`) |
| `endpoint` | `https://api.deepseek.com/user/balance` | Эндпоинт баланса DeepSeek |
| `refreshSeconds` | `60` | Период обновления для DeepSeek (и по умолчанию для остальных), не менее 15 с |
| `deployCookie` | — | Cookie портала Deploy (`hive-portal-production=...` или только значение) |
| `deployOrgId` | `1908718304` | ID организации Deploy из URL `/organization/<id>/dashboard` |
| `deployEndpoint` | `https://ajax-portal.deploy.com/api/organization/<deployOrgId>/balance` | Свой эндпоинт баланса Deploy |
| `deployRefreshSeconds` | = `refreshSeconds` | Период обновления Deploy, не менее 15 с |
| `opencodeRefreshSeconds` | = `refreshSeconds` | Период обновления лимитов OpenCode, не менее 15 с |
| `openrouterApiKey` | — | API-ключ OpenRouter (`Authorization: Bearer ...`); без него строка показывает «нет API-ключа» |
| `openrouterEndpoint` | `https://openrouter.ai/api/v1/credits` | Эндпоинт кредитов OpenRouter |
| `openrouterKeyEndpoint` | `https://openrouter.ai/api/v1/key` | Эндпоинт ключа OpenRouter с `free_model_daily_requests` |
| `openrouterRefreshSeconds` | = `refreshSeconds` | Период обновления OpenRouter, не менее 15 с |
| `agnesToken` | — | Токен сессии платформы Agnes AI из `localStorage.token` в браузере (или строка `Bearer ...`); без него строка показывает «нет токена» |
| `agnesEndpoint` | `https://platform-backend.agnes-ai.com/api/user/balance` | Эндпоинт баланса Agnes AI |
| `agnesRefreshSeconds` | = `refreshSeconds` | Период обновления Agnes AI, не менее 15 с |
| `googleApiKey` | — | API-ключ Gemini; включает строку Google Gemini и проверку ключа/региона. Баланс/квоты по API-ключу Google не отдаёт |
| `googleEndpoint` | `https://generativelanguage.googleapis.com/v1beta/models` | Эндпоинт Gemini для проверки доступности ключа и региона |
| `googleRefreshSeconds` | = `refreshSeconds` | Период проверки доступа Gemini, не менее 15 с |
| `zaiApiKey` | — | Необязательный API-ключ Z.AI; без него модели Z.AI считаются недоступными |
| `orcarouterApiKey` | — | Необязательный API-ключ OrcaRouter; без него модели OrcaRouter считаются недоступными |
| `cheapllmApiKey` | — | Необязательный API-ключ cheapLLM; без него модели cheapLLM считаются недоступными |
| `groqApiKey` | — | API-ключ Groq; без него строка показывает «нет API-ключа» |
| `groqEndpoint` | `https://api.groq.com/openai/v1/models` | Эндпоинт Groq для проверки ключа и заголовков `x-ratelimit-*` |
| `groqRefreshSeconds` | = `refreshSeconds` | Период обновления лимитов Groq, не менее 15 с |
| `githubCopilotToken` | — | OAuth-токен GitHub Copilot (или строка `Bearer ...`); без него строка показывает «нет токена» |
| `githubCopilotEndpoint` | `https://api.github.com/copilot_internal/user` | Эндпоинт квот GitHub Copilot |
| `githubCopilotRefreshSeconds` | = `refreshSeconds` | Период обновления квот Copilot, не менее 15 с |
| `sandbaseApiKey` | — | API-ключ SandBase; без него строка показывает «нет API-ключа» |
| `sandbaseEndpoint` | `https://api.sandbase.ai/v1/account/balance` | Эндпоинт баланса SandBase |
| `sandbaseRefreshSeconds` | = `refreshSeconds` | Период обновления SandBase, не менее 15 с |
| `sandbaseFreeDailyLimit` | `200` | Документированный дневной лимит бесплатных моделей SandBase (уровень Bronze; измените, если у организации другой уровень) |

## Особенности провайдеров

### DeepSeek

Ключ создаётся в [DeepSeek Platform](https://platform.deepseek.com/api_keys). Показываются обе валюты из `/user/balance` в фиксированном порядке (сначала USD, затем CNY). Если `is_available = false`, значение подсвечивается предупреждением.

### Deploy

У Deploy нет публичного API-ключа для баланса: портал получает его через `ajax-portal.deploy.com/api/organization/<orgId>/balance` с HttpOnly-cookie `hive-portal-production` (живёт 7 дней, продлевается при обращении).

1. Войдите на [portal.deploy.com](https://portal.deploy.com), откройте дашборд организации.
2. DevTools → **Application → Cookies → `https://ajax-portal.deploy.com`** → скопируйте значение `hive-portal-production`.
3. Вставьте в `options.deployCookie`.

Портал **на каждом ответе выдаёт новую cookie** (`Set-Cookie`). Плагин сохраняет свежую cookie через сервис `Store` OpenCode и использует её при следующих запросах и после перезапуска. Изменённое значение `options.deployCookie` в конфиге всегда заменяет сохранённое. Если cookie истекла, в подсказке будет `HTTP 401` — обновите `deployCookie`.

### OpenRouter

Ключ создаётся в [настройках OpenRouter](https://openrouter.ai/settings/keys) и указывается в `options.openrouterApiKey`. Плагин запрашивает `GET https://openrouter.ai/api/v1/credits` и показывает доступный баланс как `total_credits - total_usage`. Также запрашивается `GET https://openrouter.ai/api/v1/key`, откуда берётся `free_model_daily_requests` (`free <осталось>/<лимит>`) и сброс в ближайшую полночь UTC с датой/временем в скобках; дневной лимит бесплатных моделей — 50 запросов при сумме пополнений меньше 10 кредитов и 1000 иначе. Отрицательный баланс подсвечивается предупреждением; в подсказке отдельно выводятся кредиты, расход, использование бесплатных моделей и время сброса.

### Agnes AI

У Agnes AI нет API-ключа для реального баланса аккаунта: интерфейс платформы получает его через `platform-backend.agnes-ai.com/api/user/balance` с токеном сессии:

1. Войдите на [platform.agnes-ai.com](https://platform.agnes-ai.com) и откройте Billing → Balance.
2. DevTools → **Application → Local Storage → `https://platform.agnes-ai.com`** → скопируйте значение `token`.
3. Вставьте в `options.agnesToken` (плагин также принимает строку `Bearer ...`).

Эндпоинт возвращает суммы в минорных единицах (`total_minor`, `topup_balance_minor`, `bonus_balance_minor`); плагин переводит их в USD и показывает пополнение и бонусы в подсказке. В строке также отмечается, что бесплатные модели Agnes не списывают баланс (отдельный лимит через API не отдаётся). Токен сессии — секрет и со временем истекает: при `HTTP 401` скопируйте свежий `token` из браузера и обновите опцию.

### Google Gemini

Укажите API-ключ Gemini в `options.googleApiKey`. Плагин запрашивает `GET https://generativelanguage.googleapis.com/v1beta/models` с `x-goog-api-key` для проверки ключа и региона. Если Google отклоняет запрос (например `User location is not supported`), строка показывает ошибку, а модели Gemini красные. При успехе строка показывает `free tier · сброс 00:00 PT` и ссылку на AI Studio; фактические лимиты и расход — на странице [AI Studio rate limits](https://aistudio.google.com/rate-limit). Дневные квоты сбрасываются в 00:00 по тихоокеанскому времени.

### Groq

Укажите API-ключ Groq в `options.groqApiKey`. Публичного эндпоинта баланса у Groq нет; плагин запрашивает `GET https://api.groq.com/openai/v1/models` и, если Groq вернул заголовки `x-ratelimit-limit/remaining/reset-requests` или `...-tokens`, показывает остаток запросов (`free <осталось>/<лимит>`) и обратный отсчёт до сброса. Без этих заголовков строка показывает `free tier`. Если ключ или сеть отклонены (например `HTTP 403`), в подсказке будет ошибка.

### GitHub Copilot

Укажите OAuth-токен GitHub Copilot (или строку `Bearer ...`) в `options.githubCopilotToken`. Плагин запрашивает `GET https://api.github.com/copilot_internal/user` и показывает `quota_snapshots`: остаток и лимит чата и автодополнения (например `chat 200/200 · comp 2000/2000`), опционально premium, и дату месячного сброса (`quota_reset_date_utc`). Дополнительно проверяется `GET <endpoints.api>/models`; если доступ к моделям отклонён (например `HTTP 403 forbidden: access denied`), строка показывает `нет доступа`, а модели Copilot красные. Безлимитные квоты показываются как `∞`; исчерпанная квота подсвечивается предупреждением.

### SandBase

Укажите API-ключ SandBase в `options.sandbaseApiKey`. Плагин запрашивает `GET https://api.sandbase.ai/v1/account/balance` и показывает баланс организации (`balance`, а также бонусы/кэш/кредитный лимит в подсказке). Дополнительно показывается документированный дневной лимит бесплатных моделей (по умолчанию `200` запросов/день для уровня Bronze, настраивается через `options.sandbaseFreeDailyLimit`), 100 бесплатных вызовов подходящих data API в день в подсказке и сброс в 00:00 UTC. Счётчик израсходованных бесплатных запросов SandBase через этот эндпоинт не отдаёт, поэтому показываются только лимит и время сброса. На практике при отрицательном балансе SandBase отклоняет даже `:free`-модели с `insufficient credit`, поэтому значки моделей SandBase следуют балансу для всех моделей.

### OpenCode / OpenCode Go

Плагин читает локальный эндпоинт сервера OpenCode `GET /api/experimental/usage/limits?location[directory]=<workspace>` (те же данные, что у встроенного диалога Usage) и разбирает:

- `go.rolling` — скользящее 5-часовое окно: `percent`, `limited`, `resetsAt`
- `go.weekly` — недельное окно
- `go.monthly` — месячное окно
- `budgets[]` — бюджеты Console (`limit`, `spent`, `resetsAt`)
- `workspace` — имя рабочего пространства

Пример строки: `OpenCode  5ч 0% · нед 100% · мес 100% · сброс 20д 5ч (21.01 10:41)` (обратный отсчёт и дата/время сброса в скобках).
Если исчерпано несколько окон, строка показывает самый поздний сброс среди них (доступ вернётся только после сброса последнего исчерпанного окна), а в подсказке перечислены все окна: процент, исчерпан ли лимит, дата/время сброса и обратный отсчёт. Строка показывается для провайдеров `opencode` и `opencode-go`. Нужен запущенный локальный сервер OpenCode с входом в OpenCode Console.

## Команды

В палитре команд (когда выбран соответствующий провайдер):

- **DeepSeek: обновить баланс**
- **Deploy: обновить баланс**
- **OpenCode: обновить лимиты**
- **OpenRouter: обновить баланс**
- **Agnes AI: обновить баланс**
- **Groq: обновить лимиты**
- **GitHub Copilot: обновить лимиты**
- **SandBase: обновить баланс**
- **Gemini: проверить доступ**

## Безопасность

- Не коммитьте `opencode.json`, API-ключи, cookie и папку `backups/` — они в `.gitignore`.
- Плагин делает только GET-запросы к перечисленным эндпоинтам.
- `deployCookie` — сессионный секрет портала Deploy; храните его как пароль.
- `openrouterApiKey`, `agnesToken`, `googleApiKey`, `groqApiKey`, `githubCopilotToken` и `sandbaseApiKey` — секреты провайдеров; храните их как пароли и не коммитьте.

## Лицензия

[MIT](LICENSE) © 2027 f1devbin

Неофициальный плагин сообщества; не связан с OpenCode, DeepSeek, Deploy, OpenRouter, Agnes AI, Google, Groq, GitHub и SandBase.
