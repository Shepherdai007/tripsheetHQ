import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";

export async function accountRequest(path, user, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await user.getIdToken()}`,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The request failed. Please try again.");
  return data;
}

export async function signupAccount(email, password, details) {
  let credential;
  try {
    credential = await createUserWithEmailAndPassword(auth, email, password);
  } catch (error) {
    if (error.code !== "auth/email-already-in-use") throw error;
    // A previous signup might have created the Auth account before the profile was saved.
    credential = await signInWithEmailAndPassword(auth, email, password);
  }
  return accountRequest("/api/signup", credential.user, details);
}

export async function notifyMessage(user, messageId) {
  try {
    await accountRequest("/api/send-notification", user, { messageId });
  } catch {
    console.error("The message was saved, but the push notification could not be sent.");
  }
}
