"""Minimal supported Harbor environment: Docker containers with network_mode=none.

The stock Harbor Docker provider requires kernel egress-control support that
this cloud host cannot supply. This provider enforces a fixed, stricter Docker
network boundary; it never disables Harbor's network validation or grants a
model a shell. Only the trusted external driver/framework invokes these methods.
"""
import asyncio
import uuid
import os
import json
from pathlib import Path
if os.environ.get('ONE_LIFE_RUNNER','harbor') == 'pier':
    from pier.environments.base import BaseEnvironment, ExecResult
    from pier.environments.capabilities import EnvironmentCapabilities, EnvironmentResourceCapabilities
else:
    from harbor.environments.base import BaseEnvironment, ExecResult
    from harbor.environments.capabilities import EnvironmentCapabilities, EnvironmentResourceCapabilities


class OfflineDockerEnvironment(BaseEnvironment):
    @staticmethod
    def type():
        return 'one-life-offline-docker'

    @property
    def capabilities(self):
        return EnvironmentCapabilities(disable_internet=True)

    @classmethod
    def resource_capabilities(cls):
        return EnvironmentResourceCapabilities(cpu_limit=True, memory_limit=True, fractional_cpus=True)

    def _validate_definition(self):
        if not (self.environment_dir/'Dockerfile').is_file():
            raise ValueError('Dockerfile required')
        policy=getattr(self,'network_policy',None)
        mode=getattr(getattr(policy,'network_mode',None),'value',None)
        if (policy is not None and mode != 'no-network') or (policy is None and self.task_env_config.allow_internet is not False):
            raise ValueError('This provider only permits no-network tasks')

    async def _docker(self, *args, timeout=120):
        process = await asyncio.create_subprocess_exec('docker', *map(str,args), stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        try:
            stdout,stderr=await asyncio.wait_for(process.communicate(), timeout)
        except BaseException:
            process.kill()
            await process.wait()
            raise
        return ExecResult(stdout=stdout.decode(),stderr=stderr.decode(),return_code=process.returncode)

    async def _required(self,*args,**kwargs):
        result=await self._docker(*args,**kwargs)
        if result.return_code:
            raise RuntimeError(result.stderr)
        return result

    async def start(self,force_build):
        self.image='one-life-offline-'+uuid.uuid4().hex
        self.container=self.image
        await self._required('build','--network=none','--pull=false','-t',self.image,self.environment_dir,timeout=300)
        receipt=self.trial_paths.agent_dir/'canonical.json'
        mounts=[]
        if receipt.is_file():
            mounts=['--mount',f'type=bind,src={receipt.resolve()},dst=/trusted/canonical.json,readonly']
        await self._required('create','--name',self.container,'--network=none','--cap-drop=ALL','--security-opt=no-new-privileges',
                             '--cpus',getattr(self,'_effective_cpus',self.task_env_config.cpus),
                             '--memory',f"{getattr(self,'_effective_memory_mb',self.task_env_config.memory_mb)}m",*mounts,self.image,'sleep','infinity')
        await self._required('start',self.container)
        actual=await self._required('inspect','--format','{{.HostConfig.NetworkMode}}',self.container)
        if actual.stdout.strip()!='none':
            await self.stop(True)
            raise RuntimeError('Docker did not enforce network isolation')
        await self._required('exec',self.container,'mkdir','-p','/logs/agent','/logs/verifier','/logs/artifacts','/tests')
        if mounts:
            inspected=await self._required('inspect','--format','{{json .Mounts}}',self.container)
            if not any(m['Destination']=='/trusted/canonical.json' and m['RW'] is False for m in json.loads(inspected.stdout)):
                raise RuntimeError('Canonical receipt mount must be read-only')
        # The proof records separate container identities, network mode and receipt access.
        proof=self.trial_paths.trial_dir/f'boundary-{self.session_id[-12:]}-{self.image[-8:]}.json'
        proof.write_text(json.dumps({'container':self.container,'networkMode':'none','trustedReceiptMountedReadOnly':bool(mounts)}))

    async def stop(self,delete):
        if hasattr(self,'container'):
            await self._docker('rm','-f',self.container)
        if delete and hasattr(self,'image'):
            await self._docker('image','rm',self.image)

    async def exec(self,command,cwd=None,env=None,timeout_sec=None,user=None):
        args=['exec']
        if cwd: args+=['-w',cwd]
        if user is not None: args+=['-u',str(user)]
        for key,value in (env or {}).items(): args+=['-e',f'{key}={value}']
        return await self._docker(*args,self.container,'sh','-lc',command,timeout=timeout_sec or 120)

    async def upload_file(self,source_path,target_path):
        await self._required('cp',source_path,f'{self.container}:{target_path}')

    async def upload_dir(self,source_dir,target_dir):
        await self._required('exec',self.container,'mkdir','-p',target_dir)
        await self._required('cp',str(source_dir)+'/.',f'{self.container}:{target_dir}')

    async def download_file(self,source_path,target_path):
        Path(target_path).parent.mkdir(parents=True,exist_ok=True)
        await self._required('cp',f'{self.container}:{source_path}',target_path)

    async def download_dir(self,source_dir,target_dir):
        Path(target_dir).mkdir(parents=True,exist_ok=True)
        await self._required('cp',f'{self.container}:{source_dir}/.',target_dir)
