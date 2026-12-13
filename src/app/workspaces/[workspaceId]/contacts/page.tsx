import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { ContactsClient } from "@/components/features/contacts/contacts-client";
import type { Company, Contact } from "@/types/database";

export default async function ContactsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: contacts }, { data: companies }] = await Promise.all([
    supabase
      .from("contacts")
      .select("*, company:companies(id, name, industry, domain)")
      .eq("organization_id", session.workspace.organization_id)
      .order("name", { ascending: true }),
    supabase
      .from("companies")
      .select("id, name")
      .eq("organization_id", session.workspace.organization_id)
      .order("name", { ascending: true }),
  ]);

  return (
    <ContactsClient
      contacts={(contacts as unknown as Contact[]) || []}
      companies={(companies as Pick<Company, "id" | "name">[]) || []}
    />
  );
}
