"use client";

import { useEffect, useRef } from "react";

export function PageViewTracker({
  entityType,
  entitySlug,
}: {
  entityType: "model" | "work" | "research" | "newsroom" | "team";
  entitySlug: string;
}) {
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current || !entitySlug) return;
    sent.current = true;
    fetch("/api/analytics/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity_type: entityType, entity_slug: entitySlug }),
      keepalive: true,
    }).catch(() => {});
  }, [entityType, entitySlug]);

  return null;
}
