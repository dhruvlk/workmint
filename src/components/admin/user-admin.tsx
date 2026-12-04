"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { inviteUserAction, setRoleAction, updateProfileAction, removeSampleContentAction } from "@/app/admin/_actions/settings";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ImageField } from "@/components/admin/media-picker";
import { ConfirmButton } from "@/components/admin/row-actions";
import { createClient } from "@/lib/supabase/client";

const ROLES = [["super_admin", "Super Admin"], ["admin", "Admin"], ["editor", "Editor"], ["author", "Author"], ["marketing_manager", "Marketing"]] as const;

export function RoleToggles({ userId, roles, canGrantSuper }: { userId: string; roles: string[]; canGrantSuper: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-3">
      {ROLES.map(([r, label]) => (
        <label key={r} className="flex items-center gap-2 text-xs text-ink-soft">
          <Switch
            checked={roles.includes(r)}
            disabled={pending || (r === "super_admin" && !canGrantSuper)}
            onCheckedChange={(v) => start(async () => { const res = await setRoleAction(userId, r, v); if (res.ok) toast.success(res.message); else toast.error(res.message); router.refresh(); })}
            aria-label={`${label} role`}
          />
          {label}
        </label>
      ))}
    </div>
  );
}

export function InviteUser({ canGrantSuper, enabled }: { canGrantSuper: boolean; enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <Button onClick={() => setOpen(true)}><UserPlus /> Invite user</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Invite a team member" description={enabled ? "They’ll receive an email to set their password." : "SUPABASE_SECRET_KEY isn’t configured, so invitations can’t be sent from here. Create the user in Supabase → Authentication → Users instead; they’ll appear in this list to assign roles."}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              start(async () => {
                const r = await inviteUserAction(String(fd.get("email")), String(fd.get("role")), String(fd.get("name")));
                if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.message);
              });
            }}
          >
            <div className="space-y-1.5"><Label htmlFor="inv-name">Name</Label><Input id="inv-name" name="name" required /></div>
            <div className="space-y-1.5"><Label htmlFor="inv-email">Email</Label><Input id="inv-email" name="email" type="email" required /></div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-role">Role</Label>
              <Select id="inv-role" name="role" defaultValue="author">
                {ROLES.filter(([r]) => r !== "super_admin" || canGrantSuper).map(([r, l]) => <option key={r} value={r}>{l}</option>)}
              </Select>
            </div>
            <div className="flex justify-end"><Button type="submit" disabled={pending || !enabled}>{pending && <Loader2 className="animate-spin" />} Send invite</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AccountForms({ name, avatar, email }: { name: string; avatar: string | null; email: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [full, setFull] = useState(name);
  const [av, setAv] = useState<string | null>(avatar);
  const [pw, setPw] = useState({ a: "", b: "" });
  return (
    <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
      <form className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-6" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateProfileAction({ full_name: full, avatar_url: av }); if (r.ok) toast.success(r.message); else toast.error(r.message); router.refresh(); }); }}>
        <h2 className="text-[15px] font-semibold text-ink">Profile</h2>
        <p className="text-sm text-muted">{email}</p>
        <div className="space-y-1.5"><Label htmlFor="acc-name">Display name</Label><Input id="acc-name" value={full} onChange={(e) => setFull(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Avatar</Label><ImageField value={av} onChange={(u) => setAv(u)} folder="avatars" /></div>
        <Button type="submit" disabled={pending}>Save profile</Button>
      </form>
      <form
        className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw.a.length < 10) return toast.error("Use at least 10 characters.");
          if (pw.a !== pw.b) return toast.error("Passwords don’t match.");
          const { error } = await createClient().auth.updateUser({ password: pw.a });
          if (error) toast.error(error.message);
          else { toast.success("Password updated."); setPw({ a: "", b: "" }); }
        }}
      >
        <h2 className="text-[15px] font-semibold text-ink">Change password</h2>
        <div className="space-y-1.5"><Label htmlFor="pw1">New password</Label><Input id="pw1" type="password" autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="pw2">Confirm</Label><Input id="pw2" type="password" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></div>
        <Button type="submit">Update password</Button>
      </form>
    </div>
  );
}

export function RemoveSampleButton({ count }: { count: number }) {
  return (
    <ConfirmButton
      variant="danger"
      size="md"
      label="Remove sample content"
      confirmLabel="Delete"
      title={`Remove ${count} sample items?`}
      description="Deletes every article, category, tag and author flagged as sample content (and their comments). Your own content is not touched."
      action={removeSampleContentAction}
    >
      Remove sample content
    </ConfirmButton>
  );
}
