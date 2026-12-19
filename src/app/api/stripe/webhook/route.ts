import type Stripe from "stripe";
import { stripe, syncSubscription } from "@/lib/billing";

/**
 * Stripe webhook. Every relevant event is handled the same way: work out the
 * customer and re-read their subscription from Stripe. Re-reading instead of
 * trusting the event body makes the handler safe against out-of-order and
 * duplicate deliveries, both of which Stripe documents as possible.
 */

export const dynamic = "force-dynamic";

const HANDLED = new Set<string>([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
]);

function customerOf(event: Stripe.Event): string | null {
  const object = event.data.object as { customer?: string | { id: string } | null };
  const customer = object.customer;
  if (!customer) return null;
  return typeof customer === "string" ? customer : customer.id;
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Webhook not configured.", { status: 400 });

  // The signature is over the exact bytes, so read the raw body, not JSON.
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return new Response("Invalid signature.", { status: 400 });
  }

  if (HANDLED.has(event.type)) {
    const customer = customerOf(event);
    if (customer) await syncSubscription(customer);
  }
  return Response.json({ received: true });
}
