# ASHEN CROWN — PHASE 11.4: RUNTIME STABILITY & MOBILE INPUT AUDIT

**Дата:** 2026-11-28\
**Базовый RC:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6`\
**Анализируемые файлы:** `src/App.tsx`, `src/index.css`, `index.html`, `src/components/GameHUD.tsx`, `src/components/Overlays.tsx`, `src/game/engine.ts`, `src/game/coreBridge.ts`

---

## 1. Аудит мобильного ввода и адаптивного UI (Workstream B)

### 1.1. Анализ `DEF-11.3-02` (`768×1024`) — планшетная проблема или системная?
**Вывод:** это **системная проблема брейкпоинтов**, а не точечный баг одной кнопки.\
В `src/components/GameHUD.tsx` (строки `217, 230, 237, 255, 268, 312, 323, 411-433, 453, 857`) переключение между мобильными сенсорными кнопками (`44 px`) и компактными десктопными (`25–36 px`) завязано **исключительно на ширину экрана** (`sm:` = `640px`, `md:` = `768px`). Из-за этого:
* на планшетах (`768×1024`) 28 видимых кнопок имеют высоту `25–36 px`;
* на современных смартфонах в **ландшафтной ориентации** (`800×360`, `844×390`, `932×430`) также включается десктопный `md:` HUD с мелкими кнопками и нижней панелью, перекрывающей значительную часть высоты экрана.

### 1.2. Рекомендации по классам устройств (без изменения визуального стиля)
* **Смартфоны (`portrait` & `landscape`):** использовать `@media (pointer: coarse)` (в дополнение к ширине) для удержания `min-h-[44px]` у интерактивных кнопок и корректного мобильного layout; заменить `height: 100%` на `height: 100dvh` (`src/index.css:4-8`); добавить `env(safe-area-inset-top/bottom/left/right)` в `<header>` и нижний контейнер HUD (так как `index.html:5` уже включает `viewport-fit=cover`).
* **Планшеты (`768×1024`, `pointer: coarse`):** сохранить 1-строчную шапку и правую панель, но увеличить минимальную высоту кликабельных контролов до `40–44 px` при `pointer: coarse`.
* **Десктоп (`pointer: fine`, `>= 1024px`):** сохранить текущую компактную компоновку без изменений.

### 1.3. Аудит жестов и `PointerEvent` (`src/App.tsx:540-690`)
* **Хорошо реализовано:** `touch-action: none` и `overscroll-behavior: none` (`src/index.css:12-13`); `passive: false` на `touchstart`/`touchmove` и `gesturestart`/`gesturechange` (`App.tsx:401-405`); `suppressTapAfterPinchRef` (`App.tsx:563, 671-679`) предотвращает случайный клик после двупальцевого зума; корректный `tapThreshold` (`11 px` для touch, `6 px` для мыши, `App.tsx:641`).
* **Выявленный риск (Medium — `STAB-01`):** `onBlur` (`src/App.tsx:530`) очищает `keysHeldRef`, но **не очищает** `pointersRef.current`, `pinchStateRef.current.active`, `suppressTapAfterPinchRef.current`, `dragStateRef.current.active` и `marqueeRef.current`. Если на Android во время `pinch-zoom` выскочит системное уведомление или сработает жест ОС без `pointercancel`, `suppressTapAfterPinchRef` или `pointersRef` могут заблокировать последующие тапы по карте до следующего двупальцевого жеста.

---

## 2. Аудит стабильности игрового рантайма (Workstream D)

| Область | Статус анализа | Выявленные риски и доказательства |
|---|---|---|
| **Утечки слушателей / RAF** | **CLEAN** | Все `addEventListener` (`resize`, `touchstart`, `touchmove`, `wheel`, `gesture*`, `keydown`, `keyup`, `blur`, `webglcontextlost`) и `requestAnimationFrame` имеют парную очистку в `useEffect` cleanup (`App.tsx:377-378, 408-412, 532-534`; `isoRenderer3D.ts:1387`) |
| **Гонка состояния при загрузке (`STAB-02`)** | **CONFIRMED RISK (High)** | `engine.ts:280` вызывает `this.core.reset()` до проверки валидности `importCoreSnapshotJson`, и затем последовательно мутирует `this.tiles`, `this.units`, `this.buildings` без отката при исключении |
| **Залипание `pointersRef` при потере фокуса (`STAB-01`)** | **CONFIRMED RISK (Medium)** | `App.tsx:530` (`onBlur`) не сбрасывает `pointersRef`, `pinchStateRef`, `suppressTapAfterPinchRef`, `dragStateRef` |
| **Переходы `PLAYING / PAUSED / VICTORY / DEFEAT`** | **PARTIALLY VERIFIED** | `PAUSED` проверен в Playwright; `VICTORY` (`engine.ts:2686`) и `DEFEAT` (`engine.ts:2693`) в живом браузере — **`NOT_TESTED`**. В `App.tsx:541, 600, 681` ввод на канвасе корректно блокируется при `screen !== 'PLAYING'` |
| **Синхронизация UI и `GameEngine`** | **ACCEPTABLE** | `hud` синхронизируется по аккумулятору в RAF + после кликов/клавиш; при открытии модалов (`InventoryModal`, `V14VerticalSliceModal`, `PauseModal`) горячие клавиши защищены (`App.tsx:417-527`) |
| **Взаимодействие с объектами мира (`Stone of Souls`, сундук, портал) и смерть Аватара** | **UNIT-VERIFIED / BROWSER NOT_TESTED** | Покрыто `T-V14-49`, `T-V14-50`, `T-V14-52`, `T-V14-55`; не проверялось в браузерном E2E Playwright |
