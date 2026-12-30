import { Link } from "react-router-dom";
import { Button } from "./ui/button";
import { message } from "../api";
export const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export const date = (d) => (d ? new Date(d).toLocaleString("en-IN") : "—");
export const label = (s) =>
  s
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
export function Badge({ value }) {
  return (
    <span
      className={
        "badge " +
        (/FAILED|CLOSED|REJECTED|CANCELLED|UNAVAILABLE|UNREACHABLE/.test(value)
          ? "red"
          : /PENDING|CHECKING|PLANNED|NOT IMPLEMENTED/.test(value)
            ? "amber"
            : "")
      }
    >
      {label(value)}
    </span>
  );
}
export function State({ q, children }) {
  if (q.isError)
    return (
      <div role="alert" className="panel warn">
        {message(q.error)}{" "}
        <button onClick={() => q.refetch()}>Try again</button>
      </div>
    );
  if (q.isPending)
    return (
      <div
        aria-label="Loading"
        className="h-36 rounded-2xl bg-stone-200 animate-pulse"
      />
    );
  if (Array.isArray(q.data) && !q.data.length)
    return <div className="panel">No records yet.</div>;
  return children(q.data);
}
export function Go({ to, children, secondary = false, ...props }) {
  return (
    <Button variant={secondary ? "outline" : "default"} asChild>
      <Link to={to} {...props}>
        {children}
      </Link>
    </Button>
  );
}
export function Photo({ name }) {
  const photos = {
    pizza: /pizza|italian/i,
    burger: /burger|fast food/i,
    pasta: /pasta/i,
    fries: /fries/i,
    coffee: /coffee/i,
    rice: /rice/i,
    bread: /bread|naan/i,
    indian: /spice|indian/i,
    curry: /dal|paneer|masala/i,
  };
  const key = Object.keys(photos).find((k) => photos[k].test(name)) || "hero";
  return (
    <img
      alt=""
      src={"/" + key + ".jpg"}
      onError={(e) => {
        if (!e.target.src.endsWith("hero.jpg")) e.target.src = "/hero.jpg";
      }}
    />
  );
}
export function Metrics({ values }) {
  return (
    <div className="metrics">
      {Object.entries(values).map(([k, v]) => (
        <div className="panel" key={k}>
          <small>{k}</small>
          <h2>{v}</h2>
        </div>
      ))}
    </div>
  );
}
