import React, { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import AuthScreen from "./components/AuthScreen";
import Sidebar from "./components/Sidebar";
import ChatArea from "./components/ChatArea";
import MoodDashboard from "./components/MoodDashboard";
import CrisisModal from "./components/CrisisModal";
import {
  addChatMessage,
  createConversation,
  deleteConversation,
  subscribeToConversations,
  subscribeToMessages,
} from "./services/chatService";
import { recordDailyMood, subscribeToMoods } from "./services/moodService";
import { sendMessageToMentor } from "./services/apiService";
import { calculateMoodStreak, getLocalDateKey } from "./utils/moodUtils";
import { detectCrisisRisk } from "./utils/crisisDetection";

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [activeView, setActiveView] = useState("chat");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);

  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [chatError, setChatError] = useState("");

  const [moodEntries, setMoodEntries] = useState([]);
  const [loadingMoods, setLoadingMoods] = useState(false);
  const [moodError, setMoodError] = useState("");

  const [showCrisisModal, setShowCrisisModal] = useState(false);
  const [crisisBannerVisible, setCrisisBannerVisible] = useState(false);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      if (!firebaseUser) {
        setConversations([]);
        setActiveConversationId(null);
        setMessages([]);
        setMoodEntries([]);
        setChatError("");
        setMoodError("");
        setCrisisBannerVisible(false);
      }
    });
    return unsub;
  }, []);

  // Subscribe to authenticated user's conversations and mood entries
  useEffect(() => {
    if (!user) return undefined;

    setLoadingMoods(true);
    const unsubConvs = subscribeToConversations(
      user.uid,
      (items) => {
        setConversations(items);
        setActiveConversationId((prevId) => {
          if (prevId && items.some((c) => c.id === prevId)) {
            return prevId;
          }
          return items[0]?.id || null;
        });
      },
      (err) => {
        console.error("Conversations listener error:", err.code || err.message);
        setChatError(
          "Could not load your conversations. Check Firestore permissions or connection."
        );
      }
    );

    const unsubMoods = subscribeToMoods(
      user.uid,
      (entries) => {
        setMoodEntries(entries);
        setLoadingMoods(false);
      },
      (err) => {
        console.error("Moods listener error:", err.code || err.message);
        setLoadingMoods(false);
        setMoodError(
          "Could not load mood history. Check Firestore permissions or connection."
        );
      }
    );

    return () => {
      unsubConvs();
      unsubMoods();
    };
  }, [user]);

  // Subscribe to messages for the currently selected conversation
  useEffect(() => {
    if (!user || !activeConversationId) {
      setMessages([]);
      setLoadingMessages(false);
      return undefined;
    }

    setLoadingMessages(true);
    const unsub = subscribeToMessages(
      user.uid,
      activeConversationId,
      (items) => {
        setMessages(items);
        setLoadingMessages(false);
      },
      (err) => {
        console.error("Messages listener error:", err.code || err.message);
        setLoadingMessages(false);
        setChatError("Unable to load messages for this conversation.");
      }
    );

    return unsub;
  }, [user, activeConversationId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  const todayMood = useMemo(() => {
    const todayKey = getLocalDateKey();
    return moodEntries.find((entry) => entry.dateKey === todayKey) || null;
  }, [moodEntries]);

  const { currentStreak } = useMemo(
    () => calculateMoodStreak(moodEntries),
    [moodEntries]
  );

  const handleNewConversation = async () => {
    if (!user) return;
    setChatError("");
    setCrisisBannerVisible(false);
    try {
      const newId = await createConversation(user.uid, "New Conversation");
      setActiveConversationId(newId);
      setActiveView("chat");
    } catch (err) {
      console.error("Create conversation error:", err.code || err.message);
      setChatError("Failed to create a new conversation.");
    }
  };

  const handleDeleteConversation = async (conversationId) => {
    if (!user) return;
    setChatError("");
    try {
      await deleteConversation(user.uid, conversationId);
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
      }
    } catch (err) {
      console.error("Delete conversation error:", err.code || err.message);
      setChatError("Failed to delete conversation.");
    }
  };

  const handleSendMessage = async (text) => {
    if (!user || !text.trim()) return;
    setChatError("");

    const priorMessages = [...messages];
    if (detectCrisisRisk(text)) {
      setCrisisBannerVisible(true);
    }

    let targetConversationId = activeConversationId;
    const isBrandNewConversation = !targetConversationId;

    try {
      if (!targetConversationId) {
        targetConversationId = await createConversation(
          user.uid,
          text.slice(0, 48)
        );
        setActiveConversationId(targetConversationId);
      }

      const shouldAutoTitle =
        isBrandNewConversation ||
        (priorMessages.length === 0 &&
          (!activeConversation?.title ||
            activeConversation.title === "New Conversation"));

      await addChatMessage(user.uid, targetConversationId, {
        text,
        from: "You",
        autoTitle: shouldAutoTitle ? text : null,
      });

      setIsAiTyping(true);
      const aiResponse = await sendMessageToMentor({
        message: text,
        historyMessages: priorMessages,
      });

      if (aiResponse.crisisDetected) {
        setCrisisBannerVisible(true);
      }

      await addChatMessage(user.uid, targetConversationId, {
        text: aiResponse.reply,
        from: "HereForYou AI",
        isSafetyGuidance: aiResponse.crisisDetected,
      });
    } catch (err) {
      console.error("Send message error:", err.message);
      setChatError(
        err.message || "Could not reach the AI mentor. Is the backend running?"
      );
    } finally {
      setIsAiTyping(false);
    }
  };

  const handleSaveMood = async (moodOption, note) => {
    if (!user) return;
    setMoodError("");
    try {
      await recordDailyMood(user.uid, moodOption, note);
    } catch (err) {
      console.error("Mood save error:", err.code || err.message);
      setMoodError("Could not save your mood check-in. Please try again.");
      throw err;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (authLoading) {
    return (
      <div className="loading-screen" role="status" aria-live="polite">
        <div className="loading-card">
          <div className="avatar-badge" aria-hidden="true">
            🙂
          </div>
          <p>Loading HereForYou...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen onOpenCrisis={() => setShowCrisisModal(true)} />
        <CrisisModal
          isOpen={showCrisisModal}
          onClose={() => setShowCrisisModal(false)}
        />
      </>
    );
  }

  return (
    <div className="app-shell">
      <div className="app-frame">
        <Sidebar
          user={user}
          activeView={activeView}
          onSelectView={setActiveView}
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={setActiveConversationId}
          onNewConversation={handleNewConversation}
          onDeleteConversation={handleDeleteConversation}
          currentStreak={currentStreak}
          onOpenCrisis={() => setShowCrisisModal(true)}
          onSignOut={handleSignOut}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        <main className="main-panel">
          {activeView === "mood" ? (
            <div className="mood-view-wrapper">
              <header className="mood-topbar">
                <button
                  type="button"
                  className="mobile-menu-btn"
                  onClick={() => setIsMobileSidebarOpen(true)}
                  aria-label="Open navigation menu"
                >
                  ☰
                </button>
                <span className="mood-topbar-title">Mood &amp; Wellness</span>
                <button
                  type="button"
                  className="crisis-header-btn"
                  onClick={() => setShowCrisisModal(true)}
                >
                  🚨 Crisis Help
                </button>
              </header>
              <MoodDashboard
                moodEntries={moodEntries}
                loading={loadingMoods}
                error={moodError}
                onSaveMood={handleSaveMood}
              />
            </div>
          ) : (
            <ChatArea
              conversationTitle={activeConversation?.title}
              messages={messages}
              loadingMessages={loadingMessages}
              isAiTyping={isAiTyping}
              error={chatError}
              onClearError={() => setChatError("")}
              crisisBannerVisible={crisisBannerVisible}
              onDismissCrisisBanner={() => setCrisisBannerVisible(false)}
              onOpenCrisis={() => setShowCrisisModal(true)}
              todayMood={todayMood}
              onSendMessage={handleSendMessage}
              onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            />
          )}
        </main>
      </div>

      <CrisisModal
        isOpen={showCrisisModal}
        onClose={() => setShowCrisisModal(false)}
      />
    </div>
  );
}
