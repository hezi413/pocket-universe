#!/usr/bin/env bash
# Start a single-user loopback server with an already provisioned vLLM.
# Supply a trusted vLLM environment wrapper as positional arguments if needed.
set -euo pipefail
model=${QWEN4_MODEL_DIR:?Set QWEN4_MODEL_DIR to the trusted local Qwen4-35B-A3B directory}

if [[ "$#" == 0 ]]; then
  : "${CUDA_VISIBLE_DEVICES:?Set CUDA_VISIBLE_DEVICES to an idle H800 or equivalent}"
  [[ -r "$model/config.json" && -r "$model/model.safetensors.index.json" ]] || {
    echo "Cannot read model config and shard index under $model" >&2
    exit 1
  }
  node --input-type=module - "$model" <<'JS'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const root = process.argv[2]
const index = JSON.parse(readFileSync(join(root, 'model.safetensors.index.json'), 'utf8'))
const files = [...new Set(Object.values(index.weight_map))]
const missing = files.filter(file => !existsSync(join(root, file)))
if (!files.length || missing.length) {
  console.error(`Incomplete weights under ${root}. Missing ${missing.length} of ${files.length} shards.`)
  process.exit(1)
}
JS
  command -v vllm >/dev/null || {
    echo "Activate a local Qwen4-compatible vLLM environment first" >&2
    exit 1
  }
fi

export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
exec "$@" vllm serve "$model" \
  --host 127.0.0.1 --port 18084 --served-model-name Qwen4-35B-A3B \
  --tensor-parallel-size 1 --trust-remote-code --enable-prefix-caching \
  --max-model-len 24576 --max-num-seqs 1 --gpu-memory-utilization 0.95 \
  --disable-flashinfer-autotune --kv-cache-dtype nvfp4 \
  --attention-config.indexer_kv_dtype fp8 --reasoning-parser qwen4 \
  --skip-mm-profiling
