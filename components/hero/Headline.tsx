import { RevealWords } from "./RevealWords";

export const HEADLINE = "Lead Product Designer for complex products.";

export function Headline() {
  return (
    <h1 className="font-semibold text-[28px] leading-[30px] md:text-[40px] md:leading-[42px] lg:text-[48px] lg:leading-[56px] tracking-[-1px] text-main">
      <RevealWords text={HEADLINE} />
    </h1>
  );
}
