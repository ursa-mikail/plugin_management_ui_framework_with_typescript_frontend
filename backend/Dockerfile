FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY go.mod ./
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o server ./cmd/server

FROM alpine:3.19
RUN apk add --no-cache \
    bash \
    ca-certificates \
    python3 \
    py3-pip \
    curl \
    wget \
    jq \
    file \
    coreutils
WORKDIR /app
COPY --from=builder /app/server .
# Create the shared output dir — docker-compose will mount ./output here
RUN mkdir -p /output /plugins
EXPOSE 8080
ENV PORT=8080
ENV PLUGIN_DIR=/plugins
CMD ["./server"]
