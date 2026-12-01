import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";

function conversationsRef(userId) {
  return collection(db, "users", userId, "conversations");
}

function messagesRef(userId, conversationId) {
  return collection(
    db,
    "users",
    userId,
    "conversations",
    conversationId,
    "messages"
  );
}

export function subscribeToConversations(userId, onData, onError) {
  const q = query(conversationsRef(userId), orderBy("updatedAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(items);
    },
    onError
  );
}

export async function createConversation(userId, title = "New Conversation") {
  const docRef = await addDoc(conversationsRef(userId), {
    title,
    lastMessagePreview: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export function subscribeToMessages(userId, conversationId, onData, onError) {
  const q = query(
    messagesRef(userId, conversationId),
    orderBy("timestamp", "asc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(items);
    },
    onError
  );
}

export async function addChatMessage(
  userId,
  conversationId,
  { text, from, isSafetyGuidance = false, autoTitle = null }
) {
  await addDoc(messagesRef(userId, conversationId), {
    text,
    from,
    isSafetyGuidance,
    timestamp: serverTimestamp(),
  });

  const convDoc = doc(db, "users", userId, "conversations", conversationId);
  const updatePayload = {
    lastMessagePreview: text.slice(0, 80),
    updatedAt: serverTimestamp(),
  };

  if (autoTitle) {
    updatePayload.title = autoTitle.slice(0, 48);
  }

  await updateDoc(convDoc, updatePayload);
}

export async function deleteConversation(userId, conversationId) {
  const msgsSnap = await getDocs(messagesRef(userId, conversationId));
  const batch = writeBatch(db);
  msgsSnap.docs.forEach((msgDoc) => {
    batch.delete(msgDoc.ref);
  });
  await batch.commit();

  await deleteDoc(doc(db, "users", userId, "conversations", conversationId));
}
