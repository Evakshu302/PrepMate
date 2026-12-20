import { config } from '../config/env.js';
import { ApiError } from './ApiError.js';

export function getSupportedLanguages() {
  return [
    { key: 'cpp', label: 'C++ (GCC 14)', judge0Id: config.judge0.cppLanguageId },
    { key: 'java', label: 'Java (JDK 17)', judge0Id: config.judge0.javaLanguageId },
    { key: 'python', label: 'Python (3.12)', judge0Id: config.judge0.pythonLanguageId },
  ];
}

export function getLanguageSpec(language) {
  const key = typeof language === 'string' ? language.trim().toLowerCase() : '';
  return getSupportedLanguages().find((lang) => lang.key === key) || null;
}

function encodeBase64(text) {
  if (text === undefined || text === null) return undefined;
  return Buffer.from(String(text), 'utf8').toString('base64');
}

function decodeBase64(text) {
  if (text === undefined || text === null || text === '') return '';
  return Buffer.from(String(text), 'base64').toString('utf8');
}

export function mapJudge0Status(statusId) {
  if (statusId === 3) return 'accepted';
  if (statusId === 4) return 'wrong-answer';
  if (statusId === 5) return 'time-limit-exceeded';
  if (statusId === 6) return 'compile-error';
  if (statusId === 1 || statusId === 2) return 'pending';
  return 'runtime-error';
}

function buildHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (config.judge0.apiKey) headers['X-RapidAPI-Key'] = config.judge0.apiKey;
  if (config.judge0.apiHost) headers['X-RapidAPI-Host'] = config.judge0.apiHost;
  if (config.judge0.authToken) headers['X-Auth-Token'] = config.judge0.authToken;
  return headers;
}

async function fetchJson(url, options, fetchFn, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, { ...options, signal: controller.signal });
    const rawText = await response.text();
    let parsed = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (response.status === 429) {
      throw new ApiError(
        429,
        'JUDGE0_RATE_LIMITED',
        'Public Judge0 CE rate limit reached. Please wait a moment and try again.',
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new ApiError(
        502,
        'JUDGE0_AUTH_ERROR',
        'Code execution provider rejected the configured API credentials.',
      );
    }
    if (!response.ok) {
      const upstreamMsg = parsed?.message || parsed?.error || `Execution service returned HTTP ${response.status}`;
      throw new ApiError(502, 'JUDGE0_ERROR', upstreamMsg);
    }
    return parsed || {};
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') {
      throw new ApiError(504, 'JUDGE0_TIMEOUT', 'Code execution timed out while waiting for Judge0.');
    }
    throw new ApiError(503, 'JUDGE0_UNAVAILABLE', 'Code execution service is currently unreachable.');
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function executeWithJudge0(
  { language, sourceCode, stdin = '', expectedOutput = null },
  { fetchFn = globalThis.fetch } = {},
) {
  const langSpec = getLanguageSpec(language);
  if (!langSpec) {
    throw ApiError.badRequest('Unsupported language. Choose cpp, java, or python.', 'UNSUPPORTED_LANGUAGE');
  }

  const baseUrl = config.judge0.apiUrl;
  const headers = buildHeaders();
  const payload = {
    language_id: langSpec.judge0Id,
    source_code: encodeBase64(sourceCode),
    stdin: encodeBase64(stdin),
    cpu_time_limit: 5,
    wall_time_limit: 10,
    memory_limit: 128000,
  };
  if (expectedOutput !== null && expectedOutput !== undefined) {
    payload.expected_output = encodeBase64(expectedOutput);
  }

  let data = await fetchJson(
    `${baseUrl}/submissions?base64_encoded=true&wait=true`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    },
    fetchFn,
    config.judge0.timeoutMs,
  );

  // If Judge0 returns a queued/processing status despite wait=true, poll briefly.
  let polls = 0;
  while (data?.status?.id <= 2 && data?.token && polls < 5) {
    polls += 1;
    await sleep(400);
    data = await fetchJson(
      `${baseUrl}/submissions/${encodeURIComponent(data.token)}?base64_encoded=true`,
      { method: 'GET', headers },
      fetchFn,
      config.judge0.timeoutMs,
    );
  }

  const statusId = data?.status?.id ?? 13;
  const mappedStatus = mapJudge0Status(statusId);
  const timeSec = data?.time !== null && data?.time !== undefined ? Number(data.time) : null;
  const executionTimeMs = Number.isFinite(timeSec) ? Math.round(timeSec * 1000) : null;
  const memoryKb = data?.memory !== null && data?.memory !== undefined ? Number(data.memory) : null;

  return {
    token: data?.token || null,
    statusId,
    statusDescription: data?.status?.description || mappedStatus,
    status: mappedStatus,
    stdout: decodeBase64(data?.stdout),
    stderr: decodeBase64(data?.stderr),
    compileOutput: decodeBase64(data?.compile_output),
    message: decodeBase64(data?.message),
    executionTime: executionTimeMs,
    memoryUsed: Number.isFinite(memoryKb) ? memoryKb : null,
  };
}
