# Практическая работа №4.1: Потоки, HTTP Range и ZIP на лету

Учебный проект на Node.js и Express с замером потребления памяти потоков, стримингом медиа по `Range` и потоковой генерацией ZIP-архивов.

## Структура проекта

* `benchmark.js` — генерация `tmp/big.log` (50+ МБ) и сравнение сжатия через буфер и `stream/promises` (`pipeline`)
* `server.js` — Express-сервер и маршруты API
* `services/` — вынесенная логика (`safePath.js`, `listFiles.js`, `streamFile.js`, `archiveFiles.js`)
* `public/index.html` — веб-интерфейс плеера и архиватора
* `media/` — тестовые медиафайлы (`.mp4`, `.mp3`, `.webm`)
* `files/` — тестовые файлы для сборки в ZIP
* `docs/` — скриншоты для отчёта

## Запуск

1. Установите зависимости:

```bash
npm install
```

2. Положите тестовый медиафайл в `media/` и пару небольших файлов в `files/`.

3. Запустите замер памяти:

```bash
node benchmark.js
```

4. Запустите сервер и откройте `http://localhost:3000`:

```bash
node server.js
```

## Основные маршруты

* `GET /api/media` — список файлов в `media/`
* `GET /api/stream/:filename` — стриминг с поддержкой `Range` (`206` / `416` / `200`) и защитой от Path Traversal
* `GET /api/files` — список файлов в `files/` (`{ name, size }`)
* `GET /api/archive?files=...` — потоковая сборка `bundle.zip` с добавлением `manifest.txt`
