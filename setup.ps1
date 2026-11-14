# setup.ps1 - add Nemoguardrails and humanize-cli to PATH and verify installations

$scriptDir = "$env:USERPROFILE\AppData\Local\Packages\PythonSoftwareFoundation.Python.3.13_qbz5n2kfra8p0\LocalCache\local-packages\Python313\Scripts"

# Add to user PATH if not already present
$path = [Environment]::GetEnvironmentVariable('Path','User')
if (-not ($path -like "*$scriptDir*")) {
    $newPath = "$path;$scriptDir"
    [Environment]::SetEnvironmentVariable('Path',$newPath,'User')
    Write-Host "Added $scriptDir to user PATH."
} else {
    Write-Host "$scriptDir is already in user PATH."
}

# Verify executables
Write-Host "\nVerifying nemoguardrails via Python import:"
python -c "import nemoguardrails, sys; print('nemoguardrails version', getattr(nemoguardrails, '__version__', 'unknown'))" | Out-Null
if ($LASTEXITCODE -eq 0) { Write-Host "nemoguardrails import succeeded." } else { Write-Host "nemoguardrails import failed." }

Write-Host "\nVerifying humanize-cli binary:"
# Determine npm global prefix (contains executables like humanize.cmd)
$npmPrefix = npm config get prefix
$humanizePath = Join-Path $npmPrefix "humanize.cmd"
if (Test-Path $humanizePath) {
    & $humanizePath --help | Out-Null
    if ($LASTEXITCODE -eq 0) { Write-Host "humanize-cli is available." } else { Write-Host "humanize-cli executed but returned error." }
} else {
    Write-Host "humanize-cli not found at $humanizePath."
}
