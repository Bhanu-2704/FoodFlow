import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Search,
  MapPin,
  ArrowUpRight,
  ShoppingBag,
  ArrowLeft,
  LayoutGrid,
  Pizza,
  Soup,
  Hamburger,
  Utensils,
  CookingPot,
} from "lucide-react";
import {
  api,
  useData,
  useAction,
  money,
  Shop,
  Item,
  Order,
  Delivery,
  Rider,
} from "./api";
type Props = { shops: Shop[]; customer: string };
const icons = [Pizza, CookingPot, Hamburger, Soup, Utensils];
export function Explore({ shops, customer }: Props) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const results = shops.filter(
    (s) =>
      (!filter || s.cuisine === filter) &&
      [s.name, s.description, s.cuisine]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  return (
    <>
      <section className="hero">
        <div className="city">
          <MapPin size={17} /> Bengaluru, India
        </div>
        <h1>
          Hungry, <em>{customer.split(" ")[0]}?</em>
        </h1>
        <label className="search">
          <Search />
          <input
            type="search"
            placeholder="Search restaurants or cuisines"
            aria-label="Search restaurants or cuisines"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <img src="/rider.png" alt="" />
      </section>
      <div className="title">
        <h2>Restaurants near you</h2>
        <span>
          {results.length} {results.length === 1 ? "place" : "places"}
        </span>
      </div>
      <div className="filters">
        {["", ...new Set(shops.map((s) => s.cuisine))].map((c, i) => {
          const Icon = icons[i - 1] || LayoutGrid;
          return (
            <button
              key={c}
              aria-pressed={c === filter}
              onClick={() => setFilter(c)}
            >
              <Icon />
              {c || "All"}
            </button>
          );
        })}
      </div>
      <div className="grid">
        {results.map((s) => (
          <Link key={s.id} to={"/menu/" + s.id} className="card">
            <div className={"photo p" + shops.indexOf(s)}>
              <span className={s.isOpen ? "badge" : "badge closed"}>
                {s.isOpen ? "Open" : "Closed"}
              </span>
            </div>
            <div className="info">
              <div className="row">
                <h3>{s.name}</h3>
                <ArrowUpRight />
              </div>
              <p>
                {s.cuisine} · {s.address.split(",")[0]}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {!results.length && (
        <p>No restaurants found. Try another cuisine or search.</p>
      )}
    </>
  );
}
export function Menu({ shops, customer }: Props) {
  const { id } = useParams();
  const shop = shops.find((s) => s.id === id);
  const menu = useData<Item[]>("/restaurants/" + id + "/menu");
  const [cart, set] = useState<Record<string, number>>({});
  const [address, enter] = useState("");
  const navigate = useNavigate();
  const { run, busy, error } = useAction(menu.refresh);
  if (!shop) return <p>Restaurant not found</p>;
  if (!menu.data) return <p>{menu.error || "Loading menu…"}</p>;
  const lines = menu.data.filter((i) => cart[i.id] > 0);
  const total = lines.reduce((sum, i) => sum + i.priceInPaise * cart[i.id], 0);
  function change(item: Item, by: number) {
    set({ ...cart, [item.id]: (cart[item.id] || 0) + by });
  }
  function quantity(i: Item) {
    return (
      <div className="qty">
        <button
          aria-label={"Remove one " + i.name}
          onClick={() => change(i, -1)}
        >
          −
        </button>
        {cart[i.id]}
        <button
          aria-label={"Add one " + i.name}
          disabled={!i.isAvailable || cart[i.id] >= 20}
          onClick={() => change(i, 1)}
        >
          +
        </button>
      </div>
    );
  }
  function place() {
    run(async () => {
      await api("/orders", {
        customerId: customer.replaceAll(" ", "-"),
        restaurantId: id,
        deliveryAddress: address,
        items: lines.map((i) => ({ menuItemId: i.id, quantity: cart[i.id] })),
      });
      navigate("/orders");
    });
  }
  return (
    <>
      <Link className="back" to="/">
        <ArrowLeft /> Restaurants
      </Link>
      <h1>{shop.name}</h1>
      <p>
        {shop.cuisine} · {shop.address} · {shop.isOpen ? "Open" : "Closed"}
      </p>
      <div className="columns">
        <section>
          <h2>Menu</h2>
          {menu.data.map((i) => (
            <article key={i.id} className="row">
              <div>
                <small>{i.category}</small>
                <h3>{i.name}</h3>
                <p>{i.description}</p>
                <b>{money(i.priceInPaise)}</b>
              </div>
              {!i.isAvailable ? (
                <span>Sold out</span>
              ) : cart[i.id] ? (
                quantity(i)
              ) : (
                <button disabled={!shop.isOpen} onClick={() => change(i, 1)}>
                  Add +
                </button>
              )}
            </article>
          ))}
          {!menu.data.length && <p>Menu is empty.</p>}
        </section>
        <aside>
          <h2>
            <ShoppingBag /> Your cart
          </h2>
          {lines.length === 0 ? (
            <p>Add a dish to get started.</p>
          ) : (
            <>
              {lines.map((i) => (
                <div className="row line" key={i.id}>
                  <div>
                    {i.name}
                    <br />
                    {money(cart[i.id] * i.priceInPaise)}
                  </div>
                  {quantity(i)}
                </div>
              ))}
              <h3 className="row">
                Total <span>{money(total)}</span>
              </h3>
              <label>
                Delivery address
                <textarea
                  maxLength={300}
                  value={address}
                  placeholder="Flat, street and area"
                  onChange={(e) => enter(e.target.value)}
                />
              </label>
              <button
                className="primary wide"
                disabled={
                  busy ||
                  !shop.isOpen ||
                  address.trim().length < 5 ||
                  lines.some((i) => !i.isAvailable)
                }
                onClick={place}
              >
                Place order
              </button>
              <p>Payment on the next screen</p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </aside>
      </div>
    </>
  );
}
function Assigned({ id }: { id: string }) {
  const delivery = useData<Delivery>("/deliveries/" + id);
  const riders = useData<Rider[]>("/riders");
  return (
    <p>
      Delivery partner ·{" "}
      {riders.data?.find((r) => r.id === delivery.data?.riderId)?.name ||
        delivery.error ||
        riders.error ||
        "Loading…"}
    </p>
  );
}
export function Orders({ shops, customer }: Props) {
  const orders = useData<Order[]>(
    "/orders/customer/" + customer.replaceAll(" ", "-"),
  );
  const { run, error, busy } = useAction(orders.refresh);
  return (
    <>
      <h1>My orders</h1>
      <p>{customer} · Updates every 5 seconds</p>
      {error && <p role="alert">{error}</p>}
      {!orders.data ? (
        <p>{orders.error || "Loading orders…"}</p>
      ) : !orders.data.length ? (
        <Link className="back" to="/">
          No orders yet. Explore restaurants →
        </Link>
      ) : (
        orders.data.map((o) => {
          const pending = o.status === "PENDING" && !o.paymentStarted;
          const act = (action: string, simulateFailure = false) =>
            run(() =>
              api("/orders/" + o.id + "/" + action, { simulateFailure }),
            );
          return (
            <article key={o.id}>
              <div className="row">
                <h3>
                  {shops.find((s) => s.id === o.restaurantId)?.name} ·{" "}
                  {money(o.totalAmountInPaise)}
                </h3>
                <strong>{o.status.replaceAll("_", " ")}</strong>
              </div>
              <small>
                #{o.id.slice(-6)} · {new Date(o.createdAt).toLocaleString()}
              </small>
              <p>
                {o.items.map((i) => i.quantity + " × " + i.itemName).join(", ")}
              </p>
              <p>{o.deliveryAddress}</p>
              {o.deliveryId && <Assigned id={o.deliveryId} />}
              {o.status === "PENDING" && o.paymentStarted && (
                <p>Payment awaiting confirmation. Do not pay again.</p>
              )}
              {o.status === "PAYMENT_FAILED" && (
                <p>Payment failed. Start a new order to try again.</p>
              )}
              {o.status === "CANCELLED" && o.paymentStarted && (
                <p>Payment refunded</p>
              )}
              {o.status === "READY_FOR_PICKUP" && (
                <p>Waiting for a rider. Try again when one is available.</p>
              )}
              <fieldset disabled={busy}>
                {pending && (
                  <>
                    <button className="primary" onClick={() => act("pay")}>
                      Simulate successful payment
                    </button>
                    <button onClick={() => act("pay", true)}>
                      Simulate failure
                    </button>
                  </>
                )}
                {(pending || o.status === "PAYMENT_COMPLETED") && (
                  <button onClick={() => act("cancel")}>Cancel order</button>
                )}
                {o.status === "READY_FOR_PICKUP" && (
                  <button onClick={() => act("assign")}>
                    Retry assignment
                  </button>
                )}
              </fieldset>
            </article>
          );
        })
      )}
    </>
  );
}
