targetScope = 'resourceGroup'

@description('Location for all resources')
param location string = resourceGroup().location

@description('Environment name used as suffix')
param environmentName string = 'prod'

@description('Existing Azure AI Foundry / Azure OpenAI account name')
param openAiAccountName string = 'anjossilva'

@description('Resource group where the existing Azure AI Foundry / Azure OpenAI account lives')
param openAiResourceGroup string = 'teste'

@description('Azure OpenAI endpoint exposed to the backend app')
param openAiEndpoint string = 'https://anjossilva.openai.azure.com/'

@description('Azure OpenAI deployment name')
param openAiModel string = 'gpt-5.4-mini'

@description('Azure OpenAI API version')
param openAiApiVersion string = '2025-01-01-preview'

var baseName = 'npl${uniqueString(resourceGroup().id, environmentName)}'
var acrPullRoleDefinitionId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
var cognitiveOpenAiUserRoleDefinitionId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '5e0bd9bd-7b93-4f28-af87-19fc36ad61bd')

resource logAnalytics 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${baseName}-law'
  location: location
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: '${baseName}-appi'
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logAnalytics.id
  }
}

resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: toLower('${baseName}acr')
  location: location
  sku: {
    name: 'Basic'
  }
  properties: {
    adminUserEnabled: false
    publicNetworkAccess: 'Enabled'
  }
}

resource containerEnv 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${baseName}-cae'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logAnalytics.properties.customerId
        sharedKey: logAnalytics.listKeys().primarySharedKey
      }
    }
  }
}

resource backendIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${baseName}-backend-id'
  location: location
}

resource frontendIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${baseName}-frontend-id'
  location: location
}

resource backendAcrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, backendIdentity.id, acrPullRoleDefinitionId)
  scope: acr
  properties: {
    principalId: backendIdentity.properties.principalId
    roleDefinitionId: acrPullRoleDefinitionId
    principalType: 'ServicePrincipal'
  }
}

resource frontendAcrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, frontendIdentity.id, acrPullRoleDefinitionId)
  scope: acr
  properties: {
    principalId: frontendIdentity.properties.principalId
    roleDefinitionId: acrPullRoleDefinitionId
    principalType: 'ServicePrincipal'
  }
}

module backendOpenAiAccess './modules/openai-role-assignment.bicep' = {
  name: 'backend-openai-access'
  scope: resourceGroup(subscription().subscriptionId, openAiResourceGroup)
  params: {
    openAiAccountName: openAiAccountName
    principalId: backendIdentity.properties.principalId
    roleDefinitionId: cognitiveOpenAiUserRoleDefinitionId
  }
}

output acrName string = acr.name
output acrLoginServer string = acr.properties.loginServer
output containerEnvName string = containerEnv.name
output appInsightsConnectionString string = appInsights.properties.ConnectionString
output backendIdentityResourceId string = backendIdentity.id
output frontendIdentityResourceId string = frontendIdentity.id
output openAiEndpointOut string = openAiEndpoint
output openAiModelOut string = openAiModel
output openAiApiVersionOut string = openAiApiVersion
