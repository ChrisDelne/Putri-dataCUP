// Importiamo le funzioni di Firebase direttamente dai server Google (CDN)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

// Configurazione di Firebase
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
const db = getFirestore(app);

// 2. Riferimenti agli elementi HTML
const sezioneLogin = document.getElementById('sezione-login');
const sezioneDashboard = document.getElementById('sezione-dashboard');
const btnLogin = document.getElementById('btn-login');
const btnLogout = document.getElementById('btn-logout');

// Riferimenti Nuova Logica Partita
const step1 = document.getElementById('step-1'); // Assicurati di aver aggiunto questi ID nell'HTML
const step2 = document.getElementById('step-2');
const btnGeneraCampi = document.getElementById('btn-genera-campi');
const btnSalvaPartita = document.getElementById('btn-salva-partita');
const btnAnnulla = document.getElementById('btn-annulla');
const containerCampiGiocatori = document.getElementById('container-campi-giocatori');
const boxMessaggio = document.getElementById('messaggio-salvataggio');

// 3. Listener Stato Autenticazione
onAuthStateChanged(auth, (user) => {
    if (user) {
        sezioneLogin.classList.add('nascosto');
        sezioneDashboard.classList.remove('nascosto');
        aggiornaClassifica();
    } else {
        sezioneDashboard.classList.add('nascosto');
        sezioneLogin.classList.remove('nascosto');
    }
});

// 4. Logica Login
btnLogin.addEventListener('click', () => {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const boxErrore = document.getElementById('errore-login');

    signInWithEmailAndPassword(auth, email, password)
        .then(() => { boxErrore.innerText = ""; })
        .catch((error) => {
            boxErrore.innerText = "Errore di accesso: controlla le credenziali.";
            console.error(error.message);
        });
});

// 5. Logica Logout
btnLogout.addEventListener('click', () => {
    signOut(auth);
});

// --- NUOVA LOGICA DI INSERIMENTO PARTITA ---

// Step 1: Generazione dinamica degli input
btnGeneraCampi.addEventListener('click', () => {
    const num = parseInt(document.getElementById('num-partecipanti').value);
    
    if (isNaN(num) || num < 2) {
        alert("Inserisci un numero valido di partecipanti (minimo 2).");
        return;
    }

    containerCampiGiocatori.innerHTML = ""; // Reset
    for (let i = 1; i <= num; i++) {
        containerCampiGiocatori.innerHTML += `
            <div style="background: white; margin: 10px 0; padding: 10px; border-radius: 5px; border: 1px solid #ddd; text-align: left;">
                <strong>Giocatore ${i}</strong><br>
                <input type="text" class="input-nome" placeholder="Nome" style="width: 80px;" required>
                <input type="number" class="input-pos" placeholder="Posiz." min="1" max="${num}" style="width: 60px;" required>
                <input type="number" class="input-punti" placeholder="Punti" style="width: 60px;" required>
            </div>
        `;
    }

    step1.classList.add('nascosto');
    step2.classList.remove('nascosto');
});

// Step 2: Salvataggio massivo sul Database
btnSalvaPartita.addEventListener('click', async () => {
    const nomiInp = document.querySelectorAll('.input-nome');
    const posInp = document.querySelectorAll('.input-pos');
    const puntiInp = document.querySelectorAll('.input-punti');
    const numPartecipanti = nomiInp.length;
    const dataPartita = new Date(); // Unica data per tutti i record della stessa partita

    try {
        boxMessaggio.innerText = "Salvataggio in corso...";
        
        // Cicliamo su ogni giocatore inserito nel form dinamico
        for (let i = 0; i < numPartecipanti; i++) {
            const nomeGrezzo = nomiInp[i].value.trim();
            const pos = parseInt(posInp[i].value);
            const pPartita = parseInt(puntiInp[i].value);

            if (!nomeGrezzo || isNaN(pos) || isNaN(pPartita)) {
                throw new Error("Dati mancanti in uno dei campi");
            }

            // CORREZIONE CASE-SENSITIVE: 
            // Trasformiamo in minuscolo e mettiamo la prima lettera maiuscola (es: "giorgio" -> "Giorgio")
            const nomeNormalizzato = nomeGrezzo.charAt(0).toUpperCase() + nomeGrezzo.slice(1).toLowerCase();

            // FORMULA PUNTEGGIO: (N - P + 1) + Punti Partita
            const punteggioFinale = (numPartecipanti - pos + 1) + pPartita;

            // Invio a Firestore
            await addDoc(collection(db, "risultati_partite"), {
                giocatore: nomeNormalizzato,
                numeroPartecipanti: numPartecipanti,
                posizione: pos,
                puntiPartita: pPartita,
                punteggioFinaleCalcolato: punteggioFinale,
                data: dataPartita
            });
        }

        boxMessaggio.style.color = "green";
        boxMessaggio.innerText = "Partita salvata con successo!";
        
        // Reset interfaccia
        resetFormPartita();
        aggiornaClassifica();

    } catch (errore) {
        console.error(errore);
        boxMessaggio.style.color = "red";
        boxMessaggio.innerText = "Errore: controlla che tutti i campi siano compilati correttamente.";
    }
});

// Funzione per tornare indietro o resettare
function resetFormPartita() {
    document.getElementById('num-partecipanti').value = "";
    containerCampiGiocatori.innerHTML = "";
    step2.classList.add('nascosto');
    step1.classList.remove('nascosto');
}

btnAnnulla.addEventListener('click', resetFormPartita);


// 7. Logica Classifica (Migliorata per gestire nomi normalizzati)
async function aggiornaClassifica() {
    const boxClassifica = document.getElementById('classifica');
    boxClassifica.innerHTML = "<p>Caricamento in corso...</p>";

    try {
        const querySnapshot = await getDocs(collection(db, "risultati_partite"));
        const statisticheGiocatori = {};

        querySnapshot.forEach((doc) => {
            const dati = doc.data();
            const nome = dati.giocatore;
            const punti = dati.punteggioFinaleCalcolato;

            if (statisticheGiocatori[nome]) {
                statisticheGiocatori[nome].punteggioTotale += punti;
                statisticheGiocatori[nome].partiteGiocate += 1;
            } else {
                statisticheGiocatori[nome] = {
                    punteggioTotale: punti,
                    partiteGiocate: 1
                };
            }
        });

        const arrayClassifica = Object.keys(statisticheGiocatori).map(nome => ({
            nome: nome,
            punti: statisticheGiocatori[nome].punteggioTotale,
            partite: statisticheGiocatori[nome].partiteGiocate
        }));

        arrayClassifica.sort((a, b) => b.punti - a.punti);

        if (arrayClassifica.length === 0) {
            boxClassifica.innerHTML = "<p>Nessuna partita giocata finora.</p>";
            return;
        }

        let htmlTabella = `
            <table border="1" cellpadding="8" style="border-collapse: collapse; width: 100%; text-align: center; margin-top: 20px;">
                <tr style="background-color: #ddd;">
                    <th>Pos</th>
                    <th>Giocatore</th>
                    <th>Punti Totali</th>
                    <th>Partite</th>
                </tr>
        `;

        arrayClassifica.forEach((giocatore, indice) => {
            htmlTabella += `
                <tr>
                    <td><b>${indice + 1}°</b></td>
                    <td>${giocatore.nome}</td>
                    <td>${giocatore.punti}</td>
                    <td>${giocatore.partite}</td>
                </tr>
            `;
        });

        htmlTabella += `</table>`;
        boxClassifica.innerHTML = htmlTabella;

    } catch (errore) {
        console.error(errore);
        boxClassifica.innerHTML = "<p style='color:red;'>Errore nel caricamento dei dati.</p>";
    }
}