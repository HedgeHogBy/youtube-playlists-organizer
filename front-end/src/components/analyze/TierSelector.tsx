'use client';

import * as React from 'react';
import type { TierId, TierEstimate } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

export type TierEstimateItem = TierEstimate;

export interface TierSelectorProps {
  /** List of tier estimates and availability */
  tiers: TierEstimate[];
  /** Currently selected tier */
  selectedTier: TierId;
  /** Callback when user selects a tier */
  onSelectTier: (tier: TierId) => void;
  /** Whether the selector is disabled */
  disabled?: boolean;
}

/**
 * Accessible Radio Group cards for selecting categorization tier (Fast vs High Quality)
 * Requirements: 1.1, 1.2
 */
export function TierSelector({
  tiers,
  selectedTier,
  onSelectTier,
  disabled = false,
}: TierSelectorProps) {
  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="text-sm font-semibold text-gray-900 mb-2">
        Choose Categorization Tier
      </legend>
      <div
        role="radiogroup"
        aria-label="Categorization tiers"
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        {tiers.map((item) => {
          const isSelected = selectedTier === item.tier;
          const isAvailable = item.available && !disabled;
          const inputId = `tier-option-${item.tier}`;

          return (
            <label
              key={item.tier}
              htmlFor={inputId}
              className={cn(
                'relative flex flex-col justify-between p-4 sm:p-5 rounded-xl border-2 transition-all cursor-pointer select-none',
                isAvailable
                  ? 'hover:border-blue-400 hover:shadow-sm'
                  : 'opacity-60 cursor-not-allowed bg-gray-50/70',
                isSelected && isAvailable
                  ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20 shadow-sm'
                  : 'border-gray-200 bg-white',
              )}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    id={inputId}
                    name="categorization-tier"
                    value={item.tier}
                    checked={isSelected}
                    disabled={!item.available || disabled}
                    onChange={() => {
                      if (item.available && !disabled) {
                        onSelectTier(item.tier);
                      }
                    }}
                    className="mt-1 h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                    aria-describedby={`${inputId}-desc`}
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900 text-base">
                        {item.label}
                      </span>
                      {item.tier === 'fast' && (
                        <Badge
                          variant="secondary"
                          className="bg-emerald-100 text-emerald-800 border-emerald-200"
                        >
                          High Speed
                        </Badge>
                      )}
                      {item.tier === 'quality' && (
                        <Badge
                          variant="secondary"
                          className="bg-purple-100 text-purple-800 border-purple-200"
                        >
                          Richer Context
                        </Badge>
                      )}
                      {!item.available && (
                        <Badge variant="destructive" className="text-xs">
                          Not available
                        </Badge>
                      )}
                    </div>
                    <p
                      id={`${inputId}-desc`}
                      className="text-xs sm:text-sm text-gray-600 mt-1"
                    >
                      {item.description}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-auto border-t border-gray-100 flex items-center justify-between text-xs sm:text-sm">
                <div className="text-gray-500">
                  {item.available && item.model ? (
                    <span>
                      Model:{' '}
                      <span className="font-medium text-gray-700">
                        {item.model}
                      </span>
                    </span>
                  ) : (
                    <span>No provider configured</span>
                  )}
                </div>
                <div>
                  {item.estimate ? (
                    <div className="text-right">
                      <span className="font-bold text-gray-900 text-sm sm:text-base">
                        ${item.estimate.estimatedCostUsd.toFixed(4)}
                      </span>
                      <span className="text-gray-500 text-xs ml-1">
                        (~{item.estimate.totalTokens.toLocaleString()} tokens)
                      </span>
                    </div>
                  ) : (
                    <span className="text-gray-400 font-medium">—</span>
                  )}
                </div>
              </div>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
