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

describe('UserMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocation.href = '';
    // Reset store state
    useAppStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('rendering', () => {
    it('renders nothing when user is not authenticated', () => {
      const { container } = render(<UserMenu />);
      expect(container.firstChild).toBeNull();
    });

    it('renders user profile picture when authenticated', () => {
      useAppStore.getState().setUser(mockUser);
      
      render(<UserMenu />);
      
      const profileImg = screen.getByAltText(`${mockUser.channelName}'s profile picture`);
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
        name: `User menu for ${mockUser.channelName}` 
      });
      expect(button).toBeInTheDocument();
    });

    it('applies custom className', () => {
      useAppStore.getState().setUser(mockUser);
      
      render(<UserMenu className="custom-class" />);
      
      const container = screen.getByRole('button').parentElement;
      expect(container).toHaveClass('custom-class');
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
      const profileImg = screen.getByAltText(`${mockUser.channelName}'s profile picture`);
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
    it('opens dropdown menu when trigger is clicked', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      
      render(<UserMenu />);
      
      const trigger = screen.getByRole('button', { 
        name: `User menu for ${mockUser.channelName}` 
      });
      await user.click(trigger);
      
      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });
      
      expect(screen.getByText('YouTube Channel')).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /disconnect account/i })).toBeInTheDocument();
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
        json: async () => ({ success: true, message: 'Account disconnected successfully' }),
      });
      
      render(<UserMenu />);
      
      await user.click(screen.getByRole('button'));
      
      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });
      
      const disconnectItem = screen.getByRole('menuitem', { name: /disconnect account/i });
      await user.click(disconnectItem);
      
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/disconnect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      });
    });

    it('redirects to landing page after successful disconnect', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, message: 'Account disconnected successfully' }),
      });
      
      render(<UserMenu />);
      
      await user.click(screen.getByRole('button'));
      
      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      await waitFor(() => {
        expect(mockLocation.href).toBe('/');
      });
    });

    it('clears user state after successful disconnect', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, message: 'Account disconnected successfully' }),
      });
      
      render(<UserMenu />);
      
      await user.click(screen.getByRole('button'));
      
      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      await waitFor(() => {
        expect(useAppStore.getState().user).toBeNull();
        expect(useAppStore.getState().isAuthenticated).toBe(false);
      });
    });

    it('calls onDisconnectStart callback when disconnect starts', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectStart = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });
      
      render(<UserMenu onDisconnectStart={onDisconnectStart} />);
      
      await user.click(screen.getByRole('button'));
      
      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      expect(onDisconnectStart).toHaveBeenCalledTimes(1);
    });

    it('calls onDisconnectSuccess callback on successful disconnect', async () => {
      useAppStore.getState().setUser(mockUser);
      const user = userEvent.setup();
      const onDisconnectSuccess = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });
      
      render(<UserMenu onDisconnectSuccess={onDisconnectSuccess} />);
      
      await user.click(screen.getByRole('button'));
      
      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      await waitFor(() => {
        expect(onDisconnectSuccess).toHaveBeenCalledTimes(1);
      });
    });

    it('calls onDisconnectError callback on API failure', async () => {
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
      
      await waitFor(() => {
        expect(screen.getByRole('menu')).toBeInTheDocument();
      });
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalledWith('Server error');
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
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalledWith('Network error');
      });
    });

    it('does not redirect on disconnect failure', async () => {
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
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      // Wait for error callback to be called
      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalled();
      });
      
      // Should not redirect
      expect(mockLocation.href).toBe('');
    });

    it('does not clear user state on disconnect failure', async () => {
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
      
      await user.click(screen.getByRole('menuitem', { name: /disconnect account/i }));
      
      // Wait for error callback to be called
      await waitFor(() => {
        expect(onDisconnectError).toHaveBeenCalled();
      });
      
      // User should still be set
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
      useAppStore.getState().setApiKey('test-key');
      
      useAppStore.getState().reset();
      
      expect(useAppStore.getState().user).toBeNull();
      expect(useAppStore.getState().apiKey).toBe('');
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
