/**
 * ProductConfigurator Component
 *
 * The main configurator widget for customizing products.
 * This component handles all product configuration logic including:
 * - Option selection (dropdowns, colors, toggles)
 * - Quantity management
 * - Add-on selection
 * - Price calculation
 * - Draft saving/loading
 * - Share URL generation
 *
 * Author: Marcus (no longer with company)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type {
  Product,
  ProductOption,
  AddOn,
  Configuration,
  PriceBreakdown,
  Draft,
  ValidationResult,
} from './types';
import { ERROR_CODES } from './types';
import { usePriceCalculation } from '../../hooks/usePriceCalculation';
import {
  validateConfiguration,
  saveDraft,
  loadDraft,
  getAllDrafts,
  deleteDraft,
  encodeConfigurationToUrl,
  decodeConfigurationFromUrl,
  generatePreview,
} from '../../services/api';
import {
  formatPrice,
  getAppliedDiscountPercentage,
  getNextDiscountTier,
} from '../../utils/pricing';
import { getErrorMessage } from '../../utils/errorMessages';
import { Modal } from './Modal';
import './styles.css';

interface ProductConfiguratorProps {
  product: Product;
  initialConfiguration?: Partial<Configuration>;
  onConfigurationChange?: (config: Configuration) => void;
  onAddToCart?: (config: Configuration, price: PriceBreakdown) => void;
  readOnly?: boolean;
}

// ============================================================================
// Helper Functions
// ============================================================================

const generateConfigId = (): string => {
  return `config_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

const getDefaultSelections = (product: Product): Record<string, string | number | boolean> => {
  const selections: Record<string, string | number | boolean> = {};

  for (const option of product.options) {
    if (option.defaultValue !== undefined) {
      selections[option.id] = option.defaultValue;
    } else if (option.choices && option.choices.length > 0) {
      const firstAvailable = option.choices.find((c) => c.available);
      if (firstAvailable) {
        selections[option.id] = firstAvailable.value;
      }
    }
  }

  return selections;
};

const isAddOnAvailable = (
  addOn: AddOn,
  selections: Record<string, string | number | boolean>,
): boolean => {
  if (!addOn.dependsOn) return true;

  const dependencyValue = selections[addOn.dependsOn.optionId];
  return dependencyValue === addOn.dependsOn.requiredValue;
};

/**
 * Drops unknown add-ons and add-ons whose dependency isn't met. Drafts and share links
 * are restored as-is and may predate a product catalog change.
 */
const sanitizeAddOns = (
  addOnIds: string[],
  product: Product,
  selections: Record<string, string | number | boolean>,
): string[] =>
  addOnIds.filter((id) => {
    const addOn = product.addOns.find((a) => a.id === id);
    return addOn !== undefined && isAddOnAvailable(addOn, selections);
  });

const readSharedConfiguration = (): Partial<Configuration> | null => {
  const param = new URLSearchParams(window.location.search).get('config');
  return param ? decodeConfigurationFromUrl(param) : null;
};

const formatTimestamp = (isoString: string): string => {
  const date = new Date(isoString);
  return date.toLocaleString();
};

// ============================================================================
// Main Component
// ============================================================================

export const ProductConfigurator: React.FC<ProductConfiguratorProps> = ({
  product,
  initialConfiguration,
  onConfigurationChange,
  onAddToCart,
  readOnly = false,
}) => {
  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------

  // A shared link takes precedence over initialConfiguration. Read once, on the first
  // render, so the widget never flashes the defaults before applying the link.
  const [startingConfig] = useState<Partial<Configuration> | undefined>(
    () => readSharedConfiguration() ?? initialConfiguration,
  );

  // Merged over defaults: options missing from an older link or draft keep their default.
  const [selections, setSelections] = useState<Record<string, string | number | boolean>>(() => ({
    ...getDefaultSelections(product),
    ...startingConfig?.selections,
  }));

  const [selectedAddOns, setSelectedAddOns] = useState<string[]>(() =>
    sanitizeAddOns(startingConfig?.addOns ?? [], product, selections),
  );

  const [quantity, setQuantity] = useState<number>(() => startingConfig?.quantity || 1);

  const [configId] = useState<string>(() => startingConfig?.id || generateConfigId());

  const [isDirty, setIsDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [draftName, setDraftName] = useState('');

  const [showDraftModal, setShowDraftModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);

  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [isValid, setIsValid] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string>(product.imageUrl);

  const [error, setError] = useState<string | null>(null);

  // -------------------------------------------------------------------------
  // Derived State
  // -------------------------------------------------------------------------

  const addOnsById = useMemo(
    () => new Map(product.addOns.map((addOn) => [addOn.id, addOn])),
    [product.addOns],
  );

  // Look up in all add-ons, not only available ones: drafts and share links can
  // restore an add-on whose dependency is no longer met.
  const addOnsPrice = useMemo(
    () =>
      selectedAddOns
        .map((id) => addOnsById.get(id))
        .filter((addOn): addOn is AddOn => Boolean(addOn))
        .map((addOn) => formatPrice(addOn.price, product.currency))
        .join(' + '),
    [selectedAddOns, addOnsById, product.currency],
  );

  // The configuration without the draft name. Price, preview and validation depend on
  // this, so typing a name doesn't re-run any of them.
  const optionsConfig: Configuration = useMemo(
    () => ({
      id: configId,
      productId: product.id,
      selections,
      addOns: selectedAddOns,
      quantity,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [configId, product.id, selections, selectedAddOns, quantity],
  );

  const currentConfig: Configuration = useMemo(
    () => ({ ...optionsConfig, name: draftName || undefined }),
    [optionsConfig, draftName],
  );

  const shareUrl = useMemo(
    () =>
      showShareModal
        ? `${window.location.origin}${window.location.pathname}?config=${encodeConfigurationToUrl(currentConfig)}`
        : '',
    [showShareModal, currentConfig],
  );

  const {
    price,
    formattedTotal,
    isLoading: isPriceLoading,
    error: priceError,
  } = usePriceCalculation(optionsConfig, product);

  const appliedDiscount = getAppliedDiscountPercentage(quantity);
  const nextTier = getNextDiscountTier(quantity);

  // -------------------------------------------------------------------------
  // Effects
  // -------------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const validate = async () => {
      try {
        const result = await validateConfiguration(optionsConfig, product);
        if (!cancelled) {
          setValidation(result);
          setIsValid(true);
        }
      } catch {}
    };

    validate();

    return () => {
      cancelled = true;
    };
  }, [optionsConfig, product]);

  useEffect(() => {
    let cancelled = false;

    const updatePreview = async () => {
      try {
        const preview = await generatePreview(optionsConfig, product);
        if (!cancelled) {
          setPreviewUrl(preview.imageUrl);
        }
      } catch {
        setPreviewUrl(product.imageUrl);
      }
    };

    updatePreview();

    return () => {
      cancelled = true;
    };
  }, [optionsConfig, product]);

  useEffect(() => {
    if (onConfigurationChange) {
      onConfigurationChange(currentConfig);
    }
    setIsDirty(true);
  }, [selections, selectedAddOns, quantity]);

  useEffect(() => {
    if (showDraftModal) {
      getAllDrafts().then(setDrafts);
    }
  }, [showDraftModal]);

  // -------------------------------------------------------------------------
  // Event Handlers
  // -------------------------------------------------------------------------

  const handleOptionChange = useCallback(
    (optionId: string, value: string | number | boolean) => {
      setSelections((prev) => ({
        ...prev,
        [optionId]: value,
      }));

      // Clean up any dependent add-ons whose requirement is no longer met.
      const invalidAddons = new Set(
        product.addOns
          .filter(
            (addOn) =>
              addOn.dependsOn?.optionId === optionId && addOn.dependsOn.requiredValue !== value,
          )
          .map((addOn) => addOn.id),
      );

      if (!invalidAddons.size) {
        return;
      }

      setSelectedAddOns((prev) => prev.filter((addOnId) => !invalidAddons.has(addOnId)));
    },
    [product],
  );

  const handleAddOnToggle = useCallback(
    (addOnId: string) => {
      const addOn = product.addOns.find((a) => a.id === addOnId);
      if (!addOn) return;

      if (!isAddOnAvailable(addOn, selections)) {
        setError(ERROR_CODES.DEPENDENCY_MISSING);
        return;
      }

      setSelectedAddOns((prev) => {
        if (prev.includes(addOnId)) {
          return prev.filter((id) => id !== addOnId);
        } else {
          return [...prev, addOnId];
        }
      });
    },
    [product.addOns, selections],
  );

  const handleQuantityChange = useCallback(
    (newQuantity: number) => {
      const quantityOption = product.options.find((o) => o.type === 'quantity');
      const min = quantityOption?.min ?? 1;
      const max = quantityOption?.max ?? 999;

      const clampedQuantity = Math.max(min, Math.min(max, newQuantity));
      setQuantity(clampedQuantity);
    },
    [product.options],
  );

  const handleSaveDraft = useCallback(async () => {
    try {
      await saveDraft(currentConfig, draftName || 'Untitled Draft');
      setLastSaved(new Date());
      setIsDirty(false);
      setDraftName('');

      setShowDraftModal(false);
    } catch {
      setError(ERROR_CODES.UNKNOWN);
    }
  }, [currentConfig, draftName]);

  const handleLoadDraft = useCallback(
    async (draftId: string) => {
      try {
        const draft = await loadDraft(draftId);
        if (draft) {
          setSelections(draft.configuration.selections);
          setSelectedAddOns(
            sanitizeAddOns(draft.configuration.addOns, product, draft.configuration.selections),
          );
          setQuantity(draft.configuration.quantity);
          setShowDraftModal(false);
          setIsDirty(false);
        }
      } catch {
        setError(ERROR_CODES.UNKNOWN);
      }
    },
    [product],
  );

  const handleDeleteDraft = useCallback(async (draftId: string) => {
    try {
      await deleteDraft(draftId);
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
    } catch {
      setError(ERROR_CODES.UNKNOWN);
    }
  }, []);

  const handleAddToCart = useCallback(() => {
    if (!validation?.valid) {
      setError(validation?.errors[0]?.code || ERROR_CODES.UNKNOWN);
      return;
    }

    if (price && onAddToCart) {
      onAddToCart(currentConfig, price);
    }
  }, [validation, price, currentConfig, onAddToCart]);

  const handleQuickAdd = useCallback(() => {
    // While a new price is loading, `price` still belongs to the previous configuration.
    if (price && !isPriceLoading && onAddToCart) {
      onAddToCart(currentConfig, price);
    }
  }, [price, isPriceLoading, currentConfig, onAddToCart]);

  const handleCopyShareUrl = useCallback(() => {
    navigator.clipboard
      .writeText(shareUrl)
      .then(() => {})
      .catch(() => {
        setError(ERROR_CODES.UNKNOWN);
      });
  }, [shareUrl]);

  const handleDiscardChanges = useCallback(() => {
    setSelections(getDefaultSelections(product));
    setSelectedAddOns([]);
    setQuantity(1);
    setIsDirty(false);
  }, [product]);

  // -------------------------------------------------------------------------
  // Render Helpers
  // -------------------------------------------------------------------------

  const renderSelectOption = (option: ProductOption) => {
    const currentValue = selections[option.id] as string;

    return (
      <div className="option-group" key={option.id}>
        <label className="option-label" htmlFor={`option-${option.id}`}>
          {option.name}
          {option.required && <span className="required">*</span>}
        </label>
        <select
          id={`option-${option.id}`}
          className="option-select"
          value={currentValue || ''}
          onChange={(e) => handleOptionChange(option.id, e.target.value)}
          disabled={readOnly}
        >
          {option.choices?.map((choice) => (
            <option key={choice.id} value={choice.value} disabled={!choice.available}>
              {choice.label}
              {choice.priceModifier !== 0 &&
                ` (${choice.priceModifier > 0 ? '+' : ''}${formatPrice(choice.priceModifier, product.currency)})`}
            </option>
          ))}
        </select>
      </div>
    );
  };

  const renderColorOption = (option: ProductOption) => {
    const currentValue = selections[option.id] as string;

    // Native radios give the APG radio-group behaviour for free: one Tab stop,
    // arrow keys move the selection, and screen readers announce "n of m".
    return (
      <fieldset className="option-group option-fieldset" key={option.id}>
        <legend className="option-label">
          {option.name}
          {option.required && <span className="required">*</span>}
        </legend>
        <div className="color-picker">
          {option.choices?.map((choice) => (
            <label key={choice.id} className="color-swatch-label" title={choice.label}>
              <input
                type="radio"
                className="visually-hidden"
                name={`option-${option.id}`}
                value={choice.value}
                checked={currentValue === choice.value}
                onChange={() => handleOptionChange(option.id, choice.value)}
                disabled={readOnly || !choice.available}
              />
              <span
                className="color-swatch"
                style={{ backgroundColor: choice.colorHex }}
                aria-hidden="true"
              />
              <span className="visually-hidden">
                {choice.label}
                {choice.priceModifier !== 0 &&
                  ` (${choice.priceModifier > 0 ? '+' : ''}${formatPrice(choice.priceModifier, product.currency)})`}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  };

  const renderQuantityOption = (option: ProductOption) => {
    return (
      <div className="option-group" key={option.id}>
        <label className="option-label" htmlFor={`quantity-input`}>
          {option.name}
          {option.required && <span className="required">*</span>}
          {appliedDiscount > 0 && <span className="discount-badge">{appliedDiscount}% OFF</span>}
        </label>
        <div className="quantity-control">
          <button
            className="quantity-btn"
            onClick={() => handleQuantityChange(quantity - 1)}
            disabled={readOnly || quantity <= (option.min ?? 1)}
            aria-label="Decrease quantity"
          >
            −
          </button>
          <input
            id="quantity-input"
            type="number"
            className="quantity-input"
            value={quantity}
            onChange={(e) => handleQuantityChange(parseInt(e.target.value) || 1)}
            min={option.min}
            max={option.max}
            disabled={readOnly}
          />
          <button
            className="quantity-btn"
            onClick={() => handleQuantityChange(quantity + 1)}
            disabled={readOnly || quantity >= (option.max ?? 999)}
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>
        {nextTier && (
          <p className="next-discount-hint">
            Add {nextTier.needed} more for {nextTier.discount}% discount!
          </p>
        )}
      </div>
    );
  };

  const renderToggleOption = (option: ProductOption) => {
    const currentValue = selections[option.id] as boolean;

    return (
      <div className="option-group" key={option.id}>
        <div className="toggle-control">
          {/* A <button> handles Enter/Space and focus natively; it previously had no
              accessible name and ignored readOnly on keyboard input. */}
          <button
            type="button"
            className={`toggle-switch ${currentValue ? 'active' : ''}`}
            onClick={() => handleOptionChange(option.id, !currentValue)}
            role="switch"
            aria-checked={Boolean(currentValue)}
            aria-labelledby={`option-${option.id}-label`}
            disabled={readOnly}
          />
          <span className="toggle-label" id={`option-${option.id}-label`}>
            {option.name}
          </span>
        </div>
      </div>
    );
  };

  const renderOption = (option: ProductOption) => {
    if (option.dependsOn) {
      const depValue = selections[option.dependsOn.optionId];
      if (depValue !== option.dependsOn.requiredValue) {
        return null;
      }
    }

    switch (option.type) {
      case 'select':
        return renderSelectOption(option);
      case 'color':
        return renderColorOption(option);
      case 'quantity':
        return renderQuantityOption(option);
      case 'toggle':
        return renderToggleOption(option);
      default:
        return null;
    }
  };

  const renderAddOn = (addOn: AddOn) => {
    const isSelected = selectedAddOns.includes(addOn.id);
    const isAvailable = isAddOnAvailable(addOn, selections);

    const idPrefix = `addon-${addOn.id}`;

    // The whole row is a <label>, so clicking anywhere toggles the checkbox natively
    // and the checkbox gets an accessible name (it had none before).
    return (
      <label
        key={addOn.id}
        className={`addon-item ${isSelected ? 'selected' : ''} ${!isAvailable ? 'disabled' : ''}`}
      >
        <input
          type="checkbox"
          className="addon-checkbox"
          checked={isSelected}
          onChange={() => handleAddOnToggle(addOn.id)}
          disabled={readOnly || !isAvailable}
          aria-labelledby={`${idPrefix}-name ${idPrefix}-price`}
          aria-describedby={`${idPrefix}-description`}
        />
        <div className="addon-info">
          <div className="addon-name" id={`${idPrefix}-name`}>
            {addOn.name}
          </div>
          <div className="addon-description" id={`${idPrefix}-description`}>
            {addOn.description}
            {!isAvailable && addOn.dependsOn && (
              <span style={{ color: '#e74c3c' }}> (Requires {addOn.dependsOn.optionId})</span>
            )}
          </div>
        </div>
        <div className="addon-price" id={`${idPrefix}-price`}>
          +{formatPrice(addOn.price, product.currency)}
        </div>
      </label>
    );
  };

  const renderPriceBreakdown = () => {
    if (!price) return null;

    return (
      <div className="price-breakdown">
        <div className="price-line">
          <span>Base price</span>
          <span>{formatPrice(price.basePrice, product.currency)}</span>
        </div>

        {price.optionModifiers.map((mod, i) => {
          const option = product.options.find((o) => o.id === mod.optionId);
          return (
            <div className="price-line" key={i}>
              <span>{option?.name || mod.optionId}</span>
              <span>
                {mod.amount >= 0 ? '+' : ''}
                {formatPrice(mod.amount, product.currency)}
              </span>
            </div>
          );
        })}

        {price.addOnCosts.map((cost, i) => {
          const addOn = product.addOns.find((a) => a.id === cost.addOnId);
          return (
            <div className="price-line" key={i}>
              <span>{addOn?.name || cost.addOnId}</span>
              <span>+{formatPrice(cost.amount, product.currency)}</span>
            </div>
          );
        })}

        {quantity > 1 && (
          <div className="price-line">
            <span>Quantity ({quantity}×)</span>
            <span>{formatPrice(price.subtotal, product.currency)}</span>
          </div>
        )}

        {price.quantityDiscount > 0 && (
          <div className="price-line discount">
            <span>Volume discount ({appliedDiscount}%)</span>
            <span>-{formatPrice(price.quantityDiscount, product.currency)}</span>
          </div>
        )}

        <div className="price-line total">
          <span>Total</span>
          <span>{formatPrice(price.total, product.currency)}</span>
        </div>
      </div>
    );
  };

  const renderDraftModal = () => {
    if (!showDraftModal) return null;

    return (
      <Modal title="Saved Drafts" onClose={() => setShowDraftModal(false)}>
        {drafts.length === 0 ? (
          <p>No saved drafts yet.</p>
        ) : (
          <ul className="draft-list">
            {drafts.map((draft) => (
              <li key={draft.id} className="draft-list-item">
                <div>
                  <div className="draft-item-name">{draft.name}</div>
                  <div className="draft-item-date">Saved: {formatTimestamp(draft.savedAt)}</div>
                </div>
                <div>
                  <button
                    className="btn btn-secondary"
                    onClick={() => handleLoadDraft(draft.id)}
                    style={{ marginRight: '8px' }}
                  >
                    Load
                  </button>
                  <button className="btn btn-danger" onClick={() => handleDeleteDraft(draft.id)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div
          style={{
            marginTop: '24px',
            paddingTop: '16px',
            borderTop: '1px solid #eee',
          }}
        >
          <h4>Save Current Configuration</h4>
          <input
            type="text"
            placeholder="Draft name (optional)"
            aria-label="Draft name (optional)"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 12px',
              marginBottom: '12px',
              border: '1px solid #ddd',
              borderRadius: '6px',
            }}
          />
          <button className="btn btn-primary btn-block" onClick={handleSaveDraft}>
            Save Draft
          </button>
        </div>
      </Modal>
    );
  };

  const renderShareModal = () => {
    if (!showShareModal) return null;

    const close = () => setShowShareModal(false);

    return (
      <Modal
        title="Share Configuration"
        onClose={close}
        footer={
          <>
            <button className="btn btn-secondary" onClick={close}>
              Close
            </button>
            <button className="btn btn-primary" onClick={handleCopyShareUrl}>
              Copy Link
            </button>
          </>
        }
      >
        <p>Copy this link to share your configuration:</p>
        <input
          type="text"
          className="share-url-input"
          aria-label="Share link"
          value={shareUrl}
          readOnly
          onClick={(e) => (e.target as HTMLInputElement).select()}
        />
      </Modal>
    );
  };

  // -------------------------------------------------------------------------
  // Main Render
  // -------------------------------------------------------------------------

  return (
    <div className="configurator">
      <div className="configurator-header">
        <div>
          <h1 className="configurator-title">{product.name}</h1>
          <p className="configurator-description">{product.description}</p>
        </div>
        <div className="configurator-actions">
          <button className="btn btn-secondary" onClick={() => setShowDraftModal(true)}>
            Drafts
          </button>
          <button className="btn btn-secondary" onClick={() => setShowShareModal(true)}>
            Share
          </button>
          {isDirty && (
            <button className="btn btn-danger" onClick={handleDiscardChanges}>
              Discard
            </button>
          )}
        </div>
      </div>

      {(error || priceError) && (
        <div className="error-message" role="alert">
          <p className="error-text">{getErrorMessage((error || priceError)!)}</p>
          {/* Price errors clear themselves on the next price update; others need dismissing. */}
          {error && (
            <button
              type="button"
              className="error-dismiss"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
            >
              ×
            </button>
          )}
        </div>
      )}

      {validation?.warnings.map((warning, i) => (
        <div key={i} className="validation-warning">
          {warning.message}
        </div>
      ))}

      <div className="configurator-layout">
        <div className="options-section">
          {product.options.filter((opt) => opt.type !== 'quantity').map(renderOption)}

          {product.options.filter((opt) => opt.type === 'quantity').map(renderOption)}

          {product.addOns.length > 0 && (
            <div className="addons-section">
              <h3 className="addons-title">Add-ons</h3>
              {product.addOns.map(renderAddOn)}
            </div>
          )}
        </div>

        <div className="preview-panel">
          <div className="preview-image-container">
            <img src={previewUrl} alt={`${product.name} preview`} className="preview-image" />
          </div>

          {/* aria-busy holds back announcements while a new price loads, so screen readers
              announce only the final total, not the stale one that is dimmed meanwhile. */}
          <div
            className={`price-display ${isPriceLoading ? 'price-loading' : ''}`}
            aria-busy={isPriceLoading}
          >
            <div className="price-label">Total Price</div>
            <div className="price-value" aria-live="polite">
              {formattedTotal}
            </div>

            {renderPriceBreakdown()}

            <div className="validation-indicator">
              {isValid ? '✓ Configuration validated' : '⏳ Validating…'}
            </div>

            <div className="quick-add-section">
              <button
                className="quick-add-btn"
                onClick={handleQuickAdd}
                disabled={readOnly || !validation?.valid || isPriceLoading}
              >
                ⚡ Quick Add to Cart
              </button>
            </div>
          </div>

          <button
            className="btn btn-success btn-block"
            onClick={handleAddToCart}
            disabled={readOnly || !validation?.valid || isPriceLoading}
          >
            {isPriceLoading ? 'Calculating...' : 'Add to Cart'}
          </button>

          <div className="config-summary">
            <div className="config-summary-title">Your Configuration</div>
            {product.options
              .filter((opt) => opt.type !== 'quantity' && selections[opt.id])
              .map((opt) => {
                const value = selections[opt.id];
                let displayValue: string = String(value);

                if (opt.choices) {
                  const choice = opt.choices.find((c) => c.value === value);
                  displayValue = choice?.label || String(value);
                }

                return (
                  <div key={opt.id} className="config-summary-item">
                    <span>{opt.name}:</span>
                    <span>{displayValue}</span>
                  </div>
                );
              })}
            <div className="config-summary-item">
              <span>Quantity:</span>
              <span>{quantity}</span>
            </div>
            {selectedAddOns.length > 0 && (
              <div className="config-summary-item">
                <span>Add-ons ({selectedAddOns.length}):</span>
                <span>{addOnsPrice}</span>
              </div>
            )}
          </div>

          {lastSaved && (
            <div className="draft-section">
              <div className="draft-header">
                <span className="draft-title">Draft saved</span>
                <span className="draft-saved">Last saved: {lastSaved.toLocaleTimeString()}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {renderDraftModal()}
      {renderShareModal()}
    </div>
  );
};

export default ProductConfigurator;
