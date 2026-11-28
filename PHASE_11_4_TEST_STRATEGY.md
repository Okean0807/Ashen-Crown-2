# ASHEN CROWN — PHASE 11.4: TEST STRATEGY

**Дата:** 2026-11-28\
**Базовый RC:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6`

---

## 1. Разграничение уровней тестирования (Эмуляция ≠ Реальное железо)

| Уровень | Что МОЖНО проверить достоверно | Что НЕЛЬЗЯ проверить на этом уровне |
|---|---|---|
| **Уровень 1 — Автоматические unit/integration тесты (`npm test`)** | Все инварианты `v14.2` (`src/core/*`), боевой конвейер, `SaveSnapshot v3` FNV-1a, миграции, атомарность загрузки, `QuotaExceededError` mock, 1:1 проекция 3D/2D (`T-V14-51`), `DEF-02`/`DEF-04` | Реальный рендеринг WebGL, вёрстка CSS, touch-жесты, производительность GPU |
| **Уровень 2 — Браузерная автоматизация (Playwright Chromium)** | `HTTP 200`, загрузка чанков/lazy-модалов, `0` `pageerror`, отсутствие перекрытий `<header>`, `overflowX == 0`, размеры кнопок, `/?diag=1`, `2D fallback`, имитация `webglcontextlost`, `Save -> Reload -> Load`, `360/390/430/768/1280 px` | Реальный мобильный GPU FPS (SwiftShader ≠ Adreno/Mali), реальный мультитач `pinch-zoom`, нагрев/троттлинг, поведение адресной строки Chrome (`100dvh`), системные жесты Android и выгрузка вкладки ОС |
| **Уровень 3 — Физическое устройство (Android смартфон / планшет)** | Реальный FPS/frameMs на мобильном GPU, двупальцевый `pinch-zoom`, точность тапа пальцем, `safe-area-inset`, `100dvh`, возврат из фона Chrome, нагрев, сквозные 11 шагов (`AND-01..AND-11`) | Покрытие всех 57 краевых математических кейсов `v14.2` |

---

## 2. Матрица тестов Phase 11.4

### 2.1. Автоматические тесты (`npm test` + новые регрессионные кейсы)
* **Существующая база (обязательный минимум):** `57 / 57 PASS` (`tests/*.test.ts`, включая `T-V14-54` и `T-V14-55`).
* **Новые тесты Save/Load (`SL-05`, `SL-06`, `SL-08`):**
  * `QuotaExceededError` при `saveGame()` → возврат `false` + отображение баннера ошибки.
  * Повреждённый чексуммой `loadGame()` при запущенной кампании → отказ загрузки **без** сброса активного `HeroState` / `core` (`STAB-02`).
  * 5-кратный цикл Save → Move → Save → Load без дублей `InstanceID` и утечек.
* **Новые тесты Input/State (`STAB-01`):**
  * Сброс `pointersRef` / `pinchStateRef` / `suppressTapAfterPinchRef` при `window.blur` (не ломает последующий тап).
* **Rendering Init/Fallback тест:**
  * Устойчивость инициализации и `dispose()` без утечек/исключений.

### 2.2. Браузерные тесты (Playwright)
* **Desktop Chromium (`1280×720`):** WebGL2 (SwiftShader) + 2D Fallback + lazy-загрузка `HeroShowcase` и `V14VerticalSliceModal` + `Save/Reload/Continue` + `Stone of Souls` / сундук / портал.
* **Mobile Viewports (`360×800`, `390×844`, `430×932` portrait + `844×390` landscape):** `0` перекрытий, `0 px` overflow, `min-h >= 44px`, `?diag=1`, `Строй`, `Журнал боя`, `Рюкзак`.
* **Tablet Viewport (`768×1024`, `has_touch=True`):** проверка исправления `DEF-11.3-02` (`pointer: coarse` touch targets `>= 40–44px`).

### 2.3. Физические тесты (Владелец)
* **Android-смартфон:** полный прогон `PHASE_11_3_ANDROID_PHYSICAL_TEST_PROTOCOL.md` (`AND-01..AND-11`) на Preview URL с `/?diag=1` + проверка возврата из фонового режима Chrome.
* **Android-планшет (если доступен):** проверка `768×1024` / ландшафтного режима и `DEF-11.3-02`.
