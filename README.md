# FoodFlow

Local food delivery demo with three Node services, PostgreSQL and a React client. Use Node 22.13+ or a newer supported release (tested with 26.10.0), npm, Docker Desktop or Docker Engine with Compose v2, and configured service databases. For a fresh environment see [configuration and schemas](frontend/README.md#configuration).

```sh
npm run setup
npm run dev
```

Open [FoodFlow](http://localhost:5173). The launcher waits for PostgreSQL and each API, reuses healthy FoodFlow processes, and starts Vite. Ctrl+C stops children it started. Use `npm run db:down` to stop PostgreSQL separately. No reset, migration or seed runs automatically.

See the [frontend guide](frontend/README.md) for the walkthrough, tests and limitations. This local demo has no access control. Use fictional customer details only.
