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
// Inizializza Firestore (DB)
const db = getFirestore(app);

// 2. Riferimenti agli elementi HTML
const sezioneLogin = document.getElementById('sezione-login');
const sezioneDashboard = document.getElementById('sezione-dashboard');
const btnLogin = document.getElementById('btn-login');
const btnLogout = document.getElementById('btn-logout');

// 3. Listener: Controlla costantemente se l'utente è loggato o no e aggiorna classifica a login/aggiunta partita
onAuthStateChanged(auth, (user) => {
    if (user) {
        sezioneLogin.classList.add('nascosto');
        sezioneDashboard.classList.remove('nascosto');
        console.log("Utente autenticato:", user.email);
        
        aggiornaClassifica();
        
    } else {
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

// 6. Logica salvataggio dati partita
const btnSalvaRisultato = document.getElementById('btn-salva-risultato');

btnSalvaRisultato.addEventListener('click', async () => {
    // 1. Leggiamo i valori inseriti nel form
    const nome = document.getElementById('nome-giocatore').value.trim();
    const numPartecipanti = parseInt(document.getElementById('num-partecipanti').value);
    const posizione = parseInt(document.getElementById('posizione').value);
    const puntiPartita = parseInt(document.getElementById('punti-partita').value);
    const boxMessaggio = document.getElementById('messaggio-salvataggio');

    // Controllo di sicurezza: verifichiamo che i campi non siano vuoti
    if (!nome || isNaN(numPartecipanti) || isNaN(posizione) || isNaN(puntiPartita)) {
        boxMessaggio.style.color = "red";
        boxMessaggio.innerText = "Compila tutti i campi con valori validi!";
        return; // Interrompe l'esecuzione se ci sono errori
    } else if (numPartecipanti<2) {
        boxMessaggio.style.color = "red";
        boxMessaggio.innerText = "Il numero di partecipanti è troppo basso!";
        return;
    } else if (posizione>numPartecipanti) {
        boxMessaggio.style.color = "red";
        boxMessaggio.innerText = "La posizione non rispecchia il numero di partecipanti!";
        return;
    }

    // 2. Calcoliamo il punteggio finale
    // Formula: (N - P + 1) + Punti vinti nella partita
    const puntiPosizione = numPartecipanti - posizione + 1;
    const punteggioFinaleCalcolato = puntiPosizione + puntiPartita;

    try {
        // 3. Inviamo i dati a Firestore
        // "addDoc" crea un nuovo documento nella collezione "risultati_partite"
        await addDoc(collection(db, "risultati_partite"), {
            giocatore: nome,
            numeroPartecipanti: numPartecipanti,
            posizione: posizione,
            puntiPartita: puntiPartita,
            punteggioFinaleCalcolato: punteggioFinaleCalcolato,
            data: new Date() // Salva l'istante esatto dell'inserimento
        });

        // 4. Mostriamo il successo e puliamo i campi
        boxMessaggio.style.color = "green";
        boxMessaggio.innerText = "Risultato salvato con successo!";
        
        document.getElementById('nome-giocatore').value = '';
        document.getElementById('num-partecipanti').value = '';
        document.getElementById('posizione').value = '';
        document.getElementById('punti-partita').value = '';
        
        aggiornaClassifica();

    } catch (errore) {
        console.error("Errore durante il salvataggio: ", errore);
        boxMessaggio.style.color = "red";
        boxMessaggio.innerText = "Errore di connessione al database.";
    }
});

// 7. Logica lettura e calcolo classifica
async function aggiornaClassifica() {
    const boxClassifica = document.getElementById('classifica');
    boxClassifica.innerHTML = "<p>Caricamento in corso...</p>";

    try {
        // 1. Scarichiamo tutti i documenti dalla collezione
        const querySnapshot = await getDocs(collection(db, "risultati_partite"));
        
        // 2. Creiamo un oggetto per raggruppare i punteggi per giocatore
        const statisticheGiocatori = {};

        querySnapshot.forEach((doc) => {
            const dati = doc.data();
            const nome = dati.giocatore;
            const punti = dati.punteggioFinaleCalcolato;

            // Se il giocatore esiste già, sommiamo i punti e le partite
            if (statisticheGiocatori[nome]) {
                statisticheGiocatori[nome].punteggioTotale += punti;
                statisticheGiocatori[nome].partiteGiocate += 1;
            } else {
                // Altrimenti lo inizializziamo
                statisticheGiocatori[nome] = {
                    punteggioTotale: punti,
                    partiteGiocate: 1
                };
            }
        });

        // 3. Trasformiamo l'oggetto in un array per poterlo ordinare
        const arrayClassifica = [];
        for (const nome in statisticheGiocatori) {
            arrayClassifica.push({
                nome: nome,
                punti: statisticheGiocatori[nome].punteggioTotale,
                partite: statisticheGiocatori[nome].partiteGiocate
            });
        }

        // 4. Ordiniamo l'array in modo decrescente (chi ha più punti sta in alto)
        arrayClassifica.sort((a, b) => b.punti - a.punti);

        // 5. Costruiamo la tabella HTML
        if (arrayClassifica.length === 0) {
            boxClassifica.innerHTML = "<p>Nessuna partita giocata finora.</p>";
            return;
        }

        let htmlTabella = `
            <table border="1" cellpadding="8" style="border-collapse: collapse; width: 100%; text-align: center;">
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
        console.error("Errore nel caricamento della classifica: ", errore);
        boxClassifica.innerHTML = "<p style='color:red;'>Errore nel caricamento dei dati.</p>";
    }
}
