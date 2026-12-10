/** Add a tool here and render it in App. Order sets the ctrl+number shortcuts. */
export const PAGES = [
  { id: "overview", title: "overview", group: "this pc", icon: "M3 11.5 12 4l9 7.5M5.5 10v10h13V10" },
  { id: "health", title: "health", group: "this pc", icon: "M3 12h4l2.5-7 5 14 2.5-7h4" },
  { id: "processes", title: "processes", group: "this pc", icon: "M4 6h16M4 12h16M4 18h10" },
  { id: "history", title: "history", group: "this pc", icon: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18" },
  { id: "pc", title: "pc info", group: "this pc", icon: "M4 5h16v11H4zM9 20h6M12 16v4" },
  { id: "network", title: "network", group: "internet", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" },
  { id: "speed", title: "speed test", group: "internet", icon: "M4 17a9 9 0 1 1 16 0M12 15l4-5" },
  { id: "storage", title: "storage", group: "tools", icon: "M4 5h16v6H4zM4 13h16v6H4zM7 8h.01M7 16h.01" },
  { id: "startup", title: "startup apps", group: "tools", icon: "M12 3v8M7 6a8 8 0 1 0 10 0" },
  { id: "apps", title: "apps", group: "tools", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { id: "tools", title: "converters", group: "tools", icon: "M4 8h13l-3-3M20 16H7l3 3" },
  { id: "settings", title: "settings", group: "", icon: "M4 8h9M17 8h3M4 16h3M11 16h9M15 5.5v5M9 13.5v5" },
] as const;

export type PageId = (typeof PAGES)[number]["id"];

export const Icon = ({ path }: { path: string }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);
