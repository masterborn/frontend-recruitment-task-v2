import { ERROR_CODES, type ErrorCode } from '../components/ProductConfigurator/types';

// Typed as Record<ErrorCode, …> so adding a new error code without a message fails to compile.
const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ERROR_CODES.PRICE_CALC_FAILED]:
    "We couldn't calculate the price. Please try again in a moment, or refresh the page if it keeps happening.",
  [ERROR_CODES.NETWORK_TIMEOUT]:
    'Calculating the price is taking longer than usual. Please check your connection and try again.',
  [ERROR_CODES.VALIDATION_CONFLICT]:
    "Some of your selections can't be combined. Please review your options and try again.",
  [ERROR_CODES.DEPENDENCY_MISSING]:
    "One of your add-ons isn't available with your current options. Please review your add-ons.",
  [ERROR_CODES.INVALID_QUANTITY]: 'Please choose a quantity of at least 1.',
  [ERROR_CODES.UNKNOWN]:
    'Something went wrong. Please try again, or contact support if the problem continues.',
};

/**
 * Plain-language message with a next step for an error code. Codes stay internal;
 * unrecognised codes (e.g. new validation codes from the API) get the generic message.
 */
export function getErrorMessage(code: string): string {
  return Object.hasOwn(ERROR_MESSAGES, code)
    ? ERROR_MESSAGES[code as ErrorCode]
    : ERROR_MESSAGES[ERROR_CODES.UNKNOWN];
}
