import type { Pool, PoolClient } from "pg";

// The caller supplies the server-computed SHA-256 digest of the opaque session.
// Never derive the actor from a browser-supplied membership, role, or tenant header.
export async function withTenantSession<T>(
  authPool: Pool,
  portalPool: Pool,
  sessionDigest: Buffer,
  requestedTenant: string,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  if (sessionDigest.length !== 32) throw new Error("session_required");
  const session = await authPool.query<{
    tenant_id: string | null;
    scope: string;
  }>("select tenant_id, scope from preon_private.resolve_session($1)", [
    sessionDigest,
  ]);
  const actor = session.rows[0];
  if (!actor) throw new Error("session_required");
  if (actor.scope === "platform" || actor.tenant_id !== requestedTenant)
    throw new Error("access_denied");
  const client = await portalPool.connect();
  let discard = false;
  try {
    await client.query("begin");
    await client.query(
      "select set_config('preon.tenant',$1,true), set_config('preon.session_digest',$2,true)",
      [actor.tenant_id, sessionDigest.toString("hex")],
    );
    // Recheck on the business connection; each protected statement also evaluates live RLS.
    if (!(await client.query("select 1 from preon_private.actor()")).rowCount)
      throw new Error("session_required");
    const result = await operation(client);
    await client.query("commit");
    return result;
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
