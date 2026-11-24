# Your labelling decisions

One file per dataset in `../datasets.json`: `<dataset id>.json`, written by the admin Detector section when you label, and sent to Kaggle with every training run. Commit these files: they record how the training data was cleaned. See [../../docs/BASELINE_GUIDE.md](../../docs/BASELINE_GUIDE.md).

```json
{ "format": 1, "photos": { "<photo ref>": "drop" }, "boxes": { "<box ref>": "food_waste" } }
```

| Dataset labels | Photo ref | Box ref |
|---|---|---|
| YOLO (e.g. `garbage-classification-subset`) | path inside the dataset, e.g. `images/abc.jpg` | `<path>#<line number in its label file>` |
| COCO (e.g. `malaysian-trash`) | `<folder>/<image id>`, e.g. `train/11` | `<folder>/<annotation id>`, e.g. `train/19` |

Photo decisions: `drop` (skip photo) or `keep`. Box decisions: a class (`plastic`, `glass`, `metal`, `paper`, `food_waste`, `general_waste`; the 6 labels of the next model, see ../docs/DATASETS.md), `delete` (nothing here) or `keep`. The notebook stops with a clear error on anything else.

**Moving and adding boxes** (since 2026-11-23). A box decision can also give the box: `<class>@x1,y1,x2,y2` (use this class and this box) or `@x1,y1,x2,y2` (move the box, keep the class). The four numbers are fractions of the whole photo as it is stored (0 to 1, left, top, right, bottom, at least 0.005 wide and high); they are applied before any centre crop. A box that the dataset does not have is added with the ref `<photo ref>#+<k>` (`k` = 1, 2, ...), for example `images/abc.jpg#+1` or `train/11#+1`, and the value must be `<class>@x1,y1,x2,y2` (class and box are both required). Added boxes are used in order of `k`. Files without these forms behave exactly as before.

```json
{ "format": 1, "photos": {}, "boxes": { "images/abc.jpg#2": "@0.21,0.30,0.64,0.88", "images/abc.jpg#+1": "metal@0.05,0.60,0.30,0.95" } }
```

Not covered yet: Malaysian Trash photos that are turned sideways before training (`sidewaysPhotos`): coordinates there are not verified against the turned picture, so do not move or add boxes on those photos yet. See "Public-dataset box review" in [../../docs/DATASETS.md](../../docs/DATASETS.md).

**Balance logs.** `balance-2026-11-24.log.json` and `balance-2026-11-24b.log.json` are not decision files: they list the 982 and 418 plastic-only photos that were dropped on 2026-11-24 to cap plastic. That cap was a mistake and was reverted the same day (all 1,400 photos restored in the `<dataset id>.json` files); the two logs are kept only as the record of what was dropped. See [../../docs/DATASETS.md](../../docs/DATASETS.md).
