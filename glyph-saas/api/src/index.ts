import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { errorHandler } from 'hono/error-handler';
import { authMiddleware } from './middleware/auth.js';
import { authRoutes } from './routes/auth.js';
import { subscriptionRoutes } from './routes/subscriptions.js';
import { notesRoutes } from './routes/notes.js';
import { flashcardsRoutes } from './routes/flashcards.js';
import { aiRoutes } from './routes/ai.js';
import { documentsRoutes } from './routes/documents.js';
import { analyticsRoutes } from './routes/analytics.js';

const app = new Hono();

// Global middleware
app.use('*', logger());
app.use('*', cors({
  origin: ['http://localhost:3000', 'https://glyph.app'],
  credentials: true,
}));
app.use('/api/*', errorHandler());

// Health check
app.get('/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
const apiRoutes = new Hono();

// Public routes
apiRoutes.route('/auth', authRoutes);

// Protected routes (all routes below require authentication)
apiRoutes.use('/*', authMiddleware);
apiRoutes.route('/subscriptions', subscriptionRoutes);
apiRoutes.route('/notes', notesRoutes);
apiRoutes.route('/flashcards', flashcardsRoutes);
apiRoutes.route('/ai', aiRoutes);
apiRoutes.route('/documents', documentsRoutes);
apiRoutes.route('/analytics', analyticsRoutes);

app.route('/api', apiRoutes);

export default app;
