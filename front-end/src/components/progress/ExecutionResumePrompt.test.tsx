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

  it('shows paused status badge', () => {
    const onResume = vi.fn();
    render(
      <ExecutionResumePrompt
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText('Paused')).toBeInTheDocument();
  });

  it('shows in_progress status badge when status is in_progress', () => {
    const onResume = vi.fn();
    const inProgressState: ExecutionState = {
      ...mockExecutionState,
      status: 'in_progress',
    };

    render(
      <ExecutionResumePrompt
        executionState={inProgressState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText('In Progress')).toBeInTheDocument();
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

  it('renders compact banner with progress information', () => {
    const onResume = vi.fn();
    render(
      <ExecutionResumeBanner
        executionState={mockExecutionState}
        onResume={onResume}
      />,
    );

    expect(screen.getByText(/resume previous execution/i)).toBeInTheDocument();
    expect(
      screen.getByText(/1 of 2 operations completed/i),
    ).toBeInTheDocument();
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
});
