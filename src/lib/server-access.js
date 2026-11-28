import { adminAuth, adminDb } from "@/lib/firebase-admin";

export async function authenticatedUser(request) {
  const match = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") || "");
  if (!match) return null;
  try {
    return await adminAuth.verifyIdToken(match[1], true);
  } catch {
    return null;
  }
}

export async function ownedCompany(uid) {
  const profile = (await adminDb.collection("users").doc(uid).get()).data();
  if (profile?.role !== "admin" || !profile.companyId) return null;
  const ref = adminDb.collection("companies").doc(profile.companyId);
  const company = (await ref.get()).data();
  return company?.ownerId === uid ? { ref, company } : null;
}

export function appUrl(path) {
  return new URL(path, process.env.APP_ORIGIN || "https://tripsheethq.com").href;
}
