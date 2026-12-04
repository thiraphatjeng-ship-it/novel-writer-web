/**
 * firebase-auth-adapter.js — Firebase Authentication (Email/Password)
 * โหลด SDK ผ่าน firebase-client.js (dynamic import จาก CDN)
 */

import { getFirebase } from "../firebase/firebase-client.js";

export class FirebaseAuthAdapter {
  constructor() {
    this.fb = null;
    this.current = null;
    this.listeners = new Set();
    this.unsubscribe = null;
  }

  async init() {
    this.fb = await getFirebase();
    const { onAuthStateChanged } = this.fb.authModule;

    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        // ถ้าสถานะล็อกอินตอบช้า ให้เริ่มแอปในฐานะผู้เยี่ยมชมก่อน
        // เมื่อ Firebase ตอบกลับภายหลัง ระบบจะอัปเดตสถานะเองผ่าน onChange
        console.warn("[Novelist] รอผล Firebase Auth นานเกินไป จะเริ่มแบบยังไม่ล็อกอิน");
        resolve(this.current);
      }, 5000);

      this.unsubscribe = onAuthStateChanged(
        this.fb.auth,
        async (firebaseUser) => {
          try {
            this.current = firebaseUser ? await this._loadProfile(firebaseUser) : null;
          } catch (error) {
            console.error("[Novelist] โหลดโปรไฟล์ผู้ใช้ไม่สำเร็จ", error);
            this.current = firebaseUser ? fallbackUser(firebaseUser) : null;
          }
          this.emit();
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(this.current);
          }
        },
        (error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  onChange(listener) {
    if (typeof listener !== "function") return () => {};
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const listener of this.listeners) {
      try {
        listener(this.current);
      } catch (error) {
        console.error("[Novelist] auth listener error", error);
      }
    }
  }

  async register({ email, password, penName }) {
    const cleanEmail = String(email || "").trim();
    const cleanName = String(penName || "").trim();
    if (!cleanEmail) throw new Error("กรุณากรอกอีเมล");
    if (String(password || "").length < 6) throw new Error("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
    if (cleanName.length < 2) throw new Error("นามปากกาต้องมีอย่างน้อย 2 ตัวอักษร");

    const { createUserWithEmailAndPassword, updateProfile, sendEmailVerification } = this.fb.authModule;
    try {
      const credential = await createUserWithEmailAndPassword(this.fb.auth, cleanEmail, password);
      await updateProfile(credential.user, { displayName: cleanName });

      // ส่งอีเมลยืนยันตัวตนทันทีหลังสมัคร (best-effort: ถ้าส่งไม่สำเร็จยังสมัครได้)
      try {
        await sendEmailVerification(credential.user);
      } catch (mailError) {
        console.warn("[Novelist] ส่งอีเมลยืนยันไม่สำเร็จ ผู้ใช้สามารถกดส่งอีกครั้งได้ที่หน้าบัญชี", mailError);
      }

      // เขียนโปรไฟล์ลง Firestore แบบ best-effort:
      // หาก Rules ยังไม่พร้อม ผู้ใช้ยังสมัคร/เข้าสู่ระบบได้ และระบบจะสร้างโปรไฟล์ให้ภายหลัง
      try {
        await this._writeProfile(credential.user.uid, {
          email: cleanEmail,
          penName: cleanName,
          bio: "",
          role: "author",
          createdAt: Date.now(),
        });
      } catch (profileError) {
        console.warn("[Novelist] บันทึกโปรไฟล์ลง Firestore ไม่สำเร็จ (สมัครสมาชิกสำเร็จแล้ว)", profileError);
      }

      this.current = await this._loadProfile(credential.user);
      this.emit();
      return this.current;
    } catch (error) {
      throw new Error(mapAuthError(error));
    }
  }

  async login({ email, password }) {
    const cleanEmail = String(email || "").trim();
    if (!cleanEmail || !password) throw new Error("กรุณากรอกอีเมลและรหัสผ่าน");
    const { signInWithEmailAndPassword } = this.fb.authModule;
    try {
      const credential = await signInWithEmailAndPassword(this.fb.auth, cleanEmail, password);
      this.current = await this._loadProfile(credential.user);
      this.emit();
      return this.current;
    } catch (error) {
      throw new Error(mapAuthError(error));
    }
  }

  async logout() {
    const { signOut } = this.fb.authModule;
    await signOut(this.fb.auth);
    this.current = null;
    this.emit();
  }

  async updateProfile({ penName, bio }) {
    if (!this.current) throw new Error("กรุณาเข้าสู่ระบบก่อน");
    const cleanName = String(penName || "").trim();
    if (cleanName.length < 2) throw new Error("นามปากกาต้องมีอย่างน้อย 2 ตัวอักษร");

    const { updateProfile } = this.fb.authModule;
    const firebaseUser = this.fb.auth.currentUser;
    try {
      if (firebaseUser) await updateProfile(firebaseUser, { displayName: cleanName });
      await this._writeProfile(this.current.uid, {
        penName: cleanName.slice(0, 40),
        bio: String(bio || "").trim().slice(0, 300),
      });
      this.current = { ...this.current, penName: cleanName.slice(0, 40), bio: String(bio || "").trim().slice(0, 300) };
      this.emit();
      return this.current;
    } catch (error) {
      throw new Error(mapAuthError(error));
    }
  }

  async resetPassword(email) {
    const cleanEmail = String(email || "").trim();
    if (!cleanEmail) throw new Error("กรุณากรอกอีเมลก่อน");
    const { sendPasswordResetEmail } = this.fb.authModule;
    try {
      await sendPasswordResetEmail(this.fb.auth, cleanEmail);
    } catch (error) {
      throw new Error(mapAuthError(error));
    }
  }

  /** ส่งอีเมลยืนยันตัวตนอีกครั้งให้บัญชีที่กำลังล็อกอิน */
  async sendVerificationEmail() {
    const firebaseUser = this.fb.auth.currentUser;
    if (!firebaseUser) throw new Error("กรุณาเข้าสู่ระบบก่อน");
    if (firebaseUser.emailVerified) return true;
    const { sendEmailVerification } = this.fb.authModule;
    try {
      await sendEmailVerification(firebaseUser);
      return true;
    } catch (error) {
      throw new Error(mapAuthError(error));
    }
  }

  /** รีโหลดข้อมูลผู้ใช้จาก Firebase เพื่ออัปเดตสถานะอีเมลยืนยัน */
  async reloadCurrent() {
    const firebaseUser = this.fb.auth.currentUser;
    if (!firebaseUser) return null;
    const { reload } = this.fb.authModule;
    try {
      await reload(firebaseUser);
      // บังคับขอ ID token ใหม่ เพื่อให้ claim email_verified ตรงกับสถานะล่าสุด
      // (ไม่เช่นนั้น Firestore Rules อาจยังเห็นอีเมลว่ายังไม่ยืนยัน)
      try {
        await firebaseUser.getIdToken(true);
      } catch (tokenError) {
        console.warn("[Novelist] รีเฟรช token หลังยืนยันอีเมลไม่สำเร็จ", tokenError);
      }
      this.current = await this._loadProfile(firebaseUser);
      this.emit();
      return this.current;
    } catch (error) {
      throw new Error(mapAuthError(error));
    }
  }

  async _loadProfile(firebaseUser) {
    const { doc, getDoc } = this.fb.firestoreModule;
    const ref = doc(this.fb.db, "users", firebaseUser.uid);
    let data = null;
    try {
      const snapshot = await getDoc(ref);
      if (snapshot.exists()) data = snapshot.data();
    } catch (error) {
      console.warn("[Novelist] อ่านโปรไฟล์จาก Firestore ไม่ได้ ใช้ข้อมูลจาก Auth แทน", error);
    }

    const user = {
      uid: firebaseUser.uid,
      email: firebaseUser.email || "",
      emailVerified: firebaseUser.emailVerified === true,
      penName:
        (data && data.penName) ||
        firebaseUser.displayName ||
        String(firebaseUser.email || "นักอ่าน").split("@")[0],
      bio: (data && data.bio) || "",
      createdAt: (data && data.createdAt) || 0,
    };

    // ถ้ายังไม่มีเอกสารโปรไฟล์ (เช่นสมัครค้างกลางทาง) ให้สร้างแบบ best-effort
    if (!data) {
      this._writeProfile(user.uid, {
        email: user.email,
        penName: user.penName,
        bio: "",
        role: "author",
        createdAt: Date.now(),
      }).catch(() => {});
    }

    return user;
  }

  async _writeProfile(uidValue, patch) {
    const { doc, setDoc } = this.fb.firestoreModule;
    await setDoc(doc(this.fb.db, "users", uidValue), patch, { merge: true });
  }
}

function fallbackUser(firebaseUser) {
  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email || "",
    emailVerified: firebaseUser.emailVerified === true,
    penName: firebaseUser.displayName || String(firebaseUser.email || "นักอ่าน").split("@")[0],
    bio: "",
    createdAt: 0,
  };
}

function mapAuthError(error) {
  const code = error?.code || "";
  const map = {
    "auth/email-already-in-use": "อีเมลนี้ถูกใช้สมัครแล้ว ลองเข้าสู่ระบบแทน",
    "auth/invalid-email": "รูปแบบอีเมลไม่ถูกต้อง",
    "auth/weak-password": "รหัสผ่านสั้นเกินไป (อย่างน้อย 6 ตัวอักษร)",
    "auth/user-not-found": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
    "auth/wrong-password": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
    "auth/invalid-credential": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
    "auth/too-many-requests": "พยายามเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่",
    "auth/network-request-failed": "เชื่อมต่อ Firebase ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต",
    "auth/operation-not-allowed":
      "ยังไม่ได้เปิดใช้ Email/Password ใน Firebase Console — ไปที่ Authentication → Sign-in method → Email/Password แล้วกด Enable/Save",
    "auth/configuration-not-found":
      "ยังไม่ได้ตั้งค่า Email/Password ใน Firebase Console — ไปที่ Authentication → Sign-in method แล้วเปิด Email/Password",
    "auth/admin-restricted-operation":
      "การสมัครด้วยอีเมล/รหัสผ่านถูกจำกัด — ตรวจสอบ Authentication → Settings → User actions",
    "auth/requires-recent-login": "เพื่อความปลอดภัย กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ก่อนทำรายการนี้",
    "auth/user-disabled": "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
    "auth/missing-email": "กรุณากรอกอีเมลก่อนดำเนินการ",
    "auth/missing-password": "กรุณากรอกรหัสผ่าน",
    "auth/internal-error": "Firebase เกิดข้อผิดพลาดภายใน กรุณาลองใหม่ภายหลัง",
    "auth/unauthorized-domain":
      "โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Console → Authentication → Settings → Authorized domains",
    "auth/invalid-api-key": "Firebase Config ไม่ถูกต้อง (apiKey)",
    "auth/app-not-authorized": "แอปนี้ยังไม่ได้รับอนุญาตให้ใช้ Firebase Authentication",
  };
  return map[code] || error?.message || "ดำเนินการไม่สำเร็จ กรุณาลองใหม่";
}
