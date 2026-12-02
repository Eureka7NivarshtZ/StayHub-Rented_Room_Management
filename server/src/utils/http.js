export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const badRequest = (m) => new HttpError(400, m);
export const notFound = (m = "Không tìm thấy dữ liệu.") => new HttpError(404, m);
export const conflict = (m) => new HttpError(409, m);

const camel = (k) => k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
export function camelize(v) {
  if (Array.isArray(v)) return v.map(camelize);
  if (v && typeof v === "object" && !(v instanceof Date) && !Buffer.isBuffer(v))
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [camel(k), camelize(x)]),
    );
  return v;
}
// Mọi response có trường `data` sẽ được chuyển key snake_case -> camelCase.
export function camelizeResponse(_req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) =>
    json(
      body && typeof body === "object" && "data" in body
        ? { ...body, data: camelize(body.data) }
        : body,
    );
  next();
}
