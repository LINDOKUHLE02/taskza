
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";
import {
  saveToLocalStorage,
  loadFromLocalStorage,
} from "@/lib/storage";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [redirect, setRedirect] = useState("/");
  const [email, setEmail] = useState<string>(
    () => loadFromLocalStorage<string>("login_email") ?? ""
  );
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Preserve the original booking destination after login.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedRedirect = params.get("redirect") || "/";

    const safeRedirect =
      requestedRedirect.startsWith("/") &&
      !requestedRedirect.startsWith("//") &&
      !requestedRedirect.includes("\\")
        ? requestedRedirect
        : "/";

    setRedirect(safeRedirect);
  }, []);

  // Remember email address.
  useEffect(() => {
    if (email.trim()) {
      saveToLocalStorage("login_email", email);
    }
  }, [email]);

  const handleBack = () => {
    if (
      document.referrer &&
      new URL(document.referrer).origin === window.location.origin
    ) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!email.trim() || !password || isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await login(email.trim(), password);

      if (result.success) {
        router.push(redirect);
        return;
      }

      setError(
        result.error ||
          "We couldn't sign you in. Please check your email and password."
      );
    } catch {
      setError(
        "Something went wrong while signing in. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const isFormValid =
    email.trim().length > 0 && password.length > 0;

  return (
    <main className="min-h-screen bg-[#F5F7FA] font-sans">

      {/* Top navigation */}
      <header className="absolute left-0 top-0 z-20 w-full">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">

          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D2137] text-[#16A36A]">
              <Icon icon="MapPin" className="h-6 w-6" />
            </div>

            <span className="text-2xl font-extrabold tracking-tight text-[#0D2137]">
              Task<span className="text-[#16A36A]">ZA</span>
            </span>
          </Link>

          <Link
            href="/signup"
            className="rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#0D2137] transition hover:border-[#16A36A] hover:text-[#16A36A]"
          >
            Create account
          </Link>

        </div>
      </header>

      {/* Main content */}
      <div className="mx-auto grid min-h-screen max-w-7xl items-center px-4 pb-12 pt-28 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-24">

        {/* Left promotional panel */}
        <section className="relative hidden min-h-[620px] overflow-hidden rounded-[32px] bg-[#0D2137] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">

          {/* Background decoration */}
          <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border-[60px] border-white/[0.04]" />
          <div className="absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-[#16A36A]/10 blur-3xl" />

          <div className="relative z-10">

            <div className="mb-10 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-[#16A36A]" />
              Your errands. Handled.
            </div>

            <h1 className="max-w-lg text-4xl font-extrabold leading-tight xl:text-5xl">
              Your time matters.
              <span className="mt-2 block text-[#36D697]">
                Let us handle the errands.
              </span>
            </h1>

            <p className="mt-6 max-w-md text-base leading-7 text-gray-300">
              Get connected with reliable taskers who help you
              get things done. From parcel deliveries to everyday
              errands, TaskZA makes life easier.
            </p>

          </div>

          {/* Service preview */}
          <div className="relative z-10 mt-12 space-y-4">

            <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#16A36A]/20 text-[#36D697]">
                    <Icon icon="Package" className="h-6 w-6" />
                  </div>

                  <div>
                    <p className="font-semibold">Parcel Pickup</p>
                    <p className="text-sm text-gray-300">
                      Delivered to your doorstep
                    </p>
                  </div>
                </div>

                <span className="text-sm font-semibold text-[#36D697]">
                  From R70
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">

              <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                <Icon icon="ShieldCheck" className="mb-3 h-6 w-6 text-[#36D697]" />
                <p className="font-semibold">Verified taskers</p>
                <p className="mt-1 text-xs text-gray-400">
                  Reliable professionals
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                <Icon icon="Clock" className="mb-3 h-6 w-6 text-[#36D697]" />
                <p className="font-semibold">Save your time</p>
                <p className="mt-1 text-xs text-gray-400">
                  Focus on what matters
                </p>
              </div>

            </div>

            <p className="pt-4 text-sm text-gray-400">
              Helping South Africans get more done, one task at a time.
            </p>

          </div>
        </section>

        {/* Login form */}
        <section className="mx-auto w-full max-w-md">

          <button
            type="button"
            onClick={handleBack}
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-gray-500 transition hover:text-[#16A36A]"
          >
            <Icon icon="ArrowLeft" className="h-4 w-4" />
            Back
          </button>

          <div className="rounded-[28px] bg-white p-7 shadow-[0_15px_60px_rgba(13,33,55,0.07)] sm:p-10">

            {/* Form heading */}
            <div className="mb-8">

              <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#16A36A]">
                <Icon icon="Lock" className="h-7 w-7" />
              </div>

              <p className="mb-2 text-sm font-bold uppercase tracking-wider text-[#16A36A]">
                Welcome back to TaskZA
              </p>

              <h2 className="text-3xl font-extrabold tracking-tight text-[#0D2137]">
                Sign in to your account
              </h2>

              <p className="mt-3 text-sm leading-6 text-gray-500">
                Enter your details below to access your account
                and manage your tasks.
              </p>

            </div>

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="mb-6 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <Icon icon="AlertCircle" className="h-5 w-5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {/* Login form */}
            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-[#0D2137]"
                >
                  Email address
                </label>

                <div className="relative">
                  <Icon
                    icon="Mail"
                    className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm text-[#0D2137] outline-none transition placeholder:text-gray-400 hover:border-gray-300 focus:border-[#16A36A] focus:bg-white focus:ring-4 focus:ring-[#16A36A]/10"
                  />
                </div>
              </div>

              {/* Password */}
              <div>

                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="text-sm font-semibold text-[#0D2137]"
                  >
                    Password
                  </label>

                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-[#16A36A] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="relative">
                  <Icon
                    icon="Lock"
                    className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-12 text-sm text-[#0D2137] outline-none transition placeholder:text-gray-400 hover:border-gray-300 focus:border-[#16A36A] focus:bg-white focus:ring-4 focus:ring-[#16A36A]/10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-[#16A36A]"
                  >
                    <Icon
                      icon={showPassword ? "EyeOff" : "Eye"}
                      className="h-5 w-5"
                    />
                  </button>
                </div>

              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading || !isFormValid}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A36A] py-4 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-[#128454] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Icon icon="Loader2" className="h-5 w-5 animate-spin" />
                    Signing you in...
                  </>
                ) : (
                  <>
                    Sign in to TaskZA
                    <Icon icon="ArrowRight" className="h-4 w-4" />
                  </>
                )}
              </button>

            </form>

            {/* Sign up */}
            <div className="mt-8 border-t border-gray-100 pt-7 text-center">
              <p className="text-sm text-gray-500">
                Don't have an account?{" "}
                <Link
                  href={`/signup?redirect=${encodeURIComponent(redirect)}`}
                  className="font-bold text-[#16A36A] hover:underline"
                >
                  Create a free account
                </Link>
              </p>
            </div>

          </div>

          <p className="mt-6 text-center text-xs text-gray-400">
            By continuing, you agree to TaskZA's{" "}
            <Link href="/terms" className="underline hover:text-[#16A36A]">
              Terms of Service
            </Link>
            {" "}and{" "}
            <Link href="/privacy" className="underline hover:text-[#16A36A]">
              Privacy Policy
            </Link>.
          </p>

          <p className="mt-4 text-center text-xs text-gray-400">
            © 2026 TaskZA. Your tasks, our priority.
          </p>

        </section>

      </div>
    </main>
  );
}
