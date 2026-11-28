import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAdminRequest } from '@/lib/admin-auth';
import { askAdminAi } from '@/lib/admin-ai';

const adminAiRequestSchema = z.object({
  message: z.string().min(1, 'Please enter a question.').max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(12)
    .optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth.authenticated) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = adminAiRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid request payload' },
        { status: 400 }
      );
    }

    if (!(process.env.GROQ_API_KEY || '').trim()) {
      return NextResponse.json(
        {
          success: false,
          error:
            'GROQ_API_KEY is not configured yet. Create a free key at console.groq.com and add GROQ_API_KEY to your Vercel/local environment variables.',
        },
        { status: 503 }
      );
    }

    const result = await askAdminAi(parsed.data.message, parsed.data.history || []);
    return NextResponse.json({
      success: true,
      answer: result.answer,
      model: result.model,
      toolsUsed: result.toolsUsed,
    });
  } catch (err: any) {
    console.error('[admin/ai] POST error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Admin AI request failed.' },
      { status: 500 }
    );
  }
}
