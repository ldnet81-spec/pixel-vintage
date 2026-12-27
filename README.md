# Pixel Vintage

**Come riutilizzare un vecchio smartphone:** lo appoggi sulla scrivania e diventa un assistente vocale con occhi e bocca a pixel.

*Turn an old Android phone into a voice assistant with a pixel face. It is a plain web page that runs in Chrome and uses the free tier of the Gemini API. The interface and the voice are in Italian.*

<p>
  <img src="docs/volto.png" width="240" alt="Volto sorridente a pixel gialli che dice: Ciao! Sto benissimo, grazie. E tu?">
  <img src="docs/scrivania.png" width="240" alt="Modalità scrivania con volto, ora, data, meteo e un timer attivo">
</p>

## Cosa sa fare

- **Conversare a voce** in italiano, con sei caratteri pronti o uno scritto da te. Il volto cambia espressione mentre parla.
- **Cercare online** notizie, informazioni e meteo.
- **Riconoscere oggetti** e leggere testi con la fotocamera.
- **Ricordare** quello che gli racconti. I ricordi si cancellano dalle impostazioni.
- **Impostare timer e promemoria**, che suonano solo a pagina aperta.
- **Fare da orologio** con il meteo quando non lo usi, e dormire di notte.
- **Giocare** a quiz, indovinelli e "indovina l'oggetto".
- **Tradurre** a voce in dieci lingue.

Si ferma quando dici "stop".

## Cosa serve

- Un telefono Android con Chrome 116 o successivo, microfono e connessione a internet. Il progetto è nato su un Google Pixel 7a; altri modelli non sono stati provati.
- Una chiave gratuita di Google Gemini, da creare su [Google AI Studio](https://aistudio.google.com/apikey).
- Facoltativa: una chiave gratuita di [Tavily](https://app.tavily.com), per ricerche web più complete. Senza, l'assistente usa soprattutto i titoli di Google News e Wikipedia.

## Prepara il vecchio telefono

1. Salva le foto e i dati che vuoi tenere, poi ripristina il telefono alle impostazioni di fabbrica.
2. Installa gli aggiornamenti disponibili di Android e di Chrome.
3. Controlla la batteria. Se è gonfia o il telefono scalda molto, non usarlo.
4. Appoggialo su un supporto, vicino a una presa: lo schermo resta acceso mentre la pagina è aperta.

## Metti online la tua copia

Chrome concede microfono e fotocamera solo alle pagine `https` o a `localhost`, quindi per usarla sul telefono la pagina va pubblicata.

1. Fai un fork di questo repository.
2. Su [Vercel](https://vercel.com/new) importa il fork. Non servono comandi di build né variabili d'ambiente.
3. Apri l'indirizzo ottenuto con Chrome sul telefono e tocca il volto.
4. Incolla la chiave Gemini, premi "Prova la chiave" e poi "Salva".
5. Tocca di nuovo il volto, consenti il microfono e parla.
6. Dal menu di Chrome scegli "Aggiungi a schermata Home" per aprirlo come un'app.

Funziona anche su altri servizi per siti statici, ma senza la funzione `api/notizie.mjs`: in quel caso mancano i titoli di Google News.

### Provarlo sul computer

```sh
python3 -m http.server 8000
```

Poi apri `http://localhost:8000` in Chrome. Anche qui mancano i titoli di Google News.

## Chiavi e privacy

- **Chiavi:** restano nel browser del telefono e vengono inviate solo al servizio a cui appartengono. Non scriverle mai nel codice.
- **Gemini:** riceve domande, ricordi e foto. Con il piano gratuito Google può usarli per migliorare i suoi prodotti, quindi non dire dati riservati e non inquadrare documenti o altre persone.
- **Voce:** l'audio passa dal riconoscimento vocale di Chrome.
- **Ricerche e meteo:** le ricerche vanno a Tavily, Google News e Wikipedia, i nomi delle città a Open-Meteo.

## Com'è fatto

HTML, CSS e JavaScript senza dipendenze e senza build.

| File | Contenuto |
| --- | --- |
| `face.js` | Disegno e animazione del volto |
| `core.js` | Stato, voce, ascolto, "stop" e chiamata per nome |
| `app.js` | Istruzioni per Gemini, giochi e impostazioni |
| `life.js` | Memoria, avvisi, orologio e traduttore |
| `gemini.js` | Chiamate a Gemini e scelta del modello |
| `tools.js` | Ricerca online e meteo |
| `camera.js` | Foto con conto alla rovescia |
| `keys.js` | Salvataggio delle chiavi sul telefono |
| `sw.js` | Copia locale della pagina se manca la rete |
| `api/notizie.mjs` | Funzione Vercel che legge Google News |

## Contribuire

Segnalazioni e proposte sono benvenute. Se lo provi su un altro telefono, apri una issue con modello, versione di Android e cosa funziona o non funziona. Non incollare mai le tue chiavi.

## Licenza

Il codice è distribuito con licenza [MIT](LICENSE). I caratteri hanno la licenza SIL Open Font License 1.1: [Pixelify Sans](licenses/Pixelify-Sans-OFL.txt) (`pixel.woff2`) e [Silkscreen](licenses/Silkscreen-OFL.txt) (`digits.woff2`).

Progetto indipendente, non affiliato a Google. Google Pixel, Gemini e Chrome sono marchi di Google LLC.
