param(
    [string] $Target = "."
)

$ErrorActionPreference = "Stop"

function Write-Check {
    param([string] $Level, [string] $Message)
    Write-Host "[$Level] $Message"
}

$root = Resolve-Path -LiteralPath $Target -ErrorAction SilentlyContinue
if (-not $root) {
    Write-Check "FAIL" "target path does not exist: $Target"
    exit 1
}
$root = $root.Path
$caseRoot = Join-Path $root "src/test/resources/moduletest/cases"
$metadataRoot = Join-Path $root "src/test/resources/moduletest/metadata"

$failures = 0
$warnings = 0

function Fail($message) { $script:failures++; Write-Check "FAIL" $message }
function Warn($message) { $script:warnings++; Write-Check "WARN" $message }
function Pass($message) { Write-Check "PASS" $message }

if (-not (Test-Path $caseRoot -PathType Container)) {
    Fail "case root not found: src/test/resources/moduletest/cases"
    Write-Check "INFO" "validate completed: failures=$failures warnings=$warnings"
    exit 1
}
$caseRoot = (Resolve-Path -LiteralPath $caseRoot).Path
if (Test-Path $metadataRoot -PathType Container) {
    $metadataRoot = (Resolve-Path -LiteralPath $metadataRoot).Path
}

$caseFiles = Get-ChildItem -Path $caseRoot -Recurse -File -Include *.yaml,*.yml
if (-not $caseFiles) {
    Fail "no YAML case files found under $caseRoot"
} else {
    Pass "YAML case files found: $($caseFiles.Count)"
}

$caseIds = @{}
$caseIdFiles = @{}
$caseFilePaths = @{}
$caseFileIds = @{}
$operations = New-Object System.Collections.Generic.HashSet[string]
$actions = New-Object System.Collections.Generic.HashSet[string]
$caseOperationChecks = @()
$scenarioContractChecks = @()
$analysisContracts = @{}
$analysisRoot = Join-Path $root "doc/temp/test-analysis"
$analysisContractFile = $null
if (Test-Path $analysisRoot -PathType Container) {
    $analysisContractFile = Get-ChildItem -Path $analysisRoot -File -Filter "*.md" |
        Where-Object { Select-String -LiteralPath $_.FullName -Pattern "scenarioContract:" -SimpleMatch -Quiet } |
        Select-Object -First 1
}
$analysisContractFileExists = $null -ne $analysisContractFile

function Normalize-CasePath([string] $path) {
    $normalized = ($path.Trim() -replace '[\\/]', '/')
    $normalized = $normalized -replace '^\./+', ''
    return $normalized
}

function Add-CasePathCandidate([hashtable] $paths, [string] $candidate, [string] $fullName) {
    if (-not [string]::IsNullOrWhiteSpace($candidate)) {
        $paths[(Normalize-CasePath $candidate)] = $fullName
    }
}

function Get-YamlIndent([string] $line) {
    $match = [regex]::Match($line, '^\s*')
    return $match.Value.Length
}

function Get-PrepareActionsFromCaseBlock([string[]] $lines) {
    $prepareActions = New-Object System.Collections.Generic.List[string]
    $prepareIndent = -1
    $actionsIndent = -1
    $inPrepare = $false
    $inActions = $false

    foreach ($line in $lines) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        $indent = Get-YamlIndent $line
        if ($inActions -and $indent -le $actionsIndent) { $inActions = $false }
        if ($inPrepare -and $indent -le $prepareIndent) { $inPrepare = $false; $inActions = $false }

        if ($line -match '^\s*prepare:\s*$') {
            $prepareIndent = $indent
            $actionsIndent = -1
            $inPrepare = $true
            $inActions = $false
            continue
        }
        if ($inPrepare -and $line -match '^\s*actions:\s*(?:\[\s*\])?\s*$') {
            $actionsIndent = $indent
            $inActions = -not ($line -match '\[\s*\]')
            continue
        }
        if ($inActions -and $line -match '^\s*-\s*action:\s*[''"]?([^''"\s]+)[''"]?\s*$') {
            $prepareActions.Add($Matches[1].Trim())
        }
    }

    return $prepareActions
}

function Add-CaseOperationChecks([string] $filePath, [string] $text) {
    $lines = $text -split "`r?`n"
    $caseStarts = New-Object System.Collections.Generic.List[int]
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -match '^\s*-\s*caseId:\s*[''"]?([^''"\s\r\n]+)[''"]?.*$') {
            $caseStarts.Add($i)
        }
    }
    if ($caseStarts.Count -eq 0) { return }

    for ($caseIndex = 0; $caseIndex -lt $caseStarts.Count; $caseIndex++) {
        $start = $caseStarts[$caseIndex]
        $end = if ($caseIndex + 1 -lt $caseStarts.Count) { $caseStarts[$caseIndex + 1] - 1 } else { $lines.Count - 1 }
        $blockLines = @()
        for ($lineIndex = $start; $lineIndex -le $end; $lineIndex++) { $blockLines += $lines[$lineIndex] }
        $block = [string]::Join("`n", $blockLines)
        $caseId = "case@$($caseIndex + 1)"
        if ($lines[$start] -match '^\s*-\s*caseId:\s*[''"]?([^''"\s\r\n]+)[''"]?.*$') {
            $caseId = $Matches[1].Trim()
        }

        $prepareActions = Get-PrepareActionsFromCaseBlock $blockLines
        $caseOperations = New-Object System.Collections.Generic.HashSet[string]
        foreach ($match in [regex]::Matches($block, '(?m)^\s*(?:-\s*)?operation:\s*[''"]?([^''"\s]+)[''"]?.*$')) {
            [void] $caseOperations.Add($match.Groups[1].Value.Trim())
        }
        foreach ($operation in $caseOperations) {
            $script:caseOperationChecks += [pscustomobject]@{
                File = $filePath
                CaseId = $caseId
                Operation = $operation
                PrepareActions = @($prepareActions)
            }
        }
    }
}

function Add-ScenarioContractChecks([string] $filePath, [string] $text) {
    $lines = $text -split "`r?`n"
    $caseStarts = New-Object System.Collections.Generic.List[int]
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -match '^\s*-\s*caseId:\s*[''"]?([^''"\s\r\n]+)[''"]?.*$') {
            $caseStarts.Add($i)
        }
    }
    if ($caseStarts.Count -eq 0) { return }

    for ($caseIndex = 0; $caseIndex -lt $caseStarts.Count; $caseIndex++) {
        $start = $caseStarts[$caseIndex]
        $end = if ($caseIndex + 1 -lt $caseStarts.Count) { $caseStarts[$caseIndex + 1] - 1 } else { $lines.Count - 1 }
        $blockLines = @()
        for ($lineIndex = $start; $lineIndex -le $end; $lineIndex++) { $blockLines += $lines[$lineIndex] }
        $block = [string]::Join("`n", $blockLines)
        $caseId = "case@$($caseIndex + 1)"
        if ($lines[$start] -match '^\s*-\s*caseId:\s*[''"]?([^''"\s\r\n]+)[''"]?.*$') {
            $caseId = $Matches[1].Trim()
        }

        $isScenario = $block -match '(?m)^\s*type:\s*[''"]?scenario[''"]?\s*$'
        if (-not $isScenario) { continue }
        $isP0 = $block -match '(?m)^\s*priority:\s*[''"]?P0[''"]?\s*$'
        $hasScenarioVariant = $block -match '(?m)^\s*scenarioVariant:\s*[''"]?([^''"\s]+)[''"]?\s*$'
        $hasFinalDb = $block -match '(?ms)^\s*finalAssert:\s*$.*?^\s*db:\s*$.*?^\s*-\s*table:\s*'
        $emptyStepDbCount = ([regex]::Matches($block, '(?ms)^\s*-\s*stepId:.*?^\s*assertions:\s*$.*?^\s*db:\s*\[\s*\]\s*$')).Count
        $hasDbAssertion = $block -match '(?m)^\s*db:\s*$|^\s*-\s*table:\s*'
        $stepDbFacts = @(Get-DbAssertionFactsFromCaseBlock $blockLines $false)
        $finalDbFacts = @(Get-DbAssertionFactsFromCaseBlock $blockLines $true)

        $script:scenarioContractChecks += [pscustomobject]@{
            File = $filePath
            CaseId = $caseId
            IsP0 = $isP0
            HasScenarioVariant = $hasScenarioVariant
            HasFinalDb = $hasFinalDb
            EmptyStepDbCount = $emptyStepDbCount
            HasDbAssertion = $hasDbAssertion
            StepDbFacts = @($stepDbFacts)
            FinalDbFacts = @($finalDbFacts)
        }
    }
}

function Split-ContractList([string] $value) {
    if ([string]::IsNullOrWhiteSpace($value)) { return @() }
    $normalized = $value.Trim().Trim('"').Trim("'").Trim("[", "]")
    if ([string]::IsNullOrWhiteSpace($normalized)) { return @() }
    return @($normalized -split "," | ForEach-Object { $_.Trim().Trim('"').Trim("'") } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
}

function Split-StepOperationList([string] $value) {
    $items = Split-ContractList $value
    return @($items | ForEach-Object {
        $item = [string] $_
        if ($item.Contains(":")) { $item.Substring($item.IndexOf(":") + 1).Trim() } else { $item.Trim() }
    } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
}

function Normalize-ContractFact([string] $value) {
    if ([string]::IsNullOrWhiteSpace($value)) { return "" }
    $normalized = $value.Trim().Trim('"').Trim("'")
    if ($normalized.Contains(":")) {
        $normalized = $normalized.Substring($normalized.IndexOf(":") + 1).Trim()
    }
    return ($normalized -replace '\s+', '').ToLowerInvariant()
}

function Add-DbFact([System.Collections.Generic.HashSet[string]] $facts, [string] $table, [string] $column) {
    $normalizedTable = Normalize-ContractFact $table
    if ([string]::IsNullOrWhiteSpace($normalizedTable)) { return }
    [void] $facts.Add($normalizedTable)
    $normalizedColumn = Normalize-ContractFact $column
    if (-not [string]::IsNullOrWhiteSpace($normalizedColumn)) {
        [void] $facts.Add("$normalizedTable.$normalizedColumn")
    }
}

function Get-DbAssertionFactsFromCaseBlock([string[]] $lines, [bool] $FinalOnly) {
    $facts = New-Object System.Collections.Generic.HashSet[string]
    $inFinalAssert = $false
    $finalIndent = -1
    $inDb = $false
    $dbIndent = -1
    $inExpect = $false
    $expectIndent = -1
    $currentTable = ""

    foreach ($line in $lines) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        $indent = Get-YamlIndent $line

        if ($line -match '^\s*finalAssert:\s*$') {
            $inFinalAssert = $true
            $finalIndent = $indent
            $inDb = $false
            $inExpect = $false
            $currentTable = ""
            continue
        }
        if ($inFinalAssert -and $indent -le $finalIndent) {
            $inFinalAssert = $false
            $inDb = $false
            $inExpect = $false
            $currentTable = ""
        }

        $inScope = if ($FinalOnly) { $inFinalAssert } else { -not $inFinalAssert }
        if ($inDb -and ((-not $inScope) -or $indent -le $dbIndent)) {
            $inDb = $false
            $inExpect = $false
            $currentTable = ""
        }
        if ($inExpect -and $indent -le $expectIndent) {
            $inExpect = $false
        }

        if ($inScope -and $line -match '^\s*db:\s*(?:\[\s*\])?\s*$') {
            $inDb = -not ($line -match '\[\s*\]')
            $dbIndent = $indent
            $inExpect = $false
            $currentTable = ""
            continue
        }
        if (-not $inDb) { continue }

        if ($line -match '^\s*-\s*table:\s*[''"]?([^''"\s]+)[''"]?.*$') {
            $currentTable = $Matches[1].Trim()
            Add-DbFact $facts $currentTable ""
            $inExpect = $false
            continue
        }
        if ([string]::IsNullOrWhiteSpace($currentTable)) { continue }

        if ($line -match '^\s*(?:-\s*)?column:\s*[''"]?([^''"\s]+)[''"]?.*$') {
            Add-DbFact $facts $currentTable $Matches[1].Trim()
            continue
        }
        if ($line -match '^\s*expect:\s*$') {
            $inExpect = $true
            $expectIndent = $indent
            continue
        }
        if ($inExpect -and $line -match '^\s*([A-Za-z_][A-Za-z0-9_]*):\s*.+$') {
            Add-DbFact $facts $currentTable $Matches[1].Trim()
        }
    }

    return @($facts)
}

function Read-AnalysisScenarioContracts([string] $path) {
    $contracts = @{}
    if ([string]::IsNullOrWhiteSpace($path)) { return $contracts }
    if (-not (Test-Path $path -PathType Leaf)) { return $contracts }
    $current = $null
    foreach ($line in Get-Content -LiteralPath $path -Encoding utf8) {
        if ($line -match '^\s*scenarioContract:\s*$') {
            if ($current -and $current.ContainsKey("caseId")) {
                $contracts[$current["caseId"]] = $current
            }
            $current = @{}
            continue
        }
        if (-not $current) { continue }
        if ($line -match '^\s{2,}([A-Za-z][A-Za-z0-9]*):\s*(.*)$') {
            $key = $Matches[1]
            $value = $Matches[2].Trim().Trim('"').Trim("'")
            $current[$key] = $value
            continue
        }
        if ($line.Trim().Length -gt 0 -and $line -notmatch '^\s') {
            if ($current.ContainsKey("caseId")) {
                $contracts[$current["caseId"]] = $current
            }
            $current = $null
        }
    }
    if ($current -and $current.ContainsKey("caseId")) {
        $contracts[$current["caseId"]] = $current
    }
    return $contracts
}

$analysisContractPath = if ($analysisContractFileExists) { $analysisContractFile.FullName } else { "" }
$analysisContracts = Read-AnalysisScenarioContracts $analysisContractPath
if ($analysisContractFileExists) {
    Pass "analysis scenario contracts parsed: $analysisContractPath count=$($analysisContracts.Count)"
}

foreach ($file in $caseFiles) {
    $normalizedFilePath = ($file.FullName -replace '[\\/]', '/')
    $caseMarker = "/moduletest/cases/"
    $caseMarkerIndex = $normalizedFilePath.IndexOf($caseMarker, [System.StringComparison]::OrdinalIgnoreCase)
    if ($caseMarkerIndex -ge 0) {
        $relative = $normalizedFilePath.Substring($caseMarkerIndex + $caseMarker.Length) -replace '/', [System.IO.Path]::DirectorySeparatorChar
    } else {
        $relative = $file.FullName.Substring($caseRoot.Length)
        if ($relative.StartsWith([string][char]92) -or $relative.StartsWith("/")) {
            $relative = $relative.Substring(1)
        }
    }
    $text = Get-Content -LiteralPath $file.FullName -Raw -Encoding utf8
    $idsInFile = New-Object System.Collections.Generic.HashSet[string]
    $rootRelative = $file.FullName.Substring($root.Length)
    if ($rootRelative.StartsWith([string][char]92) -or $rootRelative.StartsWith("/")) {
        $rootRelative = $rootRelative.Substring(1)
    }
    Add-CasePathCandidate $caseFilePaths $file.FullName $file.FullName
    Add-CasePathCandidate $caseFilePaths $rootRelative $file.FullName
    Add-CasePathCandidate $caseFilePaths $relative $file.FullName
    Add-CasePathCandidate $caseFilePaths (Join-Path "cases" $relative) $file.FullName
    Add-CasePathCandidate $caseFilePaths (Join-Path "resources/cases" $relative) $file.FullName
    Add-CasePathCandidate $caseFilePaths (Join-Path "moduletest/cases" $relative) $file.FullName
    Add-CasePathCandidate $caseFilePaths (Join-Path "src/test/resources/moduletest/cases" $relative) $file.FullName

    if ($relative -match '^api[\\/][^\\/]+[\\/][^\\/]+[\\/][^\\/]+[\\/][^\\/]+\.ya?ml$') {
        # ok
    } elseif ($relative -match '^scenario[\\/][^\\/]+[\\/][^\\/]+[\\/][^\\/]+[\\/][^\\/]+\.ya?ml$') {
        # ok
    } else {
        Warn "case path does not match standard api/scenario layout: $relative"
    }

    foreach ($match in [regex]::Matches($text, '(?m)^(?:\s*-\s*caseId:|caseId:)\s*[''"]?([^''"\s\r\n]+)[''"]?.*$')) {
        $caseId = $match.Groups[1].Value.Trim()
        [void] $idsInFile.Add($caseId)
        if ($caseIds.ContainsKey($caseId)) {
            Fail "duplicate caseId: $caseId in $($file.FullName) and $($caseIds[$caseId])"
        } else {
            $caseIds[$caseId] = $file.FullName
        }
    }
    $caseFileIds[$file.FullName] = $idsInFile

    foreach ($match in [regex]::Matches($text, '(?m)^\s*(?:-\s*)?operation:\s*[''"]?([^''"\s]+)[''"]?.*$')) {
        [void] $operations.Add($match.Groups[1].Value.Trim())
    }

    foreach ($match in [regex]::Matches($text, '(?m)^\s*-\s*action:\s*[''"]?([^''"\s]+)[''"]?\s*$')) {
        [void] $actions.Add($match.Groups[1].Value.Trim())
    }

    Add-CaseOperationChecks $file.FullName $text
    Add-ScenarioContractChecks $file.FullName $text
}

if ($caseIds.Count -gt 0) { Pass "caseId count: $($caseIds.Count)" } else { Warn "no caseId found" }

$catalogCaseIds = New-Object System.Collections.Generic.HashSet[string]
$caseCatalog = Join-Path $metadataRoot "case-catalog.json"
if (Test-Path $caseCatalog -PathType Leaf) {
    try {
        $caseCatalogJson = Get-Content -LiteralPath $caseCatalog -Raw -Encoding utf8 | ConvertFrom-Json
        if ($caseCatalogJson -is [System.Array]) {
            Fail "case catalog must be a JSON object, not a bare array: $caseCatalog"
        } elseif (-not ($caseCatalogJson -is [pscustomobject])) {
            Fail "case catalog must be a JSON object: $caseCatalog"
        } else {
            $casesProperty = $caseCatalogJson.PSObject.Properties["cases"]
            if ($casesProperty) {
                if ($casesProperty.Value -isnot [System.Array]) {
                    Fail "case catalog cases must be an array: $caseCatalog"
                } else {
                    foreach ($catalogCase in $casesProperty.Value) {
                        if (-not ($catalogCase -is [pscustomobject])) {
                            Fail "case catalog cases item must be an object: $caseCatalog"
                            continue
                        }
                        $caseId = [string] $catalogCase.caseId
                        if ([string]::IsNullOrWhiteSpace($caseId)) {
                            Fail "case catalog case is missing caseId: $caseCatalog"
                            continue
                        }
                        [void] $catalogCaseIds.Add($caseId)
                        if (-not $caseIds.ContainsKey($caseId)) {
                            Fail "case catalog caseId does not match any YAML case: $caseId"
                        }
                        if ($catalogCase.PSObject.Properties["filePath"] -and -not [string]::IsNullOrWhiteSpace([string] $catalogCase.filePath)) {
                            $catalogPath = Normalize-CasePath ([string] $catalogCase.filePath)
                            if (-not $caseFilePaths.ContainsKey($catalogPath)) {
                                Fail "case catalog filePath does not match any YAML case file: $($catalogCase.filePath)"
                            } else {
                                $matchedFile = $caseFilePaths[$catalogPath]
                                if ($caseFileIds.ContainsKey($matchedFile) -and -not $caseFileIds[$matchedFile].Contains($caseId)) {
                                    Fail "case catalog caseId/filePath mismatch: $caseId -> $($catalogCase.filePath)"
                                }
                            }
                        }
                    }
                }
            }
        }
        Pass "case catalog parsed: $caseCatalog"
    } catch {
        Fail "case catalog JSON parse failed: $caseCatalog"
    }
} else {
    Warn "case catalog not found: src/test/resources/moduletest/metadata/case-catalog.json"
}

if ($catalogCaseIds.Count -gt 0) {
    foreach ($yamlCaseId in $caseIds.Keys) {
        if (-not $catalogCaseIds.Contains($yamlCaseId)) {
            Warn "YAML caseId is not listed in case catalog: $yamlCaseId"
        }
    }
}

$registeredOperations = New-Object System.Collections.Generic.HashSet[string]
$operationPrepareRules = @{}
$operationCatalog = Join-Path $metadataRoot "operation-catalog.json"
if (Test-Path $operationCatalog -PathType Leaf) {
    try {
        $operationJson = Get-Content -LiteralPath $operationCatalog -Raw -Encoding utf8 | ConvertFrom-Json
        $operationItems = @()
        if ($operationJson -is [System.Array]) {
            $operationItems = @($operationJson)
        } elseif ($operationJson -is [pscustomobject]) {
            if ($operationJson.PSObject.Properties["id"] -or $operationJson.PSObject.Properties["operationId"]) {
                $operationItems += $operationJson
            }
            foreach ($propertyName in @("operations", "apiOperations", "eventOperations")) {
                $property = $operationJson.PSObject.Properties[$propertyName]
                if ($property) { $operationItems += @($property.Value) }
            }
        }
        $allowedComplexities = New-Object System.Collections.Generic.HashSet[string]
        foreach ($value in @("simple-query", "business-command", "scenario-node", "event-driver", "scheduler-driver")) {
            [void] $allowedComplexities.Add($value)
        }
        foreach ($item in $operationItems) {
            if ($item.id) { [void] $registeredOperations.Add([string] $item.id) }
            if ($item.operationId) { [void] $registeredOperations.Add([string] $item.operationId) }
            $operationId = if ($item.id) { [string] $item.id } elseif ($item.operationId) { [string] $item.operationId } else { "" }
            if ([string]::IsNullOrWhiteSpace($operationId)) { continue }

            $complexity = ""
            if ($item.PSObject.Properties["operationComplexity"]) {
                $complexity = [string] $item.operationComplexity
                if (-not $allowedComplexities.Contains($complexity)) {
                    Fail "operation catalog operationComplexity is invalid for ${operationId}: $complexity"
                }
            }

            $allowEmptyPrepare = $false
            if ($item.PSObject.Properties["allowEmptyPrepare"]) {
                if ($item.allowEmptyPrepare -is [bool]) {
                    $allowEmptyPrepare = [bool] $item.allowEmptyPrepare
                } else {
                    Fail "operation catalog allowEmptyPrepare must be boolean for $operationId"
                }
            } elseif ($complexity -eq "simple-query") {
                $allowEmptyPrepare = $true
            }

            $requiredFixtureActions = @()
            if ($item.PSObject.Properties["requiredFixtureActions"]) {
                if ($item.requiredFixtureActions -is [System.Array]) {
                    $requiredFixtureActions = @($item.requiredFixtureActions | ForEach-Object { [string] $_ } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
                } else {
                    Fail "operation catalog requiredFixtureActions must be an array for $operationId"
                }
            }
            foreach ($arrayField in @("businessPrerequisites", "minimumScenarioChain")) {
                $arrayProperty = $item.PSObject.Properties[$arrayField]
                if ($arrayProperty -and $arrayProperty.Value -isnot [System.Array]) {
                    Fail "operation catalog $arrayField must be an array for $operationId"
                }
            }

            $requiresPrepare = ($requiredFixtureActions.Count -gt 0) -or (@("business-command", "scenario-node").Contains($complexity) -and -not $allowEmptyPrepare)
            if ($requiresPrepare) {
                $operationPrepareRules[$operationId] = [pscustomobject]@{
                    RequiredFixtureActions = @($requiredFixtureActions)
                    Complexity = $complexity
                    AllowEmptyPrepare = $allowEmptyPrepare
                }
            }
        }
        Pass "operation catalog parsed: $operationCatalog"
    } catch {
        Fail "operation catalog JSON parse failed: $operationCatalog"
    }
} else {
    Warn "operation catalog not found: src/test/resources/moduletest/metadata/operation-catalog.json"
}

foreach ($operation in $operations) {
    if ($registeredOperations.Count -gt 0 -and -not $registeredOperations.Contains($operation)) {
        Fail "YAML operation is not registered: $operation"
    }
}

foreach ($caseOperation in $caseOperationChecks) {
    if (-not $operationPrepareRules.ContainsKey($caseOperation.Operation)) { continue }
    $rule = $operationPrepareRules[$caseOperation.Operation]
    $prepareActions = @($caseOperation.PrepareActions)
    $requiredActions = @($rule.RequiredFixtureActions)
    if ($prepareActions.Count -eq 0) {
        if ($requiredActions.Count -gt 0) {
            Fail "YAML case prepare.actions does not contain any required fixture action for operation $($caseOperation.Operation): caseId=$($caseOperation.CaseId) required=$($requiredActions -join ',') file=$($caseOperation.File)"
        } elseif (@("business-command", "scenario-node").Contains($rule.Complexity) -and -not $rule.AllowEmptyPrepare) {
            Fail "YAML case prepare.actions is empty for complex operation: caseId=$($caseOperation.CaseId) operation=$($caseOperation.Operation) complexity=$($rule.Complexity) file=$($caseOperation.File)"
        }
        continue
    }
    if ($requiredActions.Count -gt 0) {
        $hasRequiredAction = $false
        foreach ($requiredAction in $requiredActions) {
            if ($prepareActions -contains $requiredAction) { $hasRequiredAction = $true; break }
        }
        if (-not $hasRequiredAction) {
            Fail "YAML case prepare.actions does not contain any required fixture action for operation $($caseOperation.Operation): caseId=$($caseOperation.CaseId) required=$($requiredActions -join ',') file=$($caseOperation.File)"
        }
    }
}

foreach ($scenarioCheck in $scenarioContractChecks) {
    if (-not $scenarioCheck.IsP0) { continue }
    if (-not $scenarioCheck.HasScenarioVariant) {
        Fail "P0 scenario is missing scenarioVariant: caseId=$($scenarioCheck.CaseId) file=$($scenarioCheck.File)"
    }
    if (-not $scenarioCheck.HasFinalDb) {
        Fail "P0 scenario finalAssert.db must assert final business state: caseId=$($scenarioCheck.CaseId) file=$($scenarioCheck.File)"
    }
    if ($scenarioCheck.EmptyStepDbCount -gt 0) {
        Warn "P0 scenario has step assertions with empty db list; ensure Step Contract says finalAssert covers those DB facts: caseId=$($scenarioCheck.CaseId) file=$($scenarioCheck.File)"
    }
    if (-not $scenarioCheck.HasDbAssertion) {
        Fail "P0 scenario must contain DB assertions for business facts: caseId=$($scenarioCheck.CaseId) file=$($scenarioCheck.File)"
    }

    if (-not $analysisContractFileExists) {
        Fail "P0 scenario requires analysis scenario matrix with Scenario Implementation Contract: caseId=$($scenarioCheck.CaseId)"
        continue
    }
    if (-not $analysisContracts.ContainsKey($scenarioCheck.CaseId)) {
        Fail "P0 scenario has no scenarioContract in 02-场景组织矩阵.md: caseId=$($scenarioCheck.CaseId)"
        continue
    }

    $contract = $analysisContracts[$scenarioCheck.CaseId]
    if (($contract["status"] -ne "ready")) {
        Fail "P0 scenario contract is not ready: caseId=$($scenarioCheck.CaseId) status=$($contract["status"])"
    }

    $caseOperations = @($caseOperationChecks | Where-Object { $_.CaseId -eq $scenarioCheck.CaseId } | ForEach-Object { $_.Operation } | Select-Object -Unique)
    $casePrepareActions = @($caseOperationChecks | Where-Object { $_.CaseId -eq $scenarioCheck.CaseId } | ForEach-Object { $_.PrepareActions } | Select-Object -Unique)
    $requiredOperationItems = @()
    $requiredOperationItems += @(Split-ContractList $contract["operations"])
    $requiredOperationItems += @(Split-StepOperationList $contract["stepOperations"])
    $requiredOperations = @($requiredOperationItems | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique)
    $requiredPrepareActions = @((Split-ContractList $contract["prepareActions"]) | Select-Object -Unique)
    $requiredStepDbAsserts = @((Split-ContractList $contract["stepDbAsserts"]) | ForEach-Object { Normalize-ContractFact $_ } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique)
    $requiredFinalDbAsserts = @((Split-ContractList $contract["finalDbAsserts"]) | ForEach-Object { Normalize-ContractFact $_ } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique)
    $actualStepDbFacts = @($scenarioCheck.StepDbFacts)
    $actualFinalDbFacts = @($scenarioCheck.FinalDbFacts)

    foreach ($requiredOperation in $requiredOperations) {
        if ($caseOperations -notcontains $requiredOperation) {
            Fail "P0 scenario YAML does not cover contract operation: caseId=$($scenarioCheck.CaseId) operation=$requiredOperation"
        }
    }
    foreach ($requiredAction in $requiredPrepareActions) {
        if ($casePrepareActions -notcontains $requiredAction) {
            Fail "P0 scenario YAML prepare.actions does not cover contract prepare action: caseId=$($scenarioCheck.CaseId) action=$requiredAction"
        }
    }
    foreach ($requiredStepDbAssert in $requiredStepDbAsserts) {
        if ($actualStepDbFacts -notcontains $requiredStepDbAssert) {
            Fail "P0 scenario YAML step assertions do not cover contract stepDbAsserts: caseId=$($scenarioCheck.CaseId) dbAssert=$requiredStepDbAssert"
        }
    }
    if ($requiredFinalDbAsserts.Count -eq 0) {
        Fail "P0 scenario contract is missing finalDbAsserts: caseId=$($scenarioCheck.CaseId)"
    }
    foreach ($requiredFinalDbAssert in $requiredFinalDbAsserts) {
        if ($actualFinalDbFacts -notcontains $requiredFinalDbAssert) {
            Fail "P0 scenario YAML finalAssert.db does not cover contract finalDbAsserts: caseId=$($scenarioCheck.CaseId) dbAssert=$requiredFinalDbAssert"
        }
    }
    $sourceEvidence = [string] $contract["sourceEvidence"]
    foreach ($evidenceKey in @("entry=", "dto=", "branch=", "db=", "oracle=")) {
        if (-not $sourceEvidence.Contains($evidenceKey)) {
            Fail "P0 scenario contract sourceEvidence is missing $evidenceKey caseId=$($scenarioCheck.CaseId)"
        }
    }
}

$registeredActions = New-Object System.Collections.Generic.HashSet[string]
$fixtureCatalog = Join-Path $metadataRoot "fixture-action-catalog.json"
if (Test-Path $fixtureCatalog -PathType Leaf) {
    try {
        $fixtureJson = Get-Content -LiteralPath $fixtureCatalog -Raw -Encoding utf8 | ConvertFrom-Json
        foreach ($item in @($fixtureJson)) {
            if ($item.id) { [void] $registeredActions.Add([string] $item.id) }
            if ($item.actionId) { [void] $registeredActions.Add([string] $item.actionId) }
        }
        Pass "fixture action catalog parsed: $fixtureCatalog"
    } catch {
        Fail "fixture action catalog JSON parse failed: $fixtureCatalog"
    }
} else {
    Warn "fixture action catalog not found: src/test/resources/moduletest/metadata/fixture-action-catalog.json"
}

foreach ($action in $actions) {
    if ($registeredActions.Count -gt 0 -and -not $registeredActions.Contains($action)) {
        Fail "YAML fixture action is not registered: $action"
    }
}

if (Test-Path $metadataRoot -PathType Container) {
    foreach ($jsonFile in Get-ChildItem -Path $metadataRoot -Recurse -File -Include *.json) {
        try {
            Get-Content -LiteralPath $jsonFile.FullName -Raw -Encoding utf8 | ConvertFrom-Json | Out-Null
        } catch {
            Fail "metadata JSON parse failed: $($jsonFile.FullName)"
        }
    }
}

Write-Check "INFO" "validate completed: failures=$failures warnings=$warnings"
if ($failures -gt 0) { exit 1 }
exit 0
