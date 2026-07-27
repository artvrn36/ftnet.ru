# DialogIQ — Style Guide (reusable design system)

Эта система родом из проекта DialogIQ. Она существует в двух согласованных слоях,
построенных на одной палитре и логике:

1. **Landing / маркетинговый слой** — смелый «индустриально-брутальный» стиль:
   моноширинные надписи капсом, диагональные срезы (clip-path), полупрозрачная
   сетка + зерно на фоне, «призрачные» гигантские цифры, штампы под углом.
2. **App / dashboard слой** — облегчённый вариант на Tailwind v4: те же цвета,
   но мягче — белые карточки, скруглённые углы, спокойная типографика для
   рабочих интерфейсов.

Для **корпоративного сайта** ориентируйся в первую очередь на **Landing-слой**.
App-слой включён, чтобы внутренние страницы/кабинет выглядели единым целым.

---

## 1. Философия дизайна

- **Индустриальный / инженерный характер.** Ощущение «инструмента», а не глянца.
  Прямые углы, тонкие линии-разделители, моноширинные «технические» подписи.
- **Графит + бумага + один красный акцент.** Почти монохром: тёплый серый текст
  на светло-сером «бумажном» фоне. Красный — единственный акцент, используется
  скупо и точечно (CTA, цифры, активные состояния, важные пометки).
- **Типографика как структура.** Заголовки — сжатый гротеск капсом; подписи и
  метки — моноширинный шрифт с большим трекингом; тело — нейтральный гротеск.
- **Сетка и пустота.** Широкие отступы между секциями, контент в колонке max-width,
  тонкая фоновая сетка создаёт «чертёжную» атмосферу.
- **Сдержанные, но «живые» детали.** Диагональные срезы у кнопок и логотипа,
  призрачные контурные цифры на фоне секций, штампы-наклейки под углом, плавные
  reveal-анимации при скролле.

---

## 2. Цветовая палитра (ядро системы)

Вся система держится на 5 цветах. Никаких других хроматических цветов в
маркетинговом слое нет — только графит, бумага, серебро и красный.

| Токен          | HEX        | Назначение                                                |
|----------------|------------|-----------------------------------------------------------|
| `--paper`      | `#F0F0F0`  | Основной фон страницы («бумага»)                           |
| `--silver`     | `#C1C1C1`  | Вторичный серый: контуры, приглушённый текст, flat-тренд   |
| `--graphite`   | `#605E5A`  | Основной текст, тёмные секции, заголовки                   |
| `--red`        | `#D21616`  | Акцент: CTA, цифры, активные/важные состояния             |
| `--red-deep`   | `#B61616`  | Hover/нажатое состояние красного                          |

Производные (полупрозрачные от графита) — для линий, теней, атмосферы:

```css
--ink:        #605E5A;                  /* = graphite, цвет основного текста   */
--line:       rgba(96,94,90,.22);       /* основные разделители/рамки          */
--line-soft:  rgba(96,94,90,.12);       /* фоновая сетка, мягкие линии         */
--shadow:     rgba(96,94,90,.30);       /* лёгкая тень                         */
--shadow-deep:rgba(96,94,90,.55);       /* выраженная «приподнятая» тень       */
```

**Инверсия (тёмные секции).** Часть секций делается «негативом»: фон `--graphite`,
текст `--paper`, разделители `rgba(240,240,240,.16)`, акцент остаётся красным.
Это ритмически разбивает длинную страницу.

**App-слой** добавляет статусные цвета для оценок/дашборда (Tailwind-палитра):
- хорошо → emerald (`text-emerald-700`, `bg-emerald-50`, бар `#059669`)
- средне → amber (`text-amber-600`, `bg-amber-50`, бар `#d97706`)
- плохо → красный бренда (`text-brand`, `bg-red-50`, бар `#d21616`)

Правило: красный = «плохо/важно/акцент». Зелёный/янтарный используются **только**
для статусов данных, не для UI-хрома.

---

## 3. Типографика

Три шрифта с чёткими ролями (Google Fonts):

```html
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@300;400;500;600;700&family=Golos+Text:wght@400;500;600;700;900&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
```

```css
--display: "Oswald", sans-serif;       /* заголовки: сжатый гротеск           */
--body:    "Golos Text", sans-serif;   /* тело текста: нейтральный гротеск     */
--mono:    "JetBrains Mono", monospace;/* метки, подписи, цифры-«технические»  */
```

Правила:

- **Заголовки (`--display`)**: `font-weight:600-700`, `text-transform:uppercase`,
  `line-height:.96–1.02`, `letter-spacing:-.01em`. Очень крупные, через `clamp()`.
  Цвет — `--graphite` (или `--paper` на тёмных секциях).
- **Тело (`--body`)**: `line-height:1.6`, размеры 14.5–21px. Цвет `--ink`.
- **Метки/подписи (`--mono`)** — фирменная деталь: `font-size:10–12px`,
  `letter-spacing:.12em–.28em`, `text-transform:uppercase`. Используются для
  «эйбрау», номеров секций, меток таблиц, кнопок, пунктов меню.
- **Контурные заголовки**: `color:transparent; -webkit-text-stroke:1.5–2px var(...)`.
  Применяется к части слов в hero и к «призрачным цифрам».
- **Адаптивный размер**: всегда через `clamp()`, напр. hero
  `font-size:clamp(42px,6.6vw,86px)`, заголовки секций `clamp(34px,5vw,62px)`.

Выделение текста:
```css
::selection { background: var(--red); color: var(--paper); }
```

App-слой использует системный sans-serif стек (без подключения шрифтов) — для
скорости рабочих экранов:
```css
--font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
  "Helvetica Neue", Arial, "Noto Sans", sans-serif;
```

---

## 4. Раскладка и пространство

```css
--maxw: 1240px;                  /* ширина контентной колонки           */
.wrap { max-width: var(--maxw); margin: 0 auto; padding: 0 32px; }
.sec  { padding: 120px 0; }       /* вертикальный ритм между секциями     */
.sec-head { max-width: 880px; margin-bottom: 54px; }
```

- Контент центрируется в колонке ≤1240px с боковыми отступами 32px (20px на мобиле).
- Секции дышат: 120px вертикали на десктопе, 80px на узких экранах.
- `box-sizing:border-box` глобально; `overflow-x:hidden` на body.
- `scroll-behavior:smooth` для якорной навигации.
- Многие блоки строятся на **CSS Grid** с видимыми линиями-разделителями:
  контейнер красится в `--line`, ячейки — в `--paper`, зазор `gap:1px` → получается
  тонкая решётка между карточками (см. `.jobs`, `.val`, `.pain-grid`).

---

## 5. Атмосфера фона (подпись стиля)

Две фиксированные псевдо-подложки на `body` создают «чертёжный» фон. Это самый
узнаваемый приём — обязательно переносить.

**Слой 1 — тонкая сетка**, плавно затухающая сверху вниз через radial-маску:
```css
body::before{
  content:""; position:fixed; inset:0; z-index:0; pointer-events:none;
  background-image:
    linear-gradient(var(--line-soft) 1px, transparent 1px),
    linear-gradient(90deg, var(--line-soft) 1px, transparent 1px);
  background-size:64px 64px;
  mask-image:radial-gradient(ellipse 120% 90% at 50% 0%, var(--graphite) 35%, transparent 100%);
}
```

**Слой 2 — плёночное зерно** (SVG fractalNoise), едва заметное, multiply:
```css
body::after{
  content:""; position:fixed; inset:0; z-index:1; pointer-events:none;
  opacity:.045; mix-blend-mode:multiply;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
```

Весь контент идёт с `position:relative; z-index:2`, чтобы лежать поверх атмосферы.

---

## 6. Ключевые компоненты

### 6.1 Логотип
Текстовый логотип `--display` капсом + квадратный «знак» с диагональным срезом:
```css
.logo .mark{
  width:30px; height:30px; display:grid; place-items:center;
  background:var(--red); color:var(--paper);
  font-family:var(--mono); font-weight:700; font-size:15px;
  clip-path:polygon(0 0, 100% 0, 100% 72%, 72% 100%, 0 100%); /* срез угла */
}
```
Внутри знака — короткая аббревиатура («IQ»), слегка сдвинутая `transform:translate(-1px,-1px)`.

### 6.2 Навигация
Липкая, полупрозрачная с blur:
```css
nav{
  position:sticky; top:0; z-index:50;
  background:rgba(240,240,240,.82); backdrop-filter:blur(10px);
  border-bottom:1px solid var(--line);
}
.nav-links a{ /* mono, 11px, letter-spacing:.18em, uppercase, opacity:.7 */ }
.nav-links a:hover{ opacity:1; color:var(--red); }
```

### 6.3 Кнопки (фирменная деталь — диагональный срез)
```css
.btn{
  display:inline-flex; align-items:center; gap:12px;
  font-family:var(--mono); font-size:12px; font-weight:700;
  letter-spacing:.12em; text-transform:uppercase;
  padding:15px 26px; border:0; cursor:pointer; text-decoration:none;
  background:var(--red); color:var(--paper);
  transition:transform .18s ease, background .2s ease;
  clip-path:polygon(0 0, 100% 0, 100% 100%, 12px 100%, 0 calc(100% - 12px));
}
.btn:hover{ background:var(--red-deep); transform:translateY(-2px); }
.btn:hover .arrow{ transform:translateX(5px); }   /* стрелка → уезжает вправо */

.btn.ghost{ background:transparent; color:var(--graphite);
            border:1.5px solid var(--graphite); clip-path:none; }
.btn.ghost:hover{ background:var(--graphite); color:var(--paper); }

.btn.big{ padding:19px 34px; font-size:13px; }
.btn.invert{ background:var(--paper); color:var(--red); }  /* на красном фоне */
```
Многие CTA содержат `<span class="arrow">→</span>`, который сдвигается при hover.

### 6.4 Метка секции (eyebrow / tag)
Каждая секция открывается моноширинной меткой с красной чертой и номером:
```css
.tag{
  display:inline-flex; align-items:center; gap:10px;
  font-family:var(--mono); font-size:11px; letter-spacing:.28em;
  text-transform:uppercase; color:var(--graphite);
}
.tag::before{ content:""; width:34px; height:2px; background:var(--red); }
.tag .num{ color:var(--red); font-weight:700; }   /* напр. «01 / Что это»      */
```

### 6.5 Призрачные цифры (ghost numbers)
Гигантские контурные цифры на фоне секций — добавляют глубину и нумерацию:
```css
.ghost-num{
  position:absolute; font-family:var(--display); font-weight:700;
  font-size:clamp(150px,26vw,340px); line-height:.7;
  color:transparent; -webkit-text-stroke:1.5px var(--line);
  z-index:0; pointer-events:none; user-select:none; letter-spacing:-.04em;
}
```

### 6.6 Карточки и сетки-решётки
Базовая карточка — прямоугольник с тонкой рамкой на «бумаге»:
```css
.aha-card, .doubt, .comp{
  border:1px solid var(--line); background:var(--paper); padding:36–42px;
  position:relative;
}
.doubt:hover{ transform:translateY(-5px);
              box-shadow:0 26px 50px -30px var(--shadow-deep); }
```
Решётка без зазоров (линии между ячейками за счёт фона-контейнера):
```css
.jobs{ display:grid; grid-template-columns:repeat(3,1fr); gap:0;
       border:1px solid var(--line); background:var(--line); }
.job{ background:var(--paper); padding:40px 34px; }
.job:hover{ background:rgba(193,193,193,.2); }
```

### 6.7 «Панель» / мокап дашборда
Имитация окна приложения с тёмной шапкой и «светофором» из квадратов:
```css
.panel{
  background:var(--paper); border:1px solid var(--line);
  box-shadow:24px 24px 0 -1px rgba(96,94,90,.08),       /* плоская «офсет» тень */
             0 30px 60px -30px var(--shadow-deep);       /* + мягкая глубина     */
}
.panel-bar{ background:var(--graphite); color:var(--paper);
            padding:13px 16px; display:flex; justify-content:space-between; }
.panel-bar .dots i{ width:9px; height:9px; display:block; }      /* квадраты!    */
.panel-bar .dots i:first-child{ background:var(--red); }
```
Двойная тень (резкий офсет-блок + мягкое размытие) — характерный приём для
«поднятых» панелей.

### 6.8 Таблица (рейтинг)
```css
table.rate th{ font-family:var(--mono); font-size:9.5px; letter-spacing:.12em;
  text-transform:uppercase; color:var(--graphite); font-weight:500;
  background:rgba(193,193,193,.22); border-bottom:1px solid var(--line); }
table.rate td{ border-bottom:1px solid var(--line-soft); }
table.rate .score{ font-family:var(--display); font-weight:700; font-size:20px; }
table.rate tr.row:hover{ background:rgba(193,193,193,.18); }
table.rate tr.alert td{ background:rgba(210,22,22,.06); }   /* строка-тревога    */
```
Пилюли-теги:
```css
.pill{ font-family:var(--mono); font-size:9.5px; padding:3px 8px;
       border:1px solid var(--line); text-transform:uppercase; color:var(--graphite); }
.pill.warn{ border-color:var(--red); color:var(--red); }
```

### 6.9 Шкалы-бары (на тёмной секции)
```css
.blk .bar{ height:10px; background:rgba(240,240,240,.14); overflow:hidden; }
.blk .bar i{ position:absolute; left:0; top:0; bottom:0; background:var(--red);
  width:0; transition:width 1.1s cubic-bezier(.2,.7,.2,1); }
.blk.in .bar i{ width:var(--w); }   /* анимируется при появлении в видимости   */
```

### 6.10 Штамп-наклейка (под углом)
```css
.comp .stamp{
  position:absolute; top:26px; right:-44px; transform:rotate(14deg);
  background:var(--red); color:var(--paper);
  font-family:var(--mono); font-weight:700; font-size:11px; letter-spacing:.22em;
  padding:7px 56px; text-transform:uppercase;
  box-shadow:0 6px 16px -6px var(--shadow-deep);
}
```

### 6.11 Финальный CTA и футер
- **Final CTA**: цельная красная секция с гигантским полупрозрачным словом-брендом
  на фоне (`::before`, `color:rgba(240,240,240,.08)`), текст по центру, кнопка `.invert`.
- **Footer**: фон `--graphite`, текст `--paper` с пониженной непрозрачностью,
  мета-информация моноширинным шрифтом справа.

---

## 7. Анимации и микровзаимодействия

- **Reveal при скролле** через IntersectionObserver: элементы стартуют
  `opacity:0; transform:translateY(28px)` и получают класс `.in`:
  ```css
  .reveal{ opacity:0; transform:translateY(28px);
    transition:opacity .8s cubic-bezier(.2,.7,.2,1), transform .8s cubic-bezier(.2,.7,.2,1); }
  .reveal.in{ opacity:1; transform:none; }
  ```
  ```js
  const io = new IntersectionObserver((es)=>es.forEach(e=>{
    if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold:.14, rootMargin:'0px 0px -8% 0px' });
  document.querySelectorAll('.reveal, .blk').forEach(el=>io.observe(el));
  ```
- **Стаггер в hero** при `load`: элементы появляются по очереди с задержкой
  `120 + i*130` мс.
- **Фирменная кривая** для всех «приятных» переходов: `cubic-bezier(.2,.7,.2,1)`.
- **Hover-сдвиги**: кнопки приподнимаются (`translateY(-2px)`), карточки
  (`translateY(-5px)`), шаги процесса сдвигают контент вправо (`padding-left`),
  стрелки уезжают вправо.
- **Длительности**: hover 0.18–0.25s, reveal 0.8s, заполнение баров 1.1s.
- **Доступность**: обязательно уважать `prefers-reduced-motion`:
  ```css
  @media (prefers-reduced-motion: reduce){
    .reveal{ opacity:1; transform:none; transition:none; }
    *{ scroll-behavior:auto; }
  }
  ```

---

## 8. Адаптивность

Брейкпоинты простые, mobile-down:

```css
@media (max-width:980px){
  /* многоколоночные сетки → одна колонка */
  .hero-grid, .jobs, .pain-grid, .doubts, .fire,
  .aha-grid, .val, .pb-grid{ grid-template-columns:1fr; }
  .nav-links{ display:none; }       /* прячем меню (нужен бургер/якоря)        */
}
@media (max-width:560px){
  .wrap, .nav-in{ padding-left:20px; padding-right:20px; }
  .sec{ padding:80px 0; }            /* уменьшаем вертикальный ритм             */
  /* в таблицах скрываем второстепенные колонки */
}
```
Размеры шрифтов масштабируются автоматически через `clamp()`, поэтому отдельных
typographic-брейкпоинтов почти не нужно.

---

## 9. Готовые сниппеты для нового проекта

### 9.1 Чистый CSS (landing / корпоративный сайт)
Вставить в `<head>` подключение шрифтов (раздел 3) и этот блок переменных:

```css
:root{
  --paper:#F0F0F0; --silver:#C1C1C1; --graphite:#605E5A;
  --red:#D21616; --red-deep:#B61616;
  --ink:#605E5A;
  --line:rgba(96,94,90,.22); --line-soft:rgba(96,94,90,.12);
  --shadow:rgba(96,94,90,.30); --shadow-deep:rgba(96,94,90,.55);
  --display:"Oswald",sans-serif; --body:"Golos Text",sans-serif; --mono:"JetBrains Mono",monospace;
  --maxw:1240px;
}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:var(--body);background:var(--paper);color:var(--ink);
  line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:hidden;position:relative}
h1,h2,h3,h4{font-family:var(--display);font-weight:600;line-height:1.02;
  letter-spacing:-.01em;text-transform:uppercase;color:var(--graphite)}
.mono{font-family:var(--mono);font-size:11px;letter-spacing:.28em;text-transform:uppercase}
.red{color:var(--red)}
::selection{background:var(--red);color:var(--paper)}
```
Затем добавить атмосферу (раздел 5), компоненты (раздел 6) и reveal-скрипт (раздел 7)
по мере необходимости.

### 9.2 Tailwind v4 (app / внутренние страницы)
В `globals.css`:
```css
@import "tailwindcss";

@theme {
  --color-paper:      #f0f0f0;
  --color-silver:     #c1c1c1;
  --color-graphite:   #605e5a;
  --color-brand:      #d21616;   /* красный акцент           */
  --color-brand-deep: #b61616;   /* hover красного           */
  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
    "Helvetica Neue", Arial, "Noto Sans", sans-serif;
}

:root{ color-scheme: light; }
html, body{ background:#f0f0f0; }
body{ font-family:var(--font-sans); color:#2b2b2b; }

.card{
  border-radius:0.75rem; border:1px solid #e3e3e3; background:#fff;
  box-shadow:0 1px 2px rgba(96,94,90,.06);
}
```
После этого в разметке доступны утилиты `text-brand`, `bg-brand`, `hover:bg-brand-deep`,
`text-graphite`, `bg-paper` и т.д.

**Паттерны компонентов App-слоя** (Tailwind-классы из DialogIQ):
- Кнопка-CTA: `rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-deep disabled:opacity-60`
- Вторичная кнопка: `rounded-md border border-gray-300 px-3 py-1.5 text-gray-600 transition-colors hover:border-brand hover:text-brand`
- Инпут: `w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:outline-none`
- Карточка: `<section class="card p-5">` (см. `.card` выше)
- Заголовок секции: `text-lg font-bold text-graphite` + подпись `text-sm text-gray-500`
- Шапка: `border-b border-gray-200 bg-white`, контент в `mx-auto max-w-6xl px-6 py-3`
- Знак логотипа: `grid h-7 w-7 place-items-center rounded bg-brand text-xs font-bold text-white` («IQ»)
- Бейдж статуса: рамка + светлый фон по тону (emerald / amber / red), `font-bold tabular-nums`
- Пилюля: `inline-block rounded border px-2 py-0.5 text-xs` + цвет тона
- Полоса-прогресс: дорожка `h-2 rounded-full bg-gray-200`, заполнение `h-full rounded-full` с inline-цветом тона
- Тренд: `↑ +N` (emerald) / `↓ -N` (brand/красный) / `→ 0` (gray)
- Строки таблицы: заголовки `text-xs uppercase tracking-wide text-gray-500`,
  строки `border-b border-gray-100`, hover `hover:bg-gray-50`, «своя» строка `bg-red-50/60`

> Примечание: App-слой намеренно мягче лендинга (скруглённые углы, белые карточки,
> системный шрифт, цветные статусы). Если нужен единый «брутальный» вид и во
> внутренних экранах — переноси приёмы из разделов 5–6 (срезы clip-path, mono-метки,
> прямые углы, тёмные панели) вместо мягких Tailwind-карточек.

---

## 10. Чек-лист переноса стиля

- [ ] Подключены шрифты Oswald + Golos Text + JetBrains Mono.
- [ ] Заданы CSS-переменные палитры (paper/silver/graphite/red/red-deep) и линий.
- [ ] Фон «бумага» `#F0F0F0`, текст графит `#605E5A`.
- [ ] Добавлена атмосфера: сетка 64px с radial-маской + плёночное зерно.
- [ ] Заголовки — Oswald капсом; метки — JetBrains Mono с трекингом .12–.28em.
- [ ] Красный используется ТОЛЬКО как акцент (CTA, цифры, важное), не заливками.
- [ ] Кнопки с диагональным срезом (clip-path) и стрелкой `→` при hover.
- [ ] Метки секций `.tag` с красной чертой и номером.
- [ ] Призрачные контурные цифры на фоне крупных секций.
- [ ] Часть секций инвертирована (графитовый фон, бумажный текст).
- [ ] Решётки с линиями-разделителями (gap за счёт фонового контейнера).
- [ ] Reveal-анимации на IntersectionObserver + кривая cubic-bezier(.2,.7,.2,1).
- [ ] Уважается prefers-reduced-motion.
- [ ] Адаптив: сетки → 1 колонка ≤980px, отступы/ритм уменьшены ≤560px.
