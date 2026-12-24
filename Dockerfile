FROM docker.io/library/node:22-alpine AS builder
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY index.html tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts ./
COPY src ./src
RUN npm run build

FROM docker.io/nginxinc/nginx-unprivileged:1.27-alpine-slim AS runtime
USER root
RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/* \
    && find / -xdev -perm /6000 -type f -exec chmod a-s {} + 2>/dev/null || true
COPY --chown=root:root --chmod=0644 docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=builder --chown=root:root /app/dist /usr/share/nginx/html
RUN chmod -R a+rX,u-w,g-w,o-w /usr/share/nginx/html
USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
