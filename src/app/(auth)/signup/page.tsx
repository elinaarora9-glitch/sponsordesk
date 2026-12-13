"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { signupSchema } from "@/lib/validations/schemas";
import { signUpAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type SignupValues = z.infer<typeof signupSchema>;

function SignupForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || undefined;
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (data: SignupValues) => {
    setServerError(null);
    const result = await signUpAction({ ...data, next });
    if (result && !result.success) {
      setServerError(result.error || "Could not create account");
      return;
    }
    if (result?.data?.needsEmailConfirmation) {
      setConfirmationSent(true);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-lg">Create your SponsorDesk account</CardTitle>
        <CardDescription>
          Set up your event workspace or accept a team invitation.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {confirmationSent ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">Check your email to confirm your account</p>
                <p className="mt-1 text-xs text-emerald-800">
                  We sent a verification link to your inbox. After confirming, sign in to create or
                  join your event workspace.
                </p>
                <Link
                  href="/login"
                  className="mt-3 inline-block text-xs font-semibold text-emerald-900 underline"
                >
                  Go to sign in
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full Name</Label>
              <Input
                id="full_name"
                placeholder="Aarav Mehta"
                autoComplete="name"
                {...register("full_name")}
              />
              {errors.full_name && (
                <p className="text-xs text-rose-600">{errors.full_name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="aarav@university.edu"
                autoComplete="email"
                {...register("email")}
              />
              {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" variant="navy" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create account
            </Button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-600">
          Already have an account?{" "}
          <Link
            href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
            className="font-medium text-blue-600 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F172A] text-white font-semibold text-sm">
          SD
        </div>
        <div>
          <span className="block text-base font-semibold tracking-tight text-slate-900">
            SponsorDesk
          </span>
          <span className="block text-xs text-slate-500">Event Sponsorship OS</span>
        </div>
      </Link>
      <Suspense fallback={<div className="h-80 w-full max-w-md rounded-lg bg-slate-100 animate-pulse" />}>
        <SignupForm />
      </Suspense>
    </div>
  );
}
