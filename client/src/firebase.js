import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// The API key comes from client/.env (VITE_API_KEY). The other values only
// identify the Firebase project and are safe to keep in code.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_API_KEY,
  authDomain: "video-bfc99.firebaseapp.com",
  projectId: "video-bfc99",
  storageBucket: "video-bfc99.firebasestorage.app",
  messagingSenderId: "1085500868515",
  appId: "1:1085500868515:web:23c1499e263a303f13bc16",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
export default app;
