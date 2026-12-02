FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN mkdir -p /data
CMD ["python","server.py","--host","0.0.0.0","--db","/data/queue.db","--module","starter"]
