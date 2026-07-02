import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAKH8h2zp9ZFU-a5mXuXwTSTKJFnNAF37s",
  authDomain: "cutoutai-4d993.firebaseapp.com",
  projectId: "cutoutai-4d993",
  storageBucket: "cutoutai-4d993.firebasestorage.app",
  messagingSenderId: "928409606937",
  appId: "1:928409606937:web:19f8b49b2469c8f1b84388",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();