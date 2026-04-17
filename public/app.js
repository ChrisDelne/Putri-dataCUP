// Importiamo le funzioni di Firebase direttamente dai server Google (CDN)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

// INCOLLA QUI IL TUO FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyATvxpch-6ZftcHclPfmXwGPM6A18iwvPM",
  authDomain: "putri-datacup.firebaseapp.com",
  projectId: "putri-datacup",
  storageBucket: "putri-datacup.firebasestorage.app",
  messagingSenderId: "433646588173",
  appId: "1:433646588173:web:d9e04558b735fa9927e044",
  measurementId: "G-8VKLX2LZV0"
};

// 1. Inizializziamo Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// 2. Riferimenti agli elementi HTML
const sezioneLogin = document.getElementById('sezione-login');
const sezioneDashboard = document.getElementById('sezione-dashboard');
const btnLogin = document.getElementById('btn-login');
const btnLogout = document.getElementById('btn-logout');

// 3. Listener: Controlla costantemente se l'utente è loggato o no
onAuthStateChanged(auth, (user) => {
    if (user) {
        // Utente loggato: nascondi login, mostra dashboard
        sezioneLogin.classList.add('nascosto');
        sezioneDashboard.classList.remove('nascosto');
        console.log("Utente autenticato:", user.email);
    } else {
        // Nessun utente: mostra login, nascondi dashboard
        sezioneDashboard.classList.add('nascosto');
        sezioneLogin.classList.remove('nascosto');
    }
});

// 4. Logica del bottone "Entra"
btnLogin.addEventListener('click', () => {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const boxErrore = document.getElementById('errore-login');

    signInWithEmailAndPassword(auth, email, password)
        .then(() => {
            boxErrore.innerText = ""; // Pulisci eventuali errori
        })
        .catch((error) => {
            boxErrore.innerText = "Errore di accesso: controlla le credenziali.";
            console.error(error.message);
        });
});

// 5. Logica del bottone "Esci"
btnLogout.addEventListener('click', () => {
    signOut(auth);
});
