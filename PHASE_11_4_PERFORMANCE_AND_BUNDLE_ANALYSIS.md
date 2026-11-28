# ASHEN CROWN — PHASE 11.4: PERFORMANCE & BUNDLE ANALYSIS

**Дата:** 2026-11-28\
**Базовый RC:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6`\
**Источник данных:** фактическая production-сборка `npm run build` (`vite v8.3.8`) и статический анализ `src/`

---

## 1. Фактический состав Production-сборки (`dist/`)

| Артефакт | Размер (байт) | Gzip | Наблюдение |
|---|---|---|---|
| `dist/index.html` | `1 410` | `0.66 kB` | Подключает 1 JS-чанк, 1 CSS-чанк и Google Fonts (`Cinzel`, `JetBrains Mono`, `Plus Jakarta Sans`) |
| `dist/assets/index-DTVV9SUz.js` | `1 430 186` (~`1.43 MB`) | `384.08 kB` | Единый монолитный чанк (`1698 modules`); Vite выдаёт предупреждение `> 500 kB` |
| `dist/assets/index-Bk3GzArJ.css` | `45 100` (~`45 kB`) | `9.25 kB` | Компактный Tailwind CSS v4; оптимизация не требуется |

---

## 2. Крупнейшие исходные модули и зависимости

### Топ исходных модулей (неминифицированный размер в `src/`)
1. `src/components/V14VerticalSliceModal.tsx` — **`210 153 B`** (экран «Лист героя и мир v14.2» — загружается **eagerly** в `src/App.tsx:17`, но открывается только по клику пользователя).
2. `src/showcase/*` (`kaelCharacter.ts` `49 493 B` + `geometry.ts` `36 980 B` + `HeroShowcase.tsx` `30 461 B` + `textures.ts` `23 335 B` = **`140 269 B`**) — 3D-витрина персонажа, загружается **eagerly** в `src/App.tsx:35`, но нужна только при нажатии кнопки 3D-витрины.
3. `src/game/isoModels3D.ts` (`59 522 B`) + `src/game/isoRenderer3D.ts` (`53 637 B`) + `src/game/isoTextures3D.ts` (`~14 KB`) — 3D-рендерер карты.
4. `src/game/engine.ts` (`97 932 B`) + `src/game/coreBridge.ts` (`42 609 B`) + `src/game/renderer.ts` (`41 775 B`) — игровой движок и 2D-рендерер.
5. `src/components/GameHUD.tsx` (`59 598 B`) + `src/components/Overlays.tsx` (`31 417 B`) + `src/App.tsx` (`32 560 B`).
6. `src/core/*` (15 модулей, суммарно ~`340 KB` исходников).

### Зависимости `package.json` vs фактические импорты в `src/`
* **Импортируются в `src/`:** `react` (8 файлов), `three` (7 файлов — крупнейшая внешняя библиотека в чанке), `react-dom` (1 файл), `lucide-react` (1 файл).
* **Не импортируются в `src/` (0 файлов):** `@google/genai`, `express`, `dotenv`, `motion` — Vite/Rolldown автоматически исключает их через tree-shaking (в `dist/` они не попадают; удалять их из `package.json` в Phase 11.4 **не нужно** без отдельного решения владельца).

---

## 3. Безопасные возможности Code Splitting (с измеримыми критериями приёмки)

| Оптимизация | Безопасность для архитектуры | Ожидаемый эффект | Измеримый критерий приёмки |
|---|---|---|---|
| **B1:** `React.lazy` + `Suspense` для `HeroShowcase` (`src/App.tsx:35`) | **Безопасно:** полностью изолированный полноэкранный модал, вызываемый по кнопке | Вынос `~140 KB` исходников (`src/showcase/*`) из стартового чанка | Стартовый JS-чанк уменьшается без регрессии открытия 3D-витрины; `npm test` `57/57`, `tsc` `0`, Playwright тест открытия/закрытия `HeroShowcase` `PASS` |
| **B2:** `React.lazy` + `Suspense` для `V14VerticalSliceModal` (`src/App.tsx:17`) | **Безопасно:** полноэкранный модал, открывается по кнопке `Герой` / `Системы v14.2` | Вынос `~210 KB` исходников из стартового чанка | Стартовый JS-чанк уменьшается на `>= 10–15%` (gzip и raw); открытие «Лист героя» работает без задержек и ошибок в Playwright |
| **B3:** Выделение `three` в отдельный кэшируемый vendor-чанк (`manualChunks` / `codeSplitting` в `vite.config.ts`) | **Безопасно** (при соблюдении совместимости с Vite 8 / Rolldown) | Долгосрочное браузерное кэширование `three` при будущих обновлениях кода игры | `vite build` собирает отдельный `vendor-three-*.js` + облегчённый `index-*.js`, `HTTP 200` в preview, `0` ошибок загрузки |
| **B4:** Замена `__dirname` на `import.meta.dirname` в `vite.config.ts:22,23,33` | **Безопасно** | Устраняет предупреждение Vite 8 о `configLoader: 'native'` | `npm run build` завершается без предупреждения `__dirname` |

* **Спекулятивные оптимизации (исключены):** замена `three`, удаление зависимостей из `package.json`, агрессивный re-write `engine.ts` — не планируются.
