import React from "react";

export default function Sidebar({
  user,
  activeView,
  onSelectView,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  currentStreak,
  onOpenCrisis,
  onSignOut,
  isMobileOpen,
  onCloseMobile,
}) {
  const displayName = user?.displayName || user?.email || "Account";

  return (
    <>
      {isMobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`sidebar ${isMobileOpen ? "sidebar-open" : ""}`}
        aria-label="Conversations and navigation"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <div className="avatar-badge small" aria-hidden="true">
              🙂
            </div>
            <div>
              <div className="brand-name">HereForYou</div>
              <div className="brand-user" title={displayName}>
                {displayName}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary views">
          <button
            type="button"
            className={`nav-btn ${activeView === "chat" ? "active" : ""}`}
            onClick={() => {
              onSelectView("chat");
              onCloseMobile();
            }}
          >
            💬 Chat Companion
          </button>
          <button
            type="button"
            className={`nav-btn ${activeView === "mood" ? "active" : ""}`}
            onClick={() => {
              onSelectView("mood");
              onCloseMobile();
            }}
          >
            <span>📊 Mood Tracker</span>
            <span className="nav-pill">🔥 {currentStreak}d</span>
          </button>
        </nav>

        <div className="conversations-header">
          <span>Conversations</span>
          <button
            type="button"
            className="new-chat-btn"
            onClick={() => {
              onNewConversation();
              onCloseMobile();
            }}
          >
            + New Chat
          </button>
        </div>

        <div className="conversation-list" role="list">
          {conversations.length === 0 ? (
            <div className="empty-sidebar-note">
              Start your first conversation using &ldquo;+ New Chat&rdquo; or by
              sending a message.
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive =
                activeView === "chat" && conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  role="listitem"
                  className={`conversation-item ${isActive ? "active" : ""}`}
                >
                  <button
                    type="button"
                    className="conversation-select-btn"
                    onClick={() => {
                      onSelectView("chat");
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }}
                  >
                    <div className="conversation-title">
                      {conv.title || "New Conversation"}
                    </div>
                    {conv.lastMessagePreview && (
                      <div className="conversation-preview">
                        {conv.lastMessagePreview}
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    className="conversation-delete-btn"
                    aria-label={`Delete conversation ${conv.title || "New Conversation"}`}
                    title="Delete conversation"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                  >
                    🗑️
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="crisis-sidebar-btn"
            onClick={onOpenCrisis}
          >
            🚨 Need Help Now?
          </button>
          <button
            type="button"
            className="signout-btn"
            onClick={onSignOut}
          >
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
