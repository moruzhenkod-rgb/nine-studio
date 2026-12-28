# Nine Studio

Личный сайт-портфолио senior full-stack разработчика со скрытой панелью управления и Telegram-ботом.
Интерфейс на русском и немецком.

## Что внутри

**Публичный сайт**
- Первый экран, «Обо мне» со стеком технологий, услуги и этапы работы
- Проекты со скриншотами и галереей
- Отзывы гостей с модерацией (гость вводит только имя)

**Панель управления** (в стиле «командного центра»)
- Обзор дня: фокус, неделя, свежие идеи, отзывы на проверке
- Задачи с группировкой по срокам и быстрым добавлением строкой: «сдать отчёт завтра в 15 срочно»
- Идеи, проекты со скриншотами, модерация отзывов, пользователи бота
- Палитра команд `Ctrl+K` и горячие клавиши
- Живые обновления без перезагрузки (Server-Sent Events)

**Telegram-бот**
- Команды обычными словами, без «/»: `Задача …`, `Идея …`, `Напомни …`, `Сегодня`, `Готово 2`, `Перенести …`
- Напоминания о сроках, утренняя сводка, уведомления о новых отзывах
- Закреплённая шпаргалка команд

**Безопасность**
- Администратор регистрируется сам на `/setup` по одноразовому ключу из консоли сервера
- Вход в два шага: пароль + код из Telegram, кнопка «Это не я»
- Пароли — scrypt, сессии на сервере (можно завершить), защита от перебора с блокировкой
- Демо ZITAT (`demos/docs`): чат по документам. Две открытые модели (multilingual-e5-small, bge-reranker-v2-m3) в своём контейнере без выхода в интернет. Для локального запуска: `cd demos/docs/api && npm ci && npm run models && npm start` (скачается около 720 МБ)
- CI/CD: `.github/workflows/ci.yml` проверяет сайт и все демо; если на `main` всё прошло, двигает ветку `production`. Сервер раз в минуту забирает её сам (`deploy/autodeploy.sh`, таймер `nine-studio-deploy.timer`), проверяет страницы и откатывается, если они не отвечают. История: `/releases/`. Журнал на сервере: `journalctl -u nine-studio-deploy`
- Счётчик посещений без cookie и без IP-адресов (`lib/visits.js`, база `visits.db` рядом с `db.json`): раздел «Посещения» в админке, ссылка с меткой `/?from=threads`. Тесты: `npm test`
- Проверка источника запросов (CSRF), Content-Security-Policy и другие заголовки
- Журнал безопасности в настройках

## Стек

Node.js 22, Express 4, чистый JavaScript без сборки, данные в JSON-файле.

## Запуск

```bash
npm install
cp .env.example .env    # заполните SESSION_SECRET длинной случайной строкой
npm start               # http://localhost:3000
```

При первом запуске сервер напечатает **ключ регистрации**. Откройте `/setup`, введите ключ, логин и пароль.
Потом в разделе Telegram панели подключите бота (токен от @BotFather) и привяжите свой аккаунт.

Вход в панель на сайте не виден: три быстрых клика по логотипу (на телефоне — долгое нажатие) или адрес `/login`.

### Забыли пароль или потеряли доступ к Telegram

Остановите сервер и выполните:

```bash
npm run reset-admin -- --yes
```

Задачи, идеи, проекты и бот сохранятся; зарегистрируйтесь заново на `/setup`.

## Настройки (.env)

| Переменная | Зачем |
|---|---|
| `PORT` | Порт сервера (по умолчанию 3000) |
| `SESSION_SECRET` | Подпись гостевых cookie |
| `DATA_DIR` | Другая папка с данными (по умолчанию `data/`) |
| `TRUST_PROXY`, `COOKIE_SECURE` | Для работы за nginx/Cloudflare по HTTPS: `1` |

Папка `data/` (база и скриншоты) и `.env` в репозиторий не попадают.

## Структура

```
server.js            сервер и API
lib/security.js      регистрация, вход, сессии, защита
lib/telegram.js      бот
lib/when.js          разбор дат из текста («завтра в 15»)
lib/db.js            хранение данных
views/               админка, вход, регистрация
public/              публичный сайт, стили, скрипты, переводы
scripts/             служебные команды
deploy/              настройка сервера: systemd, nginx, скрипт установки
```

## Сервер (продакшен)

Сайт: https://ninestudio.atas-team.com (старый адрес ip87-106-91-54.pbiaas.com перенаправляет сюда).
Работает в Docker-контейнере `ninestudio` за общим nginx (сеть `docker_atas-net`):

- код: `/srv/nine-studio`, данные: `/srv/nine-studio-data`, настройки: `/srv/nine-studio.env`
- nginx: блоки `NINE STUDIO` в `/srv/atas/nginx/default.conf`, сертификат Let's Encrypt продлевает контейнер certbot
- `default.conf` подключён в контейнер nginx как отдельный файл: правьте его так, чтобы файл не пересоздавался (не `sed -i`), иначе nginx увидит изменения только после `docker restart docker-nginx-1`

Обновить сайт после `git push`:

```bash
cd /srv/nine-studio && git pull && docker compose -f deploy/docker-compose.yml up -d --build
```

`deploy/setup-server.sh` — для чистого сервера без своего nginx; на сервере с общим nginx не запускать.

## Демо-проекты

Исходники лежат в `demos/`, собранные файлы попадают в `public/demos/` (в git их нет: Docker собирает их сам, прогоняя тесты).

- `demos/konfigurator` — KORPUS, 3D-конфигуратор мебели (Vue 3, TypeScript, Tailwind, Three.js). Адрес: `/demos/konfigurator/`. Расчёт деталей и цены — в `src/model.ts`, сцена — в `src/scene.ts`.
- `demos/cafe` — PAUZA, Telegram Mini App для кафе (React, TypeScript, Express). Адрес: `/demos/cafe/`, API: `/api/cafe`. Меню и цены — `shared/menu.ts` (общие для приложения и сервера), заказы и бот — `server/`. Заказы живут в памяти два часа. Бот подключается на сервере: `bash deploy/connect-cafe-bot.sh`.
- `demos/booking` — KANTE, онлайн-запись: `web` (React, TypeScript) и `api` (NestJS, GraphQL, WebSocket). Адрес: `/demos/booking/`. API работает в отдельном контейнере `ninestudio-booking`, сайт передаёт ему запросы `/api/booking` (`lib/proxy.js`). Правила расписания — `api/src/schedule.ts`; у каждого посетителя своё расписание в памяти.
- `demos/sales` — BILANZ, аналитика продаж: `web` (React, TypeScript, графики на SVG без библиотек) и `api` (Python, FastAPI). Адрес: `/demos/sales/`. Заказы лежат в MongoDB, готовые отчёты и ограничение частоты запросов — в Redis. Продажи придуманы: `api/app/generate.py`, каждую ночь добавляется новый день. Тесты: `python -m pytest` в `api` (без базы — `NO_DB=1`).
- `demos/status` — PULS, страница статуса: `web` (Vue, TypeScript) и `api` (Node.js без сторонних пакетов, SQLite). Адрес: `/demos/status/`. Каждые 30 секунд проверяет сайт и остальные демо по их обычным адресам, новости приходят на страницу по Server-Sent Events. Правила сбоя — `api/src/watch.ts`. История хранится в томе `status-data`.

```
cd demos/konfigurator   # или demos/cafe
npm install
npm run dev      # разработка
npm test         # тесты расчёта
npm run build    # сборка в public/demos/konfigurator
```
