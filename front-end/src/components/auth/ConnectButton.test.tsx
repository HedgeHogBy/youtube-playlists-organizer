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
    it('renders with default text and expected styling classes', () => {
      render(<ConnectButton />);
      const button = screen.getByRole('button', {
        name: /connect with youtube/i,
      });
      expect(button).toBeInTheDocument();
      expect(button).toHaveClass(
        'bg-red-600',
        'hover:bg-red-700',
        'text-white',
        'transition-all',
        'duration-200',
      );
      expect(button).not.toHaveClass('cursor-not-allowed');
      expect(button.parentElement).toHaveClass(
        'flex',
        'flex-col',
        'items-center',
        'gap-2',
      );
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

    it('shows loading state with cursor-not-allowed and animate-spin during OAuth initiation', async () => {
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

      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(button).toHaveClass('cursor-not-allowed');
      const spinnerSvg = button.querySelector('svg');
      expect(spinnerSvg).toHaveClass('animate-spin', 'h-4', 'w-4');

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

    it('uses updated callbacks after rerender', async () => {
      const onConnectStart1 = vi.fn();
      const onConnectStart2 = vi.fn();
      const onConnectSuccess1 = vi.fn();
      const onConnectSuccess2 = vi.fn();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ authUrl: 'https://example.com', state: 'test' }),
      });

      const { rerender } = render(
        <ConnectButton
          onConnectStart={onConnectStart1}
          onConnectSuccess={onConnectSuccess1}
        />,
      );

      rerender(
        <ConnectButton
          onConnectStart={onConnectStart2}
          onConnectSuccess={onConnectSuccess2}
        />,
      );

      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(onConnectSuccess2).toHaveBeenCalledTimes(1);
      });
      expect(onConnectStart2).toHaveBeenCalledTimes(1);
      expect(onConnectStart1).not.toHaveBeenCalled();
      expect(onConnectSuccess1).not.toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('displays error message and expected alert classes on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'OAuth client ID is not configured' }),
      });

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        const alert = screen.getByRole('alert');
        expect(alert).toBeInTheDocument();
        expect(alert).toHaveClass(
          'flex',
          'flex-col',
          'items-center',
          'gap-2',
          'p-3',
          'rounded-md',
          'bg-destructive/10',
          'text-destructive',
          'text-sm',
          'max-w-sm',
          'text-center',
        );
        expect(
          screen.getByText(/oauth client id is not configured/i),
        ).toBeInTheDocument();
      });
    });

    it('uses fallback message when API error response has no message field', async () => {
      const onConnectError = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({}),
      });

      render(<ConnectButton onConnectError={onConnectError} />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(
          screen.getByText('Failed to initiate connection'),
        ).toBeInTheDocument();
      });
      expect(onConnectError).toHaveBeenCalledWith(
        'Failed to initiate connection',
      );
    });

    it('displays error message on network failure and marks it retryable', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByText(/network error/i)).toBeInTheDocument();
        expect(
          screen.getByRole('button', { name: /try again/i }),
        ).toBeInTheDocument();
      });
    });

    it('uses fallback message when fetch rejects with non-Error value', async () => {
      const onConnectError = vi.fn();
      mockFetch.mockRejectedValueOnce('raw network failure');

      render(<ConnectButton onConnectError={onConnectError} />);
      fireEvent.click(screen.getByRole('button'));

      const expectedMsg =
        'Unable to connect. Please check your internet connection and try again.';
      await waitFor(() => {
        expect(screen.getByText(expectedMsg)).toBeInTheDocument();
      });
      expect(onConnectError).toHaveBeenCalledWith(expectedMsg);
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

    it('shows retry button for status 500 and 429, but hides it for 400 and 499', async () => {
      // Status 429 -> retryable
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ message: 'Rate limited' }),
      });

      const { unmount } = render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /try again/i }),
        ).toBeInTheDocument();
      });
      unmount();

      // Status 400 -> NOT retryable
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Bad request' }),
      });

      const { unmount: unmount2 } = render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByText('Bad request')).toBeInTheDocument();
      });
      expect(
        screen.queryByRole('button', { name: /try again/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /dismiss/i }),
      ).toBeInTheDocument();
      unmount2();

      // Status 499 -> NOT retryable (boundary just below 500)
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 499,
        json: async () => ({ message: 'Client closed' }),
      });

      render(<ConnectButton />);
      fireEvent.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByText('Client closed')).toBeInTheDocument();
      });
      expect(
        screen.queryByRole('button', { name: /try again/i }),
      ).not.toBeInTheDocument();
    });

    it('clears previous error immediately when a new connection attempt starts', async () => {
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

      // Second call stays pending so we can verify setError(null) happened at start of handleConnect
      let resolveSecond: (value: unknown) => void;
      mockFetch.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveSecond = resolve;
        }),
      );

      fireEvent.click(screen.getByRole('button', { name: /try again/i }));

      await waitFor(() => {
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });

      await act(async () => {
        resolveSecond!({
          ok: true,
          json: async () => ({ authUrl: 'https://example.com', state: 'test' }),
        });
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
