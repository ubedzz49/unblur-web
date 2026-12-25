"use client";

import { useEffect, useState } from "react";
import { THEMES, isThemeId } from "@/lib/looks";

// The board follows the person's colour theme: dark themes get Excalidraw's dark mode.
export function useBoardTheme(): "light" | "dark" {
  const [mode, setMode] = useState<"light" | "dark">("light");
  useEffect(() => {
    const read = () => {
      const id = document.documentElement.dataset.theme;
      setMode(isThemeId(id) ? THEMES[id].mode : "dark");
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return mode;
}
