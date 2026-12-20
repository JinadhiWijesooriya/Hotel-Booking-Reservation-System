FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["sh", "-c", "python -c \"import os, time, socket; host=os.getenv('POSTGRES_HOST','db'); port=int(os.getenv('POSTGRES_PORT','5432'));\nfor i in range(30):\n    try:\n        s=socket.create_connection((host, port), timeout=2); s.close(); print('PostgreSQL ready'); break\n    except OSError as e:\n        print(f'Waiting for {host}:{port} ({i+1}/30): {e}'); time.sleep(2)\n\" && python manage.py migrate && python manage.py seed_data && gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3"]
