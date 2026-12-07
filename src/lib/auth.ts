import { verifySession } from "./admin-session";
import { cookies } from "next/headers";

export const adminCookieName = "heidi_admin_session";

export function getAdminPassword(): string {
  return process.env.NEXT_ADMIN_PASSWORD?.trim() || "";
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return verifySession(store.get(adminCookieName)?.value, getAdminPassword());
}
