import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';

const PRODUCTS_COLLECTION = 'products';
const DELETED_COLLECTION = 'deleted_products';

export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Fashion',
  'Home & Living',
  'Gadgets',
];

export const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80';

const permanentlyDeletedIds = new Set();

function toCleanString(value) {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && typeof value.uri === 'string') {
    return value.uri.trim();
  }
  return '';
}

function raceWithTimeout(promise, ms = 6000) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('FIRESTORE_TIMEOUT')), ms)
    ),
  ]);
}

// ตรวจสอบและควบคุมขนาดรูปไม่ให้เกินขีดจำกัด 1MB ของ Firestore เพื่อไม่ให้บันทึกตกหล่น
function sanitizeImagesForFirestore(mainImg, galleryList) {
  const MAX_TOTAL_CHARS = 750000;
  let totalChars = 0;
  const safeList = [];

  const rawList = [mainImg, ...(Array.isArray(galleryList) ? galleryList : [])]
    .map(toCleanString)
    .filter(Boolean);

  const candidates = rawList.filter(
    (url, index, arr) => arr.indexOf(url) === index
  );

  for (const img of candidates) {
    // ข้าม path ชั่วคราวในเครื่องที่เครื่องอื่นเปิดดูไม่ได้ หากมีรูป base64/https อื่นอยู่
    if (img.startsWith('file://') && candidates.length > 1) {
      continue;
    }
    if (typeof img === 'string' && totalChars + img.length <= MAX_TOTAL_CHARS) {
      safeList.push(img);
      totalChars += img.length;
    }
  }

  if (safeList.length === 0) {
    safeList.push(DEFAULT_PRODUCT_IMAGE);
  }

  return {
    imageUrl: safeList[0],
    images: safeList,
  };
}

export function normalizeProductImages(product) {
  if (!product || typeof product !== 'object') return product;
  const primary = toCleanString(product.imageUrl) || DEFAULT_PRODUCT_IMAGE;
  const existingImages = Array.isArray(product.images)
    ? product.images.map(toCleanString).filter(Boolean)
    : [];

  const merged = [primary, ...existingImages].filter(
    (url, index, arr) => Boolean(url) && arr.indexOf(url) === index
  );

  return {
    ...product,
    imageUrl: merged[0] || DEFAULT_PRODUCT_IMAGE,
    images: merged.length > 0 ? merged : [DEFAULT_PRODUCT_IMAGE],
  };
}

export async function seedInitialProductsIfEmpty() {
  return true;
}

function filterActiveProducts(docs = []) {
  return docs
    .filter(
      (item) =>
        item?.id &&
        !item.isDeleted &&
        !permanentlyDeletedIds.has(item.id)
    )
    .map((item) => normalizeProductImages(item))
    .sort(
      (a, b) =>
        (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
    );
}

export async function fetchProducts() {
  try {
    const delSnap = await raceWithTimeout(
      getDocs(collection(db, DELETED_COLLECTION)),
      4000
    ).catch(() => null);
    if (delSnap) {
      delSnap.docs.forEach((d) => permanentlyDeletedIds.add(d.id));
    }

    const snapshot = await raceWithTimeout(
      getDocs(collection(db, PRODUCTS_COLLECTION)),
      6000
    );
    const docs = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    return filterActiveProducts(docs);
  } catch {
    return [];
  }
}

export function subscribeAllProductsRealTime(onUpdate, onError) {
  const productsRef = collection(db, PRODUCTS_COLLECTION);
  const deletedRef = collection(db, DELETED_COLLECTION);

  let latestProductDocs = [];

  const unsubDeleted = onSnapshot(
    deletedRef,
    (delSnap) => {
      delSnap.docs.forEach((d) => permanentlyDeletedIds.add(d.id));
      if (typeof onUpdate === 'function') {
        onUpdate(filterActiveProducts(latestProductDocs));
      }
    },
    () => { }
  );

  const unsubProducts = onSnapshot(
    productsRef,
    (snapshot) => {
      latestProductDocs = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));
      if (typeof onUpdate === 'function') {
        onUpdate(filterActiveProducts(latestProductDocs));
      }
    },
    (error) => {
      if (typeof onError === 'function') onError(error);
    }
  );

  return () => {
    if (typeof unsubDeleted === 'function') unsubDeleted();
    if (typeof unsubProducts === 'function') unsubProducts();
  };
}

export async function fetchProductsByCategory(category) {
  const allProducts = await fetchProducts();
  return allProducts.filter((item) => item.category === category);
}

export async function fetchProductById(productId) {
  if (!productId || permanentlyDeletedIds.has(productId)) return null;
  try {
    const docRef = doc(db, PRODUCTS_COLLECTION, productId);
    const snapshot = await raceWithTimeout(getDoc(docRef), 4000);
    if (!snapshot.exists() || snapshot.data()?.isDeleted) {
      return null;
    }
    return normalizeProductImages({ id: snapshot.id, ...snapshot.data() });
  } catch {
    return null;
  }
}

export function subscribeSellerProducts(sellerId, onUpdate, onError) {
  const productsRef = collection(db, PRODUCTS_COLLECTION);
  const q = query(productsRef, where('sellerId', '==', sellerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .filter(
          (item) =>
            !item.isDeleted && !permanentlyDeletedIds.has(item.id)
        )
        .map((item) => normalizeProductImages(item));

      if (typeof onUpdate === 'function') {
        onUpdate(list);
      }
    },
    (error) => {
      if (typeof onError === 'function') onError(error);
    }
  );
}

// รองรับทั้ง createSellerProduct(sellerId, data) และ createSellerProduct(data)
export async function createSellerProduct(sellerIdOrData, maybeData) {
  const isObjectFirst =
    sellerIdOrData && typeof sellerIdOrData === 'object';
  const data = isObjectFirst ? sellerIdOrData : maybeData || {};
  const resolvedSellerId = isObjectFirst
    ? data.sellerId || 'seller_user'
    : sellerIdOrData || data.sellerId || 'seller_user';

  const productsRef = collection(db, PRODUCTS_COLLECTION);
  const newDocRef = doc(productsRef);
  const cleanImageUrl =
    toCleanString(data.imageUrl || data.image) || DEFAULT_PRODUCT_IMAGE;
  const rawGallery = Array.isArray(data.images)
    ? data.images.map(toCleanString).filter(Boolean)
    : [];

  const safeImages = sanitizeImagesForFirestore(cleanImageUrl, rawGallery);

  const productPayload = {
    id: newDocRef.id,
    sellerId: resolvedSellerId,
    sellerName: toCleanString(data.sellerName) || 'ร้านค้า LazShop',
    name: toCleanString(data.name) || 'สินค้าใหม่',
    description:
      toCleanString(data.description) || 'สินค้าคุณภาพจากร้านค้า LazShop',
    price: Number(data.price || 0),
    stock: Math.max(1, Number(data.stock || 1)),
    category: data.category || 'Electronics',
    rating: 5.0,
    reviewCount: 0,
    sold: 0,
    isDeleted: false,
    imageUrl: safeImages.imageUrl,
    images: safeImages.images,
    createdAt: serverTimestamp(),
  };

  await setDoc(newDocRef, productPayload);
  return newDocRef.id;
}

export async function updateSellerProduct(productId, updates) {
  const docRef = doc(db, PRODUCTS_COLLECTION, productId);
  const payload = { updatedAt: serverTimestamp() };

  if (updates.name !== undefined) payload.name = toCleanString(updates.name);
  if (updates.description !== undefined)
    payload.description = toCleanString(updates.description);
  if (updates.price !== undefined) payload.price = Number(updates.price);
  if (updates.stock !== undefined) payload.stock = Number(updates.stock);
  if (updates.category !== undefined) payload.category = updates.category;

  if (updates.imageUrl !== undefined || updates.images !== undefined) {
    const cleanMain =
      toCleanString(updates.imageUrl) || DEFAULT_PRODUCT_IMAGE;
    const rawGallery = Array.isArray(updates.images)
      ? updates.images.map(toCleanString).filter(Boolean)
      : [];
    const safeImages = sanitizeImagesForFirestore(cleanMain, rawGallery);
    payload.imageUrl = safeImages.imageUrl;
    payload.images = safeImages.images;
  }

  await updateDoc(docRef, payload);
}

export async function adminDeleteProductPermanent(productId) {
  if (!productId) return;
  permanentlyDeletedIds.add(productId);

  await setDoc(doc(db, DELETED_COLLECTION, productId), {
    productId,
    deletedBy: 'admin',
    deletedAt: serverTimestamp(),
  }).catch(() => { });

  const docRef = doc(db, PRODUCTS_COLLECTION, productId);
  try {
    await deleteDoc(docRef);
  } catch {
    await updateDoc(docRef, {
      isDeleted: true,
      stock: 0,
      deletedAt: serverTimestamp(),
    }).catch(() => { });
  }
}

export const deleteSellerProduct = adminDeleteProductPermanent;
export const deleteProduct = adminDeleteProductPermanent;
export const adminDeleteProduct = adminDeleteProductPermanent;
export const fetchAllProducts = fetchProducts;