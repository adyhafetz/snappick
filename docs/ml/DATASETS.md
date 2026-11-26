# Datasets and the six labels

**Covers:** the six labels and their rules, the six public datasets (source, licence, what was kept), how photos are split into training and test, and the test-set fingerprint.
**Does not cover:** how the labels were cleaned ([DATA_CLEANING_AND_REVIEW.md](./DATA_CLEANING_AND_REVIEW.md)) or SnapPick's own photos, which join later ([admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)).
**Sources of truth:** `ml/datasets.json` (every dataset, its class mapping and split rule), `ml/relabels/`, and the result files in `ml/baseline/experiments/`. Counts below come from the YOLO26 Small result file `yolo26s-100ep-1.json`.

## The six labels

Fixed order (the order is the class id the model outputs): `plastic`, `glass`, `metal`, `paper`, `food_waste`, `general_waste`. They are plain text, never database enums.

| Label | Covers |
|---|---|
| `plastic` | bottles, containers, bags, cutlery, straws |
| `glass` | bottles, jars, broken glass |
| `metal` | cans, tins, foil trays, pop tabs |
| `paper` | paper and cardboard (one recycling stream) |
| `food_waste` | peels, scraps, leftovers, egg shells |
| `general_waste` | anything not recyclable: wrappers, polystyrene, tissues, cigarette ends, ceramics |

**Wrapper rule (updated 2026-11-25):** the split is by material and condition. Rigid plastic and clean single-material soft plastic (carrier bags, clear film, bubble wrap) are `plastic`. Food and snack wrappers and sachets (printed, shiny, foil-lined, multi-layer), dirty or greasy wrappers, bags and paper, used lined paper cups, foam, tissues, tubes and other mixed-material items are `general_waste`. A shiny packet is never `metal`; clean cans, tins and foil trays are. How the data was brought in line: [DATA_CLEANING_AND_REVIEW.md](./DATA_CLEANING_AND_REVIEW.md).

Batteries, bulbs, e-waste and other hazards are not detector labels. They stay manual safety declarations in the app, and photos containing them are left out of the datasets.

## The six public datasets

| Id | Name and type | Source | Licence and credit |
|---|---|---|---|
| `garbage-classification-subset` | Garbage Classification (Single): one item per photo, about 2,300 chosen from 8,160 | Private Kaggle dataset `adyhafetz/snappick-garbage-subset`, from `sumn2u/garbage-classification-v2-bbox-384` | Licence: see the original dataset page (not checked here) |
| `malaysian-trash` | Malaysian Trash (Mixed): busy scenes, several items per photo; the main mixed-scene source | Hugging Face `larmkaixian/malaysia-trash-annotation`, pinned to revision `65bdc20f325f03c0878d3122aaf3aef6ba1d5c87` | CC BY 4.0. Larm, K. X. & Lawi, A. (2026), Malaysian Trash Annotation, doi:10.5281/zenodo.17862878 |
| `real-world-waste` | Real-World Waste (Single): campus photos, one item each; the main source of metal and paper | Private Kaggle dataset `adyhafetz/snappick-real-world-waste`, from Roboflow `recycle-yyyqk/my-first-project-sktde` v2 | CC BY 4.0. Tuhana Sinan et al. |
| `household-waste` | Household Waste (Mixed): dense piles with every item boxed | Private Kaggle dataset `adyhafetz/snappick-household-waste`, from Roboflow `training-model-zgfsy/household-waste-mhpzv` v1 | CC BY 4.0 |
| `mrs-waste` | MRS Waste (Single): phone photos in different light, cropped to a centre square | Private Kaggle dataset `adyhafetz/snappick-mrs-waste`, from ModelScope `YizheDev/trash_detection` | Apache-2.0. Ren, Li & Gao (2024), MRS-YOLO |
| `bower-waste` | Bower Waste (Single): close-up phone photos of packaging | Private Kaggle dataset `adyhafetz/snappick-bower-waste`, from Hugging Face `BowerApp/bower-waste-annotations` | MIT. Bower, Sugi Group AB |

A seventh entry, `snappick-photos`, exists for our own photos and photos shared by app users. It is **not part of the model selection study**: none of the four compared models trained on it. It joins future retraining only after photos are approved in Review.

Check each licence before publishing a model or app built on these sets. The Ultralytics YOLO code is AGPL-3.0: shipping an app that includes it commercially may need an Ultralytics enterprise licence (not resolved here).

### How each source maps to the six labels

| Source | Mapping (original class to ours) |
|---|---|
| Garbage Classification | metal to metal; trash to general_waste; glass to glass; cardboard and paper to paper; plastic to plastic; biological to food_waste |
| Malaysian Trash | `m-metal` to metal, `m-glass` to glass, `m-plastic-rigid`, `m-plastic-film` and `s-ikat-tepi` to plastic, `s-organic` to food_waste, `m-paper` to paper, `s-litter` and `m-composite` to general_waste. Photos containing `s-e-waste`, `s-hazardous`, `s-textile`, `s-other` or `s-cigarette-butt` are left out |
| Real-World Waste | glass, metal, food_waste, paper, plastic (no general waste) |
| Household Waste | food_waste, glass, plastic (several classes); the ambiguous "cup" class is ignored and its photos left out |
| MRS Waste | kitchen waste to food_waste; glass to glass; textiles, wood, shoes and bags and residual to general_waste; plastic to plastic; paper to paper. Hazardous and metal-and-electronics are ignored together with their photos |
| Bower Waste | plastic, glass, metal, paper. Photos with hazardous, electronic or mixed-material items are left out |

The exact class lists are the `classIds` and `classMap` fields in `ml/datasets.json`.

## What is in the study data

Counts after cleaning, from the result files (identical in all four runs).

| Dataset | Train photos | Test photos |
|---|---|---|
| Garbage Classification | 1,864 | 466 |
| Malaysian Trash | 964 | 240 |
| Real-World Waste | 1,249 | 309 |
| Household Waste | 175 | 44 |
| MRS Waste | 1,153 | 289 |
| Bower Waste | 1,118 | 279 |
| **Total** | **6,523** | **1,627** |

| Boxes | plastic | glass | metal | paper | food waste | general waste |
|---|---|---|---|---|---|---|
| Train (11,429) | 3,292 | 1,351 | 1,516 | 1,646 | 1,598 | 2,026 |
| Test (2,864) | 912 | 307 | 395 | 391 | 433 | 426 |

Plastic has the most boxes, about 1.6 times the next class (general waste). It was deliberately not capped: a cap tried earlier made plastic the weakest class ([DATA_CLEANING_AND_REVIEW.md](./DATA_CLEANING_AND_REVIEW.md)). No class reaches the roughly 10,000 instances per class that Ultralytics recommends, so expect limits in the thinner classes (glass is the smallest by boxes). Metal is thin in the mixed-scene sources.

## Rules every dataset must meet

- Boxed photos only. A classification-only set cannot train a box detector.
- Every visible item boxed (sparse boxes teach the model to ignore items).
- One copy of each photo. Roboflow exports repeat each photo with augmented copies, and those copies leak between training and test, so exports are rebuilt without them.
- Training stays short: roughly 6,500 photos is about 2 hours on a T4.

## How photos are split

Done in the notebook, deterministically, so every run gets the same split.

- **Malaysian Trash:** the dataset's own `valid` folder is the test set.
- **The five YOLO-format sources:** a random 20% of the sorted photo list, shuffled with seed 42 (`split_test_set`).
- **Group rule (SnapPick photos only):** all shots of one item go to training or to testing together.
- **Preparation:** `centre-crop` for non-square photos (Malaysian Trash, because the app only looks at the centre square), `as-is` for photos already framed like the app's. The 62 sideways Malaysian Trash photos are turned 90 degrees clockwise (`sidewaysPhotos`), checked by eye.
- **Test photos are never augmented.**

### The test-set fingerprint

`test_set_fingerprint` is the first 16 characters of a SHA-256 hash of the sorted list of test photo references (`<dataset id>:<photo ref>`). Two runs are directly comparable only when their fingerprints match **and** their labels were the same: the fingerprint covers photo names, not boxes. The runs from before and after the wrapper label fix share a fingerprint but not their labels.

| Fingerprint | Test photos | Used by |
|---|---|---|
| `135106ab241a52ad` | 1,627 | The four study runs (this study) |
| `837a3fcfe3915828` | 1,366 | Earlier cleaned-data runs with plastic capped (archived) |
| `5ad5d81361c5ac31` | 1,676 | The 2026-11-23 runs, which included 36 SnapPick photos (archived) |

The list of test photos of a run is saved as `<run>_test_set.txt` next to its model files in `ml/data/models/<run>/` (ignored by Git).

## Rebuilding the datasets

`scripts/curate-datasets.mjs` builds the private Kaggle datasets from raw downloads placed in `ml/data/_incoming`: one copy per photo, unmappable classes left out, a capped and balanced sample for single-item sources. Upload its output folders as private Kaggle datasets. The raw downloads and the built datasets are not in Git.

## Unverified or open

- The Garbage Classification licence was not read for this document.
- No dataset with plenty of real food-waste boxes beyond the ones used was found. The original TACO litter set and the Mendeley "Trash Detection" set were not used (TACO's Kaggle copy was only about 333 unique photos repeated with augmentation).
- Other public sets (WasteDetection16, Waste Sense and others) were never vetted.
