import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, AppState } from 'react-native';
import { auth, db } from '../config/firebase';
import * as productService from '../services/productService';

const ShopContext = createContext(null);

export const ADMIN_SECRET_CODE = 'ADMIN999';
const ADMIN_EMAILS = ['68319010014@cvc.ac.th', 'admin@shop.com'];
const ROLE_CACHE_KEY = '@lazshop_user_roles_v3';
const QR_CACHE_KEY = '@lazshop_seller_qr_v1';

let AsyncStorage = null;
try {
  const mod = require('@react-native-async-storage/async-storage');
  const candidate = mod?.default || mod;
  if (
    candidate &&
    typeof candidate.getItem === 'function' &&
    typeof candidate.setItem === 'function'
  ) {
    AsyncStorage = candidate;
  }
} catch {
  AsyncStorage = null;
}

const memoryRoleCache = {};
const memoryQrCache = {};

// ล็อกสิทธิ์ตามบัญชีอีเมลเป็นหลัก ป้องกันผู้ขายหรือผู้ซื้อหลุดเข้าหน้าแอดมิน 100%
function resolveStrictRole(email, loginMode, dbRole) {
  const cleanEmail = (email || '').trim().toLowerCase();

  if (cleanEmail.startsWith('seller')) return 'seller';
  if (cleanEmail.startsWith('buyer') || cleanEmail.startsWith('buyrer')) {
    return 'buyer';
  }
  if (ADMIN_EMAILS.includes(cleanEmail)) return 'admin';

  if (loginMode === 'admin') return 'admin';
  if (loginMode === 'seller') return 'seller';
  if (loginMode === 'buyer') return 'buyer';
  if (dbRole === 'admin' || dbRole === 'seller' || dbRole === 'buyer') {
    return dbRole;
  }
  return 'buyer';
}

async function saveCachedRole(uid, email, role) {
  if (!role) return;
  if (uid) memoryRoleCache[uid] = role;
  if (email) memoryRoleCache[email.trim().toLowerCase()] = role;

  if (AsyncStorage) {
    try {
      const raw = await AsyncStorage.getItem(ROLE_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      if (uid) parsed[uid] = role;
      if (email) parsed[email.trim().toLowerCase()] = role;
      await AsyncStorage.setItem(ROLE_CACHE_KEY, JSON.stringify(parsed));
    } catch {
      // ข้ามเงียบๆ
    }
  }
}

async function getCachedRole(uid, email) {
  const cleanEmail = email ? email.trim().toLowerCase() : '';
  if (uid && memoryRoleCache[uid]) return memoryRoleCache[uid];
  if (cleanEmail && memoryRoleCache[cleanEmail]) return memoryRoleCache[cleanEmail];

  if (AsyncStorage) {
    try {
      const raw = await AsyncStorage.getItem(ROLE_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.assign(memoryRoleCache, parsed);
        if (uid && parsed[uid]) return parsed[uid];
        if (cleanEmail && parsed[cleanEmail]) return parsed[cleanEmail];
      }
    } catch {
      // ข้ามเงียบๆ
    }
  }
  return null;
}

async function saveCachedQrToStorage(sellerId, qrUri) {
  if (!sellerId || !qrUri) return;
  memoryQrCache[sellerId] = qrUri;
  if (AsyncStorage) {
    try {
      const raw = await AsyncStorage.getItem(QR_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      parsed[sellerId] = qrUri;
      await AsyncStorage.setItem(QR_CACHE_KEY, JSON.stringify(parsed));
    } catch {
      // ข้ามเงียบๆ
    }
  }
}

async function getCachedQrFromStorage(sellerId) {
  if (!sellerId) return null;
  if (memoryQrCache[sellerId]) return memoryQrCache[sellerId];
  if (AsyncStorage) {
    try {
      const raw = await AsyncStorage.getItem(QR_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.assign(memoryQrCache, parsed);
        if (parsed[sellerId]) return parsed[sellerId];
      }
    } catch {
      // ข้ามเงียบๆ
    }
  }
  return null;
}

const FIREBASE_ERROR_MESSAGES = {
  'auth/invalid-email': 'รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
  'auth/user-disabled': 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ',
  'auth/user-not-found': 'ไม่พบบัญชีผู้ใช้นี้ในระบบ',
  'auth/wrong-password': 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
  'auth/invalid-credential': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
  'auth/email-already-in-use': 'อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่นหรือเข้าสู่ระบบ',
  'auth/weak-password': 'รหัสผ่านไม่ปลอดภัย กรุณาตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร',
  'auth/too-many-requests': 'ทำรายการหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่',
  'auth/network-request-failed': 'ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ กรุณาตรวจสอบเครือข่าย',
  'auth/operation-not-allowed': 'ระบบยังไม่เปิดใช้งานการเข้าสู่ระบบด้วยอีเมล/รหัสผ่าน',
};

export function getAuthErrorMessage(error) {
  const code = error?.code;
  if (code && FIREBASE_ERROR_MESSAGES[code]) {
    return FIREBASE_ERROR_MESSAGES[code];
  }
  return 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง';
}

function getDocFast(docRef, ms = 3000) {
  return Promise.race([
    getDoc(docRef),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('FIRESTORE_SLOW')), ms)
    ),
  ]);
}

function safeSeedProducts() {
  try {
    if (typeof productService?.seedInitialProductsIfEmpty === 'function') {
      return Promise.resolve(productService.seedInitialProductsIfEmpty()).catch(
        () => { }
      );
    }
  } catch {
    // ข้ามเงียบๆ
  }
  return Promise.resolve();
}

async function safeFetchProducts() {
  try {
    if (typeof productService?.fetchProducts === 'function') {
      return await productService.fetchProducts();
    }
  } catch {
    // ข้ามเงียบๆ
  }
  return [];
}

export function ShopProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState('buyer');
  const [authLoading, setAuthLoading] = useState(true);
  const [shopQrCode, setShopQrCode] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState('');
  const [cart, setCart] = useState([]);

  const isRegisteringRef = useRef(false);
  const pendingLoginModeRef = useRef(null);
  const banAlertShownRef = useRef(false);

  const updateUserPresence = useCallback(async (uid, isOnline) => {
    if (!uid) return;
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          isOnline: Boolean(isOnline),
          lastSeen: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // ข้ามเงียบๆ
    }
  }, []);

  const forceLogoutWithBanWarning = useCallback(
    async (reason) => {
      if (banAlertShownRef.current) return;
      banAlertShownRef.current = true;
      const currentUid = auth.currentUser?.uid;
      if (currentUid) {
        await updateUserPresence(currentUid, false);
      }
      pendingLoginModeRef.current = null;
      try {
        await signOut(auth);
      } catch {
        // ข้ามเงียบๆ
      }
      setUser(null);
      setUserRole('buyer');
      setShopQrCode(null);
      setCart([]);

      const detail = reason
        ? `เหตุผล: ${reason}\n\nกรุณาติดต่อผู้ดูแลระบบหากต้องการยื่นอุทธรณ์`
        : 'บัญชีของคุณถูกระงับการใช้งานโดยผู้ดูแลระบบ';

      Alert.alert('⚠️ บัญชีถูกระงับการใช้งาน', detail, [
        {
          text: 'รับทราบ',
          onPress: () => {
            banAlertShownRef.current = false;
          },
        },
      ]);
    },
    [updateUserPresence]
  );

  const syncUserProfileInBackground = useCallback(
    async (firebaseUser) => {
      if (!firebaseUser?.uid) return;
      setQrLoading(true);
      try {
        const cachedQr = await getCachedQrFromStorage(firebaseUser.uid);
        if (cachedQr) {
          setShopQrCode(cachedQr);
        }

        const userRef = doc(db, 'users', firebaseUser.uid);
        const snap = await getDocFast(userRef, 3000);
        const dbData = snap.exists() ? snap.data() : null;

        if (dbData?.isBanned) {
          await forceLogoutWithBanWarning(dbData?.banReason);
          return;
        }

        const finalRole = resolveStrictRole(
          firebaseUser.email,
          pendingLoginModeRef.current,
          dbData?.role
        );

        setUserRole(finalRole);
        await saveCachedRole(firebaseUser.uid, firebaseUser.email, finalRole);

        const defaultName =
          firebaseUser.displayName ||
          (finalRole === 'seller'
            ? 'ร้านค้า LazShop'
            : finalRole === 'admin'
              ? 'ผู้ดูแลระบบ'
              : firebaseUser.email?.split('@')[0] || 'สมาชิก LazShop');

        await setDoc(
          userRef,
          {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            fullName: dbData?.fullName || defaultName,
            displayName: dbData?.displayName || defaultName,
            role: finalRole,
            isBanned: Boolean(dbData?.isBanned),
            isOnline: true,
            lastSeen: serverTimestamp(),
            updatedAt: serverTimestamp(),
            ...(dbData?.createdAt ? {} : { createdAt: serverTimestamp() }),
          },
          { merge: true }
        ).catch(() => { });

        if (dbData?.qrCodeUrl) {
          setShopQrCode(dbData.qrCodeUrl);
          await saveCachedQrToStorage(firebaseUser.uid, dbData.qrCodeUrl);
        }
      } catch {
        // ใช้ข้อมูลจากแคชในเครื่องต่อไป
      } finally {
        setQrLoading(false);
      }
    },
    [forceLogoutWithBanWarning]
  );

  useEffect(() => {
    if (!user?.uid) return;
    updateUserPresence(user.uid, true);

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        updateUserPresence(user.uid, true);
      } else if (nextState === 'background' || nextState === 'inactive') {
        updateUserPresence(user.uid, false);
      }
    });

    return () => {
      if (subscription && typeof subscription.remove === 'function') {
        subscription.remove();
      }
    };
  }, [user?.uid, updateUserPresence]);

  useEffect(() => {
    if (!user?.uid) return;
    const userRef = doc(db, 'users', user.uid);
    const lastWarningRef = { current: '' };

    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();

        if (data?.isBanned) {
          forceLogoutWithBanWarning(data?.banReason);
          return;
        }

        const safeRole = resolveStrictRole(
          user.email,
          pendingLoginModeRef.current,
          data?.role
        );
        if (safeRole !== userRole) {
          setUserRole(safeRole);
          saveCachedRole(user.uid, user.email, safeRole);
        }

        if (
          data?.adminWarning &&
          data.adminWarning !== lastWarningRef.current
        ) {
          lastWarningRef.current = data.adminWarning;
          Alert.alert(
            '⚠️ ประกาศแจ้งเตือนจากผู้ดูแลระบบ',
            data.adminWarning,
            [
              {
                text: 'รับทราบ',
                onPress: () => {
                  updateDoc(userRef, { adminWarning: '' }).catch(() => { });
                },
              },
            ]
          );
        }
      },
      () => { }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, user?.email, userRole, forceLogoutWithBanWarning]);

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      setAuthLoading(false);
    }, 1500);

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser) => {
        try {
          clearTimeout(fallbackTimer);
          if (!currentUser) {
            setUser(null);
            setUserRole('buyer');
            setShopQrCode(null);
            setAuthLoading(false);
            return;
          }

          if (isRegisteringRef.current) {
            setAuthLoading(false);
            return;
          }

          const cached = await getCachedRole(
            currentUser.uid,
            currentUser.email
          );
          const initialRole = resolveStrictRole(
            currentUser.email,
            pendingLoginModeRef.current,
            cached
          );
          setUserRole(initialRole);

          const cachedQr = await getCachedQrFromStorage(currentUser.uid);
          setShopQrCode(cachedQr || null);

          setUser(currentUser);
          setAuthLoading(false);
          syncUserProfileInBackground(currentUser);
        } catch {
          setAuthLoading(false);
        }
      },
      () => {
        clearTimeout(fallbackTimer);
        setUser(null);
        setUserRole('buyer');
        setShopQrCode(null);
        setAuthLoading(false);
      }
    );

    return () => {
      clearTimeout(fallbackTimer);
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [syncUserProfileInBackground]);

  const saveSellerQrCode = async (qrUri) => {
    if (!user?.uid || !qrUri) return false;
    setShopQrCode(qrUri);
    await saveCachedQrToStorage(user.uid, qrUri);

    try {
      await Promise.race([
        setDoc(
          doc(db, 'users', user.uid),
          {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'ร้านค้า LazShop',
            role: userRole,
            qrCodeUrl: qrUri,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        new Promise((resolve) => setTimeout(resolve, 3500)),
      ]);
      return true;
    } catch {
      return true;
    }
  };

  const getSellerQrCode = useCallback(async (sellerId) => {
    if (!sellerId || sellerId === 'official_store') return null;

    const cached = await getCachedQrFromStorage(sellerId);
    if (cached) return cached;

    try {
      const snap = await getDocFast(doc(db, 'users', sellerId), 2500);
      if (snap.exists() && snap.data()?.qrCodeUrl) {
        const url = snap.data().qrCodeUrl;
        await saveCachedQrToStorage(sellerId, url);
        return url;
      }
    } catch {
      // ข้ามเงียบๆ
    }
    return null;
  }, []);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError('');
    try {
      await safeSeedProducts();
      const list = await safeFetchProducts();
      setProducts(list);
    } catch (error) {
      setProductsError(
        error?.message || 'ไม่สามารถโหลดข้อมูลสินค้าได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const deleteProduct = useCallback(
    async (productId) => {
      if (!productId) return { success: false };
      if (userRole !== 'admin') {
        return {
          success: false,
          message: 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถลบสินค้าถาวรได้',
        };
      }

      setProducts((prev) => prev.filter((item) => item.id !== productId));
      setCart((prev) => prev.filter((item) => item.id !== productId));

      try {
        if (typeof productService?.adminDeleteProductPermanent === 'function') {
          await productService.adminDeleteProductPermanent(productId, userRole);
        }
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: err?.message || 'ไม่สามารถลบสินค้าถาวรได้ กรุณาลองใหม่',
        };
      }
    },
    [userRole]
  );

  useEffect(() => {
    if (!user) return;
    let isMounted = true;
    setProductsLoading(true);

    safeSeedProducts();

    const safetyTimer = setTimeout(async () => {
      try {
        if (!isMounted) return;
        const list = await safeFetchProducts();
        if (isMounted) {
          setProducts(list);
          setProductsLoading(false);
        }
      } catch {
        if (isMounted) setProductsLoading(false);
      }
    }, 2000);

    if (typeof productService?.subscribeAllProductsRealTime === 'function') {
      const unsubscribe = productService.subscribeAllProductsRealTime(
        (list) => {
          if (!isMounted) return;
          clearTimeout(safetyTimer);
          setProducts(list);
          setProductsError('');
          setProductsLoading(false);
        },
        () => {
          if (!isMounted) return;
          clearTimeout(safetyTimer);
          setProductsLoading(false);
        }
      );

      return () => {
        isMounted = false;
        clearTimeout(safetyTimer);
        if (typeof unsubscribe === 'function') unsubscribe();
      };
    }

    safeFetchProducts()
      .then((list) => {
        if (!isMounted) return;
        clearTimeout(safetyTimer);
        setProducts(list);
        setProductsLoading(false);
      })
      .catch(() => {
        if (isMounted) setProductsLoading(false);
      });

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
    };
  }, [user]);

  const login = async (email, password, loginMode = 'user', adminKey = '') => {
    if (loginMode === 'admin') {
      if (!adminKey.trim()) {
        return {
          success: false,
          message: 'กรุณากรอก Admin Secret Key เพื่อเข้าสู่ระบบผู้ดูแล',
        };
      }
      if (adminKey.trim() !== ADMIN_SECRET_CODE) {
        return {
          success: false,
          message: 'รหัส Admin Secret Key ไม่ถูกต้อง',
        };
      }
    }

    banAlertShownRef.current = false;
    pendingLoginModeRef.current = loginMode;

    try {
      const cleanEmail = email.trim();
      const credential = await signInWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      );

      let dbData = null;
      try {
        const snap = await getDocFast(
          doc(db, 'users', credential.user.uid),
          2500
        );
        if (snap.exists()) {
          dbData = snap.data();
          if (dbData?.isBanned) {
            const reason = dbData?.banReason;
            await signOut(auth);
            pendingLoginModeRef.current = null;
            return {
              success: false,
              message: reason
                ? `บัญชีของคุณถูกระงับการใช้งาน (${reason})`
                : 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ',
            };
          }
        }
      } catch {
        // ข้ามเงียบๆ
      }

      const assignedRole = resolveStrictRole(
        cleanEmail,
        loginMode,
        dbData?.role
      );

      await saveCachedRole(credential.user.uid, cleanEmail, assignedRole);
      setUserRole(assignedRole);

      const defaultName =
        credential.user.displayName ||
        (assignedRole === 'seller'
          ? 'ร้านค้า LazShop'
          : assignedRole === 'admin'
            ? 'ผู้ดูแลระบบ'
            : cleanEmail.split('@')[0]);

      setDoc(
        doc(db, 'users', credential.user.uid),
        {
          uid: credential.user.uid,
          email: credential.user.email || cleanEmail,
          fullName: dbData?.fullName || defaultName,
          displayName: dbData?.displayName || defaultName,
          role: assignedRole,
          isBanned: false,
          isOnline: true,
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
          ...(dbData?.createdAt ? {} : { createdAt: serverTimestamp() }),
        },
        { merge: true }
      ).catch(() => { });

      const cachedQr = await getCachedQrFromStorage(credential.user.uid);
      setShopQrCode(cachedQr || null);

      setUser(credential.user);
      setAuthLoading(false);
      syncUserProfileInBackground(credential.user);

      return { success: true, user: credential.user };
    } catch (error) {
      pendingLoginModeRef.current = null;
      return { success: false, message: getAuthErrorMessage(error) };
    }
  };

  const register = async (
    displayName,
    email,
    password,
    role = 'buyer',
    adminCode = ''
  ) => {
    if (role === 'admin' && adminCode.trim() !== ADMIN_SECRET_CODE) {
      return {
        success: false,
        message: 'รหัส Admin Secret Key ไม่ถูกต้อง',
      };
    }

    banAlertShownRef.current = false;
    isRegisteringRef.current = true;
    const finalRole = resolveStrictRole(email, role, role);
    pendingLoginModeRef.current = finalRole;

    try {
      const cleanEmail = email.trim();
      const credential = await createUserWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      );

      const trimmedName = displayName?.trim() || 'สมาชิก LazShop';
      if (credential.user) {
        await saveCachedRole(credential.user.uid, cleanEmail, finalRole);

        setShopQrCode(null);
        setUserRole(finalRole);
        setUser({ ...credential.user, displayName: trimmedName });
        setAuthLoading(false);

        updateProfile(credential.user, { displayName: trimmedName }).catch(
          () => { }
        );
        setDoc(doc(db, 'users', credential.user.uid), {
          uid: credential.user.uid,
          email: credential.user.email || cleanEmail,
          fullName: trimmedName,
          displayName: trimmedName,
          role: finalRole,
          isBanned: false,
          isOnline: true,
          lastSeen: serverTimestamp(),
          createdAt: serverTimestamp(),
        }).catch(() => { });
      }

      return { success: true, user: credential.user };
    } catch (error) {
      return { success: false, message: getAuthErrorMessage(error) };
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const logout = async () => {
    const uid = auth.currentUser?.uid;
    pendingLoginModeRef.current = null;
    banAlertShownRef.current = false;

    setUser(null);
    setUserRole('buyer');
    setShopQrCode(null);
    setCart([]);
    setProducts([]);

    try {
      if (uid) {
        updateUserPresence(uid, false).catch(() => { });
      }
      await Promise.race([
        signOut(auth),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
      return { success: true };
    } catch {
      return { success: true };
    }
  };

  const addToCart = (product, quantity = 1) => {
    if (!product?.id) {
      return { success: false, message: 'ข้อมูลสินค้าไม่ถูกต้อง' };
    }
    const availableStock = Number(product.stock ?? 0);
    if (availableStock <= 0) {
      return { success: false, message: 'สินค้าหมดไม่สามารถเพิ่มลงตะกร้าได้' };
    }

    const existing = cart.find((item) => item.id === product.id);
    const currentQty = existing ? existing.quantity : 0;
    if (currentQty + quantity > availableStock) {
      return {
        success: false,
        message: `ไม่สามารถเพิ่มเกินจำนวนสต็อกคงเหลือ (${availableStock} ชิ้น)`,
      };
    }

    setCart((prev) => {
      const itemInCart = prev.find((item) => item.id === product.id);
      if (itemInCart) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { ...product, quantity }];
    });

    return { success: true };
  };

  const updateCartQuantity = (productId, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.id !== productId) return item;
        const maxStock = Number(item.stock ?? 99);
        return { ...item, quantity: Math.min(newQuantity, maxStock) };
      })
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + (item.quantity || 0), 0),
    [cart]
  );

  return (
    <ShopContext.Provider
      value={{
        user,
        userRole,
        canCreateProduct: userRole === 'seller',
        canDeleteProductPermanent: userRole === 'admin',
        setUserRole,
        switchRole: setUserRole,
        updateUserRole: setUserRole,
        authLoading,
        shopQrCode,
        qrLoading,
        saveSellerQrCode,
        getSellerQrCode,
        login,
        register,
        logout,
        products,
        setProducts,
        productsLoading,
        productsError,
        refreshProducts: loadProducts,
        loadProducts,
        deleteProduct,
        deleteSellerProduct: deleteProduct,
        adminDeleteProduct: deleteProduct,
        cart,
        setCart,
        cartCount,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
}