/** 10x10 pixel-aligned window glyphs. They use currentColor so they follow the button state. */
const base = {
  width: 10,
  height: 10,
  viewBox: "0 0 10 10",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1,
  shapeRendering: "crispEdges" as const,
  "aria-hidden": true,
  focusable: false,
};

export const MinimizeIcon = () => (
  <svg {...base}>
    <path d="M0 5.5h10" />
  </svg>
);

export const MaximizeIcon = () => (
  <svg {...base}>
    <rect x="0.5" y="0.5" width="9" height="9" />
  </svg>
);

export const RestoreIcon = () => (
  <svg {...base}>
    <rect x="0.5" y="2.5" width="7" height="7" />
    <path d="M2.5 2.5v-2h7v7h-2" />
  </svg>
);

export const CloseIcon = () => (
  <svg {...base} shapeRendering="auto">
    <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />
  </svg>
);
