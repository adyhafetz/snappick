# Data cleaning and label review

**Covers:** how the public datasets were cleaned before the model study: duplicates, the relabel files, AI drafts versus human review, the plastic-cap mistake, and lessons learned.
**Does not cover:** where the data comes from ([DATASETS.md](./DATASETS.md)) or the admin screens for reviewing SnapPick photos ([admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)).
**Sources of truth:** `ml/relabels/<dataset id>.json` (the decisions), `ml/relabels/README.md` (the file format), and the training notebook functions `check_relabels`, `yolo_photo_rows` and `coco_photo_rows`.

## The cleaning pipeline

```mermaid
flowchart TD
    RAW["Raw public datasets"] --> CUR["scripts/curate-datasets.mjs: one copy per photo, map classes, leave out hazards"]
    CUR --> KG["Private Kaggle datasets"]
    KG --> LC["First training run, then label check: where the model disagrees with the labels"]
    LC --> FL["Flags: wrong class, missing box, box not found"]
    FL --> AI["Blind AI reviewer drafts a verdict"]
    AI --> DEC["Decisions written to ml/relabels/"]
    DEC --> NB["Notebook applies decisions at the start of every run"]
    NB --> TR["Training and test data"]
    TR --> LC
```

Nothing edits the downloaded photos. Every cleaning step is a decision in a small JSON file that the notebook applies when it prepares the data, so every step can be undone in Git.

## The decision files

One file per dataset, `ml/relabels/<dataset id>.json`:

```json
{ "format": 1, "photos": { "<photo ref>": "drop" }, "boxes": { "<box ref>": "food_waste" } }
```

- A **photo decision** is `drop` (leave the photo out) or `keep`.
- A **box decision** is a class (`plastic`, `glass`, `metal`, `paper`, `food_waste`, `general_waste`), `delete` (the box is wrong) or `keep`.
- A box decision may also carry coordinates: `<class>@x1,y1,x2,y2` or `@x1,y1,x2,y2`, as fractions of the stored photo. A new box is added with the ref `<photo ref>#+<k>`.
- The notebook stops with a clear error on anything else.

Full grammar and examples: `ml/relabels/README.md`. Current content of the files (counted 2026-11-26, after the wrapper fix):

| Dataset | Photo decisions | Box decisions (of which added boxes) |
|---|---|---|
| garbage-classification-subset | 119 keep | 480 (9), including 3 deletes |
| malaysian-trash | 29 drop, 160 keep | 1,271 (0), including 85 deletes |
| real-world-waste | 41 drop | 216 (13) |
| household-waste | 2 drop | 4 (2) |
| mrs-waste | 18 drop | 54 (4) |
| bower-waste | none | 206 (4) |

## Steps taken

### 1. One copy of each photo

Roboflow exports repeat every photo with augmented copies. Those copies land on both sides of a train/test split and inflate scores. The curation script keeps one copy of each. Examples found while vetting: the Kaggle copy of TACO was only about 333 unique photos repeated about 18 times; Household Waste was 250 unique photos in 4,096 files; Real-World Waste was 1,600 unique photos in 2,719 files.

### 2. Near-duplicate removal (2026-11-24)

61 near-identical photos were dropped: same size, 8x8 hash within 2 bits, and 16x16 hash within 12 bits of 256, keeping the first of each pair. Real-World Waste 41, MRS 18, Household Waste 2. About 50 more Garbage Classification candidates failed the finer check (similar, not the same) and stay. One Malaysian Trash photo remains because COCO photo references need an extra step.

### 3. Label check after training

After each run the notebook lists photos where the trained model confidently disagrees with a label. Three kinds: "wrong class?", "missing box?" and "box not found". Nothing changes automatically. The flags are only a lead: in small samples reviewed blind, about 3 in 4 "wrong class?" flags were false alarms, about 4 in 10 "missing box?" flags were a real unlabelled item, and about 1 in 3 "box not found" flags was a loose box.

### 4. AI drafts versus human review

- A **blind AI reviewer** (it did not see the saved label or the model's guess) judged flagged boxes. **These are AI proposals, not human review.** AI class judgements held up reasonably; AI box coordinates did not (3 of 7 proposed fixes fitted).
- Batch 1 (2026-11-23): 134 "wrong class?" flags judged; the reviewer agreed with the saved label in 92 cases. 25 box decisions were written: 14 class fixes where the reviewer sided with the model and 11 by the wrapper rule.
- Batch 2 (2026-11-24): 7 missing boxes added where the model (confidence 0.85 or more) and the reviewer agreed. Of 208 "missing box?" candidates, 99 were real missing items (48%), 51 were already covered, 37 were not items and 21 had a bad box. A second, strict blind pass accepted 25 of 89 further drafts and rejected 62; the rejected drafts were not used.
- The draft files were local only and were deleted on 2026-11-25. The screen that saved decisions was removed; the wrapper fix of section 6 was written to `ml/relabels/` by a script from AI-reviewed lists. A person has **not** yet gone through the AI-made decisions in bulk; that check is still open.

### 5. The plastic-cap mistake

Plastic had 4,585 boxes against 1,657 to 2,091 for every other class, so on 2026-11-24 plastic-only photos from single-item sources were dropped at random (seed 42): first 982 photos (cap at 1.6 times the median of the other classes), then 418 more (cap at 1.3 times). Plastic then became the class with the fewest photos, and its accuracy fell to 58 to 61% for every model, against 63.9% for the older bundled model on the same photos.

**All 1,400 photos were restored the same day.** The two log files that listed the dropped photos were deleted on 2026-11-25; they remain in the Git history.

**Lesson:** balance by boxes hid that the single-item photos were the clean plastic examples. Check per-class accuracy before capping a class.

### 6. The wrapper label fix (2026-11-25)

The first four-model study trained on data that mostly labelled film and wrappers as `plastic` (for example 542 of the 582 "plastic film" boxes of Malaysian Trash), while the written rule called wrappers general waste. A scan of a Milo snack pack came out as recyclable plastic.

All boxes labelled plastic, metal or general waste in the six public datasets, plus the paper boxes of Malaysian Trash, were reviewed from contact sheets by AI reviewers (including the 514 Malaysian photos that had to be downloaded). A second AI reviewer checked the first batch of proposed changes and rejected 42; the later Malaysian batch was checked by the assistant. **698 box labels changed:**

| Change | Boxes |
|---|---|
| plastic to general_waste | 487 |
| general_waste to plastic (mostly cutlery, cups, clean film) | 105 |
| paper to general_waste (soiled paper, lined cups, tissue) | 69 |
| metal to plastic | 13 |
| general_waste to metal | 8 |
| plastic to paper | 6 |
| plastic to metal | 5 |
| metal to general_waste | 3 |
| general_waste to paper | 2 |

Limits: no person has checked the changes box by box; unsure, tiny and blurry boxes were left as they were; paper boxes outside Malaysian Trash and glass and food waste boxes were not reviewed; some glass bottles labelled plastic were noticed and left. The full list is in `ml/baseline/experiments/archive/2026-11-25-before-wrapper-fix/wrapper-fix-changes.json`, next to the label files used before the fix. Both the training and the test labels changed, so scores before and after are not directly comparable.

## Rules decided during cleaning

- Paper and cardboard together are `paper`; food scraps and peels are `food_waste`; anything not recyclable is `general_waste`.
- The wrapper rule (see [DATASETS.md](./DATASETS.md)).
- A photo is left out when unsure ("skip") rather than guessed.

## Known limits

- The label check still flags hundreds of items per run (YOLO26 Small: 155 wrong class, 321 missing box, 837 box not found). Fixing them all was not done before the model study; the data is "clean enough to compare models", not perfect.
- The decisions for Malaysian Trash photos that are turned sideways before training are not verified for moved or added boxes. Do not move or add boxes there.
- 264 Malaysian Trash photos (cigarette butts, "other", textiles) were left out; whether to recover them as general waste was left open.
- Which photos are in the test split is not shown blind to the reviewer in the old admin Review page; this was not confirmed in code. Treat any review of test-split photos with care.

## Lessons

1. Remove repeat copies before splitting, or the test score is inflated.
2. AI flags and AI drafts are leads, not truth. Check class decisions; do not trust AI box coordinates.
3. Do not rebalance without looking at per-class accuracy afterwards.
4. Keep every cleaning step as a recorded, reversible decision, not an edit to the photos.
5. Freeze the data before comparing models, and say so in the report.

Public-dataset relabelling is finished for this project. New photos from SnapPick users are reviewed in the admin app before they are used: [admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md).
