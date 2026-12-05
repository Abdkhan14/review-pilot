import "server-only";
import { getSessionUser } from "@/lib/session";

/**
 * Whether this request is a test scan. Test scans skip every limit and count
 * nothing, so only an admin's `?testing=true` is honoured; anyone else's is a
 * normal scan. Ordinary scans never read the session.
 */
export async function isTestScan(testing: string | null | undefined, headers: Headers): Promise<boolean> {
  if (testing !== "true") return false;
  const user = await getSessionUser(headers);
  return user?.role === "admin";
}
