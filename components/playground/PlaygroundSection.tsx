import { InfiniteCollageScroll } from "./InfiniteCollageScroll";

export function PlaygroundSection() {
  return (
    <section id="playground" className="flex flex-col gap-12 md:gap-20 px-6 md:px-0 pt-20 pb-20 scroll-mt-24">
      <h2 className="font-semibold text-[28px] leading-[34px] md:text-[40px] md:leading-[44px] tracking-[-1px] text-main text-center">
        Experiments, art &amp; life
      </h2>
      <div className="md:grid md:grid-cols-8 md:gap-4 w-full max-w-[1728px] mx-auto">
        <div className="relative md:col-start-2 md:col-span-6 h-[min(70svh,560px)] md:h-[min(80svh,820px)]">
          <InfiniteCollageScroll className="rounded-3xl md:rounded-[32px] lg:rounded-[40px]" />
        </div>
      </div>
    </section>
  );
}
