"use client";

import { useEffect, useState } from "react";

let hasMountedOnce = false;

export default function PublicTemplate({ children }: { children: React.ReactNode }) {
  const [animate] = useState(() => hasMountedOnce);

  useEffect(() => {
    hasMountedOnce = true;
  }, []);

  return <div className={animate ? "page-enter" : undefined}>{children}</div>;
}
