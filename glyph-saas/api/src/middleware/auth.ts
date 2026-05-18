import { Context, Next } from 'hono';
import { verify } from 'jsonwebtoken';

export interface AuthContext {
  userId: string;
  clerkId: string;
  email: string;
  tier: string;
}

declare module 'hono' {
  interface ContextVariableMap {
    auth: AuthContext;
  }
}

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized: Missing or invalid authorization header' }, 401);
  }

  const token = authHeader.substring(7); // Remove 'Bearer ' prefix

  try {
    const decoded = verify(token, process.env.CLERK_JWT_SECRET!) as any;
    
    c.set('auth', {
      userId: decoded.sub,
      clerkId: decoded.sub,
      email: decoded.email,
      tier: decoded.tier || 'free',
    });

    await next();
  } catch (error) {
    return c.json({ error: 'Unauthorized: Invalid token' }, 401);
  }
}
