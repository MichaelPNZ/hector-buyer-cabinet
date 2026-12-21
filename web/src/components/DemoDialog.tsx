import { useEffect, useRef, type MouseEvent } from 'react';
import { X } from 'lucide-react';
import type { ScenarioId } from '../../../shared/types';
import type { OrderView } from '../../../shared/types';

export function DemoDialog({
  open,
  view,
  onClose,
  onSelect,
}: {
  open: boolean;
  view: OrderView;
  onClose: () => void;
  onSelect: (scenario: ScenarioId) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return;
    // Клик по padding внутри прямоугольника диалога — это не клик по backdrop.
    const rect = event.currentTarget.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="demo-dialog"
      aria-labelledby="demo-dialog-title"
      onClose={onClose}
      onClick={handleBackdropClick}
    >
      <div className="demo-dialog-head">
        <div>
          <p className="eyebrow">ДЕМО-РЕЖИМ</p>
          <h2 id="demo-dialog-title" className="demo-dialog-title">
            Состояние заявки
          </h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Закрыть демо-режим">
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <p className="demo-dialog-lead">
        Учебные состояния. Исходная заявка не меняется.
      </p>

      <ul className="demo-list">
        {view.demo.options.map((option) => {
          const active = option.id === view.demo.current;
          return (
            <li key={option.id}>
              <button
                type="button"
                className={`demo-option${active ? ' is-active' : ''}`}
                aria-pressed={active}
                autoFocus={active}
                onClick={() => onSelect(option.id)}
              >
                <span className="demo-radio" aria-hidden="true">
                  {active ? <span className="demo-radio-dot" /> : null}
                </span>
                <span className="demo-option-text">
                  <span className="demo-option-label">{option.label}</span>
                  <span className="demo-option-sub">{option.sublabel}</span>
                </span>
                {active ? <span className="demo-chosen">ВЫБРАНО</span> : null}
              </button>
            </li>
          );
        })}
      </ul>

      <hr className="rule" />

      <div className="demo-dialog-foot">
        <button type="button" className="link-button" onClick={() => onSelect('base')}>
          Сбросить к исходным
        </button>
        <code className="demo-code">?scenario={view.demo.current}</code>
      </div>

      <p className="fine-print fine-print--muted">
        Состояние сохраняется в ссылке.
      </p>
    </dialog>
  );
}
