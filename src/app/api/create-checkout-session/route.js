import { NextResponse } from "next/server";
import Stripe from "stripe";
import { appUrl, authenticatedUser, ownedCompany } from "@/lib/server-access";
import { CHECKOUT_SOURCE, PRICE_IDS } from "@/lib/stripe-prices";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(request) {
  const user = await authenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  try {
    const { plan } = (await request.json().catch(() => null)) || {};
    if (typeof plan !== "string" || !Object.hasOwn(PRICE_IDS, plan)) {
      return NextResponse.json({ error: "Choose an available plan." }, { status: 400 });
    }
    const access = await ownedCompany(user.uid);
    if (!access) return NextResponse.json({ error: "Only the company owner can manage billing." }, { status: 403 });
    if (access.company.stripeSubscriptionId &&
        !["canceled", "incomplete_expired"].includes(access.company.subscriptionStatus)) {
      return NextResponse.json({ error: "Manage your existing subscription from the billing page." }, { status: 409 });
    }

    const metadata = { companyId: access.ref.id, userId: user.uid, source: CHECKOUT_SOURCE };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: PRICE_IDS[plan], quantity: 1 }],
      subscription_data: {
        trial_period_days: 7,
        metadata,
      },
      metadata,
      success_url: appUrl("/admin?checkout=success"),
      cancel_url: appUrl("/pricing?checkout=cancelled"),
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Stripe checkout session error:", err.code);
    return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 500 });
  }
}
