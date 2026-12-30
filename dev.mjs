import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
const children = new Set();
let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const c of children) c.kill("SIGTERM");
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => shutdown(0));
function launch(name, cwd, file) {
  const child = spawn(process.execPath, [file], {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.add(child);
  for (const input of [child.stdout, child.stderr])
    createInterface({ input }).on("line", (line) =>
      console.log("[" + name + "]", line),
    );
  child.on("exit", () => {
    children.delete(child);
    if (!stopping) {
      console.error(name + " stopped. Check configuration and port.");
      shutdown(1);
    }
  });
}
async function check(port, path) {
  try {
    return await (
      await fetch("http://127.0.0.1:" + port + "/" + path, {
        signal: AbortSignal.timeout(1200),
      })
    ).json();
  } catch {
    return null;
  }
}
try {
  for (const [i, name] of ["restaurant", "order", "payment"].entries()) {
    if (stopping) break;
    const cwd = "services/" + name + "-service",
      port = 3001 + i;
    const env = parseEnv(readFileSync(cwd + "/.env", "utf8"));
    for (const key of [
      "DB_HOST",
      "DB_PORT",
      "DB_USER",
      "DB_PASSWORD",
      "DB_NAME",
      ...[
        ["ORDER_SERVICE_URL"],
        ["RESTAURANT_SERVICE_URL", "PAYMENT_SERVICE_URL"],
        [],
      ][i],
    ]) {
      if (!env[key]) throw Error("Set " + key + " in " + cwd + "/.env");
    }
    if (Number(env.PORT || port) !== port)
      throw Error("Set " + cwd + " PORT to " + port);
    const current = await check(port, "health");
    if (stopping) break;
    if (current?.service === name + "-service")
      console.log("[" + name + "] Reusing existing service on " + port);
    else launch(name, cwd, "src/server.js");
    let ready = false;
    for (let j = 0; j < 40 && !stopping; j++) {
      if ((await check(port, "ready"))?.status === "ready") {
        ready = true;
        break;
      }
      await delay(250);
    }
    if (!ready && !stopping)
      throw Error(
        name +
          " unavailable. Check database " +
          env.DB_NAME +
          " and " +
          cwd +
          "/.env",
      );
  }
  if (!stopping)
    launch("frontend", "frontend", "node_modules/vite/bin/vite.js");
} catch (e) {
  console.error(e.message);
  shutdown(1);
}
