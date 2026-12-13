import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AcceptInviteCard } from "@/components/features/team/accept-invite-card";

export const dynamic = "force-dynamic";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/invite/${encodeURIComponent(token)}`);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F172A] text-white font-semibold text-sm">
          SD
        </div>
        <span className="text-base font-semibold tracking-tight text-slate-900">SponsorDesk</span>
      </div>
      <AcceptInviteCard token={token} userEmail={user.email || ""} />
    </div>
  );
}
