#!/bin/bash
# Pod entry. Env: WW_MAX_SECONDS (self-stop, default 10800), WW_JOB_B64 (base64 bash job, optional), WW_SKIP_CHECK=1.
mkdir -p /workspace; exec > >(tee -a /workspace/ww_pod.log) 2>&1
echo "WW_START $(date -Is) image=wayway-render"
(sleep "${WW_MAX_SECONDS:-10800}"; echo "WW_TIMER_STOP"; runpodctl pod delete "$RUNPOD_POD_ID" || runpodctl pod stop "$RUNPOD_POD_ID" || runpodctl stop pod "$RUNPOD_POD_ID") &
source /opt/ww/bin/ww-env
[ "$WW_SKIP_CHECK" = "1" ] || ww-gpucheck
if [ -n "$WW_JOB_B64" ]; then
  echo "$WW_JOB_B64" | base64 -d > /workspace/job.sh; chmod +x /workspace/job.sh
  echo "WW_JOB_START"; ( cd /workspace && bash /workspace/job.sh </dev/null ); echo "WW_JOB_EXIT $?"
fi
echo "WW_IDLE (waiting for files to be fetched / pod delete)"; sleep infinity
