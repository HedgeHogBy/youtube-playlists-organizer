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

  const expectedStatusConfigs: Array<{
    status: StatusType;
    label: string;
    dotClass: string;
    badgeVariant: string;
  }> = [
    {
      status: 'idle',
      label: 'Idle',
      dotClass: 'bg-muted-foreground',
      badgeVariant: 'secondary',
    },
    {
      status: 'loading',
      label: 'Loading',
      dotClass: 'bg-blue-500 animate-pulse',
      badgeVariant: 'default',
    },
    {
      status: 'success',
      label: 'Success',
      dotClass: 'bg-green-500',
      badgeVariant: 'default',
    },
    {
      status: 'error',
      label: 'Error',
      dotClass: 'bg-red-500',
      badgeVariant: 'destructive',
    },
    {
      status: 'warning',
      label: 'Warning',
      dotClass: 'bg-yellow-500',
      badgeVariant: 'outline',
    },
    {
      status: 'info',
      label: 'Info',
      dotClass: 'bg-blue-500',
      badgeVariant: 'secondary',
    },
    {
      status: 'in_progress',
      label: 'In Progress',
      dotClass: 'bg-blue-500 animate-pulse',
      badgeVariant: 'default',
    },
    {
      status: 'paused',
      label: 'Paused',
      dotClass: 'bg-yellow-500',
      badgeVariant: 'outline',
    },
    {
      status: 'completed',
      label: 'Completed',
      dotClass: 'bg-green-500',
      badgeVariant: 'default',
    },
    {
      status: 'failed',
      label: 'Failed',
      dotClass: 'bg-red-500',
      badgeVariant: 'destructive',
    },
  ];

  it.each(expectedStatusConfigs)(
    'renders $status status with exact label and dot class',
    ({ status, label, dotClass }) => {
      const { container } = render(<StatusIndicator status={status} />);
      expect(screen.getByText(label)).toBeInTheDocument();
      const dot = container.querySelector('[aria-hidden="true"]');
      expect(dot).toHaveClass(...dotClass.split(' '));
    },
  );

  it('applies correct size classes for sm, default, and lg to StatusIndicator', () => {
    const { container, rerender } = render(
      <StatusIndicator status="success" size="sm" />,
    );
    let dot = container.querySelector('[aria-hidden="true"]');
    let text = screen.getByText('Success');
    expect(dot).toHaveClass('h-2', 'w-2');
    expect(text).toHaveClass('text-xs');

    rerender(<StatusIndicator status="success" size="default" />);
    dot = container.querySelector('[aria-hidden="true"]');
    text = screen.getByText('Success');
    expect(dot).toHaveClass('h-2.5', 'w-2.5');
    expect(text).toHaveClass('text-sm');

    rerender(<StatusIndicator status="success" size="lg" />);
    dot = container.querySelector('[aria-hidden="true"]');
    text = screen.getByText('Success');
    expect(dot).toHaveClass('h-3', 'w-3');
    expect(text).toHaveClass('text-base');
  });

  it('forwards custom className and base layout classes to StatusIndicator root, dot, and text', () => {
    const { container } = render(
      <StatusIndicator status="success" className="my-status-class" />,
    );
    expect(container.firstElementChild).toHaveClass(
      'inline-flex',
      'items-center',
      'gap-2',
      'my-status-class',
    );
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).toHaveClass('rounded-full');
    expect(screen.getByText('Success')).toHaveClass('font-medium');
  });
});

describe('StatusBadge', () => {
  it('renders badge with default label and dot classes', () => {
    const { container } = render(<StatusBadge status="completed" />);
    expect(screen.getByText('Completed')).toBeInTheDocument();
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).toHaveClass(
      'mr-1.5',
      'rounded-full',
      'h-2',
      'w-2',
      'bg-green-500',
    );
  });

  it('renders badge with custom label', () => {
    render(<StatusBadge status="in_progress" label="Processing videos" />);
    expect(screen.getByText('Processing videos')).toBeInTheDocument();
  });

  it('renders correct dot and badge sizing classes', () => {
    const { container, rerender } = render(
      <StatusBadge status="success" size="sm" />,
    );
    expect(container.firstElementChild).toHaveClass(
      'text-xs',
      'px-2',
      'py-0.5',
    );

    rerender(<StatusBadge status="success" size="default" />);
    expect(container.firstElementChild).toHaveClass(
      'text-sm',
      'px-2.5',
      'py-0.5',
    );

    rerender(<StatusBadge status="success" size="lg" />);
    expect(container.firstElementChild).toHaveClass(
      'text-base',
      'px-3',
      'py-1',
    );
  });

  it('forwards custom className to StatusBadge', () => {
    const { container } = render(
      <StatusBadge status="completed" className="my-badge-class" />,
    );
    expect(container.firstElementChild).toHaveClass('my-badge-class');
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

  it('shows estimated time in seconds when less than 60', () => {
    const { rerender } = render(
      <OperationStatus
        operation="Analyzing videos"
        status="in_progress"
        estimatedTimeRemaining={45}
      />,
    );
    expect(
      screen.getByText('Estimated time remaining: 45s'),
    ).toBeInTheDocument();

    // Boundary at 59 seconds: strictly < 60 must format as "59s"
    rerender(
      <OperationStatus
        operation="Analyzing videos"
        status="in_progress"
        estimatedTimeRemaining={59}
      />,
    );
    expect(
      screen.getByText('Estimated time remaining: 59s'),
    ).toBeInTheDocument();
  });

  it('formats exact 60 seconds boundary as 1m without seconds', () => {
    render(
      <OperationStatus
        operation="Processing"
        status="in_progress"
        estimatedTimeRemaining={60}
      />,
    );
    expect(
      screen.getByText('Estimated time remaining: 1m'),
    ).toBeInTheDocument();
  });

  it('formats time with minutes and remaining seconds correctly', () => {
    const { rerender } = render(
      <OperationStatus
        operation="Processing"
        status="in_progress"
        estimatedTimeRemaining={61}
      />,
    );
    expect(
      screen.getByText('Estimated time remaining: 1m 1s'),
    ).toBeInTheDocument();

    rerender(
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

  it('formats exact multiple minutes without seconds', () => {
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

  it('forwards custom className and base flex classes to OperationStatus root', () => {
    const { container } = render(
      <OperationStatus
        operation="Processing"
        status="in_progress"
        className="my-op-class"
      />,
    );
    expect(container.firstElementChild).toHaveClass(
      'flex',
      'flex-col',
      'gap-1',
      'my-op-class',
    );
  });
});
