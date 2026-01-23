targetScope = 'subscription'

@minLength(1)
@maxLength(64)
@description('Name of the environment (e.g., dev, staging, prod)')
param environmentName string

@minLength(1)
@description('Primary location for all resources')
param location string

@description('Name of the resource group')
param resourceGroupName string = ''

// Generate unique resource token for naming
var resourceToken = uniqueString(subscription().id, resourceGroupName, location, environmentName)

// Resource naming with prefix pattern: az{prefix}{token}
var abbrs = {
  containerAppsEnvironment: 'cae'
  containerApp: 'ca'
  containerRegistry: 'cr'
  cosmosDBAccount: 'cosmos'
  logAnalyticsWorkspace: 'log'
  applicationInsights: 'appi'
  userAssignedIdentity: 'id'
  keyVault: 'kv'
}

// Calculate resource group name
var rgName = !empty(resourceGroupName) ? resourceGroupName : 'rg-${environmentName}'

// Tags for all resources
var tags = {
  'azd-env-name': environmentName
  environment: environmentName
  project: 'production-ready-webapp'
}

// Create resource group
resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: rgName
  location: location
  tags: tags
}

// Deploy all infrastructure
module infrastructure 'modules/infrastructure.bicep' = {
  name: 'infrastructure-deployment'
  scope: rg
  params: {
    location: location
    environmentName: environmentName
    resourceToken: resourceToken
    abbrs: abbrs
    tags: tags
  }
}

// Outputs for Azure Developer CLI
output RESOURCE_GROUP_ID string = rg.id
output RESOURCE_GROUP_NAME string = rg.name
output AZURE_CONTAINER_REGISTRY_ENDPOINT string = infrastructure.outputs.containerRegistryLoginServer
output AZURE_CONTAINER_REGISTRY_NAME string = infrastructure.outputs.containerRegistryName
output AZURE_CONTAINER_APPS_ENVIRONMENT_ID string = infrastructure.outputs.containerAppsEnvironmentId
output AZURE_COSMOS_ENDPOINT string = infrastructure.outputs.cosmosEndpoint
output APPLICATIONINSIGHTS_CONNECTION_STRING string = infrastructure.outputs.appInsightsConnectionString
output FRONTEND_URL string = infrastructure.outputs.frontendUrl
output BACKEND_URL string = infrastructure.outputs.backendUrl
