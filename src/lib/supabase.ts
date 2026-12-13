import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://aluusgmjcvsmbuxdhpig.supabase.co';
const SUPABASE_KEY = 'sb_publishable_9ZV3nTs_hHZv7J5YiJUQVQ_830FYg3w';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
