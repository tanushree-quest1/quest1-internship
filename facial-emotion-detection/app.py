import cv2
import base64
import numpy as np
from flask import Flask, render_template, jsonify, request
from deepface import DeepFace

app = Flask(__name__)

# Cache the model on first load
_model_loaded = False

def ensure_model():
    global _model_loaded
    if not _model_loaded:
        DeepFace.build_model("Emotion")
        _model_loaded = True

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/analyze", methods=["POST"])
def analyze():
    data = request.get_json()
    if not data or "image" not in data:
        return jsonify({"error": "No image provided"}), 400

    try:
        # Decode base64 image from frontend
        img_data = data["image"].split(",")[1]
        img_bytes = base64.b64decode(img_data)
        np_arr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        if frame is None:
            return jsonify({"error": "Could not decode image"}), 400

        ensure_model()

        result = DeepFace.analyze(
            frame,
            actions=["emotion"],
            enforce_detection=True,
            silent=True,
        )

        # DeepFace may return a list or dict depending on faces found
        if isinstance(result, list):
            result = result[0]

        emotions = result.get("emotion", {})
        dominant = result.get("dominant_emotion", "unknown")

        # Round values for cleanliness
        emotions = {k: round(v, 1) for k, v in emotions.items()}

        return jsonify({
            "dominant_emotion": dominant,
            "emotions": emotions,
        })

    except ValueError:
        # No face detected
        return jsonify({
            "dominant_emotion": "no_face",
            "emotions": {},
            "error": "No face detected. Please face the camera.",
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(debug=True, port=5000)
