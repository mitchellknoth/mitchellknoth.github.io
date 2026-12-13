"""Trusted external offline driver. The policy sees observations only, never this environment.

Use ONE_LIFE_RUNNER=harbor|pier to choose framework imports. This adapter never
instantiates a CLI model agent, calls a paid provider, or sends model reasoning.
"""
import asyncio
import json
import os
from pathlib import Path

if os.environ.get('ONE_LIFE_RUNNER', 'harbor') == 'pier':
    from pier.agents.base import BaseAgent
else:
    from harbor.agents.base import BaseAgent


class OneLifeOfflineAgent(BaseAgent):
    @staticmethod
    def name():
        return 'one-life-offline-observation-policy'

    def version(self):
        return '0.1.0'

    async def setup(self, environment):
        pass

    async def run(self, instruction, environment, context):
        # Only public smoke tasks are supported. Ranked seed custody is not implemented here.
        scenario = instruction.strip()
        if scenario not in [f'lantern-{i:02d}' for i in range(1, 7)]:
            raise ValueError('External smoke driver accepts public development scenarios only')
        root = Path(os.environ['ONE_LIFE_ROOT']).resolve()
        local = Path(self.logs_dir)
        local.mkdir(parents=True, exist_ok=True)
        canonical = local / 'canonical.json'
        proc = await asyncio.create_subprocess_exec(
            'node', '--experimental-strip-types', str(root/'eval/cli.ts'),
            'baseline', scenario, str(canonical), 'scripted',
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        stdout, stderr = await proc.communicate()
        if proc.returncode:
            raise RuntimeError(stderr.decode())
        canonical.chmod(0o444)  # Read-only host engine receipt; never uploaded into the agent container.
        replay = json.loads(canonical.read_text())
        submission = local / 'actions.json'
        submission.write_text(json.dumps({'actions': [e['action'] for e in replay['events']]}))
        submission.chmod(0o644)  # Verifier may use a different UID; this file contains public actions only.
        await environment.upload_file(submission, '/app/actions.json')
        context.metadata = {'division': 'unranked', 'adapter': replay['adapter'],
                            'actions': len(replay['events']), 'provider_cost_usd': 0,
                            'canonical_engine': replay['engine']}
