import { useCallback, useEffect, useState } from "react";
import { message } from "antd";
import { errMsg } from "../utils/format";

// Tải dữ liệu danh sách; tự tải lại khi `deps` đổi. Trả về [rows, loading, reload].
export default function useLoad(fetcher, deps = [], initial = []) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetcher();
      setData(res.data);
    } catch (e) {
      message.error(errMsg(e, "Không tải được dữ liệu."));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return [data, loading, reload];
}
