import { useState } from "react";
import {
  api,
  useAction,
  useData,
  Shop,
  Rider,
  Ticket,
  Item,
  Delivery,
  money,
} from "./api";
const patch = (path: string, body: unknown) => api(path, body, "PATCH");
function Picker({
  options,
  id,
  onChange,
  label,
}: {
  options: { id: string; name: string }[];
  id: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <label>
      {label}{" "}
      <select value={id} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option value={o.id} key={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Kitchen({
  shops,
  refresh,
}: {
  shops: Shop[];
  refresh: () => void;
}) {
  const [id, set] = useState(shops[0]?.id);
  const shop = shops.find((s) => s.id === id);
  if (!shop) return <p>No restaurants available</p>;
  return (
    <>
      <h1>Restaurant dashboard</h1>
      <Picker label="Restaurant" options={shops} id={id} onChange={set} />
      <KitchenView key={id} shop={shop} refresh={refresh} />
    </>
  );
}
function KitchenView({ shop, refresh }: { shop: Shop; refresh: () => void }) {
  const path = "/restaurants/" + shop.id;
  const tickets = useData<Ticket[]>(path + "/orders");
  const menu = useData<Item[]>(path + "/menu");
  const [editing, edit] = useState<Item>();
  const [tab, setTab] = useState("Orders");
  const { run, busy, error } = useAction(() => {
    tickets.refresh();
    menu.refresh();
    refresh();
  });
  const active = tickets.data?.filter((t) =>
    ["NEW", "ACCEPTED", "PREPARING"].includes(t.status),
  );
  return (
    <>
      <div className="row line">
        <b>{shop.isOpen ? "Open for orders" : "Closed"}</b>
        <button
          disabled={busy}
          onClick={() =>
            run(() => patch(path + "/status", { isOpen: !shop.isOpen }))
          }
        >
          {shop.isOpen ? "Close" : "Open"} restaurant
        </button>
      </div>
      <div className="filters">
        {["Orders", "Menu"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {tab === "Orders" ? (
        <>
          <h2>Incoming orders</h2>
          {!active ? (
            <p>{tickets.error || "Loading tickets…"}</p>
          ) : !active.length ? (
            <p>No incoming orders.</p>
          ) : (
            active.map((t) => {
              const move = (status: string) =>
                run(() =>
                  patch("/restaurant-orders/" + t.id + "/status", { status }),
                );
              return (
                <article key={t.id}>
                  <div className="row">
                    <h3>Order #{t.orderId.slice(-6)}</h3>
                    <strong>{t.status}</strong>
                  </div>
                  {t.items.map((i) => (
                    <p key={i.itemName}>
                      {i.quantity} × {i.itemName}
                    </p>
                  ))}
                  <fieldset disabled={busy}>
                    {t.status === "NEW" ? (
                      <>
                        <button
                          className="primary"
                          onClick={() => move("ACCEPTED")}
                        >
                          Accept
                        </button>
                        <button onClick={() => move("REJECTED")}>Reject</button>
                      </>
                    ) : t.status === "ACCEPTED" ? (
                      <button onClick={() => move("PREPARING")}>
                        Start preparing
                      </button>
                    ) : (
                      <button onClick={() => move("READY_FOR_PICKUP")}>
                        Ready for pickup
                      </button>
                    )}
                  </fieldset>
                </article>
              );
            })
          )}
        </>
      ) : (
        <div className="columns">
          <section>
            <h2>Menu items</h2>
            {!menu.data ? (
              <p>{menu.error || "Loading menu…"}</p>
            ) : (
              menu.data.map((i) => (
                <article key={i.id}>
                  <h3>
                    {i.name} · {money(i.priceInPaise)}
                  </h3>
                  <p>
                    {i.category} · {i.isAvailable ? "Available" : "Sold out"}
                  </p>
                  <fieldset disabled={busy}>
                    <button onClick={() => edit(i)}>Edit</button>
                    <button
                      onClick={() =>
                        run(() =>
                          patch("/menu-items/" + i.id, {
                            isAvailable: !i.isAvailable,
                          }),
                        )
                      }
                    >
                      {i.isAvailable ? "Mark sold out" : "Make available"}
                    </button>
                  </fieldset>
                </article>
              ))
            )}
          </section>
          <aside>
            <h2>{editing ? "Edit item" : "Add a dish"}</h2>
            <form
              key={editing?.id || "new"}
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const data = Object.fromEntries(new FormData(form));
                const body = {
                  name: data.name,
                  description: data.description,
                  category: data.category,
                  priceInPaise: Math.round(Number(data.price) * 100),
                };
                run(async () => {
                  if (editing) await patch("/menu-items/" + editing.id, body);
                  else await api(path + "/menu", body);
                  form.reset();
                  edit(undefined);
                });
              }}
            >
              <label>
                Name
                <input name="name" required defaultValue={editing?.name} />
              </label>
              <label>
                Category
                <input
                  name="category"
                  required
                  defaultValue={editing?.category || "Mains"}
                />
              </label>
              <label>
                Description
                <input name="description" defaultValue={editing?.description} />
              </label>
              <label>
                Price (₹)
                <input
                  name="price"
                  type="number"
                  min="0.01"
                  max="10000"
                  step="0.01"
                  required
                  defaultValue={editing ? editing.priceInPaise / 100 : ""}
                />
              </label>
              <button className="primary" disabled={busy}>
                Save item
              </button>{" "}
              {editing && (
                <button type="button" onClick={() => edit(undefined)}>
                  Cancel
                </button>
              )}
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
export function Riders() {
  const riders = useData<Rider[]>("/riders");
  const [id, set] = useState("");
  if (!riders.data) return <p>{riders.error || "Loading riders…"}</p>;
  const rider = riders.data.find((r) => r.id === id) || riders.data[0];
  if (!rider) return <p>No riders found</p>;
  return (
    <>
      <h1>Delivery dashboard</h1>
      <Picker
        label="Delivery partner"
        id={rider.id}
        options={riders.data}
        onChange={set}
      />
      <RouteList key={rider.id} rider={rider} refresh={riders.refresh} />
    </>
  );
}
function RouteList({ rider, refresh }: { rider: Rider; refresh: () => void }) {
  const trips = useData<Delivery[]>("/deliveries/rider/" + rider.id);
  const active = trips.data?.filter((t) => t.status !== "DELIVERED");
  const { run, error, busy } = useAction(() => {
    trips.refresh();
    refresh();
  });
  return (
    <>
      <div className="row line">
        <b>
          {active?.length
            ? "On delivery"
            : rider.isAvailable
              ? "Available"
              : "Offline"}
        </b>
        <button
          disabled={busy || !!active?.length}
          onClick={() =>
            run(() =>
              patch("/riders/" + rider.id + "/availability", {
                isAvailable: !rider.isAvailable,
              }),
            )
          }
        >
          {rider.isAvailable ? "Go offline" : "Go online"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <h2>Assigned deliveries</h2>
      {!active ? (
        <p>{trips.error || "Loading deliveries…"}</p>
      ) : !active.length ? (
        <p>No active deliveries.</p>
      ) : (
        active.map((t) => {
          const pickup = t.status === "ASSIGNED";
          return (
            <article key={t.id}>
              <h3>Order #{t.orderId.slice(-6)}</h3>
              <p>Pickup · {t.pickupAddress}</p>
              <p>Drop-off · {t.deliveryAddress}</p>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  run(() =>
                    patch("/deliveries/" + t.id + "/status", {
                      status: pickup ? "PICKED_UP" : "DELIVERED",
                    }),
                  )
                }
              >
                {pickup ? "Mark picked up" : "Mark delivered"}
              </button>
            </article>
          );
        })
      )}
    </>
  );
}
