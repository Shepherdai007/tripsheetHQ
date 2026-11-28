"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { getToken } from "firebase/messaging";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db, getMessagingInstance } from "@/lib/firebase";

const VAPID_KEY = "BA7YmN8wqswX2G9RBU-61vluOJTZavDDpIpI2Dskzb1g4MKnDFbSfvO8x5m8E0I-ka23aoYcvi19p4gPaOHR4wE";

function storedToken(user) {
  try {
    return localStorage.getItem(`tripsheethq-notifications-${user.uid}`);
  } catch {
    return null;
  }
}

async function registerNotifications(user, messaging, previousToken) {
  const profile = doc(db, "users", user.uid);
  const snapshot = await getDoc(profile);
  if (auth.currentUser !== user || (previousToken && snapshot.data()?.fcmToken !== previousToken)) return false;

  // Firebase's default messaging scope is separate from the offline worker at /.
  const token = await getToken(messaging, { vapidKey: VAPID_KEY });
  if (!token) throw new Error("Firebase did not return a notification token");
  if (auth.currentUser !== user) return false;
  if (snapshot.data()?.fcmToken !== token) {
    await updateDoc(profile, { fcmToken: token, fcmTokenUpdatedAt: new Date().toISOString() });
  }
  try {
    localStorage.setItem(`tripsheethq-notifications-${user.uid}`, token);
  } catch { /* Storage can be disabled. */ }
  return true;
}

export default function NotificationPrompt() {
  const [target, setTarget] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setTarget(null);
      setStatus("");
      setBusy(false);
      if (!user || !("Notification" in window)) return;
      const messaging = await getMessagingInstance();
      if (!active || auth.currentUser !== user || !messaging) return;
      setTarget({ user, messaging });
      const previousToken = storedToken(user);
      if (Notification.permission !== "granted" || !previousToken) return;

      setBusy(true);
      try {
        const enabled = await registerNotifications(user, messaging, previousToken);
        if (enabled && active && auth.currentUser === user) setStatus("Notifications are on.");
      } catch (error) {
        console.error("Notification setup failed:", error);
      } finally {
        if (active && auth.currentUser === user) setBusy(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const enable = async () => {
    const { user, messaging } = target;
    setBusy(true);
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (auth.currentUser !== user) return;
      if (permission === "granted") {
        if (await registerNotifications(user, messaging)) setStatus("Notifications are on.");
      } else if (permission === "denied") {
        setStatus("Allow notifications for TripSheetHQ in your device or browser settings, then try again.");
      }
    } catch (error) {
      if (auth.currentUser === user) setStatus("Could not enable notifications. Try again when you have a connection.");
      console.error("Notification setup failed:", error);
    } finally {
      if (auth.currentUser === user) setBusy(false);
    }
  };

  if (!target) return null;
  return (
    <>
      {status !== "Notifications are on." && (
        <button type="button" onClick={enable} disabled={busy}>Enable notifications</button>
      )}
      <span role="status">{status}</span>
    </>
  );
}
