# Cutout.Ai - Background Remover

A complete, high-performance background remover application built with a **FastAPI** backend (powered by `rembg`) and a **React + TypeScript + Vite** frontend.

---

## Prerequisites

Before running the application, make sure you have the following installed:
*   **Docker** and **Docker Compose** (Recommended method)
*   *Or* **Node.js (v18+)** and **Python (3.10+)** for running locally

---

## Method 1: Running with Docker Compose (Recommended)

This is the easiest way to run the entire application stack. It builds the frontend and backend, sets up networking, and persists the downloaded ONNX model weights in a local volume so they don't need to be re-downloaded every run.

1.  **Start the services**:
    From the root directory, run:
    ```bash
    docker-compose up --build
    ```
2.  **Access the application**:
    *   **Frontend**: [http://localhost:3000](http://localhost:3000)
    *   **Backend API**: [http://localhost:8000](http://localhost:8000)

---

## Method 2: Running Locally (For Development)

If you prefer to run the services separately without Docker:

### 1. Start the Backend

1.  Navigate to the backend directory:
    ```bash
    cd backend
    ```
2.  Create and activate a Python virtual environment:
    ```bash
    # On Windows:
    python -m venv venv
    .\venv\Scripts\activate

    # On macOS/Linux:
    python3 -m venv venv
    source venv/bin/activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  Start the FastAPI server:
    ```bash
    uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
    ```
    *   The backend will be running at [http://127.0.0.1:8000](http://127.0.0.1:8000).
    *   API docs are available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Start the Frontend

1.  Navigate to the frontend directory:
    ```bash
    cd frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Configure the environment variable:
    Ensure `frontend/.env` exists and contains:
    ```env
    VITE_BACKEND_URL=http://localhost:8000
    ```
4.  Start the development server:
    ```bash
    npm run dev
    ```
    *   The frontend will be running at [http://localhost:5173](http://localhost:5173).
