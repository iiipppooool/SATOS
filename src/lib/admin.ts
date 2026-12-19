import "server-only";
import { notFound } from "next/navigation";
import { isAdminEmail, requireUser, type CurrentUser } from "./auth";

/** Pages and actions for admins only. Non-admins get a 404, not a hint. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin" || !isAdminEmail(user.email)) notFound();
  return user;
}
