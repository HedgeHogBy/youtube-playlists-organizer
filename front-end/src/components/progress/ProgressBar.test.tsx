import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ProgressBar, MultiStepProgress } from './ProgressBar';

describe('ProgressBar', () => {
  it('renders with label and percentage', () => {
    const { container } = render(<ProgressBar value={50} label="Loading" />);

    expect(screen.getByText('Loading')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    const indicator = container.querySelector('.bg-primary');
    expect(indicator).toHaveStyle({ transform: 'translateX(-50%)' });
  });

  it('clamps value to 100 when exceeding', () => {
    const { container } = render(<ProgressBar value={150} showPercentage />);
    expect(screen.getByText('100%')).toBeInTheDocument();
    const indicator = container.querySelector('.bg-primary');
    expect(indicator).toHaveStyle({ transform: 'translateX(-0%)' });
  });

  it('clamps value to 0 when negative', () => {
    const { container } = render(<ProgressBar value={-50} showPercentage />);
    expect(screen.getByText('0%')).toBeInTheDocument();
    const indicator = container.querySelector('.bg-primary');
    expect(indicator).toHaveStyle({ transform: 'translateX(-100%)' });
  });

  it('applies correct height classes for size variants', () => {
    const { rerender } = render(<ProgressBar value={50} size="sm" />);
    expect(screen.getByRole('progressbar')).toHaveClass('h-2');

    rerender(<ProgressBar value={50} size="default" />);
    expect(screen.getByRole('progressbar')).toHaveClass('h-4');

    rerender(<ProgressBar value={50} size="lg" />);
    expect(screen.getByRole('progressbar')).toHaveClass('h-6');
  });

  it('shows current/total when both provided and hides percentage when showPercentage is false', () => {
    render(
      <ProgressBar value={25} current={5} total={20} showPercentage={false} />,
    );
    expect(screen.getByText('5 / 20')).toBeInTheDocument();
    expect(screen.queryByText('25%')).not.toBeInTheDocument();
  });

  it('does not render header div when label is absent, showPercentage is false, and total/current are absent', () => {
    const { container } = render(
      <ProgressBar value={50} showPercentage={false} />,
    );
    expect(container.querySelector('.text-sm')).toBeNull();
  });

  it('does not show count when only total or only current or neither is provided even when header is rendered', () => {
    const { rerender, container } = render(
      <ProgressBar value={50} total={20} showPercentage={false} />,
    );
    expect(container.querySelector('.text-sm')).toBeNull();

    rerender(<ProgressBar value={50} current={5} showPercentage={false} />);
    expect(container.querySelector('.text-sm')).toBeNull();

    // When header IS rendered (via label), inner `total !== undefined && current !== undefined` must still be false if either is missing
    rerender(
      <ProgressBar value={50} label="Test" total={20} showPercentage={false} />,
    );
    expect(screen.getByText('Test')).toBeInTheDocument();
    expect(screen.queryByText(/\/ 20/)).not.toBeInTheDocument();

    rerender(
      <ProgressBar
        value={50}
        label="Test"
        current={5}
        showPercentage={false}
      />,
    );
    expect(screen.queryByText(/5 \//)).not.toBeInTheDocument();

    rerender(<ProgressBar value={50} label="Test" showPercentage={false} />);
    expect(screen.queryByText(/\//)).not.toBeInTheDocument();
  });

  it('shows current item when provided and applies root classes', () => {
    const { container } = render(
      <ProgressBar
        value={30}
        currentItem="video-123.mp4"
        className="custom-pb"
      />,
    );
    expect(screen.getByText('Processing: video-123.mp4')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass(
      'w-full',
      'space-y-2',
      'custom-pb',
    );
  });

  it('hides percentage when showPercentage is false', () => {
    render(<ProgressBar value={50} showPercentage={false} label="Test" />);
    expect(screen.getByText('Test')).toBeInTheDocument();
    expect(screen.queryByText('50%')).not.toBeInTheDocument();
  });

  it('rounds percentage to nearest integer', () => {
    render(<ProgressBar value={33.7} showPercentage />);
    expect(screen.getByText('34%')).toBeInTheDocument();
  });
});

describe('MultiStepProgress', () => {
  const steps = ['Select', 'Analyze', 'Review', 'Execute'];

  it('renders all step labels', () => {
    render(<MultiStepProgress steps={steps} currentStep={1} />);

    steps.forEach((step) => {
      expect(screen.getByText(step)).toBeInTheDocument();
    });
  });

  it('shows step numbers for incomplete steps', () => {
    render(<MultiStepProgress steps={steps} currentStep={1} />);

    // Step 3 and 4 should show numbers
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('shows checkmark for completed steps', () => {
    render(<MultiStepProgress steps={steps} currentStep={2} />);

    // Steps 1 and 2 (index 0 and 1) should show checkmarks
    const checkmarks = screen.getAllByText('✓');
    expect(checkmarks).toHaveLength(2);
  });

  it('calculates correct progress percentage for multi-step workflows', () => {
    const threeSteps = ['Step 1', 'Step 2', 'Step 3'];
    const { rerender } = render(
      <MultiStepProgress steps={threeSteps} currentStep={0} />,
    );
    let indicator = screen.getByRole('progressbar').firstElementChild;
    expect(indicator).toHaveStyle({ transform: 'translateX(-100%)' });

    rerender(<MultiStepProgress steps={threeSteps} currentStep={1} />);
    indicator = screen.getByRole('progressbar').firstElementChild;
    expect(indicator).toHaveStyle({ transform: 'translateX(-50%)' });

    rerender(<MultiStepProgress steps={threeSteps} currentStep={2} />);
    indicator = screen.getByRole('progressbar').firstElementChild;
    expect(indicator).toHaveStyle({ transform: 'translateX(-0%)' });
  });

  it('applies completed, active, and upcoming styling classes to step items and root', () => {
    const threeSteps = ['Step 1', 'Step 2', 'Step 3'];
    const { container } = render(
      <MultiStepProgress
        steps={threeSteps}
        currentStep={1}
        className="custom-ms"
      />,
    );

    expect(container.firstElementChild).toHaveClass(
      'w-full',
      'space-y-4',
      'custom-ms',
    );

    const stepContainers = container.querySelectorAll(
      '.flex.flex-col.items-center',
    );
    expect(stepContainers).toHaveLength(3);

    // Step 0: completed (< currentStep)
    expect(stepContainers[0]).toHaveClass('text-primary');
    const badge0 = stepContainers[0].querySelector('div');
    expect(badge0).toHaveClass(
      'flex',
      'h-8',
      'w-8',
      'items-center',
      'justify-center',
      'rounded-full',
      'border-2',
      'text-sm',
      'font-medium',
      'transition-colors',
      'border-primary',
      'bg-primary',
      'text-primary-foreground',
    );
    expect(badge0?.textContent).toBe('✓');

    // Step 1: active (=== currentStep)
    expect(stepContainers[1]).toHaveClass('text-primary');
    const badge1 = stepContainers[1].querySelector('div');
    expect(badge1).toHaveClass(
      'border-primary',
      'bg-background',
      'text-primary',
    );
    expect(badge1?.textContent).toBe('2');

    // Step 2: upcoming (> currentStep)
    expect(stepContainers[2]).toHaveClass('text-muted-foreground');
    const badge2 = stepContainers[2].querySelector('div');
    expect(badge2).toHaveClass(
      'border-muted',
      'bg-background',
      'text-muted-foreground',
    );
    expect(badge2?.textContent).toBe('3');
  });

  it('handles single step progress calculation correctly', () => {
    const { rerender } = render(
      <MultiStepProgress steps={['Only Step']} currentStep={0} />,
    );
    expect(screen.getByText('Only Step')).toBeInTheDocument();
    let indicator = screen.getByRole('progressbar').firstElementChild;
    expect(indicator).toHaveStyle({ transform: 'translateX(-100%)' });

    rerender(<MultiStepProgress steps={['Only Step']} currentStep={1} />);
    indicator = screen.getByRole('progressbar').firstElementChild;
    expect(indicator).toHaveStyle({ transform: 'translateX(-0%)' });
  });
});
