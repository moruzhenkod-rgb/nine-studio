# Отчёты по продажам: тесты расчётов без базы идут при сборке
FROM python:3.13-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /api
COPY requirements.txt ./
RUN pip install --no-cache-dir --disable-pip-version-check -r requirements.txt

FROM base AS test
COPY requirements-dev.txt ./
RUN pip install --no-cache-dir --disable-pip-version-check -r requirements-dev.txt
COPY app ./app
COPY tests ./tests
RUN NO_DB=1 python -m pytest -q -p no:cacheprovider tests

FROM base
COPY --from=test /api/app ./app
USER nobody
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s CMD python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:3002/api/sales/health', timeout=4)"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "3002", "--no-access-log"]
