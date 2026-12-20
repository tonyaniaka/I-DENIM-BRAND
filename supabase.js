
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://nfmtppclszgcrezhcfhq.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_eJO3Y85Pu7DYw-ii37izcQ_3zZKVPeV";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
