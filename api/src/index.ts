import { Elysia } from "elysia";

const app = new Elysia()
  .get("/", () => ({
    name: "SmartSafe API",
    status: "ok",
    message: "API is running",
  }))
  .get("/health", () => ({
    status: "ok",
    service: "jagabox-api",
  }))
  .listen(3000);

console.log(
  `SmartSafe API listening at http://${app.server?.hostname}:${app.server?.port}`,
);