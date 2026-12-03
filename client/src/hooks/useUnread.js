import { useEffect, useState } from "react";
import { chatApi } from "../services/stayhubService";

// Hỏi server định kỳ số tin chưa đọc / yêu cầu chờ duyệt để hiện huy hiệu trên menu.
export default function useUnread(enabled = true, intervalMs = 10000) {
  const [counts, setCounts] = useState({ unreadMessages: 0, pendingRequests: 0 });
  useEffect(() => {
    if (!enabled) return undefined;
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await chatApi.unread();
        if (!stop) setCounts(r.data);
      } catch {
        /* bỏ qua lỗi mạng tạm thời */
      }
    };
    tick();
    const t = setInterval(tick, intervalMs);
    return () => { stop = true; clearInterval(t); };
  }, [enabled, intervalMs]);
  return counts;
}
