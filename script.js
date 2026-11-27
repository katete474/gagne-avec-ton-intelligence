// GAGNE AVEC TON INTELLIGENCE

const banque = [
    {q:"Combien font 8 × 7 ?",r:["54","56","64","48"],c:1},
    {q:"Quelle est la capitale de la RDC ?",r:["Kinshasa","Mbuji-Mayi","Lubumbashi","Goma"],c:0},
    {q:"Combien de côtés possède un hexagone ?",r:["5","6","7","8"],c:1},
    {q:"Quel organe pompe le sang ?",r:["Poumon","Foie","Cœur","Rein"],c:2},
    {q:"Combien font 100 ÷ 4 ?",r:["20","25","30","40"],c:1},
    {q:"Quelle planète est appelée planète rouge ?",r:["Vénus","Mars","Jupiter","Saturne"],c:1},
    {q:"Combien font 12 × 12 ?",r:["124","144","132","154"],c:1},
    {q:"Quel est le plus grand océan ?",r:["Atlantique","Indien","Pacifique","Arctique"],c:2},
    {q:"Combien de minutes dans 2 heures ?",r:["60","100","120","180"],c:2},
    {q:"Quel gaz est indispensable à notre respiration ?",r:["Oxygène","Azote","Hydrogène","CO2"],c:0}
];

let questions = [];
let numero = 0;
let score = 0;
let temps;
let secondes = 10;
let termine = false;

function commencer() {
    clearInterval(temps);

    questions = [...banque]
        .sort(() => Math.random() - 0.5)
        .slice(0, 5);

    numero = 0;
    score = 0;
    termine = false;

    document.getElementById("resultat").innerHTML = "";

    afficher();
}

function afficher() {
    clearInterval(temps);

    secondes = 10;

    document.getElementById("timer").innerHTML = secondes;

    document.getElementById("progression").innerHTML =
        "Question " + (numero + 1) + " / 5";

    document.getElementById("question").innerHTML =
        questions[numero].q;

    let html = "";

    questions[numero].r.forEach((rep, i) => {
        html += `
            <button class="option"
            onclick="repondre(${i})">
            ${rep}
            </button>
        `;
    });

    document.getElementById("reponses").innerHTML = html;

    temps = setInterval(() => {
        secondes--;

        document.getElementById("timer").innerHTML = secondes;

        if (secondes <= 0) {
            clearInterval(temps);
            suivant();
        }
    }, 1000);
}

function repondre(i) {
    if (termine) return;

    clearInterval(temps);

    if (i === questions[numero].c) {
        score++;
    }

    suivant();
}

function suivant() {
    if (termine) return;

    numero++;

    if (numero < 5) {
        afficher();
    } else {
        terminer();
    }
}

function terminer() {
    termine = true;

    clearInterval(temps);

    document.getElementById("timer").innerHTML = "";

    document.getElementById("question").innerHTML =
        "🏁 Partie terminée !";

    document.getElementById("reponses").innerHTML = "";

    let mise = Number(document.getElementById("mise").value);

    let gain = score === 5 ? mise * 2 : 0;

    document.getElementById("resultat").innerHTML =
        "Bonnes réponses : " + score + "/5<br>" +
        (score === 5
            ? "🏆 Gain virtuel : " + gain + " FC"
            : "Dommage ! Gain virtuel : 0 FC");
                                 }
