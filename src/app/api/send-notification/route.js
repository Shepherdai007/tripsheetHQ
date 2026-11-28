import { NextResponse } from "next/server";
import { adminDb, adminMessaging } from "@/lib/firebase-admin";
import { authenticatedUser } from "@/lib/server-access";

export async function POST(request) {
  const user = await authenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const { messageId } = (await request.json().catch(() => null)) || {};
  if (typeof messageId !== "string" || !/^[A-Za-z0-9]{20}$/.test(messageId)) {
    return NextResponse.json({ error: "A saved message is required." }, { status: 400 });
  }

  const users = adminDb.collection("users");
  const messageRef = adminDb.collection("messages").doc(messageId);
  try {
    const notification = await adminDb.runTransaction(async (transaction) => {
      const message = (await transaction.get(messageRef)).data();
      if (message?.senderUid !== user.uid || typeof message.companyId !== "string") return null;
      const company = (await transaction.get(adminDb.collection("companies").doc(message.companyId))).data();
      const sender = (await transaction.get(users.doc(user.uid))).data();
      if (!company || !["trialing", "active"].includes(company.subscriptionStatus) ||
          sender?.companyId !== message.companyId || sender.role !== message.senderRole) return null;
      const fromOwner = sender.role === "admin" && company.ownerId === user.uid;
      const fromDriver = sender.role === "driver" && message.driverId === user.uid;
      if (!fromOwner && !fromDriver) return null;
      if (message.pushClaimedAt) return {};

      const recipientId = fromOwner ? message.driverId : company.ownerId;
      if (typeof recipientId !== "string" || !recipientId) return {};
      const recipient = (await transaction.get(users.doc(recipientId))).data();
      if (recipient?.companyId !== message.companyId || recipient.role !== (fromOwner ? "driver" : "admin")) return null;
      if (!recipient.fcmToken) return {};

      transaction.update(messageRef, { pushClaimedAt: new Date().toISOString() });
      return {
        token: recipient.fcmToken,
        data: {
          title: fromOwner ? "New dispatch message" : "New driver reply",
          body: "Open TripSheetHQ to read the message.",
          url: fromOwner ? "/messages" : "/admin/messages",
        },
      };
    });
    if (!notification) return NextResponse.json({ error: "Message unavailable." }, { status: 404 });
    if (notification.token) await adminMessaging.send(notification);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Push notification could not be sent:", error.code);
    return NextResponse.json({ error: "Push notification could not be sent." }, { status: 500 });
  }
}
