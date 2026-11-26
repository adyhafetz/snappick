/**
 * Which user/admin label edits change what a detection is trained as, used by the sync into the SnapPick pool
 * (lib/lab/server/community.ts).
 *
 * - `remove`       -> the detection is dropped from training.
 * - `change_label` -> the corrected class replaces the model's label.
 * - everything else (`confirm`, `condition_change`, `discarded`) does not change the label.
 *   A `discarded` row is an edit the admin rejected, so its proposed class must be ignored.
 *
 * An edit applies to the detection it names. An edit that names none is ignored: matching it by label would change
 * every box with that label.
 */
export interface LabelFeedbackRow {
  detection_id?: string | null;
  original_model_label: string | null;
  corrected_app_class: string | null;
  feedback_type: string;
}

export interface DetectionRow {
  id?: string;
  model_label: string;
  app_class: string | null;
}

export function resolveTrainingClass(
  det: DetectionRow,
  feedback: LabelFeedbackRow[]
): { skip: true } | { skip: false; className: string } {
  const relevant = feedback.filter(
    (f) => f.feedback_type === 'remove' || f.feedback_type === 'change_label'
  );
  const match = relevant.find((f) => f.detection_id && f.detection_id === det.id);

  if (match?.feedback_type === 'remove') return { skip: true };
  const className = (
    (match?.feedback_type === 'change_label' ? match.corrected_app_class : null) ||
    det.app_class ||
    det.model_label
  ).toLowerCase();
  return { skip: false, className };
}
