import { describe, expect, it } from 'vitest';
import { CONSENT_VERSION, hasImageStorageChoice, hasImageStorageConsent, hasRequiredConsents } from './consent';
import type { Profile } from '@/providers/AuthProvider';

const profile = (over: Partial<Profile>) => over as Profile;

describe('consents', () => {
  it('remembers a choice to keep photos on the phone', () => {
    const declined = profile({ image_storage_consent: false, image_storage_consent_version: CONSENT_VERSION });
    expect(hasImageStorageChoice(declined)).toBe(true);
    expect(hasImageStorageConsent(declined)).toBe(false);
  });
  it('asks someone who never answered', () => {
    expect(hasImageStorageChoice(profile({ image_storage_consent: false, image_storage_consent_version: null }))).toBe(false);
    expect(hasImageStorageChoice(null)).toBe(false);
  });
  it('needs only the safety declaration to open the app', () => {
    expect(hasRequiredConsents(profile({ community_pickup_safety_acknowledged: true, community_pickup_safety_acknowledged_version: CONSENT_VERSION }))).toBe(true);
    expect(hasRequiredConsents(null)).toBe(false);
  });
});
