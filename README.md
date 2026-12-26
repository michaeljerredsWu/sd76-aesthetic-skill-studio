# SD76 Teacher Aesthetic Skill Studio

A shareable **Google Apps Script Web App** designed for the **`sd76.ab.ca`** Google Workspace domain that helps teachers craft and export a reusable AI **Skill (`SKILL.md`)** for their preferred classroom aesthetic.

## What Teachers Can Do
- **Start from 6 K–12 Curated Presets** (*Warm Elementary Craft*, *Clean Modern STEM*, *Editorial Humanities*, *High-Contrast Accessible (UDL)*, *Nature & Inquiry Studio*, *Early Years Playful*).
- **Answer Guided Questions & Tune Controls** across 5 steps:
  1. **Basics & Tone** — grade band, subject focus, mood archetype, formality/scaffolding/energy sliders, and UDL/accessibility defaults.
  2. **Visual System** — color pickers with live **WCAG AA/AAA contrast badges**, Google Font pairings, corner radius, borders, elevation, and density.
  3. **Handouts** — Letter/Legal setup, ink-saver & B&W photocopy modes, header styles, student answer spaces, and blueprints for Guided Notes, Worksheets, Lab Sheets, Readings, Exit Tickets, and Rubrics.
  4. **Whiteboard Slides** — 16:9 / 4:3, light/warm/dark board polarity, back-of-room minimum font size (`20pt–38pt`), bullet caps, and activity cues.
  5. **Classroom Websites** — top/sidebar/minimal navigation, Chromebook-first responsiveness, print buttons, and interactive self-check cards.
- **Live Interactive Previews** — preview realistic handouts (with a **B&W Photocopy Simulator**), whiteboard slides (with a **Back-of-Room Legibility** check), classroom websites (with a **Tablet/Phone** toggle), and the live compiled **`SKILL.md`**.
- **Optional BYOK Gemini Sample Extractor** — teachers can paste their own Gemini API key (never stored server-side) and upload a screenshot/photo of a favorite worksheet, slide, or website to auto-extract its visual tokens into the Studio.
- **Save to Google Drive & Export** — saves `Teacher Aesthetic Skills/<skill-slug>/SKILL.md` and `aesthetic-profile.json` directly into the teacher's own Google Drive, plus one-click Copy, Download `SKILL.md`, and JSON Import/Export.

---

## Deploying to `sd76.ab.ca` (Google Apps Script)

### Option A: Copy-Paste in Google Apps Script (Fastest, No CLI Needed)
1. Go to [script.google.com](https://script.google.com) while signed into your `@sd76.ab.ca` account and click **New Project**.
2. Name the project **SD76 Teacher Aesthetic Skill Studio**.
3. In **Project Settings** (gear icon), check **Show "appsscript.json" manifest file in editor**.
4. Copy each file from [`gas/`](./gas/) into the Apps Script editor with the exact matching filename:
   - `appsscript.json`
   - `Code.gs`
   - `Index.html`
   - `Styles.html`
   - `Presets.html`
   - `SkillGenerator.html`
   - `PreviewRenderer.html`
   - `App.html`
5. Click **Deploy → New deployment → Web app**:
   - **Execute as**: `User accessing the web app`
   - **Who has access**: `Anyone within sd76.ab.ca`
6. Click **Deploy**, authorize the Drive/External Request scopes once, and share the resulting `https://script.google.com/a/macros/sd76.ab.ca/s/.../exec` URL with teachers!

### Option B: Deploy with `clasp`
```bash
npm install -g @google/clasp
clasp login
cd gas
clasp create --type webapp --title "SD76 Teacher Aesthetic Skill Studio"
clasp push
clasp deploy --description "Initial SD76 domain release"
```

---

## Local Development & Testing

Build the standalone local preview (`dist/local-preview.html`) and run the unit test suite (requires Node.js 18+):

```bash
node scripts/build-local.mjs
node --test tests/skill-generator.test.mjs
```

Then open `dist/local-preview.html` in your browser to test the full Studio locally (including BYOK Gemini extraction and local browser storage fallback for Save/Load).

---

## Using the Generated `SKILL.md`

Teachers can place their downloaded `SKILL.md` into:
- **Project / Workspace**: `.agents/skills/<skill-slug>/SKILL.md`
- **Global (all projects)**: `~/.gemini/config/skills/<skill-slug>/SKILL.md`

Or paste its contents into any AI assistant that supports skill/instruction files.
