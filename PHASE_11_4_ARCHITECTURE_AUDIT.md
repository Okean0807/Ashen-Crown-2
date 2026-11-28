# ASHEN CROWN — PHASE 11.4: ARCHITECTURE AUDIT

**Дата:** 2026-11-28\
**Замороженный базовый RC:** `rc/phase-11.3-recovered-baseline` | `a251cfae6a8f4553460b6ab0cfe61736112a62a6` | `rc-phase-11.3-baseline-1`\
**Режим задачи:** Read-Only Analysis & Technical Preparation (код, зависимости, Git и деплой не изменялись)

---

## 1. Статус реализации подсистем (Source of Truth: `v14.2` vs `a251cfa`)

| Подсистема | Канон `v14.2` | Статус в `a251cfa` | Доказательства (файлы / тесты) |
|---|---|---|---|
| Доменное ядро (`src/core/*`, 15 модулей) | Specified | **Implemented & Verified** | `57/57 PASS` (`tests/v14_core.test.ts`, `v14_slice2..10.test.ts`) |
| Живой мост ядра (`src/game/coreBridge.ts`) | Specified | **Implemented & Verified** | `tests/v14_phase11_integration.test.ts` (`T-V14-49..55`) |
| 3D-рендерер (`src/game/isoRenderer3D.ts`, `isoModels3D.ts`, `isoTextures3D.ts`) | Technical | **Implemented / Partially Verified** | `T-V14-51` (`<0.01 px` 1:1 проекция), SwiftShader WebGL2 `PASS`; реальный Android GPU — **Not verified** |
| 2D Canvas fallback (`src/game/renderer.ts`) | Technical | **Implemented & Verified** | Playwright Desktop/Mobile fallback `50–60 FPS`, `0` `page_errors` |
| Диагностика `?diag=1` (`DiagnosticsOverlay.tsx`, `App.tsx`) | Technical | **Implemented & Verified** | `DEF-11.3-01` исправлен (`pointer-events-none`), проверен в Playwright `360/390/430/1280` |
| Мобильный HUD и `Строй` drawer (`GameHUD.tsx`, `Overlays.tsx`) | Technical | **Partially Implemented / Partially Verified** | Смартфоны `360/390/430` `PASS` в Playwright; планшет `768×1024` и ландшафтные телефоны имеют компактные кнопки (`DEF-11.3-02`); `env(safe-area-inset-*)` и `100dvh` — **Not implemented**; физический Android — **Not verified** |
| Сохранения (`engine.ts`, `inventoryAndSave.ts`, `saveManager.ts`) | Specified (`§341.6–8`) | **Implemented / Partially Hardened** | `T-V14-53` `PASS`, Playwright Save/Reload `PASS`; обработка `QuotaExceededError` (UI-уведомление), атомарность `tryLoadFromStorageKey` до `core.reset()` и `visibilitychange` autosave — **Not implemented** |
| 6-расовая RTS-экономика, 130+ заклинаний, бестиарий, сюжет (`OD-007..014`) | Specified (`OPEN`/`DEFERRED`) | **Not implemented** (в живой 3D-сцене) | Заблокировано решениями владельца в `OPEN_ISSUES.md` (вне скоупа Phase 11.4) |

---

## 2. Ключевые архитектурные слабости (подтверждённые кодом)

1. **Монолитный клиентский бандл (`1.43 MB` / `384 kB gzip`):** `src/App.tsx:17,35` импортирует `V14VerticalSliceModal.tsx` (`210 KB` исходников) и `src/showcase/*` (`140 KB` исходников) синхронно при старте, хотя на титульном экране и в базовой кампании они не нужны.
2. **Высокое число Draw Calls в 3D (`DC: 265` mobile / `459` desktop):** `src/game/isoRenderer3D.ts` и `src/game/isoModels3D.ts` не используют `THREE.InstancedMesh` для повторяющихся пропов и флоры, одновременно держа активными `PCFSoftShadowMap`, `RoomEnvironment` IBL и несколько `PointLight`.
3. **Ширинно-зависимые брейкпоинты без учёта `pointer: coarse`:** `src/components/GameHUD.tsx` переключает touch-кнопки `44px` на десктопные `25–36px` на `sm:` (`640px`) / `md:` (`768px`), что затрагивает планшеты (`768×1024`, `DEF-11.3-02`) и смартфоны в ландшафтной ориентации (`800×360`, `844×390`).
4. **Отсутствие `100dvh` и `env(safe-area-inset-*)`:** при `viewport-fit=cover` в `index.html:5` и `height: 100%` в `src/index.css:4-8` нет отступов под вырезы камеры и системную полосу навигации Android/iOS.
5. **Неатомарная загрузка сохранения и «тихий» отказ записи:** в `src/game/engine.ts:269-271` ошибка `localStorage.setItem` (например, `QuotaExceededError`) проглатывается без баннера; в `src/game/engine.ts:280-286` вызывается `this.core.reset()` до валидации контрольной суммы `importCoreSnapshotJson`.
6. **Односторонний `webglcontextlost` без восстановления и потенциальное залипание `pointersRef`:** `src/game/isoRenderer3D.ts:233-237` не слушает `webglcontextrestored`; `src/App.tsx:530` (`onBlur`) сбрасывает `keysHeldRef`, но не очищает `pointersRef` и `suppressTapAfterPinchRef`.

---

## 3. Защищённый периметр (Неизменно в Phase 11.4)

* `src/core/*` (15 модулей) — **защищено**, правки запрещены.
* `public/assets/aistudio/*` (`v14.2` + канонический лор) — **защищено**, правки запрещены.
* Формат `SaveSnapshot v3` и правила `§341.6–§341.8`, боевые/магические/экономические формулы — **защищены**.
* `package.json` и `bun.lock` — **не изменяются** без отдельного утверждения владельца.
