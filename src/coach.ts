import { CreateMLCEngine, type MLCEngine, type InitProgressCallback } from '@mlc-ai/web-llm';

let engine: Promise<MLCEngine> | undefined;

export async function explain(context: string, question: string, onProgress: InitProgressCallback) {
  if (!engine) {
    engine = CreateMLCEngine('Qwen2.5-0.5B-Instruct-q4f32_1-MLC', { initProgressCallback: onProgress })
      .catch(error => {
        engine = undefined;
        throw error;
      });
  }
  const model = await engine;
  const result = await model.chat.completions.create({
    messages: [
      { role: 'system', content: '你是一个中文健身计划阅读助手。仅根据给出的计划和已完成组数回答，最多三句话。只解释已有计划，不新增动作、训练量或重量，不推断身体状态，不提供诊断、治疗或康复。资料不足就说看不出来。' },
      { role: 'user', content: `计划数据：${context}\n问题：${question}` },
    ],
    temperature: 0.2,
    max_tokens: 180,
  });
  return result.choices[0]?.message.content?.trim() || '模型没有返回说明。';
}
