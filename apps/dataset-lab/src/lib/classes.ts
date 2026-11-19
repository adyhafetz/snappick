/** The labels of the next built-in model, in its fixed order (docs/SIX_CLASS_PLAN.md). The app still ships 7 labels until it replaces v0. */
export const CLASSES = ['plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'] as const;
export type WasteClass = (typeof CLASSES)[number];

export function isWasteClass(value: unknown): value is WasteClass {
  return typeof value === 'string' && (CLASSES as readonly string[]).includes(value);
}
