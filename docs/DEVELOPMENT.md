# Разработка

Как устроена работа над проектом: окружение разработчика, порядок работы, правила, цепочка проверок перед коммитом и
команды. Где проект сейчас — `ROADMAP.md`; решения — `DECISIONS.md`; установка — `DEPLOY_WSL2.md`; веб-интерфейс —
`FRONTEND.md`.

## 1. Окружение

- Windows 11 + WSL2 (Ubuntu 24.04), PostgreSQL 16, isolate, systemd. Одна машина — и веб-сервер, и проверка (D-001).
- Дистрибутив изолирован: interop с Windows выключен, `/mnt/c` смонтирован только на чтение — ни читать, ни писать туда.
- Сеть наружу — только через HTTP-прокси на Windows `127.0.0.1:8899` (`HTTP(S)_PROXY`; `NO_PROXY=localhost,127.0.0.1,::1`).
  PostgreSQL, бэкенд и внутренний API — по localhost, мимо прокси. Если pip/apt/git/npm падают с сетевой ошибкой,
  вероятно, прокси на Windows не запущен (`DEPLOY_WSL2.md` §1).
- Python 3.12: виртуальное окружение `.venv` в корне репозитория (`python3 -m venv .venv`,
  `. .venv/bin/activate`, `pip install -r requirements.txt`). Команды ниже — из активированного окружения и из корня.
- Node 24 — через nvm в домашнем каталоге, без sudo (`FRONTEND.md` §1). В неинтерактивной оболочке сначала
  `. ~/.nvm/nvm.sh`.
- Тестовая база: `sudo ./deploy/setup-postgres.sh` один раз пишет `~/.config/judge/test.env` (0600) с
  `JUDGE_TEST_DATABASE_URL` (роль `judge_test`, база `judge_test`); после этого sudo для тестов не нужен.
- Файлы dev-стека — в `~/.cache/judge-blobs`: всегда `export JUDGE_BLOB_DIR=$HOME/.cache/judge-blobs` для dev_seed,
  judgectl и smoke на judge_test (`/tmp` очищается при перезапуске WSL, а база ссылается на блобы).

### Dev-стек веб-интерфейса с нуля

Секреты dev-стека — в `~/.config/judge/dev.env` (0600, вне репозитория, рядом с `test.env`): `JUDGE_SECRET_KEY`
(ключ Fernet), `UI_STUDENT_PASSWORD`, `UI_ADMIN_PASSWORD`, `UI_ADMIN_TOTP_FILE` (секрет TOTP `ui-admin`, 0600). На
экран они не выводятся; scratchpad для них не годится (пропадает).

```bash
.venv/bin/python deploy/dev/dev-accounts.py     # учётки ui-student и ui-admin на judge_test; dev.env; идемпотентно
.venv/bin/python deploy/dev/totp-code.py        # текущий код TOTP ui-admin (только код)
deploy/dev/dev-stack.sh start                   # public :8000, internal :8002, воркер local, Vite :5173
deploy/dev/dev-stack.sh status | stop           # stop — kill по сохранённым PID
```

- `dev-accounts.py` всегда берёт базу из `JUDGE_TEST_DATABASE_URL` файла `test.env` (не `judge_test` — отказ), чужой
  `DATABASE_URL` не читает. Меняет только то, что не совпадает: пароль, который больше не подходит, задаётся заново
  (сеансы этого пользователя завершаются); секрет TOTP, который ключ не расшифровывает или который не совпадает с
  файлом, выпускается заново. Без изменений печатает «unchanged». Пароли — в `dev.env`; для приложения-аутентификатора —
  QR `~/.config/judge/ui-admin-totp.png` (0600).
- Вход: `http://localhost:5173` (не `127.0.0.1`: другой Origin — 403 `origin_not_allowed`), `ui-student` /
  `UI_STUDENT_PASSWORD`, `ui-admin` / `UI_ADMIN_PASSWORD` + код `totp-code.py` (код принимается один раз — следующий
  вход ждёт следующих 30 с).
- `dev-stack.sh start [public] [internal] [worker] [vite]` — без имён все четыре. Воркер — небезопасный бэкенд `local`
  без песочницы (`JUDGE_ALLOW_UNSAFE_LOCAL=1 JUDGE_DEV=1`, D-065), только здесь; его токен —
  `~/.config/judge/ui-dev-worker-token` (создаётся при первом старте, `ui-dev-<время>`). PID и логи — в каталоге
  `mktemp` под `~/.cache/judge-dev`, его путь — в `~/.cache/judge-dev/current`.
- **Данные для экранов** — `deploy/dev/ui-data.sh` (dev-стек должен быть остановлен: сценарий сам поднимает
  внутреннее API и воркер и гасит их по PID). Всё пишется путями админа и ученика: `judgectl problem import`,
  `material create`, `group create/add`, `contest apply/publish`, `dev_seed --contest` (`--login ui-student`,
  `--answers-file` для задач без кода); база только читается — чтобы понять, что уже есть, и дождаться проверки.
  Идемпотентно: тот же пакет — «already exists», тот же `contest.yaml` — «no changes», блок посылок ученика в контесте
  пропускается, если у него там уже есть посылки; последняя строка — `nothing to change` или что изменилось. Состав —
  `deploy/dev/ui-data/` (пакеты `ui-verdicts`, `ui-files-io`, `ui-multifile`, решения на каждый вердикт, контесты
  `ui-*`, ответы квизов); коды приглашения — `~/.config/judge/ui-data.txt` (0600). Последним
  шагом при остановленном воркере уходят две посылки `ui-student` в задачу D контеста `ui-running`: они «в очереди»,
  пока воркер не запущен (`dev-stack.sh start public vite` — стек без воркера).
- **Времена контестов `ui-*`.** Новый контест получает времена относительно «сейчас» (идёт — год, предстоит — через
  месяц, кончился — несколько дней назад, у задач `ui-running`: B — срок прошёл, E — срок впереди, H — откроется
  ближе к концу); повторный запуск сохраняет уже применённые времена. Когда состояние устарело — личное окно
  `ui-personal-started` закрылось, `ui-upcoming` уже начался, срок задачи E прошёл, `ui-running` близок к концу, —
  `deploy/dev/ui-data.sh --refresh-times`: пересчитывает только то, что выпало из задуманного состояния (окно
  `ui-personal-started` продлевается длительностью, начало ученика не трогается), и применяет через
  `judgectl contest apply`. Обычный запуск по-прежнему ничего не меняет.
- **Снова «не начат» в `ui-personal`.** Нажатие «Начать» не отменить: ни у админа, ни в `judgectl` такого пути нет,
  а таблицы сценарий не правит. Поэтому `ui-data.sh --refresh-times`, если `ui-student` уже начал текущее поколение,
  переименовывает его в «Витрина: личный таймер (старая копия)», архивирует (`judgectl contest apply` и
  `contest archive`) и создаёт следующее — `ui-personal-r2`, `-r3`, … с теми же задачами и посылками соперников.
  Старая копия остаётся в списке ученика как «только ваши результаты».
- **Данные dev живут в схеме `public` базы `judge_test`.** `tests/pg` их не затирает: каждый класс работает в своей
  одноразовой схеме `t_<время>_<hex>` (`m_…` у миграций), чистит `TRUNCATE` только в ней, уборка прерванных прогонов
  удаляет только схемы этого формата, блобы тестов — во временных каталогах. Если данные всё же пропали (сброс базы,
  `check-reset-db.sh`, ручная правка), — повторить `dev-accounts.py` и `ui-data.sh`: они идемпотентны.

## 2. Порядок работы

- Проект делится на модули (`ROADMAP.md`), модуль — на сессии, сессия — на этапы. Каждый модуль — в своей ветке
  `module-*` от `master`; готовый модуль сливается в `master` через `git merge --no-ff` и получает аннотированную метку
  `module-…-done`.
- **Этап = один коммит** с одним логическим изменением. После каждого этапа — отчёт и остановка до одобрения.
- Сессия начинается с этапа 0 — плана без изменений. Крупная сессия делится на части a/b; в конце части пишется
  сводка состояния, с которой начинается следующая.
- Документация меняется в том же коммите, что и поведение. В конце сессии обновляется `ROADMAP.md`.
- Push в `testing-system` делает владелец (SSH через прокси, `DEPLOY_WSL2.md` §1).
- Документы и README — по-русски; код, комментарии, docstring и сообщения коммитов — по-английски.

## 3. Правила

- **Решения** — в `DECISIONS.md`, новая запись `D-NNN` в конец, номера подряд. Старые записи не переписываются:
  изменённое решение получает новую запись со ссылкой, у старой меняется только статус («заменено D-NNN»).
- **Схема базы** — только через Alembic: после правки `models.py` — `alembic revision --autogenerate` и ручная
  проверка файла (общие enum-типы и `WHERE` частичных индексов autogenerate не видит); `tests/pg/test_migrations_pg.py`
  сверяет миграции с моделями. Руками схему не меняют.
- **Тесты бэкенда** — `unittest`; фронтенда — `vitest` (`FRONTEND.md`).
- **Пакеты** — только согласованные; версии закрепляются точно (`requirements.txt`, `package-lock.json` +
  `save-exact`). Новая версия ставится, только если ей не меньше 7 дней с выхода; исключение — исправление
  уязвимости, причина записывается в `DECISIONS.md`.
- **Секреты** не выводятся на экран: токены и ключи — только в файлы (`umask 077`, 0600). Если токен всё же попал в
  вывод — сразу отозвать и выпустить новый (`DEPLOY_WSL2.md` §9).
- **sudo и systemd** — не из сценариев разработки: команды, которым нужен root, оформляются списком с объяснением и
  выполняются владельцем.
- **Проверки с живыми процессами** — без удалений: процесс запускается в фоне, его PID пишется во временный файл
  (`mktemp`), проверка — `curl`, остановка — `kill` по этому PID.
- **Откат установки** — только из дампа: шаг 0 любого обновления — `pg_dump -Fc`, откат — `dropdb` и
  `pg_restore --create` через stdin, никогда `pg_restore --clean` (`DEPLOY_WSL2.md` §6 «Откат обновления», D-064).
- В сообщениях коммитов и в репозитории нет служебных пометок инструментов, которыми пользуется разработчик.

## 4. Проверки перед коммитом

Коммит — только после зелёного прогона проверок своего уровня. В отчёте этапа — какие проверки прогнаны и почему
этого достаточно (для `tests/pg` — какие модули и почему они). Уровни (D-107):

| Что менялось | Проверки |
|---|---|
| только документы | без тестов; проверить ссылки и форматирование |
| только `frontend/` | `npm run check`; при изменениях сборки или интерфейса — ещё `npm run build && npm run size` |
| бэкенд | `tests` без базы (≈ 2 мин) всегда + `tests/pg` только затронутых модулей; `python tools/gen-openapi.py --check`, если менялся API |
| общий код: миграции и модели, auth и сессии, очередь и воркер, конфигурация, общие утилиты | полная цепочка |

**Полная цепочка** обязательна ещё в конце каждой части сессии (перед сводкой a → b) и перед слиянием ветки в `master`:

```bash
python -m unittest discover -s tests -t . \
  && (set -a; . ~/.config/judge/test.env; set +a; python -m unittest discover -s tests/pg -t .) \
  && (cd frontend && npm run check) \
  && git commit ...
```

`tests/pg` выборочно — по модулям: `python -m unittest tests.pg.test_comments_pg tests.pg.test_migrations_pg`
(с `test.env` в окружении).

- Первое звено — **без** `JUDGE_TEST_DATABASE_URL` в окружении: pg-тесты внутри него раздувают процесс, и локальная
  песочница видит ML у всех дочерних процессов через унаследованный `ru_maxrss`.
- После команды тестов в цепочке не ставится пайп (`... | tail && git commit` закоммитит и при падении: побеждает
  код выхода пайпа). Вывод — в файл.
- **Длительность** (декабрь 2026): `tests` ≈ 2 мин, `tests/pg` ≈ 19 мин (пик памяти ≈ 390 МБ), `npm run check` —
  секунды. Поэтому полная цепочка запускается в фоне с выводом во временный файл, и коммит делается после её
  завершения по коду возврата каждого звена:

```bash
LOG=$(mktemp)
( python -m unittest discover -s tests -t . > "$LOG.units" 2>&1; echo "units=$?"
  (set -a; . ~/.config/judge/test.env; set +a; python -m unittest discover -s tests/pg -t . > "$LOG.pg" 2>&1); echo "pg=$?"
  (cd frontend && npm run check > "$LOG.fe" 2>&1); echo "frontend=$?" ) > "$LOG" 2>&1 &
# по завершении: в $LOG все коды = 0 -> git commit; иначе - смотреть $LOG.units / $LOG.pg / $LOG.fe
```

- После изменений в `runner/` или `runner/sandbox/` — ещё `sandbox-check` и `redteam` на настоящем isolate от
  пользователя `judge` (`RUNNER.md`); автотестов у isolate нет.

## 5. Внешний вид — с согласия владельца

Решения о внешнем виде принимает владелец (D-107).

- Этап, который меняет видимое (стили, компоненты, макет, тексты интерфейса, иконки, анимации), перед коммитом
  останавливается: dev-стек запускается в фоне (`FRONTEND.md` §3; PID во временном файле), владелец получает список
  «что открыть и на что смотреть» — адреса (например, `http://localhost:5173/dev/kit`), ширины (375 px и широкий
  экран), обе темы, состояния (пусто, ошибка, загрузка). Коммит — только после одобрения; правки по замечаниям входят
  в тот же коммит.
- Цвета, шрифты, размеры, отступы, анимации и формулировки разработчик не выбирает сам: предлагает 2–3 варианта
  рядом (в `/dev/kit` или на странице), выбирает владелец.
- Бриф стиля — ориентир, а не разрешение: всё, что в нём не определено точно, согласуется.

## 6. Команды

```bash
# Тесты
python -m unittest discover -s tests -t .                                   # без базы
python -m unittest tests.test_units.ScoringTests.test_skipped_is_not_passed # один тест
set -a; . ~/.config/judge/test.env; set +a
python -m unittest discover -s tests/pg -t . -v                             # PostgreSQL, каждый класс в своей схеме

# Миграции (env.py читает DATABASE_URL); локально — схема public базы judge_test
export DATABASE_URL=$JUDGE_TEST_DATABASE_URL
alembic upgrade head && alembic check

# Dev-стек веб-интерфейса (§1): учётки ui-*, код TOTP, процессы
.venv/bin/python deploy/dev/dev-accounts.py && deploy/dev/ui-data.sh && deploy/dev/dev-stack.sh start
.venv/bin/python deploy/dev/totp-code.py

# Dev-стек на judge_test (только для разработки: обе команды меняют данные)
export JUDGE_BLOB_DIR=$HOME/.cache/judge-blobs
JUDGE_DEV=1 PYTHONPATH=.:backend python -m app.dev_seed --count 3
JUDGE_DEV=1 PYTHONPATH=.:backend python -m app.dev_seed --package problems-examples/guess-number --source sol.py
JUDGE_DEV=1 PYTHONPATH=.:backend python -m app.dev_seed --item ID [--text-file F] [--file F]... [--link URL [TITLE]]...
PYTHONPATH=.:backend python -m app.judgectl queue judgements --last 20

# Smoke-сценарии curl-ом (DEPLOY_WSL2.md §9; код выхода = число провалов)
tools/smoke-internal-api.sh TOKEN_FILE [URL]
tools/smoke-public-auth.sh http://127.0.0.1:8000 ORIGIN
tools/smoke-admin-api.sh http://127.0.0.1:8000 ORIGIN
tools/smoke-student-api.sh http://127.0.0.1:8000 ORIGIN
python tools/gen-openapi.py [--check]                 # docs/openapi-admin.json, openapi-student.json

# Задачи и раннер
python tools/validate_problem.py problems-examples/sum-of-two
python -m runner.cli --backend local selfcheck problems-examples/sum-of-two   # local: JUDGE_ALLOW_UNSAFE_LOCAL=1 JUDGE_DEV=1 (D-065)
python -m runner.cli judge problems-examples/sum-of-two sol.cpp [--lang cpp --archive --json]
python -m runner.cli sandbox-check                    # на настоящем isolate
python -m runner.cli redteam

# Воркер и бэкенд
python -m worker run | run-one --index 0 | plan | check | gc
PYTHONPATH=.:backend uvicorn app.internal_main:app --host 127.0.0.1 --port 8002 --timeout-keep-alive 75
PYTHONPATH=.:backend python -m app.maintenance        # reaper
PYTHONPATH=.:backend python -m app.public_main        # нужны JUDGE_SECRET_KEY и JUDGE_PUBLIC_ORIGIN; 127.0.0.1:8000
PYTHONPATH=.:backend python -m app.judgectl …         # консоль владельца (JUDGECTL.md)

# Веб-интерфейс (FRONTEND.md)
. ~/.nvm/nvm.sh
(cd frontend && npm ci && npm run check)              # tsc + eslint + vitest
(cd frontend && npm run dev)                          # http://localhost:5173, /api -> 127.0.0.1:8000
(cd frontend && npm run build)                        # frontend/dist
```

## 7. Принципы продукта

Большая часть продуктовых решений записана в `DECISIONS.md` (D-001…) и в решениях Р1–Р36 спецификации
`MODULE_4A.md` §1; здесь — те, у которых нет своей записи, кратко.

- **Свой проект, с нуля.** Существующие тестирующие системы — только для сравнения; код и документация пишутся так,
  чтобы репозиторий можно было читать как самостоятельный проект.
- **Ученики — 9–18 лет, небольшие группы; языки Python, C, C++**, решения из одного файла и архивом.
- **Типы задач:** ввод/вывод, файлы, интерактивные, проверяющая программа (в стиле testlib), выбор ответа и текстовый
  ответ; новые типы должны добавляться без переделки существующих (`PROBLEM_FORMAT.md`).
- **Тесты открытые и скрытые** (частично, все открыты, все скрыты); содержимое скрытых тестов никогда не попадает к
  ученику — ни в ответах API, ни в отчётах (`PROBLEM_FORMAT.md` §7, `explain.student_view`); админ видит все тесты (Р24).
- **Ученик видит нагрузку системы** (очередь, воркеры; API загрузки — D-067, 4б.1).
- **Телефоны:** многие ученики заходят с телефона — интерфейс и лимиты рассчитаны на это (лимиты файлов — D-097).
- **Доступность из России без VPN:** свой домен `.ru` и Caddy на этой же машине (модуль 6); от Cloudflare Tunnel и
  GitHub Pages отказались.
- **Узнаваемый внешний вид** интерфейса (направление дизайна — в решении этапа 4 сессии 5.1).
