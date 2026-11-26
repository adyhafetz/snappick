export const CHECKLIST_REASONS = ['contaminated', 'missing', 'unsafe', 'access_issue', 'other'] as const;
export type ChecklistReason = typeof CHECKLIST_REASONS[number];
export const CONDITIONS = ['clean_dry', 'contaminated_wet', 'broken_unsafe', 'unknown'] as const;
export type ChecklistCondition = typeof CONDITIONS[number];

export type ChecklistRow = {
  id: string;
  appClass?: string;
  requesterQuantity: number;
  collectedQuantity: number;
  condition: ChecklistCondition;
  reason?: ChecklistReason;
};
