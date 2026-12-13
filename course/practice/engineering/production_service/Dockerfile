FROM python:3.12-slim
WORKDIR /app
COPY service.py /app/service.py
USER 10001
EXPOSE 8090
HEALTHCHECK --interval=10s --timeout=2s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8090/healthz', timeout=1)"
CMD ["python", "-u", "service.py", "--host", "0.0.0.0", "--port", "8090", "--traces", "/tmp/traces.jsonl"]
