"use client";

import { Footer } from "@/components/layout/Footer";
import { WelcomeBanner } from "@/components/home/WelcomeBanner";
import { HeroSection } from "@/components/home/HeroSection";
import { HowItWorks } from "@/components/home/HowItWorks";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { BookingOptions } from "@/components/home/BookingOptions";
import { FeaturedTaskers } from "@/components/home/FeaturedTaskers";
import { TaskerDashboard } from "@/components/home/TaskerDashboard";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

export default function Home() {
  const router = useRouter();
  const { user, userRole, loading } = useAuth();

  const handleSelect = (category: { id: string }) => {
    if (loading) return;
    if (!user) {
      router.push("/login?redirect=" + encodeURIComponent(`/book/${category.id}`));
      return;
    }
    router.push(`/book/${category.id}`);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const taskId = params.get("task");
    const submitted = params.get("submitted");

    if (taskId && submitted === "true") {
      router.replace(`/tasks?task=${taskId}&submitted=true`);
    }
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-off-white">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-emerald"></div>
          <p className="text-sm font-medium text-gray-600">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  // Taskers see their dashboard with available jobs
  if (userRole === "tasker") {
    return <TaskerDashboard />;
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-off-white font-sans">
      <main className="flex-1">
        <WelcomeBanner />
        <HeroSection />

        {/* How It Works */}
        <HowItWorks />

        {/* Category Grid */}
        <CategoryGrid
          onSelect={handleSelect}
        />

        {/* Booking Options */}
        <div className="booking-card-overlap -mt-32 pb-16">
          <BookingOptions />
        </div>

        {/* Featured Taskers */}
        <FeaturedTaskers />
      </main>

      <Footer />
    </div>
  );
}
