<div align="center">

<img src="docs/assets/jones-wordmark-dark.png" width="180" alt="Jones Snowboards" />

# Jones Next Astra · Snowboard Size Finder

**An offline H5 mini tool for RedNote (Xiaohongshu) that finds your board, your size and your stance — R series, currently R8.**
Glacier-white interface, multi-rider profiles, a custom LINEUP and 14 poster themes, with 48 Jones boards checked size by size.

[![Version](https://img.shields.io/badge/version-R8-d2611f?style=flat-square)](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8)
[![License](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/RedNote-mini%20tool-ff2442?style=flat-square)](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/)
[![Runtime](https://img.shields.io/badge/runtime-offline%20H5%20%C2%B7%20ES2017-1f6feb?style=flat-square)](#-local-development-and-verification)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square)](#-local-development-and-verification)
[![Catalog](https://img.shields.io/badge/catalog-48%20boards%20%C2%B7%20276%20sizes-8b949e?style=flat-square)](data/jones-specs.md)
[![Posters](https://img.shields.io/badge/posters-14%20themes-d2611f?style=flat-square)](#-features)

[⬇️ Download the RedNote package](dist/jones-26-27-size-helper.zip) · [📦 R8 Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) · [📘 63-page design guide](docs/jones-next-astra/Jones-Next-Astra-UI-02-R8-Design-Guide-Lite.pdf) · [🚀 Quick start](#-quick-start) · **[简体中文](README.md)**

<br/>

<img src="docs/screenshots/home.webp" width="200" alt="Home" />
<img src="docs/screenshots/detail.webp" width="200" alt="Board detail" />
<img src="docs/screenshots/result.webp" width="200" alt="Fit result" />
<img src="docs/screenshots/xray.webp" width="200" alt="X-ray view" />

<img src="docs/screenshots/compare.webp" width="200" alt="Model comparison" />
<img src="docs/screenshots/finder.webp" width="200" alt="Model search" />
<img src="docs/screenshots/poster-air.webp" width="280" alt="Share poster · Snow Chase" />

</div>

> **Two product lines, developed in parallel and never merged.** This branch, `jones-next-astra`, is the only development line of **Jones Next Astra**; its version numbers always start with **R** (currently **R8**). [`main`](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/blob/main/README.md) is the separate V series (currently V2.5.1). The two lines branched at `v2.5.1`; features, fixes and releases are never synced across them. See [Release lines and history](#-release-lines-and-history).

## Contents

<table>
<tr><td>✨ <a href="#-features">Features</a></td><td>🚀 <a href="#-quick-start">Quick start</a></td><td>🧭 <a href="#-how-to-use">How to use</a></td></tr>
<tr><td>📊 <a href="#-reading-the-result">Reading the result</a></td><td>📐 <a href="#-how-candidate-sizes-are-ranked">Size ranking</a></td><td>🔒 <a href="#-sharing-and-privacy">Sharing & privacy</a></td></tr>
<tr><td>👤 <a href="#-multi-rider-profiles">Multi-rider profiles</a></td><td>⭐ <a href="#-favorites-and-history">Favorites & history</a></td><td>🧾 <a href="#-data-sources-and-trade-offs">Data sources</a></td></tr>
<tr><td>🔧 <a href="#-local-development-and-verification">Local development</a></td><td>🧩 <a href="#-project-structure">Project structure</a></td><td>🧬 <a href="#-regenerating-data-from-the-official-catalog">Regenerating data</a></td></tr>
<tr><td>🎨 <a href="#-design-materials-and-past-deliverables">Design materials</a></td><td>📌 <a href="#-release-lines-and-history">Release lines & history</a></td><td>📜 <a href="#-disclaimer-and-license">Disclaimer & license</a></td></tr>
</table>

## ✨ Features

<div align="center">
<table>
<tr>
<td align="center"><img src="docs/screenshots/detail.webp" width="240" alt="Board detail" /><br/><b>Home & board detail</b><br/><sub>Tap a model for its detail page: terrain scores highlight the top score (ties included), shape and profile side by side, specs per size, "Size with this board" in one tap</sub></td>
<td align="center"><img src="docs/screenshots/story.webp" width="240" alt="More about the board" /><br/><b>More about the board</b><br/><sub>Where it rides, shape and profile, and how it rides, in layers; the design story is collapsed by default and missing sections are hidden</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/quiz.webp" width="240" alt="30-second board finder" /><br/><b>30-second board finder</b><br/><sub>8 questions for adults, 7 for kids, each with catalog photography; recommends up to 3 boards and keeps the ranking</sub></td>
<td align="center"><img src="docs/screenshots/result.webp" width="240" alt="Fit result" /><br/><b>Fit result & rationale</b><br/><sub>Two scales show where weight and boot size sit in the catalog range; full specs and stance, other sizes and boards, and the sizing rationale are one tap away</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/xray.webp" width="240" alt="X-ray view" /><br/><b>X-ray view</b><br/><sub>Scan line reveals topsheet, construction and side profile; half-core cut, full-board view and synchronized multi-board scan</sub></td>
<td align="center"><img src="docs/screenshots/trio-scan.webp" width="240" alt="Three-board scan" /><br/><b>Three-board synchronized scan</b><br/><sub>One scan line sweeps A / B / C at once in model comparison; tap a column header to change the board</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/stance.webp" width="240" alt="Stance and sole view" /><br/><b>Stance top view & sole view</b><br/><sub>Toe and heel overhang per foot; the sole view flips the board along its axis and marks only the sole that extends past the edge in orange</sub></td>
<td align="center"><img src="docs/screenshots/compare.webp" width="240" alt="Model comparison" /><br/><b>Model comparison & memory</b><br/><sub>Your custom lineup is remembered after changing boards, sizes or columns and re-checked with the current body data; "Restore recommendation" clears it</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/profile.webp" width="240" alt="Multi-rider profiles" /><br/><b>Multi-rider profiles</b><br/><sub>Add, name and save a preset for every rider, switch from the home screen, and size for a guest without recording anything</sub></td>
<td align="center"><img src="docs/screenshots/profile-editor.webp" width="240" alt="Profile editor" /><br/><b>Card and tag preferences</b><br/><sub>Handling preference with image cards, usual terrain and style with tags — tap again to clear</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/lineup.webp" width="240" alt="Custom LINEUP" /><br/><b>Custom LINEUP</b><br/><sub>Pick two or three models, sizes and their order, reuse the comparison table, and apply it to the poster and export</sub></td>
<td align="center"><img src="docs/screenshots/lineup-applied.webp" width="240" alt="LINEUP poster" /><br/><b>LINEUP poster</b><br/><sub>Ranked in your chosen order; notes and comments reuse the same ranking and sizes</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/posters.webp" width="240" alt="14 poster themes" /><br/><b>14 poster themes</b><br/><sub>Snow Chase, Monochrome Ridge, Mountain Map, Golden Peak, Edge Line, Day by Day, Mirror Flame, Wolf Moon, Airborne, Pixel Snow, Felt Snow, Raven Feather, Neon Cable and Crag</sub></td>
<td align="center"><img src="docs/screenshots/share.webp" width="240" alt="Privacy mode" /><br/><b>Privacy mode</b><br/><sub>Shows only the current board's model, size, specs and verdict, hiding other recommendations and rider data; a manually chosen background is kept</sub></td>
</tr>
</table>
</div>

## 🚀 Quick start

| Scenario | How |
| --- | --- |
| **Upload to RedNote** | Download the `Jones-UI-02-R8-Minitool.zip` asset from the [R8 Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) (the same file as the [ZIP under dist/](dist/jones-26-27-size-helper.zip)) and upload it to the RedNote creator platform as is. `index.html` sits at the ZIP root; no build step, runs fully offline. |
| **Preview locally** | From the repository root run `python -m http.server 8080 --bind 127.0.0.1 --directory minitool` and open <http://127.0.0.1:8080/>. When opening the HTML file directly, some browsers restrict reading local image pixels and posters fall back to a simplified effect. Saving, comments, notes and native sharing are provided by the RedNote container. |
| **Contribute** | Regression tests and packaging only need Python 3.10+ and Node.js 18+ — see [Local development](#-local-development-and-verification). |

<p align="center"><img src="docs/screenshots/poster-lineup.webp" width="260" alt="LINEUP poster" /></p>

## 🧭 How to use

- **Find a model**　Tap the model field on the home screen, then "Search" to type. The board image in model comparison, two-size comparison and reverse lookup opens the same search. The list is grouped by the first letter of the series name — tap the letters on the right to jump, or filter by audience, board type and riding style. Name fragments, abbreviations, some Chinese aliases and sizes work, e.g. `MT`, `女款 旗舰`, `159W`. A size only filters models that offer it; personal fit is still computed from the rider's data. "Recent & favorites" shows up to three boards first and is hidden in guest mode. Search terms are never written to the profile or history.
- **Board detail**　Tap a model to open its detail page. Terrain scores highlight the top score — ties included — and shape and profile sit side by side. Check length, waist width, effective edge and sidecut per size; tap "Size with this board" to recompute from body data and preference. Packages without full data show only what exists.
- **X-ray view**　Tap the board image on the home screen or "X-ray view", drag the scan line or tap the labels on either side to see the topsheet, construction and side profile. Switch to the half-core cut or full-board view. In "Board comparison → Model comparison", the "Compare X-ray views" banner scans the selected boards in sync; tap a column header to change the board. The entry uses the real topsheet and construction image of the selected model; the demo plays at most twice per visit to comparison and shows a static preview when Reduce Motion is on. Use arrow keys to nudge, Home and End for the ends.
- **Board finder quiz**　Adults answer 8 questions, kids 7. Pick men's, women's or kids first, then regular board or splitboard. Adults also consider unisex boards. The quiz lists up to three matching boards and keeps the ranking when you switch cards. Skipping boot size marks the result as pending; borderline or not-recommended results are never used to fill the three slots.
- **Compare models**　Enter from the home screen, the quiz, precise sizing or quiz-to-precise tuning. The first time, up to three matching boards are shown in the same ranking, A, B, C being the top three. Tap the board image to change model, tap the size below to change size. Changing boards, sizes or columns, or comparing checked favorites, automatically remembers your custom lineup. When you come back, the chosen boards and sizes are reused and re-checked with the current body data. "Restore recommendation" clears the lineup. A is the baseline by default; switch the baseline to see each board's deltas — the order stays the same. "Differences only" hides identical parameters. Terrain scores highlight the highest score only when items differ; ties are highlighted together. With a complete stance, the maximum single-side overhang estimate can be compared.
- **Two sizes of one board**　Pick two different sizes to see B's length, waist width and effective edge deltas against A. Models with a single size show an explanation. Two-size comparison and reverse lookup share one selection, independent of model comparison. "Restore default" clears it.
- **Reverse size lookup**　Tap the board image and the size to change model and size, then check weight, boot size and waist width item by item, with the amount by which you exceed the range and the available sizes of the same board.
- **Size lookup**　Enter height 75–205 cm, weight 10–150 kg and boot size EU 24–50. Weight accepts one decimal, boot size accepts half sizes, and both can be skipped. Tap "Other sizes & boards" for alternatives. "Board comparison" here opens model comparison by default and can switch to two-size comparison or reverse lookup; "Catalog & sizing notes" sits below it. "Full fit rationale & parameters" shows the verdict and key gaps first, then checks entered values against recommended ranges in a table and marks tip, waist and tail widths on the board. Tap any size to re-check.
- **Stance**　Enter front and back angles plus boot size or measured sole length. Optionally add stance width and binding center offset to see how far toe and heel of each foot extend past the edge. Positive offset points toward the toe, negative toward the heel. "Top view" shows the topsheet and bindings. "Sole" flips the board along its long axis to expose the base and marks only the sole that extends past the edge in orange. The stance drawing in a profile uses the model's middle size to suggest foot positions and gives no overhang verdict; the actual estimate uses the selected size.
- **Save and share**　Open the preview from a quiz or precise-sizing result; tap the poster to enlarge. The current board and size are shown by default; swipe to change image or tap "All" to browse 14 backgrounds. Single-board and comparison posters both offer Snow Chase, Monochrome Ridge, Mountain Map, Golden Peak, Edge Line, Day by Day, Mirror Flame, Wolf Moon, Airborne, Pixel Snow, Felt Snow, Raven Feather, Neon Cable and Crag. In Airborne, the base under the rider's feet follows the selected board; comparison posters use the first board, and kids' packages use the board in the box.
- **Custom LINEUP**　"Model comparison" in the share preview reads the saved comparison table first and falls back to the current recommendation. Tap "Edit lineup" to change it, or tap "Share comparison card" in "Board comparison → Model comparison" to bring in the current models and sizes. Tap a board image to search or remove a model, tap a size to pick from what that board actually offers, and use the arrows to reorder. Two or three different models can be chosen. If the lineup or the recommendation has fewer than two boards, the share preview goes straight to picking. "Apply to poster" updates the preview and export; unapplied changes can be cancelled or the initial selection restored.
- **Ranking and privacy**　Custom cards are labelled "In your chosen order"; notes and comments reuse the custom ranking and sizes, and a comment return opens the first board. Reordering inside the poster never changes the recommendation or the saved comparison table. Reopening share on the same result lets you keep editing. Re-sizing, closing the tool or changing the comparison table makes the share preview read the table again.

## 📊 Reading the result

| Status | Condition | Advice |
| --- | --- | --- |
| Spec match | Weight, best boot size and the applicable waist-width requirement are all met | Choose within the range by riding style |
| Boot size pending | Weight fits, boot size was skipped | Fill in the EU size from the boot label, then confirm width |
| Borderline size | Weight and waist width fit; boot size is half a size off the catalog's best range | Try the boots on the board |
| Not recommended | Weight outside the range, waist width too narrow, or boot size more than half a size off | For reference only — check other sizes or models first |

The two scales in the result card show where your weight and boot size (EU) sit within the catalog range for the current size. Switch to manual comparison and the two update independently. Out-of-range dots are placed beyond the corresponding end and the text gives the actual gap. Without a boot size only the catalog range is shown. An arrow means that end is open — for `77–100+ kg`, 100 kg still has a reference tick and weights above it may still qualify. A narrow waist is listed separately with the difference. Next to the size only the wide version, Big Horn and new-model markers are kept.

## 📐 How candidate sizes are ranked

This chapter keeps the sizing algorithm of the main line at the fork: `recommend.js` and `data.js` are identical to `main`, and the R series has not changed the ranking rules.

Within one model, weight is filtered first, then the general waist-width minimum and the catalog's best EU range are checked. When boot size is skipped, sizes without a suffix are preferred and the result stays pending. Below EU 44 regular widths are preferred. Every manual size is also checked on its own — borderline, out-of-range and too-narrow sizes cannot become a match through ranking points.

1. **Weight position**　For the same weight across different sizes' recommended ranges, the closer to the middle of the range, the larger the influence on the baseline length. Different widths of the same length count as one length step. Open ranges keep their real lower bound; for weights beyond the printed value the weight is reduced gradually, and ranking only references up to the model's highest printed bound. Open steps are not drawn as closed ranges in the result chart.
2. **Size continuity**　At boot-size boundaries the qualified length center of the adjacent half size is referenced, with at most 1 cm of correction. EU 46 and 46.5 share one step. Adjacent sizes only help compute the target; the sizes you can pick are still decided by your own boot size.
3. **Adjacent sizes**　When several sizes qualify, their weight margin, boot size and waist width are compared first, then board type, handling preference and stance. When two sizes are close, the result page contrasts actual length, waist width and effective edge. With the same gear, a shorter and wider size adds boot clearance but may make edge changes harder. With "Flex first" selected, a candidate's waist width cannot be wider than the balanced baseline that has already been checked against the gear. Sizes outside the catalog weight range are for reference only.
4. **Preference and level**　The balanced baseline is computed first, then the target length is adjusted by ±2–3 cm by preference. Only balanced mode adjusts by level: adult beginner target −2 cm, advanced +1.5 cm. A change caused by preference or level alone cannot exceed 4 cm and never reverses the pick. If a weight or boot-size change makes the previous size unqualified, the list is re-filtered under the new range.
5. **Special board types**　Kids' boards are chosen by current weight with at most 1 cm of target adjustment and no room for growth. Storm Chaser, Hovercraft, Mind Expander and TwinCraft use a short-and-wide strategy with a narrowed preference adjustment. Carving boards balance effective edge and boot clearance; all-mountain freestyle boards are more conservative about going longer; powder boards and splitboards may add 3 cm when "Stability first" is selected.
6. **Stance review**　With both angles present, the measured sole length is used, otherwise an EU estimate. Without stance width, the catalog reference stance of each size is used; the sole projection and foot position estimate the maximum single-side overhang. With a measured sole, when every regular candidate below EU 44 is estimated to overhang more than 2 cm, the qualified wide version with a smaller estimated overhang is compared as well. A stance width above 68% of board length or the effective edge triggers a check reminder. The algorithm does not model real insert setback, boot shell or binding height — please verify with boots on.
7. **Reading the result**　When the top two sizes' internal ranking scores differ by no more than 4 points, the two are flagged as close. A review is flagged when weight is near a limit, the length needs on-snow confirmation, or single-side estimated overhang exceeds 2 cm. Tap an alternative card to switch or open the two-size comparison. When no size qualifies, only the comparison and the gap are shown.

The internal weights are set by this project and have not been calibrated on a large ride sample. Scores are only used to rank candidate sizes of the same board. Without a boot size, sizes are pre-selected by weight; the boot-size and width check needs the EU size.

`tests/sizing-matrix.js` fixes height at 175 cm, intermediate level, balanced, and iterates 40 adult and unisex boards over 40–110 kg in 1 kg steps and EU 35–49 in half sizes. It also checks the change across 0.1 kg on either side of the catalog's weight limits and simulates preference and stance changes for inputs with several qualified sizes. All combinations are weighted equally; the statistics are used to spot algorithm regressions.

### Shared ranking for the quiz, model comparison and precise sizing

The [review table](data/quiz-priorities.json) records 159 groups of preferred models by audience, regular board or splitboard, terrain, level and preference. Each adult audience has 72 groups, kids have 15. 150 groups list three boards; the 9 kids' splitboard groups list only Solution Junior. The table stores only the 459 confirmed model ranks — none of the review samples' body data, sizes, notes or remaining ranks.

The quiz, the default model comparison and "Other matching models" under "More choices" in precise sizing share the same top three. First a size is computed for each board for the current rider, then qualified preferred models are kept by scenario. Empty slots are filled by other qualified models scored on terrain, flex, riding preference and personal fit. Beginner scenarios prefer other qualified boards when filling and consider Ultralight Project X last. With boot size skipped the same style order is used and the boot size is marked pending. When nothing qualifies you can add a comparison manually. Without a custom lineup, two-size comparison and reverse lookup start from the model and size currently viewed.

Precise sizing shows "Other matching models" when the current size is borderline or not recommended, when the same board has no qualified alternative, or when a review condition is triggered. The current board is removed from the top three; the order and recommended sizes of the others stay the same. At most two are shown when the current board is in the top three, at most three otherwise; the section is hidden when no other model qualifies. Manually picking a size does not change the ranking.

Precise sizing and the default comparison pick regular board or splitboard by the selected model. Unisex boards follow the men's or women's grouping most recently used in this session, men's by default. The grouping is not written to the profile. Without a style, adult regular boards default to all-mountain, splitboards to touring, and kids' regular boards to piste practice. Piste and all-mountain freestyle count as all-mountain; freestyle and buttering as park; splitboard powder surfing as deep powder. Kids' model order uses the quiz's fixed balanced group.

To update the review table, run `python tools/import_quiz_review.py <review.json> --backup <copy.html>` locally, then `python tools/build_data.py`. Add `--check` to the import script to verify the order only. The generated package never contains the raw review file.

`tests/quiz-matrix.js` verifies the specs, order, de-duplication and gap handling of the top three item by item. Pass an unpacked directory to test the package directly. `tests/compare-ranking-browser.js` compares the boot-size-entered and boot-size-skipped cases, checking the default model comparison of every entry and that other models agree with the quiz ranking and sizes after an unsuitable size is picked manually.

### Offline review of ride feedback

With authorized, anonymized ride records, `node tools/evaluate_rides.js tmp/rides.json` compares actual preferences with the recommendation. Append an unpacked tool directory to re-test several versions on the same sample. The file is a JSON array; each record is one ride of one model and `preferred` is the size actually chosen after the ride. The snippet below is only a format example.

```json
[{"model":"Men’s Frontier 2.0","input":{"H":175,"W":76,"EU":44,"level":"mid","pref":"none"},"preferred":"158W"}]
```

The script only counts first choice, two alternatives, other qualified sizes, missing boot size and out-of-spec entries, locally. The web page collects no feedback and never modifies weights automatically. Evaluate tuning results on an independent ride sample so that records used for tuning are not reused as validation data.

## 🔒 Sharing and privacy

**Privacy mode is off by default in the share preview.** The single-board poster includes height, weight, boot size and preference, plus stance angles once stance data has been computed. The comparison poster shows the recommended or custom boards, ranking and specs, without rider data. With privacy mode on, only the current board's model, size, waist width, effective edge, sidecut radius and fit verdict are shown; other recommendations and rider data are hidden. A manually chosen background is kept; without one, privacy mode uses Snow Chase. The privacy switch only affects the preview and export inside this tool's "Save and share"; the result page still shows the rider's own data. Check the screen before taking your own screenshot or sharing through another route.

| Preview action | Behavior and platform requirements |
| --- | --- |
| Save to album | Requires a separate user tap on [save image](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-save-image), client 9.42+. A denied permission prompts to check permissions; stays on the preview after saving. |
| Write note | Separately opens the [note editor](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-post-note) with the current card and a short caption. The text carries no body data; the user can edit or cancel. |
| Share board card | [Native share](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-share) requires 9.53+ and the full-screen container. In-app DMs use the preview image; outside the app the host screenshots the page as a poster. The result page and preview buttons are hidden during the call, leaving only the current card. |
| Share mini tool | Same share API with `type: card`; shows the tool introduction during the screenshot. Privacy mode is restored when returning to the preview. Native share is limited by the platform to 10 per user per tool per day; the callback does not mean delivered. |
| Go to comments | The [interaction API](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-interaction) requires 9.49+. After previewing the draft, choose "text only" or "continue with image"; the host closes the tool and opens the comments. `saveToAlbum: false` is set; with an invalid image handle you stay on the preview. |

The comment snapshot only stores a format version, model and size. If the host provides a valid string in `launchOptions.miniToolSnapshotInfo` when returning from the comments, the home screen shows a reverse-lookup entry. After validating model and size, the user can tap to re-check with their own current form. The snapshot never overwrites the profile or form. The returned field location and the actual screenshot timing must be verified on a real device.

The 1080 × 1440 canvas is exported as JPEG. "Save to album" is the only action that calls `saveImageToPhotosAlbum` directly, inside the trusted `click` event of its button, receiving the current preview image data URI (< 1 MiB) synchronously. Programmatically generated clicks, opening the preview, toggling privacy mode and other share actions never write to the album. A denied or cancelled authorization is not retried automatically.

Notes, in-app image sharing and image comments use [writeTempFile](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-write-temp-file) for temporary files and keep no handle. Notes and in-app image sharing can fall back to a local data URI; an image comment requires a valid handle. Cancelling ends the operation immediately. Actions that depend on a capability are hidden when the version is unconfirmed or the method is missing.

Window layout prefers the launch snapshot. On 9.49+ it measures with [getWindowInfo](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-window-info) and re-reads on resize and when the page becomes visible again. On 9.55+ the whole capsule is avoided; otherwise the actual rectangles of the back, author and share buttons are used. The top is the larger of the occlusion bottom and the safe-area top, while avoiding the bottom and side safe areas and the left gesture zone. CSS safe areas and regular padding are used when measurement fails.

## 👤 Multi-rider profiles

You can start sizing on first open. In "Rider profiles" you add, name and save a preset for every rider. Tap "Switch rider" on the home screen or "Fill from profile" on the body-data page to switch. Old profiles keep their original encrypted cache key and upgrade to v2 on first write; the original rider is named "Me" by default. Custom comparisons are saved per rider and record only model, size and order. They persist across sessions in RedNote clients that support encrypted storage and last for the session elsewhere. A lineup created before any profile exists stays with the first rider. Old favorites and history still open with their original model and size and are re-checked with the current algorithm.

| Action | Result |
| --- | --- |
| Precise sizing on home | "Remember my rider info" is off by default. When checked, tap "Find my size"; the profile is created only when validation passes and a result is produced. |
| First adult quiz completed | The result page offers "Save on this device" or "Not now". Picked models and sizes are never written to the profile. |
| Reopening | The last used rider is selected automatically and body data, level, style, preference and stance are filled in. If you already started typing while loading, your input is kept. The adult quiz pre-fills available fields; each can still be changed. |
| Temporary changes | The home and result pages show differences from the profile. "Restore profile" reverts the temporary edit; only "Update profile" saves the new values. Updating from the quiz keeps stance and measurements that were not asked. |
| Edit profile | The first tap on "Create rider profile" opens the editor directly; confirm, then "Save and use". Handling preference is picked with image cards, usual terrain and style with tags — tap again to clear. Hand-picked or saved preferences are kept. Cancel or close does not commit. Deleting affects only the current rider; with other presets the next one is selected automatically. Riders on the same device share favorites and history; nicknames are never written to history or share cards. |
| Sizing for someone else | Tap "Size for someone else" in "Switch rider" and enter their data separately. The personal profile, favorites and history are hidden, and nothing is recorded in the session or device history. A guest's custom comparison lives only inside the guest session and is cleared on exit. "Back to my boards" restores your profile, or the active input from before entering if there is no profile. |
| Sizing for a kid | The kids' quiz is always filled in separately and ends in guest mode. Only switching the board model on the home screen keeps the current rider. To size directly for a child, tap "Size for someone else" in "Switch rider" first. |

## ⭐ Favorites and history

- **Favorites**　Store only model and size. Opening re-checks with the current input. Checking two sizes of the same board opens the two-size comparison; different models open the model comparison.
- **History**　Keeps the last 20 distinct sizing results and the inputs at the time. Re-viewing moves an entry to the front. By default it is kept only for the current session. It is written to the device only after the user turns on device retention in "History". Turning retention off removes the device copy; "Clear history" removes both. Profile, favorites and history are managed separately.

Persistence uses the [Storage API](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/platform-api-storage) supported since RedNote 9.46.0, with `encrypt: true` for `jones.2627.library.v1`. Data stays on the device; there is no cloud sync. In browsers, with an unknown version, a missing API or a version that is too old, page memory is used and nothing is written to browser storage. On a read or validation failure writes are paused; when the device has not confirmed a write, the current change is kept and a retry is prompted. Uninstalling or clearing the cache may lose data.

<p align="center"><img src="docs/screenshots/favorites.webp" width="240" alt="Favorites" /></p>

## 🧾 Data sources and trade-offs

- The `2627 Jones Catlog.pdf` in the repository root is the product data source for this version. Pages 134–138 list **48 boards and 276 sizes**, including 40 open upper weight limits. Men's Stratos 164W `73–95 kg. +` is treated as `73–95+ kg`, best boot US 11+ / EU 44.5+. Where pound and kilogram conversions differ, the printed kilogram value is kept. Pages 49–88 provide the product copy, terrain scores and board images. The two kids' packages have no separate terrain scores.
- The Big Horn table on page 133 lists 74 sizes. Only the three rows where the table and the spec page check marks conflict are decided by the W suffix: Men's Ultralight Project X 161W and Men's Rally Cat 155W are included, Men's Rally Cat 154 is excluded. The tool marks **75 sizes** in total. On the conflicting rows `big_horn_listed` and `big_horn_mark` keep the table listing and the spec-page check respectively; `big_horn` is the final mark. Other W sizes follow the catalog list.
- Tap the Big Horn mark on the result page to see that size's waist width and best boot size. Rally Cat 155W is included per the page 136 check mark; its waist width is still 25.8 cm and best EU 42.5–44.5. A series mark never exempts the boot-size and waist checks.
- The two Hovercraft splitboards follow the pages 34–35 overview and the page 134 spec table with a medium flex (3/5); the product pages 81 and 84 state 4/5. The regular Hovercraft 2.0 freestyle score uses 4/10 from page 58; page 68 repeats it as 5/10. Ultralight Butterfly Split is grouped into all-mountain powder per page 80's directional powder board grouping.
- Update types and new sizes are taken from product-page badges and green sizes. Women's Flagship only 143, Women's Howler only 142, and Youth Prodigy 80 and 90 are marked new. Tweaker models are shown as 2.0 per the product pages; storage, images and comment snapshots keep the spec-table names. Sidecut is shown at pages 134–138 precision; deltas are kept to 0.01 m; twin sidecuts keep the original text.
- The general waist-width advice from EU 44 upward follows the [Jones online sizing guide](https://www.jonessnowboards.com/pages/a-guide-on-how-to-find-your-perfect-snowboard-size); beyond the last row the last value is used. Measured waist widths per size still come from the catalog.
- X-ray blueprints use the 46 board images on pages 49–88; side-profile lines are sampled from the same pages; material and technology notes combine pages 38–45. The two kids' packages reference Youth Prodigy and Kids Happy Mountain respectively. Multi-board views are drawn at equal height; labels refer to the corresponding area and positions and proportions are for reference only. Check the actual board for dimensions and insert positions.
- Borderline thresholds, candidate ranking and stance estimation are rules of this project; the catalog provides per-size specs.

## 🔧 Local development and verification

The front end has zero runtime dependencies and targets ES2017 / Chrome 61. Open `minitool/index.html` directly, or run `python tools/dev_server.py` and visit <http://127.0.0.1:8734/>.

With the data and images in place, regression and packaging only need Python 3.10+ and Node.js 18+.

```bash
python tools/check_specs.py
python tools/build_data.py
node tmp/test_algo.js
node --test tests/recommend.test.js tests/library.test.js tests/social.test.js
node tests/quiz-matrix.js
node tests/sizing-matrix.js
python -B -m unittest discover -s tests -p test_minitool_pack.py
python tools/pack_minitool.py
python .skill/minitool-zip-builder/scripts/audit_artifact.py dist/jones-26-27-size-helper.zip
```

Browser tests need a local Edge and `playwright-core`. They load the unpacked entry at a 320 px narrow viewport, a regular portrait and a landscape one. Mock interfaces verify storage, sharing, album, notes, comments and window info without sending real content. Set `V22_SCREEN_DIR` to save share-test screenshots. Another installed Chromium browser can be selected with `BROWSER_CHANNEL`.

```bash
npm install --no-save --no-package-lock playwright-core
python -m zipfile -e dist/jones-26-27-size-helper.zip tmp/v2-package
node tests/browser.js tmp/v2-package/index.html
node tests/detail-browser.js tmp/v2-package/index.html
node tests/finder-browser.js tmp/v2-package/index.html
node tests/xray-browser.js tmp/v2-package/index.html
node tests/shop-browser.js tmp/v2-package/index.html
node tests/compare-ranking-browser.js tmp/v2-package/index.html
node tests/comparison-memory-browser.js tmp/v2-package/index.html
node tests/profile-browser.js tmp/v2-package/index.html
node tests/stance-browser.js tmp/v2-package/index.html
node tests/social-browser.js tmp/v2-package/index.html
node tests/poster-browser.js tmp/v2-package/index.html
node tests/lineup-browser.js tmp/v2-package/index.html
```

The product screenshots in this README live in `docs/screenshots/` (390 × 844 logical pixels at 2× density). Multi-rider, LINEUP, stance sole view and the poster gallery are taken from the R8 captures in [guide-src/screens/](docs/jones-next-astra/guide-src/screens/); the rest were captured in Edge on the R8 interface. All screenshots use fictional body data.

Before a release, check the same ZIP in the creator-platform simulator and on iOS and Android devices: full-screen and half-screen entries, capsule avoidance, denied album permission, cancelled note, DM image, actual external screenshot, comment editor and comment return. Test data can use fictional height, weight and boot size.

## 🧩 Project structure

```
minitool/              mini tool source, entry index.html
├─ assets/
│  ├─ main.js · selection.css       home, detail, precise sizing, result and alternatives
│  ├─ recommend.js                  size checks, model ranking, stance estimation
│  ├─ quiz.js · quiz.css            quiz
│  ├─ shop.js · compare.js · finder.js   tool panels, comparison, search
│  ├─ xray.js · xray-data.js · xray/     X-ray view
│  ├─ profile.js · library.js · platform.js · social.js
│  ├─ stance.js · lineup.js · poster.js · board-copy.js · ui.js
│  ├─ data.js                       front-end data generated from data/
│  └─ home/ · boards/ · tops/ · photos/ · quiz/ · fonts/
data/                  catalog specs, review table and generated JSON / Markdown
dist/                  RedNote upload package
docs/jones-next-astra/ design guide, design files, R8 screenshots and past deliverables
docs/screenshots/      README screenshots
Jones-Next-Astra/      Design Review 01 package
tests/                 unit tests, matrix tests and Edge browser regression
tools/                 data extraction, packaging and audits
```

| File | Purpose |
| --- | --- |
| `minitool/assets/recommend.js` | Size checks, model ranking, stance estimation |
| `minitool/assets/quiz.js`, `quiz.css` | Quiz branches, numeric and half-size input |
| `minitool/assets/shop.js`, `shop.css` | UI for the top three, personal records, comparison and reverse lookup |
| `minitool/assets/finder.js`, `finder.css` | Model search, filters and alphabetical index shared by home, comparison and reverse lookup |
| `minitool/assets/xray.js`, `xray.css`, `xray-data.js`, `xray/` | Scan interaction, construction data, side-profile line and lazily loaded two-frame WebP |
| `minitool/assets/compare.js`, `compare.css` | Model comparison, two-size comparison and reverse lookup |
| `minitool/assets/profile.js`, `profile.css` | Profile editing, auto-fill, temporary changes and guest mode |
| `minitool/assets/library.js` | Profiles, favorites, history and encrypted cache |
| `minitool/assets/platform.js` | Launch options, client version, capability checks and window safe areas |
| `minitool/assets/social.js`, `social.css` | Privacy preview, sharing, notes, comment drafts and album saving |
| `minitool/assets/lineup.js`, `lineup.css` | Custom models, sizes and ranking for the comparison share card |
| `minitool/assets/main.js`, `selection.css` | Home, board detail, precise sizing, recommendation result and alternatives |
| `minitool/assets/board-copy.js` | Maps detail headlines, where it rides and how it rides by full model name. Detail highlights the top terrain score (ties included); the design story expands on demand; missing items are hidden |
| `minitool/assets/ui.js`, `style.css`, `fonts/` | Global styles, board images and icons; Anton, Inter Tight and Lucide license notes in ui.js |
| `minitool/assets/stance.js`, `stance.css` | Advanced measurements, stance top view and sole projection |
| `minitool/assets/poster.js`, `photos/`, `fonts/` | 14 single-board, comparison and privacy posters. Long model names are set by measured glyph width; six poster fonts load independently and background caches are released on close |
| `minitool/assets/data.js` | Front-end data generated from catalog specs, product copy and `data/quiz-priorities.json` |
| `minitool/assets/home/` | Home wordmark, summit photo, Jonestopia ridge illustration and the full resort map for the empty favorites/history state |
| `minitool/assets/boards/`, `tops/` | 48 local product images and 46 images of the other side; the two kids' packages reuse the full package image |
| `minitool/assets/quiz/` | Quiz option art cropped from the catalog for level, board type and terrain questions |

## 🧬 Regenerating data from the official catalog

Place `2627 Jones Catlog.pdf` in the repository root. In a Python virtual environment install PyMuPDF and Pillow. The commands below regenerate the data, fill in missing product images by title and transparency mask, then verify the source data, front-end data and PDF page by page.

```bash
python -m pip install PyMuPDF Pillow
python tools/extract_jones_specs.py
python tools/extract_board_copy.py
python tools/extract_board_images.py
python tools/extract_quiz_images.py
python tools/gen_specs_md.py
python tools/build_data.py
python tools/check_specs.py
python tools/recheck_specs.py
```

`extract_board_images.py` keeps existing high-resolution images by default. To regenerate individual images, pass the file names without extension, e.g. `python tools/extract_board_images.py youth-prodigy kids-prodigy-package`. After replacing images, bump the image cache version in `tools/build_data.py`, then regenerate the front-end data and the ZIP.

To update the construction data, also run the commands below. `extract_xray.py` reads the transparency mask of the product image, then smooths and anti-aliases along the closed contour; topsheet and blueprint share the same alpha channel. With `data/boards_raw_hd/` present, only the high-res sources matching the catalog shape are reused. The text labels of the four bitmaps are maintained in the script's `LABELS`. `check_xray.py` verifies that the two frames' edges match pixel by pixel and the contour has no holes, and checks the contour IoU against the catalog when available.

```bash
python -m pip install numpy opencv-python-headless
python tools/extract_xray.py
python tools/check_xray.py
```

The home screen uses the horizontal Jones wordmark and a black-and-white ridge photograph. When favorites or history are empty, tap the full map to enlarge and tap again to collapse. The four finished images ship with the source. To update, put the original brand package in `materials/Brand Ressources 2/`, install PyMuPDF and Pillow, and run `python tools/extract_home_brand.py`. The script writes the images under `minitool/assets/home/`; the wordmark's clear space is controlled by the home styles.

The upload package contains only the root `index.html`, local scripts, styles, fonts and images. Original brand files, the catalog, development tools, tests and `minitool/card_test.html` stay outside the package.

Packaging merges UI scripts and styles in entry order while keeping `data.js` and `recommend.js` separate so the unpacked package can be tested directly. When adding quiz art with dynamically built paths, update the list in `tools/pack_minitool.py`. The script reopens the ZIP to verify every file and stops — keeping the previous package — above 200 entries or 10 MiB.

## 🎨 Design materials and past deliverables

| Content | Links |
| --- | --- |
| **UI-02 R8 design guide** (63 pages) | [Lite PDF](docs/jones-next-astra/Jones-Next-Astra-UI-02-R8-Design-Guide-Lite.pdf) · [Hi-res PDF](docs/jones-next-astra/Jones-Next-Astra-UI-02-R8-Design-Guide.pdf). Pages 7–8 cover terrain performance and ride character, pages 60–61 list asset sources, pages 62–63 are an optional feedback form. |
| Design files vs. implementation | [Howler detail](docs/jones-next-astra/Jones-UI-02-R8-Howler.png) · [Design vs. build](docs/jones-next-astra/details/comparison.png) · [Designs and fit samples](docs/jones-next-astra/details/) |
| Documentation sources | [guide-src/](docs/jones-next-astra/guide-src/): editable page copy, 80 UI screenshots, poster samples, layout and verification scripts |
| Past deliverables | [archive/](docs/jones-next-astra/archive/) keeps the R2–R7 packages, candidate illustrations, poster picks and older guides under their original names; the [manifest](docs/jones-next-astra/archive/manifest.json) records paths and SHA-256 of 49 items |
| Design Review 01 (Glacier White) | [Download the review package](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/raw/refs/heads/jones-next-astra/Jones-Next-Astra.zip) · [Review guide](Jones-Next-Astra/README.md) · [37-page PDF](Jones-Next-Astra/Jones-Design-Review.pdf) · [Offline annotation page](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/raw/refs/heads/jones-next-astra/Jones-Next-Astra/index.html). After unpacking, open `Jones-Next-Astra/index.html` to browse 60 screens and 18 poster samples, annotate each page and export feedback. |
| Index | [docs/jones-next-astra/README.md](docs/jones-next-astra/README.md) |

The SHA-256 of the R8 upload asset is `f783913354427d94993ae78a4928c85c4b6c047dc39b46e0d7310f141f9521d9` — 191 files, 9,979,978 bytes. Repackaging locally writes new timestamps; compare file by file after unpacking. Product images, brand marks, photography, fonts and icons are used under their respective sources and licenses.

## 📌 Release lines and history

The repository maintains two unrelated product lines that evolve independently after branching at `96aafcf` (`v2.5.1`). Features, fixes and releases are never synced across lines: this branch does not merge changes from `main`, and `main` does not merge changes from this branch.

| Product line | Branch | Version prefix | Current | Release tag | Notes |
| --- | --- | --- | --- | --- | --- |
| Jones 26–27 Snowboard Size Finder | `main` | V | V2.5.1 | `v2.x.y` | [Branch README](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/blob/main/README.md) |
| **Jones Next Astra** | `jones-next-astra` | **R** | **R8** | `jones-next-astra-ui-02-rN` | This document · [R8 Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) |

Version numbers on this branch always start with R and never use V; the V2.x line on `main` is unrelated to this branch. The sizing algorithm (`recommend.js`, `data.js`) is identical to the main line at the fork; the R series changed the home and detail screens, rider profiles, model comparison and LINEUP, stance views and share posters.

### R series

| Version | Archived content | Deliverables |
| --- | --- | --- |
| Review 01 | Glacier White design review: 60 screens, 18 poster samples, a 37-page PDF and an offline annotation page | [Jones-Next-Astra/](Jones-Next-Astra/) |
| First UI-02 round | UI-02 design package and the first test package | [Jones-Next-Astra-UI-02.zip](docs/jones-next-astra/archive/Jones-Next-Astra-UI-02.zip) · `Jones-UI-02-Minitool.zip` |
| R2 | Early test package | `Jones-UI-02-R2-Minitool.zip` |
| R3 | Candidate illustrations (Red Peak, Mirror Flame, Wolf Moon) and package | `Jones-UI-02-R3-*` |
| R4 | Poster picks and single / comparison overviews | [Jones-R4-Selection.pdf](docs/jones-next-astra/archive/Jones-R4-Selection.pdf) · `Jones-R4-Poster-Art.zip` |
| R5 | Brand review; long-name, wide-board and kids' package layouts | `Jones-Next-Astra-UI-02-R5-Brand-Review*.pdf` · `Jones-R5-Art/` |
| R6 | Custom LINEUP poster | `Jones-UI-02-R6-Lineup.jpg` · `Jones-R6-Lineup-Poster.jpg` |
| R7 | Design guide and package | `Jones-Next-Astra-UI-02-R7-Design-Guide*.pdf` |
| **R8** | **Current version**: board detail, multi-rider profiles and guests, stance top and sole views, comparison memory, custom LINEUP, 14 share posters | [Release](https://github.com/Hunter-Han-SF/Snowboard-Size-Chooser-Rednote/releases/tag/jones-next-astra-ui-02-r8) · [Design guide](docs/jones-next-astra/) · [Package](dist/jones-26-27-size-helper.zip) |

Some of the early packages, candidate illustrations, poster picks and comparison images from R2–R4 never shipped; R5–R7 keep the long-name layouts, custom LINEUP, comparison memory and older guides. All past deliverables are kept under their original names in [archive/](docs/jones-next-astra/archive/), with paths and SHA-256 in the [manifest](docs/jones-next-astra/archive/manifest.json). Early packages may exceed platform limits — test with the R8 build.

## 📜 Disclaimer and license

Size recommendations are for reference only — check the product specs and try the board with your boots before buying.

[MIT](LICENSE) © 2026 HunterH
