import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ConnectButton } from './ConnectButton';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock window.location
const mockLocation = {
  href: '',
};
Object.defineProperty(window, 'location', {
  value: mockLocation,
  writable: true,
});

describe('ConnectButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocation.href = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('rendering', () => {
    it('renders with default text', () => {
      render(<ConnectButton />);
      expect(
        screen.getByRole('button', { name: /connect with youtube/i }),
      ).toBeInTheDocument();
    });

    it('renders with custom button text', () => {
      render(<ConnectButton buttonText="Sign in with YouTube" />);
      expect(
        screen.getByRole('button', { name: /sign in with youtube/i }),
      ).toBeInTheDocument();
    });

    it('renders YouTube icon by default', () => {
      render(<ConnectButton />);
      const button = screen.getByRole('button');
      const svg = button.querySelector('svg');
      expect(svg).toBeInTheDocument();
    });

    it('hides YouTube icon when showIcon is false', () => {
      render(<ConnectButton showIcon={false} />);
      const button = screen.getByRole('button');
      // Should only have text, no SVG icon (except potentially in loading state)
      expect(button.querySelector('svg')).not.toBeInTheDocument();
    });

    it('applies custom className', () => {
      render(<ConnectButton className="custom-class" />);
      const container = screen.getByRole('button').parentElement;
      expect(container).toHaveClass('custom-class');
    });
  });

  describe('OAuth flow initiation', () => {
    it('calls API and redirects on successful OAuth initiation', async () => {
      const mockAuthUrl =
        'https://accounts.google.com/o/oauth2/v2/auth?client_id=test';
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ authUrl: mockAuthUrl, state: 'test-state' }),
      });

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/youtube', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      });

      await waitFor(() => {
        expect(mockLocation.href).toBe(mockAuthUrl);
      });
    });

    it('shows loading state during OAuth initiation', async () => {
      // Create a promise that we can control
      let resolvePromise: (value: unknown) => void;
      const pendingPromise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      mockFetch.mockReturnValueOnce(pendingPromise);

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      // Should show loading state
      await waitFor(() => {
        expect(screen.getByText(/connecting/i)).toBeInTheDocument();
      });

      // Button should be disabled during loading
      expect(screen.getByRole('button')).toBeDisabled();

      // Resolve the promise to clean up
      resolvePromise!({
        ok: true,
        json: async () => ({ authUrl: 'https://example.com', state: 'test' }),
      });

      // Wait for the state update to settle
      await waitFor(() => {
        expect(mockLocation.href).toBe('https://example.com');
      });
    });

    it('calls onConnectStart callback when connection starts', async () => {
      const onConnectStart = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ authUrl: 'https://example.com', state: 'test' }),
      });

      render(<ConnectButton onConnectStart={onConnectStart} />);
      fireEvent.click(screen.getByRole('button'));

      expect(onConnectStart).toHaveBeenCalledTimes(1);

      // Wait for the async OAuth flow to complete
      await waitFor(() => {
        expect(mockLocation.href).toBe('https://example.com');
      });
    });

    it('calls onConnectSuccess callback before redirect', async () => {
      const onConnectSuccess = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ authUrl: 'https://example.com', state: 'test' }),
      });

      render(<ConnectButton onConnectSuccess={onConnectSuccess} />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(onConnectSuccess).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('error handling', () => {
    it('displays error message on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'OAuth client ID is not configured' }),
      });

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(
          screen.getByText(/oauth client id is not configured/i),
        ).toBeInTheDocument();
      });
    });

    it('displays error message on network failure', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/network error/i)).toBeInTheDocument();
      });
    });

    it('calls onConnectError callback on failure', async () => {
      const onConnectError = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<ConnectButton onConnectError={onConnectError} />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(onConnectError).toHaveBeenCalledWith('Server error');
      });
    });

    it('shows retry button for retryable errors', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /try again/i }),
        ).toBeInTheDocument();
      });
    });

    it('allows retry after error', async () => {
      // First call fails
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<ConnectButton />);
      fireEvent.click(
        screen.getByRole('button', { name: /connect with youtube/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      // Second call succeeds
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ authUrl: 'https://example.com', state: 'test' }),
      });

      fireEvent.click(screen.getByRole('button', { name: /try again/i }));

      await waitFor(() => {
        expect(mockLocation.href).toBe('https://example.com');
      });
    });

    it('allows dismissing error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<ConnectButton />);
      fireEvent.click(
        screen.getByRole('button', { name: /connect with youtube/i }),
      );

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));

      await waitFor(() => {
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });
    });

    it('handles missing authUrl in response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ state: 'test' }), // Missing authUrl
      });

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(
          screen.getByText(/no authorization url received/i),
        ).toBeInTheDocument();
      });
    });
  });

  describe('accessibility', () => {
    it('has aria-busy attribute during loading', async () => {
      let resolvePromise: (value: unknown) => void;
      const pendingPromise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      mockFetch.mockReturnValueOnce(pendingPromise);

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
      });

      await act(async () => {
        resolvePromise!({
          ok: true,
          json: async () => ({ authUrl: 'https://example.com', state: 'test' }),
        });
      });
    });

    it('has aria-describedby pointing to error when error exists', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Error' }),
      });

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        const button = screen.getByRole('button', {
          name: /connect with youtube/i,
        });
        expect(button).toHaveAttribute('aria-describedby', 'connect-error');
        expect(screen.getByRole('alert')).toHaveAttribute(
          'id',
          'connect-error',
        );
      });
    });
  });
});
