import { NextResponse } from "next/server";
import Stripe from "stripe";
import { adminDb } from "@/lib/firebase-admin";
import { CHECKOUT_SOURCE, PRICE_IDS } from "@/lib/stripe-prices";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

function subscriptionFields(subscription) {
  const periodEnd = subscription.items?.data?.[0]?.current_period_end || subscription.current_period_end;
  return {
    subscriptionStatus: subscription.status,
    trialEndsAt: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    planPriceId: subscription.items?.data?.[0]?.price?.id || null,
    updatedAt: new Date().toISOString(),
  };
}

export async function POST(request) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const { companyId, userId, source } = session.metadata || {};
        if (!companyId || !userId || source !== CHECKOUT_SOURCE || session.mode !== "subscription" ||
            typeof session.subscription !== "string" || typeof session.customer !== "string") break;
        const subscription = await stripe.subscriptions.retrieve(session.subscription);
        const fields = subscriptionFields(subscription);
        if (subscription.customer !== session.customer || subscription.metadata?.companyId !== companyId ||
            subscription.metadata?.userId !== userId || subscription.metadata?.source !== CHECKOUT_SOURCE ||
            !Object.values(PRICE_IDS).includes(fields.planPriceId)) break;

        const ref = adminDb.collection("companies").doc(companyId);
        await adminDb.runTransaction(async (transaction) => {
          const company = (await transaction.get(ref)).data();
          if (!company || company.ownerId !== userId || company.stripeSubscriptionId === subscription.id) return;
          if (company.stripeSubscriptionId && !["canceled", "incomplete_expired"].includes(company.subscriptionStatus)) return;
          transaction.update(ref, {
            ...fields,
            stripeCustomerId: session.customer,
            stripeSubscriptionId: subscription.id,
          });
        });
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const incoming = event.data.object;
        const companyId = incoming.metadata?.companyId;
        if (!companyId) break;
        const ref = adminDb.collection("companies").doc(companyId);
        const subscription = event.type === "customer.subscription.deleted" ? incoming : await stripe.subscriptions.retrieve(incoming.id);
        if (subscription.metadata?.companyId !== companyId) break;
        await adminDb.runTransaction(async (transaction) => {
          const company = (await transaction.get(ref)).data();
          if (!company || company.stripeSubscriptionId !== subscription.id || company.stripeCustomerId !== subscription.customer) return;
          transaction.update(ref, subscriptionFields(subscription));
        });
        break;
      }

      default:
        // Unhandled event types are fine to ignore.
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Webhook handler error:", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
