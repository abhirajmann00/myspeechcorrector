// DOM Elements
const textInput = document.getElementById('textInput');
const listenBtn = document.getElementById('listenBtn');
const practiceBtn = document.getElementById('practiceBtn');
const ttsAudio = document.getElementById('ttsAudio');
const feedbackSection = document.getElementById('feedbackSection');
const loadingOverlay = document.getElementById('loadingOverlay');
const scoreValue = document.getElementById('scoreValue');
const scoreCircle = document.getElementById('scoreCircle');
const scoreTitle = document.getElementById('scoreTitle');
const scoreMessage = document.getElementById('scoreMessage');
const targetTextDisplay = document.getElementById('targetTextDisplay');
const userTextDisplay = document.getElementById('userTextDisplay');
const toastContainer = document.getElementById('toastContainer');

// Settings Elements
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const apiKeyInput = document.getElementById('apiKey');
const apiUrlInput = document.getElementById('apiUrl');
const voiceSelect = document.getElementById('voiceSelect');

// State
let isRecording = false;
let recognition = null;

// Initialize Speech Recognition
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US'; // Default to US English

    recognition.onstart = () => {
        isRecording = true;
        practiceBtn.classList.add('recording');
        practiceBtn.innerHTML = '<i class="fa-solid fa-stop"></i> Stop';
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        analyzePronunciation(textInput.value, transcript);
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        showToast('Microphone error: ' + event.error, 'error');
        stopRecording();
    };

    recognition.onend = () => {
        stopRecording();
    };
} else {
    showToast('Speech recognition not supported in this browser. Try Chrome.', 'error');
    practiceBtn.disabled = true;
}

// Event Listeners
listenBtn.addEventListener('click', handleListen);
practiceBtn.addEventListener('click', toggleRecording);

// Settings Modals
settingsBtn.addEventListener('click', () => settingsModal.classList.remove('hidden'));
closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));
saveSettingsBtn.addEventListener('click', () => {
    settingsModal.classList.add('hidden');
    showToast('Settings saved successfully', 'success');
});

// Functions
function toggleRecording() {
    if (!textInput.value.trim()) {
        showToast('Please enter some text first', 'error');
        return;
    }

    if (isRecording) {
        recognition.stop();
    } else {
        feedbackSection.classList.add('hidden');
        try {
            recognition.start();
        } catch (e) {
            console.error(e);
            showToast('Could not start microphone', 'error');
        }
    }
}

function stopRecording() {
    isRecording = false;
    practiceBtn.classList.remove('recording');
    practiceBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Practice';
}

async function handleListen() {
    const text = textInput.value.trim();
    if (!text) {
        showToast('Please enter some text to listen to.', 'error');
        return;
    }

    const apiKey = apiKeyInput.value.trim();
    let apiUrl = apiUrlInput.value.trim();
    const voice = voiceSelect.value;

    if (!apiKey) {
        showToast('Please provide an IBM Cloud API key in settings.', 'error');
        settingsModal.classList.remove('hidden');
        return;
    }

    // Ensure apiUrl doesn't end with a slash
    if (apiUrl.endsWith('/')) {
        apiUrl = apiUrl.slice(0, -1);
    }

    loadingOverlay.classList.remove('hidden');
    listenBtn.disabled = true;

    try {
        const endpoint = `${apiUrl}/v1/synthesize?voice=${voice}`;
        
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Authorization': 'Basic ' + btoa('apikey:' + apiKey),
                'Content-Type': 'application/json',
                'Accept': 'audio/wav'
            },
            body: JSON.stringify({ text: text })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("IBM API Error:", errorText);
            throw new Error(`API Error ${response.status}: ${errorText.substring(0, 50)}`);
        }

        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        
        ttsAudio.src = audioUrl;
        ttsAudio.play();
        
    } catch (error) {
        console.error('TTS Error:', error);
        showToast(`Failed: ${error.message}`, 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
        listenBtn.disabled = false;
    }
}

// Pronunciation Analysis (Simple Word Matching)
function analyzePronunciation(target, spoken) {
    const cleanWord = (w) => w.toLowerCase().replace(/[.,?!;:()'"]/g, '');
    
    const targetWords = target.split(/\s+/).filter(w => w.trim() !== '').map(cleanWord);
    const spokenWords = spoken.split(/\s+/).filter(w => w.trim() !== '').map(cleanWord);
    
    if (targetWords.length === 0) return;

    let matchCount = 0;
    
    // Simple evaluation logic for demo purposes
    // In a real app, you'd use phoneme-level confidence scores from IBM STT or Azure
    const formattedTarget = [];
    const formattedSpoken = [];

    // Map spoken words to target words to see what matched
    targetWords.forEach(tWord => {
        if (spokenWords.includes(tWord)) {
            matchCount++;
            formattedTarget.push(`<span class="word-match">${tWord}</span>`);
            // Remove the matched word to handle duplicates
            const idx = spokenWords.indexOf(tWord);
            if (idx > -1) spokenWords.splice(idx, 1);
        } else {
            formattedTarget.push(`<span class="word-miss">${tWord}</span>`);
        }
    });

    // Any remaining spoken words are extra
    spokenWords.forEach(sWord => {
        formattedSpoken.push(`<span class="word-extra">${sWord}</span>`);
    });

    // Calculate Score
    const score = Math.round((matchCount / targetWords.length) * 100);
    
    displayFeedback(score, target, spoken);
}

function displayFeedback(score, target, spoken) {
    feedbackSection.classList.remove('hidden');
    
    // Animate Score
    let currentScore = 0;
    const duration = 1000;
    const interval = 20;
    const step = (score / (duration / interval));
    
    const counter = setInterval(() => {
        currentScore += step;
        if (currentScore >= score) {
            currentScore = score;
            clearInterval(counter);
        }
        scoreValue.textContent = Math.round(currentScore);
    }, interval);

    // Update Circle Stroke
    setTimeout(() => {
        scoreCircle.style.strokeDasharray = `${score}, 100`;
        if (score >= 90) {
            scoreCircle.style.stroke = 'var(--success)';
            scoreTitle.textContent = 'Excellent!';
            scoreMessage.textContent = 'Your pronunciation is near perfect.';
        } else if (score >= 70) {
            scoreCircle.style.stroke = 'var(--warning)';
            scoreTitle.textContent = 'Good Job!';
            scoreMessage.textContent = 'You are getting there. Keep practicing!';
        } else {
            scoreCircle.style.stroke = 'var(--danger)';
            scoreTitle.textContent = 'Needs Practice';
            scoreMessage.textContent = 'Listen to the AI again and try to mimic it.';
        }
    }, 100);

    // Update Text Displays
    targetTextDisplay.innerHTML = target;
    userTextDisplay.innerHTML = spoken || "<em>(No speech detected)</em>";
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'error') icon = 'fa-circle-exclamation';
    if (type === 'success') icon = 'fa-check-circle';

    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    
    toastContainer.appendChild(toast);
    
    // Remove after animation (3.3s total)
    setTimeout(() => {
        toast.remove();
    }, 3500);
}
