// BUG: the body is parsed and re-serialized before verification. Stripe signs
// the exact bytes it sent, so every genuine payment event is rejected.
export function readStripeEvent({ stripe, rawBody, signature, secret }) {
  const body = JSON.parse(rawBody.toString('utf8'));
  return stripe.webhooks.constructEvent(JSON.stringify(body), signature, secret);
}
