# Use Rust official image
FROM rust:1.94-bookworm AS builder

WORKDIR /build

# Copy manifests
COPY Cargo.toml Cargo.lock ./

# Copy source code
COPY src ./src

# Build without the default `devtools` feature (database browser, dev only)
RUN cargo build --release --locked --no-default-features

# Runtime stage
FROM debian:bookworm-slim

# Install Docker CLI (needed to call SingleFile container)
RUN apt-get update && \
    apt-get install -y \
    ca-certificates \
    curl \
    gnupg \
    lsb-release && \
    install -m 0755 -d /etc/apt/keyrings && \
    curl -fsSL https://download.docker.com/linux/debian/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg && \
    chmod a+r /etc/apt/keyrings/docker.gpg && \
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/debian $(lsb_release -cs) stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null && \
    apt-get update && \
    apt-get install -y docker-ce-cli && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy the built binary
COPY --from=builder /build/target/release/excaliannotate-backend /app/excaliannotate-backend

# Create data directory
RUN mkdir -p /app/data

# Expose port
EXPOSE 3000

# Run the binary
CMD ["/app/excaliannotate-backend"]
