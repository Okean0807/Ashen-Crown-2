# ASHEN CROWN — PHASE 11.4: MOBILE RENDERING ANALYSIS

**Дата:** 2026-11-28\
**Базовый RC:** `a251cfae6a8f4553460b6ab0cfe61736112a62a6`\
**Анализируемые файлы:** `src/game/isoRenderer3D.ts` (1407 строк), `src/game/isoModels3D.ts` (1516 строк), `src/game/isoTextures3D.ts` (418 строк), `src/game/renderer.ts`, `src/game/iso.ts`, `src/App.tsx`

> **Критическое методологическое правило:** показатели `2–6 FPS` из Playwright получены на CPU SwiftShader (`Vulkan 1.3.0 SwiftShader Device`) и **НЕ** отражают реальную производительность мобильных GPU (Adreno / Mali / Apple GPU). Все решения о внедрении оптимизаций из этого документа должны опираться на реальные замеры с Android-смартфона (`/?diag=1`).

---

## 1. Аудит текущего рендер-конвейера

| Компонент | Текущая реализация (код) | Оценка для мобильных GPU |
|---|---|---|
| **WebGLRenderer** | `isoRenderer3D.ts:206-211`: `antialias: !this.isMobileProfile`, `powerPreference: 'high-performance'`, `alpha: false`, `preserveDrawingBuffer: false` | Хорошая база; однако `isMobileProfile` вычисляется 1 раз в конструкторе (`lines 202-204`) и не обновляется при смене ориентации |
| **DPR и масштабирование** | `isoRenderer3D.ts:218-219`: `maxDpr = isSoftwareGl ? 1.0 : isMobileProfile ? 1.5 : 2.0`; 2D overlay в `App.tsx:175-176` также ограничивает DPR до `1.5` на `< 820px` | Разумный потолок `1.5`; при просадке FPS на слабых GPU может потребоваться динамический шаг `1.0–1.5` |
| **Изометрическая проекция и камера** | `OrthographicCamera` (`isoRenderer3D.ts:246`), 1:1 совпадение с 2D `iso.ts` (`< 0.01 px`, проверено `T-V14-51`), zoom `1.0x–3.0x` | Надёжно, менять математику проекции запрещено |
| **Draw Calls и треугольники** | Замерено в `/?diag=1`: Mobile `390×844` → **`DC: 265`, `Tri: 22 430`**; Desktop `1280×720` → **`DC: 459`, `Tri: 28 958`** при `22` активных игровых объектах (`18` юнитов, `4` здания) | **Главный вероятный узкий узел на мобильных GPU:** `InstancedMesh` не используется нигде; статические деревья, камни, кусты и элементы декора рисуются сотнями отдельных draw calls |
| **Тени и освещение** | `isoRenderer3D.ts:159-164, 223-224`: `PCFSoftShadowMap` включён на всех не-SwiftShader GPU; `sunLight` + `spellLight` + `bindstoneLight` + `portalLight` + `campfireLights[]` + `RoomEnvironment` PMREM IBL (`lines 250-255`) | На мобильных tile-based GPU сочетание `PCFSoftShadowMap` + multiple `PointLight` + PMREM IBL создаёт высокую нагрузку на фрагментный шейдер |
| **Текстуры** | Процедурные canvas-текстуры (`isoTextures3D.ts`), `maxAniso = isMobileProfile ? 2 : maxAniso` (`isoRenderer3D.ts:259`), `DataTexture` тумана войны (`lines 171-173`) | Хорошо: нет внешних сетевых загрузок текстур, низкий риск IO-фризов |
| **WebGL Context Loss & 2D Fallback** | `isoRenderer3D.ts:233-237` + `App.tsx:134-152, 244-257`: при отказе инициализации, `webglcontextlost` или исключении `render()` срабатывает автооткат на `canvas2d` (`50–60 FPS`). Обработчика `webglcontextrestored` нет | Надёжный откат в 2D, но при временной потере контекста после сворачивания Chrome на Android игра останется в 2D до перезагрузки страницы |
| **Утилизация ресурсов (`dispose`)** | `isoRenderer3D.ts:1385-1407`: освобождает `terrainMesh`, `skirtMesh`, `floraGroup`, снимает `webglcontextlost` | Требуется аудит полноты освобождения `envRT`, `fogDataTex`, `textures`, `models` и `renderer.dispose()` при повторном перемонтировании |

---

## 2. Предлагаемые оптимизации (внедрять ТОЛЬКО после замеров на реальном Android)

### Оптимизация R1 — Инстансинг статических пропов и наземной флоры (`THREE.InstancedMesh`)
1. **Узкое место:** сотни отдельных `Mesh` для деревьев, камней и травы формируют основную часть `DC: 265–459`.
2. **Файлы и функции:** `src/game/isoRenderer3D.ts` (`propGroup`, `floraGroup`, `buildWorldProps`), `src/game/isoModels3D.ts`.
3. **Ожидаемый эффект:** снижение Draw Calls в 3–5 раз (ориентировочно с `265` до `< 80–100` на мобильном экране) без изменения геометрии и внешнего вида.
4. **Риски регрессии:** ошибки матриц трансформации/высоты, сломанный `frustumCulled` у `InstancedMesh` (нужно корректно задавать `boundingSphere`), неверное скрытие срубленных деревьев (для интерактивных ресурсов — обновление матрицы/видимости инстанса).
5. **Как измерять:** сравнение `DC`, `Tri`, `FPS` и `frameMs` в `/?diag=1` на одном и том же Android-смартфоне до и после + прохождение `T-V14-51` (`< 0.01 px`).

### Оптимизация R2 — Мобильный профиль теней и вторичных `PointLight`
1. **Узкое место:** `PCFSoftShadowMap` + несколько `PointLight` на мобильном фрагментном шейдере.
2. **Файлы и функции:** `src/game/isoRenderer3D.ts` (конструктор, `sunLight`, `campfireLights`, `spellLight`).
3. **Ожидаемый эффект:** снижение времени фрагментного прохода GPU и нагрева устройства на средних/бюджетных Android-чипсетах без «вымывания» картинки (сохраняя `sunLight` + `HemisphereLight` + `RoomEnvironment`).
4. **Риски регрессии:** визуальное отличие теней/бликов (компенсируется калибровкой и визуальным сравнением скриншотов; запрещено бездумно отключать освещение).
5. **Как измерять:** `FPS` и `frameMs` в бою на физическом Android (`/?diag=1`).

### Оптимизация R3 — Корректный `webglcontextrestored` и полный `dispose()`
1. **Узкое место:** отсутствие восстановления 3D после фонового сворачивания Android Chrome (`webglcontextlost` без `webglcontextrestored`).
2. **Файлы и функции:** `src/game/isoRenderer3D.ts` (`constructor`, `dispose`), `src/App.tsx` (mount effect).
3. **Ожидаемый эффект:** стабильное восстановление 3D (или контролируемое удержание 2D fallback без утечек GPU-памяти).
4. **Риски регрессии:** двойной рендер или гонка при быстром сворачивании/разворачивании.
5. **Как измерять:** тест сворачивания Chrome на 10 секунд на Android + Playwright тест симуляции `WEBGL_lose_context`.
