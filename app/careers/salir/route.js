import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { origenCareers } from '@/lib/careers/config';

export async function GET(request) {
  const supabase = createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${origenCareers(request.headers.get('host'))}/login`);
}
