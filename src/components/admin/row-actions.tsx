"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteEntityAction, moveEntityAction, setFieldAction } from "@/app/admin/_actions/entities";
import type { EntityKey, FieldDef } from "@/lib/admin/fields";
import type { ActionResult } from "@/lib/admin/result";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { EntityForm } from "@/components/admin/entity-form";

export function ConfirmButton({
  action, title, description, confirmLabel = "Delete", children, variant = "danger-ghost", size = "icon-sm", label,
}: {
  action: () => Promise<ActionResult<unknown>>; title: string; description?: string; confirmLabel?: string;
  children?: React.ReactNode; variant?: ButtonProps["variant"]; size?: ButtonProps["size"]; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => setOpen(true)} aria-label={label ?? title}>
        {children ?? <Trash2 />}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={title} description={description ?? "This can’t be undone."}>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant={confirmLabel === "Delete" ? "danger" : "primary"}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await action();
                  if (r.ok) toast.success(r.message);
                  else toast.error(r.message);
                  setOpen(false);
                  router.refresh();
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />} {confirmLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DeleteEntityButton({ entity, id, name }: { entity: EntityKey; id: string; name: string }) {
  return <ConfirmButton title={`Delete “${name}”?`} label={`Delete ${name}`} action={() => deleteEntityAction(entity, id)} />;
}

export function FieldToggle({ entity, id, field, checked, on = true, off = false, label }: {
  entity: EntityKey; id: string; field: string; checked: boolean; on?: boolean | string; off?: boolean | string; label: string;
}) {
  const [value, setValue] = useState(checked);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Switch
      checked={value}
      disabled={pending}
      aria-label={label}
      onCheckedChange={(v) => {
        setValue(v);
        start(async () => {
          const r = await setFieldAction(entity, id, field, v ? on : off);
          if (!r.ok) {
            setValue(!v);
            toast.error(r.message);
          }
          router.refresh();
        });
      }}
    />
  );
}

export function MoveButtons({ entity, id }: { entity: "categories" | "navigation_items"; id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const move = (d: "up" | "down") =>
    start(async () => {
      const r = await moveEntityAction(entity, id, d);
      if (!r.ok) toast.error(r.message);
      router.refresh();
    });
  return (
    <div className="flex">
      <Button type="button" size="icon-sm" variant="ghost" disabled={pending} onClick={() => move("up")} aria-label="Move up"><ArrowUp /></Button>
      <Button type="button" size="icon-sm" variant="ghost" disabled={pending} onClick={() => move("down")} aria-label="Move down"><ArrowDown /></Button>
    </div>
  );
}

/** Create/edit dialog around the generic EntityForm. */
export function EntityDialog({
  entity, id, fields, initial, title, trigger = id ? "edit" : "create", extra, wide, defaultOpen = false,
}: {
  entity: EntityKey; id: string | null; fields: FieldDef[]; initial: Record<string, unknown>; title: string;
  trigger?: "edit" | "create"; extra?: Record<string, unknown>; wide?: boolean; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      {trigger === "edit" ? (
        <Button type="button" size="icon-sm" variant="ghost" onClick={() => setOpen(true)} aria-label={title}><Pencil /></Button>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}><Plus /> {title}</Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={title} className={wide ? "max-w-3xl" : "max-w-xl"}>
          {open && <EntityForm entity={entity} id={id} fields={fields} initial={initial} extra={extra} compact={!wide} onSaved={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
