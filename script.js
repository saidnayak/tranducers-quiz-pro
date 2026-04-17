const rawQuestions = [
    {
        question: "A thermistor shows no output change. Why?",
        options: ["Damaged", "No external power", "High temp", "Constant resistance"],
        answerIndex: 3 // D -> Constant resistance
    },
    {
        question: "Why is thermocouple used in high temperature?",
        options: ["Sensitive", "Wide range", "Linear", "Small"],
        answerIndex: 1 // B -> Wide range
    },
    {
        question: "NTC thermistor: temperature increases → ?",
        options: ["Resistance increases", "Resistance decreases", "No change", "Zero"],
        answerIndex: 1 // B -> Resistance decreases
    },
    {
        question: "Why piezoelectric cannot measure static force?",
        options: ["High voltage", "Only dynamic response", "Needs magnet", "Linear"],
        answerIndex: 1 // B -> Only dynamic response
    },
    {
        question: "If both junctions same temperature?",
        options: ["Max voltage", "Zero voltage", "Constant", "Infinite"],
        answerIndex: 1 // B -> Zero voltage
    },
    {
        question: "Hall effect output depends on?",
        options: ["Temperature", "Pressure", "Magnetic field", "Light"],
        answerIndex: 2 // C -> Magnetic field
    },
    {
        question: "Which is passive transducer?",
        options: ["Thermocouple", "Piezo", "Thermistor", "Hall"],
        answerIndex: 2 // C -> Thermistor
    },
    {
        question: "Why amplifier used in piezoelectric?",
        options: ["Reduce R", "Small output", "Linear", "Noise"],
        answerIndex: 1 // B -> Small output
    },
    {
        question: "Which is non-linear?",
        options: ["Thermocouple", "Hall", "Thermistor", "Piezo"],
        answerIndex: 2 // C -> Thermistor
    },
    {
        question: "Which needs no external power?",
        options: ["Thermistor", "Thermocouple", "Hall", "LDR"],
        answerIndex: 1 // B -> Thermocouple
    }
];

// --- State Variables ---
let questions = [];
let currentQuestionIndex = 0;
let score = 0;
let correctAnswers = 0;
let wrongAnswers = 0;
let timer;
const TIME_LIMIT = 15;
let timeLeft = TIME_LIMIT;
let isAcceptingAnswers = false;
let userAnswers = []; // For review mode
let highScore = localStorage.getItem('transducersQuizHighScore') || 0;

// --- Audio Generation using Web Audio API for 0 dependencies ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(frequency, type, duration) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + duration);
}

function playCorrectSound() {
    playTone(600, 'sine', 0.1);
    setTimeout(() => playTone(800, 'sine', 0.2), 100);
}

function playWrongSound() {
    playTone(300, 'triangle', 0.1);
    setTimeout(() => playTone(250, 'triangle', 0.3), 150);
}

// --- DOM Elements ---
const screens = {
    start: document.getElementById('start-screen'),
    quiz: document.getElementById('quiz-screen'),
    end: document.getElementById('end-screen'),
    review: document.getElementById('review-screen')
};

const UI = {
    startBtn: document.getElementById('start-btn'),
    homeHighScore: document.getElementById('home-high-score'),

    // Quiz UI
    questionNum: document.getElementById('question-number'),
    scoreLive: document.getElementById('score-live'),
    progressBar: document.getElementById('progress-bar'),
    questionText: document.getElementById('question-text'),
    optionsContainer: document.getElementById('options-container'),
    timeLeft: document.getElementById('time-left'),
    timerPath: document.getElementById('timer-path'),
    timerContainer: document.getElementById('timer-container'),

    // End UI
    resultTitle: document.getElementById('result-title'),
    finalScoreText: document.getElementById('final-score-text'),
    newHighScoreBadge: document.getElementById('new-high-score-badge'),
    summaryCorrect: document.getElementById('summary-correct'),
    summaryWrong: document.getElementById('summary-wrong'),
    summaryAccuracy: document.getElementById('summary-accuracy'),
    restartBtn: document.getElementById('restart-btn'),
    reviewBtn: document.getElementById('review-btn'),
    resultIcon: document.getElementById('result-icon'),

    // Review UI
    closeReviewBtn: document.getElementById('close-review-btn'),
    reviewList: document.getElementById('review-list'),
    reviewRestartBtn: document.getElementById('review-restart-btn'),

    // Theme
    themeBtn: document.getElementById('theme-btn'),
    themeIcon: document.getElementById('theme-icon')
};

// --- Initialization ---
function init() {
    UI.homeHighScore.innerHTML = `<i class="fa-solid fa-trophy"></i> High Score: ${highScore}%`;

    // Event Listeners
    UI.startBtn.addEventListener('click', startQuiz);
    UI.restartBtn.addEventListener('click', startQuiz);
    UI.reviewBtn.addEventListener('click', openReview);
    UI.closeReviewBtn.addEventListener('click', () => switchScreen('end'));
    UI.reviewRestartBtn.addEventListener('click', startQuiz);
    UI.themeBtn.addEventListener('click', toggleTheme);

    document.addEventListener('keydown', handleKeyboard);

    // Initial Theme
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

// --- Theme Logic ---
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    if (theme === 'dark') {
        UI.themeIcon.className = 'fa-solid fa-sun';
    } else {
        UI.themeIcon.className = 'fa-solid fa-moon';
    }
}

// --- Utility Functions ---
function shuffleArray(array) {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
}

function switchScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    screens[screenName].classList.add('active');
}

// --- Preparation ---
function prepareQuestions() {
    // Deep copy and shuffle questions
    let shuffledQuestions = shuffleArray(rawQuestions);

    // Map with shuffled options while remembering the correct answer
    questions = shuffledQuestions.map(q => {
        const correctText = q.options[q.answerIndex];
        const shuffledOptions = shuffleArray(q.options);
        const newCorrectIndex = shuffledOptions.indexOf(correctText);

        return {
            question: q.question,
            options: shuffledOptions,
            correctIndex: newCorrectIndex,
            correctText: correctText
        };
    });
}

// --- Core Quiz Logic ---
function startQuiz() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    prepareQuestions();
    currentQuestionIndex = 0;
    score = 0;
    correctAnswers = 0;
    wrongAnswers = 0;
    userAnswers = [];

    UI.scoreLive.innerText = `Score: ${score}`;
    UI.newHighScoreBadge.style.display = 'none';

    switchScreen('quiz');
    loadQuestion();
}

function loadQuestion() {
    if (currentQuestionIndex >= questions.length) {
        return endQuiz();
    }

    const currentQ = questions[currentQuestionIndex];
    UI.questionNum.innerText = `Question ${currentQuestionIndex + 1}/${questions.length}`;
    UI.progressBar.style.width = `${((currentQuestionIndex) / questions.length) * 100}%`;
    UI.questionText.innerText = currentQ.question;

    UI.optionsContainer.innerHTML = '';
    const letters = ['A', 'B', 'C', 'D'];

    currentQ.options.forEach((opt, index) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = `
            <div class="option-text">
                <span class="option-letter">${letters[index]}</span>
                <span>${opt}</span>
            </div>
            <i class="fa-solid fa-circle-check option-icon"></i>
        `;
        btn.addEventListener('click', () => selectAnswer(index));
        UI.optionsContainer.appendChild(btn);
    });

    isAcceptingAnswers = true;
    startTimer();
}

function startTimer() {
    clearInterval(timer);
    timeLeft = TIME_LIMIT;
    UI.timeLeft.innerText = timeLeft;
    UI.timerPath.style.strokeDashoffset = "0";
    UI.timerContainer.classList.remove('timer-warning', 'timer-danger');

    timer = setInterval(() => {
        timeLeft--;
        UI.timeLeft.innerText = timeLeft;

        // Update SVG Path
        const offset = 283 - (timeLeft / TIME_LIMIT) * 283;
        UI.timerPath.style.strokeDashoffset = offset;

        if (timeLeft <= 5 && timeLeft > 2) {
            UI.timerContainer.classList.add('timer-warning');
        } else if (timeLeft <= 2) {
            UI.timerContainer.classList.remove('timer-warning');
            UI.timerContainer.classList.add('timer-danger');
        }

        if (timeLeft <= 0) {
            clearInterval(timer);
            handleTimeOut();
        }
    }, 1000);
}

function handleTimeOut() {
    isAcceptingAnswers = false;
    wrongAnswers++;
    playWrongSound();

    const currentQ = questions[currentQuestionIndex];
    userAnswers.push({
        question: currentQ.question,
        selected: "Timeout (None)",
        correct: currentQ.correctText,
        isCorrect: false
    });

    const options = UI.optionsContainer.children;
    Array.from(options).forEach((opt, idx) => {
        opt.disabled = true;
        if (idx === currentQ.correctIndex) {
            opt.classList.add('correct');
        }
    });

    setTimeout(() => {
        currentQuestionIndex++;
        loadQuestion();
    }, 1500);
}

function selectAnswer(selectedIndex) {
    if (!isAcceptingAnswers) return;
    isAcceptingAnswers = false;
    clearInterval(timer);

    const currentQ = questions[currentQuestionIndex];
    const isCorrect = selectedIndex === currentQ.correctIndex;
    const options = UI.optionsContainer.children;

    userAnswers.push({
        question: currentQ.question,
        selected: currentQ.options[selectedIndex],
        correct: currentQ.correctText,
        isCorrect: isCorrect
    });

    // Disable all options
    Array.from(options).forEach(opt => opt.disabled = true);

    if (isCorrect) {
        options[selectedIndex].classList.add('correct');
        score += 10;
        correctAnswers++;
        UI.scoreLive.innerText = `Score: ${score}`;
        playCorrectSound();
    } else {
        options[selectedIndex].classList.add('wrong');
        options[selectedIndex].querySelector('.option-icon').className = "fa-solid fa-circle-xmark option-icon";
        options[currentQ.correctIndex].classList.add('correct');
        wrongAnswers++;
        playWrongSound();
    }

    setTimeout(() => {
        currentQuestionIndex++;
        loadQuestion();
    }, 1200);
}

function endQuiz() {
    UI.progressBar.style.width = `100%`;
    switchScreen('end');

    const maxScore = questions.length * 10;
    const percentage = Math.round((score / maxScore) * 100);

    UI.finalScoreText.innerText = `${percentage}%`;
    UI.summaryCorrect.innerText = correctAnswers;
    UI.summaryWrong.innerText = wrongAnswers;
    UI.summaryAccuracy.innerText = `${percentage}%`;

    // Performance Message
    if (percentage >= 90) {
        UI.resultTitle.innerText = "Excellent Job!";
        UI.resultIcon.innerHTML = `<i class="fa-solid fa-crown"></i>`;
    } else if (percentage >= 70) {
        UI.resultTitle.innerText = "Good Performance!";
        UI.resultIcon.innerHTML = `<i class="fa-solid fa-thumbs-up"></i>`;
    } else {
        UI.resultTitle.innerText = "Needs Improvement";
        UI.resultIcon.innerHTML = `<i class="fa-solid fa-book"></i>`;
    }

    // High Score Logic
    if (percentage > highScore) {
        highScore = percentage;
        localStorage.setItem('transducersQuizHighScore', highScore);
        UI.newHighScoreBadge.style.display = 'inline-block';
        UI.homeHighScore.innerHTML = `<i class="fa-solid fa-trophy"></i> High Score: ${highScore}%`;
        triggerConfetti();
    }
}

// --- Keyboard Support ---
function handleKeyboard(e) {
    if (!isAcceptingAnswers || !screens.quiz.classList.contains('active')) return;

    const keyMap = {
        '1': 0, '2': 1, '3': 2, '4': 3
    };

    if (keyMap[e.key] !== undefined) {
        if (keyMap[e.key] < questions[currentQuestionIndex].options.length) {
            selectAnswer(keyMap[e.key]);
        }
    }
}

// --- Review Mode ---
function openReview() {
    switchScreen('review');
    UI.reviewList.innerHTML = '';

    userAnswers.forEach((ans, i) => {
        const item = document.createElement('div');
        item.className = 'review-item';

        item.innerHTML = `
            <div class="review-question">${i + 1}. ${ans.question}</div>
            <div class="review-answer ${ans.isCorrect ? 'correct' : 'incorrect'}">
                <span><strong>Your Answer:</strong> ${ans.selected}</span>
                ${!ans.isCorrect ? `<span><strong>Correct Answer:</strong> ${ans.correct}</span>` : ''}
            </div>
        `;
        UI.reviewList.appendChild(item);
    });
}

// --- Confetti ---
function triggerConfetti() {
    if (window.confetti) {
        var duration = 3000;
        var end = Date.now() + duration;

        (function frame() {
            confetti({
                particleCount: 5,
                angle: 60,
                spread: 55,
                origin: { x: 0 },
                colors: ['#667eea', '#764ba2', '#ff9a9e', '#fecfef']
            });
            confetti({
                particleCount: 5,
                angle: 120,
                spread: 55,
                origin: { x: 1 },
                colors: ['#667eea', '#764ba2', '#ff9a9e', '#fecfef']
            });

            if (Date.now() < end) {
                requestAnimationFrame(frame);
            }
        }());
    }
}

// Start app
document.addEventListener('DOMContentLoaded', init);
