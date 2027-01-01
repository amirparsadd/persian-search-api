FROM oven/bun:1.3.4-slim
WORKDIR /app
COPY --chown=bun:bun src ./src
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD ["bun", "-e", "if (!(await fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health')).ok) process.exit(1)"]
CMD ["bun", "src/index.ts"]
