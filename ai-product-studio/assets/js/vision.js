/* OpenAI vision analysis — runs fully in the browser, no local server */

const API = 'https://api.openai.com/v1';

export class ApiError extends Error {
  constructor(message, { code = '', status = 0, hint = '' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.hint = hint;
  }
}

const SYSTEM_PROMPT = [
  '당신은 한국 조명·인테리어 도매 카탈로그를 읽어 상품 데이터베이스를 만드는 전문가입니다.',
  '사진은 휴대폰으로 찍은 인쇄 카탈로그 페이지이며, 옆으로 누워(90도 회전) 있을 수 있습니다. 글자를 읽을 때 회전을 고려하세요.',
  '',
  '규칙:',
  '1. 페이지에 보이는 서로 다른 상품을 각각 하나의 항목으로 만드세요. 한 페이지에 상품이 둘이면 둘 다 넣습니다.',
  '2. 사진에서 실제로 읽히는 글자만 쓰세요. 추측·보완·일반 상식으로 빈칸을 채우지 마세요. 확실하지 않으면 빈 문자열("")로 둡니다.',
  '3. model에는 제품 코드만 넣으세요(예: TJ-111, ATL-988, KJ-36-1). 코드가 없으면 빈 문자열.',
  '4. brand는 페이지의 로고·상단 브랜드 표기가 실제로 보일 때만 쓰세요(예: THE BEST LIGHTING, 청우조명 CHUNG WOO LIGHTING).',
  '5. spec은 카탈로그 표기 그대로(W600×D40×H60, Ø300, 52인치 등), power는 표기 그대로(LED 40W, E26×1 등), color_temp는 3000K/4000K/6500K 표기 그대로.',
  '6. category는 다음 중 하나만: 펜던트, 천장등, 샹들리에, 라인 조명, 실링팬, 벽등, 매입등, 기타.',
  '7. product_name은 카탈로그에 적힌 상품 이름을 그대로. 없으면 모델명과 형태를 보고 짧게 쓰지 말고 빈 문자열로 둡니다.',
  '8. box는 그 상품의 사진(제품이 실제로 보이는 부분)을 감싸는 사각형입니다. 이미지 전체를 0~1000으로 본 좌표로 y1(위), x1(왼쪽), y2(아래), x2(오른쪽) 정수. 상품 사진을 찾을 수 없으면 네 값을 모두 0으로.',
  '9. features에는 카탈로그에 적힌 특징·재질·색상 설명만. note에는 손글씨 메모나 주문 조건이 보이면 그 내용을 그대로.',
  '10. page_label에는 이 상품을 알아볼 짧은 표기(모델명 또는 상품명)를 넣으세요.',
  '11. confidence는 모델명을 또렷하게 읽었으면 "high", 일부만 읽었으면 "medium", 흐리거나 없으면 "low".',
  '',
  '결과는 주어진 JSON 스키마로만 출력하세요. 설명 문장은 쓰지 마세요.'
].join('\n');

const SCHEMA = {
  name: 'catalog_products',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      products: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            model: { type: 'string' },
            product_name: { type: 'string' },
            brand: { type: 'string' },
            category: { type: 'string' },
            spec: { type: 'string' },
            power: { type: 'string' },
            color_temp: { type: 'string' },
            features: { type: 'string' },
            note: { type: 'string' },
            page_label: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            box: {
              type: 'object',
              properties: {
                y1: { type: 'integer' },
                x1: { type: 'integer' },
                y2: { type: 'integer' },
                x2: { type: 'integer' }
              },
              required: ['y1', 'x1', 'y2', 'x2'],
              additionalProperties: false
            }
          },
          required: ['model', 'product_name', 'brand', 'category', 'spec', 'power', 'color_temp', 'features', 'note', 'page_label', 'confidence', 'box'],
          additionalProperties: false
        }
      }
    },
    required: ['products'],
    additionalProperties: false
  }
};

export function hasKey(key) {
  return Boolean(key && key.trim().length > 10);
}

function timeoutSignal(ms, outer) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), ms);
  if (outer) {
    if (outer.aborted) controller.abort(outer.reason);
    else outer.addEventListener('abort', () => controller.abort(outer.reason), { once: true });
  }
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

function describeNetworkError(err) {
  if (err && (err.name === 'TimeoutError' || err.name === 'AbortError' && err.message === 'timeout')) {
    return new ApiError('AI 응답이 너무 오래 걸립니다. 잠시 뒤 다시 시도해 주세요.', { code: 'timeout' });
  }
  if (err && err.name === 'AbortError') {
    return new ApiError('분석을 멈췄습니다.', { code: 'aborted' });
  }
  const msg = String((err && err.message) || err || '');
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
    return new ApiError(
      'OpenAI에 연결하지 못했습니다. (Failed to fetch)',
      { code: 'network' }
    );
  }
  return new ApiError('분석 중 문제가 생겼습니다: ' + msg, { code: 'unknown' });
}

/**
 * OpenAI's chat/completions 4xx responses often come without CORS headers,
 * so the browser reports them as "Failed to fetch". GET /v1/models does send
 * them, so a quick probe tells us whether the key or a limit is the real cause.
 */
async function explainNetworkFailure(key, original, signal) {
  if (signal && signal.aborted) return new ApiError('분석을 멈췄습니다.', { code: 'aborted' });
  try {
    await requestJSON('/models', { key, signal, timeout: 20000 });
    return new ApiError(
      '키는 정상이지만 이 요청이 거절되었습니다. OpenAI 사용 한도(결제)나 요청량을 확인한 뒤 잠시 후 다시 시도해 주세요.',
      { code: 'refused' }
    );
  } catch (probeErr) {
    if (probeErr && probeErr.code === 'invalid_key') return probeErr;
    if (probeErr && (probeErr.code === 'quota' || probeErr.code === 'rate_limit')) return probeErr;
    if (probeErr && probeErr.code === 'network') {
      return new ApiError(
        'OpenAI에 연결하지 못했습니다. (Failed to fetch)\n인터넷 연결을 확인하고 다시 시도해 주세요. 이 앱은 로컬 서버 없이 브라우저에서 바로 동작합니다.',
        { code: 'network' }
      );
    }
    return original;
  }
}

function apiError(status, payload) {
  const error = (payload && payload.error) || {};
  const code = String(error.code || error.type || '');
  const raw = String(error.message || '');
  if (status === 401) {
    return new ApiError('API 키가 올바르지 않습니다. ⚙️ 설정에서 OpenAI 키를 다시 확인해 주세요.', { code: 'invalid_key', status });
  }
  if (status === 403) {
    return new ApiError('이 키로는 선택한 모델을 사용할 수 없습니다. 설정에서 다른 모델(gpt-4o-mini)로 바꿔 보세요.', { code: 'forbidden', status });
  }
  if (status === 404) {
    return new ApiError('선택한 모델을 찾지 못했습니다. 설정에서 모델을 gpt-4o-mini로 바꿔 주세요.', { code: 'model_not_found', status });
  }
  if (status === 429) {
    const quota = /quota|billing|insufficient/i.test(code + ' ' + raw);
    return new ApiError(
      quota
        ? 'OpenAI 사용 한도(결제)가 소진되었습니다. platform.openai.com의 결제·한도를 확인해 주세요.'
        : '요청이 잠시 몰렸습니다(429). 1~2분 뒤 다시 시도해 주세요.',
      { code: quota ? 'quota' : 'rate_limit', status }
    );
  }
  if (status >= 500) {
    return new ApiError('OpenAI 서버가 잠시 응답하지 못합니다(' + status + '). 잠시 뒤 다시 시도해 주세요.', { code: 'server', status });
  }
  return new ApiError('OpenAI 요청이 거절되었습니다(' + status + '). ' + (raw || '설정에서 모델과 키를 확인해 주세요.'), { code: 'bad_request', status });
}

async function requestJSON(path, { method = 'GET', body, key, signal, timeout = 30000 } = {}) {
  const { signal: sig, clear } = timeoutSignal(timeout, signal);
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + String(key || '').trim(),
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: sig
    });
  } catch (err) {
    clear();
    throw describeNetworkError(err);
  }
  clear();
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) throw apiError(res.status, payload);
  return payload;
}

export async function testKey(key, signal) {
  if (!hasKey(key)) throw new ApiError('API 키를 먼저 넣어 주세요. (sk-로 시작합니다)', { code: 'no_key' });
  const data = await requestJSON('/models', { key, signal, timeout: 25000 });
  const list = Array.isArray(data && data.data) ? data.data : [];
  const hasVision = list.some((m) => /gpt-4o|gpt-4\.1|o4/i.test(m.id || ''));
  return { ok: true, count: list.length, hasVision };
}

function buildUserPrompt({ label, index, total }) {
  return [
    `이 카탈로그 페이지(${index + 1}/${total}${label ? ', ' + label : ''})에서 상품을 추출하세요.`,
    '페이지가 회전되어 있으면 회전해서 읽으세요.',
    '모든 상품을 빠뜨리지 말고, 각 상품의 사진 영역(box)을 정확히 표시하세요.',
    '읽히지 않는 값은 빈 문자열로 두세요.'
  ].join('\n');
}

function parseJSONContent(content) {
  if (!content) throw new ApiError('AI가 빈 응답을 보냈습니다. 다시 시도해 주세요.', { code: 'empty' });
  let text = String(content).trim();
  text = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('AI 응답을 해석하지 못했습니다. 다시 시도해 주세요.', { code: 'parse' });
  }
}

export async function analyzePage({ dataUrl, key, model = 'gpt-4o-mini', signal, label = '', index = 0, total = 1 }) {
  if (!hasKey(key)) {
    throw new ApiError('OpenAI API 키가 없습니다. ⚙️ 설정에서 키를 먼저 넣어 주세요.', { code: 'no_key' });
  }
  const payload = await requestJSON('/chat/completions', {
    method: 'POST',
    key,
    signal,
    timeout: 120000,
    body: {
      model,
      temperature: 0.1,
      max_tokens: 4096,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: buildUserPrompt({ label, index, total }) },
            { type: 'image_url', image_url: { url: dataUrl, detail: 'high' } }
          ]
        }
      ],
      response_format: { type: 'json_schema', json_schema: SCHEMA }
    }
  }).catch(async (err) => {
    if (err && err.code === 'network') throw await explainNetworkFailure(key, err, signal);
    throw err;
  });

  const choice = payload && payload.choices && payload.choices[0];
  if (choice && choice.message && choice.message.refusal) {
    throw new ApiError('AI가 이 사진의 분석을 거절했습니다: ' + choice.message.refusal, { code: 'refusal' });
  }
  const parsed = parseJSONContent(choice && choice.message && choice.message.content);
  const products = Array.isArray(parsed.products) ? parsed.products : [];
  return {
    products,
    usage: (payload && payload.usage) || null,
    model: (payload && payload.model) || model
  };
}
