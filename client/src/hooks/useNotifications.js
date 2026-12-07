import { useCallback, useEffect, useState } from "react";
import { notificationApi } from "../services/stayhubService";

export const REFRESH_EVENT = "stayhub:refresh-notifications";

export default function useNotifications(enabled = true, refreshKey = "", intervalMs = 10000) {
  const [state, setState] = useState({ count: 0, items: [] });
  const load = useCallback(async () => {
    if (document.hidden) return;
    try {
      const r = await notificationApi.list();
      setState(r.data);
    } catch {
    }
  }, []);
  useEffect(() => {
    if (!enabled) return undefined;
    load();
    const t = setInterval(load, intervalMs);
    window.addEventListener(REFRESH_EVENT, load);
    return () => { clearInterval(t); window.removeEventListener(REFRESH_EVENT, load); };
  }, [enabled, intervalMs, load, refreshKey]);
  return state;
}
