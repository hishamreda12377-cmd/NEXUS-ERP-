import { useEffect, useRef } from 'react';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { doc, setDoc } from "firebase/firestore";
import { useNotifications } from './NotificationProvider';

export const useCloudSync = (user: any, data: any, isLoading: boolean = false, isOnline: boolean = true) => {
  const { addNotification } = useNotifications();
  const hasShownError = useRef(false);
  const hasShownOffline = useRef(false);

  useEffect(() => {
    if (isLoading) return;

    // Always save to local storage for extra safety - this is silent and fast
    localStorage.setItem('nexus_backup', JSON.stringify(data));

    if (user) {
      const syncDataToCloud = async () => {
        const path = `backups/${user.uid}`;
        try {
          if (Object.keys(data).length === 0) return;
          
          const userRef = doc(db, "backups", user.uid);
          
          await setDoc(userRef, {
            ...data,
            lastSync: new Date().toISOString(),
            status: isOnline ? 'online' : 'offline_pending'
          }, { merge: true });

          if (isOnline) {
            // console.log("☁️ تم المزامنة مع السحابة");
            hasShownOffline.current = false;
          } else if (!hasShownOffline.current) {
            addNotification("وضع الأوفلاين", "أنت تعمل بدون إنترنت، سيتم مزامنة التعديلات سحابياً تلقائياً فور عودة الاتصال.", "warning");
            hasShownOffline.current = true;
          }
          
          hasShownError.current = false;
        } catch (e) {
          if (!hasShownError.current && isOnline) {
            addNotification("فشل المزامنة", "تعذر رفع البيانات للسحابة، تأكد من صلاحياتك.", "error");
            hasShownError.current = true;
          }
          handleFirestoreError(e, OperationType.WRITE, path);
        }
      };

      const timer = setTimeout(syncDataToCloud, 2000);
      return () => clearTimeout(timer);
    }
  }, [data, user, addNotification, isLoading, isOnline]);
};
