import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Empty, Input, message } from "antd";
import { SendOutlined } from "@ant-design/icons";
import { chatApi } from "../../services/stayhubService";
import { errMsg, fmtTime } from "../../utils/format";
import { REFRESH_EVENT } from "../../hooks/useNotifications";

const POLL_MS = 3000;

// Chat bằng polling: cứ 3 giây hỏi server tin mới (chỉ tải tin có id lớn hơn tin cuối đã có).
export default function ChatPanel({ requestId, meId, canSendHint = true, onStatus }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [canSend, setCanSend] = useState(canSendHint);
  const lastId = useRef(0);
  const busy = useRef(false);
  const box = useRef(null);

  const poll = useCallback(async () => {
    if (busy.current || document.hidden) return;
    busy.current = true;
    try {
      const r = await chatApi.list(requestId, lastId.current);
      setCanSend(r.canSend);
      onStatus?.(r.status);
      if (r.data.length) {
        lastId.current = r.data[r.data.length - 1].messageId;
        window.dispatchEvent(new Event(REFRESH_EVENT)); // tin vừa được đánh dấu đã đọc -> cập nhật chuông ngay
        setMsgs((cur) => {
          const have = new Set(cur.map((m) => m.messageId));
          return [...cur, ...r.data.filter((m) => !have.has(m.messageId))];
        });
      }
    } catch {
      /* lần sau thử lại */
    } finally {
      busy.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

  useEffect(() => {
    setMsgs([]);
    lastId.current = 0;
    setText("");
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => clearInterval(t);
  }, [requestId, poll]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const r = await chatApi.send(requestId, body);
      setText("");
      setMsgs((cur) => (cur.some((m) => m.messageId === r.data.messageId) ? cur : [...cur, r.data]));
    } catch (e) {
      message.error(errMsg(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "min(62vh, 460px)", minHeight: 320, border: "1px solid #e8edf4", borderRadius: 10, background: "#fff" }}>
      <div ref={box} style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
        {msgs.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có tin nhắn" style={{ margin: "auto" }} />}
        {msgs.map((m) => {
          const mine = m.senderId === meId;
          return (
            <div key={m.messageId} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "78%" }}>
              <div style={{ padding: "8px 12px", borderRadius: 12, whiteSpace: "pre-wrap", wordBreak: "break-word",
                background: mine ? "#2563eb" : "#f2f4f7", color: mine ? "#fff" : "#172033" }}>
                {m.body}
              </div>
              <div style={{ fontSize: 11, color: "#98a2b3", textAlign: mine ? "right" : "left", marginTop: 2 }}>{fmtTime(m.createdAt)}</div>
            </div>
          );
        })}
      </div>
      <div style={{ borderTop: "1px solid #e8edf4", padding: 10, display: "flex", gap: 8 }}>
        {canSend ? (
          <>
            <Input.TextArea value={text} onChange={(e) => setText(e.target.value)} autoSize={{ minRows: 1, maxRows: 4 }}
              placeholder="Nhập tin nhắn (Enter để gửi, Shift+Enter xuống dòng)" maxLength={2000}
              onPressEnter={(e) => { if (!e.shiftKey) { e.preventDefault(); send(); } }} />
            <Button type="primary" icon={<SendOutlined />} loading={sending} onClick={send} />
          </>
        ) : (
          <div style={{ color: "#98a2b3", padding: "4px 6px" }}>Yêu cầu đã kết thúc, không thể gửi thêm tin nhắn.</div>
        )}
      </div>
    </div>
  );
}
