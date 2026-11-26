// @ts-nocheck
// Suggests a material and a box for ONE photo the admin added to the training pool, using the same OPENAI_API_KEY secret
// as snapbot-chat (the key never leaves Supabase). Admins only. The admin app sends a small JPEG of its own photo and
// nothing else: no user id, no notes, no location. Photos shared by app users are never sent here.
import { createClient } from 'npm:@supabase/supabase-js@2.117.2';

const CLASSES = ['plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'];
const MAX_IMAGE_CHARS = 1_400_000; // about 1 MB of JPEG as base64

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PROMPT = `You are SnapBot, the SnapPick recycling assistant, helping an admin label photos of single waste items for the app's training data. The photo shows one main item (sometimes a few shots of the same item) on a floor.
Pick the material of the main item:
- plastic: bottles, containers, caps, cutlery, and clean single-material soft plastic (carrier bags, clear film, bubble wrap)
- glass: bottles, jars
- metal: cans, tins, metal lids, clean aluminium foil and foil trays (never a shiny snack packet)
- paper: paper and cardboard together (boxes, egg trays, flyers, receipts, cup holders)
- food_waste: food scraps, peels, leftovers
- general_waste: food and snack wrappers and sachets (printed, shiny or foil-lined packets), dirty or greasy wrappers, bags or paper, used lined paper cups, foam, tissues, tubes, mixed materials (for example padded mailers), and anything else that cannot be recycled
If the photo shows batteries, electronics, bulbs, chemicals or no waste item at all, answer "none".
Also give a tight box around the whole item as fractions of the photo: [x1, y1, x2, y2] with 0,0 at the top left and 1,1 at the bottom right.
Add a "reason" of at most 12 words saying what you saw (for example "clear PET bottle with a blue label").
Answer with JSON only: {"class": "<one of the materials or none>", "confidence": <0 to 1>, "box": [x1, y1, x2, y2] or null, "reason": "<short>"}`;

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const authorization = request.headers.get('Authorization') ?? '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
  if (!authorization || !supabaseUrl || !anonKey) return json({ error: 'Sign in as an admin first.' }, 401);

  // Act as the caller, so row level security decides whether they are an admin.
  const caller = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await caller.auth.getUser();
  if (authError || !authData.user) return json({ error: 'Sign in as an admin first.' }, 401);
  const { data: profile } = await caller.from('profiles').select('is_admin').eq('id', authData.user.id).maybeSingle();
  if (!profile?.is_admin) return json({ error: 'Admins only.' }, 403);

  const apiKey = Deno.env.get('OPENAI_API_KEY');
  if (!apiKey) return json({ error: 'AI is not configured (OPENAI_API_KEY is missing).' }, 503);

  const body = await request.json().catch(() => null);
  const image = typeof body?.image === 'string' ? body.image : '';
  if (!image || image.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/=]+$/.test(image)) return json({ error: 'Send one small JPEG as base64 in "image".' }, 400);

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({
        model: Deno.env.get('OPENAI_LABEL_MODEL') ?? Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini',
        temperature: 0,
        max_tokens: 160,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail: 'low' } }] }],
      }),
    });
    if (!res.ok) return json({ error: 'The AI service did not answer.' }, 502);
    const data = await res.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
    const cls = CLASSES.includes(parsed.class) ? parsed.class : null;
    const box = Array.isArray(parsed.box) && parsed.box.length === 4 && parsed.box.every((n) => typeof n === 'number' && n >= 0 && n <= 1) && parsed.box[2] - parsed.box[0] >= 0.02 && parsed.box[3] - parsed.box[1] >= 0.02 ? parsed.box : null;
    const confidence = Math.min(1, Math.max(0, Number(parsed.confidence) || 0));
    const reason = typeof parsed.reason === 'string' ? parsed.reason.slice(0, 160) : '';
    return json({ class: cls, box, confidence, reason });
  } catch {
    return json({ error: 'The AI service did not answer.' }, 502);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
