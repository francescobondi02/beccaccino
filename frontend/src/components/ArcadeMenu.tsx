import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// Shared look of the dropdown menus (account menu, in-game menu). The styles live in arcade.css.
export function ArcadeMenuContent({ className, ...props }: ComponentPropsWithoutRef<typeof DropdownMenuContent>) {
  return <DropdownMenuContent align="end" sideOffset={10} {...props} className={cn("arcade-menu", className)} />;
}

interface ArcadeMenuItemProps {
  icon: ReactNode;
  title: string;
  description: string;
  danger?: boolean;
  onSelect: () => void;
  testId?: string;
}

export function ArcadeMenuItem({ icon, title, description, danger = false, onSelect, testId }: ArcadeMenuItemProps) {
  return (
    <DropdownMenuItem className="arcade-menu-item" data-tone={danger ? "danger" : "default"} onSelect={onSelect} data-testid={testId}>
      <span className="arcade-menu-icon" aria-hidden="true">{icon}</span>
      <span className="arcade-menu-text"><strong>{title}</strong><small>{description}</small></span>
    </DropdownMenuItem>
  );
}
