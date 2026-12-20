import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
void testConnection();

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeDisplayName(fbUser: FirebaseUser): string {
  const emailPrefix = (fbUser.email ?? "User").split("@")[0];
  const raw = (fbUser.displayName ?? "").trim() || emailPrefix;
  return raw.slice(0, 80) || "User";
}

function sanitizePhotoUrl(url: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") && trimmed.length <= 500) {
    return trimmed;
  }
  return undefined;
}

export async function syncGoogleProfileToFirestore(
  fbUser: FirebaseUser
): Promise<void> {
  if (!fbUser.email || !fbUser.emailVerified) return;
  if (!VALID_ID_REGEX.test(fbUser.uid)) return;

  const email = fbUser.email.trim().slice(0, 120);
  if (email.length < 3) return;

  const path = `users/${fbUser.uid}`;
  const ref = doc(db, "users", fbUser.uid);
  const displayName = sanitizeDisplayName(fbUser);
  const photoURL = sanitizePhotoUrl(fbUser.photoURL);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: fbUser.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        payload.photoURL = photoURL;
      }
      await setDoc(ref, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        updatePayload.photoURL = photoURL;
      }
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    // Log structured context without blocking login if offline or quota-limited.
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Non-fatal profile sync error
    }
  }
}
