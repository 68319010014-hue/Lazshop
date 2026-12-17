import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { withTimeout } from '../utils/asyncUtils';

const ORDERS_COLLECTION = 'orders';

export const ORDER_STATUS_FLOW = [
  'กำลังเตรียมจัดส่ง',
  'จัดส่งแล้ว',
  'จัดส่งสำเร็จ',
];

/**
 * Create a new order in Cloud Firestore.
 * @param {Object} orderData
 * @returns {Promise<string>} Created order ID.
 */
export async function createOrder(orderData) {
  const ordersRef = collection(db, ORDERS_COLLECTION);
  const normalizedItems = Array.isArray(orderData.items)
    ? orderData.items.map((item) => ({
        ...item,
        sellerId: item.sellerId || orderData.sellerId || 'official_store',
      }))
    : [];

  const docRef = await addDoc(ordersRef, {
    ...orderData,
    items: normalizedItems,
    status: orderData.status || ORDER_STATUS_FLOW[0],
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Fetch order history for a specific user.
 * @param {string} userId
 * @returns {Promise<Array>}
 */
export async function fetchUserOrders(userId) {
  try {
    const ordersRef = collection(db, ORDERS_COLLECTION);
    const snapshot = await withTimeout(getDocs(ordersRef), 5000);
    return snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .filter((order) => order.userId === userId)
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    console.error('fetchUserOrders error:', error);
    throw error;
  }
}

/**
 * Subscribe in real time to orders containing at least one item owned by `sellerId`.
 * @param {string} sellerId
 * @param {(orders: Array) => void} onUpdate
 * @param {(error: Error) => void} [onError]
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeSellerOrders(sellerId, onUpdate, onError) {
  const ordersRef = collection(db, ORDERS_COLLECTION);
  return onSnapshot(
    ordersRef,
    (snapshot) => {
      const sellerOrders = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .filter((order) => {
          const items = Array.isArray(order.items) ? order.items : [];
          return (
            order.sellerId === sellerId ||
            items.some((prod) => prod.sellerId === sellerId)
          );
        })
        .sort((a, b) => {
          const tA = a.createdAt?.seconds || 0;
          const tB = b.createdAt?.seconds || 0;
          return tB - tA;
        });

      onUpdate(sellerOrders);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Update the shipping status of an order in Cloud Firestore.
 * @param {string} orderId
 * @param {string} status
 */
export async function updateOrderStatus(orderId, status) {
  const orderRef = doc(db, ORDERS_COLLECTION, orderId);
  await updateDoc(orderRef, {
    status,
    updatedAt: serverTimestamp(),
  });
}
