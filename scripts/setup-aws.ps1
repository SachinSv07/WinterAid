
$ErrorActionPreference = "Stop"

$TableName = "WinterAid_Requests"
$Region = "ap-southeast-2"
$Profile = "winteraid"

Write-Host "`nChecking AWS authentication..." -ForegroundColor Cyan

aws sts get-caller-identity --profile $Profile --region $Region

if ($LASTEXITCODE -ne 0) {
    throw "AWS authentication failed. Run aws login again."
}

Write-Host "`nChecking DynamoDB tables..." -ForegroundColor Yellow

$tableList = aws dynamodb list-tables `
    --profile $Profile `
    --region $Region `
    --output text

if ($LASTEXITCODE -ne 0) {
    throw "Could not retrieve DynamoDB table list."
}

if ($tableList -match [regex]::Escape($TableName)) {
    Write-Host "Requests table already exists. Skipping creation." -ForegroundColor Green
}
else {
    Write-Host "Creating Requests table..." -ForegroundColor Yellow

    aws dynamodb create-table `
        --table-name $TableName `
        --attribute-definitions AttributeName=requestId,AttributeType=S `
        --key-schema AttributeName=requestId,KeyType=HASH `
        --billing-mode PAY_PER_REQUEST `
        --profile $Profile `
        --region $Region

    if ($LASTEXITCODE -ne 0) {
        throw "Failed to create Requests table."
    }

    aws dynamodb wait table-exists `
        --table-name $TableName `
        --profile $Profile `
        --region $Region

    if ($LASTEXITCODE -ne 0) {
        throw "Requests table creation did not complete."
    }

    Write-Host "`nRequests table created successfully!" -ForegroundColor Green
}
