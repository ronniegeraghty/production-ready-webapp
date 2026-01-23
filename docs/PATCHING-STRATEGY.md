# Patching and Updates Strategy

This document outlines the comprehensive approach to keeping the production web application secure and up-to-date.

## Overview

Our patching strategy follows a layered approach:

1. **Infrastructure Layer**: Azure platform updates (managed by Azure)
2. **Container Layer**: Base image and runtime updates
3. **Application Layer**: npm dependencies and application code
4. **CI/CD Layer**: GitHub Actions and pipeline dependencies

## 🔄 Automated Updates

### 1. Dependabot Configuration

Dependabot automatically creates pull requests for dependency updates:

| Ecosystem | Directory | Schedule | Grouping Strategy |
|-----------|-----------|----------|-------------------|
| npm | `/src/frontend` | Weekly (Monday 6 AM UTC) | Minor/patch grouped |
| npm | `/src/backend` | Weekly (Monday 6 AM UTC) | Azure SDK separate, others grouped |
| Docker | `/src/frontend` | Weekly (Tuesday 6 AM UTC) | Per Dockerfile |
| Docker | `/src/backend` | Weekly (Tuesday 6 AM UTC) | Per Dockerfile |
| GitHub Actions | `/` | Weekly (Monday 6 AM UTC) | Per action |

### 2. Container Base Image Updates

**Daily Checks (3 AM UTC):**
- Workflow checks for new Node.js 20 Alpine image digests
- Notifications generated in workflow summary
- Manual trigger available for immediate rebuild

**Update Process:**
1. New base image detected
2. Rebuild triggered (manual or automatic)
3. Security scan on new image
4. Deploy to dev environment
5. Promote through environments after validation

### 3. Security Scanning

**On Every PR and Push:**
- Trivy filesystem scan for source code vulnerabilities
- Trivy container scan for built images
- Results uploaded to GitHub Security tab
- CRITICAL/HIGH severity issues flagged

## 🏗️ Azure Platform Updates

### Container Apps
Azure Container Apps provides automatic patching for:
- ✅ Underlying Kubernetes infrastructure
- ✅ Container runtime (containerd)
- ✅ Networking components
- ✅ Load balancers

**No action required** - Azure handles these transparently.

### Cosmos DB
- ✅ Automatic patching of database engine
- ✅ Zero-downtime updates
- ✅ Automatic backups (configured every 4 hours)

### Application Insights & Log Analytics
- ✅ Fully managed SaaS - no patching required
- ✅ Automatic feature updates

## 📋 Update Procedures

### Dependency Updates (npm)

1. **Review PR created by Dependabot**
   - Check changelog for breaking changes
   - Review security advisory if applicable

2. **Merge to main branch**
   - CI/CD automatically runs security scans
   - Infrastructure validation occurs
   - Deployment to dev environment

3. **Validate in dev environment**
   - Check Application Insights for errors
   - Run health checks
   - Test critical user flows

4. **Promote to production**
   - Trigger workflow with `prod` environment
   - Monitor during and after deployment

### Docker Base Image Updates

1. **Triggered by container-updates workflow**
   - Daily checks for new images
   - Compares image digests

2. **Rebuild process**
   - Triggers azure-deploy workflow
   - Builds new container with updated base
   - Runs security scan on new image

3. **Deployment**
   - Same process as application updates
   - Rolling deployment ensures zero downtime

### Security Patch (Critical)

For critical security vulnerabilities requiring immediate action:

```bash
# 1. Create hotfix branch
git checkout -b hotfix/security-patch

# 2. Update affected dependency
cd src/backend
npm update <package-name>

# 3. Test locally
npm test

# 4. Push and create PR
git push origin hotfix/security-patch

# 5. Fast-track review and merge

# 6. Manual deploy to production if needed
azd deploy --environment prod
```

## 🗓️ Update Schedule Summary

| Update Type | Frequency | Automation Level |
|-------------|-----------|------------------|
| npm dependencies | Weekly | Automatic PR |
| Docker base images | Weekly + daily check | Semi-automatic |
| GitHub Actions | Weekly | Automatic PR |
| Azure platform | Continuous | Fully managed |
| Security patches | As needed | Manual trigger |

## 📊 Monitoring Updates

### Health Metrics to Watch Post-Update

1. **Error Rate**: Application Insights → Failures blade
2. **Response Time**: Application Insights → Performance blade
3. **Availability**: Application Insights → Availability tests
4. **Container Restarts**: Container Apps → Metrics

### Rollback Procedure

If issues detected after update:

```bash
# 1. Check current revisions
az containerapp revision list --name <app-name> \
  --resource-group <rg-name> -o table

# 2. Activate previous revision
az containerapp revision activate --name <app-name> \
  --resource-group <rg-name> \
  --revision <previous-revision-name>

# 3. Deactivate problematic revision
az containerapp revision deactivate --name <app-name> \
  --resource-group <rg-name> \
  --revision <problematic-revision-name>
```

## 🔐 Security Considerations

### Before Merging Updates

- [ ] Review dependency changelog
- [ ] Check for known vulnerabilities in new version
- [ ] Verify no breaking API changes
- [ ] Confirm CI/CD pipeline passes
- [ ] Security scan shows no new vulnerabilities

### After Deploying Updates

- [ ] Monitor error rates for 1 hour
- [ ] Check Application Insights for anomalies
- [ ] Verify health endpoints responding
- [ ] Confirm database connectivity
- [ ] Test critical user flows

## 📞 Escalation

### Update Failure Escalation Path

1. **Automated alerts** → Application Insights alerts
2. **On-call engineer** → Investigate and assess
3. **Rollback if needed** → Previous revision activation
4. **Post-mortem** → Document and improve process

## 📝 Changelog

Track all significant updates:

| Date | Type | Description | PR |
|------|------|-------------|-----|
| YYYY-MM-DD | Dependency | Updated @azure/cosmos to X.Y.Z | #123 |
| YYYY-MM-DD | Base Image | Node.js 20.x.x → 20.y.y | #124 |
| YYYY-MM-DD | Security | Patched CVE-XXXX-YYYY | #125 |
