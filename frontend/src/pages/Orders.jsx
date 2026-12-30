import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import {
  Banknote,
  Landmark,
  CreditCard,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { O, R, P, useRead, useAction, request, byOrder, message } from "../api";
import { session } from "../stores";
import { State, Badge, Go, date, money, label } from "../components/common";
export const flow = [
  "PENDING",
  "PAYMENT_PENDING",
  "PAYMENT_COMPLETED",
  "RESTAURANT_ACCEPTED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "RIDER_ASSIGNED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
const eligible = (o) => flow.slice(0, 2).includes(o.status);
export function History() {
  const customer = session((s) => s.customer),
    q = useRead(O + "/customer/" + encodeURIComponent(customer));
  const cancel = useAction((id) => request(O + "/" + id + "/cancel", "POST"));
  return (
    <>
      <h1>My orders</h1>
      <p>Demo customer · {customer}</p>
      <State q={q}>
        {(rows) =>
          rows.map((o) => (
            <article key={o.id} className="line panel">
              <div>
                <small>
                  {date(o.created_at)} · {o.id}
                </small>
                <h3>
                  {money(o.total_amount_in_paise)} <Badge value={o.status} />
                </h3>
              </div>
              <div className="row">
                <Go secondary to={"/orders/" + o.id}>
                  Details
                </Go>
                {eligible(o) && <Go to={"/pay/" + o.id}>Continue payment</Go>}
                {o.status === "PENDING" && (
                  <button
                    disabled={cancel.isPending}
                    className="danger"
                    onClick={() =>
                      confirm("Cancel this unpaid order?") &&
                      cancel.mutate(o.id)
                    }
                  >
                    Cancel
                  </button>
                )}
              </div>
            </article>
          ))
        }
      </State>
    </>
  );
}
function Payment({ o, q }) {
  const [method, set] = useState("UPI"),
    [fail, toggle] = useState(false);
  const { state } = useLocation();
  const locked = o.status === "PAYMENT_PENDING";
  const chosen = locked ? o.payment_method : method,
    simulate = locked ? o.simulate_payment_failure : fail;
  const action = useAction(async () => {
    try {
      return await request(O + "/" + o.id + "/pay", "POST", {
        payment_method: chosen,
        simulate_failure: simulate,
      });
    } catch (e) {
      const [latest, payment] = await Promise.allSettled([
        q.refetch(),
        byOrder(o.id),
      ]);
      const status = payment.value?.status || "unconfirmed";
      if (
        latest.value?.isError ||
        !latest.value?.data ||
        eligible(latest.value.data)
      )
        throw Error(
          "Order outcome unknown. Payment record: " +
            status +
            ". " +
            message(e),
        );
      return latest.value.data;
    }
  });
  return (
    <>
      <h2>Simulated payment</h2>
      <p>No real money or banking details required.</p>
      {state?.amount != null && state.amount !== o.total_amount_in_paise && (
        <p className="warn">
          Estimate changed from {money(state.amount)} to{" "}
          {money(o.total_amount_in_paise)}. Review before paying.
        </p>
      )}
      {locked && (
        <p className="warn">
          Payment pending. Retry uses your original settings.
        </p>
      )}
      <fieldset disabled={locked || action.isPending}>
        {[
          ["UPI", Banknote],
          ["CARD", CreditCard],
          ["NET_BANKING", Landmark],
        ].map(([m, Icon]) => (
          <label className="row option" key={m}>
            <input
              type="radio"
              name="method"
              checked={chosen === m}
              onChange={() => set(m)}
            />
            <Icon />
            {m === "UPI" ? m : label(m)}
          </label>
        ))}
        <details>
          <summary>Developer demo controls</summary>
          <label>
            <input
              type="checkbox"
              checked={simulate}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Simulate payment failure
          </label>
        </details>
      </fieldset>
      {action.isError && <p className="warn">{message(action.error)}</p>}
      <button
        disabled={action.isPending || q.isFetching}
        onClick={() => action.mutate()}
      >
        {action.isPending
          ? "Processing…"
          : locked
            ? "Retry payment"
            : "Pay " + money(o.total_amount_in_paise)}
      </button>
    </>
  );
}
function Receipt({ o }) {
  const q = useRead(R + "/" + o.restaurant_id + "/orders", 5000);
  return q.isError ? (
    <p className="warn">Restaurant receipt unknown. {message(q.error)}</p>
  ) : q.data?.some((x) => x.order_id === o.id) ? (
    <p>Received by restaurant</p>
  ) : q.data ? (
    <p className="warn">
      Paid, but the order hasn’t reached the restaurant. Do not pay again.
      Contact the demo operator.
    </p>
  ) : (
    <p>Checking restaurant receipt…</p>
  );
}
function Details({ o, q, pay }) {
  const shop = useRead(R + "/" + o.restaurant_id);
  const p = useRead(
    o.payment_id ? P + "/" + o.payment_id : null,
    o.status === "REFUND_PENDING" ? 4000 : false,
    o.status,
  );
  const index = flow.indexOf(o.status);
  return (
    <section className="panel narrow">
      <small>Order · {o.id}</small>
      <h1>{shop.data?.name || "Restaurant #" + o.restaurant_id}</h1>
      <Badge value={o.status} />
      {o.items.map((i) => (
        <div className="line" key={i.id}>
          {i.quantity} × {i.item_name}
          <b>{money(i.quantity * i.price_in_paise)}</b>
        </div>
      ))}
      <h3 className="line">
        Verified total <span>{money(o.total_amount_in_paise)}</span>
      </h3>
      <p>{o.delivery_address}</p>
      <p>
        Payment ·{" "}
        {o.payment_id
          ? p.data?.status || (p.isError ? "Unavailable" : "Checking…")
          : o.status === "PAYMENT_PENDING"
            ? "Unconfirmed"
            : "No linked payment"}
      </p>
      {p.data?.refunded_at && (
        <p>
          Refunded {money(p.data.amount_in_paise)} on {date(p.data.refunded_at)}
        </p>
      )}
      {eligible(o) && pay ? (
        <Payment o={o} q={q} />
      ) : (
        <>
          {eligible(o) && <Go to={"/pay/" + o.id}>Continue payment</Go>}
          {index < 0 ? (
            <p className="warn">
              {
                {
                  PAYMENT_FAILED: "Payment failed. Start a new order.",
                  CANCELLED: "Order cancelled.",
                  REFUND_PENDING:
                    "Restaurant rejected the order. Refund pending.",
                }[o.status]
              }{" "}
            </p>
          ) : (
            <>
              {index >= 2 && <strong>Payment successful</strong>}
              {index === 2 && <Receipt o={o} />}
              {index === 5 && (
                <p>
                  Your food is ready. Rider allocation will be available when
                  the Delivery Service is integrated.
                </p>
              )}
              <h2>Order tracking</h2>
              {flow.slice(0, index > 5 ? 9 : 6).map((s, i) => (
                <div
                  key={s}
                  className={"step " + (i <= index ? "done" : "")}
                  aria-current={i === index ? "step" : undefined}
                >
                  {i <= index ? <CheckCircle2 /> : <Circle />}
                  {i === 0
                    ? "Order placed"
                    : i === 1
                      ? "Payment initiated"
                      : label(s)}
                </div>
              ))}
            </>
          )}
          <Go secondary to="/orders">
            My orders
          </Go>
        </>
      )}
    </section>
  );
}
export function Order({ pay }) {
  const { id } = useParams();
  const q = useRead(O + "/" + id, (q) =>
    ["CANCELLED", "PAYMENT_FAILED", "DELIVERED", "READY_FOR_PICKUP"].includes(
      q.state.data?.status,
    )
      ? false
      : 4000,
  );
  return (
    <State q={q}>{(o) => <Details key={id} o={o} q={q} pay={pay} />}</State>
  );
}
