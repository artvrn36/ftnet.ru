# Task 5 report — project truth and full verification

Статус: DONE

## Результат и границы

Проектная документация синхронизирована с проверенной локальной реализацией
карты реальных контуров субъектов. Зафиксированы:

- Natural Earth Admin-1 `5.1.1`;
- SHA-256 исходника
  `22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5`;
- 85 субъектов;
- допуск Douglas–Peucker `0.15`;
- размер `prototype/assets/russia-regions.js` — `412217` байт;
- исключение `RU-X01~`;
- исправление названия `RU-ALT` на «Алтайский край»;
- сохранение исходных идентификаторов `UA-40` и `UA-43`;
- односторонняя локальная генерация без runtime-картографического провайдера.

Реальные партнёрские данные, статусы, цвета, адреса, индивидуальные зоны
обслуживания, доступность форматов франшизы, реальные трассы,
production-картография/provider, юридическое согласование территориального
представления и production-перенос оставлены нереализованными.

Исходный код, HTML, CSS, тесты и сгенерированный asset в Task 5 не изменялись.
Push, PR, merge, rebase, deploy и удаление worktree не выполнялись.

## Изменённые файлы

- `prototype/README.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/PROJECT_STATUS.md`
- `AGENTS.md`
- `docs/superpowers/specs/2026-07-28-ftnet-real-region-map-design.md`
- `.superpowers/sdd/2026-07-28-ftnet-real-region-map/task-5-report.md`

## Автоматические и структурные проверки

1. `node --test prototype/tests/*.test.js`
   - PASS: 34 теста, 34 успешно, 0 ошибок, 0 пропусков.
2. `node --check scripts/build-russia-regions.js`
   - PASS: exit code 0.
3. `node --check prototype/assets/russia-regions.js`
   - PASS: exit code 0.
4. `node --check prototype/assets/site.js`
   - PASS: exit code 0.
5. Поиск
   `fetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|geolocation|localStorage|sessionStorage|indexedDB|https?://`
   в `prototype/partners/map.html`, `prototype/assets/russia-regions.js` и
   `prototype/assets/site.js`
   - найден только `http://www.w3.org/2000/svg` как строка SVG namespace в
     `site.js`; runtime-сетевых, геолокационных, storage- или tracking API не
     найдено.
6. `rg -n 'onsubmit="return false"' prototype`
   - подтверждены четыре HTML-формы-заглушки; дополнительное совпадение
     находится только в документации `prototype/README.md`.
7. Дополнительный HTML-only поиск форм
   `rg -n 'onsubmit="return false"' prototype --glob '*.html'`
   - PASS: ровно 4 формы.
8. Read-only Node-проверка всех HTML:
   - PASS: 24 HTML-файла;
   - PASS: 499 локальных `href`/`src` разрешаются;
   - PASS: на всех 24 страницах ровно один `<h1>`.
9. `wc -c prototype/assets/russia-regions.js`
   - `412217` байт.
10. Чтение CommonJS-экспорта asset:
    - PASS: `sourceVersion=5.1.1`;
    - PASS: правильный SHA-256;
    - PASS: `count=85`, фактическая длина массива 85;
    - PASS: `simplifyTolerance=0.15`;
    - PASS: `excludedIds=["RU-X01~"]`;
    - PASS: `nameOverrides={"RU-ALT":"Алтайский край"}`.
11. `git diff --check`
    - PASS: ошибок пробелов и конфликтных маркеров нет.
12. Проверка scope:
    - полный diff от `7f81ecd` содержит только согласованные файлы реализации,
      тестов, плана и документации;
    - из GeoJSON отслеживается только компактный тестовый fixture
      `prototype/tests/fixtures/natural-earth-russia-sample.geojson`;
    - отслеживаемых `.env` или их локальных вариантов нет;
    - полный исходный Natural Earth GeoJSON в репозиторий не добавлен.

## Ручной браузерный QA

По evidence root-agent, полученному через временный loopback-сервер без
изменения файлов репозитория:

- desktop и ширины 979, 559 и 390 px отрисованы без горизонтального
  переполнения;
- отрисованы 85 SVG-контуров и 7 нейтральных демонстрационных маркеров;
- выбор Москвы через список выбрал `RU-MOS`, установил
  `aria-pressed="true"`, открыл панель, перевёл фокус на её H2 и применил
  красный контур толщиной 4 px;
- закрытие панели вернуло фокус в список;
- zoom изменил масштаб с 1 до 1.25, reset вернул 1, стрелки переместили
  увеличенную карту;
- предупреждений и JavaScript-ошибок в консоли не было;
- отдельный запрос отсутствующего favicon временным сервером не относится к
  JavaScript карты.

## Недоступные или невыполненные проверки

- прямой `file://`: заблокирован политикой тестового браузера;
- `prefers-reduced-motion`: вручную не проверен;
- JavaScript-disabled fallback: вручную не проверен;
- touch: вручную не проверен;
- cross-browser QA: не выполнен;
- полный визуальный/accessibility/SEO QA всех страниц: не входит в Task 5.

## Оставшиеся риски

- de facto-представление Natural Earth не является юридически официальным;
- исходные идентификаторы `UA-40` и `UA-43` требуют отдельного юридического и
  репутационного решения перед production;
- малые субъекты доступны через список, но удобство pointer/touch-попадания на
  целевых устройствах не подтверждено;
- реальные партнёрские и коммерческие данные отсутствуют;
- production-источник, provider, обновление данных, redirects и перенос в
  Tilda не определены;
- локальный `file://`, reduced motion, no-JS, touch и cross-browser сценарии
  остаются непроверенными вручную.

## Git-состояние

Рабочая ветка: `codex/ftnet-real-region-map`.

Task 5 был зафиксирован commit
`4e63de1cb82fad365d22561a7bf530c84ac49058` (`4e63de1`,
`docs: record verified region map implementation`). После этого commit
отслеживаемые файлы были чистыми; `git status --short` содержал только два
несвязанных пользовательских пути, не включённых в commit:

```text
?? .conventions/
?? "PROJECT_STATUS 2.md"
```

## Fix wave 1 после task review

Исправлены три фактических несоответствия:

- спецификация приведена к реальному контракту генератора: непустые
  `iso_3166_2` и `name_ru` обязательны, иначе генерация завершается ошибкой;
  fallback Natural Earth ID и локального словаря нет, единственный override
  имени — `RU-ALT`;
- браузерный evidence исправлен: через список выбиралась Москва (`RU-MOS`), а
  не Московская область (`RU-MOW`);
- Git audit trail заменён с ожидаемого состояния на фактически проверенные
  commit и status.

Focused-проверки после правок:

- `node --test prototype/tests/russia-regions-generator.test.js
  prototype/tests/russia-regions-data.test.js` — PASS: 15/15;
- CommonJS-проверка названий — PASS: `RU-MOS=Москва`,
  `RU-MOW=Московская область`;
- поиск устаревшего fallback-контракта и неверного browser evidence — PASS,
  совпадений в изменённых Task 5 утверждениях нет;
- `git diff --check` — PASS.

## Fix wave 2 после task re-review

Runtime-пример в разделе 3 спецификации исправлен на фактическую пару
`RU-MOS`/«Москва». Точная CommonJS-проверка с двумя строгими сравнениями
подтвердила обе пары из сгенерированного asset:

- `RU-MOS` — «Москва»;
- `RU-MOW` — «Московская область».

`git diff --check HEAD^` и focused diff-check для двух изменённых файлов прошли.
