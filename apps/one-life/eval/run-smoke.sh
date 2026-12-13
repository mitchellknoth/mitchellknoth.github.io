#!/bin/sh
# Run with the matching pinned runner installed in the selected Python environment.
set -eu
runner=${1:?Specify harbor or pier}
job=${2:?Specify a fresh job name}
case "$runner" in harbor|pier) ;; *) echo 'Specify harbor or pier' >&2; exit 2;; esac
root=$(git rev-parse --show-toplevel)
cd "$root"
python3 apps/one-life/eval/export-tasks.py
PYTHONPATH="$root/apps/one-life/eval${PYTHONPATH:+:$PYTHONPATH}" python3 apps/one-life/eval/framework_cli.py "$runner" run \
  --path apps/one-life/eval/harbor_tasks/lantern-01 \
  --agent-import-path external_agent:OneLifeOfflineAgent \
  --environment-import-path external_environment:OfflineDockerEnvironment \
  --jobs-dir /tmp/one-life-smoke-jobs --job-name "$job" --n-concurrent 1 --max-retries 0
