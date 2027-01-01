"""
Finds the face in every large player photo, so What If can frame it. Writes src/data/faces.json.

Run it after adding or swapping a photo:
  pip install --no-deps opencv-python-headless numpy mtcnn-opencv
  python3 scripts/find-faces.py

It only looks at photos that are new or changed. If it finds no face or the wrong one, write the numbers into
faces.json yourself: they stay until the photo changes. Look at the result on /what-if before you push.
"""
import glob, hashlib, json, os, sys, types

# The detector asks for a module that newer versions of Python no longer have, and never uses it.
sys.modules.setdefault("imghdr", types.SimpleNamespace(what=lambda *_: None))
import cv2
from mtcnn_cv2 import MTCNN

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FILE = os.path.join(ROOT, "src/data/faces.json")
WIDTH, HEIGHT = 600, 480

old = json.load(open(FILE)) if os.path.exists(FILE) else {}
faces, detector = {}, None
for path in sorted(glob.glob(os.path.join(ROOT, "public/players/*-large.jpg"))):
    player = os.path.basename(path)[: -len("-large.jpg")]
    photo = hashlib.sha256(open(path, "rb").read()).hexdigest()[:8]
    if old.get(player, {}).get("photo") == photo:
        faces[player] = old[player]
        continue
    detector = detector or MTCNN()
    image = cv2.resize(cv2.imread(path), (WIDTH, HEIGHT), interpolation=cv2.INTER_AREA)
    found = [f for f in detector.detect_faces(cv2.cvtColor(image, cv2.COLOR_BGR2RGB)) if f["confidence"] > 0.8]
    if not found:
        print(f"No face found in {os.path.relpath(path, ROOT)}. Add it to faces.json by hand.")
        continue
    x, y, w, h = max((f["box"] for f in found), key=lambda box: box[3])
    percent = lambda part, whole: round(min(max(part / whole, 0), 1) * 100)
    faces[player] = {"x": percent(x + w / 2, WIDTH), "top": percent(y, HEIGHT), "chin": percent(y + h, HEIGHT), "photo": photo}

rows = ",\n".join(f"  {json.dumps(player)}: {json.dumps(face)}" for player, face in sorted(faces.items()))
open(FILE, "w").write("{\n" + rows + "\n}\n")
print(f"{len(faces)} faces in faces.json.")
