import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Modal dialog built on the native <dialog> element. Render it only while open.
 *
 * showModal() makes the rest of the page inert, so focus can't leave the dialog and
 * no hand-rolled focus trap (or list of focusable selectors) is needed. Escape fires
 * `cancel`, which we route through onClose so React state stays the source of truth.
 */
export function Modal({ title, onClose, children, footer }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    // Focus the dialog itself so screen readers announce its title first.
    dialog.focus();

    return () => {
      dialog.close();
      // Newer browsers restore focus on close themselves; older ones don't.
      trigger?.focus();
    };
  }, []);

  const handleCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    onClose();
  };

  // Clicks on the ::backdrop target the <dialog> itself; the content wrapper covers
  // the whole dialog box, so clicks inside it never match.
  const handleClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <dialog
      className="modal"
      ref={dialogRef}
      aria-labelledby={titleId}
      tabIndex={-1}
      onCancel={handleCancel}
      onClick={handleClick}
    >
      <div className="modal-content">
        <div className="modal-header">
          <h3 className="modal-title" id={titleId}>
            {title}
          </h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </dialog>
  );
}
