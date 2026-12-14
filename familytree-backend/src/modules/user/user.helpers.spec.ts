import {
  checkPassword,
  generateOtp,
  hashSecret,
  isValidTimeZone,
  maskPhone,
  normaliseName,
  normalisePhone,
  safeEqual,
} from './user.helpers';

describe('normalisePhone', () => {
  it.each([
    ['9876543210', '+919876543210'],
    ['98765 43210', '+919876543210'],
    ['098765-43210', '+919876543210'],
    ['+91 98765 43210', '+919876543210'],
    ['919876543210', '+919876543210'],
  ])('accepts Indian number %s', (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });

  it.each(['12345', '5876543210', '98765432101', 'abcdefghij', ''])('rejects %s', (input) => {
    expect(normalisePhone(input)).toBeNull();
  });

  it('handles other country codes', () => {
    expect(normalisePhone('2025550123', '+1')).toBe('+12025550123');
    expect(normalisePhone('+447911123456')).toBe('+447911123456');
    expect(normalisePhone('12', '+1')).toBeNull();
  });
});

describe('checkPassword', () => {
  it('requires 8+ chars with a letter and a number', () => {
    expect(checkPassword('short1')).toBe('rules');
    expect(checkPassword('onlyletters')).toBe('rules');
    expect(checkPassword('12345678901')).toBe('rules');
    expect(checkPassword('Good4Family')).toBeNull();
  });

  it('refuses common passwords regardless of case', () => {
    expect(checkPassword('Password123')).toBe('common');
  });
});

describe('secrets', () => {
  it('generates 6-digit codes', () => {
    for (let i = 0; i < 50; i += 1) expect(generateOtp()).toMatch(/^\d{6}$/);
  });

  it('hashes with a key and compares safely', () => {
    const h = hashSecret('123456', 'k');
    expect(h).not.toContain('123456');
    expect(safeEqual(h, hashSecret('123456', 'k'))).toBe(true);
    expect(safeEqual(h, hashSecret('123456', 'other'))).toBe(false);
    expect(safeEqual(h, 'short')).toBe(false);
  });
});

describe('misc', () => {
  it('validates time zones', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('Mars/Base')).toBe(false);
  });

  it('normalises names and masks phones', () => {
    expect(normaliseName('  Arjun   Sharma ')).toBe('Arjun Sharma');
    expect(maskPhone('+919876543210')).toBe('+91 98xxx xx210');
  });
});
