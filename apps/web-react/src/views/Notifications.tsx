import React, { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  FileText,
  Building2,
  Users,
  Store,
  Package,
  UserPlus,
  Info,
  Check,
  Settings,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/ui/empty-state";
import { StickyPageHeader } from "@/components/ui/StickyPageHeader";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  NotificationItem,
} from "@accountiva/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "activity" | "invitations";

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function Notifications() {
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");

  const { data: notifications = [], isLoading } = useNotifications();
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const activityCount = notifications.filter((n) => n.category !== "invitation").length;
  const invitationCount = notifications.filter((n) => n.category === "invitation").length;

  const filtered = notifications.filter((n) => {
    if (activeFilter === "activity") return n.category !== "invitation";
    if (activeFilter === "invitations") return n.category === "invitation";
    return true;
  });

  const handleAction = async (notif: NotificationItem) => {
    try {
      if (!notif.is_read) {
        await markReadMutation.mutateAsync({ id: notif.id, isRead: true });
      }
      if (notif.toast_message) {
        toast.success(notif.toast_message);
      }
      if (notif.action_route) {
        navigate({ to: notif.action_route as any });
      }
    } catch {
      toast.error("Failed to perform action");
    }
  };

  const handleMarkAsRead = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await markReadMutation.mutateAsync({ id, isRead: true });
      toast.success("Marked as read");
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllReadMutation.mutateAsync();
      toast.success("All notifications marked as read");
    } catch {
      toast.error("Failed to mark all as read");
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "invoice":
        return FileText;
      case "bill":
        return Building2;
      case "customer":
        return Users;
      case "vendor":
        return Store;
      case "item":
        return Package;
      case "invitation":
        return UserPlus;
      default:
        return Info;
    }
  };

  const getSeverityStyle = (severity: string) => {
    switch (severity) {
      case "error":
        return "bg-destructive/12 text-destructive";
      case "warning":
        return "bg-warning/12 text-warning";
      case "success":
        return "bg-success/12 text-success";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="flex-1 flex flex-col w-full">
      <StickyPageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread · ${notifications.length} total`}
        actions={
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAllRead}
                disabled={markAllReadMutation.isPending}
              >
                <Check className="size-4" />
                <span>Mark all read</span>
              </Button>
            )}

            <Button variant="outline" size="icon-sm" asChild title="Notification Settings" aria-label="Notification Settings">
              <Link to="/settings" search={{ tab: "notifications" } as any} aria-label="Notification Settings">
                <Settings className="size-4" />
              </Link>
            </Button>
          </div>
        }
      />

      <div className="px-4 sm:px-6 md:px-8 pt-2 pb-24 max-w-7xl mx-auto space-y-6 w-full">
        {/* Filter Tabs (official shadcn Tabs) */}
        <Tabs value={activeFilter} onValueChange={(v) => setActiveFilter(v as FilterTab)}>
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="all" className="gap-1.5">
              <span>All</span>
              <Badge variant="secondary" shape="pill" size="sm" className="tabular-nums">
                {notifications.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="activity" className="gap-1.5">
              <span>Activity</span>
              <Badge variant="secondary" shape="pill" size="sm" className="tabular-nums">
                {activityCount}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="invitations" className="gap-1.5">
              <span>Invitations</span>
              <Badge variant="secondary" shape="pill" size="sm" className="tabular-nums">
                {invitationCount}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Content */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Spinner size="lg" />
            <p className="text-sm text-muted-foreground">Loading notifications...</p>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="All caught up"
            description="No new notifications under this filter."
          />
        ) : (
          <Card flush className="divide-y divide-border">
            {filtered.map((notif) => {
              const Icon = getCategoryIcon(notif.category);
              const severityStyle = getSeverityStyle(notif.severity);

              return (
                <div
                  key={notif.id}
                  onClick={() => handleAction(notif)}
                  className={cn(
                    "flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 px-4 sm:px-6 py-4 transition-colors cursor-pointer",
                    !notif.is_read
                      ? "bg-muted/30 hover:bg-muted/50"
                      : "hover:bg-muted/30 opacity-85"
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={cn(
                        "size-9 rounded-md flex items-center justify-center shrink-0 mt-0.5",
                        severityStyle
                      )}
                    >
                      <Icon className="size-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={cn(
                            "text-sm font-medium leading-tight",
                            !notif.is_read ? "text-foreground" : "text-muted-foreground"
                          )}
                        >
                          {notif.title}
                        </span>
                        {!notif.is_read && (
                          <span className="size-2 rounded-full bg-primary shrink-0" aria-label="Unread" />
                        )}
                        <span className="text-xs text-muted-foreground tabular-nums sm:hidden ml-auto">
                          {timeAgo(notif.created_at)}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                        {notif.message}
                      </p>
                    </div>
                  </div>

                  {/* Meta & Actions */}
                  <div className="flex items-center sm:flex-col sm:items-end justify-between sm:justify-center shrink-0 gap-2 pl-12 sm:pl-2">
                    <span className="hidden sm:inline text-xs text-muted-foreground tabular-nums">
                      {timeAgo(notif.created_at)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {!notif.is_read && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          onClick={(e) => handleMarkAsRead(e, notif.id)}
                        >
                          Mark read
                        </Button>
                      )}

                      {Boolean(notif.action_route || notif.action_label) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAction(notif);
                          }}
                        >
                          <span>View</span>
                          <ArrowRight className="size-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </div>
    </div>
  );
}

export default Notifications;
