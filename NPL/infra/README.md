# Infraestrutura Azure

Este diretorio contem a base de IaC em Bicep para o MVP:
- Log Analytics + Application Insights
- Storage Account para uploads
- Container Apps Environment
- Azure OpenAI
- Azure Database for PostgreSQL Flexible Server

## Deploy (exemplo)
```powershell
az group create --name rg-npl-dev --location northeurope
az deployment group create --resource-group rg-npl-dev --template-file ./infra/bicep/main.bicep --parameters environmentName=dev
```

Antes de usar em producao:
1. Fornecer password do PostgreSQL via parametro seguro e gerir segredos no Key Vault.
2. Adicionar networking privado e private endpoints.
3. Aplicar politicas e tags obrigatorias.
