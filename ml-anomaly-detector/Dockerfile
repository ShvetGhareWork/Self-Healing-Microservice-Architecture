FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_HOME=/app \
    MODEL_PATH=/app/models/isolation_forest.joblib \
    METADATA_PATH=/app/models/model_metadata.json \
    PREPROCESSING_PATH=/app/models/preprocessing.joblib

WORKDIR ${APP_HOME}

COPY requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

COPY . .

RUN if [ ! -f /app/models/isolation_forest.joblib ]; then \
        python scripts/generate_data.py && python scripts/train.py; \
    fi

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health').read()" || exit 1

CMD ["uvicorn", "src.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
