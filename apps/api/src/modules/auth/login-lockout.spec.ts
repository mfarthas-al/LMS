import { AuthService } from './auth.service';
import { colomboDate } from '../payments/manual/manual-payment.service';

function setup(counts: [string | null, string | null]) {
  const redis = {
    mget: jest.fn(async () => counts),
    ttl: jest.fn(async () => 600),
    del: jest.fn(),
    multi: jest.fn(() => {
      const chain: Record<string, jest.Mock> = {};
      chain.incr = jest.fn(() => chain);
      chain.expire = jest.fn(() => chain);
      chain.exec = jest.fn(async () => []);
      return chain;
    }),
  };
  const users = { findByEmail: jest.fn(async () => undefined) };
  const passwords = { verify: jest.fn(async () => false) };
  const audit = { log: jest.fn(async () => undefined) };
  const service = new AuthService({} as never, users as never, passwords as never, {} as never, audit as never, redis as never);
  return { service, redis };
}
const meta = { ip: '203.0.113.9', userAgent: 'test' };
const login = (s: AuthService) => s.login({ email: 'kid@example.com', password: 'wrong123' } as never, meta as never);

describe('login lockout', () => {
  it('locks one address after 5 wrong passwords for that account', async () => {
    const { service, redis } = setup(['5', '5']);
    await expect(login(service)).rejects.toMatchObject({ response: { code: 'TOO_MANY_ATTEMPTS' } });
    expect(redis.mget).toHaveBeenCalledWith('login:fail:kid@example.com:203.0.113.9', 'login:fail:kid@example.com');
  });

  it('does not lock the student out because of failures from other addresses', async () => {
    const { service } = setup([null, '20']);
    await expect(login(service)).rejects.toMatchObject({ response: { code: 'INVALID_CREDENTIALS' } });
  });

  it('still locks the account once failures from all addresses pass the backstop', async () => {
    const { service } = setup([null, '50']);
    await expect(login(service)).rejects.toMatchObject({ response: { code: 'TOO_MANY_ATTEMPTS' } });
  });
});

describe('slip date', () => {
  it('stores the chosen day as midnight in Sri Lanka', () => {
    expect(colomboDate('2026-12-15').toISOString()).toBe('2026-12-14T18:30:00.000Z');
  });
});
