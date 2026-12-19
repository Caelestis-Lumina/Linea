import os, sys
from pathlib import Path
root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root/'src/engine'))
os.environ['LINEA_CACHE'] = str(root/'build/tests/host/test-cache')
Path(os.environ['LINEA_CACHE']).mkdir(parents=True, exist_ok=True)
import worker
for before,target,after in [
 ("You just dropped all the plates.",'Nice going.',"Now who's going to clean up this mess?"),
 ('You won the championship!','Nice going.','We are all proud of you.'),
 ('Is this the last train to the coast?','I thought we had plenty of time.',"They've moved the departure up by fifteen minutes."),
 ('I thought we had plenty of time.',"They've moved the departure up by fifteen minutes.",'We can still make it if we hurry.'),
 ('','Is this the last train to the coast?','I thought we had plenty of time.'),
 ('','I am down.','')]:
 print(target)
 try:worker.translate(dict(op='translate',force=True,before=before,target=target,after=after))
 except Exception as ex:print(str(ex))
