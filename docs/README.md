# SnapPick documentation

SnapPick compared four detectors on identical settings (YOLO11 Nano, YOLO11 Small, YOLO26 Nano, YOLO26 Small) and chose **YOLO26 Small**, which is now the bundled model. Each document below covers one topic. Start with the overview, then follow your area.

## Start here
| Document | What it covers |
|---|---|
| [overview/PROJECT_OVERVIEW.md](./overview/PROJECT_OVERVIEW.md) | What SnapPick is, who uses it, scope |
| [overview/GLOSSARY.md](./overview/GLOSSARY.md) | Terms used across the docs |

## Architecture
| Document | What it covers |
|---|---|
| [architecture/SYSTEM_OVERVIEW.md](./architecture/SYSTEM_OVERVIEW.md) | Components and how they connect |
| [architecture/DATA_FLOWS.md](./architecture/DATA_FLOWS.md) | Scan, photo sharing, pickup and model update flows |
| [architecture/DATABASE.md](./architecture/DATABASE.md) | Tables, access rules, functions, buckets |
| [architecture/BACKEND_AND_SECURITY.md](./architecture/BACKEND_AND_SECURITY.md) | Edge functions, secrets, rate limits |
| [architecture/PRIVACY.md](./architecture/PRIVACY.md) | Privacy rules and what leaves the phone |

## Mobile app
| Document | What it covers |
|---|---|
| [mobile/APP_OVERVIEW.md](./mobile/APP_OVERVIEW.md) | Screens, navigation, accounts, consents |
| [mobile/SCANNER_AND_DETECTOR.md](./mobile/SCANNER_AND_DETECTOR.md) | On-device detection, model manifest, updates, fallback |
| [mobile/GUIDANCE_AND_SNAPBOT.md](./mobile/GUIDANCE_AND_SNAPBOT.md) | Recycling guidance and the SnapBot chat |
| [mobile/PICKUP_MARKETPLACE.md](./mobile/PICKUP_MARKETPLACE.md) | Pickup requests, claims, proofs, ratings, disputes |
| [mobile/OFFLINE_AND_SYNC.md](./mobile/OFFLINE_AND_SYNC.md) | Offline saving and upload retries |

## Machine learning
| Document | What it covers |
|---|---|
| [ml/MODEL_SELECTION_STUDY.md](./ml/MODEL_SELECTION_STUDY.md) | The four-model comparison, protocol, results and decision |
| [ml/DATASETS.md](./ml/DATASETS.md) | Sources, labels, splits |
| [ml/DATA_CLEANING_AND_REVIEW.md](./ml/DATA_CLEANING_AND_REVIEW.md) | Duplicate removal, relabelling, review |
| [ml/TRAINING_RECIPE.md](./ml/TRAINING_RECIPE.md) | The fixed training settings |
| [ml/RUNNING_TRAINING.md](./ml/RUNNING_TRAINING.md) | Running on Kaggle and Colab |
| [ml/EXPORT_AND_DEPLOYMENT.md](./ml/EXPORT_AND_DEPLOYMENT.md) | TFLite export, manifest, bundling, phone benchmark |
| [ml/EXPERIMENT_LOG.md](./ml/EXPERIMENT_LOG.md) | Dated record of runs |
| [ml/OTHER_MODELS_CONSIDERED.md](./ml/OTHER_MODELS_CONSIDERED.md) | Models looked at and why they were or were not run |

## Admin dashboard and website
| Document | What it covers |
|---|---|
| [admin/ADMIN_OVERVIEW.md](./admin/ADMIN_OVERVIEW.md) | Sign-in, roles, pages |
| [admin/DETECTOR_WORKFLOW.md](./admin/DETECTOR_WORKFLOW.md) | The six-step retraining flow, including recipes |
| [admin/OPERATIONS.md](./admin/OPERATIONS.md) | Disputes, model rollout and rollback |
| [web/WEBSITE_AND_DASHBOARD.md](./web/WEBSITE_AND_DASHBOARD.md) | Public website and dashboard |
| [web/MARKETING_VIDEO_PLAN.md](./web/MARKETING_VIDEO_PLAN.md) | Script, frame plan and tools for the website videos |
| [web/VIDEO_STYLE_REFERENCE.md](./web/VIDEO_STYLE_REFERENCE.md) | Shot-by-shot analysis of the model video: look, pacing and motion to follow |

## Developers
| Document | What it covers |
|---|---|
| [dev/SETUP_AND_ENVIRONMENT.md](./dev/SETUP_AND_ENVIRONMENT.md) | Installs, versions, test phone |
| [dev/TESTING.md](./dev/TESTING.md) | Test commands and remote checks |
| [dev/RELEASE_CHECKLIST.md](./dev/RELEASE_CHECKLIST.md) | Build, bundle the model, verify |
| [../deploy/README.md](../deploy/README.md) | Running the website and admin on a server |
| [dev/DECISIONS.md](./dev/DECISIONS.md) | Dated decision log |

Also: [BRAND_IDENTITY.md](./BRAND_IDENTITY.md) (colours, type, tone), [../PRODUCT.md](../PRODUCT.md), [../AGENTS.md](../AGENTS.md), and the project status table in [../README.md](../README.md#status).
