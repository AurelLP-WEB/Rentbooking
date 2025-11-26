import { useEffect, useState } from "react";

import { useAuthSession } from "../hooks/useAuthSession";


import { db } from "../firebase";
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";

const useNotifications = () => {
  const { user } = useAuthSession();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user || !user.uid) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    let fallbackUnsubscribe = null;

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setNotifications(data);
        setUnreadCount(data.filter((n) => !n.read).length);
        setLoading(false);
        setError(null);
      },
      (error) => {
        console.error("Error fetching notifications:", error);

        if (error.code === "failed-precondition") {
          console.warn("Index missing for notifications, using fallback query");
          const fallbackQuery = query(
            collection(db, "notifications"),
            where("userId", "==", user.uid)
          );

          fallbackUnsubscribe = onSnapshot(
            fallbackQuery,
            (snapshot) => {
              const data = snapshot.docs
                .map((doc) => ({
                  id: doc.id,
                  ...doc.data(),
                }))
                .sort((a, b) => {
                  const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt) || new Date(0);
                  const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt) || new Date(0);
                  return dateB - dateA;
                });

              setNotifications(data);
              setUnreadCount(data.filter((n) => !n.read).length);
              setLoading(false);
              setError("Index lipsă – contactează suportul.");
            },
            (fallbackError) => {
              console.error("Fallback query also failed:", fallbackError);
              setLoading(false);
              setError("Eroare la notificări. Contactează suport.");
            }
          );
        } else if (error.code === "permission-denied") {
          console.warn("Permission denied for notifications");
          setLoading(false);
          setError("Nu ai permisiuni pentru a accesa notificările");
        } else {
          setLoading(false);
          setError("A apărut o eroare la încărcarea notificărilor");
        }
      }
    );

    // 🔧 Cleanup corect, fără erori ESLint
    // eslint-disable-next-line consistent-return
    return () => {
      unsubscribe();
      if (fallbackUnsubscribe) {
        fallbackUnsubscribe();
      }
    };
  }, [user]);

  const markAsRead = async (notificationId) => {
    if (!user?.uid) return;

    try {
      await updateDoc(doc(db, "notifications", notificationId), {
        read: true,
        readAt: new Date(),
      });
    } catch (error) {
      console.error("Eroare la marcarea notificării ca citită:", error);
      throw error;
    }
  };

  return {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
  };
};

export default useNotifications;
