// GAGNE AVEC TON INTELLIGENCE

const questions = [
    {
        question: "Quelle est la capitale de la RDC ?",
        reponses: ["Kinshasa", "Lubumbashi", "Mbuji-Mayi"],
        correcte: 0
    },
    {
        question: "Combien font 5 + 7 ?",
        reponses: ["10", "12", "15"],
        correcte: 1
    },
    {
        question: "Quelle planète est appelée la planète rouge ?",
        reponses: ["Jupiter", "Mars", "Vénus"],
        correcte: 1
    }
];

let numeroQuestion = 0;
let score = 0;

function afficherQuestion() {
    const questionActuelle = questions[numeroQuestion];

    console.log(questionActuelle.question);

    questionActuelle.reponses.forEach((reponse, index) => {
        console.log(index + 1 + ". " + reponse);
    });
}

function verifierReponse(reponseChoisie) {
    const questionActuelle = questions[numeroQuestion];

    if (reponseChoisie === questionActuelle.correcte) {
        score++;
        console.log("Bonne réponse !");
    } else {
        console.log("Mauvaise réponse !");
    }

    numeroQuestion++;

    if (numeroQuestion < questions.length) {
        afficherQuestion();
    } else {
        console.log("Partie terminée !");
        console.log("Ton score : " + score + "/" + questions.length);
    }
}

afficherQuestion();
