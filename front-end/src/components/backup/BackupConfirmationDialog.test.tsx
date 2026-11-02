import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BackupConfirmationDialog } from './BackupConfirmationDialog';

describe('BackupConfirmationDialog', () => {
  it('renders with default props and exact default removal message', () => {
    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByText('Confirm Backup Exists')).toBeInTheDocument();
    expect(
      screen.getByText(/This action cannot be undone/),
    ).toBeInTheDocument();
    expect(screen.getByText(/You are about to remove/).textContent).toBe(
      'You are about to remove videos from source playlist.',
    );
  });

  it('displays playlist name and plural video count with exact spacing', () => {
    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        playlistName="Watch Later"
        videoCount={42}
      />,
    );

    expect(screen.getByText(/You are about to remove/).textContent).toBe(
      'You are about to remove 42 videos from Watch Later.',
    );
  });

  it('handles singular video count with exact spacing', () => {
    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        videoCount={1}
      />,
    );

    expect(screen.getByText(/You are about to remove/).textContent).toBe(
      'You are about to remove 1 video from source playlist.',
    );
  });

  it('calls onConfirm when confirm button is clicked', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    const confirmButton = screen.getByRole('button', {
      name: /Confirm & Remove Videos/,
    });
    await user.click(confirmButton);

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel and onOpenChange when cancel button is clicked', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <BackupConfirmationDialog
        open
        onOpenChange={onOpenChange}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    const cancelButton = screen.getByRole('button', { name: /Cancel/ });
    await user.click(cancelButton);

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('disables buttons when loading', () => {
    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        loading
      />,
    );

    const confirmButton = screen.getByRole('button', { name: /Processing/ });
    const cancelButton = screen.getByRole('button', { name: /Cancel/ });

    expect(confirmButton).toBeDisabled();
    expect(cancelButton).toBeDisabled();
  });

  it('shows loading text when loading', () => {
    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        loading
      />,
    );

    expect(screen.getByText('Processing...')).toBeInTheDocument();
  });

  it('displays backup checklist items', () => {
    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByText(/I have downloaded a backup/)).toBeInTheDocument();
    expect(
      screen.getByText(/I understand this removal is permanent/),
    ).toBeInTheDocument();
  });

  it('does not render when open is false', () => {
    render(
      <BackupConfirmationDialog
        open={false}
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.queryByText('Confirm Backup Exists')).not.toBeInTheDocument();
  });

  it('uses destructive variant for confirm button', () => {
    render(
      <BackupConfirmationDialog
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    const confirmButton = screen.getByRole('button', {
      name: /Confirm & Remove Videos/,
    });
    // Check if button has destructive styling (red background)
    expect(confirmButton.className).toContain('destructive');
  });
});
