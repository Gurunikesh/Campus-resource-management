// Supabase Edge Function: admin-user-ops
// Deploy with: supabase functions deploy admin-user-ops
// Ensures Admins can provision/update/delete Auth users without altering their own browser session.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user: caller }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !caller) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', caller.id)
      .single();

    if (!callerProfile || callerProfile.role !== 'ADMIN') {
      return new Response(JSON.stringify({ error: 'Forbidden: ADMIN role required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { action, payload } = body;

    if (action === 'CREATE_USER') {
      const { data: created, error } = await adminClient.auth.admin.createUser({
        email: payload.email,
        password: payload.password,
        email_confirm: true,
        user_metadata: {
          full_name: payload.full_name,
          role: payload.role,
          department: payload.department,
          roll_number: payload.roll_number ?? null,
          staff_id: payload.staff_id ?? null,
          section_id: payload.section_id ?? null,
          designation: payload.designation ?? null,
        },
      });
      if (error) throw error;

      // Ensure extra profile fields (cabin, phone, batch, sem, status) are written
      await adminClient.from('profiles').upsert({
        id: created.user.id,
        email: payload.email,
        full_name: payload.full_name,
        role: payload.role,
        department: payload.department || 'CSE',
        roll_number: payload.roll_number || null,
        staff_id: payload.staff_id || null,
        section_id: payload.section_id || null,
        designation: payload.designation || null,
        cabin: payload.cabin || null,
        phone: payload.phone || null,
        batch: payload.batch || '2024',
        sem: payload.sem || 5,
        status: payload.status || 'active',
      });

      return new Response(JSON.stringify({ user: created.user }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'DELETE_USER') {
      const { error } = await adminClient.auth.admin.deleteUser(payload.id);
      if (error) throw error;
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
