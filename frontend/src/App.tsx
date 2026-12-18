import { useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ConciergeBell,
  Compass,
  ReceiptText,
  ChevronDown,
  Store,
  Bike,
  UserRound,
} from "lucide-react";
import { Shop, useData } from "./api";
import { Explore, Menu, Orders } from "./Customer";
import { Kitchen, Riders } from "./Dashboards";
const customers = ["Priya Sharma", "Rahul Verma", "Neha Reddy"];
export default function App() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [customer, set] = useState(sessionStorage.customer || customers[0]);
  const role =
    pathname === "/kitchen"
      ? "/kitchen"
      : pathname === "/delivery"
        ? "/delivery"
        : "/";
  const shops = useData<Shop[]>("/restaurants");
  return (
    <>
      <header>
        <div className="wrap bar">
          <Link to="/" className="brand">
            <ConciergeBell size={32} strokeWidth={2.5} />
            FoodFlow
          </Link>
          {role === "/" && (
            <nav>
              <NavLink
                to="/"
                className={pathname !== "/orders" ? "active" : ""}
              >
                <Compass />
                Explore
              </NavLink>
              <NavLink to="/orders">
                <ReceiptText />
                My orders
              </NavLink>
            </nav>
          )}
          <div className="controls">
            <label className="role">
              <span>Demo role</span>
              {role === "/" ? (
                <UserRound />
              ) : role === "/kitchen" ? (
                <Store />
              ) : (
                <Bike />
              )}
              <select
                aria-label="Demo role"
                value={role}
                onChange={(e) => navigate(e.target.value)}
              >
                <option value="/">Customer</option>
                <option value="/kitchen">Restaurant</option>
                <option value="/delivery">Delivery partner</option>
              </select>
              <ChevronDown />
            </label>
            {role === "/" && (
              <label className="profile" title={customer}>
                {customer
                  .split(" ")
                  .map((n: string) => n[0])
                  .join("")}
                <select
                  aria-label="Demo customer"
                  value={customer}
                  onChange={(e) => {
                    sessionStorage.customer = e.target.value;
                    set(e.target.value);
                    navigate("/");
                  }}
                >
                  {customers.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </header>
      <main className="wrap" key={customer}>
        {!shops.data ? (
          <p>{shops.error || "Loading restaurants…"}</p>
        ) : (
          <Routes>
            <Route
              path="/"
              element={<Explore shops={shops.data} customer={customer} />}
            />
            <Route
              path="/menu/:id"
              element={<Menu shops={shops.data} customer={customer} />}
            />
            <Route
              path="/orders"
              element={<Orders shops={shops.data} customer={customer} />}
            />
            <Route
              path="/kitchen"
              element={<Kitchen shops={shops.data} refresh={shops.refresh} />}
            />
            <Route path="/delivery" element={<Riders />} />
            <Route path="*" element={<Link to="/">Back to restaurants</Link>} />
          </Routes>
        )}
      </main>
      <footer>
        Local demo · No authentication or authorization · Simulated payments
        only
      </footer>
    </>
  );
}
