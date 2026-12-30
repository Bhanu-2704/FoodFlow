import { useParams } from "react-router-dom";
import { useState } from "react";
import { toast } from "sonner";
import { session } from "../stores";
import { R, request, useAction, useRead } from "../api";
import {
  State,
  Metrics,
  Badge,
  money,
  date,
  label,
} from "../components/common";
const transitions = {
  PENDING: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["PREPARING"],
  PREPARING: ["READY_FOR_PICKUP"],
  READY_FOR_PICKUP: [],
  REJECTED: [],
};
function Board({ rows }) {
  const [tab, set] = useState("All");
  const change = useAction(
    ({ id, status }) =>
      request("/restaurant/restaurant-orders/" + id + "/status", "PATCH", {
        status,
      }),
    () => toast.success("Order synchronized"),
  );
  const list = rows.filter((o) => tab === "All" || o.status === tab);
  return (
    <>
      <div className="row">
        {["All", ...Object.keys(transitions)].map((s) => (
          <button
            key={s}
            className="chip"
            aria-pressed={s === tab}
            onClick={() => set(s)}
          >
            {label(s)}
          </button>
        ))}
      </div>
      {!list.length && <p>No orders in this stage.</p>}
      {list.map((o) => (
        <article className="panel" key={o.id}>
          <div className="line">
            <h3>
              #{o.id} <Badge value={o.status} />
            </h3>
            <small>{date(o.created_at)}</small>
          </div>
          <small>{o.order_id}</small>
          {o.items.map((i, j) => (
            <p key={j}>
              {i.quantity} × {i.name || i.item_name || "Item " + i.menu_item_id}
            </p>
          ))}
          {change.isError && change.variables.id === o.id && (
            <p className="warn">
              {change.error.response?.data?.message ||
                "Update unconfirmed. Check current status."}
            </p>
          )}
          <div className="row">
            {transitions[o.status].map((status) => (
              <button
                key={status}
                disabled={change.isPending}
                className={status === "REJECTED" ? "danger" : ""}
                onClick={() => {
                  if (
                    status !== "REJECTED" ||
                    confirm("Reject this order and initiate a refund?")
                  )
                    change.mutate({ id: o.id, status });
                }}
              >
                {
                  {
                    ACCEPTED: "Accept",
                    REJECTED: "Reject",
                    PREPARING: "Start preparing",
                    READY_FOR_PICKUP: "Ready for pickup",
                  }[status]
                }
              </button>
            ))}
            {o.status !== "PENDING" && (
              <button
                disabled={change.isPending}
                className="outlineBtn"
                onClick={() => {
                  if (
                    o.status !== "REJECTED" ||
                    confirm("Retry rejection and refund synchronization?")
                  )
                    change.mutate(o);
                }}
              >
                Retry sync
              </button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}
function MenuEditor({ menu, url }) {
  const [item, set] = useState(null);
  const save = useAction(
    (data) =>
      item.id
        ? request("/restaurant/menu-items/" + item.id, "PATCH", data)
        : request(url, "POST", data),
    () => {
      set(null);
      toast.success("Menu saved");
    },
  );
  const toggle = useAction((i) =>
    request("/restaurant/menu-items/" + i.id + "/availability", "PATCH", {
      is_available: !i.is_available,
    }),
  );
  function submit(e) {
    e.preventDefault();
    const { price, name, category, description } = Object.fromEntries(
      new FormData(e.target),
    );
    const [whole, fraction = ""] = price.split(".");
    const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (
      !name.trim() ||
      !/^\d+(\.\d{1,2})?$/.test(price) ||
      n < 1 ||
      n > 2147483647
    )
      return toast.error(
        "Enter a name and positive rupee price with up to two decimals",
      );
    save.mutate({
      name: name.trim(),
      category: category.trim(),
      description: description.trim(),
      price_in_paise: n,
    });
  }
  if (item)
    return (
      <form className="panel" onSubmit={submit}>
        <label>
          Name
          <input
            required
            maxLength={100}
            name="name"
            defaultValue={item.name}
          />
        </label>
        <label>
          Price (₹)
          <input
            required
            inputMode="decimal"
            name="price"
            defaultValue={item.id ? item.price_in_paise / 100 : ""}
          />
        </label>
        <label>
          Category
          <input maxLength={50} name="category" defaultValue={item.category} />
        </label>
        <label>
          Description
          <textarea name="description" defaultValue={item.description} />
        </label>
        <button disabled={save.isPending}>Save item</button>{" "}
        <button
          type="button"
          disabled={save.isPending}
          className="outlineBtn"
          onClick={() => set(null)}
        >
          Cancel
        </button>
      </form>
    );
  return (
    <>
      <button onClick={() => set({})}>Add menu item</button>
      {menu.map((i) => (
        <div className="panel line" key={i.id}>
          <div>
            <b>
              {i.name} · {money(i.price_in_paise)}
            </b>
            <p>
              {i.category} · {i.description}
            </p>
            <Badge value={i.is_available ? "AVAILABLE" : "UNAVAILABLE"} />
          </div>
          <div className="row">
            <button className="outlineBtn" onClick={() => set(i)}>
              Edit
            </button>
            <button
              disabled={toggle.isPending}
              onClick={() => toggle.mutate(i)}
            >
              {i.is_available ? "Disable" : "Enable"}
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
function Workspace({ r, page }) {
  const url = R + "/" + r.id;
  const orders = useRead(
    !page || page === "orders" ? url + "/orders" : null,
    4000,
  );
  const menu = useRead(!page || page === "menu" ? url + "/menu" : null);
  const status = useAction(() =>
    request(url + "/status", "PATCH", { is_open: !r.is_open }),
  );
  if (page === "settings")
    return (
      <article className="panel">
        <h2>{r.name}</h2>
        <Badge value={r.is_open ? "OPEN" : "CLOSED"} />
        <p>
          {r.cuisine} · {r.description}
        </p>
        <p>{r.address}</p>
        <button
          disabled={status.isPending}
          onClick={() =>
            confirm("Change restaurant operating status?") && status.mutate()
          }
        >
          {r.is_open ? "Close restaurant" : "Open restaurant"}
        </button>
      </article>
    );
  if (page === "menu")
    return (
      <State q={menu}>
        {(d) => <MenuEditor menu={d.menu} url={url + "/menu"} />}
      </State>
    );
  if (orders.isError || orders.isPending) return <State q={orders} />;
  const rows = orders.data;
  if (page === "orders") return <Board rows={rows} />;
  return (
    <Metrics
      values={{
        "Received orders": rows.length,
        ...Object.fromEntries(
          Object.keys(transitions).map((s) => [
            label(s),
            rows.filter((x) => x.status === s).length,
          ]),
        ),
        "Available items":
          menu.data?.menu.filter((i) => i.is_available).length ??
          (menu.isError ? "Unavailable" : "…"),
      }}
    />
  );
}
export default function Kitchen() {
  const { page } = useParams(),
    q = useRead(R, 10000),
    { restaurant, update } = session();
  return (
    <>
      <h1>{label(page || "overview")}</h1>
      <State q={q}>
        {(rows) => {
          const r = rows.find((x) => x.id === restaurant) || rows[0];
          return (
            <>
              <select
                aria-label="Operating restaurant"
                value={r.id}
                onChange={(e) => update({ restaurant: +e.target.value })}
              >
                {rows.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <Workspace key={r.id} r={r} page={page} />
            </>
          );
        }}
      </State>
    </>
  );
}
