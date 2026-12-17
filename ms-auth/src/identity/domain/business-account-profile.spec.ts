import { describe, expect, it } from 'vitest';
import { commercialNameFromSettings, validateCommercialName } from './business-account-profile.js';

describe('business commercial name validation', () => {
  it('accepts null, trims strings and converts blank strings to null', () => {
    expect(validateCommercialName(null)).toBeNull();
    expect(validateCommercialName(' Sureño Quito ')).toBe('Sureño Quito');
    expect(validateCommercialName('   ')).toBeNull();
  });

  it('rejects non-text values and names over 160 characters', () => {
    expect(() => validateCommercialName(12)).toThrow(/debe ser texto/i);
    expect(() => validateCommercialName('x'.repeat(161))).toThrow(/160 caracteres/i);
  });

  it('requires the settings field and validates its value', () => {
    expect(() => commercialNameFromSettings(null)).toThrow(/obligatorio/i);
    expect(() => commercialNameFromSettings({})).toThrow(/obligatorio/i);
    expect(commercialNameFromSettings({ nombre_comercial: '  Bodega  ' })).toBe('Bodega');
  });
});
