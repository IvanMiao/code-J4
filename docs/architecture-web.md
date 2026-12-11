# Web Narrative Architecture & Dual-Era Alignment

> **Decision**: Stay on **Web (TypeScript + Vite + Ink + Canvas stage + HTML/DOM narrative UI)** instead of migrating to Godot. Both the **Modern line** and the **Late-Ming line** now share one unified **Pentiment-style dialogue-investigation grammar**, distinguished visually by era medium and typography rather than split into two incompatible genres.

## 1. Why Web + DOM Overlay (instead of Godot or Canvas-only UI)

1. **Typography and marginalia are the core gameplay**: Both timelines hinge on CJK line-breaking, bespoke calligraphic or editorial fonts, inline strike-through corrections (`〔錯｜對〕`), and clickable inline glossary terms (ancient marginalia / modern field notes). HTML/CSS handles these natively at full HiDPI clarity.
2. **Stage rendering stays thin**: With both eras aligned on 2D stage exploration + dialogue investigation, the canvas only needs layered backgrounds/parallax, character movement & seated pose loops, foreground occlusion, ambient motion, and camera projection.
3. **High-velocity AI-assisted workflow**: Pure TypeScript + Ink + Vitest + headless `sim` + static `lint:story` + instant browser preview (`?map=...&start=...`) keeps narrative iteration and automated checks fast. Desktop distribution (Steam/macOS/Linux) can later wrap the same bundle via Tauri or Electron.

## 2. Four-Layer Architecture

```text
1. Narrative & Simulation Core (src/story/, src/engine/ — pure TS, zero canvas/DOM deps)
   - StoryRunner (inkjs), EraTheme (modern vs ming), Glossary tokenizer, map/walk/save

2. Stage Renderer (src/game/scenes/Field.ts, Actor.ts, Ambient.ts — Canvas only)
   - Layered world plates, parallax, Y-sort actors, seated pose loops, foreground cutouts,
     ambient motion, audio loops, and World-to-Screen actor bounds projection

3. DOM Narrative Overlay (src/game/ui/NarrativeOverlay.ts, bubble-layout.ts, narrative-overlay.css)
   - Single actor-anchored speech bubble & narration card system for BOTH eras
   - Modern (`data-era="modern"`): editorial white/slate card, crisp sans + mono tags,
     optional portrait thumbnail, teal field-note glossary highlights
   - Ancient (`data-era="ming"`): aged xuan-paper card, character calligraphy hands,
     carmine strike-through corrections (`〔錯｜對〕`) and classical marginalia popovers
   - Choice menus, system menu, timeline switcher pill, HUD chrome, and toasts

4. Offline Content & Asset Pipeline (content/, tools/)
   - Ink (.ink) as narrative source of truth
   - Tiled (.tmj) as spatial source of truth (prefer authoring polygons/triggers in Tiled UI
     against finished plates rather than hand-coding coordinates in scripts)
   - Shared glossary (`content/data/glossary.yaml`) for clickable term annotations across eras
```

## 3. Visual Differentiation Between Aligned Eras

| Dimension | Modern Line (`modern-editorial`) | Ancient Line (`ming-woodblock`) |
| :--- | :--- | :--- |
| **Gameplay Grammar** | Dialogue-driven 2D stage investigation | Dialogue-driven 2D stage investigation |
| **Visual Medium** | Contemporary editorial / Risograph / architectural blueprint feel | Late-Ming woodblock print on aged xuan paper |
| **Dialogue Container** | Actor-anchored crisp card (slate border, hard offset shadow, mono speaker tag, optional portrait) | Actor-anchored xuan-paper bubble (ink border, carmine speaker tab, calligraphy hand per character) |
| **Narration** | Dark slate editorial caption card | Centered xuan-paper book caption |
| **Marginalia / Glossary** | Field-note archive popover (`测绘档案` / `文献`) | Classical woodblock commentary popover (`典籍` / `志怪`) |
| **Typography** | Modern sans-serif + monospace metadata | Subsetted OFL handwriting fonts (`Hand Song/Kai/Brush/Xing/Rough TC`) |

## 4. Development Workflow Going Forward

1. **Whitebox First, Art Last**: Validate new scenes, investigation beats, and cross-era links with greybox plates + Tiled `.tmj` + real Ink script before generating final art.
2. **Tiled as Spatial Editor**: Draw `walkable`, `blocked`, `foreground`, and `triggers` visually over the plate in Tiled instead of maintaining one-off coordinate Python generators.
3. **Next Architectural Milestones**:
   - Migrate Modern scenes to dedicated modern-editorial stage art (aligned side/stage framing, replacing legacy 98-pixel RPG placeholders).
   - Add an **Investigation Notebook / Cross-Era Clue Panel** in the DOM overlay so clues found in late-Ming texts explicitly cross-reference Modern archive entries.
   - Replace the legacy `Battle.ts` stub with a unified **Debate / Deduction** presentation mode shared by both eras.
