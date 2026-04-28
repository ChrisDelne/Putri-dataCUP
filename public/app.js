import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-analytics.js";

const firebaseConfig = {
    apiKey: "AIzaSyATvxpch-6ZftcHclPfmXwGPM6A18iwvPM",
    authDomain: "putri-datacup.firebaseapp.com",
    projectId: "putri-datacup",
    storageBucket: "putri-datacup.firebasestorage.app",
    messagingSenderId: "433646588173",
    appId: "1:433646588173:web:d9e04558b735fa9927e044",
    measurementId: "G-8VKLX2LZV0"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const analytics = getAnalytics(app);

// Variabili globali per paginazione
let arrayClassificaGlobale = [];
let paginaCorrente = 1;

// Operatore ternario: se la larghezza è minore di 768px usa 5, altrimenti 10
let righePerPagina = window.innerWidth < 768 ? 5 : 10;

// Ascolta i cambi di dimensione in tempo reale
// (es. se l'utente gira il telefono in orizzontale o stringe la finestra sul PC)
window.addEventListener('resize', () => {
    const nuovaImpostazione = window.innerWidth < 768 ? 5 : 10;

    // Aggiorna la tabella solo se c'è stato un effettivo "salto" di categoria
    if (righePerPagina !== nuovaImpostazione) {
        righePerPagina = nuovaImpostazione;
        paginaCorrente = 1; // Riavvolge alla pagina 1 per evitare bug visivi

        // Ridisegna la tabella solo se abbiamo già scaricato i dati
        if (arrayClassificaGlobale.length > 0) {
            renderizzaTabella();
        }
    }
});

// Riferimenti DOM
const sezioneLogin = document.getElementById('sezione-login');
const sezioneDashboard = document.getElementById('sezione-dashboard');
const msgSalvataggio = document.getElementById('messaggio-salvataggio');

// --- AUTH ---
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

document.getElementById('btn-login').addEventListener('click', () => {
    const email = document.getElementById('email').value;
    const pass = document.getElementById('password').value;
    signInWithEmailAndPassword(auth, email, pass).catch(() => {
        document.getElementById('errore-login').innerText = "Access denied.";
    });
});

document.getElementById('btn-logout').addEventListener('click', () => signOut(auth));

// --- GESTIONE FORM PARTITA ---
document.getElementById('btn-genera-campi').addEventListener('click', () => {
    const n = parseInt(document.getElementById('num-partecipanti').value);
    if (isNaN(n) || n < 2) return alert("Min 2 players");

    const container = document.getElementById('container-campi-giocatori');
    container.innerHTML = "";
    for (let i = 1; i <= n; i++) {
        container.innerHTML += `
            <div class="riga-giocatore">
                <b>Pos ${i}:</b> 
                <input type="text" class="in-nome" placeholder="Name" style="width:100px">
                <input type="number" class="in-punti" placeholder="Pts" style="width:60px">
                <input type="hidden" class="in-pos" value="${i}">
            </div>`;
    }
    document.getElementById('step-1').classList.add('nascosto');
    document.getElementById('step-2').classList.remove('nascosto');
});

document.getElementById('btn-annulla').addEventListener('click', () => {
    document.getElementById('step-2').classList.add('nascosto');
    document.getElementById('step-1').classList.remove('nascosto');
});

document.getElementById('btn-salva-partita').addEventListener('click', async () => {
    const nomi = document.querySelectorAll('.in-nome');
    const punti = document.querySelectorAll('.in-punti');
    const posizioni = document.querySelectorAll('.in-pos');
    const n = nomi.length;
    const idPartita = Date.now().toString();

    msgSalvataggio.innerText = "Saving...";
    try {
        for (let i = 0; i < n; i++) {
            const nome = nomi[i].value.trim().toLowerCase();
            const pPartita = parseInt(punti[i].value);
            const pos = parseInt(posizioni[i].value);
            if (!nome || isNaN(pPartita)) throw new Error();

            const pFinale = (n - pos + 1) + pPartita;
            await addDoc(collection(db, "risultati_partite"), {
                giocatore: nome,
                posizione: pos,
                punteggioFinaleCalcolato: pFinale,
                idPartita: idPartita,
                data: new Date()
            });
        }
        msgSalvataggio.innerText = "Saved!";
        document.getElementById('step-2').classList.add('nascosto');
        document.getElementById('step-1').classList.remove('nascosto');
        aggiornaClassifica();
    } catch (e) {
        msgSalvataggio.innerText = "Fill all fields!";
    }
});

// --- CLASSIFICA E PAGINAZIONE ---
async function aggiornaClassifica() {
    const box = document.getElementById('classifica');
    try {
        const snap = await getDocs(collection(db, "risultati_partite"));
        const stats = {};
        snap.forEach(doc => {
            const d = doc.data();

            if (!stats[d.giocatore]) {
                stats[d.giocatore] = { p: 0, g: 0, storico: [] };
            }
            stats[d.giocatore].p += d.punteggioFinaleCalcolato;
            stats[d.giocatore].g += 1;

            stats[d.giocatore].storico.push({
                posizione: d.posizione || 99,
                timestamp: d.data ? d.data.toMillis() : 0
            });
        });

        arrayClassificaGlobale = Object.keys(stats).map(nome => {
            // ECCO LA RIGA CHE MANCAVA! Definiamo chi è il giocatore
            const giocatore = stats[nome];

            // 1. Ordiniamo lo storico dalla partita più RECENTE alla più vecchia
            giocatore.storico.sort((a, b) => b.timestamp - a.timestamp);

            // 2. Calcolo serie vincente (streak)
            let serieVincenteAttuale = 0;
            for (let i = 0; i < giocatore.storico.length; i++) {
                if (giocatore.storico[i].posizione === 1) {
                    serieVincenteAttuale++;
                } else {
                    break;
                }
            }

            return {
                nome: nome.charAt(0).toUpperCase() + nome.slice(1),
                punti: giocatore.p,
                gare: giocatore.g,
                streak: serieVincenteAttuale
            };
        }).sort((a, b) => b.punti - a.punti);

        paginaCorrente = 1;
        renderizzaTabella();
    } catch (e) {
        console.error("Errore di caricamento:", e); // Utile per vedere l'errore esatto nella console F12
        box.innerHTML = "Loading Error!";
    }
}

function renderizzaTabella() {
    const box = document.getElementById('classifica');
    const paginazione = document.getElementById('paginazione');

    if (arrayClassificaGlobale.length === 0) {
        box.innerHTML = "No data.";
        return;
    }

    paginazione.classList.remove('nascosto');
    const totalePagine = Math.ceil(arrayClassificaGlobale.length / righePerPagina) || 1;
    const inizio = (paginaCorrente - 1) * righePerPagina;
    const fine = inizio + righePerPagina;
    const fette = arrayClassificaGlobale.slice(inizio, fine);

    let html = `<table><tr><th>Pos</th><th>Name</th><th>Pts</th><th>Games</th></tr>`;

    fette.forEach((g, i) => {
        const posizioneAssoluta = inizio + i + 1;
        let stileTesto = "";
        let iconaMedaglia = ""; // Variabile per le medaglie

        // Colori e medaglie del podio
        if (posizioneAssoluta === 1) {
            stileTesto = 'style="color: #D4AF37; font-weight: bold;"';
            iconaMedaglia = " 🥇";
        } else if (posizioneAssoluta === 2) {
            stileTesto = 'style="color: #8a8a8a; font-weight: bold;"';
            iconaMedaglia = " 🥈";
        } else if (posizioneAssoluta === 3) {
            stileTesto = 'style="color: #CD7F32; font-weight: bold;"';
            iconaMedaglia = " 🥉";
        }

        // Generazione del fuoco con contatore
        let htmlContatoreFuoco = '';
        if (g.streak >= 2) {
            htmlContatoreFuoco = `
                <div class="streak-container" title="Current Winning Streak: ${g.streak} matches disputed by ${g.nome}!">
                    <span class="fuoco-animato">🔥</span>
                    <span class="streak-number">${g.streak}</span>
                </div>
            `;
        }

        html += `
            <tr ${stileTesto}>
                <td>${posizioneAssoluta}°${iconaMedaglia}</td> <td>${g.nome}</td> 
                <td>${g.punti}</td>
                <td>${g.gare}${htmlContatoreFuoco}</td> 
            </tr>`;
    });

    // Riempimento righe vuote per altezza fissa
    for (let i = fette.length; i < righePerPagina; i++) {
        html += `<tr><td style="color:transparent">-</td><td>-</td><td>-</td><td>-</td></tr>`;
    }

    box.innerHTML = html + `</table>`;
    document.getElementById('info-pagina').innerText = `Page ${paginaCorrente} / ${totalePagine}`;
    document.getElementById('btn-prev').disabled = (paginaCorrente === 1);
    document.getElementById('btn-next').disabled = (paginaCorrente === totalePagine);
}

document.getElementById('btn-prev').onclick = () => { if (paginaCorrente > 1) { paginaCorrente--; renderizzaTabella(); } };
document.getElementById('btn-next').onclick = () => {
    if (paginaCorrente < Math.ceil(arrayClassificaGlobale.length / righePerPagina)) {
        paginaCorrente++;
        renderizzaTabella();
    }
};