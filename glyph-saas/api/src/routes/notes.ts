import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { notes, noteFolders } from '../db/schema.js';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const notesRoutes = new Hono();

// Schema validators
const createNoteSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().optional(),
  contentJson: z.any().optional(),
  tags: z.array(z.string()).optional(),
  folderId: z.string().uuid().optional(),
});

const updateNoteSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  content: z.string().optional(),
  contentJson: z.any().optional(),
  tags: z.array(z.string()).optional(),
  folderId: z.string().uuid().optional(),
  isFavorite: z.boolean().optional(),
});

// Get all notes for user
notesRoutes.get('/', async (c) => {
  const auth = c.get('auth');
  
  try {
    const userNotes = await db.select()
      .from(notes)
      .where(eq(notes.userId, auth.clerkId))
      .orderBy(desc(notes.updatedAt));

    return c.json({ notes: userNotes });
  } catch (error) {
    console.error('Get notes error:', error);
    return c.json({ error: 'Failed to fetch notes' }, 500);
  }
});

// Get single note
notesRoutes.get('/:id', async (c) => {
  const auth = c.get('auth');
  const noteId = c.req.param('id');
  
  try {
    const [note] = await db.select()
      .from(notes)
      .where(and(
        eq(notes.id, noteId),
        eq(notes.userId, auth.clerkId)
      ));

    if (!note) {
      return c.json({ error: 'Note not found' }, 404);
    }

    return c.json({ note });
  } catch (error) {
    console.error('Get note error:', error);
    return c.json({ error: 'Failed to fetch note' }, 500);
  }
});

// Create note
notesRoutes.post('/', zValidator('json', createNoteSchema), async (c) => {
  const auth = c.get('auth');
  const body = c.req.valid('json');
  
  try {
    const [newNote] = await db.insert(notes)
      .values({
        userId: auth.clerkId,
        title: body.title,
        content: body.content,
        contentJson: body.contentJson,
        tags: body.tags || [],
        folderId: body.folderId,
      })
      .returning();

    return c.json({ note: newNote }, 201);
  } catch (error) {
    console.error('Create note error:', error);
    return c.json({ error: 'Failed to create note' }, 500);
  }
});

// Update note
notesRoutes.patch('/:id', zValidator('json', updateNoteSchema), async (c) => {
  const auth = c.get('auth');
  const noteId = c.req.param('id');
  const body = c.req.valid('json');
  
  try {
    const [updatedNote] = await db.update(notes)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(and(
        eq(notes.id, noteId),
        eq(notes.userId, auth.clerkId)
      ))
      .returning();

    if (!updatedNote) {
      return c.json({ error: 'Note not found' }, 404);
    }

    return c.json({ note: updatedNote });
  } catch (error) {
    console.error('Update note error:', error);
    return c.json({ error: 'Failed to update note' }, 500);
  }
});

// Delete note
notesRoutes.delete('/:id', async (c) => {
  const auth = c.get('auth');
  const noteId = c.req.param('id');
  
  try {
    const result = await db.delete(notes)
      .where(and(
        eq(notes.id, noteId),
        eq(notes.userId, auth.clerkId)
      ));

    if (result.rowCount === 0) {
      return c.json({ error: 'Note not found' }, 404);
    }

    return c.json({ success: true });
  } catch (error) {
    console.error('Delete note error:', error);
    return c.json({ error: 'Failed to delete note' }, 500);
  }
});

// AI summarize note
notesRoutes.post('/:id/summarize', async (c) => {
  const auth = c.get('auth');
  const noteId = c.req.param('id');
  
  try {
    const [note] = await db.select()
      .from(notes)
      .where(and(
        eq(notes.id, noteId),
        eq(notes.userId, auth.clerkId)
      ));

    if (!note || !note.content) {
      return c.json({ error: 'Note not found or empty' }, 404);
    }

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: 'You are an expert study assistant. Summarize the following study notes concisely, highlighting key concepts, definitions, and important points.',
        },
        {
          role: 'user',
          content: note.content,
        },
      ],
      max_tokens: 500,
    });

    const summary = completion.choices[0].message.content || '';

    const [updatedNote] = await db.update(notes)
      .set({
        lastAiSummary: summary,
        updatedAt: new Date(),
      })
      .where(eq(notes.id, noteId))
      .returning();

    return c.json({ summary, note: updatedNote });
  } catch (error) {
    console.error('Summarize note error:', error);
    return c.json({ error: 'Failed to summarize note' }, 500);
  }
});

// Search notes
notesRoutes.get('/search', async (c) => {
  const auth = c.get('auth');
  const query = c.req.query('q');
  
  if (!query) {
    return c.json({ error: 'Search query required' }, 400);
  }

  try {
    const userNotes = await db.select()
      .from(notes)
      .where(and(
        eq(notes.userId, auth.clerkId),
        sql`${notes.title} ILIKE ${`%${query}%`} OR ${notes.content} ILIKE ${`%${query}%`}`
      ))
      .orderBy(desc(notes.updatedAt));

    return c.json({ notes: userNotes });
  } catch (error) {
    console.error('Search notes error:', error);
    return c.json({ error: 'Failed to search notes' }, 500);
  }
});
