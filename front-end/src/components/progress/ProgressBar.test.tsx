import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ProgressBar, MultiStepProgress } from './ProgressBar';

describe('ProgressBar', () => {
  it('renders with label and percentage', () => {
    render(<ProgressBar value={50} label="Loading" />);
    
    expect(screen.getByText('Loading')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('clamps value to 100 when exceeding', () => {
    render(<ProgressBar value={150} showPercentage />);
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('clamps value to 0 when negative', () => {
    render(<ProgressBar value={-50} showPercentage />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('shows current/total when provided', () => {
    render(<ProgressBar value={25} current={5} total={20} />);
    expect(screen.getByText('5 / 20')).toBeInTheDocument();
  });

  it('shows current item when provided', () => {
    render(<ProgressBar value={30} currentItem="video-123.mp4" />);
    expect(screen.getByText('Processing: video-123.mp4')).toBeInTheDocument();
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
    
    steps.forEach(step => {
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

  it('handles single step', () => {
    render(<MultiStepProgress steps={['Only Step']} currentStep={0} />);
    expect(screen.getByText('Only Step')).toBeInTheDocument();
  });
});
