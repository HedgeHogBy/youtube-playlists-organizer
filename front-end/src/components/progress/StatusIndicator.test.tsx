import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {
  StatusIndicator,
  StatusBadge,
  OperationStatus,
  type StatusType,
} from './StatusIndicator';

describe('StatusIndicator', () => {
  it('renders with default label for status', () => {
    render(<StatusIndicator status="success" />);
    expect(screen.getByText('Success')).toBeInTheDocument();
  });

  it('renders with custom label', () => {
    render(<StatusIndicator status="loading" label="Fetching data..." />);
    expect(screen.getByText('Fetching data...')).toBeInTheDocument();
  });

  it('shows status dot by default', () => {
    const { container } = render(<StatusIndicator status="error" />);
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).toBeInTheDocument();
  });

  it('hides status dot when showDot is false', () => {
    const { container } = render(
      <StatusIndicator status="error" showDot={false} />,
    );
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeInTheDocument();
  });

  it.each<StatusType>([
    'idle',
    'loading',
    'success',
    'error',
    'warning',
    'info',
    'in_progress',
    'paused',
    'completed',
    'failed',
  ])('renders %s status correctly', (status) => {
    render(<StatusIndicator status={status} />);
    // Each status should render without error
    expect(screen.getByText(/.+/)).toBeInTheDocument();
  });
});

describe('StatusBadge', () => {
  it('renders badge with default label', () => {
    render(<StatusBadge status="completed" />);
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('renders badge with custom label', () => {
    render(<StatusBadge status="in_progress" label="Processing videos" />);
    expect(screen.getByText('Processing videos')).toBeInTheDocument();
  });

  it('applies size classes correctly', () => {
    const { rerender } = render(<StatusBadge status="success" size="sm" />);
    expect(screen.getByText('Success')).toBeInTheDocument();

    rerender(<StatusBadge status="success" size="lg" />);
    expect(screen.getByText('Success')).toBeInTheDocument();
  });
});

describe('OperationStatus', () => {
  it('renders operation name and status', () => {
    render(
      <OperationStatus operation="Creating playlist" status="in_progress" />,
    );
    expect(screen.getByText('Creating playlist')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
  });

  it('shows estimated time when in_progress', () => {
    render(
      <OperationStatus
        operation="Analyzing videos"
        status="in_progress"
        estimatedTimeRemaining={45}
      />,
    );
    expect(
      screen.getByText('Estimated time remaining: 45s'),
    ).toBeInTheDocument();
  });

  it('formats time with minutes correctly', () => {
    render(
      <OperationStatus
        operation="Processing"
        status="in_progress"
        estimatedTimeRemaining={125}
      />,
    );
    expect(
      screen.getByText('Estimated time remaining: 2m 5s'),
    ).toBeInTheDocument();
  });

  it('formats exact minutes without seconds', () => {
    render(
      <OperationStatus
        operation="Processing"
        status="in_progress"
        estimatedTimeRemaining={120}
      />,
    );
    expect(
      screen.getByText('Estimated time remaining: 2m'),
    ).toBeInTheDocument();
  });

  it('hides estimated time when status is not in_progress', () => {
    render(
      <OperationStatus
        operation="Done"
        status="completed"
        estimatedTimeRemaining={30}
      />,
    );
    expect(screen.queryByText(/Estimated time/)).not.toBeInTheDocument();
  });
});
