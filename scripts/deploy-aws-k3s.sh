#!/usr/bin/env bash
set -euo pipefail

# MediCore EHR — One-Command AWS EC2 (Ubuntu 22.04/24.04) k3s Deployment Script
# Recommended instance: t3.large (2 vCPU, 8 GB RAM) + 30 GB gp3 EBS

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

echo "=== [1/6] Installing prerequisites (Docker, Java 21, Maven, k3s) ==="
sudo apt-get update -y
sudo apt-get install -y curl git openjdk-21-jdk maven docker.io docker-compose-v2
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER" || true

if ! command -v k3s >/dev/null 2>&1; then
  curl -sfL https://get.k3s.io | sh -
fi

mkdir -p "$HOME/.kube"
sudo cp /etc/rancher/k3s/k3s.yaml "$HOME/.kube/config"
sudo chown "$USER:$USER" "$HOME/.kube/config"
export KUBECONFIG="$HOME/.kube/config"

echo "=== [2/6] Detecting EC2 Public IP ==="
EC2_PUBLIC_IP="${EC2_PUBLIC_IP:-$(curl -s --max-time 5 http://checkip.amazonaws.com || true)}"
if [ -z "$EC2_PUBLIC_IP" ]; then
  EC2_PUBLIC_IP="$(hostname -I | awk '{print $1}')"
fi
echo "Using Public IP: $EC2_PUBLIC_IP"

echo "=== [3/6] Packaging Spring Boot Microservices ==="
JAVA_SERVICES=(
  eureka-server
  api-gateway
  identity-service
  patient-service
  doctor-service
  department-service
  appointment-service
  insurance-service
  admin-analytics-service
  clinical-service
)
for svc in "${JAVA_SERVICES[@]}"; do
  echo "Building JAR for $svc..."
  (cd "$REPO_ROOT/$svc" && mvn package -DskipTests -q)
done

echo "=== [4/6] Building Container Images ==="
sudo COMPOSE_PROJECT_NAME=selfhealingmicroservicearchitecture docker compose build
sudo docker build \
  --build-arg "NEXT_PUBLIC_API_URL=http://${EC2_PUBLIC_IP}:30080" \
  --build-arg "NEXT_PUBLIC_ML_DETECTOR_URL=http://${EC2_PUBLIC_IP}:30800" \
  -t selfhealingmicroservicearchitecture-frontend:latest \
  "$REPO_ROOT/frontend"

echo "=== [5/6] Importing Images into k3s containerd & Cleaning Build Cache ==="
rm -rf ~/.m2 "$REPO_ROOT"/*/target
IMAGES=$(sudo docker images --format '{{.Repository}}:{{.Tag}}' | grep '^selfhealingmicroservicearchitecture-' || true)
for img in $IMAGES; do
  echo "Importing $img into k3s..."
  sudo docker save "$img" | sudo k3s ctr images import -
  sudo docker rmi "$img" >/dev/null 2>&1 || true
done
sudo docker builder prune -af >/dev/null 2>&1 || true

echo "=== [6/6] Patching EC2 IP & Applying Kubernetes Manifests ==="
TMP_K8S="$(mktemp -d)"
cp -r "$REPO_ROOT/k8s/"* "$TMP_K8S/"
sed -i "s|http://localhost:30000|http://${EC2_PUBLIC_IP}:30000|g" "$TMP_K8S/01-configmap-secrets.yaml"
sed -i "s|http://localhost:30080|http://${EC2_PUBLIC_IP}:30080|g" "$TMP_K8S/06-frontend.yaml"
sed -i "s|http://localhost:30800|http://${EC2_PUBLIC_IP}:30800|g" "$TMP_K8S/06-frontend.yaml"
sed -i "s|medicore.localhost|${EC2_PUBLIC_IP}.nip.io|g" "$TMP_K8S/06-frontend.yaml"

# Generate a strong production JWT secret if the manifest still contains the placeholder
if grep -q "replace-with-at-least-32-bytes-production-jwt-secret" "$TMP_K8S/01-configmap-secrets.yaml"; then
  STRONG_JWT="$(openssl rand -hex 32)"
  sed -i "s|replace-with-at-least-32-bytes-production-jwt-secret|${STRONG_JWT}|g" "$TMP_K8S/01-configmap-secrets.yaml"
fi

# Inject GROQ_API_KEY from shell environment into temporary manifest if provided (never committed to Git)
if [ -n "${GROQ_API_KEY:-}" ]; then
  sed -i "s|GROQ_API_KEY: \"\"|GROQ_API_KEY: \"${GROQ_API_KEY}\"|g" "$TMP_K8S/01-configmap-secrets.yaml"
fi

# Generate TLS secret for k3s Traefik Ingress (enables https://<EC2_IP>.nip.io for webcam QR login)
TLS_DIR="$(mktemp -d)"
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "$TLS_DIR/tls.key" -out "$TLS_DIR/tls.crt" \
  -subj "/CN=${EC2_PUBLIC_IP}.nip.io" \
  -addext "subjectAltName=DNS:${EC2_PUBLIC_IP}.nip.io,IP:${EC2_PUBLIC_IP}" >/dev/null 2>&1
kubectl create secret tls medicore-tls --cert="$TLS_DIR/tls.crt" --key="$TLS_DIR/tls.key" -n medicore --dry-run=client -o yaml | kubectl apply -f -
rm -rf "$TLS_DIR"

# On k3s, allow Pods to reach host services via the EC2 host IP if ollama runs on host
HOST_IP="$(hostname -I | awk '{print $1}')"
if [ -n "$HOST_IP" ]; then
  sed -i "s|http://host.docker.internal:11434|http://${HOST_IP}:11434|g" "$TMP_K8S/01-configmap-secrets.yaml"
fi

kubectl apply -f "$TMP_K8S/"
rm -rf "$TMP_K8S"

if [ "${START_OLLAMA:-false}" = "true" ]; then
  echo "Starting lightweight ollama (qwen2.5-coder:1.5b) container on host..."
  sudo docker compose --profile ai-agent up -d ollama
  sudo docker exec ollama ollama pull qwen2.5-coder:1.5b
fi

echo ""
echo "=== Deployment Complete ==="
echo "Watch Pods:   kubectl get pods -n medicore -w"
echo "Frontend:     http://${EC2_PUBLIC_IP}:30000"
echo "AI Console:   http://${EC2_PUBLIC_IP}:30000/remediation"
echo "API Gateway:  http://${EC2_PUBLIC_IP}:30080"
echo "ML Detector:  http://${EC2_PUBLIC_IP}:30800/docs"
echo "Grafana:      http://${EC2_PUBLIC_IP}:30301"
