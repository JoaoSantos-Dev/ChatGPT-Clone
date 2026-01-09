
const https = require('https');
const { URL } = require('url');

const DEEPSEEK_API_URL = process.env.DEEPSEEK_API_URL || 'https://api.deepseek.ai/v1/generate';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_AI_KEY;

function postJson(urlStr, body, headers = {}) {
	return new Promise((resolve, reject) => {
		const url = new URL(urlStr);
		const data = JSON.stringify(body);

		const options = {
			hostname: url.hostname,
			port: url.port || (url.protocol === 'https:' ? 443 : 80),
			path: url.pathname + url.search,
			method: 'POST',
			headers: Object.assign({
				'Content-Type': 'application/json',
				'Content-Length': Buffer.byteLength(data),
			}, headers),
		};

		const req = https.request(options, (res) => {
			let raw = '';
			res.on('data', (chunk) => (raw += chunk));
			res.on('end', () => {
				try {
					const json = JSON.parse(raw);
					resolve(json);
				} catch (err) {
					resolve(raw);
				}
			});
		});

		req.on('error', (err) => reject(err));
		req.write(data);
		req.end();
	});
}

function normalizeDeepseekResponse(resp) {
	// Deepseek returns: { choices: [ { message: { role, content } } ] }
	if (!resp) return { choices: [{ text: '' }] };

	// If it's already in Deepseek format with message object
	if (Array.isArray(resp.choices) && resp.choices[0] && resp.choices[0].message) {
		// Convert to text format for backwards compatibility
		return { 
			choices: [{ 
				text: resp.choices[0].message.content,
				message: resp.choices[0].message 
			}] 
		};
	}

	// If already looks like normalized response
	if (Array.isArray(resp.choices)) return resp;

	// Fallback for other response formats
	const candidateText =
		(resp.output && (typeof resp.output === 'string' ? resp.output : resp.output[0])) ||
		(resp.result && (typeof resp.result === 'string' ? resp.result : resp.result[0])) ||
		(resp.data && (typeof resp.data === 'string' ? resp.data : resp.data[0])) ||
		resp.text ||
		(typeof resp === 'string' ? resp : undefined);

	if (candidateText !== undefined) {
		return { choices: [{ text: candidateText }] };
	}

	// fallback: stringify the full response
	return { choices: [{ text: JSON.stringify(resp) }] };
}

async function createCompletion(params = {}) {
	if (!DEEPSEEK_API_KEY) {
		throw new Error('DEEPSEEK_AI_KEY is not set in environment');
	}

	// Deepseek API uses chat-style format, so convert prompt to messages
	const messages = params.messages || [
		{ role: 'user', content: params.prompt }
	];

	const payload = {
		model: params.model || 'deepseek-chat',
		messages: messages,
		temperature: params.temperature ?? params.temp ?? 0.7,
		max_tokens: params.max_tokens ?? params.maxTokens ?? 150,
		top_p: params.top_p ?? 1.0,
		frequency_penalty: params.frequency_penalty ?? 0,
		presence_penalty: params.presence_penalty ?? 0,
		stream: false,
		...(params.extra || {}),
	};

	const resp = await postJson(DEEPSEEK_API_URL, payload, {
		Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
	});

	return normalizeDeepseekResponse(resp);
}

async function createChatCompletion(params = {}) {
	if (!DEEPSEEK_API_KEY) {
		throw new Error('DEEPSEEK_AI_KEY is not set in environment');
	}

	// Deepseek accepts messages array
	const payload = {
		model: params.model || 'deepseek-chat',
		messages: params.messages,
		temperature: params.temperature ?? 0.7,
		max_tokens: params.max_tokens ?? params.maxTokens ?? 150,
		top_p: params.top_p ?? 1.0,
		frequency_penalty: params.frequency_penalty ?? 0,
		presence_penalty: params.presence_penalty ?? 0,
		stream: false,
		...(params.extra || {}),
	};

	const resp = await postJson(DEEPSEEK_API_URL, payload, {
		Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
	});

	// Deepseek returns standard format already, just normalize it
	return normalizeDeepseekResponse(resp);
}

module.exports = {
	createCompletion,
	createChatCompletion,
	generate: createChatCompletion,
};
