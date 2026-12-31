import hashlib
import json
import re
import threading
from pathlib import Path
from typing import Dict, List, Optional

import joblib
import numpy as np
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, brier_score_loss, f1_score, precision_score,recall_score, roc_auc_score)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).parent
MODEL_DIR = ROOT / "models"
CSV_PATH = ROOT / "data" / "training_profiles.csv"
SEED = 42

_lock = threading.Lock()
_state: Dict[str, dict] = {}

# ---------------------------------------------------------------------------------------------
# Skill vocabulary for the matcher (aliases are what people actually write on a resume)
# ---------------------------------------------------------------------------------------------
ALIASES: Dict[str, List[str]] = {
    "Python": ["python", "python3", "pandas", "numpy", "jupyter", "django", "flask", "fastapi"],
    "SQL": ["sql", "mysql", "postgresql", "postgres", "sqlite", "t-sql", "pl/sql"],
    "Excel": ["excel", "microsoft excel", "spreadsheets", "pivot tables", "vlookup", "google sheets"],
    "Statistics": ["statistics", "statistical analysis", "hypothesis testing", "regression analysis", "probability", "a/b testing"],
    "Data Visualization": ["data visualization", "data visualisation", "tableau", "power bi", "matplotlib", "seaborn", "plotly"],
    "Machine Learning": ["machine learning", "scikit-learn", "sklearn", "tensorflow", "pytorch", "deep learning", "neural networks", "nlp"],
    "JavaScript": ["javascript", "js", "es6", "typescript", "ecmascript"],
    "React": ["react", "reactjs", "react.js", "redux", "next.js", "react hooks"],
    "Node.js": ["node.js", "nodejs", "node", "expressjs", "express.js", "npm"],
    "HTML/CSS": ["html", "css", "html5", "css3", "html/css", "sass", "tailwind", "bootstrap", "responsive design"],
    "Databases": ["databases", "database design", "mongodb", "mongo", "nosql", "firebase", "dbms", "rdbms"],
    "Git": ["git", "github", "gitlab", "version control", "pull requests"],
    "Mobile Development": ["mobile development", "android", "ios", "react native", "flutter", "expo", "kotlin", "swift"],
    "UI Design": ["ui design", "ui/ux", "figma", "wireframes", "prototyping", "user interface", "ux design", "adobe xd"],
    "Networking": ["networking", "tcp/ip", "dns", "subnetting", "cisco", "wireshark"],
    "Security Basics": ["cybersecurity", "cyber security", "security", "penetration testing", "owasp", "encryption", "vulnerability", "firewall"],
    "Linux": ["linux", "ubuntu", "bash", "shell scripting", "unix", "command line"],
    "Communication": ["communication", "presentation", "teamwork", "public speaking", "leadership", "collaboration"],
    "Problem Solving": ["problem solving", "algorithms", "data structures", "dsa", "competitive programming", "leetcode", "debugging"],
}

RISK_FEATURES = ["streak_now", "missed_last_7", "days_since_last", "completion_rate_14d", "avg_quiz_score", "hours_per_day"]
RISK_LABELS = {
    "streak_now": "Current streak",
    "missed_last_7": "Missed days (last 7)",
    "days_since_last": "Days since last mission",
    "completion_rate_14d": "Completion rate (14 days)",
    "avg_quiz_score": "Average quiz score",
    "hours_per_day": "Planned study hours/day",
}
RISK_BOUNDS = {
    "streak_now": (0, 14), "missed_last_7": (0, 7), "days_since_last": (1, 14),
    "completion_rate_14d": (0.0, 1.0), "avg_quiz_score": (0.0, 1.0), "hours_per_day": (0.5, 8.0),
}


def feature_list(careers: dict) -> List[str]:
    return sorted({s for c in careers.values() for s in c["skills"]})


def _fingerprint(careers: dict) -> str:
    blob = json.dumps({k: v["skills"] for k, v in sorted(careers.items())}, sort_keys=True)
    return hashlib.sha1(blob.encode()).hexdigest()[:12]


# ---------------------------------------------------------------------------------------------
# 1. Career recommender (RandomForest)
# ---------------------------------------------------------------------------------------------
def synth_career_data(careers: dict, features: List[str], n: int = 6000, seed: int = SEED):
    """Simulate students: each aims at a career, reaches a random fraction of its requirements, has a general
    ability offset, noisy levels on unrelated skills, and 15% are cross-trained in a second career."""
    rng = np.random.default_rng(seed)
    names = list(careers)
    X = np.zeros((n, len(features)))
    y = []
    for i in range(n):
        c = names[rng.integers(len(names))]
        req = careers[c]["skills"]
        ability = rng.normal(0, 0.55)
        maturity = rng.uniform(0.35, 1.1)
        hybrid = None
        if rng.random() < 0.15:
            others = [x for x in names if x != c]
            hybrid = careers[others[rng.integers(len(others))]]["skills"]
        for j, skill in enumerate(features):
            if skill in req:
                lvl = req[skill] * maturity + ability + rng.normal(0, 0.9)
            else:
                lvl = rng.choice([0, 0, 0, 1, 1, 2, 3]) * rng.uniform(0.5, 1.2) + 0.4 * ability + rng.normal(0, 0.5)
            if hybrid and skill in hybrid:
                lvl = max(lvl, hybrid[skill] * maturity * 0.75 + rng.normal(0, 0.6))
            X[i, j] = min(5, max(0, int(np.rint(lvl))))
        y.append(c)
    return X, np.array(y)


def _load_csv(features: List[str], careers: dict):
    if not CSV_PATH.exists():
        return None
    import csv
    with CSV_PATH.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    if not rows or "career" not in rows[0]:
        return None
    X, y = [], []
    for r in rows:
        if r["career"] not in careers:
            continue
        X.append([min(5.0, max(0.0, float(r.get(s) or 0))) for s in features])
        y.append(r["career"])
    return (np.array(X), np.array(y)) if len(set(y)) >= 2 and len(y) >= 50 else None


def _new_rf(n_jobs=-1):
    return RandomForestClassifier(n_estimators=150, max_depth=14, min_samples_leaf=2, random_state=SEED, n_jobs=n_jobs)


def train_career_model(careers: dict) -> dict:
    features = feature_list(careers)
    real = _load_csv(features, careers)
    X, y = real if real else synth_career_data(careers, features)
    source = "csv" if real else "synthetic"
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
    probe = _new_rf().fit(Xtr, ytr)
    pred = probe.predict(Xte)
    cv = cross_val_score(_new_rf(), X, y, cv=StratifiedKFold(5, shuffle=True, random_state=SEED))
    model = _new_rf().fit(X, y)  # final model uses all data; metrics above come from the held-out split / CV
    imp = sorted(zip(features, model.feature_importances_), key=lambda t: -t[1])[:6]
    card = {
        "id": "career_rf",
        "name": "Career recommender",
        "task": "Classification: which of the careers fits the learner's skill profile",
        "algorithm": "RandomForestClassifier (150 trees, max depth 14)",
        "dataSource": source,
        "samples": int(len(y)),
        "inputs": f"{len(features)} skill levels (0-5)",
        "outputs": f"{len(careers)} career probabilities",
        "metrics": {
            "holdout accuracy": f"{accuracy_score(yte, pred) * 100:.1f}%",
            "macro F1": f"{f1_score(yte, pred, average='macro'):.3f}",
            "5-fold CV accuracy": f"{cv.mean() * 100:.1f}% ± {cv.std() * 100:.1f}",
        },
        "topFeatures": [{"feature": f, "importance": round(float(v) * 100, 1)} for f, v in imp],
        "note": ("Trained on a real CSV." if real else
                 "Synthetic training data generated from the role requirements, so accuracy shows how well the model learned "
                 "those patterns, not how well it predicts real hiring. Add data/training_profiles.csv to train on real profiles."),
    }
    return {"model": model, "features": features, "card": card}


def career_match(levels: Dict[str, int], top: int = 3) -> dict:
    m = _state["career"]
    rf, feats = m["model"], m["features"]
    x = np.array([[float(levels.get(f, 0)) for f in feats]])
    proba = rf.predict_proba(x)[0]
    order = np.argsort(-proba)
    classes = rf.classes_
    best = int(order[0])
    base = float(proba[best])
    # Local explanation by occlusion: how much does the top probability drop if one skill is set to 0?
    drivers = []
    for j, f in enumerate(feats):
        if x[0, j] <= 0:
            continue
        x2 = x.copy()
        x2[0, j] = 0
        delta = base - float(rf.predict_proba(x2)[0][best])
        drivers.append({"skill": f, "level": int(x[0, j]), "influence": round(delta * 100, 1)})
    drivers.sort(key=lambda d: -abs(d["influence"]))
    return {
        "predictions": [{"career": str(classes[i]), "probability": round(float(proba[i]) * 100, 1)} for i in order[:top]],
        "best": str(classes[best]),
        "drivers": drivers[:6],
        "model": m["card"]["algorithm"],
        "dataSource": m["card"]["dataSource"],
    }


# ---------------------------------------------------------------------------------------------
# 2. Learning-risk model (LogisticRegression on simulated learners)
# ---------------------------------------------------------------------------------------------
def simulate_learners(n: int = 8000, seed: int = SEED):
    """Each simulated learner has a hidden motivation. We watch 14 days, compute the same features the app
    computes, then simulate 7 more days. Label = 1 if they completed at most 1 mission in those 7 days."""
    rng = np.random.default_rng(seed)
    X = np.zeros((n, len(RISK_FEATURES)))
    y = np.zeros(n, dtype=int)
    for i in range(n):
        m = rng.beta(2.2, 2.0)
        hours = float(np.clip(rng.normal(2, 0.9), 0.5, 5))
        score = float(np.clip(rng.normal(0.45 + 0.35 * m, 0.13), 0, 1))
        base = float(np.clip(0.05 + 0.9 * m + 0.03 * (hours - 2), 0.02, 0.97))
        prev = 1 if rng.random() < base else 0
        obs = []
        for _ in range(14):
            prev = 1 if rng.random() < np.clip(base + 0.18 * (prev - 0.5), 0.02, 0.98) else 0
            obs.append(prev)
        pf = float(np.clip(base + rng.normal(0, 0.12) - 0.10 * (1 - np.mean(obs[-7:])), 0.02, 0.98))
        fut = 0
        for _ in range(7):
            prev = 1 if rng.random() < np.clip(pf + 0.18 * (prev - 0.5), 0.02, 0.98) else 0
            fut += prev
        streak = 0
        for d in reversed(obs):
            if not d:
                break
            streak += 1
        since = next((k + 1 for k, d in enumerate(reversed(obs)) if d), 14)
        X[i] = [streak, 7 - sum(obs[-7:]), since, sum(obs) / 14, score, hours]
        y[i] = 1 if fut <= 1 else 0
    return X, y


def train_risk_model() -> dict:
    X, y = simulate_learners()
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
    pipe = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
    pipe.fit(Xtr, ytr)
    p = pipe.predict_proba(Xte)[:, 1]
    pred = (p >= 0.5).astype(int)
    final = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500)).fit(X, y)
    card = {
        "id": "risk_lr",
        "name": "Learning-risk predictor",
        "task": "Binary classification: will the learner go inactive in the next 7 days?",
        "algorithm": "StandardScaler + LogisticRegression",
        "dataSource": "synthetic",
        "samples": int(len(y)),
        "inputs": ", ".join(RISK_LABELS[f] for f in RISK_FEATURES),
        "outputs": "probability of inactivity (0-100%)",
        "metrics": {
            "ROC-AUC": f"{roc_auc_score(yte, p):.3f}",
            "accuracy": f"{accuracy_score(yte, pred) * 100:.1f}%",
            "precision / recall": f"{precision_score(yte, pred):.2f} / {recall_score(yte, pred):.2f}",
            "Brier score": f"{brier_score_loss(yte, p):.3f}",
            "inactive rate in data": f"{y.mean() * 100:.0f}%",
        },
        "note": "Trained on simulated learners (hidden motivation -> daily completions), because no real usage logs exist yet. "
                "Once the app logs real daily activity, retrain on that data for meaningful accuracy.",
    }
    return {"model": final, "card": card}


def predict_risk(features: Dict[str, float]) -> dict:
    pipe = _state["risk"]["model"]
    vals = []
    for f in RISK_FEATURES:
        lo, hi = RISK_BOUNDS[f]
        vals.append(float(np.clip(float(features.get(f, lo)), lo, hi)))
    x = np.array([vals])
    prob = float(pipe.predict_proba(x)[0][1])
    z = pipe.named_steps["standardscaler"].transform(x)[0]
    contrib = pipe.named_steps["logisticregression"].coef_[0] * z
    factors = sorted(
        ({"feature": f, "label": RISK_LABELS[f], "value": round(v, 2), "effect": round(float(c), 2),
          "direction": "raises risk" if c > 0 else "lowers risk"} for f, v, c in zip(RISK_FEATURES, vals, contrib)),
        key=lambda d: -abs(d["effect"]),
    )
    level = "Low" if prob < 0.33 else "Medium" if prob < 0.6 else "High"
    return {"probability": round(prob * 100, 1), "level": level, "factors": factors[:4],
            "model": _state["risk"]["card"]["algorithm"], "dataSource": "synthetic"}


# ---------------------------------------------------------------------------------------------
# 3. Skill matcher (TF-IDF char n-grams + cosine similarity; unsupervised)
# ---------------------------------------------------------------------------------------------
def build_matcher() -> dict:
    rows, owners = [], []
    for skill, aliases in ALIASES.items():
        for a in {skill.lower(), *aliases}:
            rows.append(a)
            owners.append(skill)
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), lowercase=True)
    mat = vec.fit_transform(rows)
    card = {
        "id": "skill_tfidf",
        "name": "Skill matcher (NLP)",
        "task": "Map free text (resume lines, AI-extracted skill names) to the app's canonical skills",
        "algorithm": "TF-IDF character 2-4-grams + cosine similarity (unsupervised)",
        "dataSource": "skill vocabulary",
        "samples": len(rows),
        "inputs": "any text",
        "outputs": "canonical skill + similarity score",
        "metrics": {"vocabulary": f"{len(ALIASES)} skills / {len(rows)} aliases", "vector size": f"{mat.shape[1]} n-gram features"},
        "note": "Not trained on labels: it measures how similar a phrase is to known skill names and aliases, so spelling "
                "variants such as 'ReactJS' or 'node js' still map to the right skill.",
    }
    return {"vec": vec, "mat": mat, "owners": owners, "rows": rows, "card": card}


_TOKEN = re.compile(r"[A-Za-z0-9+#./\\-]+")


def _tokens(text: str):
    out = []
    for m in _TOKEN.finditer(text):
        tok = m.group().strip(".-/\\")
        if tok:
            out.append((tok.lower(), m.start(), m.end()))
    return out


def scan_text(text: str, threshold: float = 0.85) -> List[dict]:
    """Find canonical skills mentioned in free text. Candidates are all 1-3 word phrases; each place in the
    text is counted once (highest similarity wins when phrases overlap)."""
    mt = _state["matcher"]
    toks = _tokens(text)
    cands = {}
    for n in (1, 2, 3):
        for i in range(len(toks) - n + 1):
            phrase = " ".join(t[0] for t in toks[i:i + n])
            if len(phrase) < 2:
                continue
            cands.setdefault(phrase, []).append((toks[i][1], toks[i + n - 1][2]))
    if not cands:
        return []
    phrases = list(cands)
    sims = (mt["vec"].transform(phrases) @ mt["mat"].T).toarray()
    best_idx = sims.argmax(axis=1)
    hits = []  # (score, span length, start, end, skill, phrase)
    for row, p in enumerate(phrases):
        k = int(best_idx[row])
        score = float(sims[row, k])
        if score >= threshold:
            for s, e in cands[p]:
                hits.append((score, e - s, s, e, mt["owners"][k], p))
    hits.sort(key=lambda h: (-h[0], h[1]))
    taken: List[tuple] = []
    found: Dict[str, dict] = {}
    for score, _, s, e, skill, phrase in hits:
        if any(s < te and e > ts for ts, te in taken):
            continue
        taken.append((s, e))
        f = found.setdefault(skill, {"skill": skill, "score": 0.0, "mentions": 0, "evidence": "", "matched": ""})
        f["mentions"] += 1
        if score > f["score"]:
            lo, hi = max(0, s - 35), e + 35
            snippet = text[lo:hi]
            if lo > 0 and " " in snippet[:12]:
                snippet = snippet.split(" ", 1)[1]  # do not start mid-word
            f["score"], f["matched"] = score, phrase
            f["evidence"] = re.sub(r"\s+", " ", snippet).strip()
    res = sorted(found.values(), key=lambda d: (-d["mentions"], -d["score"]))
    for r in res:
        r["score"] = round(r["score"] * 100, 1)
    return res


def match_name(name: str, threshold: float = 0.55) -> Optional[dict]:
    """Map one skill name (e.g. from the LLM) to a canonical skill, or None."""
    mt = _state["matcher"]
    name = (name or "").strip().lower()[:80]
    if not name:
        return None
    cands = [name] + [t[0] for t in _tokens(name) if len(t[0]) > 2]
    sims = (mt["vec"].transform(cands) @ mt["mat"].T).toarray()
    r, k = np.unravel_index(sims.argmax(), sims.shape)
    score = float(sims[r, k])
    if score < threshold:
        return None
    return {"skill": mt["owners"][int(k)], "score": round(score * 100, 1)}


# ---------------------------------------------------------------------------------------------
# lifecycle
# ---------------------------------------------------------------------------------------------
def _cached(name: str, fp: str):
    path = MODEL_DIR / f"{name}.joblib"
    try:
        blob = joblib.load(path)
        if blob.get("sklearn") == sklearn.__version__ and blob.get("fingerprint") == fp:
            return blob
    except Exception:
        pass
    return None


def _save(name: str, blob: dict, fp: str):
    try:
        MODEL_DIR.mkdir(exist_ok=True)
        joblib.dump({**blob, "sklearn": sklearn.__version__, "fingerprint": fp}, MODEL_DIR / f"{name}.joblib")
    except Exception:
        pass  # caching is optional


def init(careers: dict):
    """Load cached models or train them. Safe to call more than once."""
    with _lock:
        fp = _fingerprint(careers) + (f"-csv{int(CSV_PATH.stat().st_mtime)}" if CSV_PATH.exists() else "")
        career = _cached("career_rf", fp)
        if not career:
            career = train_career_model(careers)
            _save("career_rf", career, fp)
        risk = _cached("risk_lr", "v1")
        if not risk:
            risk = train_risk_model()
            _save("risk_lr", risk, "v1")
        _state["career"], _state["risk"], _state["matcher"] = career, risk, build_matcher()


def ready() -> bool:
    return all(k in _state for k in ("career", "risk", "matcher"))


def cards() -> List[dict]:
    return [_state[k]["card"] for k in ("career", "risk", "matcher")] if ready() else []


def status() -> dict:
    return {"ready": ready(), "models": [{"id": c["id"], "name": c["name"], "algorithm": c["algorithm"], "dataSource": c["dataSource"]} for c in cards()],
            "scikitLearn": sklearn.__version__}
