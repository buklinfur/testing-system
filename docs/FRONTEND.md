# Веб-интерфейс (`frontend/`)

Модуль 5. Одностраничное приложение на Vite + React + TypeScript (strict). Node нужен только на машине разработчика:
собранный `frontend/dist` копирует на установку `deploy/install-wsl.sh`, Node там не ставится. Решения: D-106 (стек и
раскладка), дальше по журналу `DECISIONS.md`.

## 1. Node без sudo

Node 24 LTS через [nvm](https://github.com/nvm-sh/nvm) в домашнем каталоге. Сеть WSL идёт через прокси Windows
(`DEPLOY_WSL2.md` §1): `curl` и `npm` берут `HTTPS_PROXY` из окружения сами.

```bash
curl -fsSL -o /tmp/nvm-install.sh https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh
less /tmp/nvm-install.sh                          # прочитать до запуска
bash /tmp/nvm-install.sh                          # ~/.nvm и три строки в ~/.bashrc
. ~/.nvm/nvm.sh && nvm install 24 && nvm alias default 24
```

`frontend/.nvmrc` = `24` (`nvm use` в каталоге), `package.json` требует Node 24 (`engines`), `frontend/.npmrc` —
`engine-strict=true` (другой Node — отказ `npm ci`) и `save-exact=true` (версии в `package.json` без `^`).

## 2. Установка зависимостей и проверки

```bash
cd frontend
npm ci                  # ровно по package-lock.json
npm run check           # tsc --noEmit (приложение и vite.config.ts) + eslint + vitest
npm run test            # только vitest
```

Полная цепочка (от корня репозитория; первый шаг — без `JUDGE_TEST_DATABASE_URL` в окружении). Когда она нужна, а
когда хватает `npm run check`, запуск в фоне и длительность — `DEVELOPMENT.md` §4 (D-107):

```bash
python -m unittest discover -s tests -t . \
  && (set -a; . ~/.config/judge/test.env; set +a; python -m unittest discover -s tests/pg -t .) \
  && (cd frontend && npm run check)
```

`npm run check` = `check:api` (типы API совпадают с `docs/openapi-*.json`, §6) + `tsc` + eslint + vitest. На этапах,
где меняется сборка или интерфейс, ещё `npm run build && npm run size` (§4).

**Пакеты и версии.** Новый пакет — только по договорённости с владельцем (список сессии 5.1 — D-106, D-108, D-110). Версии
закреплены точно. Новая версия ставится, только если ей **не меньше 7 дней** с выхода (за неделю ломаную версию
обычно успевают отозвать); это касается и транзитивных пакетов, поэтому установка и обновление — с отсечкой по дате:

```bash
npm install --before=<сегодня минус 7 дней, ISO> пакет@версия      # и npm update --before=… для транзитивных
```

Исключение — исправление уязвимости: тогда версия может быть моложе, а причина (GHSA, версии, даты) записывается в
`DECISIONS.md`. `npm audit` должен показывать 0 уязвимостей. Уязвимый транзитивный пакет сначала обновляется внутри
диапазона прямой зависимости (`npm update --before=… имя`); `overrides` в `package.json` — только если иначе нельзя, и
тогда каждый перечисляется здесь. Сейчас `overrides` нет.

### Правила линтера

- typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, правила хуков React (`recommended-latest`).
- **Недоверенный текст — только как текст** (`ADMIN_API.md` §4.1): `dangerouslySetInnerHTML` и присваивание
  `innerHTML` / `outerHTML` — ошибка линтера в `src/`.
- `eslint.config.js` — обычный JS: конфиг на TypeScript требует пакета `jiti`.

## 3. Dev-стек

Браузер открывает **`http://localhost:5173`** (не `127.0.0.1`: от этого зависят Origin и Secure-cookie). Vite отдаёт
интерфейс и проксирует `/api` в публичное приложение на `127.0.0.1:8000`; браузер видит один origin.

```bash
# терминал 1: публичное приложение на тестовой базе (DEPLOY_WSL2.md §9)
set -a; . ~/.config/judge/test.env; set +a
export DATABASE_URL=$JUDGE_TEST_DATABASE_URL JUDGE_BLOB_DIR=$HOME/.cache/judge-blobs
export JUDGE_SECRET_KEY=<ключ Fernet тестового стека> JUDGE_PUBLIC_ORIGIN=http://localhost:5173
PYTHONPATH=.:backend python -m app.public_main

# терминал 2
cd frontend && npm run dev
```

- **Origin.** Прокси Vite не трогает заголовок `Origin` (`changeOrigin` меняет только `Host`), поэтому бэкенд видит
  `http://localhost:5173` — ровно `JUDGE_PUBLIC_ORIGIN` (http разрешён только для `localhost`, `AUTH.md` §9).
- **Cookie `__Host-session`** (`Secure`): Chrome и Firefox принимают Secure-cookie от `http://localhost` (безопасный
  контекст); Safari — нет, поэтому dev — в Chrome или Firefox.
- **IP клиента.** Прокси не добавляет `X-Forwarded-For`; все запросы приходят с 127.0.0.1, и блокировка перебора по IP
  (`AUTH.md` §6) в dev общая на всех.
- Цель прокси — `127.0.0.1`, а не `localhost`: Node сначала пробует `::1`, а uvicorn слушает только IPv4.

## 4. Сборка

```bash
cd frontend && npm ci && npm run build      # → frontend/dist (index.html, assets/, .vite/manifest.json)
```

- Мелкие файлы не встраиваются как `data:` (`build.assetsInlineLimit: 0`): всё лежит файлами в `assets/`, и политике
  CSP не нужен `data:`.
- Бюджет начального JS — **250 КБ gzip** (D-109; было 150, D-106/D-108). Это датчик крупной ошибки — тяжёлая
  библиотека в начальном чанке, — а не цель оптимизации: учеников около десяти. CodeMirror, KaTeX и админка — всё
  равно отдельные чанки (ленивые маршруты). `npm run size` (`scripts/size.mjs`) читает `dist/.vite/manifest.json`,
  складывает gzip входного чанка и всех его статических импортов (ленивые не считаются) и завершается с кодом 1 сверх
  бюджета. Декабрь 2026, этап 2: 103 КБ — почти всё React, React DOM и React Router.
- `frontend/dist` и `frontend/node_modules` в git не входят.

**Отдача на установке** (D-109, `backend/app/frontend.py`). Сборку делает разработчик (`npm ci && npm run build`, от
себя, не root); `deploy/install-wsl.sh` без `frontend/dist/index.html` отказывает до любых изменений в `/opt/judge`, а
иначе копирует `dist` в `/opt/judge/frontend/dist` (root, файлы 0644). Публичное приложение отдаёт его, если задан
`JUDGE_FRONTEND_DIST` (`backend.env`); не задан — только API (тесты, dev-стек); задан без `index.html` — отказ старта.
Интерфейс и API — один origin, CORS не нужен.

| Путь (только GET и HEAD) | Ответ |
|---|---|
| `/assets/<файл>` | файл, `Cache-Control: public, max-age=31536000, immutable`; нет файла — 404 (старая страница, просящая прежний чанк, получает ошибку, а не HTML вместо JavaScript) |
| файл корня `dist` (`/favicon.ico`, `/robots.txt`, `/index.html`) | файл, `no-cache` |
| последний сегмент с расширением `.ico .png .svg .webmanifest .txt .js .css .map`, файла нет | 404 |
| `/api…`, `/internal…`, `/docs…`, `/redoc`, `/openapi.json` | не отдаётся никогда: отвечает роутер API (404/405 JSON) |
| любой другой путь | `index.html`, `no-cache` — путь разбирает роутер интерфейса |

Правило 404 — по расширению, а не по любой точке: в логинах точка допустима (`ivan.petrov`, `models.LOGIN_PATTERN`),
в slug контестов, задач, материалов и метках задач — нет. Другие методы вне API идут в роутер (404). Скрытые файлы
(`.vite/manifest.json`), `..`, ссылки за пределы `dist` не отдаются.

Заголовки (через `setdefault`: свой заголовок ответа не перебивается — у файлов из `content_files` остаётся
`CSP: sandbox`): `Referrer-Policy: no-referrer` и `X-Content-Type-Options: nosniff` на всех ответах публичного
приложения; пока отдаётся интерфейс — ещё `Content-Security-Policy: default-src 'self'; style-src 'self'
'unsafe-inline'; img-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`.
Скриптов не из своих файлов нет (нет `script-src` — действует `default-src 'self'`), `data:` не нужен
(`assetsInlineLimit: 0`), `blob:` — для предпросмотра выбранных фото. В dev (Vite) CSP нет.

## 5. Раскладка

```
frontend/
  package.json, package-lock.json, .nvmrc, .npmrc
  tsconfig.json             приложение (src/): strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes
  tsconfig.node.json        vite.config.ts (выполняется в Node)
  vite.config.ts            сборка, dev-прокси, настройки vitest
  eslint.config.js
  index.html                точка входа Vite
  scripts/
    api-types.mjs           типы API из docs/openapi-*.json (npm run gen:api / check:api)
    size.mjs                размер начального JS (npm run size)
  src/
    main.tsx                монтирование React: QueryClientProvider, RouterProvider (React Router, библиотечный режим)
    App.tsx                 корневой компонент
    api/                    всё общение с сервером (§6)
      generated/            student.ts, admin.ts — сгенерированы, руками не правятся, линтер их не проверяет
    dev/kit/                /dev/kit — эскизы и образцы вида, только dev-сервер (D-110, STYLE_BRIEF.md)
    *.test.ts               тесты vitest рядом с кодом (логика без DOM)
```

## 6. API: типы, клиент, загрузки, опрос

**Типы** (D-108). `docs/openapi-student.json` и `docs/openapi-admin.json` пишет бэкенд (`python tools/gen-openapi.py`);
`npm run gen:api` превращает их в `src/api/generated/{student,admin}.ts` (`openapi-typescript`), `npm run check:api`
сверяет и падает, если файлы устарели. Изменение API = в одном коммите бэкенд, `docs/openapi-*.json` и
`src/api/generated/*`. Ручных типов ответов во фронтенде нет. Ответ без схемы (`{}`) приходит как `unknown`;
таких операций всё меньше: храповик `tests/test_openapi_units.py` (`EMPTY_SCHEMA_ALLOWED`) требует, чтобы список
операций с пустой схемой 2xx совпадал с фактом, — новая операция без схемы и забытая строка после появления схемы
одинаково роняют тест. К концу модуля 5 в списке не должно остаться путей, которые читает интерфейс.

**Клиент** — `src/api/client.ts`: `studentApi` и `adminApi` (`openapi-fetch`) и функция `data()`, которая возвращает
данные или бросает `ApiError`. Каждый запрос проходит одно место (`createSend`):
- `credentials: same-origin`; `X-CSRF-Token` — на `POST`/`PUT`/`PATCH`/`DELETE` (`csrf.ts`); токен берётся из каждого
  ответа, где есть `csrf_token` (вход, TOTP, QR, `me`, смена пароля, профиль, `GET /api/admin/me`);
- ответ не 2xx → `ApiError {status, code, message, problems, retryAfterS, extra}` (`errors.ts`): `code` — `detail`
  сервера, `retryAfterS` — `retry_after_s` тела или `Retry-After`; сеть — `status 0`, `network_error`; отмена запроса
  (`AbortError`) проходит как есть;
- 401 вне `/api/auth/*` — событие «сессии нет» (`session-events.ts` `onSignedOut`), токен CSRF забывается; оболочка
  ведёт на вход. 401 самого входа (неверный пароль) событием не считается;
- 403 `csrf_token_required` — один раз `GET /api/auth/me`, новый токен, тот же запрос ещё раз (тело запроса копируется
  до отправки); второй отказ — ошибка.

**Загрузки** — `src/api/upload.ts`: `XMLHttpRequest` ради прогресса отправки, сырое тело с его `Content-Type`, имя —
`?name=` через `encodeURIComponent` (сервер разбирает строку запроса сам, `+` для него — пробел), `AbortSignal`.
Размер сверяется с лимитом **до** отправки (`413 file_too_large`, `extra.local = true`): фото больше лимита не должно
минутами уходить по мобильной сети, чтобы получить отказ. CSRF, ошибки, 401 и повтор после `csrf_token_required` —
как у клиента.

**Запросы** — `src/api/query.ts` (`QueryClient` TanStack Query): повтор только сети и 5xx, не больше двух раз
(1 с, 2 с); 4xx не повторяются — тот же запрос получит тот же отказ. Мутации не повторяются.

**Опрос** — все интервалы в `src/api/polling.ts`: посылка — по `poll_after_s` сервера (2–10 с, `STUDENT_API.md`
«Опрос»; нет поля — опрос окончен), таблица результатов и индикатор загрузки — 20 с (`STANDINGS_MS`, `LOAD_MS`). После
ошибок интервал удваивается до 2 минут; на скрытой вкладке опроса нет. В `useQuery`:
`refetchInterval: every(...)`, `refetchIntervalInBackground: false`.
