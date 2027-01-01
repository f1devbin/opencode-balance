# OpenCode Balance

[English](README.md) | Русский

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**OpenCode Balance** — плагин для [OpenCode Desktop](https://opencode.ai), который показывает **баланс API, баланс кредитов и израсходованные лимиты** выбранного в композере провайдера прямо под строкой ввода (`window.bottom`).

Строка обновляется и запрашивает данные только пока выбран соответствующий провайдер: **DeepSeek** (баланс API в USD и CNY), **Deploy** (баланс кредитов в USD), **OpenRouter** (баланс кредитов в USD), **Agnes AI** (баланс аккаунта в USD) и **OpenCode / OpenCode Go** (лимиты за 5 часов, неделю и месяц: сколько израсходовано и когда сброс).

> Ключевые слова: opencode plugin, opencode desktop, balance widget, API balance, credit balance, usage limits, rate limits, reset time, quota, DeepSeek balance, Deploy balance, OpenRouter balance, Agnes AI balance, OpenCode Go limits.

## Возможности

| Провайдер (`providerId`) | Что показывается | Источник данных |
|---|---|---|
| [**DeepSeek**](https://platform.deepseek.com/) — платные модели (`deepseek`) | Баланс в USD и CNY (например `$0.00 · ¥-0.01`); предупреждение, если аккаунт недоступен | `GET https://api.deepseek.com/user/balance` по API-ключу DeepSeek |
| [**Deploy**](https://portal.deploy.com/) (`deploy`) | Баланс кредитов в USD (например `$59.68`) | `GET https://ajax-portal.deploy.com/api/organization/<orgId>/balance` с cookie `hive-portal-production` |
| [**OpenRouter**](https://openrouter.ai/) (`openrouter`) | Баланс кредитов в USD (например `-$0.14`); кредиты и расход в подсказке | `GET https://openrouter.ai/api/v1/credits` по API-ключу OpenRouter |
| [**Agnes AI**](https://platform.agnes-ai.com/) (`agnes`) | Баланс аккаунта в USD (например `$0.00`); пополнение и бонусы в подсказке | `GET https://platform-backend.agnes-ai.com/api/user/balance` с токеном сессии платформы (`Authorization: Bearer ...`) |
| [**OpenCode / OpenCode Go**](https://opencode.ai/console) (`opencode`, `opencode-go`) | Процент использования лимитов 5ч / неделя / месяц, признак исчерпания, ближайшее время сброса, бюджеты Console (если есть) | Локальный сервер OpenCode: `GET /api/experimental/usage/limits` |

- Строка **скрыта и запросы не идут**, если выбран другой провайдер или бесплатная модель DeepSeek.
- При возврате на провайдера данные обновляются сразу; дальше — раз в 60 секунд по умолчанию.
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
           "agnesToken": "ваш-токен-сессии-agnes"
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
| `openrouterRefreshSeconds` | = `refreshSeconds` | Период обновления OpenRouter, не менее 15 с |
| `agnesToken` | — | Токен сессии платформы Agnes AI из `localStorage.token` в браузере (или строка `Bearer ...`); без него строка показывает «нет токена» |
| `agnesEndpoint` | `https://platform-backend.agnes-ai.com/api/user/balance` | Эндпоинт баланса Agnes AI |
| `agnesRefreshSeconds` | = `refreshSeconds` | Период обновления Agnes AI, не менее 15 с |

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

Ключ создаётся в [настройках OpenRouter](https://openrouter.ai/settings/keys) и указывается в `options.openrouterApiKey`. Плагин запрашивает `GET https://openrouter.ai/api/v1/credits` и показывает доступный баланс как `total_credits - total_usage`. Отрицательный баланс на бесплатном тарифе подсвечивается предупреждением; в подсказке отдельно выводятся кредиты и расход.

### Agnes AI

У Agnes AI нет API-ключа для реального баланса аккаунта: интерфейс платформы получает его через `platform-backend.agnes-ai.com/api/user/balance` с токеном сессии:

1. Войдите на [platform.agnes-ai.com](https://platform.agnes-ai.com) и откройте Billing → Balance.
2. DevTools → **Application → Local Storage → `https://platform.agnes-ai.com`** → скопируйте значение `token`.
3. Вставьте в `options.agnesToken` (плагин также принимает строку `Bearer ...`).

Эндпоинт возвращает суммы в минорных единицах (`total_minor`, `topup_balance_minor`, `bonus_balance_minor`); плагин переводит их в USD и показывает пополнение и бонусы в подсказке. Токен сессии — секрет и со временем истекает: при `HTTP 401` скопируйте свежий `token` из браузера и обновите опцию.

### OpenCode / OpenCode Go

Плагин читает локальный эндпоинт сервера OpenCode `GET /api/experimental/usage/limits?location[directory]=<workspace>` (те же данные, что у встроенного диалога Usage) и разбирает:

- `go.rolling` — скользящее 5-часовое окно: `percent`, `limited`, `resetsAt`
- `go.weekly` — недельное окно
- `go.monthly` — месячное окно
- `budgets[]` — бюджеты Console (`limit`, `spent`, `resetsAt`)
- `workspace` — имя рабочего пространства

Пример строки: `OpenCode  5ч 0% · нед 100% · мес 100% · сброс 2д 6ч`.
В подсказке — каждое окно: процент, исчерпан ли лимит, дата/время сброса и обратный отсчёт. Строка показывается для провайдеров `opencode` и `opencode-go`. Нужен запущенный локальный сервер OpenCode с входом в OpenCode Console.

## Команды

В палитре команд (когда выбран соответствующий провайдер):

- **DeepSeek: обновить баланс**
- **Deploy: обновить баланс**
- **OpenCode: обновить лимиты**
- **OpenRouter: обновить баланс**
- **Agnes AI: обновить баланс**

## Безопасность

- Не коммитьте `opencode.json`, API-ключи, cookie и папку `backups/` — они в `.gitignore`.
- Плагин делает только GET-запросы к перечисленным эндпоинтам.
- `deployCookie` — сессионный секрет портала Deploy; храните его как пароль.
- `openrouterApiKey` и `agnesToken` — секреты провайдеров; храните их как пароли и не коммитьте.

## Лицензия

[MIT](LICENSE) © 2027 f1devbin

Неофициальный плагин сообщества; не связан с OpenCode, DeepSeek, Deploy, OpenRouter и Agnes AI.
