<div align="center">

# ☕ JavaDSA Lab

**Learn Java data structures & algorithms by writing, running, and breaking real code.**

[![CI](https://github.com/afreenzohra/bytecamp-dsa/actions/workflows/ci.yml/badge.svg)](https://github.com/afreenzohra/bytecamp-dsa/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.10%2B-blue)
![React](https://img.shields.io/badge/react-CRA-61dafb)
![Java](https://img.shields.io/badge/java-17-orange)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

</div>

Every concept is a runnable Java program. Try it yourself first, run it in a sandboxed compiler, let the **bug highlighter** show exactly where your logic diverges from a reference solution, then step through a line-by-line **visualizer** of the correct answer.

## ✨ Features

| | |
|---|---|
| 🧪 **Sandboxed Java execution** | Code is compiled and run server-side with a timeout, memory cap, output cap and a scrubbed environment. |
| 🐞 **Bug highlighter** | Compares your execution trace to the reference, step by step, and points at the first divergence. |
| 🎞️ **Visualizers** | Watch arrays, stacks, queues, hash maps, linked lists, trees and graphs change as the solution runs. |
| 📚 **52 programs** | Arrays, strings, sorting, linked lists, stacks, queues, hashing, BSTs and more, each with a statement, stub, walkthrough, complexity notes and sample tests. |
| 🔥 **Progress & streaks** | Sign in and solved problems and your streak are saved to your account. |
| ✅ **Tests + CI** | pytest suite (auth, sandbox, every reference solution) runs on every push via GitHub Actions. |

## 🧱 Tech stack

- **Backend:** FastAPI, Motor (async MongoDB), Python 3.10+
- **Frontend:** React (Create React App), Monaco editor, Tailwind + Radix UI
- **Database:** MongoDB
- **Execution:** local JDK 17 (`javac` / `java`) via subprocess

## 🚀 Quick start

### Option A: Docker (backend + MongoDB)

```bash
docker compose up --build        # API at http://localhost:8001/api/
cd frontend && cp .env.example .env && yarn install && yarn start   # UI at http://localhost:3000
```

### Option B: run everything locally

**Prerequisites:** Python 3.10+, Node 18+ and Yarn, **JDK 17** (`java` and `javac` on `PATH`), MongoDB (or `docker run -d -p 27017:27017 mongo:6`).

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python -m uvicorn server:app --port 8001          # http://localhost:8001/api/

# Frontend (new terminal)
cd frontend
cp .env.example .env
yarn install
yarn start                                        # http://localhost:3000
```

> **Windows:** don't use `--reload`. Uvicorn's reloader forces the Selector event loop, which cannot spawn the Java subprocess. `server.py` already selects the Proactor loop for normal runs.

## 🗂️ Project layout

```
backend/
  server.py          FastAPI app: sandbox, /execute, /execute-compare, content API
  auth.py            Google sign-in session exchange + per-user progress
  content/programs.json   all lessons (statement, stub, solution, traceCode, tests)
  tests/             sandbox + content tests
frontend/src/        React app (editor, visualizers, streaks, mascot)
tests/               auth API tests (need MongoDB)
.github/workflows/   CI
```

## 🔌 API at a glance

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/topics` | Topics and program list |
| GET | `/api/programs/{id}` | One program (the traced reference is never exposed) |
| POST | `/api/execute` | Compile and run Java code |
| POST | `/api/execute-reference` | Run a program's traced reference solution |
| POST | `/api/execute-compare` | Bug highlighter: diff your trace against the reference |
| POST | `/api/auth/session` · GET `/api/auth/me` · GET/PATCH `/api/auth/progress` | Auth and progress |

## 🔒 About the sandbox

User code is untrusted. What this project does:

- 6 s default / 10 s max wall-clock timeout, process tree killed on expiry
- `-Xmx128m`, 256 KB cap per output stream (a print flood is cut off)
- **Scrubbed environment:** user code cannot read `MONGO_URL` or any other server secret
- POSIX: CPU, file-size and process-count `rlimit`s
- Temp working directory per run, deleted afterwards, paths stripped from compiler errors
- `docker-compose.yml` runs the backend as a non-root user, read-only filesystem, all capabilities dropped, memory and PID limits

> ⚠️ A subprocess is **not** a full security boundary. User code can still read files the server user can read and open network connections. If you host this publicly, run the backend in the provided container (ideally with networking restricted) rather than directly on a machine that holds anything sensitive.

## 🧪 Tests

```bash
# Sandbox + all 52 reference solutions (needs a JDK, no MongoDB)
cd backend && python -m pytest tests/test_sandbox.py tests/test_program_stubs_unique.py -q

# Auth API tests (needs MongoDB and a running backend)
pip install -r requirements-test.txt
REACT_APP_BACKEND_URL=http://localhost:8001 TEST_DATABASE_NAME=javadsa_lab python -m pytest tests/test_auth.py -v
```

## ⚠️ Known limitations

- Sign-in uses an Emergent-hosted Google OAuth session endpoint (`backend/auth.py`). Outside Emergent's platform, swap in your own OAuth provider. Everything except saved progress works without signing in.
- `emergentintegrations` is commented out in `requirements.txt`: it's a private package that the tested code paths don't need.

## 🤝 Contributing

Issues and PRs are welcome. To add a lesson, add an entry to `backend/content/programs.json` (`stub`, `solution`, optional `traceCode`, `sampleTests`). `tests/test_sandbox.py` will automatically compile and run it.

## 📄 License

MIT, see [LICENSE](LICENSE).
