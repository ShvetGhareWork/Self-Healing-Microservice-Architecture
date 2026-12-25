# MediCore EHR — Kubernetes & Helm Deployment Guide

This guide explains how the Kubernetes (`k8s/`) and Helm (`helm/medicore-ehr/`) setup works and how to run and test it locally on Windows.

---

## 1. Core Kubernetes Concepts (Compared to Docker Compose)

- **Namespace (`medicore`)**: Logical folder isolating all MediCore Pods, Services, and Secrets from other workloads.
- **Pod**: The smallest unit in Kubernetes (1 container + its shared network IP). You never manage Pods directly — **Deployments** manage them for you.
- **Deployment**: Ensures `N` replicas of a service are always running. If a Pod crashes or is deleted by `KubernetesRecoveryExecutor`, the Deployment immediately creates a replacement Pod.
- **Service**: Provides a stable internal DNS name (e.g., `http://patient-service:8082`) and load-balances across Pods. `NodePort` Services expose ports to your Windows browser (`30000` for Frontend, `30080` for API Gateway, `30800` for ML Detector, `30301` for Grafana).
- **ConfigMap & Secret**: `ConfigMap` holds non-sensitive URLs/flags (`k8s/01-configmap-secrets.yaml`), while `Secret` stores passwords and API keys (`DB_PASSWORD`, `JWT_SECRET_KEY`, `GROQ_API_KEY`).
- **RBAC (`ServiceAccount` + `Role` + `RoleBinding`)**: Grants `ml-anomaly-detector` (`medicore-watcher-sa`) permission to list/delete Pods and scale Deployments inside the `medicore` namespace via the Kubernetes API.

---

## 2. How Application-Aware K8s Self-Healing Works

1. Kubernetes's built-in `livenessProbe` (`/actuator/health`) only checks if a Pod is alive — it will blindly kill a Pod even if it is mid-transaction.
2. Our **`telemetry_watcher.py`** + **`KubernetesRecoveryExecutor`** (`ml-anomaly-detector/src/watcher/k8s_executor.py`) adds an application-aware control loop:
   - Reads Prometheus metrics and scores them with Isolation Forest + weekly adaptive thresholds.
   - Checks **HikariCP active DB connections** and **in-flight HTTP requests**.
   - If a `STATELESS_AUTO_HEAL` service is confirmed anomalous with `0` active writes and `RECOVERY_BACKEND=kubernetes`, it calls `core_v1.delete_namespaced_pod(...)` so Kubernetes replaces the Pod cleanly.
   - If a `STATEFUL_TRANSACTIONAL` service (`patient-service`, `clinical-service`, `appointment-service`, `insurance-service`) is mid-transaction, it defers Pod deletion and triggers `HUMAN_ESCALATION` + `RemediationAgent` (`qwen2.5-coder:3b`).

---

## 3. Running Locally on Windows (Docker Desktop Kubernetes)

### Step A: Enable Kubernetes in Docker Desktop
1. Open **Docker Desktop → Settings → Kubernetes**.
2. Check **Enable Kubernetes** and click **Apply & Restart**.
3. Verify `kubectl` works:
   ```powershell
   kubectl cluster-info
   ```

### Step B: Build Local Docker Images First
Because `k8s/` uses `imagePullPolicy: IfNotPresent`, Kubernetes reuses the images you build locally with Docker Compose:
```powershell
cd "c:\Self Healing MicroService Architecture"
docker compose build
```

### Step C: Validate & Deploy Raw Manifests (`k8s/`)
```powershell
# Dry-run validation
kubectl apply --dry-run=client -f k8s/

# Deploy all resources into the 'medicore' namespace
kubectl apply -f k8s/

# Watch Pods start up
kubectl get pods -n medicore -w
```

### Step D: Access Your Services
- **MediCore Frontend**: `http://localhost:30000`
- **API Gateway**: `http://localhost:30080`
- **ML Anomaly Detector & AI Remediation**: `http://localhost:30800/docs`
- **Grafana**: `http://localhost:30301`

### Step E: Deploy Using Helm (Optional Alternative)
```powershell
helm lint helm/medicore-ehr
helm upgrade --install medicore helm/medicore-ehr -n medicore --create-namespace
```

### Useful Troubleshooting Commands
```powershell
# View logs of any Pod
kubectl logs -n medicore deployment/ml-anomaly-detector -f

# Check all Services and NodePorts
kubectl get svc -n medicore

# Tear down the entire namespace cleanly
kubectl delete namespace medicore
```

---

## 4. Deploying on AWS EC2 (`t3.large` + `k3s`)

### Step 1: Set Up Billing & Cost-Anomaly Protection FIRST (Before Launching EC2)
1. **Enable IAM User Access to Billing** (if not using Root):
   - Sign in as Root → click your account name (top-right) → **Account** → scroll to **IAM User and Role Access to Billing Information** → **Edit** → check **Activate IAM Access** → **Update**.
2. **Create an AWS Budget (Hard Email Alerts)**:
   - Open **AWS Billing and Cost Management** → **Budgets** → **Create budget**.
   - Choose **Customize (advanced)** → **Cost budget**.
   - Name: `medicore-monthly-cap`, Period: **Monthly**, Budgeted amount: `$15.00` (or `$10.00`).
   - Add two alert thresholds:
     - **50% ($7.50) of Actual** → your email.
     - **80% ($12.00) of Forecasted** → your email.
3. **Enable AWS Cost Anomaly Detection**:
   - In **Billing and Cost Management** → **Cost Anomaly Detection** → **Cost monitors** → **Create monitor**.
   - Type: **AWS Services** (monitors EC2, EBS, Data Transfer, etc.).
   - Create an **Alert subscription** with threshold `> $2.00` (or `> 20%`) over expected spend → **Individual alerts** (immediate email) to your email address.
4. **Create a CloudWatch Billing Alarm (`us-east-1`)**:
   - Switch AWS Console region to **US East (N. Virginia) `us-east-1`** (AWS billing metrics are always published there).
   - **Billing and Cost Management** → **Billing preferences** → enable **Receive CloudWatch Billing Alerts**.
   - Open **CloudWatch** → **Alarms** → **All alarms** → **Create alarm** → **Select metric** → **Billing** → **Total Estimated Charge** → **USD**.
   - Set **Static** threshold `Greater than 10` USD → attach an **SNS topic** with your email subscription.

### Step 2: Launch the EC2 Instance (AWS Console)
1. Open **EC2** → choose a nearby region (e.g., `ap-south-1` Mumbai or `us-east-1` N. Virginia) → **Launch instance**.
2. **Name**: `medicore-k3s-node`.
3. **AMI**: **Ubuntu Server 24.04 LTS (HVM), SSD Volume Type** (`64-bit x86`).
4. **Instance type**: **`t3.large`** (2 vCPU, 8 GiB RAM — ~$0.0832/hr on-demand; **only billed while Running**).
   - *Configuration Note*: Leave **Auto-assign public IP** = **Enable**, and **do not** attach a separate NAT Gateway or Elastic IP (unattached Elastic IPs cost $0.005/hr).
5. **Key pair**: Click **Create new key pair** → name `medicore-key`, type **RSA**, format `.pem` → download and store safely.
6. **Network settings (Security Group)**:
   - Create security group `medicore-k3s-sg` with inbound TCP rules restricted to **My IP** during testing:
     - `22` (SSH — **My IP**)
     - `30000` (MediCore Frontend — **My IP**)
     - `30080` (API Gateway — **My IP**)
     - `30800` (ML Anomaly Detector & AI Remediation — **My IP**)
     - `30301` (Grafana — **My IP**)
   - *(Never leave port `22`, `30080`, or `30800` open to `0.0.0.0/0` unless you intend public demo access.)*
7. **Configure storage**: **1x 30 GiB `gp3`** root volume (`3000 IOPS`, `125 MB/s` baseline).
   - Enable **Delete on termination = Yes** so no orphaned EBS volume keeps billing if you terminate the instance later.
8. **Advanced details → Credit specification**:
   - Ensure **`T2/T3 Unlimited`** is **Disabled (Standard)** so a CPU loop cannot trigger surprise T3 CPU-credit overage charges.
9. Click **Launch instance**.

### Step 3: SSH In & Deploy MediCore on `k3s`
1. Copy your EC2 **Public IPv4 address** from the EC2 Console (note: stopping and starting EC2 assigns a new Public IPv4; re-run the patch step or script if the IP changes).
2. From PowerShell on your laptop:
   ```powershell
   ssh -i "$env:USERPROFILE\Downloads\medicore-key.pem" ubuntu@<EC2_PUBLIC_IP>
   ```
3. Inside the EC2 Ubuntu shell, clone the repo and run the one-command setup script:
   ```bash
   git clone <your-repo-url> medicore
   cd medicore
   chmod +x scripts/deploy-aws-k3s.sh
   ./scripts/deploy-aws-k3s.sh
   ```
   *(Pass `START_OLLAMA=true ./scripts/deploy-aws-k3s.sh` if you want to run `qwen2.5-coder:1.5b` locally on the VM; otherwise add your `GROQ_API_KEY` to `k8s/01-configmap-secrets.yaml`.)*
4. Watch all Pods come up:
   ```bash
   kubectl get pods -n medicore -w
   ```
5. Access the apps in your browser:
   - MediCore Frontend: `http://<EC2_PUBLIC_IP>:30000`
   - API Gateway: `http://<EC2_PUBLIC_IP>:30080`
   - ML Anomaly Detector & AI Remediation: `http://<EC2_PUBLIC_IP>:30800`
   - Grafana: `http://<EC2_PUBLIC_IP>:30301`

### Step 4: Ongoing Cost & Configuration Hygiene
- **Auto-Stop Guardrail (EC2)**: In **CloudWatch** → **Alarms**, or via **AWS EventBridge Scheduler**, stop `medicore-k3s-node` automatically at night (e.g., `00:00` IST) or when `CPUUtilization < 5%` for 2 hours so you never pay for an idle instance forgotten overnight.
- **Stop vs. Terminate**:
  - **Stop** when done testing for the day → compute billing drops to **$0/hr**; only 30 GB `gp3` EBS storage (~$2.40/month) is billed.
  - **Terminate** when completely finished with the cloud demo → deletes the EBS volume too (**$0/month**).
- **Avoid Hidden AWS Costs**:
  - Do **not** create AWS EKS ($72/mo control plane), RDS, ALB/ELB (~$16–$22/mo), or NAT Gateways (~$32/mo) — `k3s` + `NodePort` on a single `t3.large` avoids all of those fixed fees.
