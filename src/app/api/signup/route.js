import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { authenticatedUser } from "@/lib/server-access";
import { inviteCodePattern, newInviteCode } from "@/lib/company-invite";

export async function POST(request) {
  const user = await authenticatedUser(request);
  if (!user?.email) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const role = body?.kind === "company" ? "admin" : body?.kind === "driver" ? "driver" : null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const companyName = typeof body?.companyName === "string" ? body.companyName.trim() : "";
  const inviteCode = typeof body?.inviteCode === "string" ? body.inviteCode.trim().toUpperCase() : "";
  if (!role || !name || name.length > 120 || (role === "admin" && (!companyName || companyName.length > 120))) {
    return NextResponse.json({ error: "Enter a valid name and signup details." }, { status: 400 });
  }
  if (role === "driver" && !inviteCodePattern.test(inviteCode)) {
    return NextResponse.json({ error: "Ask your dispatcher for the current invite code." }, { status: 400 });
  }

  const profileRef = adminDb.collection("users").doc(user.uid);
  const companies = adminDb.collection("companies");
  const invites = adminDb.collection("companyInvites");
  const newCompany = companies.doc();
  try {
    const result = await adminDb.runTransaction(async (transaction) => {
      const existing = (await transaction.get(profileRef)).data();
      if (existing) {
        if (existing.role !== role || !existing.companyId) return null;
        const company = (await transaction.get(companies.doc(existing.companyId))).data();
        const inviteRef = invites.doc(existing.companyId);
        const invite = (await transaction.get(inviteRef)).data();
        if (role === "admin" && company?.ownerId === user.uid) {
          const code = invite?.code || newInviteCode();
          if (!invite) transaction.create(inviteRef, { code });
          return { inviteCode: code };
        }
        return role === "driver" && company && invite?.code === inviteCode ? {} : null;
      }

      const createdAt = new Date().toISOString();
      let companyId;
      let result = {};
      if (role === "admin") {
        const code = newInviteCode();
        companyId = newCompany.id;
        transaction.create(newCompany, { name: companyName, ownerId: user.uid, createdAt });
        transaction.create(invites.doc(companyId), { code });
        result = { inviteCode: code };
      } else {
        const matches = await transaction.get(invites.where("code", "==", inviteCode).limit(2));
        if (matches.size !== 1) return null;
        companyId = matches.docs[0].id;
      }
      transaction.create(profileRef, { name, email: user.email, role, companyId, createdAt });
      return result;
    });
    if (!result) {
      return NextResponse.json({ error: "This signup could not be completed. Check your invite or sign in to your existing account." }, { status: 409 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("Signup could not be saved:", error.code);
    return NextResponse.json({ error: "Could not finish signup. Try again with the same email." }, { status: 500 });
  }
}
