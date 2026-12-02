"use client";

import { useEffect } from "react";

// "Back to menu" on a SOP links to /menus#item-…; scroll that drink into view.
export function ScrollToMenuItem() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id.startsWith("item-")) document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, []);
  return null;
}
