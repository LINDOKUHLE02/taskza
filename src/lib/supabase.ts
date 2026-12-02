/** 
 * Supabase Client Configuration 
 * 
 * Browser client: used in components and pages (client-side only) 
 * Server client: used in server components and API routes 
 * 
 * Required environment variables (set in .env.local): 
 * - NEXT_PUBLIC_SUPABASE_URL 
 * - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (anon key) 
 */ 

import { createBrowserClient, createServerClient } from "@supabase/ssr"; 

// Type definitions for Supabase database tables 
export type Profile = {
  id: string;
  full_name?: string;
  name?: string;
  email: string;
  role?: "customer" | "tasker";
  account_type?: "customer" | "tasker";
  approved?: boolean;
  city?: string;
}; 

export type TaskerProfile = Profile & { 
  // Tasker-specific fields can be added here 
}; 

export type TaskMessage = {
  id: string;
  task_id: string;
  sender_id: string;
  message: string;
  created_at: string;
};

export type Notification = {
  id: string;
  recipient_id: string;
  task_id: string;
  actor_id: string;
  type: 'message' | 'system';
  read: boolean;
  created_at: string;
  link?: string;
};
export type TaskMessageInsert = {
  task_id: string;
  sender_id: string;
  message: string;
};

// Database type stub - in a real project, this would be generated from your Supabase schema
type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Profile;
        Update: Profile;
      };
      tasker_profiles: {
        Row: TaskerProfile;
        Insert: TaskerProfile;
        Update: TaskerProfile;
      };
    };
    Views: {};
    Functions: {};
      task_messages: {
        Row: TaskMessage;
        Insert: TaskMessageInsert;
        Update: TaskMessageInsert;
      };
    TablesNames: `public`;
  };
};

/** 
 * Create browser client for use in components 
 * Type parameters are inferred from the environment variables 
 */ 

export const supabaseBrowser = createBrowserClient( 
  process.env.NEXT_PUBLIC_SUPABASE_URL!, 
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! 
); 

/** 
 * Create server client for use in server components and API routes 
 */ 

export const supabaseServer =
  typeof window === "undefined"
    ? createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
          cookies: {
            getAll() { return []; },
            setAll() {},
          },
        }
      )
    : supabaseBrowser; 

/** 
 * Get the current user session from the browser Supabase client. 
 */ 

export async function getBrowserSupabaseSession() { 
  const { data, error } = await supabaseBrowser.auth.getSession(); 
  return { session: data.session, error }; 
} 

/** 
 * Get the user's profile from the database. 
 */ 

export async function getUserProfile(userId: string) { 
  // In a real implementation, query the Supabase database
  // const { data, error } = await supabaseBrowser
  //   .from("profiles")
  //   .select("*")
  //   .eq("id", userId)
  //   .single();
  // return null; // Placeholder - will be implemented in AuthContext
} 

/** 
 * Get the tasker approval status from the database. 
 */ 

export async function getTaskerApprovalStatus(userId: string) { 
  // const { data, error } = await supabaseBrowser
  //   .from("tasker_profiles")
  //   .select("approved")
  //   .eq("user_id", userId)
  //   .single();
  // return null; // Placeholder
}