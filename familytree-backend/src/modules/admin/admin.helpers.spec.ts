import { checkPassword } from '../user/user.helpers';
import { generateTempPassword } from './admin.helpers';

describe('generateTempPassword', () => {
  it('is 12 easy-to-read characters in three groups, with a letter and a digit', () => {
    for (let i = 0; i < 500; i += 1) {
      const password = generateTempPassword();
      expect(password).toMatch(/^[a-hjkmnp-zA-HJKMNP-Z2-9]{4}-[a-hjkmnp-zA-HJKMNP-Z2-9]{4}-[a-hjkmnp-zA-HJKMNP-Z2-9]{4}$/);
      expect(password).not.toMatch(/[01ilLoIO]/);
      expect(password).toMatch(/[A-Za-z]/);
      expect(password).toMatch(/\d/);
      expect(checkPassword(password)).toBeNull();
    }
  });

  it('is different every time', () => {
    const seen = new Set(Array.from({ length: 200 }, () => generateTempPassword()));
    expect(seen.size).toBe(200);
  });
});
