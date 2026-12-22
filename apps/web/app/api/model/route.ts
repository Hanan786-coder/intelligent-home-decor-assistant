import { timingSafeEqual } from 'node:crypto';

const endpoint = 'https://api.meshy.ai/openapi/v1/image-to-3d';
const fail = (error: string, status: number) => Response.json({ error }, { status });

// Only callers with the deployment's private access code may spend credits.
export async function POST(req: Request) {
  const key = process.env.MESHY_API_KEY;
  const code = process.env.MODEL_ACCESS_CODE;
  if (!key || !code || code.length < 20) return fail('3D generation is not configured on this site.', 503);
  const supplied = Buffer.from(req.headers.get('authorization') ?? '');
  const expected = Buffer.from('Bearer ' + code);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied,expected))
    return fail('Check the generation access code.', 403);
  if (Number(req.headers.get('content-length')) > 4000000) return fail('Photo too large.',413);
  const body = await req.json().catch(() => null);
  const id = body?.id;
  if (id !== undefined) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return fail('Invalid job.',400);
  } else if (typeof body?.image !== 'string' || body.image.length > 3900000 ||
    !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(body.image)) {
    return fail('Choose a smaller JPEG photo.',400);
  }
  try {
    const res = await fetch(id ? endpoint + '/' + id : endpoint, {
      method: id ? 'GET' : 'POST', cache: 'no-store', signal: AbortSignal.timeout(25000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: id ? undefined : JSON.stringify({ image_url: body.image, should_texture: true })
    });
    if (!res.ok) return fail('Generation provider returned ' + res.status + '. Check account and credits.',502);
    const job = await res.json();
    if (!id && job.result) return Response.json({ id: job.result });
    if (id && job.status === 'SUCCEEDED' && job.model_urls?.glb?.startsWith('https://'))
      return Response.json({ glb: job.model_urls.glb });
    if (id && ['PENDING','IN_PROGRESS'].includes(job.status)) return Response.json({ progress: job.progress ?? 0 });
    return fail('Generation failed. Check this task in Meshy.',502);
  } catch {
    return fail('Provider unreachable. Check existing tasks before resubmitting.',502);
  }
}
