# ASHEN CROWN — PHASE 11.4: RISK REGISTER

**Дата:** 2026-11-28\
**Базовый RC:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6`

| Risk ID | Область | Описание риска | Вероятность | Влияние | Статус проверки | План митигации |
|---|---|---|---|---|---|---|
| **`R-11.4-01`** | Mobile GPU Performance | На реальных бюджетных/средних Android GPU `DC: 265` + `PCFSoftShadowMap` + `PointLight` могут дать `< 30 FPS` и нагрев. | Medium | High | **`NOT_TESTED`** (SwiftShader нерепрезентативен) | Замерить на реальном Android (`11.4.1`); при `< 30 FPS` выполнить `11.4.2` (`InstancedMesh` + калибровка теней). |
| **`R-11.4-02`** | Save/Load Data Loss (`S1`, `S3`) | Тихий отказ при `QuotaExceededError` и вызов `this.core.reset()` до валидации чексуммы в `tryLoadFromStorageKey` могут привести к потере прогресса кампании. | Medium | Critical | **Confirmed in code** (`engine.ts:269, 280`) | Включить `11.4.4` в обязательный минимум Phase 11.4 с автотестами `SL-05`, `SL-06`, `SL-08`. |
| **`R-11.4-03`** | Android Suspension (`S4`) | Выгрузка вкладки Chrome ОС до очередного тика автосохранения или потеря WebGL-контекста без `webglcontextrestored`. | Medium | High | **`NOT_TESTED`** | Добавить `visibilitychange`/`pagehide` autosave вне боя (`11.4.4`) и обработчик `webglcontextrestored` (`11.4.2`). |
| **`R-11.4-04`** | Touch / Pinch / Blur Lock (`STAB-01`) | Потеря фокуса окна во время двупальцевого жеста оставляет `pointersRef` / `suppressTapAfterPinchRef` активными, блокируя последующие тапы. | Low–Medium | High | **Confirmed in code** (`App.tsx:530`) | Сбрасывать pointer/pinch refs в `onBlur` (`11.4.5`). |
| **`R-11.4-05`** | Tablet & Landscape Touch Targets (`DEF-11.3-02`) | На `768×1024` и ландшафтных телефонах (`>= 640px`) активируются кнопки `25–36 px`, затрудняя сенсорное управление. | High | Medium | **Confirmed in Playwright** (`768×1024`) | Внедрить `@media (pointer: coarse)` + `100dvh` + `env(safe-area-inset-*)` в `11.4.3`. |
| **`R-11.4-06`** | 3D/2D Projection Regression | Оптимизации `isoRenderer3D.ts` (`InstancedMesh`) могут нарушить 1:1 совпадение с `iso.ts` или скрытие срубленных деревьев. | Medium | High | Mitigable | Обязательный прогон `T-V14-51` (`< 0.01 px`) и `T-V14-52` после каждого шага `11.4.2`. |
| **`R-11.4-07`** | Accidental Scope Creep into `v14.2` / `src/core/*` | Попытка исправить геймплейные/балансовые вопросы (`OD-RUNTIME-001`, `OD-001..020`) без решения владельца. | Low | Critical | Controlled | Жёсткая проверка SHA-256 `src/core/*` и `public/assets/aistudio/*` на каждом этапе; любые вопросы `OD-*` остаются `BLOCKED`. |
| **`R-11.4-08`** | Preview QA Visibility | Vercel Deployment Protection (`HTTP 302` → `sso-api`) не позволяет агенту автоматически проверять Preview URL без Shareable Link / Vercel MCP. | High | Low | **Confirmed** (`curl` `302`) | Не отключать Deployment Protection глобально; использовать ручной тест владельца или одноразовый Shareable Link. |
