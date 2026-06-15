#!/usr/bin/env bash
set -euo pipefail

target="${1:-.}"
if [[ ! -d "$target" ]]; then
  echo "[FAIL] target path does not exist: $target"
  exit 1
fi

root="$(cd "$target" && pwd)"
failures=0
warnings=0

pass() { echo "[PASS] $*"; }
warn() { warnings=$((warnings + 1)); echo "[WARN] $*"; }
fail() { failures=$((failures + 1)); echo "[FAIL] $*"; }
python_bin="$(command -v python3 || command -v python || true)"

echo "[INFO] checking target: $root"

if command -v java >/dev/null 2>&1; then
  pass "java available: $(java -version 2>&1 | head -n 1)"
else
  warn "java command not found; module test execution requires Java 8+"
fi

has_maven_wrapper=0
has_gradle_wrapper=0
has_pom=0
has_gradle=0
[[ -f "$root/mvnw" || -f "$root/mvnw.cmd" ]] && has_maven_wrapper=1
[[ -f "$root/gradlew" || -f "$root/gradlew.bat" ]] && has_gradle_wrapper=1
[[ -f "$root/pom.xml" ]] && has_pom=1
[[ -f "$root/build.gradle" || -f "$root/build.gradle.kts" ]] && has_gradle=1

if [[ $has_maven_wrapper -eq 1 || $has_gradle_wrapper -eq 1 || $has_pom -eq 1 || $has_gradle -eq 1 ]]; then
  pass "build tool detected"
else
  warn "no Maven/Gradle build file or wrapper detected"
fi

scan_roots=("$root")
add_scan_root() {
  local candidate="$1"
  [[ -d "$candidate" ]] || return 0
  local resolved
  resolved="$(cd "$candidate" && pwd)"
  for existing in "${scan_roots[@]}"; do
    [[ "$existing" == "$resolved" ]] && return 0
  done
  scan_roots+=("$resolved")
}

add_maven_module_scan_roots() {
  local pom="$1"
  [[ -f "$pom" ]] || return 0
  if [[ -z "$python_bin" ]]; then
    warn "python3/python not found; Maven sibling module source scan skipped for $pom"
    return 0
  fi
  while IFS= read -r module_path; do
    add_scan_root "$module_path"
  done < <("$python_bin" - "$pom" <<'PY'
import os, sys, xml.etree.ElementTree as ET
pom = sys.argv[1]
try:
    root = ET.parse(pom).getroot()
except Exception:
    sys.exit(0)
base = os.path.dirname(pom)
for node in root.findall(".//{*}modules/{*}module"):
    if node.text:
        print(os.path.join(base, node.text.strip()))
PY
)
}

add_maven_module_scan_roots "$root/pom.xml"
parent="$(cd "$root/.." && pwd)"
add_maven_module_scan_roots "$parent/pom.xml"

if [[ ${#scan_roots[@]} -gt 1 ]]; then
  echo "[INFO] source scan roots: ${#scan_roots[@]} (target plus Maven sibling modules)"
fi

if grep -R --include='*.java' -n '@SpringBootApplication' "${scan_roots[@]}" >/dev/null 2>&1; then
  pass "Spring Boot application candidate found"
else
  warn "no @SpringBootApplication candidate found"
fi

controller_count="$( (grep -R --include='*.java' -E '@RestController|@Controller' "${scan_roots[@]}" 2>/dev/null || true) | wc -l | tr -d ' ')"
feign_count="$( (grep -R --include='*.java' -E '@FeignClient' "${scan_roots[@]}" 2>/dev/null || true) | wc -l | tr -d ' ')"
event_count="$( (grep -R --include='*.java' -E '@EventListener|@KafkaListener|@RabbitListener|Consumer<|MessageListener' "${scan_roots[@]}" 2>/dev/null || true) | wc -l | tr -d ' ')"
scheduled_count="$( (grep -R --include='*.java' -E '@Scheduled' "${scan_roots[@]}" 2>/dev/null || true) | wc -l | tr -d ' ')"

if [[ "$controller_count" -gt 0 || "$feign_count" -gt 0 || "$event_count" -gt 0 || "$scheduled_count" -gt 0 ]]; then
  pass "test entry candidates found: controller=$controller_count, feign=$feign_count, event=$event_count, scheduled=$scheduled_count"
else
  warn "no obvious Controller/Feign/event/scheduled entry candidates found"
fi

if [[ -d "$root/src/test" ]]; then
  pass "test directory exists: src/test"
else
  warn "test directory not found: src/test"
fi

if [[ $has_maven_wrapper -eq 1 ]]; then
  pass "suggested test command: ./mvnw test"
elif [[ $has_pom -eq 1 ]]; then
  pass "suggested test command: mvn test"
elif [[ $has_gradle_wrapper -eq 1 ]]; then
  pass "suggested test command: ./gradlew test"
elif [[ $has_gradle -eq 1 ]]; then
  pass "suggested test command: gradle test"
else
  warn "unable to infer test command"
fi

echo "[INFO] doctor completed: failures=$failures warnings=$warnings"
[[ $failures -eq 0 ]]
