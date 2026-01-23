# Production Ready Web Application

A full-stack, production-ready web application deployed on Azure with built-in observability, security best practices, and automated patching.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Azure Container Apps                          │
│  ┌─────────────────────┐              ┌─────────────────────┐          │
│  │     Frontend        │              │      Backend        │          │
│  │  (Node.js + HTML)   │─────────────▶│    (Node.js API)    │          │
│  │     Port 3000       │              │     Port 8080       │          │
│  └─────────────────────┘              └──────────┬──────────┘          │
│                                                  │                      │
└──────────────────────────────────────────────────┼──────────────────────┘
                                                   │
                                                   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                              Azure Cosmos DB                             │
│                         (Serverless, SQL API)                            │
└──────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│                    Observability (Application Insights)                  │
│              Logs, Metrics, Traces, Live Metrics, Alerts                │
└──────────────────────────────────────────────────────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- [Azure CLI](https://docs.microsoft.com/cli/azure/install-azure-cli)
- [Azure Developer CLI (azd)](https://learn.microsoft.com/azure/developer/azure-developer-cli/install-azd)
- [Docker](https://www.docker.com/get-started)
- [Node.js 20+](https://nodejs.org/)

### Deploy to Azure

```bash
# Login to Azure
azd auth login

# Initialize environment (first time only)
azd init

# Provision infrastructure and deploy
azd up
```

### Local Development

```bash
# Start backend
cd src/backend
npm install
npm start

# Start frontend (new terminal)
cd src/frontend
npm install
npm start
```

Access:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8080

## 📁 Project Structure

```
├── .github/
│   ├── workflows/
│   │   ├── azure-deploy.yml      # Main CI/CD pipeline
│   │   └── container-updates.yml # Base image update checks
│   └── dependabot.yml            # Dependency updates
├── infra/
│   ├── main.bicep                # Main infrastructure
│   ├── main.parameters.json      # Parameters
│   └── modules/
│       └── infrastructure.bicep  # All Azure resources
├── src/
│   ├── frontend/                 # Frontend application
│   │   ├── index.html
│   │   ├── server.js
│   │   ├── package.json
│   │   └── Dockerfile
│   └── backend/                  # Backend API
│       ├── server.js
│       ├── package.json
│       └── Dockerfile
├── azure.yaml                    # Azure Developer CLI config
└── README.md
```

## 🔐 Security Best Practices

### Authentication & Authorization
- ✅ **Managed Identity**: User-assigned managed identity for all Azure service authentication
- ✅ **No Hardcoded Secrets**: All secrets managed via environment variables or Key Vault
- ✅ **RBAC**: Least-privilege role assignments (AcrPull, Cosmos DB Data Contributor)

### Container Security
- ✅ **Non-root User**: Containers run as non-root user
- ✅ **Multi-stage Builds**: Minimal production images
- ✅ **Health Checks**: Liveness and readiness probes configured
- ✅ **Vulnerability Scanning**: Trivy scans in CI/CD pipeline

### Network Security
- ✅ **HTTPS Only**: TLS enforced on all endpoints
- ✅ **CORS Policy**: Configured for frontend-backend communication
- ✅ **CSP Headers**: Content Security Policy in frontend

### Data Security
- ✅ **Encryption at Rest**: Cosmos DB encryption enabled by default
- ✅ **Encryption in Transit**: TLS for all connections
- ✅ **Input Validation**: Server-side validation on all inputs

## 📊 Observability

### Application Insights
- **Automatic Instrumentation**: Request tracking, dependency tracking, exception logging
- **Live Metrics**: Real-time performance monitoring
- **Application Map**: Visual dependency mapping
- **Log Analytics**: Centralized logging with KQL queries

### Metrics Collected
- Request rate and latency
- Dependency call duration
- Exception rates
- Custom business metrics

### Accessing Logs
```bash
# View logs via Azure CLI
az monitor app-insights query --app <app-insights-name> \
  --analytics-query "traces | take 100"
```

## 🔄 Patching and Updates Strategy

### Automated Dependency Updates (Dependabot)

| Component | Schedule | Grouping |
|-----------|----------|----------|
| npm (frontend) | Weekly (Monday) | Minor/patch grouped |
| npm (backend) | Weekly (Monday) | Azure SDK separate |
| Docker images | Weekly (Tuesday) | Per service |
| GitHub Actions | Weekly (Monday) | Per action |

### Container Base Image Updates
- Daily checks for Node.js 20 Alpine updates
- Automated rebuild triggers on security patches
- Workflow dispatch for manual updates

### Application Updates
1. **Development**: Push to feature branch
2. **PR Review**: Security scan + infrastructure validation
3. **Merge to Main**: Auto-deploy to dev environment
4. **Promotion**: Manual approval for staging/production

### Infrastructure Updates
- Bicep modules updated via PR process
- What-if deployment preview before changes
- Staged rollout: dev → staging → production

## 🔧 Configuration

### Environment Variables

**Backend:**
| Variable | Description | Required |
|----------|-------------|----------|
| `COSMOS_ENDPOINT` | Cosmos DB endpoint | Yes |
| `COSMOS_DATABASE` | Database name | No (default: appdb) |
| `COSMOS_CONTAINER` | Container name | No (default: items) |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | App Insights connection | Yes |
| `AZURE_CLIENT_ID` | Managed identity client ID | Yes |
| `ALLOWED_ORIGINS` | CORS origins (comma-separated) | No |

**Frontend:**
| Variable | Description | Required |
|----------|-------------|----------|
| `API_URL` | Backend API URL | Yes |
| `PORT` | Server port | No (default: 3000) |

## 📈 Scaling

### Automatic Scaling
Container Apps configured with HTTP-based scaling:
- **Min replicas**: 1
- **Max replicas**: 10 (backend), 5 (frontend)
- **Scale trigger**: 100 concurrent requests

### Manual Scaling
```bash
# Update via Azure CLI
az containerapp update --name <app-name> \
  --resource-group <rg-name> \
  --min-replicas 2 \
  --max-replicas 20
```

## 🧪 Testing

### Health Endpoints
- Frontend: `GET /health`
- Backend: `GET /api/health`

### API Endpoints
- `GET /api/items` - List all items
- `POST /api/items` - Create new item
- `GET /api/items/:id` - Get item by ID
- `DELETE /api/items/:id` - Delete item

## 📝 Deployment Commands

```bash
# Full deployment
azd up

# Infrastructure only
azd provision

# Application only
azd deploy

# Preview changes
azd provision --preview

# View environment variables
azd env get-values

# Clean up all resources
azd down --purge
```

## 🆘 Troubleshooting

### View Container Logs
```bash
az containerapp logs show --name <app-name> \
  --resource-group <rg-name> --follow
```

### Check Deployment Status
```bash
az containerapp revision list --name <app-name> \
  --resource-group <rg-name> -o table
```

### Common Issues
1. **502 Bad Gateway**: Check container health probes and startup time
2. **Authentication Errors**: Verify managed identity role assignments
3. **Database Connection**: Check Cosmos DB firewall and RBAC settings

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.
