# syntax=docker/dockerfile:1

# Frontend TechShop: Vite build ra tệp tĩnh, Nginx phục vụ tệp và chuyển /api sang backend.

# ---------- Chặng 1: build ----------
FROM node:20-alpine AS build
WORKDIR /app

# Cài phụ thuộc trước khi chép mã để Docker cache lớp này khi chỉ đổi mã.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Mặc định gọi API bằng đường dẫn tương đối: Nginx trong image chuyển /api sang backend,
# nên cùng một image chạy được qua IP:cổng lẫn qua tên miền.
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# ---------- Chặng 2: runtime ----------
# Bản unprivileged chạy Nginx bằng user thường, lắng nghe cổng 8080.
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

USER root
RUN apk upgrade --no-cache
USER 101

# File trong templates/ được envsubst thay biến rồi ghi vào conf.d lúc container khởi động.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

# Địa chỉ backend trong mạng Docker, đổi được lúc chạy mà không cần build lại.
ENV BACKEND_UPSTREAM=be:3000

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
