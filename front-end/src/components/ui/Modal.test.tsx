import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Modal, ConfirmModal } from './Modal';

describe('Modal', () => {
  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    title: 'Test Modal',
  };

  it('renders title', () => {
    render(
      <Modal {...defaultProps}>
        <p>Content</p>
      </Modal>,
    );
    expect(screen.getByText('Test Modal')).toBeInTheDocument();
  });

  it('renders description when provided', () => {
    render(
      <Modal {...defaultProps} description="This is a description">
        <p>Content</p>
      </Modal>,
    );
    expect(screen.getByText('This is a description')).toBeInTheDocument();
  });

  it('does not render description when not provided', () => {
    render(
      <Modal {...defaultProps}>
        <p>Content</p>
      </Modal>,
    );
    expect(screen.queryByText('This is a description')).not.toBeInTheDocument();
  });

  it('renders children content', () => {
    render(
      <Modal {...defaultProps}>
        <p>Modal body content</p>
      </Modal>,
    );
    expect(screen.getByText('Modal body content')).toBeInTheDocument();
  });

  it('renders default close button when no footer provided', () => {
    render(
      <Modal {...defaultProps}>
        <p>Content</p>
      </Modal>,
    );
    // There are two Close buttons: the footer button and the dialog X button
    const closeButtons = screen.getAllByRole('button', { name: 'Close' });
    expect(closeButtons.length).toBe(2);
  });

  it('calls onOpenChange(false) when footer close button clicked', () => {
    const onOpenChange = vi.fn();
    render(
      <Modal {...defaultProps} onOpenChange={onOpenChange}>
        <p>Content</p>
      </Modal>,
    );
    // Get the footer close button (not the X icon button)
    const closeButtons = screen.getAllByRole('button', { name: 'Close' });
    const footerCloseButton = closeButtons.find(
      (btn) => btn.textContent === 'Close',
    );
    fireEvent.click(footerCloseButton!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders custom footer when provided', () => {
    render(
      <Modal {...defaultProps} footer={<button>Custom Action</button>}>
        <p>Content</p>
      </Modal>,
    );
    expect(
      screen.getByRole('button', { name: 'Custom Action' }),
    ).toBeInTheDocument();
    // Only the dialog X close button should exist, not the default footer close button
    const closeButtons = screen.getAllByRole('button', { name: 'Close' });
    expect(closeButtons.length).toBe(1); // Only the X button
  });

  it('does not render when open is false', () => {
    render(
      <Modal {...defaultProps} open={false}>
        <p>Content</p>
      </Modal>,
    );
    expect(screen.queryByText('Test Modal')).not.toBeInTheDocument();
  });
});

describe('ConfirmModal', () => {
  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    title: 'Confirm Action',
    description: 'Are you sure you want to proceed?',
    onConfirm: vi.fn(),
  };

  it('renders title and description', () => {
    render(<ConfirmModal {...defaultProps} />);
    expect(screen.getByText('Confirm Action')).toBeInTheDocument();
    expect(
      screen.getByText('Are you sure you want to proceed?'),
    ).toBeInTheDocument();
  });

  it('renders default button text', () => {
    render(<ConfirmModal {...defaultProps} />);
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('renders custom button text', () => {
    render(
      <ConfirmModal {...defaultProps} confirmText="Delete" cancelText="Keep" />,
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeInTheDocument();
  });

  it('calls onConfirm when confirm button clicked', () => {
    const onConfirm = vi.fn();
    render(<ConfirmModal {...defaultProps} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel and onOpenChange when cancel button clicked', () => {
    const onCancel = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmModal
        {...defaultProps}
        onCancel={onCancel}
        onOpenChange={onOpenChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('closes modal when cancel clicked even without onCancel handler', () => {
    const onOpenChange = vi.fn();
    render(<ConfirmModal {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('disables buttons when loading', () => {
    render(<ConfirmModal {...defaultProps} loading />);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
  });

  it('shows Loading... text when loading', () => {
    render(<ConfirmModal {...defaultProps} loading confirmText="Delete" />);
    expect(
      screen.getByRole('button', { name: 'Loading...' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument();
  });

  it('does not render when open is false', () => {
    render(<ConfirmModal {...defaultProps} open={false} />);
    expect(screen.queryByText('Confirm Action')).not.toBeInTheDocument();
  });
});
