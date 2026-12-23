// FIX: verify the untouched bytes. Forged events are still rejected.
export function readStripeEvent({ stripe, rawBody, signature, secret }) {
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}
