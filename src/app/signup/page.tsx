/**
 * TaskZA Signup Page
 *
 * Email/password signup via Appwrite. Users choose between
 * "Customer" (default) and "Tasker" account types.
 *
 * IMPORTANT: Tasker accounts are created with approved=false.
 * Admin review is required before a tasker can accept tasks.
 * This self-approval bypass is intentionally NOT supported.
 */

"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";
import { saveToLocalStorage, loadFromLocalStorage } from "@/lib/storage";

function SignupPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirect") || "/";
  const redirect = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : "/";
  const { signup } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState<string>(() => loadFromLocalStorage<string>("signup_email") ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [accountType, setAccountType] = useState<"customer" | "tasker">("customer");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleBack = () => {
    if (document.referrer && new URL(document.referrer).origin === window.location.origin) {
      router.back();
    } else {
      router.push("/");
    }
  };

  useEffect(() => {
    if (email) saveToLocalStorage("signup_email", email);
  }, [email]);

  const passwordsMatch = password === confirmPassword && password.length > 0;
  const isFormValid = fullName.length > 0 && email.length > 0 && passwordsMatch && password.length >= 8;

  const toggleAccountType = (type: "customer" | "tasker") => {
    setAccountType(type);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    setIsLoading(true);
    setError(null);

    const result = await signup({
      fullName,
      email,
      password,
      accountType,
    });

    if (result.success) {
      router.push("/complete-profile");
    } else if (result.error && /already registered/i.test(result.error)) {
      setError("An account with this email already exists. Please log in to continue.");
      router.push(`/login?redirect=${encodeURIComponent(redirect)}`);
    } else {
      setError(result.error || "Signup failed. Please try again.");
    }

    setIsLoading(false);
  };

  const passwordError =
    password.length > 0 && password.length < 8
      ? "Password must be at least 8 characters"
      : "";
  const confirmError =
    confirmPassword.length > 0 && !passwordsMatch
      ? "Passwords do not match"
      : "";

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-off-white font-sans">
      <button
        type="button"
        onClick={handleBack}
        className="absolute left-6 top-6 flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-navy"
      >
        <Icon icon="ArrowLeft" className="h-4 w-4" />
        Back
      </button>
      <div className="w-full max-w-md space-y-6 rounded-2xl bg-white p-8 shadow-xl">
        {/* Header */}
        <div className="text-center">
          <Link href="/" className="mb-6 block text-center cursor-pointer">
            <div className="flex items-center justify-center gap-2">
              <Icon icon="MapPin" className="h-8 w-8 text-emerald" />
              <span className="text-2xl font-bold text-navy">
                Task<span className="text-emerald">ZA</span>
              </span>
            </div>
          </Link>
          <h1 className="text-2xl font-bold text-navy">Create your account</h1>
          <p className="mt-1 text-sm text-gray-600">
            Join TaskZA and start getting tasks done
          </p>
        </div>

        {/* Error message */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Signup form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Full name */}
          <div>
            <label htmlFor="fullName" className="mb-1 block text-sm font-medium text-navy">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="block w-full rounded border border-border bg-white px-4 py-2.5 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              placeholder="Jane Doe"
            />
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-navy">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="block w-full rounded border border-border bg-white px-4 py-2.5 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              placeholder="you@example.com"
            />
          </div>

          {/* Account type selector */}
          <div>
            <label className="mb-1 block text-sm font-medium text-navy">
              I want to
            </label>
            <div className="flex gap-4">
              <label className="flex flex-1 cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="accountType"
                  checked={accountType === "customer"}
                  onChange={() => toggleAccountType("customer")}
                  className="h-4 w-4 accent-emerald focus:ring-emerald"
                />
                <span className="text-sm text-text">Book services</span>
              </label>
              <label className="flex flex-1 cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="accountType"
                  checked={accountType === "tasker"}
                  onChange={() => toggleAccountType("tasker")}
                  className="h-4 w-4 accent-emerald focus:ring-emerald"
                />
                <span className="text-sm text-text">Offer services</span>
              </label>
            </div>
            {accountType === "tasker" && (
              <p className="mt-2 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-xs text-yellow-800">
                Your tasker profile will be reviewed by our team before
                activation. You&apos;ll receive an email once approved.
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-navy">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full rounded border border-border bg-white px-4 py-2.5 pr-10 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                placeholder="••••••••"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center justify-center pr-3 text-gray-400 hover:text-gray-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <Icon icon={showPassword ? "Eye" : "EyeOff"} className="h-5 w-5" />
              </button>
            </div>
            {passwordError && (
              <p className="mt-1 text-xs text-red-600">{passwordError}</p>
            )}
          </div>

          {/* Confirm password */}
          <div>
            <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium text-navy">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="block w-full rounded border border-border bg-white px-4 py-2.5 pr-10 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                placeholder="••••••••"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute inset-y-0 right-0 flex items-center justify-center pr-3 text-gray-400 hover:text-gray-600"
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                <Icon
                  icon={showConfirmPassword ? "Eye" : "EyeOff"}
                  className="h-5 w-5"
                />
              </button>
            </div>
            {confirmError && (
              <p className="mt-1 text-xs text-red-600">{confirmError}</p>
            )}
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={isLoading || !isFormValid}
            className="w-full rounded-full bg-emerald py-2.5 font-semibold text-navy shadow-md transition-colors hover:bg-emerald-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <Icon icon="Loader2Cw" className="h-4 w-4 animate-spin" />
                Creating account...
              </span>
            ) : (
              "Sign Up"
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="text-center text-sm text-gray-600">
          Already have an account?{" "}
          <Link
            href={`/login?redirect=${encodeURIComponent(redirect)}`}
            className="font-medium text-emerald hover:underline"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
export default function Page() {
  return (
    <Suspense fallback={null}>
      <SignupPage />
    </Suspense>
  );
}

