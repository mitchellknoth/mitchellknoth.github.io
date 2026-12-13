"""One seed = one whole expedition task. Same verifier for Harbor and Pier."""
import json
import shutil
from pathlib import Path
root = Path(__file__).resolve().parent.parent
manifest = json.loads((root/'eval/manifest.json').read_text())
out = root/'eval/harbor_tasks'
for seed in manifest['publicSeeds']:
    task = out/seed
    for folder in ['environment/engine/src', 'environment/engine/eval', 'tests']:
        (task/folder).mkdir(parents=True, exist_ok=True)
    for name in ['engine.ts','runner.ts','fake-provider.ts']:
        shutil.copyfile(root/'src'/name,task/'environment/engine/src'/name)
    shutil.copytree(root/'src/legacy',task/'environment/engine/src/legacy',dirs_exist_ok=True)
    for name in ['cli.ts','manifest.json','compare.ts','trace-grade.ts']:
        shutil.copyfile(root/'eval'/name,task/'environment/engine/eval'/name)
    (task/'environment/scenario.json').write_text(json.dumps({'seed':seed,'seedSetId':manifest['seedSetId'],'config':manifest['budgets']}))
    (task/'environment/Dockerfile').write_text('''FROM node:24.22.3-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
WORKDIR /app
COPY engine /opt/one-life
COPY scenario.json /opt/scenario.json
RUN chmod -R a-w /opt/one-life /opt/scenario.json
''')
    (task/'instruction.md').write_text(seed+'\n')
    (task/'task.toml').write_text('''version = "1.0"
[metadata]
category = "games"
tags = ["one-life", "public-dev", "unranked"]
[agent]
timeout_sec = 60.0
[verifier]
environment_mode = "separate"
timeout_sec = 60.0
[environment]
build_timeout_sec = 300.0
cpus = 1
memory_mb = 1024
allow_internet = false
''')
    (task/'tests/test.sh').write_text('''#!/bin/sh
set -eu
mkdir -p /logs/verifier
node --experimental-strip-types /opt/one-life/eval/cli.ts grade-trace /trusted/canonical.json /opt/scenario.json /logs/verifier
''')
    (task/'tests/test.sh').chmod(0o755)
    # Pier 0.3.1 builds its separate verifier from tests/, while Harbor uses environment/.
    shutil.copytree(task/'environment/engine',task/'tests/engine',dirs_exist_ok=True)
    shutil.copyfile(task/'environment/scenario.json',task/'tests/scenario.json')
    (task/'tests/Dockerfile').write_text((task/'environment/Dockerfile').read_text()+'COPY test.sh /tests/test.sh\nRUN chmod 555 /tests/test.sh\n')
print(f'Exported {len(manifest["publicSeeds"])} public whole-expedition tasks to {out}')
