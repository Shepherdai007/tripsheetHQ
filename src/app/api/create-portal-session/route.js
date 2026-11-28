import { NextResponse } from "next/server";
import Stripe from "stripe";
import { appUrl, authenticatedUser, ownedCompany } from "@/lib/server-access";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(request) {
  const user = await authenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  try {
    const access = await ownedCompany(user.uid);
    if (!access) return NextResponse.json({ error: "Only the company owner can manage billing." }, { status: 403 });
    const { stripeCustomerId, stripeSubscriptionId } = access.company;
    if (!stripeCustomerId || !stripeSubscriptionId) {
      return NextResponse.json({ error: "No billing account found for this company yet." }, { status: 400 });
    }
    const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    if (subscription.customer !== stripeCustomerId || subscription.metadata?.companyId !== access.ref.id) {
      return NextResponse.json({ error: "This billing account could not be verified. Contact support." }, { status: 403 });
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: stripeCustomerId,
      return_url: appUrl("/admin"),
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Stripe portal session error:", err.code);
    return NextResponse.json({ error: "Could not open billing portal. Please try again." }, { status: 500 });
  }
}
