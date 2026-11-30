import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type SubmitResultBody = {
  match_id: string;
  team_a_score: number;
  team_b_score: number;
  winner_team_id: string | null;
  statistics: Record<string, unknown>;
  notes: string | null;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function parseBody(value: unknown): SubmitResultBody | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const body = value as Record<string, unknown>;

  if (!isUuid(body.match_id)) {
    return null;
  }

  if (!Number.isInteger(body.team_a_score) || (body.team_a_score as number) < 0) {
    return null;
  }

  if (!Number.isInteger(body.team_b_score) || (body.team_b_score as number) < 0) {
    return null;
  }

  if (body.winner_team_id !== null && !isUuid(body.winner_team_id)) {
    return null;
  }

  if (typeof body.statistics !== "object" || body.statistics === null || Array.isArray(body.statistics)) {
    return null;
  }

  if (body.notes !== null && body.notes !== undefined && typeof body.notes !== "string") {
    return null;
  }

  if (typeof body.notes === "string" && body.notes.length > 2000) {
    return null;
  }

  return {
    match_id: body.match_id,
    team_a_score: body.team_a_score as number,
    team_b_score: body.team_b_score as number,
    winner_team_id: body.winner_team_id as string | null,
    statistics: body.statistics as Record<string, unknown>,
    notes: typeof body.notes === "string" ? body.notes : null,
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return json({ ok: false, error: "Method not allowed" }, 405);
  }

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";

  if (!token) {
    return json({ ok: false, error: "Authorization bearer token is required" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

  if (!supabaseUrl || !supabaseKey) {
    return json({ ok: false, error: "Supabase environment is not configured" }, 500);
  }

  let rawBody: unknown;

  try {
    rawBody = await req.json();
  } catch {
    return json({ ok: false, error: "Request body must be valid JSON" }, 400);
  }

  const body = parseBody(rawBody);

  if (!body) {
    return json({ ok: false, error: "Invalid result payload" }, 400);
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data, error } = await supabase.rpc("submit_match_result", {
    p_match_id: body.match_id,
    p_team_a_score: body.team_a_score,
    p_team_b_score: body.team_b_score,
    p_winner_team_id: body.winner_team_id,
    p_statistics: body.statistics,
    p_notes: body.notes,
  });

  if (error) {
    const message = error.message || "Result submission failed";
    const status = message.includes("Not authorized") || message.includes("Authentication") ? 403 : 400;
    return json({ ok: false, error: message }, status);
  }

  return json({ ok: true, result: data }, 200);
});
