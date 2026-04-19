targetScope = 'resourceGroup'

param openAiAccountName string
param principalId string
param roleDefinitionId string

resource existingOpenAi 'Microsoft.CognitiveServices/accounts@2024-04-01-preview' existing = {
  name: openAiAccountName
}

resource openAiRoleAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(existingOpenAi.id, principalId, roleDefinitionId)
  scope: existingOpenAi
  properties: {
    principalId: principalId
    roleDefinitionId: roleDefinitionId
    principalType: 'ServicePrincipal'
  }
}
