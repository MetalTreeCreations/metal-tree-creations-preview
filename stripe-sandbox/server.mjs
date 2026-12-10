import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, resolve } from 'node:path';
import Stripe from 'stripe';

const catalog = new Map([
  ['metal-fireplace', 'price_1UlDaIQU0SmFm8RLHoPYtbO8'],
  ['metal-mug-stove', 'price_1UlDaEQU0SmFm8RL1xFSRaEV'],
  ['collapsible-grill', 'price_1UlDaMQU0SmFm8RLvz9Hjjwq'],
]);
const integration = 'brasa-sandbox-ktrmdvps';
const root = fileURLToPath(new URL('../', import.meta.url));
const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' };
const publicPath = /^(?:\/(?:about|contact|services|policies|shop|checkout)(?:\/[a-z][a-z-]*)*\/?|\/|\/[a-z][a-z-]*\.(?:css|js)|\/assets\/[a-z][a-z-]*\.webp)$/;

function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

async function readBody(request) {
  const parts = [];
  let length = 0;
  for await (const part of request) {
    length += part.length;
    if (length > 256 * 1024) throw new Error('Request too large');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

function requestItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > catalog.size) return null;
  const ids = new Set();
  const lines = [];
  for (const item of items) {
    const { id, quantity } = item ?? {};
    if (!catalog.has(id) || ids.has(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null;
    ids.add(id);
    lines.push({ price: catalog.get(id), quantity });
  }
  return lines;
}

export function createPrototype({ stripe, origin, webhookSecret, automaticTax }) {
  return createServer(async (req, res) => {
    let requestUrl;
    try { requestUrl = new URL(req.url, origin); }
    catch { return json(res, 400, { error: 'Invalid request URL.' }); }
    if (requestUrl.origin !== origin) return json(res, 400, { error: 'Invalid request origin.' });
    const { pathname, search } = requestUrl;
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'");

    if (req.method === 'POST' && pathname === '/api/checkout') {
      if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') {
        return json(res, 403, { error: 'Open the sandbox store to start checkout.' });
      }
      let payload;
      try {
        payload = JSON.parse((await readBody(req)).toString());
      } catch {
        return json(res, 400, { error: 'Invalid checkout request.' });
      }
      const items = requestItems(payload?.items);
      const token = payload?.attempt;
      if (!items || typeof token !== 'string' || !/^[a-f0-9-]{36}$/.test(token)) {
        return json(res, 400, { error: 'Review your cart and try again.' });
      }
      try {
        const session = await stripe.checkout.sessions.create({
          mode: 'payment',
          line_items: items,
          integration_identifier: integration,
          automatic_tax: { enabled: automaticTax },
          metadata: { prototype: integration },
          success_url: `${origin}/shop/checkout/?stripe_test=returned`,
          cancel_url: `${origin}/shop/checkout/`,
        }, { idempotencyKey: `brasa-sandbox-${token}` });
        if (session.livemode !== false || !session.url?.startsWith('https://checkout.stripe.com/')) {
          return json(res, 502, { error: 'Stripe did not return a sandbox checkout link.' });
        }
        return json(res, 200, { url: session.url });
      } catch {
        return json(res, 502, { error: 'Sandbox checkout is unavailable. Try again or check the Stripe configuration.' });
      }
    }

    if (req.method === 'POST' && pathname === '/api/stripe-webhook') {
      if (!webhookSecret) return json(res, 503, { error: 'Sandbox webhook is not configured.' });
      let event;
      try {
        event = stripe.webhooks.constructEvent(await readBody(req), req.headers['stripe-signature'], webhookSecret);
      } catch {
        return json(res, 400, { error: 'Invalid Stripe signature.' });
      }
      const session = event.data.object;
      if (event.livemode === false && session.metadata?.prototype === integration) {
        if (event.type === 'checkout.session.async_payment_failed') {
          console.info('Sandbox payment failed', session.id);
        }
        if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)
            && session.payment_status === 'paid') {
          console.info('Sandbox payment verified', session.id);
        }
      }
      return json(res, 200, { received: true });
    }

    if (req.method !== 'GET' || !publicPath.test(pathname)) return json(res, 404, { error: 'Page not found.' });
    if (!extname(pathname) && !pathname.endsWith('/')) {
      res.writeHead(308, { Location: `${pathname}/${search}` });
      return res.end();
    }
    const file = extname(pathname) ? pathname.slice(1) : pathname.replace(/^\/|\/$/g, '') + '/index.html';
    const filename = resolve(root, file.replace(/^\//, ''));
    let body;
    try { body = await readFile(filename); }
    catch { return json(res, 404, { error: 'Page not found.' }); }
    if (file === 'shop/checkout/index.html') {
      body = body.toString().replace('<html lang="en">', `<html lang="en" data-stripe-sandbox="${automaticTax ? 'tax' : 'payment'}">`);
    }
    res.writeHead(200, { 'Content-Type': contentTypes[extname(file)], 'Cache-Control': 'no-store' });
    res.end(body);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const key = process.env.STRIPE_SANDBOX_KEY;
  const port = Number(process.env.PORT ?? 8788);
  const origin = new URL(process.env.STRIPE_PROTOTYPE_ORIGIN ?? `http://localhost:${port}`).origin;
  if (!key?.startsWith('rk_test_')) throw new Error('Configure a restricted Stripe sandbox key in the host’s secret store.');
  createPrototype({
    stripe: new Stripe(key),
    origin,
    webhookSecret: process.env.STRIPE_SANDBOX_WEBHOOK_SECRET,
    automaticTax: process.env.STRIPE_SANDBOX_AUTOMATIC_TAX === 'true',
  }).listen(port);
}
