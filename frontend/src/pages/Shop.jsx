import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  Search,
  MapPin,
  ArrowUpRight,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { R, O, request, useRead, useAction } from "../api";
import { session, cart, total } from "../stores";
import { Badge, Go, money, Photo, State } from "../components/common";
export function Identity() {
  const { customer, update } = session();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const id = e.target.elements.customer.value.trim();
        if (id && id !== "." && id !== ".." && !/[\\/]/.test(id)) {
          update({ customer: id });
          toast.success("Demo customer selected");
        } else toast.error("Enter a valid customer ID without slashes");
      }}
    >
      <label>
        Customer ID
        <input
          name="customer"
          required
          maxLength={100}
          defaultValue={customer}
        />
      </label>
      <button>Switch customer</button>
    </form>
  );
}
export function Explore() {
  const q = useRead(R, 15000);
  const [term, search] = useState(""),
    [filter, set] = useState(""),
    [open, toggle] = useState(false);
  const list = q.data?.filter(
    (r) =>
      (!open || r.is_open) &&
      (!filter || filter === r.cuisine) &&
      r.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <>
      <section className="hero">
        <h1>
          Good food,
          <br />
          <span>great mood.</span>
        </h1>
        <p>Discover local favourites, delivered to your door.</p>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            document
              .getElementById("discover")
              .scrollIntoView({ behavior: "smooth" });
          }}
        >
          <Search />
          <input
            type="search"
            aria-label="Search restaurants"
            placeholder="Search for a restaurant"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          <button>Search</button>
        </form>
      </section>
      <section id="discover">
        <div className="line">
          <h2>Featured restaurants</h2>
          <button
            className="chip"
            aria-pressed={open}
            onClick={() => toggle(!open)}
          >
            <SlidersHorizontal /> Open now
          </button>
        </div>
        <State q={q}>
          {(rows) => (
            <>
              <div className="row filters">
                {[
                  "",
                  ...new Set(rows.map((x) => x.cuisine).filter(Boolean)),
                ].map((x) => (
                  <button
                    key={x}
                    className="chip"
                    aria-pressed={x === filter}
                    onClick={() => set(x)}
                  >
                    {x || "All cuisines"}
                  </button>
                ))}
              </div>
              <div className="cards">
                {list.map((r) => (
                  <Link key={r.id} className="card" to={"/restaurants/" + r.id}>
                    <Photo name={r.name + " " + r.cuisine} />
                    <Badge value={r.is_open ? "OPEN" : "CLOSED"} />
                    <div>
                      <small className="cuisine">{r.cuisine}</small>
                      <h3 className="line">
                        {r.name}
                        <ArrowUpRight />
                      </h3>
                      <p>{r.description}</p>
                      <small className="row">
                        <MapPin />
                        {r.address}
                      </small>
                    </div>
                  </Link>
                ))}
              </div>
              {!list.length && (
                <div className="panel">
                  No matching restaurants.{" "}
                  <button
                    onClick={() => {
                      search("");
                      set("");
                      toggle(false);
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </>
          )}
        </State>
      </section>
    </>
  );
}
function Quantity({ item, shop, blocked }) {
  const { items, change } = cart();
  const n = items.find((x) => x.id === item.id)?.quantity;
  return n ? (
    <div className="row">
      <button
        aria-label={"Remove one " + item.name}
        onClick={() => change(shop, item, -1)}
      >
        <Minus />
      </button>
      {n}
      <button
        aria-label={"Add one " + item.name}
        disabled={blocked || n >= 100}
        onClick={() => change(shop, item, 1)}
      >
        <Plus />
      </button>
    </div>
  ) : (
    <button
      disabled={
        blocked || (items.length >= 100 && items[0].restaurant_id === shop.id)
      }
      onClick={() => change(shop, item, 1)}
    >
      Add <Plus />
    </button>
  );
}
export function Menu() {
  const { id } = useParams(),
    q = useRead(R + "/" + id + "/menu", 10000),
    info = useRead(R + "/" + id);
  const { items } = cart();
  return (
    <State q={q}>
      {({ restaurant: r, menu }) => (
        <>
          <small>
            {r.cuisine} · {r.address}
          </small>
          <h1>
            {r.name} <Badge value={r.is_open ? "OPEN" : "CLOSED"} />
          </h1>
          <p>{info.data?.description || r.description}</p>
          {!menu.length && <p>No menu items yet.</p>}
          {[...new Set(menu.map((x) => x.category))].map((c) => (
            <section key={c}>
              <h2>{c || "Other"}</h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {menu
                  .filter((x) => x.category === c)
                  .map((x) => (
                    <article className="panel dish" key={x.id}>
                      <Photo name={x.name} />
                      <div>
                        <h3>{x.name}</h3>
                        <p>{x.description}</p>
                        <b>{money(x.price_in_paise)}</b>
                        {!x.is_available && <Badge value="UNAVAILABLE" />}
                      </div>
                      <Quantity
                        shop={r}
                        item={x}
                        blocked={!x.is_available || !r.is_open}
                      />
                    </article>
                  ))}
              </div>
            </section>
          ))}
          {!!items.length && (
            <div className="stickyCart">
              <Go to="/checkout">
                <ShoppingBag />
                View cart · {money(total(items))}
                <ArrowRight />
              </Go>
            </div>
          )}
        </>
      )}
    </State>
  );
}
export function Checkout() {
  const { shop, items, clear } = cart(),
    { customer } = session(),
    navigate = useNavigate();
  const q = useRead(shop && R + "/" + shop.id + "/menu", 8000);
  const amount = total(items);
  const create = useAction(
    (address) =>
      request(O, "POST", {
        customer_id: customer,
        restaurant_id: shop.id,
        delivery_address: address,
        items: items.map(({ id, quantity }) => ({
          menu_item_id: id,
          quantity,
        })),
      }),
    (order) => {
      clear();
      navigate("/pay/" + order.id, { state: { amount }, replace: true });
    },
  );
  if (!items.length)
    return (
      <section className="panel narrow">
        <h2>Your cart is empty</h2>
        <Go to="/">Explore restaurants</Go>
      </section>
    );
  const blocked = (x) =>
    !q.data?.menu.some((i) => i.id === x.id && i.is_available);
  return (
    <section className="narrow panel">
      <h1>{shop.name}</h1>
      <State q={q}>
        {(d) =>
          d.restaurant.is_open ? null : (
            <p className="warn">Restaurant closed</p>
          )
        }
      </State>
      <fieldset disabled={create.isPending}>
        {items.map((x) => (
          <div className="line" key={x.id}>
            <b>
              {x.name} {q.data && blocked(x) && "· Unavailable"}
            </b>
            <Quantity
              item={x}
              shop={shop}
              blocked={blocked(x) || !q.data?.restaurant.is_open}
            />
            {money(x.price_in_paise * x.quantity)}
          </div>
        ))}
        <button
          className="outlineBtn"
          onClick={() => confirm("Clear your cart?") && clear()}
        >
          Clear cart
        </button>
        <h3 className="line">
          Estimated total <span>{money(amount)}</span>
        </h3>
        <p>Customer ID · {customer} (change in Demo session)</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const a = e.target.address.value.trim();
            if (a && !create.isPending) create.mutate(a);
            else toast.error("Enter a delivery address");
          }}
        >
          <label>
            Delivery address
            <textarea name="address" required maxLength={1000} />
          </label>
          <button
            disabled={
              q.isError ||
              !q.data?.restaurant.is_open ||
              items.some(blocked) ||
              amount > 2147483647
            }
          >
            {create.isPending ? "Creating…" : "Confirm order"}
          </button>
        </form>
      </fieldset>
      {create.isError && (
        <Link to="/orders">Check My orders before submitting again →</Link>
      )}
    </section>
  );
}
