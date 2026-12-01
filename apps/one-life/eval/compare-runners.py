"""Compare actual runner artifacts for the same full-trial action trace."""
import hashlib
import json
import sys
from pathlib import Path

def read_job(root):
    root=Path(root)
    grades=list(root.glob('*/verifier/result.json'))
    if len(grades)!=1:
        raise ValueError('Expected exactly one completed verifier artifact')
    trial=grades[0].parent.parent
    actions=json.loads((trial/'agent/actions.json').read_text())
    grade=json.loads(grades[0].read_text())
    return actions,grade
left,lg=read_job(sys.argv[1])
right,rg=read_job(sys.argv[2])
if left!=right or lg!=rg:
    raise ValueError('Runner action traces or trusted grader results differ')
result={'equivalent':True,'actionCount':len(left['actions']),
        'actionsSha256':hashlib.sha256(json.dumps(left,sort_keys=True,separators=(',',':')).encode()).hexdigest(),
        'harbor':'0.27.0','pier':'0.3.1','grade':lg,
        'scope':'One public development seed; offline external driver; whole-trial equivalence, not model ranking'}
print(json.dumps(result,indent=2))
if len(sys.argv)>3:
    Path(sys.argv[3]).write_text(json.dumps(result,indent=2)+'\n')
