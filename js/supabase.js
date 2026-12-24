import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://crwyohqegsjztkycduuu.supabase.co';
const SUPABASE_KEY = 'sb_publishable_VFhCtdOT65y0S1Tk4Mhsuw_s0JXfbMj';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
