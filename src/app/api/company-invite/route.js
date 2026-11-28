import { NextResponse } from "next/server";
import { authenticatedUser, ownedCompany } from "@/lib/server-access";
import { newInviteCode } from "@/lib/company-invite";
import { adminDb } from "@/lib/firebase-admin";

export async function POST(request) {
  const user = await authenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  try {
    const access = await ownedCompany(user.uid);
    if (!access) return NextResponse.json({ error: "Only the company owner can replace the invite code." }, { status: 403 });
    const inviteCode = newInviteCode();
    await adminDb.collection("companyInvites").doc(access.ref.id).set({ code: inviteCode });
    return NextResponse.json({ inviteCode });
  } catch (error) {
    console.error("Invite code could not be replaced:", error.code);
    return NextResponse.json({ error: "Could not replace the invite code." }, { status: 500 });
  }
}
