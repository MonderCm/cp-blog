import { useEffect, useState } from "react";

import {
  navigationHash,
  navigationIdFromHash,
  type NavigationId,
} from "@/app/navigation";

export function useHashNavigation() {
  const [activeId, setActiveId] = useState<NavigationId>(() =>
    navigationIdFromHash(window.location.hash),
  );

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, "", navigationHash("contests"));
    }

    const handleHashChange = () => {
      setActiveId(navigationIdFromHash(window.location.hash));
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const navigate = (id: NavigationId) => {
    const hash = navigationHash(id);
    if (window.location.hash === hash) {
      setActiveId(id);
      return;
    }
    window.location.hash = hash;
  };

  return { activeId, navigate };
}
