
$ErrorActionPreference = "Stop"

$Profile = "winteraid"
$Region = "ap-southeast-2"

$Tables = @(
    @{ Name = "WinterAid_Donations"; Key = "donationId" },
    @{ Name = "WinterAid_Inventory"; Key = "item" },
    @{ Name = "WinterAid_Deliveries"; Key = "deliveryId" },
    @{ Name = "WinterAid_Volunteers"; Key = "volunteerId" }
)

Write-Host "`nWinterAid - Creating DynamoDB Tables" -ForegroundColor Cyan

$ExistingTables = aws dynamodb list-tables `
    --profile $Profile `
    --region $Region `
    --query "TableNames" `
    --output json | ConvertFrom-Json

if ($LASTEXITCODE -ne 0) {
    throw "Could not retrieve DynamoDB tables. Check AWS login."
}

foreach ($Table in $Tables) {
    $Name = $Table.Name
    $Key = $Table.Key

    Write-Host "`nChecking $Name..." -ForegroundColor Yellow

    if ($ExistingTables -contains $Name) {
        Write-Host "$Name already exists. Skipping." -ForegroundColor DarkYellow
        continue
    }

    Write-Host "Creating $Name..."

    aws dynamodb create-table `
        --table-name $Name `
        --attribute-definitions "AttributeName=$Key,AttributeType=S" `
        --key-schema "AttributeName=$Key,KeyType=HASH" `
        --billing-mode PAY_PER_REQUEST `
        --profile $Profile `
        --region $Region

    if ($LASTEXITCODE -ne 0) {
        throw "Failed to create $Name"
    }

    Write-Host "Waiting for $Name..." 

    aws dynamodb wait table-exists `
        --table-name $Name `
        --profile $Profile `
        --region $Region

    if ($LASTEXITCODE -ne 0) {
        throw "Failed waiting for $Name"
    }

    $ExistingTables += $Name

    Write-Host "$Name created successfully." -ForegroundColor Green
}

Write-Host "`nAll remaining tables are ready!" -ForegroundColor Green
