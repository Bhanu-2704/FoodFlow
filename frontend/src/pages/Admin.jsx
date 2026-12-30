import { useState } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
const Distribution = lazy(() => import("../components/Distribution"));
import { Database, Server, Monitor } from "lucide-react";
import { O, P, useRead, request, byOrder } from "../api";
import {
  State,
  Metrics,
  Badge,
  date,
  money,
  label,
} from "../components/common";
import { flow } from "./Orders";
const services = ["restaurant", "order", "payment"];
async function probe(service, path) {
  const start = performance.now();
  try {
    const data = await request(
      "/" + service + "/" + path,
      "GET",
      undefined,
      6500,
    );
    return {
      ok: data.status === (path === "health" ? "healthy" : "ready"),
      ms: Math.round(performance.now() - start),
    };
  } catch (e) {
    return { ok: false, dbDown: e.response?.data?.database === "disconnected" };
  }
}
function Service({ name, i, diagram }) {
  const { data } = useQuery({
    queryKey: ["probe", name],
    refetchInterval: 8000,
    queryFn: async ({ client, queryKey }) => {
      const [h, r] = await Promise.all(
        ["health", "ready"].map((path) => probe(name, path)),
      );
      return {
        h,
        r,
        last: h.ok && r.ok ? Date.now() : client.getQueryData(queryKey)?.last,
      };
    },
  });
  const status = !data
    ? "CHECKING"
    : !data.h.ok
      ? "SERVICE UNREACHABLE"
      : data.r.ok
        ? "HEALTHY"
        : data.r.dbDown
          ? "DATABASE UNAVAILABLE"
          : "READINESS UNREACHABLE";
  return (
    <article className="panel">
      <Server />
      <h3>{label(name)} Service</h3>
      <small>Port {3001 + i}</small>
      <div>
        <Badge value={status} />
      </div>
      {diagram ? (
        <div className="row">
          <Database />→ {name}_db
        </div>
      ) : (
        <>
          <p>Health · {data?.h.ok ? data.h.ms + " ms" : "—"}</p>
          <p>
            Database ·{" "}
            {data?.r.ok
              ? "Ready · " + data.r.ms + " ms"
              : data?.r.dbDown
                ? "Unavailable"
                : "Unknown"}
          </p>
          <small>
            Last successful check
            <br />
            {date(data?.last)}
          </small>
        </>
      )}
    </article>
  );
}
function Health({ diagram }) {
  return (
    <>
      {diagram ? (
        <div className="panel text-center">
          <Monitor className="mx-auto" />
          React Frontend · HTTP ↓
        </div>
      ) : (
        <p>Live checks every 8 seconds · Round trips via the local proxy</p>
      )}
      <div className="cards">
        {services.map((s, i) => (
          <Service key={s} name={s} i={i} diagram={diagram} />
        ))}
      </div>
      {diagram && (
        <div className="panel text-center">
          <small>
            REST connections · design diagram with live service status
          </small>
          <h3>Restaurant ↔ Order ↔ Payment</h3>
          <p>
            Order calls Payment for charges and refunds. Responses return on the
            same request.
          </p>
        </div>
      )}
      <article className="panel planned">
        <h3>Delivery Service · 3004</h3>
        <Badge value="NOT IMPLEMENTED" />
        {diagram && (
          <p>Planned · Nginx API Gateway, Kafka, Redis, Transactional Outbox</p>
        )}
      </article>
    </>
  );
}
function Table({ rows }) {
  const [term, search] = useState(""),
    [status, set] = useState(""),
    [sort, order] = useState("created_at"),
    [dir, flip] = useState(-1),
    [page, go] = useState(0);
  const fields = [
    "id",
    "customer_id",
    "restaurant_id",
    "total_amount_in_paise",
    "status",
    "payment_id",
    "created_at",
    "updated_at",
  ];
  const list = rows
    .filter(
      (o) =>
        (!status || o.status === status) &&
        fields.some((k) =>
          String(o[k] ?? "")
            .toLowerCase()
            .includes(term.toLowerCase()),
        ),
    )
    .sort(
      (a, b) =>
        dir *
        String(a[sort] ?? "").localeCompare(String(b[sort] ?? ""), undefined, {
          numeric: true,
        }),
    );
  return (
    <>
      <input
        type="search"
        placeholder="Search orders"
        aria-label="Search orders"
        value={term}
        onChange={(e) => {
          search(e.target.value);
          go(0);
        }}
      />
      <select
        aria-label="Order status"
        onChange={(e) => {
          set(e.target.value);
          go(0);
        }}
      >
        <option value="">All statuses</option>
        {[...new Set(rows.map((o) => o.status))].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <div className="overflow-auto">
        <table>
          <thead>
            <tr>
              {fields.map((k) => (
                <th key={k}>
                  <button
                    className="outlineBtn"
                    onClick={() => {
                      order(k);
                      flip(k === sort ? -dir : 1);
                      go(0);
                    }}
                  >
                    {k === "total_amount_in_paise" ? "Amount" : label(k)}{" "}
                    {sort === k ? (dir === 1 ? "↑" : "↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(page * 10, page * 10 + 10).map((o) => (
              <tr key={o.id}>
                {fields.map((k) => (
                  <td key={k}>
                    {k === "id" ? (
                      <Link to={"/admin/payments?id=" + o.id}>{o.id}</Link>
                    ) : k === "status" ? (
                      <Badge value={o.status} />
                    ) : k.endsWith("_at") ? (
                      date(o[k])
                    ) : k === "total_amount_in_paise" ? (
                      money(o[k])
                    ) : (
                      (o[k] ?? "—")
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="line">
        <button disabled={!page} onClick={() => go(page - 1)}>
          Previous
        </button>
        {list.length} results · Page {page + 1}
        <button
          disabled={(page + 1) * 10 >= list.length}
          onClick={() => go(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
function Inspector() {
  const [params, write] = useSearchParams();
  const id = params.get("id"),
    payment = params.get("type") === "payment";
  const p = useRead(id && P + (payment ? "/" : "/order/") + id, 5000);
  const oid = payment ? p.data?.order_id : id;
  const o = useRead(oid && O + "/" + oid, 5000);
  return (
    <article className="panel">
      <h2>Live record inspector</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          write(new URLSearchParams(new FormData(e.target)));
        }}
      >
        <select
          aria-label="Lookup type"
          name="type"
          defaultValue={payment ? "payment" : "order"}
        >
          <option value="order">Order UUID</option>
          <option value="payment">Payment UUID</option>
        </select>
        <input
          name="id"
          required
          pattern="[a-fA-F0-9\-]{36}"
          aria-label="UUID"
          placeholder="Paste UUID"
          defaultValue={id}
        />
        <button>Inspect</button> <Link to="/admin/orders">Browse orders</Link>
      </form>
      {oid && (
        <State q={o}>
          {(x) => (
            <p>
              Order {x.id} <Badge value={x.status} /> ·{" "}
              {money(x.total_amount_in_paise)}
            </p>
          )}
        </State>
      )}
      {id &&
        (p.error?.response?.status === 404 ? (
          <p>No payment found</p>
        ) : (
          <State q={p}>
            {(x) => (
              <>
                {Object.entries({
                  "Payment UUID": x.id,
                  "Order UUID": x.order_id,
                  Transaction: x.transaction_id,
                  Method: x.payment_method,
                  Amount: money(x.amount_in_paise),
                  Status: x.status,
                  Refunded: date(x.refunded_at),
                }).map(([k, v]) => (
                  <div key={k} className="line">
                    {k}
                    <b>{v || "—"}</b>
                  </div>
                ))}
              </>
            )}
          </State>
        ))}
    </article>
  );
}
function Analytics({ rows }) {
  const queries = useQueries({
    queries: rows.map((o) => ({
      queryKey: ["payment", o.id],
      queryFn: () => byOrder(o.id),
      staleTime: 30000,
    })),
  });
  const records = queries.map((q) => q.data).filter(Boolean);
  const incomplete = queries.filter(
    (q, i) =>
      q.isError ||
      q.isPending ||
      (!q.data && (rows[i].payment_id || rows[i].status === "PAYMENT_PENDING")),
  ).length;
  const sum = (s) =>
    records.reduce((n, p) => n + (p.status === s ? p.amount_in_paise : 0), 0);
  const refunded = sum("REFUNDED"),
    net = sum("COMPLETED");
  const dist = [...new Set(rows.map((o) => o.status))].map((s) => ({
    name: label(s),
    orders: rows.filter((o) => o.status === s).length,
  }));
  return (
    <>
      {!!incomplete && (
        <p className="warn">
          Incomplete payment data for {incomplete} orders. Totals withheld.
        </p>
      )}
      <Metrics
        values={{
          Orders: rows.length,
          Cancelled: rows.filter((o) => o.status === "CANCELLED").length,
          ...Object.fromEntries(
            ["COMPLETED", "FAILED", "REFUNDED"].map((s) => [
              label(s) + " payments",
              incomplete ? "—" : records.filter((p) => p.status === s).length,
            ]),
          ),
          Gross: incomplete ? "—" : money(net + refunded),
          Refunds: incomplete ? "—" : money(refunded),
          "Net collected": incomplete ? "—" : money(net),
        }}
      />
      <h2>Order status distribution</h2>
      <Suspense fallback="Loading chart…">
        <Distribution dist={dist} />
      </Suspense>
    </>
  );
}
function Demo() {
  return (
    <>
      <Inspector />
      <article className="panel">
        <h2>How it works · design notes</h2>
        <h3>REST and PostgreSQL</h3>
        <p>
          Each service owns a database. Order validates prices over HTTP with
          Restaurant, then commits the order and items together in a local
          transaction.
        </p>
        <h3>Order lifecycle</h3>
        <p>{flow.slice(0, 6).map(label).join(" → ")}</p>
        <h3>Payment idempotency</h3>
        <p>
          Order saves the method and simulation flag before calling Payment. A
          unique order ID prevents duplicate charges. Retry a pending payment
          with the same inputs after restoring service. Simulated failure ends
          in PAYMENT_FAILED before forwarding.
        </p>
        <h3>Compensation and outages</h3>
        <p>
          Reject a paid order in the kitchen. Order moves to REFUND_PENDING and
          requests a refund before cancellation. If synchronization fails,
          restore service and retry sync. A failed forward after charging
          requires operator recovery.
        </p>
      </article>
    </>
  );
}
export default function Admin() {
  const { page } = useParams();
  const q = useRead(
    ["orders", "analytics"].includes(page) ? O : null,
    page === "orders" ? 5000 : false,
  );
  return (
    <>
      <h1>{label(page || "service health")}</h1>
      {page === "demo" ? (
        <Demo />
      ) : page === "payments" ? (
        <Inspector />
      ) : page === "orders" || page === "analytics" ? (
        q.isPending || q.isError ? (
          <State q={q} />
        ) : page === "orders" ? (
          <Table rows={q.data} />
        ) : (
          <Analytics rows={q.data} />
        )
      ) : (
        <Health diagram={page === "architecture"} />
      )}
    </>
  );
}
