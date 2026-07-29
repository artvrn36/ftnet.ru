# Whole-branch review fix report

Дата: 2026-07-28
Ветка/worktree: `codex/ftnet-real-region-map`,
`/private/tmp/ftnet-real-region-map`.

## Результат и границы

- Демонстрационные маркеры больше не используют центр `bbox`. Для всех семи
  demo-регионов в `partnerMapDemoData` заданы отдельные детерминированные
  координаты, вычисленные по committed SVG path. `markerAnchor()` возвращает
  только такой anchor и не подменяет отсутствующее значение bbox-центром.
- CLI генератора до записи проверяет закреплённый SHA-256, точное количество
  `85` регионов и лимит `512000` байт. Инварианты имеют production defaults;
  тесты могут передать отдельные ограничения для синтетического fixture.
- Удалён trailing whitespace в design spec. README поясняет pre-write
  проверки.
- Реальные партнёрские данные, формы, сеть, storage, production-конфигурация и
  generated asset не изменялись.
- `.conventions/` и `PROJECT_STATUS 2.md` намеренно не тронуты и не добавлены:
  их содержимое/владение предшествуют fix wave, а владелец явно исключил их из
  scope.

## Root-cause evidence и TDD

1. Исходный `markerAnchor()` возвращал центр `bbox`. Проверка committed path по
   SVG even-odd semantics показала, что центры `RU-SPE` и `RU-MOW` находятся
   вне заливки (для `RU-MOW` центр попадает в центральное отверстие).
   - RED: focused test — `0 pass / 1 fail`;
     `RU-SPE marker must be strictly inside its path`.
   - GREEN: focused test — `1/1`; весь `partner-map.test.js` — `20/20`.
   - Тест разбирает реальный path, исключает точки на границе, проверяет
     конечность координат и отсутствие bbox fallback.

2. Исходный `runCli()` вызывал `writeFileSync()` сразу после render и не имел
   собственных pinned-инвариантов.
   - RED: focused CLI wave — `1 pass / 3 fail`; wrong SHA, wrong count и byte
     budget завершались `Missing expected exception`.
   - GREEN: focused CLI wave — `5/5`; весь generator suite — `17/17`.
   - Тесты используют реальные временные файлы/каталоги, реальный `runCli()`,
     не используют mocks или сеть и очищают temporary data через `t.after()`.

## Изменённые файлы

- `prototype/assets/site.js`
- `scripts/build-russia-regions.js`
- `prototype/tests/partner-map.test.js`
- `prototype/tests/russia-regions-generator.test.js`
- `prototype/README.md`
- `docs/superpowers/specs/2026-07-28-ftnet-real-region-map-design.md`
- этот отчёт

## Проверки

- `node --test prototype/tests/*.test.js` — `40/40` PASS.
- `node --check scripts/build-russia-regions.js` — PASS.
- `node --check prototype/assets/russia-regions.js` — PASS.
- `node --check prototype/assets/site.js` — PASS.
- Forbidden network/storage API scan — совпадений нет. Единственный URL в
  затронутых runtime-файлах — стандартный SVG namespace W3C.
- Формы — все четыре `onsubmit="return false"` сохранены.
- Структура — `24` HTML-файла, `499` локальных `href/src` разрешаются, на
  каждой странице ровно один `<h1>`.
- `git diff --check` для рабочего diff — PASS.

## Недоступные проверки и остаточные риски

- Fresh deterministic regeneration/cmp с pinned Natural Earth source не
  подтверждён: две ограниченные попытки загрузки упёрлись в timeout/медленную
  нестабильную сеть, а полученный через resume файл дал SHA-256
  `15beb002da11813279cf81314495b966fa38b4d3de446374492e173dc1efcbe6`
  вместо закреплённого
  `22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5`;
  файл также не прошёл JSON parse. Генерация из него остановилась до записи,
  output не появился. Committed asset проверен существующими data tests, а
  fixture serialization остаётся byte-for-byte deterministic.
- Browser backend в среде отсутствует, поэтому повторный `file://`, visual,
  responsive, keyboard, touch, reduced-motion и cross-browser QA не выполнен.
  Геометрическое положение всех семи anchors подтверждено автоматическим
  point-in-path тестом, но это не заменяет визуальную проверку.
- Production/legal ограничения Natural Earth и отсутствие реальных
  партнёрских данных остаются без изменений.

## Git state перед commit

В scope находятся только перечисленные fix-файлы и этот отчёт. Untracked
`.conventions/` и `PROJECT_STATUS 2.md` сохранены без изменений и не должны
попасть в commit. Push, PR, merge, rebase, deploy и удаление worktree не
выполнялись.
