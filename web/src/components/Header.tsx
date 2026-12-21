import { ChevronDown, FlaskConical } from 'lucide-react';

export function Header({
  onOpenDemo,
  demoActive,
}: {
  onOpenDemo: () => void;
  demoActive: boolean;
}) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="logo" href="/" title="К исходной заявке">
          <span className="logo-mark" aria-hidden="true">Г</span>
          <span className="logo-text">
            <span className="logo-name">Гектор</span>
            <span className="logo-sub">кабинет покупателя</span>
          </span>
        </a>

        <nav className="header-nav" aria-label="Разделы страницы">
          <a href="#positions">Позиции</a>
          <a href="#invoice">Счёт</a>
          <a href="#requisites">Реквизиты</a>
        </nav>

        <div className="header-actions">
          <span className="header-badge">Учебный прототип</span>
          <button
            type="button"
            className={`demo-trigger${demoActive ? ' is-active' : ''}`}
            onClick={onOpenDemo}
            aria-haspopup="dialog"
            aria-label="Демо-режим: выбрать состояние заявки"
            title="Демо-режим"
          >
            <FlaskConical size={14} aria-hidden="true" />
            <span>Демо-режим</span>
            <ChevronDown size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
