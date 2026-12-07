// Thông báo tổng cho chuông cạnh tài khoản: tin nhắn chưa đọc + việc cần xử lý (suy ra từ dữ liệu hiện có).
import pool from "../config/database.js";

const vnd = (n) => `${new Intl.NumberFormat("vi-VN").format(Math.round(n || 0))} ₫`;
const cut = (s, n = 80) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s || "");

async function unreadMessages(userId, linkBase) {
  const [groups] = await pool.query(
    `SELECT m.request_id, COUNT(*) AS n, MAX(m.message_id) AS last_id, MAX(m.created_at) AS last_at,
            r.room_name, p.property_name, su.full_name AS sender_name
     FROM messages m
     JOIN rental_requests rr ON rr.request_id=m.request_id
     JOIN rooms r ON r.room_id=rr.room_id
     JOIN properties p ON p.property_id=r.property_id
     JOIN users su ON su.id=m.sender_id
     WHERE m.read_at IS NULL AND m.sender_id<>? AND (rr.tenant_user_id=? OR p.owner_id=?)
     GROUP BY m.request_id, m.sender_id, r.room_name, p.property_name, su.full_name
     ORDER BY last_id DESC LIMIT 10`,
    [userId, userId, userId]);
  if (!groups.length) return [];
  const [bodies] = await pool.query("SELECT message_id, body FROM messages WHERE message_id IN (?)", [groups.map((g) => g.last_id)]);
  const body = new Map(bodies.map((b) => [b.message_id, b.body]));
  return groups.map((g) => ({
    id: `msg-${g.request_id}`,
    type: "message",
    title: `${g.sender_name} · ${g.property_name} - ${g.room_name}`,
    description: cut(body.get(g.last_id)),
    count: g.n,
    time: g.last_at,
    link: `${linkBase}?open=${g.request_id}`,
  }));
}

async function landlordItems(userId) {
  const items = [];
  const [pending] = await pool.query(
    `SELECT rr.request_id, rr.created_at, r.room_name, p.property_name, tu.full_name AS tenant_name
     FROM rental_requests rr JOIN rooms r ON r.room_id=rr.room_id
     JOIN properties p ON p.property_id=r.property_id JOIN users tu ON tu.id=rr.tenant_user_id
     WHERE p.owner_id=? AND rr.status='pending' ORDER BY rr.created_at DESC LIMIT 10`, [userId]);
  for (const r of pending)
    items.push({ id: `req-${r.request_id}`, type: "request", title: `${r.tenant_name} muốn thuê ${r.property_name} - ${r.room_name}`,
      description: "Yêu cầu thuê mới đang chờ bạn duyệt", count: 1, time: r.created_at, link: `/requests?open=${r.request_id}` });
  items.push(...(await unreadMessages(userId, "/requests")));

  const [[inv]] = await pool.query(
    `SELECT COUNT(*) AS n, COALESCE(SUM(s.balance),0) AS total
     FROM v_invoice_summary s JOIN contracts c ON c.contract_id=s.contract_id
     JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id
     WHERE p.owner_id=? AND s.payment_status IN ('unpaid','partially_paid') AND CURRENT_DATE() > s.due_date`, [userId]);
  if (inv.n > 0)
    items.push({ id: "invoice-overdue", type: "invoice", title: `${inv.n} hóa đơn quá hạn`, description: `Còn phải thu ${vnd(inv.total)}`, count: inv.n, link: "/invoices" });

  const [[ct]] = await pool.query(
    `SELECT COUNT(*) AS n FROM contracts c JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id
     WHERE p.owner_id=? AND c.status='active' AND c.end_date IS NOT NULL AND c.end_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 30 DAY)`, [userId]);
  if (ct.n > 0)
    items.push({ id: "contract-expiring", type: "contract", title: `${ct.n} hợp đồng sắp hết hạn`, description: "Hết hạn trong vòng 30 ngày hoặc đã quá hạn", count: ct.n, link: "/contracts" });
  return items;
}

async function tenantItems(userId) {
  const items = await unreadMessages(userId, "/tenant/requests");
  const [[inv]] = await pool.query(
    `SELECT COUNT(*) AS n, COALESCE(SUM(s.balance),0) AS total, COALESCE(SUM(CURRENT_DATE() > s.due_date),0) AS overdue
     FROM v_invoice_summary s JOIN contracts c ON c.contract_id=s.contract_id JOIN tenants t ON t.tenant_id=c.tenant_id
     WHERE t.user_id=? AND s.payment_status IN ('unpaid','partially_paid') AND s.due_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 3 DAY)`, [userId]);
  if (inv.n > 0)
    items.push({ id: "invoice-due", type: "invoice",
      title: Number(inv.overdue) > 0 ? `${inv.n} hóa đơn quá hạn hoặc sắp đến hạn` : `${inv.n} hóa đơn sắp đến hạn`,
      description: `Cần thanh toán ${vnd(inv.total)}`, count: inv.n, link: "/tenant/rental" });
  const [[ct]] = await pool.query(
    `SELECT COUNT(*) AS n FROM contracts c JOIN tenants t ON t.tenant_id=c.tenant_id
     WHERE t.user_id=? AND c.status='active' AND c.end_date IS NOT NULL AND c.end_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 30 DAY)`, [userId]);
  if (ct.n > 0)
    items.push({ id: "contract-expiring", type: "contract", title: "Hợp đồng của bạn sắp hết hạn", description: "Hết hạn trong vòng 30 ngày", count: ct.n, link: "/tenant/rental" });
  return items;
}

export async function list(req, res) {
  const isLandlord = (req.user.role || "landlord") === "landlord";
  const items = isLandlord ? await landlordItems(req.user.id) : await tenantItems(req.user.id);
  res.json({ data: { count: items.reduce((s, i) => s + i.count, 0), items } });
}
