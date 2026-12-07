import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import ApiKeyGate from "./components/ApiKeyGate";
import Sidebar from "./components/Sidebar";
import { useChat } from "./hooks/useChat";
import Home from "./pages/Home";

const DocumentToolsModal = lazy(() => import("./components/DocumentToolsModal"));
const DocumentUpload = lazy(() => import("./components/DocumentUpload"));
const Settings = lazy(() => import("./pages/Settings"));
import {
  clearApiKey,
  deleteDocument,
  extractErrorMessage,
  getAuthStatus,
  getDocuments,
  getHealth,
  getSettings,
} from "./services/api";

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("infax_theme_v3") || "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("infax_theme_v3", theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const [authChecked, setAuthChecked] = useState(false);
  const [authStatus, setAuthStatus] = useState(null);

  const [activePage, setActivePage] = useState("home");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [documents, setDocuments] = useState([]);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [deletingDocId, setDeletingDocId] = useState(null);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [toolsModalState, setToolsModalState] = useState({
    isOpen: false,
    mode: "summary",
    documentId: null,
  });

  const [health, setHealth] = useState(null);
  const [ragSettings, setRagSettings] = useState(null);
  const [appBannerError, setAppBannerError] = useState(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await getDocuments();
      setDocuments(res.documents || []);
    } catch (err) {
      console.error("Failed to load documents:", err);
    }
  }, []);

  const fetchStatusAndSettings = useCallback(async () => {
    try {
      const [h, s] = await Promise.all([getHealth(), getSettings()]);
      setHealth(h);
      setRagSettings(s);
    } catch (err) {
      console.error("Failed to fetch health/settings:", err);
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const status = await getAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      setAuthStatus({
        api_key_configured: false,
        api_key_verified: false,
        message: extractErrorMessage(err, "Unable to reach backend server."),
      });
    } finally {
      setAuthChecked(true);
    }
  }, []);

  const chat = useChat({
    selectedDocumentIds: selectedDocIds,
    ragSettings,
    onUnauthorizedOrMissingKey: checkAuth,
  });

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (authStatus?.api_key_verified) {
      fetchDocuments();
      fetchStatusAndSettings();
      chat.refreshConversations();
    }
  }, [authStatus?.api_key_verified, fetchDocuments, fetchStatusAndSettings, chat.refreshConversations]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleApiKeyVerified = (verifiedPayload) => {
    setAuthStatus({
      api_key_configured: true,
      api_key_verified: true,
      masked_key: verifiedPayload.masked_key,
      gemini_model: verifiedPayload.gemini_model,
      embedding_model: verifiedPayload.embedding_model,
      message: verifiedPayload.message,
    });
    setActivePage("home");
  };

  const handleDisconnectApiKey = async () => {
    try {
      await clearApiKey();
    } catch {
      // ignore error and lock locally
    }
    setAuthStatus({
      api_key_configured: false,
      api_key_verified: false,
      message: "Enter your Google Gemini API key to continue.",
    });
  };

  if (!authChecked) {
    return (
      <div className="ambient-backdrop flex h-screen w-screen flex-col items-center justify-center bg-canvas text-muted gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-accent" />
        <p className="text-sm font-medium">Checking Infax AI connection...</p>
      </div>
    );
  }

  if (!authStatus?.api_key_verified) {
    return (
      <ApiKeyGate
        initialStatus={authStatus}
        onVerified={handleApiKeyVerified}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const handleToggleDocSelect = (docId) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleDeleteDocument = async (doc) => {
    if (!doc?.id) return;
    setDeletingDocId(doc.id);
    setAppBannerError(null);
    try {
      await deleteDocument(doc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setSelectedDocIds((prev) => prev.filter((id) => id !== doc.id));
      fetchStatusAndSettings();
    } catch (err) {
      setAppBannerError(extractErrorMessage(err, "Failed to delete document."));
    } finally {
      setDeletingDocId(null);
    }
  };

  const handleUploaded = () => {
    fetchDocuments();
    fetchStatusAndSettings();
  };

  const handleSelectConversation = async (convId) => {
    const conv = await chat.loadConversation(convId);
    if (conv && Array.isArray(conv.document_ids)) {
      const existingIds = new Set(documents.map((d) => d.id));
      setSelectedDocIds(conv.document_ids.filter((id) => existingIds.has(id)));
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-ink">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        documents={documents}
        selectedDocIds={selectedDocIds}
        onToggleDocSelect={handleToggleDocSelect}
        onClearDocSelection={() => setSelectedDocIds([])}
        onDeleteDocument={handleDeleteDocument}
        deletingDocId={deletingDocId}
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenToolsForDoc={(docId) =>
          setToolsModalState({ isOpen: true, mode: "summary", documentId: docId })
        }
        conversations={chat.conversations}
        activeConversationId={chat.activeConversationId}
        onNewChat={chat.startNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={chat.removeConversation}
        onExportConversation={chat.downloadConversationExport}
        activePage={activePage}
        onNavigate={setActivePage}
        health={health}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex flex-1 flex-col min-w-0 h-full">
        {appBannerError && (
          <div className="flex items-center justify-between bg-rose-500/10 border-b border-rose-500/35 px-4 py-2 text-xs text-rose-400">
            <span>{appBannerError}</span>
            <button
              type="button"
              onClick={() => setAppBannerError(null)}
              className="underline ml-3"
            >
              Dismiss
            </button>
          </div>
        )}

        {activePage === "settings" ? (
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center text-sm text-muted">
                Loading settings...
              </div>
            }
          >
            <Settings
              onBack={() => setActivePage("home")}
              onSettingsUpdated={(updated) => setRagSettings(updated)}
              maskedKey={authStatus?.masked_key}
              onDisconnectKey={handleDisconnectApiKey}
            />
          </Suspense>
        ) : (
          <Home
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            activeTitle={chat.activeTitle}
            activeConversationId={chat.activeConversationId}
            messages={chat.messages}
            isStreaming={chat.isStreaming}
            isLoadingHistory={chat.isLoadingHistory}
            chatError={chat.chatError}
            documents={documents}
            selectedDocIds={selectedDocIds}
            onSendMessage={(q) => chat.sendMessage(q)}
            onStopStreaming={chat.stopStreaming}
            onRegenerate={chat.regenerateLastResponse}
            onOpenUpload={() => setIsUploadOpen(true)}
            onOpenTools={(mode) =>
              setToolsModalState({
                isOpen: true,
                mode: mode || "summary",
                documentId: selectedDocIds[0] || null,
              })
            }
            onExportChat={chat.downloadConversationExport}
            health={health}
            onOpenSettings={() => setActivePage("settings")}
          />
        )}
      </main>

      <Suspense fallback={null}>
        {isUploadOpen && (
          <DocumentUpload
            isOpen={isUploadOpen}
            onClose={() => setIsUploadOpen(false)}
            onUploaded={handleUploaded}
            maxFileSizeMb={ragSettings?.max_file_size_mb || 20}
          />
        )}

        {toolsModalState.isOpen && (
          <DocumentToolsModal
            isOpen={toolsModalState.isOpen}
            onClose={() => setToolsModalState((prev) => ({ ...prev, isOpen: false }))}
            documents={documents}
            initialMode={toolsModalState.mode}
            initialDocumentId={toolsModalState.documentId}
          />
        )}
      </Suspense>
    </div>
  );
}
