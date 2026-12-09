// Aquí se carga Firebase desde internet y se exporta todo lo que usa el programa.
// Si algún día cambia la versión, solo hay que cambiar el número "10.14.1" en estas líneas.
import { firebaseConfig } from "./config.js";

import {
  initializeApp, deleteApp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc,
  deleteDoc, query, where, arrayUnion, writeBatch, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export {
  firebaseConfig, initializeApp, deleteApp,
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, sendPasswordResetEmail,
  collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc,
  deleteDoc, query, where, arrayUnion, writeBatch, serverTimestamp,
};
