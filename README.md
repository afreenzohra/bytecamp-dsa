![CI](https://github.com/afreenzohra/app-code/actions/workflows/ci.yml/badge.svg)

# JavaDSA Lab

Learn Java data structures and algorithms by writing, running, and breaking real code. Every concept is a runnable Java program: you try it first, run it in a sandboxed compiler, debug your own mistakes, and then step through a line-by-line visualizer of the correct solution.

## Features

- **Sandboxed Java execution** — submit Java code and see it compiled and run server-side, with stdout/stderr and a timeout guard.
- **Bug highlighter** — compare your code's execution trace against a reference solution step-by-step and see exactly where the two diverge.
- **Visualizers** — watch arrays, stacks, queues, hash maps, and graphs update as a traced reference solution runs.
- **Progress tracking** — sign in and your solved problems are saved to your account.
- **A small pytest suite + CI** — auth-gated API endpoints are covered by automated tests that run on every push via GitHub Actions.

## Tech stack

- **Backend:** FastAPI + Motor (async MongoDB driver), Python 3.10+
- **Frontend:** React (Create React App)
- **Database:** MongoDB
- **Java execution:** a local JDK 17 toolchain, invoked via subprocess with a timeout
- **CI:** GitHub Actions running the pytest suite against a real MongoDB service container

## Prerequisites

Before you start, make sure you have these installed:

- [Python 3.10+](https://www.python.org/downloads/)
- [Node.js](https://nodejs.org/) (18+) and [Yarn](https://yarnpkg.com/) (`npm install -g yarn`)
- [JDK 17](https://adoptium.net/) — both `java` and `javac` need to be on your `PATH`
- [Docker](https://www.docker.com/products/docker-desktop/) (easiest way to run MongoDB locally), or a local MongoDB install
- Git

## Getting started

Clone the repo:

```bash
git clone https://github.com/afreenzohra/app-code.git
cd app-code
```

### 1. Start MongoDB

The simplest way, using Docker:

```bash
docker run -d --name mongo-local -p 27017:27017 mongo:6
```

(If the container already exists from a previous run, use `docker start mongo-local` instead.)

### 2. Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate   # on Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create a `backend/.env` file:

```
MONGO_URL=mongodb://localhost:27017
DB_NAME=javadsa_lab
CORS_ORIGINS=http://localhost:3000
```

Start the backend:

```bash
python -m uvicorn server:app --port 8001
```

You should see `Application startup complete.` Visit `http://localhost:8001/api/` to confirm it's responding.

> **Windows note:** the backend launches Java as a subprocess, which requires the Proactor event loop on Windows (the default Selector loop can't spawn subprocesses). This is already handled in `server.py`. If you use `--reload` for development, be aware that uvicorn's auto-reload machinery on Windows forces the Selector loop back on and will break code execution — run without `--reload` if you hit a `NotImplementedError` from `asyncio.create_subprocess_exec`.

### 3. Frontend setup

In a new terminal:

```bash
cd frontend
```

Create a `frontend/.env` file:

```
REACT_APP_BACKEND_URL=http://localhost:8001
```

Then:

```bash
yarn install
yarn start
```

This opens the app at `http://localhost:3000`, talking to the backend you started above.

## Running the tests

The repo includes a pytest suite covering the auth-gated API endpoints (`/api/auth/me`, `/api/auth/progress`, etc.).

```bash
pip install -r requirements-test.txt
python -m pytest tests/test_auth.py -v
```

The tests read the backend URL from `frontend/.env` (or a `REACT_APP_BACKEND_URL` environment variable override), and expect `TEST_DATABASE_NAME` to match your backend's `DB_NAME` — otherwise test data is written to a database the running server never reads from.

## Continuous Integration

Every push and pull request to `master` triggers a GitHub Actions workflow (`.github/workflows/ci.yml`) that spins up a MongoDB service container, starts the backend, and runs the auth test suite end-to-end. Check the "Actions" tab on GitHub to see the latest run.

## Known limitations

- Google sign-in currently calls an Emergent-hosted OAuth session endpoint (see `backend/auth.py`). If you're running this fully standalone outside of Emergent's platform, you may need to swap this for your own OAuth provider to get sign-in working end-to-end.
- `backend/requirements.txt` has `emergentintegrations` commented out — it's a private package not published to PyPI and isn't required by the tested code paths in this repo.

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.
