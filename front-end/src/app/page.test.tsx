/**
 * Landing page tests
 * Requirements: 1.1
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { YouTubeSession as Session } from '@/lib/next-auth';
import Home from './page';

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
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the landing page with app title', async () => {
    const { auth } = await import('@/lib/next-auth');
    (auth as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const page = await Home();
    render(page);

    expect(screen.getByText('YouTube Playlist Organizer')).toBeInTheDocument();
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
});
