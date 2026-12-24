$ErrorActionPreference='Stop'
# Synthetic local lab only; API must run with TAVORA_SETUP_TOKEN enabled.
function Read-PlainSecret([string]$Prompt) {
 $secure=Read-Host $Prompt -AsSecureString
 $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
 try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
$setup=Read-PlainSecret 'Setup token from API .env'
$password=Read-PlainSecret 'Initial owner password (12+ characters)'
$payload=@{name=(Read-Host 'Business name');outletName=(Read-Host 'Main outlet name');username=(Read-Host 'Owner username');displayName=(Read-Host 'Owner display name');password=$password}|ConvertTo-Json -Compress
try { Invoke-RestMethod -Uri 'http://127.0.0.1:4300/api/v1/identity/provision' -Method Post -Headers @{'x-setup-token'=$setup} -ContentType 'application/json' -Body $payload | ConvertTo-Json } finally { $setup=$null; $password=$null; $payload=$null }
