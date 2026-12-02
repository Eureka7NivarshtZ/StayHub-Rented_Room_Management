import pool from "../config/database.js";
import { withTransaction, getOwnedContract, getOwnedInvoice } from "../utils/db.js";
import { id, num, dateStr, oneOf, optStr, requiredStr, datetime } from "../utils/validate.js";
import { badRequest, conflict } from "../utils/http.js";
import { today, addDays, round2 } from "../utils/dates.js";

const METHODS = ["cash", "bank_transfer", "e_wallet", "other"];

const LIST_SELECT = `
  SELECT s.invoice_id, s.invoice_code, s.contract_id, s.period_start, s.period_end,
         s.issue_date, s.due_date, s.status, s.total_amount, s.paid_amount, s.balance,
         s.payment_status,
         (s.payment_status IN ('unpaid','partially_paid') AND CURRENT_DATE() > s.due_date) AS is_overdue,
         r.room_name, p.property_id, p.property_name, t.full_name AS tenant_name
  FROM v_invoice_summary s
  JOIN contracts c ON c.contract_id=s.contract_id
  JOIN rooms r ON r.room_id=c.room_id
  JOIN properties p ON p.property_id=r.property_id
  JOIN tenants t ON t.tenant_id=c.tenant_id`;

const fix = (r) => ({ ...r, is_overdue: !!r.is_overdue });

/* Tính các dòng hóa đơn cho hợp đồng + kỳ (snapshot đơn giá, số lượng tại thời điểm lập). */
async function buildLines(db, contract, periodStart, periodEnd) {
  const lines = [{
    serviceId: null, readingId: null,
    itemName: `Tiền phòng ${contract.room_name}`, unit: "tháng",
    quantity: contract.billing_cycle_months, unitPrice: contract.rent_amount,
  }];
  const warnings = [];
  const [services] = await db.query(
    "SELECT * FROM services WHERE property_id=? AND is_active=1 ORDER BY service_id", [contract.property_id]);
  for (const s of services) {
    if (s.calc_type === "fixed") {
      lines.push({ serviceId: s.service_id, readingId: null, itemName: s.service_name,
        unit: s.unit, quantity: contract.billing_cycle_months, unitPrice: s.unit_price });
      continue;
    }
    const [readings] = await db.query(
      `SELECT ur.* FROM utility_readings ur
       WHERE ur.room_id=? AND ur.service_id=? AND ur.period_start>=? AND ur.period_end<=?
         AND NOT EXISTS (SELECT 1 FROM invoice_items ii JOIN invoices i2 ON i2.invoice_id=ii.invoice_id
                         WHERE ii.reading_id=ur.reading_id AND i2.status<>'cancelled')
       ORDER BY ur.period_start`,
      [contract.room_id, s.service_id, periodStart, periodEnd]);
    if (!readings.length) { warnings.push(`Chưa có chỉ số "${s.service_name}" trong kỳ này.`); continue; }
    for (const rd of readings)
      lines.push({ serviceId: s.service_id, readingId: rd.reading_id,
        itemName: `${s.service_name} (${rd.previous_reading} → ${rd.current_reading})`,
        unit: s.unit, quantity: rd.consumption, unitPrice: s.unit_price });
  }
  return { lines, warnings };
}

function extraLines(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((x, i) => ({
    serviceId: null, readingId: null,
    itemName: requiredStr(x.itemName, `tên khoản thu #${i + 1}`, 150),
    unit: optStr(x.unit, "Đơn vị", 30) || "lần",
    quantity: num(x.quantity, "số lượng", { def: 1, max: 1e9 }),
    unitPrice: num(x.unitPrice, "đơn giá", { max: 1e10 }),
  }));
}

function period(q) {
  const start = dateStr(q.periodStart, "đầu kỳ");
  const end = dateStr(q.periodEnd, "cuối kỳ");
  if (end < start) throw badRequest("Cuối kỳ phải sau đầu kỳ.");
  return [start, end];
}

async function totals(db, invoiceId) {
  const [rows] = await db.query(
    `SELECT COALESCE((SELECT SUM(amount) FROM invoice_items WHERE invoice_id=?),0) AS total,
            COALESCE((SELECT SUM(amount) FROM payments WHERE invoice_id=?),0) AS paid`,
    [invoiceId, invoiceId]);
  return { total: round2(rows[0].total), paid: round2(rows[0].paid) };
}

// Đồng bộ cột invoices.status theo tổng thu (trong cùng transaction).
async function syncStatus(conn, invoiceId) {
  const { total, paid } = await totals(conn, invoiceId);
  const status = paid <= 0 ? "unpaid" : paid >= total ? "paid" : "partially_paid";
  await conn.query("UPDATE invoices SET status=? WHERE invoice_id=? AND status<>'cancelled'", [status, invoiceId]);
}

export async function detail(db, ownerId, invoiceId) {
  await getOwnedInvoice(db, ownerId, invoiceId);
  const [[inv]] = await db.query(
    `${LIST_SELECT.replace("t.full_name AS tenant_name", "t.full_name AS tenant_name, t.phone AS tenant_phone, c.billing_cycle_months")}
     WHERE s.invoice_id=?`, [invoiceId]);
  const [[note]] = await db.query("SELECT note FROM invoices WHERE invoice_id=?", [invoiceId]);
  const [items] = await db.query(
    "SELECT invoice_item_id, service_id, reading_id, item_name, unit, quantity, unit_price, amount FROM invoice_items WHERE invoice_id=? ORDER BY invoice_item_id", [invoiceId]);
  const [payments] = await db.query(
    "SELECT payment_id, paid_at, amount, method, reference_code, note FROM payments WHERE invoice_id=? ORDER BY paid_at, payment_id", [invoiceId]);
  return { ...fix(inv), note: note.note, items, payments };
}

export async function list(req, res) {
  const where = ["p.owner_id=?"];
  const args = [req.user.id];
  const { paymentStatus, propertyId, contractId, month, overdue } = req.query;
  if (paymentStatus) { where.push("s.payment_status=?"); args.push(String(paymentStatus)); }
  if (propertyId) { where.push("p.property_id=?"); args.push(id(propertyId)); }
  if (contractId) { where.push("s.contract_id=?"); args.push(id(contractId)); }
  if (month) { where.push("DATE_FORMAT(s.period_start,'%Y-%m')=?"); args.push(String(month)); }
  if (overdue === "1") where.push("s.payment_status IN ('unpaid','partially_paid') AND CURRENT_DATE() > s.due_date");
  const [rows] = await pool.query(`${LIST_SELECT} WHERE ${where.join(" AND ")} ORDER BY s.period_start DESC, s.invoice_id DESC`, args);
  res.json({ data: rows.map(fix) });
}

export async function getOne(req, res) {
  res.json({ data: await detail(pool, req.user.id, id(req.params.id)) });
}

export async function preview(req, res) {
  const contract = await getOwnedContract(pool, req.user.id, id(req.query.contractId, "hợp đồng"));
  const [start, end] = period(req.query);
  const { lines, warnings } = await buildLines(pool, contract, start, end);
  const total = round2(lines.reduce((s, l) => s + round2(l.quantity * l.unitPrice), 0));
  res.json({ data: { lines: lines.map((l) => ({ ...l, amount: round2(l.quantity * l.unitPrice) })), warnings, total } });
}

export async function create(req, res) {
  const cid = id(req.body.contractId, "hợp đồng");
  const [start, end] = period(req.body);
  const issue = dateStr(req.body.issueDate, "ngày lập", { required: false }) || today();
  const due = dateStr(req.body.dueDate, "hạn thanh toán", { required: false }) || addDays(issue, 7);
  if (due < issue) throw badRequest("Hạn thanh toán phải sau ngày lập.");
  const note = optStr(req.body.note, "Ghi chú", 500);
  const extras = extraLines(req.body.extraItems);

  const invoiceId = await withTransaction(async (conn) => {
    const c = await getOwnedContract(conn, req.user.id, cid, true);
    if (!["active", "ended"].includes(c.status))
      throw conflict("Chỉ lập hóa đơn cho hợp đồng đang thuê hoặc đã kết thúc.");
    if (end < c.start_date || start > (c.end_date || "9999-12-31"))
      throw badRequest("Kỳ thu nằm ngoài thời hạn hợp đồng.");
    const { lines } = await buildLines(conn, c, start, end);
    const all = [...lines, ...extras];
    const total = all.reduce((s, l) => s + round2(l.quantity * l.unitPrice), 0);
    if (total <= 0) throw badRequest("Hóa đơn phải có tổng tiền lớn hơn 0.");
    const code = `HD${start.slice(0, 4)}${start.slice(5, 7)}-${String(cid).padStart(4, "0")}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    let invId;
    try {
      const [r] = await conn.query(
        "INSERT INTO invoices(invoice_code,contract_id,period_start,period_end,issue_date,due_date,status,note) VALUES(?,?,?,?,?,?,'unpaid',?)",
        [code, cid, start, end, issue, due, note]);
      invId = r.insertId;
    } catch (e) {
      if (e.code === "ER_DUP_ENTRY") throw conflict("Hợp đồng này đã có hóa đơn cho đúng kỳ này.");
      throw e;
    }
    await conn.query(
      "INSERT INTO invoice_items(invoice_id,service_id,reading_id,item_name,unit,quantity,unit_price) VALUES ?",
      [all.map((l) => [invId, l.serviceId, l.readingId, l.itemName, l.unit, l.quantity, l.unitPrice])]);
    return invId;
  });
  res.status(201).json({ message: "Đã lập hóa đơn.", data: await detail(pool, req.user.id, invoiceId) });
}

export async function update(req, res) {
  const iid = id(req.params.id);
  await withTransaction(async (conn) => {
    const inv = await getOwnedInvoice(conn, req.user.id, iid, true);
    if (inv.status === "cancelled") throw conflict("Hóa đơn đã hủy.");
    const issue = dateStr(req.body.issueDate, "ngày lập", { required: false }) || inv.issue_date;
    const due = dateStr(req.body.dueDate, "hạn thanh toán", { required: false }) || inv.due_date;
    if (due < issue) throw badRequest("Hạn thanh toán phải sau ngày lập.");
    await conn.query("UPDATE invoices SET issue_date=?, due_date=?, note=? WHERE invoice_id=?",
      [issue, due, optStr(req.body.note, "Ghi chú", 500), iid]);
  });
  res.json({ message: "Đã cập nhật hóa đơn.", data: await detail(pool, req.user.id, iid) });
}

export async function addItem(req, res) {
  const iid = id(req.params.id);
  const [item] = extraLines([req.body]);
  await withTransaction(async (conn) => {
    const inv = await getOwnedInvoice(conn, req.user.id, iid, true);
    if (inv.status === "cancelled") throw conflict("Hóa đơn đã hủy.");
    await conn.query(
      "INSERT INTO invoice_items(invoice_id,item_name,unit,quantity,unit_price) VALUES(?,?,?,?,?)",
      [iid, item.itemName, item.unit, item.quantity, item.unitPrice]);
    await syncStatus(conn, iid);
  });
  res.status(201).json({ message: "Đã thêm khoản thu.", data: await detail(pool, req.user.id, iid) });
}

export async function removeItem(req, res) {
  const iid = id(req.params.id);
  const itemId = id(req.params.itemId);
  await withTransaction(async (conn) => {
    const inv = await getOwnedInvoice(conn, req.user.id, iid, true);
    if (inv.status === "cancelled") throw conflict("Hóa đơn đã hủy.");
    const [del] = await conn.query("DELETE FROM invoice_items WHERE invoice_item_id=? AND invoice_id=?", [itemId, iid]);
    if (!del.affectedRows) throw badRequest("Không tìm thấy khoản thu.");
    const { total, paid } = await totals(conn, iid);
    if (total <= 0) throw conflict("Hóa đơn phải còn ít nhất một khoản thu > 0.");
    if (paid > total) throw conflict("Không thể xóa: tổng đã thu sẽ vượt tổng hóa đơn.");
    await syncStatus(conn, iid);
  });
  res.json({ message: "Đã xóa khoản thu.", data: await detail(pool, req.user.id, iid) });
}

export async function addPayment(req, res) {
  const iid = id(req.params.id);
  const amount = round2(num(req.body.amount, "số tiền thu", { min: 0.01, max: 1e10 }));
  const method = oneOf(req.body.method, METHODS, "Phương thức thanh toán", "cash");
  const paidAt = datetime(req.body.paidAt, "Thời điểm thu");
  const ref = optStr(req.body.referenceCode, "Mã tham chiếu", 100);
  const note = optStr(req.body.note, "Ghi chú", 500);
  await withTransaction(async (conn) => {
    const inv = await getOwnedInvoice(conn, req.user.id, iid, true); // khóa hóa đơn
    if (inv.status === "cancelled") throw conflict("Hóa đơn đã hủy, không thể thu tiền.");
    const { total, paid } = await totals(conn, iid);
    const balance = round2(total - paid);
    if (balance <= 0) throw conflict("Hóa đơn đã được thanh toán đủ.");
    if (amount > balance)
      throw badRequest(`Số tiền thu vượt quá số còn lại (${balance.toLocaleString("vi-VN")} ₫).`);
    try {
      await conn.query(
        "INSERT INTO payments(invoice_id,paid_at,amount,method,reference_code,note) VALUES(?,COALESCE(?,NOW()),?,?,?,?)",
        [iid, paidAt, amount, method, ref, note]);
    } catch (e) {
      if (e.code === "ER_DUP_ENTRY") throw conflict("Mã tham chiếu này đã được dùng cho một giao dịch khác.");
      throw e;
    }
    await syncStatus(conn, iid);
  });
  res.status(201).json({ message: "Đã ghi nhận thanh toán.", data: await detail(pool, req.user.id, iid) });
}

export async function cancel(req, res) {
  const iid = id(req.params.id);
  await withTransaction(async (conn) => {
    const inv = await getOwnedInvoice(conn, req.user.id, iid, true);
    if (inv.status === "cancelled") throw conflict("Hóa đơn đã hủy trước đó.");
    const { paid } = await totals(conn, iid);
    if (paid > 0) throw conflict("Hóa đơn đã có thanh toán nên không thể hủy.");
    await conn.query("UPDATE invoices SET status='cancelled' WHERE invoice_id=?", [iid]);
  });
  res.json({ message: "Đã hủy hóa đơn.", data: await detail(pool, req.user.id, iid) });
}
