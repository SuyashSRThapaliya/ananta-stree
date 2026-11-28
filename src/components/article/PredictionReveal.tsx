"use client";
import { useId, useState } from "react";

/**
 * Keyboard-accessible prediction-and-reveal exercise.
 * Without JavaScript the answer remains available in a native <details> element.
 */
export function PredictionReveal({ question, options, answer, reveal }: {
  question: string; options: string[]; answer: number; reveal: string;
}) {
  const [choice, setChoice] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const name = useId();
  const correct = options[answer - 1] ?? options[0];
  return (
    <div className="prediction">
      <fieldset>
        <legend>Make a prediction: {question}</legend>
        {options.map((o, i) => (
          <label key={i} className="prediction-option">
            <input type="radio" name={name} value={i + 1} checked={choice === i + 1} onChange={() => setChoice(i + 1)} />
            <span>{o}</span>
          </label>
        ))}
      </fieldset>
      <details open={shown} onToggle={(e) => setShown((e.target as HTMLDetailsElement).open)}>
        <summary>{shown ? "Hide the answer" : "Reveal the answer"}</summary>
        <div className="technical-body" aria-live="polite">
          {choice !== null && (
            <p><strong>{choice === answer ? "Your prediction matches." : "Your prediction differs."}</strong> You chose: {options[choice - 1]}.</p>
          )}
          <p><strong>Answer:</strong> {correct}</p>
          {reveal && <p>{reveal}</p>}
        </div>
      </details>
    </div>
  );
}
