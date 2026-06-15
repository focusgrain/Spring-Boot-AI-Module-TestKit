param(
    [string] $Target = "."
)

$ErrorActionPreference = "Stop"

function Write-Check {
    param(
        [string] $Level,
        [string] $Message
    )
    Write-Host "[$Level] $Message"
}

$root = Resolve-Path -LiteralPath $Target -ErrorAction SilentlyContinue
if (-not $root) {
    Write-Check "FAIL" "target path does not exist: $Target"
    exit 1
}

$root = $root.Path
Write-Check "INFO" "checking target: $root"

$failures = 0
$warnings = 0

function Warn($message) {
    $script:warnings++
    Write-Check "WARN" $message
}

function Pass($message) {
    Write-Check "PASS" $message
}

function Fail($message) {
    $script:failures++
    Write-Check "FAIL" $message
}

$java = Get-Command java -ErrorAction SilentlyContinue
if ($java) {
    $previousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $javaVersion = (& java -version 2>&1 | ForEach-Object { "$_" } | Select-Object -First 1)
    $ErrorActionPreference = $previousErrorActionPreference
    Pass "java available: $javaVersion"
} else {
    Warn "java command not found; module test execution requires Java 8+"
}

$hasMavenWrapper = (Test-Path (Join-Path $root "mvnw.cmd") -PathType Leaf) -or (Test-Path (Join-Path $root "mvnw") -PathType Leaf)
$hasGradleWrapper = (Test-Path (Join-Path $root "gradlew.bat") -PathType Leaf) -or (Test-Path (Join-Path $root "gradlew") -PathType Leaf)
$hasPom = Test-Path (Join-Path $root "pom.xml") -PathType Leaf
$hasGradle = (Test-Path (Join-Path $root "build.gradle") -PathType Leaf) -or (Test-Path (Join-Path $root "build.gradle.kts") -PathType Leaf)

if ($hasMavenWrapper -or $hasGradleWrapper -or $hasPom -or $hasGradle) {
    Pass "build tool detected"
} else {
    Warn "no Maven/Gradle build file or wrapper detected"
}

function Add-ScanRoot {
    param(
        [System.Collections.Generic.List[string]] $Roots,
        [string] $Path
    )
    if (-not $Path) { return }
    $resolved = Resolve-Path -LiteralPath $Path -ErrorAction SilentlyContinue
    if (-not $resolved) { return }
    $value = $resolved.Path
    if (-not $Roots.Contains($value)) {
        [void] $Roots.Add($value)
    }
}

function Add-MavenModuleScanRoots {
    param(
        [System.Collections.Generic.List[string]] $Roots,
        [string] $PomPath
    )
    if (-not (Test-Path $PomPath -PathType Leaf)) { return }
    try {
        [xml] $pom = Get-Content -LiteralPath $PomPath -Raw -Encoding utf8
        $pomDir = Split-Path -Parent $PomPath
        foreach ($module in @($pom.project.modules.module)) {
            if ($module) {
                Add-ScanRoot $Roots (Join-Path $pomDir ([string] $module))
            }
        }
    } catch {
        Warn "unable to parse Maven modules for source scan: $PomPath"
    }
}

$scanRoots = New-Object System.Collections.Generic.List[string]
Add-ScanRoot $scanRoots $root
Add-MavenModuleScanRoots $scanRoots (Join-Path $root "pom.xml")
$parent = Split-Path -Parent $root
if ($parent -and $parent -ne $root) {
    Add-MavenModuleScanRoots $scanRoots (Join-Path $parent "pom.xml")
}

$javaFiles = foreach ($scanRoot in $scanRoots) {
    Get-ChildItem -Path $scanRoot -Recurse -File -Include *.java -ErrorAction SilentlyContinue
}
if ($scanRoots.Count -gt 1) {
    Write-Check "INFO" "source scan roots: $($scanRoots.Count) (target plus Maven sibling modules)"
}
$applicationFiles = $javaFiles | Select-String -Pattern "@SpringBootApplication" -List
if ($applicationFiles) {
    Pass "Spring Boot application candidate found: $($applicationFiles[0].Path)"
} else {
    Warn "no @SpringBootApplication candidate found"
}

$controllerFiles = $javaFiles | Select-String -Pattern "@RestController|@Controller" -List
$feignFiles = $javaFiles | Select-String -Pattern "@FeignClient" -List
$eventFiles = $javaFiles | Select-String -Pattern "@EventListener|@KafkaListener|@RabbitListener|Consumer<|MessageListener" -List
$scheduledFiles = $javaFiles | Select-String -Pattern "@Scheduled" -List

if ($controllerFiles -or $feignFiles -or $eventFiles -or $scheduledFiles) {
    Pass "test entry candidates found: controller=$($controllerFiles.Count), feign=$($feignFiles.Count), event=$($eventFiles.Count), scheduled=$($scheduledFiles.Count)"
} else {
    Warn "no obvious Controller/Feign/event/scheduled entry candidates found"
}

$testDir = Join-Path $root "src/test"
if (Test-Path $testDir -PathType Container) {
    Pass "test directory exists: src/test"
} else {
    Warn "test directory not found: src/test"
}

if ($hasMavenWrapper) {
    Pass "suggested test command: .\\mvnw.cmd test"
} elseif ($hasPom) {
    Pass "suggested test command: mvn test"
} elseif ($hasGradleWrapper) {
    Pass "suggested test command: .\\gradlew.bat test"
} elseif ($hasGradle) {
    Pass "suggested test command: gradle test"
} else {
    Warn "unable to infer test command"
}

Write-Check "INFO" "doctor completed: failures=$failures warnings=$warnings"
if ($failures -gt 0) {
    exit 1
}
exit 0
