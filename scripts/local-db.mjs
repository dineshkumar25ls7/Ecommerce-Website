import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
export function localDB(filename = ":memory:") {
  const db = new DatabaseSync(filename);
  db.exec("CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)");
  for (const file of fs
    .readdirSync("drizzle")
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT name FROM local_migrations WHERE name=?").get(file))
      continue;
    db.exec("BEGIN");
    try {
      db.exec(fs.readFileSync("drizzle/" + file, "utf8"));
      db.prepare("INSERT INTO local_migrations VALUES(?)").run(file);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function statement(sql, values = []) {
    return {
      bind: (...args) => statement(sql, args),
      first: async () => db.prepare(sql).get(...values),
      all: async () => ({ results: db.prepare(sql).all(...values) }),
      run: () => ({ meta: db.prepare(sql).run(...values) }),
    };
  }
  return {
    prepare: statement,
    async batch(stmts) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const results = stmts.map((s) => s.run());
        db.exec("COMMIT");
        return results;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
