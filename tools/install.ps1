param(
    [Parameter(Mandatory = $true)]
    [string] $Target,

    [ValidateSet("dry-run", "merge")]
    [string] $Mode = "dry-run"
)

Write-Host "TODO: install starter-kit/skills into $Target using mode $Mode"
