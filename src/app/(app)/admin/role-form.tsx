"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/roles";
import { useFormAction } from "@/lib/use-form-action";
import { changeRole } from "@/server/actions/admin";

export function RoleForm({
  userId,
  userName,
  role,
  isSelf,
}: {
  userId: string;
  userName: string;
  role: Role;
  isSelf: boolean;
}) {
  const { state, onSubmit, isPending } = useFormAction(changeRole);
  const [selected, setSelected] = useState(role);

  if (isSelf) return <span className="text-muted">{ROLE_LABELS[role]}</span>;

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <div className="w-36">
        <select
          name="role"
          aria-label={`Role for ${userName}`}
          value={selected}
          onChange={(event) => setSelected(event.target.value as Role)}
          className={inputClass}
        >
          {ROLES.map((option) => (
            <option key={option} value={option}>
              {ROLE_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
      <Button variant="outline" disabled={isPending || selected === role}>
        {isPending ? "Saving" : "Save"}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="w-full text-sm font-medium text-clay">
          {state.message}
        </p>
      )}
    </form>
  );
}
