import pool from "../config/database.js";

export async function overview(req, res) {
  const uid = req.user.id;
  const [[props]] = await pool.query("SELECT COUNT(*) n FROM properties WHERE owner_id=?", [uid]);
  const [byStatus] = await pool.query(
    `SELECT o.display_room_status AS status, COUNT(*) AS n
     FROM v_room_overview o JOIN properties p ON p.property_id=o.property_id
     WHERE p.owner_id=? GROUP BY o.display_room_status`, [uid]);
  const rooms = Object.fromEntries(byStatus.map((r) => [r.status, r.n]));
  const total = byStatus.reduce((s, r) => s + r.n, 0);
  const occupied = (rooms.occupied || 0) + (rooms.expiring || 0) + (rooms.expired || 0);

  const [[rev]] = await pool.query(
    `SELECT COALESCE(SUM(pm.amount),0) AS revenue
     FROM payments pm JOIN invoices i ON i.invoice_id=pm.invoice_id
     JOIN contracts c ON c.contract_id=i.contract_id JOIN rooms r ON r.room_id=c.room_id
     JOIN properties p ON p.property_id=r.property_id
     WHERE p.owner_id=? AND pm.paid_at >= DATE_FORMAT(CURRENT_DATE(),'%Y-%m-01')
       AND pm.paid_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE(),'%Y-%m-01'), INTERVAL 1 MONTH)`, [uid]);

  const [[debt]] = await pool.query(
    `SELECT COALESCE(SUM(s.balance),0) AS debt,
            COALESCE(SUM(CURRENT_DATE() > s.due_date),0) AS overdue_count,
            COUNT(*) AS open_count
     FROM v_invoice_summary s JOIN contracts c ON c.contract_id=s.contract_id
     JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id
     WHERE p.owner_id=? AND s.payment_status IN ('unpaid','partially_paid')`, [uid]);

  const [monthly] = await pool.query(
    `SELECT DATE_FORMAT(pm.paid_at,'%Y-%m') AS month, SUM(pm.amount) AS revenue
     FROM payments pm JOIN invoices i ON i.invoice_id=pm.invoice_id
     JOIN contracts c ON c.contract_id=i.contract_id JOIN rooms r ON r.room_id=c.room_id
     JOIN properties p ON p.property_id=r.property_id
     WHERE p.owner_id=? AND pm.paid_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(),'%Y-%m-01'), INTERVAL 5 MONTH)
     GROUP BY month ORDER BY month`, [uid]);

  const [expiring] = await pool.query(
    `SELECT c.contract_id, r.room_name, p.property_name, t.full_name AS tenant_name, c.end_date,
            DATEDIFF(c.end_date, CURRENT_DATE()) AS days_left
     FROM contracts c JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id
     JOIN tenants t ON t.tenant_id=c.tenant_id
     WHERE p.owner_id=? AND c.status='active' AND c.end_date IS NOT NULL
       AND c.end_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 30 DAY)
     ORDER BY c.end_date LIMIT 5`, [uid]);

  const [overdue] = await pool.query(
    `SELECT s.invoice_id, s.invoice_code, s.due_date, s.balance, r.room_name, p.property_name, t.full_name AS tenant_name
     FROM v_invoice_summary s JOIN contracts c ON c.contract_id=s.contract_id
     JOIN rooms r ON r.room_id=c.room_id JOIN properties p ON p.property_id=r.property_id
     JOIN tenants t ON t.tenant_id=c.tenant_id
     WHERE p.owner_id=? AND s.payment_status IN ('unpaid','partially_paid') AND CURRENT_DATE() > s.due_date
     ORDER BY s.due_date LIMIT 5`, [uid]);

  const [roomList] = await pool.query(
    `SELECT o.room_id, o.room_name, p.property_name, t.full_name AS tenant_name, o.display_room_status, o.outstanding_debt
     FROM v_room_overview o JOIN properties p ON p.property_id=o.property_id
     LEFT JOIN tenants t ON t.tenant_id=o.tenant_id
     WHERE p.owner_id=? ORDER BY p.property_name, o.room_name LIMIT 10`, [uid]);

  res.json({
    data: {
      propertyCount: props.n, roomCount: total, occupiedCount: occupied,
      vacantCount: rooms.vacant || 0, holdingCount: rooms.holding || 0,
      maintenanceCount: rooms.maintenance || 0,
      revenueThisMonth: rev.revenue, totalDebt: debt.debt,
      overdueCount: Number(debt.overdue_count), openInvoiceCount: debt.open_count,
      monthlyRevenue: monthly, expiringContracts: expiring, overdueInvoices: overdue, rooms: roomList,
    },
  });
}
