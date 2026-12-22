# Leadtrawl backend: FastAPI + Playwright (Chromium)
FROM python:3.13-slim

WORKDIR /app
ENV PYTHONPATH=/app \
    PYTHONUNBUFFERED=1

# curl is used by the healthcheck; Playwright installs the browser's system libraries itself.
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && playwright install --with-deps chromium

COPY app/ ./app/
COPY backend/ ./backend/
COPY config/ ./config/
COPY main.py ./

RUN mkdir -p output backend/data

EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
