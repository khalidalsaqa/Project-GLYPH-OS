import { Hono } from 'hono';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const aiRoutes = new Hono();

// Chat with AI tutor
aiRoutes.post('/chat', async (c) => {
  const auth = c.get('auth');
  
  try {
    const body = await c.req.json();
    const { message, conversationId, subject, contextNotes = [] } = body;

    // Build system prompt based on subject
    const systemPrompt = `You are GLYPH, an expert AI tutor. Your goal is to help students learn effectively by:
- Breaking down complex concepts into understandable parts
- Asking guiding questions instead of just giving answers
- Providing examples and analogies
- Adapting explanations to the student's level
- Encouraging critical thinking

${subject ? `The current subject is: ${subject}` : ''}

Be concise, clear, and supportive. Use markdown formatting for better readability.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: systemPrompt },
        ...(contextNotes.map((note: any) => ({
          role: 'system' as const,
          content: `Context from user's notes: ${note.content}`
        }))),
        { role: 'user', content: message },
      ],
      max_tokens: 1000,
      temperature: 0.7,
    });

    const response = completion.choices[0].message.content || '';

    return c.json({ 
      response,
      conversationId: conversationId || crypto.randomUUID(),
    });
  } catch (error) {
    console.error('AI chat error:', error);
    return c.json({ error: 'Failed to get AI response' }, 500);
  }
});

// Generate study questions
aiRoutes.post('/questions', async (c) => {
  const auth = c.get('auth');
  
  try {
    const body = await c.req.json();
    const { topic, difficulty = 'medium', count = 5, subject } = body;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: `Generate ${count} study questions about ${topic} at ${difficulty} difficulty level. 
Include a mix of conceptual and application questions. Format as JSON array with question, answer, and explanation fields.`,
        },
      ],
      response_format: { type: 'json_object' },
    });

    const questions = JSON.parse(completion.choices[0].message.content || '{}');

    return c.json({ questions: questions.questions || [] });
  } catch (error) {
    console.error('Generate questions error:', error);
    return c.json({ error: 'Failed to generate questions' }, 500);
  }
});

// Explain concept
aiRoutes.post('/explain', async (c) => {
  const auth = c.get('auth');
  
  try {
    const body = await c.req.json();
    const { concept, level = 'intermediate', examples = true } = body;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: `Explain the concept "${concept}" at a ${level} level. 
${examples ? 'Include practical examples and analogies.' : ''}
Use clear, structured formatting with headings and bullet points.`,
        },
      ],
      max_tokens: 800,
    });

    const explanation = completion.choices[0].message.content || '';

    return c.json({ explanation });
  } catch (error) {
    console.error('Explain concept error:', error);
    return c.json({ error: 'Failed to explain concept' }, 500);
  }
});

// Analyze mistakes
aiRoutes.post('/analyze-mistakes', async (c) => {
  const auth = c.get('auth');
  
  try {
    const body = await c.req.json();
    const { mistakes, topic } = body;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: `Analyze these mistakes about ${topic} and provide:
1. Root cause analysis
2. Specific knowledge gaps identified
3. Recommended study actions
4. Practice problems to address weaknesses

Format the response clearly with sections.`,
        },
        {
          role: 'user',
          content: JSON.stringify(mistakes),
        },
      ],
      max_tokens: 1000,
    });

    const analysis = completion.choices[0].message.content || '';

    return c.json({ analysis });
  } catch (error) {
    console.error('Analyze mistakes error:', error);
    return c.json({ error: 'Failed to analyze mistakes' }, 500);
  }
});

// Generate learning path
aiRoutes.post('/learning-path', async (c) => {
  const auth = c.get('auth');
  
  try {
    const body = await c.req.json();
    const { goal, currentLevel, timeframe, subject } = body;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: `Create a personalized learning path for:
- Goal: ${goal}
- Current level: ${currentLevel}
- Timeframe: ${timeframe}
- Subject: ${subject}

Break it down into weekly milestones with specific topics, resources, and practice activities.
Return as a structured JSON object with weeks array.`,
        },
      ],
      response_format: { type: 'json_object' },
    });

    const learningPath = JSON.parse(completion.choices[0].message.content || '{}');

    return c.json({ learningPath });
  } catch (error) {
    console.error('Learning path error:', error);
    return c.json({ error: 'Failed to generate learning path' }, 500);
  }
});
