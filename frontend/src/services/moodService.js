import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { getLocalDateKey } from "../utils/moodUtils";

function moodsRef(userId) {
  return collection(db, "users", userId, "moods");
}

export function subscribeToMoods(userId, onData, onError) {
  const q = query(moodsRef(userId), orderBy("dateKey", "desc"), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const entries = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(entries);
    },
    onError
  );
}

/**
 * Records or updates today's mood check-in using YYYY-MM-DD as the Firestore
 * document ID so multiple check-ins on the same calendar day overwrite that
 * day's entry instead of creating duplicate streak records.
 */
export async function recordDailyMood(
  userId,
  moodOption,
  note = "",
  dateKey = getLocalDateKey()
) {
  const moodDoc = doc(db, "users", userId, "moods", dateKey);
  await setDoc(
    moodDoc,
    {
      dateKey,
      moodId: moodOption.id,
      label: moodOption.label,
      emoji: moodOption.emoji,
      score: moodOption.score,
      note: note.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  return dateKey;
}
