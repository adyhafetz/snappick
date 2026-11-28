"""Precision, recall, F1 and the confusion matrix for finished runs, on the common test photos.

The training runs saved mAP only. This rebuilds the same test photos on this computer with the notebook's own
preparation cells, checks that they are the same (fingerprint and boxes per class), scores each run's best weights and
adds a `detection_metrics` key to ml/baseline/experiments/<run>.json. Nothing else in those files changes.

    python ml/baseline/detection_metrics.py <work folder> [run ...]

Needs torch and ultralytics, the datasets in ml/data/public/ and the weights in ml/data/models/<run>/.
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ML = ROOT / "ml"
EXPERIMENTS = ML / "baseline" / "experiments"
DEFAULT_RUNS = ["yolo26s-100ep-1", "yolo26n-100ep-1", "yolo11s-100ep-1", "yolo11n-100ep-1"]
TOLERANCE = 0.01  # how far the recomputed mAP50 may be from the saved one before the run is refused
MATCH_IOU = 0.5


def build_test_set(work, reference):
    """Runs the notebook's helper and preparation cells against the local datasets. Returns the notebook's namespace."""
    cells = json.loads((ML / "baseline" / "baseline_training.ipynb").read_text(encoding="utf-8"))["cells"]
    source = lambda i: "".join(cells[i]["source"])
    ids = [d["id"] for d in reference["datasets"]]
    known = {d["id"]: d for d in json.loads((ML / "datasets.json").read_text(encoding="utf-8"))["datasets"]}
    ns = {"__name__": "notebook"}
    exec(source(6), ns)
    ns.update(
        DATASETS=[known[i] for i in ids],
        RELABELS={i: json.loads(p.read_text(encoding="utf-8")) for i in ids if (p := ML / "relabels" / f"{i}.json").exists()},
        CLASSES=list(reference["per_class_map50"]),
        IMGSZ=reference["imgsz"], SEED=reference["seed"], AUGMENT={}, REPEAT={}, WORK=work, OUT=work, EXPERIMENT="metrics",
    )
    prepare = source(8).replace("def fetch_dataset(", "def _kaggle_fetch(")
    # The local copies are used instead of downloading; they are only read.
    ns["fetch_dataset"] = lambda ds: ML / "data" / "public" / ds["id"]
    exec(prepare, ns)
    exec(source(10), ns)
    if ns["fingerprint"] != reference["test_set_fingerprint"]:
        raise SystemExit(f"Test photos differ: {ns['fingerprint']} here, {reference['test_set_fingerprint']} in the run.")
    if ns["box_counts"]["val"] != reference["test_boxes"]:
        raise SystemExit(f"Test labels differ: {ns['box_counts']['val']} here, {reference['test_boxes']} in the run.")
    return ns


def score(run, ns, work):
    from ultralytics import YOLO
    from ultralytics.utils.metrics import ConfusionMatrix, smooth

    path = EXPERIMENTS / f"{run}.json"
    record = json.loads(path.read_text(encoding="utf-8"))
    if record["test_set_fingerprint"] != ns["fingerprint"]:
        raise SystemExit(f"{run} was tested on other photos.")
    classes = ns["CLASSES"]
    weights = ML / "data" / "models" / run / f"{run}_best.pt"
    images = sorted(str(ns["dataset"] / "images" / "val" / n) for n, m in ns["info"].items() if m["split"] == "val")
    listing = work / "val_all.txt"
    listing.write_text("".join(f"{p}\n" for p in images))
    yaml = work / "val_all.yaml"
    yaml.write_text(f"train: {listing}\nval: {listing}\nnames:\n" + "".join(f"  {i}: {n}\n" for i, n in enumerate(classes)))
    options = dict(data=str(yaml), imgsz=record["imgsz"], batch=record["batch"], split="val", device="cpu",
                   project=str(work / "eval"), exist_ok=True, verbose=False, workers=0)

    m = YOLO(str(weights)).val(name=run, plots=False, **options)
    box = m.box
    if abs(float(box.map50) - record["map50"]) > TOLERANCE:
        raise SystemExit(f"{run}: mAP50 here {box.map50:.4f}, saved {record['map50']:.4f}. Nothing written.")
    # The confidence Ultralytics reports precision and recall at: where the mean F1 over the classes peaks.
    best_conf = float(box.px[smooth(box.f1_curve.mean(0), 0.1).argmax()])

    # A second pass for the confusion matrix, counted at that confidence and IoU 0.5 (the library's default IoU is 0.45).
    original = ConfusionMatrix.process_batch
    seen = {}

    def at_best(self, detections, batch, conf=None, iou_thres=None):
        seen["matrix"] = self
        original(self, detections, batch, conf=best_conf, iou_thres=MATCH_IOU)

    ConfusionMatrix.process_batch = at_best
    try:
        YOLO(str(weights)).val(name=f"{run}-matrix", plots=True, **options)
    finally:
        ConfusionMatrix.process_batch = original
    matrix = [[int(v) for v in row] for row in seen["matrix"].matrix]
    labelled = [sum(matrix[r][c] for r in range(len(matrix))) for c in range(len(classes))]
    if labelled != [record["test_boxes"][c] for c in classes]:
        raise SystemExit(f"{run}: the confusion matrix columns {labelled} do not add up to the test boxes. Nothing written.")

    import ultralytics
    r4 = lambda v: round(float(v), 4)
    record["detection_metrics"] = {
        "precision": r4(box.mp),
        "recall": r4(box.mr),
        "f1": r4(box.f1.mean()),
        "best_conf": r4(best_conf),
        "per_class": {classes[int(c)]: {"precision": r4(box.p[i]), "recall": r4(box.r[i]), "f1": r4(box.f1[i])}
                      for i, c in enumerate(box.ap_class_index)},
        "confusion_matrix": {"labels": classes + ["background"], "rows": "predicted", "iou": MATCH_IOU,
                             "conf": r4(best_conf), "matrix": matrix},
        "recomputed": {"map50": r4(box.map50), "map50_95": r4(box.map), "device": "cpu", "ultralytics": ultralytics.__version__},
    }
    path.write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8", newline="\n")
    d = record["detection_metrics"]
    print(f"{run}: P {d['precision']} R {d['recall']} F1 {d['f1']} at conf {d['best_conf']}; "
          f"mAP50 {d['recomputed']['map50']} (saved {r4(record['map50'])}), "
          f"mAP50-95 {d['recomputed']['map50_95']} (saved {r4(record['map50_95'])})", flush=True)


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    work = Path(sys.argv[1]).resolve()
    runs = sys.argv[2:] or DEFAULT_RUNS
    if work == ROOT or work in ROOT.parents or ML in [work, *work.parents]:
        raise SystemExit("Choose a work folder outside the repository: it is emptied.")
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    ns = build_test_set(work, json.loads((EXPERIMENTS / f"{runs[0]}.json").read_text(encoding="utf-8")))
    print(f"Test photos rebuilt: fingerprint {ns['fingerprint']}, boxes {ns['box_counts']['val']}", flush=True)
    for run in runs:
        score(run, ns, work)


if __name__ == "__main__":
    main()
