# MediCore Cloud (`AWS EC2` + `k3s` + `Freelens` + `k9s`) Command & Operations Reference

A single-file quick reference for running, updating, troubleshooting, observing, and cost-managing your MediCore Kubernetes deployment on AWS EC2.

---

## 1. AWS EC2 Start / Stop & Cost Safety (Do This First)

- **Start Instance:** AWS Console → **EC2 → Instances** → select `medicore-k3s-node` → **Instance state → Start instance**.
- **Copy the New Public IPv4:** Every time EC2 stops and starts, AWS assigns a **new Public IPv4** (`<EC2_IP>`).
- **Update Security Group (`medicore-k3s-sg`):** If your home/Wi-Fi IP changed, go to **Security Groups → `medicore-k3s-sg` → Edit inbound rules** and set **My IP** for ports `22`, `30000`, `30080`, `30800`, `30301`.
- **Stop Instance When Done Testing:** Select `medicore-k3s-node` → **Instance state → Stop instance** → wait until state = **`Stopped`**.
  - Running `t3.large` (`us-east-1`): `~$0.0832/hr`.
  - Stopped `t3.large`: **`$0/hr` compute** (only `30 GiB gp3` EBS storage at `~$2.40/mo`).
  - Completely finished long-term: **Terminate instance** (`$0/mo`).

---

## 2. SSH Into EC2 (From Windows)

Open **Command Prompt (`cmd.exe`)** in `C:\Users\ghare\Downloads`:

```bat
ssh -i medicore-key.pem ubuntu@<EC2_IP>
```

*(If running from **PowerShell**, lock key permissions once if needed:)*
```powershell
icacls "$env:USERPROFILE\Downloads\medicore-key.pem" /inheritance:r /grant:r "$($env:USERNAME):(R)"
ssh -i "$env:USERPROFILE\Downloads\medicore-key.pem" ubuntu@<EC2_IP>
```

---

## 3. Initial Setup / Full Re-Deploy After IP Change

### Push Local Changes from Windows → GitHub
```powershell
git add .
git commit -m "Describe your changes"
git push
```

### Pull & Deploy on EC2 (`~/medicore`)
```bash
cd ~/medicore
git checkout -- scripts/deploy-aws-k3s.sh
git pull
chmod +x scripts/deploy-aws-k3s.sh
./scripts/deploy-aws-k3s.sh
```
- `./scripts/deploy-aws-k3s.sh` installs prerequisites (if missing), compiles all 10 Spring Boot JARs, builds and imports images into `k3s`, patches `<EC2_IP>` into CORS/Frontend, and applies `k8s/`.
- To also start `ollama` (`qwen2.5-coder:1.5b`) on the host VM:
  ```bash
  START_OLLAMA=true ./scripts/deploy-aws-k3s.sh
  ```

### Fast 30-Second IP Update (Skip Rebuilding Java When Only EC2 IP Changed)
Run on EC2 after restarting the instance with a new `<EC2_IP>`:
```bash
kubectl patch configmap medicore-config -n medicore --type merge -p '{"data":{"APP_CORS_ALLOWED_ORIGIN":"http://<EC2_IP>:30000","CORS_ALLOWED_ORIGIN":"http://<EC2_IP>:30000"}}'
kubectl rollout restart deployment/api-gateway deployment/identity-service -n medicore

sudo docker build \
  --build-arg "NEXT_PUBLIC_API_URL=http://<EC2_IP>:30080" \
  --build-arg "NEXT_PUBLIC_ML_DETECTOR_URL=http://<EC2_IP>:30800" \
  -t selfhealingmicroservicearchitecture-frontend:latest \
  ~/medicore/frontend
sudo docker save selfhealingmicroservicearchitecture-frontend:latest | sudo k3s ctr images import -
sudo docker rmi selfhealingmicroservicearchitecture-frontend:latest
kubectl delete pod -n medicore -l app=frontend
```

---

## 4. `kubectl` Setup & Essential Kubernetes Commands (On EC2)

### One-Time `kubeconfig` Setup for `ubuntu` User
```bash
mkdir -p ~/.kube
sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
sudo chown $(id -u):$(id -g) ~/.kube/config
echo 'export KUBECONFIG=~/.kube/config' >> ~/.bashrc
export KUBECONFIG=~/.kube/config
```

### Inspecting Pods, Services & Logs
```bash
# Watch all Pods in medicore namespace
kubectl get pods -n medicore -w

# List all Services & NodePorts
kubectl get svc -n medicore

# Check logs of any service (live or previous crash)
kubectl logs -n medicore -l app=ml-anomaly-detector --tail=50
kubectl logs -n medicore -l app=identity-service --previous --tail=50

# Describe a stuck/pending Pod (shows scheduling/pull errors)
kubectl describe pod -n medicore <pod-name> | tail -n 25

# Clean up any failed/evicted/terminating Pods
kubectl delete pod -n medicore --field-selector=status.phase!=Running
kubectl delete pod -n medicore <stuck-pod> --force --grace-period=0
```

### Re-Applying Manifests & Restarting a Single Service
```bash
kubectl apply -f k8s/
kubectl rollout restart deployment/<service-name> -n medicore
kubectl rollout status deployment/<service-name> -n medicore
```

---

## 5. Rebuilding a Single Modified Service on EC2

### Example: Python (`ml-anomaly-detector`)
```bash
sudo docker build -t selfhealingmicroservicearchitecture-ml-anomaly-detector:latest ~/medicore/ml-anomaly-detector
sudo docker save selfhealingmicroservicearchitecture-ml-anomaly-detector:latest | sudo k3s ctr images import -
sudo docker rmi selfhealingmicroservicearchitecture-ml-anomaly-detector:latest
kubectl delete pod -n medicore -l app=ml-anomaly-detector
```

### Example: Java Spring Boot Service (e.g., `clinical-service`)
```bash
cd ~/medicore
mvn -f clinical-service/pom.xml package -DskipTests
sudo docker build -t selfhealingmicroservicearchitecture-clinical-service:latest ./clinical-service
sudo docker save selfhealingmicroservicearchitecture-clinical-service:latest | sudo k3s ctr images import -
sudo docker rmi selfhealingmicroservicearchitecture-clinical-service:latest
kubectl delete pod -n medicore -l app=clinical-service
```

---

## 6. Local LLM (`Ollama`) on EC2 Host

Start `ollama` and pull `qwen2.5-coder:1.5b` (~1 GB RAM):
```bash
cd ~/medicore
sudo docker compose --profile ai-agent up -d ollama
sudo docker exec ollama ollama pull qwen2.5-coder:1.5b
```

Point `k3s` (`ml-anomaly-detector`) to the EC2 host's private IP (check `hostname -I | awk '{print $1}'`):
```bash
HOST_IP="$(hostname -I | awk '{print $1}')"
kubectl patch configmap medicore-config -n medicore --type merge -p "{\"data\":{\"OLLAMA_BASE_URL\":\"http://${HOST_IP}:11434\"}}"
kubectl rollout restart deployment/ml-anomaly-detector -n medicore
```

---

## 7. Disk Space & `k3s` `DiskPressure` Prevention (30 GiB Root Disk)

If `df -h /` approaches `85%`, `k3s` triggers `DiskPressure` and evicts local images. Run these safe cleanup commands anytime:

```bash
rm -rf ~/.m2 ~/medicore/*/target
sudo docker builder prune -af
sudo k3s crictl rmi --prune
sudo journalctl --vacuum-size=100M
df -h /
```

If `k3s` already set a `DiskPressure` taint after you freed space, restart `k3s` to clear it in 5 seconds:
```bash
sudo systemctl restart k3s
```

---

## 8. Browser URLs & Webcam QR Login Fix (`http://`)

Replace `<EC2_IP>` with your current EC2 Public IPv4:
- **MediCore Frontend:** `http://<EC2_IP>:30000`
- **AI Self-Healing & Remediation Console:** `http://<EC2_IP>:30000/remediation`
- **Patient Portal:** `http://<EC2_IP>:30000/portal`
- **API Gateway:** `http://<EC2_IP>:30080`
- **ML Anomaly Detector (Swagger Docs):** `http://<EC2_IP>:30800/docs`
- **Grafana:** `http://<EC2_IP>:30301`

### Allow Camera for QR Login on `http://<EC2_IP>:30000`
1. Open `chrome://flags/#unsafely-treat-insecure-origin-as-secure` (or `edge://flags/#unsafely-treat-insecure-origin-as-secure`).
2. Set to **Enabled**.
3. Enter `http://<EC2_IP>:30000` in the text box and click **Relaunch**.

---

## 9. Self-Healing & AI Remediation Verification Tests (On EC2)

### Test 1: Kubernetes Native Pod Crash Recovery
```bash
kubectl delete pod -n medicore -l app=doctor-service
kubectl get pods -n medicore -w
```

### Test 2: Watcher Telemetry & `K8sRecoveryExecutor`
```bash
for i in $(seq 1 300); do
  curl -s -o /dev/null http://localhost:30080/doctors/nonexistent-trigger-$i &
done
wait
kubectl logs -n medicore -l app=ml-anomaly-detector --tail=30
```

### Test 3: Stateful Service Escalation → Local-LLM Remediation Draft
```bash
curl -s -X POST http://localhost:30800/remediation/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "service_name": "clinical-service",
    "reason": "Sustained 5xx spike on /clinical/v1/diagnostics/worklist",
    "telemetry": {"latency_ms": 920.5, "error_rate": 0.28, "active_db_connections": 12},
    "logs_excerpt": "java.lang.NullPointerException: Cannot invoke getOrderEntryId() at LabDiagnosticsService.java:142"
  }' | python3 -m json.tool
```

---

## 10. Connecting **Freelens** & **k9s** from Windows (Via SSH Tunnel)

### Step 1: Download `k3s` Kubeconfig (One-Time, or After Recreating Cluster)
From Windows Command Prompt (`C:\Users\ghare\Downloads`):
```bat
mkdir C:\Users\ghare\.kube
scp -i medicore-key.pem ubuntu@<EC2_IP>:~/.kube/config C:\Users\ghare\.kube\ec2-k3s-config
```

### Step 2: Open SSH Tunnel (Keep This Terminal Open)
```bat
ssh -i medicore-key.pem -N -L 6443:127.0.0.1:6443 ubuntu@<EC2_IP>
```

### Step 3A: Open in **Freelens**
1. **File / Catalog → Add Cluster** → select `C:\Users\ghare\.kube\ec2-k3s-config`.
2. Open the **`default`** cluster (`https://127.0.0.1:6443`), **not** `docker-desktop`.
3. Set top-right Namespace filter to **`medicore`**.
4. *(Optional Cluster Charts)* **Cluster Settings → Metrics** → set Prometheus service address to `medicore/prometheus:9090` (after applying `k8s/07-cluster-metrics.yaml`).

### Step 3B: Open in **k9s**
In another Windows terminal:
```bat
k9s --kubeconfig C:\Users\ghare\.kube\ec2-k3s-config -n medicore
```
Useful `k9s` shortcuts:
- `:xray deploy` — Live Deployment → ReplicaSet → Pod → Service/ConfigMap dependency tree
- `:po` — Pods | `:svc` — Services | `:deploy` — Deployments
- `l` — Live logs | `d` — Describe/Events | `Ctrl+K` — Kill Pod (test self-healing)
