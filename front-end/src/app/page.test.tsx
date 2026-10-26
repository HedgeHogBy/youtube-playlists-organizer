/**
 * Landing page tests
 * Requirements: 1.1, 9.4
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { YouTubeSession as Session } from '@/lib/next-auth';
import Home from './page';
import { LandingClient } from './LandingClient';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));

// Mock next-auth
vi.mock('@/lib/next-auth', () => ({
  auth: vi.fn(),
}));

// Mock ConnectButton component
vi.mock('@/components/auth/ConnectButton', () => ({
  ConnectButton: ({ size }: { size?: string }) => (
    <button data-testid="connect-button" data-size={size}>
      Connect with YouTube
    </button>
  ),
}));

describe('Landing Page', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { useSearchParams } = await import('next/navigation');
    (useSearchParams as ReturnType<typeof vi.fn>).mockReturnValue(
      new URLSearchParams(),
    );
  });

  it('should render the landing page with app title and no session alert by default', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    expect(screen.getByText('YouTube Playlist Organizer')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Dismiss' }),
    ).not.toBeInTheDocument();
  });

  it('should render the tagline', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    expect(
      screen.getByText(
        /Automatically categorize and organize your YouTube videos/i,
      ),
    ).toBeInTheDocument();
  });

  it('should render ConnectButton for unauthenticated users', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    const connectButton = screen.getByTestId('connect-button');
    expect(connectButton).toBeInTheDocument();
    expect(connectButton).toHaveAttribute('data-size', 'lg');
  });

  it('should redirect authenticated users to dashboard', async () => {
    const { auth } = await import('@/lib/next-auth');
    const { redirect } = await import('next/navigation');

    (auth as ReturnType<typeof vi.fn>).mockResolvedValue({
      user: {
        id: 'user123',
        name: 'Test User',
        email: 'test@example.com',
      },
      expires: new Date(Date.now() + 86400000).toISOString(),
    } as Session);

    await Home();

    expect(redirect).toHaveBeenCalledWith('/dashboard');
  });

  it('should render feature cards', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    expect(screen.getByText('AI-Powered Analysis')).toBeInTheDocument();
    expect(screen.getByText('Smart Organization')).toBeInTheDocument();
    expect(screen.getByText('Fast & Efficient')).toBeInTheDocument();
  });

  it('should render how it works section', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    expect(screen.getByText('How It Works')).toBeInTheDocument();
    expect(screen.getByText('Connect')).toBeInTheDocument();
    expect(screen.getByText('Select')).toBeInTheDocument();
    expect(screen.getByText('Analyze')).toBeInTheDocument();
    expect(screen.getByText('Organize')).toBeInTheDocument();
  });

  it('should render Tiered AI Categorization notice', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    expect(screen.getByText('Tiered AI Categorization')).toBeInTheDocument();
    expect(
      screen.getByText(/Choose between Fast and High Quality AI models/i),
    ).toBeInTheDocument();
  });

  it('should render security indicator', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    expect(
      screen.getByText(/Secure OAuth authentication/i),
    ).toBeInTheDocument();
  });

  it('displays warning alert when session_expired=true and dismisses it on click', async () => {
    const user = userEvent.setup();
    const { useSearchParams } = await import('next/navigation');
    const params = new URLSearchParams('session_expired=true');
    const getSpy = vi.spyOn(params, 'get');
    (useSearchParams as ReturnType<typeof vi.fn>).mockReturnValue(params);

    render(<LandingClient />);

    expect(getSpy).toHaveBeenCalledWith('session_expired');
    const msg = screen.getByText(
      'Your session has expired due to inactivity. Please sign in again to continue.',
    );
    expect(msg).toBeInTheDocument();
    const alertBox = msg.closest('div.mb-6');
    expect(alertBox).toHaveClass(
      'bg-amber-50',
      'border-amber-200',
      'text-amber-900',
      'flex',
      'items-start',
      'gap-3',
    );

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(
      screen.queryByText(
        'Your session has expired due to inactivity. Please sign in again to continue.',
      ),
    ).not.toBeInTheDocument();
  });

  it('displays info alert when redirected=true and updates when searchParams change', async () => {
    const { useSearchParams } = await import('next/navigation');
    const initialParams = new URLSearchParams(
      'session_expired=false&redirected=false',
    );
    const initialGetSpy = vi.spyOn(initialParams, 'get');
    (useSearchParams as ReturnType<typeof vi.fn>).mockReturnValue(
      initialParams,
    );

    const { rerender } = render(<LandingClient />);

    expect(initialGetSpy).toHaveBeenCalledWith('session_expired');
    expect(initialGetSpy).toHaveBeenCalledWith('redirected');
    expect(
      screen.queryByRole('button', { name: 'Dismiss' }),
    ).not.toBeInTheDocument();

    const nextParams = new URLSearchParams('redirected=true');
    (useSearchParams as ReturnType<typeof vi.fn>).mockReturnValue(nextParams);

    rerender(<LandingClient />);

    const msg = screen.getByText('Please sign in to access that page.');
    expect(msg).toBeInTheDocument();
    const alertBox = msg.closest('div.mb-6');
    expect(alertBox).toHaveClass(
      'bg-blue-50',
      'border-blue-200',
      'text-blue-900',
      'flex',
      'items-start',
      'gap-3',
    );
  });
});
