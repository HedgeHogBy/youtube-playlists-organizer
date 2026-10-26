import { describe, it, expect, vi, beforeEach } from 'vitest';
import { auth } from './next-auth';

const mockGetCookie = vi.fn();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (...args: unknown[]) => mockGetCookie(...args),
  })),
}));

describe('next-auth session helper', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when SessionToken cookie is not present', async () => {
    mockGetCookie.mockReturnValueOnce(undefined);

    const session = await auth();

    expect(mockGetCookie).toHaveBeenCalledWith('SessionToken');
    expect(session).toBeNull();
  });

  it('returns null when SessionToken cookie value is empty', async () => {
    mockGetCookie.mockReturnValueOnce({ name: 'SessionToken', value: '' });

    const session = await auth();

    expect(mockGetCookie).toHaveBeenCalledWith('SessionToken');
    expect(session).toBeNull();
  });

  it('returns authenticated user session when SessionToken cookie has a non-empty value', async () => {
    mockGetCookie.mockReturnValueOnce({
      name: 'SessionToken',
      value: 'valid-session-token-123',
    });

    const session = await auth();

    expect(mockGetCookie).toHaveBeenCalledWith('SessionToken');
    expect(session).toEqual({
      user: {
        id: 'authenticated',
      },
    });
  });
});
