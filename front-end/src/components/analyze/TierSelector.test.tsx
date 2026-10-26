import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TierSelector } from './TierSelector';
import type { TierEstimate } from '@/lib/types';

describe('TierSelector Component', () => {
  const mockTiers: TierEstimate[] = [
    {
      tier: 'fast',
      label: 'Fast',
      description: 'Quick, cost-effective categorization',
      available: true,
      provider: 'google',
      model: 'gemini-3.8-flash',
      estimate: {
        totalTokens: 600,
        estimatedCostUsd: 0.0011,
        videosCount: 2,
        avgTokensPerVideo: 300,
      },
    },
    {
      tier: 'quality',
      label: 'High Quality',
      description: 'Balanced flagship categorization',
      available: true,
      provider: 'anthropic',
      model: 'claude-sonnet-5-5',
      estimate: {
        totalTokens: 600,
        estimatedCostUsd: 0.0035,
        videosCount: 2,
        avgTokensPerVideo: 300,
      },
    },
  ];

  it('renders all tier cards with labels, descriptions, badges, models, costs, and selected/unselected styles', () => {
    const onSelectTier = vi.fn();
    render(
      <TierSelector
        tiers={mockTiers}
        selectedTier="fast"
        onSelectTier={onSelectTier}
      />,
    );

    expect(screen.getByText('Fast')).toBeInTheDocument();
    expect(
      screen.getByText('Quick, cost-effective categorization'),
    ).toBeInTheDocument();
    expect(screen.getByText('$0.0011')).toBeInTheDocument();
    expect(screen.getByText('gemini-3.8-flash')).toBeInTheDocument();

    expect(screen.getByText('High Quality')).toBeInTheDocument();
    expect(
      screen.getByText('Balanced flagship categorization'),
    ).toBeInTheDocument();
    expect(screen.getByText('$0.0035')).toBeInTheDocument();
    expect(screen.getByText('claude-sonnet-5-5')).toBeInTheDocument();

    // Check badges: exactly 1 "High Speed" in fast card, 1 "Richer Context" in quality card, 0 "Not available"
    expect(screen.getAllByText('High Speed')).toHaveLength(1);
    expect(screen.getAllByText('Richer Context')).toHaveLength(1);
    expect(screen.queryByText('Not available')).not.toBeInTheDocument();
    expect(
      screen.queryByText('No provider configured'),
    ).not.toBeInTheDocument();

    const fastRadio = screen.getByRole('radio', {
      name: /Fast/i,
    }) as HTMLInputElement;
    const qualityRadio = screen.getByRole('radio', {
      name: /High Quality/i,
    }) as HTMLInputElement;

    expect(fastRadio.checked).toBe(true);
    expect(qualityRadio.checked).toBe(false);
    expect(fastRadio).toHaveAttribute(
      'aria-describedby',
      'tier-option-fast-desc',
    );
    expect(qualityRadio).toHaveAttribute(
      'aria-describedby',
      'tier-option-quality-desc',
    );
    expect(document.getElementById('tier-option-fast-desc')).toHaveTextContent(
      'Quick, cost-effective categorization',
    );
    expect(
      document.getElementById('tier-option-quality-desc'),
    ).toHaveTextContent('Balanced flagship categorization');

    const fastLabel = fastRadio.closest('label')!;
    const qualityLabel = qualityRadio.closest('label')!;

    expect(fastLabel).toHaveTextContent('High Speed');
    expect(fastLabel).not.toHaveTextContent('Richer Context');
    expect(qualityLabel).toHaveTextContent('Richer Context');
    expect(qualityLabel).not.toHaveTextContent('High Speed');

    // Verify base, available, and selected/unselected classes
    expect(fastLabel.className).toContain(
      'relative flex flex-col justify-between',
    );
    expect(fastLabel.className).toContain(
      'hover:border-blue-400 hover:shadow-sm',
    );
    expect(fastLabel.className).toContain('border-blue-600 bg-blue-50/40');
    expect(fastLabel.className).not.toContain('border-gray-200 bg-white');
    expect(fastLabel.className).not.toContain('opacity-60 cursor-not-allowed');

    expect(qualityLabel.className).toContain(
      'hover:border-blue-400 hover:shadow-sm',
    );
    expect(qualityLabel.className).toContain('border-gray-200 bg-white');
    expect(qualityLabel.className).not.toContain(
      'border-blue-600 bg-blue-50/40',
    );
  });

  it('calls onSelectTier when clicking an unselected available tier', () => {
    const onSelectTier = vi.fn();
    render(
      <TierSelector
        tiers={mockTiers}
        selectedTier="fast"
        onSelectTier={onSelectTier}
      />,
    );

    const qualityRadio = screen.getByRole('radio', { name: /High Quality/i });
    fireEvent.click(qualityRadio);

    expect(onSelectTier).toHaveBeenCalledWith('quality');
  });

  it('disables unavailable tiers, shows fallback text, and prevents selection', () => {
    const onSelectTier = vi.fn();
    const tiersWithUnavailable: TierEstimate[] = [
      mockTiers[0],
      {
        ...mockTiers[1],
        available: false,
        estimate: undefined,
      },
    ];

    render(
      <TierSelector
        tiers={tiersWithUnavailable}
        selectedTier="fast"
        onSelectTier={onSelectTier}
      />,
    );

    expect(screen.getAllByText('Not available')).toHaveLength(1);
    expect(screen.getAllByText('No provider configured')).toHaveLength(1);
    expect(screen.getByText('—')).toBeInTheDocument();

    const fastRadio = screen.getByRole('radio', { name: /Fast/i });
    const qualityRadio = screen.getByRole('radio', { name: /High Quality/i });
    expect(fastRadio).not.toBeDisabled();
    expect(qualityRadio).toBeDisabled();

    const qualityLabel = qualityRadio.closest('label')!;
    expect(qualityLabel.className).toContain('opacity-60 cursor-not-allowed');
    expect(qualityLabel.className).not.toContain('hover:border-blue-400');

    fireEvent.click(qualityRadio);
    expect(onSelectTier).not.toHaveBeenCalled();
  });

  it('shows "No provider configured" when tier is available but model is empty, and does not apply selected active style when selected tier is unavailable', () => {
    const onSelectTier = vi.fn();
    const customTiers: TierEstimate[] = [
      {
        ...mockTiers[0],
        model: undefined,
      },
      {
        ...mockTiers[1],
        available: false,
      },
    ];

    render(
      <TierSelector
        tiers={customTiers}
        selectedTier="quality"
        onSelectTier={onSelectTier}
      />,
    );

    // Both tiers should show "No provider configured" (one has model: undefined, one has available: false)
    expect(screen.getAllByText('No provider configured')).toHaveLength(2);

    const qualityRadio = screen.getByRole('radio', { name: /High Quality/i });
    const qualityLabel = qualityRadio.closest('label')!;
    // Even though quality is selectedTier, it is not available, so it must NOT get border-blue-600
    expect(qualityLabel.className).toContain('border-gray-200 bg-white');
    expect(qualityLabel.className).not.toContain('border-blue-600');
  });

  it('disables all options and applies disabled styles when component disabled prop is true', () => {
    const onSelectTier = vi.fn();
    render(
      <TierSelector
        tiers={mockTiers}
        selectedTier="fast"
        onSelectTier={onSelectTier}
        disabled
      />,
    );

    const fastRadio = screen.getByRole('radio', { name: /Fast/i });
    const qualityRadio = screen.getByRole('radio', { name: /High Quality/i });

    expect(fastRadio).toBeDisabled();
    expect(qualityRadio).toBeDisabled();

    const fastLabel = fastRadio.closest('label')!;
    expect(fastLabel.className).toContain('opacity-60 cursor-not-allowed');
    expect(fastLabel.className).not.toContain('hover:border-blue-400');
    expect(fastLabel.className).not.toContain('border-blue-600');
  });
});
