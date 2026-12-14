import { HasAccessGuard } from './hasAccess.guard';

const ctx = (permissions: string[]) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers: { permissions } }) }) }) as any;

describe('HasAccessGuard', () => {
  it('allows when the permission is present', () => {
    expect(new HasAccessGuard('people.create').canActivate(ctx(['people.create']))).toBe(true);
  });

  it('rejects with 403 when missing', () => {
    expect(() => new HasAccessGuard('people.create').canActivate(ctx(['people.view']))).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });
});
