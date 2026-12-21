# Afterimage

Code Olympics Winter Championship 2026 · Sprint

Turn screenshots into a clickable walkthrough that fits in one offline HTML file.
Afterimage suggests where the screen changed. You decide what to highlight and write the instructions.
Screenshots stay in your browser.

## Launch Afterimage

1. On GitHub, choose **Code → Download ZIP** and extract it, or clone the repository.
2. Open **`index.html`** in a modern browser. Keep `editor.js` beside it.
3. Click **Add screenshots** and select two or more PNG or JPEG files. Try the nine images in
   [examples/demos/checkout-order](examples/demos/checkout-order).

On macOS, you can also run `open index.html` from the project folder.
Once downloaded, Afterimage runs offline without installation, a build step, or a server.

## Try the checkout guide

Open the [nine-step checkout ZIP](examples/demos/checkout.zip). On GitHub, choose **Download raw file**.
Unzip it and open
`Afterimage.html` in a browser. Click the numbered marker on the mug quantity, then follow
the markers through shipping and payment. Back and Next also work. This is a simulation
using synthetic screenshots. No typing, payment or account is required.

[![Step one of the exported checkout guide with a marker on the mug quantity](examples/demos/checkout-preview.png)](examples/demos/checkout.zip)

For a longer example, try the [50-step workspace guide](examples/demos/workspace-50.zip).
The [demo collection](examples/demos/DEMO.md) includes six more offline guides and their source screenshots.

## Make your own guide

Choose **Add screenshots** and select 01.png through 09.png from the
[checkout sequence](examples/demos/checkout-order). Compare the small quantity change with
the switch from cart to shipping. Expand Compare previous screenshot to inspect the difference.
Within each import, files are sorted by natural filename order (2 before 10). Later batches append
without reordering existing steps. For equal filenames, selection order is preserved; manual ordering
remains available. When the whole
screen changes, mark the action on the
preceding screenshot. The [demo notes](examples/demos/DEMO.md) include the checkout,
calendar booking and project board sequences.

## Explore edge cases

1. Choose Add screenshots and select examples/01.png through 06.png in order.
2. Label the starting screen and the Messages change. Remove 03, a duplicate.
   Screen 04 adds a clock, an incidental difference. Clear its box or remove the step.
   Review the Reminders and Weekly digest changes. Click to add a numbered marker or drag to draw a box.
   Type the instruction and press Enter to focus the next label. On the last step Enter focuses Export.
3. Earlier and Later change order. Automatic suggestions follow the new preceding image.
   Manual boxes and cleared boxes stay with their image. Reset restores automatic comparison.
After moving, removing, or appending steps, recheck the labels. If a manual action’s intended next
screenshot changes, its editor status asks you to redraw it. Until you do so, that marker is omitted
from the exported guide; Back and Next still work. Restoring the original next screenshot restores
the action automatically. This prevents silent relinking without discarding your annotation.
4. Add 07 and 08 to see a size mismatch followed by a subtle color difference.
   Review all labels, highlights and full images. Remove any unwanted steps.
5. With at least two steps, choose Export HTML. Open the downloaded Afterimage.html offline.
   Use Back, Next or a manually placed action pin or box to advance. Dashed suggestions show
what changed from the previous screen; they are not clickable actions.
   The progress bar tracks your position. The last screen has no forward link. Every remaining screenshot is embedded. Blank labels get numbered defaults.

The editor holds work in tab memory. While screenshots are loaded, the editor asks the browser
to warn before leaving or reloading, even after export. Browsers may suppress this prompt.
Reloading still discards your work. The export has no editor or scripts.
Highlights do not redact anything. Anyone with the file can see all pixels and labels.
Redact sensitive information before importing. Files are unencrypted.

## Design and limits

The browser decodes PNG and JPEG files and draws each to a full-size canvas for a still PNG export.
This avoids external image references and drops original file names. Invalid files are skipped.
Identical encoded snapshots are flagged as consecutive duplicates. Different aspect ratios skip
automatic comparison. For equal aspect ratios, including different resolutions, the editor compares
a 160 by 160 normalized sample of each image. A channel difference above
32 expands a single bounding rectangle. Percentage coordinates map back to the original proportions.
If over a quarter of samples change or
the rectangle covers over half the frame, the editor suppresses the suggestion and prompts
you to mark the action on the preceding screen. This heuristic can miss sparse transitions or
flag distant unrelated changes. Only the author supplies instructions and clickable action markers. The comparison pane is
editor-only; it is not included in the exported guide. It can show images of any dimensions for
visual comparison. Matching aspect ratio does not guarantee alignment: zoom, crop or reflow can
still produce misleading results.
The export uses fragment links and CSS :target and :has() in modern browsers. Print shows all steps. Small changes can disappear during
resampling. Compression noise, scrolling, animation and clocks can mislead the comparison.
Separate changes share one box. Nothing infers a click or intent. There is no alignment or OCR.

Labels enter the document as text nodes before serialization. Full-resolution embedded PNGs
can make guides large. Very large images or batches may exhaust browser memory or canvas limits.
Use ordinary still screenshots.

### Browser checks

Desktop Chrome passed the offline download and disk reopen suite below, including pointer placement.
An earlier build passed the expanded suite in Chrome for Testing 159 on Linux with Node 24;
the regenerated checkout guide was downloaded, reopened offline and checked for its nine images and eight action pins.
At commit 3274815, a separate tester reported passing checks in Firefox 162.0.1 and Safari 27.2
using a temporary local harness with unchanged editor.js. It supplied synthetic files including
a malformed PNG, checked change detection and literal special characters, seeded a marker in code,
and opened the exported Blob in a frame to check embedded images and hotspot, Back and Next visibility.
Those two checks did not exercise disk downloads, reopening from disk, the native picker,
pointer placement or network isolation.

## Verify

Run `node tests/run.mjs` with Node 26 and Google Chrome. Set CHROME to the browser executable
outside the default macOS location. Tests use built-in Node modules and a temporary Chrome profile.
Pass `--examples` to regenerate the synthetic PNGs. The suite sets Chrome's test target offline,
downloads and reopens a real guide, checks decoded images, literal special characters and highlights,
and exercises malformed input, duplicates, incidental changes, unequal sizes, low contrast,
manual drawing, clearing, resetting, ordering and removal. A synthetic inbox transition tests the preceding prompt.
Tests also cover numbered pins, Enter focus, hotspot navigation and Back/Next after reopening,
natural filename sorting, stable ties and appended batches, previous-screen comparison (including
unequal aspect ratios), manual box navigation, and Reset restoring non-clickable result highlights.
Tests also verify same-aspect-ratio resizing and that changed action destinations after moving, removing
or appending steps require re-confirmation before export.

[Official brief](https://codeolympics.com/winter-2026/brief/) ·
[Official Python counter](https://codeolympics.com/winter-2026/sprint_count.py)

To reproduce the count, download the organizer’s script into the repository root and run it there.
The counter runs offline once downloaded.

```sh
curl -fsSL https://codeolympics.com/winter-2026/sprint_count.py -o sprint_count.py
python3 sprint_count.py
```

Result: 298/300 counted lines (index.html 81, editor.js 217). No implementation lines exceed
120 characters. Tests are exempt. The example images are synthetic data.

## Provenance

All implementation and test code was written here during the December 18 18:00 UTC to
December 21 18:00 UTC 2026 window. ChatGPT Dot was credited in the saved concept.
OpenAI Codex (GPT-6.3 Astra in T3 Code) read the proposal and brief, designed and wrote
the editor, tests, fixture generator and documentation, and ran the checks.
Codex used the design-taste-frontend skill to refine the exported guide and checked an offline
download at 320, 390, 768, 1024 and 1440 CSS pixels in desktop Chrome. SWE-2 Flash Medium
drafted implementation comments, which Codex reviewed and revised.
Claude Opus 5.5 critiqued rendered editor and guide screens with the impeccable and
design-taste-frontend skills, then simplified the layout and fixed the narrow-screen label field.
Claude Haiku 5.5 created the synthetic checkout, calendar and board sites and captured
their screenshots. GPT-6 Luna checked browser availability and investigated Safari automation.
Codex ran the Firefox and Safari harness checks and prepared the numbered checkout example.
Claude Haiku 5.5 also produced the workspace and six shorter synthetic sequences.
Codex used the recorded action coordinates and labels to regenerate the guides with the merged editor.
Each ZIP contains only generated example output. The editor runs independently of these files.
ChatGPT Dot reviewed the implementation, added natural filename ordering, previous-screen comparison,
and the distinction between explicit action hotspots and automatic result highlights. It simplified
the comparison pane by using the existing HTML card template rather than building it dynamically. It also extended
the browser tests and regenerated the checkout example with the revised editor. Subsequent changes
added destination-change safeguards and comparison of resized screenshots with matching aspect ratios,
with corresponding regression tests.
The editor and exported walkthrough use no AI at runtime.
