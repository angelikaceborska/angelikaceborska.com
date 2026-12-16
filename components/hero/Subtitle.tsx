import { RevealWords } from "./RevealWords";

const SUBTITLE =
  "I design the systems behind the screens — architecture, defaults, and rules shaped by research and built for production.";

/** `from`: how many words come before it in the hero's entrance. */
export function Subtitle({ from }: { from: number }) {
  return (
    <p className="font-semibold text-[28px] leading-[30px] md:text-[40px] md:leading-[42px] lg:text-[48px] lg:leading-[56px] tracking-[-1px] text-[#A1A1A1]">
      <RevealWords text={SUBTITLE} from={from} />
    </p>
  );
}
