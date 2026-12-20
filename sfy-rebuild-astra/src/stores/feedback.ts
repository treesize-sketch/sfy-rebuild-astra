import { addDoc, collection, type Firestore } from "firebase/firestore";

type Feedback = { uid: string; email: string | null; name: string | null; path: string; text: string; userAgent: string | null };
export async function submitFeedback(db: Firestore, input: Feedback, now = new Date()) {
  const text = input.text.trim();
  if (!text || !input.uid || input.uid.includes("/")) throw Error("Invalid feedback");
  const { uid, email, name, path, userAgent } = input;
  return addDoc(collection(db,"feedback"), { uid, email, name, path, userAgent, text,
    status: "open", createdAt: now.toISOString() });
}
