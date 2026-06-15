#!/usr/bin/env bash
set -euo pipefail

target="${1:-.}"
if [[ ! -d "$target" ]]; then
  echo "[FAIL] target path does not exist: $target"
  exit 1
fi

root="$(cd "$target" && pwd)"
case_root="$root/src/test/resources/moduletest/cases"
metadata_root="$root/src/test/resources/moduletest/metadata"
failures=0
warnings=0

pass() { echo "[PASS] $*"; }
warn() { warnings=$((warnings + 1)); echo "[WARN] $*"; }
fail() { failures=$((failures + 1)); echo "[FAIL] $*"; }

python_bin="$(command -v python3 || command -v python || true)"
if [[ -z "$python_bin" ]]; then
  fail "python3 or python command not found; validate.sh requires Python for JSON catalog parsing"
  echo "[INFO] validate completed: failures=$failures warnings=$warnings"
  exit 1
fi

if [[ ! -d "$case_root" ]]; then
  fail "case root not found: src/test/resources/moduletest/cases"
  echo "[INFO] validate completed: failures=$failures warnings=$warnings"
  exit 1
fi

mapfile -t case_files < <(find "$case_root" -type f \( -name '*.yaml' -o -name '*.yml' \) | sort)
if [[ ${#case_files[@]} -eq 0 ]]; then
  fail "no YAML case files found under $case_root"
else
  pass "YAML case files found: ${#case_files[@]}"
fi

tmp_dir="${TMPDIR:-/tmp}/moduletest-validate-$$"
mkdir -p "$tmp_dir"
trap 'rm -rf "$tmp_dir"' EXIT

case_ids_file="$tmp_dir/case-ids.txt"
case_id_files="$tmp_dir/case-id-files.txt"
case_file_ids="$tmp_dir/case-file-ids.txt"
case_paths="$tmp_dir/case-paths.txt"
operations_file="$tmp_dir/operations.txt"
actions_file="$tmp_dir/actions.txt"
case_operation_checks="$tmp_dir/case-operation-checks.txt"
scenario_contract_checks="$tmp_dir/scenario-contract-checks.txt"
analysis_contracts="$tmp_dir/analysis-contracts.txt"
: > "$case_ids_file"
: > "$case_id_files"
: > "$case_file_ids"
: > "$case_paths"
: > "$operations_file"
: > "$actions_file"
: > "$case_operation_checks"
: > "$scenario_contract_checks"
: > "$analysis_contracts"

analysis_contract_file=""
if [[ -d "$root/doc/temp/test-analysis" ]]; then
  analysis_contract_file="$(find "$root/doc/temp/test-analysis" -maxdepth 1 -type f -name '*.md' -print0 | xargs -0 grep -l 'scenarioContract:' 2>/dev/null | sort | head -n 1 || true)"
fi
analysis_contract_file_exists=0

normalize_case_path() {
  local path="${1//\\//}"
  path="${path#./}"
  printf '%s\n' "$path"
}

add_case_path_candidate() {
  local candidate="$1"
  local full_path="$2"
  [[ -z "$candidate" ]] && return
  printf '%s\t%s\n' "$(normalize_case_path "$candidate")" "$full_path" >> "$case_paths"
}

for file in "${case_files[@]}"; do
  rel="${file#"$case_root"/}"
  root_rel="${file#"$root"/}"
  add_case_path_candidate "$file" "$file"
  add_case_path_candidate "$root_rel" "$file"
  add_case_path_candidate "$rel" "$file"
  add_case_path_candidate "cases/$rel" "$file"
  add_case_path_candidate "resources/cases/$rel" "$file"
  add_case_path_candidate "moduletest/cases/$rel" "$file"
  add_case_path_candidate "src/test/resources/moduletest/cases/$rel" "$file"
  if [[ "$rel" =~ ^api/[^/]+/[^/]+/[^/]+/[^/]+\.ya?ml$ || "$rel" =~ ^scenario/[^/]+/[^/]+/[^/]+/[^/]+\.ya?ml$ ]]; then
    :
  else
    warn "case path does not match standard api/scenario layout: $rel"
  fi
  while IFS= read -r case_id; do
    [[ -z "$case_id" ]] && continue
    printf '%s\n' "$case_id" >> "$case_ids_file"
    printf '%s\t%s\n' "$case_id" "$file" >> "$case_id_files"
    printf '%s\t%s\n' "$file" "$case_id" >> "$case_file_ids"
  done < <(grep -E '^([[:space:]]*-[[:space:]]*caseId:|caseId:)' "$file" | sed -E "s/^([[:space:]]*-[[:space:]]*caseId:|caseId:)[[:space:]]*['\"]?([^'\"[:space:]]+)['\"]?.*$/\2/" || true)
  grep -E '^[[:space:]]*(-[[:space:]]*)?operation:' "$file" | sed -E "s/^[[:space:]]*(-[[:space:]]*)?operation:[[:space:]]*['\"]?([^'\"[:space:]]+)['\"]?.*$/\2/" >> "$operations_file" || true
  grep -E '^[[:space:]]*-[[:space:]]*action:' "$file" | sed -E "s/^[[:space:]]*-[[:space:]]*action:[[:space:]]*['\"]?([^'\"[:space:]]+)['\"]?.*$/\1/" >> "$actions_file" || true
  "$python_bin" - "$file" >> "$case_operation_checks" <<'PY'
import re
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    lines = f.read().splitlines()

def indent(line):
    return len(line) - len(line.lstrip(" "))

def prepare_actions(block_lines):
    actions = []
    in_prepare = False
    in_actions = False
    prepare_indent = -1
    actions_indent = -1
    for line in block_lines:
        if not line.strip():
            continue
        current_indent = indent(line)
        if in_actions and current_indent <= actions_indent:
            in_actions = False
        if in_prepare and current_indent <= prepare_indent:
            in_prepare = False
            in_actions = False
        if re.match(r"^\s*prepare:\s*$", line):
            in_prepare = True
            in_actions = False
            prepare_indent = current_indent
            actions_indent = -1
            continue
        if in_prepare and re.match(r"^\s*actions:\s*(?:\[\s*\])?\s*$", line):
            actions_indent = current_indent
            in_actions = "[]" not in line
            continue
        match = re.match(r"^\s*-\s*action:\s*['\"]?([^'\"\s]+)['\"]?\s*$", line)
        if in_actions and match:
            actions.append(match.group(1).strip())
    return actions

case_starts = []
for index, line in enumerate(lines):
    match = re.match(r"^\s*-\s*caseId:\s*['\"]?([^'\"\s\r\n]+)['\"]?.*$", line)
    if match:
        case_starts.append((index, match.group(1).strip()))

for case_index, (start, case_id) in enumerate(case_starts):
    end = case_starts[case_index + 1][0] if case_index + 1 < len(case_starts) else len(lines)
    block_lines = lines[start:end]
    block = "\n".join(block_lines)
    actions = prepare_actions(block_lines)
    operations = sorted(set(re.findall(r"(?m)^\s*(?:-\s*)?operation:\s*['\"]?([^'\"\s]+)['\"]?.*$", block)))
    for operation in operations:
        print(f"{path}\t{case_id}\t{operation}\t{','.join(actions)}")
PY
  "$python_bin" - "$file" >> "$scenario_contract_checks" <<'PY'
import re
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    lines = f.read().splitlines()

case_starts = []
for index, line in enumerate(lines):
    match = re.match(r"^\s*-\s*caseId:\s*['\"]?([^'\"\s\r\n]+)['\"]?.*$", line)
    if match:
        case_starts.append((index, match.group(1).strip()))

for case_index, (start, case_id) in enumerate(case_starts):
    end = case_starts[case_index + 1][0] if case_index + 1 < len(case_starts) else len(lines)
    block_lines = lines[start:end]
    block = "\n".join(block_lines)
    if not re.search(r"(?m)^\s*type:\s*['\"]?scenario['\"]?\s*$", block):
        continue
    is_p0 = bool(re.search(r"(?m)^\s*priority:\s*['\"]?P0['\"]?\s*$", block))
    has_variant = bool(re.search(r"(?m)^\s*scenarioVariant:\s*['\"]?([^'\"\s]+)['\"]?\s*$", block))
    has_final_db = bool(re.search(r"(?ms)^\s*finalAssert:\s*$.*?^\s*db:\s*$.*?^\s*-\s*table:\s*", block))
    empty_step_db = len(re.findall(r"(?ms)^\s*-\s*stepId:.*?^\s*assertions:\s*$.*?^\s*db:\s*\[\s*\]\s*$", block))
    has_db_assertion = bool(re.search(r"(?m)^\s*db:\s*$|^\s*-\s*table:\s*", block))

    def indent(line):
        return len(line) - len(line.lstrip(" "))

    def normalize_fact(value):
        value = str(value or "").strip().strip('"').strip("'")
        if ":" in value:
            value = value.split(":", 1)[1].strip()
        return re.sub(r"\s+", "", value).lower()

    def add_fact(facts, table, column=""):
        table = normalize_fact(table)
        if not table:
            return
        facts.add(table)
        column = normalize_fact(column)
        if column:
            facts.add(f"{table}.{column}")

    def db_facts(final_only):
        facts = set()
        in_final = False
        final_indent = -1
        in_db = False
        db_indent = -1
        in_expect = False
        expect_indent = -1
        current_table = ""
        for line in block_lines:
            if not line.strip():
                continue
            current_indent = indent(line)
            if re.match(r"^\s*finalAssert:\s*$", line):
                in_final = True
                final_indent = current_indent
                in_db = False
                in_expect = False
                current_table = ""
                continue
            if in_final and current_indent <= final_indent:
                in_final = False
                in_db = False
                in_expect = False
                current_table = ""
            in_scope = in_final if final_only else not in_final
            if in_db and ((not in_scope) or current_indent <= db_indent):
                in_db = False
                in_expect = False
                current_table = ""
            if in_expect and current_indent <= expect_indent:
                in_expect = False
            if in_scope and re.match(r"^\s*db:\s*(?:\[\s*\])?\s*$", line):
                in_db = "[]" not in line
                db_indent = current_indent
                in_expect = False
                current_table = ""
                continue
            if not in_db:
                continue
            table_match = re.match(r"^\s*-\s*table:\s*['\"]?([^'\"\s]+)['\"]?.*$", line)
            if table_match:
                current_table = table_match.group(1).strip()
                add_fact(facts, current_table)
                in_expect = False
                continue
            if not current_table:
                continue
            column_match = re.match(r"^\s*(?:-\s*)?column:\s*['\"]?([^'\"\s]+)['\"]?.*$", line)
            if column_match:
                add_fact(facts, current_table, column_match.group(1).strip())
                continue
            if re.match(r"^\s*expect:\s*$", line):
                in_expect = True
                expect_indent = current_indent
                continue
            if in_expect:
                expect_match = re.match(r"^\s*([A-Za-z_][A-Za-z0-9_]*):\s*.+$", line)
                if expect_match:
                    add_fact(facts, current_table, expect_match.group(1).strip())
        return facts

    step_db_facts = ",".join(sorted(db_facts(False)))
    final_db_facts = ",".join(sorted(db_facts(True)))
    print(f"{path}\t{case_id}\t{str(is_p0).lower()}\t{str(has_variant).lower()}\t{str(has_final_db).lower()}\t{empty_step_db}\t{str(has_db_assertion).lower()}\t{step_db_facts}\t{final_db_facts}")
PY
done

if [[ -s "$case_ids_file" ]]; then
  pass "caseId count: $(wc -l < "$case_ids_file" | tr -d ' ')"
  duplicates="$(sort "$case_ids_file" | uniq -d)"
  if [[ -n "$duplicates" ]]; then
    while IFS= read -r duplicate; do
      fail "duplicate caseId: $duplicate"
    done <<< "$duplicates"
  fi
else
  warn "no caseId found"
fi

if [[ -f "$analysis_contract_file" ]]; then
  analysis_contract_file_exists=1
  "$python_bin" - "$analysis_contract_file" "$analysis_contracts" <<'PY'
import re
import sys

path, out_path = sys.argv[1:3]
contracts = []
current = None

with open(path, encoding="utf-8") as f:
    for raw_line in f:
        line = raw_line.rstrip("\n")
        if re.match(r"^\s*scenarioContract:\s*$", line):
            if current and current.get("caseId"):
                contracts.append(current)
            current = {}
            continue
        if current is None:
            continue
        match = re.match(r"^\s{2,}([A-Za-z][A-Za-z0-9]*):\s*(.*)$", line)
        if match:
            current[match.group(1)] = match.group(2).strip().strip('"').strip("'")
            continue
        if line.strip() and not re.match(r"^\s", line):
            if current.get("caseId"):
                contracts.append(current)
            current = None

if current and current.get("caseId"):
    contracts.append(current)

fields = ["caseId", "status", "operations", "fixtureActions", "stubs", "drivers", "prepareActions", "stepOperations", "stepDbAsserts", "finalDbAsserts", "oracleSource", "sourceEvidence", "manualConfirm"]
with open(out_path, "w", encoding="utf-8") as out:
    for contract in contracts:
        out.write("\t".join(contract.get(field, "") for field in fields) + "\n")
PY
  pass "analysis scenario contracts parsed: $analysis_contract_file count=$(wc -l < "$analysis_contracts" | tr -d ' ')"
fi

case_catalog="$metadata_root/case-catalog.json"
if [[ -f "$case_catalog" ]]; then
  while IFS=$'\t' read -r level message; do
    case "$level" in
      PASS) pass "$message" ;;
      WARN) warn "$message" ;;
      FAIL) fail "$message" ;;
    esac
  done < <("$python_bin" - "$case_catalog" "$case_ids_file" "$case_id_files" "$case_file_ids" "$case_paths" <<'PY'
import json
import sys

catalog_path, case_ids_path, case_id_files_path, case_file_ids_path, case_paths_path = sys.argv[1:6]

def emit(level, message):
    print(f"{level}\t{message}")

def normalize(path):
    return str(path).strip().replace("\\", "/").lstrip("./")

yaml_case_ids = set()
with open(case_ids_path, encoding="utf-8") as f:
    for line in f:
        value = line.strip()
        if value:
            yaml_case_ids.add(value)

case_id_files = {}
with open(case_id_files_path, encoding="utf-8") as f:
    for line in f:
        case_id, _, file_path = line.rstrip("\n").partition("\t")
        if case_id and file_path:
            case_id_files.setdefault(case_id, set()).add(file_path)

case_file_ids = {}
with open(case_file_ids_path, encoding="utf-8") as f:
    for line in f:
        file_path, _, case_id = line.rstrip("\n").partition("\t")
        if file_path and case_id:
            case_file_ids.setdefault(file_path, set()).add(case_id)

case_paths = {}
with open(case_paths_path, encoding="utf-8") as f:
    for line in f:
        candidate, _, file_path = line.rstrip("\n").partition("\t")
        if candidate and file_path:
            case_paths[normalize(candidate)] = file_path

try:
    with open(catalog_path, encoding="utf-8") as f:
        data = json.load(f)
except Exception:
    emit("FAIL", f"case catalog JSON parse failed: {catalog_path}")
    sys.exit(0)

catalog_case_ids = set()
warn_missing_yaml_cases = False
if isinstance(data, list):
    emit("FAIL", f"case catalog must be a JSON object, not a bare array: {catalog_path}")
elif not isinstance(data, dict):
    emit("FAIL", f"case catalog must be a JSON object: {catalog_path}")
else:
    if "cases" in data:
        if not isinstance(data["cases"], list):
            emit("FAIL", f"case catalog cases must be an array: {catalog_path}")
        else:
            warn_missing_yaml_cases = True
            for item in data["cases"]:
                if not isinstance(item, dict):
                    emit("FAIL", f"case catalog cases item must be an object: {catalog_path}")
                    continue
                case_id = str(item.get("caseId") or "").strip()
                if not case_id:
                    emit("FAIL", f"case catalog case is missing caseId: {catalog_path}")
                    continue
                catalog_case_ids.add(case_id)
                if case_id not in yaml_case_ids:
                    emit("FAIL", f"case catalog caseId does not match any YAML case: {case_id}")
                file_path = str(item.get("filePath") or "").strip()
                if file_path:
                    matched_file = case_paths.get(normalize(file_path))
                    if not matched_file:
                        emit("FAIL", f"case catalog filePath does not match any YAML case file: {file_path}")
                    elif case_id not in case_file_ids.get(matched_file, set()):
                        emit("FAIL", f"case catalog caseId/filePath mismatch: {case_id} -> {file_path}")

emit("PASS", f"case catalog parsed: {catalog_path}")
if warn_missing_yaml_cases:
    for case_id in sorted(yaml_case_ids - catalog_case_ids):
        emit("WARN", f"YAML caseId is not listed in case catalog: {case_id}")
PY
)
else
  warn "case catalog not found: src/test/resources/moduletest/metadata/case-catalog.json"
fi

operation_catalog="$metadata_root/operation-catalog.json"
registered_operations="$tmp_dir/registered-operations.txt"
operation_prepare_rules="$tmp_dir/operation-prepare-rules.txt"
: > "$registered_operations"
: > "$operation_prepare_rules"
if [[ -f "$operation_catalog" ]]; then
  while IFS=$'\t' read -r level message; do
    case "$level" in
      PASS) pass "$message" ;;
      WARN) warn "$message" ;;
      FAIL) fail "$message" ;;
    esac
  done < <("$python_bin" - "$operation_catalog" "$registered_operations" "$operation_prepare_rules" <<'PY'
import json
import sys

path, registered_out, rules_out = sys.argv[1:4]
allowed_complexities = {
    "simple-query",
    "business-command",
    "scenario-node",
    "event-driver",
    "scheduler-driver",
}

def emit(level, message):
    print(f"{level}\t{message}")

try:
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
except Exception:
    emit("FAIL", f"operation catalog JSON parse failed: {path}")
    sys.exit(0)

items = data if isinstance(data, list) else []
if isinstance(data, dict):
    items = []
    if data.get("id") or data.get("operationId"):
        items.append(data)
    for key in ("operations", "apiOperations", "eventOperations"):
        value = data.get(key, [])
        if isinstance(value, list):
            items.extend(value)

with open(registered_out, "w", encoding="utf-8") as registered, open(rules_out, "w", encoding="utf-8") as rules:
    for item in items:
        if not isinstance(item, dict):
            continue
        operation_id = str(item.get("id") or item.get("operationId") or "").strip()
        if not operation_id:
            continue
        registered.write(operation_id + "\n")

        complexity = ""
        if "operationComplexity" in item:
            complexity = str(item.get("operationComplexity") or "").strip()
            if complexity not in allowed_complexities:
                emit("FAIL", f"operation catalog operationComplexity is invalid for {operation_id}: {complexity}")

        if "allowEmptyPrepare" in item:
            allow_empty_prepare = item.get("allowEmptyPrepare")
            if not isinstance(allow_empty_prepare, bool):
                emit("FAIL", f"operation catalog allowEmptyPrepare must be boolean for {operation_id}")
                allow_empty_prepare = False
        else:
            allow_empty_prepare = complexity == "simple-query"

        required_actions = []
        if "requiredFixtureActions" in item:
            if isinstance(item.get("requiredFixtureActions"), list):
                required_actions = [str(value).strip() for value in item["requiredFixtureActions"] if str(value).strip()]
            else:
                emit("FAIL", f"operation catalog requiredFixtureActions must be an array for {operation_id}")

        for array_field in ("businessPrerequisites", "minimumScenarioChain"):
            if array_field in item and not isinstance(item.get(array_field), list):
                emit("FAIL", f"operation catalog {array_field} must be an array for {operation_id}")

        requires_prepare = bool(required_actions) or (complexity in {"business-command", "scenario-node"} and not allow_empty_prepare)
        if requires_prepare:
            rules.write(f"{operation_id}\t{','.join(required_actions)}\t{complexity}\t{str(allow_empty_prepare).lower()}\n")

emit("PASS", f"operation catalog parsed: {path}")
PY
)
else
  warn "operation catalog not found: src/test/resources/moduletest/metadata/operation-catalog.json"
fi

if [[ -s "$registered_operations" ]]; then
  while IFS= read -r operation; do
    [[ -z "$operation" ]] && continue
    if ! grep -Fxq "$operation" "$registered_operations"; then
      fail "YAML operation is not registered: $operation"
    fi
  done < "$operations_file"
fi

if [[ -s "$operation_prepare_rules" ]]; then
  while IFS=$'\t' read -r file case_id operation prepare_actions; do
    [[ -z "$operation" ]] && continue
    rule_line="$(awk -F '\t' -v op="$operation" '$1 == op { print; exit }' "$operation_prepare_rules")"
    [[ -z "$rule_line" ]] && continue
    IFS=$'\t' read -r _operation required_actions _complexity _allow_empty_prepare <<< "$rule_line"
    if [[ -z "$prepare_actions" ]]; then
      if [[ -n "$required_actions" ]]; then
        fail "YAML case prepare.actions does not contain any required fixture action for operation $operation: caseId=$case_id required=$required_actions file=$file"
      elif [[ "$_allow_empty_prepare" != "true" && ( "$_complexity" == "business-command" || "$_complexity" == "scenario-node" ) ]]; then
        fail "YAML case prepare.actions is empty for complex operation: caseId=$case_id operation=$operation complexity=$_complexity file=$file"
      fi
      continue
    fi
    if [[ -n "$required_actions" ]]; then
      has_required_action=0
      IFS=',' read -r -a required_action_array <<< "$required_actions"
      IFS=',' read -r -a prepare_action_array <<< "$prepare_actions"
      for required_action in "${required_action_array[@]}"; do
        for prepare_action in "${prepare_action_array[@]}"; do
          if [[ "$prepare_action" == "$required_action" ]]; then
            has_required_action=1
            break 2
          fi
        done
      done
      if [[ $has_required_action -eq 0 ]]; then
        fail "YAML case prepare.actions does not contain any required fixture action for operation $operation: caseId=$case_id required=$required_actions file=$file"
      fi
    fi
  done < "$case_operation_checks"
fi

if [[ -s "$scenario_contract_checks" ]]; then
  while IFS=$'\t' read -r file case_id is_p0 has_variant has_final_db empty_step_db has_db_assertion step_db_facts final_db_facts; do
    [[ "$is_p0" != "true" ]] && continue
    if [[ "$has_variant" != "true" ]]; then
      fail "P0 scenario is missing scenarioVariant: caseId=$case_id file=$file"
    fi
    if [[ "$has_final_db" != "true" ]]; then
      fail "P0 scenario finalAssert.db must assert final business state: caseId=$case_id file=$file"
    fi
    if [[ "${empty_step_db:-0}" != "0" ]]; then
      warn "P0 scenario has step assertions with empty db list; ensure Step Contract says finalAssert covers those DB facts: caseId=$case_id file=$file"
    fi
    if [[ "$has_db_assertion" != "true" ]]; then
      fail "P0 scenario must contain DB assertions for business facts: caseId=$case_id file=$file"
    fi
  done < "$scenario_contract_checks"

  contract_validation_messages="$tmp_dir/contract-validation-messages.txt"
  "$python_bin" - "$scenario_contract_checks" "$case_operation_checks" "$analysis_contracts" "$analysis_contract_file_exists" > "$contract_validation_messages" <<'PY'
import sys

scenario_checks_path, case_operation_checks_path, analysis_contracts_path, analysis_exists = sys.argv[1:5]
analysis_exists = analysis_exists == "1"

def emit(level, message):
    print(f"{level}\t{message}")

def split_list(value):
    value = (value or "").strip().strip("[]").strip('"').strip("'")
    if not value:
        return []
    return [item.strip().strip('"').strip("'") for item in value.split(",") if item.strip()]

def split_step_operations(value):
    result = []
    for item in split_list(value):
        result.append(item.split(":", 1)[1].strip() if ":" in item else item)
    return [item for item in result if item]

def normalize_fact(value):
    value = str(value or "").strip().strip('"').strip("'")
    if ":" in value:
        value = value.split(":", 1)[1].strip()
    return "".join(value.split()).lower()

def normalized_facts(value):
    return {normalize_fact(item) for item in split_list(value) if normalize_fact(item)}

contracts = {}
if analysis_exists:
    fields = ["caseId", "status", "operations", "fixtureActions", "stubs", "drivers", "prepareActions", "stepOperations", "stepDbAsserts", "finalDbAsserts", "oracleSource", "sourceEvidence", "manualConfirm"]
    with open(analysis_contracts_path, encoding="utf-8") as f:
        for line in f:
            values = line.rstrip("\n").split("\t")
            values += [""] * (len(fields) - len(values))
            item = dict(zip(fields, values))
            if item.get("caseId"):
                contracts[item["caseId"]] = item

case_operations = {}
case_prepare_actions = {}
with open(case_operation_checks_path, encoding="utf-8") as f:
    for line in f:
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 4:
            continue
        _file, case_id, operation, prepare_actions = parts[:4]
        case_operations.setdefault(case_id, set()).add(operation)
        case_prepare_actions.setdefault(case_id, set()).update(split_list(prepare_actions))

with open(scenario_checks_path, encoding="utf-8") as f:
    for line in f:
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 7:
            continue
        parts += [""] * (9 - len(parts))
        _file, case_id, is_p0, _has_variant, _has_final_db, _empty_step_db, _has_db_assertion, step_db_facts, final_db_facts = parts[:9]
        if is_p0 != "true":
            continue
        if not analysis_exists:
            emit("FAIL", f"P0 scenario requires analysis scenario matrix with Scenario Implementation Contract: caseId={case_id}")
            continue
        contract = contracts.get(case_id)
        if not contract:
            emit("FAIL", f"P0 scenario has no scenarioContract in 02-场景组织矩阵.md: caseId={case_id}")
            continue
        if contract.get("status") != "ready":
            emit("FAIL", f"P0 scenario contract is not ready: caseId={case_id} status={contract.get('status', '')}")

        required_operations = set(split_list(contract.get("operations")) + split_step_operations(contract.get("stepOperations")))
        actual_operations = case_operations.get(case_id, set())
        for operation in sorted(required_operations):
            if operation not in actual_operations:
                emit("FAIL", f"P0 scenario YAML does not cover contract operation: caseId={case_id} operation={operation}")

        actual_prepare_actions = case_prepare_actions.get(case_id, set())
        for action in split_list(contract.get("prepareActions")):
            if action not in actual_prepare_actions:
                emit("FAIL", f"P0 scenario YAML prepare.actions does not cover contract prepare action: caseId={case_id} action={action}")

        actual_step_db_facts = normalized_facts(step_db_facts)
        for db_assert in sorted(normalized_facts(contract.get("stepDbAsserts"))):
            if db_assert not in actual_step_db_facts:
                emit("FAIL", f"P0 scenario YAML step assertions do not cover contract stepDbAsserts: caseId={case_id} dbAssert={db_assert}")

        required_final_db_asserts = normalized_facts(contract.get("finalDbAsserts"))
        if not required_final_db_asserts:
            emit("FAIL", f"P0 scenario contract is missing finalDbAsserts: caseId={case_id}")
        actual_final_db_facts = normalized_facts(final_db_facts)
        for db_assert in sorted(required_final_db_asserts):
            if db_assert not in actual_final_db_facts:
                emit("FAIL", f"P0 scenario YAML finalAssert.db does not cover contract finalDbAsserts: caseId={case_id} dbAssert={db_assert}")
        source_evidence = contract.get("sourceEvidence", "")
        for key in ("entry=", "dto=", "branch=", "db=", "oracle="):
            if key not in source_evidence:
                emit("FAIL", f"P0 scenario contract sourceEvidence is missing {key} caseId={case_id}")
PY
  while IFS=$'\t' read -r level message; do
    case "$level" in
      FAIL) fail "$message" ;;
      WARN) warn "$message" ;;
      PASS) pass "$message" ;;
    esac
  done < "$contract_validation_messages"
fi

fixture_catalog="$metadata_root/fixture-action-catalog.json"
registered_actions="$tmp_dir/registered-actions.txt"
: > "$registered_actions"
if [[ -f "$fixture_catalog" ]]; then
  "$python_bin" - "$fixture_catalog" "$registered_actions" <<'PY'
import json, sys
path, out = sys.argv[1], sys.argv[2]
with open(path, encoding="utf-8") as f:
    data = json.load(f)
items = data if isinstance(data, list) else []
if isinstance(data, dict):
    for key in ("actions", "fixtureActions"):
        items.extend(data.get(key, []))
with open(out, "w", encoding="utf-8") as f:
    for item in items:
        value = item.get("id") or item.get("actionId")
        if value:
            f.write(str(value) + "\n")
PY
  pass "fixture action catalog parsed: $fixture_catalog"
else
  warn "fixture action catalog not found: src/test/resources/moduletest/metadata/fixture-action-catalog.json"
fi

if [[ -s "$registered_actions" ]]; then
  while IFS= read -r action; do
    [[ -z "$action" ]] && continue
    if ! grep -Fxq "$action" "$registered_actions"; then
      fail "YAML fixture action is not registered: $action"
    fi
  done < "$actions_file"
fi

if [[ -d "$metadata_root" ]]; then
  while IFS= read -r json_file; do
    "$python_bin" -m json.tool "$json_file" >/dev/null || fail "metadata JSON parse failed: $json_file"
  done < <(find "$metadata_root" -type f -name '*.json' | sort)
fi

echo "[INFO] validate completed: failures=$failures warnings=$warnings"
[[ $failures -eq 0 ]]
