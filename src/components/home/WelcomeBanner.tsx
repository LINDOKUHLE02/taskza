"use client";
import { useAuth } from "@/contexts/AuthContext";

export function WelcomeBanner() {
  const { user, loading } = useAuth();
  if (loading || !user) return null;
  const fullName = user?.user_metadata?.full_name || user?.user_metadata?.firstName || user?.user_metadata?.first_name || "";
  const firstName = String(fullName).trim().split(/\s+/)[0];
  return (
    <div className="container mx-auto px-4 py-4">
      <h2 className="text-xl font-semibold text-navy">
        {firstName ? `Welcome, ${firstName}!` : "Welcome to TaskZA!"}
      </h2>
    </div>
  );
}
