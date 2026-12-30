import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import {
  CookingPot,
  Compass,
  ReceiptText,
  ShoppingBag,
  ChevronDown,
  Store,
  Activity,
  Bike,
  UserRound,
  LayoutDashboard,
  Utensils,
  Settings,
  ChartPie,
  Network,
  CreditCard,
  Workflow,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { client } from "./api";
import { cart, session } from "./stores";
import { Go } from "./components/common";
import { Explore, Menu, Checkout, Identity } from "./pages/Shop";
import { History, Order } from "./pages/Orders";
import Kitchen from "./pages/Kitchen";
import Admin from "./pages/Admin";
import "@fontsource-variable/dm-sans";
import "./index.css";
const portals = [
  ["/", "Customer portal", UserRound],
  ["/restaurant", "Restaurant dashboard", Store],
  ["/admin", "Admin dashboard", Activity],
  ["/rider", "Rider · Coming soon", Bike],
];
function Header() {
  const { pathname } = useLocation(),
    menu = useRef();
  const count = cart((s) => s.items.reduce((n, x) => n + x.quantity, 0));
  const customer = session((s) => s.customer);
  useEffect(() => {
    menu.current.open = false;
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <header>
      <div className="wrap bar">
        <Link className="logo" to="/">
          <CookingPot />
          Food<span>Flow</span>
        </Link>
        <nav>
          <NavLink to="/">
            <Compass />
            Explore
          </NavLink>
          <NavLink to="/orders">
            <ReceiptText />
            My orders
          </NavLink>
        </nav>
        <details
          ref={menu}
          className="switch"
          onKeyDown={(e) => {
            if (e.key === "Escape") menu.current.open = false;
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget))
              menu.current.open = false;
          }}
        >
          <summary>
            <UserRound />
            Demo session
            <ChevronDown />
          </summary>
          <div className="panel">
            <small>Local demo · No authentication</small>
            <Identity key={customer} />
            {portals.map(([path, title, Icon]) => (
              <Link
                key={path}
                to={path}
                onClick={() => (menu.current.open = false)}
              >
                <Icon />
                {title}
              </Link>
            ))}
          </div>
        </details>
        <Go to="/checkout">
          <ShoppingBag />
          Cart {count || ""}
        </Go>
      </div>
    </header>
  );
}
const restaurant = [
  ["", "Overview", LayoutDashboard],
  ["orders", "Orders", ReceiptText],
  ["menu", "Menu", Utensils],
  ["settings", "Settings", Settings],
];
const admin = [
  ["", "Service health", Activity],
  ["architecture", "Architecture", Network],
  ["orders", "Orders", ReceiptText],
  ["payments", "Payments", CreditCard],
  ["analytics", "Analytics", ChartPie],
  ["demo", "System demo", Workflow],
];
function Dashboard({ type }) {
  const isAdmin = type === "admin";
  return (
    <div className="dashboard">
      <aside>
        <small>{isAdmin ? "Admin" : "Restaurant"} · Local demo</small>
        {(isAdmin ? admin : restaurant).map(([path, name, Icon]) => (
          <NavLink key={path} end to={"/" + type + (path ? "/" + path : "")}>
            <Icon />
            {name}
          </NavLink>
        ))}
      </aside>
      <section>{isAdmin ? <Admin /> : <Kitchen />}</section>
    </div>
  );
}
function Rider() {
  return (
    <section className="panel narrow">
      <Bike className="text-orange-600 size-12" />
      <h1>Rider dashboard</h1>
      <strong>Coming soon</strong>
      <p>Delivery Service is planned. No riders are connected.</p>
      {[
        "Rider availability",
        "Rider location",
        "Nearest-rider allocation",
        "Delivery assignments",
        "Pickup confirmation",
        "Delivery completion",
        "Redis geospatial queries",
      ].map((x) => (
        <div className="line" key={x}>
          {x}
          <small>Planned</small>
        </div>
      ))}
      <Go to="/">Back to Explore</Go>
    </section>
  );
}
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <Header />
      <main className="wrap">
        <Routes>
          <Route path="/" element={<Explore />} />
          <Route path="/restaurants/:id" element={<Menu />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<History />} />
          <Route path="/orders/:id" element={<Order />} />
          <Route path="/pay/:id" element={<Order pay />} />
          {["restaurant", "admin"].map((type) => (
            <Route
              key={type}
              path={"/" + type + "/:page?"}
              element={<Dashboard type={type} />}
            />
          ))}
          <Route path="/rider" element={<Rider />} />
          <Route path="*" element={<Go to="/">Page missing · Go home</Go>} />
        </Routes>
      </main>
      <Toaster richColors />
    </BrowserRouter>
  </QueryClientProvider>,
);
