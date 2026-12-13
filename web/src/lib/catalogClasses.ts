// Tailwind class strings shared by the discovery, management and dashboard screens.
export const catalogPage = '@container mx-auto max-w-[84rem] p-[clamp(1rem,3vw,2rem)]';
export const catalogHeading = 'mb-4 flex flex-wrap items-center justify-between gap-[0.65rem]';
export const catalogTitle = 'text-[1.75rem] font-[750] tracking-tight';
export const catalogResults =
  'mb-4 flex flex-wrap items-center justify-between gap-[0.65rem] text-[0.875rem] text-muted';
export const catalogActions = 'mt-[0.875rem] flex flex-wrap items-center gap-[0.65rem]';
export const panel = 'rounded-panel border border-line bg-white';
export const catalogFeedback = `${panel} p-4 [&_button]:mt-[0.875rem] [&_[role=alert]]:text-danger`;

const buttonBase =
  'min-h-11 rounded-control border border-violet px-[0.875rem] py-[0.625rem] text-[0.875rem] font-[650]';
export const catalogPrimary =
  `${buttonBase} bg-violet text-white not-disabled:hover:bg-violet-dark disabled:border-[#e0d9ec] disabled:bg-[#e0d9ec] disabled:text-muted`;
export const catalogSecondary = `${buttonBase} text-violet hover:bg-lavender`;

// Small rounded label used for applied filters and event categories.
export const chip =
  'max-w-full rounded-full bg-[#f0e8fe] px-[0.6rem] py-1 text-[0.75rem] font-[650] text-[#382166] [overflow-wrap:anywhere]';

// Responsive card grid: one column, two from 30rem and three from 59rem of container width.
export const eventGrid = 'grid gap-[0.875rem] @[30rem]:grid-cols-2 @[59rem]:grid-cols-3';
