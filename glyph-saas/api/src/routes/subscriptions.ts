import { Hono } from 'hono';
import Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users, subscriptions } from '../db/schema.js';
import { PRICING_TIERS, getTierFeatures } from '../utils/pricing.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-01-25' });

export const subscriptionRoutes = new Hono();

// Create checkout session
subscriptionRoutes.post('/checkout', async (c) => {
  const auth = c.get('auth');
  
  try {
    const body = await c.req.json();
    const { tier = 'pro', billingPeriod = 'monthly' } = body;

    // Get user from database
    const [user] = await db.select().from(users).where(eq(users.clerkId, auth.clerkId));
    
    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    // Get or create Stripe customer
    let customerId = user.stripeCustomerId;
    
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: auth.email,
        metadata: {
          clerkId: auth.clerkId,
          userId: user.id,
        },
      });
      
      customerId = customer.id;
      
      // Update user with Stripe customer ID
      await db.update(users)
        .set({ stripeCustomerId: customerId })
        .where(eq(users.clerkId, auth.clerkId));
    }

    // Get price ID based on tier and billing period
    const tierConfig = PRICING_TIERS[tier as keyof typeof PRICING_TIERS];
    let priceId: string;
    
    if (tier === 'pro' && billingPeriod === 'yearly') {
      priceId = tierConfig.stripeYearlyPriceId!;
    } else {
      priceId = tierConfig.stripeMonthlyPriceId!;
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${process.env.FRONTEND_URL}/billing?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/pricing`,
      metadata: {
        tier,
        billingPeriod,
        clerkId: auth.clerkId,
      },
    });

    return c.json({ sessionId: session.id, url: session.url });
  } catch (error) {
    console.error('Checkout error:', error);
    return c.json({ error: 'Failed to create checkout session' }, 500);
  }
});

// Create customer portal session
subscriptionRoutes.post('/portal', async (c) => {
  const auth = c.get('auth');
  
  try {
    const [user] = await db.select().from(users).where(eq(users.clerkId, auth.clerkId));
    
    if (!user || !user.stripeCustomerId) {
      return c.json({ error: 'No subscription found' }, 404);
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${process.env.FRONTEND_URL}/billing`,
    });

    return c.json({ url: session.url });
  } catch (error) {
    console.error('Portal error:', error);
    return c.json({ error: 'Failed to create portal session' }, 500);
  }
});

// Get current subscription status
subscriptionRoutes.get('/status', async (c) => {
  const auth = c.get('auth');
  
  try {
    const [user] = await db.select().from(users).where(eq(users.clerkId, auth.clerkId));
    
    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    const [subscription] = await db.select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, user.id));

    const features = getTierFeatures(user.tier as keyof typeof PRICING_TIERS);

    return c.json({
      tier: user.tier,
      status: subscription?.status || 'none',
      currentPeriodEnd: subscription?.currentPeriodEnd,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd,
      features,
    });
  } catch (error) {
    console.error('Status error:', error);
    return c.json({ error: 'Failed to get subscription status' }, 500);
  }
});
