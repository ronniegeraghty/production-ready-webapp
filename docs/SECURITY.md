# Security Best Practices

This document details the security measures implemented in this production-ready web application.

## 🔐 Authentication & Authorization

### Managed Identity
All Azure service authentication uses User-Assigned Managed Identity:

```bicep
resource userAssignedIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'az${abbrs.userAssignedIdentity}${resourceToken}'
  location: location
}
```

**Benefits:**
- No credentials stored in code or configuration
- Automatic credential rotation by Azure
- Audit trail of all access

### Role-Based Access Control (RBAC)

| Principal | Resource | Role | Purpose |
|-----------|----------|------|---------|
| Managed Identity | Container Registry | AcrPull | Pull container images |
| Managed Identity | Cosmos DB | Data Contributor | Read/write data |

### No Hardcoded Secrets

All sensitive values are:
1. Stored in Container Apps secrets
2. Injected as environment variables
3. Never logged or exposed

## 🐳 Container Security

### Non-Root Execution

Both containers run as non-root users:

```dockerfile
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001
USER nodejs
```

### Multi-Stage Builds

Minimal production images reduce attack surface:

```dockerfile
# Build stage - has dev dependencies
FROM node:20-alpine AS build
# ...build steps...

# Production stage - minimal
FROM node:20-alpine
# Only production dependencies
```

### Health Checks

Container health is monitored:

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:8080/api/health', ...)"
```

### Vulnerability Scanning

Trivy scans run on every build:

```yaml
- name: Scan image for vulnerabilities
  uses: aquasecurity/trivy-action@master
  with:
    image-ref: 'backend:${{ github.sha }}'
    severity: 'CRITICAL,HIGH'
```

## 🌐 Network Security

### HTTPS Enforcement

All traffic uses TLS:

```bicep
ingress: {
  external: true
  transport: 'http'  // Container Apps handles TLS termination
  allowInsecure: false  // Redirects HTTP to HTTPS
}
```

### CORS Configuration

Controlled cross-origin access:

```bicep
corsPolicy: {
  allowedOrigins: ['*']  // Restrict in production
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
  allowedHeaders: ['*']
  maxAge: 86400
}
```

### Content Security Policy

Frontend includes CSP headers:

```html
<meta http-equiv="Content-Security-Policy" 
  content="default-src 'self'; 
           script-src 'self' 'unsafe-inline'; 
           connect-src 'self' https://*.azurecontainerapps.io">
```

## 💾 Data Security

### Encryption at Rest

Cosmos DB automatically encrypts all data:
- Service-managed keys by default
- Customer-managed keys available for enhanced control

### Encryption in Transit

All connections use TLS:
- Frontend ↔ Backend: HTTPS
- Backend ↔ Cosmos DB: TLS 1.2+
- Backend ↔ Application Insights: HTTPS

### Input Validation

Server-side validation on all inputs:

```javascript
if (!body.title || typeof body.title !== 'string' || body.title.trim().length === 0) {
  sendJSON(res, 400, { error: 'Title is required' });
  return;
}

const item = {
  title: body.title.trim().substring(0, 200),  // Limit length
  description: (body.description || '').trim().substring(0, 1000),
};
```

### Output Encoding

XSS prevention via HTML escaping:

```javascript
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
```

## 📊 Security Monitoring

### Application Insights

Automatic security monitoring:
- Failed authentication attempts
- Unusual traffic patterns
- Exception tracking with stack traces

### Audit Logging

Azure Activity Log captures:
- Resource modifications
- Role assignments
- Access attempts

### Alerts (Recommended Setup)

Configure alerts for:
- High error rates (>5% of requests)
- Authentication failures
- Unusual geographic access patterns

## 🔄 Security Updates

### Dependency Scanning

Dependabot monitors for:
- Known vulnerabilities (CVEs)
- Outdated packages
- License compliance issues

### Container Updates

Regular base image updates:
- Weekly scheduled checks
- Immediate rebuild for critical CVEs

### Security Response

For critical vulnerabilities:
1. Assess impact and exposure
2. Apply patch in hotfix branch
3. Fast-track review and testing
4. Deploy to all environments

## ✅ Security Checklist

### Development
- [ ] No secrets in source code
- [ ] Input validation on all endpoints
- [ ] Output encoding for user content
- [ ] Dependencies from trusted sources

### Deployment
- [ ] Managed Identity configured
- [ ] RBAC roles are least-privilege
- [ ] HTTPS enforced
- [ ] Health checks configured

### Operations
- [ ] Application Insights monitoring active
- [ ] Dependabot enabled
- [ ] Security scan results reviewed
- [ ] Incident response plan documented

## 🚨 Incident Response

### Detection
- Application Insights alerts
- GitHub Security tab notifications
- Azure Security Center recommendations

### Response Steps
1. **Contain**: Isolate affected resources
2. **Assess**: Determine scope and impact
3. **Remediate**: Apply fixes
4. **Recover**: Restore normal operations
5. **Learn**: Document and improve

### Contacts
- Security Team: security@example.com
- On-Call: Follow PagerDuty escalation
- Azure Support: Create support ticket

## 📚 References

- [Azure Security Best Practices](https://docs.microsoft.com/azure/security/fundamentals/best-practices-and-patterns)
- [Container Apps Security](https://docs.microsoft.com/azure/container-apps/security)
- [Cosmos DB Security](https://docs.microsoft.com/azure/cosmos-db/database-security)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
