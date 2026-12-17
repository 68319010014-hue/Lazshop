import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: 'AIzaSyAYngW4OU_9xc7eIEUsAKMcfBDjnlGNtFs',
  authDomain: 'my-ecommerce-43818.firebaseapp.com',
  projectId: 'my-ecommerce-43818',
  storageBucket: 'my-ecommerce-43818.firebasestorage.app',
  messagingSenderId: '354511183238',
  appId: '1:354511183238:web:6ba9ff21ec7b9eff28a007',
  measurementId: 'G-VWZGRZTZPR',
};

// Initialize Firebase only once to support Fast Refresh in Expo
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

function createFirestoreInstance(firebaseApp) {
  try {
    return initializeFirestore(firebaseApp, {
      experimentalForceLongPolling: true,
      useFetchStreams: false,
    });
  } catch {
    return getFirestore(firebaseApp);
  }
}

export const auth = getAuth(app);
export const db = createFirestoreInstance(app);
export default app;