import hashlib
import json
import math
import random
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Any, Dict, List, Union
from urllib.parse import quote_plus

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import ai_routes
import llm
import ml

DATA_DIR = Path(__file__).parent / "data"


def load(name: str):
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


CAREERS: Dict[str, dict] = load("careers.json")
RESOURCES: Dict[str, str] = load("resources.json")
LEARNING: Dict[str, dict] = load("learning.json")
QUESTIONS: Dict[str, List[dict]] = load("questions.json")
HOURS_PER_LEVEL = 25  # estimated study hours to gain one proficiency level

# Give every question a stable id such as "python-3".
for _skill, _qs in QUESTIONS.items():
    for _i, _q in enumerate(_qs):
        _q["id"] = f"{_skill.lower().replace('/', '').replace(' ', '')}-{_i}"
QUESTION_INDEX = {q["id"]: (s, q) for s, qs in QUESTIONS.items() for q in qs}

@asynccontextmanager
async def lifespan(_app):
    ml.init(CAREERS)  # loads cached models, or trains them on the first run (about 10-20 seconds)
    yield


app = FastAPI(title="CareerBridge AI Service", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class Profile(BaseModel):
    name: str = "Student"
    education: str = ""
    experience: str = "Beginner"
    hoursPerDay: float = 2
    skills: Union[Dict[str, Any], List[str]] = Field(default_factory=dict)


class AnalyzeRequest(BaseModel):
    profile: Profile
    career: str


class Answer(BaseModel):
    id: str
    choice: int = -1  # -1 = unanswered / timed out


class GradeRequest(BaseModel):
    skill: str
    claimed: int = 3
    answers: List[Answer]


def canonical_skill(name: str):
    key = str(name).strip().lower()
    return next((s for s in QUESTIONS if s.lower() == key), None)


def normalize_skills(raw) -> Dict[str, int]:
    """Map user skills to canonical names, clamp levels to 0-5. A plain list means level 3."""
    canonical = {s.lower(): s for c in CAREERS.values() for s in c["skills"]}
    items = raw.items() if isinstance(raw, dict) else [(s, 3) for s in raw]
    out: Dict[str, int] = {}
    for name, level in items:
        key = str(name).strip().lower()
        if key not in canonical:
            continue
        try:
            out[canonical[key]] = max(0, min(5, int(round(float(level)))))
        except (TypeError, ValueError):
            continue  # ignore non-numeric levels instead of crashing
    return out


def readiness(career: str, levels: Dict[str, int]) -> float:
    req = CAREERS[career]["skills"]
    total = sum(req.values())
    got = sum(min(levels.get(s, 0), t) for s, t in req.items())
    return round(got / total * 100, 1)


def verified_level(claimed: int, correct: int, total: int) -> int:
    """Lower the claimed level when the test score does not support it."""
    ratio = correct / total if total else 0
    if ratio >= 0.8:
        drop = 0
    elif ratio >= 0.6:
        drop = 1
    elif ratio >= 0.4:
        drop = 2
    else:
        drop = 3
    return max(0, claimed - drop)


ai_routes.configure(CAREERS, normalize_skills, readiness)
app.include_router(ai_routes.router)


@app.get("/health")
def health():
    return {"status": "ok", "careers": len(CAREERS), "questions": len(QUESTION_INDEX), "ml": ml.ready(), "llm": llm.configured()}


@app.get("/careers")
def careers():
    return [
        {"name": n, "description": c["description"], "skills": list(c["skills"].keys())}
        for n, c in CAREERS.items()
    ]


@app.post("/analyze")
def analyze(req: AnalyzeRequest):
    career = next((c for c in CAREERS if c.lower() == req.career.strip().lower()), None)
    if not career:
        raise HTTPException(status_code=400, detail=f"Unknown career '{req.career}'. Options: {list(CAREERS)}")

    levels = normalize_skills(req.profile.skills)
    required = CAREERS[career]["skills"]

    strengths, gaps = [], []
    for skill, target in required.items():
        current = levels.get(skill, 0)
        gap = max(0, target - current)
        row = {"skill": skill, "currentLevel": current, "targetLevel": target, "gap": gap}
        (gaps if gap > 0 else strengths).append(row)
    gaps.sort(key=lambda g: (-g["gap"], -g["targetLevel"]))  # biggest, most important gaps first

    # Learning roadmap: one stage per gap, paced by the student's daily study time
    hours_per_week = max(1.0, req.profile.hoursPerDay * 5)
    roadmap, week = [], 1
    for i, g in enumerate(gaps, 1):
        weeks = max(1, math.ceil(g["gap"] * HOURS_PER_LEVEL / hours_per_week))
        roadmap.append({
            "stage": i,
            "skill": g["skill"],
            "title": f"Improve {g['skill']} from {g['currentLevel']}/5 to {g['targetLevel']}/5",
            "weeks": weeks,
            "startWeek": week,
            "resource": RESOURCES.get(g["skill"], "Online tutorials and practice projects"),
        })
        week += weeks

    matches = sorted(
        ({"career": c, "match": readiness(c, levels)} for c in CAREERS),
        key=lambda m: -m["match"],
    )[:3]

    return {
        "career": career,
        "description": CAREERS[career]["description"],
        "readiness": readiness(career, levels),
        "strengths": strengths,
        "skillGaps": gaps,
        "roadmap": roadmap,
        "totalWeeks": week - 1,
        "suggestedProject": CAREERS[career]["project"],
        "recommendedCareers": matches,
    }


def public_question(q: dict) -> dict:
    return {"id": q["id"], "q": q["q"], "o": q["o"], "d": q["d"]}


@app.get("/quiz/skills")
def quiz_skills():
    return sorted(QUESTIONS.keys())


@app.get("/quiz/{skill}")
def quiz(skill: str, level: int = 3, count: int = 5, seed: str = ""):
    """Return `count` questions for a skill, difficulty matched to the claimed level. Answers are never sent."""
    name = canonical_skill(skill)
    if not name:
        raise HTTPException(status_code=404, detail=f"No test available for '{skill}'")
    count = max(1, min(count, 6))
    level = max(0, min(5, level))
    pool = QUESTIONS[name]
    # claimed 0-2 -> easy/medium, 3 -> mixed, 4-5 -> medium/hard
    weights = {1: 3, 2: 2, 3: 1} if level <= 2 else {1: 2, 2: 3, 3: 2} if level == 3 else {1: 1, 2: 2, 3: 4}
    rng = random.Random(seed or None)
    keyed = sorted(pool, key=lambda q: -(weights[q["d"]] * rng.random()))
    chosen = keyed[:count]
    rng.shuffle(chosen)
    return {"skill": name, "level": level, "questions": [public_question(q) for q in chosen]}


@app.post("/quiz/grade")
def grade(req: GradeRequest):
    name = canonical_skill(req.skill)
    if not name:
        raise HTTPException(status_code=404, detail=f"No test available for '{req.skill}'")
    if not req.answers:
        raise HTTPException(status_code=400, detail="No answers submitted")
    details, correct = [], 0
    for ans in req.answers:
        hit = QUESTION_INDEX.get(ans.id)
        if not hit or hit[0] != name:
            raise HTTPException(status_code=400, detail=f"Question '{ans.id}' does not belong to {name}")
        q = hit[1]
        ok = ans.choice == q["a"]
        correct += ok
        details.append({"id": q["id"], "correct": ok, "answer": q["a"], "explanation": q["e"]})
    total = len(req.answers)
    claimed = max(0, min(5, req.claimed))
    level = verified_level(claimed, correct, total)
    return {
        "skill": name,
        "score": correct,
        "total": total,
        "claimed": claimed,
        "verifiedLevel": level,
        "passed": level >= claimed,
        "details": details,
    }


@app.get("/daily")
def daily(skill: str, level: int = 1, day: str = ""):
    """Daily tasks for one skill: a YouTube search, a practice app and a 3-question quiz. Stable per day."""
    name = canonical_skill(skill)
    if not name:
        raise HTTPException(status_code=404, detail=f"No daily content for '{skill}'")
    day = day or date.today().isoformat()
    seed = int(hashlib.sha256(f"{name}|{day}".encode()).hexdigest(), 16)
    rng = random.Random(seed)
    info = LEARNING.get(name, {"youtube": [f"{name} tutorial"], "apps": []})

    query = rng.choice(info["youtube"])
    stage = "beginner" if level <= 1 else "intermediate" if level <= 3 else "advanced"
    q = f"{query} {stage}"
    video = {
        "title": f"{name}: {query}",
        "url": "https://www.youtube.com/results?search_query=" + quote_plus(q),
        "minutes": 15,
    }
    apps = info["apps"]
    app_pick = rng.choice(apps) if apps else None
    pool = QUESTIONS[name]
    pick = rng.sample(pool, min(3, len(pool)))
    return {
        "skill": name,
        "day": day,
        "video": video,
        "practice": {**app_pick, "minutes": 15} if app_pick else None,
        "quiz": [public_question(x) for x in pick],
    }
