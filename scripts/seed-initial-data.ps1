
$ErrorActionPreference = "Stop"

$Profile = "winteraid"
$Region = "ap-southeast-2"
$TempFile = Join-Path $env:TEMP "winteraid-seed-item.json"

Write-Host "`nWinterAid - Seeding Initial Data" -ForegroundColor Cyan

function Write-DynamoItem {
    param(
        [string]$TableName,
        [hashtable]$Record
    )

    $json = ConvertTo-Json -InputObject $Record -Compress -Depth 10

    # Write valid JSON without a UTF-8 BOM.
    [System.IO.File]::WriteAllText(
        $TempFile,
        $json,
        [System.Text.UTF8Encoding]::new($false)
    )

    $JsonPath = (Resolve-Path $TempFile).Path.Replace("\", "/")

    aws dynamodb put-item `
        --table-name $TableName `
        --item "file://$JsonPath" `
        --profile $Profile `
        --region $Region

    if ($LASTEXITCODE -ne 0) {
        throw "Failed to write item to $TableName"
    }
}

# Initial inventory
$Inventory = @(
    @{ item = "Blankets"; totalCollected = 400; available = 70; allocated = 90; delivered = 240; lowStockThreshold = 100 },
    @{ item = "Winter Jackets"; totalCollected = 200; available = 25; allocated = 40; delivered = 135; lowStockThreshold = 60 },
    @{ item = "Food Kits"; totalCollected = 600; available = 310; allocated = 80; delivered = 210; lowStockThreshold = 100 },
    @{ item = "Medical Kits"; totalCollected = 180; available = 45; allocated = 25; delivered = 110; lowStockThreshold = 50 },
    @{ item = "Sleeping Bags"; totalCollected = 300; available = 150; allocated = 30; delivered = 120; lowStockThreshold = 60 }
)

foreach ($item in $Inventory) {
    $record = @{
        item = @{ S = $item.item }
        totalCollected = @{ N = "$($item.totalCollected)" }
        available = @{ N = "$($item.available)" }
        allocated = @{ N = "$($item.allocated)" }
        delivered = @{ N = "$($item.delivered)" }
        lowStockThreshold = @{ N = "$($item.lowStockThreshold)" }
    }

    Write-DynamoItem -TableName "WinterAid_Inventory" -Record $record

    Write-Host "Inventory seeded: $($item.item)" -ForegroundColor Green
}

# Initial volunteers
$Volunteers = @(
    @{ volunteerId = "V-01"; name = "Aarav Sharma"; contact = "+91 90000 00101"; availability = "Available"; completedDeliveries = 14 },
    @{ volunteerId = "V-02"; name = "Diya Menon"; contact = "+91 90000 00102"; availability = "Available"; completedDeliveries = 22 },
    @{ volunteerId = "V-03"; name = "Karthik Raman"; contact = "+91 90000 00103"; availability = "Assigned"; completedDeliveries = 9 },
    @{ volunteerId = "V-04"; name = "Neha Kulkarni"; contact = "+91 90000 00104"; availability = "Available"; completedDeliveries = 17 },
    @{ volunteerId = "V-05"; name = "Rohan Das"; contact = "+91 90000 00105"; availability = "Assigned"; completedDeliveries = 6 },
    @{ volunteerId = "V-06"; name = "Sana Qureshi"; contact = "+91 90000 00106"; availability = "Unavailable"; completedDeliveries = 11 },
    @{ volunteerId = "V-07"; name = "Vikram Singh"; contact = "+91 90000 00107"; availability = "Assigned"; completedDeliveries = 19 },
    @{ volunteerId = "V-08"; name = "Ishita Rao"; contact = "+91 90000 00108"; availability = "Available"; completedDeliveries = 4 },
    @{ volunteerId = "V-09"; name = "Manoj Pillai"; contact = "+91 90000 00109"; availability = "Available"; completedDeliveries = 12 },
    @{ volunteerId = "V-10"; name = "Tara Bose"; contact = "+91 90000 00110"; availability = "Available"; completedDeliveries = 8 },
    @{ volunteerId = "V-11"; name = "Farhan Ali"; contact = "+91 90000 00111"; availability = "Unavailable"; completedDeliveries = 3 }
)

foreach ($volunteer in $Volunteers) {
    $record = @{
        volunteerId = @{ S = $volunteer.volunteerId }
        id = @{ S = $volunteer.volunteerId }
        name = @{ S = $volunteer.name }
        contact = @{ S = $volunteer.contact }
        availability = @{ S = $volunteer.availability }
        completedDeliveries = @{ N = "$($volunteer.completedDeliveries)" }
    }

    Write-DynamoItem -TableName "WinterAid_Volunteers" -Record $record

    Write-Host "Volunteer seeded: $($volunteer.name)" -ForegroundColor Green
}

Remove-Item $TempFile -ErrorAction SilentlyContinue

Write-Host "`nInitial inventory and volunteers seeded successfully!" -ForegroundColor Cyan
