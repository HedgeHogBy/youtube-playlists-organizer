import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  ExecutionResumePrompt,
  ExecutionResumeBanner,
} from './ExecutionResumePrompt';
import type { ExecutionState } from '@/lib/types';

describe('ExecutionResumePrompt', () => {
  const mockExecutionState: ExecutionState = {
    executionId: 'exec-123',
    status: 'paused',
    completedOperations: [
      {
        type: 'create_playlist',
        playlistId: 'PL123',
        timestamp: '2024-01-01T12:00:00Z',
      },
      {
        type: 'add_video',
        playlistId: 'PL123',
        videoId: 'vid1',
        timestamp: '2024-01-01T12:01:00Z',
      },
    ],
    pendingOperations: [
      {
        type: 'add_video',
        categoryId: 'cat1',
        playlistId: 'PL123',
        videoId: 'vid2',
      },
      {
        type: 'add_video',
        categoryId: 'cat1',
        playlistId: 'PL123',
        videoId: 'vid3',
      },
    ],
    lastSuccessfulIndex: 1,
  };

  it('renders execution state information', () => {
    const onResume = vi.fn();
    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText('Resume Previous Execution')).toBeInTheDocument();
    expect(
      screen.getByText('You have an incomplete execution that can be resumed'),
    ).toBeInTheDocument();
  });

  it('displays correct progress statistics', () => {
    const onResume = vi.fn();
    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    // 2 completed, 2 pending = 4 total, 50% progress
    expect(screen.getByText('Completed Operations')).toBeInTheDocument();
    expect(screen.getByText('Remaining Operations')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument(); // Progress percentage
    expect(screen.getByText('2 / 4')).toBeInTheDocument(); // Progress count
  });

  it('shows paused status badge with yellow dot', () => {
    const onResume = vi.fn();
    const { container } = render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText('Paused')).toBeInTheDocument();
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).toHaveClass('bg-yellow-500');
  });

  it('shows in_progress status badge with pulsing blue dot when status is in_progress', () => {
    const onResume = vi.fn();
    const inProgressState: ExecutionState = {
      ...mockExecutionState,
      status: 'in_progress',
    };

    const { container } = render(
      <ExecutionResumePrompt
        executionState={inProgressState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText('In Progress')).toBeInTheDocument();
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).toHaveClass('bg-blue-500', 'animate-pulse');
  });

  it('displays last successful operation', () => {
    const onResume = vi.fn();
    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText('Last Successful Operation')).toBeInTheDocument();
    // Both last and next operations show "Add Video to Playlist", so check for both sections
    const operationTexts = screen.getAllByText('Add Video to Playlist');
    expect(operationTexts.length).toBe(2); // One for last, one for next
  });

  it('displays next pending operation', () => {
    const onResume = vi.fn();
    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText('Next Operation')).toBeInTheDocument();
    // Should show the first pending operation
    const nextOperationTexts = screen.getAllByText('Add Video to Playlist');
    expect(nextOperationTexts.length).toBeGreaterThan(0);
  });

  it('calls onResume when Resume button is clicked', async () => {
    const user = userEvent.setup();
    const onResume = vi.fn();

    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    const resumeButton = screen.getByRole('button', {
      name: /resume execution/i,
    });
    await user.click(resumeButton);

    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('calls onStartOver when Start Over button is clicked', async () => {
    const user = userEvent.setup();
    const onResume = vi.fn();
    const onStartOver = vi.fn();

    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
        onStartOver={onStartOver}
      />,
    );

    const startOverButton = screen.getByRole('button', {
      name: /start over/i,
    });
    await user.click(startOverButton);

    expect(onStartOver).toHaveBeenCalledTimes(1);
  });

  it('disables buttons when isResuming is true', () => {
    const onResume = vi.fn();
    const onStartOver = vi.fn();

    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
        onStartOver={onStartOver}
        isResuming
      />,
    );

    const resumeButton = screen.getByRole('button', { name: /resuming/i });
    const startOverButton = screen.getByRole('button', { name: /start over/i });

    expect(resumeButton).toBeDisabled();
    expect(startOverButton).toBeDisabled();
  });

  it("shows 'Resuming...' text when isResuming is true", () => {
    const onResume = vi.fn();

    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
        isResuming
      />,
    );

    expect(screen.getByText('Resuming...')).toBeInTheDocument();
  });

  it('does not display last successful operation when completedOperations is empty', () => {
    const stateWithoutCompleted: ExecutionState = {
      ...mockExecutionState,
      completedOperations: [],
      lastSuccessfulIndex: -1,
    };

    render(
      <ExecutionResumePrompt
        executionState={stateWithoutCompleted}
        onResume={vi.fn()}
      />,
    );

    expect(
      screen.queryByText('Last Successful Operation'),
    ).not.toBeInTheDocument();
  });

  it('does not display next operation when pendingOperations is empty', () => {
    const stateWithoutPending: ExecutionState = {
      ...mockExecutionState,
      pendingOperations: [],
    };

    render(
      <ExecutionResumePrompt
        executionState={stateWithoutPending}
        onResume={vi.fn()}
      />,
    );

    expect(screen.queryByText('Next Operation')).not.toBeInTheDocument();
  });

  it('formats create_playlist, remove_video, and custom operation types correctly', () => {
    const stateWithSpecialOps: ExecutionState = {
      ...mockExecutionState,
      completedOperations: [
        {
          type: 'create_playlist',
          playlistId: 'PL123',
          timestamp: '2024-01-01T12:00:00Z',
        },
      ],
      pendingOperations: [
        {
          type: 'remove_video',
          playlistId: 'PL123',
          videoId: 'vid1',
        },
      ],
    };

    const { rerender } = render(
      <ExecutionResumePrompt
        executionState={stateWithSpecialOps}
        onResume={vi.fn()}
      />,
    );

    expect(screen.getByText('Create Playlist')).toBeInTheDocument();
    expect(screen.getByText('Remove Video from Playlist')).toBeInTheDocument();

    rerender(
      <ExecutionResumePrompt
        executionState={{
          ...stateWithSpecialOps,
          pendingOperations: [
            {
              type: 'custom_third_party_op' as any,
              playlistId: 'PL123',
            },
          ],
        }}
        onResume={vi.fn()}
      />,
    );

    expect(screen.getByText('custom_third_party_op')).toBeInTheDocument();
  });

  it('applies custom className and base styling classes to card', () => {
    const { container } = render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={vi.fn()}
        className="my-custom-prompt-class"
      />,
    );

    expect(container.firstElementChild).toHaveClass(
      'border-yellow-500/50',
      'bg-yellow-50/50',
      'dark:bg-yellow-950/20',
      'my-custom-prompt-class',
    );
  });

  it('does not render Start Over button when onStartOver is not provided', () => {
    const onResume = vi.fn();

    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /start over/i }),
    ).not.toBeInTheDocument();
  });
});

describe('ExecutionResumeBanner', () => {
  const mockExecutionState: ExecutionState = {
    executionId: 'exec-123',
    status: 'paused',
    completedOperations: [
      {
        type: 'create_playlist',
        playlistId: 'PL123',
        timestamp: '2024-01-01T12:00:00Z',
      },
    ],
    pendingOperations: [
      {
        type: 'add_video',
        categoryId: 'cat1',
        playlistId: 'PL123',
        videoId: 'vid1',
      },
    ],
    lastSuccessfulIndex: 0,
  };

  it('renders compact banner with progress information, paused badge, and hides percentage text', () => {
    const onResume = vi.fn();
    const { container } = render(
      <ExecutionResumeBanner
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText(/resume previous execution/i)).toBeInTheDocument();
    expect(
      screen.getByText(/1 of 2 operations completed/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Paused')).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass(
      'bg-yellow-500',
    );
    expect(screen.queryByText('50%')).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass(
      'flex',
      'items-center',
      'gap-4',
      'rounded-lg',
      'border',
      'border-yellow-500/50',
      'bg-yellow-50',
      'p-4',
      'dark:bg-yellow-950/20',
    );
  });

  it('calls onResume when Resume button is clicked', async () => {
    const user = userEvent.setup();
    const onResume = vi.fn();

    render(
      <ExecutionResumeBanner
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    const resumeButton = screen.getByRole('button', { name: /resume/i });
    await user.click(resumeButton);

    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when Dismiss button is clicked', async () => {
    const user = userEvent.setup();
    const onResume = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ExecutionResumeBanner
        executionState={mockExecutionState}
        onResume={onResume}
        onDismiss={onDismiss}
      />,
    );

    const dismissButton = screen.getByRole('button', { name: /dismiss/i });
    await user.click(dismissButton);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not render Dismiss button when onDismiss is not provided', () => {
    const onResume = vi.fn();

    render(
      <ExecutionResumeBanner
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /dismiss/i }),
    ).not.toBeInTheDocument();
  });

  it('disables buttons when isResuming is true', () => {
    const onResume = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ExecutionResumeBanner
        executionState={mockExecutionState}
        onResume={onResume}
        onDismiss={onDismiss}
        isResuming
      />,
    );

    const resumeButton = screen.getByRole('button', { name: /resuming/i });
    const dismissButton = screen.getByRole('button', { name: /dismiss/i });

    expect(resumeButton).toBeDisabled();
    expect(dismissButton).toBeDisabled();
  });

  it('renders in_progress status badge and applies custom className to banner', () => {
    const { container } = render(
      <ExecutionResumeBanner
        executionState={{ ...mockExecutionState, status: 'in_progress' }}
        onResume={vi.fn()}
        className="my-banner-custom-class"
      />,
    );

    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass(
      'bg-blue-500',
      'animate-pulse',
    );
    expect(container.firstElementChild).toHaveClass('my-banner-custom-class');
  });
});
