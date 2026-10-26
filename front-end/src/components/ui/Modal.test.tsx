import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Modal, ConfirmModal } from './Modal';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuGroup,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from './DropdownMenu';
import { ScrollArea, ScrollBar } from './ScrollArea';
import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area';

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

  it('renders description and sets aria-describedby when description is provided', () => {
    render(
      <Modal {...defaultProps} description="This is a description">
        <p>Content</p>
      </Modal>,
    );
    expect(screen.getByText('This is a description')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby');
  });

  it('does not render description and omits aria-describedby when description is not provided', () => {
    render(
      <Modal {...defaultProps}>
        <p>Content</p>
      </Modal>,
    );
    expect(screen.queryByText('This is a description')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
  });

  it('applies size classes for sm, default, lg, and xl variants along with custom className', () => {
    const { unmount: u1 } = render(
      <Modal {...defaultProps} size="sm" className="custom-modal">
        <p>Small</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog')).toHaveClass('max-w-sm', 'custom-modal');
    u1();

    const { unmount: u2 } = render(
      <Modal {...defaultProps}>
        <p>Default</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog')).toHaveClass('max-w-lg');
    u2();

    const { unmount: u3 } = render(
      <Modal {...defaultProps} size="lg">
        <p>Large</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog')).toHaveClass('max-w-2xl');
    u3();

    const { unmount: u4 } = render(
      <Modal {...defaultProps} size="xl">
        <p>Extra Large</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog')).toHaveClass('max-w-4xl');
    u4();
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
    const closeButtons = screen.getAllByRole('button', { name: 'Close' });
    expect(closeButtons.length).toBe(1);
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

describe('DropdownMenu', () => {
  it('renders all DropdownMenu subcomponents with base classes and inset variants', () => {
    expect(DropdownMenuShortcut.displayName).toBe('DropdownMenuShortcut');

    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
        <DropdownMenuContent
          data-testid="dm-content"
          className="custom-content"
        >
          <DropdownMenuLabel data-testid="dm-label">
            Menu Label
          </DropdownMenuLabel>
          <DropdownMenuLabel data-testid="dm-label-inset" inset>
            Inset Label
          </DropdownMenuLabel>
          <DropdownMenuSeparator data-testid="dm-sep" />
          <DropdownMenuGroup>
            <DropdownMenuItem data-testid="dm-item">
              Action 1
              <DropdownMenuShortcut data-testid="dm-shortcut">
                ⌘K
              </DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem data-testid="dm-item-inset" inset>
              Inset Action
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuCheckboxItem data-testid="dm-checkbox" checked>
            Checked Option
          </DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup value="r1">
            <DropdownMenuRadioItem data-testid="dm-radio" value="r1">
              Radio 1
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSub open>
            <DropdownMenuSubTrigger data-testid="dm-sub-trigger">
              More Options
            </DropdownMenuSubTrigger>
            <DropdownMenuSubTrigger data-testid="dm-sub-trigger-inset" inset>
              Inset SubTrigger
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent data-testid="dm-sub-content">
              <DropdownMenuItem>Sub Item</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const content = screen.getByTestId('dm-content');
    expect(content).toHaveClass(
      'z-50',
      'min-w-[8rem]',
      'bg-popover',
      'shadow-md',
      'custom-content',
    );

    const label = screen.getByTestId('dm-label');
    expect(label).toHaveClass('px-2', 'py-1.5', 'text-sm', 'font-semibold');
    expect(label).not.toHaveClass('pl-8');

    const labelInset = screen.getByTestId('dm-label-inset');
    expect(labelInset).toHaveClass(
      'px-2',
      'py-1.5',
      'text-sm',
      'font-semibold',
      'pl-8',
    );

    const sep = screen.getByTestId('dm-sep');
    expect(sep).toHaveClass('-mx-1', 'my-1', 'h-px', 'bg-muted');

    const item = screen.getByTestId('dm-item');
    expect(item).toHaveClass(
      'relative',
      'flex',
      'cursor-default',
      'select-none',
      'items-center',
    );
    expect(item).not.toHaveClass('pl-8');

    const itemInset = screen.getByTestId('dm-item-inset');
    expect(itemInset).toHaveClass('relative', 'flex', 'pl-8');

    const shortcut = screen.getByTestId('dm-shortcut');
    expect(shortcut).toHaveClass(
      'ml-auto',
      'text-xs',
      'tracking-widest',
      'opacity-60',
    );

    const checkbox = screen.getByTestId('dm-checkbox');
    expect(checkbox).toHaveClass('relative', 'flex', 'pl-8', 'pr-2', 'text-sm');

    const radio = screen.getByTestId('dm-radio');
    expect(radio).toHaveClass('relative', 'flex', 'pl-8', 'pr-2', 'text-sm');

    const subTrigger = screen.getByTestId('dm-sub-trigger');
    expect(subTrigger).toHaveClass(
      'flex',
      'cursor-default',
      'gap-2',
      'select-none',
      'items-center',
    );
    expect(subTrigger).not.toHaveClass('pl-8');

    const subTriggerInset = screen.getByTestId('dm-sub-trigger-inset');
    expect(subTriggerInset).toHaveClass('flex', 'cursor-default', 'pl-8');

    const subContent = screen.getByTestId('dm-sub-content');
    expect(subContent).toHaveClass(
      'z-50',
      'min-w-[8rem]',
      'bg-popover',
      'shadow-lg',
    );
  });
});

describe('ScrollArea and ScrollBar', () => {
  it('renders ScrollArea with overflow-hidden and supports both vertical and horizontal ScrollBar orientations', () => {
    render(
      <ScrollArea data-testid="scroll-area" className="custom-scroll">
        <div>Scrollable Content</div>
      </ScrollArea>,
    );

    const scrollArea = screen.getByTestId('scroll-area');
    expect(scrollArea).toHaveClass(
      'relative',
      'overflow-hidden',
      'custom-scroll',
    );
    expect(screen.getByText('Scrollable Content')).toBeInTheDocument();

    render(
      <ScrollAreaPrimitive.Root type="always">
        <ScrollAreaPrimitive.Viewport>
          <div>Scrollable Content 2</div>
        </ScrollAreaPrimitive.Viewport>
        <ScrollBar data-testid="scrollbar-vertical" />
        <ScrollBar
          orientation="horizontal"
          data-testid="scrollbar-horizontal"
        />
      </ScrollAreaPrimitive.Root>,
    );

    const vBar = screen.getByTestId('scrollbar-vertical');
    expect(vBar).toHaveClass(
      'flex',
      'touch-none',
      'select-none',
      'transition-colors',
      'h-full',
      'w-2.5',
      'border-l',
      'border-l-transparent',
      'p-[1px]',
    );
    expect(vBar).not.toHaveClass(
      'h-2.5',
      'flex-col',
      'border-t',
      'border-t-transparent',
    );

    const hBar = screen.getByTestId('scrollbar-horizontal');
    expect(hBar).toHaveClass(
      'flex',
      'touch-none',
      'select-none',
      'transition-colors',
      'h-2.5',
      'flex-col',
      'border-t',
      'border-t-transparent',
      'p-[1px]',
    );
    expect(hBar).not.toHaveClass(
      'h-full',
      'w-2.5',
      'border-l',
      'border-l-transparent',
    );
  });
});
