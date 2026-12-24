import React, { useState } from "react";
import { Outlet } from "@tanstack/react-router";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { GlobalSearch } from "./GlobalSearch";
import { KeyboardShortcutsDialog } from "./KeyboardShortcutsDialog";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

export function AppLayout() {
  const [isCollapsed, setIsCollapsed] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const {
    isShortcutsDialogOpen,
    activeLeaderKey,
    navigationShortcuts,
    createShortcuts,
    generalShortcuts,
    openShortcutsDialog,
    closeShortcutsDialog,
    clearLeaderKey,
  } = useKeyboardShortcuts({
    onToggleSidebar: () => setIsCollapsed((prev) => !prev),
    onOpenSearch: () => setIsSearchOpen(true),
  });

  return (
    <div className="h-screen bg-background text-foreground flex flex-col overflow-hidden print:h-auto print:overflow-visible print:bg-white">
      {/* Full-width TopBar on top */}
      <TopBar
        isCollapsed={isCollapsed}
        onToggleSidebar={() => setIsCollapsed((prev) => !prev)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenShortcuts={openShortcutsDialog}
      />

      {/* Main Row: Sidebar on left (drawer on mobile) + Content area on right */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden print:overflow-visible print:h-auto">
        <Sidebar
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
          onCloseMobile={() => setIsCollapsed(true)}
        />
        <main className="flex-1 overflow-y-auto bg-background custom-scrollbar flex flex-col scroll-pb-36 print:overflow-visible print:h-auto print:bg-white">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette */}
      <div className="print:hidden">
        <GlobalSearch
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
        />
      </div>

      {/* Keyboard Shortcuts Dialog & Floating HUD */}
      <div className="print:hidden">
        <KeyboardShortcutsDialog
          isOpen={isShortcutsDialogOpen}
          onClose={closeShortcutsDialog}
          activeLeaderKey={activeLeaderKey}
          onClearLeaderKey={clearLeaderKey}
          navigationShortcuts={navigationShortcuts}
          createShortcuts={createShortcuts}
          generalShortcuts={generalShortcuts}
        />
      </div>
    </div>
  );
}
