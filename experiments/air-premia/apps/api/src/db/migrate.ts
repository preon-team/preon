import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Pool } from "pg";

const files = [
  "0001_roles_and_schemas.sql",
  "0002_tenant_and_identity.sql",
  "0003_employment_hr_and_content.sql",
  "0004_journey_assignment_and_space.sql",
  "0005_learning_records_audit_and_jobs.sql",
  "0006_grants_and_rls_policies.sql",
] as const;
const directory = new URL("../../../../db/migrations/", import.meta.url);

// Called with the dedicated deployment pool. Bootstrap, grants, and ledger commit together.
export async function migrate(pool: Pool) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(17321, 34)");
    const { rows } = await client.query(
      "select to_regclass('preon_private.migration') as ledger",
    );
    const history = rows[0].ledger
      ? (
          await client.query<{ name: string; checksum: string }>(
            "select name, checksum from preon_private.migration order by name",
          )
        ).rows
      : [];
    if (history.some((entry, i) => files[i] !== entry.name)) {
      throw new Error("Unexpected migration history");
    }
    const applied: string[] = [];
    for (const [i, name] of files.entries()) {
      const sql = (await readFile(new URL(name, directory), "utf8")).replaceAll(
        "\r\n",
        "\n",
      );
      const checksum = createHash("sha256").update(sql).digest("hex");
      if (history[i]) {
        if (history[i]?.checksum !== checksum)
          throw new Error("Applied migration checksum mismatch: " + name);
        continue;
      }
      await client.query(sql);
      await client.query("set local role preon_migrator");
      if (i === 0)
        await client.query(
          "create table preon_private.migration (name text primary key, checksum text not null)",
        );
      await client.query("insert into preon_private.migration values ($1,$2)", [
        name,
        checksum,
      ]);
      applied.push(name);
    }
    await client.query("commit");
    return applied;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
