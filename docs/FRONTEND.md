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

Пакеты согласуются с владельцем: новый пакет — только по договорённости (список сессии 5.1 — D-106). Версии
закреплены точно; `npm audit` при установке должен показывать 0 уязвимостей.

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
- Бюджет начального JS — ≈150 КБ gzip; CodeMirror, KaTeX и админка — отдельные чанки (ленивые маршруты).
- `frontend/dist` и `frontend/node_modules` в git не входят.

## 5. Раскладка

```
frontend/
  package.json, package-lock.json, .nvmrc, .npmrc
  tsconfig.json             приложение (src/): strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes
  tsconfig.node.json        vite.config.ts (выполняется в Node)
  vite.config.ts            сборка, dev-прокси, настройки vitest
  eslint.config.js
  index.html                точка входа Vite
  src/
    main.tsx                монтирование React
    App.tsx                 корневой компонент
    *.test.ts               тесты vitest рядом с кодом (логика без DOM)
```
