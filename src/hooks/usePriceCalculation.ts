import { useEffect, useState } from 'react';
import type {
  Configuration,
  ErrorCode,
  PriceBreakdown,
  Product,
} from '../components/ProductConfigurator/types';
import { ERROR_CODES } from '../components/ProductConfigurator/types';
import { calculatePrice } from '../services/api';

const PRICE_PLACEHOLDER = '—';

interface UsePriceCalculationResult {
  price: PriceBreakdown | null;
  formattedTotal: string;
  isLoading: boolean;
  error: ErrorCode | null;
}

interface PriceResult {
  /** The configuration this result was calculated for. */
  config: Configuration;
  price: PriceBreakdown | null;
  formattedTotal: string;
  error: ErrorCode | null;
}

/**
 * Fetches the price for the current configuration.
 *
 * Every config change aborts the in-flight request, so a slow response for an
 * older config can never overwrite the price of the current one. While a new
 * price is loading, the previous result stays available (the UI dims it).
 *
 * `config` is compared by reference — pass a memoized object that only changes
 * when price-relevant fields change.
 */
export function usePriceCalculation(
  config: Configuration | null,
  product: Product,
): UsePriceCalculationResult {
  const [result, setResult] = useState<PriceResult | null>(null);

  useEffect(() => {
    if (!config) {
      return;
    }

    const controller = new AbortController();

    calculatePrice(config, product, controller.signal)
      .then((response) => {
        // abort() is only a request to stop — don't rely on calculatePrice honouring
        // the signal at every step; never apply a response for a superseded config.
        if (controller.signal.aborted) {
          return;
        }

        setResult({
          config,
          price: response.breakdown,
          formattedTotal: response.formattedTotal,
          error: null,
        });
      })
      .catch(() => {
        // Aborting rejects the request — that's a cancellation, not an error to show.
        if (controller.signal.aborted) {
          return;
        }

        setResult({
          config,
          price: null,
          formattedTotal: PRICE_PLACEHOLDER,
          error: ERROR_CODES.PRICE_CALC_FAILED,
        });
      });

    return () => controller.abort();
  }, [config, product]);

  if (!config) {
    return { price: null, formattedTotal: PRICE_PLACEHOLDER, isLoading: false, error: null };
  }

  // Loading is derived rather than stored: we're loading whenever the latest
  // result doesn't belong to the current config.
  const isLoading = result?.config !== config;

  return {
    price: result?.price ?? null,
    formattedTotal: result?.formattedTotal ?? PRICE_PLACEHOLDER,
    isLoading,
    error: isLoading ? null : (result?.error ?? null),
  };
}
