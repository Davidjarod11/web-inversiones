import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  User,
  onAuthStateChanged
} from "firebase/auth";
import { getFirestore, doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';


@Injectable({
  providedIn: 'root'
})
export class AuthenticateService {
  // Inicialización del servicio de Firebase
  private app = initializeApp(environment.firebase);
  private auth = getAuth(this.app);

  /**
   * Observable público con el perfil del usuario obtenido de Firestore o Auth.displayName
   * Emite null cuando no hay sesión activa.
   */
  public userProfile$ = new BehaviorSubject<{ name?: string | null; wallet?: string | null; uid?: string; photoURL?: string | null } | null>(null);

  constructor(private router: Router) {
    // Escuchar cambios en el estado de autenticación para mantener userProfile$ actualizado
    onAuthStateChanged(this.auth, async (user) => {
      if (user) {
        // Emitir un valor provisional con datos básicos del usuario
  this.userProfile$.next({ name: user.displayName ?? null, uid: user.uid, photoURL: user.photoURL ?? null });
        // Intentar cargar documento completo desde Firestore (users/{uid}) con información adicional
        try {
          const db = getFirestore(this.app);
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists()) {
            const data = snap.data() as any;
            this.userProfile$.next({
              name: data.name ?? user.displayName ?? null,
              wallet: data.wallet ?? null,
              uid: user.uid,
              photoURL: (data as any)['photoURL'] ?? user.photoURL ?? null
            });
          }
        } catch (err) {
          console.warn('AuthenticateService: failed to read users/{uid} document', err);
        }
      } else {
        this.userProfile$.next(null);
      }
    });
  }

  /**
   * Registra un nuevo usuario y guarda su perfil básico (nombre, wallet) en Firestore.
   * También establece el displayName en Firebase Auth por conveniencia.
   */
  async register(email: string, password: string, name?: string, wallet?: string): Promise<void> {
    const result = await createUserWithEmailAndPassword(this.auth, email, password);
    // Enviar correo de verificación al nuevo usuario
    await sendEmailVerification(result.user);
    // Actualizar el nombre para mostrar (displayName) en Firebase Auth
    if (name) {
      try {
        await updateProfile(result.user as User, { displayName: name });
      } catch (err) {
        console.warn('Failed to update profile displayName', err);
      }
    }
    // Crear documento del usuario en Firestore (sin bloquear el flujo de registro)
    try {
      const db = getFirestore(this.app);
      const uid = result.user.uid;
      const userRef = doc(db, 'users', uid);
      // Preparar estructura inicial de wallets (array) conservando campo legacy wallet
      const wallets = wallet ? [{ address: wallet, label: 'Principal', isDefault: true }] : [];
      // Ejecutar sin esperar para no bloquear la llamada register()
      setDoc(userRef, {
        uid,
        email,
        name: name ?? null,
        wallet: wallet ?? null, // legado para compatibilidad
        wallets,
        photoURL: null,
        balance: 0,
        createdAt: serverTimestamp()
      }, { merge: true })
        .then(() => console.log('User document written to Firestore', uid))
        .catch((err) => console.warn('Failed to create user document in Firestore', err));
    } catch (err) {
      console.warn('Failed to start Firestore write for user document', err);
    }
  }

  login(email: string, password: string): Promise<void> {
    return signInWithEmailAndPassword(this.auth, email, password)
      .then((result) => {
        if (!result.user.emailVerified) {
          sendEmailVerification(result.user);
          this.logout();
          throw new Error('auth/email-not-verified');
        }
      });
  }

  logout(){
    this.auth.signOut();
  }

  forgotPassword(email: string): Promise<void> {
    return sendPasswordResetEmail(this.auth, email);
  }

  isAuthenticated(): boolean {
    const user = this.auth.currentUser;
    console.log(user?.uid);
    console.log(user?.email);
    return user !== null;
  }

  /**
   * Return the currently signed-in user, or null.
   */
  getCurrentUser() {
    return this.auth.currentUser;
  }
}
