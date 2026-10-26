import { render, screen, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { UserMenu } from './UserMenu';
import { useAppStore } from '@/store/useAppStore';
import type { User } from '@/lib/types';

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

// Test user data
const mockUser: User = {
  id: 'user-123',
  channelId: 'UC123456789',
  channelName: 'Test Channel',
  profilePicture: 'https://example.com/profile.jpg',
};

const initialStore = useAppStore.getState();
const originalLogout = initialStore.logout;
const originalReset = initialStore.reset;

describe('UserMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocation.href = '';
    // Restore store functions if previously overridden
    useAppStore.setState({ logout: originalLogout, reset: originalReset });
    // Reset store state
    useAppStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useAppStore.setState({ logout: originalLogout, reset: originalReset });
    useAppStore.getState().reset();
  });

  describe('rendering', () => {
    it('renders nothing when user is not authenticated', () => {
      const { container } = render(<UserMenu />);
      expect(container.firstChild).toBeNull();
    });

    it('renders user profile picture when authenticated', () => {
      useAppStore.getState().setUser(mockUser);

      render(<UserMenu />);

      const profileImg = screen.getByAltText(
        `${mockUser.channelName}'s profile picture`,
      );
      expect(profileImg).toBeInTheDocument();
      expect(profileImg).toHaveAttribute('src', mockUser.profilePicture);
    });

    it('renders channel name when authenticated', () => {
      useAppStore.getState().setUser(mockUser);

      render(<UserMenu />);

      expect(screen.getByText(mockUser.channelName)).toBeInTheDocument();
    });

    it('renders trigger button with correct aria-label', () => {
      useAppStore.getState().setUser(mockUser);

      render(<UserMenu />);

      const button = screen.getByRole('button', {
        name: `User menu for ${mockUser.channelName}`,
      });
      expect(button).toBeInTheDocument();
    });

    it('applies custom className and relative base class', () => {
      useAppStore.getState().setUser(mockUser);

      render(<UserMenu className="custom-class" />);

      const container = screen.getByRole('button').parentElement;
      expect(container).toHaveClass('relative', 'custom-class');
    });

    it('renders trigger button with aria-haspopup attribute', () => {
      useAppStore.getState().setUser(mockUser);

      render(<UserMenu />);

      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-haspopup', 'menu');
    });

    it('shows fallback initial when profile picture fails to load', async () => {
      useAppStore.getState().setUser(mockUser);

      render(<UserMenu />);

      // Initially the image should be shown
      const profileImg = screen.getByAltText(
        `${mockUser.channelName}'s profile picture`,
      );
      expect(profileImg).toBeInTheDocument();

      // Simulate image error
      await act(async () => {
        profileImg.dispatchEvent(new Event('error'));
      });

      // After error, fallback should be shown
      await waitFor(() => {
        expect(screen.getByText('T')).toBeInTheDocument();
      });
    });
  });

  describe('dropdown menu interactions', () => {
    it('opens dropdown menu when trigger is clicked with expected menuitem classes and no error alert', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();

      render(<UserMenu />);

      const trigger = screen.getByRole('button', {
        name: `User menu for ${mockUser.channelName}`,
      });
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      expect(screen.getByText('YouTube Channel')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      const disconnectItem = screen.getByRole('menuitem', {
        name: /disconnect account/i,
      });
      expect(disconnectItem).toBeInTheDocument();
      expect(disconnectItem).toHaveClass(
        'cursor-pointer',
        'text-destructive',
        'focus:text-destructive',
        'focus:bg-destructive/10',
      );
      expect(disconnectItem).not.toHaveClass(
        'opacity-50',
        'cursor-not-allowed',
      );
    });

    it('displays channel name in dropdown label', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();

      render(<UserMenu />);

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      const menu = screen.getByRole('menu');
      expect(within(menu).getByText(mockUser.channelName)).toBeInTheDocument();
    });

    it('closes dropdown when pressing Escape', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();

      render(<UserMenu />);

      // Open dropdown
      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      // Press Escape
      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      });
    });
  });

  describe('disconnect functionality', () => {
    it('calls disconnect API when Disconnect Account is clicked', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          message: 'Account disconnected successfully',
        }),
      });

      render(<UserMenu />);

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      const disconnectItem = screen.getByRole('menuitem', {
        name: /disconnect account/i,
      });
      await user.click(disconnectItem);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/disconnect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      });
    });

    it('shows Disconnecting... spinner and disabled classes while disconnecting, then resets', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      let resolveDisconnect: (val: unknown) => void;
      mockFetch.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveDisconnect = resolve;
        }),
      );

      render(<UserMenu />);
      await user.click(screen.getByRole('button'));

      const disconnectItem = await screen.findByRole('menuitem', {
        name: /disconnect account/i,
      });
      // Prevent Radix DropdownMenuItem from auto-closing menu on itemSelect so we can inspect in-flight state
      disconnectItem.addEventListener('menu.itemSelect', (e) =>
        e.preventDefault(),
      );
      await user.click(disconnectItem);

      await waitFor(() => {
        expect(screen.getByText('Disconnecting...')).toBeInTheDocument();
      });

      const activeItem = screen.getByRole('menuitem');
      expect(activeItem).toHaveClass('opacity-50', 'cursor-not-allowed');
      const svg = activeItem.querySelector('svg');
      expect(svg).toHaveClass('animate-spin', 'h-4', 'w-4');

      // Resolve with error so user remains authenticated and menu stays mounted
      await act(async () => {
        resolveDisconnect!({
          ok: false,
          status: 500,
          json: async () => ({ message: 'Temporary error' }),
        });
      });

      await waitFor(() => {
        expect(screen.getByText('Disconnect Account')).toBeInTheDocument();
      });
      expect(screen.getByRole('menuitem')).not.toHaveClass(
        'opacity-50',
        'cursor-not-allowed',
      );
    });

    it('redirects to landing page, calls both logout and reset, and closes menu after successful disconnect', async () => {
      useAppStore.getState().setUser(mockUser);
      useAppStore.getState().setSelectedTier('quality');
      const origLogout = useAppStore.getState().logout;
      const origReset = useAppStore.getState().reset;
      const logoutSpy = vi.fn(origLogout);
      const resetSpy = vi.fn(origReset);
      useAppStore.setState({ logout: logoutSpy, reset: resetSpy });

      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          message: 'Account disconnected successfully',
        }),
      });

      render(<UserMenu />);

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole('menuitem', { name: /disconnect account/i }),
      );

      await waitFor(() => {
        expect(mockLocation.href).toBe('/');
      });

      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(resetSpy).toHaveBeenCalledTimes(1);
      expect(useAppStore.getState().user).toBeNull();
      expect(useAppStore.getState().isAuthenticated).toBe(false);
      expect(useAppStore.getState().selectedTier).toBe('fast');
    });

    it('explicitly closes dropdown (setIsOpen(false)) on successful disconnect even if store user remains', async () => {
      useAppStore.getState().setUser(mockUser);
      // No-op logout/reset so component stays mounted and we can observe isOpen becoming false
      useAppStore.setState({ logout: vi.fn(), reset: vi.fn() });

      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

      render(<UserMenu />);
      await user.click(screen.getByRole('button'));

      const disconnectItem = await screen.findByRole('menuitem', {
        name: /disconnect account/i,
      });
      disconnectItem.addEventListener('menu.itemSelect', (e) =>
        e.preventDefault(),
      );
      await user.click(disconnectItem);

      await waitFor(() => {
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      });
    });

    it('calls onDisconnectStart and onDisconnectSuccess callbacks and respects updated callbacks on rerender', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectStart1 = vi.fn();
      const onDisconnectStart2 = vi.fn();
      const onDisconnectSuccess1 = vi.fn();
      const onDisconnectSuccess2 = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

      const { rerender } = render(
        <UserMenu
          onDisconnectStart={onDisconnectStart1}
          onDisconnectSuccess={onDisconnectSuccess1}
        />,
      );

      rerender(
        <UserMenu
          onDisconnectStart={onDisconnectStart2}
          onDisconnectSuccess={onDisconnectSuccess2}
        />,
      );

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole('menuitem', { name: /disconnect account/i }),
      );

      await waitFor(() => {
        expect(onDisconnectSuccess2).toHaveBeenCalledTimes(1);
      });
      expect(onDisconnectStart2).toHaveBeenCalledTimes(1);
      expect(onDisconnectStart1).not.toHaveBeenCalled();
      expect(onDisconnectSuccess1).not.toHaveBeenCalled();
    });

    it('renders error alert in menu and calls onDisconnectError on API failure, then clears error on retry', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectError = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server error' }),
      });

      render(<UserMenu onDisconnectError={onDisconnectError} />);

      await user.click(screen.getByRole('button'));
      const disconnectItem = await screen.findByRole('menuitem', {
        name: /disconnect account/i,
      });
      disconnectItem.addEventListener('menu.itemSelect', (e) =>
        e.preventDefault(),
      );
      await user.click(disconnectItem);

      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalledWith('Server error');
        expect(screen.getByRole('alert')).toHaveTextContent('Server error');
      });

      // Retry with pending promise to verify setError(null) clears the alert immediately
      let resolveSecond: (val: unknown) => void;
      mockFetch.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveSecond = resolve;
        }),
      );

      const retryItem = screen.getByRole('menuitem', {
        name: /disconnect account/i,
      });
      retryItem.addEventListener('menu.itemSelect', (e) => e.preventDefault());
      await user.click(retryItem);

      await waitFor(() => {
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });

      await act(async () => {
        resolveSecond!({
          ok: true,
          json: async () => ({ success: true }),
        });
      });
    });

    it('uses fallback error message when API error response has no message field', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectError = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({}),
      });

      render(<UserMenu onDisconnectError={onDisconnectError} />);
      await user.click(screen.getByRole('button'));
      const disconnectItem = await screen.findByRole('menuitem', {
        name: /disconnect account/i,
      });
      disconnectItem.addEventListener('menu.itemSelect', (e) =>
        e.preventDefault(),
      );
      await user.click(disconnectItem);

      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalledWith(
          'Failed to disconnect account',
        );
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Failed to disconnect account',
        );
      });
    });

    it('calls onDisconnectError callback on network failure', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectError = vi.fn();
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      render(<UserMenu onDisconnectError={onDisconnectError} />);

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole('menuitem', { name: /disconnect account/i }),
      );

      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalledWith('Network error');
      });
    });

    it('uses fallback error message when fetch rejects with non-Error value', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectError = vi.fn();
      mockFetch.mockRejectedValueOnce('string error');

      render(<UserMenu onDisconnectError={onDisconnectError} />);
      await user.click(screen.getByRole('button'));
      const disconnectItem = await screen.findByRole('menuitem', {
        name: /disconnect account/i,
      });
      disconnectItem.addEventListener('menu.itemSelect', (e) =>
        e.preventDefault(),
      );
      await user.click(disconnectItem);

      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalledWith(
          'Unable to disconnect. Please try again.',
        );
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Unable to disconnect. Please try again.',
        );
      });
    });

    it('does not redirect or clear user state on disconnect failure', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectError = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Failed to disconnect' }),
      });

      render(<UserMenu onDisconnectError={onDisconnectError} />);

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole('menuitem', { name: /disconnect account/i }),
      );

      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalled();
      });

      expect(mockLocation.href).toBe('');
      expect(useAppStore.getState().user).toEqual(mockUser);
    });
  });

  describe('store integration', () => {
    it('logout action clears user state', () => {
      useAppStore.getState().setUser(mockUser);
      expect(useAppStore.getState().user).toEqual(mockUser);
      expect(useAppStore.getState().isAuthenticated).toBe(true);

      useAppStore.getState().logout();

      expect(useAppStore.getState().user).toBeNull();
      expect(useAppStore.getState().isAuthenticated).toBe(false);
    });

    it('reset action clears all state', () => {
      useAppStore.getState().setUser(mockUser);
      useAppStore.getState().setSelectedTier('quality');

      useAppStore.getState().reset();

      expect(useAppStore.getState().user).toBeNull();
      expect(useAppStore.getState().selectedTier).toBe('fast');
    });

    it('component re-renders when user is set', async () => {
      const { rerender } = render(<UserMenu />);

      expect(screen.queryByRole('button')).toBeNull();

      act(() => {
        useAppStore.getState().setUser(mockUser);
      });

      rerender(<UserMenu />);

      await waitFor(() => {
        expect(screen.getByRole('button')).toBeInTheDocument();
      });
    });

    it('component disappears when user is logged out', async () => {
      useAppStore.getState().setUser(mockUser);

      const { rerender } = render(<UserMenu />);

      expect(screen.getByRole('button')).toBeInTheDocument();

      act(() => {
        useAppStore.getState().logout();
      });

      rerender(<UserMenu />);

      await waitFor(() => {
        expect(screen.queryByRole('button')).toBeNull();
      });
    });
  });
});
