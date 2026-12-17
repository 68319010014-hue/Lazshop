import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { normalizeProductImages } from './productService';

/**
 * Subscribe in real time to all users in the `users` collection.
 * @param {(users: Array) => void} onUpdate
 * @param {(error: Error) => void} [onError]
 * @returns {() => void}
 */
export function subscribeAllUsers(onUpdate, onError) {
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const list = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Subscribe in real time to all products across the platform.
 * @param {(products: Array) => void} onUpdate
 * @param {(error: Error) => void} [onError]
 * @returns {() => void}
 */
export function subscribeAllProducts(onUpdate, onError) {
  return onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      const list = snapshot.docs.map((item) =>
        normalizeProductImages({
          id: item.id,
          ...item.data(),
        })
      );
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Subscribe in real time to all orders across the platform.
 * @param {(orders: Array) => void} onUpdate
 * @param {(error: Error) => void} [onError]
 * @returns {() => void}
 */
export function subscribeAllOrders(onUpdate, onError) {
  return onSnapshot(
    collection(db, 'orders'),
    (snapshot) => {
      const list = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Ban or unban a user account in Firestore.
 * @param {string} targetUid
 * @param {boolean} isBanned
 */
export async function setUserBanStatus(targetUid, isBanned) {
  const userRef = doc(db, 'users', targetUid);
  await updateDoc(userRef, {
    isBanned: Boolean(isBanned),
    updatedAt: serverTimestamp(),
  });
}
