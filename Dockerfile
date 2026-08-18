FROM node:20-alpine

WORKDIR /app
COPY . .

# داده‌ها باید روی والیوم پایدار مانت شوند
RUN mkdir -p /app/data
VOLUME ["/app/data"]

ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=4s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/products > /dev/null || exit 1

CMD ["node", "server.js"]
