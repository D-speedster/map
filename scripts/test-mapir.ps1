$ErrorActionPreference = 'Stop'
$key = Read-Host 'Map.ir API key' -AsSecureString
$token = [System.Net.NetworkCredential]::new('', $key).Password.Trim()
if ($token -notmatch '^[A-Za-z0-9._-]+$') { throw 'Enter only the key.' }
$url = 'https://map.ir/shiveh/xyz/1.0.0/Shiveh:Shiveh@EPSG:3857@png/12/2518/1613.png'
$file = Join-Path $env:TEMP ("mapir-{0}.png" -f [guid]::NewGuid())
# Pass the URL via stdin so the key stays out of the process arguments.
'url = "' + $url + '?x-api-key=' + $token + '"' |
    curl.exe -q -K - -sS --max-time 30 -D - -o $file |
    Select-String '^(HTTP/|x-token-state:|content-type:)'
if ($LASTEXITCODE -ne 0) { throw 'Tile request failed.' }
if ((Get-FileHash -LiteralPath $file).Hash -eq 'F7462519793EC24F61D7E2C20A50149B1115E9ECFB7F91ED00E878D7AABA7E2C') {
    Write-Warning 'The response matches the Map.ir unauthorized image.'
}
Write-Output "Inspect the response even for HTTP 200: $file"
