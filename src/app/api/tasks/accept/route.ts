import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

interface AcceptPayload {
  taskId?: string;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll() {},
        },
      }
    );

    // 1. Require authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthenticated. Please sign in first.' },
        { status: 401 }
      );
    }

    // 2. Parse and validate payload
    let payload: AcceptPayload;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON payload' },
        { status: 400 }
      );
    }

    if (!payload.taskId || typeof payload.taskId !== 'string') {
      return NextResponse.json(
        { error: 'taskId is required.' },
        { status: 400 }
      );
    }

    // 3. Call the SECURITY DEFINER function for atomic acceptance
    // The function internally verifies the caller is an approved tasker
    // and performs the atomic UPDATE ... WHERE tasker_id IS NULL.
    const { data, error } = await supabase.rpc('accept_task', {
      p_task_id: payload.taskId,
    });

    if (error) {
      // Check if the error is due to not being an approved tasker
      if (error.message?.includes('not_an_approved_tasker')) {
        return NextResponse.json(
          { error: 'Access denied. You must be an approved tasker.' },
          { status: 403 }
        );
      }
      console.error('Supabase RPC error:', error);
      return NextResponse.json(
        { error: 'Failed to accept task.' },
        { status: 500 }
      );
    }

    // 4. Handle result
    if (data === 'accepted') {
      return NextResponse.json(
        { success: true, message: 'Task accepted successfully.' },
        { status: 200 }
      );
    }

    if (data === 'unavailable') {
      return NextResponse.json(
        { error: 'Task is no longer available.' },
        { status: 409 }
      );
    }

    // Unexpected result
    return NextResponse.json(
      { error: 'Unexpected response from server.' },
      { status: 500 }
    );
  } catch (err: unknown) {
    console.error('Task acceptance error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
