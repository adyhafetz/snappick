# Datasets and the six labels

Status: **in use.** The bundled model v0 is the 6-label run `yolo11s-100ep-mixed-scenes-1`; the app, admin, website, seeds and notebooks use the 6 labels, and migration `20261119000100` converted the stored data. This file keeps the reasons for the label mapping and for each dataset.

## Labels

| New label (proposed id) | Covers | Comes from today's |
|---|---|---|
| `plastic` | bottles, containers, bags, film, cutlery, straws | plastic |
| `glass` | bottles, jars, broken glass | glass |
| `metal` | cans, tins, foil, pop tabs | metal |
| `paper` | paper and cardboard (one recycling stream) | paper + cardboard |
| `food_waste` | peels, scraps, leftovers, egg shells | biological |
| `general_waste` | wrappers, polystyrene, tissues, cigarette ends, anything not recyclable | trash |

Rules for unclear items are written down before relabelling, so every dataset maps the same way. Hazards stay manual safety declarations.

## Dataset rules

- Boxed photos only (a classification-only set cannot train a box detector).
- Every visible item boxed (sparse boxes teach the model to ignore items).
- Keep training short: about 6,000 photos at most (about 1.5 hours on a Kaggle T4). Mix single-item and mixed scenes about half and half instead of adding everything.
- One fixed test set never trained on, with clean and mixed photos, plus about 100 phone photos taken in Perak homes.
- Re-export Roboflow sets without stretch or augmentation (their copies leak between train and test).

## Candidates and what vetting found so far

| Dataset | Result |
|---|---|
| Garbage Classification v2 BBox (Kaggle) | Keep, subsample to about 3,000 balanced photos. |
| Malaysian Trash (Hugging Face) | Keep, the main mixed-scene source. |
| TACO, Kaggle copy `vencerlanz09/taco-dataset-yolo-format` | Dropped: the 6,004 files are only about 333 unique photos, stretched to 416x416 and repeated about 18 times with augmentation. |
| Roboflow "Household Waste" (`training-model-zgfsy/household-waste-mhpzv`), CC BY 4.0 | Used. The 4,096 files are only 250 unique photos (about 16 copies each); 221 kept after leaving out photos with the ambiguous "cup" class. Dense piles, every item boxed. |
| Roboflow "Real-World Waste 5 class" (`recycle-yyyqk/my-first-project-sktde` v2), CC BY 4.0 | Used. 2,719 files, 1,600 unique photos (1,599 with boxes), about one item each. Some label noise (for example a pizza labelled plastic): the label check after training will flag it. |
| Kaggle "Household Trash Recycling" | Rejected: Open Images fruit, pizza and hamburgers are not waste. |
| Kaggle 5-class, RealWaste, TrashNet | Rejected: classification only. |
| Other Roboflow sets (WasteDetection16, Multiple Waste family), Kaggle Waste-Detection-YOLO, Garbage_Detection_Dataset, Waste Sense | Not vetted yet. |

## What the datasets are (built 2026-11-18)

Built by `scripts/curate-datasets.mjs` into private Kaggle datasets `snappick-garbage-subset`, `snappick-real-world-waste`, `snappick-household-waste` and `snappick-mrs-waste`; Malaysian Trash is read from Hugging Face. About 6,800 photos in total.

| Source | Photos | plastic | glass | metal | paper | food waste | general waste |
|---|---|---|---|---|---|---|---|
| Garbage Classification sample | 2,330 | 538 | 563 | 1,117 | 523 | 792 | 915 |
| Malaysian Trash | 1,205 | 1,236 | 35 | 109 | 387 | 161 | 681 |
| Real-World Waste | 1,599 | 366 | 330 | 492 | 368 | 360 | 0 |
| Household Waste | 221 | 900 | 189 | 0 | 0 | 376 | 0 |
| MRS Waste | 1,460 | 604 | 360 | 0 | 300 | 356 | 402 |
| **Total boxes** | 6,815 | 3,644 | 1,477 | 1,718 | 1,578 | 2,045 | 1,998 |

Box counts are boxes, not photos. MRS (ModelScope `YizheDev/trash_detection`, Apache-2.0) ships without class names; they were read from the photos: 0 hazardous, 1 kitchen waste, 2 glass, 3 textiles, 4 metal and electronics, 5 wood and bamboo, 6 shoes and bags, 7 plastic, 8 residual (dirty dishes, ceramics), 9 paper. Hazardous (0) and metal-and-electronics (4) are left out together with the photos that contain them; textiles, wood, shoes and residual count as general waste in small numbers. Metal is the thinnest label in mixed scenes (Malaysian Trash has 109 boxes, MRS none): expect it to be the weakest.

## Results (2026-11-19)

Two runs on the same 1,361 test photos (YOLO11s, 100 epochs, 384 px, about 1.3 to 1.6 hours on a Kaggle T4):

| Run | Setup | mAP50 |
|---|---|---|
| `yolo11s-100ep-6` | standard augmentation | 75.8% |
| `yolo11s-100ep-mixed-weighted-1` | the same, with Malaysian Trash shown 2 times and the Household Waste piles 3 times per epoch | 76.7% (bundled) |

Per label (second run): plastic 68.6, glass 86.8, metal 89.4, paper 83.8, food waste 67.4, general waste 63.9. The repeats lifted the Household Waste piles from 61.0 to 73.9 (44 test photos, so noisy) and changed the other sources by about a point.

**Comparison with the earlier 7-label v0 (mapped to 6 labels).** On the shared test photos v0 scored 63.8% against 73.5% for the new model, but that comparison is not fair: v0 had never seen three of the sources, the new model had trained on their training photos, and v0 had probably trained on the Garbage Classification photos (its 93.3% there looks like memorising). The one clean source, Malaysian Trash, was a tie (69.8% against 70.8%). On 1,397 Bower phone photos that neither model had trained on (plastic, glass, metal, paper only) v0 scored 36.4% and the new model 41.7%; at the app's 0.4 cut-off the new model found 46% of items at 55% precision, v0 41% at 49%. So the new model is better, but both generalise poorly to unseen phone photos: the 76.7% is an upper bound for real use.

**Other findings.** A 512 px run scored 83.5% against 83.8% at 384 px (7 labels, 2026-11-17) and YOLO11m scored 83.7%, so neither a bigger picture nor a bigger model was worth the cost. Bower (1,397 photos, MIT, close-up phone photos of packaging; photos with hazardous, electronic or composite items left out) was added to the lab on 2026-11-19 and has been in the bundled model since run `yolo11s-100ep-mixed-weighted-2`. No dataset with real food-waste boxes beyond the ones used was found; the original TACO litter set (1,500 photos, Zenodo) and the Mendeley "Trash Detection" set were not used.

## Results (2026-11-23)

Five runs on the same 1,676 test photos (test set fingerprint `5ad5d81361c5ac31`: the six public sources plus 36 SnapPick photos), 384 px, up to 100 epochs, one seed each, 1.3 to 1.9 hours per run on a Kaggle T4:

| Run | Recipe | mAP50 |
|---|---|---|
| `yolo11s-100ep-mixed-scenes-1` | mixed-scenes (Malaysian Trash x2, Household Waste x3, SnapPick x3), stopped at epoch 84 | 77.6% (bundled `v0` since 2026-11-23) |
| `yolo11s-100ep-1` | standard | 76.8% |
| `yolov8s-100ep-1` | standard | 76.7% |
| `yolo11n-100ep-1` | standard | 75.4% |
| `yolov8n-100ep-1` | standard | 75.0% |

All five are within 2.6 points with one seed each, so the ranking is not settled and the gaps are close to run-to-run noise. The mixed-scenes recipe lifted the mixed sources (Household Waste piles 73.8% to 77.4%, Malaysian Trash 74.1% to 75.8%) and cost about 2 points on metal (89.0% to 86.9%). The check after the winning run flagged 195 "wrong class?", 332 "missing box?" and 923 "box not found" items, which need a look in Review before the dataset is frozen. This run trained on the SnapPick photos (158 photos, shown 3 times per epoch), so they cannot also be its honest test set. The SnapPick Photos score (88.5%) is not a clean phone score: 29 of the 194 photos then in the pool were seeded app photos (23 in training, 6 of the 36 test photos); those were removed on 2026-11-23, leaving 165 own photos. The weakest label is general waste (about 62%): it is the least well defined of the six.

Next: freeze the public dataset (duplicate and label review), then compare the four models with the same data and settings and several seeds; the earlier v0 (76.9%, 1,640 photos without the SnapPick photos) was not scored on this test set.

## Label clean-up, batch 1 (2026-11-23)

Method: the 164 "wrong class?" flags of the label check on the five YOLO-format sources were shown, with the box drawn, to a blind AI reviewer (it did not see the saved label or the model guess). 134 of them were written up in five batches (the 30 items of an earlier pilot were only a test and were not written). The reviewer agreed with the saved label in 92 of 134 cases, so most flags were false alarms. 25 box decisions were written to `ml/relabels/` (14 class fixes where the reviewer sided with the model, 11 by the wrapper rule). These are AI proposals, not human review: check them in Review when it supports public data.

**Wrapper rule (decided 2026-11-23):** thin wrappers, sachets, foil or film packaging, balloons and mixed-material items (cosmetic compacts, tubes, cake in a film-wrapped tray) are **general_waste**, not plastic, paper or metal. This matches the earlier mapping of crisp packets and other plastic wrappers to general waste.

Not done yet: 27 Malaysian Trash flags (COCO references), about 10 unsure items, 31 loose or wrong boxes (need a box editor), the "missing box?" and "box not found" flags, and a human check of this batch.

| Source | Box | Was | Now | Kind | Reviewer note |
|---|---|---|---|---|---|
| bower-waste | images/bw_508811809589526952.jpg#1 | plastic | paper | fix | paper napkins pack in film |
| bower-waste | images/bw_5398965377134120969.jpg#1 | plastic | glass | fix | glass smoothie bottle, box cut off top |
| bower-waste | images/bw_140122915331849779.jpg#1 | paper | plastic | fix | fruit in plastic tray and film |
| bower-waste | images/bw_192857578756810150.jpg#1 | glass | plastic | fix | box on other jar; main item syrup bottle |
| mrs-waste | images/mrs_20210009321.jpg#1 | food_waste | general_waste | fix | animal bone on gravel |
| mrs-waste | images/mrs_20210005289.jpg#1 | plastic | glass | fix | cooking wine bottle, dark glass |
| bower-waste | images/bw_994182884765887670.jpg#2 | plastic | metal | fix | screw cap on wine bottle |
| bower-waste | images/bw_472337662828449266.jpg#2 | paper | plastic | fix | roll of plastic food bags |
| bower-waste | images/bw_71696607787507221.jpg#2 | metal | plastic | fix | red jar lid plus jar top |
| mrs-waste | images/mrs_20210003703.jpg#1 | glass | general_waste | fix | broken ceramic cup pieces |
| mrs-waste | images/mrs_20210005091.jpg#2 | plastic | glass | fix | box on edge sliver, main bottle outside |
| real-world-waste | images/rw_00000182-PHOTO-2025-12-07-16-14-44_jpg.jpg#1 | glass | food_waste | fix | meat in sandwich |
| real-world-waste | images/rw_00000200-PHOTO-2025-12-09-13-56-25_jpg.jpg#3 | metal | food_waste | fix | pasta dish on plate |
| bower-waste | images/bw_384724254113599941.jpg#1 | plastic | general_waste | fix | mesh net bag with label |
| bower-waste | images/bw_444595037337258601.jpg#1 | plastic | general_waste | wrapper-rule | cosmetic eyeshadow compact, plastic mixed |
| bower-waste | images/bw_403153639649225537.jpg#1 | paper | general_waste | wrapper-rule | cake in tray with film wrap |
| real-world-waste | images/rw_00000199-PHOTO-2025-12-07-18-22-23_jpg.jpg#1 | metal | general_waste | wrapper-rule | lipstick or mascara metal tube |
| real-world-waste | images/rw_00000274-PHOTO-2025-12-02-17-23-36_jpg.jpg#1 | plastic | general_waste | wrapper-rule | snack bar wrapper |
| real-world-waste | images/rw_00000056-PHOTO-2025-12-02-18-12-13_jpg.jpg#1 | metal | general_waste | wrapper-rule | crumpled foil wrapper, mixed |
| bower-waste | images/bw_8084013165853233774.jpg#1 | plastic | general_waste | wrapper-rule | muesli bar wrapper |
| mrs-waste | images/mrs_20210002899.jpg#2 | plastic | general_waste | wrapper-rule | foil sachet packaging |
| bower-waste | images/bw_158253332304200063.jpg#1 | paper | general_waste | wrapper-rule | wipes sachet plus paper |
| real-world-waste | images/rw_00000165-PHOTO-2025-12-02-18-14-23_jpg.jpg#1 | paper | general_waste | wrapper-rule | deflated balloon |
| real-world-waste | images/rw_00000157-PHOTO-2025-12-02-18-10-45_jpg.jpg#1 | paper | general_waste | wrapper-rule | deflated balloon |
| real-world-waste | images/rw_00000099-PHOTO-2025-11-09-19-34-25_jpg.jpg#1 | plastic | general_waste | wrapper-rule | snack wrapper |

## Label clean-up, batch 2 and balancing (2026-11-24)

What was done to the five YOLO-format public sources (all recorded in `ml/relabels/`, so every step can be undone in Git):

- **Near-duplicates dropped: 61 photos** (same size, 8x8 hash within 2 bits and 16x16 hash within 12 bits of 256; the first of each pair is kept): Real-World Waste 41, MRS 18, Household Waste 2. About 50 more Garbage Classification candidates failed the finer check (similar, not the same) and stay. One Malaysian Trash photo is left because COCO photo references need an extra step.
- **7 missing boxes added** (`<photo>#+k`) where the model's candidate box (confidence 0.85 or more) and a blind AI reviewer agreed on the class and the reviewer judged the box to fit.
- **92 more "missing box" drafts are waiting in Review** (Dataset labels, "Fix boxes", key A to use a draft). Of 208 "missing box?" candidates reviewed blind, 99 were real missing items (48%), 51 were already covered, 37 were not items and 21 had a bad box. Drafts are AI proposals: nothing is recorded until a person saves. They are stored in `ml/data/review-suggestions/` (ignored by Git, so they can be regenerated but are not versioned; the decisions in `ml/relabels/` are).
- **Plastic capped.** Plastic had 4,585 boxes against 1,657 to 2,091 for the other classes. 982 plastic-only photos from single-item sources (Bower 400, Garbage Classification 211, MRS 188, Real-World Waste 183) were dropped at random (seed 42) until plastic is 1.6 times the median of the other classes. The list is in `ml/relabels/balance-2026-11-24.log.json`. Mixed-scene sources (Malaysian Trash, Household Waste piles) were not touched.

Boxes per class after this (the five YOLO sources plus Malaysian Trash from the admin count): plastic about 3,130, glass 1,657, metal 1,906, paper 2,091, food waste 2,019, general waste 2,011. Glass is now the smallest class; the Ultralytics guideline of 10,000 instances per class is not reached by any class, so expect the same limits as before.

Still open before freezing: a person's pass over the 92 drafts, the loose boxes among the roughly 920 "box not found" flags (about a third in a 27-photo sample), the "unsure" items, the 27 Malaysian Trash class flags, a re-run of the label check, and the 165 own photos stay out of every run.

**Update, same day (before the 4-model run).** The 92 drafts were checked by a second, strict blind pass (box tight, one distinct item, not already labelled, class agrees): only 25 of 89 that could be shown passed, so 25 boxes were added and 62 were rejected (these stay as drafts in Review, not used). Plastic was then capped tighter, to 1.3 times the median of the other classes, by dropping 418 more plastic-only photos (Bower 149, Real-World Waste 95, Garbage Classification 91, MRS 83; list in `ml/relabels/balance-2026-11-24b.log.json`). Boxes per class now: plastic 2,552, glass 1,659, metal 1,914, paper 2,092, food waste 2,031, general waste 2,012 (largest to smallest 1.54 times; the other four are within 1.26 times of glass). This is balanced enough to train on, not perfectly balanced: glass is the smallest class and the label review is not complete (see "Still open" above). The four-model run uses the standard recipe, 100 epochs, 384 px, the six public sources only (no SnapPick photos).

## Plastic cap reverted (2026-11-24, after the four-model run)

The plastic cap above (982 + 418 plastic-only photos dropped) was a mistake. Plastic became the rarest class by photos (433 photos in the single-item sources) and the weakest by accuracy (mAP50 about 58 to 61 percent for every new model, against 63.9 percent for the old bundled model v0 on the same 1,366 test photos). All 1,400 dropped photos were restored (`ml/relabels/*.json`; the two `balance-2026-11-24*.log.json` files stay as the record of what was dropped). Plastic is again the largest class by boxes (3,351 in the single-item and pile sources plus 1,235 in Malaysian Trash) and still has the most photos with it; it is not capped. Duplicate drops, class fixes, box fixes and added boxes are unchanged. Lesson: balance by boxes hid that the single-item photos were the clean plastic examples; check per-class accuracy before capping.

## Public-dataset box review: design and status (2026-11-23 and 2026-11-24)

Goal: public photos get the same human review as our own photos, with the AI only drafting. Why: in samples of the label check (blind AI reviewer, small samples, so estimates) about 1 in 3 "box not found" flags was a loose box, about 4 in 10 "missing box?" flags was a real unlabelled item and about 3 in 4 "wrong class?" flags were false alarms. AI class judgements held up; AI box coordinates did not (3 of 7 proposed fixes fitted).

**Built.**
- **Box grammar** in `ml/relabels/<dataset>.json` (see `ml/relabels/README.md`): a box decision may be `<class>@x1,y1,x2,y2` or `@x1,y1,x2,y2` (fractions of the whole stored photo), and a new box is the ref `<photo ref>#+<k>`. Parsed in `relabels.ts`, `coco.ts`, `server/preprocess.ts` and the decision route, and applied by the training notebook (`check_relabels`, `yolo_photo_rows`, `coco_photo_rows`). Checked with the admin's TypeScript tests, with the notebook's Python functions run on the same cases in a Python runtime (an ad hoc check, not kept in the repository), and by comparing the old and new notebook on 7,007 real YOLO photos (11,748 boxes): no difference. Not run on Kaggle before the 2026-11-24 runs; COCO edits on sideways-turned photos are unverified.
- **Fix boxes editor** on Dataset labels (`/review/labels`, key B) with the model's box and AI drafts shown as dashed outlines.
- **Drafts** in `ml/data/review-suggestions/` (ignored by Git). They are never written to `ml/relabels/`; only a person's Accept or Save does that.
- **Batch save**: `/api/lab/decision` with `changes`, and a box-edit route (`/api/lab/boxes`) that works out what differs from the dataset. Checked by unit tests and by opening the editor on a real photo; a Save was not clicked in the browser (it would write the real label files).

**Not built.** The Loose boxes and Random sample queues (the random sample of unflagged boxes would give an estimate of the label error rate). A per-decision provenance log (`<dataset>.log.jsonl`: before, after, accepted or edited draft) was proposed and is not built.

**Open risks.**
- Blind review for test-split photos (no draft or model guess shown) depends on Review knowing which photos are in the test split from the dataset's `test` rule; not confirmed in the code.
- Malaysian Trash sideways photos are turned before training; box coordinates must be shown in the stored orientation. Unverified, so do not move or add boxes there yet.
- Whether `review-suggestions/` should be committed for reproducibility is undecided.
- The notebook cannot be fully tested here; the first training run after a grammar change must be checked for identical box counts.
