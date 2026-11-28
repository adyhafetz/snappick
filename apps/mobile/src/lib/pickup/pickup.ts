import { evaluateEligibility, type RuleSet } from '../detector/rules';
import type { Condition, Eligibility } from '../detector/types';
import { tr } from '../i18n';

export type PickupItemDraft = {
  id: string;
  className: string;
  source: 'detector' | 'user_added';
  condition: Condition;
  quantity: number;
};

export type EvaluatedPickupItem = PickupItemDraft & {
  eligibility: Eligibility;
  reason: string;
};

export type PickupForm = {
  unitNumber: string;
  street: string;
  landmark: string;
  accessInstructions: string;
  pickupNote: string;
};

export function isValidCoordinate(latitude: number, longitude: number): boolean {
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    && latitude >= -90 && latitude <= 90
    && longitude >= -180 && longitude <= 180;
}

export function evaluatePickupItems(items: PickupItemDraft[], ruleSet: RuleSet): EvaluatedPickupItem[] {
  return items.map((item) => ({ ...item, ...evaluateEligibility(item.className, item.condition, ruleSet) }));
}

export function validatePickupForm(form: PickupForm): string | null {
  if (!form.unitNumber.trim()) return tr('Enter your house or unit number.');
  if (!form.street.trim()) return tr('Enter your street.');
  return null;
}
