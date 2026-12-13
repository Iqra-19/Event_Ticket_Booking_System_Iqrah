// Tailwind class strings shared by the booking and dashboard screens.

// Outlined action button used for retry and cancel actions on booking screens.
export const bookingButton =
  'inline-flex min-h-11 items-center rounded-control border border-violet px-[0.875rem] py-[0.45rem] text-[0.875rem] font-[650] text-violet not-disabled:hover:bg-lavender disabled:border-[#d6cde5] disabled:text-[#655776]';

// Filled destructive button for confirming a cancellation.
export const bookingDanger =
  'inline-flex min-h-11 items-center rounded-control border border-danger bg-danger px-[0.875rem] py-[0.45rem] text-[0.875rem] font-[650] text-white not-disabled:hover:bg-danger-dark';

// Inline error text under a booking field or row.
export const bookingError = 'basis-full text-[0.875rem] text-danger';

// Panel shown for loading, error and empty booking history states.
export const bookingFeedback =
  'rounded-panel border border-line bg-white p-4 [&_[role=alert]]:text-[0.875rem] [&_[role=alert]]:text-danger';

// Stepper control pieces: the buttons and number input share a border and height.
export const stepperEdge = 'min-h-11 border border-[#a895c6] text-center';
