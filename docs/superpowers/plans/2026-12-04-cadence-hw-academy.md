# Cadence 硬件工程师全配套学习平台 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete offline-capable, single-file interactive Web learning platform (`dist/index.html`) for board-level hardware engineers focusing on Cadence OrCAD Capture + Allegro PCB + PSpice, 3-tier hands-on projects (integrating SI-V300 industrial cases), 6 interactive calculators, a Cadence cheatsheet/DRC dictionary, and a 30-question quiz with mistake book.

**Architecture:** Modular React 18 + TypeScript + Vite application bundled with `vite-plugin-singlefile` into a zero-dependency standalone `dist/index.html` that opens offline directly in any modern browser. Pure math calculators (`src/utils/calculators.ts`), validated `localStorage` + JSON backup storage (`src/utils/storage.ts`), and domain datasets (`src/data/*.ts`) are strictly decoupled from UI views (`src/components/*.tsx`) and covered by Vitest unit tests.

**Tech Stack:** React 18, TypeScript 5, Vite 6, `vite-plugin-singlefile`, `lucide-react`, Vitest, jsdom.

---

## File Map

- `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`: Project build, TypeScript, single-file bundling, and Vitest config.
- `src/types/index.ts`: All shared TypeScript interfaces (`Lesson`, `Stage`, `ProjectSpec`, `CheatEntry`, `QuizQuestion`, `UserProgress`, `NavSection`).
- `src/index.css`: Dark/light industrial EDA theme variables, layout styles, responsive utilities, print/code styling.
- `src/utils/calculators.ts` + `src/utils/calculators.test.ts`: 6 pure hardware calculation engines + unit tests.
- `src/utils/storage.ts` + `src/utils/storage.test.ts`: `localStorage` persistence, JSON export/import validation + unit tests.
- `src/data/curriculum.ts`: 6 stages × 4 lessons = 24 structured Cadence & hardware lessons.
- `src/data/projects.ts`: 3-tier hands-on projects (2-layer USB-C debug board, 4-layer STM32+Eth/RS485 board, 6-layer FPGA/SI-V300 industrial controller).
- `src/data/cheatsheet.ts`: OrCAD shortcuts (≥22), Allegro commands (≥24), `pcbenv/env` template, Netlist & DRC error dictionary (≥16).
- `src/data/quiz.ts`: 30 curated engineering & real-world debug questions + explanations.
- `src/data/data.test.ts`: Automated integrity tests across all datasets.
- `src/components/diagrams/EngineeringDiagrams.tsx`: Crisp inline SVG diagrams (stackups, microstrip/stripline, Buck loop, 3-tier project architectures, TB_PG wired-OR schematic).
- `src/components/Sidebar.tsx`, `src/components/SearchModal.tsx`, `src/components/Dashboard.tsx`: App navigation, `Ctrl+K` global search, progress overview & backup controls.
- `src/components/CurriculumView.tsx`, `src/components/ProjectsLab.tsx`: Course reader with notes & completion tracking, and 3-tier interactive project workshop.
- `src/components/CheatsheetView.tsx`, `src/components/CalculatorsView.tsx`, `src/components/QuizView.tsx`: Command/DRC lookup, 6-in-1 calculator workbench, and quiz + mistake book.
- `src/App.tsx`, `src/main.tsx`: Root shell wiring state, theme, keyboard shortcuts, and all 6 sections.

---

### Task 1: Project Scaffolding, Types & Theme System

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `index.html`
- Create: `src/types/index.ts`
- Create: `src/index.css`

- [ ] **Step 1: Create `package.json` and config files**

Write `package.json`:
```json
{
  "name": "cadence-hw-academy",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "test": "vitest run",
    "preview": "vite preview"
  },
  "dependencies": {
    "lucide-react": "^0.469.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    "jsdom": "^25.0.1",
    "typescript": "^5.7.2",
    "vite": "^6.0.7",
    "vite-plugin-singlefile": "^2.0.3",
    "vitest": "^2.1.8"
  }
}
```

Write `tsconfig.json`, `vite.config.ts` (enabling `react()` + `viteSingleFile()`), `vitest.config.ts` (`environment: 'jsdom'`), and `index.html` (`lang="zh-CN"`, title `Cadence 硬件工程师全配套学习平台`).

- [ ] **Step 2: Define shared types in `src/types/index.ts`**

Define `NavSection` (`'dashboard' | 'curriculum' | 'projects' | 'cheatsheet' | 'calculators' | 'quiz'`), `DiagramId`, `Lesson`, `Stage`, `ProjectCheckItem`, `ProjectSpec`, `CheatCategory`, `CheatEntry`, `QuizQuestion`, and `UserProgress`.

- [ ] **Step 3: Create `src/index.css`**

Define `[data-theme="dark"]` (default `#0B111A` canvas, `#121A26` surface, `#223044` border, `#38BDF8` accent, `#F59E0B` amber, `#10B981` green, `#EF4444` red) and `[data-theme="light"]` (`#F8FAFC` / `#FFFFFF` / `#CBD5E1` / `#0284C7`), plus crisp component utility classes for cards, grids, tables, badges, buttons, code blocks, inputs, and responsive sidebars.

- [ ] **Step 4: Install dependencies**

Run: `npm install` in `C:\Users\1\.gemini\antigravity\scratch\cadence-hw-academy` (with network access if sandbox blocks npm registry).
Expected: `node_modules` installed cleanly with exit code 0.

- [ ] **Step 5: Commit scaffolding**

Run: `git add package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts index.html src/types/index.ts src/index.css` and `git commit -m "chore: scaffold Vite React TS project with singlefile build and theme"`

---

### Task 2: Hardware Calculators Engine (`src/utils/calculators.ts` — TDD)

**Files:**
- Create: `src/utils/calculators.test.ts`
- Create: `src/utils/calculators.ts`

- [ ] **Step 1: Write failing unit tests in `src/utils/calculators.test.ts`**

Write tests covering all 6 calculation functions:
1. `calcTraceWidth({ currentA: 2, copperOz: 1, tempRiseC: 10, layer: 'external', lengthMm: 50 })`: verifies width is around `28–32 mil` (`~0.75 mm`) and voltage drop > 0; verifies internal layer requires ~2x wider trace than external; verifies invalid inputs return `error`.
2. `calcImpedance({ topology: 'microstrip', er: 4.3, hMil: 4, wMil: 6.5, tMil: 1.4, sMil: 6 })`: verifies single-ended `z0` near `50 Ω` (`42–58 Ω`) and differential `zDiff < 2 * z0`; tests `stripline` mode.
3. `calcViaParams({ drillMm: 0.3, padMm: 0.6, boardThicknessMm: 1.6, totalCurrentA: 3, platingMil: 1 })`: verifies positive single-via current, inductance in `0.8–2.0 nH`, and `recommendedVias >= 2`.
4. `calcDcdcDivider({ vout: 3.3, vref: 0.6, rBotKohm: 10 })`: verifies `rTopIdealKohm === 45`, E96 match `45.3 kΩ`, actual `vout` within `±1%`; tests `vout <= vref` returns `error`.
5. `calcRcFilter({ rOhm: 1000, cNf: 10, signalFreqHz: 100000 })`: verifies `fcHz` ≈ `15915.5 Hz`, `tauUs` = `10`, `riseTimeUs` ≈ `22`, and warning flag true when `signalFreqHz > fcHz / 3`.
6. `calcLedResistor({ supplyV: 3.3, vfV: 1.8, targetMa: 5 })`: verifies ideal `300 Ω`, E24 match `300 Ω` or `330 Ω`, power `< 0.05 W` (`0402/0603`), and `supplyV <= vfV` returns `error`.

- [ ] **Step 2: Run Vitest to confirm failure**

Run: `npx vitest run src/utils/calculators.test.ts`
Expected: FAIL (`Cannot find module './calculators'`).

- [ ] **Step 3: Implement `src/utils/calculators.ts`**

Implement clean, pure, side-effect-free TypeScript functions with full E24 and E96 standard resistor tables, exact IPC-2221 / IPC-2141 / Hammerstad / via-inductance formulas, boundary guards, and engineering advice strings.

- [ ] **Step 4: Run Vitest to verify all calculator tests pass**

Run: `npx vitest run src/utils/calculators.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

Run: `git add src/utils/calculators.ts src/utils/calculators.test.ts` and `git commit -m "feat: add 6 offline hardware calculation engines with unit tests"`

---

### Task 3: Storage & JSON Backup Validation (`src/utils/storage.ts` — TDD)

**Files:**
- Create: `src/utils/storage.test.ts`
- Create: `src/utils/storage.ts`

- [ ] **Step 1: Write failing unit tests in `src/utils/storage.test.ts`**

Test:
- `loadProgress()` returns default `UserProgress` (`version: 1`, `theme: 'dark'`, empty arrays/maps) when storage is empty.
- `saveProgress()` + `loadProgress()` round-trips completed lessons, notes, project checks, quiz history, and theme.
- `loadProgress()` safely falls back to defaults when `localStorage` contains malformed JSON or wrong schema.
- `parseProgressBackup()` accepts valid exported JSON and rejects missing fields, wrong types, or invalid JSON with clear Chinese error message.

- [ ] **Step 2: Run Vitest to confirm failure**

Run: `npx vitest run src/utils/storage.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/utils/storage.ts`**

Implement `STORAGE_KEY`, `createDefaultProgress()`, `loadProgress()`, `saveProgress()`, `exportProgressJson()`, and `parseProgressBackup()` with strict runtime type checks.

- [ ] **Step 4: Run Vitest to verify tests pass**

Run: `npx vitest run src/utils/storage.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

Run: `git add src/utils/storage.ts src/utils/storage.test.ts` and `git commit -m "feat: add resilient localStorage persistence and JSON backup validation"`

---

### Task 4: Domain Datasets (Curriculum, Projects, Cheatsheet, Quiz + Integrity Tests)

**Files:**
- Create: `src/data/curriculum.ts`
- Create: `src/data/projects.ts`
- Create: `src/data/cheatsheet.ts`
- Create: `src/data/quiz.ts`
- Create: `src/data/data.test.ts`

- [ ] **Step 1: Author `src/data/curriculum.ts`**

Create all **6 Stages × 4 Lessons = 24 rich, deeply technical lessons** (`s1-1`..`s6-4`), each containing: `id`, `stageId`, `code`, `title`, `durationMin`, `difficulty`, `summary`, `objectives[]`, `diagramId?`, `concepts[]` (structured subsections with title & body), `cadenceSteps[]` (menu path / command + concrete instructions for OrCAD/Allegro 17.4–23.1), `pitfalls[]`, and `practiceTask`. Include real SI-V300 examples in Stage 1 (`Heterogeneous FPGA split`), Stage 2 (`FGG484 BGA`), Stage 4 (`LTM4657 Kelvin Sense`, `CDCD800 PCIe clocks`), and Stage 6 (`TB_PG 9-optocoupler wired-OR`, `0.64V in-circuit ESD bypass`, `CF3_LED` cathode voltage proof, visual bent-pin check).

- [ ] **Step 2: Author `src/data/projects.ts`**

Create all **3 complete tiered hands-on projects**:
- `proj-l1`: Level 1 — 2-layer USB-C Power & Dual-Isolated UART Debug Board (full spec table, key IC selection, 2-layer rules, CM constraints, layout steps, 14-item checklist across Schematic / Layout / DFM / Debug).
- `proj-l2`: Level 2 — 4-layer STM32 + RMII Ethernet + Isolated RS485 Industrial Control Board (4-layer `TOP-GND-PWR-BOT` stackup, 100Ω diff pair + magnetics voiding, 16-item checklist + intentional layout review traps).
- `proj-l3`: Level 3 — 6-layer Artix-7 (`FGG484`) + High-Speed Bus Industrial Test Controller (integrating SI-V300 `LTM4657`/`LTM4656`, 9-opto `TB_PG`, `CDCD800` PCIe clock fanout, multi-FPGA JTAG/SPI chain, 18-item checklist).

- [ ] **Step 3: Author `src/data/cheatsheet.ts`**

Create:
- `ORCAD_CHEATS` (24 entries: hotkeys, Capture menus, CIS/BOM/Annotate/DRC/Netlist)
- `ALLEGRO_CHEATS` (26 entries: routing, slide, delay tune, shape/Z-Copy, relative coords `ix/iy`, CM, Artwork)
- `ENV_TEMPLATE` (ready-to-copy industrial Allegro `pcbenv/env` file with Chinese comments)
- `DRC_ERRORS` (18 entries: `ALG0036`, `Footprint not found`, `Pin mismatch`, `L-L`, `L-P`, `P-P`, `T-T`, `S-S`, `Package-to-Package`, `Unconnected Pin`, `Acid Trap`, `Diff Pair Phase`, etc., each with code, category, meaning, root cause, and step-by-step fix).

- [ ] **Step 4: Author `src/data/quiz.ts`**

Create **30 curated single-choice engineering questions** distributed evenly across all 6 stages (5 per stage), each with `id`, `stageId`, `lessonId`, `tag`, `question`, `options` (4 strings), `answerIndex`, and detailed `explanation`.

- [ ] **Step 5: Write and run `src/data/data.test.ts`**

Verify: 6 stages, 24 unique lesson IDs, 3 projects with unique check IDs, ≥22 OrCAD cheats, ≥24 Allegro cheats, ≥16 DRC errors, 30 unique quiz questions with valid `answerIndex` (0–3) and valid `lessonId` references.
Run: `npx vitest run src/data/data.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit datasets**

Run: `git add src/data/` and `git commit -m "feat: add 24 lessons, 3 tiered projects, Cadence cheatsheet, and 30 quiz questions"`

---

### Task 5: Reusable Engineering SVG Diagrams (`src/components/diagrams/EngineeringDiagrams.tsx`)

**Files:**
- Create: `src/components/diagrams/EngineeringDiagrams.tsx`

- [ ] **Step 1: Build crisp vector SVG diagrams**

Implement `EngineeringDiagram` component supporting `diagramId`:
- `'cadence-flow'`: End-to-end OrCAD → Padstack/Allegro → CM → Gerber/DFM → Debug pipeline diagram.
- `'stackup-4-6'`: Side-by-side 4-layer (`SIG-GND-PWR-SIG`) & 6-layer (`SIG-GND-SIG-SIG-PWR-SIG`) cross-section with return-path arrows.
- `'buck-loop'`: DCDC hot switching loop vs quiet Kelvin Sense feedback path (`LTM4657` / Buck style).
- `'tb-pg-chain'`: SI-V300 `TB_PG` parallel wired-OR optocoupler chain (`TLP4176G` NC + `TLP3215` NO) + LED cathode/ESD bypass illustration.
- `'proj-l1'`, `'proj-l2'`, `'proj-l3'`: Clean block diagrams for Level 1, Level 2, and Level 3 projects.
- `'impedance-section'`: Dynamic microstrip vs stripline SVG cross-section used inside `CalculatorsView`.

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: Exit code 0 (or only missing App files if App not yet created; verify cleanly once wired).

- [ ] **Step 3: Commit**

Run: `git add src/components/diagrams/EngineeringDiagrams.tsx` and `git commit -m "feat: add interactive engineering SVG diagrams"`

---

### Task 6: App Shell, Navigation, Global Search & Dashboard

**Files:**
- Create: `src/components/Sidebar.tsx`
- Create: `src/components/SearchModal.tsx`
- Create: `src/components/Dashboard.tsx`
- Create: `src/App.tsx`
- Create: `src/main.tsx`

- [ ] **Step 1: Implement `Sidebar.tsx`, `SearchModal.tsx`, `Dashboard.tsx`**

- `Sidebar`: displays brand header, `Ctrl+K` search trigger button, 6 nav items with live progress badges, overall mastery progress bar, and theme toggle (`Dark EDA / Light Doc`).
- `SearchModal`: instant cross-domain search across all 24 lessons, 3 projects, Cadence commands, DRC error codes, and quiz questions; clicking any result jumps directly to that view/item.
- `Dashboard`: 4 KPI cards, recommended next lesson & current project shortcut, 6-stage mastery grid, and JSON backup Export / Import / Reset controls with clear status toast.

- [ ] **Step 2: Wire `App.tsx` and `main.tsx`**

Connect `UserProgress` state persisted automatically via `saveProgress()`, `data-theme` attribute on `document.documentElement`, `Ctrl+K` / `Escape` keyboard listeners, and routing across all 6 views (initially stubbing or directly mounting Views from Tasks 7–8 once created).

- [ ] **Step 3: Commit shell**

---

### Task 7: Curriculum Reader & 3-Tier Projects Lab

**Files:**
- Create: `src/components/CurriculumView.tsx`
- Create: `src/components/ProjectsLab.tsx`

- [ ] **Step 1: Implement `CurriculumView.tsx`**

Left collapsible stage/lesson list (with completion checkmarks) + main lesson reader showing objectives, SVG diagram (when present), structured concepts, numbered Cadence menu/command steps, pitfalls warning box, practice assignment, auto-saved personal notes textarea, previous/next navigation, and "标记已掌握 / 取消完成" toggle.

- [ ] **Step 2: Implement `ProjectsLab.tsx`**

Level 1 / Level 2 / Level 3 selector cards with progress bars + tabbed workspace per project (`系统架构与选型` / `叠层与 CM 约束规则` / `Layout 分步要点` / `实战验收打卡清单`), persisting every checkbox to `UserProgress.projectChecks`.

- [ ] **Step 3: Commit**

---

### Task 8: Cheatsheet, Offline Calculators & Quiz Views

**Files:**
- Create: `src/components/CheatsheetView.tsx`
- Create: `src/components/CalculatorsView.tsx`
- Create: `src/components/QuizView.tsx`

- [ ] **Step 1: Implement `CheatsheetView.tsx`**

4 tabs (`OrCAD 快捷键`, `Allegro 命令与热键`, `pcbenv/env 配置模板`, `网表与 DRC 报错辞典`), live keyword filter, and one-click Copy button for the `env` template with copied confirmation state.

- [ ] **Step 2: Implement `CalculatorsView.tsx`**

6-tab calculator workbench powered strictly by `src/utils/calculators.ts`, displaying live outputs, unit conversions, engineering warnings, standard E24/E96 recommendations, and dynamic microstrip/stripline SVG cross-section.

- [ ] **Step 3: Implement `QuizView.tsx`**

Mode selector (`按阶段专项`, `随机 10 题模考`, `错题本重练`), interactive option selection, instant grading + detailed explanation + jump-to-lesson link, automatic wrong-question tracking, and mistake-book removal button.

- [ ] **Step 4: Commit**

---

### Task 9: Full Verification, Single-File Offline Build & Browser QA

**Files:**
- Verify: `dist/index.html`
- Create: `一键打开学习平台.bat` (convenience double-click launcher in project root)

- [ ] **Step 1: Run complete unit test suite**

Run: `npm test`
Expected: 100% PASS across `calculators.test.ts`, `storage.test.ts`, `data.test.ts`.

- [ ] **Step 2: Run TypeScript check and production single-file build**

Run: `npm run build`
Expected: Zero TypeScript errors, `dist/index.html` generated as a self-contained single HTML file with zero external script/CSS links.

- [ ] **Step 3: Verify rendered app in real browser**

Verify all 6 views render cleanly, dark/light theme toggles cleanly, `Ctrl+K` search works, calculator live updates work, quiz grading works, and browser console has zero runtime errors.

- [ ] **Step 4: Final commit and delivery summary**

Run: `git status` and commit any remaining files cleanly.
