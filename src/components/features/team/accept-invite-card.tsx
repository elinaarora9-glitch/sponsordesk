"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { acceptInvitationAction } from "@/actions/team";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AcceptInviteCard({ token, userEmail }: { token: string; userEmail: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAccept = async () => {
    setLoading(true);
    setError(null);
    const res = await acceptInvitationAction(token);
    setLoading(false);
    if (!res.success || !res.data) {
      setError(res.error || "Could not accept invitation");
      return;
    }
    toast.success("Invitation accepted! Opening workspace...");
    router.push(`/workspaces/${res.data.workspaceId}/overview`);
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Join Event Workspace</CardTitle>
        <CardDescription>
          Signed in as <strong className="text-slate-900">{userEmail}</strong>. Click below to
          accept your SponsorDesk team invitation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <Button variant="navy" className="w-full" onClick={handleAccept} disabled={loading}>
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          Accept Invitation & Enter Workspace
        </Button>
      </CardContent>
    </Card>
  );
}
