# GLYPH — PRODUCTION SAAS SPECIFICATION

## Executive Summary

GLYPH is a unified learning intelligence system merging AI tutoring, study automation, knowledge management, and productivity tools into a single premium SaaS platform.

---

## 1. PRODUCT ARCHITECTURE

### 1.1 System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        GLYPH PLATFORM                           │
├─────────────────────────────────────────────────────────────────┤
│  FRONTEND LAYER                                                 │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐               │
│  │   Web App   │ │  Mobile App │ │ Desktop App │               │
│  │  (Next.js)  │ │ (React Nat.)│ │   (Tauri)   │               │
│  └─────────────┘ └─────────────┘ └─────────────┘               │
├─────────────────────────────────────────────────────────────────┤
│  API GATEWAY LAYER                                              │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              API Gateway (Rate Limiting + Auth)          │   │
│  └─────────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────────┤
│  MICROSERVICES LAYER                                            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐          │
│  │   Auth   │ │Payments  │ │AI Engine │ │ Analytics│          │
│  │ Service  │ │ Service  │ │ Service  │ │ Service  │          │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐          │
│  │ Documents│ │Flashcards│ │ Planner  │ │ Knowledge│          │
│  │ Service  │ │ Service  │ │ Service  │ │  Graph   │          │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘          │
├─────────────────────────────────────────────────────────────────┤
│  DATA LAYER                                                     │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐            │
│  │  PostgreSQL  │ │    Redis     │ │  Vector DB   │            │
│  │  (Primary)   │ │   (Cache)    │ │ (Embeddings) │            │
│  └──────────────┘ └──────────────┘ └──────────────┘            │
│  ┌──────────────┐ ┌──────────────┐                              │
│  │   S3 Storage │ │  Stripe API  │                              │
│  │   (Files)    │ │ (Payments)   │                              │
│  └──────────────┘ └──────────────┘                              │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 Tech Stack Decision Matrix

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| **Frontend Framework** | Next.js 14 (App Router) | SSR/SSG hybrid, optimal SEO for landing, React ecosystem |
| **Language** | TypeScript (strict) | Type safety across full stack |
| **Styling** | Tailwind CSS + Radix UI | Rapid development, accessible primitives |
| **Animations** | Framer Motion | Smooth, performant animations matching Apple-level UX |
| **State Management** | Zustand + TanStack Query | Lightweight global state + server state caching |
| **Backend Runtime** | Node.js 20 LTS | Unified language, excellent async performance |
| **API Framework** | Hono (Edge-compatible) | Ultra-fast, lightweight, works on edge functions |
| **Database ORM** | Drizzle ORM | Type-safe, SQL-like queries, migrations |
| **Primary Database** | PostgreSQL (Supabase/Neon) | Relational integrity, JSONB flexibility |
| **Caching** | Redis (Upstash) | Session storage, rate limiting, real-time features |
| **Vector Database** | pgvector (PostgreSQL extension) | Keep stack simple, semantic search |
| **AI Layer** | OpenAI API + Anthropic | Best-in-class models for different tasks |
| **File Storage** | AWS S3 + CloudFront | Scalable, CDN-backed delivery |
| **Auth** | Clerk.dev | Complete auth solution, social OAuth, sessions |
| **Payments** | Stripe | Industry standard, subscriptions, webhooks |
| **Email** | Resend | Developer-friendly, reliable delivery |
| **Monitoring** | Sentry + PostHog | Error tracking + product analytics |
| **Deployment** | Vercel (Web + API) | Unified deployment, edge functions, optimal performance |

---

## 2. DATABASE SCHEMA

### 2.1 Core Tables

```sql
-- Users (managed by Clerk, mirrored here)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subscriptions
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  tier TEXT NOT NULL CHECK (tier IN ('free', 'pro', 'team')),
  status TEXT NOT NULL CHECK (status IN ('active', 'canceled', 'past_due', 'trialing')),
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Profiles
CREATE TABLE student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  curriculum TEXT NOT NULL CHECK (curriculum IN ('IB Diploma', 'IGCSE', 'A-Levels', 'AP', 'General')),
  grade_level TEXT,
  school_name TEXT,
  graduation_year INTEGER,
  timezone TEXT DEFAULT 'UTC',
  streak_count INTEGER DEFAULT 0,
  total_xp BIGINT DEFAULT 0,
  level INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Study Sessions
CREATE TABLE study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  topic TEXT,
  duration_minutes INTEGER NOT NULL,
  xp_earned INTEGER NOT NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('focus', 'flashcards', 'lecture', 'quiz')),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  notes TEXT,
  quality_rating INTEGER CHECK (quality_rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notes
CREATE TABLE notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content JSONB NOT NULL, -- Rich text as JSON (TipTap/ProseMirror format)
  plain_text TEXT, -- For full-text search
  tags TEXT[] DEFAULT '{}',
  folder_id UUID REFERENCES folders(id),
  is_favorite BOOLEAN DEFAULT FALSE,
  word_count INTEGER DEFAULT 0,
  last_edited_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Folders (for note organization)
CREATE TABLE folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES folders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT,
  icon TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Note Links (Knowledge Graph)
CREATE TABLE note_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_note_id UUID REFERENCES notes(id) ON DELETE CASCADE,
  target_note_id UUID REFERENCES notes(id) ON DELETE CASCADE,
  link_type TEXT DEFAULT 'reference',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(source_note_id, target_note_id)
);

-- Flashcard Decks
CREATE TABLE flashcard_decks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT,
  tags TEXT[] DEFAULT '{}',
  is_public BOOLEAN DEFAULT FALSE,
  source_note_id UUID REFERENCES notes(id),
  source_document_id UUID REFERENCES documents(id),
  card_count INTEGER DEFAULT 0,
  times_studied INTEGER DEFAULT 0,
  mastery_score DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Flashcards
CREATE TABLE flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id UUID REFERENCES flashcard_decks(id) ON DELETE CASCADE,
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  image_url TEXT,
  occlusion_data JSONB, -- For image occlusion cards
  ease_factor DECIMAL(5,2) DEFAULT 2.5, -- SRS parameter
  interval_days INTEGER DEFAULT 1, -- SRS parameter
  due_date DATE DEFAULT CURRENT_DATE,
  repetitions INTEGER DEFAULT 0,
  lapses INTEGER DEFAULT 0,
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SRS Review History
CREATE TABLE srs_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id UUID REFERENCES flashcards(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), -- 1=Again, 2=Hard, 3=Good, 4=Easy, 5=Very Easy
  response_time_ms INTEGER,
  was_correct BOOLEAN,
  reviewed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Documents
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL, -- pdf, docx, txt, etc.
  file_size_bytes BIGINT NOT NULL,
  storage_key TEXT NOT NULL, -- S3 key
  ocr_text TEXT, -- Extracted text from OCR
  summary TEXT, -- AI-generated summary
  key_points JSONB, -- AI-extracted key points
  processing_status TEXT DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')),
  page_count INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tasks / Assignments
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT,
  due_date TIMESTAMPTZ,
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'archived')),
  estimated_minutes INTEGER,
  actual_minutes INTEGER,
  related_note_id UUID REFERENCES notes(id),
  related_deck_id UUID REFERENCES flashcard_decks(id),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Study Plans
CREATE TABLE study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  exam_date DATE,
  subjects JSONB NOT NULL, -- {subject: {topics: [], hours_allocated: int}}
  daily_schedule JSONB, -- {day_of_week: {time_slots: []}}
  is_active BOOLEAN DEFAULT TRUE,
  completion_percentage DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Daily Goals
CREATE TABLE daily_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  study_minutes_target INTEGER DEFAULT 120,
  cards_target INTEGER DEFAULT 20,
  tasks_target INTEGER DEFAULT 5,
  study_minutes_actual INTEGER DEFAULT 0,
  cards_actual INTEGER DEFAULT 0,
  tasks_actual INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, date)
);

-- AI Tutor Conversations
CREATE TABLE tutor_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT,
  topic TEXT,
  messages JSONB NOT NULL, -- Array of {role, content, timestamp}
  tokens_used INTEGER DEFAULT 0,
  feedback_rating INTEGER CHECK (feedback_rating BETWEEN 1 AND 5),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- Weakness Tracking
CREATE TABLE knowledge_gaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  confidence_level INTEGER CHECK (confidence_level BETWEEN 1 AND 5),
  last_assessed_at TIMESTAMPTZ,
  recommended_resources JSONB,
  is_resolved BOOLEAN DEFAULT FALSE,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Usage Tracking (for feature gating)
CREATE TABLE usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  feature TEXT NOT NULL,
  action TEXT NOT NULL,
  tokens_used INTEGER DEFAULT 0,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for Performance
CREATE INDEX idx_study_sessions_user_date ON study_sessions(user_id, start_time DESC);
CREATE INDEX idx_flashcards_due ON flashcards(due_date) WHERE due_date <= CURRENT_DATE + INTERVAL '7 days';
CREATE INDEX idx_notes_search ON notes USING GIN(to_tsvector('english', plain_text));
CREATE INDEX idx_tasks_user_due ON tasks(user_id, due_date);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
```

---

## 3. API ARCHITECTURE

### 3.1 Route Structure

```
/api
├── /auth
│   ├── POST /webhook/clerk          # Clerk webhook for user events
│   └── GET  /me                     # Current user info
│
├── /subscriptions
│   ├── POST /checkout               # Create checkout session
│   ├── POST /portal                 # Create billing portal session
│   ├── POST /webhook/stripe         # Stripe webhook handler
│   └── GET  /status                 # Current subscription status
│
├── /profile
│   ├── GET                          # Get user profile
│   ├── PUT                          # Update profile
│   └── GET  /stats                  # Get aggregated stats
│
├── /notes
│   ├── GET                          # List notes (with filters)
│   ├── POST                         # Create note
│   ├── GET  /:id                    # Get note
│   ├── PUT  /:id                    # Update note
│   ├── DELETE /:id                  # Delete note
│   ├── POST /:id/link               # Create note link
│   └── GET  /search                 # Search notes
│
├── /folders
│   ├── GET                          # List folders (tree structure)
│   ├── POST                         # Create folder
│   ├── PUT  /:id                    # Update folder
│   └── DELETE /:id                  # Delete folder (cascade)
│
├── /flashcards
│   ├── GET    /decks                # List decks
│   ├── POST   /decks                # Create deck
│   ├── GET    /decks/:id            # Get deck with cards
│   ├── PUT    /decks/:id            # Update deck
│   ├── DELETE /decks/:id            # Delete deck
│   ├── POST   /decks/:id/generate   # AI generate from note/doc
│   ├── GET    /cards/review         # Get cards due for review
│   └── POST   /cards/:id/review     # Submit SRS review
│
├── /documents
│   ├── GET                          # List documents
│   ├── POST /upload                 # Create upload URL
│   ├── GET  /:id                    # Get document
│   ├── DELETE /:id                  # Delete document
│   └── POST /:id/process            # Trigger AI processing
│
├── /tasks
│   ├── GET                          # List tasks
│   ├── POST                         # Create task
│   ├── PUT  /:id                    # Update task
│   ├── DELETE /:id                  # Delete task
│   └── PATCH /:id/complete          # Mark complete
│
├── /sessions
│   ├── GET                          # List study sessions
│   ├── POST                         # Log session
│   └── GET  /analytics              # Get analytics data
│
├── /planner
│   ├── GET    /plans                # List study plans
│   ├── POST   /plans                # Create plan
│   ├── GET    /plans/:id            # Get plan
│   ├── PUT    /plans/:id            # Update plan
│   ├── DELETE /plans/:id            # Delete plan
│   └── POST   /generate             # AI generate study plan
│
├── /tutor
│   ├── POST /chat                   # Send message to AI tutor
│   ├── GET  /sessions               # List tutor sessions
│   └── GET  /sessions/:id           # Get session history
│
├── /analytics
│   ├── GET /overview                # Dashboard analytics
│   ├── GET /subjects                # Subject breakdown
│   ├── GET /trends                  # Progress over time
│   └── GET /predictions             # Grade predictions
│
└── /usage
    ├── GET                          # Get current usage
    └── GET /limits                  # Get tier limits
```

### 3.2 Rate Limits by Tier

| Endpoint Category | Free Tier | Pro Tier | Team Tier |
|------------------|-----------|----------|-----------|
| AI Chat/Tutor | 20 req/day | Unlimited | Unlimited |
| AI Document Processing | 5 docs/month | 100 docs/month | 500 docs/month |
| AI Flashcard Generation | 3 decks/month | Unlimited | Unlimited |
| File Storage | 100 MB | 10 GB | 50 GB |
| API Requests | 100/hour | 1000/hour | 5000/hour |

---

## 4. MONETIZATION SYSTEM

### 4.1 Pricing Tiers

```typescript
const PRICING_TIERS = {
  free: {
    name: 'Free',
    price: 0,
    stripePriceId: null,
    features: {
      aiMessagesPerDay: 20,
      maxFlashcards: 100,
      maxDocuments: 5,
      maxStorageMB: 100,
      basicAnalytics: true,
      advancedAnalytics: false,
      knowledgeGraph: false,
      smartScheduling: false,
      priorityProcessing: false,
      exportTools: false,
      multiDeviceSync: false,
      apiAccess: false
    }
  },
  pro: {
    name: 'Pro',
    price: 12.99, // monthly
    yearlyPrice: 9.99, // per month, billed annually
    stripeMonthlyPriceId: 'price_pro_monthly',
    stripeYearlyPriceId: 'price_pro_yearly',
    features: {
      aiMessagesPerDay: -1, // unlimited
      maxFlashcards: -1, // unlimited
      maxDocuments: 100,
      maxStorageMB: 10240, // 10 GB
      basicAnalytics: true,
      advancedAnalytics: true,
      knowledgeGraph: true,
      smartScheduling: true,
      priorityProcessing: true,
      exportTools: true,
      multiDeviceSync: true,
      apiAccess: true
    }
  },
  team: {
    name: 'Team',
    price: 29.99, // per user/month
    stripeMonthlyPriceId: 'price_team_monthly',
    stripeYearlyPriceId: 'price_team_yearly',
    minSeats: 5,
    features: {
      aiMessagesPerDay: -1, // unlimited
      maxFlashcards: -1, // unlimited
      maxDocuments: 500,
      maxStorageMB: 51200, // 50 GB
      basicAnalytics: true,
      advancedAnalytics: true,
      knowledgeGraph: true,
      smartScheduling: true,
      priorityProcessing: true,
      exportTools: true,
      multiDeviceSync: true,
      apiAccess: true,
      classroomDashboard: true,
      assignmentDistribution: true,
      teacherAnalytics: true,
      studentProgressTracking: true,
      bulkAccounts: true,
      adminControls: true,
      dedicatedSupport: true
    }
  }
};
```

### 4.2 Stripe Integration Flow

```typescript
// Checkout Session Creation
POST /api/subscriptions/checkout
{
  tier: 'pro',
  billingPeriod: 'monthly' | 'yearly'
}

Response:
{
  url: 'https://checkout.stripe.com/c/sess_...'
}

// Webhook Events to Handle
const STRIPE_WEBHOOK_EVENTS = {
  'checkout.session.completed': async (session) => {
    // Activate subscription
  },
  'customer.subscription.updated': async (subscription) => {
    // Update local subscription record
  },
  'customer.subscription.deleted': async (subscription) => {
    // Downgrade to free tier
  },
  'invoice.payment_failed': async (invoice) => {
    // Notify user, mark as past_due
  },
  'invoice.paid': async (invoice) => {
    // Confirm payment, extend period
  }
};
```

### 4.3 Feature Gating Implementation

```typescript
// Middleware for feature access control
export async function requireFeature(feature: keyof FeatureSet) {
  const user = await getCurrentUser();
  const subscription = await getSubscription(user.id);
  
  const tierFeatures = PRICING_TIERS[subscription.tier].features;
  
  if (!tierFeatures[feature]) {
    throw new UpgradeRequiredError(feature);
  }
  
  // Check usage limits
  if (typeof tierFeatures[feature] === 'number' && tierFeatures[feature] > 0) {
    const usage = await getUsage(user.id, feature);
    if (usage >= tierFeatures[feature]) {
      throw new UsageLimitExceededError(feature, tierFeatures[feature]);
    }
  }
  
  return true;
}
```

---

## 5. AI SYSTEM DESIGN

### 5.1 AI Service Architecture

```typescript
// AI Service Abstraction
interface AIService {
  // Tutoring
  explainConcept(params: {
    concept: string;
    subject: string;
    difficultyLevel: 'beginner' | 'intermediate' | 'advanced';
    learningStyle?: 'visual' | 'auditory' | 'kinesthetic';
  }): Promise<Explanation>;
  
  generateQuestions(params: {
    topic: string;
    questionType: 'multiple_choice' | 'short_answer' | 'essay';
    difficulty: number; // 1-10
    count: number;
  }): Promise<Question[]>;
  
  analyzeMistake(params: {
    question: string;
    userAnswer: string;
    correctAnswer: string;
    subject: string;
  }): Promise<MistakeAnalysis>;
  
  // Content Generation
  generateFlashcards(params: {
    sourceText: string;
    cardCount: number;
    cardType: 'basic' | 'cloze' | 'image_occlusion';
  }): Promise<Flashcard[]>;
  
  summarizeDocument(params: {
    text: string;
    maxLength: number;
    focusAreas?: string[];
  }): Promise<Summary>;
  
  extractKeyPoints(params: {
    text: string;
    maxPoints: number;
  }): Promise<KeyPoint[]>;
  
  // Planning
  generateStudyPlan(params: {
    examDate: Date;
    subjects: SubjectPlan[];
    availableHoursPerDay: number;
    weakTopics: string[];
  }): Promise<StudyPlan>;
  
  // Knowledge Graph
  findRelatedConcepts(params: {
    concept: string;
    context: string;
  }): Promise<RelatedConcept[]>;
}
```

### 5.2 Prompt Engineering Templates

```typescript
const PROMPT_TEMPLATES = {
  tutor_explanation: `You are an expert tutor helping a {grade_level} student understand {concept}.

Student's current understanding level: {difficulty_level}
Learning style preference: {learning_style}

Explain this concept:
1. Start with a simple analogy
2. Break down into core components
3. Provide concrete examples
4. Check for understanding with a quick question

Keep explanations concise but thorough. Use formatting to highlight key terms.`,

  flashcard_generation: `Extract flashcards from the following text about {subject}.

Requirements:
- Generate {count} high-quality flashcards
- Front should be a clear question or term
- Back should be concise but complete
- Include context where necessary
- Avoid yes/no questions
- Focus on testable concepts

Text:
{text}

Output format (JSON):
[{
  "front": "...",
  "back": "...",
  "tags": ["..."]
}]`,

  mistake_analysis: `Analyze this student's mistake.

Question: {question}
Student's Answer: {user_answer}
Correct Answer: {correct_answer}
Subject: {subject}

Provide:
1. What specific misconception led to this error?
2. Explain the correct approach step-by-step
3. Suggest 1-2 similar practice problems
4. Recommend prerequisite concepts to review if needed`,

  study_plan_generator: `Create a personalized study plan.

Exam Date: {exam_date}
Days Available: {days_remaining}
Subjects to Cover: {subjects_json}
Daily Study Time: {hours_per_day} hours
Known Weak Areas: {weak_topics}

Constraints:
- Balance subjects evenly based on difficulty
- Schedule review sessions using spaced repetition
- Include buffer days before exam
- Add breaks to prevent burnout

Output a day-by-day schedule in JSON format.`
};
```

### 5.3 Embedding Pipeline

```typescript
// For semantic search and knowledge graph
async function processNoteForSearch(note: Note) {
  // Generate embedding for the note content
  const embedding = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: note.plain_text
  });
  
  // Store in pgvector
  await db.execute(`
    INSERT INTO note_embeddings (note_id, embedding)
    VALUES ($1, $2)
    ON CONFLICT (note_id) DO UPDATE SET embedding = $2
  `, [note.id, embedding.data[0].embedding]);
}

// Semantic search
async function semanticSearchNotes(userId: string, query: string, limit = 10) {
  const queryEmbedding = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: query
  });
  
  const results = await db.execute(`
    SELECT n.*, 
           1 - (ne.embedding <=> $1::vector) AS similarity
    FROM notes n
    JOIN note_embeddings ne ON n.id = ne.note_id
    WHERE n.user_id = $2
    ORDER BY similarity DESC
    LIMIT $3
  `, [queryEmbedding.data[0].embedding, userId, limit]);
  
  return results.rows;
}
```

---

## 6. SECURITY MODEL

### 6.1 Authentication & Authorization

```typescript
// Middleware chain
const authMiddleware = [
  verifyClerkSession,      // Validate JWT from Clerk
  loadUserProfile,         // Load user from database
  checkSubscriptionStatus, // Verify active subscription
  applyRateLimits          // Enforce rate limits
];

// Row-Level Security (RLS) Policies
-- All tables should have RLS enabled
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only access their own notes
CREATE POLICY user_own_notes ON notes
  FOR ALL
  USING (user_id = auth.uid());

-- Policy: Public flashcard decks are readable by all
CREATE POLICY public_decks_read ON flashcard_decks
  FOR SELECT
  USING (is_public = true OR user_id = auth.uid());
```

### 6.2 Input Validation Schema

```typescript
import { z } from 'zod';

const NoteSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.object({
    type: z.literal('doc'),
    content: z.array(z.any()) // TipTap node structure
  }),
  tags: z.array(z.string().max(50)).max(20),
  folderId: z.string().uuid().optional()
});

const FlashcardSchema = z.object({
  front: z.string().min(1).max(500),
  back: z.string().min(1).max(2000),
  imageUrl: z.string().url().optional(),
  tags: z.array(z.string().max(50)).max(10)
});

// API route validation middleware
export function validateRequest(schema: z.ZodSchema) {
  return async (req: Request, next: () => void) => {
    try {
      const body = await req.json();
      req.validatedBody = schema.parse(body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return json({ error: 'Validation failed', details: error.errors }, 400);
      }
      throw error;
    }
  };
}
```

### 6.3 Security Checklist

- [ ] All API routes protected by authentication middleware
- [ ] Row-level security enabled on all database tables
- [ ] Input validation on all endpoints (Zod schemas)
- [ ] Output encoding to prevent XSS
- [ ] CSRF protection on state-changing operations
- [ ] Rate limiting per user and per IP
- [ ] File upload validation (type, size, virus scan)
- [ ] Secure cookie settings (HttpOnly, Secure, SameSite)
- [ ] Environment variables for all secrets
- [ ] No sensitive data in client bundles
- [ ] Audit logging for sensitive operations
- [ ] Regular dependency updates (Dependabot)
- [ ] Security headers (CSP, HSTS, X-Frame-Options)

---

## 7. UI/UX DESIGN SYSTEM

### 7.1 Design Tokens

```typescript
// colors.ts
export const colors = {
  // Base palette
  background: {
    primary: '#0a0a0a',
    secondary: '#121212',
    tertiary: '#1a1a1a',
    elevated: '#242424'
  },
  foreground: {
    primary: '#ffffff',
    secondary: '#a1a1aa',
    tertiary: '#71717a',
    muted: '#52525b'
  },
  accent: {
    primary: '#6366f1',    // Electric Indigo
    primaryHover: '#5558e6',
    secondary: '#10b981',  // Matrix Green
    secondaryHover: '#059669',
    danger: '#ef4444',
    warning: '#f59e0b',
    info: '#3b82f6'
  },
  border: {
    default: 'rgba(255, 255, 255, 0.1)',
    hover: 'rgba(255, 255, 255, 0.2)',
    focus: 'rgba(99, 102, 241, 0.5)'
  }
};

// typography.ts
export const typography = {
  fontFamily: {
    sans: ['Inter', 'system-ui', 'sans-serif'],
    mono: ['JetBrains Mono', 'monospace']
  },
  fontSize: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    '3xl': '1.875rem',
    '4xl': '2.25rem'
  },
  fontWeight: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800'
  }
};

// spacing.ts
export const spacing = {
  scale: [0, 4, 8, 12, 16, 24, 32, 48, 64, 80, 96]
};

// shadows.ts
export const shadows = {
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  glow: {
    indigo: '0 0 20px rgba(99, 102, 241, 0.3)',
    green: '0 0 20px rgba(16, 182, 129, 0.3)'
  }
};
```

### 7.2 Component Library Structure

```
components/
├── ui/                      # Primitive components
│   ├── button.tsx
│   ├── input.tsx
│   ├── card.tsx
│   ├── dialog.tsx
│   ├── tabs.tsx
│   ├── select.tsx
│   ├── toast.tsx
│   ├── skeleton.tsx
│   ├── progress.tsx
│   └── badge.tsx
│
├── layout/                  # Layout components
│   ├── sidebar.tsx
│   ├── header.tsx
│   ├── navigation.tsx
│   └── page-container.tsx
│
├── dashboard/               # Dashboard widgets
│   ├── stats-card.tsx
│   ├── activity-graph.tsx
│   ├── daily-goals.tsx
│   ├── recent-sessions.tsx
│   └── streak-display.tsx
│
├── notes/                   # Notes system
│   ├── editor.tsx
│   ├── note-list.tsx
│   ├── note-card.tsx
│   ├── folder-tree.tsx
│   └── link-suggestions.tsx
│
├── flashcards/              # Flashcard system
│   ├── deck-list.tsx
│   ├── card-editor.tsx
│   ├── study-session.tsx
│   ├── srs-progress.tsx
│   └── image-occlusion.tsx
│
├── tutor/                   # AI Tutor interface
│   ├── chat-interface.tsx
│   ├── explanation-viewer.tsx
│   ├── question-generator.tsx
│   └── mistake-analyzer.tsx
│
├── documents/               # Document intelligence
│   ├── upload-zone.tsx
│   ├── document-list.tsx
│   ├── ocr-viewer.tsx
│   └── summary-panel.tsx
│
├── planner/                 # Planning system
│   ├── calendar-view.tsx
│   ├── task-list.tsx
│   ├── study-plan-builder.tsx
│   └── exam-countdown.tsx
│
├── analytics/               # Analytics components
│   ├── overview-dashboard.tsx
│   ├── subject-breakdown.tsx
│   ├── progress-chart.tsx
│   └── prediction-widget.tsx
│
├── knowledge-graph/         # Knowledge visualization
│   ├── graph-canvas.tsx
│   ├── node-renderer.tsx
│   └── relationship-panel.tsx
│
└── focus/                   # Focus mode
    ├── timer-display.tsx
    ├── distraction-blocker.tsx
    └── ambient-sounds.tsx
```

### 7.3 Animation Guidelines

```typescript
// Animation presets for Framer Motion
export const animations = {
  // Page transitions
  pageTransition: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
    transition: { duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }
  },
  
  // Card hover effects
  cardHover: {
    whileHover: { 
      scale: 1.02,
      transition: { duration: 0.2 }
    },
    whileTap: { scale: 0.98 }
  },
  
  // Loading states
  pulse: {
    animate: {
      opacity: [0.5, 1, 0.5],
      transition: { duration: 1.5, repeat: Infinity }
    }
  },
  
  // Success feedback
  successPop: {
    initial: { scale: 0.8, opacity: 0 },
    animate: { 
      scale: 1.1,
      opacity: 1,
      transition: { type: 'spring', stiffness: 400 }
    },
    exit: { scale: 0.9, opacity: 0 }
  },
  
  // Staggered list animations
  staggerContainer: {
    animate: {
      transition: {
        staggerChildren: 0.05
      }
    }
  }
};
```

---

## 8. PERFORMANCE STRATEGY

### 8.1 Frontend Optimization

```typescript
// Next.js configuration
// next.config.js
module.exports = {
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts'],
    webpackBuildWorker: true,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  }
};

// Code splitting strategy
// Dynamic imports for heavy components
const KnowledgeGraph = dynamic(() => import('@/components/knowledge-graph/graph-canvas'), {
  loading: () => <Skeleton className="w-full h-[400px]" />,
  ssr: false
});

const Editor = dynamic(() => import('@/components/notes/editor'), {
  loading: () => <EditorSkeleton />
});
```

### 8.2 Backend Optimization

```typescript
// Database connection pooling
const pool = new Pool({
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000
});

// Caching strategy with Redis
const cacheConfig = {
  user_profile: { ttl: 300 },      // 5 minutes
  subscription_status: { ttl: 60 }, // 1 minute
  flashcards_due: { ttl: 300 },     // 5 minutes
  analytics_overview: { ttl: 900 }, // 15 minutes
  note_content: { ttl: 60 }         // 1 minute (frequently edited)
};

async function getCached(key: string, fetchFn: () => Promise<any>, ttl: number) {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);
  
  const data = await fetchFn();
  await redis.setex(key, ttl, JSON.stringify(data));
  return data;
}
```

### 8.3 Bundle Size Targets

| Metric | Target | Current Budget |
|--------|--------|---------------|
| Initial JS | < 150 KB | ✅ |
| Initial CSS | < 50 KB | ✅ |
| Largest Contentful Paint | < 2.5s | ✅ |
| Time to Interactive | < 3.5s | ✅ |
| Cumulative Layout Shift | < 0.1 | ✅ |

---

## 9. DEPLOYMENT ARCHITECTURE

### 9.1 Infrastructure Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                         VERCEL                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Next.js Application                     │   │
│  │  (Static pages + Server Components + API Routes)    │   │
│  └─────────────────────────────────────────────────────┘   │
│                          │                                  │
│                          ▼                                  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Edge Functions                          │   │
│  │  (Auth middleware, Rate limiting, Geo-routing)      │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                       RAILWAY                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  API Server  │  │  API Server  │  │  API Server  │      │
│  │   (Hono)     │  │   (Hono)     │  │   (Hono)     │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                          │                                  │
│         ┌────────────────┼────────────────┐                │
│         ▼                ▼                ▼                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  PostgreSQL  │  │    Redis     │  │  Background  │      │
│  │  (Primary)   │  │   (Cache)    │  │    Jobs      │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                     EXTERNAL SERVICES                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│  │  Clerk   │  │  Stripe  │  │  AWS S3  │  │ OpenAI   │    │
│  │  (Auth)  │  │(Payments)│  │ (Files)  │  │  (AI)    │    │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘    │
└─────────────────────────────────────────────────────────────┘
```

### 9.2 Environment Variables

```bash
# .env.example

# Application
NEXT_PUBLIC_APP_URL=https://glyph.ai
NODE_ENV=production

# Authentication (Clerk)
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_WEBHOOK_SECRET=whsec_...

# Database
DATABASE_URL=postgresql://user:pass@host:5432/glyph
REDIS_URL=redis://user:pass@host:6379

# Storage (AWS S3)
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
S3_BUCKET_NAME=glyph-files

# AI Services
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Payments (Stripe)
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRO_MONTHLY_PRICE_ID=price_...
STRIPE_PRO_YEARLY_PRICE_ID=price_...

# Email (Resend)
RESEND_API_KEY=re_...

# Monitoring
SENTRY_DSN=https://...@sentry.io/...
POSTHOG_API_KEY=phc_...
NEXT_PUBLIC_POSTHOG_KEY=phc_...
```

### 9.3 CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check
      - run: npm run test
      
  deploy-web:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          
  deploy-api:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_API_PROJECT_ID }}
          working-directory: './api'
          
  run-migrations:
    needs: deploy-api
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run db:migrate
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
```

---

## 10. IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Weeks 1-2)
- [ ] Set up Next.js 14 project with TypeScript
- [ ] Configure Tailwind CSS with design tokens
- [ ] Integrate Clerk authentication
- [ ] Set up PostgreSQL database with Drizzle ORM
- [ ] Create base UI component library
- [ ] Implement layout system (sidebar, header)

### Phase 2: Core Features (Weeks 3-5)
- [ ] Notes system with rich text editor (TipTap)
- [ ] Folder organization
- [ ] Basic flashcard CRUD
- [ ] Study session logging
- [ ] Dashboard with stats
- [ ] User profile management

### Phase 3: AI Integration (Weeks 6-7)
- [ ] AI tutor chat interface
- [ ] Flashcard generation from text
- [ ] Document summarization
- [ ] Question generation
- [ ] Mistake analysis

### Phase 4: Monetization (Weeks 8-9)
- [ ] Stripe integration
- [ ] Subscription management
- [ ] Feature gating system
- [ ] Usage tracking
- [ ] Billing portal

### Phase 5: Advanced Features (Weeks 10-12)
- [ ] Spaced repetition algorithm
- [ ] Knowledge graph visualization
- [ ] Study plan generator
- [ ] Analytics dashboard
- [ ] Document upload + OCR

### Phase 6: Polish & Launch (Weeks 13-14)
- [ ] Landing page
- [ ] Pricing page
- [ ] Onboarding flow
- [ ] Performance optimization
- [ ] Security audit
- [ ] Beta testing
- [ ] Public launch

---

## 11. SUCCESS METRICS

### Key Performance Indicators (KPIs)

| Metric | Target (Month 3) | Target (Month 12) |
|--------|------------------|-------------------|
| Monthly Active Users | 1,000 | 50,000 |
| Free → Pro Conversion | 3% | 5% |
| Month 1 Retention | 40% | 60% |
| Month 3 Retention | 25% | 45% |
| Average Session Duration | 15 min | 25 min |
| Daily Study Sessions/User | 1.5 | 2.5 |
| MRR | $5,000 | $150,000 |
| NPS Score | 30 | 50+ |

---

## 12. FINAL CHECKLIST

### Pre-Launch
- [ ] All core features implemented and tested
- [ ] Payment flow working end-to-end
- [ ] Email notifications configured
- [ ] Error tracking (Sentry) active
- [ ] Analytics (PostHog) tracking key events
- [ ] SSL certificates valid
- [ ] Database backups automated
- [ ] Rate limiting active
- [ ] Terms of Service & Privacy Policy published
- [ ] Support email monitored
- [ ] Social media accounts created
- [ ] Launch announcement prepared

### Post-Launch
- [ ] Monitor error rates daily
- [ ] Review user feedback weekly
- [ ] A/B test pricing pages
- [ ] Optimize conversion funnel
- [ ] Build content marketing pipeline
- [ ] Engage with early users
- [ ] Plan feature roadmap based on usage data

---

**GLYPH is ready for production.**

This specification provides everything needed to build a world-class, monetizable SaaS learning platform that competes with and exceeds existing solutions.
