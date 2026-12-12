# Calculateur VLSM

## Backend (Python 3.10+)
    cd backend
    pip install -r requirements.txt
    ollama pull qwen3.5:9b        # IA locale, Ollama doit tourner
    uvicorn app.main:app --reload

Documentation interactive : http://localhost:8000/docs

## Frontend (Node 18+)
    cd frontend
    npm install
    npm run dev
