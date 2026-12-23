import React from "react";
import { Link } from "@tanstack/react-router";
import { LogOut, Settings, Building2, Sun, Moon, Monitor, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";
import { useTheme, Theme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

interface UserProfileProps {
  variant?: "topbar" | "sidebar";
  collapsed?: boolean;
}

export function UserProfile({ variant = "topbar", collapsed = false }: UserProfileProps) {
  const { user, profile, currentOrganization, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const [loggingOut, setLoggingOut] = React.useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
    } catch (error) {
      console.warn("Sign-out error:", error);
      setLoggingOut(false);
    }
  };

  const displayName = profile?.full_name || user?.name || "User";
  const displayEmail = user?.email || profile?.email || "";
  const initial = (displayName.charAt(0) || "U").toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            variant === "topbar"
              ? "gap-1.5 rounded-full p-0.5 pr-1.5 hover:bg-accent"
              : collapsed
              ? "justify-center rounded-md p-2 hover:bg-sidebar-accent"
              : "gap-2.5 rounded-md px-2 py-1.5 hover:bg-sidebar-accent"
          )}
          title={displayName}
        >
          <div
            className={cn(
              "shrink-0 overflow-hidden rounded-full bg-muted flex items-center justify-center text-xs font-medium text-foreground select-none",
              variant === "topbar" ? "size-7" : "size-8"
            )}
          >
            {profile?.profile_picture ? (
              <img
                src={profile.profile_picture}
                alt={displayName}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center bg-primary text-primary-foreground font-medium text-xs">
                {initial}
              </div>
            )}
          </div>

          {variant === "topbar" && (
            <ChevronDown className="hidden sm:block size-3.5 text-muted-foreground" />
          )}

          {variant === "sidebar" && !collapsed && (
            <div className="flex min-w-0 flex-1 flex-col text-left">
              <span className="truncate text-sm font-medium leading-tight text-foreground">
                {displayName}
              </span>
              <span className="truncate text-xs leading-tight text-muted-foreground">
                {displayEmail}
              </span>
            </div>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={variant === "topbar" ? "end" : "start"}
        sideOffset={8}
        className="w-60"
      >
        {/* User Info Header */}
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
            {profile?.profile_picture ? (
              <img
                src={profile.profile_picture}
                alt={displayName}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center bg-primary text-primary-foreground text-xs font-medium">
                {initial}
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col text-left">
            <span className="truncate text-sm font-medium text-foreground">{displayName}</span>
            <span className="truncate text-xs text-muted-foreground">{displayEmail}</span>
          </div>
        </div>

        <DropdownMenuSeparator />

        {/* Navigation Links */}
        <DropdownMenuItem asChild>
          <Link to="/settings" className="cursor-pointer">
            <Settings className="size-4 text-muted-foreground" />
            <span>Account Settings</span>
          </Link>
        </DropdownMenuItem>

        {currentOrganization && (
          <DropdownMenuItem asChild>
            <Link to="/organization-settings" className="cursor-pointer">
              <Building2 className="size-4 text-muted-foreground" />
              <span>Organization Settings</span>
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />

        {/* Quick Theme Switcher */}
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <span className="text-xs text-muted-foreground">Theme</span>
          <div className="inline-flex items-center rounded-md border border-border bg-muted p-0.5">
            {(
              [
                { id: "light", icon: Sun, label: "Light" },
                { id: "dark", icon: Moon, label: "Dark" },
                { id: "system", icon: Monitor, label: "System" },
              ] as Array<{ id: Theme; icon: React.ComponentType<{ className?: string }>; label: string }>
            ).map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  title={`${opt.label} theme`}
                  aria-label={`${opt.label} theme`}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-sm transition-colors cursor-pointer",
                    active
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                </button>
              );
            })}
          </div>
        </div>

        <DropdownMenuSeparator />

        {/* Sign Out Action */}
        <DropdownMenuItem
          onClick={handleLogout}
          disabled={loggingOut}
          className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          {loggingOut ? (
            <div className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
          ) : (
            <LogOut className="size-4" />
          )}
          <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
