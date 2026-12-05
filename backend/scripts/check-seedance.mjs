// Checks the Seedance key in .env without generating anything (and without paying):
// it asks ModelArk for a task that does not exist. "Not found" means the key was accepted.
// Usage: npm run check:seedance

const key = process.env.SEEDANCE_API_KEY;
const baseUrl = (
  process.env.SEEDANCE_BASE_URL || 'https://ark.ap-southeast.bytepluses.com/api/v3'
).replace(/\/+$/, '');
const model = process.env.SEEDANCE_MODEL_ID || 'dreamina-seedance-2-5-260628';

if (!key) {
  console.error('SEEDANCE_API_KEY is empty in backend/.env.');
  process.exit(1);
}

let response;
try {
  response = await fetch(`${baseUrl}/contents/generations/tasks/cgt-key-check`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15_000),
  });
} catch (error) {
  console.error(`Could not reach ${baseUrl}: ${error.message}`);
  process.exit(1);
}

const body = await response.text();
if (response.status === 401 || response.status === 403) {
  console.error(`Key rejected (${response.status}): ${body.slice(0, 300)}`);
  process.exit(1);
}
if (response.status >= 500) {
  console.error(`ModelArk is having trouble (${response.status}); try again later.`);
  process.exit(1);
}

console.log(`Key accepted by ${baseUrl} (answered ${response.status} for a made-up task).`);
console.log(`Jobs will run on model "${model}". Set GENERATION_PROVIDER=seedance to use it.`);
