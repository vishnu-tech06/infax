import React from "react";
import {
  RiAddLine,
  RiChatHistoryLine,
  RiDeleteBin6Line,
  RiDownload2Line,
  RiEqualizerLine,
  RiFolderCloudLine,
  RiGithubFill,
  RiMoonClearLine,
  RiSidebarFoldLine,
  RiSidebarUnfoldLine,
  RiSunLine,
  RiUploadCloud2Line,
} from "react-icons/ri";
import DocumentList from "./DocumentList";
import InfaxBrandTitle from "./InfaxBrandTitle";

export default function Sidebar({
  isCollapsed,
  isMobileOpen,
  onCloseMobile,
  onToggleCollapse,
  documents,
  selectedDocIds,
  onToggleDocSelect,
  onClearDocSelection,
  onDeleteDocument,
  deletingDocId,
  onOpenUpload,
  onOpenToolsForDoc,
  conversations,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onExportConversation,
  activePage,
  onNavigate,
  health,
  theme,
  onToggleTheme,
}) {
  const fullSidebar = (
    <div className="flex h-full flex-col bg-panel border-r border-line text-ink">
      {/* Header / Brand */}
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
        <InfaxBrandTitle variant="sidebar" />

        <button
          type="button"
          onClick={isMobileOpen ? onCloseMobile : onToggleCollapse}
          className="rounded-full p-2 text-muted hover:bg-elevated hover:text-ink transition"
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
        >
          <RiSidebarFoldLine className="h-4 w-4" />
        </button>
      </div>

      {/* New Chat Action */}
      <div className="p-3.5 border-b border-line">
        <button
          type="button"
          onClick={() => {
            onNavigate("home");
            onNewChat();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:scale-[1.02] active:scale-[0.98] transition-all shadow-md shadow-blue-600/20"
        >
          <RiAddLine className="h-4 w-4" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Scrollable middle: Document Library + Chat History */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-6">
        {/* Document Library */}
        <section>
          <div className="mb-2.5 flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-faint">
              <RiFolderCloudLine className="h-4 w-4 text-sky-400" />
              <span>Library ({documents.length})</span>
            </div>
            <div className="flex items-center gap-1.5">
              {selectedDocIds.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDocSelection}
                  className="text-[10px] font-bold text-amber-400 hover:underline"
                >
                  Clear ({selectedDocIds.length})
                </button>
              )}
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-sky-400 hover:text-sky-400 transition"
              >
                <RiUploadCloud2Line className="h-3.5 w-3.5 text-sky-400" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <DocumentList
            documents={documents}
            selectedIds={selectedDocIds}
            onToggleSelect={onToggleDocSelect}
            onDelete={onDeleteDocument}
            onAnalyze={(docId) => onOpenToolsForDoc(docId)}
            deletingId={deletingDocId}
          />
        </section>

        {/* Chat History */}
        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-faint">
              <RiChatHistoryLine className="h-4 w-4 text-amber-400" />
              <span>Recent Chats</span>
            </div>
          </div>

          {conversations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-3 py-3 text-center text-xs text-faint">
              No saved chats yet.
            </div>
          ) : (
            <div className="space-y-1">
              {conversations.map((conv) => {
                const isActive = activePage === "home" && activeConversationId === conv.id;
                return (
                  <div
                    key={conv.id}
                    className={`group relative flex items-center justify-between gap-1 rounded-full px-3 py-1.5 text-xs transition-all ${
                      isActive
                        ? "bg-elevated text-ink font-semibold shadow-sm border border-line"
                        : "text-muted hover:bg-elevated/70 hover:text-ink border border-transparent"
                    }`}
                  >
                    {isActive && (
                      <span className="h-2 w-2 rounded-full bg-orange-vivid shrink-0" />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate("home");
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                      className="truncate flex-1 text-left py-0.5 focus:outline-none"
                      title={conv.title}
                    >
                      {conv.title}
                    </button>
                    <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onExportConversation(conv.id, "markdown")}
                        className="rounded-full p-1 text-muted hover:bg-subtle hover:text-accent-ink"
                        title="Export Markdown"
                        aria-label={`Export ${conv.title}`}
                      >
                        <RiDownload2Line className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteConversation(conv.id)}
                        className="rounded-full p-1 text-muted hover:bg-subtle hover:text-rose-500"
                        title="Delete chat"
                        aria-label={`Delete ${conv.title}`}
                      >
                        <RiDeleteBin6Line className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Footer: Theme toggle + Settings + Copyright */}
      <div className="border-t border-line p-3.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onNavigate(activePage === "settings" ? "home" : "settings");
              onCloseMobile();
            }}
            className={`flex flex-1 items-center justify-between rounded-full px-3.5 py-2 text-xs font-semibold transition ${
              activePage === "settings"
                ? "bg-accent text-white shadow-sm"
                : "bg-elevated border border-line text-ink hover:border-accent"
            }`}
          >
            <span className="flex items-center gap-2">
              <RiEqualizerLine className="h-4 w-4 text-violet-400" />
              <span>Settings</span>
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                health?.api_key_configured ? "bg-emerald-500" : "bg-amber-400"
              }`}
              title={
                health?.api_key_configured
                  ? "Gemini API verified"
                  : "Gemini API key required"
              }
            />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-elevated text-ink hover:border-accent hover:text-accent-ink transition shadow-xs"
            title={theme === "dark" ? "Switch to Crisp White theme" : "Switch to Dark theme"}
            aria-label={theme === "dark" ? "Switch to Crisp White theme" : "Switch to Dark theme"}
          >
            {theme === "dark" ? (
              <RiSunLine className="h-4 w-4 text-amber-400" />
            ) : (
              <RiMoonClearLine className="h-4 w-4 text-indigo-500" />
            )}
          </button>
        </div>
        <div className="flex items-center justify-between px-1 font-mono text-[10px] tracking-wider text-faint">
          <span>© 2026 Vishnu</span>
          <a
            href="https://github.com/vishnu-tech06/infax"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-muted hover:text-ink transition"
            aria-label="Infax AI on GitHub"
            title="View Infax on GitHub"
          >
            <RiGithubFill className="h-3.5 w-3.5" />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </div>
  );

  // Collapsed Desktop Mini-Rail (64px)
  const collapsedRail = (
    <div className="flex h-full w-16 flex-col items-center justify-between bg-panel border-r border-line py-3.5 text-ink">
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white shadow-sm hover:scale-105 transition"
          title="Expand sidebar"
          aria-label="Expand sidebar"
        >
          <RiSidebarUnfoldLine className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onNavigate("home");
            onNewChat();
          }}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-elevated text-ink hover:border-accent hover:text-accent-ink transition"
          title="New Chat"
          aria-label="Start new chat"
        >
          <RiAddLine className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenUpload}
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-elevated hover:text-amber-400 transition"
          title="Upload Documents"
          aria-label="Upload documents"
        >
          <RiUploadCloud2Line className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-elevated hover:text-ink transition"
          title={theme === "dark" ? "Switch to Crisp White mode" : "Switch to Dark mode"}
          aria-label={theme === "dark" ? "Switch to Crisp White mode" : "Switch to Dark mode"}
        >
          {theme === "dark" ? <RiSunLine className="h-4 w-4" /> : <RiMoonClearLine className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => onNavigate(activePage === "settings" ? "home" : "settings")}
          className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
            activePage === "settings"
              ? "bg-accent text-white"
              : "text-muted hover:bg-elevated hover:text-ink"
          }`}
          title="Settings & Status"
          aria-label="Open settings and status"
        >
          <RiEqualizerLine className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden md:block shrink-0 transition-all duration-200 ease-out ${
          isCollapsed ? "w-16" : "w-72 lg:w-80"
        }`}
      >
        {isCollapsed ? collapsedRail : fullSidebar}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden animate-fade-in">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 w-80 max-w-[85vw] h-full shadow-2xl">
            {fullSidebar}
          </div>
        </div>
      )}
    </>
  );
}
