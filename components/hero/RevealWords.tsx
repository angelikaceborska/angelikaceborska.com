import { Fragment, type CSSProperties } from "react";

/** How many words `RevealWords` splits a text into. */
export const wordCount = (text: string) => text.split(" ").length;

/**
 * A text whose words fade and rise in one after another as the page loads
 * (`.hero-word` in HeroEntrance.css). `from` is the first word's place in the
 * hero's sequence, so the subtitle carries on from the headline. Screen
 * readers get the text whole.
 */
export function RevealWords({ text, from = 0 }: { text: string; from?: number }) {
  return (
    <>
      <span className="sr-only select-none">{text}</span>
      <span aria-hidden>
        {text.split(" ").map((word, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span
              className="hero-word"
              style={{ "--hero-word": from + i } as CSSProperties}
            >
              {word}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}
