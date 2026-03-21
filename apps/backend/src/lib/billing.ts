import type { BillingConfig } from '@prisma/client';

export interface CalculateResult {
  amountRub: number;
  grantedDays: number;
}

export function calculateSubscription(
  config: BillingConfig,
  unit: 'day' | 'month',
  quantity: number
): CalculateResult {
  if (unit === 'day') {
    if (!config.daysEnabled) {
      throw new Error('Days mode is disabled');
    }
    if (quantity < config.minDays || quantity > config.maxDays) {
      throw new Error(`Quantity must be between ${config.minDays} and ${config.maxDays}`);
    }
    return {
      amountRub: quantity * config.pricePerDayRub,
      grantedDays: quantity,
    };
  }

  if (unit === 'month') {
    if (!config.monthsEnabled) {
      throw new Error('Months mode is disabled');
    }
    if (quantity < config.minMonths || quantity > config.maxMonths) {
      throw new Error(`Quantity must be between ${config.minMonths} and ${config.maxMonths}`);
    }

    let amountRub = quantity * config.pricePerMonthRub;

    if (quantity >= 12 && config.discount12Months != null) {
      amountRub = Math.round(amountRub * (1 - config.discount12Months / 100));
    } else if (quantity >= 6 && config.discount6Months != null) {
      amountRub = Math.round(amountRub * (1 - config.discount6Months / 100));
    } else if (quantity >= 3 && config.discount3Months != null) {
      amountRub = Math.round(amountRub * (1 - config.discount3Months / 100));
    }

    return {
      amountRub,
      grantedDays: quantity * 30,
    };
  }

  throw new Error('Invalid unit');
}
