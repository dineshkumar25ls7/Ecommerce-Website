import http from "node:http";
import fs from "node:fs";
import { localDB } from "./local-db.mjs";
import "./build.mjs";
const { default: worker } = await import("../dist/server/index.js");
fs.mkdirSync(".local", { recursive: true });
const DB = localDB(".local/shop.sqlite");
const portFlag = process.argv.indexOf("--port");
const port = Number(
  process.env.PORT || (portFlag >= 0 ? process.argv[portFlag + 1] : 3000),
);
http
  .createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      // Only hosted Sites dispatch can attest an owner identity.
      delete req.headers["oai-authenticated-user-id"];
      delete req.headers["oai-authenticated-user-email"];
      const response = await worker.fetch(
        new Request("http://localhost" + req.url, {
          method: req.method,
          headers: req.headers,
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
        { DB, ADMIN_EMAIL: process.env.ADMIN_EMAIL, ADMIN_PASSWORD: process.env.ADMIN_PASSWORD },
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(500);
      res.end("Store unavailable");
    }
  })
  .listen(port, "0.0.0.0", () => console.log("JVLcart listening on " + port));
