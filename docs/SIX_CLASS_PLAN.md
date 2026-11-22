# Plan: a 6-label built-in model for mixed and single scenes

Status: **done and bundled** (decided 2026-11-18, shipped 2026-11-19). The bundled model v0 is the 6-label run `yolo11s-100ep-mixed-weighted-1`; the app, admin, website, seeds and notebooks use the 6 labels, and migration `20261119000100` converts the stored data.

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

## Order of work

1. Vet each source (licence, boxes, items per photo, 50-photo label sample).
2. Add survivors to the admin Detector section with class maps to the 6 labels; run the label check.
3. Train a control run: today's two datasets in 6 labels. Then add one source at a time and keep it only if the mixed-scene score rises.
4. Compare with v0 by mapping its predictions onto the 6 labels (cardboard into paper) on the same test photos. Replace v0 only if it is better on mixed scenes and no more than 1 point worse on clean photos. Done on 2026-11-19; see the results below.
5. Ship: manifest, rules, guidance, admin export, snapbot, seeds and a migration mapping old scan data, together with the model.

## What was built (2026-11-18)

Built by `the admin Detector section/tools/curate.mjs` into private Kaggle datasets `snappick-garbage-subset`, `snappick-real-world-waste`, `snappick-household-waste` and `snappick-mrs-waste`; Malaysian Trash is read from Hugging Face. About 6,800 photos in total.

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

**Other findings.** A 512 px run scored 83.5% against 83.8% at 384 px (7 labels, 2026-11-17) and YOLO11m scored 83.7%, so neither a bigger picture nor a bigger model was worth the cost. Bower (1,397 photos, MIT, close-up phone photos of packaging; photos with hazardous, electronic or composite items left out) was added to the lab on 2026-11-19 and is not in the bundled model; a run that includes it is `yolo11s-100ep-mixed-weighted-2`. No dataset with real food-waste boxes beyond the ones used was found; the original TACO litter set (1,500 photos, Zenodo) and the Mendeley "Trash Detection" set were not used.
