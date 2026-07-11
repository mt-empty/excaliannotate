export GGML_CUDA_GRAPH_OPT=1

llama-server \
    -hf bartowski/Qwen_Qwen3-Coder-Next-GGUF:IQ4_NL \
    --alias qwen3-coder-next \
    --host 127.0.0.1 \
    --port 8080 \
    --jinja \
    -fa on \
    --fit on \
    --fit-target 1536 \
    --fit-ctx 65536 \
    --batch-size 4096 \
    --ubatch-size 2048 \
    --cache-type-k q8_0 \
    --cache-type-v q8_0 \
    --parallel 1 \
    --temp 0 \
    --repeat-penalty 1.0 \
    --cache-ram 0 \
    --metrics



remove --fit on and replace it with 
--gpu-layers all \
--cpu-moe \


for maximum performancex