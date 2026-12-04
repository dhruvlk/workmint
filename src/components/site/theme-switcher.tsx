"use client";

import { useEffect, useState } from "react";
import { BookOpen, Monitor, Moon, Sun } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { cn } from "@/lib/utils";

export type ThemeChoice = "light" | "dark" | "sepia" | "system";
const KEY = "wm-theme";

export function applyTheme(choice: ThemeChoice) {
  const resolved =
    choice === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved === "dark" ? "dark" : "light";
}

/** Inline script (runs before paint) so there is never a flash of the wrong theme. */
export const themeInitScript = `(function(){try{var c=localStorage.getItem('${KEY}')||'system';var r=c==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):c;document.documentElement.dataset.theme=r;document.documentElement.style.colorScheme=r==='dark'?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}})();`;

const options: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "sepia", label: "Soft aqua", icon: BookOpen },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeSwitcher({ className }: { className?: string }) {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted preference after hydration
    setChoice(((localStorage.getItem(KEY) as ThemeChoice) ?? "system") || "system");
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if ((localStorage.getItem(KEY) ?? "system") === "system") applyTheme("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const select = (value: ThemeChoice) => {
    setChoice(value);
    try {
      localStorage.setItem(KEY, value);
    } catch {}
    applyTheme(value);
  };

  const Current = options.find((o) => o.value === choice)?.icon ?? Monitor;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn("inline-flex size-10 items-center justify-center rounded-full text-ink-soft transition hover:bg-surface-muted hover:text-ink", className)}
        aria-label="Change theme"
      >
        <Current className="size-[18px]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        {options.map(({ value, label, icon: Icon }) => (
          <DropdownMenuItem key={value} onSelect={() => select(value)} className={cn(choice === value && "text-ink font-medium")}>
            <Icon /> {label}
            {choice === value && <span className="ml-auto size-1.5 rounded-full bg-brand" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
