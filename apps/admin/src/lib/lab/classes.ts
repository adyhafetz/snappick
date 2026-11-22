/** The labels of the detector, in the fixed order the model and the app use (docs/SIX_CLASS_PLAN.md). */
export const CLASSES = ['plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'] as const;
export type WasteClass = (typeof CLASSES)[number];

export function isWasteClass(value: unknown): value is WasteClass {
  return typeof value === 'string' && (CLASSES as readonly string[]).includes(value);
}
