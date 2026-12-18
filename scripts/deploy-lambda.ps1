
$ErrorActionPreference = "Stop"

# Project configuration
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$LambdaName = "winteraid-get-shelters"
$LambdaFolder = Join-Path $ProjectRoot "backend\shelters"
$LambdaFile = Join-Path $LambdaFolder "lambda_function.py"
$ZipFile = Join-Path $LambdaFolder "function.zip"

$Profile = "winteraid"
$Region = "ap-southeast-2"

Write-Host "`nWinterAid Lambda Deployment" -ForegroundColor Cyan

# Check source file
if (-not (Test-Path $LambdaFile)) {
    throw "Lambda file not found: $LambdaFile"
}

# Check AWS authentication
aws sts get-caller-identity --profile $Profile --region $Region
if ($LASTEXITCODE -ne 0) {
    throw "AWS authentication failed. Run aws login again."
}

# Package Lambda
Write-Host "`nPackaging Lambda..." -ForegroundColor Yellow

if (Test-Path $ZipFile) {
    Remove-Item $ZipFile -Force
}

Compress-Archive -Path $LambdaFile -DestinationPath $ZipFile

# Deploy Lambda
Write-Host "`nUploading Lambda to AWS..." -ForegroundColor Yellow

aws lambda update-function-code `
    --function-name $LambdaName `
    --zip-file "fileb://$ZipFile" `
    --profile $Profile `
    --region $Region

if ($LASTEXITCODE -ne 0) {
    throw "Lambda deployment failed."
}

# Wait for deployment
Write-Host "`nWaiting for Lambda update..." -ForegroundColor Yellow

aws lambda wait function-updated-v2 `
    --function-name $LambdaName `
    --profile $Profile `
    --region $Region

if ($LASTEXITCODE -ne 0) {
    throw "Lambda update did not complete successfully."
}

Write-Host "`nLambda deployed successfully!" -ForegroundColor Green
