# Your labelling decisions

One file per dataset in `../datasets.json`: `<dataset id>.json`, written by the admin Detector section when you label, and sent to Kaggle with every training run. Commit these files: they record how the training data was cleaned. See [../../docs/BASELINE_GUIDE.md](../../docs/BASELINE_GUIDE.md).

```json
{ "format": 1, "photos": { "<photo ref>": "drop" }, "boxes": { "<box ref>": "food_waste" } }
```

| Dataset labels | Photo ref | Box ref |
|---|---|---|
| YOLO (e.g. `garbage-classification`) | path inside the dataset, e.g. `images/abc.jpg` | `<path>#<line number in its label file>` |
| COCO (e.g. `malaysian-trash`) | `<folder>/<image id>`, e.g. `train/11` | `<folder>/<annotation id>`, e.g. `train/19` |

Photo decisions: `drop` (skip photo) or `keep`. Box decisions: a class (`plastic`, `glass`, `metal`, `paper`, `food_waste`, `general_waste`; the 6 labels of the next model, see ../docs/SIX_CLASS_PLAN.md), `delete` (nothing here) or `keep`. The notebook stops with a clear error on anything else.
