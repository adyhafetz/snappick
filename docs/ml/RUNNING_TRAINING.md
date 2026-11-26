# Running training: Kaggle and Colab

**Covers:** the two ways training was run (Kaggle, started by the admin app; Google Colab, run by hand), how to set each up, how results come back into the repository, and the problems that actually happened.
**Does not cover:** the settings ([TRAINING_RECIPE.md](./TRAINING_RECIPE.md)) or the admin screens ([admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)).
**Sources of truth:** `ml/baseline/baseline_training.ipynb` (the one notebook), `apps/admin/src/lib/lab/server/kaggle.ts` (how the admin talks to Kaggle), `apps/admin/src/lib/lab/server/runs.ts` (starting and following the run), `apps/admin/.env.example`.

## One notebook, two ways to run it

Every run, on either platform, executes the same notebook cells in this order: install Ultralytics 8.4.212 and check the GPU, read the settings cell, prepare the datasets, train, score per class and per dataset, run the label check, export TFLite and check the app contract, write the result files.

```mermaid
flowchart LR
    NB["baseline_training.ipynb"] --> A["Admin app: replaces the settings cell"]
    NB --> B["Colab script: settings cell replaced, built per model"]
    A --> K["Kaggle kernel, GPU T4"]
    B --> CO["Colab runtime, GPU T4"]
    K --> OUT1["Kaggle run output"]
    CO --> OUT2["Private Kaggle dataset snappick-colab-results"]
    OUT1 --> REPO["ml/baseline/experiments/ and ml/data/models/"]
    OUT2 --> REPO
    REPO --> CMP["Admin Compare page"]
```

Each run produces: `<run>.json` (results), `<run>.tflite`, `<run>_best.pt` (PyTorch weights), `<run>_test_set.txt` and `label_check.csv`.

## A. Kaggle, driven by the admin app

Used for all four current study runs (2026-11-26) and for the YOLO26 runs of the first round. The 2026-11-26 runs were pushed through the Kaggle API by a one-off script that is not in this repository (same notebook, settings cell replaced), two at a time under separate notebook names, not through the admin Train page.

### One-time setup

1. Create a Kaggle API token in your account settings (a `KGAT_...` token).
2. Put it in `apps/admin/.env.local` (ignored by Git):

```text
KAGGLE_USERNAME="your_username"
KAGGLE_KEY="KGAT_..."
```

3. The notebook name on Kaggle comes from `KAGGLE_BASELINE_SLUG` (default `<username>/snappick-baseline`). The title must turn into the slug's name; otherwise Kaggle creates a different notebook.
4. Restart `npm run dev` after editing `.env.local`.

The variable is `KAGGLE_BASELINE_SLUG` (optional; the default is `<username>/snappick-baseline`). Older notes called it `KAGGLE_KERNEL_SLUG`, which no code reads. `apps/admin/.env.example` was corrected on 2026-11-25.

The public datasets must exist as private Kaggle datasets under your account (`snappick-garbage-subset`, `snappick-real-world-waste`, `snappick-household-waste`, `snappick-mrs-waste`, `snappick-bower-waste`); Malaysian Trash is downloaded from Hugging Face at a pinned revision. See [DATASETS.md](./DATASETS.md).

### How a run works

1. The admin app (on the computer that holds the repository, because the lab reads and writes `ml/`) writes the settings cell, pushes the notebook with `kernels/push`, with GPU and internet on. Kaggle picks "GPU T4 x2".
2. The admin app polls `kernels/status` and, when finished, lists and downloads the output files (`ListKernelSessionOutput`) into `ml/baseline/experiments/` and `ml/data/models/<run>/`.
3. The admin app runs one retrain at a time and refuses a second one while it is going (Kaggle itself allowed two GPU sessions at once under different notebook names). Results are downloaded when the admin Train page or the run watcher is open; a failed download is retried.
4. The notebook needs no Supabase secrets. Datasets made locally are handed over as a 24-hour signed link; the service-role key never goes to Kaggle.

Training time: 1.4 to 1.8 hours per run for the current study runs.

### Problems that happened

| Problem | What happened and what to do |
|---|---|
| Run stuck "queued" | The main notebook sat queued for about 1 hour 50 minutes while a small probe notebook proved the GPU quota worked. The run was marked cancelled in the admin app's own record, but that does not stop Kaggle's session. Cancel the stuck version in Kaggle's Version History, then start again. Moving the work to Colab was the workaround. |
| Cannot cancel through the API | `kernels` cancel returns 403 for the token used. Cancel a running or queued version in Kaggle: notebook, Version History, menu, Cancel. |
| "title already in use" | A different notebook already has that title. Use a title that matches the slug. |
| "Kaggle is not configured" | `KAGGLE_USERNAME` or `KAGGLE_KEY` is missing in `apps/admin/.env.local`. |
| No result in Compare | Open the notebook's log on Kaggle and read the last error. |
| Setting a faster GPU | Asking for a P100 through `machineShape` was ignored by both push endpoints, so the admin does not offer it. |

## B. Google Colab, run by hand

Used for the YOLO11 runs of the first round (before the wrapper label fix), because the Kaggle queue stalled. None of the current result files come from Colab. The admin app does not drive Colab: you start it yourself and bring the results back by hand.

### One-time setup

1. Open a new Colab notebook and choose a **T4 GPU** runtime.
2. In Colab's Secrets panel, add `KAGGLE_USERNAME` and `KAGGLE_KEY`, and allow notebook access.
3. Prepare one self-contained Python script per model, named `<run>.py`, built from the notebook with the settings cell replaced by the same values the admin writes. In the study the scripts were generated by a scratch script that is **not in this repository**. That makes the Colab route hard to repeat exactly; if Colab is used again, commit a generator script first. (Unverified: reproducibility from the repository alone.)
4. Upload the scripts as a private Kaggle dataset (`adyhafetz/snappick-colab-run` in the study).

### The run cell

The one Colab cell that runs everything:

```python
import os, sys, subprocess
from google.colab import userdata
os.environ['KAGGLE_USERNAME'] = userdata.get('KAGGLE_USERNAME')
os.environ['KAGGLE_KEY'] = userdata.get('KAGGLE_KEY')
os.environ['KAGGLE_API_TOKEN'] = os.environ['KAGGLE_KEY']
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'kagglehub'], check=True)
import kagglehub
d = kagglehub.dataset_download('adyhafetz/snappick-colab-run')
for n in ['yolo11n-100ep-1', 'yolo11s-100ep-1']:
    exec(compile(open(f'{d}/{n}.py').read(), n, 'exec'), {'__name__': '__main__'})
```

Each script, when training finishes, zips `/content/out/<run>` and uploads it as a new version of the private Kaggle dataset `adyhafetz/snappick-colab-results` with `kagglehub.dataset_upload`. If the upload fails it prints a message to download the zip from Colab's Files panel instead.

### Collecting the results

The results dataset gets one version per run (in the study, version 2 held the Nano run and version 3 the Small run). Download a version with the Kaggle API (`GET /api/v1/datasets/download/<user>/snappick-colab-results?datasetVersionNumber=<n>`, `Authorization: Bearer <KGAT token>`), then:

1. copy `<run>.json` into `ml/baseline/experiments/`;
2. copy the `.tflite`, `_best.pt`, `_test_set.txt` and `label_check.csv` into `ml/data/models/<run>/`.

The Compare page then lists the run. Before comparing, check that the new file's `test_set_fingerprint`, `seed` and settings match the other runs ([TRAINING_RECIPE.md](./TRAINING_RECIPE.md)).

### Colab troubleshooting

| Problem | Cause and fix |
|---|---|
| Secret not found | Add the secret in Colab and switch "Notebook access" on. |
| Dataset download fails | The private dataset name or the token is wrong; the token must belong to the account that owns the datasets. |
| Results upload fails | Download the zip printed by the script from the Files panel. |
| Session disconnects | Colab sessions end after idle time or a long run; a finished run's results are already uploaded, an interrupted run must restart. Keep the browser tab open. |
| No GPU available | The free tier sometimes refused a GPU ("usage limits" or "No backend with GPU available"). Do not accept a CPU runtime; try again later or use Kaggle. Colab's rules do not allow using extra accounts to get round limits. |

## Which to use

| | Kaggle (admin-driven) | Colab (manual) |
|---|---|---|
| Starts from | Admin Train page | A Colab notebook cell |
| Queue handling | Automatic while the admin app is open | You run the next one |
| Results | Downloaded into the repo by the admin app | Download from a Kaggle dataset by hand |
| Risk seen | Queue stalls, no cancel API | Scripts built outside the repo |

Start retraining runs from the admin app: [admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md).
