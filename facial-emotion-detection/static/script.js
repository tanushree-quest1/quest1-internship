const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const startBtn = document.getElementById("startBtn");
const resultsDiv = document.getElementById("results");
const dominantEmotion = document.getElementById("dominantEmotion");
const dominantCard = document.getElementById("dominantCard");
const emotionBars = document.getElementById("emotionBars");
const statusEl = document.getElementById("status");
const noCamera = document.getElementById("no-camera");

let cameraActive = false;
let analyzing = false;
const ANALYZE_INTERVAL = 1200; // ms between analyses

const emotionColors = {
    happy: "happy",
    sad: "sad",
    angry: "angry",
    surprise: "surprise",
    fear: "fear",
    disgust: "disgust",
    neutral: "neutral",
};

startBtn.addEventListener("click", async () => {
    if (cameraActive) {
        stopCamera();
        return;
    }
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        });
        video.srcObject = stream;
        cameraActive = true;
        startBtn.textContent = "stop camera";
        startBtn.classList.add("active");
        noCamera.classList.add("hidden");
        statusEl.textContent = "analyzing...";
        video.onloadedmetadata = () => {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            analyzeLoop();
        };
    } catch (err) {
        statusEl.textContent = "camera access denied";
    }
});

function stopCamera() {
    const stream = video.srcObject;
    if (stream) {
        stream.getTracks().forEach((t) => t.stop());
    }
    video.srcObject = null;
    cameraActive = false;
    analyzing = false;
    startBtn.textContent = "start camera";
    startBtn.classList.remove("active");
    noCamera.classList.remove("hidden");
    resultsDiv.classList.add("hidden");
    statusEl.textContent = "";
}

function analyzeLoop() {
    if (!cameraActive) return;
    if (!analyzing) {
        analyzing = true;
        captureAndAnalyze();
    }
}

async function captureAndAnalyze() {
    if (!cameraActive) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = canvas.toDataURL("image/jpeg", 0.8);

    try {
        const res = await fetch("/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image: imageData }),
        });
        const data = await res.json();

        if (data.error && data.dominant_emotion === "no_face") {
            statusEl.textContent = data.error;
            resultsDiv.classList.add("hidden");
        } else if (data.dominant_emotion && data.emotions) {
            statusEl.textContent = "";
            updateUI(data);
        } else if (data.error) {
            statusEl.textContent = data.error;
        }
    } catch (err) {
        statusEl.textContent = "connection error";
    }

    analyzing = false;
    if (cameraActive) {
        setTimeout(analyzeLoop, ANALYZE_INTERVAL);
    }
}

function updateUI(data) {
    resultsDiv.classList.remove("hidden");

    // dominant emotion
    const emo = data.dominant_emotion;
    dominantEmotion.textContent = emo;

    // remove old color class, add new
    dominantEmotion.className = "emotion-value";
    if (emotionColors[emo]) {
        dominantEmotion.classList.add("color-" + emotionColors[emo]);
    }

    // bars
    emotionBars.innerHTML = "";
    const sorted = Object.entries(data.emotions).sort((a, b) => b[1] - a[1]);

    for (const [name, pct] of sorted) {
        const row = document.createElement("div");
        row.className = "bar-row";

        row.innerHTML = `
            <span class="bar-label">${name}</span>
            <div class="bar-track">
                <div class="bar-fill" data-emotion="${name}" style="width: ${pct}%"></div>
            </div>
            <span class="bar-pct">${pct}%</span>
        `;
        emotionBars.appendChild(row);
    }
}
