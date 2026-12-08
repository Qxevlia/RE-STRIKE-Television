/*
 * RSTV — Supabase connection
 * Используется публичный Publishable key.
 * Никогда не размещай здесь service_role или secret key.
 */
const SUPABASE_URL = "https://ffiliimnxntfxpkcigdt.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_oxaBuQxX0AU43P3p4KVjrw__Brf-fZB";

if (!window.supabase) {
    console.error("RSTV: Supabase SDK не загружен.");
} else {
    window.rstvSupabase = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
        {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
            }
        }
    );

    // Дополнительные настройки и управление администраторами доступны только в admin.html.
    if (/\/admin\.html$/.test(window.location.pathname)) {
        const toolsScript = document.createElement('script');
        toolsScript.src = 'js/admin-tools.js';
        toolsScript.async = true;
        document.head.appendChild(toolsScript);
    }
}
