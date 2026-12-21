import { ArrowRight, Check } from 'lucide-react';
import type { OrderView, StepState } from '../../../shared/types';

function StepDot({ index, state }: { index: number; state: StepState }) {
  if (state === 'done') {
    return (
      <span className="step-dot step-dot--done" aria-hidden="true">
        <Check size={14} strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span className={`step-dot step-dot--${state}`} aria-hidden="true">
      {index + 1}
    </span>
  );
}

export function StatusHero({ view }: { view: OrderView }) {
  const { processing } = view;
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const progress = processing.total > 0 ? Math.min(1, processing.done / processing.total) : 0;

  return (
    <section className="hero" aria-labelledby="status-title">
      <div className="hero-top">
        <div className="hero-copy">
          <p className="hero-eyebrow">
            <span className="hero-eyebrow-dot" aria-hidden="true" />
            СТАТУС ЗАЯВКИ
          </p>
          <h2 id="status-title" className="hero-title">
            {processing.heroTitle}
          </h2>
          <p className="hero-body">{processing.heroBody}</p>
          {processing.nextStep ? (
            <p className="hero-next">
              <ArrowRight size={16} aria-hidden="true" />
              <span>{processing.nextStep}</span>
            </p>
          ) : null}
        </div>

        <div
          className="hero-ring"
          role="img"
          aria-label={`Подобрано ${processing.done} из ${processing.total} позиций`}
        >
          <svg viewBox="0 0 164 164" width="164" height="164" aria-hidden="true">
            <circle className="ring-track" cx="82" cy="82" r={radius} />
            <circle
              className="ring-value"
              cx="82"
              cy="82"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              transform="rotate(-90 82 82)"
            />
          </svg>
          <span className="ring-center" aria-hidden="true">
            <span className="ring-num">
              {processing.done} / {processing.total}
            </span>
            <span className="ring-caption">подобрано</span>
          </span>
        </div>
      </div>

      <div className="hero-bars" role="img" aria-label={processing.progressText}>
        <div className="hero-bars-track" aria-hidden="true">
          {Array.from({ length: processing.total }).map((_, index) => (
            <span key={index} className={index < processing.done ? 'is-done' : ''} />
          ))}
        </div>
        <div className="hero-bars-caption" aria-hidden="true">
          <span>Прогресс подбора</span>
          <span className="mono">
            {processing.done} / {processing.total}
          </span>
        </div>
      </div>

      <div className="hero-rule" />

      <ol className="hero-steps" aria-label="Этапы обработки заявки">
        {processing.steps.map((step, index) => (
          <li
            key={step.key}
            className={`hero-step hero-step--${step.state}`}
            aria-current={step.state === 'current' ? 'step' : undefined}
          >
            <StepDot index={index} state={step.state} />
            <span className="hero-step-text">
              <span className="hero-step-label">{step.label}</span>
              <span className="hero-step-detail">
                {step.detail ?? 'Впереди'}
              </span>
            </span>
            {step.state === 'current' ? (
              <span className="hero-step-now" aria-hidden="true">
                СЕЙЧАС
              </span>
            ) : null}
            {index < processing.steps.length - 1 ? (
              <span className="hero-step-line" aria-hidden="true" />
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
