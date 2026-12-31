import io
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import llm  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:  # runs lifespan -> trains/loads ML models
        yield c


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for v in ("ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "LLM_PROVIDER", "LLM_MODEL", "LLM_BASE_URL"):
        monkeypatch.delenv(v, raising=False)


def fake_post(answer_text, seen):
    def _post(url, headers, payload):
        seen.append((url, headers, payload))
        if "anthropic" in url or "/v1/messages" in url:
            return {"content": [{"type": "text", "text": answer_text}]}
        if "chat/completions" in url:
            return {"choices": [{"message": {"content": answer_text}}]}
        return {"candidates": [{"content": {"parts": [{"text": answer_text}]}}]}
    return _post


# ---------------------------------------------------------------- existing features still work
def test_existing_endpoints(client):
    assert client.get("/health").json()["status"] == "ok"
    r = client.post("/analyze", json={"profile": {"skills": {"Python": 3}}, "career": "Data Analyst"})
    assert r.status_code == 200 and "readiness" in r.json()
    assert client.get("/quiz/Python?level=3&count=5").status_code == 200


# ---------------------------------------------------------------- ML
def test_ml_cards_and_career_match(client):
    cards = client.get("/ml/models").json()
    assert {c["id"] for c in cards} == {"career_rf", "risk_lr", "skill_tfidf"}
    r = client.post("/ml/career-match", json={"skills": {"JavaScript": 4, "React": 4, "Node.js": 3, "HTML/CSS": 4, "Databases": 3, "Git": 3}}).json()
    assert r["best"] == "Full Stack Developer"
    assert abs(sum(p["probability"] for p in r["predictions"])) <= 100.5
    assert r["drivers"] and r["ruleBased"] and r["warning"] is None


def test_career_match_empty_profile_warns(client):
    r = client.post("/ml/career-match", json={"skills": {}}).json()
    assert r["warning"]


def test_learning_risk_direction(client):
    good = client.post("/ml/learning-risk", json=dict(streak_now=7, missed_last_7=0, days_since_last=1, completion_rate_14d=0.9, avg_quiz_score=0.8, hours_per_day=2)).json()
    bad = client.post("/ml/learning-risk", json=dict(streak_now=0, missed_last_7=6, days_since_last=10, completion_rate_14d=0.1, avg_quiz_score=0.4, hours_per_day=1)).json()
    assert good["probability"] < 20 < 60 < bad["probability"]
    assert good["level"] == "Low" and bad["level"] == "High"


def test_learning_risk_clamps_wild_input(client):
    r = client.post("/ml/learning-risk", json=dict(streak_now=9999, missed_last_7=-5, completion_rate_14d=7))
    assert r.status_code == 200 and 0 <= r.json()["probability"] <= 100


# ---------------------------------------------------------------- LLM not configured
def test_llm_endpoints_report_missing_key(client):
    assert client.get("/ai/status").json()["llm"]["configured"] is False
    r = client.post("/ai/mentor", json={"messages": [{"role": "user", "content": "hi"}]})
    assert r.status_code == 503 and "API_KEY" in r.json()["detail"]
    r = client.post("/ai/roadmap", json={"career": "Data Analyst", "skills": {}})
    assert r.status_code == 503


# ---------------------------------------------------------------- LLM (mocked HTTP) for all 3 providers
@pytest.mark.parametrize("provider,var", [("anthropic", "ANTHROPIC_API_KEY"), ("openai", "OPENAI_API_KEY"), ("gemini", "GEMINI_API_KEY")])
def test_mentor_all_providers(client, monkeypatch, provider, var):
    monkeypatch.setenv(var, "k-test")
    seen = []
    monkeypatch.setattr(llm, "_post", fake_post("Practice SQL daily.", seen))
    body = {"context": {"name": "Sam", "career": "Data Analyst", "gaps": [{"skill": "SQL", "current": 1, "target": 4}]},
            "messages": [{"role": "assistant", "content": "ignored leading assistant msg"}, {"role": "user", "content": "What next?"}]}
    r = client.post("/ai/mentor", json=body)
    assert r.status_code == 200, r.text
    assert r.json()["reply"] == "Practice SQL daily." and r.json()["provider"] == provider
    url, headers, payload = seen[0]
    assert "k-test" in json.dumps(headers) and "k-test" not in json.dumps(payload)
    assert "Data Analyst" in json.dumps(payload)  # learner context reached the model


def test_roadmap_is_validated_and_cleaned(client, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "k")
    raw = {"summary": "Plan", "steps": [
        {"title": "SQL basics", "skill": "sql", "weeks": 99, "detail": "d", "resource": "https://evil.example/x"},
        {"title": "Made up", "skill": "Underwater Basket", "weeks": "two", "detail": "x", "resource": "Book"},
        {"skill": "Python", "title": "", "weeks": 1},  # dropped: no title
    ]}
    monkeypatch.setattr(llm, "_post", fake_post("```json\n" + json.dumps(raw) + "\n```", []))
    r = client.post("/ai/roadmap", json={"career": "data analyst", "skills": {"Python": 2}, "hoursPerDay": 2})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["career"] == "Data Analyst"
    assert d["steps"][0]["skill"] == "SQL" and d["steps"][0]["weeks"] == 8 and d["steps"][0]["resource"] == ""
    assert d["steps"][1]["skill"] is None and d["steps"][1]["weeks"] == 1
    assert d["steps"][1]["kind"] == "custom" and d["steps"][0]["kind"] == "skill"
    assert d["steps"][-1]["kind"] == "project" and "capstone" in d["steps"][-1]["title"].lower()  # project step appended
    assert d["totalWeeks"] == sum(s["weeks"] for s in d["steps"])


def test_roadmap_last_step_without_skill_is_the_project(client, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "k")
    raw = {"summary": "s", "steps": [{"title": "Learn SQL", "skill": "SQL", "weeks": 3}, {"title": "Sales dashboard", "skill": "", "weeks": 2}]}
    monkeypatch.setattr(llm, "_post", fake_post(json.dumps(raw), []))
    d = client.post("/ai/roadmap", json={"career": "Data Analyst", "skills": {}}).json()
    assert [s["kind"] for s in d["steps"]] == ["skill", "project"] and len(d["steps"]) == 2


def test_roadmap_bad_json_retries_then_fails(client, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "k")
    seen = []
    monkeypatch.setattr(llm, "_post", fake_post("sorry, no json here", seen))
    r = client.post("/ai/roadmap", json={"career": "Data Analyst", "skills": {}})
    assert r.status_code == 502 and len(seen) == 2  # one retry


def test_resume_combines_llm_and_ml(client, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "k")
    raw = {"summary": "Junior web dev", "skills": [
        {"name": "React.js", "level": 4, "evidence": "built dashboard"},
        {"name": "Underwater basket weaving", "level": 3, "evidence": "hobby"},
        {"name": "MySQL", "level": 9, "evidence": "queries"}],
        "strengths": ["Projects"], "improvements": ["Add metrics"]}
    monkeypatch.setattr(llm, "_post", fake_post(json.dumps(raw), []))
    text = "Built a ReactJS dashboard with Node.js and Express, wrote MySQL queries, used Git and GitHub daily for version control."
    d = client.post("/ai/resume", json={"text": text}).json()
    by = {s["name"]: s for s in d["aiSkills"]}
    assert by["React.js"]["canonical"] == "React" and by["React.js"]["confirmedByMl"] is True
    assert by["Underwater basket weaving"]["canonical"] is None
    assert by["MySQL"]["level"] == 5 and by["MySQL"]["canonical"] == "SQL"  # level clamped
    assert d["suggestedSkills"] == {"React": 4, "SQL": 5}
    assert {"React", "Git", "Node.js", "SQL"} <= {s["skill"] for s in d["mlSkills"]}
    assert client.post("/ai/resume", json={"text": "too short"}).status_code == 400


def test_resume_pdf_upload(client, monkeypatch):
    from reportlab.pdfgen import canvas
    buf = io.BytesIO()
    c = canvas.Canvas(buf)
    c.drawString(72, 750, "Jane Doe - Full Stack Developer. Built apps with React, Node.js and PostgreSQL. Used Git and Linux.")
    c.save()
    monkeypatch.setenv("ANTHROPIC_API_KEY", "k")
    monkeypatch.setattr(llm, "_post", fake_post(json.dumps({"summary": "s", "skills": [{"name": "React", "level": 3, "evidence": "e"}]}), []))
    r = client.post("/ai/resume-file", files={"file": ("cv.pdf", buf.getvalue(), "application/pdf")})
    assert r.status_code == 200, r.text
    assert "React" in {s["skill"] for s in r.json()["mlSkills"]}
    assert client.post("/ai/resume-file", files={"file": ("x.pdf", b"not a pdf", "application/pdf")}).status_code == 400


def test_provider_errors_are_friendly(client, monkeypatch):
    import httpx
    monkeypatch.setenv("ANTHROPIC_API_KEY", "secret-key-123")

    def boom(*a, **k):
        return httpx.Response(401, json={"error": {"message": "invalid x-api-key secret-key-123"}})
    monkeypatch.setattr(httpx, "post", boom)
    r = client.post("/ai/mentor", json={"messages": [{"role": "user", "content": "hi"}]})
    assert r.status_code == 502 and "rejected the API key" in r.json()["detail"]
    assert "secret-key-123" not in r.text
