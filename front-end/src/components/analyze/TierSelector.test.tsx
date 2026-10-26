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

    fireEvent.click(qualityRadio);
    expect(onSelectTier).not.toHaveBeenCalled();
  });
});
