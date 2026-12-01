"""Invoke a pinned installed runner with writable, task-scoped cache paths.

Some runners hard-code ~/.cache and ignore XDG_CACHE_HOME. This changes only
local cache locations before CLI imports; it does not alter network/isolation,
verification, retry or approval behavior, and does not repurpose HOME.
"""
import importlib
import os
import sys
from pathlib import Path
runner = sys.argv.pop(1)
if runner not in {'harbor', 'pier'}:
    raise ValueError('Expected harbor or pier')
os.environ['ONE_LIFE_RUNNER'] = runner
os.environ['ONE_LIFE_ROOT'] = str(Path(__file__).resolve().parent.parent)
constants = importlib.import_module(f'{runner}.constants')
cache = Path('/tmp')/f'one-life-{runner}-cache'
cache.mkdir(parents=True, exist_ok=True)
for key in ['CACHE_DIR','TASK_CACHE_DIR','PACKAGE_CACHE_DIR','DATASET_CACHE_DIR','NOTIFICATIONS_PATH']:
    if hasattr(constants,key):
        relative = {'CACHE_DIR':'.','TASK_CACHE_DIR':'tasks','PACKAGE_CACHE_DIR':'tasks/packages','DATASET_CACHE_DIR':'datasets','NOTIFICATIONS_PATH':'notifications.json'}[key]
        setattr(constants,key,cache/relative)
cli=importlib.import_module(f'{runner}.cli.main')
cli.app()
