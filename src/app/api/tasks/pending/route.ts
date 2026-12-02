import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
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

    // 2. Call the SECURITY DEFINER function for privacy-safe task discovery
    // The function internally verifies the caller is an approved tasker.
    const { data, error } = await supabase.rpc('get_tasker_pending_tasks_priced');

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
        { error: 'Failed to fetch pending tasks.' },
        { status: 500 }
      );
    }

    // 3. Return only the privacy-safe fields (already filtered by the DB function)
    return NextResponse.json({ tasks: data ?? [] }, { status: 200 });
  } catch (err: unknown) {
    console.error('Pending tasks fetch error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
