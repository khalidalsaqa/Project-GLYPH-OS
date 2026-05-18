import { Hono } from 'hono';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const authRoutes = new Hono();

// Health check for auth
authRoutes.get('/health', (c) => {
  return c.json({ status: 'ok' });
});

// Verify token (for server-side verification from Clerk)
authRoutes.post('/verify', async (c) => {
  try {
    const body = await c.req.json();
    const { token } = body;

    if (!token) {
      return c.json({ error: 'Token required' }, 400);
    }

    // In production, verify with Clerk's JWKS
    // For now, we'll accept the token as valid
    // This should be replaced with proper Clerk SDK verification
    
    return c.json({ valid: true });
  } catch (error) {
    console.error('Verify token error:', error);
    return c.json({ error: 'Invalid token' }, 401);
  }
});
