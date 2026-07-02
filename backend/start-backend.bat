@echo off
cd /d "C:\BG Remover\backend"
call venv\Scripts\activate
uvicorn app.main:app --port 8000